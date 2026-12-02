/* robots.js — ロボットの3Dモデル・動きの生成・描画（被験者用／実験者用ページで共通）
   元の単一HTMLから、ロボット部分だけを取り出したもの。動きの式・モデルは元のまま。 */
(function(){
'use strict';
const T=window.THREE;
const EMO=[
 {k:'anger',ja:'怒り',en:'Anger',c:'#c8402c'},
 {k:'disgust',ja:'嫌悪',en:'Disgust',c:'#6f7d2a'},
 {k:'fear',ja:'恐れ',en:'Fear',c:'#5b4b9a'},
 {k:'joy',ja:'喜び',en:'Happiness',c:'#d98a12'},
 {k:'sad',ja:'悲しみ',en:'Sadness',c:'#2f6aa8'},
 {k:'surprise',ja:'驚き',en:'Surprise',c:'#c2417f'}];
const LIM={arm:[-90,30],pitch:[-50,50],yaw:[-60,60]};
const R=Math.PI/180;

/*KUR*/
function jointsKurumi(x,t){
  const p={};ROB.kurumi.P.forEach((d,i)=>p[d[0]]=x[i]);
  const f=0.3+1.9*p.tempo,ph=2*Math.PI*f*t;
  const wav=a=>{const s=Math.sin(a);return Math.sign(s)*Math.pow(Math.abs(s),1-0.88*p.sharp)};
  const Tb=2.6,act=1-0.72*p.burst,pos=(t%Tb)/Tb,rmp=0.04+0.1*(1-p.sharp);
  const env=p.burst<0.02?1:Math.max(0,Math.min(1,pos/rmp,(act-pos)/rmp));
  const a=(0.1+0.9*p.amp)*env,tr=p.tremor*p.tremor*7;
  const n=k=>tr*(Math.sin(t*(59+k*7.3)+k)+Math.sin(t*(43+k*5.1)+2*k))/2;
  const ag=0.25+0.75*p.focus,hg=0.25+0.75*(1-p.focus);
  const base=-90+120*p.armBase,d=p.armDiff*45;
  const wR=wav(ph),wL=wav(ph+Math.PI*p.alt),wh=wav(ph+0.6);
  const cl=(v,l)=>Math.min(l[1],Math.max(l[0],v));
  return [
    cl(base+d+55*a*ag*wR+n(1),LIM.arm),              // 右腕（ロボットから見て右）
    cl(base-d+55*a*ag*wL+n(2),LIM.arm),              // 左腕
    cl(-50+100*p.headPitch+(1-p.headMove)*40*a*hg*wh+n(3),LIM.pitch), // 首ピッチ（+でうつむく）
    cl(60*p.headYaw+p.headMove*30*a*hg*wh+0.5*n(4),LIM.yaw)                // 胴体ヨー（台の上で体ごと回る。+でロボットの左を向く）
  ];
}
/*MID1*/
function buildKurumi(skin){
  const mat=(c,r)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:0.15});
  const blk=mat(0x1a1b1e,0.45),srv=mat(0x2c2e33,0.5),scr=mat(0x8d9096,0.3),hole=mat(0x050506,0.8);
  const M=(g,m)=>{const o=new T.Mesh(g,m);o.castShadow=true;o.receiveShadow=true;return o};
  const eMat=new T.LineBasicMaterial({color:0x6b6e75,transparent:true,opacity:0.55});
  const edge=o=>{o.add(new T.LineSegments(new T.EdgesGeometry(o.geometry,35),eMat));return o};
  const box=(w,h,d,m,r=0.05)=>edge(M(rbox(w,h,d,r),m));
  const cyl=(r,h,m,seg=32)=>edge(M(new T.CylinderGeometry(r,r,h,seg),m));
  const root=new T.Group();
  // base: round (top view), chamfered top edge, front button, 4 feet
  const prof=[[0,0.06],[1.5,0.06],[1.55,0.12],[1.55,0.92],[1.5,1.08],[1.38,1.18],[0,1.18]].map(([x,y])=>new T.Vector2(x,y));
  root.add(edge(M(new T.LatheGeometry(prof,72),blk)));
  for(const [x,z] of [[-1.0,0.75],[1.0,0.75],[-1.0,-0.75],[1.0,-0.75]]){const f=box(0.24,0.06,0.16,srv,0.02);f.position.set(x,0.03,z);root.add(f)}
  const b1=cyl(0.2,0.05,srv);b1.rotation.x=Math.PI/2;b1.position.set(0,0.62,1.55);root.add(b1);
  const b2=cyl(0.13,0.07,blk);b2.rotation.x=Math.PI/2;b2.position.set(0,0.62,1.57);root.add(b2);
  for(const [x,z] of [[-0.25,-1.2],[0,-1.25],[0.25,-1.2]]){const h=cyl(0.07,0.02,hole,16);h.position.set(x,1.18,z);root.add(h)}
  const tor=new T.Group();root.add(tor); // everything above the base turns on the torso-yaw axis (ID1)
  // torso column
  const torso=box(1.0,2.35,0.85,blk,0.06);torso.position.y=1.18+1.175;tor.add(torso);
  const grill=box(0.62,0.5,0.03,srv,0.12);grill.position.set(0,1.85,0.43);tor.add(grill);
  for(let i=0;i<3;i++){const g=box(0.48,0.08,0.03,hole,0.04);g.position.set(0,1.69+i*0.16,0.45);tor.add(g)}
  // top U-bracket holding neck/pitch servo
  for(const s of[-1,1]){const pl=box(0.08,0.5,0.6,blk,0.02);pl.position.set(s*0.33,3.36,0);tor.add(pl)}
  const sb=box(0.5,0.42,0.5,srv,0.03);sb.position.set(0,3.32,0);tor.add(sb);
  // shoulder servo brackets on torso sides
  const shY=3.18;
  for(const s of[-1,1]){const br=box(0.2,0.6,0.55,srv,0.03);br.position.set(s*0.56,shY,0);tor.add(br)}
  // head: pitch pivot in the top bracket, yaw above it
  const pitch=new T.Group();pitch.position.set(0,3.3,0);tor.add(pitch);
  const yaw=pitch; // no separate head yaw on the real robot
  const pivot=cyl(0.12,0.66,scr,20);pivot.rotation.z=Math.PI/2;pitch.add(pivot);
  const nk=cyl(0.27,0.42,blk,40);nk.position.y=0.45;yaw.add(nk);
  const nr=cyl(0.29,0.05,srv,40);nr.position.y=0.25;yaw.add(nr);
  const hd=M(new T.SphereGeometry(0.36,48,32),blk);hd.position.y=0.95;yaw.add(hd);
  // arms: horn disc with screws + flat bar with rounded tip and hole; rest pose = -30°
  const arms=[];
  for(const s of[-1,1]){ // s=-1: robot's right (viewer left)
    const g=new T.Group();g.position.set(s*0.78,shY,0.1);tor.add(g);
    const horn=cyl(0.18,0.08,srv);horn.rotation.x=Math.PI/2;horn.position.z=0.12;g.add(horn);
    for(let k=0;k<4;k++){const sc_=cyl(0.025,0.03,scr,10);sc_.rotation.x=Math.PI/2;const a=k*Math.PI/2+Math.PI/4;sc_.position.set(Math.cos(a)*0.11,Math.sin(a)*0.11,0.17);g.add(sc_)}
    const cap=cyl(0.05,0.03,scr,16);cap.rotation.x=Math.PI/2;cap.position.z=0.17;g.add(cap);
    const mount=box(0.36,0.42,0.1,blk,0.05);mount.position.set(s*0.12,0,0.06);g.add(mount);
    const bar=box(0.88,0.3,0.09,blk,0.045);bar.position.set(s*0.6,0,0.06);g.add(bar);
    const tip=cyl(0.15,0.09,blk,28);tip.rotation.x=Math.PI/2;tip.position.set(s*1.04,0,0.06);g.add(tip);
    const hl=cyl(0.035,0.1,scr,12);hl.rotation.x=Math.PI/2;hl.position.set(s*0.88,0,0.065);g.add(hl);
    arms.push({s,g});
  }
  const rig={root,yaw:tor,pitch,arms,hem:null};
  if(skin==='sheep'){ // 着ぐるみを着せる：台座より上の骨格は衣装の中に隠れ、黒い台座は外に見えたまま
    tor.traverse(o=>{if(o.isMesh||o.isLineSegments)o.visible=false});
    const d=dressSheep(tor,pitch,arms);rig.hem=d.hem;rig.sheep=d;
  }
  return rig;
}
/* ---------- くるみちゃんの着ぐるみ：ひつじのパペット ----------
   作り方：実物の写真から、まず2Dのキャラクター設計図（sheep2d.svg：正面・腕を上げた正面・横）を描き、それを立体に起こした。
   ・質感：輪郭線はつけず、ぬいぐるみの布（sheen）の上に、長めの毛が縦長の束にまとまって下へ流れるファー（locks）と、やわらかいうぶ毛（fuzz）をのせる
   ・毛：ふちの小さな毛束のでこぼこと、体の「v」の毛の流れの模様で表す。陰の向き（法線）は元のなめらかなままなので、陰はきれい
   ・つなぎ目：腕・足・耳・前髪はみな同じ布で、体や頭にめり込ませてつなぎ目を目立たせない。前髪はフードの前上をふくらませて作る
   ・顔：小顔で縦長。ほっぺはふっくら、あごは丸い。横から見ると鼻先がいちばん前に出て、鼻と口はその頂点
   ・目：まんまるの黒い粒。顔の側面に付いているので、正面から見ると外へ流れて垂れ目に見える
   ・耳：頭の横から垂れ下がる、厚みのある耳。うなずくと重さで少し揺れる
   ・後頭部：フードの後ろが首の下まで下りて、背中までなだらかにつながる
   ・腕（袖）：肩から生え、くるみちゃんの腕の角度そのままに回る。腕を上げると肩の布もいっしょに上がる
   ・足：太め。左右に開いて台座の縁から垂れる。黒い台座は外に見えたまま
   骨格の動き（腕・首ピッチ・胴体ヨー）の式は変えていない。 */
let toonTex=null;
function toonTextures(){
  if(toonTex)return toonTex;
  const grad=new T.DataTexture(new Uint8Array([120,190,235,255]),4,1,T.RedFormat);grad.minFilter=grad.magFilter=T.NearestFilter;grad.needsUpdate=true;
  let seed=5;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
  const mk=(n,draw)=>{const c=document.createElement('canvas');c.width=c.height=n;draw(c.getContext('2d'),n);const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace;return t};
  // 毛の「v」の線：設計図と同じ、毛束の流れを表す小さな線（下向きの v）
  const wool=mk(512,(g,n)=>{g.fillStyle='#f1e7d2';g.fillRect(0,0,n,n);g.strokeStyle='#d9c6a2';g.lineWidth=5;g.lineCap='round';g.lineJoin='round';
    const pts=[];for(let i=0;i<46;i++){let x,y,ok,k=0;do{x=rnd()*n;y=rnd()*n;ok=pts.every(p=>Math.hypot(p[0]-x,p[1]-y)>52);k++}while(!ok&&k<50);pts.push([x,y])}
    for(const [x,y] of pts){const r=11+rnd()*8,a=(rnd()-0.5)*0.6;for(const [ox,oy] of[[0,0],[n,0],[-n,0],[0,n],[0,-n]]){
      g.beginPath();g.moveTo(x+ox-r*Math.cos(a),y+oy-r*0.6+r*Math.sin(a)*0.3);g.quadraticCurveTo(x+ox-r*0.15,y+oy+r*0.2,x+ox,y+oy+r*0.5);g.quadraticCurveTo(x+ox+r*0.15,y+oy+r*0.2,x+ox+r*Math.cos(a),y+oy-r*0.6-r*Math.sin(a)*0.3);g.stroke()}}});
  return toonTex={grad,wool};
}
function dressSheep(tor,pitch,arms){
  const tx=toonTextures();
  const LINE=0x8b6c52,FACE=0xf8efde,HOOF=0x8f6544,PINK=0xf1b3b9,EAR_IN=0xf3c9cb,EYE=0x151117;
  const toon=(c,map,sh=1)=>new T.MeshPhysicalMaterial({color:c,map:map||null,roughness:1,metalness:0,sheen:sh,sheenRoughness:0.55,sheenColor:new T.Color(0xfff8ec)}); // ぬいぐるみの布：表面のうぶ毛が光をふわっと返す（sheen）
  const rep=(t,u,v)=>{const c=t.clone();c.repeat.set(u,v);c.needsUpdate=true;return c};
  /* ファー：同じ形を少しずつ外へずらした薄い殻を重ね、外ほどまばらで明るくする（ふわふわのうぶ毛）。
     毛の点はやわらかいぼかしの小さな点なので、輪郭がふんわりにじむ。色は根元も先もクリーム色なので汚れて見えない */
  if(!toonTex.fuzz){const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,256,256);
    let sd=7;const rn=()=>{sd=(sd*16807)%2147483647;return sd/2147483647};
    for(let c=0;c<230;c++){const cx=rn()*256,cy=rn()*256,cr=5+rn()*7,n=8+Math.floor(rn()*10);for(let k=0;k<n;k++){const a=rn()*6.283,d=Math.sqrt(rn())*cr,x=(cx+Math.cos(a)*d+256)%256,y=(cy+Math.sin(a)*d*1.4+256)%256,r=1.6+rn()*2.2,gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba(255,255,255,0.95)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,7);g.fill()}} // 毛の束：小さな点を束ごとにまとめる
    toonTex.fuzz=new T.CanvasTexture(c);toonTex.fuzz.wrapS=toonTex.fuzz.wrapT=T.RepeatWrapping;}
  /* 毛の束（ロック）：本物のファーは、毛が束にまとまり、束ごとに先へ向かって細くとがり、下へ流れる。
     束の地図（ボロノイ：束の中心ほど値が高い円すい）を作り、外の殻ほど高い値のところだけ残す（alphaTest）。
     すると殻を重ねたとき、束が根元は太く先はとがった房になる。根元は少し暗く（束のすき間の影）、毛先は明るい */
  if(!toonTex.locks){const N=256,C=8,c=document.createElement('canvas');c.width=c.height=N;const g=c.getContext('2d'),im=g.createImageData(N,N);
    let sd=11;const rn=()=>{sd=(sd*16807)%2147483647;return sd/2147483647};
    const cells=[];for(let i=0;i<95;i++)cells.push({x:rn()*N,y:rn()*N,r:N*(0.11+0.09*rn()),a:(rn()-0.5)*0.5,h:0.75+0.25*rn(),p:[rn()*6.28,rn()*6.28,rn()*6.28]}); // 束は大きさも位置もばらばら（規則的だと羽根のように見える）
    for(let py=0;py<N;py++)for(let px=0;px<N;px++){let best=0;
      for(const q of cells){let dx=px-q.x,dy=py-q.y;dx-=N*Math.round(dx/N);dy-=N*Math.round(dy/N);
        const d=Math.hypot(dx,dy*0.62)/q.r;if(d<1){const w=dx*Math.cos(q.a)-dy*Math.sin(q.a),nz=(Math.sin(w*1.7+q.p[0])+Math.sin(w*2.9+q.p[1])+Math.sin(w*4.3+q.p[2]))/3,strand=0.55+0.45*(0.5+0.5*nz); // 束の中に、毛の流れにそった不ぞろいな毛筋
          best=Math.max(best,Math.pow(1-d,0.8)*strand*q.h)}} // 縦長の束、中に毛筋
      const o=(py*N+px)*4,v=Math.round(255*Math.min(1,best*1.15));im.data[o]=im.data[o+1]=im.data[o+2]=v;im.data[o+3]=255}
    g.putImageData(im,0,0);toonTex.locks=new T.CanvasTexture(c);toonTex.locks.wrapS=toonTex.locks.wrapT=T.RepeatWrapping;}
  const locks=(mesh,len,n,u,v,c0=0xa9926c,c1=0xf3e9d4)=>{const geo=mesh.geometry,P=geo.attributes.position,N=geo.attributes.normal,am=rep(toonTex.locks,u,v),out=[];
    for(let k=1;k<=n;k++){const f=k/n,g=geo.clone(),q=g.attributes.position;
      for(let i=0;i<q.count;i++)q.setXYZ(i,P.getX(i)+N.getX(i)*len*f,P.getY(i)+N.getY(i)*len*f-len*0.65*f*f,P.getZ(i)+N.getZ(i)*len*f); // 外ほど下へ流れる
      const m=new T.Mesh(g,new T.MeshStandardMaterial({color:new T.Color(c0).lerp(new T.Color(c1),Math.pow(f,0.7)),roughness:1,metalness:0,alphaMap:am,alphaTest:0.2+0.74*f})); // 根元から束のすき間を開ける＝束がはっきり分かれる
      m.castShadow=false;m.receiveShadow=false;mesh.add(m);out.push(g)}
    return out};
  const fuzz=(mesh,len,n,u,v,c0=0xe9dabb,c1=0xf7eedc)=>{const geo=mesh.geometry,P=geo.attributes.position,N=geo.attributes.normal,am=rep(toonTex.fuzz,u,v),out=[];
    for(let k=1;k<=n;k++){const f=k/n,g=geo.clone(),q=g.attributes.position;
      for(let i=0;i<q.count;i++)q.setXYZ(i,P.getX(i)+N.getX(i)*len*f,P.getY(i)+N.getY(i)*len*f-len*0.35*f*f,P.getZ(i)+N.getZ(i)*len*f);
      const m=new T.Mesh(g,new T.MeshStandardMaterial({color:new T.Color(c0).lerp(new T.Color(c1),f),roughness:1,metalness:0,alphaMap:am,transparent:true,opacity:0.95*Math.pow(1-f*0.85,1.4),depthWrite:false}));
      m.renderOrder=5+k;mesh.add(m);out.push(g)}
    return out};
  const woolM=(u,v)=>toon(0xcdb995,null); // 毛の下の地：束のすき間の影になる少し暗いクリーム
  const sst=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
  // 輪郭線：法線の向きに w だけふくらませた殻を、裏面だけ描く
  const shell=(g,w)=>{const s=g.clone(),p=s.attributes.position,n=g.attributes.normal;for(let i=0;i<p.count;i++)p.setXYZ(i,p.getX(i)+n.getX(i)*w,p.getY(i)+n.getY(i)*w,p.getZ(i)+n.getZ(i)*w);return s};
  const inked=(g,m)=>{const o=new T.Mesh(g,m);o.castShadow=true;o.receiveShadow=false;return o}; // 自分の影は落とさない（頭や耳の影が背中・体に暗いしみのように出るため）。床の影はそのまま // 輪郭線はつけない（リアルに見せるため）
  // ふちの毛束：大きなうねり＋小さな毛束のでこぼこ（設計図の輪郭のギザギザ）
  const tuft=(g,amp,fr,big=0)=>{g.computeVertexNormals();const p=g.attributes.position,nr=g.attributes.normal;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const small=Math.sin(fr*x+0.3)*Math.sin(fr*1.13*y+1.1)*Math.sin(fr*0.97*z+2.3);
    const d=amp*Math.max(-0.3,small)+big*(Math.sin(2.1*x+1.3)*Math.sin(2.3*y+0.4)+Math.sin(1.9*z+2.1)*Math.sin(1.7*(x+y)))/2;
    p.setXYZ(i,x+nr.getX(i)*d,y+nr.getY(i)*d,z+nr.getZ(i)*d)}return g}; // 法線は元のなめらかなまま＝陰はきれい、輪郭だけギザギザ
  const curve=(pts,n)=>{const c=new T.CatmullRomCurve3(pts.map(([x,y])=>new T.Vector3(x,y,0)));return c.getPoints(n).map(v=>new T.Vector2(Math.max(0.001,v.x),v.y))};
  const hoof=(r)=>inked(new T.SphereGeometry(r,28,20),toon(HOOF,null,0.6));
  const cos=new T.Group();tor.add(cos);

  /* 体（設計図の体の輪郭を回転させた形）。腕を上げると肩の布が引き上がり、体は少し縦にのびて細くなる */
  const bprof=curve([[0.001,1.28],[0.8,1.3],[1.36,1.45],[1.48,1.9],[1.36,2.45],[1.2,3.0],[0.95,3.5],[0.55,3.88],[0.001,4.02]],60);
  const bgeo=new T.LatheGeometry(bprof,120);bgeo.rotateY(Math.PI);bgeo.scale(0.92,1,0.82); // 胴体は少し細め
  {const q=bgeo.attributes.position;for(let i=0;i<q.count;i++){const x=q.getX(i),y=q.getY(i),z=q.getZ(i),f=Math.max(0,z)/(Math.hypot(x,z)+1e-6);q.setZ(i,z+0.17*Math.exp(-(((y-2.15)/0.62)**2))*Math.pow(f,1.5))}} // 丸いおなか：前へぽっこり
  tuft(bgeo,0.05,13,0.06);
  const body=inked(bgeo,woolM(6,4),0.04);cos.add(body);
  const bodyWarp=(x,y,z,o,uR,uL)=>{const s=x<0?-1:1,u=s<0?uR:uL,um=(uR+uL)/2;
    const w=sst(0.25,1.2,Math.abs(x))*sst(2.1,3.7,y)*u,yb=1.28+(y-1.28)*(1+0.06*um),slim=1-0.08*um*sst(3.4,1.9,y);
    o[0]=x*slim+s*0.1*w;o[1]=yb+0.5*w;o[2]=z*slim*(1-0.12*w)};
  const bodyFur=[...locks(body,0.17,10,4,2),...fuzz(body,0.12,3,8,5,0xe4d3b2,0xf3e8d3)]; // 束になった毛＋その上のやわらかいうぶ毛
  const warpSet=[bgeo,...bodyFur].map(g=>({g,r:Float32Array.from(g.attributes.position.array)}));
  const warpBody=(uR,uL)=>{const o=[0,0,0];for(const {g,r} of warpSet){const P=g.attributes.position.array;for(let i=0;i<P.length;i+=3){bodyWarp(r[i],r[i+1],r[i+2],o,uR,uL);P[i]=o[0];P[i+1]=o[1];P[i+2]=o[2]}g.attributes.position.needsUpdate=true;g.computeBoundingSphere()}};

  /* 足：左右に開いて台座の縁から垂れる。先にうす茶のひづめ */
  const hem=new T.Group();cos.add(hem);
  const limbGeo=(r,L)=>{const g=tuft(new T.CapsuleGeometry(r,L,10,28),0.035,15,0.02);return g};
  for(const s of[-1,1]){
    const dir=new T.Vector3(s*0.93,-0.3,0.3).normalize(),q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,-1,0),dir);
    const g=new T.Group();g.position.set(s*0.9,1.72,0.35);g.quaternion.copy(q);hem.add(g);
    const lg=inked(limbGeo(0.66,0.3),woolM(2,2));lg.position.y=-0.3;g.add(lg);locks(lg,0.12,8,2,2);fuzz(lg,0.09,3,3,3,0xe4d3b2,0xf3e8d3);
    const h=hoof(0.4);h.scale.set(1,0.5,1);h.position.y=-1.14;g.add(h); // 足先にも手と同じ茶色の丸がのぞく
  }

  /* 腕（袖）：くるみちゃんの腕の角度（下ろす−90°〜水平0°〜上げる+30°）と同じ角度で回る。先にひづめ */
  const sleeves=[];
  for(const A of arms){
    const s=A.s,g=new T.Group();g.position.set(s*0.72,3.02,0.06);cos.add(g); // 付け根は細く体の中にうめる：腕を下ろしても腕の上が「肩」に見えない。先ほど太いミトン形
    const sg=tuft(new T.LatheGeometry(curve([[0.001,-0.25],[0.5,-0.16],[0.62,0.2],[0.68,0.6],[0.72,0.92],[0.68,1.16],[0.46,1.36],[0.001,1.44]],40),48),0.035,15,0.02);sg.rotateZ(-s*Math.PI/2);sg.translate(0,0.14,0); // 太い袖：付け根ほど太く、なで肩につながる
    const tg=new T.Group();g.add(tg); // 袖の傾き：腕を下ろすほど、先が体の外へ開く（腕の角度そのものは変えない）
    const sl=inked(sg,woolM(2,2));tg.add(sl);locks(sl,0.12,8,2,2);fuzz(sl,0.09,3,3,3,0xe4d3b2,0xf3e8d3);
    const h=hoof(0.38);h.scale.set(0.62,1,1);h.position.set(s*1.42,0.3,0.1);tg.add(h); // ひづめは袖の先の外側：腕を下ろしても体にうまらず見える
    sleeves.push({s,g,h,tg});
  }

  /* 頭：毛のフード（設計図の頭の輪郭）。前髪が額にかぶさる */
  const hd=new T.Group();hd.position.set(0,1.38,0.02);hd.scale.setScalar(0.95);pitch.add(hd);
  const hgeo=new T.SphereGeometry(1,72,54);{const q=hgeo.attributes.position;for(let i=0;i<q.count;i++){const x=q.getX(i),y=q.getY(i),z=q.getZ(i);
    const yc=0.52+0.04*Math.sin(x*9+0.6)+0.025*Math.sin(x*17),fr=z>0?Math.exp(-((x/0.82)**2+((y-yc)/0.34)**2))*z:0; // 前髪：フードの前上が額の幅いっぱいにふくらんで垂れる（生えぎわは丸い弧に、毛束のゆらぎ）
    q.setXYZ(i,x*(1.08-0.12*Math.max(0,-y))*(1-0.32*Math.max(0,z)*sst(0.75,0.1,y)),(y>0?y*1.1:y*(z<0?1.0+0.25*(-z):0.75))-0.06*fr,(z>0?z*0.68:z*1.02)-0.05+0.36*fr)}} // まんまるの頭 // 後ろは首の下まで毛が下りる
  const hood=inked(tuft(hgeo,0.07,9,0.05),woolM(4,3));hd.add(hood);locks(hood,0.15,10,3,2);fuzz(hood,0.11,3,6,4,0xe4d3b2,0xf3e8d3); // 大きめのふわふわの毛束

  /* 顔：実物の写真（正面・横・斜め・真上）から寸法をとった。y は頭の中心から上下、u は左右（−1〜1）
     ・正面：額（フードの前髪の下）から下へ。いちばん広いのは目の高さ。そこから鼻先・口元へ向かって細くなり、丸いあごで終わる
     ・横：額から鼻先へ、ほぼまっすぐ前下がりにのびるマズル。鼻はその先端。口は先端の少し下、あごは口の下に丸くふくらんでのどへ戻る
     ・目：目の高さ（額のすぐ下）の顔の側面。目のまわりは少しくぼむ
     ・鼻：ピンクの糸で縫った小さな逆三角。そこから茶色の糸がまっすぐ下りて、口はゆるい「へ」の字が2つ（ω） */
  const lerpT=(tab,y)=>{const n=tab.length;if(y>=tab[0][0])return tab[0][1];if(y<=tab[n-1][0])return tab[n-1][1];let k=1;while(tab[k][0]>y)k++;const t=(tab[k-1][0]-y)/(tab[k-1][0]-tab[k][0]),v=m=>tab[Math.max(0,Math.min(n-1,m))][1],p0=v(k-2),p1=v(k-1),p2=v(k),p3=v(k+1);return 0.5*(2*p1+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t*t+(-p0+3*p1-3*p2+p3)*t*t*t)}; // 表の点をなめらかな曲線でつなぐ
  const YT=0.5,YB=-0.9; // あごは短め                                                                                   // 額の上・あごの下
  const Wt=[[0.5,0.28],[0.38,0.52],[0.2,0.62],[0.05,0.64],[-0.15,0.62],[-0.35,0.58],[-0.52,0.53],[-0.68,0.45],[-0.82,0.3],[-0.9,0.05]]; // 正面の半分の幅：下までふっくら丸く
  const Dt=[[0.5,0.6],[0.3,0.77],[0.1,0.87],[-0.1,0.95],[-0.2,0.995],[-0.28,1.015],[-0.36,1.02],[-0.44,1.005],[-0.54,0.96],[-0.7,0.78],[-0.83,0.6],[-0.9,0.42]]; // 横から見た前の線：おでこは丸く、鼻先（y=-0.33）が一番前。マズルは短め
  const ZB=0.05,EP=[0.585,0.0]; // 目の位置（u, y）
  const fmap=(x,y,z)=>{ // 単位球の点 → 顔の表面
    const b=y,cr=Math.sqrt(Math.max(1e-6,1-b*b)),u=Math.max(-1,Math.min(1,x/cr)),Y=YB+(b+1)/2*(YT-YB);
    const W=lerpT(Wt,Y),D=lerpT(Dt,Y),zf=z/cr;
    let X=u*W,Z=zf>=0?ZB+(D-ZB)*Math.pow(Math.max(0,1-u*u),0.5):ZB+zf*0.2;
    if(zf>=0){const e=Math.exp(-(((Math.abs(u)-EP[0])/0.16)**2+((Y-EP[1])/0.13)**2));X-=Math.sign(u)*0.012*e;Z-=0.012*e;
    } // 目のまわりのくぼみ
    return [X,Y,Z]};
  const fgeo=new T.SphereGeometry(1,110,90);{const q=fgeo.attributes.position;for(let i=0;i<q.count;i++)q.setXYZ(i,...fmap(q.getX(i),q.getY(i),q.getZ(i)));fgeo.computeVertexNormals()}
  const fg=new T.Group();fg.position.set(0,0,0.2);hd.add(fg);
  {const fm=inked(fgeo,toon(FACE,null,0.8));fg.add(fm);fuzz(fm,0.025,4,9,7,0xf8f0e2,0xfffdf8)} // 顔は短いうぶ毛
  const fpt=(u,Y)=>{const b=(Y-YB)/(YT-YB)*2-1,cr=Math.sqrt(Math.max(0,1-b*b));return new T.Vector3(...fmap(u*cr,b,Math.sqrt(Math.max(0,1-u*u))*cr))};
  const fn=(u,Y)=>{const e=0.01;return new T.Vector3().subVectors(fpt(u+e,Y),fpt(u-e,Y)).cross(new T.Vector3().subVectors(fpt(u,Y+e),fpt(u,Y-e))).normalize()};
  const onFace=(m,u,Y,lift=0)=>{const n=fn(u,Y);m.position.copy(fpt(u,Y).addScaledVector(n,lift));m.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),n);fg.add(m);return m};
  const flat=(r,c,sx=1,sy=1,op=1)=>{const g=new T.CircleGeometry(r,32);g.scale(sx,sy,1);return new T.Mesh(g,new T.MeshBasicMaterial({color:c,transparent:op<1,opacity:op,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}))};
  // 目：まんまるの黒いボタン。目尻（外側）にうすい茶色のアイメイク：ふちがぼけた楕円を、外側ほど下がるように傾ける＝少し垂れ目に見える
  if(!toonTex.shade){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),gr=g.createRadialGradient(64,64,0,64,64,64);
    gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(0.45,'rgba(255,255,255,0.7)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,128,128);toonTex.shade=new T.CanvasTexture(c);}
  for(const s of[-1,1]){
    const u=s*EP[0],Y=EP[1];
    { // アイメイク：目をかこむアーモンド形。目頭は細く、目尻へ向かって下がりながら細くのびる（垂れ目）。ふちはぼかす
      if(!toonTex.almond){const c=document.createElement('canvas');c.width=256;c.height=160;const g=c.getContext('2d');g.filter='blur(7px)';g.fillStyle='#fff';
        g.beginPath();g.moveTo(22,74);g.quadraticCurveTo(110,-18,238,104);g.quadraticCurveTo(126,168,22,74);g.fill();
        g.filter='blur(3px)';g.globalCompositeOperation='destination-out';g.beginPath();g.ellipse(114,77,80,78,0,0,7);g.fill(); // 目の部分はくりぬく（目にかぶらない）
        toonTex.almond=new T.CanvasTexture(c);}
      const sm=new T.Mesh(new T.PlaneGeometry(0.36,0.23),new T.MeshBasicMaterial({color:0x9f7656,alphaMap:toonTex.almond,transparent:true,opacity:0.45,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
      sm.renderOrder=20;onFace(sm,u+s*0.02,Y-0.005,0.012);sm.scale.x=s;sm.rotateZ(-s*0.08); // 左右で向きを反転（目尻が外側）
    }
    const e=new T.Mesh(new T.SphereGeometry(0.112,32,24),new T.MeshPhysicalMaterial({color:0x0b0b10,roughness:0.12,clearcoat:1,clearcoatRoughness:0.04}));e.scale.z=0.8;onFace(e,u,Y,-0.02); // まんまるの目：顔の上にのせる（くいこませない）
    const hl=new T.Mesh(new T.SphereGeometry(0.016,12,10),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.7}));hl.position.set(-s*0.03,0.04,0.1);e.add(hl); // 目の輝き：小さく控えめに1つ
  }
  // 鼻と口（刺しゅう糸）
  const stroke=(pts,c,r)=>{fg.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(([u,Y])=>fpt(u,Y).addScaledVector(fn(u,Y),0.0))),24,r,6),new T.MeshStandardMaterial({color:c,roughness:1})))}; // 糸は半分うめて、生地になじませる
  const NY=-0.3;                                                                                           // 鼻の上の線の高さ（鼻先のすぐ上）
  stroke([[-0.16,NY+0.02],[-0.13,NY-0.02],[-0.08,NY-0.053],[0,NY-0.066],[0.08,NY-0.053],[0.13,NY-0.02],[0.16,NY+0.02]],0xd9a5ab,0.017); // 鼻：U字寄り（下が広く丸い）
  {const sh=new T.Shape();sh.moveTo(-0.08,0.03);sh.lineTo(0.08,0.03);sh.quadraticCurveTo(0.075,-0.045,0,-0.045);sh.quadraticCurveTo(-0.075,-0.045,-0.08,0.03);
   const n=new T.Mesh(new T.ShapeGeometry(sh),new T.MeshStandardMaterial({color:0xe6c2c3,roughness:1,transparent:true,opacity:0.75,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}));onFace(n,0,NY-0.01,0.002);} // 鼻の中：うすいピンクが生地にとける
  stroke([[0,NY-0.07],[0,NY-0.112],[0,NY-0.155]],0x6e4c42,0.016);                                           // 茶色の縦線
  for(const s of[-1,1])stroke([[0,NY-0.155],[s*0.1,NY-0.187],[s*0.2,NY-0.19],[s*0.3,NY-0.14]],0x6e4c42,0.016); // ωは浅め、口角は少し上がる // 口（ω）：口角を少し上げる

  /* 耳：顔のすぐ横から生え、少し外へ出てから肩の近くまで垂れる。
     ぬいぐるみらしく太く、厚みがある */
  const earGeo=(s)=>{
    const cv=new T.CatmullRomCurve3([[0,0,0],[0.28,-0.1,0.02],[0.5,-0.36,0.03],[0.66,-0.66,0.02],[0.82,-0.94,0]].map(([x,y,z])=>new T.Vector3(s*x,y,z)));
    const NS=30,NR=24,pos=[],uv=[],idx=[],W=t=>(0.09+0.56*Math.pow(Math.min(1,t/0.72),0.9))*(t>0.72?Math.sqrt(Math.max(0.02,1-((t-0.72)/0.28)**2)):1); // 幅：付け根は細く、先ほど広くて丸い（はまぐりの形）
    for(let i=0;i<=NS;i++){const t=i/NS,P=cv.getPoint(t),Tn=cv.getTangent(t),L=Math.hypot(Tn.x,Tn.y),nx=-Tn.y/L,nyv=Tn.x/L,r=W(t);
      for(let j=0;j<=NR;j++){const th=-j/NR*Math.PI*2,c=Math.cos(th),sn=Math.sin(th),cup=-s*0.22*r*sn*sn;pos.push(P.x+r*0.6*c*nx+cup,P.y+r*0.6*c*nyv,P.z+r*(sn>0?1.2:0.65)*sn);uv.push(j/NR,t)}} // 平たく、前に広く後ろ（後頭部側）は控えめ。前後のふちが顔側へ反って、内側（耳の穴の側）が顔を向く
    for(let i=0;i<NS;i++)for(let j=0;j<NR;j++){const a=i*(NR+1)+j,b=a+NR+1;idx.push(a,b,a+1,b,b+1,a+1)}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return {g,cv,W}};
  const ears=[];
  for(const s of[-1,1]){
    const piv=new T.Group();piv.position.set(s*0.66,0.06,-0.46);piv.rotation.y=-s*0.1;hd.add(piv); // 後頭部寄りの頭の横にしっかり付く（付け根は頭の中にうめる）。顔の輪郭が見える
    const {g}=earGeo(s),ear=inked(tuft(g,0.02,18),woolM(2,2));piv.add(ear);locks(ear,0.1,7,2,2);fuzz(ear,0.08,3,3,2,0xe4d3b2,0xf3e8d3);
    ears.push({s,piv,a:0,v:0});
  }

  /* 毎フレーム：腕の角度 → 袖と肩の布、首の動き → 耳の揺れ */
  let lastU=null,lt=null,pp=null;
  const update=(aR,aL,pt)=>{
    const uOf=th=>{const u=Math.min(1,Math.max(0,(th+90)/120));return u*u*(3-2*u)};
    const uR=uOf(aR),uL=uOf(aL);
    for(const S_ of sleeves){S_.g.rotation.z=S_.s*(S_.s<0?aR:aL)*R;const u=S_.s<0?uR:uL;S_.tg.rotation.z=S_.s*0.38*(1-u);S_.h.position.y=0.18+0.2*(1-u)} // 腕を下ろすほど、ひづめは体の外側へ出る
    if(!lastU||Math.abs(lastU[0]-uR)>0.004||Math.abs(lastU[1]-uL)>0.004){warpBody(uR,uL);lastU=[uR,uL]}
    const now=performance.now()/1000,dt=lt==null?0:Math.min(0.05,now-lt);lt=now;
    const pr=pt*R,vel=pp==null||dt===0?0:(pr-pp)/dt;pp=pr;
    for(const E of ears){const target=-0.55*pr;E.v+=dt*(-60*(E.a-target)-6*E.v)+(-0.04*vel);E.a+=dt*E.v;const ua=E.s<0?uR:uL;E.piv.rotation.x=E.a-0.32-0.15*ua;E.piv.rotation.z=E.s*(0.08*E.a-0.05+0.42*ua)} // 腕を上げると耳が腕にのって外へ押し上げられる（めり込まない） // −0.32：耳を前（あご側）へ少し倒す。耳先をもう少し下へ垂らす
  };
  update(-90,-90,0);
  return {hem,update};
}

function rbox(w,h,d,r){
  const s=new T.Shape(),x=-w/2,y=-h/2;r=Math.min(r,w/2,h/2);
  s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);
  const b=Math.min(r,d/3),g=new T.ExtrudeGeometry(s,{depth:d-2*b,bevelEnabled:true,bevelThickness:b,bevelSize:b*0.6,bevelSegments:3,curveSegments:6});
  g.translate(0,0,-(d-2*b)/2);return g;
}
/*SW*/
const ROLL=11; // 頭の左右の傾きの限界（度）：ハードウェア資料の図面より
function jointsSwitch(x,t){
  const p={};ROB.switch.P.forEach((d,i)=>p[d[0]]=x[i]);
  const f=0.25+1.6*p.tempo,u=(f*t)%1,r=0.12+0.76*p.asym;
  const v=u<r?u/r:1-(u-r)/(1-r);
  const sm=0.5-0.5*Math.cos(Math.PI*v),val=(1-p.sharp)*sm+p.sharp*(v>0.5?1:0);
  const Tb=2.6,act=1-0.72*p.burst,pos=(t%Tb)/Tb,rmp=0.04+0.1*(1-p.sharp);
  const env=p.burst<0.02?1:Math.max(0,Math.min(1,pos/rmp,(act-pos)/rmp));
  const A=(0.1+0.9*p.amp)*env,tr=p.tremor*p.tremor*0.07;
  const nz=tr*(Math.sin(t*61)+Math.sin(t*47+1.3))/2;
  const h=Math.min(1,Math.max(0,p.height+A*(val-0.5)+nz));
  const lv=(1-p.pulse)+p.pulse*(env>0?val*env:0.25);
  const b=0.06+0.94*p.bright*lv,c=new T.Color().setHSL(p.hue*0.79,1,0.5*b);
  // 頭の横ゆれ・かしげ（頭の中のサーボ、±11°）。上下と同じテンポで左右にゆれ、「かしげ」の分だけ右に傾いたままになる。
  // 帽子が筒のふたに当たらないよう、頭が出ている分だけ傾けられる（7mmほど出れば±11°まで）
  const sw=Math.sin(2*Math.PI*f*t),ws=Math.sign(sw)*Math.pow(Math.abs(sw),1-0.88*p.sharp);
  const rt=p.tremor*p.tremor*3*(Math.sin(t*53+0.7)+Math.sin(t*41+2.1))/2;
  const lim=ROLL*Math.min(1,h/0.25);
  const roll=Math.min(lim,Math.max(-lim,ROLL*p.tilt+ROLL*p.sway*env*ws+rt));
  return [h*100,roll,c.r*255,c.g*255,c.b*255];
}
/*MID2*/
function buildSwitch(){
  // proportions read from the photos: base W x W x 0.31W, tube D=0.51W, height 0.94D, hat ~D, head ~0.5D
  const W=2.2,BH=0.68,D=1.12,TR=D/2,TH=1.05,TOP=BH+TH,RISE=0.5;
  const M=(g,m)=>{const o=new T.Mesh(g,m);o.castShadow=true;o.receiveShadow=true;return o};
  // faint diagonal 3D-print lines on the grey base
  const cv=document.createElement('canvas');cv.width=cv.height=256;const g=cv.getContext('2d');
  g.fillStyle='#cfd4db';g.fillRect(0,0,256,256);g.strokeStyle='rgba(120,128,140,0.10)';g.lineWidth=1;
  for(let i=-256;i<512;i+=5){g.beginPath();g.moveTo(i,256);g.lineTo(i+256,0);g.stroke()}
  const tex=new T.CanvasTexture(cv);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(1.2,1.2);tex.colorSpace=T.SRGBColorSpace;
  const grey=new T.MeshStandardMaterial({color:0xffffff,map:tex,roughness:0.72,metalness:0});
  const blue=new T.MeshStandardMaterial({color:0x9cb6d9,roughness:0.88,metalness:0});
  const blueIn=new T.MeshStandardMaterial({color:0x7f98bb,roughness:0.95,metalness:0,side:T.BackSide});
  const wood=new T.MeshStandardMaterial({color:0xe4d4ae,roughness:0.7,metalness:0});
  const white=new T.MeshStandardMaterial({color:0xf6f6f4,emissive:0x1c1c1a,roughness:0.5,metalness:0});
  const black=new T.MeshStandardMaterial({color:0x0e0e10,roughness:0.25,metalness:0.1});
  const dark=new T.MeshStandardMaterial({color:0x3a3a3e,roughness:0.6,metalness:0});
  const root=new T.Group();
  // base: square box, small vertical-edge radius, slightly rounded top edge
  const s=new T.Shape(),h=W/2,r=0.05;
  s.moveTo(-h+r,-h);s.lineTo(h-r,-h);s.quadraticCurveTo(h,-h,h,-h+r);s.lineTo(h,h-r);s.quadraticCurveTo(h,h,h-r,h);s.lineTo(-h+r,h);s.quadraticCurveTo(-h,h,-h,h-r);s.lineTo(-h,-h+r);s.quadraticCurveTo(-h,-h,-h+r,-h);
  const bg=new T.ExtrudeGeometry(s,{depth:BH-0.04,bevelEnabled:true,bevelThickness:0.02,bevelSize:0.02,bevelSegments:3,curveSegments:8});
  bg.rotateX(-Math.PI/2);bg.translate(0,0.02,0);
  root.add(M(bg,grey));
  // microphone: six small holes in a ring on the front face
  for(let k=0;k<6;k++){const a=k*Math.PI/3+Math.PI/6,hl=new T.Mesh(new T.CylinderGeometry(0.014,0.014,0.02,10),dark);hl.rotation.x=Math.PI/2;hl.position.set(Math.cos(a)*0.075,BH*0.38+Math.sin(a)*0.075,h+0.005);root.add(hl)}
  // tube: matte light blue, thin wall, open top
  const tube=M(new T.CylinderGeometry(TR,TR,TH,72,1,true),blue);tube.position.y=BH+TH/2;root.add(tube);
  const tin=new T.Mesh(new T.CylinderGeometry(TR-0.02,TR-0.02,TH,72,1,true),blueIn);tin.position.y=BH+TH/2;root.add(tin);
  const lip=new T.Mesh(new T.RingGeometry(TR-0.02,TR,72),blue);lip.rotation.x=-Math.PI/2;lip.position.y=TOP;root.add(lip);
  const fl=new T.Mesh(new T.CircleGeometry(TR-0.02,48),blueIn.clone());fl.material.side=T.FrontSide;fl.rotation.x=-Math.PI/2;fl.position.y=BH+0.01;root.add(fl);
  // head: white egg-shaped body (taller than what shows; the rest stays inside the tube), hat, button, hands, eyes
  const head=new T.Group();root.add(head);
  // 傾く部分（白い頭・目・帽子・ボタン）。回転の中心は頭の真ん中（サーボの軸）。手とLEDは土台側の板にあるので傾かない
  const PIV=-0.3,tilt=new T.Group();tilt.position.y=PIV;head.add(tilt);const tin2=new T.Group();tin2.position.y=-PIV;tilt.add(tin2);
  const prof=[[0,0],[0.15,-0.01],[0.27,-0.06],[0.36,-0.15],[0.405,-0.27],[0.42,-0.4],[0.41,-0.55],[0.4,-0.9],[0,-0.9]].reverse().map(([x,y])=>new T.Vector2(x,y)); // bottom-to-top so the faces point outward
  const hb=M(new T.LatheGeometry(prof,64),white);hb.receiveShadow=false;tin2.add(hb); // the hat's shadow made the head look grey; the real head stays bright
  for(const sx of[-1,1]){const e=M(new T.SphereGeometry(0.034,20,14),black);e.scale.set(0.8,1.15,0.5);e.position.set(sx*0.17,-0.27,0.375);tin2.add(e)}
  for(const sx of[-1,1]){ // little paws that rest on the rim when the head is fully up
    const p=M(rbox(0.12,0.14,0.07,0.035),white);p.position.set(sx*0.27,-RISE+0.02,0.33);p.rotation.set(-0.2,0,sx*0.15);head.add(p);
  }
  
  const hat=M(new T.CylinderGeometry(D*0.49,D*0.49,0.06,72),wood);hat.position.y=0.03;tin2.add(hat);
  const btn=M(new T.CylinderGeometry(0.12,0.125,0.07,40),white);btn.position.y=0.095;tin2.add(btn);
  const btnTop=M(new T.SphereGeometry(0.12,40,12,0,Math.PI*2,0,0.35),white);btnTop.scale.y=0.5;btnTop.position.y=0.113;tin2.add(btnTop);
  // LED (inside the tube under the head) and its glow
  const ledMat=new T.MeshStandardMaterial({color:0xff6060,emissive:0xff3030,emissiveIntensity:1.4,roughness:0.6});
  const led=new T.Mesh(new T.CylinderGeometry(0.405,0.405,0.05,48,1,true),ledMat);led.position.y=-RISE-0.03;head.add(led);
  const glow=new T.PointLight(0xff4040,1.5,1.6,1.6);glow.position.set(0,-RISE+0.05,0);head.add(glow);
  return {root,head,tilt,ledMat,glow,y0:TOP,rise:RISE};
}
function applySwitch(rig,q){
  rig.head.position.y=rig.y0+rig.rise*q[0]/100;
  rig.tilt.rotation.z=q[1]*R; // ＋でロボットから見て右へ傾く
  const c=new T.Color(q[2]/255,q[3]/255,q[4]/255),l=Math.max(c.r,c.g,c.b);
  rig.ledMat.color.copy(c).lerp(new T.Color(0xffffff),0.25*(1-l));rig.ledMat.emissive.copy(c);rig.ledMat.emissiveIntensity=1.6;
  rig.glow.color.copy(c);rig.glow.intensity=3*l;
}
function applyKurumi(rig,q){
  const [aR,aL,pt,yw]=q;
  rig.arms.forEach(A=>{const th=(A.s<0?aR:aL)*R;A.g.rotation.z=A.s*th});
  rig.pitch.rotation.x=pt*R;rig.yaw.rotation.y=yw*R;
  if(rig.hem)rig.hem.rotation.y=-0.25*yw*R; // 足は台座に乗っているので、体のひねりに少し遅れてついていく
  if(rig.sheep)rig.sheep.update(aR,aL,pt); // 袖・肩の布・耳
}
/* ---------- TonyBot (Hiwonder): 16 bus servos (ID1-16, same layout as the PC software "Human Mode") + PWM head yaw ---------- */
/* Emotion parameters drive 9 semantic channels; they are spread onto the 16 servos with TMAP.
   semantic q: 0 L shoulder pitch, 1 L shoulder roll, 2 L elbow, 3 R shoulder pitch, 4 R shoulder roll, 5 R elbow, 6 head yaw, 7 crouch, 8 sway */
const TMAP=[ // ID1..16: [label, kind, [[q index, factor]...]]
 ['左足首・横','ar',[[8,1]]],['左足首・前後','ap',[[7,1],[9,1]]],['左ひざ','kn',[[7,2],[9,2]]],['左股関節・前後','hp',[[7,1],[9,1]]],['左股関節・横','hr',[[8,-1]]],
 ['左ひじ','el',[[2,1]]],['左肩・横','sr',[[1,1]]],['左肩・前後','sp',[[0,1]]],
 ['右足首・横','ar',[[8,-1]]],['右足首・前後','ap',[[7,1],[10,1]]],['右ひざ','kn',[[7,2],[10,2]]],['右股関節・前後','hp',[[7,1],[10,1]]],['右股関節・横','hr',[[8,1]]],
 ['右ひじ','el',[[5,1]]],['右肩・横','sr',[[4,1]]],['右肩・前後','sp',[[3,1]]]];
const SK=1000/240; // bus servo: 0-1000 = 240 deg
function semToDeg(q){const d=TMAP.map(m=>m[2].reduce((s,[i,f])=>s+f*q[i],0));d.push(q[6]);return d}
/*TONY*/
function jointsTony(x,t){
  const p={};ROB.tony.P.forEach((d,i)=>p[d[0]]=x[i]);
  const f=0.3+1.9*p.tempo,ph=2*Math.PI*f*t;
  const wav=a=>{const s=Math.sin(a);return Math.sign(s)*Math.pow(Math.abs(s),1-0.88*p.sharp)};
  const Tb=2.6,act=1-0.72*p.burst,pos=(t%Tb)/Tb,rmp=0.04+0.1*(1-p.sharp);
  const env=p.burst<0.02?1:Math.max(0,Math.min(1,pos/rmp,(act-pos)/rmp));
  const a=(0.1+0.9*p.amp)*env,tr=p.tremor*p.tremor*6;
  const n=k=>tr*(Math.sin(t*(59+k*7.3)+k)+Math.sin(t*(43+k*5.1)+2*k))/2;
  const ag=0.25+0.75*p.focus,hg=0.25+0.75*(1-p.focus);
  const wR=wav(ph),wL=wav(ph+Math.PI*p.alt),wh=wav(ph+0.6);
  const cl=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
  const pb=10+100*p.armRaise,rb=5+70*p.armOut,eb=5+85*p.elbow;
  const pa=60*a*ag*(1-p.swing),ra=35*a*ag*p.swing,ea=20*a*ag;
  const arm=(w,k)=>[cl(pb+pa*w+n(k),-20,120),cl(rb+ra*w+n(k+1),0,90),cl(eb+ea*w+n(k+2),0,100)]; // shoulder pitch kept within the servo's ±120° from the stand pose
  const bob=p.bob*12*(0.3+0.7*p.amp)*env*(0.5-0.5*Math.cos(2*ph));
  const sw=10*p.sway*(0.3+0.7*p.amp)*env*Math.sin(ph/2);
  // stepping in place (safe range): at most ~0.9 steps/s, weight shift up to 7 deg toward the standing leg, foot lift up to 18 deg (hip/ankle) and 36 deg (knee)
  const sph=2*Math.PI*Math.min(0.9,0.5*f)*t,sv=Math.sin(sph),sa=p.step*(0.4+0.6*p.amp)*(p.burst<0.02?1:env);
  const shift=-7*sa*sv;                                                       // lifting the left leg -> body to the robot's right
  const lift=k=>18*sa*Math.pow(Math.max(0,k*sv),2);                           // lift peaks after the weight has moved
  return [...arm(wL,1),...arm(wR,4),                 // 左腕（肩前後・肩横・ひじ）、右腕（同）
    cl(50*p.headYaw+40*a*hg*wh+n(7),-60,60),          // 首（+でロボットの左を向く）
    cl(18*p.crouch+bob,0,25),                         // かがみ（股関節・足首をこの角度、ひざを2倍）
    cl(sw+shift,-10,10),                              // 横揺れ（+で体がロボットの左へ）。足踏みの体重移動も含む
    cl(lift(1),0,18),cl(lift(-1),0,18)];              // 左足・右足の持ち上げ（股関節と足首をこの角度、ひざを2倍）
}
/*MID3*/
function buildTony(){
  const S=0.0045; // model is written in pixels of the PC-software picture: x=px-883, y=900-py
  const std=(c,r,m)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m});
  const shell=std(0xf3f4f6,0.42,0.05),alu=std(0xdfe2e6,0.32,0.35),blk=std(0x1a1b1e,0.5,0.15),dk=std(0x2b2d32,0.55,0.1),
        horn=std(0xa3a7ad,0.3,0.7),hole=std(0x0c0c0d,0.7,0),visor=std(0x16171a,0.22,0.3),ring=std(0xd2d5da,0.22,0.8);
  const lc=document.createElement('canvas');lc.width=256;lc.height=150;const lg=lc.getContext('2d');
  lg.fillStyle='#1a1b1e';lg.fillRect(0,0,256,150);lg.fillStyle='#d8d8d8';lg.font='bold 34px sans-serif';lg.textAlign='center';lg.fillText('LX-824HV',128,92);lg.font='14px sans-serif';lg.fillText('BUS SERVO',128,56);
  const lt=new T.CanvasTexture(lc);lt.colorSpace=T.SRGBColorSpace;
  const labM=new T.MeshStandardMaterial({map:lt,roughness:0.45,metalness:0.15});
  const lab=blk,label=(g,x,y,h=56,zz=30.6,w=96,rot=0)=>{for(const z of[1,-1]){const p=new T.Mesh(new T.PlaneGeometry(w,h),labM);p.rotation.set(0,z<0?Math.PI:0,rot);put(g,p,x,y,z*zz)}}; // servo labels, readable front and back
  const SW=84,SH=84,SD=46; // every servo is the same LX-824HV body
  const servoL=(g,x,y)=>{put(g,box(SW,SH,SD,blk,4),x,y,0);label(g,x,y,60,SD/2+0.6,76)};                    // leg servo, wide face to the front
  const servoA=(g,x,y,sx,wrap=true)=>{put(g,box(SD,SH,SW,blk,4),x,y,0);const p=new T.Mesh(new T.PlaneGeometry(76,60),labM);p.rotation.y=sx*Math.PI/2;put(g,p,x+sx*(SD/2+0.6),y,0);
    if(wrap)for(const z of[1,-1])put(g,box(SD+8,SH-12,6,alu,2),x,y,z*(SW/2+3))}; // arm servo: white brackets cover the front and back, the labelled side is open
  const led=new T.MeshStandardMaterial({color:0x4a63ff,emissive:0x3550ff,emissiveIntensity:2.2,roughness:0.4});
  const M=(g,m)=>{const o=new T.Mesh(g,m);o.castShadow=true;o.receiveShadow=true;return o};
  const box=(w,h,d,m,r=4)=>M(rbox(w,h,d,r),m);
  const cyl=(r,h,m,seg=28)=>M(new T.CylinderGeometry(r,r,h,seg),m);
  const root=new T.Group(),body=new T.Group();body.scale.setScalar(S);body.userData.p=[0,0,0];root.add(body);
  const ub=new T.Group();ub.userData.p=[0,0,0];ub.position.y=-42;body.add(ub); // upper body: torso top sits 300 mm above the floor
  const G=(par,x,y,z)=>{const g=new T.Group(),pp=par.userData.p;g.userData.p=[x,y,z];g.position.set(x-pp[0],y-pp[1],z-pp[2]);par.add(g);return g};
  const put=(g,o,x,y,z)=>{const pp=g.userData.p;o.position.set(x-pp[0],y-pp[1],z-pp[2]);g.add(o);return o};
  const hornF=(g,x,y,z,r=13)=>{const h=cyl(r,6,horn);h.rotation.x=Math.PI/2;put(g,h,x,y,z);const c=cyl(r*0.38,8,hole,16);c.rotation.x=Math.PI/2;put(g,c,x,y,z+1)}; // horn facing front
  const hornS=(g,x,y,z,r=12)=>{const h=cyl(r,6,horn);h.rotation.z=Math.PI/2;put(g,h,x,y,z)};                                                                  // horn on the side
  const dot=(g,x,y,z)=>{const c=cyl(5,4,hole,12);c.rotation.x=Math.PI/2;return put(g,c,x,y,z)};
  // ---- torso shell (front profile from the picture), heart-beat line, shoulder servos, pelvis
  const sh=new T.Shape();[[0,500],[113,542],[113,660],[101,672],[-101,672],[-113,660],[-113,542]].forEach(([x,y],i)=>i?sh.lineTo(x,y):sh.moveTo(x,y));
  const tg=new T.ExtrudeGeometry(sh,{depth:206,steps:10,bevelEnabled:true,bevelThickness:7,bevelSize:6,bevelSegments:3});tg.translate(0,0,-103);
  {const p=tg.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),lim=119-Math.max(0,z-40)*0.62;if(Math.abs(x)>lim)p.setX(i,Math.sign(x)*lim)}tg.computeVertexNormals()}
  ub.add(M(tg,shell));
  const line=[[-68,590],[-16,590],[-5,613],[7,563],[16,590],[68,590]];
  for(let i=1;i<line.length;i++){const [x0,y0]=line[i-1],[x1,y1]=line[i],L=Math.hypot(x1-x0,y1-y0);const s=M(new T.BoxGeometry(L+3,3.2,2),hole);s.position.set((x0+x1)/2,(y0+y1)/2,111);s.rotation.z=Math.atan2(y1-y0,x1-x0);ub.add(s)}
  for(const y of[640,612,584])put(ub,box(130,11,6,hole,5),0,y,-111);   // three vent slots on the back
  for(const s of[-1,1])hornS(ub,s*119,630,0); // shoulder joint on the torso side
  put(body,box(64,74,150,alu,8),0,466,0);                          // lower torso
  for(const s of[-1,1]){put(body,box(SW,SD,SH,blk,4),s*66,470,0);hornF(body,s*66,463,44,12)}  // hip servos that swing the thighs sideways (ID13 / ID5)  // hip roll servos (ID13 / ID5)
  // ---- head (PWM servo): helmet, side plates, visor with ultrasonic eyes
  const nk=G(ub,0,668,0);
  put(nk,cyl(18,22,dk),0,674,0);
  // head: depth design of the bent sheet-metal bracket (side plates with a brim rising toward the back, two slots and a rivet,
  // top plate, slotted back plate), with the faceted front (top and bottom corners cut) that read closer from the front
  const HD=120;
  const shp=(pts,holes=[])=>{const q=new T.Shape();pts.forEach(([x,y],i)=>i?q.lineTo(x,y):q.moveTo(x,y));holes.forEach(([cx,cy,w,h])=>{const p=new T.Path(),r=h/2;p.moveTo(cx-w/2+r,cy-r);p.lineTo(cx+w/2-r,cy-r);p.absarc(cx+w/2-r,cy,r,-Math.PI/2,Math.PI/2,false);p.lineTo(cx-w/2+r,cy+r);p.absarc(cx-w/2+r,cy,r,Math.PI/2,Math.PI*1.5,false);q.holes.push(p)});return q};
  const plate=(q,t)=>new T.ExtrudeGeometry(q,{depth:t,bevelEnabled:true,bevelThickness:1,bevelSize:1,bevelSegments:1,curveSegments:8});
  put(nk,box(100,88,100,hole,6),0,774,-8);                                                // dark inside of the bracket
  // a flat trapezoid plate hinged at (y0,z0), running at angle th (rad, about x); widths w0 at the hinge -> w1 at the far edge
  const slant=(w0,w1,len,y0,z0,th,dir)=>{const q=new T.Shape();[[-w0/2,0],[w0/2,0],[w1/2,dir*len],[-w1/2,dir*len]].forEach(([x,y],i)=>i?q.lineTo(x,y):q.moveTo(x,y));
    const g=new T.ExtrudeGeometry(q,{depth:5,bevelEnabled:true,bevelThickness:1,bevelSize:1,bevelSegments:1});g.translate(0,0,-5);const m=M(g,shell);m.rotation.x=th;put(nk,m,0,y0,z0);return m};
  {const g=plate(shp([[-64,729],[64,729],[64,807],[-64,807]]),5);put(nk,M(g,shell),0,0,58)}             // face plate with the eyes (vertical)
  slant(128,64,Math.hypot(31,22),807,63,-Math.atan2(22,31),1);                                           // forehead: slants back to the top plate
  slant(128,84,Math.hypot(23,22),729,63,Math.atan2(22,23),-1);                                           // chin: slants back to the neck
  {const g=plate(shp([[-40,836],[40,836],[62,812],[62,770],[-62,770],[-62,812]],[[0,816,84,10],[0,796,84,10]]),5);put(nk,M(g,shell),0,0,-75)} // back of the head (upper, vertical)
  slant(124,80,Math.hypot(64,40),770,-70,-Math.atan2(40,64),-1).position.z+=0;                           // back of the head (lower): cut diagonally toward the neck
  for(const y of[752,734])put(nk,box(y>740?70:54,9,4,hole,4),0,y,-70+(770-y)*40/64+1.5);               // two slots on the lower back panel
  for(const sx of[-1,1]){                                                                                // side plates: forehead/chin cuts, brim, diagonal back, slots, rivet
    const g=plate(shp([[62,806],[-94,806],[-94,796],[-75,786],[-75,772],[-46,726],[44,726],[62,732]],[[-6,788,36,10],[-14,768,36,10]]),4);  // lower edge raised (shorter below the face)
    g.rotateY(-Math.PI/2);const m=M(g,shell);m.position.set(sx>0?66:-62,-668,0);nk.add(m);
    const rv=M(new T.SphereGeometry(6,16,8,0,Math.PI*2,0,Math.PI/2),shell);rv.rotation.z=-sx*Math.PI/2;put(nk,rv,sx*66,754,22);
    for(const [cz,cy] of[[-6,788],[-14,768]])put(nk,box(3,8,30,hole,3),sx*65,cy,-cz);
  }
  put(nk,box(66,5,136,shell,2),0,838,-27);                                                                // top plate, running a little past the back
  for(const sx of[-1,1]){const c=box(48,5,136,shell,2);c.rotation.z=-sx*0.88;put(nk,c,sx*47,822,-27)}  // ends where the forehead slants back (no triangle sticking out at the side)     // slanted corner plates (octagonal tube)
  for(const x of[-18,18])dot(nk,x,842,-16).rotation.x=0;
  put(nk,box(80,5,70,shell,2),0,706,4);                                                      // bottom plate on the neck
  put(nk,cyl(17,22,blk,28),0,690,0);put(nk,cyl(19,4,horn,28),0,680,0);                       // neck servo horn
  const lens=new T.MeshBasicMaterial({color:0x0a3cff,toneMapped:false}); // close to primary blue // bright, clear blue light (not dimmed by tone mapping)
  const halo=new T.MeshBasicMaterial({color:0x1a40ff,transparent:true,opacity:0.35,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});
  const mesh=new T.MeshStandardMaterial({color:0x1a2a90,emissive:0x1a2fb0,emissiveIntensity:0.9,roughness:0.6});
  for(const x of[-31,31]){                                                                   // eyes: thin silver rim, glowing blue mesh, darker centre
    // metal frame: a short silver tube standing out of the face, the blue light set deep inside it
    const tube=M(new T.CylinderGeometry(19,19,11,48,1,true),ring);tube.rotation.x=Math.PI/2;put(nk,tube,x,770,HD/2+8.5);
    const lip=new T.Mesh(new T.RingGeometry(15,19,48),ring);put(nk,lip,x,770,HD/2+14);                   // front edge of the frame
    const wall=new T.Mesh(new T.CylinderGeometry(15,15,10,48,1,true),new T.MeshStandardMaterial({color:0x9fb4cc,emissive:0x0a2cc0,emissiveIntensity:0.6,metalness:0.7,roughness:0.3,side:T.BackSide}));
    wall.rotation.x=Math.PI/2;put(nk,wall,x,770,HD/2+9);                                                   // inner wall, lit blue by the light
    const d=new T.Mesh(new T.CircleGeometry(15,40),lens);put(nk,d,x,770,HD/2+4.5);                         // the light, recessed
    const hl=new T.Mesh(new T.CircleGeometry(19,40),halo);put(nk,hl,x,770,HD/2+14.2);hl.material=halo.clone();hl.material.opacity=0.12;  // faint glow at the opening
  }
  const eg=new T.PointLight(0x1a3cff,0.7,0.9,2);put(nk,eg,0,770,110);
  // ---- arms: shoulder pitch (side horn) -> shoulder roll (front horn) -> elbow (front horn)
  // the white bits on the arm servos (photo): end bracket over the top and bottom, and the white cable plug near the top
  const whiteBits=(g,x,y,sx)=>{
    for(const e of[1,-1])put(g,box(SD+6,7,SW*0.72,alu,2),x,y+e*(SH/2+3),0);
    put(g,box(8,10,18,wht2,2),x+sx*(SD/2+3),y+SH/2-14,-SW/2+16);
  };
  const wht2=std(0xf4f4f2,0.5,0);
  const arms=[];
  for(const s of[-1,1]){ // s=-1: robot's right (left side of the picture)
    // arm (photos): white brackets on the inner side carry the front-facing horns; the black servo body sits on the outer side, label outward
    // shoulder = just a joint: horn on the torso side, small round-topped tabs front and back, upper arm hangs right below
    const sp=G(ub,s*121,630,0);
    put(sp,box(8,46,88,alu,2),s*126,626,0);                             // tab plate against the torso side
    const tab=new T.Shape();tab.moveTo(-24,-30);tab.lineTo(24,-30);tab.lineTo(24,0);tab.absarc(0,0,24,0,Math.PI,false);tab.lineTo(-24,-30);
    for(const z of[1,-1]){const g=new T.ExtrudeGeometry(tab,{depth:5,bevelEnabled:true,bevelThickness:1,bevelSize:1,bevelSegments:1,curveSegments:16});g.translate(0,0,-2.5);put(sp,M(g,alu),s*150,616,z*46)}
    put(sp,box(52,6,96,alu,2),s*144,604,0);
    const sr=G(sp,s*150,616,0);hornF(sp,s*150,616,50,13);
    for(const z of[1,-1])put(sr,box(44,112,6,alu,2),s*150,553,z*45);    // upper-arm bracket plates down to the elbow
    servoA(sr,s*176,566,s,false);                                       // servo above the elbow (outer side)
    whiteBits(sr,s*176,566,s);
    const el=G(sr,s*150,500,0);hornF(sr,s*150,500,50,13);
    for(const z of[1,-1])put(el,box(44,96,6,alu,2),s*150,470,z*45);
    put(el,box(44,8,96,alu,2),s*150,424,0);
    servoA(el,s*176,462,s,false);                                       // servo below the elbow (outer side)
    whiteBits(el,s*176,462,s);
    const fa=G(el,s*168,420,0);                                        // hand plate: palm faces the body, fingers lined up front to back
    {const q=new T.Shape();[[-33,420],[33,420],[33,313],[-33,313]].forEach(([z,y],i)=>i?q.lineTo(z,y):q.moveTo(z,y));
     const h=new T.Path();[[-12,396],[12,396],[12,350],[-12,350]].forEach(([z,y],i)=>i?h.lineTo(z,y):h.moveTo(z,y));q.holes.push(h);
     const g=new T.ExtrudeGeometry(q,{depth:8,bevelEnabled:true,bevelThickness:1.5,bevelSize:1.5,bevelSegments:1});g.rotateY(Math.PI/2);
     const m=M(g,alu);m.position.set(s*174-4-(fa.userData.p[0]),-fa.userData.p[1],0);fa.add(m)}   // hand plate with a window
    // four flat fingers curling toward the body (earlier angles), joined at the tips by a bar; thumb and little finger at 90 deg on the front/back edges
    let tipX=0,tipY=0;
    for(const z of[-24.5,-8.2,8.2,24.5]){
      let x=s*174,y=313;
      for(const [phi,len] of[[0.25,26],[0.95,22],[1.6,13]]){
        const dx=-s*Math.sin(phi),dy=-Math.cos(phi),f=box(8,len,13,alu,2);f.rotation.z=-s*phi;
        put(fa,f,x+dx*len/2,y+dy*len/2,z);x+=dx*len;y+=dy*len;
      }
      tipX=x;tipY=y;
    }
    {const bar=box(8,8,62,alu,2);bar.rotation.z=-s*1.6;put(fa,bar,tipX,tipY,0)}                // the finger tips are connected
    // thumb (front) and little finger (back): bent at the base joint toward the body (as before), straight beyond it (no second bend)
    for(const [z,len1,len2] of[[34,28,20],[-34,24,17]]){
      let x=s*174,y=322;
      for(const [a2,len] of[[0.45,len1],[0.45,len2]]){
        const dx=-s*Math.cos(a2),dy=-Math.sin(a2),f=box(len,14,8,alu,3);f.rotation.z=s*a2;
        put(fa,f,x+dx*len/2,y+dy*len/2,z);x+=dx*len;y+=dy*len;
      }
      const tp=cyl(7,8,alu,16);tp.rotation.x=Math.PI/2;put(fa,tp,x,y,z);                // rounded fingertip
    }
    arms.push({s,sp,sr,el});
  }
  // ---- legs: hip roll -> hip pitch -> knee -> ankle pitch -> ankle roll -> foot
  const legs=[];
  for(const s of[-1,1]){
    const lx=s*66;
    const hr=G(body,lx,463,0);
    put(hr,box(110,20,74,alu,4),lx,438,0);dot(hr,lx-12,444,38);dot(hr,lx+12,444,38);
    for(const d of[-50,50])put(hr,box(8,40,60,alu,2),lx+d,410,0);hornS(hr,lx-54,395,0);hornS(hr,lx+54,395,0);
    const hp=G(hr,lx,395,0);
    servoL(hp,lx,370);                                              // servo at the top of the thigh (above the knee)
    for(const d of[-50,50])put(hp,box(8,92,58,alu,2),lx+d,300,0);  // white thigh brackets
    put(hp,box(92,50,8,alu,3),lx,300,25);put(hp,box(92,50,8,alu,3),lx,300,-25);
    const kn=G(hp,lx,262,0);hornS(hp,lx-54,262,0);hornS(hp,lx+54,262,0);
    servoL(kn,lx,240);                                              // first servo below the knee
    put(kn,box(100,14,58,alu,3),lx,190,0);for(const d of[-50,50])put(kn,box(8,40,58,alu,2),lx+d,190,0); // white bracket between the two
    servoL(kn,lx,140);                                              // second servo below the knee
    const ap=G(kn,lx,118,0);hornS(kn,lx-54,118,0);hornS(kn,lx+54,118,0);
    for(const d of[-50,50])put(ap,box(8,48,56,alu,2),lx+d,92,0);
    put(ap,box(100,12,62,alu,3),lx,74,0);
    const ar=G(ap,lx,46,0);hornF(ap,lx,46,44,12);
    put(ar,box(SW,SD,SH,blk,4),lx,46,0);                           // servo lying on the foot
    put(ar,box(164,22,237,alu,16),lx+s*26,11,25);for(const z of[-80,130])put(ar,box(26,4,10,hole,2),lx+s*26,23,z);
    const sole=G(ar,lx+s*26,0,25);
    legs.push({s,hr,hp,kn,ap,ar,sole});
  }
  const rig={root,body,nk,arms,legs,rest:null};
  root.updateMatrixWorld(true);rig.rest=legs.map(l=>l.sole.getWorldPosition(new T.Vector3()));
  return rig;
}
function applyTonyDeg(rig,d){ // d: degrees per ID1..16, then head
  for(const A of rig.arms){const o=A.s>0?5:13; // left: ID6,7,8 / right: ID14,15,16
    A.el.rotation.z=A.s*d[o]*R;A.sr.rotation.z=A.s*d[o+1]*R;A.sp.rotation.x=-d[o+2]*R}
  for(const L of rig.legs){const o=L.s>0?0:8;   // left: ID1-5 / right: ID9-13
    L.ar.rotation.z=L.s*d[o]*R;L.ap.rotation.x=-d[o+1]*R;L.kn.rotation.x=d[o+2]*R;L.hp.rotation.x=-d[o+3]*R;L.hr.rotation.z=L.s*d[o+4]*R}
  rig.nk.rotation.y=d[16]*R;
  // keep the feet on the floor: lowest sole at y=0, feet stay where they stood (on average)
  rig.root.position.set(0,0,0);rig.root.updateMatrixWorld(true);
  const f=rig.legs.map(l=>l.sole.getWorldPosition(new T.Vector3()));
  const w0=1/(1+Math.exp((f[0].y-f[1].y)/0.004));                       // weight on the lower (standing) foot
  const dx=w0*(f[0].x-rig.rest[0].x)+(1-w0)*(f[1].x-rig.rest[1].x),dz=w0*(f[0].z-rig.rest[0].z)+(1-w0)*(f[1].z-rig.rest[1].z);
  rig.root.position.set(-dx,-Math.min(f[0].y,f[1].y),-dz);
}
function applyTony(rig,q){applyTonyDeg(rig,semToDeg(q))}
/*ROB*/
const ROB={
 kurumi:{name:'くるみちゃん',build:buildKurumi,joints:jointsKurumi,apply:applyKurumi,vmax:[400,400,250,150],dec:[1,1,1,1],
  cam:[[0,5.4,11.6],[0,2.35,0]],
  skins:{bare:{name:'骨格のまま'},sheep:{name:'ひつじのパペット',cam:[[0,6.1,15.2],[0,3.1,0]]}},
  P:[['tempo','速さ','ゆっくり','速い'],['amp','動きの大きさ','小さい','大きい'],['sharp','鋭さ','なめらか','カクカク'],['tremor','震え','なし','強い'],['burst','動き方','動き続ける','間をおいて動く'],['focus','動きの主役','頭','腕'],['armBase','腕の高さ','下ろす','上げる'],['alt','左右の腕','そろえる','交互'],['armDiff','腕の左右差','なし','右腕だけ上げる'],['headPitch','頭の向き','上を向く','うつむく'],['headYaw','体の向き','正面','横を向く'],['headMove','頭と体の振り','うなずく','体をひねる']],
  demo:[0.35,0.6,0.3,0,0,0.5,0.3,0.5,0,0.5,0,0.3],
  desc:'Vstone の「着ぐるみロボット くるみちゃん」（W160×D158.6×H229mm、4軸）の骨格です。黒い台の上で胴体が左右に回り（±60°）、首が縦に振れ（±50°）、両腕が体の横で上下します（下ろした状態−90°〜水平0°〜上+30°）。サーボの速さの上限（腕は約400°/秒、首は250°/秒、体ごと回る胴体は150°/秒）も入れてあります。見た目は「骨格のまま」と「ひつじのパペット（着ぐるみ）」を選べます。着ぐるみを着せても動きの式と角度は同じです。',
  cols:['t_sec','arm_right_deg','arm_left_deg','head_pitch_deg','body_yaw_deg'],
  mot:'生成された動き（スライダー調整後）の4軸の目標角度。4秒分・20fps・単位は度。腕は水平が0°で上が＋（両腕とも−90〜+30°）、首ピッチは＋でうつむく、胴体ヨーは＋でロボットの左を向く。Vstoneの仕様では右腕ID3が−90〜+30°、左腕ID5が−30〜+90°なので、左腕は符号を反転すると仕様の範囲と一致します。首ピッチはID7、胴体ヨーはID1です。実機の向きは確認してから流してください。',
  leg:[['#c8402c','右腕'],['#2f6aa8','左腕'],['#6f7d2a','首ピッチ'],['#8a5bb0','胴体ヨー']],
  plot:{lo:-90,hi:60,ticks:[-90,-60,-30,0,30,60],unit:'°',n:4}},
 switch:{name:'スイッチロボット',build:buildSwitch,joints:jointsSwitch,apply:applySwitch,vmax:[350,200,1e9,1e9,1e9],dec:[1,1,0,0,0],
  cam:[[0,2.5,7.4],[0,1.35,0]],
  P:[['tempo','速さ','ゆっくり','速い'],['amp','上下の振れ幅','小さい','大きい'],['sharp','鋭さ','なめらか','カクカク'],['tremor','震え','なし','強い'],['burst','動き方','動き続ける','間をおいて動く'],['height','基準の高さ','隠れる','顔を出す'],['asym','出入りの速さ','速く出る','速く戻る'],['hue','LEDの色','赤','紫'],['bright','LEDの明るさ','暗い','明るい'],['pulse','LEDの明滅','一定','動きに合わせる'],['sway','頭の横ゆれ','なし','大きい',0],['tilt','頭のかしげ','まっすぐ','かしげる',0]],
  demo:[0.3,0.6,0.2,0,0.3,0.7,0.5,0.55,0.8,0.6,0.8,0],
  desc:'グレーの台の上の水色の筒から、帽子をかぶった白い頭が出入りする2軸のロボットです。頭の高さ（帽子が筒のふたになる位置〜顔と手が筒の縁に出る位置）、頭の左右の傾き（横ゆれ・かしげ、±11°）、LEDの色・明るさ・明滅を動かします。上下動にはサーボの速さの上限（端から端まで約0.3秒）を入れてあります。頭は筒から少し出ているときだけ傾けられます。',
  cols:['t_sec','head_height_pct','head_roll_deg','led_r','led_g','led_b'],
  mot:'生成された動き（スライダー調整後）の頭部の高さ（0%=筒に隠れた状態、100%=いちばん上）、頭の左右の傾き（度。＋でロボットから見て右へ傾く、±11°まで）、LEDの色（RGB 0〜255）。4秒分・20fps。実機のサーボ角との対応は、高さは0%と100%の位置、傾きは0°（ホーム）と±11°の位置を実測して割り当ててください。',
  leg:[['#c8402c','頭部の高さ'],['#2f6aa8','頭の傾き'],['linear-gradient(90deg,#f33,#3c3,#36f)','LEDの色（下の帯）']],
  plot:{lo:0,hi:100,ticks:[0,50,100],unit:'%',n:1,band:16}},
 tony:{name:'TonyBot',build:buildTony,joints:jointsTony,apply:applyTony,vmax:[400,400,400,400,400,400,400,120,60,120,120],dec:[1,1,1,1,1,1,1,1,1,1,1],
  cam:[[0,2.2,9.4],[0,1.9,0]],
  P:[['tempo','速さ','ゆっくり','速い'],['amp','動きの大きさ','小さい','大きい'],['sharp','鋭さ','なめらか','カクカク'],['tremor','震え','なし','強い'],['burst','動き方','動き続ける','間をおいて動く'],['focus','動きの主役','頭','腕'],['armRaise','腕の高さ','下ろす','前に上げる'],['armOut','腕の開き','閉じる','横に開く'],['elbow','ひじ','伸ばす','外へ曲げる'],['alt','左右の腕','そろえる','交互'],['swing','腕の振り方','前後','横'],['headYaw','顔の向き','正面','横を向く'],['crouch','姿勢','伸びる','かがむ'],['bob','体の上下','なし','弾む'],['sway','体の横揺れ','なし','大きい'],['step','足踏み','なし','大きい']],
  demo:[0.4,0.6,0.3,0,0,0.6,0.35,0.3,0.3,0.5,0.4,0.2,0.1,0.3,0.2,0.5],
  desc:'Hiwonder TonyBot です。PCソフト（Bus Servo Control の Human Mode）と同じID1〜16のバスサーボと首のサーボを、実機と同じ回転軸で動かします。脚は安全な範囲に絞っています。左右そろえた曲げ伸ばし（かがむ・弾む）、横揺れ、その場での足踏みの3つで、足踏みは片足を上げる前に必ず反対の足へ体重を移し、足を床と平行のまま少しだけ（股関節18°・ひざ36°まで、つま先が床から6〜7mm）持ち上げ、1秒に1歩以下の速さにしています。感情は主に両腕（肩の前後・肩の横・ひじ）と首で出します。',
  cols:['t_sec','l_shoulder_pitch_deg','l_shoulder_roll_deg','l_elbow_deg','r_shoulder_pitch_deg','r_shoulder_roll_deg','r_elbow_deg','head_yaw_deg','crouch_deg','sway_deg','l_foot_lift_deg','r_foot_lift_deg'],
  mot:'生成された動き（スライダー調整後）の関節角度。4秒分・20fps・単位は度。左右はロボットから見た向き。肩の前後は腕を下ろした状態が0°で前に上げると＋、肩の横は外へ開くと＋、ひじは外へ曲げると＋、首は＋でロボットの左を向く。かがみは股関節（ID4・12）と足首（ID2・10）をこの角度、ひざ（ID3・11）を2倍曲げる量、横揺れは股関節の横（ID5・13）と足首の横（ID1・9）で体を左右に平行移動させる量（足踏みの体重移動を含む）。左足上げ・右足上げは、その脚の股関節と足首をこの角度、ひざを2倍曲げて足を床と平行に持ち上げる量。初めて実機で流すときは、倒れても受け止められるように手を添えてください。「サーボ値CSV」はこれをID1〜16の0〜1000の値（1目盛り＝0.24°）と首の角度に換算したもので、最初の画面の「サーボ確認」で設定した立ちポーズ値と向きを使います。',
  leg:[['#c8402c','左肩・前後'],['#e59a7f','左肩・横'],['#7a2a1c','左ひじ'],['#2f6aa8','右肩・前後'],['#86aee0','右肩・横'],['#173a63','右ひじ'],['#6f7d2a','首'],['#8a5bb0','かがみ'],['#b07d2a','横揺れ'],['#3a9e8f','左足上げ'],['#9a3f8a','右足上げ']],
  plot:{lo:-60,hi:180,ticks:[-60,0,60,120,180],unit:'°',n:11}}
};

/* ---------- 描画：canvas ごとに1つの WebGL ビュー ---------- */
function makeView(cv,orbit){
  const r=new T.WebGLRenderer({canvas:cv,antialias:true,alpha:true});
  r.setPixelRatio(Math.min(2,window.devicePixelRatio||1));
  r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;
  r.outputColorSpace=T.SRGBColorSpace;r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.0;
  const sc=new T.Scene();
  const cam=new T.PerspectiveCamera(30,1,0.1,80);
  sc.add(new T.HemisphereLight(0xffffff,0x8a857e,1.3));
  const key=new T.DirectionalLight(0xffffff,2.6);key.position.set(4,8,6);key.castShadow=true;
  key.shadow.mapSize.set(1024,1024);Object.assign(key.shadow.camera,{left:-4,right:4,top:6,bottom:-1,near:1,far:25});key.shadow.bias=-0.0005;key.shadow.radius=4;sc.add(key);
  const rim=new T.DirectionalLight(0xe4ecff,1.6);rim.position.set(-5,4,-5);sc.add(rim);
  const floor=new T.Mesh(new T.CircleGeometry(8,64),new T.ShadowMaterial({opacity:0.2}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;sc.add(floor);
  const v={r,sc,cam,rig:null,rk:null,w:0,h:0,q:null,lt:0,az:0,el:0,el0:0,dist:10,tgt:[0,0,0]};
  if(orbit){ // 試行中は正面固定。それ以外（実験者用）はドラッグで回せる
    cv.style.touchAction='pan-y';cv.style.cursor='grab';let dr=null;
    cv.addEventListener('pointerdown',e=>{dr={x:e.clientX,y:e.clientY,az:v.az,el:v.el,m:e.pointerType==='mouse'};cv.setPointerCapture(e.pointerId);cv.style.cursor='grabbing'});
    cv.addEventListener('pointermove',e=>{if(!dr)return;v.az=dr.az-(e.clientX-dr.x)*0.012;if(dr.m)v.el=Math.min(1.25,Math.max(-0.12,dr.el+(e.clientY-dr.y)*0.008))});
    const up=()=>{dr=null;cv.style.cursor='grab'};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
    cv.addEventListener('dblclick',()=>{v.az=0;v.el=v.el0});
    const h=document.createElement('div');h.className='hint';h.textContent='ドラッグで回転・ダブルクリックで正面';cv.parentNode.appendChild(h);
  }
  return v;
}
function setRig(v,k,skin){
  const Rb=ROB[k];skin=Rb.skins&&Rb.skins[skin]?skin:'';
  if(v.rk===k&&v.sk===skin)return;
  if(v.rig)v.sc.remove(v.rig.root);v.rig=Rb.build(skin);v.sc.add(v.rig.root);v.sk=skin;
  const [p,t]=(skin&&Rb.skins[skin].cam)||Rb.cam,dy=p[1]-t[1],dz=p[2]-t[2];v.tgt=t;v.dist=Math.hypot(dy,dz);v.el=v.el0=Math.atan2(dy,dz);v.rk=k;v.q=null;
}
function render(cv,v,x,t){
  const Rb=ROB[v.rk];
  v.cam.position.set(v.tgt[0]+v.dist*Math.cos(v.el)*Math.sin(v.az),v.tgt[1]+v.dist*Math.sin(v.el),v.tgt[2]+v.dist*Math.cos(v.el)*Math.cos(v.az));v.cam.lookAt(...v.tgt);
  const w=cv.clientWidth,h=cv.clientHeight;
  if(w!==v.w||h!==v.h){v.w=w;v.h=h;v.r.setSize(w,h,false);v.cam.aspect=w/h;v.cam.fov=w/h<1.1?36:30;v.cam.updateProjectionMatrix()}
  const tg=Rb.joints(x,t);let dt=t-v.lt;v.lt=t;if(!(dt>0&&dt<0.2))dt=1/60;
  if(!v.q||v.q.length!==tg.length)v.q=tg.slice();
  for(let i=0;i<tg.length;i++){const m=Rb.vmax[i]*dt;v.q[i]+=Math.max(-m,Math.min(m,tg[i]-v.q[i]))} // サーボの速さの上限
  Rb.apply(v.rig,v.q);
  v.r.render(v.sc,v.cam);
}
/* Player: canvas に1台のロボットを置き、パラメータ x の動きを再生する。skin は見た目（くるみちゃんの 'sheep' など。省略＝骨格のまま） */
const players=new Set();
function Player(cv,opt={}){
  const v=makeView(cv,!!opt.orbit);
  const p={cv,v,robot:null,x:null,t0:0,
    show(robot,x,skin){setRig(v,robot,skin);p.robot=robot;p.x=x?x.slice():null;p.t0=performance.now();v.q=null;v.lt=0},
    stop(){p.x=null;p.robot=null;v.r.setClearColor(0x000000,0);v.r.clear()},
    restart(){p.t0=performance.now();v.q=null;v.lt=0}};
  players.add(p);return p;
}
function frame(now){
  for(const p of players){if(!p.x||!p.cv.offsetParent)continue;render(p.cv,p.v,p.x,(now-p.t0)/1000)}
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
/* 関節角の時系列（モーションCSV用） */
function trajectory(robot,x,sec=4,fps=20){const Rb=ROB[robot],out=[];for(let i=0;i<=sec*fps;i++){const t=i/fps;out.push([+t.toFixed(3),...Rb.joints(x,t).map((v,j)=>+v.toFixed(Rb.dec[j]))])}return out}

const skinName=(robot,skin)=>{const s=ROB[robot]&&ROB[robot].skins;return s&&s[skin]?s[skin].name:''};
window.RB={EMO,ROB,Player,trajectory,skinName,emo:k=>EMO.find(e=>e.k===k)};
})();
