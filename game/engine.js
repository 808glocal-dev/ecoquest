/* 뽀송별 자체 3D WebGL 렌더러 — 매끈한 3D 풍경·캐릭터 (외부 게임 엔진 CDN 불필요)
   2026-12-19 개편: 부드러운 셰이더(헤미스피어 앰비언트·감싼 디퓨즈·스페큘러·림라이트·안개),
   그라데이션 하늘+태양, 원거리 능선, 잔디·흙 얼룩이 있는 지형(정점 색+미세 결), 매끈한 나무·벤치·바위·
   풍차·집·꽃·구름·결정, 토끼 캐릭터를 둥근 몸체·기울인 귀·캡슐 팔·둥근 가방으로 다시 만듦. */
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
/* 다른 여행자 토끼의 크기(2026-12-25: 내 토끼와 같은 키로 맞춘 값). 인사할 때 손 흔들기 계산에도 씁니다. */
const VISITOR_SCALE=.74;
const rgb=(h)=>{const v=typeof h==='number'?h:parseInt(String(h).replace('#',''),16);return [(v>>16&255)/255,(v>>8&255)/255,(v&255)/255]};
const vec=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,k)=>a.map(v=>v*k),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>{let d=Math.hypot(...a)||1;return mul(a,1/d)};
const ident=()=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
function mm(a,b){let o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o}
function perspective(fov,aspect,near,far){let t=1/Math.tan(fov/2),o=ident();o[0]=t/aspect;o[5]=t;o[10]=(far+near)/(near-far);o[11]=-1;o[14]=2*far*near/(near-far);o[15]=0;return o}
function lookAt(eye,aim){let z=norm(sub(eye,aim)),x=norm(cross([0,1,0],z)),y=cross(z,x),o=ident();o[0]=x[0];o[4]=x[1];o[8]=x[2];o[1]=y[0];o[5]=y[1];o[9]=y[2];o[2]=z[0];o[6]=z[1];o[10]=z[2];o[12]=-dot(x,eye);o[13]=-dot(y,eye);o[14]=-dot(z,eye);return o}
function mul3(a,b){const o=[[0,0,0],[0,0,0],[0,0,0]];for(let i=0;i<3;i++)for(let j=0;j<3;j++)o[i][j]=a[i][0]*b[0][j]+a[i][1]*b[1][j]+a[i][2]*b[2][j];return o}
/* Ry(yaw) * Rx(rx) * Rz(rz) — 기존 model()의 yaw 회전과 같은 방향/감각을 유지합니다. */
function euler3(yaw=0,rx=0,rz=0){
 const cy=Math.cos(yaw),sy=Math.sin(yaw),cx=Math.cos(rx),sx=Math.sin(rx),cz=Math.cos(rz),sz=Math.sin(rz);
 const A=[[cy,0,sy],[0,1,0],[-sy,0,cy]];
 const B=[[1,0,0],[0,cx,-sx],[0,sx,cx]];
 const C=[[cz,-sz,0],[sz,cz,0],[0,0,1]];
 return mul3(mul3(A,B),C);
}
/* 모델 행렬 + 노멀 행렬(회전 * 스케일^-1). 비균일 스케일에서도 노멀이 바르게 빛을 받습니다. */
function modelData(pos,size=[1,1,1],yaw=0,rot=null){
 const R=euler3(yaw,rot?rot[0]:0,rot?rot[1]:0);
 const sx=size[0]||1e-4,sy=size[1]||1e-4,sz=size[2]||1e-4;
 const m=new Float32Array(16);
 m[0]=R[0][0]*sx;m[1]=R[1][0]*sx;m[2]=R[2][0]*sx;
 m[4]=R[0][1]*sy;m[5]=R[1][1]*sy;m[6]=R[2][1]*sy;
 m[8]=R[0][2]*sz;m[9]=R[1][2]*sz;m[10]=R[2][2]*sz;
 m[12]=pos[0];m[13]=pos[1];m[14]=pos[2];m[15]=1;
 const n=new Float32Array(9);
 n[0]=R[0][0]/sx;n[1]=R[1][0]/sx;n[2]=R[2][0]/sx;
 n[3]=R[0][1]/sy;n[4]=R[1][1]/sy;n[5]=R[2][1]/sy;
 n[6]=R[0][2]/sz;n[7]=R[1][2]/sz;n[8]=R[2][2]/sz;
 return {m,n};
}
/* ── 기하 도형 만들기: 모든 면은 바깥쪽을 보도록 감았습니다(CCW = 앞면). ── */
function computeNormals(v,id){
 const n=new Float32Array(v.length);
 for(let t=0;t<id.length;t+=3){
  const a=id[t]*3,b=id[t+1]*3,c=id[t+2]*3;
  const ux=v[b]-v[a],uy=v[b+1]-v[a+1],uz=v[b+2]-v[a+2];
  const wx=v[c]-v[a],wy=v[c+1]-v[a+1],wz=v[c+2]-v[a+2];
  const nx=uy*wz-uz*wy,ny=uz*wx-ux*wz,nz=ux*wy-uy*wx;
  n[a]+=nx;n[a+1]+=ny;n[a+2]+=nz;n[b]+=nx;n[b+1]+=ny;n[b+2]+=nz;n[c]+=nx;n[c+1]+=ny;n[c+2]+=nz;
 }
 for(let i=0;i<n.length;i+=3){const l=Math.hypot(n[i],n[i+1],n[i+2])||1;n[i]/=l;n[i+1]/=l;n[i+2]/=l}
 return Array.from(n);
}
function uvSphere(st=18,seg=26){
 const v=[],n=[],id=[];
 for(let j=0;j<=st;j++){const phi=j*Math.PI/st;
  for(let i=0;i<=seg;i++){const a=i*Math.PI*2/seg,nx=Math.sin(phi)*Math.cos(a),ny=Math.cos(phi),nz=Math.sin(phi)*Math.sin(a);v.push(nx,ny,nz);n.push(nx,ny,nz)}}
 for(let j=0;j<st;j++)for(let i=0;i<seg;i++){const a=j*(seg+1)+i,b=a+seg+1;id.push(a,a+1,b, b,a+1,b+1)}
 return {v,n,id};
}
function boxGeo(){
 let v=[],n=[],id=[];
 const faces=[[[0,0,1],[[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]]],[[0,0,-1],[[1,-1,-1],[-1,-1,-1],[-1,1,-1],[1,1,-1]]],[[0,1,0],[[-1,1,1],[1,1,1],[1,1,-1],[-1,1,-1]]],[[0,-1,0],[[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1]]],[[1,0,0],[[1,-1,1],[1,-1,-1],[1,1,-1],[1,1,1]]],[[-1,0,0],[[-1,-1,-1],[-1,-1,1],[-1,1,1],[-1,1,-1]]]];
 faces.forEach(([nn,pts],f)=>{pts.forEach(p=>{v.push(...p.map(x=>x*.5));n.push(...nn)});const a=f*4;id.push(a,a+1,a+2,a,a+2,a+3)});
 return {v,n,id};
}
/* 회전체(라테): profile=[[반지름, 높이],...] 아래→위. 매끈한 해석적 노멀. caps=true면 위·아래 뚜껑. */
function latheGeo(profile,seg=18,mod=null,cap=true){
 const v=[],n=[],id=[],rows=profile.length;
 for(let k=0;k<rows;k++){
  const y=profile[k][1],r0=profile[k][0];
  const pa=profile[Math.max(0,k-1)],pb=profile[Math.min(rows-1,k+1)];
  const dy=(pb[1]-pa[1])||1e-4,dr=(pb[0]-pa[0]);
  for(let i=0;i<=seg;i++){
   const a=i/seg*Math.PI*2,c=Math.cos(a),s=Math.sin(a);
   const m=mod?mod(a,k,r0,y):1;
   const r=r0*m;
   v.push(r*c,y,r*s);
   const slope=(dr/dy)*m;
   const nx=c,ny=-slope,nz=s;const l=Math.hypot(nx,ny,nz)||1;
   n.push(nx/l,ny/l,nz/l);
  }
 }
 for(let k=0;k<rows-1;k++)for(let i=0;i<seg;i++){const a=k*(seg+1)+i,b=a+seg+1;id.push(a,b,a+1, a+1,b,b+1)}
 const pushCap=(y,r,sign)=>{
  if(!cap||r<.03)return;
  const ci=v.length/3;v.push(0,y,0);n.push(0,sign,0);
  const start=v.length/3;
  for(let i=0;i<=seg;i++){const a=i/seg*Math.PI*2;v.push(r*Math.cos(a),y,r*Math.sin(a));n.push(0,sign,0)}
  for(let i=0;i<seg;i++){
   if(sign>0)id.push(ci,start+i+1,start+i); else id.push(ci,start+i,start+i+1);
  }
 };
 pushCap(profile[0][1],profile[0][0],-1);
 pushCap(profile[rows-1][1],profile[rows-1][0],1);
 return {v,n,id};
}
/* 부드러운 모서리의 둥근 상자(슈퍼쿼드릭). box()처럼 [-.5,.5]^3 안에 듦. */
function rboxGeo(e=.34,st=14,seg=18){
 const v=[],id=[];const sp=x=>Math.sign(x)*Math.pow(Math.abs(x),e);
 for(let j=0;j<=st;j++){
  const phi=(0.5-j/st)*Math.PI,cp=Math.cos(phi),sp2=Math.sin(phi);
  for(let i=0;i<=seg;i++){
   const th=i/seg*Math.PI*2;
   v.push(sp(cp)*sp(Math.cos(th))*.5, sp(sp2)*.5, sp(cp)*sp(Math.sin(th))*.5);
  }
 }
 for(let j=0;j<st;j++)for(let i=0;i<seg;i++){const a=j*(seg+1)+i,b=a+seg+1;id.push(a,a+1,b, b,a+1,b+1)}
 const n=computeNormals(v,id);
 return {v,n,id};
}
/* 유기적인 잎 덩어리(살짝 울퉁불퉁한 매끈한 구). 반지름 1. */
function blobGeo(seed=1,st=12,seg=16){
 const g=uvSphere(st,seg);const v=g.v.slice();
 for(let i=0;i<v.length;i+=3){
  const x=v[i],y=v[i+1],z=v[i+2];
  const d=1+.075*Math.sin(x*3.7+seed*1.3)*Math.cos(z*3.1+seed*.7)+.05*Math.sin(y*4.3+z*2.9+seed*2.1);
  v[i]=x*d;v[i+1]=y*d;v[i+2]=z*d;
 }
 const id=g.id.slice();
 return {v,n:computeNormals(v,id),id};
}
/* 바위: 울퉁불퉁한 구를 아래·위를 살짝 눌러 앉힌 모양. 반지름 1, y는 대략 -.42~.75. 정점 색으로 반점. */
function rockGeo(){
 const g=uvSphere(14,20);const v=g.v.slice();
 for(let i=0;i<v.length;i+=3){
  let x=v[i],y=v[i+1],z=v[i+2];
  const d=1+.15*Math.sin(x*3.1+y*1.9+1.2)*Math.cos(z*2.7+x*1.3)+.09*Math.sin(z*4.1+x*2.3+.6)*Math.cos(y*3.1+.4);
  x*=d;y*=d;z*=d;
  if(y<-.40)y=-.40+(y+.40)*.42;
  if(y>.58)y=.58+(y-.58)*.8;
  v[i]=x;v[i+1]=y;v[i+2]=z;
 }
 const id=g.id.slice();const n=computeNormals(v,id);
 const c=[];for(let i=0;i<v.length;i+=3){const b=clamp(.86+.16*Math.sin(v[i]*7.3+v[i+2]*6.1+v[i+1]*5.2)+.08*Math.sin(v[i]*19+v[i+2]*15+v[i+1]*13),.6,1.06);c.push(b,b,b*.97)}
 return {v,n,id,c};
}
/* 여러 조각(geo+위치+스케일+회전+색)을 하나의 메쉬로 합칩니다. c(정점 색)는 밝기 배수가 됩니다. */
function mergeParts(parts){
 const v=[],n=[],c=[],id=[];let off=0;
 for(const part of parts){
  const g=part.g,p=part.p||[0,0,0],s=part.s||[1,1,1],ry=part.ry||0,rx=part.rx||0,rz=part.rz||0;
  const R=euler3(ry,rx,rz),gc=g.c,pc=part.c||[1,1,1];
  for(let i=0;i<g.v.length;i+=3){
   const x=g.v[i],y=g.v[i+1],z=g.v[i+2];
   v.push((R[0][0]*x+R[0][1]*y+R[0][2]*z)*s[0]+p[0],(R[1][0]*x+R[1][1]*y+R[1][2]*z)*s[1]+p[1],(R[2][0]*x+R[2][1]*y+R[2][2]*z)*s[2]+p[2]);
   const nx=g.n[i]/s[0],ny=g.n[i+1]/s[1],nz=g.n[i+2]/s[2];
   const NX=R[0][0]*nx+R[0][1]*ny+R[0][2]*nz,NY=R[1][0]*nx+R[1][1]*ny+R[1][2]*nz,NZ=R[2][0]*nx+R[2][1]*ny+R[2][2]*nz;
   const l=Math.hypot(NX,NY,NZ)||1;n.push(NX/l,NY/l,NZ/l);
   const bc=gc?[gc[i],gc[i+1],gc[i+2]]:[1,1,1];
   c.push(bc[0]*pc[0],bc[1]*pc[1],bc[2]*pc[2]);
  }
  for(let k=0;k<g.id.length;k++)id.push(g.id[k]+off);
  off+=g.v.length/3;
 }
 return {v,n,c,id};
}
/* 활엽수 나뭇잎 뭉치: 매끈한 덩어리 여러 개를 합쳐(위는 밝게, 아래는 어둡게 정점 색) 하나로 그림. 반지름 ~1.2 */
function canopyGeo(){
 const parts=[
  {g:blobGeo(1),p:[0,-.02,0],s:[.98,.92,.95],c:[1,1,1]},
  {g:blobGeo(2),p:[-.62,-.12,.14],s:[.6,.56,.58],c:[.86,.94,.86]},
  {g:blobGeo(3),p:[.6,-.14,-.12],s:[.62,.55,.6],c:[.9,.97,.88]},
  {g:blobGeo(4),p:[.1,-.38,.4],s:[.55,.44,.5],c:[.8,.89,.78]},
  {g:blobGeo(5),p:[-.2,.34,-.38],s:[.56,.5,.52],c:[.94,1.02,.9]},
  {g:blobGeo(6),p:[.2,.5,.06],s:[.5,.44,.46],c:[1.08,1.12,.96]},
  {g:blobGeo(7),p:[-.5,.24,.34],s:[.44,.4,.42],c:[.98,1.04,.92]},
  {g:blobGeo(8),p:[.45,.22,.36],s:[.4,.36,.4],c:[1.02,1.06,.92]}
 ];
 return mergeParts(parts);
}
/* 바늘잎(전나무) 한 층: 둘레가 물결처럼 살짝 접힌 매끈한 원뿔. 반지름 1, 높이 1. */
function firGeo(){
 const prof=[[.35,-.5],[.78,-.485],[.95,-.44],[1.0,-.34],[.98,-.2],[.86,0],[.68,.18],[.47,.35],[.24,.46],[.03,.5]];
 const mod=(a,k,r,y)=>{const w=clamp((-y)*1.4+.35,0,1);return 1+.11*w*Math.cos(a*7+.4)};
 return latheGeo(prof,24,mod,true);
}
/* 바늘잎 나무 전체: 세 층을 합친 매끈한 전나무(로컬 y -0.5~0.5, 반지름 1 기준). 위층일수록 밝게. */
function firTreeGeo(){
 const t=firGeo();
 return mergeParts([
  {g:t,p:[0,-.059,0],s:[1,.513,1],c:[1,1,1]},
  {g:t,p:[0,.154,0],s:[.80,.436,.80],c:[1.16,1.2,1.12]},
  {g:t,p:[0,.326,0],s:[.56,.333,.56],c:[1.3,1.3,1.25]}
 ]);
}
/* 활엽수 나뭇잎 뭉치 곁에 피는 꽃 덩어리(나무잎 좌표계에 맞춘 두 솜뭉치) */
function blossomGeo(){
 return mergeParts([
  {g:blobGeo(41),p:[.36,.41,-.06],s:[.465,.43,.48],c:[1,1,1]},
  {g:blobGeo(42),p:[-.45,.16,.3],s:[.295,.27,.3],c:[1,1,1]}
 ]);
}
/* 원목 벤치 하나: 다리·의자판 세 개·등받이 세 개·팔걸이를 합친 메쉬(땅 높이 0 기준). */
function benchGeo(){
 const W=rgb(0x96705a),A=rgb(0xb98a63),B=rgb(0xcaa078);
 const r=rboxGeo(),parts=[];
 for(const sx of [-.86,.86]){
  parts.push({g:r,p:[sx,.43,0],s:[.13,.86,.56],c:W});
  parts.push({g:r,p:[sx,1.28,-.31],s:[.12,.9,.12],c:W});
 }
 for(const dz of [-.24,0,.24])parts.push({g:r,p:[0,.9,dz],s:[2.02,.13,.2],c:A});
 for(const dy of [1.12,1.36,1.57])parts.push({g:r,p:[0,dy,-.32],s:[2.02,.13,.11],c:B});
 for(const sx of [-.95,.95]){
  parts.push({g:r,p:[sx,1.22,-.03],s:[.09,.09,.66],c:B});
  parts.push({g:r,p:[sx,1.06,.27],s:[.08,.4,.08],c:W});
 }
 return mergeParts(parts);
}
/* 작은 풍차 하나: 탑·둥근 지붕·날개 네 개·문을 합친 메쉬(땅 높이 0 기준). */
function windmillGeo(){
 const r=rboxGeo(),post=latheGeo(PROFILE.post,16),dome=latheGeo(PROFILE.dome,18),sph=uvSphere(14,18);
 return mergeParts([
  {g:post,p:[0,2.1,0],s:[.44,4.2,.44],c:rgb(0xf2efe4)},
  {g:dome,p:[0,4.48,0],s:[.78,.92,.78],c:rgb(0x9f92bb)},
  {g:sph,p:[0,4.99,0],s:[.1,.1,.1],c:rgb(0xd9d2ea)},
  {g:r,p:[0,4.8,.55],s:[.34,2.5,.14],c:rgb(0xf8f3ea)},
  {g:r,p:[0,2.3,.55],s:[.34,2.5,.14],c:rgb(0xf8f3ea)},
  {g:r,p:[1.25,3.55,.55],s:[2.5,.34,.14],c:rgb(0xf8f3ea)},
  {g:r,p:[-1.25,3.55,.55],s:[2.5,.34,.14],c:rgb(0xf8f3ea)},
  {g:sph,p:[0,3.55,.62],s:[.26,.26,.2],c:rgb(0xbab0d2)},
  {g:r,p:[0,1.15,1.5],s:[.7,1.1,.14],c:rgb(0xcdb7a4)}
 ]);
}
/* 아늑한 집 하나: 둥근 벽·지붕·굴뚝·문·창문 두 개를 합친 메쉬(땅 높이 0 기준). 지붕색만 두 가지. */
function cottageGeo(roofC){
 const r=rboxGeo(),rf=roofGeo(),sph=uvSphere(14,18);
 const parts=[
  {g:r,p:[0,1.45,0],s:[3.4,2.7,3.1],c:rgb(0xf4e9d8)},
  {g:rf,p:[0,3.48,0],s:[3.16,1.56,2.94],c:rgb(roofC)},
  {g:r,p:[1.02,4.02,-.55],s:[.42,.98,.42],c:rgb(0xc8b6a6)},
  {g:r,p:[1.02,4.54,-.55],s:[.52,.14,.52],c:rgb(0xa8968c)},
  {g:r,p:[0,.85,1.55],s:[.86,1.68,.16],c:rgb(0x9c7b6e)},
  {g:sph,p:[.28,.86,1.65],s:[.055,.055,.045],c:rgb(0xe6c477)},
  {g:r,p:[0,.08,1.82],s:[1.5,.16,.5],c:rgb(0xcdbbaa)}
 ];
 for(const wx of [-1.04,1.04]){
  parts.push({g:r,p:[wx,1.92,1.54],s:[.92,.96,.12],c:rgb(0xa28780)});
  parts.push({g:r,p:[wx,1.92,1.57],s:[.7,.74,.1],c:rgb(0xffe2a8)});
 }
 return mergeParts(parts);
}

/* 꽃 한 송이: 꽃잎 다섯 + 노란 꽃술을 합친 매끈한 모양. 반지름 ~1.1 */
function bloomGeo(){
 const pts=[{g:blobGeo(11),p:[0,.04,0],s:[.26,.18,.26],c:[1.14,1.04,.72]}];
 for(let k=0;k<5;k++){
  const a=k*Math.PI*2/5;
  pts.push({g:blobGeo(12+k),p:[Math.cos(a)*.52,.0,-Math.sin(a)*.52],s:[.56,.17,.34],ry:a,c:[1,1,1]});
 }
 return mergeParts(pts);
}
/* 산호: 둥근 줄기와 매끈한 덩어리들. 반지름 ~.65, 높이 ~1.25 */
function coralGeo(){
 const stem=latheGeo([[.42,-.5],[.38,-.42],[.3,-.15],[.26,.1],[.3,.35],[.36,.5]],10);
 const b=(sd)=>blobGeo(sd,10,14);
 return mergeParts([
  {g:stem,p:[0,-.05,0],s:[.9,1.0,.9],c:[.92,.86,.9]},
  {g:b(21),p:[-.28,.12,.06],s:[.36,.34,.34],c:[1.0,1.0,1.0]},
  {g:b(22),p:[.05,.3,0],s:[.36,.34,.34],c:[1.06,1.02,1.0]},
  {g:b(23),p:[.3,.08,-.1],s:[.33,.3,.32],c:[.92,.96,1.02]},
  {g:b(24),p:[.02,.48,-.02],s:[.24,.21,.22],c:[1.1,1.06,1.0]},
  {g:b(25),p:[-.34,.36,.1],s:[.22,.2,.2],c:[1.04,1.0,1.0]}
 ]);
}
/* 둥근 지붕(팔작지붕): 네 변이 매끈하게 내려앉은 사각 지붕. [-.5,.5]^3. */
function roofGeo(){
 const A=[-.5,-.5,.5],B=[.5,-.5,.5],C=[.5,-.5,-.5],D=[-.5,-.5,-.5],R1=[-.22,.5,0],R2=[.22,.5,0];
 const faces=[[A,B,R2],[A,R2,R1],[C,D,R1],[C,R1,R2],[B,C,R2],[D,A,R1],[A,D,C],[A,C,B]];
 const v=[],n=[],id=[];
 faces.forEach((f,fi)=>{
  const nn=norm(cross(sub(f[1],f[0]),sub(f[2],f[0]))),base=fi*3;
  for(const p of f){v.push(p[0],p[1],p[2]);n.push(nn[0],nn[1],nn[2])}
  id.push(base,base+1,base+2);
 });
 return {v,n,id};
}
/* 구름: 매끈한 덩어리들을 합친 솜구름. 너비 ~3, 높이 ~1.5 */
function cloudGeo(){
 const b=(s)=>blobGeo(s,10,14);
 return mergeParts([
  {g:b(31),p:[0,0,0],s:[1.0,.68,.82],c:[1,1,1]},
  {g:b(32),p:[-.85,.06,.14],s:[.62,.5,.56],c:[.95,.97,1.0]},
  {g:b(33),p:[.8,.03,-.06],s:[.7,.55,.6],c:[.97,.98,1.0]},
  {g:b(34),p:[.2,.34,.1],s:[.56,.46,.5],c:[1.02,1.02,1.03]},
  {g:b(35),p:[-.4,.26,-.1],s:[.5,.42,.46],c:[1.0,1.0,1.02]}
 ]);
}
/* 땅에 깔리는 부드러운 그림자 원판(반지름 1, +y를 봄) */
function discGeo(seg=22){
 const v=[0,0,0],n=[0,1,0],id=[];
 for(let i=0;i<=seg;i++){const a=i/seg*Math.PI*2;v.push(Math.cos(a),0,Math.sin(a));n.push(0,1,0)}
 for(let i=0;i<seg;i++)id.push(0,i+2,i+1);
 return {v,n,id};
}
/* 바다 별의 잔잔한 수면: 큰 평면 */
function waterGeo(){
 const v=[],n=[],id=[],NX=12,NZ=12;
 for(let j=0;j<=NZ;j++)for(let i=0;i<=NX;i++){v.push(-380+i*(760/NX),0,-26-j*(310/NZ));n.push(0,1,0)}
 for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++){const a=j*(NX+1)+i,b=a+NX+1;id.push(a,a+1,b, b,a+1,b+1)}
 return {v,n,id};
}
/* 원거리 능선 두 겹: 별 주위를 둘러싼 아득한 언덕 실루엣. 정점 색은 안개빛→능선색. */
function horizonGeo(w){
 const pal=w.pal,seg=110,v=[],n=[],c=[],id=[];
 const ridge=rgb(pal.hill),haze=rgb(pal.fog);
 const layers=[{R:118,base:3.2,amp:.72},{R:168,base:7.5,amp:1.0}];
 const ph=(w.seed%97)*.37;
 for(const L of layers){
  const start=v.length/3;
  for(let i=0;i<=seg;i++){
   const a=i/seg*Math.PI*2;
   let h=L.base+L.amp*(6.5+5.0*Math.sin(a*2+ph)+3.6*Math.sin(a*3+ph*1.7+1.1)+2.2*Math.sin(a*5+ph*2.3)+1.2*Math.sin(a*8+ph*.9)+2.8*Math.max(0,Math.sin(a*4+ph*3.1)));
   h=Math.max(1.6,h);
   const rr=L.R+L.amp*(6*Math.sin(a*2+ph*.6)+3*Math.sin(a*5+ph*1.9));
   const ys=[-16,h*.42,h*.78,h];
   const mix=(k)=>[haze[0]*(1-k)+ridge[0]*k,haze[1]*(1-k)+ridge[1]*k,haze[2]*(1-k)+ridge[2]*k];
   const cs=[mix(.1),mix(.45),mix(.72),mix(.9)];
   for(let k=0;k<4;k++){v.push(Math.sin(a)*rr,ys[k],Math.cos(a)*rr);c.push(cs[k][0],cs[k][1],cs[k][2]);n.push(0,1,0)}
  }
  for(let i=0;i<seg;i++)for(let k=0;k<3;k++){
   const a=start+i*4+k,b=start+(i+1)*4+k;
   id.push(a,a+1,b, b,a+1,b+1);
  }
 }
 const nn=computeNormals(v,id);
 let s=0;for(let i=0;i<v.length;i+=3)s+=nn[i]*v[i]+nn[i+2]*v[i+2];
 if(s>0)for(let i=0;i<nn.length;i++)nn[i]=-nn[i];
 return {v,n:nn,c,id};
}
const PROFILE={
 cylinder:[[1,-.5],[1,.5]],
 cone:[[1,-.5],[.06,.5]],
 cup:[[.45,-.5],[.72,.5]],
 pear:[[.02,-.5],[.46,-.49],[.74,-.43],[.91,-.29],[1,-.08],[1,.08],[.96,.22],[.82,.35],[.63,.45],[.5,.5]],
 limb:[[.05,-.5],[.46,-.47],[.8,-.38],[.97,-.2],[1,0],[.97,.2],[.8,.38],[.46,.47],[.05,.5]],
 trunk:[[1.28,-.5],[1.08,-.46],[.84,-.32],[.74,-.05],[.7,.22],[.72,.4],[.6,.48],[.5,.5]],
 post:[[1.05,-.5],[1,-.42],[.92,-.05],[.8,.34],[.74,.47],[.66,.5]],
 pedestal:[[1,-.5],[1,-.36],[.96,-.08],[.84,.26],[.66,.44],[.44,.5]],
 dome:[[1,-.5],[1,-.35],[.95,-.12],[.82,.14],[.6,.34],[.32,.46],[.02,.5]],
 gem:[[.02,-.5],[.4,-.26],[.52,-.02],[.42,.24],[.24,.4],[.02,.5]]
};
const WORLDS=[
{id:'forest',name:'초록숨별',detail:'이끼 숲, 고사리 길, 깊은 나무 그늘',color:0x6fce9b,sky:0xc9e5db,land:0x78b58a,flower:0xffd1d9,seed:11,
 pal:{top:0x4f9bc4,bot:0xd2ede2,fog:0xc9e6db,hill:0x4a8774,tA:0x97cc80,tB:0x5c9c73,tC:0x9a8760,tRock:0x8c968e,sun:0xfff2d2,sunDir:[-.48,.78,.40],skyAmb:[.46,.60,.68],gndAmb:[.26,.33,.25],stars:0,sunAmt:1}},
{id:'ocean',name:'물결퐁별',detail:'분홍 산호와 조개 해변, 잔잔한 푸른 물결',color:0x7ac8e9,sky:0xcfe9ef,land:0xe8d3a9,flower:0xffd6c5,seed:22,
 pal:{top:0x3f95d0,bot:0xd6eff3,fog:0xcfeaf0,hill:0x5a93a8,tA:0xeeddb2,tB:0xd0ba90,tC:0xb79e7c,tRock:0xd9c9ac,sun:0xfff4dc,sunDir:[-.42,.82,.38],skyAmb:[.48,.64,.73],gndAmb:[.37,.35,.27],stars:0,sunAmt:1,water:0x52aad6}},
{id:'wind',name:'바람솜별',detail:'구름 언덕과 작은 풍차, 끝없는 풀바람',color:0xc7b6e9,sky:0xe0e3f5,land:0xaacb9e,flower:0xfff2d6,seed:33,
 pal:{top:0x7ea4de,bot:0xe6e8f7,fog:0xe0e3f5,hill:0x7b8cb8,tA:0xb7d69c,tB:0x84b484,tC:0xa9a58a,tRock:0x9fa6b0,sun:0xfff6e0,sunDir:[-.50,.74,.42],skyAmb:[.52,.60,.76],gndAmb:[.28,.36,.30],stars:0,sunAmt:1}},
{id:'home',name:'반짝집별',detail:'노을빛 집들이 모인 조용한 골목',color:0xf3bda4,sky:0xf4d6c2,land:0xc2cba4,flower:0xffc3a4,seed:44,
 pal:{top:0xc47b86,bot:0xf9dfc3,fog:0xf5d8c3,hill:0x92708a,tA:0xd8d19c,tB:0xb0b284,tC:0xb99d7e,tRock:0xb5a497,sun:0xffd9a6,sunDir:[.52,.55,.34],skyAmb:[.56,.48,.50],gndAmb:[.34,.30,.25],stars:0,sunAmt:1}},
{id:'food',name:'소풍식탁별',detail:'곡식밭과 과수원, 넓은 피크닉 들판',color:0xefce8f,sky:0xefe2c0,land:0xb6ca88,flower:0xf8d8a3,seed:55,
 pal:{top:0x66aed4,bot:0xf4e9c9,fog:0xefe2c0,hill:0x8aa16c,tA:0xcdd28f,tB:0x9db472,tC:0xb5966a,tRock:0xb8ad92,sun:0xfff0c8,sunDir:[-.45,.80,.42],skyAmb:[.52,.60,.62],gndAmb:[.32,.32,.23],stars:0,sunAmt:1}},
{id:'sharing',name:'나눔마을별',detail:'빛나는 광장과 꽃가게, 이웃의 골목',color:0xbac5ee,sky:0xd9ddf1,land:0xa8c5b6,flower:0xd8b9ed,seed:66,
 pal:{top:0x6c8cd8,bot:0xe2e4f8,fog:0xd9ddf1,hill:0x6e86b0,tA:0xb4cda4,tB:0x86aa95,tC:0xa89f8c,tRock:0x9aa3b2,sun:0xfff4e4,sunDir:[-.46,.78,.40],skyAmb:[.50,.58,.76],gndAmb:[.27,.34,.32],stars:0,sunAmt:1}},
{id:'quiet',name:'별빛산책별',detail:'별무리, 반짝이는 결정과 자정의 호숫길',color:0x91b5d9,sky:0x37517c,land:0x7297a4,flower:0xafd9fb,seed:77,
 pal:{top:0x0c1634,bot:0x3c5884,fog:0x37517c,hill:0x2a3f63,tA:0x6d8fa6,tB:0x456780,tC:0x405a74,tRock:0x526880,sun:0xa9c1f5,sunDir:[-.30,.72,-.25],skyAmb:[.20,.27,.42],gndAmb:[.10,.15,.23],stars:1,sunAmt:.85}}
];
const CHUNK=48;
const fract=n=>n-Math.floor(n);
const hash=(x,z,k=0)=>fract(Math.sin(x*127.1+z*311.7+k*74.7)*43758.5453123);
const smooth=n=>n*n*(3-2*n);
const interpNoise=(x,z,seed)=>{const X=Math.floor(x),Z=Math.floor(z),a=smooth(fract(x)),b=smooth(fract(z));const h=(u,v)=>hash(u,v,seed);return (h(X,Z)*(1-a)+h(X+1,Z)*a)*(1-b)+(h(X,Z+1)*(1-a)+h(X+1,Z+1)*a)*b};
export function landscapeHeight(x,z,worldId='forest'){
 const w=WORLDS.find(v=>v.id===worldId)||WORLDS[0],r=Math.hypot(x,z);
 const broad=(interpNoise(x/54,z/54,w.seed)-.5)*6.3;
 const rolling=(interpNoise(x/18,z/18,w.seed+3)-.5)*1.5;
 const flatten=smooth(clamp((r-13)/28,0,1));
 let height=(broad+rolling)*flatten;
 if(worldId==='wind')height*=1.7;
 if(worldId==='quiet')height*=1.3;
 if(worldId==='ocean')height-=Math.max(0,(-z-28)/18)*2.7;
 return Math.max(-5,Math.min(11,height));
}
export function terrainChunkKey(x,z){return `${Math.floor(x/CHUNK)},${Math.floor(z/CHUNK)}`}
function colorMix(a,b,t){t=clamp(t,0,1);return Math.round((a>>16&255)*(1-t)+(b>>16&255)*t)<<16|Math.round((a>>8&255)*(1-t)+(b>>8&255)*t)<<8|Math.round((a&255)*(1-t)+(b&255)*t)}
/* 지형의 정점 색: 잔디(밝음/어두움)·흙 얼룩·경사진 곳의 바위빛을 연속된 노이즈로 섞습니다. */
function terrainColorAt(x,z,h,w,slope){
 const p=w.pal,s=w.seed;
 const n1=interpNoise(x/20,z/20,s+7),n2=interpNoise(x/6.5,z/6.5,s+13),n3=interpNoise(x/2.2,z/2.2,s+19),n4=interpNoise(x/36,z/36,s+23),n5=interpNoise(x/11,z/11,s+29);
 let col=colorMix(p.tB,p.tA,clamp(n1*1.35+n2*.6-.42,0,1));
 col=colorMix(col,p.tC,clamp((n4-.5)*2.5,0,1)*(.52+.45*n5));
 col=colorMix(col,p.tB,clamp((n2-.54)*2.1,0,1)*.42);
 col=colorMix(col,p.tA,clamp((n3-.52)*1.9,0,1)*.34);
 col=colorMix(col,p.tRock,clamp((slope-.16)*2.4,0,1)*.9);
 if(w.id==='ocean'){
  const shore=clamp((-h+.15)*1.1,0,1);
  col=colorMix(col,p.tA,shore*.78);
  if(h<-1.2)col=colorMix(col,p.tB,clamp((-h-1.2)*.5,0,1)*.5);
 }
 if(w.id==='quiet')col=colorMix(col,0x9fc6d8,clamp((n3-.5)*1.6,0,1)*.22);
 return rgb(col);
}
function terrainGeo(cx,cz,w){
 const v=[],n=[],id=[],c=[],seg=24,step=CHUNK/seg,baseX=cx*CHUNK,baseZ=cz*CHUNK;
 for(let j=0;j<=seg;j++)for(let i=0;i<=seg;i++){
  const x=baseX+i*step,z=baseZ+j*step,y=landscapeHeight(x,z,w.id);
  v.push(i*step,y,j*step);
  const e=.9;
  const hx=(landscapeHeight(x+e,z,w.id)-landscapeHeight(x-e,z,w.id))/(2*e);
  const hz=(landscapeHeight(x,z+e,w.id)-landscapeHeight(x,z-e,w.id))/(2*e);
  const nn=norm([-hx,1,-hz]);n.push(nn[0],nn[1],nn[2]);
  const col=terrainColorAt(x,z,y,w,1-nn[1]);c.push(col[0],col[1],col[2]);
 }
 for(let j=0;j<seg;j++)for(let i=0;i<seg;i++){const a=j*(seg+1)+i,b=a+seg+1;id.push(a,b,a+1,b,b+1,a+1)}
 return {v,n,id,c};
}
import {MISSIONS} from './missions.js?v=8';
import {faerieForMission} from './faeries.js';
/* 별에 떨어져 있는 쓰레기(주워 가는 놀이) — 종류·자리는 game/trash.js 한 곳에서 정의합니다. */
import {trashForChunk,trashType,TRASH_MAGNET,magnetDuration,magnetPoint} from './trash.js?v=5';
/* 2026-12-28 — 처음에는 별 하나만 열었지만, 2027-01-02(1.6.0) 사용자 지시 "별 다 열어줘야겠네"로
   일곱 별을 모두 처음부터 방문할 수 있습니다. 데이터·진행도(수집품·쓰레기)는 그대로 두고 잠금만 풉니다. */
const OPEN_WORLD_IDS=WORLDS.map(w=>w.id);
const openWorldIndices=()=>OPEN_WORLD_IDS.map(id=>WORLDS.findIndex(w=>w.id===id)).filter(i=>i>=0);
const isWorldOpen=i=>OPEN_WORLD_IDS.includes(WORLDS[i]?.id);
export {WORLDS,OPEN_WORLD_IDS};
/* ── 1.6.1(2027-01-02): 옷·미니 펫 부품 정의(순수 함수) ─────────────────────
   내 토끼(buildShoe·buildHat·buildCape·buildBag·setPet)와 다른 여행자 토끼(setVisitors)가
   같은 부품 정의를 함께 씁니다. 좌표는 내 토끼 기준(avatarPut 이전)이며,
   visitorLookSpecs·visitorPetSpecs 가 다른 여행자 토끼의 머리·몸 좌표로 옮겨 줍니다.
   사용자 지시(#87017) "내가 머리삔 사서 했는데 다른 사람은 내 토끼에 그게 안 보이나봄" — 다른 유저도 보이게. */
const p3=(shape,off,size,color,extra={})=>({shape,off,size,color,extra});
function shoeSpecs(id){
 const defs={'wear-sprout-sneakers':{c:0xbfe3b4,a:0x6ea877,leaf:1},'wear-cloud-runners':{c:0xfdfbf5,a:0xa9c9ee,puff:1},'wear-starlight-sneakers':{c:0x3a4a7a,a:0xffe58a,star:1}}[id];
 if(!defs)return [];
 const out=[];
 for(const sx of [-1,1]){
  out.push(p3('sphere',[sx*.24,.16,.17],[.25,.17,.34],defs.c,{gloss:.25}));
  out.push(p3('sphere',[sx*.24,.15,.34],[.22,.14,.14],defs.a,{gloss:.3}));
  if(defs.leaf)out.push(p3('sphere',[sx*.24,.29,.10],[.055,.035,.09],0x7fc47f,{gloss:.2,rot:[-.25,sx*.35]}));
  if(defs.puff)out.push(p3('sphere',[sx*.24,.29,.10],[.09,.06,.10],0xffffff,{gloss:.1,emis:.12}));
  if(defs.star)out.push(p3('sphere',[sx*.24,.29,.12],[.06,.05,.06],0xfff2b0,{gloss:.6,emis:.65}));
 }
 return out;
}
function hatSpecs(id){
 if(id==='wear-daisy-pin')return [
  p3('sphere',[-.36,2.08,.28],[.10,.06,.10],0xffffff,{gloss:.3}),
  p3('sphere',[-.36,2.11,.32],[.045,.045,.045],0xffd65e,{gloss:.5,emis:.25}),
 ];
 if(id==='wear-mushroom-hat')return [
  p3('sphere',[0,1.98,.02],[.34,.09,.34],0xfbf1e4,{gloss:.2}),
  p3('sphere',[0,2.12,.02],[.62,.26,.62],0xe0604f,{gloss:.35}),
  p3('sphere',[-.22,2.30,.30],[.085,.055,.085],0xfff6ea,{gloss:.2}),
  p3('sphere',[.22,2.28,.24],[.075,.05,.075],0xfff6ea,{gloss:.2}),
  p3('sphere',[0,2.32,-.24],[.09,.055,.09],0xfff6ea,{gloss:.2}),
 ];
 if(id==='wear-moon-crown')return [
  p3('cylinder',[0,2.16,.02],[.44,.09,.44],0xf2d27a,{gloss:.7,emis:.15}),
  p3('sphere',[0,2.29,.32],[.065,.075,.05],0xfff4c2,{gloss:.6,emis:.6}),
  p3('sphere',[-.19,2.26,.25],[.05,.055,.04],0xfff4c2,{gloss:.6,emis:.5}),
  p3('sphere',[.19,2.26,.25],[.05,.055,.04],0xfff4c2,{gloss:.6,emis:.5}),
 ];
 return [];
}
function capeSpecs(id){
 const defs={
  'wear-moss-cape':{c:0xa9c9a0,collar:0xcfe3c4},
  'wear-forest-cape':{c:0x3f7f5f,collar:0x8fc9a8,leaf:1},
  'wear-aurora-cape':{c:0x9f8fe0,collar:0x8fe0c8,aurora:1,emis:.12},
 }[id];
 if(!defs)return [];
 const out=[
  p3('rbox',[0,1.00,-.48],[.98,.86,.16],defs.c,{gloss:.2,emis:defs.emis||0}),
  p3('sphere',[0,1.34,-.18],[.74,.16,.44],defs.collar,{gloss:.25}),
 ];
 if(defs.leaf){out.push(p3('sphere',[-.40,1.16,-.40],[.09,.05,.12],0x8fc9a0,{gloss:.2,rot:[-.3,.4]}),p3('sphere',[.40,1.16,-.40],[.09,.05,.12],0x8fc9a0,{gloss:.2,rot:[-.3,-.4]}));}
 if(defs.aurora){out.push(p3('sphere',[-.34,1.02,-.50],[.12,.10,.05],0xf2a8c8,{gloss:.35,emis:.35}),p3('sphere',[.34,1.02,-.50],[.12,.10,.05],0x9fe3c8,{gloss:.35,emis:.35}));}
 return out;
}
function bagSpecs(id){
 const defs={
  'wear-clover-pouch':{c:0xa6d3a0,f:0xcfe8c8,b:0x6f9f7a},
  'wear-star-backpack':{c:0x5a6aa8,f:0x8f9fdc,b:0xffe58a},
  'wear-rainbow-satchel':{c:0xf2b6c8,f:0xf7d8a8,b:0x9fd8c8,rainbow:1},
 }[id];
 if(!defs)return [];
 const out=[
  p3('rbox',[.34,.90,.30],[.34,.32,.18],defs.c,{gloss:.25}),
  p3('rbox',[.34,1.02,.31],[.36,.10,.20],defs.f,{gloss:.25}),
  p3('sphere',[.34,.93,.40],[.05,.05,.03],defs.b,{gloss:.7,shine:70,emis:defs.rainbow?.3:.45}),
 ];
 if(defs.rainbow)out.push(p3('sphere',[.34,.80,.40],[.10,.04,.03],0xa8c8f0,{gloss:.4,emis:.25}));
 return out;
}
export const KNOWN_PETS=Object.freeze(['pet-cloud-baby','pet-moss-cat','pet-pine-squirrel','pet-starlight-pup','pet-moon-whale','pet-rainbow-fox']);
/* 미니 펫 6종 부품 — 토끼(전체 높이 약 2)보다 작은 0.7 안팎의 동물 조각들. 통통한 몸·머리·귀·꼬리로 이어집니다. */
export function petSpecs(id){
 const pet=String(id||'');
 if(!pet)return [];
 const out=[];
 const A=(shape,off,size,color,extra={})=>out.push(p3(shape,off,size,color,extra));
 const eye=(x,y,z,c=0x34303d)=>A('sphere',[x,y,z],[.024,.03,.02],c,{gloss:1,shine:80});
 A('disc',[0,.045,0],[.26,.02,.24],0x0a1a14,{alpha:.26,shadow:true});
 if(pet==='pet-cloud-baby'){
  A('sphere',[0,.32,0],[.25,.21,.25],0xfdfaf4,{gloss:.15,emis:.12});
  A('sphere',[0,.50,.10],[.20,.18,.18],0xfdfbf6,{gloss:.18,emis:.1});
  eye(-.075,.55,.255);eye(.075,.55,.255);
  A('sphere',[-.11,.48,.24],[.045,.035,.03],0xf6c6d4,{gloss:.1});
  A('sphere',[.11,.48,.24],[.045,.035,.03],0xf6c6d4,{gloss:.1});
  A('sphere',[0,.40,-.24],[.10,.10,.09],0xffffff,{gloss:.1,emis:.1});
  A('sphere',[-.16,.36,-.02],[.10,.09,.10],0xffffff,{gloss:.1});
  A('sphere',[.16,.36,-.02],[.10,.09,.10],0xffffff,{gloss:.1});
 }else if(pet==='pet-moss-cat'){
  A('sphere',[0,.30,0],[.21,.19,.24],0x9cc79a,{gloss:.25});
  A('sphere',[0,.50,.12],[.19,.17,.17],0xa6cfa0,{gloss:.25});
  A('sphere',[-.11,.66,.10],[.06,.09,.05],0x7fae84,{gloss:.2});
  A('sphere',[.11,.66,.10],[.06,.09,.05],0x7fae84,{gloss:.2});
  eye(-.075,.53,.275);eye(.075,.53,.275);
  A('sphere',[0,.36,-.27],[.06,.07,.20],0x86b78a,{gloss:.2});
 }else if(pet==='pet-pine-squirrel'){
  A('sphere',[0,.28,0],[.19,.18,.20],0xc8975f,{gloss:.2});
  A('sphere',[0,.46,.11],[.17,.15,.15],0xd3a46c,{gloss:.2});
  A('sphere',[-.09,.60,.08],[.05,.07,.04],0xa9784a,{gloss:.2});
  A('sphere',[.09,.60,.08],[.05,.07,.04],0xa9784a,{gloss:.2});
  eye(-.065,.49,.25);eye(.065,.49,.25);
  A('sphere',[0,.28,.16],[.12,.12,.08],0xf1dcc0,{gloss:.15});
  A('sphere',[0,.52,-.24],[.14,.20,.12],0xc08a52,{gloss:.2});
  A('sphere',[0,.70,-.26],[.09,.10,.08],0xd9a870,{gloss:.2});
 }else if(pet==='pet-starlight-pup'){
  A('sphere',[0,.30,0],[.20,.18,.22],0xf3e3c8,{gloss:.25});
  A('sphere',[0,.50,.12],[.18,.16,.16],0xf7ead2,{gloss:.25});
  A('sphere',[-.17,.50,.10],[.055,.11,.05],0xd9b98c,{gloss:.2});
  A('sphere',[.17,.50,.10],[.055,.11,.05],0xd9b98c,{gloss:.2});
  eye(-.07,.53,.265);eye(.07,.53,.265);
  A('sphere',[0,.44,-.24],[.06,.06,.10],0xfff0b0,{gloss:.4,emis:.5});
  A('sphere',[0,.68,.10],[.055,.055,.05],0xfff2b0,{gloss:.6,emis:.8});
 }else if(pet==='pet-moon-whale'){
  A('sphere',[0,.36,0],[.26,.20,.30],0xa5bfe8,{gloss:.3});
  A('sphere',[0,.29,.08],[.22,.14,.26],0xe8f0ff,{gloss:.2});
  eye(-.17,.42,.20);eye(.17,.42,.20);
  A('sphere',[-.24,.32,.02],[.07,.05,.09],0x93b0e2,{gloss:.25});
  A('sphere',[.24,.32,.02],[.07,.05,.09],0x93b0e2,{gloss:.25});
  A('sphere',[-.09,.42,-.34],[.08,.05,.10],0x8faee0,{gloss:.25});
  A('sphere',[.09,.42,-.34],[.08,.05,.10],0x8faee0,{gloss:.25});
  A('sphere',[0,.60,.02],[.05,.06,.05],0xdfe9ff,{gloss:.5,emis:.6});
 }else if(pet==='pet-rainbow-fox'){
  A('sphere',[0,.30,0],[.20,.18,.22],0xf0a35e,{gloss:.25});
  A('sphere',[0,.50,.12],[.18,.16,.16],0xf6b173,{gloss:.25});
  A('sphere',[-.10,.66,.08],[.055,.09,.05],0xe58e4a,{gloss:.2});
  A('sphere',[.10,.66,.08],[.055,.09,.05],0xe58e4a,{gloss:.2});
  eye(-.07,.53,.265);eye(.07,.53,.265);
  A('sphere',[0,.40,-.26],[.10,.11,.20],0xf6b173,{gloss:.2});
  A('sphere',[0,.50,-.40],[.08,.08,.07],0xffffff,{gloss:.15});
  A('sphere',[.07,.44,-.30],[.04,.04,.04],0x9fe3c8,{gloss:.4,emis:.3});
  A('sphere',[-.07,.44,-.30],[.04,.04,.04],0xf2a8c8,{gloss:.4,emis:.3});
 }else{
  A('sphere',[0,.34,0],[.20,.18,.20],0xfdfaf4,{gloss:.2});
  eye(-.07,.44,.18);eye(.07,.44,.18);
 }
 return out;
}
/* 내 토끼(avatarPut) 기준 좌표 → 다른 여행자 토끼의 머리(모자)·몸(신발·망토·가방)에 맞춘 좌표.
   다른 여행자 토끼는 내 토끼와 키(귀 끝)는 같지만 머리·몸 비율이 조금 달라서, 그 비율에 맞춰 옮깁니다. */
const LOOK_R=.56;
const OWN_HEAD_C=[0,1.60*LOOK_R,.02*LOOK_R],OWN_HEAD_SZ=[.672,.605,.627].map(v=>v*1.12*LOOK_R);
const OWN_BODY_C=[0,.80*.88*LOOK_R,0],OWN_BODY_SZ=[.522,1.188,.486].map(v=>v*.88*LOOK_R);
const VIS_HEAD_C=[0,1.56*VISITOR_SCALE,.02*VISITOR_SCALE],VIS_HEAD_SZ=[.55,.5,.52].map(v=>v*VISITOR_SCALE);
const VIS_BODY_C=[0,.82*VISITOR_SCALE,0],VIS_BODY_SZ=[.5,1.25,.48].map(v=>v*VISITOR_SCALE);
function toVisitorPart(sp,head){
 let ownOff,ownSize,ownC,visC,ratio;
 if(head){ownOff=[sp.off[0]*1.12*LOOK_R,1.60*LOOK_R+(sp.off[1]-1.60)*1.12*LOOK_R,.02*LOOK_R+(sp.off[2]-.02)*1.12*LOOK_R];ownSize=sp.size.map(v=>v*1.12*LOOK_R);ownC=OWN_HEAD_C;visC=VIS_HEAD_C;ratio=VIS_HEAD_SZ.map((v,i)=>v/OWN_HEAD_SZ[i]);}
 else{ownOff=sp.off.map(v=>v*.88*LOOK_R);ownSize=sp.size.map(v=>v*.88*LOOK_R);ownC=OWN_BODY_C;visC=VIS_BODY_C;ratio=VIS_BODY_SZ.map((v,i)=>v/OWN_BODY_SZ[i]);}
 return {shape:sp.shape,color:sp.color,extra:sp.extra,off:[visC[0]+(ownOff[0]-ownC[0])*ratio[0],visC[1]+(ownOff[1]-ownC[1])*ratio[1],visC[2]+(ownOff[2]-ownC[2])*ratio[2]],size:[ownSize[0]*ratio[0],ownSize[1]*ratio[1],ownSize[2]*ratio[2]]};
}
/* 다른 여행자 토끼가 입은 옷(신발·모자·망토·가방) 부품 목록 — off 는 여행자 발밑(ground) 기준 상대 좌표(m).
   모르는 옷 id·빈 값이면 빈 배열 → 기본 토끼로 안전하게 그립니다. */
export function visitorLookSpecs(equipped){
 const e=equipped&&typeof equipped==='object'?equipped:{};
 const out=[];
 const add=(role,list,head)=>{for(const sp of list){const v=toVisitorPart(sp,head);v.role=role;out.push(v)}};
 if(typeof e.shoes==='string')add('shoes',shoeSpecs(e.shoes),false);
 if(typeof e.hat==='string')add('hat',hatSpecs(e.hat),true);
 if(typeof e.cape==='string')add('cape',capeSpecs(e.cape),false);
 if(typeof e.bag==='string')add('bag',bagSpecs(e.bag),false);
 return out;
}
/* 다른 여행자 토끼 옆에 따라다니는 미니 펫 부품 목록 — 아는 펫 6종만 그립니다. */
export function visitorPetSpecs(id){
 const pet=String(id||'');
 if(!KNOWN_PETS.includes(pet))return [];
 const dx=.72,dz=-.48;
 return petSpecs(pet).map(sp=>({shape:sp.shape,color:sp.color,extra:sp.extra,off:[sp.off[0]+dx,sp.off[1],sp.off[2]+dz],size:[...sp.size]}));
}
export class WorldEngine {
 constructor(canvas,callbacks={}){this.canvas=canvas;this.cb=callbacks;this.ctx=null;this.gl=null;this.objects=[];this.stations=[];this.planets=[];this.mode='orbit';this.selected=0;this.yaw=.35;this.pitch=.25;this.distance=39;this.avatar={x:0,z:1,angle:0,sit:false};this.destination=null;this.down=null;this.inputs=new Set();this.now=0;this.frame=0;this.suspended=false;this.world=WORLDS[0];this.fps=0;this.last=0;this.pointerCaptured=false;this.walkVelocity=[0,0];this.cameraFocus=null;this.heal=0;this.visitors=[];this.fallbackPlanets=[];this.chunks=new Map();this.chunkCenter='';this.nearStation=null;this.collectedKeys=new Set();this.homeDecor=[];this.trash=[];this.trashPicked=new Set();this.trashRound=0;this.fastWalkUntil=0;this.autoHarvest=false;this.adPaused=false;this.magnetBurstUntil=0;this.suction=new Map();this.horizonGeo=null;this.waterGeo=null;this.horizonObj=null;this.waterObj=null;this.avatarShadow=null;this.defaultGloss={};this.sunDir=norm([.35,.62,.5]);this.sunCol=[1,.98,.92];this.skyAmb=[.42,.48,.6];this.gndAmb=[.2,.22,.3];this.fogDensity=0;/* 1.4.0(2027-01-02): 옷장·미니 펫 — 토끼 부품과 같은 방식으로 따라다닙니다 */this.wardrobeParts=[];this.petParts=[];this.pet=null;this.equippedWardrobe={shoes:'',hat:'',cape:'',bag:''};this.equippedPet='';this.init();}
 link(gl,vs,fs){
  const program=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){let sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));gl.attachShader(program,sh)}
  gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  return program;
 }
 init(){
  const gl=this.canvas.getContext('webgl',{antialias:true,alpha:false,preserveDrawingBuffer:false})||this.canvas.getContext('experimental-webgl');
  if(!gl){this.ctx=this.canvas.getContext('2d');this.cb.onStatus?.('이 기기는 WebGL을 사용할 수 없어 단순 화면으로 보여요');this.bind();this.setOrbit();this.loop();return;}
  this.gl=gl;
  /* 물체 셰이더: 하늘·땅 반사 앰비언트 + 감싼 디퓨즈 + 스페큘러 + 림라이트 + 안개 + 지형 입자감 */
  const vs=`attribute vec3 aP;attribute vec3 aN;attribute vec3 aC;uniform mat4 uP,uV,uM;uniform mat3 uN;varying vec3 vN;varying vec3 vW;varying vec3 vC;varying float vD;void main(){vec4 wp=uM*vec4(aP,1.0);vW=wp.xyz;vN=uN*aN;vC=aC;vec4 vp=uV*wp;vD=length(vp.xyz);gl_Position=uP*vp;}`;
  const fs=`#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec3 uC,uFog,uSunDir,uSunCol,uSkyCol,uGroundCol,uCamPos;uniform float uDensity,uGloss,uShine,uEmis,uVC,uAlpha,uMat,uTime;varying vec3 vN;varying vec3 vW;varying vec3 vC;varying float vD;
float h21(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*4375.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h21(i),h21(i+vec2(1.0,0.0)),f.x),mix(h21(i+vec2(0.0,1.0)),h21(i+vec2(1.0,1.0)),f.x),f.y);}
void main(){
 vec3 N=normalize(vN);vec3 V=normalize(uCamPos-vW);vec3 base=uC;if(uVC>0.5)base=uC*vC;
 float fd=vD*uDensity;float fog=exp(-fd*fd);
 if(uMat>3.5){gl_FragColor=vec4(mix(uFog,uC,clamp(fog,0.0,1.0)),uAlpha);return;}
 if(uMat>1.5&&uMat<2.5){vec3 WN=normalize(vec3(sin(vW.x*0.35+uTime*0.9)*0.16+sin(vW.z*0.6+uTime*0.6)*0.10,1.0,cos(vW.z*0.45-uTime*0.7)*0.16));float wd=max(dot(WN,uSunDir),0.0);float fv=max(1.0-max(dot(WN,V),0.0),0.0001);float wf=fv*fv*sqrt(fv);vec3 wc=base*(uSkyCol*0.62+uGroundCol*0.22+uSunCol*wd*0.5)+uSkyCol*wf*0.35;float rp=sin(vW.x*0.9+vW.z*0.7+uTime*1.3)*0.5+0.5;wc+=uSunCol*rp*rp*rp*rp*rp*rp*0.16;gl_FragColor=vec4(mix(uFog,wc,clamp(fog,0.0,1.0)),uAlpha);return;}
 float ndl=dot(N,uSunDir);float wrap=clamp(ndl*0.62+0.42,0.0,1.0);float hemi=0.5+0.5*N.y;vec3 amb=mix(uGroundCol,uSkyCol,hemi);
 vec3 col=base*(amb*0.58+uSunCol*wrap*0.66);
 vec3 H=normalize(uSunDir+V);float spec=pow(max(dot(N,H),0.0001),uShine)*uGloss;col+=uSunCol*spec*clamp(ndl*1.4+0.25,0.0,1.0);
 float rim=max(1.0-max(dot(N,V),0.0),0.0001);rim=rim*rim*rim;col+=uSkyCol*rim*base*0.5;
 if(uMat>0.5&&uMat<1.5){float g1=vn(vW.xz*0.55);float g2=vn(vW.xz*2.3);float g3=vn(vW.xz*7.0+3.7);col*=(0.80+0.26*g1+0.12*g2+0.06*g3);}
 if(uMat>2.5){col=base*(amb*0.58+uSunCol*0.42*(0.5+0.5*ndl));}
 col=mix(col,base,uEmis);
 gl_FragColor=vec4(mix(uFog,col,clamp(fog,0.0,1.0)),uAlpha);
}`;
  const program=this.link(gl,vs,fs);gl.useProgram(program);this.p=program;
  const L=(n)=>gl.getUniformLocation(program,n);
  this.loc={p:L('uP'),v:L('uV'),m:L('uM'),n:L('uN'),c:L('uC'),fog:L('uFog'),density:L('uDensity'),sunDir:L('uSunDir'),sunCol:L('uSunCol'),skyCol:L('uSkyCol'),gndCol:L('uGroundCol'),cam:L('uCamPos'),gloss:L('uGloss'),shine:L('uShine'),emis:L('uEmis'),vc:L('uVC'),alpha:L('uAlpha'),mat:L('uMat'),time:L('uTime'),aP:gl.getAttribLocation(program,'aP'),aN:gl.getAttribLocation(program,'aN'),aC:gl.getAttribLocation(program,'aC')};
  /* 하늘 셰이더: 화면을 가득 채우는 그라데이션 + 태양(달) 빛무리 + 별(밤하늘·우주) */
  const svs=`attribute vec2 aQ;varying vec2 vUv;void main(){vUv=aQ*0.5+0.5;gl_Position=vec4(aQ,0.0,1.0);}`;
  const sfs=`#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec3 uTop,uBot,uSunDir,uSunCol,uRight,uUp,uFwd;uniform float uTanFov,uAspect,uStars,uTime,uSunAmt;varying vec2 vUv;
float h21(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*4375.5453);}
void main(){
 vec2 nd=vUv*2.0-1.0;vec3 dir=normalize(uFwd+uRight*nd.x*uTanFov*uAspect+uUp*nd.y*uTanFov);
 float hgt=clamp(dir.y*1.05+0.06,0.0,1.0);vec3 col=mix(uBot,uTop,pow(max(hgt,0.0001),0.62));
 if(uStars>0.01&&dir.y>-0.02){vec3 p=dir*160.0;vec3 cc=floor(p);float r=h21(cc.xy+cc.z*7.13);float d=length(fract(p)-0.5);float tw=0.6+0.4*sin(uTime*1.4+r*50.0);col+=vec3(0.85,0.92,1.0)*smoothstep(0.16,0.0,d)*step(0.965,r)*tw*uStars;}
 float sd=max(dot(dir,uSunDir),0.0);float halo=pow(max(sd,0.0001),18.0);
 col+=uSunCol*(pow(max(sd,0.0001),600.0)*1.25+halo*0.22)*uSunAmt;
 gl_FragColor=vec4(col,1.0);
}`;
  const sp=this.link(gl,svs,sfs);this.sp=sp;
  const SL=(n)=>gl.getUniformLocation(sp,n);
  this.sloc={top:SL('uTop'),bot:SL('uBot'),sunDir:SL('uSunDir'),sunCol:SL('uSunCol'),right:SL('uRight'),up:SL('uUp'),fwd:SL('uFwd'),tan:SL('uTanFov'),aspect:SL('uAspect'),stars:SL('uStars'),time:SL('uTime'),sunAmt:SL('uSunAmt'),aQ:gl.getAttribLocation(sp,'aQ')};
  this.skyQuad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.skyQuad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
  /* 도형 보관함: 크기 관례는 기존과 같습니다(구·원뿔·원통·라테=반지름/높이, 상자·둥근상자=가로·세로·깊이). */
  this.geos={
   sphere:this.makeGeo(uvSphere(20,28)),
   box:this.makeGeo(boxGeo()),
   cone:this.makeGeo(latheGeo(PROFILE.cone,20)),
   cylinder:this.makeGeo(latheGeo(PROFILE.cylinder,20)),
   cup:this.makeGeo(latheGeo(PROFILE.cup,20)),
   rbox:this.makeGeo(rboxGeo()),
   rock:this.makeGeo(rockGeo()),
   blob:this.makeGeo(blobGeo(3,14,18)),
   canopy:this.makeGeo(canopyGeo()),
   fir:this.makeGeo(firGeo()),
   trunk:this.makeGeo(latheGeo(PROFILE.trunk,14)),
   post:this.makeGeo(latheGeo(PROFILE.post,16)),
   pedestal:this.makeGeo(latheGeo(PROFILE.pedestal,20)),
   dome:this.makeGeo(latheGeo(PROFILE.dome,18)),
   pear:this.makeGeo(latheGeo(PROFILE.pear,22)),
   limb:this.makeGeo(latheGeo(PROFILE.limb,14)),
   bloom:this.makeGeo(bloomGeo()),
   roof:this.makeGeo(roofGeo()),
   gem:this.makeGeo(latheGeo(PROFILE.gem,8,null,false)),
   coral:this.makeGeo(coralGeo()),
   cloud:this.makeGeo(cloudGeo()),
   disc:this.makeGeo(discGeo()),
   firTree:this.makeGeo(firTreeGeo()),
   blossom:this.makeGeo(blossomGeo()),
   bench:this.makeGeo(benchGeo()),
   windmill:this.makeGeo(windmillGeo()),
   cottageA:this.makeGeo(cottageGeo(0xb98f99)),
   cottageB:this.makeGeo(cottageGeo(0x96a6c9))
  };
  this.defaultGloss={sphere:.16,box:.1,cone:.12,cylinder:.12,cup:.1,rbox:.16,rock:.06,blob:.06,canopy:.07,fir:.07,trunk:.05,post:.1,pedestal:.12,dome:.18,pear:.22,limb:.2,bloom:.14,roof:.14,gem:.55,coral:.16,cloud:.04,disc:0,terrain:0,horizon:0,water:.9,firTree:.07,blossom:.06,bench:.22,windmill:.14,cottageA:.1,cottageB:.1};
  gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);this.bind();this.setOrbit();this.loop();
 }
 makeGeo(g){
  const gl=this.gl,ret={};
  for(const [key,content] of [['v',g.v],['n',g.n]]){const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(content),gl.STATIC_DRAW);ret[key]=b}
  let col=g.c;if(!col||col.length!==g.v.length){col=new Float32Array(g.v.length);col.fill(1)}
  const cb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,cb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(col),gl.STATIC_DRAW);ret.c=cb;
  ret.id=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ret.id);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(g.id),gl.STATIC_DRAW);ret.count=g.id.length;return ret;
 }
 disposeGeo(g){if(!g||!this.gl)return;for(const b of [g.v,g.n,g.c,g.id])if(b)this.gl.deleteBuffer(b)}
 clearChunks(){
  for(const ch of this.chunks.values())if(ch.geo)this.disposeGeo(ch.geo);
  this.chunks.clear();this.chunkCenter='';
  if(this.horizonGeo){this.disposeGeo(this.horizonGeo);this.horizonGeo=null}
  if(this.waterGeo){this.disposeGeo(this.waterGeo);this.waterGeo=null}
  this.horizonObj=null;this.waterObj=null;
 }
 add(shape,pos,size,color,extra={}){const obj={shape,pos:[...pos],size:[...size],color,...extra};this.objects.push(obj);return obj}
 addSphere(pos,size,color,o={}){return this.add('sphere',pos,[size,size,size],color,o)}
 setOrbit(){
  this.clearChunks();this.mode='orbit';this.objects=[];this.stations=[];this.planets=[];this.distance=46;this.yaw=.3;this.pitch=.22;
  this.sunDir=norm([.35,.62,.5]);this.sunCol=[1,.98,.92];this.skyAmb=[.42,.48,.6];this.gndAmb=[.2,.22,.3];this.fogDensity=0;
  for(let i=0;i<7;i++){let t=i*6.283185/7,r=15+(i%3)*3,p=[Math.sin(t)*r,(i%3-1)*2.8,Math.cos(t)*r];let o=this.addSphere(p,2.35+(i%2)*.22,WORLDS[i].color,{planet:i,gloss:.25,shine:40});this.planets.push(o);for(let c=0;c<8;c++){let a=c*2.399,r=.35+c*.1;this.addSphere([p[0]+Math.sin(a)*r,p[1]+Math.cos(a*.7)*r*.5,p[2]+Math.cos(a)*r],.18+(c%3)*.09,i%3===0?0x4e9d7c:0xebefdb,{gloss:.1})}}
  this.cb.onMode?.('orbit',null);
 }
 approach(i){this.selected=i;this.mode='approach';this.distance=9;this.cb.onMode?.('approach',WORLDS[i]);}
 land(i=this.selected){
  this.collectedKeys??=new Set();this.homeDecor??=[];this.trashPicked??=new Set();this.trashRound??=0;if(this.suction)this.suction.clear();this.trash=[];this.clearChunks();this.selected=i;this.world=WORLDS[i];this.mode='land';this.distance=19;this.yaw=.3;this.pitch=.20;
  this.avatar={x:0,z:7,angle:0,sit:false,seat:0,seatId:null};this.walkVelocity=[0,0];this.cameraFocus=[0,7];this.destination=null;this.objects=[];this.stations=[];this.visitors=[];this.visitorAnchors=[];this.visitorNodes=new Map();this.visitorWave=null;this.ownWave=null;this.nearStation=null;this.fx=[];this.butterflies=[];this.watered=new Set();this.woke=new Set();this.waterBlooms=new Set();this._sid=1000;
  const pal=this.world.pal;this.sunDir=norm(pal.sunDir);this.sunCol=rgb(pal.sun);this.skyAmb=pal.skyAmb.slice();this.gndAmb=pal.gndAmb.slice();this.fogDensity=.0056;
  this.streamChunks(true);this.placeFacilities();this.buildAvatar();this.setHomeDecor(this.homeDecor);this.applyLook();
  /* 원거리 능선과(바다 별은) 잔잔한 수면 */
  if(this.gl){
   this.horizonGeo=this.makeGeo(horizonGeo(this.world));
   this.horizonObj=this.add('horizon',[0,0,0],[1,1,1],0xffffff,{geo:this.horizonGeo,useVC:true,cull:false,mat:3,gloss:0,shine:8});
   if(this.world.id==='ocean'){
    this.waterGeo=this.makeGeo(waterGeo());
    this.waterObj=this.add('water',[0,-1.6,0],[1,1,1],pal.water,{geo:this.waterGeo,cull:false,mat:2,gloss:.9,shine:60});
   }
  }
  this.earthObj=this.addSphere([44,38,-110],7,0x6ab9c8,{distantEarth:true,gloss:.2,emis:.15});this.setHealing(this.heal);
  this.cb.onMode?.('land',this.world);
 }
 ground(x,z){return landscapeHeight(x,z,this.world.id)}
 /* 사진 인증에 성공한 장소의 요정이 잠깐 신나게 반짝입니다. */
 cheerFaerie(missionId){this.faerieCheer={missionId,until:this.now+2.4}}
 spawn(kind,x,z,scale,seed){
  const y=this.ground(x,z),w=this.world.id,scene=this.world;
  const add=(shape,offset,size,color,extra={})=>this.add(shape,[x+offset[0],y+offset[1],z+offset[2]],size,color,extra);
  const shadow=(r,rz=null,alpha=.25)=>add('disc',[0,.05,0],[r,.02,rz??r],0x0a1a14,{alpha,shadow:true});
  if(kind==='tree'){
   const trunkC=colorMix(w==='quiet'?0x8a8fae:0x9a7f68,w==='quiet'?0x7c82a4:0x7d6452,(seed%5)*.2);
   add('trunk',[0,.85*scale,0],[.27*scale,1.7*scale,.27*scale],trunkC,{treeTrunk:true});
   const evergreen=w==='forest'||w==='wind',leaf=evergreen?[0x4e9b79,0x79b59a,0x9dcb9d][seed%3]:[0xc49c96,0xe4b6ae,0xebc69d][seed%3];
   if(evergreen){
    add('firTree',[0,1.95*scale,0],[1.22*scale,3.9*scale,1.22*scale],leaf,{useVC:true,treeLeaf:true,treeLeafColor:leaf});
    shadow(1.28*scale);
   }else{
    add('canopy',[0,2.18*scale,0],[1.12*scale,1.08*scale,1.05*scale],leaf,{useVC:true,treeLeaf:true,treeLeafColor:leaf});
    add('blossom',[0,2.18*scale,0],[1.12*scale,1.08*scale,1.05*scale],colorMix(leaf,0xfff0e0,.5),{noTint:true});
    shadow(1.22*scale);
   }
  }else if(kind==='flower'){
   const fc=seed%3?scene.flower:0xfff9e2;
   add('cylinder',[0,.28,0],[.045,.56,.045],0x6da777,{gloss:.08});
   add('bloom',[0,.66,0],[.3,.3,.3],fc,{useVC:true,spin:(seed%7)*.9});
  }else if(kind==='stone'){
   const rockC=w==='quiet'?0x95a6cf:w==='ocean'?0xe9ddc5:0xa9b5a9;
   add('rock',[0,.3*scale,0],[.82*scale,.56*scale,.75*scale],rockC,{useVC:true,spin:(seed%5)*1.3});
   shadow(.78*scale,.72*scale,.22);
   if(w==='quiet')add('gem',[.12,1.02*scale,0],[.34*scale,.92*scale,.34*scale],0xadddf4,{gloss:.7,emis:.25});
  }else if(kind==='coral'){
   add('coral',[0,.55,0],[.95,1.22,1.0],seed%2?0xefa89a:0xe4a6b0,{useVC:true});
   shadow(.5,1.2,.2);
  }else if(kind==='windmill'){
   add('windmill',[0,0,0],[1,1,1],0xffffff,{useVC:true,tintOff:true});
   shadow(1.35);
  }else if(kind==='lantern'){
   const lampC=w==='quiet'?0xc0deff:0xffedb9;
   add('post',[0,1.3,0],[.13,2.6,.13],w==='quiet'?0x61758f:0x97857b,{gloss:.1});
   add('sphere',[0,2.76,0],[.36,.4,.36],lampC,{emis:.72,gloss:.4});
   add('cone',[0,3.2,0],[.52,.42,.52],0xa799a0,{gloss:.2});
   shadow(.34,.34,.2);
  }else if(kind==='crop'){
   add('rbox',[0,.1,0],[2.0,.22,1.3],0x927c60,{gloss:.04});
   for(let k=-1;k<=1;k++)add('blob',[k*.5,.43,0],[.36,.33,.33],seed%2?0x9fc26f:0xd39a63,{gloss:.07});
  }else if(kind==='cottage'){
   add(seed%2?'cottageA':'cottageB',[0,0,0],[1,1,1],0xffffff,{useVC:true});
   shadow(2.0,1.8,.26);
  }else if(kind==='cloud'){
   add('cloud',[0,5.2*scale,0],[1.0*scale,.9*scale,1.0*scale],0xfaf4fb,{useVC:true,emis:.32});
  }else if(kind==='stargem'){
   add('gem',[0,.8,0],[.55,1.55,.55],0x9fcff1,{gloss:.7,shine:80,emis:.28});
   add('gem',[.36,1.55,.08],[.24,.7,.24],0xddeefb,{gloss:.7,shine:80,emis:.42});
   shadow(.5,.45,.2);
  }else if(kind==='table'){
   add('rbox',[0,.86,0],[2.4,.16,1.5],0xe7cead,{gloss:.3});
   for(const ix of [-.92,.92])add('post',[ix,.43,0],[.1,.86,.1],0x96755f,{gloss:.12});
   for(let j=0;j<3;j++)add('sphere',[j*.5-.5,1.13,0],[.27,.28,.27],j===1?0xefc974:0xee9989,{gloss:.45,shine:50});
   shadow(1.3,.85,.22);
  }
 }
 chunkColor(cx,cz){let w=this.world,n=hash(cx,cz,w.seed),base=w.land;
  if(w.id==='forest')return colorMix(base,n>.47?0x4f987b:0xadd59a,.28);
  if(w.id==='ocean')return cz< -1?colorMix(0x73b8d1,0x9ad5dd,n*.42):colorMix(base,n>.47?0xece1bc:0xd7c6a8,.2);
  if(w.id==='wind')return colorMix(base,0xd6d5bf,.1+n*.21);
  if(w.id==='home')return colorMix(base,0xc7bca7,n*.17);
  if(w.id==='food')return colorMix(base,0xd8cb93,n*.34);
  if(w.id==='sharing')return colorMix(base,0xb9c2d1,n*.22);
  return colorMix(base,0x7597be,.16+n*.3);
 }
 makeChunk(cx,cz,cx0,cz0){
  const key=`${cx},${cz}`,w=this.world,baseX=cx*CHUNK,baseZ=cz*CHUNK,geo=this.gl?this.makeGeo(terrainGeo(cx,cz,w)):null;
  const obj=this.add('terrain',[baseX,0,baseZ],[1,1,1],0xffffff,{chunkKey:key,geo,useVC:true,mat:1,gloss:0,shine:8});
  this.chunks.set(key,{geo,obj});
  const close=Math.abs(cx-cx0)<=1&&Math.abs(cz-cz0)<=1;
  const count=close?9:2;
  for(let k=0;k<count;k++){
   const rx=hash(cx*31+k*7,cz*43+k*13,w.seed),rz=hash(cx*19+k*17,cz*37-k*11,w.seed),x=baseX+rx*CHUNK,z=baseZ+rz*CHUNK;
   if(Math.hypot(x,z)<13||Math.abs(x)<2.4&&Math.abs(z)<80||this.stations.some(s=>Math.hypot(x-s.x,z-s.z)<3.4))continue;
   const t=hash(cx*71+k*3,cz*59+k*5,w.seed+8),size=.6+hash(cx*23+k*2,cz*17+k*3,w.seed)*.65;
   const kind=w.id==='forest'?(t<.46?'tree':t<.75?'flower':'stone'):
      w.id==='ocean'?(t<.39?'coral':t<.7?'stone':'flower'):
      w.id==='wind'?(t<.16?'windmill':t<.53?'flower':t<.84?'tree':'cloud'):
      w.id==='home'?(t<.2?'cottage':t<.55?'lantern':t<.83?'tree':'flower'):
      w.id==='food'?(t<.3?'crop':t<.61?'tree':t<.86?'flower':'table'):
      w.id==='sharing'?(t<.28?'cottage':t<.59?'flower':t<.83?'lantern':'tree'):
      (t<.33?'stargem':t<.68?'lantern':t<.85?'stone':'flower');
   const before=this.objects.length;this.spawn(kind,x,z,size,k+Math.floor(t*100));
   for(let q=before;q<this.objects.length;q++){const o=this.objects[q];o.chunkKey=key;if(kind==='tree'){o.treeX=x;o.treeZ=z}if(kind==='cottage'){o.cottageX=x;o.cottageZ=z}}
   if(kind==='tree'&&Math.hypot(x,z)>13&&!this.stations.some(s=>s.kind==='water'&&Math.hypot(s.x-x,s.z-z)<3))this.stations.push({i:this._sid++,x,z,kind:'water',missionId:null,missionName:null,chunkKey:key});
   if(kind==='cottage'&&!(this.stations||[]).some(s=>s.kind==='knock'&&Math.hypot(s.x-x,s.z-z)<3))this.stations.push({i:this._sid++,x,z:z+1.6*size+.75,kind:'knock',missionId:null,missionName:null,chunkKey:key});
  }
  // 각 구역의 고정 좌표에 반짝이는 수집품을 한 개 배치해요.
  // 구역을 재방문해도 같은 수집품이 재생성되며, 주운 경우 숨겨집니다.
  if((Math.abs(cx)+Math.abs(cz))%2===0){
   const seed=hash(cx*61+13,cz*73-7,w.seed+101),x=baseX+(0.18+seed*.62)*CHUNK,z=baseZ+(0.2+hash(cx*43,cz*19,w.seed)*.6)*CHUNK;
   const collectKey=`${w.id}:${cx}:${cz}`;
   if(Math.hypot(x,z)>13&&!this.collectedKeys.has(collectKey)){
    const cy=this.ground(x,z),c=[0xf6d5a4,0xc1e8df,0xd7d2fa][Math.abs(cx*3+cz)%3];
    this.addSphere([x,cy+.55,z],.36,c,{chunkKey:key,collectKey,emis:.42,gloss:.5});
    this.add('cone',[x,cy+.17,z],[.32,.43,.32],0xe9fff0,{chunkKey:key,collectKey,emis:.3});
    this.stations.push({i:collectKey,x,z,kind:'collect',collectKey,collectType:w.id});
   }
  }
  this.addTrashForChunk(cx,cz,key);
 }
 /* 구역 하나에 떨어지는 쓰레기. 주운 것은 다시 놓이지 않습니다(바퀴가 바뀌면 새로 놓임). */
 addTrashForChunk(cx,cz,chunkKey){
  const w=this.world;if(!w)return;
  const av=this.avatar||{x:0,z:0},ccx=Math.floor(av.x/CHUNK),ccz=Math.floor(av.z/CHUNK);
  const near=Math.abs(cx-ccx)<=1&&Math.abs(cz-ccz)<=1;
  for(const t of trashForChunk(w.id,cx,cz,{round:this.trashRound||0,chunk:CHUNK,near})){
   if(!this.trashPicked||this.trashPicked.has(t.key))continue;
   if(Math.hypot(t.x,t.z)<6)continue;                  /* 착륙 지점 바로 위만 비워 둡니다(1.6.0: 10 → 6, 발밑에도 쓰레기가 보이게) */
   const type=trashType(t.typeId);if(!type)continue;
   const ty=this.ground(t.x,t.z);
   for(const [shape,dx,dy,dz,sx,sy,sz,color] of type.parts){
    /* 작은 화면에서도 눈에 띄게 살짝 키워 그립니다(모양·색은 정의 그대로). */
    this.add(shape,[t.x+dx,ty+dy,t.z+dz],[sx*1.25,sy*1.25,sz*1.25],color,{chunkKey,trashKey:t.key,trashType:type.id});
   }
   this.trash.push({key:t.key,typeId:type.id,x:t.x,z:t.z,chunkKey});
  }
 }
 /* 주운 쓰레기는 화면에서 사라지고, 같은 바퀴에서는 다시 나타나지 않습니다. */
 pickTrash(key){
  const item=this.trash.find(t=>t.key===key);
  if(!item)return null;
  if(this.suction)this.suction.delete(key);
  this.trash=this.trash.filter(t=>t.key!==key);
  this.objects=this.objects.filter(o=>o.trashKey!==key);
  this.trashPicked.add(key);
  this.cb.onTrashPicked?.(item);
  return item;
 }
 /* ── 자동 수확 자석 흡입(2027-01-01 · 1.2.0) ──────────────────────────────
    setAutoHarvest(true) 일 때만 반경(TRASH_MAGNET.radius) 안 쓰레기가 토끼·가방 쪽으로
    휘어 들어가고(가속), 다다르면 그 자리에서 pickTrash → main.js 가 +1·수거 칸·가방을 톡 띄웁니다.
    false 로 끄면 끌려오던 쓰레기는 제자리·원래 크기로 돌아가고, 그 밖의 동작은 없습니다(광고 호출 없음). */
 setAutoHarvest(on){
  const next=!!on;
  if(this.autoHarvest===next)return;
  this.autoHarvest=next;
  if(!next)this.cancelSuction();
 }
 /* 광고가 화면에 떠 있는 동안: 세계를 멈춰 자동 수확 자석 흡입·수거(밟기 포함)를 하지 않습니다(뒤에서 미리 빨아들이지 않음). */
 setAdPaused(on){this.adPaused=!!on}
 /* 광고를 보고 돌아온 직후 '슝슝' 몰려오는 순간 — 2.6초 동안 넓은 반경(TRASH_MAGNET.burstRadius)에서 한꺼번에 빨아들입니다. */
 startMagnetBurst(ms=2600){this.magnetBurstUntil=this.now+Math.max(0,Number(ms)||0)/1000}
 cancelSuction(){
  if(!this.suction||!this.suction.size)return;
  for(const s of this.suction.values()){
   for(const pt of s.parts){pt.o.pos=[...pt.p0];pt.o.size=[...pt.size0]}
   const it=this.trash.find(t=>t.key===s.key);if(it)it.sucking=false;
  }
  this.suction.clear();
 }
 beginSuction(item){
  if(!item||item.sucking||!this.suction||this.suction.has(item.key))return false;
  const parts=this.objects.filter(o=>o.trashKey===item.key);
  if(!parts.length)return false;
  const base=this.ground(item.x,item.z);
  const p0=parts.map(o=>({o,dx:o.pos[0]-item.x,dy:o.pos[1]-base,dz:o.pos[2]-item.z,p0:[...o.pos],size0:[...o.size]}));
  const dist=Math.hypot(item.x-this.avatar.x,item.z-this.avatar.z);
  item.sucking=true;
  this.suction.set(item.key,{key:item.key,t:0,dur:magnetDuration(dist),from:[item.x,base,item.z],parts:p0,side:((item.x*7+item.z*3)%2<0?-1:1)});
  return true;
 }
 updateSuction(dt){
  if(!this.suction||!this.suction.size)return;
  const a=this.avatar,ag=this.ground(a.x,a.z),to=[a.x,ag+.95,a.z];
  for(const s of [...this.suction.values()]){
   s.t+=dt;const p=Math.min(1,s.t/s.dur);
   const m=magnetPoint(s.from,to,p,s.side,TRASH_MAGNET);
   for(const pt of s.parts){
    const o=pt.o;
    o.pos[0]=m.x+pt.dx*m.scale;o.pos[1]=m.y+pt.dy*m.scale;o.pos[2]=m.z+pt.dz*m.scale;
    o.size[0]=pt.size0[0]*m.scale;o.size[1]=pt.size0[1]*m.scale;o.size[2]=pt.size0[2]*m.scale;
   }
   if(p>=1){
    this.suction.delete(s.key);
    const item=this.trash.find(t=>t.key===s.key);
    this.spawnPickBurst(a.x,ag+.72,a.z);
    if(item)this.pickTrash(s.key);
   }
  }
 }
 /* 가방에 쏙 들어온 순간의 반짝 링·파티클 */
 spawnPickBurst(x,y,z){
  for(let k=0;k<6;k++){const ang=k*1.047+this.now*2;this.addFx('sphere',[x+Math.sin(ang)*.22,y+Math.cos(ang)*.16,z+Math.cos(ang)*.22],[.075,.075,.075],0xd8f7c8,.42+k*.04,{fxKind:'rise'});}
  this.addFx('cone',[x,y-.42,z],[.95,.32,.95],0xbef0c9,.42,{fxKind:'ring',fxSize0:[.95,.32,.95]});
 }
 /* 화면(main.js)이 기기에 저장해 둔 진행을 엔진에 알려 줄 때 */
 /* 토끼 자동 산책 빠른 걸음(1.0.4): 이 시각까지 걷기 속도를 1.75배로 — 광고 보고 10분 동안 */
 setFastWalk(until){this.fastWalkUntil=Math.max(0,Number(until)||0)}
 setTrashHunt(state={}){
  this.trashPicked=new Set(Array.isArray(state.picked)?state.picked.filter(k=>typeof k==='string'):[]);
  this.trashRound=Math.max(0,Math.floor(Number(state.round)||0));
  this.respawnTrash();
 }
 respawnTrash(){
  if(this.suction)this.suction.clear();
  this.trash=[];this.objects=this.objects.filter(o=>!o.trashKey);
  if(this.mode!=='land'||!this.chunks.size)return;
  for(const key of this.chunks.keys()){const [cx,cz]=key.split(',').map(Number);this.addTrashForChunk(cx,cz,key)}
 }
 /* 손가락으로 쓰레기를 눌렀는지(누르면 그 자리로 걸어가 주워요) */
 trashAtScreen(x,y){
  if(!this.w||!this.h||!this.trash.length)return null;
  let best=null;
  for(const t of this.trash){
   if(t.sucking)continue;
   const p=this.project([t.x,this.ground(t.x,t.z)+.3,t.z]);
   if(!p)continue;
   const d=Math.hypot(p.x-x,p.y-y);
   if(!best||d<best.d)best={t,d};
  }
  return best&&best.d<Math.max(30,this.w*.075)?best.t:null;
 }
 streamChunks(force=false){
  if(this.mode!=='land')return;const ccx=Math.floor(this.avatar.x/CHUNK),ccz=Math.floor(this.avatar.z/CHUNK),center=`${ccx},${ccz}`;
  if(!force&&this.chunkCenter===center)return;this.chunkCenter=center;
  const wanted=new Set();for(let dz=-2;dz<=2;dz++)for(let dx=-2;dx<=2;dx++){wanted.add(`${ccx+dx},${ccz+dz}`)}
  for(const [key,ch] of this.chunks){if(wanted.has(key))continue;this.disposeGeo(ch.geo);this.chunks.delete(key)}
  this.objects=this.objects.filter(o=>!o.chunkKey||wanted.has(o.chunkKey));
  this.stations=this.stations.filter(st=>st.chunkKey?!wanted.has(st.chunkKey):(st.kind!=='collect'||wanted.has(st.collectKey.split(':').slice(1).join(','))));
  this.trash=(this.trash||[]).filter(t=>wanted.has(t.chunkKey));
  if(this.suction&&this.suction.size)for(const k of [...this.suction.keys()])if(!this.trash.some(t=>t.key===k))this.suction.delete(k);
  for(let dz=-2;dz<=2;dz++)for(let dx=-2;dx<=2;dx++){const x=ccx+dx,z=ccz+dz,key=`${x},${z}`;if(!this.chunks.has(key))this.makeChunk(x,z,ccx,ccz)}
 }
 placeFacilities(){
  const missions=MISSIONS.filter(m=>m.planet===this.world.id);
  missions.forEach((m,i)=>{const angle=i*2.399+1.2,r=17+(i%3)*10+(i>5?12:0),x=Math.sin(angle)*r,z=Math.cos(angle)*r;
   this.addStation(i,[x,z],m);
  });
  const worldIndex=this.selected;
  const scenicKinds=['tree','coral','windmill','cottage','table','cottage','stargem'];
  const scenicPos=[[9,7],[-12,8],[11,-3],[-11,-6],[12,11],[-10,10],[13,-8]];
  const [px,pz]=scenicPos[worldIndex];this.spawn(scenicKinds[worldIndex],px,pz,1.7,worldIndex*7);
  const b1=this.buildBench(4,4),b2=this.buildBench(-6,8);
  this.addStation(80,[b1[0],b1[1]+.42],null,'bench');this.addStation(81,[b2[0],b2[1]+.42],null,'bench');
  if(scenicKinds[worldIndex]==='tree')this.addStation(82,[px+1.7,pz],null,'water');
  if(scenicKinds[worldIndex]==='cottage')this.addStation(83,[px,pz+2.4],null,'knock');
  this.spawnButterflies();
  const recordAt=[-11,-12],shopAt=[12,-11];this.addStation(90,recordAt,null,'record');this.addStation(91,shopAt,null,'shop');this.addStation(92,[3,10],null,'play');
  /* 2027-01-02(1.6.0): 🏡 내 집 진입 — 별 시작 지점 근처 나무 푯말(모든 별에 자동 생성). 푯말 그림은 spawnCozySign 이 그리고,
     addStation 은 다가갔을 때 '🏡 내 집 들어가기' 안내(상호작용)만 맡습니다. */
  this.spawnCozySign(-1.2,4.4);this.addStation(93,[-1.2,4.4],null,'cozy');
 }
/* 별 시작 지점의 나무 푯말(작은 집 지붕 모양) — 다가가서 누르면 내 집(아늑한 토끼집)으로 들어갑니다(1.6.0). */
spawnCozySign(x,z){
  const y=this.ground(x,z);
  const A=(shape,pos,size,color,extra={})=>this.add(shape,pos,size,color,{cozySign:true,...extra});
  A('disc',[x,y+.04,z],[.62,.02,.62],0x0a1a14,{alpha:.22,shadow:true});
  A('post',[x,y+.60,z],[.13,1.20,.13],0x9b7b63,{gloss:.1});            /* 기둥 */
  A('rbox',[x,y+1.34,z],[1.05,.56,.10],0xd9b98c,{gloss:.15});          /* 나무 팻말 */
  A('rbox',[x,y+1.34,z+.06],[.76,.28,.05],0xfff1d6,{gloss:.1});        /* 글자 대신 그림판 */
  A('roof',[x,y+1.72,z],[.62,.22,.26],0xd9795c,{gloss:.15});           /* 작은 지붕 = 집 표시 */
  A('sphere',[x-.20,y+1.38,z+.10],[.10,.10,.04],0xf2c95c,{emis:.4});   /* 별 */
  A('sphere',[x+.14,y+1.38,z+.10],[.09,.09,.04],0xf2a8c8,{emis:.4});   /* 분홍 점 */
  A('cone',[x,y+1.12,z],[.10,.14,.10],0x8fbf8a,{gloss:.15});           /* 풀잎 장식 */
 }
 /* 매끈한 원목 벤치: 의자판 세 개·등받이 세 개·팔걸이·다리를 합친 메쉬 하나 */
 buildBench(x,z){
  const y=this.ground(x,z);
  this.add('bench',[x,y,z],[1,1,1],0xffffff,{useVC:true});
  this.add('disc',[x,y+.05,z],[1.45,.02,.55],0x0a1a14,{alpha:.24,shadow:true});
  return [x,z];
 }
 addStation(i,[x,z],mission=null,kind='mission'){
  const y=this.ground(x,z),s={i,x,z,kind,missionId:mission?.id||null,missionName:mission?.name||null};this.stations.push(s);
  /* 1.6.0: 'cozy'(나무 푯말)는 spawnCozySign 이 그림을 다 그렸으므로 기둥·구슬을 겹쳐 그리지 않습니다(안내만). */
  if(kind==='cozy')return;
  const color=kind==='play'?0x85e0a7:kind==='record'?0x9bbaea:kind==='shop'?0xe9b9d7:0xf4d4a2;
  this.add('pedestal',[x,y+.24,z],[.84,.48,.84],0xd9cfc2,{gloss:.12});
  this.add('post',[x,y+1.24,z],[.21,1.86,.21],0xa78f82,{gloss:.12});
  if(kind==='mission'){
   // 사진 인증 장소: 기둥 위 작은 카메라(몸통·렌즈·표시등) + 떠 있는 빛
   this.add('rbox',[x,y+2.3,z],[1.02,.62,.72],0x5a6a80,{gloss:.28});
   this.add('rbox',[x,y+2.68,z],[.5,.18,.34],0x8e9db1,{gloss:.28});
   this.add('sphere',[x,y+2.3,z+.34],[.28,.28,.2],0x2c3746,{gloss:1,shine:80});
   this.add('sphere',[x,y+2.3,z+.5],[.13,.13,.08],0x9fd8ff,{gloss:1,shine:90,emis:.5});
   this.add('sphere',[x+.36,y+2.53,z+.24],[.07,.07,.05],0xf4a8a8,{gloss:.5,emis:.45});
   this.add('cone',[x,y+3.02,z],[.36,.36,.36],0xfff5d6,{emis:.4});
   const glow=this.addSphere([x,y+3.74,z],.32,0xfff0bd,{pulse:1,emis:.8});glow.baseY=y+3.74;
   // 이 장소에 붙어 사는 요정: 몸통·두 날개·반짝임. 사진 인증에 성공하면 잡힙니다.
   const f=faerieForMission(mission?.id);
   if(f){
    const fx=x+.95,fz=z+.55,fy=y+2.02,phase=i*.73;
    const tint=parseInt(String(f.color).replace('#',''),16)||0xf2e6f4;
    this.add('sphere',[fx,fy,fz],[.23,.26,.21],tint,{faerie:f.id,faerieMission:mission.id,faerieBase:fy,faeriePhase:phase,emis:.25,gloss:.3});
    this.add('sphere',[fx-.21,fy+.15,fz-.02],[.25,.15,.05],0xffffff,{faerie:f.id,faerieMission:mission.id,faerieBase:fy+.15,faeriePhase:phase+.3,emis:.3});
    this.add('sphere',[fx+.21,fy+.15,fz-.02],[.25,.15,.05],0xffffff,{faerie:f.id,faerieMission:mission.id,faerieBase:fy+.15,faeriePhase:phase+.3,emis:.3});
    this.add('sphere',[fx,fy-.21,fz],[.13,.13,.13],0xfbf4e2,{faerie:f.id,faerieMission:mission.id,faerieBase:fy-.21,faeriePhase:phase,emis:.2});
   }
  }else{
   this.addSphere([x,y+2.27,z],.44,color,{gloss:.45,shine:50,emis:.2});
   this.add('cone',[x,y+2.82,z],[.36,.44,.36],0xfff5d6,{emis:.3});
  }
 }
 /* 토끼: 구슬을 쌓지 않고, 둥글둥글한 몸통(배 모양 회전체)·머리·살짝 기울인 귀·캡슐 팔·둥근 가방으로 */
 buildAvatar(){this.rabbit=[];this.myColor=null;
  /* 전체 0.56배, 머리 묶음 1.12배·몸 0.88배 — 2026-12-25: 화면에서 토끼가 여전히 커 보여 한 번 더 줄입니다 */
  const R=.56;
  const HEADP=new Set(['head','ear','inner','muzzle','eye','glint','nose','cheek']),HK=1.12,HY=1.60,HZ=.02;
  this.rabbitScale=R;
  const P=(role,shape,offset,size,color,extra={})=>{const isH=HEADP.has(role),k=isH?HK:.88,py=isH?HY:0,pz=isH?HZ:0,off=[offset[0]*k,py+(offset[1]-py)*k,pz+(offset[2]-pz)*k],sz=[size[0]*k,size[1]*k,size[2]*k];const o=this.add(shape,[0,0,0],[sz[0]*R,sz[1]*R,sz[2]*R],color,{rabbitOffset:[off[0]*R,off[1]*R,off[2]*R],...extra});o.partRole=role;o.bagPart=role==='bag';o.baseRot=extra.rot||null;if(role==='arm')o.rabbitArm=offset[0]>0?'R':'L';this.rabbit.push(o);return o};
  const skin=0xf4eadf;
  /* 몸통은 조금 줄이고 머리는 조금 키워 머리 큰 비율로. 얼굴 부품은 머리 표면에 붙임. */
  P('body','pear',[0,.80,0],[.522,1.188,.486],skin,{gloss:.28});
  P('head','sphere',[0,1.60,.02],[.672,.605,.627],skin,{gloss:.3});
  /* 귀: 머리 위로 길게, 살짝 벌리고 뒤로 살짝 눌힘 */
  P('ear','limb',[-.235,2.55,-.04],[.155,1.40,.125],skin,{rot:[-.07,.14],gloss:.25});
  P('ear','limb',[.235,2.55,-.04],[.155,1.40,.125],skin,{rot:[-.07,-.14],gloss:.25});
  P('inner','limb',[-.224,2.54,.03],[.080,.95,.060],0xeab9c7,{rot:[-.07,.14],gloss:.2});
  P('inner','limb',[.224,2.54,.03],[.080,.95,.060],0xeab9c7,{rot:[-.07,-.14],gloss:.2});
  /* 얼굴 */
  P('muzzle','sphere',[0,1.49,.59],[.190,.140,.112],0xfbf2ea,{gloss:.2});
  P('eye','sphere',[-.224,1.67,.612],[.083,.101,.056],0x302c39,{gloss:1,shine:90});
  P('eye','sphere',[.224,1.67,.612],[.083,.101,.056],0x302c39,{gloss:1,shine:90});
  P('glint','sphere',[-.200,1.706,.655],[.025,.027,.013],0xffffff,{emis:.85});
  P('glint','sphere',[.248,1.706,.655],[.025,.027,.013],0xffffff,{emis:.85});
  P('nose','sphere',[0,1.538,.692],[.062,.047,.034],0xe9abc0,{gloss:.5,shine:60});
  P('cheek','sphere',[-.358,1.488,.52],[.112,.073,.056],0xf6bccb,{gloss:.1});
  P('cheek','sphere',[.358,1.488,.52],[.112,.073,.056],0xf6bccb,{gloss:.1});
  /* 팔: 몸 옆으로 보이게 */
  P('arm','limb',[-.52,.92,.02],[.145,.62,.14],skin,{rot:[0,-.14],gloss:.28});
  P('arm','limb',[.52,.92,.02],[.145,.62,.14],skin,{rot:[0,.14],gloss:.28});
  /* 발 */
  P('foot','sphere',[-.24,.18,.15],[.23,.18,.32],0xd9cbb9,{gloss:.22});
  P('foot','sphere',[.24,.18,.15],[.23,.18,.32],0xd9cbb9,{gloss:.22});
  /* 꼬리 */
  P('tail','sphere',[0,.56,-.46],[.15,.15,.14],0xfff8f2,{gloss:.2});
  /* 등에 멘 분홍 가방 */
  P('bag','rbox',[0,.87,-.55],[.666,.738,.306],0xf3a9bb,{gloss:.3});
  P('bag','rbox',[0,1.15,-.57],[.684,.18,.342],0xffd7e0,{gloss:.3});
  P('bag','rbox',[0,.63,-.71],[.324,.234,.09],0xffe6ec,{gloss:.28});
  P('bag','sphere',[0,1.04,-.72],[.054,.063,.036],0xe6b45a,{gloss:.9,shine:80});
  /* 땅에 드리우는 부드러운 그림자 */
  this.avatarShadow=this.add('disc',[0,0,0],[.46,.02,.40],0x0b1a15,{alpha:.3,shadow:true,avatarShadow:true});
 }
 /* ── 1.4.0(2027-01-02) 옷장·미니 펫: 토끼에게 신발·모자·망토·가방을 입히고, 미니 펫이 뒤옆을 따라다닙니다 ──
    옷장 부품은 buildAvatar 의 P() 와 같은 좌표 변환(머리 묶음 1.12배·몸 0.88배·전체 0.56배)을 씁니다.
    미니 펫은 petParts 로 따로 두고 update() 에서 토끼의 뒤옆 위치를 부드럽게 따라가게 합니다. */
 avatarPut(role,shape,offset,size,color,extra={},head=false){
  const R=this.rabbitScale||.56,k=head?1.12:.88,py=head?1.60:0,pz=head?.02:0;
  const off=[offset[0]*k,py+(offset[1]-py)*k,pz+(offset[2]-pz)*k],sz=[size[0]*k,size[1]*k,size[2]*k];
  const o=this.add(shape,[0,0,0],[sz[0]*R,sz[1]*R,sz[2]*R],color,{rabbitOffset:[off[0]*R,off[1]*R,off[2]*R],...extra});
  o.partRole=role;o.bagPart=true;o.wardrobePart=true;o.baseRot=extra.rot||null;
  if(!Array.isArray(this.rabbit))this.rabbit=[];if(!Array.isArray(this.wardrobeParts))this.wardrobeParts=[];
  this.rabbit.push(o);this.wardrobeParts.push(o);return o;
 }
 clearWardrobe(){
  const parts=this.wardrobeParts||[];this.wardrobeParts=[];
  if(!parts.length)return;
  const set=new Set(parts);
  this.objects=this.objects.filter(o=>!set.has(o));
  this.rabbit=(this.rabbit||[]).filter(o=>!set.has(o));
 }
 setWardrobe(equipped={}){
  const e=equipped&&typeof equipped==='object'?equipped:{};
  this.equippedWardrobe={shoes:String(e.shoes||''),hat:String(e.hat||''),cape:String(e.cape||''),bag:String(e.bag||'')};
  this.clearWardrobe();
  if(this.mode!=='land'||!Array.isArray(this.rabbit))return;
  const E=this.equippedWardrobe;
  if(E.shoes)this.buildShoe(E.shoes);
  if(E.hat)this.buildHat(E.hat);
  if(E.cape)this.buildCape(E.cape);
  if(E.bag)this.buildBag(E.bag);
 }
 buildShoe(id){
  for(const sp of shoeSpecs(id))this.avatarPut('shoes',sp.shape,sp.off,sp.size,sp.color,sp.extra);
 }
 buildHat(id){
  for(const sp of hatSpecs(id))this.avatarPut('hat',sp.shape,sp.off,sp.size,sp.color,sp.extra,true);
 }
 buildCape(id){
  for(const sp of capeSpecs(id))this.avatarPut('cape',sp.shape,sp.off,sp.size,sp.color,sp.extra,false);
 }
 buildBag(id){
  for(const sp of bagSpecs(id))this.avatarPut('bag',sp.shape,sp.off,sp.size,sp.color,sp.extra,false);
 }
 addPetPart(shape,off,size,color,extra={}){
  const o=this.add(shape,[0,0,0],size,color,{petPart:true,petOffset:off,...extra});
  if(!Array.isArray(this.petParts))this.petParts=[];
  this.petParts.push(o);return o;
 }
 clearPet(){
  const parts=this.petParts||[];this.petParts=[];this.pet=null;
  if(!parts.length)return;
  const set=new Set(parts);
  this.objects=this.objects.filter(o=>!set.has(o));
 }
 /* 미니 펫 6종 — 토끼(전체 높이 약 2)보다 작은 0.7 안팎의 동물 조각들. 통통한 몸·머리·귀·꼬리로 이어집니다. */
 setPet(id){
  this.equippedPet=String(id||'');
  this.clearPet();
  if(this.mode!=='land')return;
  const pet=this.equippedPet;if(!pet)return;
  for(const sp of petSpecs(pet)) this.addPetPart(sp.shape,sp.off,sp.size,sp.color,sp.extra);
  this.pet={id:pet,x:this.avatar?this.avatar.x:0,z:this.avatar?this.avatar.z:0,init:false};
 }
 applyLook(){this.setWardrobe(this.equippedWardrobe||{});this.setPet(this.equippedPet||'')}
 collectNearby(key){
  const s=this.stations.find(x=>x.kind==='collect'&&x.collectKey===key);
  if(!s)return false;
  if(Math.hypot(s.x-this.avatar.x,s.z-this.avatar.z)>3.1)return false;
  this.collectedKeys.add(key);
  this.stations=this.stations.filter(x=>x!==s);
  this.objects=this.objects.filter(o=>o.collectKey!==key);
  this.nearStation=null;this.cb.onNearby?.(null);
  return true;
 }
 setCollectedKeys(keys){this.collectedKeys=new Set(keys||[]);this.objects=this.objects.filter(o=>!o.collectKey||!this.collectedKeys.has(o.collectKey));this.stations=this.stations.filter(st=>st.kind!=='collect'||!this.collectedKeys.has(st.collectKey));}
 setHomeDecor(items=[]){
  this.homeDecor=[...items];this.objects=this.objects.filter(o=>!o.homeDecor);
  if(this.mode!=='land')return;
  const x0=-8,z0=10;
  items.slice(0,6).forEach((id,i)=>{
   const x=x0+(i%3)*2.8,z=z0+Math.floor(i/3)*3.0,y=this.ground(x,z);
   const add=(shape,pos,size,color,extra={})=>this.add(shape,pos,size,color,{homeDecor:true,...extra});
   if(id.includes('mat')){add('rbox',[x,y+.07,z],[1.8,.14,1.55],0xe8b5a8,{gloss:.05});add('rbox',[x,y+.21,z-.32],[1.4,.16,.4],0xffe8c9,{gloss:.05})}
   else if(id.includes('lamp')){add('post',[x,y+.65,z],[.14,1.3,.14],0x8b7768,{gloss:.1});add('sphere',[x,y+1.46,z],[.38,.4,.38],0xf8e8b4,{emis:.7,gloss:.4});add('disc',[x,y+.04,z],[.5,.02,.5],0x0a1a14,{alpha:.24,shadow:true})}
   else if(id.includes('chair')){add('rbox',[x,y+.62,z],[1.4,.2,1.1],0xb58d73,{gloss:.25});add('rbox',[x,y+1.02,z-.5],[1.4,.95,.16],0xc79e82,{gloss:.25})}
   else {add('pedestal',[x,y+.3,z],[.62,.6,.62],0xc99e8a,{gloss:.12});add('blob',[x,y+1.0,z],[.62,.62,.62],id.includes('sea')?0x85c7d7:0x88c6a0,{gloss:.08})}
  });
 }
 setHealing(n){this.heal=Math.max(0,Number(n)||0);if(this.earthObj){const green=Math.min(1,this.heal/125);this.earthObj.color=green>.75?0x6ee1ab:green>.32?0x72c8bb:0x759fae}}
 setVisitors(people){
  this.objects=this.objects.filter(o=>!o.visitor);this.visitors=people||[];
  /* 사람마다 다른 색: uid에서 계산한 색(travelers.js avatarColor)을 그대로 쓰고,
     3D 위의 이름표를 붙일 자리(visitorAnchors)도 함께 남깁니다. */
  this.visitorAnchors=[];this.visitorNodes=new Map();
  this.visitors.slice(0,12).forEach(p=>{const uid=String(p.uid||''),x=clamp(Number(p.x)||0,-100000,100000),z=clamp(Number(p.z)||0,-100000,100000);
   const wanted=Number(p.color);const c=Number.isFinite(wanted)?(wanted&0xffffff):0xd7b7a6;
   const hit=this.ground(x,z);
   /* 2026-12-25: 다른 여행자 토끼가 내 토끼보다 키가 커 보이던 것을 맞춥니다(귀 끝 약 1.93 — 내 토끼와 같은 키). */
   const VS=VISITOR_SCALE;
   const parts=[
    ['body','pear',0,.82,0,.5,1.25,.48,c],['head','sphere',0,1.56,.02,.55,.5,.52,c],
    ['earL','limb',-.19,2.2,-.03,.13,.82,.1,c],['earR','limb',.19,2.2,-.03,.13,.82,.1,c],
    ['innerL','limb',-.19,2.2,.04,.065,.56,.05,0xeab9c7],['innerR','limb',.19,2.2,.04,.065,.56,.05,0xeab9c7],
    ['muzzle','sphere',0,1.46,.48,.15,.11,.09,0xfbf2ea],['eyeL','sphere',-.18,1.62,.5,.065,.08,.045,0x263b47],['eyeR','sphere',.18,1.62,.5,.065,.08,.045,0x263b47],
    ['cheekL','sphere',-.29,1.46,.43,.09,.06,.045,0xf6bccb],['cheekR','sphere',.29,1.46,.43,.09,.06,.045,0xf6bccb],['nose','sphere',0,1.5,.58,.05,.038,.028,0xe9abc0],
    ['armL','limb',-.44,1.0,.02,.13,.56,.125,c],['armR','limb',.44,1.0,.02,.13,.56,.125,c],
    ['footL','sphere',-.22,.2,.15,.21,.17,.29,0xd9cbb9],['footR','sphere',.22,.2,.15,.21,.17,.29,0xd9cbb9],
    ['tail','sphere',0,.55,-.44,.14,.14,.13,0xfff8f2],
    ['bagA','rbox',0,.88,-.5,.6,.68,.26,0xf3a9bb],['bagB','rbox',0,1.15,-.52,.62,.16,.3,0xffd7e0],['bagC','rbox',0,.68,-.64,.3,.22,.08,0xffe6ec],['bagD','sphere',0,1.05,-.66,.05,.055,.03,0xf0c070]
   ];
   /* 인사할 때 손을 흔들 수 있도록 부품마다 역할과 처음 자리를 기억해 둡니다(2026-12-25). */
   const node={uid,x,z,ground:hit,parts:[],armL:null,armR:null};
   for(const [role,shape,px,py,pz,sx,sy,sz,color] of parts){
    const base=[x+px*VS,hit+py*VS,z+pz*VS];
    const o=this.add(shape,base,[sx*VS,sy*VS,sz*VS],color,{visitor:true,visitorUid:uid,visitorRole:role,gloss:.22});
    o.basePos=[...base];
    node.parts.push(o);
    if(role==='armL')node.armL=o;
    if(role==='armR')node.armR=o;
   }
   /* 1.6.1: 다른 유저 토끼도 같은 옷(머리핀·모자·신발·망토·가방)과 미니 펫을 그대로 입고 다닙니다.
      예전 클라이언트가 equipped·equippedPet 을 안 보내면 빈 값 → 기본 토끼로 그립니다. */
   for(const sp of visitorLookSpecs(p.equipped)){
    const base=[x+sp.off[0],hit+sp.off[1],z+sp.off[2]];
    const o=this.add(sp.shape,base,sp.size,sp.color,{visitor:true,visitorUid:uid,visitorRole:sp.role,visitorLook:true,gloss:.22,...sp.extra});
    o.basePos=[...base];node.parts.push(o);
   }
   for(const sp of visitorPetSpecs(p.equippedPet)){
    this.add(sp.shape,[x+sp.off[0],hit+sp.off[1],z+sp.off[2]],sp.size,sp.color,{visitor:true,visitorUid:uid,visitorRole:'pet',visitorPet:true,gloss:.22,...sp.extra});
   }
   this.visitorNodes.set(uid,node);
   this.visitorAnchors.push({uid,name:String(p.name||''),color:c,x,y:hit+2.05,z});
  });
 }
 /* ── 다른 여행자 토끼 손 흔들기(2026-12-25) ──
    인사를 받거나 보내면 그 토끼가 오른팔을 머리 옆으로 들어 2~3초 살랑살랑 흔들고,
    온 몸도 아주 조금 들썩입니다. waveVisitor(uid, ms)로 시작합니다. */
 waveVisitor(uid,ms=2800){
  const id=String(uid||'');const node=this.visitorNodes?.get(id);
  if(!node||!node.armR)return false;
  const now=Date.now();
  this.visitorWave={uid:id,start:now,until:now+Math.max(500,Number(ms)||2800)};
  return true;
 }
 /* 내 토끼도 인사할 때 손을 흔듭니다. */
 waveOwn(ms=2400){const now=Date.now();this.ownWave={start:now,until:now+Math.max(500,Number(ms)||2400)};return true}
 updateVisitorWave(){
  const w=this.visitorWave;
  if(!w)return;
  const node=this.visitorNodes?.get(w.uid);
  if(!node){this.visitorWave=null;return}
  const now=Date.now(),done=now>=w.until,VS=VISITOR_SCALE,t=(now-w.start)/1000;
  const env=done?0:Math.min(1,t/.22)*Math.min(1,(w.until-now)/300);
  const swing=Math.sin(t*9.5),hop=Math.abs(Math.sin(t*9.5))*.045*VS*env;
  for(const o of node.parts){o.pos[0]=o.basePos[0];o.pos[1]=o.basePos[1]+hop;o.pos[2]=o.basePos[2]}
  const arm=node.armR;
  if(arm){
   if(done)arm.rot=null;
   else{
    arm.pos[0]=node.x+(.56+.05*swing)*VS;
    arm.pos[1]=node.ground+1.74*VS+hop;
    arm.pos[2]=node.z+.14*VS;
    arm.rot=[-.12,-(.52+.34*swing)];
   }
  }
  if(done)this.visitorWave=null;
 }
 /* 화면에서 누른 자리에 다른 여행자 토끼가 있는지 찾습니다(2026-12-25: 토끼를 눌러 인사·대화). */
 visitorAtScreen(x,y){
  if(!this.visitorAnchors?.length)return null;
  const scale=(this.w||1)/(this.canvas?.clientWidth||this.w||1);
  const radius=46*scale;
  let best=null;
  for(const a of this.visitorAnchors){
   const point=this.project([a.x,a.y-1.25,a.z]);
   if(!point||point.w<=.5)continue;
   const d=Math.hypot(point.x-x,point.y-y);
   if(d<radius&&(!best||d<best.d))best={uid:a.uid,d};
  }
  return best;
 }
 /* 내 토끼도 내 색으로 물들입니다(다른 사람 눈에 보이는 색과 같게). */
 setMyColor(color){
  const wanted=Number(color);
  if(!Number.isFinite(wanted))return;
  const hex=wanted&0xffffff;
  if(this.myColor===hex)return;
  this.myColor=hex;
  if(!this.rabbit||!this.rabbit.length)return;
  this.rabbit.forEach(part=>{
   const role=part.partRole;
   if(role==='body'||role==='head'||role==='ear'||role==='arm')part.color=hex;
   else if(role==='foot')part.color=colorMix(hex,0xffffff,.30);
   else if(role==='inner')part.color=colorMix(hex,0xf2b3c4,.45);
   else if(role==='nose')part.color=colorMix(hex,0xd9798f,.4);
  });
 }
 /* ── 별의 작은 친구들: 벤치에 앉기 · 나무에 물 주기 · 문 두드리기 · 꽃과 나비 ── */
 spawnButterflies(){
  this.butterflies=this.butterflies||[];
  const w=this.world;
  /* 토끼 주위를 맴돌지 않고, 별의 풀밭·꽃 곁에 가만히 머무는 작은 나비 두 마리. */
  const spots=[[-4.2,5.5],[5.0,3.0]];
  for(let k=0;k<2;k++){
   const c=[0xfbe3ef,0xfff0b5,w.flower||0xffd1d9][k%3];
   const body=this.add('sphere',[0,0,0],[.035,.04,.075],0x6f5f58,{butterfly:k,bf:'body'});
   const wl=this.add('sphere',[0,0,0],[.1,.022,.11],c,{butterfly:k,bf:'wing',bfS:-1,emis:.15});
   const wr=this.add('sphere',[0,0,0],[.1,.022,.11],c,{butterfly:k,bf:'wing',bfS:1,emis:.15});
   this.butterflies.push({k,body,wl,wr,ax:spots[k][0],az:spots[k][1],r:1.0+k*.4,ph:k*2.1,alt:.85+k*.25,sp:.22+k*.06});
  }
 }
 updateButterflies(){
  if(!this.butterflies?.length)return;
  const t=this.now;
  for(const b of this.butterflies){
   const ang=t*b.sp+b.ph,x=b.ax+Math.cos(ang)*b.r+Math.sin(t*1.1+b.ph)*.3,z=b.az+Math.sin(ang)*b.r+Math.cos(t*.9+b.ph)*.3,y=this.ground(x,z)+b.alt+Math.sin(t*1.6+b.ph)*.16;
   const hd=ang+Math.PI/2,fl=.6+.4*Math.abs(Math.sin(t*7+b.ph));
   b.body.pos=[x,y,z];b.body.spin=-hd;
   b.wl.pos=[x+Math.cos(hd)*-.06*fl,y+.02,z+Math.sin(hd)*-.06*fl];b.wl.size=[.11*fl,.022,.115];
   b.wr.pos=[x+Math.cos(hd)*.06*fl,y+.02,z+Math.sin(hd)*.06*fl];b.wr.size=[.11*fl,.022,.115];
  }
 }
 addFx(shape,pos,size,color,life,extra={}){const o=this.add(shape,pos,size,color,extra);o.fxLife=life;o.fxT=0;o.fx0=[...pos];o.emis=extra.emis??(extra.fxKind==='glow'||extra.fxKind==='drop'||extra.fxKind==='rise'?.55:.12);this.fx.push(o);return o}
 updateFx(dt){
  if(!this.fx?.length)return;
  for(let i=this.fx.length-1;i>=0;i--){const o=this.fx[i];o.fxT+=dt;const p=Math.min(1,o.fxT/o.fxLife);
   if(o.fxKind==='drop'){o.pos[1]=o.fx0[1]-(o.fx0[1]-o.fxBase)*p;o.pos[0]=o.fx0[0]+Math.sin(o.fxT*8+(o.fxPhase||0))*.06}
   else if(o.fxKind==='ring'){const s=.55+p*2.0;o.size=[o.fxSize0[0]*s,o.fxSize0[1]*(1-p*.45),o.fxSize0[2]*s];o.pos[1]=o.fx0[1]+p*.2}
   else if(o.fxKind==='glow'){const s=.7+p*.5;o.size=[o.fxSize0[0]*s,o.fxSize0[1]*s,o.fxSize0[2]*s]}
   else o.pos[1]=o.fx0[1]+Math.sin(p*Math.PI)*.55;
   if(p>=1){this.objects=this.objects.filter(x=>x!==o);this.fx.splice(i,1)}
  }
 }
 sitOnBench(st){
  const a=this.avatar;
  if(a.seatId===st.i){this.stand();this.cb.onStatus?.('다시 산책해요.');return false}
  a.x=st.x;a.z=st.z;a.angle=0;a.sit=true;a.seat=.66;a.seatId=st.i;this.destination=null;this.walkVelocity=[0,0];this.cameraFocus=[a.x,a.z];
  this.cb.onSit?.(true);this.cb.onStatus?.('🪑 벤치에 앉아 잠시 쉬어 가요.');return true;
 }
 stand(){const a=this.avatar;a.sit=false;a.seat=0;a.seatId=null;this.cb.onSit?.(false)}
 waterTree(st){
  const key=`${Math.round(st.x)},${Math.round(st.z)}`;
  if(this.watered.has(key)){this.cb.onStatus?.('💧 이 나무는 이미 물을 줬어요. 촉촉해요.');return false}
  this.watered.add(key);
  const base=this.ground(st.x,st.z);
  for(let k=0;k<9;k++){const ang=k*.7+(st.i||0),r=.25+(k%3)*.34;
   this.addFx('sphere',[st.x+Math.sin(ang)*r,base+2.95+(k%3)*.4,st.z+Math.cos(ang)*r],[.085,.14,.085],0x8fd2f5,1.0+(k%3)*.25,{fxKind:'drop',fxBase:base+.08,fxPhase:ang});}
  this.addFx('cone',[st.x,base+.32,st.z],[1.2,.75,1.2],0xb7e3c0,.9,{fxKind:'ring',fxSize0:[1.2,.75,1.2]});
  for(const o of this.objects){if(o.treeLeaf&&!o.treeTrunk&&!o.noTint&&o.treeLeafColor!=null&&Math.hypot((o.treeX||0)-st.x,(o.treeZ||0)-st.z)<4.2)o.color=colorMix(o.treeLeafColor,0x8fe2a6,.4);}
  /* 물을 맞은 나무 곁에 새싹꽃이 퐁퐁 피어나요 */
  if(!this.waterBlooms)this.waterBlooms=new Set();
  if(!this.waterBlooms.has(key)){this.waterBlooms.add(key);
   const fl=[0xffd7e2,0xfff3b8,0xd9c8ff];for(let k=0;k<4;k++){const ang=k*1.57+.5,rr=1.25+(k%2)*.35,x=st.x+Math.sin(ang)*rr,z=st.z+Math.cos(ang)*rr,y=this.ground(x,z);
    this.add('cylinder',[x,y+.16,z],[.04,.32,.04],0x6da777,{gloss:.08});this.add('bloom',[x,y+.39,z],[.14,.14,.14],fl[k%3],{useVC:true,spin:k*1.1});}
  }
  this.cb.onStatus?.('💧 나무에 물을 줬어요. 잎이 한결 싱그러워졌어요.');return true;
 }
 knockDoor(st){
  const key=`${Math.round(st.x)},${Math.round(st.z)}`,base=this.ground(st.x,st.z);
  if(this.woke.has(key)){this.cb.onStatus?.('🚪 문이 또 톡톡. 안에서 작은 그림자가 인사해요.');return false}
  this.woke.add(key);
  /* 문이 살짝 열리며 따뜻한 불빛이 새어 나오고, 작은 수호 토끼가 얼굴을 내밀어요 */
  this.addFx('box',[st.x-.30,base+.85,st.z-.42],[.13,1.55,.62],0x8b6b62,4.2,{fxKind:'glow',fxSize0:[.13,1.55,.62]});
  this.addFx('sphere',[st.x+.24,base+.98,st.z-.46],[.34,.4,.2],0xffe3a6,4.2,{fxKind:'glow',fxSize0:[.34,.4,.2]});
  this.addFx('sphere',[st.x+.16,base+1.06,st.z-.3],[.2,.2,.2],0xfdf2e6,4.2,{fxKind:'glow',fxSize0:[.2,.2,.2]});
  this.addFx('sphere',[st.x+.10,base+1.3,st.z-.3],[.07,.2,.07],0xfdf2e6,4.2,{fxKind:'glow',fxSize0:[.07,.2,.07]});
  this.addFx('sphere',[st.x+.23,base+1.3,st.z-.3],[.07,.2,.07],0xfdf2e6,4.2,{fxKind:'glow',fxSize0:[.07,.2,.07]});
  for(let k=0;k<5;k++){const ang=k*1.26;this.addFx('sphere',[st.x+Math.sin(ang)*.55,base+1.7+(k%2)*.3,st.z-.2+Math.cos(ang)*.3],[.06,.06,.06],0xfff0bd,1.3+k*.12,{fxKind:'rise'});}
  this.cb.onStatus?.('🚪 문을 톡톡 두드렸어요. 따뜻한 불빛과 작은 토끼가 얼굴을 내밀어요.');return true;
 }
 getPlanetPosition(i){return (this.planets.find(p=>p.planet===i)||{}).pos||[0,0,0]}
 camera(){let aim,eye;if(this.mode==='orbit'){aim=[0,0,0];eye=[Math.sin(this.yaw)*this.distance,Math.sin(this.pitch)*this.distance*.78,Math.cos(this.yaw)*this.distance];}else if(this.mode==='approach'){aim=this.getPlanetPosition(this.selected);eye=[aim[0]+Math.sin(this.yaw)*this.distance,aim[1]+Math.sin(this.pitch)*this.distance*.65,aim[2]+Math.cos(this.yaw)*this.distance]}else{const focus=this.cameraFocus||[this.avatar.x,this.avatar.z];aim=[focus[0],this.ground(focus[0],focus[1])+1.0,focus[1]];eye=[aim[0]+Math.sin(this.yaw)*this.distance,aim[1]+4.2+Math.sin(this.pitch)*this.distance*.65,aim[2]+Math.cos(this.yaw)*this.distance]};return {aim,eye}}
 project(pos){const c=this.camera(),p=perspective(Math.PI/3,this.w/this.h,.1,600),v=lookAt(c.eye,c.aim),m=mm(p,v),x=pos[0],y=pos[1],z=pos[2],w=m[3]*x+m[7]*y+m[11]*z+m[15];if(w<=.1)return null;return {x:(m[0]*x+m[4]*y+m[8]*z+m[12])/w*this.w/2+this.w/2,y:(1-(m[1]*x+m[5]*y+m[9]*z+m[13])/w)*this.h/2,w}}
 hitGround(x,y){const c=this.camera(),f=norm(sub(c.aim,c.eye)),r=norm(cross(f,[0,1,0])),u=norm(cross(r,f)),ndcX=x/this.w*2-1,ndcY=1-y/this.h*2,tan=Math.tan(Math.PI/6),ray=norm(vec(f,vec(mul(r,ndcX*this.w/this.h*tan),mul(u,ndcY*tan))));
 if(ray[1]>=-.001)return null;let t=-c.eye[1]/ray[1];for(let k=0;k<6;k++){let px=c.eye[0]+ray[0]*t,pz=c.eye[2]+ray[2]*t,h=this.ground(px,pz);t=(h-c.eye[1])/ray[1]}
 if(t<0||t>230)return null;return{x:c.eye[0]+ray[0]*t,z:c.eye[2]+ray[2]*t}}
 chooseAt(x,y){if(this.mode==='orbit'){if(this.ctx&&this.fallbackPlanets.length){const hit=this.fallbackPlanets.find(p=>Math.hypot(p.x-x,p.y-y)<p.r+21);if(hit){if(!isWorldOpen(hit.i)){this.cb.onStatus?.(`🔒 ${WORLDS[hit.i].name}은 아직 잠겨 있어요. 포인트가 모이면 열려요.`);return}this.approach(hit.i);return}}let hits=this.planets.map(p=>({i:p.planet,screen:this.project(p.pos)})).filter(p=>p.screen);hits.sort((a,b)=>Math.hypot(a.screen.x-x,a.screen.y-y)-Math.hypot(b.screen.x-x,b.screen.y-y));if(hits[0]&&Math.hypot(hits[0].screen.x-x,hits[0].screen.y-y)<Math.max(48,160/hits[0].screen.w)){if(!isWorldOpen(hits[0].i)){this.cb.onStatus?.(`🔒 ${WORLDS[hits[0].i].name}은 아직 잠겨 있어요. 포인트가 모이면 열려요.`);return}this.approach(hits[0].i);return}this.cb.onStatus?.('행성을 누르면 가까이 다가갈 수 있어요');}else if(this.mode==='land'){const visitor=this.visitorAtScreen(x,y);
   if(visitor){this.cb.onVisitorTap?.(visitor.uid);return}
   this.cb.onVisitorTap?.(null);
   const trash=this.trashAtScreen(x,y);
   if(trash){const d=Math.hypot(trash.x-this.avatar.x,trash.z-this.avatar.z);
    if(d<3.6)this.pickTrash(trash.key);
    else{this.destination={x:trash.x,z:trash.z};this.avatar.sit=false;this.cb.onStatus?.('쓰레기를 주우러 걸어갈게요');}
    return;}
   const ground=this.hitGround(x,y);if(ground){this.destination=ground;this.avatar.sit=false;this.cb.onStatus?.('천천히 걸어가는 중…');}}}
 bind(){const el=this.canvas;el.style.touchAction='none';this.pointers=new Map();this.pinch=null;
  const pinchDist=()=>{const p=[...this.pointers.values()];return p.length<2?0:Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y)};
  el.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch'&&e.button!==0&&e.button!==2)return;el.setPointerCapture(e.pointerId);this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(this.pointers.size===2){this.pinch={d0:Math.max(1,pinchDist()),dist:this.distance};this.down=null;return}if(this.pointers.size>2)return;this.down={x:e.clientX,y:e.clientY,yaw:this.yaw,pitch:this.pitch,drag:false};});
  el.addEventListener('pointermove',e=>{if(this.pointers.has(e.pointerId))this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(this.pinch){const d=Math.max(1,pinchDist()),k=this.pinch.d0/d;const min=this.mode==='land'?5:this.mode==='approach'?5:12,max=this.mode==='land'?22:90;this.distance=clamp(this.pinch.dist*k,min,max);return}
   if(!this.down)return;const d=this.down,dx=e.clientX-d.x,dy=e.clientY-d.y;if(Math.abs(dx)+Math.abs(dy)>7)d.drag=true;if(d.drag){this.yaw=d.yaw-dx*.006;this.pitch=clamp(d.pitch+dy*.004,-.08,.92)}});
  const up=e=>{this.pointers.delete(e.pointerId);if(this.pointers.size<2)this.pinch=null;if(!this.down)return;const d=this.down;this.down=null;if(!d.drag){const b=el.getBoundingClientRect();this.chooseAt((e.clientX-b.left)*(this.w/b.width),(e.clientY-b.top)*(this.h/b.height))}};
  el.addEventListener('pointerup',up);el.addEventListener('pointercancel',e=>{this.pointers.delete(e.pointerId);if(this.pointers.size<2)this.pinch=null;this.down=null});el.addEventListener('contextmenu',e=>e.preventDefault());el.addEventListener('wheel',e=>{e.preventDefault();this.zoom(Math.sign(e.deltaY))},{passive:false});window.addEventListener('keydown',e=>{if(['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName))return;const k=e.key.toLowerCase();if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','shift'].includes(k)){this.inputs.add(k);e.preventDefault()}},true);window.addEventListener('keyup',e=>this.inputs.delete(e.key.toLowerCase()),true);window.addEventListener('blur',()=>this.inputs.clear());}
 zoom(dir){this.distance=clamp(this.distance+dir*(this.mode==='land'?1.1:3),this.mode==='orbit'?12:this.mode==='approach'?5:5,this.mode==='land'?22:90)}
 move(dx,dz){this.inputs.clear();this.destination=null;const length=Math.hypot(dx,dz);if(length>0){const speed=1.55;/* 1.6.0(2027-01-02) 사용자 지시 "빨리빨리 걷게해" — 터치 한 걸음 1.05 → 1.55(약 1.5배) */this.avatar.x+=dx/length*speed;this.avatar.z+=dz/length*speed;this.streamChunks();this.avatar.angle=Math.atan2(dx,dz);if(this.avatar.sit||this.avatar.seatId!=null){this.avatar.sit=false;this.avatar.seat=0;this.avatar.seatId=null;this.cb.onSit?.(false)}this.checkStation()}}
 checkStation(){const s=this.stations.find(s=>Math.hypot(s.x-this.avatar.x,s.z-this.avatar.z)<(s.kind==='collect'?2.8:2.2));if(s&&(this.nearStation!==s.i)){this.nearStation=s.i;this.cb.onNearby?.(s)}if(!s&&this.nearStation!=null){this.nearStation=null;this.cb.onNearby?.(null)}}
 sit(){if(this.mode!=='land')return;const a=this.avatar;if(a.seatId!=null){this.stand();this.cb.onStatus?.('다시 산책해요.');return}a.sit=!a.sit;this.destination=null;this.walkVelocity=[0,0];this.cb.onSit?.(a.sit);this.cb.onStatus?.(a.sit?'잠시 쉬어 가요.':'다시 산책해요.')}
 update(dt){
  this.now+=dt;if(this.adPaused)return;this.updateFx(dt);this.updateButterflies();
  for(const o of this.objects)if(o.pulse)o.pos[1]=o.baseY+Math.sin(this.now*1.7+o.pos[0]*.3)*.13;
  // 요정은 천천히 떠다니고, 잡힌 직후에는 잠깐 더 신나게 반짝입니다.
  const cheer=this.faerieCheer&&this.now<this.faerieCheer.until?this.faerieCheer:null;
  for(const o of this.objects)if(o.faerie){const fast=cheer&&cheer.missionId===o.faerieMission;o.pos[1]=o.faerieBase+Math.sin(this.now*(fast?4.2:1.55)+(o.faeriePhase||0))*(fast?.26:.1);o.spin=Math.sin(this.now*.9+(o.faeriePhase||0))*.45}
  if(this.mode==='orbit')for(const p of this.planets)p.spin=(p.spin||0)+dt*.055;
  if(this.mode!=='land')return;
  this.updateVisitorWave();
  const a=this.avatar;
  let dx=0,dz=0;
  const f=[-Math.sin(this.yaw),-Math.cos(this.yaw)],r=[Math.cos(this.yaw),-Math.sin(this.yaw)];
  if(this.inputs.has('w')||this.inputs.has('arrowup')){dx+=f[0];dz+=f[1]}
  if(this.inputs.has('s')||this.inputs.has('arrowdown')){dx-=f[0];dz-=f[1]}
  if(this.inputs.has('d')||this.inputs.has('arrowright')){dx+=r[0];dz+=r[1]}
  if(this.inputs.has('a')||this.inputs.has('arrowleft')){dx-=r[0];dz-=r[1]}
  const keyMove=Math.hypot(dx,dz)>0;
  if(this.destination&&!keyMove){dx=this.destination.x-a.x;dz=this.destination.z-a.z;
    if(Math.hypot(dx,dz)<.24){this.destination=null;dx=dz=0}}
  /* 1.6.0(2027-01-02) 사용자 지시 "빨리빨리 걷게해" — 걷기 속도 약 1.5배: 보통 1.95 → 2.9 · Shift 3.0 → 4.5 (수동 키·목적지 자동 이동 둘 다 같은 speed). 빠른 산책(광고 10분) 1.75배는 그대로. */
  const n=Math.hypot(dx,dz);let speed=this.inputs.has('shift')?4.5:2.9;if(this.fastWalkUntil&&Date.now()<this.fastWalkUntil)speed*=1.75;
  const target=n?[dx/n*speed,dz/n*speed]:[0,0];
  // 자연스럽게 출발하지만 키를 떼면 미끄러지지 않도록 감속을 더 빠르게
  const easing=1-Math.exp(-dt*(n?4.8:8.5));
  this.walkVelocity[0]+=(target[0]-this.walkVelocity[0])*easing;
  this.walkVelocity[1]+=(target[1]-this.walkVelocity[1])*easing;
  if(Math.hypot(...this.walkVelocity)<.015){this.walkVelocity=[0,0]}
  const moving=Math.hypot(...this.walkVelocity)>.03;
  if(moving){a.x+=this.walkVelocity[0]*dt;a.z+=this.walkVelocity[1]*dt;
    this.streamChunks();
    // 부드럽게 진행 방향을 바라보기: -π ~ π 경계에서 역회전 방지
    const desired=Math.atan2(this.walkVelocity[0],this.walkVelocity[1]);
    const difference=Math.atan2(Math.sin(desired-a.angle),Math.cos(desired-a.angle));
    a.angle+=difference*(1-Math.exp(-dt*9));
    if(a.sit||a.seatId!=null){a.sit=false;a.seat=0;a.seatId=null;this.cb.onSit?.(false)}this.checkStation();}
  else if(this.destination)this.checkStation();
  // 카메라는 캐릭터를 부드럽게 따라가며 지평선의 여유를 살려요.
  if(!this.cameraFocus)this.cameraFocus=[a.x,a.z];
  const follow=1-Math.exp(-dt*2.4);
  this.cameraFocus[0]+=(a.x-this.cameraFocus[0])*follow;
  this.cameraFocus[1]+=(a.z-this.cameraFocus[1])*follow;
  const bob=moving?Math.sin(this.now*6.2)*.032:Math.sin(this.now*.95)*.008;
  for(const m of this.rabbit||[]){const q=m.rabbitOffset;
    const ca=Math.cos(a.angle),sa=Math.sin(a.angle);
    m.pos[0]=a.x+q[0]*ca+q[2]*sa;
    const extra=a.seatId!=null?(m.partRole==='foot'?.20:m.partRole==='arm'?.08:0):0;
    m.pos[1]=(a.seatId!=null&&m.bagPart)?-9999:this.ground(a.x,a.z)+q[1]+extra+bob+(a.seat||0);
    m.pos[2]=a.z-q[0]*sa+q[2]*ca;
    m.spin=a.angle}
  /* 내 토끼 인사 손 흔들기(2026-12-25): 오른팔을 머리 옆으로 들어 살랑살랑 */
  if(this.ownWave){
   const w=this.ownWave,arm=this.rabbit?.find(m=>m.rabbitArm==='R');
   const nowMs=Date.now(),ownDone=nowMs>=w.until;
   if(ownDone||!arm){this.ownWave=null;if(arm)arm.rot=arm.baseRot||null}
   else{
    const t=(nowMs-w.start)/1000,env=Math.min(1,t/.2)*Math.min(1,(w.until-nowMs)/300),swing=Math.sin(t*9.5),R=this.rabbitScale||.56;
    const ca=Math.cos(a.angle),sa=Math.sin(a.angle);
    const qx=(.60+.05*swing)*R,qy=(1.53+Math.abs(Math.sin(t*9.5))*.04*env)*R,qz=.12*R;
    arm.pos[0]=a.x+qx*ca+qz*sa;
    arm.pos[1]=this.ground(a.x,a.z)+qy;
    arm.pos[2]=a.z-qx*sa+qz*ca;
    arm.spin=a.angle;
    arm.rot=[-.14,-(.50+.36*swing)];
   }
  }
  if(this.avatarShadow){const sh=this.avatarShadow;sh.pos[0]=a.x;sh.pos[1]=this.ground(a.x,a.z)+.05;sh.pos[2]=a.z;sh.spin=a.angle}
  /* 1.4.0 미니 펫: 토끼 뒤옆을 쫄랑쫄랑 따라다닙니다. 걷는 동안에는 통통 튀고, 쉴 때는 제자리에서 살랑여요. */
  if(this.petParts&&this.petParts.length&&this.pet){
   const p=this.pet;
   const tx=a.x-Math.sin(a.angle)*1.25+Math.cos(a.angle)*.62,tz=a.z-Math.cos(a.angle)*1.25-Math.sin(a.angle)*.62;
   if(!p.init){p.x=tx;p.z=tz;p.init=true;}
   const follow=1-Math.exp(-dt*(moving?3.6:2.4));
   p.x+=(tx-p.x)*follow;p.z+=(tz-p.z)*follow;
   const hop=moving?Math.abs(Math.sin(this.now*6.4))*.14:Math.sin(this.now*1.7)*.025;
   const ca=Math.cos(a.angle),sa=Math.sin(a.angle),gy=this.ground(p.x,p.z);
   for(const m of this.petParts){const q=m.petOffset;
    m.pos[0]=p.x+q[0]*ca+q[2]*sa;
    m.pos[1]=m.shadow?gy+q[1]:gy+q[1]+hop;
    m.pos[2]=p.z-q[0]*sa+q[2]*ca;
    m.spin=a.angle;}
  }
  if(this.horizonObj){this.horizonObj.pos[0]=a.x;this.horizonObj.pos[2]=a.z}
  /* 자동 수확이 켜져 있으면 반경 안 쓰레기가 가방 쪽으로 자석처럼 빨려 들어옵니다(꺼짐이면 이 블록은 건너뜀). */
  if(this.autoHarvest&&this.trash&&this.trash.length){
   const magR=this.now<this.magnetBurstUntil?TRASH_MAGNET.burstRadius:TRASH_MAGNET.radius;
   for(const t of this.trash){if(t.sucking)continue;if(Math.hypot(t.x-a.x,t.z-a.z)<=magR)this.beginSuction(t)}
  }
  this.updateSuction(dt);
  /* 밟으면 자동으로 주워집니다(빨려오는 중인 쓰레기는 도착할 때 한 번만 수거). */
  if(this.trash&&this.trash.length){const hit=this.trash.find(t=>!t.sucking&&Math.hypot(t.x-a.x,t.z-a.z)<1.45);if(hit)this.pickTrash(hit.key)}
  if(this.earthObj){this.earthObj.pos[0]=a.x+44;
    this.earthObj.pos[1]=this.ground(a.x,a.z)+38;
    this.earthObj.pos[2]=a.z-110;}
  this.cb.onPosition?.(a);
 }
 resize(){const {width,height}=this.canvas.getBoundingClientRect(),scale=Math.min(window.devicePixelRatio||1,2);this.w=Math.max(1,Math.round(width*scale));this.h=Math.max(1,Math.round(height*scale));if(this.canvas.width!==this.w||this.canvas.height!==this.h){this.canvas.width=this.w;this.canvas.height=this.h}if(this.gl)this.gl.viewport(0,0,this.w,this.h)}
 drawSky(c,proj,space){
  const gl=this.gl,sp=this.sp;if(!sp)return;
  const fwd=norm(sub(c.aim,c.eye)),right=norm(cross(fwd,[0,1,0])),up=cross(right,fwd);
  gl.useProgram(sp);
  /* 1.1.0 A안(2027-01-01): 우주 화면도 맑은 데이라이트 하늘 — 위는 연하늘(#9fd3e6), 아래는 세이지 화이트(#f3f7ef). */
  const pal=this.world.pal,spaceTop=rgb(0x9fd3e6),spaceBot=rgb(0xf3f7ef);
  gl.uniform3fv(this.sloc.top,space?spaceTop:rgb(pal.top));
  gl.uniform3fv(this.sloc.bot,space?spaceBot:rgb(pal.bot));
  gl.uniform3fv(this.sloc.sunDir,space?norm([.3,.4,.6]):this.sunDir);
  gl.uniform3fv(this.sloc.sunCol,space?[.6,.7,.9]:this.sunCol);
  gl.uniform3fv(this.sloc.right,right);gl.uniform3fv(this.sloc.up,up);gl.uniform3fv(this.sloc.fwd,fwd);
  gl.uniform1f(this.sloc.tan,Math.tan(Math.PI/6));gl.uniform1f(this.sloc.aspect,this.w/this.h);
  gl.uniform1f(this.sloc.stars,space?0:(pal.stars||0));gl.uniform1f(this.sloc.time,this.now);
  gl.uniform1f(this.sloc.sunAmt,space?0:(pal.sunAmt??1));
  gl.disable(gl.DEPTH_TEST);gl.depthMask(false);gl.disable(gl.CULL_FACE);
  gl.bindBuffer(gl.ARRAY_BUFFER,this.skyQuad);gl.enableVertexAttribArray(this.sloc.aQ);gl.vertexAttribPointer(this.sloc.aQ,2,gl.FLOAT,false,0,0);
  gl.drawArrays(gl.TRIANGLES,0,6);
  gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.enable(gl.CULL_FACE);
 }
 render(){
  this.resize();const gl=this.gl;if(!gl){this.drawFallback();return}
  const space=this.mode!=='land';
  const fogCol=rgb(space?0xeaf3ee:this.world.pal.fog); /* 1.1.0 A안: 우주 바탕도 세이지 화이트 */
  gl.clearColor(fogCol[0],fogCol[1],fogCol[2],1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const c=this.camera(),proj=perspective(Math.PI/3,this.w/this.h,.1,700),view=lookAt(c.eye,c.aim);
  this.drawSky(c,proj,space);
  gl.useProgram(this.p);
  gl.uniformMatrix4fv(this.loc.p,false,proj);
  gl.uniformMatrix4fv(this.loc.v,false,view);
  gl.uniform3fv(this.loc.fog,fogCol);
  gl.uniform3fv(this.loc.sunDir,this.sunDir);
  gl.uniform3fv(this.loc.sunCol,this.sunCol);
  gl.uniform3fv(this.loc.skyCol,this.skyAmb);
  gl.uniform3fv(this.loc.gndCol,this.gndAmb);
  gl.uniform3fv(this.loc.cam,c.eye);
  gl.uniform1f(this.loc.time,this.now);
  const objects=this.objects,white=[1,1,1];
  for(let pass=0;pass<2;pass++){
   if(pass===1){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false)}
   for(const o of objects){
    if(!!o.shadow!==(pass===1))continue;
    const g=o.geo||this.geos[o.shape];if(!g)continue;
    const md=modelData(o.pos,o.size,o.spin||0,o.rot||null);
    gl.uniformMatrix4fv(this.loc.m,false,md.m);
    gl.uniformMatrix3fv(this.loc.n,false,md.n);
    gl.uniform3fv(this.loc.c,rgb(o.color));
    const mat=o.mat??(o.shape==='terrain'?1:o.shape==='water'?2:o.shape==='horizon'?3:o.shadow?4:0);
    gl.uniform1f(this.loc.mat,mat);
    gl.uniform1f(this.loc.vc,o.useVC?1:0);
    gl.uniform1f(this.loc.gloss,o.gloss??this.defaultGloss[o.shape]??.12);
    gl.uniform1f(this.loc.shine,o.shine??((o.gloss??this.defaultGloss[o.shape]??0)>.4?70:26));
    gl.uniform1f(this.loc.emis,o.emis??0);
    gl.uniform1f(this.loc.alpha,o.alpha??1);
    gl.uniform1f(this.loc.density,o.distantEarth?0:(space?0:this.fogDensity));
    if(o.cull===false)gl.disable(gl.CULL_FACE);
    gl.bindBuffer(gl.ARRAY_BUFFER,g.v);gl.enableVertexAttribArray(this.loc.aP);gl.vertexAttribPointer(this.loc.aP,3,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ARRAY_BUFFER,g.n);gl.enableVertexAttribArray(this.loc.aN);gl.vertexAttribPointer(this.loc.aN,3,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ARRAY_BUFFER,g.c);gl.enableVertexAttribArray(this.loc.aC);gl.vertexAttribPointer(this.loc.aC,3,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,g.id);gl.drawElements(gl.TRIANGLES,g.count,gl.UNSIGNED_SHORT,0);
    if(o.cull===false)gl.enable(gl.CULL_FACE);
   }
   if(pass===1){gl.disable(gl.BLEND);gl.depthMask(true)}
  }
 }
 drawFallback(){
  const c=this.ctx,w=this.w,h=this.h,PI=Math.PI;const round=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,PI*2);c.fill()};
  c.fillStyle=this.mode==='land'?'#bcdedb':'#e6f1f4';c.fillRect(0,0,w,h);this.fallbackPlanets=[]; /* 1.1.0 A안: 데이라이트 */
  if(this.mode!=='land'){
    const centers=this.mode==='approach'?[this.selected]:[0,1,2,3,4,5,6];
    centers.forEach(i=>{const a=i*PI*2/7,zoom=this.mode==='approach'?3:1;
      const x=w/2+Math.sin(a+this.yaw*.16)*w*.27*(this.mode==='orbit'?1:0),y=h/2+Math.cos(a)*h*.28*(this.mode==='orbit'?1:0);
      const r=(Math.min(w,h)*.038+((i%3)*3)) *zoom * (this.mode==='orbit'?clamp(46/this.distance,.5,2):1);
      c.save();c.shadowColor='#b7f4fc';c.shadowBlur=30;const g=c.createRadialGradient(x-r*.42,y-r*.4,r*.02,x,y,r);const t=['#a8dfbe','#a1dced','#c6b5ee','#f7c2b0','#f7d794','#bec8ed','#9fb6d5'][i];g.addColorStop(0,'#f2fcff');g.addColorStop(.45,t);g.addColorStop(1,'#41677b');round(x,y,r,g);c.restore();
      c.save();c.beginPath();c.arc(x,y,r,0,2*PI);c.clip();for(let j=0;j<6;j++){const ca=j*2.399,x2=x+Math.sin(ca)*r*.7,y2=y+Math.cos(ca)*r*.55;round(x2,y2,r*(.07+(j%3)*.04),'#6b9c8d8a')}c.restore();
      this.fallbackPlanets.push({x,y,r,i});
      c.fillStyle='#1b4d3e';c.textAlign='center';c.font=`700 ${Math.max(12,Math.round(w*.013))}px system-ui`;c.fillText(WORLDS[i].name,x,y+r+26);
    });
    return;
  }
  const pal={forest:['#a1d0c8','#d8eee0','#7db99f','#5c9e82'],ocean:['#83c4df','#c9e9e3','#a8d8d5','#decf9d'],wind:['#b4b7e3','#e1dff0','#b9cba8','#9faf9d'],home:['#ddb2b8','#f5ded6','#d6c2a5','#abbf9c'],food:['#e1cc9b','#f9e7c9','#d6d6a2','#a9bd78'],sharing:['#b8c1e5','#e6e2f1','#c4dacd','#91bcac'],quiet:['#31456c','#60779b','#6a91a5','#668b91']}[this.world.id];
  const grad=c.createLinearGradient(0,0,0,h);grad.addColorStop(0,pal[0]);grad.addColorStop(.63,pal[1]);grad.addColorStop(1,pal[2]);c.fillStyle=grad;c.fillRect(0,0,w,h);
  // 멀리 있는 능선은 캐릭터 위치와 함께 천천히 이동합니다.
  for(let layer=0;layer<3;layer++){
   const par=layer*.17,level=h*(.56+layer*.055),size=h*(.045+.012*layer),offset=this.avatar.x*(.002+layer*.003);
   c.fillStyle=[pal[1],pal[2],pal[3]][layer];c.globalAlpha=.55+layer*.14;c.beginPath();c.moveTo(0,h);
   for(let px=0;px<=w+20;px+=16){let t=px/w*9+offset;c.lineTo(px,level+Math.sin(t*1.12+layer)*size*.35+Math.sin(t*2.12-layer)*size*.2)}
   c.lineTo(w,h);c.closePath();c.fill();c.globalAlpha=1;
  }
  const floor=c.createLinearGradient(0,h*.57,0,h);floor.addColorStop(0,pal[2]);floor.addColorStop(1,pal[3]);c.fillStyle=floor;c.fillRect(0,h*.59,w,h*.41);
  if(this.world.id==='quiet'){for(let n=0;n<45;n++){let x=hash(n,3,77)*w,y=hash(n,5,90)*h*.5;c.fillStyle='#e7f0fc';c.globalAlpha=.25+hash(n,6,20)*.65;c.fillRect(x,y,2,2)}c.globalAlpha=1}
  if(this.world.id==='ocean'){c.fillStyle='#7bbdc6';c.globalAlpha=.24;c.fillRect(0,h*.66,w,h*.13);c.globalAlpha=1}
  // 떨어져 있는 초록지구별: 인증 횟수가 쌓일수록 색감이 맑아집니다.
  const bgx=w*.76,bgy=h*.25,br=Math.min(w,h)*.045;const g=c.createRadialGradient(bgx-br/3,bgy-br/3,4,bgx,bgy,br);g.addColorStop(0,'#f4ffec');g.addColorStop(.4,this.heal>30?'#87deab':'#83b4b4');g.addColorStop(1,'#5b8cad');c.save();c.shadowBlur=26;c.shadowColor='#92d9e8';round(bgx,bgy,br,g);c.restore();
  c.save();c.fillStyle='#'+this.world.land.toString(16).padStart(6,'0');c.fillRect(0,h*.58,w,h*.42);c.restore();
  const scale=Math.max(18,Math.min(w,h)*.027),angle=this.yaw,ca=Math.cos(angle),sa=Math.sin(angle),me=this.avatar;
  const render=o=>{const dx=o.pos[0]-me.x,dz=o.pos[2]-me.z,ax=dx*ca-dz*sa,depth=dx*sa+dz*ca;return {...o,sx:w*.5+ax*scale,sy:h*.61+depth*scale*.40-o.pos[1]*scale,depth}};
  const visible=this.objects.filter(o=>o.shape!=='terrain'&&o.shape!=='horizon'&&o.shape!=='water'&&!o.shadow&&(o.rabbitOffset||Math.hypot(o.pos[0]-me.x,o.pos[2]-me.z)<65)).map(render).sort((a,b)=>b.depth-a.depth);
  for(const o of visible){if(o.distantEarth)continue;const r=Math.max(1,o.size[0]*scale*.5),sy=o.sy,sx=o.sx;const color='#'+((o.useVC&&o.color===0xffffff)?0xcfc6b8:o.color).toString(16).padStart(6,'0');if(o.shape==='sphere'||o.shape==='blob'||o.shape==='pear'||o.shape==='limb'){
      c.save();c.shadowBlur=o.rabbitOffset?2:5;c.shadowColor='#27504e70';const gr=c.createRadialGradient(sx-r*.4,sy-r*.42,1,sx,sy,r*1.2);gr.addColorStop(0,'#fdfbf3');gr.addColorStop(.16,color);gr.addColorStop(1,color);c.fillStyle=gr;c.beginPath();c.ellipse(sx,sy,Math.max(2,o.size[0]*scale*.55),Math.max(2,o.size[1]*scale*.55),0,0,PI*2);c.fill();c.restore()
    }else if(o.shape==='cup'){
      c.fillStyle=color;c.beginPath();const hw=Math.max(1,o.size[0]*scale*.5),hh=Math.max(1,o.size[1]*scale*.5);c.moveTo(sx-hw,sy-hh);c.lineTo(sx+hw,sy-hh);c.lineTo(sx+hw*.62,sy+hh);c.lineTo(sx-hw*.62,sy+hh);c.closePath();c.fill()
    }else if(o.shape==='cone'||o.shape==='fir'||o.shape==='gem'||o.shape==='roof'){
      c.fillStyle=color;c.beginPath();c.moveTo(sx,sy-o.size[1]*scale*.5);c.lineTo(sx-o.size[0]*scale*.38,sy+o.size[1]*scale*.45);c.lineTo(sx+o.size[0]*scale*.38,sy+o.size[1]*scale*.45);c.closePath();c.fill()
    }else{c.fillStyle=color;c.fillRect(sx-o.size[0]*scale*.42,sy-o.size[1]*scale*.5,Math.max(1,o.size[0]*scale*.84),Math.max(1,o.size[1]*scale))}}
  c.fillStyle='#ffffffad';c.font=`600 ${Math.max(12,Math.round(w*.012))}px system-ui`;c.textAlign='left';c.fillText('가볍게 걷다가 마음에 드는 장소에 머물러 보세요',Math.max(15,w*.03),h*.93);
 }
 loop(){const fn=t=>{if(this.suspended)return;let dt=Math.min(.05,Math.max(.002,((t||0)-(this.last||t))/1000));this.last=t;this.update(dt);this.render();this.frame=requestAnimationFrame(fn)};this.frame=requestAnimationFrame(fn)}
 destroy(){cancelAnimationFrame(this.frame);this.suspended=true;this.clearChunks()}
}
