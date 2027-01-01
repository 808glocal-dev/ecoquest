/* 뽀송별 — 별 안에서 토끼가 돌아다니며 줍는 쓰레기 (2026-12-12 추가)
   ────────────────────────────────────────────────────────────────────────
   · 쓰레기 종류는 전부 이 파일의 TRASH_TYPES 배열 하나에 들어 있습니다.
     새 종류를 넣을 때는 배열에 한 줄(객체)만 추가하면 화면·개수 세기·테스트가
     모두 따라옵니다. 3D에서는 parts의 도형(구·상자·원뿔·원통·컵)을 그대로 쌓아
     만들고, WebGL이 없는 기기(2D 대체 화면)에서는 parts의 색으로 구분합니다.
   · '밟으면 주워지고, 눌러도 주워지는' 판정과 진행 기록은 엔진(engine.js)과
     화면(main.js)이 이 파일의 순수 함수만 불러서 씁니다. Firebase는 쓰지 않습니다.
   · CO₂·요정 도감·미션 수치는 바꾸지 않습니다. 포인트는 2027-01-01(1.2.0) 사용자 확정으로
     '한 바퀴(10/10) 완주 → 광고 보고 +2P 받기' 한 곳에서만 생깁니다(광고를 끝까지 보고 닫힌 뒤 서버
     api/pposong-ad-reward.js kind:'trash' 가 +2P 적립 · 하루 3회 한도 · 1P=1원 흑자 단가).
     그 밖의 보상 자리는 파일 끝 trashRewardHooks 에 그대로 열어 둡니다. */

export const TRASH_STORE_KEY='pposong_trash_v1';
export const TRASH_TARGET=10;      /* 한 바퀴에 주울 개수(10/10 완주 보상 루프 유지) */
export const TRASH_TARGET_MAX=20;  /* 1.6.2: 자석 배낭·황금 에코백을 메면 한 바퀴 한도가 20개로 늘어납니다(기본 10 은 그대로) */
export const TRASH_CHUNK=48;       /* engine.js의 지형 구역 크기와 같아야 합니다 */
/* 2027-01-02(1.6.0) 사용자 지시 "쓰레기 양 더 많게 만들어줘" — 한 구역에 놓이는 양을 3→6(가까운 곳)·2→3(먼 곳)으로 늘려
   별을 걸으면 쓰레기가 푸짐하게 보이게 합니다(가운데 3×3 구역 기준 27 → 54개). 10/10 완주 보상과 바퀴 규칙은 그대로입니다. */
export const TRASH_SPAWN=Object.freeze({near:6,far:3});

/* 실제 생활에서 나오는 물건들. shape은 engine.js가 그릴 수 있는 도형 이름입니다.
   parts: [도형, x, y, z, 가로, 세로, 깊이, 색]  (y는 땅에서부터의 높이) */
export const TRASH_TYPES=[
 {id:'cola_can',name:'콜라 캔',emoji:'🥤',parts:[
   ['cylinder',0,.24,0,.135,.46,.135,0xd8352b],   /* 빨간 몸통 */
   ['cylinder',0,.485,0,.14,.05,.14,0xd9dee6],    /* 은색 윗면 */
   ['cylinder',0,.015,0,.14,.04,.14,0xc7cdd7],    /* 은색 바닥 */
 ]},
 {id:'paper_cup',name:'종이컵',emoji:'🥛',parts:[
   ['cup',0,.22,0,.26,.44,.26,0xf7f2e5],          /* 흰 종이 몸통 */
   ['cup',0,.34,0,.268,.08,.268,0xbe8b5c],        /* 갈색 띠 */
 ]},
 {id:'pet_bottle',name:'페트병',emoji:'🧴',parts:[
   ['cylinder',0,.33,0,.17,.6,.17,0xd8eef4],      /* 투명한 몸통 */
   ['cylinder',0,.31,0,.175,.2,.175,0x8fc9e2],    /* 라벨 띠 */
   ['cylinder',0,.68,0,.07,.14,.07,0xd2e9ef],     /* 목 */
   ['cylinder',0,.77,0,.085,.08,.085,0x3d7fc0],   /* 파란 뚜껑 */
 ]},
 {id:'plastic_bag',name:'비닐봉투',emoji:'🛍️',parts:[
   ['box',0,.17,0,.36,.34,.26,0xe7edf0],          /* 봉투 몸통 */
   ['box',-.09,.38,0,.06,.14,.05,0xd6dee2],       /* 손잡이 */
   ['box',.09,.38,0,.06,.14,.05,0xd6dee2],
 ]},
 {id:'newspaper',name:'신문·전단지',emoji:'📰',parts:[
   ['box',0,.03,0,.52,.06,.38,0xf3efe1],          /* 바닥에 펼친 종이 */
   ['box',.05,.08,0,.42,.04,.28,0xd9d2c0],        /* 접힌 면 */
 ]},
 {id:'snack_bag',name:'과자 봉지',emoji:'🍿',parts:[
   ['box',0,.16,0,.32,.32,.2,0xef9f3a],           /* 주황 봉지 */
   ['box',0,.2,0,.325,.11,.205,0xfff7e9],         /* 흰 띠 */
 ]},
 {id:'glass_bottle',name:'유리병',emoji:'🍾',parts:[
   ['cylinder',0,.28,0,.15,.52,.15,0x5f9b76],     /* 초록 병 */
   ['cylinder',0,.6,0,.07,.18,.07,0x86b795],      /* 목 */
   ['cylinder',0,.72,0,.078,.07,.078,0xd9c79a],   /* 뚜껑 */
 ]},
];

export function trashType(id){return TRASH_TYPES.find(t=>t.id===id)||null}
export function trashLabel(id){const t=trashType(id);return t?`${t.emoji} ${t.name}`:''}
/* 받침에 맞는 목적격 조사: 콜라 캔'을', 비닐봉투'를' — 알림 문구가 자연스럽게 읽힙니다. */
export function withEul(word){
 const s=String(word||'').trim();
 if(!s)return '';
 const code=s.charCodeAt(s.length-1),hangul=code>=0xac00&&code<=0xd7a3;
 const hasJong=hangul&&((code-0xac00)%28)!==0;
 return s+(hasJong?'을':'를');
}

const hash2=(a,b,salt=0)=>{const n=Math.sin(a*127.1+b*311.7+salt*74.7)*43758.5453123;return n-Math.floor(n)};
const mod=(n,m)=>((n%m)+m)%m;

/* 한 구역(chunk)에 떨어지는 쓰레기. 같은 별·구역·바퀴면 언제나 같은 자리·같은 종류입니다.
   2027-01-02(1.6.0): near(가운데 3×3 구역)에는 TRASH_SPAWN.near(6)개, 그 밖에는 TRASH_SPAWN.far(3)개가 놓입니다(전 3/2개). */
export function trashForChunk(worldId,cx,cz,{round=0,chunk=TRASH_CHUNK,near=false}={}){
  const count=near?TRASH_SPAWN.near:TRASH_SPAWN.far,baseX=cx*chunk,baseZ=cz*chunk,out=[];
  for(let i=0;i<count;i++){
    const u=hash2(cx*31+i*7,cz*43+i*13,11),v=hash2(cx*19+i*17,cz*37-i*11,23);
    const x=baseX+(.16+u*.68)*chunk,z=baseZ+(.16+v*.68)*chunk;
    const typeIndex=mod(cx*3+cz*5+round*4+i*2,TRASH_TYPES.length);
    out.push({
      key:`t:${worldId}:${round}:${cx}:${cz}:${i}`,
      typeId:TRASH_TYPES[typeIndex].id,
      x:Math.round(x*100)/100,
      z:Math.round(z*100)/100,
      chunkKey:`${cx},${cz}`,
    });
  }
  return out;
}

export function emptyHunt(){return {round:0,count:0,picked:[],done:0,total:0,byType:{}}}
function cleanHunt(raw,max=TRASH_TARGET){
  const cap=Math.max(TRASH_TARGET,Math.min(TRASH_TARGET_MAX,Math.floor(Number(max)||TRASH_TARGET)));
  const h=emptyHunt();
  if(!raw||typeof raw!=='object')return h;
  h.round=Math.max(0,Math.floor(Number(raw.round)||0));
  h.count=Math.max(0,Math.min(cap,Math.floor(Number(raw.count)||0)));
  h.done=Math.max(0,Math.floor(Number(raw.done)||0));
  h.total=Math.max(0,Math.floor(Number(raw.total)||0));
  h.picked=Array.isArray(raw.picked)?raw.picked.filter(k=>typeof k==='string').slice(-200):[];
  if(raw.byType&&typeof raw.byType==='object'){
    for(const [id,n] of Object.entries(raw.byType)){
      const v=Math.max(0,Math.floor(Number(n)||0));
      if(v>0&&trashType(id))h.byType[id]=v;
    }
  }
  return h;
}

/* 기기에 저장하는 모양: {v:1, worlds:{[행성id]: 기록}} — 사람·서버와는 무관합니다. */
export function huntStore(raw){
  const store={v:1,worlds:{}};
  if(raw&&typeof raw==='object'&&raw.worlds&&typeof raw.worlds==='object'){
    for(const [wid,h] of Object.entries(raw.worlds))store.worlds[wid]=cleanHunt(h,TRASH_TARGET_MAX);
  }
  return store;
}
export function loadStore(storage){
  try{return huntStore(JSON.parse((storage||globalThis.localStorage)?.getItem(TRASH_STORE_KEY)||'null'))}
  catch(e){return huntStore(null)}
}
export function saveStore(store,storage){
  try{(storage||globalThis.localStorage)?.setItem(TRASH_STORE_KEY,JSON.stringify(huntStore(store)));return true}
  catch(e){return false}
}
/* 1.6.5(2027-01-02 사용자 지시 #87751/#87768 "아이템쓰면 20개 늘어난다고 했는데 안 됨"): 기본 max 를 TRASH_TARGET_MAX 로 둬야 10개 뒤에도 count 가 10으로 잘리지 않고 20까지 이어집니다. */
export function huntOf(store,worldId,max=TRASH_TARGET_MAX){return cleanHunt(store?.worlds?.[worldId],max)}
export function withHunt(store,worldId,hunt){
  const next=huntStore(store);
  next.worlds[worldId]=cleanHunt(hunt,TRASH_TARGET_MAX);
  return next;
}

/* 하나 주웠을 때: 같은 바퀴에서 같은 쓰레기를 두 번 세지 않습니다.
   target 은 한 바퀴 한도 — 기본 TRASH_TARGET(10), 자석 배낭·황금 에코백을 메면 20. */
export function pickFromHunt(hunt,item,target=TRASH_TARGET){
  const goal=Math.max(TRASH_TARGET,Math.min(TRASH_TARGET_MAX,Math.floor(Number(target)||TRASH_TARGET)));
  const cur=cleanHunt(hunt,goal);
  if(!item||!item.key||!trashType(item.typeId))return {hunt:cur,added:false,completed:false,type:null};
  if(cur.picked.includes(item.key))return {hunt:cur,added:false,completed:false,type:trashType(item.typeId)};
  const next=cleanHunt({
    ...cur,
    picked:[...cur.picked,item.key],
    count:cur.count+1,
    total:cur.total+1,
    byType:{...cur.byType,[item.typeId]:(cur.byType[item.typeId]||0)+1},
  },goal);
  const completed=next.count>=goal;
  return {hunt:next,added:true,completed,type:trashType(item.typeId)};
}

/* 다 주운 뒤 다음 바퀴: 주운 자리는 그대로 비우고, 기록(총 개수·완료 횟수)은 남깁니다. */
export function nextHunt(hunt){
  const cur=cleanHunt(hunt,TRASH_TARGET_MAX);
  return cleanHunt({round:cur.round+1,count:0,picked:[],done:cur.done+1,total:cur.total,byType:{}},TRASH_TARGET_MAX);
}

/* ── 1.7.0: 🗑️ 보유 쓰레기 재고 초기화 ──────────────────────────────────
   한 바퀴를 완주해도 사라지지 않고 계속 쌓이는 재활용 재고(bag.trashStock)를,
   예전부터 쓰던 기기는 지금까지 주운 기록(hunt.total)만큼 안전하게 한 번만 채워 줍니다.
   trashStockSeeded 가 true 가 되면 다시 채우지 않아, 상점에서 써서 줄어든 재고가 되살아나지 않습니다. */
export function storeTrashTotal(store){
  let sum=0;
  const worlds=store&&typeof store==='object'&&store.worlds&&typeof store.worlds==='object'?store.worlds:{};
  for(const h of Object.values(worlds))sum+=Math.max(0,Math.floor(Number(h&&h.total)||0));
  return sum;
}
export function seedTrashStock(bag,store){
  if(!bag||typeof bag!=='object')return {changed:false,stock:0};
  const cur=Math.max(0,Math.floor(Number(bag.trashStock)||0));
  if(bag.trashStockSeeded===true)return {changed:false,stock:cur};
  const total=storeTrashTotal(store);
  bag.trashStock=Math.max(cur,total);
  bag.trashStockSeeded=true;
  return {changed:true,stock:bag.trashStock,seeded:total};
}

export function huntText(hunt,worldName='',target=TRASH_TARGET){
  const h=cleanHunt(hunt,TRASH_TARGET_MAX);
  const head=worldName?`${worldName} · `:'';
  return `${head}${h.count}/${target}`;
}

/* ── 기존 보상·미션 체계로 넘기는 지점 ──────────────────────────────────
   지금은 아무 것도 지급하지 않습니다(기존 포인트·CO₂·요정 도감·미션 조건을
   새로 바꾸지 않기로 했기 때문입니다). 연결할 때는 main.js에서 이 두 자리에
   함수를 넣기만 하면 됩니다.
     · onPickup(item, hunt)          — 하나 주울 때마다. item={key,typeId,x,z}
     · onRoundComplete(result)       — 한 바퀴(10개)를 다 주웠을 때.
       result={worldId, round, count, total, byType, done, at}
   넘길 곳 예시:
     · 선물북·가방(items.js)   : awardVerified 같은 기존 지급 함수에 result를 넘겨 새 꾸미기 지급
     · 요정 도감(faeries.js)    : recordCatch(bag,{missionId:...,date:kstDate(),...}) 형태로 기록
     · 포인트·미션(data.js)     : 서버 검증(submitVerifiedMission)을 거친 뒤에만 반영해야 안전합니다 */
export const trashRewardHooks={onPickup:null,onRoundComplete:null};
export function fireTrashHook(name,...args){
  const fn=trashRewardHooks[name];
  if(typeof fn!=='function')return null;
  try{return fn(...args)}catch(e){console.warn('[trash] 훅 실행 오류',name,e&&e.message);return null}
}

/* ── 자동 수확 자석 흡입 (2027-01-01 · 1.2.0) ───────────────────────────────
   자동 수확이 켜져 있으면(engine.setAutoHarvest(true)) 반경 안의 쓰레기가 토끼·가방 쪽으로
   자석처럼 휘어 들어옵니다. 도착(진행률 1)하면 엔진이 바로 pickTrash → 가방/수거 칸(+1)까지 이어집니다.
   꺼져 있으면 engine 은 이 값을 아예 보지 않아 아무 일도 일어나지 않습니다(광고 호출 0회).
   수치는 여기 한 곳: 반경 7.5( 토끼 몸 크기 ≈ 1 기준으로 화면에서 3~4칸 거리), 도착까지 0.34~0.72초. */
export const TRASH_MAGNET=Object.freeze({
  radius:7.5,        /* 끌려오기 시작하는 거리 */
  burstRadius:16,    /* 광고를 보고 돌아온 직후 '슝슝' 몰려오는 순간 반경(2.6초) */
  minDur:.34,        /* 가장 가까울 때 도착까지(초) */
  maxDur:.72,        /* 가장 멀 때 도착까지(초) */
  durPerUnit:.045,   /* 거리 1당 더해지는 초 */
  lift:.75,          /* 끌려오며 살짝 떠오르는 높이(호) */
  arc:.9,            /* 직선에서 옆으로 휘는 최대 폭 — 자석에 빨려드는 곡선 */
  minScale:.16,      /* 가방에 다다랐을 때 크기 비율 */
});
/* 거리에 따른 흡입 시간(초) */
export function magnetDuration(dist){
  const d=Math.max(0,Number(dist)||0);
  return Math.max(TRASH_MAGNET.minDur,Math.min(TRASH_MAGNET.maxDur,TRASH_MAGNET.minDur+d*TRASH_MAGNET.durPerUnit));
}
/* 진행률 p(0=출발 · 1=가방 도착)에서의 위치·높이·크기 비율.
   ease=p² → 처음엔 천천히, 가까울수록 빠르게(가속 흡입). side(±1)로 호가 휘는 방향을 정합니다. */
export function magnetPoint(from,to,p,side=1,cfg=TRASH_MAGNET){
  const t=Math.max(0,Math.min(1,Number(p)||0));
  const ease=t*t;
  const dx=to[0]-from[0],dz=to[2]-from[2];
  const len=Math.hypot(dx,dz)||1;
  const nx=-dz/len*(side<0?-1:1),nz=dx/len*(side<0?-1:1);
  const bend=Math.sin(Math.PI*t)*Math.min(cfg.arc,len*.22);
  const lift=Math.sin(Math.PI*t)*cfg.lift*(1-t*.35);
  return {
    x:from[0]+dx*ease+nx*bend,
    y:from[1]+(to[1]-from[1])*t+lift,
    z:from[2]+dz*ease+nz*bend,
    scale:1-(1-cfg.minScale)*t,
  };
}
