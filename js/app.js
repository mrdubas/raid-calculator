'use strict';
/* App entry point: theme, language, and the main recalculation loop that feeds every panel.
   Load order (see index.html): engine → i18n → lang/en → format → state → ui/* → app. */

let RESULTS={};                      /* last results by level id (read by tooltips) */
/* calculation cache: levels depend only on the disks and parameters, so they are recalculated only when those
   change — not when the level, tab, sort order, filter, language or theme does */
let calcKey=null,calcInput=null,calcRes=null,fixCache={};
let updQueued=false;                 /* an update is waiting for the next frame */

const ICON_LANG='<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><circle cx="8" cy="8" r="6.3"/><path d="M1.7 8h12.6M8 1.7c-2.2 2.1-2.2 10.5 0 12.6M8 1.7c2.2 2.1 2.2 10.5 0 12.6"/></svg>';
const ICON_THEME='<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.3" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M8 1.7a6.3 6.3 0 0 1 0 12.6z" fill="currentColor"/></svg>';

/* ---- theme ---- */
const themeDD=createDropdown($('#themeDD'),{items:[],value:state.theme,icon:ICON_THEME,onChange:v=>{state.theme=v;applyTheme();save();}});
function applyTheme(){
  document.documentElement.dataset.theme=state.theme;
  const meta=$('meta[name=theme-color]');
  if(meta)meta.content=getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()||'#000';
}

/* ---- language ---- */
const langDD=createDropdown($('#langDD'),{
  items:LANGS.map(l=>({value:l[0],label:l[1],lang:l[0]})),value:state.lang,icon:ICON_LANG,
  onChange:v=>loadLang(v).then(()=>{state.lang=v;applyLang();update();})
});
function applyLang(){
  state.lang=setLocale(state.lang);
  document.documentElement.lang=state.lang;document.title=t('title');
  document.querySelectorAll('[data-t]').forEach(e=>e.textContent=t(e.dataset.t));
  document.querySelectorAll('[data-ta]').forEach(e=>e.setAttribute('aria-label',t(e.dataset.ta)));
  document.querySelectorAll('[data-tt]').forEach(e=>e.title=t(e.dataset.tt));
  $('#quickL').textContent=t('quick',{u:T.u[4]});
  langDD.set(state.lang);langDD.setLabel(t('lang'));
  themeDD.setItems(THEMES.map(id=>({value:id,label:t('theme.'+id)})));themeDD.set(state.theme);themeDD.setLabel(t('theme.toggle'));
  localizeCompare();
  applyTheme();renderGroups();renderLevels();
}

/* ---- main loop: recalculate everything and refresh the panels ---- */
function update(){
  updQueued=false;
  const key=JSON.stringify([state.groups,state.params,state.shared]);
  if(key!==calcKey){calcKey=key;calcInput=engineInput();calcRes=computeAll(calcInput);fixCache={};RESULTS=calcRes.byId;}
  const cur=calcRes.byId[state.level],fix=cur.ok?null:fixFor(state.level);
  hintGroups();
  renderTotals(cur.total,cur.raw);
  markLevels(calcRes.byId);
  renderParams(cur);
  renderResult(cur,fix?fix.need:0);
  renderCompare(calcRes.all);
  refreshTip();
  save();
}
/* For rapid-fire input (slider drag, typing): several events within one frame cost a single update. */
function requestUpdate(){
  if(updQueued)return;
  updQueued=true;
  requestAnimationFrame(flushUpdate);
  setTimeout(flushUpdate,100);       /* fallback while frames are paused (background tab) */
}
function flushUpdate(){if(updQueued)update();}
/* Nearest larger disk count that makes level `id` available with the current disks → {need, result} or null (cached) */
function fixFor(id){
  const bytes=gBytes(activeGroup()),k=id+'|'+bytes;
  return k in fixCache?fixCache[k]:(fixCache[k]=nearestValid(id,calcInput,bytes));
}

/* ---- start ---- */
applyTheme();
loadLang(state.lang).then(()=>{applyLang();update();});
