const num=s=>+String(s).replace(/[^\d]/g,'');
// Reads Krillion's whole results page, copied as text. Returns a dive, or {err}.
export function parse(text){
  const L=text.split(/\r?\n/).map(s=>s.trim()).filter(Boolean),dm=text.match(/Dive\s*#\s*(\d+)/i);
  if(!dm)return{err:'No dive number found. Copy the whole results page, not only the share text.'};
  let i=L.findIndex(s=>/^the catch$/i.test(s));if(i<0)return{err:'Found the dive but not the words. Copy the whole results page, down to the logbook.'};
  let end=L.findIndex((s,k)=>k>i&&/^logbook$/i.test(s));if(end<0)end=L.length;
  const at=[];for(let k=i+1;k<end&&at.length<7;k++)if(L[k]===String(at.length+1)&&L[k+1]&&!/^(\+|[\d,]+|[\d,]+ other players?.*)$/i.test(L[k+1]))at.push(k);
  if(at.length!==7)return{err:`Read ${at.length} of 7 rounds, so nothing was saved. Use Type one in.`};
  const rounds=at.map((s,j)=>{const b=L.slice(s+1,at[j+1]??end).filter(x=>x!=='+'),o=b.findIndex((x,k)=>k>0&&/chose this/i.test(x));
    let p=-1;for(let k=b.length-1;k>0;k--)if(/^\d{1,3}$/.test(b[k])){p=k;break}
    const a=b.length>1&&o!==1&&p!==1?b[1]:'';
    return{q:b[0],a,pts:p<0?0:+b[p],others:o<0||!/\d/.test(b[o])?null:num(b[o])}});
  const h=L.findIndex(s=>/Dive\s*#/i.test(s)),total=/^\d{1,3}$/.test(L[h+1]||'')?+L[h+1]:null,sum=rounds.reduce((t,r)=>t+r.pts,0);
  if(total!==null&&total!==sum)return{err:`The rounds add up to ${sum} but the page says ${total}, so nothing was saved. Use Type one in.`};
  const g=text.match(/played\s+(\d+)\D+avg\s+(\d+)\D+best\s+(\d+)/i),bt=text.match(/better than (\d+)%/i);
  return{dive:+dm[1],total:sum,better:bt?+bt[1]:null,rounds,game:g?{played:+g[1],avg:+g[2],best:+g[3]}:null};
}
