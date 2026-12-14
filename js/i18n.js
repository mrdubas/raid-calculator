'use strict';
/* i18n: dictionary registry, on-demand loading of lang/<code>.js, t(), plural forms, active locale.
   To add a language: create lang/<code>.js (copy lang/en.js, translate the values) and add a row to LANGS.
   Each lang file is one statement:  I18N["<code>"] = { "key": "text with {placeholders}", ... };
   Missing keys fall back to English. */

const I18N={};                       /* filled by lang/*.js */
const DEFAULT_LANG='en';
/* [code, native name, Intl locale used for numbers and plural rules] */
const LANGS=[
  ['en','English','en-US'],
  ['es','Español','es-ES'],
  ['zh-CN','简体中文','zh-CN'],
  ['fr','Français','fr-FR'],
  ['de','Deutsch','de-DE'],
  ['pt-BR','Português (Brasil)','pt-BR'],
  ['ja','日本語','ja-JP'],
  ['uk','Українська','uk-UA'],
  ['pl','Polski','pl-PL'],
  ['it','Italiano','it-IT'],
  ['ko','한국어','ko-KR']
];

let T={},LOC='en-US',PR=new Intl.PluralRules('en-US'),DSEP='.';

/* Loads lang/<code>.js once (plain <script>, so it also works from file://). Resolves true when available.
   Repeated calls for a language that is still loading share one request. */
const langLoads={};
function loadLang(code){
  if(I18N[code])return Promise.resolve(true);
  if(!LANGS.some(l=>l[0]===code))return Promise.resolve(false);
  return langLoads[code]||(langLoads[code]=new Promise(resolve=>{
    const s=document.createElement('script');
    s.src=`lang/${code}.js`;
    s.onload=()=>resolve(!!I18N[code]);
    s.onerror=()=>{delete langLoads[code];resolve(false);};
    document.head.appendChild(s);
  }));
}

/* Activates a loaded language (falls back to English). Returns the code actually in use. */
function setLocale(code){
  const l=LANGS.find(x=>x[0]===code&&I18N[x[0]])||LANGS.find(x=>x[0]===DEFAULT_LANG);
  T=I18N[l[0]]||{};LOC=l[2];PR=new Intl.PluralRules(LOC);
  DSEP=(new Intl.NumberFormat(LOC).formatToParts(1.5).find(p=>p.type==='decimal')||{value:'.'}).value;
  return l[0];
}

/* Translate key k, replacing {name} placeholders from v. */
function t(k,v){
  let s=T[k];
  if(s===undefined&&I18N[DEFAULT_LANG])s=I18N[DEFAULT_LANG][k];
  if(s===undefined)return k;
  return v?s.replace(/\{(\w+)\}/g,(m,x)=>x in v?v[x]:m):s;
}

/* Plural form of "disk" for n, and the ready "<n> disks" phrase. */
function dWord(n){const f=T.disks||I18N[DEFAULT_LANG].disks;return f[PR.select(n)]||f.other;}
const nDisks=n=>t('vizInfo',{n,disks:dWord(n)});
