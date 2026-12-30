() => {
  const {truck:t,S}=Main.debug();
  const check=(ok,msg)=>{if(!ok)throw Error(msg)};
  const fields=[...World.pickups.values()];
  check(fields.length===Places.villages.reduce((n,v)=>n+(v.fieldRoads?.length||0),0),'missing pickup');
  const cargo=new Set();
  for(const f of fields){
    const id='field/'+f.osm;
    check(Game.fieldWaypoint(id)===f,'map key');
    const path=World.farmRoute(CITY.msk.depot.x,CITY.msk.depot.z,f);
    check(path && path.legs.at(-1).to===f.s && path.pts.at(-1).x===f.drop.x,'access '+id);
    t.placeAt(f.drop.x,f.drop.z,f.pose.h);
    const j=Game.fieldOffer(t);
    check(j && j.fieldId===f.osm && Game.interaction(t)?.kind==='field','offer '+id);
    cargo.add(j.cargo);
    check(World.fromFarm(f,CITY[j.to]).len===j.dist && j.reward>0,'price '+id);
  }
  const f=fields.at(-1),before=S.stats.deliveries;
  Main.setWaypoint('field/'+f.osm);
  t.v=4;
  check(!Game.takeField(t,f.osm),'moving');
  t.v=0;
  check(Game.takeField(t,f.osm)&&!Game.takeField(t,f.osm),'single pickup');
  check(!S.waypoint && t.trailer && !t.circles().some(p=>World.collideCircle(p.x,p.z,p.r)),'clear');
  check(Game.pickupOrigin(JSON.parse(localStorage.getItem('logist3d_save_v1')).job)===f,'save');
  Game.unloadCargo({truck:t});
  check(S.job && S.stats.deliveries===before,'no early payout');
  const depot=CITY[S.job.to].depot.zones[0];
  t.placeAt(depot.x,depot.z,0);
  Game.unloadCargo({truck:t});
  check(!S.job && !t.trailer && S.stats.deliveries===before+1,'payment');
  return {pickups:fields.length,cargo:[...cargo],pay:S.lastResult.pay};
}
