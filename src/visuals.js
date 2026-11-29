'use strict';

// Aggregations for the richer Explore dashboards. SQL is date-bounded and the
// thinning helpers stay pure so they can be tested without a database.

const clamp = (value, min, max) => Math.max(min, Math.min(max, Number(value) || 0));

// Keep the first, last and evenly spaced samples; never invent points.
function thin(points, max = 60) {
  if (!Array.isArray(points) || points.length <= max) return points || [];
  const step = Math.ceil(points.length / max);
  const kept = points.filter((_, index) => index % step === 0);
  if (kept.at(-1) !== points.at(-1)) kept.push(points.at(-1));
  return kept;
}

const since = days => `(now() at time zone 'UTC') - interval '${clamp(days, 1, 365)} days'`;

async function mapRoutes(pool, carId, days) {
  const {rows} = await pool.query(`
    with samples as (
      select drive_id, latitude::float8 as lat, longitude::float8 as lng,
             row_number() over (partition by drive_id order by date) as rn,
             count(*) over (partition by drive_id) as total
        from positions
       where car_id = $1 and drive_id is not null and date >= ${since(days)}
    )
    select s.drive_id, s.lat, s.lng, d.start_date, d.distance::float8 as km, d.duration_min
      from samples s join drives d on d.id = s.drive_id and d.end_date is not null
     where rn = 1 or rn = total or rn % greatest(1, ceil(total / 60.0)) = 0
     order by d.start_date desc, s.drive_id, rn`, [carId]);
  const drives = new Map();
  for (const row of rows) {
    if (row.lat == null || row.lng == null) continue;
    if (!drives.has(row.drive_id)) drives.set(row.drive_id, {
      id: row.drive_id, start: row.start_date, km: row.km, minutes: row.duration_min, points: []
    });
    drives.get(row.drive_id).points.push([row.lat, row.lng]);
  }
  return [...drives.values()];
}

async function monthly(pool, carId, months = 12) {
  const span = clamp(months, 3, 36);
  const [{rows: chargeRows}, {rows: driveRows}] = await Promise.all([
    pool.query(`
      select to_char(date_trunc('month', end_date), 'YYYY-MM') as month,
             coalesce(sum(case when geofence_id is not null then charge_energy_added else 0 end), 0)::float8 as kwh_home,
             coalesce(sum(case when geofence_id is null then charge_energy_added else 0 end), 0)::float8 as kwh_away,
             sum(cost)::float8 as cost, count(cost)::int as priced_sessions,
             count(*)::int as sessions
        from charging_processes
       where car_id = $1 and end_date is not null
         and end_date >= (date_trunc('month', now() at time zone 'UTC') - ($2::int - 1) * interval '1 month')
       group by 1 order by 1`, [carId, span]),
    pool.query(`
      select to_char(date_trunc('month', end_date), 'YYYY-MM') as month,
             coalesce(sum(distance), 0)::float8 as km, count(*)::int as drives
        from drives
       where car_id = $1 and end_date is not null
         and end_date >= (date_trunc('month', now() at time zone 'UTC') - ($2::int - 1) * interval '1 month')
       group by 1 order by 1`, [carId, span])
  ]);
  const byMonth = new Map();
  for (const row of chargeRows) byMonth.set(row.month, {...row, km: 0, drives: 0});
  for (const row of driveRows) byMonth.set(row.month, {...(byMonth.get(row.month) || {month: row.month, kwh_home: 0, kwh_away: 0, cost: null, priced_sessions: 0, sessions: 0}), km: row.km, drives: row.drives});
  return [...byMonth.values()].sort((a, b) => a.month.localeCompare(b.month));
}

async function calendar(pool, carId, year) {
  const target = Number.isFinite(Number(year)) ? Number(year) : new Date().getFullYear();
  const zone=process.env.TZ||'Europe/London';
  const [{rows: drives}, {rows: charges}] = await Promise.all([
    pool.query(`
      select to_char(((end_date at time zone 'UTC') at time zone $3), 'YYYY-MM-DD') as day,
             count(*)::int as drives, coalesce(sum(distance), 0)::float8 as km
        from drives
       where car_id = $1 and end_date is not null and extract(year from ((end_date at time zone 'UTC') at time zone $3)) = $2
       group by 1 order by 1`, [carId, target, zone]),
    pool.query(`
      select to_char(((end_date at time zone 'UTC') at time zone $3), 'YYYY-MM-DD') as day,
             count(*)::int as sessions, coalesce(sum(charge_energy_added), 0)::float8 as kwh
        from charging_processes
       where car_id = $1 and end_date is not null and extract(year from ((end_date at time zone 'UTC') at time zone $3)) = $2
       group by 1 order by 1`, [carId, target, zone])
  ]);
  const days = new Map();
  for (const row of drives) days.set(row.day, {day: row.day, km: row.km, drives: row.drives, sessions: 0, kwh: 0});
  for (const row of charges) {
    const entry = days.get(row.day) || {day: row.day, km: 0, drives: 0};
    days.set(row.day, {...entry, sessions: row.sessions, kwh: row.kwh});
  }
  return {year: target, days: [...days.values()].sort((a, b) => a.day.localeCompare(b.day))};
}

function groupCurves(rows, limit = 6) {
  const sessions = new Map();
  for (const row of rows) {
    if (!sessions.has(row.id)) sessions.set(row.id, {id: row.id, at: row.start_date, fast: row.fast === true, points: []});
    if (row.level == null || row.kw == null) continue;
    sessions.get(row.id).points.push({x: Number(row.level), y: Number(row.kw)});
  }
  return [...sessions.values()]
    .filter(session => session.points.length > 1)
    .slice(0, limit)
    .map(session => {
      const sorted = session.points.filter(p => Number.isFinite(p.x) && Number.isFinite(p.y)).sort((a, b) => a.x - b.x);
      return {...session, points: thin(sorted, 45)};
    });
}

async function chargingCurves(pool, carId, limit = 6) {
  const {rows} = await pool.query(`
    select c.charging_process_id as id, cp.start_date,
           c.battery_level as level, c.charger_power as kw, c.fast_charger_present as fast
      from charges c
      join charging_processes cp on cp.id = c.charging_process_id
     where cp.car_id = $1
       and cp.id in (select id from charging_processes where car_id = $1 and end_date is not null order by start_date desc limit $2)
       and c.battery_level is not null and c.charger_power is not null
     order by c.charging_process_id, c.date`, [carId, clamp(limit, 1, 12)]);
  return groupCurves(rows, clamp(limit, 1, 12));
}

function compareSeries(rows, ids) {
  const drives = new Map(ids.map(id => [id, []]));
  for (const row of rows) {
    if (!drives.has(row.drive_id)) continue;
    if (row.minutes == null || row.speed == null) continue;
    drives.get(row.drive_id).push({
      x: Number(row.minutes),
      y: Number(row.speed),
      power: Number(row.power),
      level: Number(row.level),
      label: row.label
    });
  }
  return [...drives].map(([id, points]) => ({id, points: thin(points.filter(p => Number.isFinite(p.x) && Number.isFinite(p.y)), 240)}));
}

async function compareDrives(pool, carId, ids) {
  const selected = [...new Set(ids.map(Number).filter(Number.isFinite))].slice(0, 2);
  if (selected.length < 2) return [];
  const {rows} = await pool.query(`
    select p.drive_id,
           round((extract(epoch from (p.date - d.start_date)) / 60)::numeric, 2)::float8 as minutes,
           p.speed::float8 as speed, p.power::float8 as power, p.battery_level as level,
           p.date
      from positions p
      join drives d on d.id = p.drive_id
     where d.car_id = $1 and p.drive_id = any($2::int[]) and p.drive_id is not null
     order by p.drive_id, p.date`, [carId, selected]);
  return compareSeries(rows, selected);
}

async function stateSpans(pool, carId, days) {
  const {rows} = await pool.query(`
    select state::text as state, greatest(start_date,${since(days)}) as start_date,
           coalesce(end_date, now() at time zone 'UTC') as end_date
      from states
     where car_id = $1 and coalesce(end_date, now() at time zone 'UTC') >= ${since(days)}
     order by start_date`, [carId]);
  return rows.map(row => ({
    state: row.state,
    start: new Date(row.start_date).getTime(),
    end: new Date(row.end_date).getTime()
  }));
}

async function tpms(pool, carId, days) {
  const {rows} = await pool.query(`
    select distinct on (floor(extract(epoch from date)/$2)) date,
           tpms_pressure_fl::float8 as fl, tpms_pressure_fr::float8 as fr,
           tpms_pressure_rl::float8 as rl, tpms_pressure_rr::float8 as rr
      from positions
     where car_id = $1 and date >= ${since(days)} and num_nonnulls(tpms_pressure_fl,tpms_pressure_fr,tpms_pressure_rl,tpms_pressure_rr)>0
     order by floor(extract(epoch from date)/$2), date desc,id desc`, [carId,Math.ceil(clamp(days,1,365)*86400/300)]);
  const points = thin(rows, 300).map(row => ({
    at: row.date, fl: row.fl, fr: row.fr, rl: row.rl, rr: row.rr
  }));
  return points;
}

async function updates(pool, carId) {
  const {rows} = await pool.query(`
    select version, start_date, end_date
      from updates
     where car_id = $1
     order by coalesce(end_date, start_date)`, [carId]);
  return rows.map(row => ({version: row.version, start: row.start_date, end: row.end_date}));
}

module.exports = {thin, groupCurves, compareSeries, mapRoutes, monthly, calendar, chargingCurves, compareDrives, stateSpans, tpms, updates};
