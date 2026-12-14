'use strict';
/* Engine / levels: the catalogue of RAID levels (LEVELS, LV) grouped by category (CATS).
   To add a level: add({id, cat, name|nk, f:[formulaKey, vars], min, spares?, params?, calc}) and
   add its description "d.<id>" (and formula "f.<key>" if new) to lang/*.js. Pure data + math. */
/* ---- parameters (lk/hk = label/hint i18n keys, fk = value-label key, ek/ev = error key/vars) ---- */
const P_SPARES={k:'spares',shared:true,type:'int',lk:'p.spares',hk:'p.sparesHint'};
const P_ZOVH={k:'zovh',shared:true,type:'opts',lk:'p.zovh',hk:'p.zovhHint',opts:()=>[1,0],fk:v=>v?'p.zovhOn':'p.zovhOff'};
const P_ASHIFT={k:'ashift',shared:true,type:'opts',lk:'p.ashift',hk:'p.ashiftHint',opts:()=>[9,12,13],fmt:v=>({9:'512',12:'4K',13:'8K'})[v]};
const pGroups=(x,gmin,wmin,pred,ek)=>({k:'g',type:'opts',lk:'p.groups',lv:{x},opts:c=>divisors(c.n,gmin,wmin,pred),ek:ek||'err.groups',ev:{g:gmin,w:wmin}});

const CATS=['std','nested','ext','zfs','btrfs','win','nas'];
const LEVELS=[];
const add=d=>LEVELS.push(d);
const par=(id,cat,name,min,o,extra)=>add(Object.assign({id,cat,name,f:['nm',{p:o.p+(o.e||0)}],min,spares:true,calc:c=>({disks:parityLay(c,o),ftMin:o.p,ftMax:o.p,perf:[c.n-o.p-(o.e||0),c.n-o.p-(o.e||0)]})},extra));

/* ===== Standard ===== */
add({id:'raid0',cat:'std',name:'RAID 0',f:['n'],min:2,calc:c=>({disks:uni(c,{data:1}),ftMin:0,ftMax:0,perf:[c.n,c.n]})});
add({id:'raid1',cat:'std',name:'RAID 1',f:['one'],min:2,spares:true,calc:c=>({disks:uni(c,i=>i===0?PT_DATA:PT_MIRROR),ftMin:c.n-1,ftMax:c.n-1,perf:[c.n,1]})});
par('raid5','std','RAID 5',3,{p:1});
par('raid6','std','RAID 6',4,{p:2});
add({id:'raid2',cat:'std',name:'RAID 2',f:['raid2'],min:3,spares:true,calc:c=>{const p=Math.ceil(Math.log2(c.n+1));return{disks:parityLay(c,{p,ded:true}),ftMin:1,ftMax:1,perf:[c.n-p,c.n-p]};}});
par('raid3','std','RAID 3',3,{p:1,ded:true});
par('raid4','std','RAID 4',3,{p:1,ded:true});
add({id:'jbod',cat:'std',name:'JBOD / SPAN',f:['sum'],min:1,calc:c=>({disks:mkShared(c.sizes,s=>[['data',s]]),ftMin:0,ftMax:0,perf:[1,1]})});

/* ===== Nested ===== */
add({id:'raid10',cat:'nested',name:'RAID 10',f:['copies'],min:4,spares:true,
  params:[{k:'k',type:'opts',lk:'p.copiesMirror',hk:'p.copiesMirrorHint',opts:c=>[2,3,4].filter(k=>c.n%k===0&&c.n/k>=2),ek:'err.raid10'}],
  calc:c=>{const k=c.p.k,s=c.n/k;return{disks:mirrorLay(c,k),gk:'g.mirror',ftMin:k-1,ftMax:s*(k-1),perf:[c.n,s]};}});
add({id:'raid01',cat:'nested',name:'RAID 0+1',f:['half'],min:4,spares:true,
  calc:c=>{if(c.n%2)return{err:{k:'err.even'}};const h=c.n/2;return{disks:uni(c,i=>i<h?PT_DATA:PT_MIRROR,i=>i<h?0:1),gk:'g.stripe',ftMin:1,ftMax:h,perf:[c.n,h]};}});
add({id:'raid50',cat:'nested',name:'RAID 50',f:['ng'],min:6,spares:true,params:[pGroups('RAID 5',2,3)],
  calc:c=>{const g=c.p.g;return{disks:parityLay(c,{p:1,g}),groupName:'RAID 5',ftMin:1,ftMax:g,perf:[c.n-g,c.n-g]};}});
add({id:'raid60',cat:'nested',name:'RAID 60',f:['n2g'],min:8,spares:true,params:[pGroups('RAID 6',2,4)],
  calc:c=>{const g=c.p.g;return{disks:parityLay(c,{p:2,g}),groupName:'RAID 6',ftMin:2,ftMax:2*g,perf:[c.n-2*g,c.n-2*g]};}});
add({id:'raid30',cat:'nested',name:'RAID 30 / 53',f:['ng'],min:6,spares:true,params:[pGroups('RAID 3',2,3)],
  calc:c=>{const g=c.p.g;return{disks:parityLay(c,{p:1,g,ded:true}),groupName:'RAID 3',ftMin:1,ftMax:g,perf:[c.n-g,c.n-g]};}});
add({id:'raid100',cat:'nested',name:'RAID 100',f:['half'],min:8,spares:true,params:[pGroups('RAID 10',2,4,(g,w)=>w%2===0,'err.raid100')],
  calc:c=>{const w=c.n/c.p.g;return{disks:uni(c,i=>(i%w)%2===0?PT_DATA:PT_MIRROR,i=>Math.floor(i/w)),groupName:'RAID 10',ftMin:1,ftMax:c.n/2,perf:[c.n,c.n/2]};}});
add({id:'raid51',cat:'nested',name:'RAID 51 / 15',f:['h',{p:1}],min:6,spares:true,
  calc:c=>{if(c.n%2)return{err:{k:'err.even'}};const w=c.n/2,r5={data:(w-1)/w,parity:1/w};return{disks:uni(c,i=>i<w?r5:PT_MIRROR,i=>i<w?0:1),groupName:'RAID 5',ftMin:3,ftMax:w+1,perf:[c.n-2,w-1]};}});
add({id:'raid61',cat:'nested',name:'RAID 61 / 16',f:['h',{p:2}],min:8,spares:true,
  calc:c=>{if(c.n%2)return{err:{k:'err.even'}};const w=c.n/2,r6={data:(w-2)/w,parity:2/w};return{disks:uni(c,i=>i<w?r6:PT_MIRROR,i=>i<w?0:1),groupName:'RAID 6',ftMin:5,ftMax:w+2,perf:[c.n-4,w-2]};}});

/* ===== Non-standard ===== */
add({id:'raid1e',cat:'ext',name:'RAID 1E',f:['half'],min:3,spares:true,calc:c=>({disks:uni(c,{data:.5,mirror:.5}),ftMin:1,ftMax:Math.floor(c.n/2),perf:[c.n,c.n/2]})});
par('raid5e','ext','RAID 5E',4,{p:1,e:1});
par('raid5ee','ext','RAID 5EE',4,{p:1,e:1});
par('raid6e','ext','RAID 6E',5,{p:2,e:1});
par('raidtp','ext','RAID 7.3 / TP',4,{p:3});
add({id:'raidnm',cat:'ext',name:'RAID N+M',f:['nM'],min:3,spares:true,
  params:[{k:'m',type:'int',lk:'p.parityM',min:()=>1,max:c=>Math.min(32,c.n-1),def:c=>Math.min(4,c.n-1)}],
  calc:c=>{const p=c.p.m;return{disks:parityLay(c,{p}),ftMin:p,ftMax:p,perf:[c.n-p,c.n-p]};}});
add({id:'md10',cat:'ext',name:'MD RAID 10',f:['copies'],min:2,spares:true,
  params:[{k:'k',type:'opts',lk:'p.copiesBlock',opts:c=>[2,3,4].filter(k=>k<=c.n)}],
  /* copies of a block sit on k neighbouring disks (cyclically), so the array survives as long as no k neighbours are all gone: at best N − ⌈N/k⌉ failures */
  calc:c=>{const k=c.p.k;return{disks:uni(c,{data:1/k,mirror:1-1/k}),ftMin:k-1,ftMax:c.n-Math.ceil(c.n/k),perf:[c.n,c.n/k]};}});
par('raiddp','ext','RAID-DP',5,{p:2,ded:true});     /* ONTAP 9 minimums: 5 disks for RAID-DP, 7 for RAID-TEC */
par('raidtec','ext','RAID-TEC',7,{p:3,ded:true});
par('raid7','ext','RAID 7',3,{p:1,ded:true});

/* ===== ZFS ===== */
const zfsFt=(r,min,max)=>Object.assign(r,{ftMin:min,ftMax:max});
add({id:'zstripe',cat:'zfs',name:'ZFS Stripe',f:['zstripe'],min:1,params:[P_ZOVH],calc:c=>Object.assign(zfsFt(zfsCalc(c,{type:'stripe'}),0,0),{perf:[c.n,c.n]})});
add({id:'zmirror',cat:'zfs',name:'ZFS Mirror',f:['zmirror'],min:2,spares:true,
  params:[{k:'w',type:'opts',lk:'p.mirrorW',hk:'p.mirrorWHint',opts:c=>[2,3,4].filter(k=>c.n%k===0),ek:'err.mirrorW'},P_ZOVH],
  calc:c=>{const w=c.p.w,g=c.n/w;return Object.assign(zfsFt(zfsCalc(c,{type:'mirror',w}),w-1,g*(w-1)),{perf:[c.n,g]});}});
/* zpoolconcepts(7): a raidz group needs at least parity + 1 devices */
for(const p of[1,2,3])add({id:'raidz'+p,cat:'zfs',name:'RAIDZ'+p,f:['raidz',{p}],min:p+1,spares:true,
  params:[{k:'g',type:'opts',lk:'p.vdevs',hk:'p.vdevsHint',opts:c=>divisors(c.n,1,p+1)},P_ZOVH,P_ASHIFT],
  calc:c=>{const g=c.p.g,w=c.n/g;return Object.assign(zfsFt(zfsCalc(c,{type:'raidz',w,p}),p,g*p),{perf:[c.n-g*p,c.n-g*p]});}});
add({id:'draid',cat:'zfs',name:'dRAID',f:['draid'],min:3,
  params:[{k:'dp',type:'opts',lk:'p.dp',opts:c=>[1,2,3].filter(p=>c.n>=p+2),ek:'err.params'},
    {k:'ds',type:'int',lk:'p.ds',hk:'p.dsHint',min:()=>0,max:c=>Math.min(100,c.n-c.p.dp-1),def:()=>1},
    {k:'dd',type:'int',lk:'p.dd',hk:'p.ddHint',min:()=>1,max:c=>c.n-c.p.dp-c.p.ds,def:()=>8},P_ZOVH,P_ASHIFT],
  calc:draidCalc});

/* ===== Btrfs ===== */
add({id:'bsingle',cat:'btrfs',name:'Btrfs single',f:['sum'],min:1,calc:c=>({disks:mkShared(c.sizes,s=>[['data',s]]),ftMin:0,ftMax:0,perf:[1,1]})});
/* kernel 5.15+: RAID 0 chunks may sit on a single device (devs_min 1), so the tail of the largest disk is used too */
add({id:'braid0',cat:'btrfs',name:'Btrfs RAID 0',f:['sum'],min:1,
  calc:c=>({disks:mkShared(c.sizes,s=>[['data',s]]),ftMin:0,ftMax:0,perf:[c.n,c.n]})});
[['braid1','Btrfs RAID 1',2],['braid1c3','Btrfs RAID 1c3',3],['braid1c4','Btrfs RAID 1c4',4]].forEach(([id,name,k])=>add({id,cat:'btrfs',name,f:['div',{k}],min:k,
  calc:c=>({disks:stripeLay(c,k,1,'mirror'),ftMin:k-1,ftMax:k-1,perf:[k,1]})}));
/* mixed sizes: see btrfsR10Lay — chunks need an even number of disks, so it can be less than Btrfs RAID 1 */
add({id:'braid10',cat:'btrfs',name:'Btrfs RAID 10',f:['div',{k:2}],min:2,calc:c=>({disks:btrfsR10Lay(c),ftMin:1,ftMax:1,perf:[c.n,c.n/2]})});
add({id:'braid5',cat:'btrfs',name:'Btrfs RAID 5',f:['minus1'],min:2,calc:c=>({disks:layered(c,2,1,'parity'),ftMin:1,ftMax:1,perf:[c.n-1,c.n-1]})});
add({id:'braid6',cat:'btrfs',name:'Btrfs RAID 6',f:['minus2'],min:3,calc:c=>({disks:layered(c,3,2,'parity'),ftMin:2,ftMax:2,perf:[c.n-2,c.n-2]})});

/* ===== Windows Storage Spaces ===== */
add({id:'ss0',cat:'win',nk:'nm.ss0',f:['sum'],min:1,calc:c=>({disks:mkShared(c.sizes,s=>[['data',s]]),ftMin:0,ftMax:0,perf:[c.n,c.n]})});
add({id:'ss2',cat:'win',nk:'nm.ss2',f:['div',{k:2}],min:2,calc:c=>({disks:stripeLay(c,2,1,'mirror'),ftMin:1,ftMax:1,perf:[c.n,c.n/2]})});
add({id:'ss3',cat:'win',nk:'nm.ss3',f:['div',{k:3}],min:5,calc:c=>({disks:stripeLay(c,3,1,'mirror'),ftMin:2,ftMax:2,perf:[c.n,c.n/3]})});
add({id:'ssp',cat:'win',nk:'nm.ssp',f:['cols',{p:1}],min:3,
  params:[{k:'c',type:'opts',lk:'p.cols',hk:'p.cols3',opts:c=>range(3,Math.min(8,c.n))}],
  calc:c=>{const k=c.p.c;return{disks:stripeLay(c,k,k-1,'parity'),ftMin:1,ftMax:1,perf:[k-1,k-1],cols:k};}});
add({id:'ssdp',cat:'win',nk:'nm.ssdp',f:['cols',{p:3}],min:7,
  params:[{k:'c',type:'opts',lk:'p.cols',hk:'p.cols7',opts:c=>range(7,Math.min(17,c.n))}],
  calc:c=>{const k=c.p.c;return{disks:stripeLay(c,k,k-3,'parity'),ftMin:2,ftMax:2,perf:[k-3,k-3],cols:k};}});

/* ===== NAS & software ===== */
add({id:'shr1',cat:'nas',name:'Synology SHR',f:['minus1'],min:2,calc:c=>({disks:layered(c,2,1,'parity'),ftMin:1,ftMax:1,perf:[c.n-1,c.n-1]})});
add({id:'shr2',cat:'nas',name:'Synology SHR-2',f:['minus2'],min:4,calc:c=>({disks:layered(c,3,2,'parity'),ftMin:2,ftMax:2,perf:[c.n-2,c.n-2]})});
par('raidf1','nas','Synology RAID F1',3,{p:1});
add({id:'unraid',cat:'nas',name:'Unraid',f:['par'],min:2,
  params:[{k:'p',type:'opts',lk:'p.parityDisks',opts:c=>[1,2].filter(p=>c.n>p)}],
  calc:c=>({disks:dedicatedLay(c,c.p.p),ftMin:c.p.p,ftMax:c.p.p,perf:[1,1]})});
add({id:'snapraid',cat:'nas',name:'SnapRAID',f:['par'],min:2,
  params:[{k:'p',type:'int',lk:'p.parityDisks',min:()=>1,max:c=>Math.min(6,c.n-1),def:()=>1}],
  calc:c=>({disks:dedicatedLay(c,c.p.p),ftMin:c.p.p,ftMax:c.p.p,perf:[1,1]})});
add({id:'drobo',cat:'nas',name:'Drobo BeyondRAID',f:['drobo'],min:2,
  params:[{k:'p',type:'opts',lk:'p.redundancy',opts:c=>[1,2].filter(p=>c.n>=p+1),fk:v=>v===1?'p.single':'p.dual'}],
  calc:c=>{const p=c.p.p;return{disks:layered(c,p+1,p,'parity'),ftMin:p,ftMax:p};}});

const LV={};LEVELS.forEach(l=>LV[l.id]=l);
const HW=new Set(['std','nested','ext']);
