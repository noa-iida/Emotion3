/* common.js — 3ページ共通の小さな道具 */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=p=>(p||'')+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const qs=k=>new URLSearchParams(location.search).get(k);
const store={get:(k,d=null)=>{try{const v=localStorage.getItem('emo2_'+k);return v==null?d:JSON.parse(v)}catch(e){return d}},
             set:(k,v)=>{try{localStorage.setItem('emo2_'+k,JSON.stringify(v))}catch(e){}},
             del:k=>{try{localStorage.removeItem('emo2_'+k)}catch(e){}}};

/* 送信の待ち行列：ブラウザ内に残し、通信が切れても自動で送り直す */
function Outbox(name,statusEl){
  const key='outbox_'+name;let busy=false,timer=null;
  const q=()=>store.get(key,[]);
  const paint=(t,ng)=>{if(statusEl){statusEl.textContent=t;statusEl.classList.toggle('ng',!!ng)}};
  async function flush(){
    if(busy)return;busy=true;clearTimeout(timer);
    try{
      let items=q();
      while(items.length){
        paint('データを送っています…（残り'+items.length+'件）');
        const it=items[0];
        await API.submit(it.sheet,it.rows,it.dedupe);
        items=q();items.shift();store.set(key,items);
      }
      paint('データは送信済みです');
    }catch(e){paint('通信を待っています（自動で送り直します）',true);timer=setTimeout(flush,4000)}
    finally{busy=false}
  }
  return {push(sheet,rows,dedupe){const it=q();it.push({sheet,rows,dedupe});store.set(key,it);flush()},
          flush,pending:()=>q().length};
}

/* 評価ボタン（1〜n） */
function likert(el,n,onPick){
  el.className='likert n'+n;el.style.gridTemplateColumns=`repeat(${n},minmax(0,1fr))`;
  el.innerHTML=[...Array(n)].map((_,i)=>`<button class="lk" data-v="${i+1}">${i+1}</button>`).join('');
  el.onclick=ev=>{const b=ev.target.closest('.lk');if(b&&!b.disabled)onPick(+b.dataset.v,b)};
  return {lock(on){el.querySelectorAll('.lk').forEach(b=>{b.disabled=on;b.classList.remove('on')})}};
}

/* IOS 尺度（Aron, Aron & Smollyan, 1992）の図：1＝重なりなし 〜 7＝ほとんど重なる。
   文字は円の外（上）に色つきで出す（重なりが大きいと円の中の文字が読めないため） */
function iosSVG(level,me='自分',other='相手'){
  const r=24,s=[56,44,35,27,19,11,5][level-1],cx=60,cy=46,a=cx-s/2,b=cx+s/2;
  const t=v=>esc(v.length>5?v.slice(0,5)+'…':v);
  return `<svg viewBox="0 0 120 74" aria-hidden="true">
    <text x="4" y="12" font-size="11" fill="#c4631f" font-weight="700">${t(me)}</text>
    <text x="116" y="12" font-size="11" fill="#3a7c68" font-weight="700" text-anchor="end">${t(other)}</text>
    <circle cx="${a}" cy="${cy}" r="${r}" fill="rgba(224,123,57,.18)" stroke="#e07b39" stroke-width="2.2"/>
    <circle cx="${b}" cy="${cy}" r="${r}" fill="rgba(79,158,134,.18)" stroke="#4f9e86" stroke-width="2.2"/></svg>`;
}
/* CSV（Excel で文字化けしないよう BOM つき） */
function toCSV(rows,cols){
  cols=cols||[...new Set(rows.flatMap(r=>Object.keys(r)))];
  const cell=v=>{v=v==null?'':String(v);return /[",\n\r]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
  return '﻿'+[cols.join(','),...rows.map(r=>cols.map(c=>cell(r[c])).join(','))].join('\r\n');
}
function download(name,text){
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/csv'}));a.download=name;
  document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500);
}
/* 二項検定（両側・正確）：k/n が 50% とちがうか */
function binomP(k,n,p=0.5){
  if(!n)return NaN;const lf=x=>{let s=0;for(let i=2;i<=x;i++)s+=Math.log(i);return s};
  const pr=i=>Math.exp(lf(n)-lf(i)-lf(n-i)+i*Math.log(p)+(n-i)*Math.log(1-p));
  const pk=pr(k);let s=0;for(let i=0;i<=n;i++){const v=pr(i);if(v<=pk*(1+1e-7))s+=v}return Math.min(1,s);
}
const pfmt=p=>!Number.isFinite(p)?'—':p<0.001?'< .001':p.toFixed(3).replace(/^0/,'');
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const show=(ids,on)=>{(Array.isArray(ids)?ids:[ids]).forEach(id=>$(id).classList.toggle('hidden',!on))};
/* パラメータ：配列 ⇔ {名前:値}。ログに無いパラメータ（あとから足したもの）は、そのパラメータの既定値（無ければ0.5）で補う */
const pobj=(robot,x)=>{const o={};RB.ROB[robot].P.forEach((d,i)=>o[d[0]]=+(+x[i]).toFixed(4));return o};
const pvec=(robot,o)=>RB.ROB[robot].P.map(d=>Math.min(1,Math.max(0,+(o?.[d[0]]??d[4]??0.5))));
const fill=(s,map)=>String(s).replace(/\{(\w+)\}/g,(m,k)=>map[k]!=null?map[k]:m);

window.U={$,esc,uid,qs,store,Outbox,likert,iosSVG,toCSV,download,binomP,pfmt,shuffle,show,pobj,pvec,fill};
})();
