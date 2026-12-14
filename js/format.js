'use strict';
/* Formatting: locale-aware numbers and capacities (decimal units, Windows binary units, TiB).
   Uses LOC / T / DSEP from i18n.js; T.u = [bytes, KB, MB, GB, TB, PB, EB] in the active language. */

const nfCache={};
function nf(v,d=2){const k=LOC+d;return(nfCache[k]||(nfCache[k]=new Intl.NumberFormat(LOC,{maximumFractionDigits:d}))).format(v);}
function pct(v,d=1){const k=LOC+'%'+d;return(nfCache[k]||(nfCache[k]=new Intl.NumberFormat(LOC,{style:'percent',maximumFractionDigits:d}))).format(v);}
/* plain fixed-point number with the locale's decimal separator and no digit grouping */
const fixed=(v,d)=>v.toFixed(d).replace('.',DSEP);

/* Decimal (SI) units, as printed on the drive label: → [number, unit] */
function decParts(b){
  const a=Math.abs(b);
  let i=a>=1e18?6:a>=1e15?5:a>=1e12?4:a>=1e9?3:a>=1e6?2:0;
  const digits=x=>x===0||x===2?0:2,val=x=>x?b/1000**x:b;
  /* 999.999 GB must read "1 TB", not "1,000 GB" */
  if(i&&i<6&&Math.abs(+val(i).toFixed(digits(i)))>=1000)i++;
  return[nf(val(i),digits(i)),T.u[i]];
}
const dec=b=>decParts(b).join(' ');

/* Windows File Explorer: binary units under decimal names, 3 significant digits, truncated (not rounded): → [number, unit, unitIndex] */
function winParts(b){
  const u=T.u;let v=b,i=0;
  while(v>=1000&&i<u.length-1){v/=1024;i++;}
  const d=i===0?0:v<10?2:v<100?1:0,f=10**d,x=Math.floor(v*f+1e-9)/f;
  return[fixed(x,d),u[i],i];
}
const win=b=>{const p=winParts(b);return p[0]+' '+p[1];};
/* Windows Disk Management: always GB (or MB) with two decimals, e.g. "3725.90 GB" */
const winDM=b=>b>=K.GiB?fixed(b/K.GiB,2)+' '+T.u[3]:fixed(b/K.MiB,0)+' '+T.u[2];
/* Honest binary units (Linux, NAS systems) */
const tib=b=>b>=K.TiB?nf(b/K.TiB)+' TiB':b>=K.GiB?nf(b/K.GiB)+' GiB':nf(b/K.MiB)+' MiB';
const bytesStr=b=>nf(Math.round(b),0);
