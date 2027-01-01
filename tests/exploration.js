() => {
  const check=(ok,msg)=>{if(!ok)throw Error(msg)};
  const state={}, progress=()=>World.roadProgress(state);
  const e=World.edges.filter(e=>e.kind==='hw'&&!e.ring).sort((a,b)=>b.len-a.len)[0];
  const point=s=>World.pointOnEdge(e,s),a=point(100),b=point(220);
  const dest=World.mapPoint(b.x,b.z);
  const path=World.pointRoute(a.x,a.z,dest);
  check(Math.abs(path.len-120)<.1,'stop mid-edge');
  check(!progress().done && progress().total>0,'new save');
  for(let i=100;i<=220;i++)World.recordRoad(state,{...point(i),dist:1});
  const covered=progress().done;
  check(Math.abs(covered-120)<=2,'distance '+covered);
  for(let i=220;i>=100;i--)World.recordRoad(state,{...point(i),dist:1});
  check(covered===progress().done,'duplicate miles');
  World.recordRoad(state,{...point(450),dist:1});
  check(covered===progress().done,'teleport');
  const stored=JSON.parse(JSON.stringify({...state,waypoint:dest}));
  check(World.roadProgress(stored).done===covered && World.restorePoint(stored.waypoint).key===dest.key,'restore');
  const canvas=document.createElement("canvas");canvas.width=canvas.height=184;
  const g=canvas.getContext("2d");
  for(const rotate of [true,false]){
    const player={...point(160),h:.7}, visited=World.nearbyProgress(stored,player.x,player.z,110);
    check(visited.length===1,"nearby");
    MapView.drawMini(g,184,{player,visited,route:path.pts,t:0,scale:1,discovered:[],rotate});
    const data=g.getImageData(0,0,184,184).data;let green=0;
    for(let i=0;i<data.length;i+=4)if(data[i]===17&&data[i+1]===148&&data[i+2]===108)green++;
    check(green>15,"missing explored layer "+green);
  }
  const city=CITY.msk.depot;
  for(const f of World.pickups.values()){
    const p=World.mapPoint(f.drop.x,f.drop.z);
    check(p.key.startsWith('t/') && Math.hypot(p.x-f.drop.x,p.z-f.drop.z)<1,'pickup '+f.osm);
    const r=World.pointRoute(city.x,city.z,p);
    check(r && r.pts.length>2 && r.pts.at(-1).x===p.x,'rural route '+f.osm);
  }
  for(const n of World.nodes.filter(n=>n.kind==='exit')){
    const p=World.mapPoint(n.x,n.z);
    check(Math.hypot(p.x-n.x,p.z-n.z)>14,'barrier '+n.id);
  }
  const far=World.mapPoint(-8000,8000);
  check(World.pointRoute(city.x,city.z,far)?.len>0,'off road');
  return {covered,network:progress().total,fields:World.pickups.size};
}
