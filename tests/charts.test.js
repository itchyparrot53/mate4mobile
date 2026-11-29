'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const {nearestIndex,layout}=require('../public/charts');
test('chart hit testing uses time spacing, clamps edges and handles a single sample',()=>{
  const points=[{x:0},{x:5},{x:100}];
  assert.equal(nearestIndex(points,40),1);assert.equal(nearestIndex(points,90),2);
  assert.equal(nearestIndex(points,-50),0);assert.equal(nearestIndex(points,1000),2);
  assert.equal(nearestIndex([{x:5}],100),0);assert.equal(nearestIndex([],0),-1);
});
test('chart layout removes unknown readings, sorts time and excludes out-of-window samples',()=>{
  const plot=layout([{x:10000,y:4},{x:3000,y:3},{x:5000,y:null},{x:6000,y:NaN},{x:8000,y:5},{x:11000,y:2}],{windowHours:1/720},10000);
  assert.deepEqual(plot.points.map(p=>p.x),[8000,10000]);
  assert.ok(plot.coords.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));
});
test('single, zero and constant samples have finite geometry and visible zero-height bars',()=>{
  for(const input of [[{x:1,y:0}],[{x:1,y:5},{x:2,y:5}]]){
    const p=layout(input,{bar:true,min:0});
    assert.ok(p.coords.every(c=>Number.isFinite(c.x)&&Number.isFinite(c.y)&&c.x>=p.L&&c.x<=p.W-p.R));
  }
});

test('series layout keeps signed stacks separate on each axis', () => {
  const {seriesLayout} = require('../public/charts');
  const bar = (key, axis, y) => ({key, axis, style:'bar', points:[{x:1,y}]});
  const plot = seriesLayout({series:[
    bar('consumption','left',8), bar('regeneration','left',-4),
    bar('other','left',3), bar('cost','right',40)
  ]},{stacked:true,rightAxis:true});
  assert.deepEqual(plot.list.map(s=>s.points[0].stackBase), [0,0,8,0]);
  assert.ok(plot.left.min <= -4 && plot.left.max >= 11);
  assert.ok(plot.right.max >= 40);
  assert.ok(plot.y(11,'left') >= plot.T);
  assert.ok(plot.y(-4,'left') <= plot.H-plot.B);
});

test('series layout handles empty input and centres a single reading', () => {
  const {seriesLayout} = require('../public/charts');
  const empty = seriesLayout({series:[]});
  assert.ok(Number.isFinite(empty.barWidth));
  const plot = seriesLayout({series:[{points:[{x:12,y:4}]}]});
  assert.equal(plot.list[0].coords[0].x,(plot.L+plot.W-plot.R)/2);
});
