/* api.js — Google スプレッドシート（Apps Script）とのやりとり。
   config.js の GAS_URL が空なら、同じことを localStorage で行う「デモモード」になる。
   シート：configs / make_sessions / make_trials / logs / compare_sessions / compare_trials / events */
(function(){
'use strict';
const URL_=()=>(window.GAS_URL||'').trim();
const demo=()=>!URL_();
const PUBLIC_SHEETS=['make_sessions','make_trials','logs','compare_sessions','compare_trials','events'];

/* GAS への POST は Content-Type を付けない（text/plain 扱い）ので、ブラウザの事前確認なしで送れる */
async function post(body){
  const r=await fetch(URL_(),{method:'POST',body:JSON.stringify(body),redirect:'follow'});
  if(!r.ok)throw new Error('HTTP '+r.status);
  const j=await r.json();if(!j.ok)throw new Error(j.error||'error');return j;
}
async function get(params){
  const r=await fetch(URL_()+'?'+new URLSearchParams(params).toString(),{redirect:'follow'});
  if(!r.ok)throw new Error('HTTP '+r.status);
  const j=await r.json();if(!j.ok)throw new Error(j.error||'error');return j;
}

/* ---- デモモード ---- */
const P='emo2_';
const LS={get:k=>{try{return JSON.parse(localStorage.getItem(P+k)||'[]')}catch(e){return[]}},
          set:(k,v)=>{try{localStorage.setItem(P+k,JSON.stringify(v))}catch(e){}}};
const now=()=>new Date().toISOString();
const mock={
  config(b){
    const c=LS.get('configs');
    const hit=b.id?c.filter(x=>x.id===b.id).pop():c.filter(x=>x.config.kind===b.kind).pop();
    if(!hit)throw new Error(b.id?'設定が見つかりません（'+b.id+'）':'まだ設定が保存されていません');
    return {ok:true,config:hit.config};
  },
  saveConfig(b){
    const c=LS.get('configs'),id=(b.config.kind==='compare'?'P':'M')+Date.now().toString(36);
    const cfg={...b.config,id,savedAt:now()};c.push({id,savedAt:cfg.savedAt,config:cfg});LS.set('configs',c);return {ok:true,id};
  },
  listConfigs(){return {ok:true,configs:LS.get('configs').slice().reverse()}},
  submit(b){
    if(!PUBLIC_SHEETS.includes(b.sheet))throw new Error('bad sheet');
    const t=LS.get(b.sheet);
    if(b.dedupe&&b.rows.length&&t.some(r=>r[b.dedupe]===b.rows[0][b.dedupe]))return {ok:true,duplicate:true};
    b.rows.forEach(r=>t.push({timestamp:now(),...r}));LS.set(b.sheet,t);return {ok:true};
  },
  query(b){if(b.type!=='configs'&&!PUBLIC_SHEETS.includes(b.type))throw new Error('bad type');return {ok:true,rows:LS.get(b.type)}},
  checkKey(){return {ok:true}}
};
async function call(action,body={}){
  if(demo()){await new Promise(r=>setTimeout(r,60));return mock[action](body)}
  if(action==='config')return get({action:'config',id:body.id||'',kind:body.kind||''});
  return post({action,...body});
}
window.API={
  demo,
  getConfig:(id,kind)=>call('config',{id,kind}).then(j=>j.config),
  saveConfig:(key,config)=>call('saveConfig',{key,config}),
  listConfigs:key=>call('listConfigs',{key}).then(j=>j.configs),
  submit:(sheet,rows,dedupe)=>call('submit',{sheet,rows,dedupe}),
  query:(key,type)=>call('query',{key,type}).then(j=>j.rows),
  checkKey:key=>call('checkKey',{key}),
  /* デモモードのデータを消す（コントロールページのデモ用） */
  clearDemo:()=>{Object.keys(localStorage).filter(k=>k.startsWith(P)).forEach(k=>localStorage.removeItem(k))},
  demoPut:(sheet,rows)=>{const t=LS.get(sheet);rows.forEach(r=>t.push({timestamp:now(),...r}));LS.set(sheet,t)}
};
})();
