'use strict';

// This file is ONLY copied into the static showcase. Production never loads it.
// Synthetic drives on public roads. The build supplies four OSRM driving routes
// from OpenStreetMap, each with [latitude, longitude, elapsed seconds] samples.
function installDemo(roads){
 const now=Date.now(), H=3600000,D=24*H,iso=t=>new Date(t).toISOString();
 const today=new Date();today.setHours(0,0,0,0);const midnight=+today;
 const stamp=(days,hours)=>midnight-days*D+hours*H;
 // Place completed events before now, even when viewing the demo at midnight.
 const end=now-.15*H;
 const routesByDrive=new Map();
 let odometer=24134.6;
 const drives=Array.from({length:12},(_,i)=>{
   const road=roads[i%roads.length], id=100+i, finish=end-i*26*H;
   routesByDrive.set(id,road);
   const seconds=road.points.at(-1)[2], km=road.km, endKm=odometer;
   odometer-=km;
   const used=Math.round(km*[.16,.21,.19,.23][i%4]/.6);
   const endLevel=82-i%4;
   return {id,type:'drive',start:iso(finish-seconds*1000),end:iso(finish),sortStamp:iso(finish),
     durationMin:Math.round(seconds/60),distanceKm:km,startLevel:endLevel+used,endLevel,
     startPlace:i%2?'Riverside':'Home',endPlace:i%2?'Home':'Riverside',
     startAddress:i%2?'Victoria Embankment':'Kew Road',endAddress:i%2?'Kew Road':'Victoria Embankment',
     avgSpeedKmh:km*3600/seconds,powerMax:82,powerMin:-28,startKm:odometer,endKm,
     ascent:64,descent:52,outsideC:12,insideC:20};
 });
 const [parkedLat,parkedLng]=routesByDrive.get(drives[0].id).points.at(-1);
 const charges=Array.from({length:9},(_,i)=>{const finish=end-(i*3+1)*D,added=18.6+i%3*4.2,cost=+(added*.085).toFixed(2);return{id:200+i,type:'charge',start:iso(finish-3*H),end:iso(finish),sortStamp:iso(finish),durationMin:180,addedKwh:added,usedKwh:+(added*1.08).toFixed(1),cost,startLevel:47,endLevel:85,place:i%3?'Home':'Destination',address:'Illustrative location',rate:.085,fee:null,billing:'per_kwh',fast:false,avgPowerKw:7.1,maxPowerKw:7.4,efficiencyPct:92.6};});
 const items=[...drives,...charges].sort((a,b)=>b.end.localeCompare(a.end));
 const total=rows=>({sessions:rows.length,addedKwh:rows.reduce((a,x)=>a+x.addedKwh,0),usedKwh:rows.reduce((a,x)=>a+x.usedKwh,0),cost:rows.reduce((a,x)=>a+x.cost,0),costSamples:rows.length,energySamples:rows.length});
 const day=t=>new Date(t).toLocaleDateString('en-CA');
 const daily=days=>Array.from({length:days},(_,i)=>{const date=day(stamp(days-1-i,12));return {day:date,...total(charges.filter(c=>day(c.end)===date))};});
 const summary={generatedAt:iso(now),demo:true,car:{id:1,name:'Your Model 3',model:'Model 3',exteriorColor:'Black'},settings:{units:'mi',temperature:'C',preferredRange:'rated',timezone:Intl.DateTimeFormat().resolvedOptions().timeZone,currency:'GBP'},status:{state:'asleep',since:iso(end),stale:false},telemetry:{at:iso(end),batteryAt:iso(end),battery:82,usableBattery:82,odometerKm:24134.6,rangeKm:344,insideC:20,outsideC:12,powerKw:0,speedKmh:0,elevationM:45},charging:{active:false},location:{name:drives[0].endPlace,address:drives[0].endAddress,lat:parkedLat,lng:parkedLng},vitals:{climate:{on:false},tpms:{fl:2.9,fr:2.9,rl:3,rr:3,unit:'bar'}},day:{asleep:1080,online:210,offline:150},software:{version:'2026.38'}};
 function detail(d){
  if(d.type==='charge')return {...d,curve:Array.from({length:60},(_,i)=>({at:iso(+new Date(d.start)+i*3*60000),voltage:236+i%6,amps:30+i%3,ambientC:10+i/45,ratedKm:200+i*2,powerKw:7.4-(i>47?(i-47)*.3:0),level:Math.round(47+i*38/59)}))};
  const points=routesByDrive.get(d.id).points;
  const start=Date.parse(d.start), duration=points.at(-1)[2];
  const route=points.map(([lat,lng,seconds])=>({lat,lng,at:iso(start+seconds*1000)}));
  let edge=1;
  const telemetry=Array.from({length:100},(_,i)=>{
    const seconds=duration*i/99;
    while(edge<points.length-1 && points[edge][2]<seconds) edge++;
    const [lat,lng,fromSeconds]=points[edge-1], [nextLat,nextLng,toSeconds]=points[edge];
    const elapsed=toSeconds-fromSeconds;
    const fraction=elapsed>0?(seconds-fromSeconds)/elapsed:0;
    const metres=111195*Math.hypot(nextLat-lat,(nextLng-lng)*Math.cos(lat*Math.PI/180));
    return {at:iso(start+seconds*1000),lat:lat+(nextLat-lat)*fraction,lng:lng+(nextLng-lng)*fraction,
      speedKmh:i>0 && i<99 && elapsed>0?metres*3.6/elapsed:0,elevationM:48+23*Math.sin(i/15),
      powerKw:18+28*Math.sin(i/6),level:Math.round(d.startLevel-i*(d.startLevel-d.endLevel)/99),breakBefore:false};
  });
  const bins=[0,0,0,0,0]; let drawn=0,recovered=0;
  for(const point of telemetry.slice(0,-1)){
    const seconds=duration/(telemetry.length-1);
    bins[[10,40,70,100].filter(limit=>point.speedKmh>=limit).length]+=seconds;
    drawn+=Math.max(0,point.powerKw)*seconds/3600;recovered+=Math.max(0,-point.powerKw)*seconds/3600;
  }
  return {...d,speedMax:Math.max(...telemetry.map(p=>p.speedKmh)),profile:{bins,drawn,recovered,covered:duration},temperatures:telemetry.filter((_,i)=>i%5===0).map((p,i)=>({at:p.at,cabinC:14+Math.min(7,i*.5),ambientC:12+Math.sin(i/4)})),telemetry,route};
 }
 const demoPreferences={language:null,currency:'GBP',units:'mi',batteryChemistry:'auto',appearance:null};
 function response(url,options){
  const part=url.pathname.split('/api/')[1],days=Number(url.searchParams.get('days')||30);
  const selectedCharges=charges.filter(c=>+new Date(c.end)>stamp(days-1,0));
  switch(part){
   case 'session':return{authenticated:true};case 'login':case 'logout':return{ok:true};
   case 'settings': {
     if(options?.method==='POST'){
       const change=JSON.parse(options.body);
       for(const key of Object.keys(demoPreferences)){
         if(Object.hasOwn(change,key))demoPreferences[key]=change[key];
       }
       Object.assign(summary.settings,{currency:demoPreferences.currency,units:demoPreferences.units});
     }
     const appearance={model:'m3-refresh',paint:'PBSB'};
     return {settings:{...demoPreferences,appearance:demoPreferences.appearance||appearance,defaults:{appearance}}};
   }
   case 'summary':return summary;
   case 'activity':{const td=drives.filter(d=>+new Date(d.end)>=midnight),tc=charges.filter(d=>+new Date(d.end)>=midnight);return{items,hasMore:false,nextCursor:null,asOf:iso(now),today:{date:day(now),timezone:summary.settings.timezone,drives:td.length,charges:tc.length,distanceKm:td.reduce((s,d)=>s+d.distanceKm,0),driveMinutes:td.reduce((s,d)=>s+d.durationMin,0),addedKwh:tc.reduce((s,d)=>s+d.addedKwh,0),distanceSamples:td.length,energySamples:tc.length}};}
   case 'drives':return{drives,hasMore:false};case 'charges':return{charges:selectedCharges,hasMore:false};
   case 'series':{const hours=Number(url.searchParams.get('hours')||24);return{series:Array.from({length:97},(_,i)=>({at:iso(now-hours*H+i*hours*H/96),level:i<32?58:i<48?58+Math.round((i-32)*2):i<67?90:i<80?86:82,usable:82})),events:items.filter(d=>+new Date(d.start)>now-hours*H).map(d=>({id:d.id,type:d.type,start:d.start,end:d.end}))};}
   case 'charging-stats':return{days,timezone:summary.settings.timezone,from:day(stamp(days-1,12)),to:day(now),...total(selectedCharges),daily:daily(days),locations:['Home','Destination'].map(name=>({name,rate:.085,billing:'per_kwh',fee:null,...total(selectedCharges.filter(c=>c.place===name))})).filter(l=>l.sessions)};
   case 'stats':{const km=drives.reduce((s,d)=>s+d.distanceKm,0),minutes=drives.reduce((s,d)=>s+d.durationMin,0),t=total(selectedCharges);return{days,drives:{km,minutes,drives:drives.length},charging:{kwh:t.addedKwh,cost:t.cost,cost_samples:t.costSamples,sessions:t.sessions},allTime:{km,kwh:total(charges).addedKwh,cost:total(charges).cost,drives:drives.length,sessions:charges.length,odometer_km:24134.6},daily:[]};}
   case 'health':return{historyDays:27,capacitySamples:9,consumptionReady:false,baselineReady:true,firstReading:iso(now-27*D),lastReading:iso(now),fullRangeKm:420,capacityKwh:57.2,chargeEfficiencyPct:92.6,trend:Array.from({length:28},(_,i)=>({at:iso(now-(27-i)*D),fullRangeKm:420+Math.sin(i)*2}))};
   case 'explore':{
     const capacityKwh=57.2;
     const eff=drives.map(d=>{const socUsed=d.startLevel-d.endLevel,kwh=+(socUsed/100*capacityKwh).toFixed(2);return{id:d.id,at:d.start,km:d.distanceKm,minutes:d.durationMin,socUsed,kwh,whPerKm:Math.round(kwh/d.distanceKm*1000),outsideC:d.outsideC,ascent:d.ascent};});
     const totalKm=eff.reduce((s,d)=>s+d.km,0),totalKwh=eff.reduce((s,d)=>s+d.kwh,0),sorted=[...eff].sort((a,b)=>a.whPerKm-b.whPerKm);
     const segments=Array.from({length:9},(_,i)=>{const hours=6+i,socLost=1+i%3,kwh=+(socLost/100*capacityKwh).toFixed(2);return{at:iso(now-(i+1)*22*H),hours,socLost,kwh,watts:Math.round(kwh/hours*1000)};});
     const parkedHours=segments.reduce((s,x)=>s+x.hours,0),parkedKwh=segments.reduce((s,x)=>s+x.kwh,0);
     const sessions=charges.map(c=>({id:c.id,at:c.start,addedKwh:c.addedKwh,usedKwh:c.usedKwh,minutes:c.durationMin,cost:c.cost,costPerKwh:+(c.cost/c.addedKwh).toFixed(3),startSoc:c.startLevel,endSoc:c.endLevel,efficiencyPct:c.efficiencyPct,maxKw:c.maxPowerKw,maxVoltage:244,maxCurrent:32,phases:1,pilotCurrent:32,cable:'IEC',fast:false,outsideC:12}));
     return{windowDays:days,capacityKwh,efficiency:{drives:eff,totalWhPerKm:Math.round(totalKwh/totalKm*1000),totalKm:+totalKm.toFixed(1),totalKwh:+totalKwh.toFixed(2),best:sorted[0],worst:sorted[sorted.length-1],samples:eff.length},parked:{segments,hours:parkedHours,kwh:+parkedKwh.toFixed(2),avgWatts:Math.round(parkedKwh/parkedHours*1000),worst:segments[0],samples:segments.length},charging:{sessions,acSessions:sessions.length,dcSessions:0,avgCostPerKwh:0.085,totalKwh:+total(charges).addedKwh.toFixed(1),samples:sessions.length}};
   }
   case 'map':return{routes:drives.map(d=>({id:d.id,start:d.start,km:d.distanceKm,minutes:d.durationMin,
     points:routesByDrive.get(d.id).points.map(([lat,lng])=>[lat,lng])}))};
   case 'monthly':{
     const months=Array.from({length:6},(_,i)=>{const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-(5-i));const key=d.toISOString().slice(0,7);const cs=charges.filter(c=>c.end.slice(0,7)===key);const ds=drives.filter(x=>x.end.slice(0,7)===key);return{month:key,kwh_home:cs.filter(c=>c.place==='Home').reduce((s,c)=>s+c.addedKwh,0),kwh_away:cs.filter(c=>c.place!=='Home').reduce((s,c)=>s+c.addedKwh,0),cost:cs.reduce((s,c)=>s+c.cost,0),sessions:cs.length,km:ds.reduce((s,x)=>s+x.distanceKm,0),drives:ds.length};});
     return{months};
   }
   case 'usage':{
     const since=url.searchParams.get('window')==='charge'?charges[0].end:iso(now-7*D);
     const rate=d=>(d.startLevel-d.endLevel)/d.distanceKm;
     const rates=drives.map(rate).sort((a,b)=>a-b);
     const typical=(rates[5]+rates[6])/2;
     const selected=drives.filter(d=>d.start>=since).slice().reverse();
     const km=selected.reduce((sum,d)=>sum+d.distanceKm,0);
     const energy=selected.reduce((sum,d)=>sum+(d.startLevel-d.endLevel)*.60,0);
     const reportDrives=selected.map(d=>({kind:'drive',id:d.id,end_date:d.end,km:d.distanceKm,band:rate(d)<typical*.85?'lower':rate(d)>typical*1.15?'higher':'typical'}));
     return {drives:reportDrives,km,measuredKm:km,whPerKm:km?1000*energy/km:null,parked:null,classified:true,since,
       lifetime:{km:drives.reduce((sum,d)=>sum+d.distanceKm,0),drives:drives.length,charges:charges.length}};
   }
   case 'trip':{
     const from=url.searchParams.get('from'),to=url.searchParams.get('to');
     return {events:items.filter(e=>day(e.end)>=from&&day(e.end)<=to).map(e=>({id:e.id,kind:e.type,end_date:e.end,minutes:e.durationMin,km:e.distanceKm??null,kwh:e.addedKwh??null,cost:e.cost??null})).reverse()};
   }
   case 'visits':{
     const names=[...new Set(drives.map(d=>d.endPlace))];
     const name=names[Number(url.searchParams.get('place').slice(1))-1];
     return {events:drives.filter(d=>d.endPlace===name).map(d=>({id:d.id,kind:'drive',end_date:d.end,km:d.distanceKm}))};
   }
   case 'previous-drive':{
     const d=drives.find(item=>item.id===Number(url.searchParams.get('id')));
     const earlier=d&&drives.find(item=>item.end<=d.start&&item.startPlace===d.startPlace&&item.endPlace===d.endPlace);
     return {drive:earlier?detail(earlier):null};
   }
   case 'destinations':{
     const names=[...new Set(drives.map(d=>d.endPlace))];
     return {places:names.map(name=>{const visits=drives.filter(d=>d.endPlace===name);return {key:"g"+(names.indexOf(name)+1),name,visits:visits.length,last:visits[0].end};})};
   }
   case 'mileage':return {points:Array.from({length:12},(_,i)=>({day:iso(now-(11-i)*D).slice(0,10),km:23810+i*28}))};
   case 'states':return {spans:[{state:'online',start:now-3*H,end:now-2*H},{state:'asleep',start:now-2*H,end:now}]};
   case 'tpms':return {points:Array.from({length:20},(_,i)=>({at:iso(now-(19-i)*H),fl:2.8+i%3*.05,fr:2.85+i%4*.05,rl:2.9+i%2*.05,rr:2.9+i%3*.05}))};
   case 'updates':return {updates:[{version:'2026.32',end:iso(now-24*D)},{version:'2026.38',end:iso(now-3*D)}]};
   case 'calendar':{
     const year=Number(url.searchParams.get('year')||new Date().getFullYear());
     const byDay=new Map();
     for(const d of drives){const key=day(d.end);const entry=byDay.get(key)||{day:key,km:0,drives:0,sessions:0,kwh:0};entry.km+=d.distanceKm;entry.drives+=1;byDay.set(key,entry);}
     for(const c of charges){const key=day(c.end);const entry=byDay.get(key)||{day:key,km:0,drives:0,sessions:0,kwh:0};entry.sessions+=1;entry.kwh+=c.addedKwh;byDay.set(key,entry);}
     return{year,days:[...byDay.values()].sort((a,b)=>a.day.localeCompare(b.day))};
   }
   case 'curves':return{curves:charges.slice(0,5).map((c,i)=>({id:c.id,at:c.start,fast:false,points:Array.from({length:14},(_,j)=>({x:40+j*4,y:7.4-(j>9?(j-9)*0.18:0)+(i%2?0.1:0)}))}))};
   default:{const m=part.match(/^(drives|charges)\/(\d+)$/);const item=m&&(m[1]==='drives'?drives:charges).find(d=>d.id===Number(m[2]));return item?detail(item):null;}
  }
 }
 const original=window.fetch.bind(window);
 window.fetch=async(input,options)=>{const url=new URL(typeof input==='string'?input:input.url,location.href);if(url.origin===location.origin&&url.pathname.includes('/api/')){const data=response(url,options);return new Response(JSON.stringify(data||{error:'Demo endpoint unavailable'}),{status:data?200:404,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});}return original(input,options);};
}
