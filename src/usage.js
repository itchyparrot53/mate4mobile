'use strict';

const {median}=require('./explore');

// Compare complete drives, using distance (not the number of drives) for the ring.
function summarise(events,baseline,capacity){
  const reference=baseline.length>=5?median(baseline):null;
  const drives=[];
  let km=0, measuredKm=0, energy=0, parked=null;
  let previous=null;
  for(const event of events){
    if(previous && event.start-previous.end>=1800000 && capacity>0 &&
       previous.finish_soc!=null && event.start_soc!=null && previous.finish_soc>=event.start_soc){
      parked=(parked??0)+(previous.finish_soc-event.start_soc)*capacity/100;
    }
    if(!previous||event.end>=previous.end)previous=event;
    if(event.kind!=='drive')continue;
    const drop=event.start_soc!=null&&event.finish_soc!=null?event.start_soc-event.finish_soc:null;
    let band='unknown';
    if(event.km>0)km+=event.km;
    if(event.km>0 && drop>0 && capacity>0){
      const kwh=drop*capacity/100;
      measuredKm+=event.km;
      energy+=kwh;
      const ratio=drop/event.km;
      if(reference!=null)band=ratio<reference*.85?'lower':ratio>reference*1.15?'higher':'typical';
    }
    drives.push({kind:'drive',id:event.id,end_date:event.end,km:event.km,band});
  }
  return {drives,km,whPerKm:measuredKm?1000*energy/measuredKm:null,measuredKm,parked,
    baselineCount:baseline.length,classified:reference!=null&&capacity>0};
}

async function usage(pool,carId,mode){
  const {rows:[meta]}=await pool.query(`
    select (now() at time zone 'UTC') as cutoff,
      case when $2='charge' then (select max(end_date) from charging_processes where car_id=$1)
        else (now() at time zone 'UTC')-interval '7 days' end as since,
      (select coalesce(sum(distance),0)::float8 from drives where car_id=$1 and end_date is not null) as lifetime_km,
      (select count(*)::int from drives where car_id=$1 and end_date is not null) as lifetime_drives,
      (select count(*)::int from charging_processes where car_id=$1 and end_date is not null) as lifetime_charges,
      (select percentile_cont(.5) within group(order by charge_energy_added*100/nullif(end_battery_level-start_battery_level,0))::float8
       from charging_processes where car_id=$1 and end_date is not null and charge_energy_added>1 and end_battery_level-start_battery_level>=5) as capacity`,[carId,mode]);
  const [events,history]=await Promise.all([
    pool.query(`select d.id,'drive' as kind,d.start_date as start,d.end_date as end,d.distance::float8 as km,
        sp.battery_level as start_soc,ep.battery_level as finish_soc from drives d
        left join positions sp on sp.id=d.start_position_id left join positions ep on ep.id=d.end_position_id
        where d.car_id=$1 and d.start_date >= $2 and d.end_date <= $3
      union all select id,'charge',start_date,end_date,null,start_battery_level,end_battery_level
        from charging_processes where car_id=$1 and end_date <= $3
        and (start_date >= $2 or ($4='charge' and end_date=$2)) order by start,id`,[carId,meta.since,meta.cutoff,mode]),
    pool.query(`select (sp.battery_level-ep.battery_level)/d.distance::float8 as rate
      from drives d join positions sp on sp.id=d.start_position_id join positions ep on ep.id=d.end_position_id
      where d.car_id=$1 and d.end_date <= $2 and d.distance>0 and sp.battery_level>ep.battery_level
      order by d.end_date desc,d.id desc limit 30`,[carId,meta.cutoff])
  ]);
  return {...summarise(events.rows,history.rows.map(r=>r.rate),meta.capacity),since:meta.since,
    lifetime:{km:meta.lifetime_km,drives:meta.lifetime_drives,charges:meta.lifetime_charges}};
}
module.exports={usage,summarise};
