'use strict';
/* Right panel: all levels compared for the current disks.
   Levels of the selected category come first, under their own heading, then everything else.
   The list is rebuilt only when its structure changes (order, availability, category, language);
   otherwise the existing rows are patched in place, which is several times cheaper. */

const elCmp=$('#cmp'),elCmpCount=$('#cmpCount'),cmpChips=[...document.querySelectorAll('.cmp-ctl .chip')];
let cmpCat='';                       /* category shown on top at the last render */
let cmpSig=null,cmpEls=[],cmpVals=[],cmpOn=null;   /* what the DOM currently shows: structure, row nodes, row values, selected id */
const SORTS={                        /* keys = SORT_KEYS in state.js */
  cap:(a,b)=>b.usable-a.usable||b.ftMin-a.ftMin,
  ft:(a,b)=>b.ftMin-a.ftMin||b.usable-a.usable,
  cat:(a,b)=>CATS.indexOf(a.level.cat)-CATS.indexOf(b.level.cat)
};
const sortDD=createDropdown($('#cmpSort'),{items:[],value:state.sort,onChange:v=>{state.sort=v;update();}});
$('#cmpSort').classList.add('sm');

/* called when the language changes */
function localizeCompare(){
  sortDD.setItems(SORT_KEYS.map(k=>({value:k,label:t('sort.'+k)})));
  sortDD.setLabel(t('a.sort'));
}

/* the changing values of a row: [fault tolerance, capacity, bar width, Windows capacity] or [reason] when unavailable */
const cmpVal=(r,max)=>r.ok?[r.ftMin,dec(r.usable),(r.usable/max*100).toFixed(1),win(r.usable)+' Win']:[errText(r)];
function cmpRow(r,v){
  const on=r.id===state.level?' on':'';
  if(!r.ok)return`<button class="cmp bad${on}" type="button" data-id="${r.id}" data-fk="${r.id}"><span class="cmp-n"><span>${lvName(r.level)}</span></span><span class="cmp-c">—</span><span class="cmp-r">${v[0]}</span></button>`;
  return`<button class="cmp${on}" type="button" data-id="${r.id}" data-fk="${r.id}">
    <span class="cmp-n"><span>${lvName(r.level)}</span><em class="${v[0]?'':'z'}">⛨ ${v[0]}</em></span><span class="cmp-c">${v[1]}</span>
    <span class="cmp-b"><i style="width:${v[2]}%"></i></span><span class="cmp-w">${v[3]}</span></button>`;
}
/* bring an existing row (built by cmpRow) up to date without recreating it */
function cmpPatch(el,ok,v,old){
  const c=el.children;
  if(!ok){if(v[0]!==old[0])c[2].textContent=v[0];return;}
  if(v[0]!==old[0]){const em=c[0].children[1];em.className=v[0]?'':'z';em.textContent='⛨ '+v[0];}
  if(v[1]!==old[1])c[1].textContent=v[1];
  if(v[2]!==old[2])c[2].firstElementChild.setAttribute('style','width:'+v[2]+'%');
  if(v[3]!==old[3])c[3].textContent=v[3];
}

function renderCompare(all){
  const okAll=all.filter(r=>r.ok),max=okAll.reduce((m,r)=>Math.max(m,r.usable),0)||1;
  const sorter=SORTS[state.sort]||SORTS.cap;
  /* available levels sorted, unavailable ones after them (only with the "all" filter) */
  const section=list=>list.filter(r=>r.ok).sort(sorter).concat(state.filter==='all'?list.filter(r=>!r.ok):[]);
  const mine=section(all.filter(r=>r.level.cat===state.cat)),rest=section(all.filter(r=>r.level.cat!==state.cat));
  const rows=mine.concat(rest),vals=rows.map(r=>cmpVal(r,max));
  const sig=state.lang+'|'+state.cat+'|'+mine.length+'|'+rows.map(r=>r.id+(r.ok?'+':'-')).join();

  if(sig!==cmpSig||(cmpEls.length&&!cmpEls[0].isConnected)){
    let html='';
    if(mine.length)html+=`<div class="cmp-sec cur">${t('cat.'+state.cat)}</div>`+mine.map((r,i)=>cmpRow(r,vals[i])).join('');
    if(rest.length)html+=`<div class="cmp-sec">${t('cmp.others')}</div>`+rest.map((r,i)=>cmpRow(r,vals[mine.length+i])).join('');
    swap(elCmp,html);
    cmpSig=sig;cmpEls=[...elCmp.querySelectorAll('.cmp')];
  }else{
    for(let i=0;i<rows.length;i++)cmpPatch(cmpEls[i],rows[i].ok,vals[i],cmpVals[i]);
    if(cmpOn!==state.level)for(let i=0;i<rows.length;i++){const id=rows[i].id;if(id===cmpOn||id===state.level)cmpEls[i].classList.toggle('on',id===state.level);}
  }
  cmpVals=vals;cmpOn=state.level;
  if(cmpCat!==state.cat){cmpCat=state.cat;elCmp.scrollTop=0;}        /* new category on top → show it */
  setText(elCmpCount,t('cmp.count',{a:okAll.length,b:all.length}));
  for(const c of cmpChips)c.classList.toggle('on',c.dataset.f===state.filter);
}

elCmp.addEventListener('click',e=>{const b=e.target.closest('.cmp');if(b)selectLevel(b.dataset.id);});
$('.cmp-ctl').addEventListener('click',e=>{const b=e.target.closest('.chip');if(!b)return;state.filter=b.dataset.f;update();});
attachLevelTips(elCmp,'.cmp','start');
