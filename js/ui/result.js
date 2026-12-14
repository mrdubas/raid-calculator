'use strict';
/* Centre column: selected level, capacities (real / Windows / raw), allocation bar, stats,
   per-disk layout, "how systems show it" table and notes.
   Every write goes through setText / setHTML, so only what actually changed touches the DOM. */

const SEGK=['data','parity','mirror','spare','reserved','unused'];
const R={};
for(const id of['lvName','lvFormula','lvDesc','err','errT','errFix','tags','nReal','uReal','sReal','nWin','uWin','sWin','nRaw','uRaw','sRaw',
  'bar','barInfo','legend','stats','viz','vizInfo','sys','explain','notesCard','notes'])R[id]=$('#'+id);
const elResult=$('.result'),barSegs=[...R.bar.children];

function renderResult(r,need){
  const L=r.level,catName=t('cat.'+L.cat);
  setText(R.lvName,lvName(L));
  setText(R.lvFormula,t('capEq',{f:t('f.'+L.f[0],L.f[1])}));
  setText(R.lvDesc,t('d.'+L.id));
  setHidden(R.err,r.ok);elResult.classList.toggle('is-err',!r.ok);
  const rawP=decParts(r.raw);setText(R.nRaw,rawP[0]);setText(R.uRaw,rawP[1]);
  setHTML(R.sRaw,t('cap.rawSub',{n:r.total,disks:dWord(r.total),v:win(r.raw)}));

  if(!r.ok){
    setText(R.errT,errText(r));
    setHidden(R.errFix,!need);
    if(need){setText(R.errFix,t('fix',{n:need,disks:dWord(need)}));setAttr(R.errFix,'data-n',String(need));}
    setHTML(R.tags,`<span class="tag">${catName}</span><span class="tag warn">${t('tag.na')}</span>`);
    setText(R.nReal,'—');setText(R.nWin,'—');
    setText(R.uReal,'');setText(R.uWin,'');setHTML(R.sReal,'');setHTML(R.sWin,'');
    return;
  }

  const u=r.usable,dp=decParts(u),wp=winParts(u),diff=1-1000**wp[2]/1024**wp[2];
  setHTML(R.tags,`<span class="tag">${catName}</span><span class="tag ${r.ftMin?'good':'warn'}">${r.ftMin?t('tag.ft',{n:r.ftMin,disks:dWord(r.ftMin)}):t('tag.noprot')}</span><span class="tag">${t('tag.eff',{pct:pct(r.eff,0)})}</span>`);
  setText(R.nReal,dp[0]);setText(R.uReal,dp[1]);
  setHTML(R.sReal,t('cap.realSub',{bytes:bytesStr(u)}));
  setText(R.nWin,wp[0]);setText(R.uWin,wp[1]);
  setHTML(R.sWin,t('cap.winSub',{unit:wp[1],pct:pct(diff,2)}));

  barSegs.forEach((b,i)=>{
    const w=(r.raw?r.tot[SEGK[i]]/r.raw*100:0)+'%',d=r.tot[SEGK[i]]>0?'':'none';
    if(b._w!==w){b._w=w;b.style.width=w;}
    if(b._d!==d){b._d=d;b.style.display=d;}
  });
  setText(R.barInfo,t('barTotal',{v:dec(r.raw)}));
  setHTML(R.legend,SEGK.filter(k=>r.tot[k]>0).map(k=>`<div class="lg"><i class="s-${k}"></i><span>${t('seg.'+k)}</span><b>${dec(r.tot[k])}</b><em>${pct(r.tot[k]/r.raw,1)}</em></div>`).join(''));

  const red=r.tot.parity+r.tot.mirror,st=[];
  st.push([t('stat.ft'),nDisks(r.ftMin),r.ftMax>r.ftMin?t('stat.ftRange',{n:r.ftMax}):t(r.ftMin?'stat.ftOk':'stat.ftNone')]);
  st.push([t('stat.eff'),pct(r.eff,1),t('stat.effSub')]);
  st.push([t('stat.red'),red>0?dec(red):'—',t(red>0?(r.tot.parity>0&&r.tot.mirror>0?'red.both':r.tot.parity>0?'red.parity':'red.mirror'):'red.none')]);
  if(r.perf)st.push([t('stat.speed'),`×${nf(r.perf[0],1)} / ×${nf(r.perf[1],1)}`,t('stat.speedSub')]);
  st.push([t('stat.min'),String(L.min),r.spares?t('stat.minSubSp',{n:r.total,s:r.spares}):t('stat.minSub',{n:r.total})]);
  setHTML(R.stats,st.map(s=>`<div class="panel stat"><label>${s[0]}</label><b>${s[1]}</b><small>${s[2]}</small></div>`).join(''));

  renderViz(r);

  setHTML(R.sys,[
    [t('sys.explorer'),t('sys.explorerSub'),win(u),'hl'],
    [t('sys.dm'),'diskmgmt.msc',winDM(u),'hl'],
    [t('sys.linux'),t('sys.linuxSub'),tib(u),''],
    [t('sys.mac'),t('sys.macSub'),dec(u),''],
    [t('sys.bytes'),'',`<span class="mono">${bytesStr(u)}</span>`,'']
  ].map(x=>`<tr class="${x[3]}"><td>${x[0]}${x[1]?`<small>${x[1]}</small>`:''}</td><td>${x[2]}</td></tr>`).join(''));
  setHTML(R.explain,t('explain',{dec:bytesStr(1e12),bin:bytesStr(K.TiB),a:dec(u),b:win(u)}));

  const notes=buildNotes(r);
  setHidden(R.notesCard,!notes.length);
  setHTML(R.notes,notes.map(n=>`<li>${n}</li>`).join(''));
}

/* One column per disk, split into data / parity / mirror / … segments */
function renderViz(r){
  const d=r.disks,n=d.length,max=d.reduce((a,x)=>Math.max(a,x.size),0);
  const tw=(n<=8?3.3:n<=14?2.7:n<=24?2.1:n<=40?1.6:n<=72?1.15:.8)+'rem';
  const groups=[];let cur=null;
  d.forEach((x,i)=>{if(!cur||cur.g!==x.g){cur={g:x.g,items:[]};groups.push(cur);}cur.items.push([x,i]);});
  const ng=groups.filter(g=>g.g!=='spare').length,multi=ng>1,gname=r.gk?t(r.gk):(r.groupName||t('g.group'));
  const viz=R.viz;
  if(viz._tw!==tw){viz._tw=tw;viz.style.setProperty('--tw',tw);}
  viz.classList.toggle('dense',n>40);
  /* equal disks share their segs array (see engine/layouts.js), so the markup of a disk is built once per run of
     equal disks; only the disk number differs. \u0001 marks where the number goes. */
  let mSegs=null,mSize=-1,mParts=null;
  const disk=(x,i)=>{
    if(x.segs!==mSegs||x.size!==mSize){
      mSegs=x.segs;mSize=x.size;
      const tip=t('tip.disk',{i:'\u0001',size:dec(x.size)})+'\n'+x.segs.map(s=>`${t('seg.'+s[0])}: ${dec(s[1])}`).join('\n');
      mParts=`<div class="dk" title="${tip}"><div class="dk-b" style="height:calc(var(--th)*${Math.max(.28,x.size/max).toFixed(3)})">${x.segs.map(s=>`<i class="s-${s[0]}" style="flex-grow:${(s[1]/x.size).toFixed(4)}"></i>`).join('')}</div><span class="dk-n">\u0001</span></div>`.split('\u0001');
    }
    return mParts.join(i+1);
  };
  setHTML(viz,groups.map(g=>{
    const label=g.g==='spare'?t('seg.spare'):(multi?`${gname} ${g.g+1}`:'');
    return`<div class="vg${label?'':' solo'}">${label?`<div class="vg-l">${label}</div>`:''}<div class="vg-d">${g.items.map(([x,i])=>disk(x,i)).join('')}</div></div>`;}).join(''));
  setText(R.vizInfo,multi?t('vizInfoG',{n,disks:dWord(n),g:ng}):nDisks(n));
}

/* Context-dependent remarks (ZFS slop/padding, mixed sizes, NTFS limits, …) */
function buildNotes(r){
  const a=[],L=r.level,u=r.usable;
  if(r.zfs){
    if(r.zfs.ovh){
      a.push(t('n.slop',{v:dec(r.zfs.slop)}));
      if(r.zfs.ratio<r.zfs.ideal-1e-9)a.push(t('n.padding',{a:pct(r.zfs.ratio,2),b:pct(r.zfs.ideal,2)}));
    }
    a.push(t('n.fill',{a:dec(u*.8),b:win(u*.8)}));
  }
  if(r.tot.unused>0)a.push(HW.has(L.cat)?t('n.mixedHw',{m:dec(r.m),u:dec(r.tot.unused)}):r.zfs?t('n.mixedZfs',{u:dec(r.tot.unused)}):t('n.unused',{u:dec(r.tot.unused)}));
  if(L.cat==='win'){a.push(t('n.slab'));if(r.cols)a.push(t('n.cols',{c:r.cols}));}
  if(['raid5','raidz1','braid5','shr1','ssp','raidf1','raid50'].includes(L.id)&&r.m>=8e12)a.push(t('n.rebuild'));
  if(r.ftMin===0)a.push(t('n.noRed'));
  if(r.spares)a.push(t('n.spares',{n:r.spares,disks:dWord(r.spares)}));
  if(L.id==='unraid'||L.id==='snapraid')a.push(t('n.speed1'));
  if(!HW.has(L.cat)&&L.cat!=='win')return a;
  if(u>16*K.TiB)a.push(t('n.ntfs16'));else if(u>2*K.TiB)a.push(t('n.gpt'));
  return a;
}

R.errFix.addEventListener('click',e=>setTotalDisks(+e.currentTarget.dataset.n));
