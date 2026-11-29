'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {summarise}=require('../src/usage');
const drive=(id,km,drop)=>({id,kind:'drive',km,start:new Date(id*3600000),end:new Date(id*3600000+60000),start_soc:80,finish_soc:drop==null?null:80-drop});
test('usage ring classifies distance against a personal median and excludes unknown energy from the average',()=>{
  const result=summarise([drive(1,10,1),drive(2,10,2),drive(3,10,4),drive(4,20,null)],[.2,.2,.2,.2,.2],60);
  assert.deepEqual(result.drives.map(d=>d.band),['lower','typical','higher','unknown']);
  assert.equal(result.km,50);assert.equal(result.measuredKm,30);assert.ok(Math.abs(result.whPerKm-140)<1e-9);
});
test('history and capacity gate classification independently from recording drives',()=>{
  const sample=drive(2,10,2);
  assert.equal(summarise([sample],[.2],60).drives[0].band,'unknown');
  assert.equal(summarise([sample],Array(5).fill(.2),null).whPerKm,null);
  const charge={kind:'charge',start:new Date(0),end:new Date(3600000),finish_soc:83};
  assert.equal(summarise([charge,sample],[],60).parked,1.8);
  assert.equal(summarise([sample],[],60).parked,null);
});
