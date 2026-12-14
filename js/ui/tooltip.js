'use strict';
/* Hover / keyboard-focus tooltip that explains a RAID level: what it is, how many failures it survives,
   minimum disks and what it gives for the current disks.
   attachLevelTips(container, itemSelector, side) — items must carry data-id="<levelId>";
   side 'end' / 'start' = which side of the enclosing .panel the tip prefers. */

const tipEl=document.createElement('div');
tipEl.className='tip';tipEl.setAttribute('role','tooltip');tipEl.hidden=true;
document.body.appendChild(tipEl);
let tipTimer=0,tipFor=null,tipSide='end',tipCont=null,tipSel='',tipByFocus=false,tipTouchAt=0,tipX=-1,tipY=-1;
document.addEventListener('mousemove',e=>{tipX=e.clientX;tipY=e.clientY;},{passive:true});
document.addEventListener('keydown',e=>{if(e.key==='Escape')hideTip();});
document.addEventListener('touchstart',()=>{tipTouchAt=Date.now();hideTip();},{passive:true});
window.addEventListener('scroll',hideTip,true);
window.addEventListener('resize',hideTip);

function levelTipHTML(id){
  const L=LV[id],r=RESULTS[id];if(!L||!r)return'';
  /* for an unavailable level, describe it with the nearest disk count that works */
  const ref=r.ok?r:((fixFor(id)||{}).result);
  const rows=[];
  if(ref){rows.push([t('stat.ft'),nDisks(ref.ftMin),ref.ftMin?'ok':'no']);if(ref.ftMax>ref.ftMin)rows.push(['',t('stat.ftRange',{n:ref.ftMax}),'sub']);}
  rows.push([t('stat.min'),L.min,'']);
  if(r.ok){
    rows.push([t('stat.eff'),pct(r.eff,1),'']);
    rows.push([t('cap.real'),dec(r.usable),'']);
    rows.push([t('cap.win'),win(r.usable),'w']);
  }
  return`<div class="tip-h"><b>${lvName(L)}</b><span>${t('cat.'+L.cat)}</span></div>
    <p>${t('d.'+id)}</p>
    <dl>${rows.map(x=>`<dt>${x[0]}</dt><dd class="${x[2]}">${x[1]}</dd>`).join('')}</dl>
    <div class="tip-f">${t('capEq',{f:t('f.'+L.f[0],L.f[1])})}</div>
    ${r.ok?'':`<div class="tip-e">${errText(r)}</div>`}`;
}

function placeTip(){
  const tr=tipFor.getBoundingClientRect(),box=(tipFor.closest('.panel')||tipFor).getBoundingClientRect();
  const w=tipEl.offsetWidth,h=tipEl.offsetHeight,vw=innerWidth,vh=innerHeight,gap=12;
  let x,y;
  if(tipSide==='end'&&vw-box.right>=w+gap+8){x=box.right+gap;y=tr.top-10;}
  else if(tipSide==='start'&&box.left>=w+gap+8){x=box.left-gap-w;y=tr.top-10;}
  else{x=tr.left;y=tr.bottom+8;if(y+h>vh-8)y=tr.top-h-8;}          /* no room beside the panel: below or above */
  tipEl.style.left=clamp(x,8,Math.max(8,vw-w-8))+'px';
  tipEl.style.top=clamp(y,8,Math.max(8,vh-h-8))+'px';
}
function showTip(item,side,cont,sel){
  clearTimeout(tipTimer);tipFor=item;tipSide=side;if(cont){tipCont=cont;tipSel=sel;}
  tipTimer=setTimeout(()=>{
    if(tipFor!==item||!item.isConnected)return;
    const html=levelTipHTML(item.dataset.id);if(!html)return;
    tipEl.innerHTML=html;tipEl.hidden=false;placeTip();
    requestAnimationFrame(()=>tipEl.classList.add('show'));
  },140);
}
function hideTip(){clearTimeout(tipTimer);tipFor=null;tipEl.classList.remove('show');tipEl.hidden=true;}
/* called after every recalculation: refresh the open tip; if its item was re-rendered, follow the item that is
   now under the pointer (or has keyboard focus), otherwise drop the tip */
function refreshTip(){
  if(!tipFor)return;
  if(!tipFor.isConnected){
    const at=document.elementFromPoint(tipX,tipY),focus=document.activeElement;
    const next=[at,focus].map(e=>e&&e.closest?e.closest(tipSel):null).find(e=>e&&tipCont&&tipCont.contains(e)&&(e!==focus||e.matches(':focus-visible')||e.contains(at)));
    if(!next){hideTip();return;}
    if(tipEl.hidden){showTip(next,tipSide);return;}
    tipFor=next;
  }
  if(tipEl.hidden)return;
  tipEl.innerHTML=levelTipHTML(tipFor.dataset.id);placeTip();
}

function attachLevelTips(container,selector,side){
  container.addEventListener('mouseover',e=>{
    if(Date.now()-tipTouchAt<800)return;                              /* ignore emulated mouse events after a tap */
    const item=e.target.closest(selector);
    if(item&&container.contains(item)&&item!==tipFor){tipByFocus=false;showTip(item,side,container,selector);}
  });
  container.addEventListener('mouseout',e=>{
    const item=e.target.closest(selector);
    if(item&&(!e.relatedTarget||!item.contains(e.relatedTarget)))hideTip();
  });
  container.addEventListener('focusin',e=>{
    const item=e.target.closest(selector);
    if(item&&item.matches(':focus-visible')){tipByFocus=true;showTip(item,side,container,selector);}
  });
  container.addEventListener('focusout',()=>{if(tipByFocus)hideTip();});          /* mouse tips end on mouseout, not on blur */
}
