// Из Клина по Красной на Набережную, через 1-ю Володарскую и Рабочую
// обратно на Красную. Ведём тягач рулём и педалями без перестановки осей.
(withTraffic=false)=>{
  const {truck:t,scene,S}=Main.debug();
  const v=Places.villages.find(v=>v.block);
  const rows=id=>World.tracks.find(r=>r.osm===id).rows;
  const route=[],dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  function append(list,offset=0){
    list.forEach((q,i)=>{
      const a=list[Math.max(i-1,0)],b=list[Math.min(i+1,list.length-1)];
      const k=offset/dist(a,b);
      route.push({x:q.x-(b.z-a.z)*k,z:q.z+(b.x-a.x)*k});
    });
  }
  function highway(u,start){
    const s=v.s0+130+u*.65;
    for(let i=0;i<=36;i++){
      const f=World.edgeFrame(v.e,s+(start?36-i:-i));
      route.push({x:f.x-f.rx*5.7,z:f.z-f.rz*5.7});
    }
  }
  highway(260,true);
  const ramp=rows(238765452),avenue=rows(53024217);
  append(ramp);
  append(avenue.slice(avenue.findIndex(q=>dist(q,ramp.at(-1))<.01)),1.1);
  append(rows(317544485),1.1);
  append([...rows(697850777)].reverse(),1.1);
  append([...rows(53763451)].reverse(),1.1);
  highway(0,false);
  const a=route[0],b=route[1];
  t.placeAt(a.x,a.z,Math.atan2(a.x-b.x,a.z-b.z));
  t.attachTrailer('products',S.company,scene,12);
  const trailerAxles=[...new Set(t.trailer.wheels.map(w=>w.parent.position.z))];
  if(trailerAxles.length!==3)throw Error('Ожидался трёхосный полуприцеп');
  const stop=World.signalStop;
  const seen=new Set();
  if(withTraffic){
    Traffic.clear();Traffic.scale=1;Traffic.setMax(16);
    Traffic.update(.01,t);
    Traffic.cars.splice(0,Traffic.cars.length,...Traffic.cars.filter(c=>c.e.local));
    Traffic.setMax(0);
  }
  let i=0,offPavement={},collisions=[],peak=0;
  // Удерживаем около 3 м/с, цель для руля на 6 м впереди.
  for(let frame=0;frame<6500&&i<route.length-3;frame++){
    for(let j=i+1;j<Math.min(i+10,route.length);j++)if(dist(t,route[j])<dist(t,route[i]))i=j;
    let j=i;
    while(j<route.length-1&&dist(route[j],t)<6)j++;
    const p=route[j],f=t.forward;
    const side=(p.z-t.z)*f.x-(p.x-t.x)*f.z;
    const steer=Math.atan2(2*t.m.wb*side,dist(p,t)**2)/(.6-.49*t.v/26);
    const err=3-t.v;
    const events=t.update(.05,{throttle:Math.min(1,Math.max(0,err)),brake:Math.min(1,Math.max(0,-err)),steer:Math.max(-1,Math.min(1,steer))});
    if(withTraffic){
      World.signalStop=(node,e)=>e.local&&((frame%600<300)!==e.reverse);
      for(const h of Traffic.update(.05,t))if(collisions.length<5)collisions.push([i,'car',h.part]);
      for(const c of Traffic.cars)if(c.e.local&&!c.e.reverse&&dist(c,t)<12)seen.add(c);
    }
    for(const e of events)if(['static','knock'].includes(e.kind)&&collisions.length<3)collisions.push([i,e.kind,e.tag]);
    peak=Math.max(peak,Math.abs(Math.atan2(Math.sin(t.h-t.th),Math.cos(t.h-t.th))));
    const k=t.kingpin;
    for(const [x,z,h,d,name] of [[t.x,t.z,t.h,t.m.wb,'front'],[t.x,t.z,t.h,0,'rear'],...trailerAxles.map(z=>[k.x,k.z,t.th,-z,'trailer'])]){
      for(const w of [-1.1,1.1]){
        const X=x-d*Math.sin(h)+w*Math.cos(h),Z=z-d*Math.cos(h)-w*Math.sin(h);
        const surf=World.groundAt(X,Z).surf;
        if(surf!=='road')offPavement[i]??=[name,surf,Math.round(X),Math.round(Z)];
      }
    }
  }
  World.signalStop=stop;
  return {encounters:seen.size,finished:i>=route.length-3,peakDegrees:Math.round(peak*180/Math.PI),collisions,offPavement};
}
