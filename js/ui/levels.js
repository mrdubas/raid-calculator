'use strict';
/* Left panel / array type: category tabs, level buttons (with hover tooltips) and the level's parameters. */

const elTabs=$('#tabs'),elLevels=$('#levels'),elParams=$('#params'),elPrmSec=$('#prmSec'),elLvCount=$('#lvCount'),elPrmFor=$('#prmFor');
let prmHtml=null;                    /* markup currently shown in #params */

function renderLevels(){
  elTabs.innerHTML=CATS.map(id=>`<button class="tab${id===state.cat?' on':''}" type="button" role="tab" aria-selected="${id===state.cat}" data-c="${id}">${t('cat.'+id)}</button>`).join('');
  elLevels.innerHTML=LEVELS.filter(l=>l.cat===state.cat).map(l=>`<button class="lv" type="button" data-id="${l.id}">${lvName(l)}</button>`).join('');
}
/* Mark selected / unavailable buttons after a recalculation */
function markLevels(byId){
  setText(elLvCount,t('typesCount',{n:LEVELS.length}));
  elLevels.querySelectorAll('.lv').forEach(b=>{
    const on=b.dataset.id===state.level;
    b.classList.toggle('on',on);b.classList.toggle('bad',!byId[b.dataset.id].ok);setAttr(b,'aria-pressed',String(on));
  });
}
function selectLevel(id){
  state.level=id;
  if(LV[id].cat!==state.cat){state.cat=LV[id].cat;renderLevels();}
  update();
}

elTabs.addEventListener('click',e=>{
  const b=e.target.closest('.tab');if(!b)return;
  state.cat=b.dataset.c;renderLevels();update();
});
elLevels.addEventListener('click',e=>{const b=e.target.closest('.lv');if(b)selectLevel(b.dataset.id);});
attachLevelTips(elLevels,'.lv','end');

/* ---- parameters of the selected level ---- */
function renderParams(r){
  const rows=r.pinfo.map(x=>{
    const P=x.P,lab=`<div class="prm-l">${t(P.lk,P.lv)}${P.hk?`<small>${t(P.hk)}</small>`:''}</div>`;
    if(P.type==='opts')return`<div class="prm">${lab}<div class="chips">${x.list.map(v=>`<button class="chip${v===x.v?' on':''}" type="button" data-k="${P.k}" data-v="${v}" data-fk="${P.k}:${v}">${prmVal(P,v)}</button>`).join('')}</div></div>`;
    return`<div class="prm">${lab}<div class="stepper"><button type="button" data-k="${P.k}" data-d="-1" data-fk="${P.k}-" ${x.v<=x.lo?'disabled':''} aria-label="${t('a.dec')}">−</button><output>${x.v}</output><button type="button" data-k="${P.k}" data-d="1" data-fk="${P.k}+" ${x.v>=x.hi?'disabled':''} aria-label="${t('a.inc')}">+</button></div></div>`;
  });
  setHidden(elPrmSec,!rows.length);
  setText(elPrmFor,lvName(r.level));
  const html=rows.join('');
  if(html!==prmHtml){prmHtml=html;swap(elParams,html);}
  elParams._info=r.pinfo;
}
elParams.addEventListener('click',e=>{
  const b=e.target.closest('button[data-k]');if(!b||b.disabled)return;
  const x=(elParams._info||[]).find(i=>i.P.k===b.dataset.k);if(!x)return;
  const v=b.dataset.d?clamp(x.v+ +b.dataset.d,x.lo,x.hi):+b.dataset.v;
  if(x.P.shared)state.shared[x.P.k]=v;
  else(state.params[state.level]=state.params[state.level]||{})[x.P.k]=v;
  update();
});
