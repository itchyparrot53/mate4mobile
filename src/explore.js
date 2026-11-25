'use strict';

// Aggregations for the Explore dashboards. Kept as plain SQL + pure functions so
// the arithmetic can be tested without a database.

const round = (value, digits = 1) => {
  if (value == null || !Number.isFinite(Number(value))) return null;
  const factor = 10 ** digits;
  return Math.round(Number(value) * factor) / factor;
};

function median(values) {
  const list = values.filter(value => value != null && value !== '').map(Number).filter(Number.isFinite).sort((a, b) => a - b);
  if (!list.length) return null;
  const middle = Math.floor(list.length / 2);
  return list.length % 2 ? list[middle] : (list[middle - 1] + list[middle]) / 2;
}

// kWh represented by one percentage point of a usable capacity.
const kwhPerPercent = capacityKwh => (Number(capacityKwh) || 0) / 100;

function efficiencyOf(rows, capacityKwh) {
  const perPercent = kwhPerPercent(capacityKwh);
  return rows
    .map(row => {
      const socUsed = Number(row.start_soc) - Number(row.end_soc);
      const km = Number(row.distance_km);
      if (!Number.isFinite(socUsed) || socUsed <= 0 || !Number.isFinite(km) || km <= 0) return null;
      const kwh = socUsed * perPercent;
      return {
        id: row.id,
        at: row.start_date,
        km: round(km, 1),
        minutes: row.duration_min,
        socUsed,
        kwh: round(kwh, 2),
        whPerKm: round((kwh / km) * 1000, 0),
        outsideC: row.outside_c == null ? null : round(row.outside_c, 1),
        ascent: row.ascent,
        averagesC: row.inside_temp_avg == null ? null : round(row.inside_temp_avg, 1)
      };
    })
    .filter(Boolean);
}

function summariseEfficiency(drives) {
  if (!drives.length) return {drives: [], totalWhPerKm: null, totalKm: 0, totalKwh: 0, best: null, worst: null, samples: 0};
  const totalKm = drives.reduce((sum, drive) => sum + drive.km, 0);
  const totalKwh = drives.reduce((sum, drive) => sum + drive.kwh, 0);
  const sorted = [...drives].sort((a, b) => a.whPerKm - b.whPerKm);
  return {
    drives,
    totalWhPerKm: totalKm ? round((totalKwh / totalKm) * 1000, 0) : null,
    totalKm: round(totalKm, 1),
    totalKwh: round(totalKwh, 2),
    best: sorted[0] || null,
    worst: sorted.at(-1) || null,
    samples: drives.length
  };
}

function parkedOf(rows, capacityKwh) {
  const perPercent = kwhPerPercent(capacityKwh);
  return rows
    .map(row => {
      const hours = Number(row.hours);
      const begin = Number(row.begin_soc);
      const end = Number(row.end_soc);
      if (!Number.isFinite(hours) || hours < 0.5 || !Number.isFinite(begin) || !Number.isFinite(end)) return null;
      const lost = begin - end;
      // A rising level means a charge happened inside the window; skip it.
      if (!(lost >= 0)) return null;
      const kwh = lost * perPercent;
      return {
        at: row.start_at,
        hours: round(hours, 1),
        socLost: lost,
        kwh: round(kwh, 2),
        watts: hours ? Math.round((kwh / hours) * 1000) : null
      };
    })
    .filter(Boolean);
}

function summariseParked(segments) {
  if (!segments.length) return {segments: [], hours: 0, kwh: 0, avgWatts: null, worst: null, samples: 0};
  const hours = segments.reduce((sum, segment) => sum + segment.hours, 0);
  const kwh = segments.reduce((sum, segment) => sum + segment.kwh, 0);
  const worst = [...segments].sort((a, b) => (b.watts || 0) - (a.watts || 0))[0] || null;
  return {
    segments,
    hours: round(hours, 1),
    kwh: round(kwh, 2),
    avgWatts: hours ? Math.round((kwh / hours) * 1000) : null,
    worst,
    samples: segments.length
  };
}

function summariseCharging(sessions) {
  const rows = sessions.map(session => {
    const added = Number(session.added);
    const cost = session.cost == null ? null : Number(session.cost);
    return {
      id: session.id,
      at: session.start_date,
      addedKwh: round(added, 2),
      usedKwh: session.used == null ? null : round(session.used, 2),
      minutes: session.duration_min,
      cost: cost == null ? null : round(cost, 2),
      costPerKwh: cost != null && added > 0 ? round(cost / added, 3) : null,
      startSoc: session.start_battery_level,
      endSoc: session.end_battery_level,
      efficiencyPct: session.used > 0 && added > 0 ? round((added / Number(session.used)) * 100, 1) : null,
      maxKw: session.max_kw == null ? null : round(session.max_kw, 1),
      maxVoltage: session.max_v == null ? null : round(session.max_v, 0),
      maxCurrent: session.max_a == null ? null : round(session.max_a, 0),
      phases: session.phases,
      pilotCurrent: session.pilot,
      cable: session.cable,
      fast: session.fast === true,
      outsideC: session.outside_c == null ? null : round(session.outside_c, 1)
    };
  });
  const withCost = rows.filter(row => row.costPerKwh != null);
  const totalKwh = rows.reduce((sum, row) => sum + (row.addedKwh || 0), 0);
  return {
    sessions: rows,
    acSessions: rows.filter(row => !row.fast).length,
    dcSessions: rows.filter(row => row.fast).length,
    avgCostPerKwh: withCost.length ? round(withCost.reduce((sum, row) => sum + row.costPerKwh, 0) / withCost.length, 3) : null,
    totalKwh: round(totalKwh, 1),
    samples: rows.length
  };
}

/* ------------------------------------------------------------------ SQL ---- */

// TeslaMate stores naive UTC; compare against naive UTC, never a timestamptz.
const since = (days) => `(now() at time zone 'UTC') - interval '${Math.max(1, Math.min(365, Number(days) || 90))} days'`;

async function capacityKwh(pool, carId) {
  const {rows} = await pool.query(
    `select percentile_cont(0.5) within group (
        order by charge_energy_added / nullif(end_battery_level - start_battery_level, 0) * 100
      )::float8 as kwh
       from charging_processes
      where car_id = $1 and end_date is not null
        and charge_energy_added > 1 and end_battery_level > start_battery_level`, [carId]);
  return rows[0] && rows[0].kwh ? Math.round(rows[0].kwh * 10) / 10 : null;
}

async function efficiencyRows(pool, carId, days) {
  const {rows} = await pool.query(
    `select d.id, d.start_date, d.distance::float8 as distance_km, d.duration_min,
            d.outside_temp_avg::float8 as outside_c, d.inside_temp_avg::float8 as inside_temp_avg,
            d.ascent, sp.battery_level as start_soc, ep.battery_level as end_soc
       from drives d
       join positions sp on sp.id = d.start_position_id
       join positions ep on ep.id = d.end_position_id
      where d.car_id = $1 and d.end_date is not null and d.start_date >= ${since(days)}
      order by d.start_date desc`, [carId]);
  return rows;
}

async function parkedRows(pool, carId, days) {
  const window = since(days);
  const {rows} = await pool.query(
    `with ends as (
        select d.end_date as at, ep.battery_level as soc
          from drives d join positions ep on ep.id = d.end_position_id
         where d.car_id = $1 and d.end_date is not null and d.end_date >= ${window}
        union all
        select cp.end_date, cp.end_battery_level
          from charging_processes cp
         where cp.car_id = $1 and cp.end_date is not null and cp.end_date >= ${window}
      ), starts as (
        select d.start_date as at, sp.battery_level as soc
          from drives d join positions sp on sp.id = d.start_position_id
         where d.car_id = $1 and d.start_date >= ${window}
        union all
        select cp.start_date, cp.start_battery_level
          from charging_processes cp
         where cp.car_id = $1 and cp.start_date >= ${window}
      )
      select s.at as start_at, s.soc as end_soc,
             prev.at as from_at, prev.soc as begin_soc,
             extract(epoch from (s.at - prev.at)) / 3600 as hours
        from starts s
        cross join lateral (
          select e.at, e.soc from ends e where e.at <= s.at order by e.at desc limit 1
        ) prev
       order by s.at desc`, [carId]);
  return rows;
}

async function chargingRows(pool, carId, days) {
  const {rows} = await pool.query(
    `select cp.id, cp.start_date, cp.end_date,
            cp.charge_energy_added::float8 as added, cp.charge_energy_used::float8 as used,
            cp.duration_min, cp.cost::float8 as cost,
            cp.start_battery_level, cp.end_battery_level,
            cp.outside_temp_avg::float8 as outside_c,
            coalesce((select bool_or(c.fast_charger_present) from charges c where c.charging_process_id = cp.id), false) as fast,
            (select max(c.charger_power)::float8 from charges c where c.charging_process_id = cp.id) as max_kw,
            (select max(c.charger_voltage)::float8 from charges c where c.charging_process_id = cp.id) as max_v,
            (select max(c.charger_actual_current)::float8 from charges c where c.charging_process_id = cp.id) as max_a,
            (select max(c.charger_phases) from charges c where c.charging_process_id = cp.id) as phases,
            (select max(c.charger_pilot_current) from charges c where c.charging_process_id = cp.id) as pilot,
            (select max(c.conn_charge_cable) from charges c where c.charging_process_id = cp.id) as cable
       from charging_processes cp
      where cp.car_id = $1 and cp.end_date is not null and cp.start_date >= ${since(days)}
      order by cp.start_date desc`, [carId]);
  return rows;
}

async function buildExplore(pool, carId, days = 90) {
  const capacity = await capacityKwh(pool, carId);
  const [efficiency, parked, charging] = await Promise.all([
    efficiencyRows(pool, carId, days),
    parkedRows(pool, carId, days),
    chargingRows(pool, carId, days)
  ]);
  return {
    windowDays: Number(days),
    capacityKwh: capacity,
    efficiency: summariseEfficiency(efficiencyOf(efficiency, capacity)),
    parked: summariseParked(parkedOf(parked, capacity)),
    charging: summariseCharging(charging)
  };
}

module.exports = {
  buildExplore, efficiencyOf, summariseEfficiency, parkedOf, summariseParked, summariseCharging,
  capacityKwh, median, round
};
