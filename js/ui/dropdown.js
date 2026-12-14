'use strict';
/* Dropdown menu styled like the rest of the UI (replaces native <select>).
   const dd = createDropdown(rootEl, {items:[{value,label,lang?}], value, icon?, onChange(value)});
   dd.set(value) · dd.setItems(items) · dd.setLabel(text)
   Keyboard: Enter/Space/↓ open, ↑↓ Home End move, Enter select, Esc close. */

const DD_CHEV='<svg class="dd-chev" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5"/></svg>';
const DD_CHECK='<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 6.5 5 9l4.5-5.5"/></svg>';

function createDropdown(root,opt){
  let items=opt.items||[],value=opt.value;
  root.classList.add('dd');
  root.innerHTML=`<button type="button" class="pill dd-btn" aria-haspopup="listbox" aria-expanded="false">${opt.icon||''}<span class="dd-val"></span>${DD_CHEV}</button><div class="dd-menu" role="listbox" hidden></div>`;
  const btn=root.firstElementChild,menu=root.lastElementChild,val=btn.querySelector('.dd-val');
  const opts=()=>[...menu.querySelectorAll('.dd-opt')];

  function render(){
    const cur=items.find(i=>i.value===value)||items[0];
    val.textContent=cur?cur.label:'';
    menu.innerHTML=items.map(i=>`<button type="button" class="dd-opt" role="option" data-v="${i.value}" aria-selected="${i.value===value}"${i.lang?` lang="${i.lang}"`:''}><span>${i.label}</span>${DD_CHECK}</button>`).join('');
  }
  function open(){
    menu.hidden=false;root.classList.add('open');root.classList.remove('start');btn.setAttribute('aria-expanded','true');
    if(menu.getBoundingClientRect().left<8)root.classList.add('start');      /* keep the menu inside the viewport */
    const sel=menu.querySelector('[aria-selected=true]')||menu.firstElementChild;
    if(sel){sel.focus({preventScroll:true});sel.scrollIntoView({block:'nearest'});}
  }
  function close(refocus){
    if(menu.hidden)return;
    menu.hidden=true;root.classList.remove('open');btn.setAttribute('aria-expanded','false');
    if(refocus)btn.focus({preventScroll:true});
  }
  function pick(v){
    const it=items.find(i=>String(i.value)===String(v));close(true);
    if(it&&it.value!==value){value=it.value;render();if(opt.onChange)opt.onChange(value);}
  }

  btn.addEventListener('click',()=>menu.hidden?open():close());
  btn.addEventListener('keydown',e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();open();}});
  menu.addEventListener('click',e=>{const o=e.target.closest('.dd-opt');if(o)pick(o.dataset.v);});
  menu.addEventListener('keydown',e=>{
    const list=opts(),i=list.indexOf(document.activeElement);let n=-1;
    if(e.key==='ArrowDown')n=Math.min(list.length-1,i+1);
    else if(e.key==='ArrowUp')n=Math.max(0,i-1);
    else if(e.key==='Home')n=0;
    else if(e.key==='End')n=list.length-1;
    else if(e.key==='Escape'){e.preventDefault();close(true);return;}
    else if(e.key==='Tab'){close();return;}
    if(n>=0){e.preventDefault();list[n].focus();}
  });
  document.addEventListener('pointerdown',e=>{if(!root.contains(e.target))close();});
  root.addEventListener('focusout',e=>{if(e.relatedTarget&&!root.contains(e.relatedTarget))close();});

  render();
  return{
    set(v){value=v;render();},
    setItems(list){items=list;render();},
    setLabel(text){btn.setAttribute('aria-label',text);btn.title=text;},
    get value(){return value;}
  };
}
