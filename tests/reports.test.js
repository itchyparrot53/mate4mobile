'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {drivingProfile,validTrip}=require('../src/reports');

test('energy and speed weight elapsed time, keeping regeneration, gaps and unknowns distinct',()=>{
  const samples=[
    {at:0,powerKw:36,speedKmh:9},
    {at:10000,powerKw:-18,speedKmh:40},
    {at:30000,powerKw:90,speedKmh:90},
    {at:90000,powerKw:null,speedKmh:null},
    {at:92000,powerKw:1,speedKmh:5}
  ];
  const result=drivingProfile(samples);
  assert.equal(result.drawn,0.1);
  assert.equal(result.recovered,0.1);
  assert.equal(result.covered,30);
  assert.deepEqual(result.bins,[10,0,20,0,0]);
  assert.equal(drivingProfile([]).drawn,null);
  assert.equal(drivingProfile([{at:0,powerKw:0},{at:1000}]).drawn,0);
});

test('trip periods include one-day trips and leap days, reject rollover and excessive ranges',()=>{
  assert.ok(validTrip('2024-02-29','2024-02-29'));
  assert.ok(validTrip('2024-01-01','2024-12-31'));
  for(const pair of [[null,null],['2026-02-29','2026-03-01'],['2024-01-01','2025-01-01'],['2025-01-02','2025-01-01']]){
    assert.equal(validTrip(...pair),false);
  }
});
