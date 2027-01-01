() => {
  const sheets=[Tex.signs,Tex.signs2], ads=new Set();
  if(sheets.some(a=>a.overflow))throw Error('Переполнение атласа');
  let count=0;
  Main.debug().scene.traverse(o=>{
    const sheet=sheets.find(a=>o.material?.map===a.tex);
    if(!sheet)return;
    const uv=o.geometry.attributes.uv.array;
    for(let i=0;i<uv.length;i+=8){
      const xy=[uv[i],uv[i+1],uv[i+2],uv[i+5]];
      const entry=[...sheet.cache].find(([key,rect])=>rect.every((v,k)=>
        key==='vldShops' ? (xy[k]-v)*(k<2?1:-1)>=-1e-6 : Math.abs(xy[k]-v)<1e-6));
      if(!entry)throw Error('Чужая текстура на щите '+xy);
      if(sheet===Tex.signs2 && /^ad_[0-9]+$/.test(entry[0])){count++;ads.add(entry[0])}
    }
  });
  if(count<46||ads.size!==12)throw Error('Пропали щиты '+count+' '+ads.size);
  return {billboards:count,designs:ads.size};
}
