() => {
  const rand=Math.random;
  let seed=921;
  Math.random=()=> (seed=seed*16807%2147483647)/2147483647;
  Traffic.setMax(16);
  const city=CITY.msk;
  const road=World.edges.filter(e=>e.kind==='hw'&&!e.works).sort((a,b)=>b.len-a.len)[0];
  const rural=World.edgeFrame(road,road.len/2);
  function sample(where,hour,scale=1){
    const player={x:where.x,z:where.z,forward:{x:1,z:0},circles:()=>[]};
    Traffic.clear();
    Traffic.scale=scale;
    for(let i=0;i<55;i++)Traffic.update(.02,player,hour*60);
    return Traffic.cars.slice();
  }
  const counts=[2,8,12,18,26].map(h=>sample(city,h).length);
  const low=sample(city,8,.55).length,high=sample(city,18,1.6).length;
  const peak=sample(city,8);
  Traffic.update(.02,{...city,forward:{x:1,z:0},circles:()=>[]},2*60);
  const retained=peak.every(c=>Traffic.cars.includes(c));
  function stats(where,hour){
    let trucks=0,highway=0,inbound=0,radial=0;
    for(let i=0;i<26;i++)for(const c of sample(where,hour)){
      if(c.e.kind==='hw'){
        highway++;
        if(['semi','lorry','tipper'].includes(c.type))trucks++;
      }
      const dx=city.x-c.x,dz=city.z-c.z;
      const dot=(dx*c.tx+dz*c.tz)/Math.hypot(dx,dz);
      if(Math.abs(dot)>.65){radial++;if(dot>0)inbound++}
    }
    return {trucks:trucks/highway,inbound:inbound/radial};
  }
  const result={counts,low,high,retained,morning:stats(city,8).inbound,evening:stats(city,18).inbound,
                dayTrucks:stats(rural,12).trucks,nightTrucks:stats(rural,2).trucks};
  function fleet(where,hour){
    const types=new Set();
    for(let i=0;i<20;i++)for(const c of sample(where,hour)){
      if(c.type==='paz' && c.e.kind==='street')throw Error('ПАЗ на узкой улице');
      if(['paz','routeVan','bus','loaf','tipper'].includes(c.type))types.add(c.type);
    }
    return [...types];
  }
  result.klin=fleet(CITY.kln,9);
  result.moscow=fleet(city,12);
  result.night=fleet(CITY.kln,2);
  const plant=Places.sites.find(a=>a.kind==='factory');
  result.industrial=fleet(plant,11);
  Math.random=rand;
  return result;
}
