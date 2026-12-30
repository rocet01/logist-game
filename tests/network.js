() => {
  if (World.realRoads !== ROADS.length)
    throw Error('Часть трасс заменена процедурными кривыми');
  for (const [a,b] of ROADS) {
    const shape = ROAD_SHAPES[a+'-'+b];
    if (!shape?.length || !shape.every(p=>p.length===2 && p.every(Number.isFinite)))
      throw Error('Нет координат маршрута '+a+'-'+b);
  }
  const junctions = {
    j7:['М-7','М-7','А-108'], j5:['М-5','М-5','А-108','А-108'],
    j2:['М-2','М-2','А-108'], tuma:['Р-132','Р-132','61К-001']
  };
  for (const [id,roads] of Object.entries(junctions)) {
    const n=World.nodeById[id];
    if (!n || n.adj.map(q=>q.e.label).sort().join()!==roads.sort().join())
      throw Error('Неверная развилка '+id);
  }
  let routes=0;
  for (const a of CITIES) for (const b of CITIES) {
    if (a===b) continue;
    const r=World.route(a.depot.x,a.depot.z,b.node);
    if (!r?.legs.length || !(r.total>0 && Number.isFinite(r.total)))
      throw Error('Нет пути '+a.name+' — '+b.name);
    routes++;
  }
  for (const e of World.edges) {
    if (!['hw','road'].includes(e.kind)) continue;
    for (const p of e.pts) {
      const hit=World.collideCircle(p.x,p.z,1.5);
      if (!hit) continue;
      const border=[e.a,e.b].some(id=>{
        const n=World.nodeById[id];
        return n.kind==='exit' && Math.abs(Math.hypot(p.x-n.x,p.z-n.z)-14)<3;
      });
      if (!border || hit.o.tag!=='barrier')
        throw Error('Препятствие '+hit.o.tag+' на '+e.a+' — '+e.b);
    }
  }
  // Проверяем после расстановки заборов, домов, опор и дорожных знаков.
  const villages=Places.villages.filter(v=>v.fieldRoads?.length);
  const exits=new Set();
  let paved=0;
  for (const v of villages) for (const {osm,node,highway,s,side,surface} of v.fieldRoads) {
    const track=World.tracks.find(t=>t.osm===osm);
    if (!node || !highway || !track || track.paved!==Boolean(surface) || exits.has(osm))
      throw Error('Ошибка привязки съезда '+osm);
    exits.add(osm);
    if (track.paved) paved++;
    const start=Places.at(v.e,s,side,v.e.hw), first=track.rows[0];
    if (!v.e.entries.some(a=>a.s===s&&a.side===side) ||
        Math.hypot(start.x-first.x,start.z-first.z)>.01 || Math.abs(start.p.y-first.h)>.01)
      throw Error('Разрыв съезда '+osm);
    track.rows.forEach((p,i)=>{
      const a=track.rows[i-1];
      if (World.collideCircle(p.x,p.z,2.7) || World.isWater(p.x,p.z,-.4) ||
          (i && World.groundAt(p.x,p.z).surf!==(track.paved?'road':'dirt')) ||
          (a && Math.abs(p.h-a.h)>.131*Math.hypot(p.x-a.x,p.z-a.z)))
        throw Error('Препятствие, покрытие или уклон '+v.name+' '+osm+' на точке '+i);
    });
  }
  if (villages.length!==Places.villages.filter(v=>!v.zavidovo&&!v.block).length || exits.size<63 || paved<4) throw Error('Потеряны сельские съезды');
  return {routes,roads:World.realRoads,settlements:villages.length,dirtWays:exits.size-paved,paved};
}
