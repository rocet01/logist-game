()=>{const truck=Main.debug().truck;
 if(!truck.trailer)truck.attachTrailer('products','СеверТранс',Main.debug().scene,9);
 const cafes=Places.sites.filter(a=>a.kind==='cafe');
 let road=0,spot=0,blocked=[],gasBlocked=[],onPad=0;
 for(const [i,c] of cafes.entries()){
   const r=Places.rest[i];
   if(Game.restSpot({x:c.ox,z:c.oz})===r)road++;
   if(Game.restSpot(r)===r)spot++;
   const path=u=>{let k=Math.min(1,Math.max(0,(Math.abs(u)-5)/32)),v=-(c.e.hw+8.05-2)*k*k*(3-2*k);return [r.x+u*r.cs+v*r.sn,r.z-u*r.sn+v*r.cs]};
   for(let u=-36;u<=36;u+=.5){
     const [x,z]=path(u),[a,b]=path(u+.1);
     truck.placeAt(x,z,Math.atan2(x-a,z-b));
     const hit=truck.circles().find(q=>World.collideCircle(q.x,q.z,q.r));
     if(hit){const o=World.collideCircle(hit.x,hit.z,hit.r).o;blocked.push([i,u,hit.part,o.tag,Math.round((o.x-r.x)*r.cs-(o.z-r.z)*r.sn),Math.round((o.x-r.x)*r.sn+(o.z-r.z)*r.cs)]);break}
   }
 }
 for(const pd of World.pads.filter(p=>p.roadside)){
   const fuel=pd.zones[0];if(Game.restSpot(fuel)?.kind==='gas')onPad++;
   for(let u=-10;u<=4;u+=.5){
     truck.placeAt(fuel.x+u*pd.ux,fuel.z+u*pd.uz,Math.atan2(-pd.ux,-pd.uz));
     if(truck.circles().some(c=>World.collideCircle(c.x,c.z,c.r))){gasBlocked.push(pd.id);break}
   }
 }
 // Проверяем покрытие и свободную ось улиц Завидова и Солнечногорска, включая общие узлы.
 const streets=[125458690,300655556,680561985,680561984,1489706034,125456275,585510788,125456271,125456272,28876993,259715424].map(osm=>
   World.tracks.find(t=>t.osm===osm).rows);
 const tracks=[255435309,680561927,283588780,503749675,852152979].map(osm=>
   World.tracks.find(t=>t.osm===osm).rows);
 const fields=tracks.every(rows=>rows.every((q,i)=>{
   const prev=rows[i-1];
   if(World.isWater(q.x,q.z,-.5)||World.collideCircle(q.x,q.z,3.1))return false;
   if(i>2 && World.unpavedHeight(q.x,q.z)===undefined)return false;
   return !prev||Math.abs(q.h-prev.h)<.18*Math.hypot(q.x-prev.x,q.z-prev.z);
 }));
 const sol=Places.villages.find(v=>v.mall),mall=sol.mall;
 for(const [osm,side] of [[88123780,1],[4450630027,1],[3232203739,-1],[1814244927,-1]]){
   const q=sol.landmarks.find(p=>p.osm===osm);
   const base=World.edgeFrame(sol.e,q.s);
   const lateral=(q.x-base.x)*base.rx+(q.z-base.z)*base.rz;
   if(lateral*side<sol.e.hw+8||World.isWater(q.x,q.z,-.5)||
      World.collideCircle(q.x,q.z,.5)?.o.tag!=='bld')throw Error('Красная улица '+osm);
 }
 if(Tex.signs2.y+Tex.signs2.rowH>Tex.signs2.h)throw Error('Переполнение атласа вывесок');
 const mallClear=(u,d)=>{
   const {x,z}=mall.T(u,d);
   return World.groundAt(x,z).surf==='road'&&!World.collideCircle(x,z,2)&&!World.isWater(x,z,-.5);
 };
 for(let d=1;d<=41;d++)if(!mallClear(0,d))throw Error('Ухова '+d);
 for(let u=-58;u<=0;u++)if(!mallClear(u,14.5))throw Error('ТРЦ '+u);
 for(const [u,d] of mall.outline){
   const {x,z}=mall.T(u,d);
   if(World.isWater(x,z,-.5))throw Error('ТРЦ пересекает реку');
 }
 const clear=fields&&streets.every(rows=>rows.every(q=>
   !World.collideCircle(q.x,q.z,3.25)&&World.groundAt(q.x,q.z).surf==='road'));
 const [school,,,,extension,festival,club,nova,olympic,industrial,access]=streets;
 const meets=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)<.01 && Math.abs(a.h-b.h)<.06;
 const edgesClear=industrial.every(q=>q.edges.every(([x,y,z])=>y>World.terrainH(x,z)));
 const joined=edgesClear && industrial.some(q=>meets(q,access[0])) && meets(access.at(-1),tracks[4][0]) &&
   meets(school.at(-1),extension[0]) && extension.some(q=>meets(q,club[0])) &&
   meets(extension.at(-1),olympic.at(-1)) && meets(extension.at(-1),tracks[1][0]) &&
   nova.some(q=>meets(q,olympic[0])) && nova.some(q=>meets(q,tracks[2][0])) &&
   meets(nova.at(-1),tracks[3][0]) &&
   meets(club.at(-1),festival.at(-1)) && streets.slice(2,4).every(rows=>[rows[0],rows.at(-1)].every(q=>
   streets.slice(0,2).some(line=>line.some(p=>Math.hypot(p.x-q.x,p.z-q.z)<.01))));
 return {clear,joined,road,spot,total:cafes.length,blocked,gasBlocked,onPad,gas:World.pads.filter(p=>p.roadside).length,atlas:[Tex.signs.y+Tex.signs.rowH,Tex.signs.h]}
}
