()=> {
 const e=World.edges.find(e=>e.kind==='hw' && e.lanes.length===2 && !e.works && !e.ring && e.len>900);
 // Run each direction with a free lane, a fast car behind and a trailer beside us.
 const res=[];
 for(const dir of [1,-1])for(const mode of ['pass','fast','trailer']){
   const frame=s=>World.edgeFrame(e,dir>0?s:e.len-s);
   function car(s,lane,v,type='sedan'){
     const f=frame(s),x=f.x+dir*f.rx*e.lanes[lane],z=f.z+dir*f.rz*e.lanes[lane];
     return {e,dir,s,x,z,tx:f.tx*dir,tz:f.tz*dir,h:Math.atan2(-f.tx*dir,-f.tz*dir),y:f.y,lane,v,vmax:v,type,turn:null,hit:0,color:'#ffffff'};
   }
   const a=car(150,1,25),b=car(211,1,14,'lorry'),fast=car(111,0,34);
   Traffic.scale=1;Traffic.cars.length=0;Traffic.cars.push(a,b);Traffic.setMax(2);
   let circles=[];
   const f=frame(300),player={x:f.x,z:f.z,v:18,forward:{x:0,z:0},circles:()=>circles};
   let first=-1,change=-1,passed=false,right=false,lights=0,off=false;
   const lamps=Main.debug().scene.getObjectByName('traffic-indicators');
   for(let i=0;i<(mode==='pass'?475:35);i++){
     // Introduce the obstruction after the signal starts.
     if(i===10 && mode==='fast'){Traffic.setMax(3);Traffic.cars.push(fast)}
     if(mode==='trailer' && i>=10)circles=[{...car(a.s-6,0,18),r:1.3,part:'trailer'}];
     Traffic.update(.04,player);
     if(a.indicator===-1 && first<0)first=i;
     if(a.change && change<0)change=i;
     if(a.lane===0 && a.s>b.s)passed=true;
     if(passed && a.lane===1)right=true;
     if(i===2||i===14){Traffic.render(0);if(i===2)lights=lamps.count;else off=lamps.count===0}
   }
   res.push([dir,mode,first,change,passed,right,lights,off,a.indicator,a.s-b.s]);
 }
 return res;
}
