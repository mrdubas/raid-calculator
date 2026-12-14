'use strict';
/* App state: user choices, persisted in localStorage. No DOM here. */

const LSK='raidcalc.v1';
const MAXN=256;                      /* max disks per group */
const MAX_GROUPS=8;                  /* max groups of different sizes */
const MIN_SIZE=.001,MAX_SIZE=1e6;    /* disk size limits, in the group's unit */
const RNG=24;                        /* slider range */
const PRESETS=[1,2,4,6,8,10,12,14,16,18,20,22,24,28,30,36];   /* quick disk sizes, TB */
const THEMES=['dark','light','oled'];                        /* matches [data-theme] blocks in css/themes.css */
const FILTERS=['all','ok'],SORT_KEYS=['cap','ft','cat'];      /* comparison panel options */

const DEFAULTS={
  groups:[{n:4,size:4,unit:'TB'}],   /* disk groups: count × size */
  active:0,                          /* group that presets / quick-fix apply to */
  level:'raid5',cat:'std',           /* selected level and visible category tab */
  params:{},                         /* per-level parameters: {levelId:{key:number}} */
  shared:{spares:0,zovh:1,ashift:12},/* parameters shared between levels */
  filter:'all',sort:'cap',           /* comparison panel */
  theme:'dark',lang:DEFAULT_LANG
};
const state=Object.assign(JSON.parse(JSON.stringify(DEFAULTS)),loadState());
state.cat=LV[state.level].cat;
state.active=clamp(state.active,0,state.groups.length-1);

/* Reads the saved state and keeps only well-formed values, so a damaged or outdated record can never break the app */
function loadState(){
  let s=null;
  try{s=JSON.parse(localStorage.getItem(LSK)||'null');}catch(e){}
  if(!s||typeof s!=='object')return{};
  const o={},num=v=>(typeof v==='number'||typeof v==='string')&&v!==''&&Number.isFinite(+v)?+v:null;
  if(Array.isArray(s.groups)){
    const g=[];
    for(const x of s.groups){
      if(!x||typeof x!=='object')continue;
      const n=num(x.n),size=num(x.size);
      if(n===null||size===null||n<1||size<=0)continue;
      g.push({n:clamp(Math.round(n),1,MAXN),size:clamp(size,MIN_SIZE,MAX_SIZE),unit:x.unit==='GB'?'GB':'TB'});
      if(g.length===MAX_GROUPS)break;
    }
    if(g.length)o.groups=g;
  }
  if(typeof s.level==='string'&&LV[s.level])o.level=s.level;
  if(s.params&&typeof s.params==='object'){
    o.params={};
    for(const id of Object.keys(s.params)){
      const p=s.params[id];
      if(!LV[id]||!p||typeof p!=='object')continue;
      const q={};
      for(const k of Object.keys(p)){const v=num(p[k]);if(v!==null)q[k]=v;}
      o.params[id]=q;
    }
  }
  if(s.shared&&typeof s.shared==='object'){
    o.shared=Object.assign({},DEFAULTS.shared);
    for(const k of Object.keys(DEFAULTS.shared)){const v=num(s.shared[k]);if(v!==null)o.shared[k]=v;}
  }
  if(FILTERS.includes(s.filter))o.filter=s.filter;
  if(SORT_KEYS.includes(s.sort))o.sort=s.sort;
  if(THEMES.includes(s.theme))o.theme=s.theme;
  if(LANGS.some(l=>l[0]===s.lang))o.lang=s.lang;
  const a=num(s.active);if(a!==null)o.active=Math.round(a);
  return o;
}
function save(){try{localStorage.setItem(LSK,JSON.stringify(state));}catch(e){}}

const gBytes=g=>g.size*(g.unit==='GB'?K.GB:K.TB);
const activeGroup=()=>state.groups[state.active]||state.groups[0];
/* All disks as bytes, sorted descending — the engine's input */
function sizesOf(){const a=[];for(const g of state.groups){const b=gBytes(g);if(!(b>0))continue;for(let i=0;i<g.n;i++)a.push(b);}return a.sort((x,y)=>y-x);}
const engineInput=()=>({sizes:sizesOf(),params:state.params,shared:state.shared});

/* start fetching the saved language right away, while the UI scripts are still being parsed */
if(state.lang!==DEFAULT_LANG)loadLang(state.lang);
