/* model.js — 刺激の選び方（ラテン超方格）と評価関数の推定（リッジ回帰）・最適点探索・事後評価の候補づくり
   元のプログラムの式をそのまま、パラメータ数 D を引数で受け取る形にしたもの。 */
(function(){
'use strict';
const rnd=()=>Math.random();
function gauss(){let u=0,v=0;while(!u)u=rnd();while(!v)v=rnd();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v)}
const clip=v=>Math.min(1,Math.max(0,v));
function lhs(n,D){ // 各次元を n 等分し、どの区間からも1つずつ選ぶ（空間を均等に探索）
  const cols=[...Array(D)].map(()=>{const a=[...Array(n).keys()].map(i=>(i+rnd())/n);for(let i=n-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a});
  return [...Array(n).keys()].map(i=>cols.map(c=>c[i]));
}
const feat=x=>{const z=x.map(v=>(v-0.5)*2);return z.concat(z.map(v=>v*v-1/3))};
function solve(A,b){const n=b.length,M=A.map((r,i)=>[...r,b[i]]);
  for(let c=0;c<n;c++){let m=c;for(let r=c+1;r<n;r++)if(Math.abs(M[r][c])>Math.abs(M[m][c]))m=r;[M[c],M[m]]=[M[m],M[c]];
    for(let r=0;r<n;r++){if(r===c)continue;const f=M[r][c]/M[c][c];for(let k=c;k<=n;k++)M[r][k]-=f*M[c][k]}}
  return M.map((r,i)=>r[n]/r[i])}
function fit(data,lam=2){ // data: [{x:[...], r:評価}]
  const D=data[0].x.length;
  const X=data.map(d=>feat(d.x)),y=data.map(d=>d.r),my=y.reduce((a,b)=>a+b,0)/y.length,F=X[0].length;
  const A=[...Array(F)].map((_,i)=>[...Array(F)].map((_,j)=>X.reduce((s,r)=>s+r[i]*r[j],0)+(i===j?lam*(i<D?1:2):0)));
  const b=[...Array(F)].map((_,i)=>X.reduce((s,r,k)=>s+r[i]*(y[k]-my),0));
  const w=solve(A,b);
  const pred=x=>{const f=feat(x);return my+f.reduce((s,v,i)=>s+v*w[i],0)};
  const ss=y.reduce((s,v)=>s+(v-my)**2,0),se=data.reduce((s,d)=>s+(d.r-pred(d.x))**2,0);
  return {w,my,pred,r2:ss>0?1-se/ss:0};
}
function optimum(data,m,iters=3000){ // 予測評価が高く、かつ実際に高評価だった刺激から離れすぎない点
  const D=data[0].x.length;
  const top=[...data].sort((a,b)=>b.r-a.r).slice(0,5);
  const score=x=>{let dmin=1e9;for(const t of top){let d=0;for(let i=0;i<D;i++)d+=(x[i]-t.x[i])**2;dmin=Math.min(dmin,d)}return m.pred(x)-0.3*dmin};
  let best=top[0].x.slice(),bs=score(best);
  for(let n=0;n<iters;n++){const base=n%2?top[n%top.length].x:null;const x=base?base.map(v=>clip(v+gauss()*0.25)):[...Array(D)].map(rnd);const s=score(x);if(s>bs){bs=s;best=x}}
  for(const st of [0.1,0.05,0.02])for(let pass=0;pass<3;pass++)for(let i=0;i<D;i++)for(const sg of [-1,1]){const x=best.slice();x[i]=clip(x[i]+sg*st);const s=score(x);if(s>bs){bs=s;best=x}}
  return best;
}
/* variants：その人のモデルから「〇〇らしい」と感じそうな動きを、互いに違う形で k 個つくる
   1. 候補を4000個つくる（いちばんの動き・高評価だった試行のまわりを少しずつずらしたもの＋一部は無作為）
   2. 評価点（optimum と同じ：予測評価 − 高評価の試行から離れた分の減点）が、いちばんの動きから margin 以内のものだけ残す
   3. 1つ目は「いちばんの動き」。2つ目以降は、すでに選んだ動きから最も離れていて、かつ評価点が高めのものを順に選ぶ
   width：narrow（確かさ優先）／normal／wide（違い優先）。良い候補が少ない人では k 個に届かないことがある */
const WIDTH={narrow:{s:0.12,mg:0.4},normal:{s:0.2,mg:0.8},wide:{s:0.3,mg:1.3}};
function variants(data,m,k=10,width='normal',best=null){
  const W=WIDTH[width]||WIDTH.normal,D=data[0].x.length;
  const sorted=[...data].sort((a,b)=>b.r-a.r),top=sorted.slice(0,5),seeds=sorted.slice(0,8);
  const score=x=>{let dmin=1e9;for(const t of top){let d=0;for(let i=0;i<D;i++)d+=(x[i]-t.x[i])**2;dmin=Math.min(dmin,d)}return m.pred(x)-0.3*dmin};
  best=best||optimum(data,m);const bs=score(best);
  const cands=[];
  for(let n=0;n<4000;n++){
    const x=n%6===5?[...Array(D)].map(rnd):(n%3===0?best:seeds[n%seeds.length].x).map(v=>clip(v+gauss()*W.s));
    cands.push({x,s:score(x)});
  }
  let mg=W.mg,kept=cands.filter(c=>c.s>=bs-mg);
  while(kept.length<k*4&&mg<3){mg+=0.3;kept=cands.filter(c=>c.s>=bs-mg)} // 候補が少なすぎるときは基準を少しゆるめる
  const dist=(a,b)=>{let d=0;for(let i=0;i<D;i++)d+=(a[i]-b[i])**2;return Math.sqrt(d)};
  const sel=[{x:best,s:bs}],minSep=0.08*Math.sqrt(D); // ほとんど同じ動きは出さない
  while(sel.length<k){
    let pick=null,pv=-1;
    for(const c of kept){const md=Math.min(...sel.map(t=>dist(c.x,t.x)));if(md<minSep)continue;const q=(c.s-(bs-mg))/mg;const v=md*(0.5+0.5*q);if(v>pv){pv=v;pick=c}}
    if(!pick)break;sel.push(pick);
  }
  return sel.map((c,i)=>({rank:i+1,x:c.x,pred:Math.min(7,Math.max(1,m.pred(c.x)))}));
}
/* candidates：事後評価で見せる動きの列を n 個つくる（学習には戻さない＝事後評価は確認のためだけ）
   ・候補4000個（いちばんの動き／高評価だった試行のまわりをずらしたもの＋一部は無作為）に、optimum と同じ評価点をつける
   ・評価点の高い順に並べ、すでに選んだ動き（と avoid に入れた動き）から minSep 以上離れたものだけを採る＝似すぎた動きは出さない
   ・足りないときは間隔を少しずつ狭めて補う
   返り値の順番＝見せる順番（予測が高いものから） */
function candidates(data,m,n=30,width='normal',best=null,avoid=[]){
  const W=WIDTH[width]||WIDTH.normal,D=data[0].x.length;
  const sorted=[...data].sort((a,b)=>b.r-a.r),top=sorted.slice(0,5),seeds=sorted.slice(0,8);
  const score=x=>{let dmin=1e9;for(const t of top){let d=0;for(let i=0;i<D;i++)d+=(x[i]-t.x[i])**2;dmin=Math.min(dmin,d)}return m.pred(x)-0.3*dmin};
  best=best||optimum(data,m);
  const pool=[{x:best,s:score(best)}];
  for(let k=0;k<4000;k++){
    const x=k%6===5?[...Array(D)].map(rnd):(k%3===0?best:seeds[k%seeds.length].x).map(v=>clip(v+gauss()*W.s*1.3));
    pool.push({x,s:score(x)});
  }
  pool.sort((a,b)=>b.s-a.s);
  const dist=(a,b)=>{let d=0;for(let i=0;i<D;i++)d+=(a[i]-b[i])**2;return Math.sqrt(d)};
  const sel=[];let sep=0.12*Math.sqrt(D);
  while(sel.length<n&&sep>0.01){
    for(const c of pool){
      if(sel.length>=n)break;
      if(sel.includes(c))continue;
      if(avoid.some(a=>dist(a,c.x)<sep)||sel.some(t=>dist(t.x,c.x)<sep))continue;
      sel.push(c);
    }
    sep*=0.7;
  }
  return sel.map(c=>({x:c.x,pred:Math.min(7,Math.max(1,m.pred(c.x)))}));
}
function shuffle(a){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
window.MD={gauss,clip,lhs,fit,optimum,variants,candidates,shuffle};
})();
