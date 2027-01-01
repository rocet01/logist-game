() => {
  const truck=Main.debug().truck;
  const results=[];
  Traffic.setMax(1);
  Traffic.scale=1;
  for(const dir of [1,-1]){
    const distance=p=>dir>0?p.s-p.e.trimA:p.e.len-p.e.trimB-p.s;
    const site=CITIES.flatMap(c=>c.stops).filter(p=>p.side===dir && p.e.kind!=='street')
      .sort((a,b)=>distance(b)-distance(a))[0];
    if(!site || distance(site)<37)throw Error('Нет подхода к остановке');
    const {e,s,name}=site, lane=e.lanes.length-1, target=dir>0?s:e.len-s;
    const f=World.edgeFrame(e,s-dir*32), d=dir*e.lanes[lane];
    truck.placeAt(f.x+100,f.z+40,0);
    for(const type of ['paz','bus','sedan']){
      const car={e,s:target-32,lane,dir,type,v:10,vmax:12,turn:null,hit:0,
        x:f.x+d*f.rx,z:f.z+d*f.rz,y:f.y,tx:f.tx*dir,tz:f.tz*dir,h:Math.atan2(-f.tx*dir,-f.tz*dir)};
      Traffic.cars.length=0;
      Traffic.cars.push(car);
      let waiting=0;
      for(let i=0;i<400 && car.s<target+5;i++){
        Traffic.update(.04,truck,720);
        if(car.v<.1 && Math.abs(car.s-target)<.75)waiting+=.04;
      }
      if(car.s<target+5 || (type==='sedan'?waiting>0:Math.abs(waiting-5)>.2))
        throw Error(name+' '+type+' остановка '+waiting+' пройдено '+(car.s-target));
      results.push({name,type,dir,waiting:waiting.toFixed(1)});
    }
  }
  return results;
}
