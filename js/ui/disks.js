'use strict';
/* Left panel / disks: groups of identical disks (count × size), quick-size presets, totals. */

const elGroups=$('#groups'),elPresets=$('#presets'),elTotal=$('#total'),elPill=$('#pillSum'),elAdd=$('#btnAdd');
const UNIT_ICON='<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 4.5 6 2l2.5 2.5M3.5 7.5 6 10l2.5-2.5"/></svg>';

function renderGroups(){
  elGroups.innerHTML=state.groups.map((g,i)=>`
  <div class="grp${i===state.active?' on':''}" data-i="${i}">
    <div class="grp-row">
      <div class="stepper"><button type="button" data-act="dec" aria-label="${t('a.fewer')}">−</button><input class="cnt" type="number" inputmode="numeric" min="1" max="${MAXN}" value="${g.n}" aria-label="${t('a.count')}"><button type="button" data-act="inc" aria-label="${t('a.more')}">+</button></div>
      <span class="x">×</span>
      <div class="size"><input class="sz" type="number" inputmode="decimal" min="${MIN_SIZE}" max="${MAX_SIZE}" step="any" value="${g.size}" aria-label="${t('a.size')}"><button class="unit" type="button" data-act="unit" title="${t('a.unit')}" aria-label="${t('a.unit')}"><span>${T.u[g.unit==='GB'?3:4]}</span>${UNIT_ICON}</button></div>
      ${state.groups.length>1?`<button class="rm" type="button" data-act="rm" title="${t('a.remove')}" aria-label="${t('a.remove')}">✕</button>`:''}
    </div>
    <input class="rng" type="range" min="1" max="${RNG}" value="${Math.min(g.n,RNG)}" aria-label="${t('a.count')}">
    <div class="grp-hint"><span class="gh-a"></span><span class="gh-b"></span></div>
  </div>`).join('');
  hintGroups();
}

/* Cheap refresh of texts that depend on the numbers (no re-render, keeps focus in inputs) */
function hintGroups(){
  elGroups.querySelectorAll('.grp').forEach((row,i)=>{
    const g=state.groups[i],b=gBytes(g);
    row.classList.toggle('on',i===state.active);
    setText(row.querySelector('.gh-a'),t('grp.a',{n:g.n,disks:dWord(g.n),size:dec(b)}));
    setHTML(row.querySelector('.gh-b'),t('grp.b',{v:win(b)}));
    setText(row.querySelector('.unit span'),T.u[g.unit==='GB'?3:4]);
  });
  const g=activeGroup();
  elPresets.querySelectorAll('.chip').forEach(c=>c.classList.toggle('on',g.unit==='TB'&&+c.dataset.v===g.size));
  const full=state.groups.length>=MAX_GROUPS;if(elAdd.disabled!==full)elAdd.disabled=full;
}

function renderTotals(n,raw){
  setHTML(elTotal,`<span>${t('total',{n,disks:dWord(n)})}</span><span>${t('rawCap',{v:dec(raw)})}</span>`);
  setHTML(elPill,`<b>${nDisks(n)}</b> · <b>${dec(raw)}</b>`);
}

/* Used by the "Set N disks" quick-fix: change the active group so the total becomes `need` */
function setTotalDisks(need){
  const g=activeGroup();
  g.n=clamp(g.n+need-sizesOf().length,1,MAXN);
  renderGroups();update();
}

elPresets.innerHTML=PRESETS.map(v=>`<button class="chip" type="button" data-v="${v}">${v}</button>`).join('');
elPresets.addEventListener('click',e=>{
  const b=e.target.closest('.chip');if(!b)return;
  const g=activeGroup();g.size=+b.dataset.v;g.unit='TB';
  renderGroups();update();
});
elGroups.addEventListener('focusin',e=>{
  const row=e.target.closest('.grp');
  if(row&&+row.dataset.i!==state.active){state.active=+row.dataset.i;hintGroups();}
});
elGroups.addEventListener('input',e=>{
  const row=e.target.closest('.grp');if(!row)return;
  const g=state.groups[+row.dataset.i],x=e.target;
  if(x.classList.contains('cnt')){const v=parseInt(x.value,10);if(Number.isFinite(v)){g.n=clamp(v,1,MAXN);row.querySelector('.rng').value=Math.min(g.n,RNG);}}
  else if(x.classList.contains('rng')){g.n=+x.value;row.querySelector('.cnt').value=g.n;}
  else if(x.classList.contains('sz')){const v=parseFloat(x.value);if(Number.isFinite(v)&&v>0)g.size=clamp(v,MIN_SIZE,MAX_SIZE);}
  requestUpdate();                   /* typing and slider drags: at most one recalculation per frame */
});
elGroups.addEventListener('change',e=>{
  const row=e.target.closest('.grp');if(!row)return;
  const g=state.groups[+row.dataset.i];
  if(e.target.classList.contains('cnt'))e.target.value=g.n;
  if(e.target.classList.contains('sz'))e.target.value=g.size;
});
elGroups.addEventListener('click',e=>{
  const b=e.target.closest('button[data-act]');if(!b)return;
  const row=b.closest('.grp'),i=+row.dataset.i,g=state.groups[i],act=b.dataset.act;
  if(act==='rm'){state.groups.splice(i,1);state.active=Math.min(state.active,state.groups.length-1);renderGroups();}
  else if(act==='unit'){g.unit=g.unit==='TB'?'GB':'TB';}
  else{g.n=clamp(g.n+(act==='inc'?1:-1),1,MAXN);row.querySelector('.cnt').value=g.n;row.querySelector('.rng').value=Math.min(g.n,RNG);}
  update();
});
$('#btnAdd').addEventListener('click',()=>{
  const last=state.groups[state.groups.length-1];
  if(state.groups.length>=MAX_GROUPS)return;
  const next=PRESETS.find(v=>v>last.size&&last.unit==='TB')||Math.min(last.size*2,MAX_SIZE);
  state.groups.push({n:2,size:next,unit:last.unit});
  state.active=state.groups.length-1;
  renderGroups();update();
});
