'use strict';
/* UI helpers shared by all panels. */

const $=s=>document.querySelector(s);

/* Write only when the content really changed: an identical write would still cost the browser a style and layout pass.
   A node must always be written through the same helper — its last value is remembered on the node itself. */
function setHTML(node,html){if(node._v===html)return false;node._v=html;node.innerHTML=html;return true;}
function setText(node,text){text=String(text);if(node._v===text)return false;node._v=text;node.textContent=text;return true;}
function setAttr(node,name,value){if(node.getAttribute(name)!==value)node.setAttribute(name,value);}
function setHidden(node,hidden){if(node.hidden!==hidden)node.hidden=hidden;}

/* Replace innerHTML but keep keyboard focus on the element with the same data-fk */
function swap(node,html){
  const a=document.activeElement,key=a&&node.contains(a)?a.dataset.fk:null;
  node.innerHTML=html;
  if(key){const n=node.querySelector(`[data-fk="${key}"]`);if(n)n.focus({preventScroll:true});}
}

/* Localised level name (Storage Spaces types are translated, the rest are proper names) */
const lvName=L=>L.nk?t(L.nk):L.name;

/* Human text for an engine error {k, v} of result r */
function errText(r){
  const e=r.err,v=Object.assign({name:lvName(r.level)},e.v);
  if(v.min!=null)v.disks=dWord(v.min);
  return t(e.k,v);
}

/* Label of a parameter value */
const prmVal=(P,v)=>P.fk?t(P.fk(v)):P.fmt?P.fmt(v):v;
