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


/* ── 1.7.0(2027-01-02): 별마다 큰 3D 상점 건물 ────────────────────────────────
   착륙 지점 오른쪽 앞(내 집 푯말 반대편)에 별 테마 색의 아기자기한 상점을 세웁니다.
   몸통(벽·지붕·줄무늬 차양·간판·문·화분)과 빛(따뜻한 쇼윈도·전구·간판 아이콘)을
   각각 mergeParts 메쉬 하나로 합쳐 그리기 횟수를 2번으로 아낍니다. */
const SHOP_THEMES={
 forest:{wall:0xf4eedb,roof:0x4f9b78,trim:0x8d6b54,accent:0x7bc98f,awningA:0x5aa87c,awningB:0xfff6e3,glow:0xffe7a6,door:0x7d5b45,pot:0xc98d66,leaf:0x79c48f,icon:0x86d59b},
 ocean:{wall:0xfaf1e2,roof:0x4a9ec4,trim:0x7d8e9a,accent:0xef9bb0,awningA:0x5cb8da,awningB:0xfff8ea,glow:0xffe8b0,door:0x7e6c60,pot:0xe2b48f,leaf:0x87cdd6,icon:0xef9bb0},
 wind:{wall:0xf7f3fb,roof:0x9a89c8,trim:0x8c82a0,accent:0xc9b9ef,awningA:0xb9a6e3,awningB:0xffffff,glow:0xfff1c4,door:0x7e6f96,pot:0xc7a8c9,leaf:0x9fce9f,icon:0xd6c6f5},
 home:{wall:0xfbf0e2,roof:0xd98476,trim:0x9a705d,accent:0xf4b39a,awningA:0xe89a84,awningB:0xfff4e4,glow:0xffe1a3,door:0x8d614e,pot:0xc88e6d,leaf:0x95c49a,icon:0xffc09a},
 food:{wall:0xfbf3db,roof:0xd79a4c,trim:0x97734b,accent:0xf4c75f,awningA:0xe8b354,awningB:0xfff7e6,glow:0xffe6a8,door:0x83603f,pot:0xb98860,leaf:0x9cc474,icon:0xf2c04f},
 sharing:{wall:0xf7f2f9,roof:0x8d86c8,trim:0x7d7f99,accent:0xd7a9e8,awningA:0xa79de0,awningB:0xfff8ff,glow:0xffe9b8,door:0x74678b,pot:0xcfa7c8,leaf:0x95c8b5,icon:0xd9a9e8},
 quiet:{wall:0xe9eef8,roof:0x435a88,trim:0x5d6c8a,accent:0xf6d77a,awningA:0x526a9e,awningB:0xf3f1ff,glow:0xffedb5,door:0x5b617c,pot:0x8f9cc0,leaf:0x89b5c9,icon:0xf6d77a}
};
/* 1.7.1(#88086): 별 반경·이동 범위를 약 22% 아담하게 — 걸을 때마다 명소·상점·쓰레기가 꽉 차게.
   2.0(2027-01-02 · #88411 사용자 지시 "다시 늘려 ㅋㅋㅋ 쓰레기 줍게!!!!"): 40 → 65m 로 시원하게 다시 확대.
   단, #88391 원칙 — 모든 쓰레기는 PLANET_WALK_RADIUS - TRASH_WALK_MARGIN(3m) 안쪽에만 놓아 100% 걸어가서 줍습니다. */
export const PLANET_SIZE=1.0;
export const PLANET_WALK_RADIUS=65;
/* 2.0(#88456 "도시 정비를 해야지... 뭐가 너무 많다"): 광장 정비(Plaza Spacing).
   · 중앙 광장 r < 9m 는 뻥 뚫린 오픈 플라자 — 나무·바위·가로등·집 같은 산재 소품을 놓지 않습니다.
   · 큰 3D 상점 정면(상점 x ±3m, z -1.5..+4m)에는 어떤 나무·벤치·가로등·표지판도 놓지 않습니다.
   · 구도는 중앙(토끼) ↔ 오른쪽(상점+NPC) ↔ 왼쪽(별 전용 활동 1개)의 시원한 대칭. */
export const PLAZA_CLEAR_RADIUS=9;
export const PLAZA_SHOP_CLEAR=Object.freeze({x:3,zBack:1.5,zFront:4});
export function inPlazaClearance(x,z){
 if(Math.hypot(x,z)<PLAZA_CLEAR_RADIUS)return true;
 if(Math.abs(x-PLANET_SHOPS.x)<=PLAZA_SHOP_CLEAR.x&&z>=PLANET_SHOPS.z-PLAZA_SHOP_CLEAR.zBack&&z<=PLANET_SHOPS.z+PLAZA_SHOP_CLEAR.zFront)return true;
 return false;
}
/* 2.2(2027-01-02 사용자 지시 "상점옆에 뭐가 많아 삭제해"): 상점 정면·양옆·뒷편 여유 공간을 완전히 비웁니다.
   상점 중심에서 좌우 7.5m · 뒤 7m · 앞 7m 박스 — 나무·덤불·바위·풀숲·버섯·들꽃 같은 산재 소품을 놓지 않습니다.
   2.0 의 좁은 PLAZA_SHOP_CLEAR 는 그대로 두고, 2.2 부터 이 더 넓은 박스를 함께 씁니다(디딤돌 길만 예외). */
export const SHOP_CLEAR=Object.freeze({halfX:7.5,back:7,front:7});
export function inShopClearance(x,z){
 const dx=Math.abs(x-PLANET_SHOPS.x),dz=z-PLANET_SHOPS.z;
 return dx<=SHOP_CLEAR.halfX&&dz>=-SHOP_CLEAR.back&&dz<=SHOP_CLEAR.front;
}
/* 2.0(#88337/#88368 "야. 시장 없애. 별특색에 맞게만해"): 학교·전통시장·횡단보도 같은 공통 동네 명소를 모두 없애고,
   별마다 테마에 딱 맞는 고유 1탭 활동 1개만 상점 반대편 왼쪽(-6.5, 1.5)에 깔끔하게 둡니다
   (하루 1회 · 완료 시 🗑️ 쓰레기 재고 +3 · 별방울 +1 · 칭찬 토스트). */
const ACTIVITY_AT=Object.freeze({x:-6.5,z:1.5});
export const STAR_ACTIVITIES=Object.freeze({
 forest:{id:'forest',world:'forest',emoji:'🪵',name:'장작 줍기',verb:'장작 줍기',praise:'장작을 주웠어요! 숲이 더 아늑해졌어요 🌲',...ACTIVITY_AT},
 ocean:{id:'ocean',world:'ocean',emoji:'🎣',name:'낚시하기',verb:'낚시하기',praise:'물고기를 낚았어요! 오늘의 바다가 반짝여요 🌊',...ACTIVITY_AT},
 wind:{id:'wind',world:'wind',emoji:'🪁',name:'바람개비 돌리기',verb:'바람개비 돌리기',praise:'바람개비를 힘껏 돌렸어요! 바람이 솔솔 불어와요 ☁️',...ACTIVITY_AT},
 home:{id:'home',world:'home',emoji:'💼',name:'아르바이트하기',verb:'아르바이트하기',praise:'아르바이트를 마쳤어요! 뿌듯한 하루예요 🏠',...ACTIVITY_AT},
 food:{id:'food',world:'food',emoji:'🧺',name:'과일 따기',verb:'과일 따기',praise:'잘 익은 과일을 땄어요! 바구니가 알록달록해졌어요 🍎',...ACTIVITY_AT},
 sharing:{id:'sharing',world:'sharing',emoji:'💌',name:'나눔 우체통 정리',verb:'나눔 우체통 정리',praise:'우체통을 가지런히 정리했어요! 마음이 전해질 거예요 🌷',...ACTIVITY_AT},
 quiet:{id:'quiet',world:'quiet',emoji:'🔭',name:'별자리 관측하기',verb:'별자리 관측하기',praise:'밤하늘 별자리를 관측했어요! 별이 더 반짝여요 ✨',...ACTIVITY_AT},
});
/* 2.0(#88337 · IMG_6214·IMG_6215): 각 별 큰 상점 입구 앞 귀여운 동물 점원 NPC + 감성 대화창.
   머리 위 작은 이름표가 붙고, NPC 나 상점을 누르면 따뜻한 말풍선 대화 → [🛍️ 구경할래요] 로 상점을 엽니다. */
export const SHOP_NPCS=Object.freeze({
 forest:{world:'forest',name:'도토리',species:'다람쥐',emoji:'🐿️',greeting:'어서 와! 도토리 숲에 새 가구 들어왔어, 먼저 구경해 볼래?'},
 ocean:{world:'ocean',name:'물결이',species:'수달',emoji:'🦦',greeting:'안녕! 물결이 상점에 반짝이는 바다 소품이 새로 왔어. 같이 구경해 볼래?'},
 wind:{world:'wind',name:'솜이',species:'구름양',emoji:'🐑',greeting:'솜솜~ 바람솜별에 젤리처럼 포근한 구름 가구가 들어왔어!'},
 home:{world:'home',name:'달님',species:'고양이',emoji:'🐱',greeting:'야옹~ 달님 상점에 포근한 새 가구가 들어왔어. 한번 들어와 볼래?'},
 food:{world:'food',name:'꿀단지',species:'곰',emoji:'🐻',greeting:'안녕! 꿀단지 상점에 달콤한 가구가 가득해. 같이 구경해 볼래?'},
 sharing:{world:'sharing',name:'콩이',species:'시바',emoji:'🐶',greeting:'멍! 콩이 상점에 마음 따뜻해지는 소품이 새로 들어왔어. 구경할래?'},
 quiet:{world:'quiet',name:'별지기',species:'부엉이',emoji:'🦉',greeting:'부엉! 별지기 상점에 밤하늘을 담은 가구가 왔어. 살펴 볼래?'},
});
/* 2.2(2027-01-02 사용자 지시 "npc캐릭터들이랑 인사하게 만들고"): 초록숨별 숲속 친구 NPC 2명.
   상점 점원 도토리와 달리 상점을 열지 않고, 다가가거나(d < 5.5m) 직접 탭하면 고개를 돌리며 통통 뛰고
   머리 위 인사 말풍선("안녕!", "오늘도 좋은 하루야!", "쓰레기 같이 줍자!" …)과 짧은 대화창이 뜹니다.
   · 버찌(여우) — 왼쪽 장작터(-6.5, 1.5) 옆 숲길 입구
   · 부엉(부엉이) — 오른쪽 쉼터 벤치(6.9, 7.5) 옆 숲길 */
export const FOREST_NPCS=Object.freeze([
 {id:'fox',world:'forest',name:'버찌',species:'여우',emoji:'🦊',x:-9.8,z:3.6,face:.7,
  greeting:'안녕! 나는 숲속 여우 버찌야. 오늘도 좋은 하루야!',
  lines:['안녕! 오늘도 좋은 하루야!','장작 주우러 왔어? 같이 힘내자!','쓰레기 같이 줍자! 숲이 더 깨끗해져 🌲','숲길 산책하기 딱 좋은 날이야~'],
  /* 2.5: [같이 걸을게] 로 같이 산책하는 동안 가끔 띄우는 한 줄 */
  follow:['같이 걷자! 깡충깡충~','발맞춰 숲길 산책 중이야 🌿','토끼 뒤를 쫄랑쫄랑 따라가는 중~']},
 {id:'owl',world:'forest',name:'부엉',species:'부엉이',emoji:'🦉',x:9.4,z:10.4,face:-.6,
  greeting:'부엉! 안녕, 나는 숲을 지키는 부엉이야.',
  lines:['안녕! 오늘도 좋은 하루야!','쉼터 벤치에서 한숨 돌리고 가~','쓰레기 같이 줍자! 반짝반짝 숲으로 만들자 ✨','밤이 오면 숲 위로 별이 정말 예뻐.'],
  /* 2.5: [같이 걸을게] 로 같이 산책하는 동안 가끔 띄우는 한 줄 */
  follow:['부엉! 같이 천천히 걸어 보자.','부엉부엉! 발맞춰 걷는 중이야.','내 자리로 돌아가기 전까지는 같이 있을게!']}
]);
export const FOREST_NPC_NEAR_RADIUS=5.5;
/* ── 2.5(2027-01-03 사용자 지시 "쓰레기 버리는 빌런도 만들어줘"): 😈 쓰레기 버리는 빌런 너구리 '휙휙' ────────────
   · 초록숨별 광장 외곽(r 12~34m)을 슬금슬금 돌아다니다 18~28초마다 멈춰 말풍선("헤헤~ 몰래 휙!")을 띄우고
     그 자리에 재활용 쓰레기 1개를 톡 떨어뜨린 뒤 도망갑니다(동시에 최대 12개까지만).
   · 빌런을 탭하면 깜짝 놀라 통통 뛰며 "앗! 딱 걸렸어! 다시는 안 버릴게!" — 보유 쓰레기(bag.trashStock) +1.
     같은 요령으로 계속 파밍하지 못하게 20초 쿨타임(쿨타임 중엔 "히히~ 또 잡을 순 없지! 😜").
   · 서버 point 는 절대 건드리지 않습니다 — 보너스 재료는 이 기기의 bag.trashStock 뿐입니다. */
export const VILLAIN_NPC=Object.freeze({
 id:'raccoon',world:'forest',name:'휙휙',species:'너구리',emoji:'😈',
 ringMin:12,ringMax:34,wanderSpeed:1.7,fleeSpeed:4.5,
 tossMinMs:18000,tossMaxMs:28000,firstTossMinMs:6000,firstTossMaxMs:10000,
 windupMs:900,fleeMs:2600,catchCooldownMs:20000,maxLitter:12,spawn:Object.freeze({x:-15.5,z:6.5}),
 lineToss:'헤헤~ 몰래 휙!',lineCaught:'앗! 딱 걸렸어! 다시는 안 버릴게!',lineWait:'히히~ 또 잡을 순 없지! 😜',
 litterIds:Object.freeze(['cola_can','pet_bottle','paper_cup','snack_bag','plastic_bag','glass_bottle'])
});
/* 다음 투기까지 18~28초(ms) */
export function villainTossIntervalMs(rand=Math.random){const D=VILLAIN_NPC;return D.tossMinMs+Math.max(0,Math.min(1,rand()))*(D.tossMaxMs-D.tossMinMs)}
/* 착륙 뒤 첫 투기까지 6~10초(ms) — 너무 늦지 않게 한 번은 보여 줍니다 */
export function villainFirstTossMs(rand=Math.random){const D=VILLAIN_NPC;return D.firstTossMinMs+Math.max(0,Math.min(1,rand()))*(D.firstTossMaxMs-D.firstTossMinMs)}
/* 광장 외곽(r 12~34m)에서 상점 여유 공간·(선택) 피할 자리를 피한, 슬금슬금 돌아다닐 자리 하나.
   from 을 주면 그 자리에서 링을 따라 앞뒤 ±60° 안쪽으로만 고릅니다(광장 한가운데를 가로지르지 않게). */
export function villainPickSpot(rand=Math.random,avoid=null,minAvoid=0,from=null){
 const D=VILLAIN_NPC;
 const base=from?Math.atan2(from.x,from.z):null;
 for(let k=0;k<32;k++){
  const a=base==null?rand()*Math.PI*2:base+(rand()-.5)*2.1;
  const rr=D.ringMin+(D.ringMax-D.ringMin)*Math.max(0,Math.min(1,rand()));
  const x=Math.round(Math.sin(a)*rr*10)/10,z=Math.round(Math.cos(a)*rr*10)/10,r=Math.hypot(x,z);
  if(r<D.ringMin||r>D.ringMax)continue;
  if(inShopClearance(x,z))continue;
  if(avoid&&minAvoid>0&&Math.hypot(x-avoid.x,z-avoid.z)<minAvoid)continue;
  return {x,z};
 }
 return from?{x:from.x,z:from.z}:{x:D.spawn.x,z:D.spawn.z};
}
export const PLANET_SHOPS=Object.freeze({x:4.4,z:0.2,stationZ:2.1});
function planetShopBodyGeo(t){
 const r=rboxGeo(),rf=roofGeo(),sph=uvSphere(12,16),cyl=latheGeo(PROFILE.cylinder,16),bl=blobGeo(77,10,14);
 const C=(h)=>rgb(h),p=[];
 /* 기단·벽·나무 하단 몰딩·모서리 기둥 */
 p.push({g:r,p:[0,.3,0],s:[5.0,.6,3.8],c:C(t.trim)});
 p.push({g:r,p:[0,.68,0],s:[4.7,.2,3.5],c:C(t.wall)});
 p.push({g:r,p:[0,2.1,0],s:[4.5,3.05,3.3],c:C(t.wall)});
 p.push({g:r,p:[0,.9,1.68],s:[4.4,.55,.14],c:C(t.trim)});
 for(const x of [-2.2,2.2])p.push({g:r,p:[x,2.1,1.62],s:[.22,3.0,.22],c:C(t.trim)});
 /* 둥근 지붕·지붕 마루·굴뚝 */
 p.push({g:rf,p:[0,4.15,0],s:[5.4,1.5,4.15],c:C(t.roof)});
 p.push({g:r,p:[0,4.93,0],s:[.55,.2,3.35],c:C(t.roof)});
 p.push({g:r,p:[1.5,4.95,-.7],s:[.55,1.0,.55],c:C(t.trim)});
 p.push({g:r,p:[1.5,5.47,-.7],s:[.72,.14,.72],c:C(t.roof)});
 /* 간판 판대·간판 바탕 */
 p.push({g:r,p:[0,3.17,1.84],s:[2.65,.74,.14],c:C(t.trim)});
 p.push({g:r,p:[0,3.17,1.93],s:[2.3,.46,.08],c:C(0xfff9ec)});
 /* 줄무늬 차양 7칸 + 둥근 물결 끝 */
 for(let k=0;k<7;k++){
  const x=-1.92+k*.64,ac=k%2?t.awningB:t.awningA;
  p.push({g:r,p:[x,2.78,2.22],s:[.65,.13,1.28],rx:.16,c:C(ac)});
  p.push({g:bl,p:[x,2.57,2.78],s:[.31,.17,.22],c:C(ac)});
 }
 /* 큰 쇼윈도 틀·창살·선반 */
 for(const x of [-1.35,1.35]){
  p.push({g:r,p:[x,1.92,1.68],s:[1.45,1.36,.12],c:C(t.trim)});
  p.push({g:r,p:[x,1.92,1.775],s:[.08,1.16,.04],c:C(t.trim)});
  p.push({g:r,p:[x,1.92,1.78],s:[1.18,.08,.04],c:C(t.trim)});
  p.push({g:r,p:[x,1.18,1.82],s:[1.6,.12,.34],c:C(t.trim)});
 }
 /* 둥근 아치 문·문판·계단 */
 p.push({g:r,p:[0,1.25,1.68],s:[1.15,1.78,.16],c:C(t.door)});
 p.push({g:sph,p:[0,2.12,1.68],s:[1.15,.62,.16],c:C(t.door)});
 p.push({g:r,p:[0,1.05,1.78],s:[.78,1.35,.06],c:C(0xb08a6e)});
 p.push({g:r,p:[0,.42,2.02],s:[1.5,.18,.55],c:C(t.trim)});
 /* 문 양옆 화분과 잎·꽃 */
 for(const x of [-2.15,2.15]){
  p.push({g:cyl,p:[x,.78,1.85],s:[.66,.6,.66],c:C(t.pot)});
  p.push({g:cyl,p:[x,1.1,1.85],s:[.78,.14,.78],c:C(t.trim)});
  p.push({g:bl,p:[x,1.45,1.85],s:[.43,.46,.43],c:C(t.leaf)});
  p.push({g:bl,p:[x-.12,1.62,1.85],s:[.3,.32,.3],c:C(t.leaf)});
  p.push({g:sph,p:[x+.1,1.72,1.92],s:[.16,.16,.16],c:C(t.accent)});
 }
 return mergeParts(p);
}
function planetShopGlowGeo(t){
 const r=rboxGeo(),sph=uvSphere(12,16),p=[];
 /* 따뜻한 쇼윈도 유리 두 장 + 문 유리 */
 for(const x of [-1.35,1.35])p.push({g:r,p:[x,1.92,1.72],s:[1.2,1.14,.06],c:rgb(t.glow)});
 p.push({g:r,p:[0,1.58,1.82],s:[.46,.5,.05],c:rgb(t.glow)});
 /* 처마 밑 전구 8개 */
 for(let k=0;k<8;k++){const x=-1.9+k*.543;p.push({g:sph,p:[x,3.02,1.99],s:[.11,.11,.11],c:rgb(k%2?0xfff3c9:t.glow)});}
 /* 간판 아이콘 — 가운데 큰 점 + 양옆 작은 점 */
 p.push({g:sph,p:[0,3.18,1.99],s:[.22,.22,.12],c:rgb(t.icon)});
 for(const x of [-.55,.55])p.push({g:sph,p:[x,3.18,1.99],s:[.11,.11,.1],c:rgb(t.accent)});
 return mergeParts(p);
}
/* ── 1.6.2(2027-01-02): 초록숨별 바닥 퀄리티 — 잔디 뭉치·들꽃 군락·돌길·꽃가루 ──────────────
   한 메쉬에 여러 조각을 합쳐(mergeParts) 한 구역에 한두 번의 그리기로 끝나게 해 모바일에서도 가볍습니다. */
function tuftGeo(){
 /* 잔디 뭉치: 잎사귀 일곱 개가 살짝씩 다른 방향으로 휘어 자라는 모양 (반지름 ~.4, 높이 ~.7) */
 const blade=latheGeo([[1,-.5],[.85,-.2],[.5,.2],[.08,.5]],5);
 const parts=[];
 for(let k=0;k<7;k++){
  const a=k*.9+.3,r=.07+.06*(k%3),h=.52+.2*(k%3),tilt=.24+.12*(k%2);
  parts.push({g:blade,p:[Math.cos(a)*r,h*.42,Math.sin(a)*r],s:[.075,h,.075],ry:a,rx:tilt*Math.cos(a),rz:tilt*Math.sin(a),c:[.52+.07*(k%3),.86+.06*(k%3),.42+.05*(k%2)]});
 }
 return mergeParts(parts);
}
function wildflowerGeo(){
 /* 작은 들꽃 군락: 꽃 다섯 송이(노랑·하양·분홍·보라)가 잔디 사이에 흩어져 핀 모양 (반지름 ~.5, 높이 ~.5) */
 const stem=latheGeo(PROFILE.cylinder,5),bl=blobGeo(50,8,10);
 const cols=[[1.35,1.12,.5],[1.18,1.14,1.2],[1.4,.78,1.0],[.88,.74,1.4],[1.3,1.06,.5]];
 const parts=[];
 for(let k=0;k<5;k++){
  const a=k*1.257+.4,r=.09+k*.08,h=.28+.12*(k%3);
  parts.push({g:stem,p:[Math.cos(a)*r,h*.5,Math.sin(a)*r],s:[.014,h,.014],c:[.42,.78,.4]});
  parts.push({g:bl,p:[Math.cos(a)*r,h+.03,Math.sin(a)*r],s:[.125,.055,.125],c:cols[k%5]});
  parts.push({g:bl,p:[Math.cos(a)*r,h+.075,Math.sin(a)*r],s:[.05,.042,.05],c:[1.3,1.12,.5]});
 }
 return mergeParts(parts);
}
/* 1.6.2: 초록숨별 착륙 지점 주변에 촘촘히 깔리는 잔디·들꽃 한 묶음(한 메쉬 = 한 번 그리기).
   돌길·벤치·푯말을 피해 r 3~11 둘레에 잔디 26뭉치 + 들꽃 9군락을 합칩니다(결정적 배치, 캐시). */
let FOREST_MEADOW=null;
function forestMeadowData(){
 if(FOREST_MEADOW)return FOREST_MEADOW;
 const tuft=tuftGeo(),flower=wildflowerGeo(),parts=[];
 const ok=(x,z)=>Math.hypot(x,z-7)>2.5&&Math.hypot(x-4,z-4)>1.5&&Math.hypot(x+6,z-8)>1.8&&Math.hypot(x-4.4,z-.2)>5.2&&!inShopClearance(x,z);
 for(let k=0;k<34;k++){
  const a=k*2.39996+.5,r=3.0+((k*37)%100)/100*8.0;const x=Math.cos(a)*r,z=7+Math.sin(a)*r*.92;
  if(!ok(x,z))continue;const y=landscapeHeight(x,z,'forest')-.02,s=.75+.4*((k*13%10)/10);
  parts.push({g:tuft,p:[x,y,z],s:[s,s,s],ry:k*1.7,c:[1,1,1]});
 }
 for(let k=0;k<12;k++){
  const a=k*1.7+.9,r=2.7+((k*53)%100)/100*8.4;const x=Math.cos(a)*r,z=7+Math.sin(a)*r*.95;
  if(!ok(x,z))continue;const y=landscapeHeight(x,z,'forest')-.02,s=.8+.4*((k*29%10)/10);
  parts.push({g:flower,p:[x,y,z],s:[s,s,s],ry:k*2.1,c:[1,1,1]});
 }
 FOREST_MEADOW=mergeParts(parts);return FOREST_MEADOW;
}
/* ── 2.2(2027-01-02 사용자 지시 "초록숨별 숲속처럼해"): 외곽 다층 숲 ───────────────────────────
   r 16~62m 테두리에 큰 전나무(외곽 성벽 숲)·중간 전나무·둥근 잎나무·작은 어린 나무를 층층이 두고,
   그 사이사이에 쓰러진 통나무·버섯·고사리·이끼 바위·들꽃을 리듬감 있게 놓습니다.
   수백 개를 낱개로 그리면 느려지므로 종류별로 mergeParts 한 메시 4개(전나무/둥근나무/나무줄기·통나무/숲속 디테일)로 굽습니다.
   중앙 광장(r<9)·상점 여유 공간(inShopClearance)·미션 기둥·NPC·벤치·장작터 자리는 비웁니다. */
export const FOREST_RING=Object.freeze({min:16,max:62});
/* ── 2.5(2027-01-03 사용자 지시 "나무 작게해 캐릭터가 안보임"): 나무 스케일 0.55~0.68배 · 광장 근처 더 아담·듬성듬성 ──────────
   전나무·둥근나무·통나무를 바깥 0.62배 · 중간 0.58배 · 안쪽 0.55배로 줄이고, 중앙 광장 가까이(r<22m)는 한 번 더(×0.85)
   줄이고 나무의 30%를 솎아 냅니다. 숲 소품(버섯·고사리·이끼바위·들꽃)과 4메시 mergeParts 성능 최적화는 그대로입니다. */
export const TREE_SCALE_25=Object.freeze({outer:0.62,mid:0.58,inner:0.55,plaza:0.85});
export const TREE_INNER_RADIUS_25=22;
export const TREE_INNER_THIN_25=0.30;
/* 2.5: 별의 끝자락(딱 끊기는 지형 경계) 제거 — 걸을 수 있는 별 너머 먼 들판이 지평선 안개 속으로 이어집니다. */
export const FAR_GROUND=Object.freeze({inner:56,outer:430,seg:120,rings:Object.freeze([56,64,72,80,90,100,112,126,142,160,180,205,235,270,310,360,430])});
export const FAR_GROUND_SINK=0.14;
export const LAND_FOG_DENSITY=0.0062;
let FOREST_RING_PLAN=null;
function ringRand(i,salt){return hash(i*13.7+salt*3.1,i*7.3-salt*1.7,5)}
export function forestRingPlan(){
 if(FOREST_RING_PLAN)return FOREST_RING_PLAN;
 const out=[];
 const fm=MISSIONS.filter(m=>m.planet==='forest');
 const keep=[[9.8,8.2],[-7.3,7.9],[2.4,8.8],[1.7,9.2],[15.5,-11],[17.2,-11],[PLANET_SHOPS.x,PLANET_SHOPS.z]];
 fm.forEach((m,i)=>{const r=17+(i%3)*10+(i>5?12:0),a=i*2.399+1.2;keep.push([Math.sin(a)*r,Math.cos(a)*r])});
 const spot=STAR_ACTIVITIES.forest;if(spot)keep.push([spot.x,spot.z]);
 for(const n of FOREST_NPCS)keep.push([n.x,n.z]);
 const room=(x,z,pad)=>{for(const [kx,kz] of keep)if(Math.hypot(x-kx,z-kz)<pad)return false;return true};
 const add=(kind,slot,r0,r1,count,s0,s1,salt,pad,sc=1)=>{
  for(let k=0;k<count;k++){
   const kk=k*11+slot*197;
   const rr=r0+(r1-r0)*Math.pow(ringRand(kk,salt),.72),a=k*2.39996+slot*.77+(ringRand(kk,salt+1)-.5)*.7;
   const x=Math.round(Math.sin(a)*rr*100)/100,z=Math.round(Math.cos(a)*rr*100)/100,r=Math.hypot(x,z);
   if(r<FOREST_RING.min||r>FOREST_RING.max)continue;
   if(inPlazaClearance(x,z)||inShopClearance(x,z)||!room(x,z,pad))continue;
   /* 2.5: 나무(전나무·둥근나무·통나무)가 토끼·NPC·쓰레기·길을 가리지 않게 0.55~0.68배로 줄입니다.
      중앙 광장 가까이(r<22m)는 한 번 더 아담하게(×0.85) 줄이고 나무의 30%를 듬성듬성 솎아 냅니다. */
   const big=kind==='fir'||kind==='round'||kind==='log';
   if(big&&r<TREE_INNER_RADIUS_25&&ringRand(kk+9,salt+4)<TREE_INNER_THIN_25)continue;
   let s=Math.round((s0+(s1-s0)*ringRand(kk+3,salt+2))*sc*100)/100;
   if(big&&r<TREE_INNER_RADIUS_25)s=Math.round(s*TREE_SCALE_25.plaza*100)/100;
   const rot=Math.round(ringRand(kk+5,salt+3)*6283)/1000;
   out.push({kind,x,z,y:Math.round(landscapeHeight(x,z,'forest')*100)/100,s,rot});
  }
 };
 add('fir',0,47,61.5,78,1.9,3.2,11,3.0,TREE_SCALE_25.outer);
 add('fir',1,30,46,58,1.3,2.4,12,2.8,TREE_SCALE_25.mid);
 add('round',2,28,45,36,1.1,1.9,13,2.8,TREE_SCALE_25.outer);
 add('fir',3,17.5,30,30,0.85,1.6,14,2.6,TREE_SCALE_25.inner);
 add('round',4,17.5,30,28,0.85,1.5,15,2.6,TREE_SCALE_25.inner);
 add('log',5,18,44,18,0.9,1.5,16,2.3,TREE_SCALE_25.outer);
 add('mushroom',6,16.5,36,40,0.8,1.35,17,1.8);
 add('fern',7,16.5,46,54,0.85,1.5,18,1.8);
 add('moss',8,16.5,50,34,0.9,1.8,19,2.0);
 add('flower',9,16.5,34,46,0.8,1.3,20,1.8);
 FOREST_RING_PLAN=out;return out;
}
/* 저해상도 숲 왕관(전나무 3층·둥근 잎나무 3덩이) — 낱개 나무(수천 정점) 대신 가볍게 굽습니다. */
function ringFirGeo(){
 const t=latheGeo([[.52,-.5],[1,-.3],[.86,.02],[.52,.34],[.04,.5]],8);
 return mergeParts([{g:t,p:[0,-.05,0],s:[1,.55,1],c:[1,1,1]},{g:t,p:[0,.15,0],s:[.78,.45,.78],c:[1.14,1.18,1.1]},{g:t,p:[0,.32,0],s:[.52,.34,.52],c:[1.28,1.3,1.22]}]);
}
function ringTrunkGeo(){return latheGeo([[1.28,-.5],[.95,-.28],[.78,.08],[.64,.34],[.45,.5]],6)}
function ringCanopyGeo(seed){
 const b=(s)=>blobGeo(s,6,8);
 return mergeParts([{g:b(seed),p:[0,0,0],s:[1,.9,.96],c:[1,1,1]},{g:b(seed+1),p:[-.56,-.12,.1],s:[.62,.54,.6],c:[.86,.94,.86]},{g:b(seed+2),p:[.52,.04,-.14],s:[.58,.52,.56],c:[1.06,1.1,.96]}]);
}
let FOREST_RING_BUILD=null;
export function forestRingBuild(){
 if(FOREST_RING_BUILD)return FOREST_RING_BUILD;
 const plan=forestRingPlan();
 const firParts=[],roundParts=[],woodParts=[],detailParts=[];
 const lowFir=ringFirGeo(),trunk=ringTrunkGeo(),canopyA=ringCanopyGeo(11),canopyB=ringCanopyGeo(23),canopyC=ringCanopyGeo(37);
 const cyl=latheGeo(PROFILE.cylinder,8),dome=latheGeo(PROFILE.dome,8),sph=blobGeo(9,4,6),bl=blobGeo(5,5,7);
 const firCols=[0x3d886b,0x468f72,0x4f9b79,0x5aa885],roundCols=[0x6bbb7e,0x7cc787,0x5aa87c,0x8cc985],trunkCols=[0x8a6a50,0x7c5d46,0x94725a];
 const mossCols=[0x7fb07a,0x6aa36d,0x8bbb83],fernCols=[0x4f9b6b,0x63ad78,0x74b884];
 const rkOf=(x,z)=>((Math.round((x*3.7+z*1.3)*10)%100)+100)%100;
 for(const it of plan){
  const {kind,x,z,y,s,rot}=it,rk=rkOf(x,z);
  if(kind==='fir'){
   const col=firCols[(rk+Math.round(s*10))%firCols.length];
   woodParts.push({g:trunk,p:[x,y+.95*s,z],s:[.3*s,1.9*s,.3*s],ry:rot,c:rgb(trunkCols[rk%trunkCols.length])});
   firParts.push({g:lowFir,p:[x,y+2.55*s,z],s:[1.32*s,3.5*s,1.32*s],ry:rot,c:rgb(col)});
  }else if(kind==='round'){
   const cg=[canopyA,canopyB,canopyC][rk%3],col=roundCols[rk%roundCols.length];
   woodParts.push({g:trunk,p:[x,y+.85*s,z],s:[.24*s,1.7*s,.24*s],ry:rot,c:rgb(trunkCols[rk%trunkCols.length])});
   roundParts.push({g:cg,p:[x,y+2.25*s,z],s:[1.15*s,1.05*s,1.1*s],ry:rot,c:rgb(col)});
  }else if(kind==='log'){
   woodParts.push({g:cyl,p:[x,y+.34*s,z],s:[.38*s,2.1*s,.38*s],ry:rot,rz:Math.PI/2,c:rgb(0x7a5a44)});
   woodParts.push({g:bl,p:[x,y+.62*s,z],s:[.5*s,.16*s,.42*s],ry:rot,c:rgb(mossCols[rk%3])});
   woodParts.push({g:cyl,p:[x+.55*s*Math.cos(rot),y+.74*s,z-.55*s*Math.sin(rot)],s:[.1*s,.42*s,.1*s],rz:-.5,c:rgb(0x6f523e)});
  }else if(kind==='mushroom'){
   const capC=[0xe2645a,0xef9b52,0xf2c56a,0xd9574d][rk%4];
   detailParts.push({g:cyl,p:[x,y+.18*s,z],s:[.1*s,.36*s,.1*s],c:rgb(0xf4e7d0)});
   detailParts.push({g:dome,p:[x,y+.42*s,z],s:[.42*s,.34*s,.42*s],c:rgb(capC)});
   detailParts.push({g:sph,p:[x+.14*s,y+.56*s,z+.1*s],s:[.07*s,.05*s,.07*s],c:rgb(0xfff8ea)});
   detailParts.push({g:sph,p:[x-.12*s,y+.54*s,z-.08*s],s:[.055*s,.04*s,.055*s],c:rgb(0xfff8ea)});
  }else if(kind==='fern'){
   const fc=fernCols[rk%3];
   for(let k=0;k<4;k++){const a=rot+k*1.571+.4;detailParts.push({g:bl,p:[x+Math.cos(a)*.24*s,y+.3*s,z+Math.sin(a)*.24*s],s:[.5*s,.12*s,.2*s],ry:-a+Math.PI/2,rz:.35,c:rgb(fc)});}
   detailParts.push({g:bl,p:[x,y+.42*s,z],s:[.22*s,.34*s,.22*s],c:rgb(fernCols[(rk+1)%3])});
  }else if(kind==='moss'){
   detailParts.push({g:bl,p:[x,y+.34*s,z],s:[.86*s,.56*s,.76*s],ry:rot,c:rgb(0x9aa79a)});
   detailParts.push({g:bl,p:[x-.12*s,y+.62*s,z+.06*s],s:[.58*s,.22*s,.5*s],ry:rot,c:rgb(mossCols[rk%3])});
  }else if(kind==='flower'){
   const fcols=[0xffd1d9,0xfff3c4,0xd9c4f0,0xffffff,0xffc9a8];
   detailParts.push({g:cyl,p:[x,y+.18*s,z],s:[.03*s,.36*s,.03*s],c:rgb(0x6da777)});
   detailParts.push({g:bl,p:[x,y+.4*s,z],s:[.2*s,.1*s,.2*s],c:rgb(fcols[rk%5])});
   detailParts.push({g:sph,p:[x,y+.43*s,z],s:[.06*s,.05*s,.06*s],c:rgb(0xffe27a)});
  }
 }
 FOREST_RING_BUILD={fir:mergeParts(firParts),round:mergeParts(roundParts),wood:mergeParts(woodParts),detail:mergeParts(detailParts)};
 return FOREST_RING_BUILD;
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
/* 2.5: 선택한 가구 아래에 까는 포근한 선택 링(평평한 고리, 바깥 반지름 1) */
function ringGeo(seg=44,inner=.8){
 const v=[],n=[],id=[];
 for(let i=0;i<=seg;i++){const a=i/seg*Math.PI*2,ca=Math.cos(a),sa=Math.sin(a);
  v.push(ca*inner,0,sa*inner);n.push(0,1,0);
  v.push(ca,0,sa);n.push(0,1,0);
 }
 for(let i=0;i<seg;i++){const a=i*2,b=a+1,c=a+2,d=a+3;id.push(a,c,b,b,c,d)}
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
/* ── 2.5: 먼 들판(farGround) — 별의 끝자락 너머로 이어지는 완만한 지형 한 메시 ─────────────────────
   걸어 다니는 지형 청크(48m)가 끝나는 곳(딱 끊기는 경계)을 없앱니다. 안쪽 56m → 바깥 430m까지
   청크와 같은 landscapeHeight·terrainColorAt 로 칠하고 0.14m 아래에 깔아, 겹치는 곳에서는 청크 지형이
   앞에 보이고 청크가 끝나는 곳에서는 이 들판이 이어집니다. 먼 곳은 안개(fog)가 하늘·능선 색으로 녹입니다. */
export function farGroundGeo(w){
 const rings=FAR_GROUND.rings,seg=FAR_GROUND.seg,v=[],n=[],c=[],id=[];
 for(let q=0;q<rings.length;q++){
  const R=rings[q];
  for(let i=0;i<=seg;i++){
   const a=i/seg*Math.PI*2,x=Math.sin(a)*R,z=Math.cos(a)*R;
   const y=landscapeHeight(x,z,w.id)-FAR_GROUND_SINK;
   v.push(x,y,z);
   const e=2.4,hx=(landscapeHeight(x+e,z,w.id)-landscapeHeight(x-e,z,w.id))/(2*e),hz=(landscapeHeight(x,z+e,w.id)-landscapeHeight(x,z-e,w.id))/(2*e);
   const nn=norm([-hx,1,-hz]);n.push(nn[0],nn[1],nn[2]);
   const col=terrainColorAt(x,z,y,w,1-nn[1]);c.push(col[0],col[1],col[2]);
  }
 }
 for(let q=0;q<rings.length-1;q++)for(let i=0;i<seg;i++){const a=q*(seg+1)+i,b=a+seg+1;id.push(a,b,a+1,b,b+1,a+1)}
 return {v,n,c,id};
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
 /* 1.6.2(2027-01-02): 초록숨별 — 따뜻한 햇살(golden sun)·옆뒤에서 비스듬히 드는 빛(림라이트)·풀빛이 한결 맑게 */
 pal:{top:0x5aa8cf,bot:0xe2f2dd,fog:0xd3ecdc,hill:0x4a8774,tA:0xa3d486,tB:0x609f75,tC:0x9c8a5e,tRock:0x8c968e,sun:0xffe6b4,sunDir:[-.52,.72,.46],skyAmb:[.58,.64,.58],gndAmb:[.30,.35,.24],stars:0,sunAmt:1.05}},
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
import {trashForChunk,trashType,TRASH_MAGNET,magnetDuration,magnetPoint,trashSpriteCanvas,TRASH_SPRITE_SIZE,TRASH_WALK_MARGIN} from './trash.js?v=11';
/* 1.6.2(2027-01-02): 레어·한정 기능성 5종 — 착용한 옷의 실제 효과(이동 속도·부유·자석·바구니·잔상·아우라·줍기 이펙트)를 옷장 한 곳에서 읽습니다. */
import {lookEffects} from './wardrobe.js?v=6';
/* 2026-12-28 — 2027-01-02(1.6.0)에는 일곱 별을 모두 열었지만,
   2.0(2027-01-02 · #88488 사용자 결정 "초록숨별만 일단 오픈하고 다른 별들은 잠궈 / 초록숨별 우선 정비하자")으로
   지금은 초록숨별(forest)만 열고 나머지 6개 별은 '🚧 준비 중 · 곧 열려요'로 잠급니다.
   별 데이터·상점/활동 테이블(worlds, SHOP_THEMES, SHOP_NPCS, STAR_ACTIVITIES, DECOR)은 그대로 두어
   나중에 한 별씩 순서대로 열 수 있습니다. */
const OPEN_WORLD_IDS=Object.freeze(['forest']);
export const WORLD_LOCK_TEXT='🚧 준비 중 · 곧 열려요';
const openWorldIndices=()=>OPEN_WORLD_IDS.map(id=>WORLDS.findIndex(w=>w.id===id)).filter(i=>i>=0);
const isWorldOpen=i=>OPEN_WORLD_IDS.includes(WORLDS[i]?.id);
export {WORLDS,OPEN_WORLD_IDS};
/* ── 2.3(2027-01-02 사용자 지시 "시간에 따라서 새벽- 아침- 오후- 밤으로 배경을 해") ─────────
   기기 로컬 시각(new Date().getHours())으로 4단계 시간대를 정해 하늘·안개·햇살·별·등불을 바꿉니다.
   · 새벽 05~07: 부드러운 분홍·살구빛 여명 하늘 + 은은한 안개 + 낮은 아침 햇살
   · 아침 08~12: 맑고 산뜻한 연하늘
   · 오후 13~18: 황금빛 따뜻한 오후 햇살(16~18시는 살짝 노을빛)
   · 밤 19~04: 포근한 남색·보랏빛 밤하늘 + 달빛 + 안개 어둡게 + 등불이 은은하게 돋보임
   나무·토끼가 너무 까맣지 않도록 밤에도 skyAmb/gndAmb 최소 밝기를 지키고, 밤에만 별·달빛을 켭니다. */
export function timeOfDayPhase(hour){
  const h=((Number(hour)%24)+24)%24;
  if(h>=5&&h<8)return 'dawn';
  if(h>=8&&h<13)return 'morning';
  if(h>=13&&h<19)return 'afternoon';
  return 'night';
}
const TOD_MIN_SKY=[.34,.37,.50];     /* 밤에도 나무·토끼가 보일 최소 하늘빛(헤미스피어) */
const TOD_MIN_GND=[.20,.21,.30];     /* 밤 최소 땅빛 */
function todBlendArr(a,b,t){return a.map((v,i)=>Math.max(0,Math.min(1,v*(1-t)+b[i]*t)))}
function todMaxArr(a,b){return a.map((v,i)=>Math.max(v,b[i]))}
export function skyPaletteForHour(hour,worldId='forest'){
  const h=((Number(hour)%24)+24)%24;
  const w=WORLDS.find(x=>x.id===worldId)||WORLDS[0], pal=w.pal;
  const phase=timeOfDayPhase(h);
  let top,bot,fog,sun,sunDir,skyAmb,gndAmb,stars,sunAmt,fogMul,lamp,moon;
  if(phase==='dawn'){
    top=colorMix(pal.top,0xf4b6c8,.68); bot=colorMix(pal.bot,0xffe2c4,.72); fog=colorMix(pal.fog,0xf9d8d2,.66);
    sun=colorMix(pal.sun,0xffcf9e,.55); sunDir=[pal.sunDir[0],Math.max(.18,pal.sunDir[1]*.48),pal.sunDir[2]];
    skyAmb=todMaxArr(todBlendArr(pal.skyAmb,[.68,.55,.55],.55),[.46,.40,.42]);
    gndAmb=todMaxArr(todBlendArr(pal.gndAmb,[.34,.29,.27],.5),[.26,.22,.20]);
    stars=.18; sunAmt=.92; fogMul=1.18; lamp=.9; moon=0;
  }else if(phase==='morning'){
    top=colorMix(pal.top,0x9ed4f0,.42); bot=colorMix(pal.bot,0xf2faf2,.35); fog=colorMix(pal.fog,0xe4f4ef,.25);
    sun=pal.sun; sunDir=pal.sunDir.slice();
    skyAmb=todMaxArr(pal.skyAmb,[.46,.52,.56]); gndAmb=todMaxArr(pal.gndAmb,[.26,.28,.24]);
    stars=0; sunAmt=1.08; fogMul=1; lamp=.35; moon=0;
  }else if(phase==='afternoon'){
    const late=Math.floor(h)>=16;
    top=colorMix(pal.top,late?0xf09a72:0xf6ce96,late?.5:.36); bot=colorMix(pal.bot,late?0xffd3a8:0xffedc4,late?.62:.5); fog=colorMix(pal.fog,late?0xf7c8a8:0xf5e2c0,.5);
    sun=late?0xffbf8a:0xffdc9c; sunDir=[pal.sunDir[0],Math.max(.22,pal.sunDir[1]*(late?.62:.82)),pal.sunDir[2]];
    skyAmb=todBlendArr(todMaxArr(pal.skyAmb,[.50,.50,.52]),[.62,.52,.42],late?.35:.22);
    gndAmb=todBlendArr(todMaxArr(pal.gndAmb,[.30,.28,.24]),[.36,.30,.24],late?.4:.25);
    stars=late?.12:0; sunAmt=late?1.02:1.08; fogMul=1.08; lamp=late?.65:.45; moon=0;
  }else{
    top=colorMix(pal.top,0x141a3d,.88); bot=colorMix(pal.bot,0x3a3768,.84); fog=colorMix(pal.fog,0x232b52,.85);
    sun=0xcdd8ff; sunDir=[pal.sunDir[0]*.6,Math.max(.66,pal.sunDir[1]),pal.sunDir[2]*.5-.1];
    skyAmb=todMaxArr(todBlendArr(pal.skyAmb,[.36,.40,.56],.65),TOD_MIN_SKY);
    gndAmb=todMaxArr(todBlendArr(pal.gndAmb,[.22,.22,.32],.6),TOD_MIN_GND);
    stars=1; sunAmt=.62; fogMul=1.3; lamp=1.35; moon=1;
  }
  return {phase,hour:h,worldId:w.id,top,bot,fog,sun,sunDir,skyAmb,gndAmb,stars,sunAmt,fogMul,lamp,moon};
}
/* ── 1.6.1(2027-01-02): 옷·미니 펫 부품 정의(순수 함수) ─────────────────────
   내 토끼(buildShoe·buildHat·buildCape·buildBag·setPet)와 다른 여행자 토끼(setVisitors)가
   같은 부품 정의를 함께 씁니다. 좌표는 내 토끼 기준(avatarPut 이전)이며,
   visitorLookSpecs·visitorPetSpecs 가 다른 여행자 토끼의 머리·몸 좌표로 옮겨 줍니다.
   사용자 지시(#87017) "내가 머리삔 사서 했는데 다른 사람은 내 토끼에 그게 안 보이나봄" — 다른 유저도 보이게. */
const p3=(shape,off,size,color,extra={})=>({shape,off,size,color,extra});
function shoeSpecs(id){
 const defs={
  'wear-sprout-sneakers':{c:0xcfe9c4,a:0xfdfbf5,b:0x6ea877,sole:0xf6f3e9,leaf:1},
  'wear-cloud-runners':{c:0xfbfaf5,a:0xa9c9ee,b:0xffffff,sole:0xd7e6f7,puff:1},
  'wear-starlight-sneakers':{c:0x3f5088,a:0xffe58a,b:0x2a3560,sole:0xf4edcf,star:1},
 }[id];
 if(!defs)return [];
 const out=[];
 for(const sx of [-1,1]){
  const x=sx*.24;
  out.push(p3('rbox',[x,.045,.15],[.29,.07,.48],defs.sole,{gloss:.3}));             /* 밑창 */
  out.push(p3('rbox',[x,.095,.15],[.275,.045,.46],defs.a,{gloss:.35}));             /* 중창 라인 */
  out.push(p3('sphere',[x,.17,.11],[.235,.15,.29],defs.c,{gloss:.35}));             /* 발등 */
  out.push(p3('sphere',[x,.135,.33],[.215,.115,.115],defs.b,{gloss:.4}));           /* 토캡(앞코) */
  out.push(p3('sphere',[x,.245,0],[.19,.115,.16],defs.b,{gloss:.3}));               /* 발목 칼라 */
  out.push(p3('sphere',[x,.255,.14],[.135,.075,.125],defs.c,{gloss:.3}));           /* 텅 */
  out.push(p3('rbox',[x,.305,.115],[.15,.028,.04],0xffffff,{gloss:.4,rot:[.38,0]}));/* 끈 1 */
  out.push(p3('rbox',[x,.285,.195],[.15,.028,.04],0xffffff,{gloss:.4,rot:[.38,0]}));/* 끈 2 */
  out.push(p3('rbox',[x,.26,-.155],[.095,.15,.055],defs.a,{gloss:.3}));             /* 뒤꿈치 탭 */
  if(defs.leaf){                                                                    /* 새싹 잎사귀 포인트 */
   out.push(p3('sphere',[x+sx*.11,.32,.02],[.055,.03,.11],0x7fc47f,{gloss:.25,rot:[-.35,sx*.5]}));
   out.push(p3('sphere',[x+sx*.07,.37,.05],[.04,.025,.08],0x9fd89a,{gloss:.25,rot:[-.5,sx*.25]}));
  }
  if(defs.puff){                                                                    /* 솜구름 날개 포인트 */
   out.push(p3('sphere',[x+sx*.11,.25,-.06],[.10,.07,.14],0xffffff,{gloss:.15,emis:.14}));
   out.push(p3('sphere',[x+sx*.17,.31,-.08],[.075,.055,.10],0xf2f8ff,{gloss:.15,emis:.12}));
   out.push(p3('sphere',[x+sx*.10,.33,-.02],[.06,.045,.08],0xffffff,{gloss:.1,emis:.1}));
  }
  if(defs.star){                                                                    /* 별빛 포인트 */
   out.push(p3('sphere',[x+sx*.12,.30,.04],[.055,.045,.09],0xffe58a,{gloss:.5,emis:.6}));
   out.push(p3('sphere',[x,.34,.02],[.05,.04,.05],0xfff2b0,{gloss:.6,emis:.8}));
   out.push(p3('sphere',[x,.12,.37],[.05,.035,.05],0xfff2b0,{gloss:.6,emis:.5}));
  }
 }
 return out;
}
/* 뾰족한 다섯 봉우리 입체 크라운 + 루비·사파이어·진주 보석 + 은은한 아우라/림광 (1.6.2 리메이크)
   'moon' = 달빛 왕관(은빛·달빛), 'star' = 별빛 왕관(황금 + 루비·사파이어·진주). */
function crownSpecs(style){
 const S=({
  moon:{band:0xd9e3f8,bandHi:0xf2f6ff,peak:0xe6edff,gemA:0xf6f9ff,gemB:0x7fa8ea,gemC:0xbdd2fb,aura:0xbcd2ff,auraA:.13},
  star:{band:0xf2c352,bandHi:0xffe694,peak:0xf8d15c,gemA:0xe8324c,gemB:0x3c7fe8,gemC:0xfff7e8,aura:0xffd766,auraA:.16},
 })[style]||null;
 if(!S)return [];
 const out=[];
 /* 뒤편 아우라(반투명 빛무리) — 통과 그리기(pass 1)로 부드럽게 겹칩니다 */
 out.push(p3('sphere',[0,2.46,.0],[.96,.56,.96],S.aura,{shadow:true,alpha:S.auraA,gloss:0,aura:1}));
 out.push(p3('sphere',[0,2.22,.0],[.74,.42,.74],S.aura,{shadow:true,alpha:S.auraA*.8,gloss:0,aura:1}));
 /* 머리 둘레 밴드(입체 두께) + 위아래 금테 */
 out.push(p3('cylinder',[0,2.14,.02],[.50,.16,.50],S.band,{gloss:.78,shine:85,emis:.22}));
 out.push(p3('cylinder',[0,2.232,.02],[.525,.045,.525],S.bandHi,{gloss:.85,shine:95,emis:.32}));
 out.push(p3('cylinder',[0,2.052,.02],[.515,.035,.515],S.bandHi,{gloss:.85,shine:95,emis:.28}));
 /* 뾰족한 다섯 봉우리 — 정면 1 · 좌우 앞 2 · 좌우 뒤 2 */
 const peaks=[{a:0,gem:'A'},{a:72,gem:'B'},{a:-72,gem:'B'},{a:144,gem:'C'},{a:-144,gem:'C'}];
 for(const pk of peaks){
  const a=pk.a*Math.PI/180,px=Math.sin(a)*.42,pz=.02+Math.cos(a)*.42;
  out.push(p3('cone',[px,2.44,pz],[.145,.38,.145],S.peak,{gloss:.72,shine:75,emis:.22}));
  out.push(p3('sphere',[px,2.648,pz],[.078,.088,.078],S['gem'+pk.gem],{gloss:.95,shine:100,emis:.5}));
  out.push(p3('sphere',[px,2.50,pz+(pk.gem==='A'?.13:.10)],[.042,.048,.042],S.bandHi,{gloss:.85,shine:90,emis:.3}));
 }
 /* 밴드 위 보석 — 정면 루비 · 좌우 사파이어 · 옆면 진주 */
 out.push(p3('sphere',[0,2.14,.545],[.072,.076,.05],S.gemA,{gloss:.95,shine:100,emis:.55}));
 out.push(p3('sphere',[-.30,2.14,.44],[.052,.056,.042],S.gemB,{gloss:.95,shine:100,emis:.45}));
 out.push(p3('sphere',[.30,2.14,.44],[.052,.056,.042],S.gemB,{gloss:.95,shine:100,emis:.45}));
 out.push(p3('sphere',[-.45,2.14,.22],[.042,.046,.042],S.gemC,{gloss:.9,shine:100,emis:.4}));
 out.push(p3('sphere',[.45,2.14,.22],[.042,.046,.042],S.gemC,{gloss:.9,shine:100,emis:.4}));
 /* 왕관 둘레에 떠 있는 반짝이 파티클 */
 const sparks=[[-.54,2.54,.28],[.58,2.46,.20],[-.36,2.74,-.18],[.42,2.68,-.22],[0,2.86,.06],[-.64,2.28,-.08],[.64,2.22,-.12]];
 sparks.forEach((s,i)=>out.push(p3('sphere',[s[0],s[1],s[2]],[.038+.012*(i%3),.038+.012*(i%3),.038],i%3===1?S.gemB:0xfff2b0,{gloss:.8,shine:90,emis:.85,sparkle:1,sparklePhase:i*1.1})));
 return out;
}
function hatSpecs(id){
 if(id==='wear-daisy-pin'){
  /* 데이지 머리핀 — 여섯 꽃잎 + 꽃술 + 초록 리본 매듭 (입체감 있게) */
  const out=[],cx=-.42,cy=2.12,cz=.30;
  for(let k=0;k<6;k++){const a=k*Math.PI/3;out.push(p3('sphere',[cx+Math.cos(a)*.085,cy+.02+Math.sin(a)*.02,cz+Math.sin(a)*.085],[.06,.035,.06],0xfffdf7,{gloss:.35,rot:[-.2,0]}));}
  out.push(p3('sphere',[cx,cy+.05,cz],[.052,.046,.05],0xffd45e,{gloss:.65,emis:.4}));
  out.push(p3('sphere',[cx+.03,cy-.11,cz+.01],[.10,.05,.04],0x8fd3a0,{gloss:.3,rot:[0,.35]}));
  out.push(p3('sphere',[cx-.03,cy-.11,cz+.01],[.10,.05,.04],0x9ddcae,{gloss:.3,rot:[0,-.35]}));
  out.push(p3('sphere',[cx,cy-.11,cz+.035],[.036,.036,.03],0x6fb982,{gloss:.45}));
  return out;
 }
 if(id==='wear-mushroom-hat')return [
  p3('cylinder',[0,1.93,.02],[.40,.07,.40],0xf3ddc6,{gloss:.2}),              /* 아가미 */
  p3('sphere',[0,2.01,.02],[.64,.085,.64],0xfbf1e4,{gloss:.28}),              /* 챙 */
  p3('dome',[0,2.13,.02],[.65,.52,.65],0xe0584f,{gloss:.42,shine:60}),        /* 빨간 갓 */
  p3('sphere',[-.28,2.25,.34],[.11,.075,.11],0xfff6ea,{gloss:.25}),           /* 점박이 */
  p3('sphere',[.30,2.23,.28],[.12,.08,.12],0xfff6ea,{gloss:.25}),
  p3('sphere',[.03,2.36,-.24],[.11,.075,.11],0xfff6ea,{gloss:.25}),
  p3('sphere',[-.42,2.15,-.04],[.085,.06,.085],0xfff6ea,{gloss:.25}),
  p3('sphere',[.46,2.13,.02],[.075,.055,.075],0xfff6ea,{gloss:.25}),
  p3('sphere',[-.44,2.11,.22],[.065,.045,.065],0xfff6ea,{gloss:.25}),
  p3('sphere',[.34,2.03,.42],[.09,.035,.05],0x7fc47f,{gloss:.3,rot:[0,.45]}),  /* 잎 장식 */
 ];
 if(id==='wear-moon-crown')return crownSpecs('moon');
 if(id==='wear-starlight-crown')return crownSpecs('star');
 return [];
}
function capeSpecs(id){
 if(id==='wear-cloud-wings'){
  /* 구름 날개 — 좌우로 활짝 편 솜구름 날개(부드럽게 퍼덕임) + 무지개빛 반짝이 */
  const out=[];
  for(const sx of [-1,1]){
   out.push(p3('sphere',[sx*.30,1.20,-.24],[.26,.20,.16],0xfafcff,{gloss:.25,emis:.3,wingSide:sx,wingK:.35,swayPhase:sx*.6}));
   out.push(p3('sphere',[sx*.55,1.30,-.28],[.30,.24,.17],0xffffff,{gloss:.25,emis:.34,wingSide:sx,wingK:.7,swayPhase:sx*.6}));
   out.push(p3('sphere',[sx*.86,1.25,-.30],[.30,.27,.16],0xf8fbff,{gloss:.25,emis:.36,wingSide:sx,wingK:1,swayPhase:sx*.6}));
   out.push(p3('sphere',[sx*1.10,1.10,-.28],[.22,.22,.14],0xffffff,{gloss:.2,emis:.32,wingSide:sx,wingK:1.2,swayPhase:sx*.6}));
   out.push(p3('sphere',[sx*.50,.98,-.32],[.22,.20,.15],0xeaf3ff,{gloss:.25,emis:.18,wingSide:sx,wingK:.9,swayPhase:sx*.6}));
   out.push(p3('sphere',[sx*.78,.92,-.32],[.18,.17,.13],0xf7fbff,{gloss:.25,emis:.2,wingSide:sx,wingK:1.15,swayPhase:sx*.6}));
  }
  out.push(p3('sphere',[0,1.22,-.28],[.24,.22,.17],0xffffff,{gloss:.25,emis:.2}));
  out.push(p3('sphere',[0,1.38,-.20],[.18,.10,.13],0xf2f8ff,{gloss:.3,emis:.25}));
  out.push(p3('sphere',[-.42,1.54,-.30],[.045,.045,.04],0xbfe3ff,{gloss:.8,emis:.85,sparkle:1,sparklePhase:.4}));
  out.push(p3('sphere',[.44,1.50,-.30],[.04,.04,.04],0xffe3f2,{gloss:.8,emis:.85,sparkle:1,sparklePhase:1.9}));
  out.push(p3('sphere',[.10,1.60,-.32],[.035,.035,.035],0xfff3b8,{gloss:.8,emis:.85,sparkle:1,sparklePhase:3.1}));
  return out;
 }
 const defs={
  'wear-moss-cape':{c:0xa9c9a0,d:0x8fb888,t:0xd7e8c8,gold:0xd9c37a},
  'wear-forest-cape':{c:0x3f7f5f,d:0x2f6a4e,t:0x8fc9a8,gold:0xe6c86a,leaf:1},
  'wear-aurora-cape':{c:0x8f86dd,d:0x6a67c4,t:0x8fe0c8,gold:0xffe3a0,aurora:1,emis:.14},
  'wear-lightning-cape':{c:0x2e3c96,d:0x1f2a72,t:0xffd75e,gold:0xffd75e,bolt:1,emis:.08},
 }[id];
 if(!defs)return [];
 /* 넓은 천 망토 — 어깨 카울 + 등 천(윗단·아래로 펼쳐지는 아랫단) + 옆으로 흘러내리는 천 + 금색 버클·단추 세 개 */
 const out=[
  p3('sphere',[0,1.26,-.08],[.68,.24,.46],defs.c,{gloss:.22,emis:defs.emis||0}),
  p3('sphere',[0,1.36,-.02],[.56,.15,.40],defs.t,{gloss:.25}),
  p3('rbox',[0,1.00,-.38],[.94,.66,.15],defs.c,{gloss:.2,emis:defs.emis||0,sway:.35,swayPhase:0}),
  p3('rbox',[0,.56,-.49],[1.14,.46,.17],defs.d,{gloss:.2,emis:defs.emis||0,sway:.8,swayPhase:.5}),
  p3('rbox',[0,.33,-.53],[1.22,.12,.15],defs.t,{gloss:.25,sway:1,swayPhase:.9}),
  p3('sphere',[-.49,.94,-.30],[.15,.44,.15],defs.c,{gloss:.2,sway:.6,swayPhase:1.3}),
  p3('sphere',[.49,.94,-.30],[.15,.44,.15],defs.c,{gloss:.2,sway:.6,swayPhase:1.3}),
  p3('sphere',[0,1.30,.30],[.09,.09,.05],defs.gold,{gloss:.85,shine:90,emis:.35}),
  p3('sphere',[-.07,1.30,.28],[.05,.05,.035],defs.gold,{gloss:.8,shine:80,emis:.3}),
  p3('sphere',[.07,1.30,.28],[.05,.05,.035],defs.gold,{gloss:.8,shine:80,emis:.3}),
  p3('sphere',[0,1.08,-.465],[.055,.055,.04],defs.gold,{gloss:.85,shine:90,emis:.4,sway:.35}),
  p3('sphere',[0,.90,-.485],[.055,.055,.04],defs.gold,{gloss:.85,shine:90,emis:.4,sway:.55}),
  p3('sphere',[0,.72,-.505],[.055,.055,.04],defs.gold,{gloss:.85,shine:90,emis:.4,sway:.75}),
 ];
 if(defs.leaf)out.push(p3('sphere',[-.46,1.12,-.38],[.10,.055,.13],0x8fc9a0,{gloss:.25,rot:[-.3,.4],sway:.4}),p3('sphere',[.46,1.12,-.38],[.10,.055,.13],0x8fc9a0,{gloss:.25,rot:[-.3,-.4],sway:.4}));
 if(defs.aurora)out.push(p3('sphere',[-.36,1.02,-.47],[.13,.11,.05],0xf2a8c8,{gloss:.35,emis:.4,sway:.5}),p3('sphere',[.36,1.02,-.47],[.13,.11,.05],0x9fe3c8,{gloss:.35,emis:.4,sway:.5}),p3('sphere',[0,.70,-.52],[.10,.10,.04],0xc9b3ff,{gloss:.35,emis:.4,sway:.7}));
 if(defs.bolt){
  /* 금빛 번개 줄기 + 하늘빛 번개 + 반짝이 */
  out.push(p3('rbox',[.16,.96,-.47],[.10,.34,.04],defs.gold,{gloss:.8,emis:.75,rot:[0,.30],sway:.4}));
  out.push(p3('rbox',[.05,.80,-.50],[.24,.09,.04],defs.gold,{gloss:.8,emis:.75,rot:[0,-.45],sway:.55}));
  out.push(p3('rbox',[-.20,.76,-.47],[.10,.26,.04],0x8fd0ff,{gloss:.8,emis:.6,rot:[0,.35],sway:.55}));
  out.push(p3('sphere',[-.30,1.12,-.45],[.05,.05,.04],0xffe07a,{gloss:.8,emis:.8,sparkle:1,sparklePhase:.2,sway:.3}));
  out.push(p3('sphere',[.34,1.16,-.45],[.045,.045,.04],0x9fdcff,{gloss:.8,emis:.8,sparkle:1,sparklePhase:1.7,sway:.3}));
 }
 return out;
}
function bagSpecs(id){
 if(id==='wear-magnet-pack'){
  /* 자석 배낭 — 등에 메는 은회색 배낭 + 말굽 자석(빨강·파랑 극) + 반짝이 */
  const out=[
   p3('rbox',[0,.92,-.50],[.56,.62,.26],0x9aa7b8,{gloss:.45,shine:70}),
   p3('rbox',[0,1.17,-.51],[.58,.16,.28],0xb9c4d2,{gloss:.45,shine:70}),
   p3('rbox',[0,.80,-.64],[.34,.22,.08],0x7f8b9c,{gloss:.4,shine:60}),
   p3('rbox',[-.20,1.20,-.40],[.08,.26,.05],0x6f7a8a,{gloss:.3,rot:[.15,0]}),
   p3('rbox',[.20,1.20,-.40],[.08,.26,.05],0x6f7a8a,{gloss:.3,rot:[.15,0]}),
   p3('sphere',[-.19,.60,-.50],[.085,.06,.10],0x5f6a78,{gloss:.3}),
   p3('sphere',[.19,.60,-.50],[.085,.06,.10],0x5f6a78,{gloss:.3}),
   /* 말굽 자석: 위쪽 반원(은색) + 양 끝 극(빨강/파랑) */
   p3('sphere',[-.155,.95,-.675],[.05,.11,.042],0xd8403a,{gloss:.6,emis:.25}),
   p3('sphere',[.155,.95,-.675],[.05,.11,.042],0x3a66d8,{gloss:.6,emis:.25}),
   p3('sphere',[-.15,1.07,-.675],[.052,.06,.042],0xd9e0ea,{gloss:.85,shine:90,emis:.25}),
   p3('sphere',[.15,1.07,-.675],[.052,.06,.042],0xd9e0ea,{gloss:.85,shine:90,emis:.25}),
   p3('sphere',[0,1.13,-.675],[.06,.055,.042],0xd9e0ea,{gloss:.85,shine:90,emis:.25}),
   p3('sphere',[-.075,1.115,-.675],[.05,.05,.042],0xd9e0ea,{gloss:.85,shine:90,emis:.25}),
   p3('sphere',[.075,1.115,-.675],[.05,.05,.042],0xd9e0ea,{gloss:.85,shine:90,emis:.25}),
   p3('sphere',[0,1.06,-.71],[.045,.045,.035],0xffffff,{gloss:.8,emis:.85,sparkle:1,sparklePhase:.5}),
   p3('sphere',[-.28,1.24,-.62],[.038,.038,.03],0xbfe3ff,{gloss:.8,emis:.85,sparkle:1,sparklePhase:1.8}),
   p3('sphere',[.29,1.02,-.66],[.033,.033,.03],0xffe9a0,{gloss:.8,emis:.85,sparkle:1,sparklePhase:3.0}),
  ];
  return out;
 }
 if(id==='wear-golden-ecobag'){
  /* 황금 에코백 — 금실로 짠 넉넉한 토트백 + 금화 문양 + 잎 프린트 + 반짝이 */
  return [
   p3('rbox',[0,.86,-.52],[.60,.68,.12],0xf0c14b,{gloss:.55,shine:75,emis:.16}),
   p3('rbox',[0,1.21,-.52],[.62,.07,.13],0xffe08a,{gloss:.6,shine:80,emis:.26}),
   p3('rbox',[-.20,1.31,-.46],[.06,.24,.05],0xd9a93a,{gloss:.5,emis:.12}),
   p3('rbox',[.20,1.31,-.46],[.06,.24,.05],0xd9a93a,{gloss:.5,emis:.12}),
   p3('rbox',[0,1.44,-.46],[.34,.055,.05],0xe2b348,{gloss:.5,emis:.18}),
   p3('sphere',[0,.88,-.585],[.10,.10,.035],0xffe89a,{gloss:.85,shine:90,emis:.45}),
   p3('sphere',[0,.88,-.60],[.055,.055,.025],0xd9a93a,{gloss:.7,emit:0,emis:.2}),
   p3('sphere',[-.21,.68,-.585],[.06,.035,.02],0x7fc47f,{gloss:.3}),
   p3('sphere',[.21,.68,-.585],[.06,.035,.02],0x7fc47f,{gloss:.3,rot:[0,-.5]}),
   p3('sphere',[-.30,1.10,-.60],[.04,.04,.03],0xfff3b0,{gloss:.8,emis:.85,sparkle:1,sparklePhase:.3}),
   p3('sphere',[.31,.95,-.60],[.038,.038,.03],0xffffff,{gloss:.8,emis:.85,sparkle:1,sparklePhase:1.4}),
   p3('sphere',[.16,1.18,-.62],[.032,.032,.03],0xfff3b0,{gloss:.8,emis:.85,sparkle:1,sparklePhase:2.6}),
  ];
 }
 const defs={
  'wear-clover-pouch':{c:0xa6d3a0,f:0xcfe8c8,b:0x6f9f7a},
  'wear-star-backpack':{c:0x5a6aa8,f:0x8f9fdc,b:0xffe58a},
  'wear-rainbow-satchel':{c:0xf2b6c8,f:0xf7d8a8,b:0x9fd8c8,rainbow:1},
 }[id];
 if(!defs)return [];
 if(id==='wear-star-backpack'){
  /* 별가루 배낭 — 등에 메고, 별 모양 장식 + 별가루 반짝이 */
  return [
   p3('rbox',[0,.92,-.50],[.52,.58,.24],defs.c,{gloss:.35,shine:60}),
   p3('rbox',[0,1.14,-.51],[.54,.16,.26],defs.f,{gloss:.35}),
   p3('rbox',[0,.82,-.625],[.30,.20,.08],defs.c,{gloss:.3}),
   p3('rbox',[-.19,1.20,-.40],[.075,.26,.05],0x4a5a94,{gloss:.3,rot:[.15,0]}),
   p3('rbox',[.19,1.20,-.40],[.075,.26,.05],0x4a5a94,{gloss:.3,rot:[.15,0]}),
   p3('sphere',[0,1.09,-.65],[.065,.065,.045],defs.b,{gloss:.9,shine:90,emis:.55}),
   p3('sphere',[-.26,.72,-.60],[.04,.04,.035],0xfff3b0,{gloss:.85,emis:.85,sparkle:1,sparklePhase:.2}),
   p3('sphere',[.27,.98,-.63],[.036,.036,.03],0xffe9a0,{gloss:.85,emis:.85,sparkle:1,sparklePhase:1.5}),
   p3('sphere',[.12,1.24,-.62],[.032,.032,.03],0xffffff,{gloss:.85,emis:.85,sparkle:1,sparklePhase:2.7}),
  ];
 }
 const out=[
  p3('rbox',[.34,.90,.30],[.34,.32,.18],defs.c,{gloss:.25}),
  p3('rbox',[.34,1.02,.31],[.36,.10,.20],defs.f,{gloss:.25}),
  p3('sphere',[.34,.93,.40],[.05,.05,.03],defs.b,{gloss:.7,shine:70,emis:defs.rainbow?.3:.45}),
 ];
 if(id==='wear-clover-pouch'){
  /* 네잎클로버 잎 네 장 + 가슴을 가로지르는 얇은 끈 */
  for(const [dx,dy] of [[-.07,.06],[.07,.06],[-.07,-.06],[.07,-.06]])out.push(p3('sphere',[.34+dx,.93+dy,.405],[.055,.045,.025],0x7fc48a,{gloss:.35}));
  out.push(p3('sphere',[.34,.93,.43],[.03,.03,.02],0x4e9a62,{gloss:.4}));
  out.push(p3('rbox',[.10,1.18,.28],[.62,.055,.04],0x7fae8a,{gloss:.3,rot:[0,.62]}));
 }
 if(defs.rainbow){
  out.push(p3('sphere',[.34,.80,.40],[.10,.04,.03],0xa8c8f0,{gloss:.4,emis:.25}));
  out.push(p3('sphere',[.26,.86,.415],[.045,.045,.03],0xffb3c6,{gloss:.6,emis:.4}));
  out.push(p3('sphere',[.42,.86,.415],[.045,.045,.03],0xb8e6c8,{gloss:.6,emis:.4}));
  out.push(p3('sphere',[.34,.93,.43],[.045,.045,.03],0xc9b3ff,{gloss:.8,emis:.55,sparkle:1,sparklePhase:.8}));
 }
 return out;
}
export const KNOWN_PETS=Object.freeze(['pet-cloud-baby','pet-moss-cat','pet-pine-squirrel','pet-starlight-pup','pet-moon-whale','pet-rainbow-fox']);
/* 미니 펫 6종 부품 — 1.6.2 리메이크: 지느러미·꼬리·눈·물줄기/반짝이 디테일을 갖춘 입체 동물 조각.
   토끼(전체 높이 약 1.9m)보다 작은 0.7 안팎이며, update() 에서 부드럽게 둥실 부유합니다. */
export function petSpecs(id){
 const pet=String(id||'');
 if(!pet)return [];
 const out=[];
 const A=(shape,off,size,color,extra={})=>out.push(p3(shape,off,size,color,extra));
 const eye=(x,y,z,c=0x34303d)=>A('sphere',[x,y,z],[.024,.03,.02],c,{gloss:1,shine:80});
 const glint=(x,y,z)=>A('sphere',[x,y,z],[.008,.009,.007],0xffffff,{gloss:.5,emis:.9});
 const spark=(x,y,z,c=0xfff2b0,s=.03)=>A('sphere',[x,y,z],[s,s,s],c,{gloss:.8,shine:90,emis:.85});
 A('disc',[0,.045,0],[.26,.02,.24],0x0a1a14,{alpha:.26,shadow:true});
 if(pet==='pet-cloud-baby'){
  /* 아기 구름이 — 솜뭉치 다섯을 겹친 폭신한 구름 + 방울 반짝이 */
  A('sphere',[0,.34,0],[.23,.18,.23],0xfdfaf4,{gloss:.2,emis:.14});
  A('sphere',[-.16,.36,.03],[.15,.13,.15],0xffffff,{gloss:.2,emis:.12});
  A('sphere',[.16,.36,.03],[.15,.13,.15],0xffffff,{gloss:.2,emis:.12});
  A('sphere',[0,.47,.10],[.19,.16,.17],0xfdfbf6,{gloss:.2,emis:.12});
  A('sphere',[0,.58,.0],[.12,.10,.12],0xffffff,{gloss:.2,emis:.14});
  eye(-.07,.50,.262);eye(.07,.50,.262);glint(-.062,.508,.278);glint(.078,.508,.278);
  A('sphere',[-.105,.46,.235],[.04,.03,.025],0xf6c6d4,{gloss:.1});
  A('sphere',[.105,.46,.235],[.04,.03,.025],0xf6c6d4,{gloss:.1});
  A('sphere',[0,.455,.275],[.022,.016,.012],0xe9a8bc,{gloss:.3});
  spark(-.28,.48,-.02,0xbfe3ff,.03);spark(.29,.42,.06,0xffe3f2,.026);spark(.05,.70,.02,0xfff3b8,.03);
 }else if(pet==='pet-moss-cat'){
  /* 이끼 고양이 — 뾰족 귀·수염·말린 꼬리·앞발 */
  A('sphere',[0,.30,0],[.22,.19,.23],0x9cc79a,{gloss:.25});
  A('sphere',[0,.51,.11],[.20,.17,.17],0xa6cfa0,{gloss:.25});
  A('sphere',[-.11,.67,.10],[.065,.10,.05],0x7fae84,{gloss:.2});
  A('sphere',[.11,.67,.10],[.065,.10,.05],0x7fae84,{gloss:.2});
  A('sphere',[-.11,.67,.125],[.035,.055,.03],0xf2b8c6,{gloss:.15});
  A('sphere',[.11,.67,.125],[.035,.055,.03],0xf2b8c6,{gloss:.15});
  eye(-.075,.54,.268);eye(.075,.54,.268);glint(-.067,.548,.283);glint(.083,.548,.283);
  A('sphere',[0,.49,.285],[.025,.019,.015],0xe9a8bc,{gloss:.3});
  A('sphere',[-.09,.44,.27],[.04,.03,.025],0xf6c6d4,{gloss:.1});
  A('sphere',[.09,.44,.27],[.04,.03,.025],0xf6c6d4,{gloss:.1});
  A('rbox',[-.19,.50,.23],[.11,.014,.014],0xf6fbf2,{gloss:.2,rot:[0,.18]});
  A('rbox',[.19,.50,.23],[.11,.014,.014],0xf6fbf2,{gloss:.2,rot:[0,-.18]});
  A('sphere',[-.09,.17,.16],[.055,.045,.07],0xb6d8b0,{gloss:.25});
  A('sphere',[.09,.17,.16],[.055,.045,.07],0xb6d8b0,{gloss:.25});
  A('sphere',[.15,.34,-.20],[.06,.06,.10],0x86b78a,{gloss:.2});
  A('sphere',[.23,.44,-.23],[.05,.055,.08],0x8dbf92,{gloss:.2});
  A('sphere',[.24,.54,-.20],[.04,.045,.06],0x99c99d,{gloss:.2});
 }else if(pet==='pet-pine-squirrel'){
  /* 솔방울 다람쥐 — 부풀린 꼬리·꼭 안은 솔방울·앞니 */
  A('sphere',[0,.28,0],[.19,.18,.20],0xc8975f,{gloss:.2});
  A('sphere',[0,.46,.11],[.17,.15,.15],0xd3a46c,{gloss:.2});
  A('sphere',[-.09,.60,.08],[.05,.075,.04],0xa9784a,{gloss:.2});
  A('sphere',[.09,.60,.08],[.05,.075,.04],0xa9784a,{gloss:.2});
  eye(-.065,.49,.248);eye(.065,.49,.248);glint(-.058,.498,.262);glint(.072,.498,.262);
  A('sphere',[0,.445,.255],[.022,.017,.014],0x6b4f3a,{gloss:.3});
  A('sphere',[0,.28,.155],[.12,.12,.08],0xf1dcc0,{gloss:.15});
  A('cone',[0,.26,.205],[.065,.16,.065],0x8f6b46,{gloss:.2,rot:[.25,0]});
  A('sphere',[0,.35,.215],[.06,.045,.05],0xa57f55,{gloss:.2});
  A('sphere',[-.08,.14,.12],[.05,.04,.075],0xb98a55,{gloss:.2});
  A('sphere',[.08,.14,.12],[.05,.04,.075],0xb98a55,{gloss:.2});
  A('sphere',[0,.42,-.24],[.15,.19,.13],0xb5804a,{gloss:.2});
  A('sphere',[0,.60,-.28],[.12,.13,.11],0xc8955c,{gloss:.2});
  A('sphere',[0,.73,-.26],[.085,.085,.08],0xd9a870,{gloss:.2});
 }else if(pet==='pet-starlight-pup'){
  /* 별빛 강아지 — 축 처진 귀·별가루 꼬리·가슴 별 */
  A('sphere',[0,.30,0],[.20,.18,.22],0xf3e3c8,{gloss:.25});
  A('sphere',[0,.50,.12],[.18,.16,.16],0xf7ead2,{gloss:.25});
  A('sphere',[-.17,.48,.10],[.06,.12,.05],0xd9b98c,{gloss:.2,rot:[0,.28]});
  A('sphere',[.17,.48,.10],[.06,.12,.05],0xd9b98c,{gloss:.2,rot:[0,-.28]});
  eye(-.07,.53,.262);eye(.07,.53,.262);glint(-.062,.538,.276);glint(.078,.538,.276);
  A('sphere',[0,.455,.275],[.045,.035,.035],0xfff6ea,{gloss:.25});
  A('sphere',[0,.47,.305],[.022,.018,.014],0x5b4b41,{gloss:.4});
  A('sphere',[-.09,.44,.25],[.04,.03,.025],0xf6c6d4,{gloss:.1});
  A('sphere',[.09,.44,.25],[.04,.03,.025],0xf6c6d4,{gloss:.1});
  A('sphere',[-.08,.15,.14],[.05,.04,.075],0xe6d2b4,{gloss:.2});
  A('sphere',[.08,.15,.14],[.05,.04,.075],0xe6d2b4,{gloss:.2});
  A('sphere',[0,.42,-.24],[.06,.06,.10],0xe6d2b4,{gloss:.25});
  spark(0,.52,-.34,0xfff0b0,.045);
  spark(0,.34,.225,0xfff2b0,.035);
  spark(-.24,.62,.02,0xbfe3ff,.028);spark(.25,.60,.04,0xffe3f2,.026);
 }else if(pet==='pet-moon-whale'){
  /* 달빛 아기 고래 — 등·배·양옆 지느러미·꼬리지느러미·물줄기·반짝이 */
  A('sphere',[0,.40,0],[.26,.20,.34],0xa5bfe8,{gloss:.3});
  A('sphere',[0,.33,.05],[.22,.13,.29],0xe8f0ff,{gloss:.2});
  A('sphere',[0,.44,.22],[.19,.15,.18],0xb3cbf0,{gloss:.3});
  eye(-.16,.44,.24);eye(.16,.44,.24);glint(-.152,.448,.256);glint(.168,.448,.256);
  A('sphere',[-.10,.41,.33],[.035,.025,.02],0xf6c6d4,{gloss:.1});
  A('sphere',[.10,.41,.33],[.035,.025,.02],0xf6c6d4,{gloss:.1});
  A('sphere',[-.25,.34,.02],[.09,.05,.12],0x93b0e2,{gloss:.3,rot:[0,.45]});
  A('sphere',[.25,.34,.02],[.09,.05,.12],0x93b0e2,{gloss:.3,rot:[0,-.45]});
  A('sphere',[0,.40,-.34],[.14,.11,.15],0xa5bfe8,{gloss:.3});
  A('sphere',[-.11,.45,-.47],[.09,.045,.10],0x93b0e2,{gloss:.3,rot:[.35,.55]});
  A('sphere',[.11,.45,-.47],[.09,.045,.10],0x93b0e2,{gloss:.3,rot:[.35,-.55]});
  /* 분수 물줄기: 머리 위로 솟는 세 방울 + 옆으로 흩어지는 물방울 */
  A('sphere',[0,.64,.14],[.04,.055,.04],0xdfeeff,{gloss:.6,emis:.8});
  A('sphere',[-.05,.72,.14],[.03,.04,.03],0xdfeeff,{gloss:.6,emis:.8});
  A('sphere',[.05,.72,.14],[.03,.04,.03],0xdfeeff,{gloss:.6,emis:.8});
  A('sphere',[-.11,.69,.15],[.02,.027,.02],0xbfe3ff,{gloss:.6,emis:.75});
  A('sphere',[.11,.69,.15],[.02,.027,.02],0xbfe3ff,{gloss:.6,emis:.75});
  spark(-.31,.56,-.10,0xfff3b8,.03);spark(.30,.52,-.14,0xbfe3ff,.028);spark(0,.62,-.28,0xffffff,.026);
 }else if(pet==='pet-rainbow-fox'){
  /* 무지개 여우 — 뾰족 귀·흰 가슴·무지개빛 꼬리 끝·반짝이 */
  A('sphere',[0,.30,0],[.20,.18,.22],0xf0a35e,{gloss:.25});
  A('sphere',[0,.50,.12],[.18,.16,.16],0xf6b173,{gloss:.25});
  A('sphere',[-.10,.66,.08],[.06,.10,.05],0xe58e4a,{gloss:.2});
  A('sphere',[.10,.66,.08],[.06,.10,.05],0xe58e4a,{gloss:.2});
  eye(-.07,.53,.262);eye(.07,.53,.262);glint(-.062,.538,.276);glint(.078,.538,.276);
  A('sphere',[0,.44,.275],[.055,.04,.05],0xfff8ee,{gloss:.25});
  A('sphere',[0,.46,.315],[.023,.019,.015],0x4b3a32,{gloss:.4});
  A('sphere',[0,.32,.19],[.09,.08,.05],0xfff3e2,{gloss:.2});
  A('sphere',[-.08,.15,.14],[.05,.04,.075],0xe58e4a,{gloss:.2});
  A('sphere',[.08,.15,.14],[.05,.04,.075],0xe58e4a,{gloss:.2});
  A('sphere',[0,.42,-.24],[.10,.11,.19],0xf0a35e,{gloss:.22});
  A('sphere',[0,.52,-.38],[.085,.085,.08],0xffc2d4,{gloss:.3,emis:.25});
  A('sphere',[0,.60,-.44],[.06,.06,.06],0xb8e6c8,{gloss:.3,emis:.3});
  A('sphere',[0,.66,-.46],[.045,.045,.045],0xc9b3ff,{gloss:.35,emis:.4});
  spark(-.22,.62,.04,0xfff3b8,.026);spark(.23,.48,-.28,0xffe3f2,.026);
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
/* 1.6.2(2027-01-02 · #87369/#87389): 🏡 내 집에서 쓰는 내 3D 토끼 미리보기.
   main.js(openCozyHouse)가 넘겨준 투명 캔버스에 같은 WorldEngine 쇼룸 모드를 띄웁니다.
   WebGL을 쓸 수 없으면 null 을 돌려주고(내 집은 배경·대사만으로 그대로 동작) 오류는 내지 않습니다. */
export function createRabbitPreview(canvas,opts={}){
 const o=opts||{};
 let eng=null;
 try{eng=new WorldEngine(canvas,{onStatus:o.onStatus},{transparent:true,showroom:true})}
 catch(e){console.warn('[cozy] 3D 토끼 미리보기를 시작하지 못했어요',e&&e.message);return null}
 if(!eng||eng.showroomFailed||!eng.gl){try{eng?.destroy?.()}catch(e){};return null}
 if(o.color!=null)eng.setMyColor(o.color);
 eng.setWardrobe(o.equipped||{});
 eng.setPet(o.pet||'');
 return {
  engine:eng,
  setColor(c){if(c!=null)eng.setMyColor(c)},
  setLook(equipped,pet){eng.setWardrobe(equipped||{});eng.setPet(pet||'')},
  react(kind){return eng.showroomReact(kind)},
  resize(){try{eng.resize()}catch(e){}},
  destroy(){try{eng.destroy()}catch(e){}},
 };
}
/* ══════════════════════════════════════════════════════════════════════════
   2.0(2027-01-02 · #88207/#88216/#88251/#88280/#88303): 🏡 3D 내 집(동물의 숲 스타일 미니어처 원목 방)
   ─── 기존 2D 수채화 배경(room-bg-cozy.png)+납작한 SVG 스티커를 전부 교체합니다. ───
   · 10×10 유닛의 넓고 아늑한 원목 방(아이소메트릭 3/4 줌아웃) — L자 오픈 컷: 뒤쪽(z=-5)·왼쪽(x=-5) 두 벽,
     크림 벽지·원목 웨인스코팅·햇살 창문·커튼·줄전구·액자·벽선반까지 한 메시(cozyRoomShellGeo)로 합쳐 가볍게 그립니다.
   · 토끼는 방 안에서 아담하게(rabbitScale .42) 바닥을 탭하면 그 자리로 직접 걸어갑니다.
   · 보유·배치 가구 DECOR 30종을 각각 3D 입체 가구(cozyDecorBuild)로 조립하고, 배치 좌표·각도는 bag.cozyLayout.
   · 방 안 가구를 꾹 끌어 옮기고(실시간) 선택하면 ↻ 90° 회전(4방향) — 회전·이동은 좌표 저장 후 다시 들어와도 유지. */
export const COZY_ROOM_LIMIT=4.35;
export const COZY_ROOM_HALF=5;
/* 2.2(2027-01-02 사용자 지시 "집도 너무 작아 늘릴수잇게해"): 내 집 넓히기 3단계.
   1단계 10×10(기본) · 2단계 14×14 · 3단계 18×18 — 크기에 맞춰 바닥·벽·줄전구·배치 경계·카메라 거리가 함께 넓어집니다. */
export const COZY_ROOM_LEVELS=Object.freeze([
 {level:1,size:10,half:5,limit:4.35,cameraDistance:22.8},
 {level:2,size:14,half:7,limit:6.35,cameraDistance:31.9},
 {level:3,size:18,half:9,limit:8.35,cameraDistance:41},
]);
export function cozyRoomMetrics(level){const lv=clamp(Math.floor(Number(level)||1),1,3);return COZY_ROOM_LEVELS[lv-1]}
export function cozyRoomSizeFor(level){return cozyRoomMetrics(level).size}
let COZY_G=null;
function cozyGeos(){
 if(COZY_G)return COZY_G;
 COZY_G={rr:rboxGeo(.34,8,12),rb:rboxGeo(.18,6,10),bx:boxGeo(),sp:uvSphere(10,14),cy:latheGeo(PROFILE.cylinder,12),cn:latheGeo(PROFILE.cone,12),cp:latheGeo(PROFILE.cup,12),dm:latheGeo(PROFILE.dome,12),pr:latheGeo(PROFILE.pear,14),pd:latheGeo(PROFILE.pedestal,12),lm:latheGeo(PROFILE.limb,10),ps:latheGeo(PROFILE.post,10),rf:roofGeo(),cl:cloudGeo(),dc:discGeo(16),gm:latheGeo(PROFILE.gem,8,null,false),bl:blobGeo(7,8,12)};
 return COZY_G;
}
/* 방 껍데기(바닥 원목 마루·크림 벽·웨인스코킹·햇살 창문·커튼·액자·줄전구 레일) — 한 메시로 병합.
   2.2: size(10·14·18m)에 맞춰 마루 판·벽 길이·웨인스코킹·줄전구 레일이 함께 늘어납니다. */
function cozyRoomShellGeo(size=10){
 const G=cozyGeos();
 const H=size/2;
 const P=(g,x,y,z,sx,sy,sz,hex,o={})=>{const part={g:g||G.rr,p:[x,y,z],s:[sx,sy,sz],c:rgb(hex)};if(o.ry)part.ry=o.ry;if(o.rx)part.rx=o.rx;if(o.rz)part.rz=o.rz;return part;};
 const parts=[];
 /* 바닥: 두꺼운 원목 마루 슬래브 + 길게 이은 마루 판(size 장) */
 parts.push(P(G.rr,0,-.26,0,size+.5,.44,size+.5,0xb1855f));
 const plankCols=[0xeccda4,0xe6c396,0xf0d3ac,0xe9c89c,0xefd0a8,0xe5c194,0xf1d5ae,0xe8c79a,0xedcfa6,0xe4bf91];
 const nPlank=Math.max(1,Math.round(size)),pw=size/nPlank;
 for(let i=0;i<nPlank;i++)parts.push(P(G.rr,-H+pw/2+i*pw,-.07,0,pw-.03,.14,size-.14,plankCols[i%plankCols.length]));
 /* 벽: 뒤(z=-H-.25)·왼쪽(x=-H-.25) 크림 벽지 + 웨인스코킹(원목 아래 판)·걸레받이·코니스·모서리 기둥 */
 parts.push(P(G.rr,0,2.55,-H-.25,size+.6,5.1,.3,0xf8eedc));
 parts.push(P(G.rr,-H-.25,2.55,0,.3,5.1,size+.6,0xf2e5d0));
 parts.push(P(G.rr,0,.55,-H-.08,size+.4,1.1,.09,0xdcb489));
 parts.push(P(G.rr,-H-.08,.55,0,.09,1.1,size+.4,0xd3aa7e));
 const nPanel=Math.max(2,Math.round(size*1.3));
 for(let i=0;i<nPanel;i++){const x=-H+.2+(size-.4)*(i/(nPanel-1));parts.push(P(G.rr,x,.55,-H-.03,.05,1.0,.03,0xc79b70));}
 for(let i=0;i<nPanel;i++){const z=-H+.2+(size-.4)*(i/(nPanel-1));parts.push(P(G.rr,-H-.03,.55,z,.03,1.0,.05,0xbf946a));}
 parts.push(P(G.rr,0,1.15,-H,size+.42,.14,.16,0xc79b70));
 parts.push(P(G.rr,-H,1.15,0,.16,.14,size+.42,0xbf946a));
 parts.push(P(G.rr,0,.17,-H+.01,size+.42,.3,.12,0xb98c62));
 parts.push(P(G.rr,-H+.01,.17,0,.12,.3,size+.42,0xb1855f));
 parts.push(P(G.rr,0,5.03,-H-.06,size+.66,.18,.44,0xc79b70));
 parts.push(P(G.rr,-H-.06,5.03,0,.44,.18,size+.66,0xbf946a));
 parts.push(P(G.rr,-H-.07,2.55,-H-.07,.32,5.1,.32,0xc79b70));
 /* 햇살 가득한 창문(뒤 벽 왼쪽): 틀·선반·창살·커튼·구름 */
 parts.push(P(G.rr,-1.4,4.04,-H+.08,3.5,.22,.22,0xb98c62));
 parts.push(P(G.rr,-1.4,1.36,-H+.24,3.76,.2,.5,0xc79b70));
 parts.push(P(G.rr,-3.1,2.7,-H+.07,.22,2.5,.22,0xb98c62));
 parts.push(P(G.rr,.3,2.7,-H+.07,.22,2.5,.22,0xb98c62));
 parts.push(P(G.rr,-1.4,2.7,-H+.04,.11,2.45,.14,0xc79b70));
 parts.push(P(G.rr,-1.4,2.7,-H+.04,3.1,.11,.14,0xc79b70));
 parts.push(P(G.bl,-2.1,3.5,-H,.55,.22,.06,0xffffff));
 parts.push(P(G.bl,-.6,3.4,-H,.42,.18,.06,0xffffff));
 parts.push(P(G.sp,.02,3.42,-H,.36,.36,.06,0xffe9a8));
 /* 커튼 홀더 + 양쪽 커튼(하늘빛 크림) */
 parts.push(P(G.cy,-1.4,4.26,-H+.22,3.9,.08,.08,0x9c7b5e,{rz:Math.PI/2}));
 parts.push(P(G.rr,-3.02,2.84,-H+.22,.62,2.65,.14,0xf3e8d5));
 parts.push(P(G.rr,.22,2.84,-H+.22,.62,2.65,.14,0xeadcc6));
 parts.push(P(G.rr,-3.02,1.62,-H+.28,.54,.18,.18,0xe2b56b));
 parts.push(P(G.rr,.22,1.62,-H+.28,.54,.18,.18,0xe2b56b));
 /* 왼쪽 벽: 액자 두 개와 작은 벽선반 */
 parts.push(P(G.rr,-H-.06,3.25,-2.5,.12,1.25,1.05,0xb98c62));
 parts.push(P(G.rr,-H+.01,3.25,-2.5,.08,.97,.78,0x9fc9e6));
 parts.push(P(G.bl,-H+.07,3.4,-2.62,.3,.13,.03,0xffffff));
 parts.push(P(G.sp,-H+.08,3.12,-2.28,.18,.18,.05,0xffe38f));
 parts.push(P(G.rr,-H-.06,2.7,1.5,.12,.95,.95,0xb98c62));
 parts.push(P(G.rr,-H+.01,2.7,1.5,.08,.7,.7,0xffd9b0));
 parts.push(P(G.bl,-H+.07,2.62,1.5,.22,.2,.22,0xf6a4b8));
 parts.push(P(G.rr,-H+.18,2.36,-.3,.52,.1,1.9,0xb98c62));
 parts.push(P(G.cy,-H+.3,2.56,-.9,.22,.26,.22,0xd8966a));
 parts.push(P(G.bl,-H+.3,2.8,-.9,.3,.24,.24,0x7fcb95));
 parts.push(P(G.rr,-H+.3,2.56,-.3,.18,.28,.3,0x6aa6d8));
 parts.push(P(G.rr,-H+.32,2.54,.02,.18,.24,.28,0xf0c15b));
 parts.push(P(G.rr,-H+.3,2.55,.34,.24,.07,.3,0xfff4e2));
 /* 줄전구 레일(뒤·왼쪽 벽 위) */
 parts.push(P(G.rr,0,4.82,-H+.06,size+.4,.05,.05,0x8a6a50));
 parts.push(P(G.rr,-H+.06,4.82,0,.05,.05,size+.4,0x8a6a50));
 return mergeParts(parts);
}
/* 줄전구·창문 빛·햇살(발광/반투명은 별도 객체로) — 2.2: size 에 맞춰 전구 개수·레일 길이가 늘어납니다. */
function cozyRoomLightSpecs(size=10){
 const H=size/2,out=[];
 const bulbs=[0xfff0b8,0xffe1a0,0xfff6d6];
 const nX=Math.max(2,Math.round(size*1.2));
 for(let i=0;i<nX;i++){const x=-H+.4+(size-.8)*(i/(nX-1)),sag=.2*Math.sin(Math.PI*((i%6)/5));out.push({shape:'sphere',pos:[x,4.7-sag,-H+.14],size:[.14,.14,.14],color:bulbs[i%3],extra:{emis:.88,gloss:.3}});}
 const nZ=Math.max(2,Math.round(size*1.1));
 for(let i=0;i<nZ;i++){const z=-H+.6+(size-1.2)*(i/(nZ-1)),sag=.2*Math.sin(Math.PI*((i%5)/4));out.push({shape:'sphere',pos:[-H+.14,4.7-sag,z],size:[.14,.14,.14],color:bulbs[(i+1)%3],extra:{emis:.88,gloss:.3}});}
 out.push({shape:'rbox',pos:[-1.4,2.7,-H+.05],size:[3.06,2.42,.05],color:0xcdeefa,extra:{emis:.5,gloss:.55,spin:0}});
 out.push({shape:'rbox',pos:[-.7,.02,.7],size:[3.1,.02,2.4],color:0xfff0c4,extra:{shadow:true,alpha:.24,gloss:0,spin:.34}});
 return out;
}
/* 보유·배치 가구 30종의 3D 입체 가구 부품. main = 본체(정점 색 병합), glow = 발광 부품, radius = 바닥 터치(집기) 판정 반지름. */
let COZY_DECOR_CACHE_SPEC={};
export function cozyDecorBuild(id){
 if(COZY_DECOR_CACHE_SPEC[id])return COZY_DECOR_CACHE_SPEC[id];
 const G=cozyGeos();
 const P=(g,x,y,z,sx,sy,sz,hex,o={})=>{const part={g:g||G.rr,p:[x,y,z],s:[sx,sy,sz],c:rgb(hex)};if(o.ry)part.ry=o.ry;if(o.rx)part.rx=o.rx;if(o.rz)part.rz=o.rz;return part;};
 const main=[],glow=[];let radius=.62;
 if(id==='mat'){
  radius=1.15;main.push(P(G.rr,0,.03,0,1.9,.06,1.4,0xf2b9ab),P(G.rr,0,.05,0,1.72,.05,1.22,0xf7c9bc));
  for(const [x,z] of [[-.55,-.3],[.55,-.3],[0,0],[-.55,.32],[.55,.32]]){main.push(P(G.sp,x,.1,z,.2,.05,.2,0xfff3e2),P(G.sp,x,.12,z,.09,.04,.09,0xf08f7c));}
 } else if(id==='shop-mat'){
  radius=1.15;main.push(P(G.rr,0,.03,0,1.9,.06,1.4,0x2f4668),P(G.rr,0,.05,0,1.72,.05,1.22,0x3c5882));
  for(const [x,z] of [[-.58,-.32],[.5,-.3],[0,.02],[-.52,.34],[.56,.34]]){main.push(P(G.gm,x,.13,z,.2,.26,.2,0xffe9a8));}
 } else if(id==='wave-rug'){
  radius=1.15;main.push(P(G.rr,0,.03,0,1.9,.06,1.4,0x4d9fca),P(G.rr,0,.05,0,1.72,.05,1.22,0x6dc1e0));
  main.push(P(G.rr,0,.085,-.26,1.5,.03,.1,0xe8fbff),P(G.rr,0,.085,.12,1.5,.03,.1,0xbfeaf7),P(G.sp,-.4,.1,.32,.12,.04,.12,0xffffff));
 } else if(id==='chair'){
  radius=.55;for(const [x,z] of [[-.28,-.24],[.28,-.24],[-.28,.24],[.28,.24]])main.push(P(G.ps,x,.24,z,.08,.48,.08,0xa07a63));
  main.push(P(G.rr,0,.53,0,.74,.12,.7,0xd1a98b),P(G.ps,-.3,.86,-.3,.09,.7,.09,0xb58d73),P(G.ps,.3,.86,-.3,.09,.7,.09,0xb58d73),P(G.rr,0,.78,-.3,.66,.15,.09,0xc79e82),P(G.rr,0,.99,-.3,.66,.13,.09,0xc79e82));
 } else if(id==='shop-chair'){
  radius=.6;main.push(P(G.rr,0,.5,0,.72,.16,.68,0xe6ecf7),P(G.ps,-.26,.24,0,.09,.48,.09,0xcdd7e8),P(G.ps,.26,.24,0,.09,.48,.09,0xcdd7e8),P(G.cl,0,.98,-.06,.56,.42,.4,0xfdfdff),P(G.sp,0,.8,.26,.36,.2,.16,0xf7fbff));
 } else if(id==='lamp'){
  radius=.5;main.push(P(G.cy,0,.07,0,.52,.14,.52,0x8b6a55),P(G.cy,0,.9,0,.1,1.66,.1,0x9b7b63),P(G.sp,0,1.86,0,.5,.56,.5,0xfff3cf),P(G.cy,0,2.18,0,.2,.1,.2,0xa9835a),P(G.gm,0,1.88,.24,.2,.26,.14,0xf2c95c));glow.push(P(G.sp,0,1.86,0,.62,.68,.62,0xffe39a));
 } else if(id==='mission-lamp'){
  radius=.5;main.push(P(G.cy,0,.07,0,.52,.14,.52,0x6f8b7c),P(G.cy,0,.9,0,.1,1.66,.1,0x7e9a8a),P(G.sp,0,1.86,0,.5,.54,.5,0xf2fff8),P(G.cy,0,2.16,0,.2,.1,.2,0x6f8b7c),P(G.gm,0,1.88,.24,.2,.26,.14,0x4fc39a));glow.push(P(G.sp,0,1.86,0,.62,.66,.62,0xbff2dc));
 } else if(id==='shop-lamp'){
  radius=.5;main.push(P(G.cy,0,.07,0,.52,.14,.52,0x8a7794),P(G.cy,0,.9,0,.1,1.66,.1,0x9d8aa6),P(G.sp,0,1.86,0,.5,.54,.5,0xf6f3ff),P(G.sp,.1,1.9,.22,.3,.36,.16,0xf7d774),P(G.cy,0,2.16,0,.2,.1,.2,0x8a7794));glow.push(P(G.sp,0,1.86,0,.62,.66,.62,0xd9e0ff));
 } else if(id==='shell-lamp'){
  radius=.5;main.push(P(G.cy,0,.07,0,.54,.14,.54,0xb28d77),P(G.cy,0,.66,0,.09,1.2,.09,0xc9a78f),P(G.dm,0,1.42,0,.84,.62,.62,0xf7c8cf),P(G.sp,0,1.66,0,.34,.3,.34,0xffe7c2));glow.push(P(G.sp,0,1.5,0,.6,.56,.6,0xffe7c2));
 } else if(id==='crescent-lamp'){
  radius=.5;main.push(P(G.cy,0,.1,0,.6,.2,.6,0xa98060),P(G.cy,0,.3,0,.4,.22,.4,0xc59a73),P(G.cy,0,.62,0,.1,.44,.1,0x9d8aa6));
  for(let k=0;k<7;k++){const a=.75+k*.72;main.push(P(G.sp,.3*Math.cos(a),1.28+.32*Math.sin(a),0,.24-k*.012,.26-k*.012,.2,0xffe27d));}
  main.push(P(G.gm,.56,1.76,0,.16,.22,.12,0xfff6c9));glow.push(P(G.sp,.08,1.3,0,.72,.72,.5,0xfff0b3));
 } else if(id==='arch-lamp'){
  radius=.55;main.push(P(G.cy,0,.09,0,.58,.16,.58,0x9e7d5c),P(G.cy,0,1.5,0,.1,2.86,.1,0xb9976f),P(G.rr,.2,3.0,0,.5,.1,.1,0xb9976f),P(G.rr,.5,3.02,0,.42,.1,.1,0xb9976f),P(G.cn,.7,2.76,0,.58,.38,.58,0xf6d79a));glow.push(P(G.sp,.7,2.58,0,.46,.4,.46,0xffe9b5));
 } else if(id==='tea-table'){
  radius=.75;main.push(P(G.rr,0,.53,0,1.12,.1,.84,0xf0d5b3),P(G.rr,0,.42,0,.92,.14,.66,0xc69a72));
  for(const [x,z] of [[-.42,-.3],[.42,-.3],[-.42,.3],[.42,.3]])main.push(P(G.ps,x,.21,z,.08,.42,.08,0xa77f5e));
  main.push(P(G.sp,.16,.7,.02,.3,.32,.3,0xfbf3e4),P(G.sp,.36,.72,.02,.14,.1,.14,0xfbf3e4),P(G.cy,.16,.88,.02,.13,.08,.13,0xe7d6bf),P(G.sp,-.28,.62,.1,.16,.14,.16,0xd9e6cf),P(G.cy,-.28,.68,.1,.12,.07,.12,0x9db58e),P(G.sp,-.04,.62,-.24,.14,.13,.14,0xfbf3e4));
 } else if(id==='teacup-set'){
  radius=.62;main.push(P(G.rr,0,.05,0,1.1,.08,.8,0xd9c2a0),P(G.rr,0,.1,0,1.0,.04,.7,0xf1dfc2),P(G.sp,.12,.42,0,.42,.4,.4,0xfbf8ee),P(G.sp,.36,.42,0,.16,.2,.14,0xfbf8ee),P(G.sp,.12,.64,0,.14,.1,.14,0x9fc8b5),P(G.cy,-.32,.28,.14,.2,.26,.2,0xfbf8ee),P(G.cy,-.32,.38,.14,.16,.05,.16,0x7fae96),P(G.cy,-.32,.24,-.18,.18,.22,.18,0xfbf8ee),P(G.cy,-.32,.33,-.18,.14,.05,.14,0x7fae96),P(G.sp,.28,.2,-.24,.16,.06,.16,0xe9c48b));
 } else if(id==='mission-plant'){
  radius=.5;main.push(P(G.cy,0,.24,0,.48,.48,.48,0xd8966a),P(G.cy,0,.5,0,.58,.1,.58,0xe7ac84),P(G.cy,0,.54,0,.44,.06,.44,0x8a5f46),P(G.cy,0,.88,0,.07,.8,.07,0x5da878),P(G.bl,-.16,.98,0,.34,.26,.22,0x7fcb95,{rz:.4}),P(G.bl,.18,1.08,.04,.36,.28,.22,0x68b984,{rz:-.4}),P(G.bl,0,1.3,0,.26,.32,.18,0x93d8a6));
 } else if(id==='sea-pot'){
  radius=.52;main.push(P(G.cy,0,.3,0,.52,.6,.52,0x85c7d7),P(G.cy,0,.6,0,.6,.1,.6,0xa5dbe7),P(G.bl,-.14,.86,.02,.3,.38,.24,0xf0a8a8),P(G.bl,.15,.94,.04,.26,.42,.22,0xf5bfbf),P(G.bl,0,1.14,0,.2,.3,.18,0xf3c0c0),P(G.bl,.26,.76,.1,.2,.24,.16,0xf5bfbf));
 } else if(id==='flower-vase'){
  radius=.48;main.push(P(G.cy,0,.36,0,.44,.64,.44,0xa8d6e2),P(G.cy,0,.68,0,.5,.08,.5,0xd7f0f5),P(G.cy,0,.98,0,.06,.62,.06,0x5da878),P(G.cy,.12,.94,0,.05,.52,.05,0x68b984,{rz:-.3}),P(G.cy,-.1,.94,0,.05,.5,.05,0x7fcb95,{rz:.28}),P(G.bl,.24,1.24,.02,.14,.1,.14,0x7fcb95),P(G.sp,-.2,1.24,0,.24,.24,.22,0xf6a4b8),P(G.sp,.22,1.22,0,.22,.22,.22,0xc6a9ef),P(G.sp,0,1.36,0,.26,.26,.24,0xffd479),P(G.sp,-.2,1.26,.12,.09,.09,.09,0xffe27a),P(G.sp,.22,1.24,.12,.08,.08,.08,0xffe27a),P(G.sp,0,1.38,.13,.09,.09,.09,0xf19b62));
 } else if(id==='monstera-pot'){
  radius=.65;main.push(P(G.cy,0,.3,0,.58,.6,.58,0xd8966a),P(G.cy,0,.6,0,.68,.12,.68,0xe7ac84),P(G.cy,0,.64,0,.5,.06,.5,0x8a5f46),P(G.cy,0,1.0,0,.08,.8,.08,0x4f9b6b),P(G.bl,-.3,1.06,0,.62,.34,.46,0x4f9b6b,{rz:.5}),P(G.bl,.28,1.2,.04,.64,.36,.46,0x6cbb84,{rz:-.5}),P(G.bl,0,1.48,0,.56,.34,.44,0x7cc990),P(G.bl,-.2,1.3,.22,.42,.26,.34,0x5aa877,{rz:.3}),P(G.bl,.24,1.42,-.2,.42,.26,.34,0x5aa877,{rz:-.3}));
 } else if(id==='moss-terrarium'){
  radius=.5;main.push(P(G.cy,0,.14,0,.52,.28,.52,0xb1855f),P(G.cy,0,.66,0,.38,.1,.38,0xc49a6c),P(G.bl,0,.34,0,.46,.32,.44,0x74b987),P(G.bl,.12,.44,0,.32,.24,.3,0x95d09a),P(G.bl,-.08,.54,.04,.26,.24,.24,0x5ea677),P(G.sp,-.12,.5,.14,.1,.1,.08,0xffe39a),P(G.sp,.14,.52,.08,.09,.09,.08,0xffd1dc));glow.push(P(G.cy,0,.62,0,.52,.84,.52,0xdff3f1,{ry:0}));
 } else if(id==='wood-bookshelf'){
  radius=.75;main.push(P(G.rr,0,1.0,0,1.0,1.96,.46,0xc89d78),P(G.rr,0,.08,0,1.06,.16,.52,0xb1855f),P(G.rr,0,1.99,0,1.08,.12,.52,0xb1855f));
  for(const y of [.46,.92,1.38,1.84])main.push(P(G.rr,0,y,0,.88,.07,.42,0xf5e7d2));
  const books=[[0xe47c6a,-.3,.7,1.24],[0x6aa6d8,-.14,.72,1.26],[0xf0c15b,.02,.68,1.22],[0x7cc48d,.18,.72,1.25],[0xb493d8,-.28,.7,1.7],[0xf19b8b,-.12,.7,1.68],[0x6ab5a5,.06,.7,1.7],[0xe47c6a,-.3,.68,2.12],[0x6aa6d8,-.14,.66,2.1],[0xf0c15b,.02,.68,2.12]];
  for(const [c,x,w,y] of books)main.push(P(G.rr,x,y,.08,w,.38,.18,c));
  main.push(P(G.cy,.3,1.62,.06,.22,.26,.22,0xd9966a),P(G.bl,.3,1.82,.06,.3,.28,.24,0x8dc99a),P(G.sp,.3,2.16,0,.28,.28,.22,0xf5d277));
 } else if(id==='coral-tank'){
  radius=.72;main.push(P(G.rr,0,.12,0,1.14,.24,.62,0x9a775e),P(G.rr,0,1.23,0,1.06,.1,.58,0x9a775e),P(G.rr,-.5,.7,0,.08,.95,.56,0xbfe7f1),P(G.rr,.5,.7,0,.08,.95,.56,0xbfe7f1),P(G.bl,-.2,.5,0,.36,.46,.26,0xf29aa9),P(G.bl,.16,.56,.04,.34,.5,.26,0xffb6c1),P(G.bl,.4,.44,0,.28,.3,.22,0xf5a65b),P(G.sp,-.1,.96,.02,.2,.14,.18,0xf5a65b),P(G.sp,-.1,.98,.12,.06,.06,.04,0x3b3b48));glow.push(P(G.rr,0,.72,0,.9,.88,.48,0x9fdcf1,{}) );
 } else if(id==='cloud-cushion'){
  radius=.62;main.push(P(G.cl,0,.46,0,.5,.34,.42,0xfdfdff),P(G.sp,.06,.56,.14,.12,.1,.1,0xc7d3e6),P(G.sp,-.14,.48,.24,.07,.07,.06,0x7b8ba2),P(G.sp,.16,.48,.24,.07,.07,.06,0x7b8ba2));
 } else if(id==='wind-chime'){
  radius=.5;main.push(P(G.cy,0,3.1,0,.035,1.1,.035,0xb8a48f),P(G.dm,0,2.5,0,.56,.26,.28,0xecd0aa),P(G.cy,-.13,2.08,0,.06,.44,.06,0x9ec9d8),P(G.cy,0,2.02,.02,.06,.52,.06,0xc7b0e3),P(G.cy,.13,2.12,0,.06,.4,.06,0xf3c98e),P(G.rr,0,1.7,0,.22,.3,.04,0xf5d98f));glow.push(P(G.sp,0,2.34,.04,.14,.14,.1,0xfff2c2));
 } else if(id==='sky-curtain'){
  radius=.78;main.push(P(G.ps,-.66,1.14,0,.08,2.28,.08,0xb38d6d),P(G.ps,.66,1.14,0,.08,2.28,.08,0xb38d6d),P(G.cy,0,2.26,0,1.56,.08,.08,0xb38d6d,{rz:Math.PI/2}),P(G.rr,-.72,.04,0,.2,.12,.44,0x9c7b5e),P(G.rr,.72,.04,0,.2,.12,.44,0x9c7b5e),P(G.rr,-.32,1.18,.04,.56,2.06,.12,0xdcecff),P(G.rr,.32,1.18,.04,.56,2.06,.12,0xcde2fa),P(G.rr,-.32,1.34,.1,.5,.14,.1,0xf5d98f),P(G.rr,.32,1.34,.1,.5,.14,.1,0xf5d98f),P(G.sp,-.34,1.8,.1,.16,.16,.06,0xfff3b0),P(G.sp,.36,1.52,.1,.12,.12,.06,0xfff3b0));
 } else if(id==='wall-shelf'){
  radius=.78;main.push(P(G.rr,-.62,1.0,0,.1,1.96,.44,0xb98f6c),P(G.rr,.62,1.0,0,.1,1.96,.44,0xb98f6c),P(G.rr,0,1.99,0,1.34,.1,.46,0xb98f6c));
  for(const y of [.42,.98,1.54])main.push(P(G.rr,0,y,0,1.2,.08,.42,0xd0a77f));
  main.push(P(G.cy,-.32,1.24,0,.26,.4,.26,0xd9eef0),P(G.cy,-.32,1.46,0,.2,.06,.2,0xc49a6c),P(G.bl,-.3,1.32,.02,.24,.24,.22,0x7cc18c),P(G.cy,.28,1.24,0,.16,.44,.16,0xfff4d4),P(G.sp,.28,1.5,0,.1,.14,.1,0xffd067),P(G.rr,-.3,.66,0,.36,.34,.24,0xf0e3cd),P(G.rr,.24,.66,0,.3,.3,.24,0x9fc9e6),P(G.sp,.32,1.86,.04,.16,.16,.08,0xe9a1ae));glow.push(P(G.sp,.28,1.54,0,.13,.16,.13,0xffe08a));
 } else if(id==='fabric-sofa'){
  radius=1.0;main.push(P(G.rr,0,.42,0,1.66,.6,.86,0xe8a48f),P(G.rr,0,.94,-.32,1.66,.84,.28,0xf0b8a3),P(G.rr,-.77,.62,0,.26,.72,.86,0xdd937d),P(G.rr,.77,.62,0,.26,.72,.86,0xdd937d),P(G.rr,-.36,.78,.04,.62,.22,.6,0xf3c1ad),P(G.rr,.36,.78,.04,.62,.22,.6,0xf0b8a3));
  for(const [x,z] of [[-.66,-.32],[.66,-.32],[-.66,.32],[.66,.32]])main.push(P(G.ps,x,.11,z,.1,.22,.1,0x8f6a55));
  main.push(P(G.bl,.34,.93,.14,.32,.2,.2,0xa9c9b2),P(G.rr,0,.71,.3,.9,.06,.2,0xcc856f));
 } else if(id==='picnic-basket'){
  radius=.55;main.push(P(G.cy,0,.3,0,.74,.52,.58,0xcf9f6f),P(G.cy,0,.56,0,.8,.1,.64,0xe0b488),P(G.rr,-.24,.66,0,.24,.5,.06,0xcf9f6f,{rz:.5}),P(G.rr,0,.86,0,.42,.06,.06,0xcf9f6f),P(G.rr,.24,.66,0,.24,.5,.06,0xcf9f6f,{rz:-.5}),P(G.sp,-.16,.66,.06,.22,.22,.22,0xec7c6c),P(G.sp,.14,.68,.04,.24,.24,.24,0xf2a25c),P(G.sp,0,.72,-.14,.2,.2,.2,0xf7e3c0),P(G.rr,0,.6,.24,.52,.1,.08,0xf0d8c2));
 } else if(id==='fruit-basket'){
  radius=.55;main.push(P(G.cy,0,.3,0,.74,.54,.58,0xcfa071),P(G.cy,0,.58,0,.8,.1,.64,0xe0b488),P(G.sp,-.18,.66,.04,.3,.3,.3,0xec7c6c),P(G.sp,.16,.68,0,.32,.32,.32,0xf2a25c),P(G.sp,.02,.72,-.18,.26,.26,.26,0xe36b7e),P(G.bl,.14,.88,.04,.2,.12,.16,0x7dbb80));
 } else if(id==='postbox-decor'){
  radius=.56;main.push(P(G.ps,-.18,.45,0,.08,.9,.08,0x8d6a58),P(G.ps,.18,.45,0,.08,.9,.08,0x8d6a58),P(G.rr,0,1.14,0,.74,1.06,.58,0xe26f5e),P(G.dm,0,1.68,0,.74,.26,.58,0xd9584a),P(G.rr,0,1.32,.3,.44,.1,.05,0x5f3d38),P(G.rr,0,1.02,.3,.32,.22,.05,0xfff4e2),P(G.sp,.24,1.06,.32,.09,.09,.05,0xf6d277),P(G.sp,.26,1.56,.26,.16,.16,.08,0xffb3a3));
 } else if(id==='star-mobile'){
  radius=.5;main.push(P(G.cy,0,3.0,0,.035,1.2,.035,0xc9b9a2),P(G.cy,0,3.4,0,.62,.08,.62,0xd7b991),P(G.cy,-.28,3.02,0,.025,.62,.025,0xcfc3b0),P(G.cy,.28,3.02,0,.025,.62,.025,0xcfc3b0),P(G.gm,-.28,2.62,0,.26,.32,.2,0xf6d36e),P(G.gm,.28,2.66,0,.24,.28,.2,0xcbb0e8),P(G.sp,0,3.04,0,.3,.3,.08,0xffeaa0),P(G.sp,0,2.5,0,.14,.14,.12,0xfff3c2),P(G.sp,-.44,2.86,0,.1,.1,.1,0xf3b8c8),P(G.sp,.44,2.94,0,.1,.1,.1,0xa9cfe8));glow.push(P(G.sp,-.28,2.62,0,.2,.2,.1,0xfff3c2),P(G.sp,.28,2.66,0,.2,.2,.1,0xfff3c2));
 } else if(id==='constellation-frame'){
  radius=.55;main.push(P(G.cy,0,3.32,0,.035,.56,.035,0x8f6b4c),P(G.rr,0,2.24,0,1.16,1.04,.14,0xb98f6c),P(G.rr,0,2.24,.08,.94,.82,.06,0x2f436b));
  for(const [x,y] of [[-.3,1.98],[-.08,2.2],[.12,2.08],[.3,2.46],[.4,2.36]])main.push(P(G.sp,x,y,.13,.09,.09,.05,0xfff3c2));
  main.push(P(G.rr,-.08,2.2,.125,.3,.03,.02,0x9fc4ee,{rz:-.5}),P(G.rr,.16,2.12,.125,.3,.03,.02,0x9fc4ee,{rz:.4}),P(G.sp,.3,2.3,.14,.16,.16,.06,0xf8d87d));
 } else {
  /* 알 수 없는 id → 기본 화분 */
  main.push(P(G.cy,0,.26,0,.5,.52,.5,0xd8966a),P(G.bl,0,.8,0,.56,.6,.52,0x88c6a0));
 }
 /* 2.5: 화면에서 몸통을 눌러도 고를 수 있게 윗높이(height)도 함께 남깁니다 */
 let height=.5;for(const q of main)height=Math.max(height,q.p[1]+q.s[1]*.5);
 const spec={main,glow,radius,height};
 COZY_DECOR_CACHE_SPEC[id]=spec;return spec;
}
/* 2.0: 🏡 내 집 3D 방 엔진을 만듭니다(기존 쇼룸 렌더러를 방 모드로 확장). WebGL 이 없으면 null. */
export function createCozyRoom(canvas,opts={}){
 const o=opts||{};let eng=null;
 try{eng=new WorldEngine(canvas,{onStatus:o.onStatus,onRoomSelect:o.onSelect,onRoomMove:o.onMove,onRoomDrop:o.onDrop,onRoomBunny:o.onBunny},{cozyRoom:true,bunnyScale:o.bunnyScale||.46,houseLevel:o.houseLevel||o.level||1})}
 catch(e){console.warn('[cozy] 3D 방을 시작하지 못했어요',e&&e.message);return null}
 if(!eng||eng.cozyRoomFailed||!eng.gl){try{eng?.destroy?.()}catch(e){};return null}
 if(o.color!=null)eng.setMyColor(o.color);
 eng.setWardrobe(o.equipped||{});eng.setPet(o.pet||'');
 if(o.layout||o.placed)eng.setCozyLayout(o.layout||{},o.placed||[]);
 return {
  engine:eng,
  setLook(equipped,pet){eng.setWardrobe(equipped||{});eng.setPet(pet||'')},
  setLayout(layout,placed){eng.setCozyLayout(layout||{},placed||[])},
  rotateItem(id,rot){eng.rotateCozyItem(id,rot)},
  moveItem(id,x,z){eng.moveCozyItem(id,x,z)},
  selectItem(id){eng.selectedDecor=id||null},
  bunnyTo(x,z){eng.roomDest={x,z}},
  bunnyScreen(){return eng.bunnyScreen()},
  setHouseLevel(level){return eng.setHouseLevel(level)},
  houseLevel(){return eng.houseLevel||1},
  roomSize(){return eng.roomSize||10},
  zoom(factor){return eng.cozyZoom(factor)},
  orbit(dyaw,dpitch){return eng.cozyOrbit(dyaw,dpitch)},
  react(kind){eng.homeReactT=0;return true},
  resize(){try{eng.resize()}catch(e){}},
  destroy(){try{eng.destroy()}catch(e){}},
 };
}

export class WorldEngine {
 constructor(canvas,callbacks={},opts={}){this.canvas=canvas;this.cb=callbacks;this.opts=opts||{};this.showroom=false;this.cozyRoom=false;this.camHeight=4.2;this.motes=[];this.moteCenter=[1e9,1e9];this.homeT=0;this.homeReactT=9;this.homeHop=0;this._trailAt=0;this._auraAt=0;this.look={speedMul:1,fly:false,magnetMul:1,basket:10,trail:'',aura:'',pickFx:'',hasFx:false};this.ctx=null;this.gl=null;this.objects=[];this.stations=[];this.planets=[];this.mode='orbit';this.selected=0;this.yaw=.35;this.pitch=.25;this.distance=39;this.avatar={x:0,z:1,angle:0,sit:false};this.destination=null;this.down=null;this.inputs=new Set();this.now=0;this.frame=0;this.suspended=false;this.world=WORLDS[0];this.hourOverride=null;this.timePal=null;this._hour=null;this.lampBoost=1;this.fps=0;this.last=0;this.pointerCaptured=false;this.walkVelocity=[0,0];this.cameraFocus=null;this.heal=0;this.visitors=[];this.fallbackPlanets=[];this.chunks=new Map();this.chunkCenter='';this.nearStation=null;this.collectedKeys=new Set();this.homeDecor=[];this.trash=[];this.trashPicked=new Set();this.trashRound=0;this.fastWalkUntil=0;this.autoHarvest=false;this.adPaused=false;this.magnetBurstUntil=0;this.suction=new Map();this.horizonGeo=null;this.waterGeo=null;this.horizonObj=null;this.waterObj=null;this.avatarShadow=null;this.defaultGloss={};this.spots=[];this._spriteTex=null;this.pp=null;this.ploc=null;this.sunDir=norm([.35,.62,.5]);this.sunCol=[1,.98,.92];this.skyAmb=[.42,.48,.6];this.gndAmb=[.2,.22,.3];this.fogDensity=0;/* 1.4.0(2027-01-02): 옷장·미니 펫 — 토끼 부품과 같은 방식으로 따라다닙니다 */this.wardrobeParts=[];this.petParts=[];this.pet=null;this.equippedWardrobe={shoes:'',hat:'',cape:'',bag:''};this.equippedPet='';this.renderPaused=false;this.docHidden=false;this.idleFps=30;this.idleAfterMs=1200;this._looping=false;this._lastActiveAt=0;this._lastDrawT=0;this._visHandler=null;this._pageHide=null;this._pageShow=null;this.init();this.watchVisibility();}
 link(gl,vs,fs){
  const program=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){let sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));gl.attachShader(program,sh)}
  gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  return program;
 }
 init(){
  const transparent=!!this.opts.transparent;
  const gl=this.canvas.getContext('webgl',{antialias:true,alpha:transparent,premultipliedAlpha:false,preserveDrawingBuffer:false})||this.canvas.getContext('experimental-webgl',{alpha:transparent});
  if(!gl){if(this.opts.showroom||this.opts.cozyRoom){this.showroomFailed=true;if(this.opts.cozyRoom)this.cozyRoomFailed=true;this.suspended=true;return}this.ctx=this.canvas.getContext('2d');this.cb.onStatus?.('이 기기는 WebGL을 사용할 수 없어 단순 화면으로 보여요');this.bind();this.setOrbit();this.startLoop();return;}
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
  /* 1.7.1: 2D 빌보드 쓰레기 스프라이트 — Canvas 2D로 그린 패러디 로고 텍스처를 카메라를 향한 쿼드에 띄웁니다. */
  try{
   const pvs=`attribute vec2 aQ;attribute vec2 aT;uniform mat4 uP,uV;uniform vec3 uCenter,uRight,uUp;uniform vec2 uSize;varying vec2 vUv;varying float vD;void main(){vec3 w=uCenter+uRight*(aQ.x*uSize.x)+uUp*(aQ.y*uSize.y);vec4 vp=uV*vec4(w,1.0);vD=length(vp.xyz);vUv=aT;gl_Position=uP*vp;}`;
   const pfs=`#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uTex;uniform vec3 uFog;uniform float uDensity,uAlpha;varying vec2 vUv;varying float vD;
void main(){vec4 t=texture2D(uTex,vUv);if(t.a<0.08)discard;float fd=vD*uDensity;float fog=clamp(exp(-fd*fd),0.0,1.0);vec3 col=mix(uFog,t.rgb,fog);gl_FragColor=vec4(col,t.a*uAlpha);}`;
   this.pp=this.link(gl,pvs,pfs);
   const PL=(n)=>gl.getUniformLocation(this.pp,n);
   this.ploc={p:PL('uP'),v:PL('uV'),center:PL('uCenter'),right:PL('uRight'),up:PL('uUp'),size:PL('uSize'),fog:PL('uFog'),density:PL('uDensity'),alpha:PL('uAlpha'),tex:PL('uTex'),aQ:gl.getAttribLocation(this.pp,'aQ'),aT:gl.getAttribLocation(this.pp,'aT')};
   this.spriteQuad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.spriteQuad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-.5,-.5,.5,-.5,-.5,.5,-.5,.5,.5,-.5,.5,.5]),gl.STATIC_DRAW);
   this.spriteUv=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.spriteUv);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,1,1,1,0,0,0,0,1,1,1,0]),gl.STATIC_DRAW);
   this._spriteTex=new Map();
  }catch(e){console.warn('[trash] 스프라이트 프로그램을 준비하지 못했어요',e&&e.message);this.pp=null}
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
   cottageB:this.makeGeo(cottageGeo(0x96a6c9)),
   tuft:this.makeGeo(tuftGeo()),
   wildflower:this.makeGeo(wildflowerGeo()),
   meadow:this.makeGeo(forestMeadowData()),
   cozyRing:this.makeGeo(ringGeo())
  };
  this.defaultGloss={sphere:.16,box:.1,cone:.12,cylinder:.12,cup:.1,rbox:.16,rock:.06,blob:.06,canopy:.07,fir:.07,trunk:.05,post:.1,pedestal:.12,dome:.18,pear:.22,limb:.2,bloom:.14,roof:.14,gem:.55,coral:.16,cloud:.04,disc:0,terrain:0,horizon:0,water:.9,firTree:.07,blossom:.06,bench:.22,windmill:.14,cottageA:.1,cottageB:.1,tuft:.08,wildflower:.1,meadow:.1};
  gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);
  /* 2.0(2027-01-02): 🏡 3D 내 집 방 모드 — 같은 렌더러 안에서 원목 방·가구·아담한 토끼 */
  if(this.opts.cozyRoom){this.setupCozyRoom();this.bindCozyRoom();this.startLoop();return}
  /* 1.6.2(2027-01-02): 🏡 내 집 미리보기 — 투명 배경·토끼만 그리는 쇼룸 모드 */
  if(this.opts.showroom){this.setupShowroom();this.startLoop();return}
  this.bind();this.setOrbit();this.startLoop();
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
  if(this.farGroundGeo){this.disposeGeo(this.farGroundGeo);this.farGroundGeo=null}
  this.horizonObj=null;this.waterObj=null;this.farGroundObj=null;
 }
 add(shape,pos,size,color,extra={}){const obj={shape,pos:[...pos],size:[...size],color,...extra};this.objects.push(obj);return obj}
 addSphere(pos,size,color,o={}){return this.add('sphere',pos,[size,size,size],color,o)}
 setOrbit(){
  this.clearChunks();this.mode='orbit';this.objects=[];this.stations=[];this.planets=[];this.distance=46;this.yaw=.3;this.pitch=.22;
  this.sunDir=norm([.35,.62,.5]);this.sunCol=[1,.98,.92];this.skyAmb=[.42,.48,.6];this.gndAmb=[.2,.22,.3];this.fogDensity=0;this.applyTimeOfDay(this.world);
  for(let i=0;i<7;i++){let t=i*6.283185/7,r=15+(i%3)*3,p=[Math.sin(t)*r,(i%3-1)*2.8,Math.cos(t)*r];let o=this.addSphere(p,2.35+(i%2)*.22,WORLDS[i].color,{planet:i,gloss:.25,shine:40});this.planets.push(o);for(let c=0;c<8;c++){let a=c*2.399,r=.35+c*.1;this.addSphere([p[0]+Math.sin(a)*r,p[1]+Math.cos(a*.7)*r*.5,p[2]+Math.cos(a)*r],.18+(c%3)*.09,i%3===0?0x4e9d7c:0xebefdb,{gloss:.1})}}
  this.cb.onMode?.('orbit',null);
 }
 approach(i){this.selected=i;this.mode='approach';this.distance=9;this.cb.onMode?.('approach',WORLDS[i]);}
 land(i=this.selected){
  this.showroom=false;this.collectedKeys??=new Set();this.homeDecor??=[];this.trashPicked??=new Set();this.trashRound??=0;if(this.suction)this.suction.clear();this.trash=[];this.clearChunks();this.selected=i;this.world=WORLDS[i];this.mode='land';this.distance=19;this.yaw=.3;this.pitch=.20;
  this.avatar={x:0,z:7,angle:0,sit:false,seat:0,seatId:null};this.walkVelocity=[0,0];this.cameraFocus=[0,7];this.destination=null;this.objects=[];this.stations=[];this.visitors=[];this.visitorAnchors=[];this.visitorNodes=new Map();this.visitorWave=null;this.ownWave=null;if(this._visitorMotion)this._visitorMotion.clear();this.nearStation=null;this.fx=[];this.butterflies=[];this.watered=new Set();this.woke=new Set();this.waterBlooms=new Set();this.forestNpcs=[];this.villain=null;this._villainSeq=0;this._sid=1000;
  const pal=this.world.pal;this.sunDir=norm(pal.sunDir);this.sunCol=rgb(pal.sun);this.skyAmb=pal.skyAmb.slice();this.gndAmb=pal.gndAmb.slice();this.fogDensity=LAND_FOG_DENSITY;this.applyTimeOfDay(this.world);
  this.streamChunks(true);this.placeFacilities();this.spawnVillain();this.buildSteppingPath();this.buildMeadow();this.spawnForestRing();this.buildMotes();this.buildAvatar();this.setHomeDecor(this.homeDecor);this.applyLook();
  /* 원거리 능선과(바다 별은) 잔잔한 수면 */
  if(this.gl){
   this.horizonGeo=this.makeGeo(horizonGeo(this.world));
   this.horizonObj=this.add('horizon',[0,0,0],[1,1,1],0xffffff,{geo:this.horizonGeo,useVC:true,cull:false,mat:3,gloss:0,shine:8});
   if(this.world.id==='ocean'){
    this.waterGeo=this.makeGeo(waterGeo());
    this.waterObj=this.add('water',[0,-1.6,0],[1,1,1],pal.water,{geo:this.waterGeo,cull:false,mat:2,gloss:.9,shine:60});
   }
  }
  /* 2.5: 별의 끝자락 제거 — 지형 청크 너머 지평선까지 이어지는 먼 들판(안개와 같은 색으로 멀어집니다). */
  this.farGroundGeo=this.gl?this.makeGeo(farGroundGeo(this.world)):null;
  this.farGroundObj=this.add('farGround',[0,0,0],[1,1,1],0xffffff,{geo:this.farGroundGeo,useVC:true,cull:false,mat:1,gloss:0,shine:8,farGround:true});
  this.earthObj=this.addSphere([44,38,-110],7,0x6ab9c8,{distantEarth:true,gloss:.2,emis:.15});this.setHealing(this.heal);
  this.cb.onMode?.('land',this.world);
 }
 /* 2.3: 지금 시각(또는 테스트용 hourOverride)으로 시간대 팔레트를 적용합니다. */
 currentHour(){const h=this.hourOverride;if(h!=null)return Number(h);try{return new Date().getHours()}catch(e){return 12}}
 applyTimeOfDay(world=this.world){
  const w=world||WORLDS[0],hour=this.currentHour(),tp=skyPaletteForHour(hour,w.id);
  this._hour=Math.floor((((Number(hour)%24)+24)%24));
  this.timePal=tp;
  this.sunDir=norm(tp.sunDir);this.sunCol=rgb(tp.sun);
  this.skyAmb=tp.skyAmb.slice();this.gndAmb=tp.gndAmb.slice();
  this.fogDensity=(this.mode==='land'?LAND_FOG_DENSITY:0)*tp.fogMul;
  this.lampBoost=tp.lamp;
  return tp;
 }
 /* 테스트·미리보기용: hour 를 넣으면 그 시각으로 고정, null 이면 기기 시각으로 돌아갑니다. */
 setTimeOfDay(hour){this.hourOverride=hour==null?null:Number(hour);return this.applyTimeOfDay(this.world)}
 ground(x,z){if(this.cozyRoom)return 0;return landscapeHeight(x,z,this.world.id)}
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
   if(inPlazaClearance(x,z)||inShopClearance(x,z)||Math.abs(x)<1.8&&Math.abs(z)<12||this.stations.some(s=>Math.hypot(x-s.x,z-s.z)<3.4))continue;
   const t=hash(cx*71+k*3,cz*59+k*5,w.seed+8);let size=.6+hash(cx*23+k*2,cz*17+k*3,w.seed)*.65;
   const kind=w.id==='forest'?(t<.46?'tree':t<.75?'flower':'stone'):
      w.id==='ocean'?(t<.39?'coral':t<.7?'stone':'flower'):
      w.id==='wind'?(t<.16?'windmill':t<.53?'flower':t<.84?'tree':'cloud'):
      w.id==='home'?(t<.2?'cottage':t<.55?'lantern':t<.83?'tree':'flower'):
      w.id==='food'?(t<.3?'crop':t<.61?'tree':t<.86?'flower':'table'):
      w.id==='sharing'?(t<.28?'cottage':t<.59?'flower':t<.83?'lantern':'tree'):
      (t<.33?'stargem':t<.68?'lantern':t<.85?'stone':'flower');
   /* 2.5: 초록숨별 구역 나무는 0.62배로 아담하게 — 광장 가까이(r<22m)는 절반만 남기고 한 번 더(×0.85) 줄여
      토끼·NPC·쓰레기·길이 나무에 가리지 않게 합니다. */
   if(kind==='tree'&&w.id==='forest'){
    const rr=Math.hypot(x,z);
    if(rr<TREE_INNER_RADIUS_25&&hash(cx*41+k*7,cz*47-k*3,w.seed+211)<.5)continue;
    size*=TREE_SCALE_25.outer*(rr<TREE_INNER_RADIUS_25?TREE_SCALE_25.plaza:1);
   }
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
  /* 1.6.2(2027-01-02 · #87222): 초록숨별 바닥 퀄리티 — 잔디 뭉치(mergeParts 튜프)와 작은 들꽃 군락.
     한 구역에 1~2번의 그리기로 끝나게 묶어 놓아 모바일에서도 가볍습니다(가까운 구역 잔디 3+꽃 1, 먼 구역 꽃 1). */
  if(w.id==='forest'){
   const deco=(kind,count,salt,base)=>{for(let k=0;k<count;k++){
    const rx=hash(cx*37+k*11+salt,cz*53+k*7,w.seed+base),rz=hash(cx*29-k*5,cz*41+k*13,w.seed+base+3);
    const x=baseX+rx*CHUNK,z=baseZ+rz*CHUNK;
    if(Math.hypot(x,z)<4.2||inShopClearance(x,z)||this.stations.some(s=>Math.hypot(x-s.x,z-s.z)<1.9))continue;
    const y=this.ground(x,z),s=(kind==='tuft'?.62:.55)+hash(cx+k*3,cz+k*5,w.seed+71)*.55;
    this.add(kind,[x,y,z],[s,s,s],0xffffff,{useVC:true,chunkKey:key,sway:s,swayPhase:rx*6.283,spin:(k%5)*1.3});}}
   deco('tuft',close?3:0,7,120);deco('wildflower',1,19,131);
  }
  this.addTrashForChunk(cx,cz,key);
 }
 /* 구역 하나에 떨어지는 쓰레기. 주운 것은 다시 놓이지 않습니다(바퀴가 바뀌면 새로 놓임). */
 addTrashForChunk(cx,cz,chunkKey){
  const w=this.world;if(!w)return;
  const av=this.avatar||{x:0,z:0},ccx=Math.floor(av.x/CHUNK),ccz=Math.floor(av.z/CHUNK);
  const near=Math.abs(cx-ccx)<=1&&Math.abs(cz-ccz)<=1;
  /* 2.0(2027-01-02 · #88391): 걸어갈 수 있는 별 끝자락보다 3m 안쪽에만 쓰레기를 놓습니다(보이는 쓰레기는 100% 주울 수 있음). */
  const trashLimit=PLANET_WALK_RADIUS-TRASH_WALK_MARGIN;
  for(const t of trashForChunk(w.id,cx,cz,{round:this.trashRound||0,chunk:CHUNK,near,maxRadius:trashLimit})){
   if(!this.trashPicked||this.trashPicked.has(t.key))continue;
   if(Math.hypot(t.x,t.z)>trashLimit)continue;          /* 이중 안전 장치 — 반경 밖 좌표는 절대 놓지 않음 */
   if(Math.hypot(t.x,t.z)<6)continue;                  /* 착륙 지점 바로 위만 비워 둡니다(1.6.0: 10 → 6, 발밑에도 쓰레기가 보이게) */
   if(Math.hypot(t.x,t.z)<10)continue;                 /* 2.2: 광장 바로 밖(r ≥ 10m)부터 — 상점 앞·광장에 쓰레기가 뭉치지 않게 */
   if(inShopClearance(t.x,t.z))continue;               /* 2.2: 상점 여유 공간(정면·양옆·뒷편)에는 쓰레기를 놓지 않습니다 */
   const type=trashType(t.typeId);if(!type)continue;
   const ty=this.ground(t.x,t.z);
   /* 1.7.1(#88041): 3D 도형 대신 진짜 일러스트 2D 빌보드 스프라이트(패러디 로고 박힌 콜라캔·페트병·커피컵…). */
   this.add('trashSprite',[t.x,ty+.56,t.z],[1.08,1.08,1],0xffffff,{chunkKey,trashKey:t.key,trashType:type.id,sprite:type.id,phase:(t.x*1.7+t.z*.91)%6.283});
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
  /* 1.6.2: 황금 에코백 — 줍는 순간 황금빛 반짝이가 별처럼 터집니다 */
  if(this.look&&this.look.pickFx==='gold'){
   for(let k=0;k<10;k++){const ang=k*.628+this.now*1.4,r=.28+(k%3)*.12;this.addFx('sphere',[x+Math.sin(ang)*r,y+Math.cos(ang*.7)*.22,z+Math.cos(ang)*r],[.06+(k%2)*.025,.06+(k%2)*.025,.06],k%3===0?0xffffff:(k%3===1?0xffe27a:0xffc94a),.55+(k%3)*.08,{fxKind:'rise',emis:.9});}
   this.addFx('cone',[x,y-.42,z],[1.35,.4,1.35],0xffe27a,.5,{fxKind:'ring',fxSize0:[1.35,.4,1.35],emis:.7});
  }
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
 /* 2.2: 외곽 다층 숲 메시 4개(전나무·둥근나무·나무줄기/통나무·숲속 디테일)를 놓습니다. 초록숨별에만. */
 spawnForestRing(){
  if(this.world.id!=='forest')return;
  const geo=forestRingBuild();
  const layers=[['fir','forestRing_fir',.07],['round','forestRing_round',.07],['wood','forestRing_wood',.09],['detail','forestRing_detail',.12]];
  for(const [key,shape,gloss] of layers){
   if(this.gl&&this.geos&&!this.geos[shape])this.geos[shape]=this.makeGeo(geo[key]);
   this.add(shape,[0,0,0],[1,1,1],0xffffff,{forestRing:true,ringLayer:key,useVC:true,geo:this.geos&&this.geos[shape],gloss,shine:24});
  }
 }
 placeFacilities(){
  const missions=MISSIONS.filter(m=>m.planet===this.world.id);
  /* 2.0(#88456 광장 정비): PLANET_SIZE 를 1.0 으로 되돌리고, 미션 기둥(r≥17)·큰 소품(r≥9)을 외곽으로 띄워
     중앙 광장(r<9)을 시원하게 열어 둡니다. 구도: 중앙(토끼) ↔ 오른쪽(상점+NPC) ↔ 왼쪽(별 전용 활동 1개). */
  const S=PLANET_SIZE;
  missions.forEach((m,i)=>{const angle=i*2.399+1.2,r=(17+(i%3)*10+(i>5?12:0))*S,x=Math.sin(angle)*r,z=Math.cos(angle)*r;
   this.addStation(i,[x,z],m);
  });
  const worldIndex=this.selected;
  const scenicKinds=['tree','coral','windmill','cottage','table','cottage','stargem'];
  /* 큰 소나무가 상점 정면을 가리지 않도록 숲의 큰 나무는 상점 뒤편(9.5,-4.5)으로 — 모두 r ≥ 9m 외곽. */
  /* 2.2: 초록숨별 큰 소나무는 상점 여유 공간(7.5m 박스) 밖(15.5,-11)으로 옮겨 상점 둘레를 시원하게 비웁니다. */
  const scenicPos=[[15.5,-11],[-12,8],[11,-3],[-11,-6],[12,11],[-10,10],[13,-8]].map(([x,z])=>[x*S,z*S]);
  const [px,pz]=scenicPos[worldIndex];this.spawn(scenicKinds[worldIndex],px,pz,this.world.id==='forest'?1.7*TREE_SCALE_25.outer:1.7,worldIndex*7);
  /* 벤치도 광장 바깥 외곽(r≥9)으로 — 상점 정면과 중앙을 비웁니다. */
  /* 2.2: 상점 바로 옆(6.9,7.5)에 있던 벤치를 쉼터 자리(9.8,8.2)로 옮겨 상점 둘레 8m 를 시원하게 비웁니다. */
  const b1=this.buildBench(9.8,8.2),b2=this.buildBench(-7.3,7.9);
  this.addStation(80,[b1[0],b1[1]+.42],null,'bench');this.addStation(81,[b2[0],b2[1]+.42],null,'bench');
  if(scenicKinds[worldIndex]==='tree')this.addStation(82,[px+1.7*S,pz],null,'water');
  if(scenicKinds[worldIndex]==='cottage')this.addStation(83,[px,pz+2.4*S],null,'knock');
  this.spawnButterflies();
  /* 2.2: 새 큰 상점(4.4,0.2) 뒤편에 겹쳐 있던 옛 작은 상점 기둥(91, 12,-11)은 삭제 — 상점 둘레 정리. */
  const recordAt=[-11*S,-12*S];this.addStation(90,recordAt,null,'record');this.addStation(92,[3*S,10*S],null,'play');
  /* 2.0(#88456): 🏡 내 집 진입 푯말 — 광장 바깥(2.4, 8.8) 로 옮겨 동선이 겹치지 않게. */
  this.spawnCozySign(2.4,8.8);this.addStation(93,[2.4,8.8],null,'cozy');
  /* 1.7.0: 별마다 큰 3D 상점 — 오른쪽(4.4, 0.2)에 테마별 상점 건물·입구 스테이션·앞마당 동물 점원 NPC. */
  this.spawnPlanetShop(this.world.id,PLANET_SHOPS.x,PLANET_SHOPS.z);this.addStation(94,[PLANET_SHOPS.x,PLANET_SHOPS.stationZ],null,'planetshop');
  /* 2.2: 초록숨별 숲속 친구 NPC 2명(버찌·부엉) — 장작터 옆·쉼터 벤치 옆 숲길. */
  this.spawnForestNpcs();
  /* 2.0(#88337/#88368): 학교·전통시장·횡단보도는 삭제 — 별마다 특색 활동 1개만 상점 반대편 왼쪽(-6.5, 1.5)에. */
  this.spots=[];
  const spot=STAR_ACTIVITIES[this.world.id];
  if(spot){this.spawnStarActivity(spot,spot.x,spot.z);this.addStation(95,[spot.x,spot.z],null,'spot');const st=this.stations[this.stations.length-1];if(st)st.spotId=spot.id}
  /* 2.0(#88466): 중앙 광장에서 상점·활동·내 집으로 이어지는 세 갈래 디딤돌 길 + 광장 가장자리 나무 이정표. */
  this.buildPlazaPaths();this.spawnPlazaSignpost();
}

/* ── 2.0: 별별 특색 3D 활동 스팟 (하나씩만 · #88337/#88368) ─────────────────────── */
spawnStarActivity(spot,x,z){
 const y=this.ground(x,z),K=spot.id;
 const A=(shape,px,py,pz,sx,sy,sz,color,extra={})=>this.add(shape,[x+px,y+py,z+pz],[sx,sy,sz],color,{spot:K,...extra});
 if(K==='forest'){
  /* 🪵 장작 줍기 — 장작 더미·그루터기·도끼 */
  A('disc',0,.05,0,1.8,.02,1.3,0x0a1a14,{alpha:.22,shadow:true});
  A('cylinder',-.25,.2,0,.34,1.4,.34,0x9c6d47,{gloss:.14,rot:[0,Math.PI/2],spin:.22});
  A('cylinder',.25,.2,.28,.34,1.4,.34,0x8f603e,{gloss:.14,rot:[0,Math.PI/2],spin:-.14});
  A('cylinder',.22,.2,-.28,.34,1.4,.34,0xa57650,{gloss:.14,rot:[0,Math.PI/2],spin:.36});
  A('cylinder',0,.48,-.02,.34,1.4,.34,0xb07e56,{gloss:.14,rot:[0,Math.PI/2],spin:.08});
  A('cylinder',.47,.2,.16,.28,.06,.28,0xe7c79f,{gloss:.1,rot:[0,Math.PI/2],spin:.22});
  A('cylinder',.47,.2,-.36,.28,.06,.28,0xe7c79f,{gloss:.1,rot:[0,Math.PI/2],spin:.36});
  A('cylinder',.72,.48,-.2,.28,.06,.28,0xf0d4ab,{gloss:.1,rot:[0,Math.PI/2],spin:.08});
  A('cylinder',1.02,.26,.22,.62,.52,.62,0x8a5d3d,{gloss:.14});
  A('cylinder',1.02,.55,.22,.56,.06,.56,0xd9b78e,{gloss:.12});
  A('post',1.02,.95,.3,.08,.9,.08,0xb08a63,{gloss:.15,rot:[.28,.5]});
  A('rbox',1.24,1.38,.32,.4,.28,.09,0xc4ccd6,{gloss:.5,spin:.5});
  A('cone',0,3.1,0,.32,.46,.32,0xffe27a,{emis:.55,gloss:.2,pulse:1,baseY:y+3.1});
 } else if(K==='ocean'){
  /* 🎣 낚시하기 — 작은 나무 방파제·낚싯대·물통·물고기 */
  A('disc',0,.04,0,1.5,.02,1.1,0x6fc1e3,{alpha:.5,shadow:true});
  A('rbox',0,.14,0,1.75,.18,.8,0xc79a6f,{gloss:.16});
  A('rbox',-.72,.1,-.3,.14,.36,.14,0x9b7654,{gloss:.12});
  A('rbox',.72,.1,.3,.14,.36,.14,0x9b7654,{gloss:.12});
  A('post',-.45,.95,.1,.07,1.5,.07,0xb18a62,{gloss:.15,rot:[-.32,.18]});
  A('rbox',-.02,1.7,.24,.06,.06,.06,0x8a6647,{gloss:.3});
  A('sphere',-.02,1.42,.3,.12,.14,.12,0xff7f7f,{gloss:.4,emis:.15});
  A('cylinder',.58,.36,.06,.4,.38,.4,0x7fb7d6,{gloss:.25});
  A('blob',.58,.63,.06,.2,.12,.12,0xffb38a,{gloss:.3});
  A('cone',0,3.1,0,.32,.46,.32,0x9fdcff,{emis:.55,gloss:.2,pulse:1,baseY:y+3.1});
 } else if(K==='wind'){
  /* 🪁 바람개비 돌리기 — 두 개의 알록달록 바람개비 */
  A('disc',0,.05,0,1.5,.02,1.2,0x0a1a14,{alpha:.2,shadow:true});
  A('blob',0,.08,0,.95,.24,.75,0x9fcb8c,{gloss:.08});
  for(const [ox,h,cols] of [[-.4,1.7,[0xffb3c7,0xffe38f,0xa9d8f0,0xb9e3a8]],[.42,1.35,[0xc9b6f0,0xfff0b8,0xffc7a8,0xa9e0d0]]]){
   A('post',ox,h/2,.02,.08,h,.08,0xb6997c,{gloss:.15});
   A('sphere',ox,h,.1,.16,.16,.14,0xfff5da,{gloss:.4});
   for(let k=0;k<4;k++){const a=k*Math.PI/2+.4;A('rbox',ox+Math.cos(a)*.26,h+Math.sin(a)*.26,.12,.46,.2,.06,cols[k],{gloss:.2,rot:[0,a]});}
  }
  A('cone',0,3.1,0,.32,.46,.32,0xfff0b8,{emis:.55,gloss:.2,pulse:1,baseY:y+3.1});
 } else if(K==='home'){
  /* 💼 아르바이트하기 — 작은 매점 카운터·금전함·간판 */
  A('disc',0,.05,0,1.7,.02,1.2,0x0a1a14,{alpha:.22,shadow:true});
  A('rbox',0,.56,0,1.7,.98,.7,0xe4c39c,{gloss:.16});
  A('rbox',0,1.08,0,1.86,.14,.82,0xc99e75,{gloss:.2});
  A('roof',0,1.72,-.05,1.7,.62,.86,0x6f9fc9,{gloss:.18});
  A('rbox',-.5,1.34,.18,.5,.3,.26,0x7f8794,{gloss:.3});
  A('rbox',-.5,1.52,.16,.34,.16,.05,0x9fe0b8,{gloss:.4,emis:.35});
  A('sphere',.42,1.24,.16,.22,.22,.08,0xffd96a,{gloss:.5,emis:.3});
  A('rbox',.42,1.24,.22,.1,.1,.03,0xf2b84a,{gloss:.4});
  A('rbox',.04,1.56,-.32,.8,.34,.06,0xfff4dc,{gloss:.14});
  A('cylinder',1.15,.2,-.1,.32,.4,.32,0xd7a97c,{gloss:.14});
  A('cylinder',1.15,.42,-.1,.28,.06,.28,0xf0d2ad,{gloss:.12});
  A('cone',0,3.1,0,.32,.46,.32,0xffe27a,{emis:.55,gloss:.2,pulse:1,baseY:y+3.1});
 } else if(K==='food'){
  /* 🧺 과일 따기 — 사과나무·사다리·과일 바구니 */
  A('disc',0,.05,0,1.8,.02,1.3,0x0a1a14,{alpha:.22,shadow:true});
  A('post',-.25,1.05,-.05,.3,2.1,.3,0x9a7250,{gloss:.12});
  A('blob',-.25,2.35,-.05,1.0,.86,.95,0x7fc48c,{gloss:.08});
  A('blob',.15,2.65,-.02,.7,.62,.7,0x94d19e,{gloss:.08});
  A('blob',-.72,2.5,.05,.62,.54,.62,0x6eb87f,{gloss:.08});
  for(const [ax,ay,az] of [[-.45,2.2,.42],[-.05,2.55,.42],[-.72,2.7,.35],[.22,2.3,.3]])A('sphere',ax,ay,az,.22,.22,.22,0xe8645e,{gloss:.35,emes:.12});
  A('post',.78,.85,.15,.06,1.7,.06,0xba8f62,{gloss:.15,rot:[0,.22]});
  A('post',1.02,.85,.15,.06,1.7,.06,0xba8f62,{gloss:.15,rot:[0,.22]});
  for(let k=0;k<4;k++)A('rbox',.9,.35+k*.36,.15,.34,.06,.08,0xd9b384,{gloss:.14});
  A('rbox',-.95,.22,.45,.52,.32,.38,0xcfa071,{gloss:.14});
  A('sphere',-.98,.44,.45,.24,.22,.24,0xec7c6c,{gloss:.35});
  A('sphere',-.78,.44,.52,.22,.2,.22,0xf2a25c,{gloss:.35});
  A('cone',0,3.1,0,.32,.46,.32,0xffdf8a,{emis:.55,gloss:.2,pulse:1,baseY:y+3.1});
 } else if(K==='sharing'){
  /* 💌 나눔 우체통 정리 — 큰 빨간 우체통·편지 더미·소포 */
  A('disc',0,.05,0,1.6,.02,1.2,0x0a1a14,{alpha:.22,shadow:true});
  A('post',0,.95,0,.16,1.9,.16,0x9b7b63,{gloss:.12});
  A('rbox',0,2.2,0,1.05,.9,.8,0xe36f5e,{gloss:.16});
  A('sphere',0,2.64,0,1.02,.5,.76,0xd95d4d,{gloss:.16});
  A('rbox',0,2.24,.42,.56,.1,.06,0x5f3d38,{gloss:.18});
  A('rbox',.2,2.02,.43,.3,.2,.04,0xfff6e6,{gloss:.12});
  A('sphere',-.28,2.24,.44,.2,.18,.06,0xff8f8f,{gloss:.4,emis:.2});
  A('rbox',-.65,.18,.35,.5,.34,.4,0xe2c8a4,{gloss:.12});
  A('rbox',-.62,.52,.35,.56,.16,.3,0xfff8ea,{gloss:.1,spin:.15});
  A('rbox',.62,.15,.3,.44,.28,.36,0xbfe0d2,{gloss:.12});
  A('cone',0,3.35,0,.32,.46,.32,0xffd9a0,{emis:.55,gloss:.2,pulse:1,baseY:y+3.35});
 } else {
  /* 🔭 별자리 관측하기 — 삼각대 망원경·별빛 */
  A('disc',0,.05,0,1.5,.02,1.1,0x0a1a14,{alpha:.24,shadow:true});
  for(const a of [0,2.094,4.189])A('post',Math.cos(a)*.22,.5,Math.sin(a)*.22,.08,1.05,.08,0x8a8fa8,{gloss:.2,rot:[-Math.cos(a)*.32,Math.sin(a)*.32]});
  A('cylinder',0,1.0,0,.2,.5,.2,0xb9c2d6,{gloss:.35});
  A('cylinder',0,1.36,0,.34,1.15,.34,0x6c7fa8,{gloss:.4,rot:[1.05,.25]});
  A('cylinder',0,1.72,.47,.4,.14,.4,0xf6d77a,{gloss:.5,emis:.35,rot:[1.05,.25]});
  A('sphere',0,1.78,.53,.2,.2,.08,0xfff4c2,{gloss:.5,emis:.6});
  A('gem',.95,.88,-.4,.3,.7,.3,0xbfe4ff,{gloss:.7,emis:.35});
  A('cone',0,3.1,0,.32,.46,.32,0xcfe4ff,{emis:.55,gloss:.2,pulse:1,baseY:y+3.1});
 }
 this.spots.push({id:K,world:K,x,z,y,anchor:[x,y+1.9,z]});
}
/* 별별 특색 활동을 화면에서 누르면 1탭 활동을 엽니다. */
spotAtScreen(x,y){
 const list=this.spots||[];if(!list.length)return null;
 let best=null;
 for(const s of list){const c=this.project(s.anchor);if(!c)continue;const d=Math.hypot(c.x-x,c.y-y);if(!best||d<best.d)best={s,d}}
 const radius=Math.max(this.w*.1,this.h*.09,54);
 return best&&best.d<radius?best.s:null;
}
/* ── 2.0: 🛤️ 세 갈래 디딤돌 길(중앙 → 상점 · 활동 · 내 집 푯말) + 나무 이정표(#88466) ── */
buildPlazaPaths(){
 const stone=(x,z,i,w=.36,h=.55)=>{
  const y=this.ground(x,z),rx=.28+.13*hash(i*3,7,5),rz=.22+.1*hash(i*5,11,9);
  this.add('blob',[x,y+.035,z],[rx,.055,rz],[0xdcd3c2,0xcfc5b2,0xe6dccb][i%3],{gloss:.22,shine:40,spin:i*1.1});
  void w;void h;
 };
 const line=(from,to,count,off=0)=>{
  for(let i=0;i<count;i++){
   const t=(i+.5)/count,px=from[0]+(to[0]-from[0])*t,pz=from[1]+(to[1]-from[1])*t;
   const dx=to[0]-from[0],dz=to[1]-from[1],len=Math.hypot(dx,dz)||1,wob=Math.sin(t*Math.PI)*.28*Math.sin(i*2.3+off);
   stone(px-dz/len*wob,pz+dx/len*wob,i+Math.round(off*10));
  }
 };
 const shop=[PLANET_SHOPS.x,PLANET_SHOPS.z+1.5];          /* 상점 입구 앞 */
 const act=[STAR_ACTIVITIES[this.world.id]?.x??-6.5,STAR_ACTIVITIES[this.world.id]?.z??1.5];
 const homeSign=[2.4,8.4];                                /* 내 집 푯말(2.4, 8.8) 앞까지 */
 line([.7,.5],shop,6,.3);line([-.7,.4],act,7,1.4);line([.2,.9],homeSign,9,2.2);
}
spawnPlazaSignpost(){
 /* 광장 가장자리(1.7, 9.2)의 귀여운 나무 이정표 — 오른쪽 상점 · 왼쪽 활동 · 앞쪽 내 집 방향을 보여 줍니다. */
 const x=1.7,z=9.2,y=this.ground(x,z);
 const A=(shape,px,py,pz,sx,sy,sz,color,extra={})=>this.add(shape,[x+px,y+py,z+pz],[sx,sy,sz],color,{plazaSign:true,...extra});
 const theme=SHOP_THEMES[this.world.id]||SHOP_THEMES.forest;
 const act=STAR_ACTIVITIES[this.world.id];
 A('disc',0,.05,0,.7,.02,.7,0x0a1a14,{alpha:.22,shadow:true});
 A('post',0,.95,0,.15,1.9,.15,0xa07c5f,{gloss:.12});
 A('roof',0,1.98,0,.5,.22,.3,0xc98d66,{gloss:.15});
 const boards=[
  {tx:PLANET_SHOPS.x-x,tz:PLANET_SHOPS.z-z,h:1.58,c:theme.roof,tip:0xfff3c9},
  {tx:(act?.x??-6.5)-x,tz:(act?.z??1.5)-z,h:1.23,c:0xe89a6a,tip:0xfff3c9},
  {tx:2.4-x,tz:8.8-z,h:.88,c:0xd9795c,tip:0xffe6b8},
 ];
 boards.forEach((b,i)=>{
  const ang=Math.atan2(-b.tz,b.tx);
  A('rbox',Math.cos(ang)*.28,b.h,Math.sin(ang)*.28,.78,.2,.08,b.c,{gloss:.16,spin:ang});
  A('cone',Math.cos(ang)*.74,b.h,Math.sin(ang)*.74,.24,.2,.1,b.tip,{gloss:.2,spin:ang,rot:[0,-Math.PI/2]});
  A('sphere',Math.cos(ang)*.2,b.h,Math.sin(ang)*.2+.05,.1,.1,.06,b.tip,{gloss:.4,emis:.25});
  void i;
 });
}
/* ── 1.7.0: 별마다 큰 3D 상점 건물(테마 색은 SHOP_THEMES) + 2.0 앞마당 동물 점원 NPC ── */
spawnPlanetShop(worldId,x,z){
 const theme=SHOP_THEMES[worldId]||SHOP_THEMES.forest,y=this.ground(x,z),key='planetShop_'+worldId;
 if(this.gl&&this.geos){
  if(!this.geos[key+'_body'])this.geos[key+'_body']=this.makeGeo(planetShopBodyGeo(theme));
  if(!this.geos[key+'_glow'])this.geos[key+'_glow']=this.makeGeo(planetShopGlowGeo(theme));
 }
 this.add('disc',[x,y+.06,z],[3.5,.02,2.8],0x0a1a14,{alpha:.24,shadow:true,planetShop:worldId,planetShopPart:'shadow'});
 this.add(key+'_body',[x,y,z],[1,1,1],0xffffff,{useVC:true,planetShop:worldId,planetShopPart:'body',gloss:.14});
 this.add(key+'_glow',[x,y,z],[1,1,1],0xffffff,{useVC:true,planetShop:worldId,planetShopPart:'glow',gloss:.3,emis:.62});
 this.planetShop={worldId,x,z,y,anchor:[x,y+2.2,z]};
 this.spawnShopNpc(worldId,x+1.5,z+2.05);
}
/* 2.0(#88337 · IMG_6214·IMG_6215): 상점 입구 앞 테마별 귀여운 동물 점원 NPC(머리 위 이름표는 main.js). */
spawnShopNpc(worldId,x,z){
 const npc=SHOP_NPCS[worldId];if(!npc)return;
 const y=this.ground(x,z),K=worldId;
 const A=(shape,px,py,pz,sx,sy,sz,color,extra={})=>this.add(shape,[x+px,y+py,z+pz],[sx,sy,sz],color,{npc:K,npcKind:npc.species,...extra});
 const eye=(ex)=>A('sphere',ex,.98,.27,.075,.09,.06,0x2c2f3c,{gloss:1,shine:80});
 const glint=(ex)=>A('sphere',ex+.018,1.0,.3,.026,.026,.02,0xffffff,{emis:.85});
 const cheeks=(ex)=>A('sphere',ex,.9,.22,.1,.065,.05,0xf6b3c2,{gloss:.1});
 A('disc',0,.035,0,.42,.02,.4,0x0a1a14,{alpha:.26,shadow:true});
 if(K==='forest'){ /* 🐿️ 다람쥐 도토리 */
  A('pear',0,.42,0,.56,.76,.52,0xb9805a,{gloss:.2});
  A('sphere',0,.84,0,.58,.54,.54,0xb9805a,{gloss:.2});
  A('sphere',0,.72,.22,.36,.32,.2,0xf3e2c8,{gloss:.18});
  A('cone',-.2,1.12,.02,.16,.26,.12,0x9a6846,{gloss:.15});
  A('cone',.2,1.12,.02,.16,.26,.12,0x9a6846,{gloss:.15});
  A('blob',0,.36,-.4,.36,.62,.3,0xc48a60,{gloss:.15,rot:[.5,0]});
  A('sphere',.24,.36,-.42,.34,.36,.32,0xa96f4c,{gloss:.15});
  eye(-.12);eye(.12);glint(-.12);glint(.12);cheeks(-.22);cheeks(.22);
  A('sphere',0,.84,.27,.1,.08,.07,0x5f3d38,{gloss:.4});
  A('sphere',-.3,.46,.18,.18,.16,.16,0xd9a25b,{gloss:.3});
  A('cone',-.3,.56,.18,.14,.14,.12,0x7c5a3a,{gloss:.2});
 } else if(K==='ocean'){ /* 🦦 수달 물결이 */
  A('pear',0,.42,0,.58,.78,.52,0x9a7a66,{gloss:.2});
  A('sphere',0,.86,0,.58,.52,.54,0x9a7a66,{gloss:.2});
  A('sphere',0,.74,.22,.38,.3,.2,0xf1dfcb,{gloss:.18});
  A('sphere',-.22,1.06,0,.18,.16,.14,0x8a6a59,{gloss:.15});
  A('sphere',.22,1.06,0,.18,.16,.14,0x8a6a59,{gloss:.15});
  A('blob',0,.26,-.42,.3,.28,.52,0x8a6a59,{gloss:.15});
  eye(-.12);eye(.12);glint(-.12);glint(.12);cheeks(-.22);cheeks(.22);
  A('sphere',0,.8,.27,.11,.085,.07,0x4a3a34,{gloss:.4});
  A('rbox',-.26,.76,.24,.2,.03,.03,0xfff4e2,{gloss:.1,rot:[0,.25]});
  A('rbox',.26,.76,.24,.2,.03,.03,0xfff4e2,{gloss:.1,rot:[0,-.25]});
  A('sphere',.33,.42,.22,.2,.16,.16,0xf7c8cf,{gloss:.35});
 } else if(K==='wind'){ /* 🐑 구름양 솜이 */
  for(const [ox,oy,oz,s] of [[0,.52,0,.5],[-.28,.46,.05,.34],[.28,.46,.05,.34],[0,.8,0,.46],[-.2,.72,-.08,.32],[.2,.72,-.08,.32]])A('sphere',ox,oy,oz,s,s*.9,s,0xfaf8f4,{gloss:.1});
  A('sphere',0,.78,.28,.44,.4,.3,0xf2e3d4,{gloss:.2});
  A('cone',-.26,.96,.18,.16,.22,.1,0xcdb6e8,{gloss:.15,rot:[0,.5]});
  A('cone',.26,.96,.18,.16,.22,.1,0xcdb6e8,{gloss:.15,rot:[0,-.5]});
  eye(-.1);eye(.1);glint(-.1);glint(.1);
  A('sphere',0,.72,.43,.09,.075,.06,0xe89aae,{gloss:.4});
  for(const sx of [-.16,.16])A('post',sx,.12,.14,.07,.26,.07,0x8a7f74,{gloss:.12});
 } else if(K==='home'){ /* 🐱 고양이 달님 */
  A('pear',0,.42,0,.54,.76,.5,0xdcd3c8,{gloss:.2});
  A('sphere',0,.84,0,.58,.52,.54,0xdcd3c8,{gloss:.2});
  A('sphere',0,.72,.22,.34,.28,.18,0xf6efe4,{gloss:.18});
  A('cone',-.2,1.12,.02,.2,.28,.14,0xdcd3c8,{gloss:.15,rot:[0,.22]});
  A('cone',.2,1.12,.02,.2,.28,.14,0xdcd3c8,{gloss:.15,rot:[0,-.22]});
  A('cone',-.19,1.11,.06,.1,.16,.06,0xf3c6d4,{gloss:.1,rot:[0,.22]});
  A('cone',.19,1.11,.06,.1,.16,.06,0xf3c6d4,{gloss:.1,rot:[0,-.22]});
  A('limb',0,.4,-.34,.16,.9,.16,0xd2c8bc,{gloss:.18,rot:[.6,0]});
  eye(-.12);eye(.12);glint(-.12);glint(.12);cheeks(-.22);cheeks(.22);
  A('sphere',0,.79,.27,.08,.065,.06,0xee9fb2,{gloss:.4});
  A('sphere',0,1.02,.27,.13,.12,.05,0xffe27a,{gloss:.4,emis:.55});
 } else if(K==='food'){ /* 🐻 곰 꿀단지 */
  A('pear',0,.42,0,.62,.8,.56,0xa8764f,{gloss:.2});
  A('sphere',0,.86,0,.62,.56,.56,0xa8764f,{gloss:.2});
  A('sphere',0,.74,.24,.36,.28,.2,0xf2dfc4,{gloss:.18});
  A('sphere',-.24,1.12,0,.22,.22,.16,0xa8764f,{gloss:.15});
  A('sphere',.24,1.12,0,.22,.22,.16,0xa8764f,{gloss:.15});
  A('sphere',-.24,1.12,.07,.11,.11,.08,0xe2b99a,{gloss:.1});
  A('sphere',.24,1.12,.07,.11,.11,.08,0xe2b99a,{gloss:.1});
  eye(-.12);eye(.12);glint(-.12);glint(.12);cheeks(-.22);cheeks(.22);
  A('sphere',0,.8,.29,.1,.08,.07,0x4a342a,{gloss:.4});
  A('cylinder',.36,.3,.2,.32,.36,.32,0xe8b04a,{gloss:.25});
  A('cylinder',.36,.5,.2,.28,.06,.28,0xf6d27a,{gloss:.25});
  A('rbox',.36,.32,.37,.18,.1,.03,0xfff4d6,{gloss:.1});
 } else if(K==='sharing'){ /* 🐶 시바 콩이 */
  A('pear',0,.42,0,.56,.76,.52,0xe0a25e,{gloss:.2});
  A('sphere',0,.84,0,.58,.52,.54,0xe0a25e,{gloss:.2});
  A('sphere',0,.72,.22,.36,.3,.2,0xfbf1e2,{gloss:.18});
  A('sphere',-.22,.7,.2,.18,.16,.12,0xfbf1e2,{gloss:.15});
  A('sphere',.22,.7,.2,.18,.16,.12,0xfbf1e2,{gloss:.15});
  A('cone',-.2,1.12,.02,.18,.26,.13,0xe0a25e,{gloss:.15});
  A('cone',.2,1.12,.02,.18,.26,.13,0xe0a25e,{gloss:.15});
  A('blob',0,.6,-.36,.3,.34,.3,0xe0a25e,{gloss:.15});
  A('sphere',.08,.78,-.4,.2,.2,.18,0xf3d3a8,{gloss:.12});
  eye(-.12);eye(.12);glint(-.12);glint(.12);
  A('sphere',0,.79,.28,.09,.075,.06,0x4a342a,{gloss:.4});
  A('sphere',0,.69,.3,.06,.05,.04,0xe88a9a,{gloss:.3});
 } else { /* 🦉 부엉이 별지기 */
  A('pear',0,.5,0,.62,.96,.56,0x7d6c9e,{gloss:.2});
  A('sphere',0,.52,.2,.42,.56,.22,0xe9e1f4,{gloss:.18});
  A('sphere',-.15,.92,.2,.28,.28,.18,0xfdf8ef,{gloss:.25});
  A('sphere',.15,.92,.2,.28,.28,.18,0xfdf8ef,{gloss:.25});
  A('sphere',-.15,.92,.3,.11,.13,.07,0x2c2f3c,{gloss:1,shine:80});
  A('sphere',.15,.92,.3,.11,.13,.07,0x2c2f3c,{gloss:1,shine:80});
  A('sphere',-.13,.94,.34,.03,.03,.02,0xffffff,{emis:.85});
  A('sphere',.17,.94,.34,.03,.03,.02,0xffffff,{emis:.85});
  A('cone',0,.82,.3,.12,.16,.12,0xf2b84a,{gloss:.3,rot:[.5,0]});
  A('cone',-.24,1.06,.02,.14,.22,.1,0x6a5a8a,{gloss:.15,rot:[0,.4]});
  A('cone',.24,1.06,.02,.14,.22,.1,0x6a5a8a,{gloss:.15,rot:[0,-.4]});
  A('blob',-.36,.52,0,.18,.56,.4,0x6a5a8a,{gloss:.18,rot:[0,.25]});
  A('blob',.36,.52,0,.18,.56,.4,0x6a5a8a,{gloss:.18,rot:[0,-.25]});
  A('sphere',.22,.66,.2,.1,.1,.05,0xffe27a,{gloss:.4,emis:.6});
  for(const sx of [-.14,.14])A('cone',sx,.08,.14,.1,.14,.1,0xf2b84a,{gloss:.2});
 }
 this.planetNpc={worldId,name:npc.name,species:npc.species,emoji:npc.emoji,x,z,y,anchor:[x,y+1.85,z]};
}
/* ── 2.2: 초록숨별 숲속 친구 NPC 2명(버찌 여우 · 부엉 부엉이) ────────────────────────────
   상점 점원과 같은 구형 몸·머리·귀 조형으로 귀엽게 만들고, 부품마다 npcLocal(중심 기준 상대 좌표)을
   저장해 두었다가 플레이어 쪽으로 고개를 돌리고 인사할 때 통통 뛰며 살랑 흔들리게 합니다. */
spawnForestNpcs(){
 this.forestNpcs=[];
 if(this.world.id!=='forest')return;
 for(const def of FOREST_NPCS){
  const y=this.ground(def.x,def.z),parts=[];
  const A=(shape,px,py,pz,sx,sy,sz,color,extra={})=>{
   const o=this.add(shape,[def.x+px,y+py,def.z+pz],[sx,sy,sz],color,{forestNpc:def.id,forestNpcPart:true,npcLocal:[px,py,pz],...extra});
   parts.push(o);return o;
  };
  const shadow=this.add('disc',[def.x,y+.035,def.z],[.44,.02,.42],0x0a1a14,{alpha:.26,shadow:true,forestNpcShadow:def.id});
  const eye=(ex)=>A('sphere',ex,.98,.27,.075,.09,.06,0x2c2f3c,{gloss:1,shine:80});
  const glint=(ex)=>A('sphere',ex+.018,1.0,.3,.026,.026,.02,0xffffff,{emis:.85});
  const cheeks=(ex)=>A('sphere',ex,.9,.22,.1,.065,.05,0xf6b3c2,{gloss:.1});
  if(def.id==='fox'){ /* 🦊 여우 버찌 */
   A('pear',0,.44,0,.56,.78,.52,0xe58e4a,{gloss:.2});
   A('sphere',0,.86,0,.58,.54,.54,0xe58e4a,{gloss:.2});
   A('sphere',0,.73,.22,.36,.3,.2,0xfff6ea,{gloss:.18});
   A('cone',-.21,1.14,.02,.2,.3,.13,0xe58e4a,{gloss:.15,rot:[0,.2]});
   A('cone',.21,1.14,.02,.2,.3,.13,0xe58e4a,{gloss:.15,rot:[0,-.2]});
   A('cone',-.21,1.13,.06,.1,.17,.06,0x5f3d38,{gloss:.1,rot:[0,.2]});
   A('cone',.21,1.13,.06,.1,.17,.06,0x5f3d38,{gloss:.1,rot:[0,-.2]});
   A('blob',0,.5,-.42,.4,.52,.42,0xe58e4a,{gloss:.15,rot:[.6,0]});
   A('sphere',.16,.66,-.62,.24,.24,.24,0xfff6ea,{gloss:.15});
   eye(-.12);eye(.12);glint(-.12);glint(.12);cheeks(-.22);cheeks(.22);
   A('sphere',0,.8,.29,.1,.08,.07,0x3b2a26,{gloss:.4});
   A('sphere',-.28,.46,.16,.18,.16,.16,0xe58e4a,{gloss:.25});
   A('sphere',.28,.46,.16,.18,.16,.16,0xe58e4a,{gloss:.25});
  }else{ /* 🦉 부엉이 부엉 */
   A('pear',0,.5,0,.62,.98,.56,0x8a7a6a,{gloss:.2});
   A('sphere',0,.52,.2,.42,.56,.22,0xf3ead9,{gloss:.18});
   A('sphere',-.15,.92,.2,.28,.28,.18,0xfdf8ef,{gloss:.25});
   A('sphere',.15,.92,.2,.28,.28,.18,0xfdf8ef,{gloss:.25});
   A('sphere',-.15,.92,.3,.11,.13,.07,0x2c2f3c,{gloss:1,shine:80});
   A('sphere',.15,.92,.3,.11,.13,.07,0x2c2f3c,{gloss:1,shine:80});
   A('sphere',-.13,.94,.34,.03,.03,.02,0xffffff,{emis:.85});
   A('sphere',.17,.94,.34,.03,.03,.02,0xffffff,{emis:.85});
   A('cone',0,.82,.3,.12,.16,.12,0xf2b84a,{gloss:.3,rot:[.5,0]});
   A('cone',-.24,1.08,.02,.14,.24,.1,0x7a6858,{gloss:.15,rot:[0,.4]});
   A('cone',.24,1.08,.02,.14,.24,.1,0x7a6858,{gloss:.15,rot:[0,-.4]});
   A('blob',-.36,.52,0,.18,.58,.4,0x6f5f52,{gloss:.18,rot:[0,.25]});
   A('blob',.36,.52,0,.18,.58,.4,0x6f5f52,{gloss:.18,rot:[0,-.25]});
   A('sphere',0,.68,.27,.22,.18,.12,0x9fc98f,{gloss:.2});
   for(const sx of [-.14,.14])A('cone',sx,.08,.14,.1,.14,.1,0xf2b84a,{gloss:.2});
  }
  const npc={id:def.id,world:def.world,name:def.name,species:def.species,emoji:def.emoji,x:def.x,z:def.z,y,
   face:def.face||0,ang:def.face||0,anchor:[def.x,y+1.9,def.z],parts,def,shadow,greetUntil:0,nextGreetAt:0,lineIndex:0,line:def.lines[0]};
  this.forestNpcs.push(npc);
 }
}
/* 숲속 친구가 다음 인사 한 마디를 합니다(머리 위 말풍선·대화창에 같이 씁니다). */
forestNpcSay(id){
 const n=(this.forestNpcs||[]).find(n=>n.id===id);if(!n)return null;
 const d=n.def||FOREST_NPCS.find(x=>x.id===id);
 /* 2.5: 같이 산책 중이면 '같이 걷기' 전용 한 줄, 평소에는 인사 한 줄 */
 const pool=n.follow&&d&&d.follow&&d.follow.length?d.follow:(d&&d.lines&&d.lines.length?d.lines:['안녕!']);
 n.line=pool[(n.lineIndex||0)%pool.length];n.lineIndex=(n.lineIndex||0)+1;
 n.greetUntil=this.now+2.6;n.nextGreetAt=Math.max(n.nextGreetAt||0,this.now+(n.follow?11:8));
 return {id:n.id,name:n.name,species:n.species,emoji:n.emoji,line:n.line,walking:!!n.follow};
}
/* ── 2.5(2027-01-03 사용자 지시 "같이 산책하기 구동되게"): 숲속 친구와 같이 산책 ─────────────────────
   대화창의 [같이 걸을게] → 그 친구가 토끼 뒤옆(약 1.4m)을 쫄랑쫄랑 따라오고, 걸을 땐 깡충깡충 뛰며
   가끔 한 줄 말풍선을 띄웁니다. [그만 걷기] → 원래 자리(장작터·쉼터)로 돌아갑니다. 한 번에 한 친구만. */
forestNpcFollow(id){
 if(this.world.id!=='forest')return null;
 const n=(this.forestNpcs||[]).find(v=>v.id===id);if(!n)return null;
 for(const o of this.forestNpcs)if(o!==n&&o.follow){o.follow=false;o.returning=true;o.tx=o.def.x;o.tz=o.def.z}
 n.follow=true;n.returning=false;n.walkT=0;n.tx=null;n.tz=null;n.nextGreetAt=Math.max(n.nextGreetAt||0,this.now+2.5);
 return {id:n.id,name:n.name,species:n.species,emoji:n.emoji,walking:true};
}
forestNpcStop(id){
 const n=(this.forestNpcs||[]).find(v=>v.id===id||(id==null&&v.follow));if(!n||!n.follow)return null;
 n.follow=false;n.returning=true;n.walkT=0;n.tx=n.def.x;n.tz=n.def.z;
 return {id:n.id,name:n.name,species:n.species,emoji:n.emoji,walking:false};
}
forestNpcWalking(){const n=(this.forestNpcs||[]).find(v=>v.follow);return n?n.id:null}
/* ── 2.5: 😈 휙휙 — 쓰레기 버리는 빌런 너구리 3D 모형(검은 안대·뾰족 귀·보랏빛 망토·줄무늬 꼬리) ───────── */
spawnVillain(){
 this.villain=null;
 if(this.world.id!=='forest')return;
 const D=VILLAIN_NPC,x=D.spawn.x,z=D.spawn.z,y=this.ground(x,z),parts=[];
 const A=(shape,px,py,pz,sx,sy,sz,color,extra={})=>{
  const o=this.add(shape,[x+px,y+py,z+pz],[sx,sy,sz],color,{villain:true,villainPart:true,npcLocal:[px,py,pz],...extra});
  parts.push(o);return o;
 };
 const shadow=this.add('disc',[x,y+.035,z],[.46,.02,.44],0x0a1a14,{alpha:.28,shadow:true,villainShadow:true});
 /* 몸통·배·머리 — 회색 털에 검은 안대, 반짝이는 눈, 뾰족한 두 귀, 보랏빛 망토, 몰래 든 쓰레기 봉지 */
 A('pear',0,.44,0,.58,.8,.54,0x6f6a78,{gloss:.2});
 A('sphere',0,.52,.2,.32,.4,.2,0xbdb7c4,{gloss:.16});
 A('sphere',0,.9,0,.6,.56,.56,0x777282,{gloss:.2});
 A('sphere',0,.9,.12,.5,.17,.44,0x241f2c,{gloss:.5,shine:40});
 A('sphere',-.13,.94,.3,.085,.1,.06,0xfff7e0,{gloss:.9,shine:80,emis:.25});
 A('sphere',.13,.94,.3,.085,.1,.06,0xfff7e0,{gloss:.9,shine:80,emis:.25});
 A('sphere',-.13,.94,.34,.04,.05,.03,0x1a1520,{gloss:1,shine:80});
 A('sphere',.13,.94,.34,.04,.05,.03,0x1a1520,{gloss:1,shine:80});
 A('cone',-.22,1.2,.02,.2,.3,.14,0x5d5868,{gloss:.15,rot:[0,.25]});
 A('cone',.22,1.2,.02,.2,.3,.14,0x5d5868,{gloss:.15,rot:[0,-.25]});
 A('cone',-.22,1.19,.06,.1,.16,.06,0x2a2434,{gloss:.1,rot:[0,.25]});
 A('cone',.22,1.19,.06,.1,.16,.06,0x2a2434,{gloss:.1,rot:[0,-.25]});
 A('sphere',0,.8,.3,.11,.09,.07,0x2a2434,{gloss:.5});
 A('cone',0,1.1,-.3,.5,.6,.24,0x3b2a5e,{gloss:.18,rot:[-.35,0]});
 A('blob',0,.5,-.42,.42,.5,.4,0x4a3572,{gloss:.15,rot:[.5,0]});
 A('blob',-.34,.46,.12,.18,.16,.16,0x6f6a78,{gloss:.25});
 A('blob',.34,.46,.12,.18,.16,.16,0x6f6a78,{gloss:.25});
 A('blob',.5,.62,.1,.2,.2,.2,0x8a8f6a,{gloss:.12});
 A('blob',-.5,.6,-.1,.2,.2,.2,0x5b6a7b,{gloss:.12});
 A('blob',.28,.5,-.5,.24,.24,.24,0x6f6a78,{gloss:.2});
 A('blob',.44,.62,-.66,.22,.22,.22,0x241f2c,{gloss:.2});
 A('blob',.58,.76,-.8,.2,.2,.2,0x6f6a78,{gloss:.2});
 A('blob',.7,.9,-.94,.17,.17,.17,0x241f2c,{gloss:.2});
 this.villain={id:D.id,name:D.name,species:D.species,emoji:D.emoji,x,z,y,ang:.6,anchor:[x,y+1.72,z],parts,shadow,
  mode:'wander',tx:null,tz:null,tossAt:0,nextTossAt:this.now+villainFirstTossMs()/1000,cooldownUntil:0,hopUntil:0,fleeUntil:0};
}
/* 빌런을 목표 자리(tx,tz)로 한 프레임만큼 옮깁니다(광장 외곽 r 12~34m 링 밖으로는 나가지 않게). 움직였으면 true. */
moveVillainTo(dt,tx,tz,speed){
 const v=this.villain,D=VILLAIN_NPC,dx=tx-v.x,dz=tz-v.z,d=Math.hypot(dx,dz);
 if(d<.04)return false;
 const st=Math.min(d,speed*dt);v.x+=dx/d*st;v.z+=dz/d*st;
 const rr=Math.hypot(v.x,v.z);
 if(rr<D.ringMin&&rr>0){const k=D.ringMin/rr;v.x*=k;v.z*=k}
 else if(rr>D.ringMax){const k=D.ringMax/rr;v.x*=k;v.z*=k}
 v.y=this.ground(v.x,v.z);
 const want=Math.atan2(dx,dz),dd=Math.atan2(Math.sin(want-v.ang),Math.cos(want-v.ang));v.ang+=dd*(1-Math.exp(-dt*8));
 return true;
}
/* 2.5: 😈 휙휙 행동 루프 — 슬금슬금 산책(r 12~34m) → 18~28초마다 멈춰 말풍선 + 쓰레기 톡 → 도망 */
updateVillain(dt){
 const v=this.villain;if(!v)return;
 const D=VILLAIN_NPC,t=this.now,a=this.avatar||{x:0,z:0},rand=this._rand||Math.random;
 let moving=false;
 if(v.mode==='toss'){
  /* 멈춰 선 채 조금 통통거리다가 windup 뒤에 재활용 쓰레기 1개를 톡 떨어뜨리고 도망갑니다. */
  if(t>=v.tossAt){
   v.lastDrop=!!this.dropVillainTrash(v.x,v.z);
   v.mode='flee';v.fleeUntil=t+D.fleeMs/1000;
   const sp=villainPickSpot(rand,a,9,{x:v.x,z:v.z});v.tx=sp.x;v.tz=sp.z;
   v.nextTossAt=t+villainTossIntervalMs(rand)/1000;
  }
 }else if(v.mode==='flee'){
  moving=this.moveVillainTo(dt,v.tx??v.x,v.tz??v.z,D.fleeSpeed);
  if(t>=v.fleeUntil||!moving){v.mode='wander';v.tx=null;v.tz=null}
 }else{
  if(v.tx==null||v.tz==null||Math.hypot(v.tx-v.x,v.tz-v.z)<.3){const sp=villainPickSpot(rand,null,0,{x:v.x,z:v.z});v.tx=sp.x;v.tz=sp.z}
  moving=this.moveVillainTo(dt,v.tx,v.tz,D.wanderSpeed);
  if(t>=v.nextTossAt){
   v.mode='toss';v.tossAt=t+D.windupMs/1000;
   this.cb.onVillainSay?.({id:v.id,name:v.name,species:v.species,emoji:v.emoji,text:D.lineToss,kind:'toss'});
  }
 }
 const left=v.hopUntil-t;
 const walkHop=moving?Math.abs(Math.sin(t*10.5))*.11:0;
 const hop=left>0?Math.abs(Math.sin(left*11))*.24*Math.min(1,left/.3):walkHop+Math.sin(t*1.9+v.x)*.02+.02;
 const wig=left>0?Math.sin(left*16)*.16*Math.min(1,left/.3):0;
 const ca=Math.cos(v.ang),sa=Math.sin(v.ang);
 for(const m of v.parts){const l=m.npcLocal;
  m.pos[0]=v.x+l[0]*ca+l[2]*sa+ca*wig;
  m.pos[1]=v.y+l[1]+hop;
  m.pos[2]=v.z-l[0]*sa+l[2]*ca-sa*wig;
  m.spin=v.ang;
 }
 v.anchor=[v.x,v.y+1.72+hop,v.z];
 if(v.shadow){v.shadow.pos[0]=v.x;v.shadow.pos[1]=v.y+.035;v.shadow.pos[2]=v.z}
}
/* 빌런이 떨어뜨리는 재활용 쓰레기 1개 — 동시에 VILLAIN_NPC.maxLitter(12)개까지만, 일반 쓰레기처럼 주울 수 있습니다. */
dropVillainTrash(x,z){
 const D=VILLAIN_NPC;
 if(!this.trash)this.trash=[];
 if(this.trash.filter(t=>t.villain).length>=D.maxLitter)return null;
 if(Math.hypot(x,z)>PLANET_WALK_RADIUS-TRASH_WALK_MARGIN)return null;
 const seq=(this._villainSeq||0)+1;this._villainSeq=seq;
 const typeId=D.litterIds[(seq-1)%D.litterIds.length],type=trashType(typeId);if(!type)return null;
 const tx=Math.round(x*100)/100,tz=Math.round(z*100)/100,ty=this.ground(tx,tz);
 const key=`villain:${this.world.id}:${this.trashRound||0}:${seq}`,chunkKey=`${Math.floor(tx/CHUNK)},${Math.floor(tz/CHUNK)}`;
 this.add('trashSprite',[tx,ty+.56,tz],[1.08,1.08,1],0xffffff,{chunkKey,trashKey:key,trashType:type.id,sprite:type.id,phase:(tx*1.7+tz*.91)%6.283,villain:true});
 this.trash.push({key,typeId:type.id,x:tx,z:tz,chunkKey,villain:true});
 return {key,typeId:type.id,x:tx,z:tz};
}
/* 화면에서 누른 자리에 😈 빌런이 있는지 찾습니다. */
villainAtScreen(x,y){
 const v=this.villain;if(!v)return null;
 const c=this.project(v.anchor);if(!c)return null;
 const radius=Math.max(this.w*.08,this.h*.08,54);
 return Math.hypot(c.x-x,c.y-y)<radius?v:null;
}
/* 빌런 탭: 깜짝 놀라 통통 뛰고 도망 + (쿨타임이 지났으면) 보유 쓰레기 +1 보상. 서버 point 는 건드리지 않습니다. */
tapVillain(){
 const v=this.villain;if(!v)return null;
 const D=VILLAIN_NPC,t=this.now,rand=this._rand||Math.random,a=this.avatar||{x:0,z:0};
 v.hopUntil=t+1.1;
 const cooling=t<(v.cooldownUntil||0);
 if(!cooling)v.cooldownUntil=t+D.catchCooldownMs/1000;
 /* 놀라서 도망: 토끼에서 먼 쪽(10m 이상 떨어진) 광장 외곽으로 */
 v.mode='flee';v.fleeUntil=t+D.fleeMs/1000;
 const sp=villainPickSpot(rand,{x:a.x,z:a.z},10,{x:v.x,z:v.z});v.tx=sp.x;v.tz=sp.z;
 v.caught=(v.caught||0)+1;
 return {id:v.id,name:v.name,species:v.species,emoji:v.emoji,reward:!cooling,kind:cooling?'wait':'caught',
  text:cooling?D.lineWait:D.lineCaught,cooldownMs:Math.max(0,Math.round(((v.cooldownUntil||0)-t)*1000))};
}
/* 화면에서 누른 자리에 숲속 친구 NPC 가 있는지 찾습니다. */
forestNpcAtScreen(x,y){
 const list=this.forestNpcs||[];if(!list.length)return null;
 let best=null;const radius=Math.max(this.w*.075,this.h*.075,50);
 for(const n of list){const c=this.project(n.anchor);if(!c)continue;const d=Math.hypot(c.x-x,c.y-y);if(!best||d<best.d)best={n,d}}
 return best&&best.d<radius?best.n:null;
}
/* 2.2: 가까이 오면(d<5.5m) 먼저 인사하고, 플레이어 쪽으로 고개를 돌리며 인사할 땐 통통 뛰고 살랑 흔듭니다. */
updateForestNpcs(dt){
 const list=this.forestNpcs;if(!list||!list.length)return;
 const a=this.avatar,t=this.now;
 for(const n of list){
  const dx=a.x-n.x,dz=a.z-n.z,d=Math.hypot(dx,dz);
  let walking=false;
  if(n.follow){
   /* 같이 산책: 토끼 뒤옆(뒤 1.15m·옆 .85m) 자리를 따라옵니다. 멀면 부지런히, 가까우면 천천히. */
   const tx=a.x-Math.sin(a.angle||0)*1.15+Math.cos(a.angle||0)*.85,tz=a.z-Math.cos(a.angle||0)*1.15-Math.sin(a.angle||0)*.85;
   const fx=tx-n.x,fz=tz-n.z,fd=Math.hypot(fx,fz);
   if(fd>.16){
    const sp=fd>7?6.2:fd>2.6?4.6:2.3,st=Math.min(fd,sp*dt);
    n.x+=fx/fd*st;n.z+=fz/fd*st;n.y=this.ground(n.x,n.z);walking=true;n.walkT=(n.walkT||0)+dt;
    const want=Math.atan2(fx,fz),dd=Math.atan2(Math.sin(want-n.ang),Math.cos(want-n.ang));n.ang+=dd*(1-Math.exp(-dt*9));
   }else{
    /* 멈춰 서면 토끼를 바라봅니다 */
    const want=Math.atan2(dx,dz),dd=Math.atan2(Math.sin(want-n.ang),Math.cos(want-n.ang));n.ang+=dd*(1-Math.exp(-dt*6));
   }
   if(d<FOREST_NPC_NEAR_RADIUS&&t>=n.nextGreetAt){const said=this.forestNpcSay(n.id);if(said)this.cb.onForestNpcGreet?.(said)}
  }else if(n.returning){
   /* 그만 걷기: 원래 자리(장작터·쉼터)로 돌아갑니다. */
   const hx=n.def.x-n.x,hz=n.def.z-n.z,hd=Math.hypot(hx,hz);
   if(hd<.08){n.x=n.def.x;n.z=n.def.z;n.y=this.ground(n.x,n.z);n.returning=false;n.ang=n.face||0}
   else{
    const sp=hd>8?6:3.4,st=Math.min(hd,sp*dt);n.x+=hx/hd*st;n.z+=hz/hd*st;n.y=this.ground(n.x,n.z);walking=true;n.walkT=(n.walkT||0)+dt;
    const want=Math.atan2(hx,hz),dd=Math.atan2(Math.sin(want-n.ang),Math.cos(want-n.ang));n.ang+=dd*(1-Math.exp(-dt*8));
   }
   if(d<FOREST_NPC_NEAR_RADIUS&&t>=n.nextGreetAt){const said=this.forestNpcSay(n.id);if(said)this.cb.onForestNpcGreet?.(said)}
  }else{
   if(d<FOREST_NPC_NEAR_RADIUS&&t>=n.nextGreetAt){const said=this.forestNpcSay(n.id);if(said)this.cb.onForestNpcGreet?.(said)}
   const want=d<15?Math.atan2(dx,dz):(n.face||0),diff=Math.atan2(Math.sin(want-n.ang),Math.cos(want-n.ang));
   n.ang+=diff*(1-Math.exp(-dt*6));
  }
  const left=n.greetUntil-t;
  /* 걸을 때는 깡충깡충(통통) 뛰고, 인사할 때는 더 크게 폴짝 */
  const walkHop=walking?Math.abs(Math.sin((n.walkT||0)*10.5))*.14:0;
  const hop=left>0?Math.abs(Math.sin(left*11))*.22*Math.min(1,left/.35):walkHop+Math.sin(t*1.8+n.x)*.015+.015;
  const wig=left>0?Math.sin(left*15)*.12*Math.min(1,left/.3):(walking?Math.sin((n.walkT||0)*10.5)*.05:Math.sin(t*1.4+n.z)*.02);
  const ca=Math.cos(n.ang),sa=Math.sin(n.ang);
  for(const m of n.parts){const l=m.npcLocal;
   m.pos[0]=n.x+l[0]*ca+l[2]*sa+ca*wig;
   m.pos[1]=n.y+l[1]+hop;
   m.pos[2]=n.z-l[0]*sa+l[2]*ca-sa*wig;
   m.spin=n.ang;
  }
  n.anchor=[n.x,n.y+1.9+hop,n.z];
  if(n.shadow){n.shadow.pos[0]=n.x+ca*wig*.5;n.shadow.pos[2]=n.z-sa*wig*.5}
 }
}
/* 화면에서 누른 자리에 동물 점원 NPC 가 있는지 찾습니다. */
npcAtScreen(x,y){
 const n=this.planetNpc;if(!n)return null;
 const c=this.project(n.anchor);if(!c)return null;
 const radius=Math.max(this.w*.06,this.h*.06,44);
 return Math.hypot(c.x-x,c.y-y)<radius?n:null;
}
/* 큰 상점 건물을 화면에서 누르면 상점 모달을 엽니다(입구에 가까이 가면 #nearBtn 으로도 열립니다). */
shopAtScreen(x,y){
 const s=this.planetShop;if(!s)return false;
 const c=this.project(s.anchor);if(!c)return false;
 const top=this.project([s.x,s.y+5.2,s.z]),base=this.project([s.x,s.y,s.z]);
 const hgt=base&&top?Math.abs(base.y-top.y):this.h*.2;
 const radius=Math.max(this.w*.11,this.h*.09,hgt*.62);
 return Math.hypot(c.x-x,c.y-y)<radius;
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
  /* 1.7.0: 'planetshop' 도 큰 상점 건물(spawnPlanetShop)을 따로 그리므로 기둥·구슬을 겹쳐 그리지 않습니다. */
  if(kind==='planetshop')return;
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
  /* 2.0(#88303): 내 집 3D 방에서는 토끼가 집보다 아담하게 보이도록 기본보다 작게(옵션 bunnyScale, 기본 .42) */
  const R=this.opts&&this.opts.bunnyScale?this.opts.bunnyScale:.56;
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
  /* 1.6.2(2027-01-02 · #87257): 기본으로 항상 붙어 있던 분홍 토끼 가방을 뺐습니다 — 망토·날개가 가려지지 않게.
     가방은 bag 슬롯 아이템(자석 배낭·황금 에코백 등)을 명시적으로 착용했을 때만 등에 보입니다. */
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
  o.partRole=role;o.bagPart=role==='bag';o.wardrobePart=true;o.baseRot=extra.rot||null;o.baseSize=[...o.size];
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
  /* 1.6.2: 기능성 아이템 효과를 한 곳에서 계산 — 이동 속도·부유·자석 반경·바구니·잔상·아우라·줍기 이펙트 */
  this.look=lookEffects(this.equippedWardrobe);
  this.clearWardrobe();
  if((this.mode!=='land'&&!this.showroom)||!Array.isArray(this.rabbit))return;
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
  if(this.mode!=='land'&&!this.showroom)return;
  const pet=this.equippedPet;if(!pet)return;
  for(const sp of petSpecs(pet)) this.addPetPart(sp.shape,sp.off,sp.size,sp.color,sp.extra);
  this.pet={id:pet,x:this.avatar?this.avatar.x:0,z:this.avatar?this.avatar.z:0,init:false};
 }
 applyLook(){this.setWardrobe(this.equippedWardrobe||{});this.setPet(this.equippedPet||'')}
 /* ── 1.6.2(2027-01-02 · #87222): 초록숨별 돌길(stepping stones) ───────────────────────
    착륙 지점(z≈7)에서 내 집 푯말·벤치 쪽으로 이어지는 둥근 디딤돌 길. 구역(chunkKey)에 묶지 않아
    걸어다녀도 사라지지 않고, 다시 착륙할 때 land() 가 objects 를 비우면 함께 새로 놓입니다. */
 buildSteppingPath(){
  /* 2.0(#88466): 예전 숲 전용 돌길은 폐기 — 모든 별에 공통인 세 갈래 디딤돌 길(buildPlazaPaths)이 대신합니다. */
 }
 /* 1.6.2: 초록숨별 — 착륙 지점 둘레의 촘촘한 잔디·들꽃 한 묶음(메쉬 1개, 그리기 1번) */
 buildMeadow(){if(this.world&&this.world.id==='forest')this.add('meadow',[0,0,0],[1,1,1],0xffffff,{useVC:true,gloss:.1})}
 /* ── 1.6.2: 떠다니는 꽃가루·별빛 파티클 ────────────────────────────────────────────────
    토끼 주위(반경 ~4m)에 작은 빛 알갱이 12개가 천천히 떠다닙니다. 해외(quiet)는 별빛, 초록숨별은 꽃가루. */
 buildMotes(){
  this.motes=[];
  const w=this.world||WORLDS[0];
  const cols=w.id==='quiet'?[0xe7f0ff,0xcfe0ff,0xffffff]:w.id==='forest'?[0xfff3c4,0xffffff,0xffe2a8,0xe8ffd8]:[0xffffff,0xfff6d8,0xe7f4ff];
  const count=w.id==='quiet'?16:12;
  for(let k=0;k<count;k++){
   const c=cols[k%cols.length];
   const o=this.addSphere([this.avatar.x,this.avatar.z+0,0],[.045,.045,.045],c,{mote:1,spin:0});
   /* 오프셋은 아바타 기준 상대 좌표, 높이는 ground 기준 */
   const ang=k*2.39996+.7,rad=1.2+hash(k,3,41)*3.2;
   o.moteCfg={ax:Math.cos(ang)*rad,az:Math.sin(ang)*rad,h:.45+hash(k,7,53)*1.9,ph:k*1.37,sp:.45+hash(k,9,61)*.55,amp:.22+.18*hash(k,11,71),size:.035+.02*(k%3)};
   o.size=[o.moteCfg.size,o.moteCfg.size,o.moteCfg.size];
   this.motes.push(o);
  }
 }
 updateMotes(){
  if(!this.motes||!this.motes.length)return;
  const a=this.avatar,t=this.now;
  for(const o of this.motes){const m=o.moteCfg,ang=t*m.sp*.35+m.ph;
   const x=a.x+m.ax+Math.sin(ang)*m.amp,z=a.z+m.az+Math.cos(ang*.8)*m.amp;
   const y=this.ground(x,z)+m.h+Math.sin(t*m.sp+m.ph)*.22;
   o.pos=[x,y,z];const tw=.7+.3*Math.sin(t*2.1+m.ph);o.size=[m.size*tw,m.size*tw,m.size*tw];o.emis=.55+.35*tw;
  }
 }
 /* ── 1.6.2: 🏡 내 집 3D 토끼 미리보기(쇼룸) ─────────────────────────────────────────────
    투명 배경 WebGL 캔버스에 내 토끼(색·왕관·망토·신발·가방·미니 펫 그대로)만 그립니다.
    따뜻한 창가 햇살 톤 + 부드러운 바닥 그림자 + 편안한 idle/먹이 반응 모션. */
 setupShowroom(){
  this.showroom=true;this.mode='land';this.world=WORLDS[0];
  this.sunDir=norm([-.42,.70,.58]);this.sunCol=rgb(0xffe7bc);
  this.skyAmb=[.64,.61,.55];this.gndAmb=[.44,.37,.30];this.fogDensity=0;
  this.avatar={x:0,z:0,angle:0,sit:false};this.cameraFocus=[0,0];
  this.yaw=.28;this.pitch=.04;this.distance=2.05;this.walkVelocity=[0,0];this.fx=[];
  this.buildAvatar();this.applyLook();
 }
 updateShowroom(dt){
  const a=this.avatar,t=this.now;
  this.homeT+=dt;this.homeReactT+=dt;
  /* 먹이 반응: 폴짝 뛰고 살짝 흔들렸다가 돌아옵니다 */
  let hop=0,tilt=0;
  if(this.homeReactT<.9){const p=this.homeReactT/.9;hop=Math.abs(Math.sin(p*Math.PI*2))*.10*(1-p);tilt=Math.sin(p*Math.PI*3)*.14*(1-p);}
  const breathe=Math.sin(t*1.5)*.018,sway=Math.sin(t*.75)*.055;
  a.angle=sway*.5+tilt;
  const ca=Math.cos(a.angle),sa=Math.sin(a.angle);
  for(const m of this.rabbit||[]){const q=m.rabbitOffset;let qx=q[0],qy=q[1],qz=q[2];
   if(m.wingSide){const fl=Math.sin(t*2.2+(m.swayPhase||0))*.05*(m.wingK||1);qy+=fl;qx+=fl*.22*m.wingSide;}
   else if(m.sway){const s=Math.sin(t*1.6+(m.swayPhase||0));const k=.015*m.sway;qy+=Math.abs(s)*k*.7;qz-=s*k*1.1;}
   if(m.sparkle){const tw=.5+.5*Math.sin(t*3.1+(m.sparklePhase||0));m.emis=.35+tw*.6;const bs=m.baseSize||m.size;m.size=[bs[0]*(.72+tw*.55),bs[1]*(.72+tw*.55),bs[2]*(.72+tw*.55)];}
   m.pos[0]=qx*ca+qz*sa;m.pos[1]=qy+breathe+hop;m.pos[2]=-qx*sa+qz*ca;m.spin=a.angle;
  }
  if(this.avatarShadow){const sh=this.avatarShadow;sh.pos[0]=0;sh.pos[1]=.012;sh.pos[2]=0;sh.size=[.5-hop*.9,.02,.44-hop*.8];sh.alpha=Math.max(.1,.3-hop*1.1);sh.spin=0;}
  if(this.petParts&&this.petParts.length&&this.pet){const p=this.pet;if(!p.init){p.x=-.70;p.z=-.34;p.init=true;}
   const hop2=Math.sin(t*1.9)*.05+.03+Math.abs(Math.sin(t*3.2+1))*.012;
   for(const m of this.petParts){const q=m.petOffset;m.pos[0]=p.x+q[0]*ca+q[2]*sa;m.pos[1]=m.shadow?.02:q[1]+hop2;m.pos[2]=p.z-q[0]*sa+q[2]*ca;m.spin=.45+Math.sin(t*.8)*.5;}
  }
  if(this.look&&this.look.aura==='starlight'&&t>=(this._auraAt||0)){this._auraAt=t+.12;
   const ang=(t*2.1)%6.283;
   this.addFx('sphere',[Math.sin(ang)*.26,1.32+((t*1.3)%1)*.42,Math.cos(ang)*.26],[.042,.042,.042],0xffe27a,.7,{fxKind:'rise',emis:.9});
  }
 }
 showroomReact(kind='feed'){this.homeReactT=0;return true}
 /* ── 2.0: 🏡 3D 내 집 방 모드 ───────────────────────────────────────────────────── */
 setupCozyRoom(){
  this.cozyRoom=true;this.mode='land';this.world=WORLDS[0];
  this.sunDir=norm([-.42,.72,.55]);this.sunCol=rgb(0xffeccb);
  this.skyAmb=[.68,.63,.55];this.gndAmb=[.46,.40,.32];this.fogDensity=0;
  this.houseLevel=clamp(Math.floor(Number(this.opts&&this.opts.houseLevel)||1),1,3);
  const m=cozyRoomMetrics(this.houseLevel);
  this.roomSize=m.size;this.roomHalf=m.half;this.roomLimit=m.limit;
  this.cozyFitDistance=m.cameraDistance;this.cozyDefaultDistance=Math.round(m.cameraDistance*.86*10)/10;
  this.avatar={x:.9,z:2.2,angle:0,sit:false};this.cameraFocus=[0,0];
  this.roomDest=null;this.roomLayout={};this.roomPlaced=[];this.selectedDecor=null;
  this.yaw=Math.PI/4;this.pitch=.62;this.distance=this.cozyDefaultDistance;this.camHeight=0;this.walkVelocity=[0,0];this.fx=[];
  this.homeT=0;this.homeReactT=9;
  this.buildAvatar();this.applyLook();
  this.buildCozyRoomShell();
 }
/* 2.2: houseLevel(1·2·3)에 맞춰 방 껍데기(10·14·18m)·줄전구를 만듭니다. */
buildCozyRoomShell(){
  const size=this.roomSize||10,key='cozyRoomShell_'+size;
  if(this.gl&&this.geos&&!this.geos[key])this.geos[key]=this.makeGeo(cozyRoomShellGeo(size));
  this.add('cozyRoomShell',[0,0,0],[1,1,1],0xffffff,{geo:this.geos&&this.geos[key],useVC:true,gloss:.1,cozyStatic:true,cozyShell:true});
  for(const sp of cozyRoomLightSpecs(size))this.add(sp.shape,sp.pos,sp.size,sp.color,{cozyStatic:true,cozyLight:true,...sp.extra});
}
/* 2.2: 🏠 내 집 넓히기 — 방 크기(10→14→18m)를 바꾸고 껍데기·벽·줄전구·배치 경계·카메라 거리를 새로 맞춥니다.
   이미 놓인 가구(bag.cozyLayout) 위치·회전은 넓어진 방 안쪽 그대로 유지합니다. */
setHouseLevel(level){
  const lv=clamp(Math.floor(Number(level)||1),1,3);if(lv===(this.houseLevel||1))return lv;
  const m=cozyRoomMetrics(lv);
  this.houseLevel=lv;this.roomSize=m.size;this.roomHalf=m.half;this.roomLimit=m.limit;
  this.cozyFitDistance=m.cameraDistance;this.cozyDefaultDistance=Math.round(m.cameraDistance*.86*10)/10;
  this.distance=this.cozyDefaultDistance;
  this.objects=(this.objects||[]).filter(o=>!o.cozyShell&&!o.cozyLight);
  this.buildCozyRoomShell();
  const a=this.avatar;if(a){a.x=clamp(a.x,-this.roomLimit,this.roomLimit);a.z=clamp(a.z,-this.roomLimit,this.roomLimit)}
  this.roomDest=null;
  return lv;
}
/* 2.2: 내 집 카메라 자유 조작 — 줌(휠·핀치) 범위와 회전. 최소 거리는 가까이 클로즈업, 최대 거리는 집 전체가 보이는 거리. */
cozyZoomRange(){const fit=this.cozyFitDistance||22.8;return {min:4.6,max:fit}}
cozyZoom(factor){const r=this.cozyZoomRange();this.distance=clamp((this.distance||this.cozyDefaultDistance||r.max)*factor,r.min,r.max);return this.distance}
cozyOrbit(dyaw,dpitch){this.yaw=(this.yaw||Math.PI/4)+dyaw;this.pitch=clamp((this.pitch||.62)+dpitch,.12,1.25);return {yaw:this.yaw,pitch:this.pitch}}
 /* 배치 가구 다시 그리기: layout={ [id]:{x,z,rot} } · placed 순서대로 */
 setCozyLayout(layout={},placed=[]){
  if(!this.cozyRoom)return;
  this.roomLayout=(layout&&typeof layout==='object')?layout:{};
  this.roomPlaced=Array.isArray(placed)?placed.slice(0,12):[];
  this.objects=this.objects.filter(o=>!o.decorId);
  for(let i=0;i<this.roomPlaced.length;i++){
   const id=this.roomPlaced[i];if(!id)continue;
   const pos=this.roomLayout[id]||{x:-3+(i%4)*2,z:-3+Math.floor(i/4)*2.1,rot:0};
   this.placeCozyDecor(id,pos);
  }
 }
 placeCozyDecor(id,pos){
  const spec=cozyDecorBuild(id),key='cozy_'+id,rot=Math.round(Number(pos.rot)||0)*Math.PI/2;
  const lim=this.roomLimit??COZY_ROOM_LIMIT;const x=clamp(Number(pos.x)||0,-lim,lim),z=clamp(Number(pos.z)||0,-lim,lim);
  if(this.gl&&this.geos&&!this.geos[key])this.geos[key]=this.makeGeo(mergeParts(spec.main));
  this.add(key,[x,0,z],[1,1,1],0xffffff,{geo:this.geos&&this.geos[key],useVC:true,gloss:.16,spin:rot,decorId:id});
  if(spec.glow&&spec.glow.length){
   const gk=key+'_glow';
   if(this.gl&&this.geos&&!this.geos[gk])this.geos[gk]=this.makeGeo(mergeParts(spec.glow));
   this.add(gk,[x,0,z],[1,1,1],0xffffff,{geo:this.geos&&this.geos[gk],useVC:true,gloss:.4,emis:.88,spin:rot,decorId:id});
  }
 }
 moveCozyItem(id,x,z){
  if(!id)return null;
  const lim=this.roomLimit??COZY_ROOM_LIMIT;const nx=clamp(Number(x)||0,-lim,lim),nz=clamp(Number(z)||0,-lim,lim);
  const cur=this.roomLayout[id]&&typeof this.roomLayout[id]==='object'?this.roomLayout[id]:{rot:0};
  this.roomLayout[id]={x:nx,z:nz,rot:((Math.round(Number(cur.rot)||0)%4)+4)%4};
  for(const o of this.objects)if(o.decorId===id){o.pos[0]=nx;o.pos[2]=nz}
  return this.roomLayout[id];
 }
 rotateCozyItem(id,rot){
  if(!id)return null;
  const q=((Math.round(Number(rot)||0)%4)+4)%4;
  const cur=this.roomLayout[id]&&typeof this.roomLayout[id]==='object'?this.roomLayout[id]:{x:0,z:0};
  this.roomLayout[id]={x:cur.x||0,z:cur.z||0,rot:q};
  for(const o of this.objects)if(o.decorId===id)o.spin=q*Math.PI/2;
  return this.roomLayout[id];
 }
 /* 2.5: 화면에서 누른 자리(엔진 픽셀)에 있는 가구 — 바닥의 작은 판정 대신 보이는 몸통(바닥~높이)을 감싸는 타원으로 집습니다.
    키 큰 화분·스탠드도 몸통을 한 번 탭하면 바로 선택됩니다. */
 cozyDecorAtScreen(px,py){
  let best=null;
  for(const id of this.roomPlaced||[]){
   const pos=this.roomLayout[id];if(!pos)continue;
   const spec=cozyDecorBuild(id),b=this.project([pos.x,.02,pos.z]),side=this.project([pos.x+Math.max(.35,spec.radius),.02,pos.z]),top=this.project([pos.x,(spec.height||.9)*.92,pos.z]);
   if(!b||!side||!top)continue;
   const rx=Math.max(30,Math.hypot(side.x-b.x,side.y-b.y)*1.2),ry=Math.max(24,b.y-top.y);
   const dx=px-b.x,dy=py-b.y;
   if(dx<-rx||dx>rx||dy>ry*.35||dy<-ry*1.15)continue;
   const ex=dx/rx,ey=dy<0?dy/(ry*1.15):dy/(ry*.35);
   const q=ex*ex+ey*ey;if(q>1)continue;
   if(!best||q<best.q)best={id,q};
  }
  return best?best.id:null;
 }
 /* 바닥 좌표(x,z)에서 집은 가구 찾기(반지름 대비 가까운 순) */
 cozyDecorAt(x,z){
  let best=null;
  for(const id of this.roomPlaced||[]){
   const p=this.roomLayout[id];if(!p)continue;
   const spec=cozyDecorBuild(id),d=Math.hypot(p.x-x,p.z-z),r=spec.radius||.62;
   if(d<=r&&(!best||d/r<best.score))best={id,score:d/r};
  }
  return best?best.id:null;
 }
 updateCozyRoom(dt){
  const a=this.avatar,t=this.now;
  this.homeT+=dt;this.homeReactT+=dt;
  let moving=false;
  if(this.roomDest){
   const dx=this.roomDest.x-a.x,dz=this.roomDest.z-a.z,d=Math.hypot(dx,dz);
   if(d<.06)this.roomDest=null;
   else{moving=true;const sp=2.5,step=Math.min(d,sp*dt);a.x+=dx/d*step;a.z+=dz/d*step;const want=Math.atan2(dx,dz),diff=Math.atan2(Math.sin(want-a.angle),Math.cos(want-a.angle));a.angle+=diff*(1-Math.exp(-dt*10));}
  }
  let hop=0,tilt=0;
  if(this.homeReactT<.9){const p=this.homeReactT/.9;hop=Math.abs(Math.sin(p*Math.PI*2))*.14*(1-p);tilt=Math.sin(p*Math.PI*3)*.16*(1-p);}
  const walkHop=moving?Math.abs(Math.sin(t*8))*.06:0;
  const breathe=Math.sin(t*1.5)*.018,sway=Math.sin(t*.75)*(moving?.02:.05);
  const spin=a.angle+sway*.5+tilt;
  const ca=Math.cos(spin),sa=Math.sin(spin);
  for(const m of this.rabbit||[]){const q=m.rabbitOffset;let qx=q[0],qy=q[1],qz=q[2];
   if(m.wingSide){const fl=Math.sin(t*2.2+(m.swayPhase||0))*.05*(m.wingK||1);qy+=fl;qx+=fl*.22*m.wingSide;}
   else if(m.sway){const s=Math.sin(t*1.6+(m.swayPhase||0));const k=.015*m.sway;qy+=Math.abs(s)*k*.7;qz-=s*k*1.1;}
   if(m.sparkle){const tw=.5+.5*Math.sin(t*3.1+(m.sparklePhase||0));m.emis=.35+tw*.6;const bs=m.baseSize||m.size;m.size=[bs[0]*(.72+tw*.55),bs[1]*(.72+tw*.55),bs[2]*(.72+tw*.55)];}
   m.pos[0]=a.x+qx*ca+qz*sa;m.pos[1]=qy+breathe+hop+walkHop;m.pos[2]=a.z-qx*sa+qz*ca;m.spin=spin;
  }
  if(this.avatarShadow){const sh=this.avatarShadow;sh.pos[0]=a.x;sh.pos[1]=.012;sh.pos[2]=a.z;sh.size=[.5-hop*.9,.02,.44-hop*.8];sh.alpha=Math.max(.1,.3-hop*1.1);sh.spin=spin;}
  if(this.petParts&&this.petParts.length&&this.pet){
   const p=this.pet,px=a.x-Math.sin(a.angle)*1.05+Math.cos(a.angle)*.55,pz=a.z-Math.cos(a.angle)*1.05-Math.sin(a.angle)*.55;
   if(!p.init){p.x=px;p.z=pz;p.init=true;}
   const follow=1-Math.exp(-dt*(moving?4:2.4));p.x+=(px-p.x)*follow;p.z+=(pz-p.z)*follow;
   const hop2=Math.sin(t*1.9)*.05+.03+(moving?Math.abs(Math.sin(t*6.4))*.1:0);
   const c2=Math.cos(a.angle),s2=Math.sin(a.angle);
   for(const m of this.petParts){const q=m.petOffset;m.pos[0]=p.x+q[0]*c2+q[2]*s2;m.pos[1]=m.shadow?.02:q[1]+hop2;m.pos[2]=p.z-q[0]*s2+q[2]*c2;m.spin=a.angle;}
  }
  if(this.look&&this.look.aura==='starlight'&&t>=(this._auraAt||0)){this._auraAt=t+.12;
   const ang=(t*2.1)%6.283;
   this.addFx('sphere',[a.x+Math.sin(ang)*.26,1.32+((t*1.3)%1)*.42+hop,a.z+Math.cos(ang)*.26],[.042,.042,.042],0xffe27a,.7,{fxKind:'rise',emis:.9});
  }
  /* 2.5(2027-01-03 사용자 지시 "가구랑 물건 배치 내가 누르면 옮길수있게"): 고른 가구 아래에 포근한 금빛 선택 링이
     살랑살랑 숨 쉬며 따라다닙니다 — 바닥을 한 번 탭하면 그 자리로 쏙 이동. */
  const selId=this.selectedDecor,selP=selId&&this.roomLayout?this.roomLayout[selId]:null;
  if(selId&&selP){
   if(!this.cozySelRing)this.cozySelRing=this.add('cozyRing',[selP.x,.05,selP.z],[1,1,1],0xffe38a,{cozyRing:true,cull:false,shadow:true,alpha:.92,emis:.92,gloss:0,shine:8});
   const spec=cozyDecorBuild(selId),rr=Math.max(.52,(spec.radius||.62)*1.28+Math.sin(t*3.2)*.045);
   const ring=this.cozySelRing;ring.pos[0]=selP.x;ring.pos[1]=.05;ring.pos[2]=selP.z;ring.size=[rr,1,rr];ring.spin=t*.4;
  }else if(this.cozySelRing&&this.cozySelRing.pos[1]>-500){this.cozySelRing.pos[1]=-999}
 }
 /* 토끼 머리 위치를 화면 % 좌표로 — 말풍선을 토끼 머리 위에 띄우기 위해 */
 bunnyScreen(){
  const a=this.avatar,p=this.project([a.x,.95,a.z]);
  if(!p||!this.w||!this.h)return null;
  return {x:p.x/this.w*100,y:p.y/this.h*100};
 }
 /* 방 안 포인터(2.2 자유 카메라): 가구 선택·꾹 끌어 이동(실시간)·빈 곳 드래그는 카메라 회전(좌우·상하 약간)·
   휠·두 손가락 핀치로 확대/축소·바닥 탭으로 토끼 걷기·토끼 탭으로 말 걸기. 가구 위 드래그는 기존대로 가구 이동. */
 bindCozyRoom(){
  const el=this.canvas;el.style.touchAction='none';this.pointers=new Map();this.cozyPinch=null;
  const np=(e)=>{const b=el.getBoundingClientRect();if(!b.width||!b.height)return null;return {gx:(e.clientX-b.left)*(this.w/b.width),gy:(e.clientY-b.top)*(this.h/b.height)}};
  const floorAt=(e)=>{const p=np(e);if(!p)return null;const g=this.hitGround(p.gx,p.gy);if(!g||!Number.isFinite(g.x)||!Number.isFinite(g.z))return null;const half=(this.roomHalf??COZY_ROOM_HALF)+.6;if(Math.abs(g.x)>half||Math.abs(g.z)>half)return null;return g};
  const pinchDist=()=>{const p=[...this.pointers.values()];return p.length<2?0:Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y)};
  let drag=null;
  el.addEventListener('pointerdown',e=>{
   if(e.pointerType!=='touch'&&e.button!==0)return;
   try{el.setPointerCapture?.(e.pointerId)}catch(err){}
   this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(this.pointers.size===2){this.cozyPinch={d0:Math.max(1,pinchDist()),dist:this.distance||this.cozyDefaultDistance||22.8};drag=null;return}
   if(this.pointers.size>2)return;
   const g=floorAt(e),pt=np(e);
   /* 2.5: 가구 집기는 바닥 판정(기존) + 화면에 보이는 몸통 판정(새) 둘 다 — 큰 화분·스탠드도 한 번에 탭해 고릅니다. */
   const id=(g?this.cozyDecorAt(g.x,g.z):null)||(pt?this.cozyDecorAtScreen(pt.gx,pt.gy):null);
   if(id){const pos=this.roomLayout[id]||{x:g?g.x:0,z:g?g.z:0,rot:0};drag={id,ox:g?pos.x-g.x:0,oz:g?pos.z-g.z:0,x0:e.clientX,y0:e.clientY,moved:false};this.selectedDecor=id;this.cb.onRoomSelect?.(id);return;}
   if(!g)return;
   drag={floor:true,x0:e.clientX,y0:e.clientY,yaw:this.yaw,pitch:this.pitch,moved:false};
  });
  el.addEventListener('pointermove',e=>{
   if(this.pointers.has(e.pointerId))this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(this.cozyPinch){const d=Math.max(1,pinchDist()),k=this.cozyPinch.d0/d,r=this.cozyZoomRange();this.distance=clamp(this.cozyPinch.dist*k,r.min,r.max);return}
   if(!drag)return;
   const dx=e.clientX-drag.x0,dy=e.clientY-drag.y0;
   if(!drag.moved&&Math.hypot(dx,dy)<5)return;
   drag.moved=true;
   if(drag.id){const g=floorAt(e);if(!g)return;const lim=this.roomLimit??COZY_ROOM_LIMIT;const x=Math.round(clamp(g.x+drag.ox,-lim,lim)*20)/20,z=Math.round(clamp(g.z+drag.oz,-lim,lim)*20)/20;this.moveCozyItem(drag.id,x,z);this.cb.onRoomMove?.(drag.id,x,z);}
   else if(drag.floor){this.yaw=drag.yaw-dx*.008;this.pitch=clamp(drag.pitch+dy*.004,.12,1.25);}
  });
  const up=e=>{
   this.pointers.delete(e.pointerId);if(this.pointers.size<2)this.cozyPinch=null;
   if(!drag)return;const d=drag;drag=null;
   if(d.id){if(d.moved){const p=this.roomLayout[d.id];this.cb.onRoomDrop?.(d.id,p?p.x:0,p?p.z:0)}return;}
   if(d.floor){
    if(d.moved)return;
    const g=floorAt(e);if(!g){this.cb.onRoomSelect?.(null);return;}
    const a=this.avatar;
    if(Math.hypot(g.x-a.x,g.z-a.z)<.55){this.cb.onRoomSelect?.(null);this.cb.onRoomBunny?.();return;}
    const lim=this.roomLimit??COZY_ROOM_LIMIT;
    /* 2.5(2027-01-03 사용자 지시 "내가 누르면 옮길수있게해"): 가구를 한 번 탭해 고른 상태에서 바닥의 다른 곳을
       한 번 탭하면 그 가구가 그 자리로 쏙 이동합니다(드래그·↻ 90° 회전·↩️ 치우기는 그대로). 고른 상태는 유지되어
       마음에 들 때까지 계속 탭해 옮길 수 있고, ✕(선택 해제)나 토끼를 탭하면 풀립니다. */
    if(this.selectedDecor&&(this.roomPlaced||[]).includes(this.selectedDecor)){
     const id=this.selectedDecor;
     const x=Math.round(clamp(g.x,-lim,lim)*20)/20,z=Math.round(clamp(g.z,-lim,lim)*20)/20;
     this.moveCozyItem(id,x,z);
     this.cb.onRoomMove?.(id,x,z);
     this.cb.onRoomDrop?.(id,x,z);
     return;
    }
    this.roomDest={x:clamp(g.x,-lim,lim),z:clamp(g.z,-lim,lim)};
    this.cb.onRoomSelect?.(null);
   }
  };
  el.addEventListener('pointerup',up);el.addEventListener('pointercancel',e=>{this.pointers.delete(e.pointerId);if(this.pointers.size<2)this.cozyPinch=null;if(drag&&drag.id&&drag.moved){const p=this.roomLayout[drag.id];this.cb.onRoomDrop?.(drag.id,p?p.x:0,p?p.z:0)}drag=null});
  el.addEventListener('wheel',e=>{e.preventDefault();this.cozyZoom(e.deltaY>0?1.12:.89)},{passive:false});
  el.addEventListener('contextmenu',e=>e.preventDefault());
 }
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
  /* 1.7.0: 꾸미기 가구 30종·방 슬롯 12곳에 맞춰 별 위 3D 소품도 12개까지 놓습니다(앞 6곳은 기존 좌표 그대로). */
  items.slice(0,12).forEach((id,i)=>{
   const x=x0+(i%3)*2.8,z=z0+Math.floor(i/3)*3.0,y=this.ground(x,z);
   const add=(shape,pos,size,color,extra={})=>this.add(shape,pos,size,color,{homeDecor:true,...extra});
   if(id.includes('mat')||id.includes('rug')){add('rbox',[x,y+.07,z],[1.8,.14,1.55],0xe8b5a8,{gloss:.05});add('rbox',[x,y+.21,z-.32],[1.4,.16,.4],0xffe8c9,{gloss:.05})}
   else if(id.includes('lamp')){add('post',[x,y+.65,z],[.14,1.3,.14],0x8b7768,{gloss:.1});add('sphere',[x,y+1.46,z],[.38,.4,.38],0xf8e8b4,{emis:.7,gloss:.4});add('disc',[x,y+.04,z],[.5,.02,.5],0x0a1a14,{alpha:.24,shadow:true})}
   else if(id.includes('chair')||id.includes('sofa')){add('rbox',[x,y+.62,z],[1.4,.2,1.1],0xb58d73,{gloss:.25});add('rbox',[x,y+1.02,z-.5],[1.4,.95,.16],0xc79e82,{gloss:.25})}
   else if(id.includes('table')||id.includes('tank')){add('rbox',[x,y+.72,z],[1.5,.16,1.0],0xd7b996,{gloss:.25});for(const ix of [-.55,.55])add('post',[ix,y+.36,z],[.09,.72,.09],0x96755f,{gloss:.12});if(id.includes('tank'))add('sphere',[x,y+1.2,z],[.58,.52,.5],0x85c7d7,{gloss:.55,emis:.18})}
   else if(id.includes('shelf')||id.includes('chime')||id.includes('curtain')||id.includes('mobile')||id.includes('frame')){add('rbox',[x,y+1.05,z],[1.35,.12,.5],0xb58d73,{gloss:.2});add('rbox',[x,y+1.42,z-.18],[1.1,.62,.14],id.includes('frame')?0x3c5884:0xe7d3b5,{gloss:.15});add('sphere',[x,y+1.48,z-.28],[.13,.13,.1],0xffe7a6,{emis:.55})}
   else {add('pedestal',[x,y+.3,z],[.62,.6,.62],0xc99e8a,{gloss:.12});add('blob',[x,y+1.0,z],[.62,.62,.62],id.includes('sea')||id.includes('vase')?0x85c7d7:id.includes('postbox')?0xd9795c:0x88c6a0,{gloss:.08})}
  });
 }
 setHealing(n){this.heal=Math.max(0,Number(n)||0);if(this.earthObj){const green=Math.min(1,this.heal/125);this.earthObj.color=green>.75?0x6ee1ab:green>.32?0x72c8bb:0x759fae}}
 setVisitors(people){
  this.objects=this.objects.filter(o=>!o.visitor);this.visitors=people||[];
  /* 사람마다 다른 색: uid에서 계산한 색(travelers.js avatarColor)을 그대로 쓰고,
     3D 위의 이름표를 붙일 자리(visitorAnchors)도 함께 남깁니다. */
  this.visitorAnchors=[];this.visitorNodes=new Map();
  /* 1.6.5(2027-01-02 사용자 지시 #87741 "유스리더 이거 날때 나한텐 안보여" — 다른 유저가 구름 날개를 달고 날 때)
     다른 여행자도 나와 똑같이 둥둥(hoverY)·날갯짓·이동 중 발밑 솜구름 잔상이 보이도록, 여행자별 상태를 기억합니다.
     setVisitors 는 스냅샷이 올 때마다 부르므로, 직전 위치와의 차이로 '움직임'을 판정해 movingUntil 로 이어 갑니다. */
  const motion=this._visitorMotion||(this._visitorMotion=new Map()),seen=new Set();
  this.visitors.slice(0,12).forEach(p=>{const uid=String(p.uid||''),x=clamp(Number(p.x)||0,-100000,100000),z=clamp(Number(p.z)||0,-100000,100000);
   seen.add(uid);
   const prev=motion.get(uid);let movingUntil=prev?.movingUntil||0;const cloudAt=prev?.cloudAt||0;
   if(prev){const dt=this.now-prev.t,dist=Math.hypot(x-prev.x,z-prev.z);if(dt>0.04&&dist>0.12&&dist/dt>0.25)movingUntil=this.now+1.4}
   motion.set(uid,{x,z,t:this.now,movingUntil,cloudAt});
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
    ['tail','sphere',0,.55,-.44,.14,.14,.13,0xfff8f2]
    /* 1.6.2(#87257): 다른 여행자 토끼의 기본 분홍 가방도 뺐습니다(착용한 bag 아이템만 보임) */
   ];
   /* 인사할 때 손을 흔들 수 있도록 부품마다 역할과 처음 자리를 기억해 둡니다(2026-12-25). */
   const fly=!!lookEffects(p.equipped).fly;
   const anchor={uid,name:String(p.name||''),color:c,x,y:hit+2.05,z};
   const node={uid,x,z,ground:hit,parts:[],armL:null,armR:null,fly,movingUntil,anchor};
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
   this.visitorAnchors.push(anchor);
  });
  for(const id of [...motion.keys()])if(!seen.has(id))motion.delete(id);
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
 /* 1.6.5(2027-01-02 · #87741): 다른 여행자도 구름 날개를 달면 내 토끼처럼 둥둥 떠서(서 있기 0.56·이동 0.82) 날갯짓하고,
    움직이는 동안 발밑에 흰 솜구름 잔상이 남습니다. 내 토끼의 hoverY·날갯짓 공식과 같은 값을 씁니다. */
 updateVisitors(){
  if(!this.visitorNodes?.size||!this._visitorMotion)return;
  const motion=this._visitorMotion;
  for(const [uid,node] of this.visitorNodes){
   if(!node.fly)continue;
   const moving=this.now<(node.movingUntil||0);
   const hoverY=(moving?.82:.56)+Math.sin(this.now*(moving?2.6:1.9))*.11;
   const bob=Math.sin(this.now*1.9)*.045;
   const w=this.visitorWave&&this.visitorWave.uid===uid?this.visitorWave:null;
   const wt=w?(Date.now()-w.start)/1000:0;
   const waveHop=w?Math.abs(Math.sin(wt*9.5))*.045*VISITOR_SCALE*Math.min(1,wt/.22)*Math.min(1,(w.until-Date.now())/300):0;
   for(const m of node.parts){
    if(w&&m===node.armR)continue;
    let x=m.basePos[0],y=m.basePos[1]+hoverY+bob+waveHop,z=m.basePos[2];
    if(m.wingSide){const fl=Math.sin(this.now*(moving?7.2:2.0)+(m.swayPhase||0))*(moving?.15:.065)*(m.wingK||1);y+=fl;x+=fl*.22*m.wingSide;}
    m.pos[0]=x;m.pos[1]=y;m.pos[2]=z;
   }
   if(node.anchor)node.anchor.y=node.ground+2.05+hoverY+bob;
   const st=motion.get(uid);
   if(st&&moving&&this.now>=(st.cloudAt||0)&&Math.random()<.25){st.cloudAt=this.now+.1;
    const cs=.13+Math.random()*.07;
    this.addFx('sphere',[node.x+(Math.random()-.5)*.3,node.ground+hoverY-.05+(Math.random()-.5)*.03,node.z+(Math.random()-.5)*.3],[cs,cs*.5,cs],0xffffff,.62,{fxKind:'cloud',emis:.55,fxSize0:[cs,cs*.5,cs],alpha:.62,fxAlpha:.62});}
  }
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
   else if(o.fxKind==='trail'){/* 번개 망토 잔상 — 제자리에 살짝 떠오르며 작아집니다 */const s=1-p*.85;o.pos[1]=o.fx0[1]+p*.28;if(o.fxSize0)o.size=[o.fxSize0[0]*s,o.fxSize0[1]*s,o.fxSize0[2]*s]}
   else if(o.fxKind==='cloud'){/* 1.6.3: 구름 날개 솜구름 잔상 — 발밑에 둥실 떠오르며 부풀고 옅어집니다 */const s=.9+p*.55;o.pos[1]=o.fx0[1]+p*.18;o.alpha=(o.fxAlpha??.62)*(1-p);if(o.fxSize0)o.size=[o.fxSize0[0]*s,o.fxSize0[1]*(1+p*.25),o.fxSize0[2]*s]}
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
 camera(){let aim,eye;if(this.cozyRoom){const fit=this.cozyFitDistance||22.8,d=this.distance||this.cozyDefaultDistance||fit,cp=Math.cos(this.pitch);
  /* 2.2: 멀리서(전체 보기)는 방 가운데를, 가까이 당길수록 선택한 가구(없으면 토끼) 쪽으로 시선을 부드럽게 옮깁니다. */
  const near=clamp((fit-d)/Math.max(1,fit-6),0,1),sel=this.selectedDecor&&this.roomLayout?this.roomLayout[this.selectedDecor]:null,av=this.avatar||{x:0,z:0};
  const k=near*.92,fx=sel?sel.x:av.x,fz=sel?sel.z:av.z;
  aim=[fx*k,1.15,.35+(fz-.35)*k];
  eye=[aim[0]+Math.sin(this.yaw)*cp*d,aim[1]+Math.sin(this.pitch)*d,aim[2]+Math.cos(this.yaw)*cp*d];return {aim,eye}}if(this.showroom){aim=[0,.93,0];eye=[Math.sin(this.yaw)*this.distance,1.10+Math.sin(this.pitch)*this.distance*.35,Math.cos(this.yaw)*this.distance];return {aim,eye}}if(this.mode==='orbit'){aim=[0,0,0];eye=[Math.sin(this.yaw)*this.distance,Math.sin(this.pitch)*this.distance*.78,Math.cos(this.yaw)*this.distance];}else if(this.mode==='approach'){aim=this.getPlanetPosition(this.selected);eye=[aim[0]+Math.sin(this.yaw)*this.distance,aim[1]+Math.sin(this.pitch)*this.distance*.65,aim[2]+Math.cos(this.yaw)*this.distance]}else{const focus=this.cameraFocus||[this.avatar.x,this.avatar.z];aim=[focus[0],this.ground(focus[0],focus[1])+1.0,focus[1]];eye=[aim[0]+Math.sin(this.yaw)*this.distance,aim[1]+(this.camHeight??4.2)+Math.sin(this.pitch)*this.distance*.65,aim[2]+Math.cos(this.yaw)*this.distance]};return {aim,eye}}
 project(pos){const c=this.camera(),p=perspective(Math.PI/3,this.w/this.h,.1,600),v=lookAt(c.eye,c.aim),m=mm(p,v),x=pos[0],y=pos[1],z=pos[2],w=m[3]*x+m[7]*y+m[11]*z+m[15];if(w<=.1)return null;return {x:(m[0]*x+m[4]*y+m[8]*z+m[12])/w*this.w/2+this.w/2,y:(1-(m[1]*x+m[5]*y+m[9]*z+m[13])/w)*this.h/2,w}}
 hitGround(x,y){const c=this.camera(),f=norm(sub(c.aim,c.eye)),r=norm(cross(f,[0,1,0])),u=norm(cross(r,f)),ndcX=x/this.w*2-1,ndcY=1-y/this.h*2,tan=Math.tan(Math.PI/6),ray=norm(vec(f,vec(mul(r,ndcX*this.w/this.h*tan),mul(u,ndcY*tan))));
 if(ray[1]>=-.001)return null;let t=-c.eye[1]/ray[1];for(let k=0;k<6;k++){let px=c.eye[0]+ray[0]*t,pz=c.eye[2]+ray[2]*t,h=this.ground(px,pz);t=(h-c.eye[1])/ray[1]}
 if(t<0||t>230)return null;return{x:c.eye[0]+ray[0]*t,z:c.eye[2]+ray[2]*t}}
 chooseAt(x,y){if(this.mode==='orbit'){if(this.ctx&&this.fallbackPlanets.length){const hit=this.fallbackPlanets.find(p=>Math.hypot(p.x-x,p.y-y)<p.r+21);if(hit){if(!isWorldOpen(hit.i)){this.cb.onStatus?.(`🚧 ${WORLDS[hit.i].name}은 준비 중이에요 · 곧 열려요`);return}this.approach(hit.i);return}}let hits=this.planets.map(p=>({i:p.planet,screen:this.project(p.pos)})).filter(p=>p.screen);hits.sort((a,b)=>Math.hypot(a.screen.x-x,a.screen.y-y)-Math.hypot(b.screen.x-x,b.screen.y-y));if(hits[0]&&Math.hypot(hits[0].screen.x-x,hits[0].screen.y-y)<Math.max(48,160/hits[0].screen.w)){if(!isWorldOpen(hits[0].i)){this.cb.onStatus?.(`🚧 ${WORLDS[hits[0].i].name}은 준비 중이에요 · 곧 열려요`);return}this.approach(hits[0].i);return}this.cb.onStatus?.('행성을 누르면 가까이 다가갈 수 있어요');}else if(this.mode==='land'){const visitor=this.visitorAtScreen(x,y);
   if(visitor){this.cb.onVisitorTap?.(visitor.uid);return}
   this.cb.onVisitorTap?.(null);
   /* 2.2: 숲속 친구 NPC 는 쓰레기 스프라이트보다 먼저 판정 — 친구를 탭했는데 멀리 있는 쓰레기로 걸어가지 않게. */
   const fnpc=this.forestNpcAtScreen(x,y);
   if(fnpc){const said=this.forestNpcSay(fnpc.id);if(said)this.cb.onForestNpcTap?.(said);return;}
   /* 2.5: 😈 휙휙 빌런도 쓰레기보다 먼저 판정 — 탭하면 놀라서 뛰어 도망(+보너스 재료 1개). */
   const villain=this.villainAtScreen(x,y);
   if(villain){const caught=this.tapVillain();if(caught)this.cb.onVillainTap?.(caught);return;}
   const trash=this.trashAtScreen(x,y);
   if(trash){const d=Math.hypot(trash.x-this.avatar.x,trash.z-this.avatar.z);
    if(d<3.6)this.pickTrash(trash.key);
    else{this.destination={x:trash.x,z:trash.z};this.avatar.sit=false;this.cb.onStatus?.('쓰레기를 주우러 걸어갈게요');}
    return;}
   if(this.planetNpc&&this.npcAtScreen(x,y)){this.cb.onNpcTap?.(this.planetNpc.worldId);return;}
   if(this.planetShop&&this.shopAtScreen(x,y)){this.cb.onShopTap?.(this.planetShop.worldId);return;}
   const spot=this.spotAtScreen(x,y);
   if(spot){this.cb.onSpotTap?.(spot.id);return}
   const ground=this.hitGround(x,y);if(ground){this.destination=ground;this.avatar.sit=false;this.cb.onStatus?.('천천히 걸어가는 중…');}}}
 bind(){const el=this.canvas;el.style.touchAction='none';this.pointers=new Map();this.pinch=null;
  const pinchDist=()=>{const p=[...this.pointers.values()];return p.length<2?0:Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y)};
  /* 1.7.0(#87967 "걷는속도 이 캐릭터처럼 빠르게 계속 누르고 있으면 그방향으로 이동"):
     짧은 탭·빠른 드래그는 기존처럼 클릭/카메라 회전, 180ms 이상 꾹 누르면 그 손가락 아래 바닥 지점을
     매 프레임 목표로 다시 잡아 손을 떼기 전까지 그 방향으로 계속 걸어갑니다. */
  const normPointer=(cx,cy)=>{const b=el.getBoundingClientRect();if(!b.width||!b.height)return null;return {u:(cx-b.left)/b.width,v:(cy-b.top)/b.height,gx:(cx-b.left)*(this.w/b.width),gy:(cy-b.top)*(this.h/b.height)}};
  const cancelHold=()=>{if(this._hold&&this._hold.timer)clearTimeout(this._hold.timer);this._hold=null};
  const startHoldWalk=()=>{const h=this._hold;if(!h||!this.down||this.down.drag||this.mode!=='land')return;h.active=true;this.down.drag=true;const g=this.hitGround(h.u*this.w,h.v*this.h);if(g){this.destination=g;this.avatar.sit=false;this.cb.onStatus?.('손가락 방향으로 걸어가요')}};
  el.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch'&&e.button!==0&&e.button!==2)return;el.setPointerCapture(e.pointerId);this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(this.pointers.size===2){this.pinch={d0:Math.max(1,pinchDist()),dist:this.distance};this.down=null;cancelHold();return}if(this.pointers.size>2)return;this.down={x:e.clientX,y:e.clientY,yaw:this.yaw,pitch:this.pitch,drag:false};cancelHold();const np=normPointer(e.clientX,e.clientY);if(np&&this.mode==='land'){this._hold={pointerId:e.pointerId,u:np.u,v:np.v,timer:setTimeout(startHoldWalk,180),active:false}}});
  el.addEventListener('pointermove',e=>{if(this.pointers.has(e.pointerId))this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(this.pinch){const d=Math.max(1,pinchDist()),k=this.pinch.d0/d;const min=this.mode==='land'?5:this.mode==='approach'?5:12,max=this.mode==='land'?22:90;this.distance=clamp(this.pinch.dist*k,min,max);return}
   if(!this.down)return;const d=this.down,dx=e.clientX-d.x,dy=e.clientY-d.y,np=normPointer(e.clientX,e.clientY);
   if(this._hold&&this._hold.active){if(np){this._hold.u=np.u;this._hold.v=np.v;const g=this.hitGround(np.gx,np.gy);if(g){this.destination=g;this.avatar.sit=false}}return}
   if(Math.abs(dx)+Math.abs(dy)>7){cancelHold();d.drag=true}if(d.drag){this.yaw=d.yaw-dx*.006;this.pitch=clamp(d.pitch+dy*.004,-.08,.92)}});
  const up=e=>{this.pointers.delete(e.pointerId);if(this.pointers.size<2)this.pinch=null;if(!this.down)return;const d=this.down;this.down=null;const held=!!(this._hold&&this._hold.active);cancelHold();if(held){this.destination=null;return}if(!d.drag){const b=el.getBoundingClientRect();this.chooseAt((e.clientX-b.left)*(this.w/b.width),(e.clientY-b.top)*(this.h/b.height))}};
  el.addEventListener('pointerup',up);el.addEventListener('pointercancel',e=>{this.pointers.delete(e.pointerId);if(this.pointers.size<2)this.pinch=null;this.down=null;cancelHold()});el.addEventListener('contextmenu',e=>e.preventDefault());el.addEventListener('wheel',e=>{e.preventDefault();this.zoom(Math.sign(e.deltaY))},{passive:false});window.addEventListener('keydown',e=>{if(['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName))return;const k=e.key.toLowerCase();if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','shift'].includes(k)){this.inputs.add(k);e.preventDefault()}},true);window.addEventListener('keyup',e=>this.inputs.delete(e.key.toLowerCase()),true);window.addEventListener('blur',()=>this.inputs.clear());}
 zoom(dir){this.distance=clamp(this.distance+dir*(this.mode==='land'?1.1:3),this.mode==='orbit'?12:this.mode==='approach'?5:5,this.mode==='land'?22:90)}
 move(dx,dz){this.inputs.clear();this.destination=null;const length=Math.hypot(dx,dz);if(length>0){const speed=2.6;/* 1.7.0(#87967): 터치 한 걸음도 기본 걷기와 함께 1.55 → 2.6 */this.avatar.x+=dx/length*speed;this.avatar.z+=dz/length*speed;this.clampWalk(this.avatar);this.streamChunks();this.avatar.angle=Math.atan2(dx,dz);if(this.avatar.sit||this.avatar.seatId!=null){this.avatar.sit=false;this.avatar.seat=0;this.avatar.seatId=null;this.cb.onSit?.(false)}this.checkStation()}}
 /* 1.7.1(#88086): 아담해진 별의 끝자락 — 반경 PLANET_WALK_RADIUS 밖으로는 걸어가지 않습니다. */
 clampWalk(a){const r=Math.hypot(a.x,a.z);if(r>PLANET_WALK_RADIUS){const k=PLANET_WALK_RADIUS/r;a.x*=k;a.z*=k;if(this.destination&&Math.hypot(this.destination.x,this.destination.z)>PLANET_WALK_RADIUS+.5){this.destination=null;this.cb.onStatus?.('별의 끝자락이에요. 여기까지 걸을 수 있어요.')}return true}return false}
 checkStation(){const s=this.stations.find(s=>Math.hypot(s.x-this.avatar.x,s.z-this.avatar.z)<(s.kind==='collect'?2.8:2.2));if(s&&(this.nearStation!==s.i)){this.nearStation=s.i;this.cb.onNearby?.(s)}if(!s&&this.nearStation!=null){this.nearStation=null;this.cb.onNearby?.(null)}}
 sit(){if(this.mode!=='land')return;const a=this.avatar;if(a.seatId!=null){this.stand();this.cb.onStatus?.('다시 산책해요.');return}a.sit=!a.sit;this.destination=null;this.walkVelocity=[0,0];this.cb.onSit?.(a.sit);this.cb.onStatus?.(a.sit?'잠시 쉬어 가요.':'다시 산책해요.')}
 update(dt){
  this.now+=dt;if(this.adPaused)return;this.updateFx(dt);{const hNow=Math.floor((((Number(this.currentHour())%24)+24)%24));if(hNow!==this._hour)this.applyTimeOfDay(this.world)}if(this.cozyRoom){this.updateCozyRoom(dt);return}if(this.showroom){this.updateShowroom(dt);return}this.updateButterflies();
  for(const o of this.objects)if(o.pulse)o.pos[1]=o.baseY+Math.sin(this.now*1.7+o.pos[0]*.3)*.13;
  // 요정은 천천히 떠다니고, 잡힌 직후에는 잠깐 더 신나게 반짝입니다.
  const cheer=this.faerieCheer&&this.now<this.faerieCheer.until?this.faerieCheer:null;
  for(const o of this.objects)if(o.faerie){const fast=cheer&&cheer.missionId===o.faerieMission;o.pos[1]=o.faerieBase+Math.sin(this.now*(fast?4.2:1.55)+(o.faeriePhase||0))*(fast?.26:.1);o.spin=Math.sin(this.now*.9+(o.faeriePhase||0))*.45}
  if(this.mode==='orbit')for(const p of this.planets)p.spin=(p.spin||0)+dt*.055;
  if(this.mode!=='land')return;
  this.updateVisitorWave();
  this.updateVisitors();
  this.updateForestNpcs(dt);
  this.updateVillain(dt);
  const a=this.avatar;
  let dx=0,dz=0;
  const f=[-Math.sin(this.yaw),-Math.cos(this.yaw)],r=[Math.cos(this.yaw),-Math.sin(this.yaw)];
  if(this.inputs.has('w')||this.inputs.has('arrowup')){dx+=f[0];dz+=f[1]}
  if(this.inputs.has('s')||this.inputs.has('arrowdown')){dx-=f[0];dz-=f[1]}
  if(this.inputs.has('d')||this.inputs.has('arrowright')){dx+=r[0];dz+=r[1]}
  if(this.inputs.has('a')||this.inputs.has('arrowleft')){dx-=r[0];dz-=r[1]}
  const keyMove=Math.hypot(dx,dz)>0;
  /* 1.7.0(#87967): 꾹 누른 동안 매 프레임 손가락 아래 바닥 지점으로 목표를 다시 잡습니다(카메라가 토끼를 따라가므로 계속 그 방향으로 이동). */
  if(this._hold&&this._hold.active&&this.mode==='land'&&!keyMove){const hg=this.hitGround(this._hold.u*this.w,this._hold.v*this.h);if(hg){this.destination=hg;this.avatar.sit=false}}
  if(this.destination&&!keyMove){dx=this.destination.x-a.x;dz=this.destination.z-a.z;
    if(Math.hypot(dx,dz)<.24){this.destination=null;dx=dz=0}}
  /* 1.6.0(2027-01-02) 사용자 지시 "빨리빨리 걷게해" — 걷기 속도 약 1.5배: 보통 1.95 → 2.9 · Shift 3.0 → 4.5 (수동 키·목적지 자동 이동 둘 다 같은 speed). 빠른 산책(광고 10분) 1.75배는 그대로. */
  const n=Math.hypot(dx,dz);let speed=this.inputs.has('shift')?6.5:5.0;/* 1.7.0(#87967 사용자 지시): 기본 걷기 2.9 → 5.0 m/s(시프트 6.5). 구름 날개 ×1.6·번개 망토 ×2.0 배율은 그대로 */if(this.fastWalkUntil&&Date.now()<this.fastWalkUntil)speed*=1.75;/* 1.6.2: 구름 날개 1.6배 · 번개 망토 2.0배 */if(this.look&&this.look.speedMul>1)speed*=this.look.speedMul;
  const target=n?[dx/n*speed,dz/n*speed]:[0,0];
  // 자연스럽게 출발하지만 키를 떼면 미끄러지지 않도록 감속을 더 빠르게
  const easing=1-Math.exp(-dt*(n?4.8:8.5));
  this.walkVelocity[0]+=(target[0]-this.walkVelocity[0])*easing;
  this.walkVelocity[1]+=(target[1]-this.walkVelocity[1])*easing;
  if(Math.hypot(...this.walkVelocity)<.015){this.walkVelocity=[0,0]}
  const moving=Math.hypot(...this.walkVelocity)>.03;
  if(moving){a.x+=this.walkVelocity[0]*dt;a.z+=this.walkVelocity[1]*dt;
    this.clampWalk(a);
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
  /* 1.6.2: 기능성 아이템 — 구름 날개(둥둥 부유) · 망토 흔들림(sway) · 날개 퍼덕임 · 반짝이(왕관·망토·가방) */
  const lookFx=this.look||{};
  /* 1.6.3(2027-01-02 사용자 지시 "날개사면 날아다니게해 둥둥"): 서 있을 때도 훨씬 높이(0.56) · 이동할 땐 더 높이(0.82) 둥둥 */
  const hoverY=lookFx.fly?((moving?.82:.56)+Math.sin(this.now*(moving?2.6:1.9))*.11):0;
  const bob=lookFx.fly?Math.sin(this.now*1.9)*.045:(moving?Math.sin(this.now*6.2)*.032:Math.sin(this.now*.95)*.008);
  {
   const ca=Math.cos(a.angle),sa=Math.sin(a.angle);
   for(const m of this.rabbit||[]){const q=m.rabbitOffset;let qx=q[0],qy=q[1],qz=q[2];
    if(m.wingSide){const fl=Math.sin(this.now*(moving?7.2:2.0)+(m.swayPhase||0))*(moving?.15:.065)*(m.wingK||1);qy+=fl;qx+=fl*.22*m.wingSide;}
    else if(m.sway){const s=Math.sin(this.now*(moving?6.8:1.8)+(m.swayPhase||0));const k=(moving?.075:.016)*m.sway;qy+=Math.abs(s)*k*.7;qz-=s*k*1.3;m.rot=[(m.baseRot&&m.baseRot[0]?m.baseRot[0]:0)-s*.20*m.sway,(m.baseRot&&m.baseRot[1]?m.baseRot[1]:0)];}
    if(m.sparkle){const tw=.5+.5*Math.sin(this.now*3.4+(m.sparklePhase||0));m.emis=.35+tw*.6;const bs=m.baseSize||m.size;m.size=[bs[0]*(.72+tw*.55),bs[1]*(.72+tw*.55),bs[2]*(.72+tw*.55)];}
    m.pos[0]=a.x+qx*ca+qz*sa;
    const extra=a.seatId!=null?(m.partRole==='foot'?.20:m.partRole==='arm'?.08:0):0;
    m.pos[1]=(a.seatId!=null&&m.bagPart)?-9999:this.ground(a.x,a.z)+qy+extra+bob+hoverY+(a.seat||0);
    m.pos[2]=a.z-qx*sa+qz*ca;
    m.spin=a.angle}
  }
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
  if(this.avatarShadow){const sh=this.avatarShadow;sh.pos[0]=a.x;sh.pos[1]=this.ground(a.x,a.z)+.05;sh.pos[2]=a.z;sh.spin=a.angle;const sl=lookFx.fly?.84:1;sh.size=[.46*sl,.02,.40*sl];sh.alpha=lookFx.fly?.18:.3;if(lookFx.fly){sh.pos[1]=this.ground(a.x,a.z)+.05}}
  /* 1.4.0 미니 펫: 토끼 뒤옆을 쫄랑쫄랑 따라다닙니다. 걷는 동안에는 통통 튀고, 쉴 때는 제자리에서 살랑여요. */
  if(this.petParts&&this.petParts.length&&this.pet){
   const p=this.pet;
   const tx=a.x-Math.sin(a.angle)*1.25+Math.cos(a.angle)*.62,tz=a.z-Math.cos(a.angle)*1.25-Math.sin(a.angle)*.62;
   if(!p.init){p.x=tx;p.z=tz;p.init=true;}
   const follow=1-Math.exp(-dt*(moving?3.6:2.4));
   p.x+=(tx-p.x)*follow;p.z+=(tz-p.z)*follow;
   /* 1.6.2: 미니 펫이 늘 둥실 부유하듯 떠 있습니다(걸을 때는 통통 튀고) */
   const hop=Math.sin(this.now*1.9)*.055+.02+(moving?Math.abs(Math.sin(this.now*6.4))*.14:0);
   const ca=Math.cos(a.angle),sa=Math.sin(a.angle),gy=this.ground(p.x,p.z);
   for(const m of this.petParts){const q=m.petOffset;
    m.pos[0]=p.x+q[0]*ca+q[2]*sa;
    m.pos[1]=m.shadow?gy+q[1]:gy+q[1]+hop;
    m.pos[2]=p.z-q[0]*sa+q[2]*ca;
    m.spin=a.angle;}
  }
  /* 1.6.2 기능성 이펙트 — 별빛 왕관의 황금빛 아우라 파티클 · 번개 망토의 황금·하늘빛 반짝이 잔상 */
  if(lookFx.aura==='starlight'&&this.now>=(this._auraAt||0)){this._auraAt=this.now+.09;
   const gyA=this.ground(a.x,a.z),ga=(this.now*2.3)%6.283;
   this.addFx('sphere',[a.x+Math.sin(ga)*.26,gyA+1.34+hoverY+(a.seat||0)+((this.now*1.3)%1)*.4,a.z+Math.cos(ga)*.26],[.055,.055,.055],(Math.floor(this.now*3)%2)?0xffe27a:0xfff6c8,.72,{fxKind:'rise',emis:.9});
   this.addFx('sphere',[a.x+Math.sin(ga+2.1)*.33,gyA+1.22+hoverY+(a.seat||0),a.z+Math.cos(ga+2.1)*.33],[.042,.042,.042],0xfff0a8,.8,{fxKind:'rise',emis:.85});
  }
  if(lookFx.trail==='lightning'&&moving&&this.now>=(this._trailAt||0)){this._trailAt=this.now+.055;
   const gyT=this.ground(a.x,a.z);
   for(let k=0;k<2;k++){const bx=a.x-Math.sin(a.angle)*.38+(Math.random()-.5)*.26,bz=a.z-Math.cos(a.angle)*.38+(Math.random()-.5)*.26;
    this.addFx('sphere',[bx,gyT+.45+hoverY+Math.random()*.75,bz],[.07,.07,.07],k?0x8fd0ff:0xffd85e,.5,{fxKind:'trail',emis:.92,fxSize0:[.075,.075,.075]});}
  }
  /* 1.6.3: 구름 날개를 달고 날면 발밑(gy + hoverY - .05)에 부드러운 흰 솜구름 잔상이 가끔 둥실 남습니다(과부하 금지: 0.1초 간격 + 25%) */
  if(lookFx.fly&&moving&&this.now>=(this._cloudAt||0)&&Math.random()<.25){this._cloudAt=this.now+.1;
   const gyC=this.ground(a.x,a.z),sp=Math.hypot(this.walkVelocity[0],this.walkVelocity[1])||1;
   const cs=.13+Math.random()*.07;
   this.addFx('sphere',[a.x-this.walkVelocity[0]/sp*.22+(Math.random()-.5)*.24,gyC+hoverY-.05+(Math.random()-.5)*.03,a.z-this.walkVelocity[1]/sp*.22+(Math.random()-.5)*.24],[cs,cs*.5,cs],0xffffff,.62,{fxKind:'cloud',emis:.55,fxSize0:[cs,cs*.5,cs],alpha:.62,fxAlpha:.62});}
  this.updateMotes();
  if(this.horizonObj){this.horizonObj.pos[0]=a.x;this.horizonObj.pos[2]=a.z}
  /* 자동 수확이 켜져 있으면 반경 안 쓰레기가 가방 쪽으로 자석처럼 빨려 들어옵니다(꺼짐이면 이 블록은 건너뜀).
     1.6.2: 자석 배낭을 메면 흡입 반경이 2.5배로 넓어집니다. */
  if(this.autoHarvest&&this.trash&&this.trash.length){
   const magR=(this.now<this.magnetBurstUntil?TRASH_MAGNET.burstRadius:TRASH_MAGNET.radius)*((lookFx.magnetMul&&lookFx.magnetMul>1)?lookFx.magnetMul:1);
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
 resize(){const {width,height}=this.canvas.getBoundingClientRect(),scale=Math.min(window.devicePixelRatio||1,1.5);this.w=Math.max(1,Math.round(width*scale));this.h=Math.max(1,Math.round(height*scale));if(this.canvas.width!==this.w||this.canvas.height!==this.h){this.canvas.width=this.w;this.canvas.height=this.h}if(this.gl)this.gl.viewport(0,0,this.w,this.h)}
 drawSky(c,proj,space){
  const gl=this.gl,sp=this.sp;if(!sp)return;
  const fwd=norm(sub(c.aim,c.eye)),right=norm(cross(fwd,[0,1,0])),up=cross(right,fwd);
  gl.useProgram(sp);
  /* 1.1.0 A안(2027-01-01): 우주 화면도 맑은 데이라이트 하늘 — 위는 연하늘(#9fd3e6), 아래는 세이지 화이트(#f3f7ef). */
  const pal=this.world.pal,tp=this.timePal||skyPaletteForHour(this.currentHour(),this.world?.id||'forest');
  const spaceTop=rgb(tp.phase==='night'?0x1b2448:tp.phase==='dawn'?0xb9d5e8:tp.phase==='afternoon'?0xa8cde2:0x9fd3e6);
  const spaceBot=rgb(tp.phase==='night'?0x3a3768:tp.phase==='dawn'?0xf6e3e0:tp.phase==='afternoon'?0xf2ead8:0xf3f7ef);
  gl.uniform3fv(this.sloc.top,space?spaceTop:rgb(tp.top));
  gl.uniform3fv(this.sloc.bot,space?spaceBot:rgb(tp.bot));
  gl.uniform3fv(this.sloc.sunDir,space?norm([.3,.4,.6]):this.sunDir);
  gl.uniform3fv(this.sloc.sunCol,space?[.6,.7,.9]:this.sunCol);
  gl.uniform3fv(this.sloc.right,right);gl.uniform3fv(this.sloc.up,up);gl.uniform3fv(this.sloc.fwd,fwd);
  gl.uniform1f(this.sloc.tan,Math.tan(Math.PI/6));gl.uniform1f(this.sloc.aspect,this.w/this.h);
  gl.uniform1f(this.sloc.stars,space?(tp.phase==='night'?1:0):Math.max(pal.stars||0,tp.stars));gl.uniform1f(this.sloc.time,this.now);
  gl.uniform1f(this.sloc.sunAmt,space?0:tp.sunAmt);
  gl.disable(gl.DEPTH_TEST);gl.depthMask(false);gl.disable(gl.CULL_FACE);
  gl.bindBuffer(gl.ARRAY_BUFFER,this.skyQuad);gl.enableVertexAttribArray(this.sloc.aQ);gl.vertexAttribPointer(this.sloc.aQ,2,gl.FLOAT,false,0,0);
  gl.drawArrays(gl.TRIANGLES,0,6);
  gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.enable(gl.CULL_FACE);
 }
 render(){
  this.resize();const gl=this.gl;if(!gl){this.drawFallback();return}
  const space=this.mode!=='land';
  const tp=this.timePal||skyPaletteForHour(this.currentHour(),this.world?.id||'forest');
  const fogCol=rgb(space?(tp.phase==='night'?0x2a3158:0xeaf3ee):tp.fog); /* 1.1.0 A안: 우주 바탕도 세이지 화이트 · 2.3 시간대 팔레트 */
  if(this.showroom){gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)}
  else if(this.cozyRoom){const bg=rgb(0xf4e8d4);gl.clearColor(bg[0],bg[1],bg[2],1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)}
  else{gl.clearColor(fogCol[0],fogCol[1],fogCol[2],1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)}
  const c=this.camera(),proj=perspective(Math.PI/3,this.w/this.h,.1,700),view=lookAt(c.eye,c.aim);
  if(!this.showroom&&!this.cozyRoom)this.drawSky(c,proj,space);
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
    gl.uniform1f(this.loc.emis,Math.min(1.6,(o.emis??0)*(o.emis?this.lampBoost:1)));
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
  /* 1.7.1: 쓰레기 2D 빌보드 스프라이트 — 불투명 물체 뒤에 그려 깊이 판정은 그대로 받습니다. */
  this.drawSprites(c,proj,view,fogCol,space);
 }
 spriteTexture(id){
  const gl=this.gl;if(!gl)return null;
  if(!this._spriteTex)this._spriteTex=new Map();
  if(this._spriteTex.has(id))return this._spriteTex.get(id);
  const cv=trashSpriteCanvas(id,TRASH_SPRITE_SIZE);if(!cv)return null;
  const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,cv);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);
  this._spriteTex.set(id,tex);return tex;
 }
 drawSprites(c,proj,view,fogCol,space){
  const gl=this.gl,pp=this.pp;if(!gl||!pp)return;
  const list=(this.objects||[]).filter(o=>o.sprite);if(!list.length)return;
  const fwd=norm(sub(c.aim,c.eye)),right=norm(cross(fwd,[0,1,0])),up=cross(right,fwd);
  gl.useProgram(pp);
  gl.uniformMatrix4fv(this.ploc.p,false,proj);gl.uniformMatrix4fv(this.ploc.v,false,view);
  gl.uniform3fv(this.ploc.right,right);gl.uniform3fv(this.ploc.up,up);
  gl.uniform3fv(this.ploc.fog,fogCol);gl.uniform1f(this.ploc.density,space?0:this.fogDensity);
  gl.uniform1i(this.ploc.tex,0);
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.disable(gl.CULL_FACE);gl.activeTexture(gl.TEXTURE0);
  gl.bindBuffer(gl.ARRAY_BUFFER,this.spriteQuad);gl.enableVertexAttribArray(this.ploc.aQ);gl.vertexAttribPointer(this.ploc.aQ,2,gl.FLOAT,false,0,0);
  gl.bindBuffer(gl.ARRAY_BUFFER,this.spriteUv);gl.enableVertexAttribArray(this.ploc.aT);gl.vertexAttribPointer(this.ploc.aT,2,gl.FLOAT,false,0,0);
  for(const o of list){
   const tex=this.spriteTexture(o.sprite);if(!tex)continue;
   gl.bindTexture(gl.TEXTURE_2D,tex);
   gl.uniform3fv(this.ploc.center,[o.pos[0],o.pos[1],o.pos[2]]);
   gl.uniform2f(this.ploc.size,o.size[0],o.size[1]);
   gl.uniform1f(this.ploc.alpha,o.alpha??1);
   gl.drawArrays(gl.TRIANGLES,0,6);
  }
  gl.enable(gl.CULL_FACE);gl.disable(gl.BLEND);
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
  const visible=this.objects.filter(o=>o.shape!=='terrain'&&o.shape!=='horizon'&&o.shape!=='water'&&o.shape!=='farGround'&&!o.villainShadow&&!o.shadow&&(o.rabbitOffset||Math.hypot(o.pos[0]-me.x,o.pos[2]-me.z)<65)).map(render).sort((a,b)=>b.depth-a.depth);
  for(const o of visible){if(o.distantEarth)continue;if(o.sprite){const cv=trashSpriteCanvas(o.sprite,64);if(cv){const sw=Math.max(16,o.size[0]*scale*1.05),sh=Math.max(16,o.size[1]*scale*1.05);c.drawImage(cv,o.sx-sw/2,o.sy-sh/2,sw,sh)}continue}const r=Math.max(1,o.size[0]*scale*.5),sy=o.sy,sx=o.sx;const color='#'+((o.useVC&&o.color===0xffffff)?0xcfc6b8:o.color).toString(16).padStart(6,'0');if(o.shape==='sphere'||o.shape==='blob'||o.shape==='pear'||o.shape==='limb'){
      c.save();c.shadowBlur=o.rabbitOffset?2:5;c.shadowColor='#27504e70';const gr=c.createRadialGradient(sx-r*.4,sy-r*.42,1,sx,sy,r*1.2);gr.addColorStop(0,'#fdfbf3');gr.addColorStop(.16,color);gr.addColorStop(1,color);c.fillStyle=gr;c.beginPath();c.ellipse(sx,sy,Math.max(2,o.size[0]*scale*.55),Math.max(2,o.size[1]*scale*.55),0,0,PI*2);c.fill();c.restore()
    }else if(o.shape==='cup'){
      c.fillStyle=color;c.beginPath();const hw=Math.max(1,o.size[0]*scale*.5),hh=Math.max(1,o.size[1]*scale*.5);c.moveTo(sx-hw,sy-hh);c.lineTo(sx+hw,sy-hh);c.lineTo(sx+hw*.62,sy+hh);c.lineTo(sx-hw*.62,sy+hh);c.closePath();c.fill()
    }else if(o.shape==='cone'||o.shape==='fir'||o.shape==='gem'||o.shape==='roof'){
      c.fillStyle=color;c.beginPath();c.moveTo(sx,sy-o.size[1]*scale*.5);c.lineTo(sx-o.size[0]*scale*.38,sy+o.size[1]*scale*.45);c.lineTo(sx+o.size[0]*scale*.38,sy+o.size[1]*scale*.45);c.closePath();c.fill()
    }else{c.fillStyle=color;c.fillRect(sx-o.size[0]*scale*.42,sy-o.size[1]*scale*.5,Math.max(1,o.size[0]*scale*.84),Math.max(1,o.size[1]*scale))}}
  c.fillStyle='#ffffffad';c.font=`600 ${Math.max(12,Math.round(w*.012))}px system-ui`;c.textAlign='left';c.fillText('가볍게 걷다가 마음에 드는 장소에 머물러 보세요',Math.max(15,w*.03),h*.93);
 }
 /* 2.4(2027-01-02) 배터리·발열 다이어트: 전면 모달이 열리면 setRenderPaused(true) 로 루프를 멈추고,
    탭·앱이 숨겨지면(visibilitychange hidden·pagehide) requestAnimationFrame 루프 자체를 멈춥니다.
    가만히 서 있으면 30fps 상한으로 스로틀하고, 이동·드래그 중에는 60fps 로 그립니다. */
 watchVisibility(){
  if(typeof document==='undefined'||!document.addEventListener)return;
  if(this._visHandler)return;
  this._visHandler=()=>{if(document.visibilityState==='hidden'){this.docHidden=true;this.stopLoop()}else{this.docHidden=false;this.startLoop()}};
  document.addEventListener('visibilitychange',this._visHandler);
  if(typeof window!=='undefined'&&typeof window.addEventListener==='function'){
   this._pageHide=()=>{this.docHidden=true;this.stopLoop()};
   this._pageShow=()=>{if(document.visibilityState!=='hidden'){this.docHidden=false;this.startLoop()}};
   window.addEventListener('pagehide',this._pageHide);window.addEventListener('pageshow',this._pageShow);
  }
 }
 unwatchVisibility(){
  try{if(this._visHandler&&typeof document!=='undefined')document.removeEventListener('visibilitychange',this._visHandler)}catch(e){}
  try{if(this._pageHide&&typeof window!=='undefined'){window.removeEventListener('pagehide',this._pageHide);window.removeEventListener('pageshow',this._pageShow)}}catch(e){}
  this._visHandler=null;this._pageHide=null;this._pageShow=null;
 }
 setRenderPaused(on){const v=!!on;if(this.renderPaused===v)return v;this.renderPaused=v;if(v)this.stopLoop();else this.startLoop();return v}
 isRenderPaused(){return !!this.renderPaused}
 stopLoop(){this._looping=false;if(this.frame){try{cancelAnimationFrame(this.frame)}catch(e){}this.frame=0}}
 startLoop(){if(this._looping||this.suspended||this.renderPaused||this.docHidden)return;this._looping=true;this.last=0;this._lastDrawT=0;this.loop()}
 isIdleInput(){if(this.inputs&&this.inputs.size)return false;if(this.down||this._hold)return false;if(this.pointers&&this.pointers.size)return false;if(this.destination)return false;const v=this.walkVelocity||[0,0];if(Math.hypot(v[0]||0,v[1]||0)>.03)return false;return true}
 loop(){
  if(this.suspended||this.renderPaused||this.docHidden)return;
  const fn=t=>{
   if(this.suspended){this._looping=false;return}
   if(this.renderPaused||this.docHidden){this._looping=false;this.frame=0;return}
   const still=this.isIdleInput();
   if(!still)this._lastActiveAt=t;
   const idle=still&&(!this._lastActiveAt||t-(this._lastActiveAt||0)>(this.idleAfterMs||1200));
   if(idle){const gap=1000/(this.idleFps||30);if(this._lastDrawT&&t-this._lastDrawT<gap-2){this.frame=requestAnimationFrame(fn);return}}
   this._lastDrawT=t;
   let dt=Math.min(.05,Math.max(.002,((t||0)-(this.last||t))/1000));this.last=t;this.update(dt);this.render();this.frame=requestAnimationFrame(fn)
  };
  this.frame=requestAnimationFrame(fn);
 }
 destroy(){this._looping=false;if(this.frame){try{cancelAnimationFrame(this.frame)}catch(e){}this.frame=0}this.suspended=true;this.unwatchVisibility();this.clearChunks()}
}
