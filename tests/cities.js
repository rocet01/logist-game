() => {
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
  return {buildings,aligned,coverage};
}
