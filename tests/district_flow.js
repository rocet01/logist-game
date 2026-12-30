// Четыре минуты в Солнечногорске. Одну машину учитываем один раз
// от съезда с Красной до возвращения в поток.
()=>{
  const v=Places.villages.find(v=>v.block);
  const observer={...v.block.at(155,165),forward:{x:1,z:0},circles:()=>[]};
  const originalStop=World.signalStop,random=Math.random;
  let seed=111,peak=0,quiet=0,longest=0;
  const directions=new Set();
  let closest=Infinity;
  const entered=new Set(),returned=new Set(),approaching=new Set();
  Traffic.clear();Traffic.scale=1;Traffic.setMax(20);
  try{
    Math.random=()=> (seed=seed*16807%2147483647)/2147483647;
    for(let frame=0;frame<4800;frame++){
      World.signalStop=(nd,e)=>e.local&&((frame%600<300)!==e.reverse);
      Traffic.update(.05,observer);
      peak=Math.max(peak,Traffic.cars.length);
      let active=false;
      for(const c of Traffic.cars){
        if(c.toDistrict)approaching.add(c);
        if(c.e.local){
          if(returned.has(c))throw Error('Повторный въезд на Рабочую');
          directions.add(c.e.reverse);
          for(const other of Traffic.cars){
            if(other.e.local&&other.e!==c.e)
              closest=Math.min(closest,Math.hypot(c.x-other.x,c.z-other.z));
          }
          entered.add(c);active=true;
        }else if(entered.has(c))returned.add(c);
      }
      quiet=active?0:quiet+.05;
      longest=Math.max(longest,quiet);
    }
    return {peak,longest,directions:directions.size,closest,entered:entered.size,returned:returned.size,
      arrivals:[...entered].filter(c=>approaching.has(c)).length};
  }finally{
    World.signalStop=originalStop;Math.random=random;Traffic.clear();
  }
}
