()=>{const truck=Main.debug().truck;
 if(!truck.trailer)truck.attachTrailer('products','СеверТранс',Main.debug().scene,9);
 // Въезды на фермы и бетонный двор после расстановки техники и оград.
 const farms=Places.sites.filter(f=>f.kind==='farm');
 const mapped=new Set();
 for(const f of farms){
   const {rows,paved,source}=f.drive;
   if(source){
     if(!source.area||!source.node||mapped.has(source.way))throw Error('Привязка подъезда '+f.e.a);
     mapped.add(source.way);
   }
   const at=(u,d)=>Places.at(f.e,f.s,f.sg,f.e.hw+d,u);
   for(const [p,d,h] of [[rows[0],0,f.oy],[rows.at(-1),32,f.h+.09]]){
     const q=at(0,d);
     if(Math.hypot(q.x-p.x,q.z-p.z)>.01||Math.abs(h-p.h)>.01)throw Error('Стык фермы '+f.e.a);
   }
   for(const [i,p] of rows.entries()){
     const a=rows[i-1],next=rows[i+1];
     if(a&&next&&Math.hypot(next.x-2*p.x+a.x,next.z-2*p.z+a.z)*p.w>.66)
       throw Error('Излом кромки подъезда '+f.e.a);
     if(World.collideCircle(p.x,p.z,2.7)||World.isWater(p.x,p.z,-.4)||
        (i>0&&i<rows.length-1&&World.groundAt(p.x,p.z).surf!==(paved?'road':'dirt'))||
        (a&&Math.abs(p.h-a.h)>.13*Math.hypot(p.x-a.x,p.z-a.z)))
       throw Error('Подъезд к ферме '+f.e.a+' '+i);
   }
   for(const [l,r,a,b] of f.yard)for(let u=l+.5;u<r;u+=2)for(let d=a+.5;d<b;d+=2){
     const {x,z}=at(u,d),g=World.groundAt(x,z);
     if(g.surf!=='road'||Math.abs(g.h-f.h-.09)>.01||World.terrainH(x,z)>f.h+.07||World.unpavedHeight(x,z)!==undefined)
       throw Error('Покрытие фермы '+f.e.a+' '+u+' '+d);
   }
   for(let d=40;d<=62;d+=2){
     const p=at(0,d);
     truck.placeAt(p.x,p.z,f.ry+Math.PI);
     if(truck.circles().some(q=>World.collideCircle(q.x,q.z,q.r)))throw Error('Двор фермы '+f.e.a);
   }
 }
 if(farms.length!==23||mapped.size<18)throw Error('Потеряны подъезды к фермам');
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
 {
   const ids=[53763451,219758340,298220031,219758338,298219992,298220019];
   const roads=ids.map(id=>World.tracks.find(t=>t.osm===id).rows);
   for(const [j,rows] of roads.entries())rows.forEach((q,i)=>{
     const p=rows[i-1];
     if(World.isWater(q.x,q.z,-.4)||World.collideCircle(q.x,q.z,2)||
        World.groundAt(q.x,q.z).surf!=='road'||
        (p&&Math.abs(p.h-q.h)>.15*Math.hypot(p.x-q.x,p.z-q.z)))
       throw Error('Рабочая, проезд '+ids[j]+', точка '+i);
   });
   const [main,back,side,entry,front,cut]=roads;
   const [avenue,exit,ramp,shops,parking]=[53024217,238765451,238765452,1434317034,298220024]
     .map(id=>World.tracks.find(t=>t.osm===id).rows);
   const [vol,rab,store]=[317544485,697850777,298220026].map(id=>World.tracks.find(t=>t.osm===id).rows);
   {
     const [east,west,link,rear,side]=[298220012,298220014,298219997,298220025,761580195]
       .map(id=>World.tracks.find(t=>t.osm===id).rows);
     for(const [p,rows] of [[east[0],vol],[west[0],vol],[rear[0],vol],[side[0],vol],
                            [link[0],east],[link.at(-1),west]]){
       if(!rows.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<.01&&Math.abs(q.h-p.h)<.08))
         throw Error('Разрыв въезда на 1-й Володарской '+p.x);
     }
     const {local}=sol.bath;
     for(const p of [...east,...west,...link,...rear,...side,local(20.5,19.6),local(-11,37.6)]){
       if(World.groundAt(p.x,p.z).surf!=='road'||World.isWater(p.x,p.z,-.4)||World.collideCircle(p.x,p.z,2))
         throw Error('Проезд или стоянка у бани '+p.x);
     }
     for(const p of [local(-3,22),sol.block.at(8,425)]){
       if(World.collideCircle(p.x,p.z,.5)?.o.tag!=='bld'||World.isWater(p.x,p.z,-.4))
         throw Error('Застройка 1-й Володарской '+p.x);
     }
   }
   for(const rows of [avenue,exit,ramp,shops,parking,vol,rab,store]){
     rows.forEach((q,i)=>{
       const p=rows[i-1];
       if(World.collideCircle(q.x,q.z,2.5)||World.groundAt(q.x,q.z).surf!=='road'||
          World.isWater(q.x,q.z,-.4)||(p&&Math.abs(q.h-p.h)>.1*Math.hypot(p.x-q.x,p.z-q.z)))
         throw Error('Набережная, препятствие или перепад на точке '+i+' '+q.x);
     });
   }
   for(const [p,rows] of [[exit.at(-1),avenue],[ramp.at(-1),avenue],[shops[0],avenue],
                          [parking[0],exit],[parking.at(-1),entry],[store[0],avenue],
                          [avenue.at(-1),vol],[vol.at(-1),rab],[main.at(-1),rab]]){
     if(!rows.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<.01&&Math.abs(q.h-p.h)<.08))
       throw Error('Разрыв проезда у Набережной');
   }
   // На изгибах обе кромки должны двигаться вперёд, иначе полоса
   // складывается и через асфальт виден грунт.
   for(const rows of [avenue,vol,rab]){
     for(const side of [-1,1]){
       let last;
       rows.forEach((p,i)=>{
         const a=rows[i-1]||p,b=rows[i+1]||p;
         const dx=b.x-a.x,dz=b.z-a.z,k=side*p.w/Math.hypot(dx,dz);
         const edge={x:p.x-dz*k,z:p.z+dx*k};
         if(i>0&&((edge.x-last.x)*(p.x-a.x)+(edge.z-last.z)*(p.z-a.z)<=0))
           throw Error('Перехлёст кромки '+i+' '+p.x);
         last=edge;
       });
     }
   }
   // Дуги с отступом в 13 м от угла в обоих направлениях.
   for(const [from,to] of [[avenue,vol],[vol,[...rab].reverse()]]){
     const p=from.at(-1),far=q=>Math.hypot(p.x-q.x,p.z-q.z)>=13;
     const a=from.findLast(far),b=to.find(far);
     for(let i=0;i<=24;i++){
       const t=i/24,s=1-t;
       const coord=k=>s*s*a[k]+2*s*t*p[k]+t*t*b[k];
       const x=coord('x'),z=coord('z');
       if(World.collideCircle(x,z,2.5)||World.groundAt(x,z).surf!=='road'||World.isWater(x,z,-.4))
         throw Error('Поворот на Володарской '+i+' '+x);
     }
   }
   for(const [u,d] of [[205,39],[201,75],[249,274],[215,141],[222,172]]){
     const p=sol.block.at(u,d);
     if(World.collideCircle(p.x,p.z,.5)?.o.tag!=='bld')throw Error('Торговый квартал на Набережной');
   }
   for(const [p,rows] of [[main.at(-1),back],[back.at(-1),side],[entry.at(-1),side],
     [front[0],entry],[cut[0],side],[cut.at(-1),front]]){
     if(!rows.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<.01&&Math.abs(q.h-p.h)<.08))
       throw Error('Разрыв проезда у Рабочей');
   }
   for(const [no,floors] of [['91/1',14],['103',9],['105',5],['4',5],['6',5]]){
     const home=sol.block.homes.find(h=>h.no===no);
     if(home.floors!==floors||World.collideCircle(home.x,home.z,.5)?.o.tag!=='bld')
       throw Error('Дом '+no+' у Рабочей');
   }
 }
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
 return {farms:farms.length,mappedFarms:mapped.size,clear,joined,road,spot,total:cafes.length,blocked,gasBlocked,onPad,gas:World.pads.filter(p=>p.roadside).length,atlas:[Tex.signs.y+Tex.signs.rowH,Tex.signs.h]}
}
