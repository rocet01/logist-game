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
  return {routes,roads:World.realRoads};
}
