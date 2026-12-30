// Изолированный прогон от правого ряда М-10 до возврата в поток.
(reverse)=>{
  reverse=Boolean(reverse);
  const v=Places.villages.find(v=>v.block);
  const observer={...v.block.at(250,0),forward:{x:1,z:0},circles:()=>[]};
  Traffic.clear();Traffic.setMax(16);Traffic.scale=1;
  Traffic.update(.05,observer);
  const car=Traffic.cars.find(c=>c.e.local&&c.e.reverse===reverse);
  const path=car.e,road=path.hwy;
  for(let s=0;s<path.len;s+=.2){
    const p=World.pointOnEdge(path,s);
    for(const d of [-1,1]){
      if(World.groundAt(p.x-p.tz*d,p.z+p.tx*d).surf!=='road')throw Error('Колёса на обочине '+s);
    }
  }
  if(path.signalNode.signal.axis.get(path)!==(reverse?0:1))throw Error('Чужая фаза светофора');
  const highway=(s,speed)=>{
    const p=World.pointOnEdge(road,road.len-s),d=road.lanes[1];
    return {e:road,s,v:speed,vmax:20,lane:1,dir:-1,x:p.x+p.tz*d,z:p.z-p.tx*d,
      tx:-p.tx,tz:-p.tz,y:p.y,h:Math.atan2(p.tx,p.tz),type:'sedan',hit:0};
  };
  Traffic.clear();Traffic.setMax(2);
  Object.assign(car,highway(path.start-70,15));
  if(reverse)car.toDistrict=path;
  Traffic.cars.push(car);
  const other=highway(path.start-160,0);
  Traffic.cars.push(other);
  const saved=World.signalStop;
  const blink=new Set();
  let entered=false,red=false,yielded=false,merged=false,maxAngle=0;
  // Второй автомобиль оставляем в правом ряду у места слияния.
  World.signalStop=(node,e)=>e===path&&!red;
  try{
    for(let i=0;i<3000;i++){
      if(entered&&!yielded)Object.assign(other,highway(path.finish-9,0),{vmax:0,stuckT:0});
      const h=car.h;
      Traffic.update(.05,observer);
      if(!car.e.local){
        if(entered){merged=car.e===road&&car.dir===-1&&car.lane===1;break;}
        continue;
      }
      entered=true;
      if(car.indicator)blink.add(car.indicator);
      maxAngle=Math.max(maxAngle,Math.abs(Math.atan2(Math.sin(car.h-h),Math.cos(car.h-h))));
      if(World.groundAt(car.x,car.z).surf!=='road'||World.collideCircle(car.x,car.z,1.35))
        throw Error('Съезд с полосы на '+car.s);
      if(!red&&car.v<.1&&Math.abs(path.bends[reverse?1:2].start-car.s-6)<1)red=true;
      if(!yielded&&car.v<.1&&Math.abs(path.bends[3].start-car.s-5)<1){
        yielded=true;other.vmax=18;
      }
    }
    if(!blink.has(1)||blink.has(-1)!==reverse)throw Error('Неверное направление поворотника');
    return {entered,red,yielded,merged,maxAngle};
  }finally{World.signalStop=saved;Traffic.clear();}
}
