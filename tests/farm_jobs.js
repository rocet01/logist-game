() => {
  const {truck:t,S}=Main.debug(), farms=Places.sites.filter(f=>f.kind==='farm');
  function check(ok,msg){if(!ok)throw new Error(msg)}
  const offered=new Set();
  for(const city of CITIES){
    const seen=new Set();
    for(let i=0;i<=farms.length;i++){
      const jobs=Game.boardFor(city.id).filter(j=>j.farmId);
      check(jobs.length===1,city.name);
      const j=jobs[0],f=Game.farmFor(j),p=city.depot;
      if(seen.has(j.farmId))break;
      seen.add(j.farmId); offered.add(j.farmId);
      const r=World.farmRoute(p.x,p.z,f);
      check(r.len===j.dist && j.km===Math.round(r.len*KM_PER_M),'distance');
      check(r.legs.at(-1).to===f.s && Game.inFarm(f,r.pts.at(-1)),'access');
      check(f.drive.rows.every((q,k)=>q.x===r.pts.at(k-f.drive.rows.length-1).x),'drive');
      const back=World.fromFarm(f,city);
      check(back.pts[0]===f.drop && back.pts.at(-1).x===p.zones[0].x,'return destination');
      check(f.drive.rows.every((q,k)=>back.pts[f.drive.rows.length-k]===q),'return via gate');
      Game.refreshBoard(true,city.id);
    }
  }
  check(offered.size===farms.length,'missing farms');
  const job=Game.boardFor('msk').find(j=>j.farmId),f=Game.farmFor(job);
  S.waypoint='ngn';
  Game.acceptJob(job.id);
  check(!S.waypoint && S.job.stage==='pickup','pickup');
  Game.loadCargo();
  check(Game.farmFor(JSON.parse(localStorage.getItem('logist3d_save_v1')).job)===f,'save');
  const before=S.stats.deliveries;
  for(const p of [CITY[job.to].depot.zones[0],farms.find(a=>a!==f).drop,f.drive.rows[15]]){
    t.placeAt(p.x,p.z,0);
    check(!['dock','unload'].includes(Game.interaction(t)?.kind),'wrong destination');
    Game.unloadCargo({truck:t});
    check(S.job,'early payment');
  }
  t.placeAt(f.drop.x,f.drop.z,f.ry+Math.PI);
  t.v=5; Game.unloadCargo({truck:t}); t.v=0;
  check(Game.interaction(t)?.kind==='unload','yard');
  Game.unloadCargo({truck:t}); Game.unloadCargo({truck:t});
  check(!S.job && !t.trailer && S.stats.deliveries===before+1 && S.lastResult.pay===Math.round(job.reward*1.1),'payment');
  check(Game.boardFor('msk').some(j=>j.farmId && j.farmId!==job.farmId),'rotation');
  const offer=S.milkOffer,pay=S.lastResult.pay;
  check(Game.interaction(t)?.kind==='milk' && offer.to===job.from,'backhaul');
  check(JSON.parse(localStorage.getItem('logist3d_save_v1')).milkOffer.id===offer.id,'saved offer');
  t.placeAt(f.ox,f.oz,0);
  check(!Game.takeMilk(t,offer.id),'outside farm');
  t.placeAt(f.drop.x,f.drop.z,0);
  t.v=6;
  check(!Game.takeMilk(t,offer.id),'moving');
  t.v=0;
  check(Game.takeMilk(t,offer.id) && !Game.takeMilk(t,offer.id),'unique pickup');
  check(t.trailer && S.job.cargo==='milk' && S.job.stage==='deliver' && !S.milkOffer,'attached');
  check(Game.originName(S.job)===f.name && Game.destName(S.job)===CITY.msk.name,'labels');
  check(!['dock','unload'].includes(Game.interaction(t)?.kind),'no instant delivery');
  Game.unloadCargo({truck:t});
  check(S.job && S.stats.deliveries===before+1,"no payment at origin");
  const depot=CITY.msk.depot.zones[0];
  t.placeAt(depot.x,depot.z,0);
  check(Game.interaction(t)?.kind==='unload','warehouse');
  Game.unloadCargo({truck:t});
  check(S.stats.deliveries===before+2 && !S.milkOffer && !S.job && S.lastResult.pay===Math.round(offer.reward*1.1),'return payment');
  const milk=S.lastResult.pay;
  for(const farm of farms){
    t.placeAt(farm.drop.x,farm.drop.z,farm.ry);t.v=0;
    check(farm.guide && Game.interaction(t)?.kind==="milk" && Game.milkAt(t).originFarmId===farm.farmId,"pickup "+farm.name);
  }
  const local=Game.milkAt(t);
  check(Game.takeMilk(t,local.id) && t.trailer,"direct loading");
  const dest=CITY[local.to].depot.zones[0];
  t.placeAt(dest.x,dest.z,0);Game.unloadCargo({truck:t});
  check(!S.job && S.stats.deliveries===before+3,"direct delivery");
  return {farms:offered.size,km:job.km,pay,milk};
}
