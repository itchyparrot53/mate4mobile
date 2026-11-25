'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const {
  median, efficiencyOf, summariseEfficiency, parkedOf, summariseParked, summariseCharging
} = require('../src/explore');

test('median ignores non-numbers and handles even counts', () => {
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([4, 1, 3, 2]), 2.5);
  assert.equal(median([null, undefined, NaN]), null);
});

test('efficiency uses battery change and usable capacity', () => {
  const rows = [
    {id: 1, start_date: '2026-11-22T08:00:00Z', distance_km: 30, duration_min: 30, start_soc: 80, end_soc: 70, outside_c: 3.2, ascent: 100},
    {id: 2, start_date: '2026-11-22T12:00:00Z', distance_km: 20, duration_min: 20, start_soc: 60, end_soc: 56, outside_c: null, ascent: null}
  ];
  const drives = efficiencyOf(rows, 60);
  // 10% of 60 kWh = 6 kWh over 30 km = 200 Wh/km
  assert.equal(drives[0].kwh, 6);
  assert.equal(drives[0].whPerKm, 200);
  assert.equal(drives[1].whPerKm, 120);
  assert.equal(drives[1].outsideC, null);
});

test('efficiency skips drives without a usable battery delta or distance', () => {
  const drives = efficiencyOf([
    {id: 1, distance_km: 10, start_soc: 50, end_soc: 50},
    {id: 2, distance_km: 0, start_soc: 80, end_soc: 70},
    {id: 3, distance_km: 10, start_soc: 70, end_soc: 80},
    {id: 4, distance_km: 10, start_soc: null, end_soc: 70}
  ], 60);
  assert.deepEqual(drives, []);
});

test('efficiency summary reports totals, best and worst', () => {
  const summary = summariseEfficiency(efficiencyOf([
    {id: 1, start_date: '2026-11-22T08:00:00Z', distance_km: 30, start_soc: 80, end_soc: 70},
    {id: 2, start_date: '2026-11-22T09:00:00Z', distance_km: 20, start_soc: 60, end_soc: 56}
  ], 60));
  assert.equal(summary.samples, 2);
  assert.equal(summary.totalKm, 50);
  assert.equal(summary.totalKwh, 8.4);
  assert.equal(summary.totalWhPerKm, 168);
  assert.equal(summary.best.id, 2);
  assert.equal(summary.worst.id, 1);
});

test('parked loss becomes watts and skips charges and short stops', () => {
  const segments = parkedOf([
    {start_at: '2026-11-23T10:00:00Z', hours: 10, begin_soc: 80, end_soc: 75},
    {start_at: '2026-11-23T12:00:00Z', hours: 0.2, begin_soc: 70, end_soc: 70},
    {start_at: '2026-11-23T14:00:00Z', hours: 5, begin_soc: 60, end_soc: 75}
  ], 60);
  assert.equal(segments.length, 1);
  // 5% of 60 kWh over 10 h = 300 W
  assert.equal(segments[0].kwh, 3);
  assert.equal(segments[0].watts, 300);
});

test('parked summary averages over measured windows', () => {
  const summary = summariseParked(parkedOf([
    {start_at: '2026-11-23T10:00:00Z', hours: 10, begin_soc: 80, end_soc: 75},
    {start_at: '2026-11-24T10:00:00Z', hours: 4, begin_soc: 70, end_soc: 69}
  ], 60));
  assert.equal(summary.samples, 2);
  assert.equal(summary.hours, 14);
  assert.equal(summary.kwh, 3.6);
  assert.equal(summary.avgWatts, 257);
  assert.equal(summary.worst.hours, 10);
});

test('charging summary derives cost per kWh, efficiency and the AC/DC split', () => {
  const summary = summariseCharging([
    {id: 1, start_date: '2026-11-22T03:00:00Z', added: 20, used: 21, cost: 1.5, duration_min: 180, start_battery_level: 65, end_battery_level: 100, max_kw: 8, max_v: 244, max_a: 33, phases: 1, pilot: 32, cable: 'IEC', fast: false, outside_c: 3.9},
    {id: 2, start_date: '2026-11-23T03:00:00Z', added: 30, used: 32, cost: 9, duration_min: 30, start_battery_level: 20, end_battery_level: 80, max_kw: 120, max_v: 400, max_a: 300, phases: 3, pilot: 500, cable: 'CCS', fast: true, outside_c: null},
    {id: 3, start_date: '2026-11-24T03:00:00Z', added: 10, used: null, cost: null, duration_min: 60, start_battery_level: 50, end_battery_level: 70, max_kw: null, max_v: null, max_a: null, phases: null, pilot: null, cable: null, fast: null, outside_c: null}
  ]);
  assert.equal(summary.samples, 3);
  assert.equal(summary.acSessions, 2);
  assert.equal(summary.dcSessions, 1);
  assert.equal(summary.totalKwh, 60);
  assert.equal(summary.sessions[0].costPerKwh, 0.075);
  assert.equal(summary.sessions[0].efficiencyPct, 95.2);
  assert.equal(summary.avgCostPerKwh, 0.188);
  assert.equal(summary.sessions[2].costPerKwh, null);
  assert.equal(summary.sessions[2].efficiencyPct, null);
});
