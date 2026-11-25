'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const {thin, groupCurves, compareSeries} = require('../src/visuals');

test('thinning keeps the first and last sample and never invents points', () => {
  const points = Array.from({length: 500}, (_, i) => ({x: i, y: i * 2}));
  const kept = thin(points, 60);
  assert.ok(kept.length <= 61, `kept ${kept.length}`);
  assert.equal(kept[0].x, 0);
  assert.equal(kept.at(-1).x, 499);
  assert.equal(thin([], 10).length, 0);
  assert.equal(thin(points.slice(0, 5), 60).length, 5);
});

test('charging curves group by session, sort by charge level and drop bad points', () => {
  const curves = groupCurves([
    {id: 1, start_date: '2026-11-22', fast: false, level: 80, kw: 7.5},
    {id: 1, start_date: '2026-11-22', fast: false, level: 50, kw: 7.4},
    {id: 1, start_date: '2026-11-22', fast: false, level: 65, kw: 7.6},
    {id: 1, start_date: '2026-11-22', fast: false, level: 95, kw: null},
    {id: 2, start_date: '2026-11-23', fast: true, level: 20, kw: 120},
    {id: 2, start_date: '2026-11-23', fast: true, level: 30, kw: 110},
    {id: 3, start_date: '2026-11-24', fast: false, level: 10, kw: 7}
  ]);
  assert.equal(curves.length, 2);
  const first = curves.find(curve => curve.id === 1);
  assert.deepEqual(first.points.map(point => point.x), [50, 65, 80]);
  assert.equal(first.fast, false);
  assert.equal(curves.find(curve => curve.id === 2).fast, true);
});

test('comparison series follows each drive and drops unknown rows', () => {
  const series = compareSeries([
    {drive_id: 7, minutes: 0, speed: 0, power: 1, level: 90},
    {drive_id: 7, minutes: 5, speed: 40, power: 20, level: 88},
    {drive_id: 9, minutes: 0, speed: 10, power: 2, level: 70},
    {drive_id: 7, minutes: null, speed: 40, power: 20, level: 88}
  ], [7, 9]);
  assert.equal(series.length, 2);
  assert.equal(series.find(item => item.id === 7).points.length, 2);
  assert.equal(series.find(item => item.id === 9).points[0].y, 10);
});
