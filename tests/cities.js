() => {
  const v=CITY.vld;
  if(World.cityMask(v.x,v.z)<.9 || World.cityMask(v.x+95,v.z+73)>.1 ||
     World.cityMask(v.x+125,v.z-100)<.8)throw Error('Граница Владимира');
  if(World.riverNear(v.x,v.z,150).d<65)throw Error('Клязьма в центре Владимира');
  for(const r of World.riverLines)for(const p of r.pts){
    if(Math.abs(p.x-v.x)<285 && Math.abs(p.z-v.z)<220 && World.terrainH(p.x,p.z)>=p.y)
      throw Error('Перекрыто русло '+p.x+' '+p.z);
  }
  let buildings=0, aligned=0;
  const coverage={};
  for(const c of CITIES){
    const survey=CITY_SURVEY[c.id];
    if(!survey?.roads.length || !survey.houses.length) throw Error('Нет данных '+c.id);
    coverage[c.id]=c.mapped.length;
    for(const {id,x,z,w,d,ry} of c.mapped){
      if(!survey.houses.some(([dx,dz,,,a,,fid])=>fid===id && a===ry &&
         Math.hypot(x-c.x-dx,z-c.z-dz)<.01)) throw Error('Смещение здания '+c.id);
      const cs=Math.cos(ry), sn=Math.sin(ry);
      for(const u of [-w/2,0,w/2]) for(const v of [-d/2,0,d/2]){
        const px=x+u*cs+v*sn, pz=z-u*sn+v*cs;
        const road=World.roadAt(px,pz,20);
        if((road && road.d<road.e.hw) || World.isWater(px,pz,-.4))
          throw Error('Здание на дороге или в воде '+c.id+' '+id);
      }
      buildings++;
    }
  }
  for(const e of World.edges.filter(e=>e.surveyStreet)){
    const a=World.nodeById[e.a], b=World.nodeById[e.b];
    const start=e.pts[0], end=e.pts.at(-1);
    if(Math.hypot(start.x-a.x,start.z-a.z,end.x-b.x,end.z-b.z)>.01)
      throw Error('Разрыв улицы '+e.surveyStreet);
    for(let i=1;i<e.pts.length;i++){
      const p=e.pts[i-1], q=e.pts[i];
      if(Math.abs(e.cum[i]-e.cum[i-1]-Math.hypot(q.x-p.x,q.z-p.z))>.01)
        throw Error('Длина улицы '+e.surveyStreet);
    }
    aligned++;
  }
  if(aligned<10 || Object.values(coverage).some(n=>!n)) throw Error('Нет объектов по карте');
  const links=CITIES.flatMap(c=>c.links);
  for(const {rows,name} of links){
    const mid=rows[rows.length>>1], goal=World.mapPoint(mid.x,mid.z);
    if(!goal.key.startsWith('t/') || Math.hypot(goal.x-mid.x,goal.z-mid.z)>.1)
      throw Error('Проезд вне навигации '+name);
    for(const p of [rows[0],rows.at(-1)]){
      const r=World.roadAt(p.x,p.z,14), route=World.pointRoute(r.x,r.z,goal);
      if(!route || route.len>rows.length+14 || Math.abs(r.d-r.e.hw)>.25)
        throw Error('Разрыв примыкания '+name);
    }
    for(const p of rows){
      if(World.collideCircle(p.x,p.z,2.8)||World.groundAt(p.x,p.z).surf!=='road'||
          World.isWater(p.x,p.z,-.35))throw Error('Перекрыт проезд '+name);
    }
  }
  if(links.length<8) throw Error('Пропали городские проезды');
  let shops=0,walks=0,cottages=0,gates=0;
  for(const c of CITIES){
    const data=CITY_SURVEY[c.id];
    for(const {x,z,store,walk} of [...c.mapped,...c.cottages]){
      if(store){
        if(!walk || !data.stores.some(([dx,dz,type,name,id])=>id===store.id &&
          type===store.kind && name===store.name && Math.hypot(x-c.x-dx,z-c.z-dz)<.01))
          throw Error('Неверная привязка вывески '+c.name);
        shops++;
      }
      if(!walk)continue;
      const end=walk.at(-1), r=World.roadAt(end.x,end.z,20);
      if(!r || Math.abs(r.d-r.e.hw-World.WALK)>.35)throw Error('Обрыв дорожки '+c.name);
      for(const p of walk){
        if(World.accessAt(p.x,p.z,.4)!==undefined || World.collideCircle(p.x,p.z,.48) || World.isWater(p.x,p.z))
          throw Error('Перекрыт вход '+c.name+' '+p.x+' '+p.z);
      }
      walks++;
    }
    for(const p of c.cottages){
      if(!data.cottages.some(([x,z,ry,,id])=>id===p.id && ry===p.ry &&
         Math.hypot(p.x-c.x-x,p.z-c.z-z)<.01)) throw Error('Смещён дом '+c.name);
      if(p.walk)gates++;
      cottages++;
    }
  }
  if(!shops || !walks || !cottages || Tex.signs2.overflow)throw Error('Ошибка застройки');
  let stops=0, trees=0;
  for(const c of CITIES){
    for(const {x,z,e,s,side,id,name} of c.stops){
      const src=CITY_SURVEY[c.id].stops.find(q=>q[3]===id && q[2]===name);
      const f=World.edgeFrame(e,s);
      if(!src || Math.hypot(x-c.x-src[0],z-c.z-src[1])>16 ||
         ((c.x+src[0]-f.x)*f.rx+(c.z+src[1]-f.z)*f.rz)*side<0)
        throw Error('Смещена остановка '+name);
      if(e.entries?.some(p=>Math.abs(p.s-s)<16+p.mouth) || s<e.trimA+16 || s>e.len-e.trimB-16)
        throw Error('Остановка у выезда '+name);
      for(let u=-4;u<=4;u++){
        const a=World.edgeFrame(e,s+u), d=side*(e.hw+1);
        if(World.collideCircle(a.x+a.rx*d,a.z+a.rz*d,.44))throw Error('Закрыт тротуар '+name);
      }
      stops++;
    }
    for(const {x,z} of c.streetTrees){
      if(World.accessAt(x,z,2)!==undefined || c.stops.some(q=>Math.hypot(q.x-x,q.z-z)<11))
        throw Error('Дерево на выезде или у павильона '+c.name);
      trees++;
    }
  }
  if(!stops||!trees)throw Error('Пропали остановки или деревья');
  return {stops,trees,buildings,aligned,coverage,links:links.length,shops,walks,cottages,gates};
}
