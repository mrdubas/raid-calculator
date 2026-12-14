'use strict';
/* Engine / layouts: constants, array helpers and per-disk layout builders shared by all RAID levels.
   Pure math — no DOM, no i18n. */
const K={GB:1e9,TB:1e12,MiB:2**20,GiB:2**30,TiB:2**40};
const sumA=a=>{let s=0;for(const x of a)s+=x;return s;};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

/* How many "stripes" of width w (each on distinct disks) fit on disks of mixed sizes (s sorted descending) */
function maxStripes(s,w){let best=Infinity,tail=sumA(s);for(let k=0;k<w;k++){best=Math.min(best,tail/(w-k));tail-=s[k];}return best;}
function divisors(n,gmin,wmin,pred){const o=[];for(let g=gmin;g<=n;g++){if(n%g)continue;const w=n/g;if(w<wmin)continue;if(pred&&!pred(g,w))continue;o.push(g);}return o;}
const range=(a,b)=>{const o=[];for(let i=a;i<=b;i++)o.push(i);return o;};

/* ---- per-disk layout: [{size,g,segs:[[type,bytes]]}] ---- */
/* Builds the layout: segFn(size, kind) → [[type, bytes], …] (segments under 1 byte are dropped), grpFn(i) → group index,
   kindFn(i) → any value that tells apart disks of one size with different roles (omit if size alone decides).
   Neighbouring disks with the same size and kind share one segs array, so treat segs as read-only. */
function mkShared(sizes,segFn,grpFn,kindFn){
  let last=-1,cache=new Map();
  return sizes.map((s,i)=>{
    if(s!==last){last=s;cache=new Map();}
    const kind=kindFn?kindFn(i):null;let segs=cache.get(kind);
    if(!segs){segs=segFn(s,kind).filter(x=>x[1]>1);cache.set(kind,segs);}
    return{size:s,g:grpFn?grpFn(i):0,segs};
  });
}
/* shared (frozen) part tables for uni(): returning the same object for equal disks lets mkShared reuse their segments */
const PT_DATA=Object.freeze({data:1}),PT_MIRROR=Object.freeze({mirror:1}),PT_PARITY=Object.freeze({parity:1});
const ORDER=['data','parity','mirror','spare','reserved'];
/* classic arrays: every disk is cut to the smallest one (m); parts = {type: share of m}, or a function i → such an object */
function uni(c,parts,grpFn){
  const m=c.m,seg=(s,p)=>{const o=[];for(const k of ORDER)if(p[k])o.push([k,m*p[k]]);o.push(['unused',s-m]);return o;};
  return typeof parts==='function'?mkShared(c.sizes,seg,grpFn,parts):mkShared(c.sizes,s=>seg(s,parts),grpFn);
}
function parityLay(c,o){
  const p=o.p,g=o.g||1,e=o.e||0,w=c.n/g,grp=g>1?i=>Math.floor(i/w):null;
  if(o.ded)return uni(c,i=>i%w>=w-p?PT_PARITY:PT_DATA,grp);
  return uni(c,{data:(w-p-e)/w,parity:p/w,spare:e/w},grp);
}
function mirrorLay(c,k){return uni(c,i=>i%k===0?PT_DATA:PT_MIRROR,c.n>k?i=>Math.floor(i/k):null);}
/* layers (SHR, Btrfs RAID5/6, BeyondRAID): a layer is usable if it spans ≥kmin disks; p = parity per layer */
function layered(c,kmin,p,red){const cap=c.sizes[kmin-1],used=c.sizes.map(s=>Math.min(s,cap)),tu=sumA(used),f=tu>0?(tu-p*cap)/tu:0;return mkShared(c.sizes,s=>{const u=Math.min(s,cap);return[['data',u*f],[red,u*(1-f)],['unused',s-u]];});}
/* stripes of width w with dataCols data columns (Btrfs RAID1cN, Storage Spaces) */
function stripeLay(c,w,dataCols,red){const U=maxStripes(c.sizes,w),f=dataCols/w;return mkShared(c.sizes,s=>{const u=Math.min(s,U);return[['data',u*f],[red,u*(1-f)],['unused',s-u]];});}
/* Btrfs RAID 10, by the rules of the kernel chunk allocator (devs_min 2, devs_increment 2): every chunk takes the same
   amount from an even number of the devices with the most free space. Solved as a continuous process: with an even
   number of non-full devices all of them fill at the same rate; with an odd number the emptiest ones take turns to
   sit out. Sizes are sorted descending and that order never changes. */
function btrfsR10Lay(c){
  const free=c.sizes.slice();let m=free.length;
  while(m>=2){
    const v=free[m-1];
    if(m%2===0){for(let i=0;i<m;i++)free[i]-=v;}                       /* everyone fills until the emptiest is full */
    else{
      let t=1;while(t<m&&free[m-1-t]===v)t++;                           /* t emptiest devices share t−1 places */
      if(t===m){for(let i=0;i<m;i++)free[i]=0;}                         /* all equal: they fill up together */
      else{
        const gap=free[m-t-1]-v,tCatch=gap*t,tZero=t>1?v*t/(t-1):Infinity;
        if(tZero<=tCatch){for(let i=0;i<m-t;i++)free[i]-=tZero;for(let i=m-t;i<m;i++)free[i]=0;}
        else{for(let i=0;i<m-t;i++)free[i]-=tCatch;const nv=free[m-t-1];for(let i=m-t;i<m;i++)free[i]=nv;}
      }
    }
    while(m>0&&!(free[m-1]>0))m--;
  }
  let ls=-1,segs=null;
  return c.sizes.map((s,i)=>{
    if(s!==ls){ls=s;const f=Math.max(0,free[i]),u=s-f;segs=[['data',u/2],['mirror',u/2],['unused',f]].filter(x=>x[1]>1);}
    return{size:s,g:0,segs};
  });
}
/* the p largest disks are whole parity disks (Unraid, SnapRAID) */
const dedicatedLay=(c,p)=>mkShared(c.sizes,(s,par)=>par?[['parity',s]]:[['data',s]],null,i=>i<p);

/* ---- ZFS ---- */
function raidzRatio(w,p,ashift){const sect=131072>>ashift;let a=sect+p*Math.ceil(sect/(w-p));a=Math.ceil(a/(p+1))*(p+1);return sect/a;}
function draidRatio(D,P,ashift){const sect=131072>>ashift;return sect/(Math.ceil(sect/D)*(D+P));}
const slopSpace=sp=>Math.max(Math.min(sp/32,128*K.GiB),Math.min(sp/2,128*K.MiB));
function zfsCalc(c,o){
  const ovh=c.sh.zovh!==0,ash=c.sh.ashift||12,type=o.type,p=o.p||0,w=type==='stripe'?1:o.w,g=c.n/w,v=[];let pool=0;
  for(let i=0;i<g;i++){const mv=c.sizes[(i+1)*w-1],ideal=type==='raidz'?(w-p)/w:1/w,ratio=(type==='raidz'&&ovh)?raidzRatio(w,p,ash):ideal;v.push({mv,ratio,ideal});pool+=w*mv*ratio;}
  const sl=ovh?slopSpace(pool):0,k=pool>0?(pool-sl)/pool:0;
  /* segments depend on the vdev (x), the disk size and, for mirrors, on being the first disk of the vdev */
  let lx=null,ls=-1,l0=null,l1=null;
  const segOf=(s,i)=>{const x=v[Math.floor(i/w)],mv=x.mv;
    if(type==='raidz'){const d=mv*x.ratio*k,par=mv*p/w;return[['data',d],['parity',par],['reserved',mv-d-par],['unused',s-mv]];}
    if(i%w===0)return[['data',mv*k],['reserved',mv*(1-k)],['unused',s-mv]];
    return[['mirror',mv],['unused',s-mv]];};
  const disks=c.sizes.map((s,i)=>{const x=v[Math.floor(i/w)],first=type!=='raidz'&&i%w===0;
    if(x!==lx||s!==ls){lx=x;ls=s;l0=l1=null;}
    let segs=first?l0:l1;if(!segs){segs=segOf(s,i).filter(y=>y[1]>1);if(first)l0=segs;else l1=segs;}
    return{size:s,g:(g>1&&type!=='stripe')?Math.floor(i/w):0,segs};});
  return{disks,groupName:'vdev',zfs:{slop:sl,ratio:v[0].ratio,ideal:v[0].ideal,ovh,type}};
}
function draidCalc(c){
  const ovh=c.sh.zovh!==0,ash=c.sh.ashift||12,P=c.p.dp,S=c.p.ds,D=c.p.dd,n=c.n,m=c.m;
  const ideal=D/(D+P),ratio=ovh?draidRatio(D,P,ash):ideal,act=(n-S)/n,pool=(n-S)*m*ratio,sl=ovh?slopSpace(pool):0,k=pool>0?(pool-sl)/pool:0;
  const disks=mkShared(c.sizes,s=>{const d=m*act*ratio*k,par=m*act*P/(D+P),sp=m*S/n;return[['data',d],['parity',par],['spare',sp],['reserved',m-d-par-sp],['unused',s-m]];});
  const dataDisks=(n-S)*D/(D+P);   /* S distributed spares only help after a rebuild, so they do not raise the number of simultaneous failures */
  return{disks,ftMin:P,ftMax:P,zfs:{slop:sl,ratio,ideal,ovh,type:'draid'},perf:[dataDisks,dataDisks]};
}

