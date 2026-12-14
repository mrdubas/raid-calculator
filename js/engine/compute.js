'use strict';
/* Engine / compute: evaluates one RAID level for a set of disks.
   Input  st = {sizes:[bytes, sorted descending], params:{levelId:{key:value}}, shared:{spares,zovh,ashift}}
   Output {ok, level, raw, total, pinfo, ...} and, when ok: usable, tot{data,parity,mirror,spare,reserved,unused},
          eff, ftMin, ftMax, disks[], perf — or err:{k:i18nKey, v:vars} when the level is not available.
   Pure math — the UI turns err into text (js/ui/helpers.js errText). */

function compute(id,st){
  const L=LV[id],all=st.sizes,total=all.length,raw=sumA(all),out={id,level:L,raw,total,ok:false,pinfo:[]};
  if(!total){out.err={k:'err.noDisks'};return out;}
  let h=0;
  if(L.spares){h=clamp(st.shared.spares|0,0,Math.max(0,total-1));out.pinfo.push({P:P_SPARES,v:h,lo:0,hi:Math.max(0,total-1)});}
  const sizes=all.slice(h),n=sizes.length;
  if(n<L.min){out.err={k:h?'err.minSp':'err.min',v:{min:L.min,n}};return out;}
  const c={total,sh:st.shared,sizes,n,m:sizes[n-1],sum:sumA(sizes),p:{}};
  const stored=st.params[id]||{};
  for(const P of L.params||[]){
    const sv=P.shared?st.shared[P.k]:stored[P.k];
    if(P.type==='opts'){const list=P.opts(c);if(!list.length){out.err={k:P.ek||'err.generic',v:P.ev};return out;}
      const v=list.includes(sv)?sv:list[0];c.p[P.k]=v;if(P.shared)c.sh=Object.assign({},c.sh,{[P.k]:v});out.pinfo.push({P,v,list});}
    else{const lo=P.min(c),hi=P.max(c);if(hi<lo){out.err={k:'err.params'};return out;}
      const v=clamp(Number.isFinite(sv)?sv:P.def(c),lo,hi);c.p[P.k]=v;out.pinfo.push({P,v,lo,hi});}
  }
  const r=L.calc(c);if(r.err){out.err=r.err;return out;}
  const disks=r.disks.concat(all.slice(0,h).map(s=>({size:s,g:'spare',segs:[['spare',s]]})));
  const tot={data:0,parity:0,mirror:0,spare:0,reserved:0,unused:0};
  for(const d of disks)for(const s of d.segs)tot[s[0]]+=s[1];
  return Object.assign(out,r,{ok:true,disks,tot,usable:tot.data,eff:raw?tot.data/raw:0,n,m:c.m,spares:h,p:c.p});
}

/* Evaluate every level at once → {all:[results], byId:{id:result}} */
function computeAll(st){const all=LEVELS.map(l=>compute(l.id,st)),byId={};for(const r of all)byId[r.id]=r;return{all,byId};}

/* Nearest larger disk count (adding disks of `bytes`) that makes the level available → {need, result} or null */
function nearestValid(id,st,bytes){
  if(!(bytes>0))return null;
  const s=st.sizes.slice();
  for(let k=1;k<=32;k++){s.push(bytes);s.sort((x,y)=>y-x);const r=compute(id,Object.assign({},st,{sizes:s}));if(r.ok)return{need:st.sizes.length+k,result:r};}
  return null;
}
