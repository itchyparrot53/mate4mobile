'use strict';

// Hold the earlier reading over each short interval. Omit gaps and unknowns.
function drivingProfile(samples) {
  let drawn=0, recovered=0, covered=0;
  const bins=[0,0,0,0,0];
  for(let i=1;i<samples.length;i++){
    const prev=samples[i-1];
    const seconds=(new Date(samples[i].at)-new Date(prev.at))/1000;
    if(!(seconds>0 && seconds<=30))continue;
    if(Number.isFinite(prev.powerKw)){
      const energy=prev.powerKw*seconds/3600;
      drawn+=Math.max(0,energy);
      recovered+=Math.max(0,-energy);
      covered+=seconds;
    }
    if(Number.isFinite(prev.speedKmh)&&prev.speedKmh>=0){
      const bin=[10,40,70,100].filter(limit=>prev.speedKmh>=limit).length;
      bins[bin]+=seconds;
    }
  }
  return {drawn:covered?drawn:null,recovered:covered?recovered:null,covered,bins};
}

function validTrip(from,to){
  const valid=value=>/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().startsWith(value);
  return valid(from)&&valid(to)&&to>=from&&(Date.parse(to)-Date.parse(from))<=365*86400000;
}

async function trip(pool,carId,from,to,zone){
  const {rows}=await pool.query(`
    with bounds as (select ($2::date::timestamp at time zone $4) at time zone 'UTC' as lo,
      ((($3::date+1)::timestamp at time zone $4) at time zone 'UTC') as hi),
    events as (
      select 'drive' as kind,id,start_date,end_date,distance::float8 as km,null::float8 as kwh,null::float8 as cost
      from drives,bounds where car_id=$1 and end_date>=lo and end_date<hi
      union all
      select 'charge',id,start_date,end_date,null,charge_energy_added::float8,cost::float8
      from charging_processes,bounds where car_id=$1 and end_date>=lo and end_date<hi)
    select *,extract(epoch from end_date-start_date)::float8/60 as minutes from events order by end_date,id`,
    [carId,from,to,zone]);
  return {events:rows};
}

async function destinations(pool,carId,days){
  const {rows}=await pool.query(`
    select case when g.id is not null then 'g'||g.id else 'a'||min(a.id) end as key,
      coalesce(g.name,a.display_name) as name,count(*)::int as visits,max(d.end_date) as last
    from drives d left join geofences g on g.id=d.end_geofence_id left join addresses a on a.id=d.end_address_id
    where d.car_id=$1 and d.end_date>=(now() at time zone 'UTC')-($2::int*interval '1 day')
      and coalesce(g.name,a.display_name) is not null
    group by g.id,case when g.id is null then a.id end,coalesce(g.name,a.display_name)
    order by visits desc,last desc limit 25`,[carId,days]);
  return {places:rows};
}

async function visits(pool,carId,key,days){
  const geofence=key[0]==='g';
  const {rows}=await pool.query(`
    select id,'drive' as kind,end_date,distance::float8 as km
    from drives where car_id=$1 and end_date>=(now() at time zone 'UTC')-($3::int*interval '1 day')
      and ${geofence?'end_geofence_id=$2':'end_geofence_id is null and end_address_id=$2'}
    order by end_date desc,id desc`,[carId,Number(key.slice(1)),days]);
  return {events:rows};
}

async function previousDrive(pool,carId,id){
  // Match both endpoints in order, using saved places first and geocoded addresses otherwise.
  const {rows}=await pool.query(`
    select b.id,b.start_date as start,b.distance::float8 as "distanceKm",
      b.duration_min as "durationMin",b.outside_temp_avg::float8 as "outsideC"
    from drives a join drives b on b.car_id=a.car_id and b.end_date<=a.start_date and b.id<>a.id
    where a.car_id=$1 and a.id=$2
      and (b.start_geofence_id=a.start_geofence_id or
        (a.start_geofence_id is null and b.start_geofence_id is null and b.start_address_id=a.start_address_id))
      and (b.end_geofence_id=a.end_geofence_id or
        (a.end_geofence_id is null and b.end_geofence_id is null and b.end_address_id=a.end_address_id))
    order by b.end_date desc,b.id desc limit 1`,[carId,id]);
  if(!rows.length)return {drive:null};
  const drive=rows[0];
  const samples=await pool.query('select date as at,power as "powerKw" from positions where car_id=$1 and drive_id=$2 order by date,id',[carId,drive.id]);
  drive.profile=drivingProfile(samples.rows);
  return {drive};
}

async function mileage(pool,carId,days,zone){
  const {rows}=await pool.query(`
    select distinct on (day) ((date at time zone 'UTC') at time zone $3)::date::text as day,odometer::float8 as km
    from positions where car_id=$1 and odometer is not null
      and date>=(now() at time zone 'UTC')-($2::int*interval '1 day') order by day,date desc,id desc`,[carId,days,zone]);
  return {points:rows};
}
module.exports={drivingProfile,validTrip,trip,destinations,mileage,visits,previousDrive};
