/** 뽀송별 수집품: 기존 Firebase 포인트와 무관한 기기별 꾸미기 데이터. */
import { ITEM_TERMS, ITEM_TERM_DAYS, TERM_DAY_MS, FUNCTIONAL_WEAR_IDS, termMsOf } from '../lib/pposong-item-terms.js?v=1';
export const COLLECT={
 forest:{id:'leaf',name:'초록숨 잎사귀',emoji:'🍃',description:'숲을 걷다가 발견한 잎사귀'},
 ocean:{id:'shell',name:'물결퐁 조개',emoji:'🐚',description:'물가에서 주운 작은 조개'},
 wind:{id:'feather',name:'바람솜 깃털',emoji:'🪶',description:'언덕에 내려앉은 깃털'},
 home:{id:'ribbon',name:'반짝집 리본',emoji:'🎀',description:'골목의 작은 선물'},
 food:{id:'apple',name:'소풍식탁 사과',emoji:'🍎',description:'과수원에서 발견한 사과'},
 sharing:{id:'flower',name:'나눔마을 꽃',emoji:'🌷',description:'마을길의 꽃'},
 quiet:{id:'star',name:'별빛 조각',emoji:'✨',description:'밤길에서 반짝인 조각'},
 dew:{id:'dew',name:'이슬방울',emoji:'💧',description:'목마른 나무에 물을 주고 받은 고마운 이슬',hidden:true}
};
/* 1.7.0(2027-01-02): 별마다 큰 3D 상점 — 쓰레기 N개로 교환하는 집 꾸미기 가구 21종을 새로 넣어
   기존 9종과 합쳐 모두 30종이 됩니다. 새 가구는 kind:'recycle' · trashCost · world(별 테마) · family(방 스프라이트 크기 종류)를 가집니다. */
export const DECOR=[
 {id:'mat',name:'꽃무늬 돗자리',emoji:'🧺',kind:'explore',cost:{leaf:2,flower:1},desc:'나만의 쉼터에 포근한 돗자리'},
 {id:'sea-pot',name:'바다빛 화분',emoji:'🪸',kind:'explore',cost:{shell:2,feather:1},desc:'물결을 닮은 작은 화분'},
 {id:'chair',name:'나무 의자',emoji:'🪑',kind:'explore',cost:{apple:2,ribbon:1},desc:'가만히 앉아 있어도 좋은 의자'},
 {id:'lamp',name:'밤하늘 조명',emoji:'🏮',kind:'explore',cost:{star:2,leaf:1},desc:'별빛이 있는 작은 조명'},
 {id:'mission-plant',name:'실천의 새싹 화분',emoji:'🪴',kind:'mission',desc:'AI 환경 인증을 성공하면 받는 장식'},
 {id:'mission-lamp',name:'맑은별 등불',emoji:'💡',kind:'mission',desc:'환경 인증을 성공하면 받는 장식'},
 /* 1.0.4: 작은 별상점 — 포인트로 받는 앱 안 디지털 아이템(현금·실물 없음). id에 mat/lamp/chair 가 들어가면 엔진이 그 모양으로 그립니다. */
 {id:'shop-mat',name:'별빛 돗자리',emoji:'🌟',kind:'shop',pointCost:30,desc:'작은 별상점에서 포인트로 받는 돗자리'},
 {id:'shop-lamp',name:'달빛 조명',emoji:'🌙',kind:'shop',pointCost:50,desc:'작은 별상점에서 포인트로 받는 조명'},
 {id:'shop-chair',name:'구름 의자',emoji:'☁️',kind:'shop',pointCost:80,desc:'작은 별상점에서 포인트로 받는 의자'},
 /* ── 🌿 초록숨별 ── */
 {id:'monstera-pot',name:'몬스테라 화분',emoji:'🪴',kind:'recycle',trashCost:5,world:'forest',family:'plant',desc:'큼직한 잎이 방 안에 싱그러움을 더해요'},
 {id:'moss-terrarium',name:'이끼 테라리움',emoji:'🌿',kind:'recycle',trashCost:8,world:'forest',family:'small',desc:'유리병 속 작은 이끼 정원'},
 {id:'wood-bookshelf',name:'원목 책장',emoji:'📚',kind:'recycle',trashCost:12,world:'forest',family:'shelf',desc:'좋아하는 책과 작은 화분을 올려 두는 책장'},
 /* ── 🌊 물결퐁별 ── */
 {id:'shell-lamp',name:'조개 전등',emoji:'🐚',kind:'recycle',trashCost:8,world:'ocean',family:'lamp',desc:'조개껍데기 안에서 은은한 불빛이 새어 나와요'},
 {id:'coral-tank',name:'산호 수조',emoji:'🐠',kind:'recycle',trashCost:15,world:'ocean',family:'tank',desc:'분홍 산호와 작은 물고기가 노는 유리 수조'},
 {id:'wave-rug',name:'파도 러그',emoji:'🌊',kind:'recycle',trashCost:10,world:'ocean',family:'rug',desc:'발밑에 잔잔한 파도가 밀려와요'},
 /* ── ☁️ 바람솜별 ── */
 {id:'cloud-cushion',name:'구름 쿠션',emoji:'☁️',kind:'recycle',trashCost:5,world:'wind',family:'cushion',desc:'폭신폭신 구름처럼 부드러운 쿠션'},
 {id:'wind-chime',name:'풍경 종',emoji:'🎐',kind:'recycle',trashCost:8,world:'wind',family:'wall',desc:'바람이 불 때마다 맑은 소리가 나요'},
 {id:'sky-curtain',name:'하늘 커튼',emoji:'🪟',kind:'recycle',trashCost:12,world:'wind',family:'wall',desc:'창가에 하늘빛이 사르르 흘러내려요'},
 /* ── 🏠 반짝집별 ── */
 {id:'tea-table',name:'티테이블',emoji:'🫖',kind:'recycle',trashCost:10,world:'home',family:'table',desc:'따뜻한 차 한 잔을 올려 두는 낮은 탁자'},
 {id:'wall-shelf',name:'벽 선반',emoji:'🕯️',kind:'recycle',trashCost:10,world:'home',family:'shelf',desc:'작은 소품과 촛불을 올려 두는 벽 선반'},
 {id:'fabric-sofa',name:'패브릭 소파',emoji:'🛋️',kind:'recycle',trashCost:20,world:'home',family:'sofa',desc:'푹 파묻혀 쉬고 싶은 포근한 소파'},
 /* ── 🍎 소풍식탁별 ── */
 {id:'picnic-basket',name:'피크닉 바구니',emoji:'🧺',kind:'recycle',trashCost:5,world:'food',family:'small',desc:'과일과 간식이 소복한 피크닉 바구니'},
 {id:'teacup-set',name:'찻잔 세트',emoji:'☕',kind:'recycle',trashCost:8,world:'food',family:'small',desc:'향긋한 차를 나누는 머그와 찻잔 세트'},
 {id:'fruit-basket',name:'과일 바구니',emoji:'🍎',kind:'recycle',trashCost:10,world:'food',family:'small',desc:'잘 익은 사과와 귤이 가득한 바구니'},
 /* ── 🏘️ 나눔마을별 ── */
 {id:'flower-vase',name:'꽃병',emoji:'💐',kind:'recycle',trashCost:5,world:'sharing',family:'small',desc:'마을에서 꺾어 온 들꽃을 꽂아 둔 꽃병'},
 {id:'arch-lamp',name:'아치 램프',emoji:'💡',kind:'recycle',trashCost:10,world:'sharing',family:'lamp',desc:'둥근 아치가 우아한 플로어 램프'},
 {id:'postbox-decor',name:'우체통 장식',emoji:'📮',kind:'recycle',trashCost:12,world:'sharing',family:'small',desc:'마음까지 전해질 것 같은 빨간 우체통'},
 /* ── ✨ 별빛산책별 ── */
 {id:'star-mobile',name:'별빛 모빌',emoji:'🌟',kind:'recycle',trashCost:8,world:'quiet',family:'wall',desc:'천장에서 별과 달이 살랑살랑 흔들려요'},
 {id:'constellation-frame',name:'별자리 액자',emoji:'🖼️',kind:'recycle',trashCost:10,world:'quiet',family:'wall',desc:'밤하늘 별자리를 담아 둔 액자'},
 {id:'crescent-lamp',name:'초승달 무드등',emoji:'🌙',kind:'recycle',trashCost:15,world:'quiet',family:'lamp',desc:'초승달 모양 무드등이 방을 은은하게 밝혀요'},
];
/* 별 상점 '재료 교환' 탭 — 쓰레기 2~3개를 기존 제작 재료 1개로 바꿔, 내 집에서 꾸미기 아이템을 만들 수 있게 합니다. */
export const MATERIAL_EXCHANGE=Object.freeze([
 {id:'leaf',trashCost:2,world:'forest'},
 {id:'shell',trashCost:2,world:'ocean'},
 {id:'feather',trashCost:2,world:'wind'},
 {id:'ribbon',trashCost:3,world:'home'},
 {id:'apple',trashCost:2,world:'food'},
 {id:'flower',trashCost:2,world:'sharing'},
 {id:'star',trashCost:3,world:'quiet'},
]);
export const RECYCLE_DECOR=DECOR.filter(x=>x.kind==='recycle');
export const TRASH_SHOP_WORLDS=Object.freeze(['forest','ocean','wind','home','food','sharing','quiet']);
function key(uid){return 'pposong-items-v4:'+String(uid||'guest')}
/* 1.4.0: 미니 펫 입양(pets·equippedPet) · 옷장(wardrobe·equipped) · 출석 표시(checkin) — 기존 가방에 합치는 필드.
   입양·구매 여부의 기준은 서버(users/{uid}.shopOwned)이고, 여기는 화면 표시용 보관입니다. */
export const WEAR_SLOTS=Object.freeze(['shoes','hat','cape','bag']);
export function emptyEquipped(){return {shoes:'',hat:'',cape:'',bag:''}}
function normEquipped(v){const e=v&&typeof v==='object'?v:{};const out=emptyEquipped();for(const s of WEAR_SLOTS)if(typeof e[s]==='string')out[s]=e[s];return out}
function normStrings(v){return Array.isArray(v)?v.filter(x=>typeof x==='string'):[]}
function normCheckin(v){const c=v&&typeof v==='object'?v:{};return {lastDay:typeof c.lastDay==='string'?c.lastDay:'',streak:Math.max(0,Math.floor(Number(c.streak)||0)),doubledDay:typeof c.doubledDay==='string'?c.doubledDay:''}}
/* 1.6.0(2027-01-02): 🏡 내 집(아늑한 토끼집) — 포만감·기분·하트·먹인 횟수. 이 기기에만 저장합니다(서버 전송 없음).
   normBag 이 필드를 하나씩 복사하는 구조라 여기서 normCozy 로 반드시 챙겨야 저장 후 로드에서 사라지지 않습니다. */
const COZY_FED_KEYS=['water','tea','latte','bento','dango','special'];
function cozyBar(v,fallback){const n=Math.floor(Number(v));return Number.isFinite(n)?Math.max(0,Math.min(100,n)):fallback}
function cozyCount(v){const n=Math.floor(Number(v));return Number.isFinite(n)&&n>0?n:0}
export function normCozy(v){const c=v&&typeof v==='object'?v:{};const fed=c.fed&&typeof c.fed==='object'?c.fed:{};const outFed={};for(const k of COZY_FED_KEYS)outFed[k]=cozyCount(fed[k]);
 return {fullness:cozyBar(c.fullness,60),mood:cozyBar(c.mood,60),hearts:cozyCount(c.hearts),lastTickAt:cozyCount(c.lastTickAt),lastFedAt:cozyCount(c.lastFedAt),fedDay:typeof c.fedDay==='string'?c.fedDay:'',fed:outFed,visits:cozyCount(c.visits),lastVisitDay:typeof c.lastVisitDay==='string'?c.lastVisitDay:''}}
/* 1.7.0: 🗑️ 보유 쓰레기 재고 — 한 바퀴(10/10·20/20)를 완주해도 0으로 사라지지 않고 계속 쌓이는 재활용 화폐/재고.
   trashStockSeeded 는 예전 기록(hunt.total)에서 한 번만 안전하게 채워 넣기 위한 표시입니다. */
function stockCount(v){const n=Math.floor(Number(v));return Number.isFinite(n)&&n>0?n:0}
export function trashStockOf(bag){return stockCount(bag&&bag.trashStock)}
export function addTrashStock(bag,n=1){if(!bag||typeof bag!=='object')return 0;const add=Math.max(0,Math.floor(Number(n)||0));bag.trashStock=stockCount(bag.trashStock)+add;return bag.trashStock}
export function spendTrashStock(bag,n){const cost=Math.max(0,Math.floor(Number(n)||0));if(!bag||typeof bag!=='object')return false;const cur=stockCount(bag.trashStock);if(cur<cost)return false;bag.trashStock=cur-cost;return true}
function normStock(v){return stockCount(v)}
/* 2.0(2027-01-02): 🏡 3D 내 집 배치 — bag.cozyLayout = { [itemId]: { x, z, rot } }.
   방은 10×10 유닛, 가운데가 (0,0), 바닥은 -4.4..4.4 안쪽. rot 은 90°씩 0~3(시계 반대 방향 회전).
   normBag 이 필드를 하나씩 복사하는 구조라 여기서 normCozyLayout 을 반드시 챙겨야 저장 후 로드에서 사라지지 않습니다. */
export const COZY_ROOM_BOUNDS=Object.freeze({min:-4.4,max:4.4});
/* 2.2(2027-01-02 사용자 지시 "집도 너무 작아 늘릴수잇게해"): 내 집 넓히기 1·2·3단계(10·14·18m) —
   가구 배치 경계도 단계에 맞춰 넓어집니다. 1단계는 기존 4.4 그대로. */
export function normHouseLevel(v){const n=Math.floor(Number(v)||1);return n<1?1:n>3?3:n}
export function cozyRoomBoundForLevel(level){const lv=normHouseLevel(level);return lv>=3?8.35:lv===2?6.35:4.4}
let roomBoundMax=4.4;
export function useCozyRoomLevel(level){roomBoundMax=cozyRoomBoundForLevel(level);return roomBoundMax}
function clampRoom(n){const v=Number(n);if(!Number.isFinite(v))return 0;return Math.round(Math.max(-roomBoundMax,Math.min(roomBoundMax,v))*100)/100}
function normRot(n){const v=Math.round(Number(n)||0);return ((v%4)+4)%4}
export function normCozyLayout(v){
 const out={};
 if(!v||typeof v!=='object')return out;
 for(const [id,pos] of Object.entries(v)){
  if(!id||!pos||typeof pos!=='object')continue;
  const x=Number(pos.x),z=Number(pos.z);
  if(!Number.isFinite(x)||!Number.isFinite(z))continue;
  out[id]={x:clampRoom(x),z:clampRoom(z),rot:normRot(pos.rot)};
 }
 return out;
}
export function setCozySpot(layout,id,x,z,rot){
 if(!layout||typeof layout!=='object'||!id)return null;
 const cur=layout[id]&&typeof layout[id]==='object'?layout[id]:{x:0,z:0,rot:0};
 const next={x:clampRoom(x),z:clampRoom(z),rot:rot===undefined?normRot(cur.rot):normRot(rot)};
 layout[id]=next;return next;
}
/* ── 2.1(2027-01-02): 기간제 소모품(내구도) — 기능성 옷 5종 7일 · 상점 교환 가구 14일 · 제작 가구 30일 ──
   기본 기간은 lib/pposong-item-terms.js 한 곳(서버 api/pposong-ad-reward.js 와 공통)에 있습니다.
   bag.itemExpires = { [itemId]: 만료 시각(ms) }. 기존 보유자는 첫 로드에서 지금부터 기본 기간을 받습니다. */
export function itemTermKind(id){
 if(FUNCTIONAL_WEAR_IDS.includes(id))return 'functional';
 const d=findDecor(id);
 if(!d)return '';
 if(d.kind==='recycle')return 'shopFurniture';
 if(d.kind==='explore')return 'craftedFurniture';
 return '';
}
export function itemTermMs(id){return termMsOf(itemTermKind(id))}
export function normItemExpires(v){
 const out={};
 if(!v||typeof v!=='object')return out;
 for(const [id,at] of Object.entries(v)){const n=Number(at);if(id&&Number.isFinite(n)&&n>0)out[id]=Math.floor(n)}
 return out;
}
export function itemExpiresAt(bag,id){const v=bag&&bag.itemExpires&&bag.itemExpires[id];const n=Number(v);return Number.isFinite(n)&&n>0?Math.floor(n):0}
export function isItemExpired(bag,id,now=Date.now()){if(!itemTermMs(id))return false;const at=itemExpiresAt(bag,id);return at>0&&now>=at}
/* 배지 문구: 하루 이상 남으면 D-7 / D-14 / D-30, 마지막 날에는 N시간 남음, 끝났으면 기간 만료. */
export function itemExpiresText(expiresAt,now=Date.now(),lang='ko'){
 const at=Number(expiresAt)||0;if(!at)return '';
 const diff=at-now;
 if(diff<=0)return lang==='en'?'Expired':'기간 만료';
 if(diff>=TERM_DAY_MS)return `D-${Math.ceil(diff/TERM_DAY_MS)}`;
 const hours=Math.max(1,Math.ceil(diff/(60*60*1000)));
 return lang==='en'?`${hours}h left`:`${hours}시간 남음`;
}
/* 새 기간 시작(구매·교환·제작·재구매). fromServer 가 있으면 서버가 정한 만료 시각을 그대로 씁니다. */
export function grantItemTerm(bag,id,now=Date.now(),fromServer=0){
 if(!bag||typeof bag!=='object')return 0;
 const ms=itemTermMs(id);if(!ms)return 0;
 if(!bag.itemExpires||typeof bag.itemExpires!=='object')bag.itemExpires={};
 const at=Math.floor(Number(fromServer)||now+ms);
 bag.itemExpires[id]=at;
 return at;
}
/* 만료된 것 정리 — 기능성 옷은 착용 해제, 가구는 내 집 배치(bag.placed · bag.cozyLayout)에서 내립니다.
   보유 목록(bag.owned · bag.wardrobe)은 남겨 두어 '만료됨 · 다시 교환/다시 받기' 상태로 보여 줍니다. */
export function expireItemTerms(bag,now=Date.now()){
 const res={changed:false,equipped:0,released:0};
 if(!bag||typeof bag!=='object')return res;
 if(bag.equipped&&typeof bag.equipped==='object'){
  for(const slot of Object.keys(bag.equipped)){
   const id=bag.equipped[slot];if(typeof id!=='string'||!id)continue;
   if(itemTermKind(id)==='functional'&&isItemExpired(bag,id,now)){bag.equipped[slot]='';res.equipped++;res.changed=true}
  }
 }
 const releasedIds=new Set();
 if(Array.isArray(bag.placed)){
  const before=bag.placed.length;
  bag.placed=bag.placed.filter(id=>{if(itemTermKind(id)&&isItemExpired(bag,id,now)){releasedIds.add(id);return false}return true});
  if(bag.placed.length!==before)res.changed=true;
 }
 if(bag.cozyLayout&&typeof bag.cozyLayout==='object'){
  for(const id of Object.keys(bag.cozyLayout)){if(itemTermKind(id)&&isItemExpired(bag,id,now)){releasedIds.add(id);delete bag.cozyLayout[id];res.changed=true}}
 }
 res.released=releasedIds.size;
 return res;
}
/* 기존 보유자(만료 시각이 없는 아이템)에게 첫 로드 시점 기준 기본 기간을 부여하고 만료된 것을 정리합니다. */
export function ensureItemTerms(bag,now=Date.now()){
 const res={seeded:0,equipped:0,released:0,changed:false};
 if(!bag||typeof bag!=='object')return res;
 bag.itemExpires=normItemExpires(bag.itemExpires);
 const owned=new Set([...(Array.isArray(bag.owned)?bag.owned:[]),...(Array.isArray(bag.wardrobe)?bag.wardrobe:[])]);
 for(const id of owned){
  if(typeof id!=='string'||!itemTermKind(id))continue;
  if(!(Number(bag.itemExpires[id])>0)){bag.itemExpires[id]=Math.floor(now+itemTermMs(id));res.seeded++}
 }
 const ex=expireItemTerms(bag,now);
 res.equipped=ex.equipped;res.released=ex.released;res.changed=res.seeded>0||ex.changed;
 return res;
}
function normBag(raw){const r=raw&&typeof raw==='object'?raw:{};const houseLevel=normHouseLevel(r.houseLevel);roomBoundMax=cozyRoomBoundForLevel(houseLevel);return {houseLevel,materials:r.materials||{},collected:Array.isArray(r.collected)?r.collected:[],owned:Array.isArray(r.owned)?r.owned:[],placed:Array.isArray(r.placed)?r.placed:[],awards:Array.isArray(r.awards)?r.awards:[],dex:r.dex&&typeof r.dex==='object'?r.dex:{},stars:r.stars&&typeof r.stars==='object'?r.stars:{},/* 1.3.0: 내 별 성장(star)·요정 대사(faeryLines)·퀴즈 기록(quiz) — 기존 가방에 합칩니다 */star:r.star&&typeof r.star==='object'?r.star:{},faeryLines:r.faeryLines&&typeof r.faeryLines==='object'?r.faeryLines:{},quiz:r.quiz&&typeof r.quiz==='object'?r.quiz:{},/* 1.4.0: 미니 펫·옷장·출석 */pets:normStrings(r.pets),equippedPet:typeof r.equippedPet==='string'?r.equippedPet:'',wardrobe:normStrings(r.wardrobe),equipped:normEquipped(r.equipped),checkin:normCheckin(r.checkin),/* 1.6.0: 🏡 내 집 */cozy:normCozy(r.cozy),/* 1.7.0: 🗑️ 보유 쓰레기 재고 */trashStock:normStock(r.trashStock),trashStockSeeded:r.trashStockSeeded===true,/* 2.0: 🏡 3D 내 집 가구 배치 좌표·각도 */cozyLayout:normCozyLayout(r.cozyLayout),/* 2.0: 별별 특색 활동 하루 1회 기록 */activity:normActivity(r.activity),/* 2.1: 기간제 소모품 만료 시각 */itemExpires:normItemExpires(r.itemExpires)}}
export function loadBag(uid){let bag;try{bag=normBag(JSON.parse(localStorage.getItem(key(uid))||'{}'))}catch{bag=normBag({})}try{ensureItemTerms(bag)}catch(e){}return bag}
/* 2.0(2027-01-02 · #88337/#88368): 별마다 특색 활동 1개 — 하루 1회 1탭 활동 기록(이 기기에만 저장).
   학교·전통시장·횡단보도 같은 공통 동네 명소를 없애고, 일곱 별의 테마에 딱 맞는 활동만 남깁니다. */
export const STAR_ACTIVITY_IDS=Object.freeze(['forest','ocean','wind','home','food','sharing','quiet']);
function normActivity(v){const n=v&&typeof v==='object'?v:{};const done={};if(n.done&&typeof n.done==='object')for(const id of STAR_ACTIVITY_IDS)if(n.done[id]===true)done[id]=true;return {day:typeof n.day==='string'?n.day:'',done}}
export function starActivityDone(bag,worldId,day){const n=bag&&bag.activity;return !!(n&&n.day===day&&n.done&&n.done[worldId]===true)}
export function markStarActivity(bag,worldId,day){if(!bag||typeof bag!=='object'||!STAR_ACTIVITY_IDS.includes(worldId))return false;const cur=normActivity(bag.activity);if(cur.day!==day){bag.activity={day:String(day||''),done:{}}}else bag.activity=cur;bag.activity.done[worldId]=true;return true}
export function emptyBag(){return normBag({})}
export function saveBag(uid,bag){localStorage.setItem(key(uid),JSON.stringify(bag))}
export function findDecor(id){return DECOR.find(x=>x.id===id)}
export function canCraft(bag,item){return item.kind==='explore'&&Object.entries(item.cost||{}).every(([k,n])=>(bag.materials[k]||0)>=n)}
export function craft(bag,item){const now=Date.now();if(!item||item.kind!=='explore'||!canCraft(bag,item))return false;const had=Array.isArray(bag.owned)&&bag.owned.includes(item.id);if(had&&!isItemExpired(bag,item.id,now))return false;Object.entries(item.cost).forEach(([k,n])=>bag.materials[k]-=n);if(!had)bag.owned.push(item.id);grantItemTerm(bag,item.id,now);return true}
export function collect(bag,key,world){if(bag.collected.includes(key)||!COLLECT[world])return false;bag.collected.push(key);const item=COLLECT[world];bag.materials[item.id]=(bag.materials[item.id]||0)+1;return item}
export function awardVerified(bag,missionId){if(bag.awards.includes(missionId))return null;bag.awards.push(missionId);const item=DECOR.filter(x=>x.kind==='mission')[bag.awards.length%2];if(!bag.owned.includes(item.id))bag.owned.push(item.id);return item}
/* ── 1.7.0: 별 상점 쓰레기 교환 ─────────────────────────────────────────── */
export function recycleDecorOf(world=null){return DECOR.filter(x=>x.kind==='recycle'&&(!world||x.world===world))}
export function canExchangeDecor(bag,itemOrId,now=Date.now()){const item=typeof itemOrId==='string'?findDecor(itemOrId):itemOrId;if(!item||item.kind!=='recycle')return false;if(!bag||!Array.isArray(bag.owned))return false;if(bag.owned.includes(item.id)&&!isItemExpired(bag,item.id,now))return false;return stockCount(bag.trashStock)>=(Number(item.trashCost)||0)}
/* 2.1: 기간이 끝난 가구(만료)는 쓰레기로 다시 교환해 새 만료 시각(14일)으로 되살립니다. */
export function exchangeDecor(bag,itemOrId,now=Date.now()){
 const item=typeof itemOrId==='string'?findDecor(itemOrId):itemOrId;
 if(!item||item.kind!=='recycle')return {ok:false,reason:'unknown'};
 if(!bag||typeof bag!=='object'||!Array.isArray(bag.owned))return {ok:false,reason:'bag'};
 const had=bag.owned.includes(item.id);
 if(had&&!isItemExpired(bag,item.id,now))return {ok:false,reason:'owned',item};
 const cost=Math.max(0,Math.floor(Number(item.trashCost)||0));
 if(stockCount(bag.trashStock)<cost)return {ok:false,reason:'stock',item,cost};
 bag.trashStock=stockCount(bag.trashStock)-cost;
 if(!had)bag.owned.push(item.id);
 const expiresAt=grantItemTerm(bag,item.id,now);
 return {ok:true,item,cost,stock:bag.trashStock,expiresAt};
}
export function findMaterialExchange(id){return MATERIAL_EXCHANGE.find(x=>x.id===id)||null}
export function canExchangeMaterial(bag,materialId){const m=findMaterialExchange(materialId);if(!m||!bag)return false;return stockCount(bag.trashStock)>=m.trashCost}
export function exchangeMaterial(bag,materialId){
 const m=findMaterialExchange(materialId);
 if(!m)return {ok:false,reason:'unknown'};
 if(!bag||typeof bag!=='object')return {ok:false,reason:'bag'};
 if(stockCount(bag.trashStock)<m.trashCost)return {ok:false,reason:'stock',material:m,cost:m.trashCost};
 bag.trashStock=stockCount(bag.trashStock)-m.trashCost;
 if(!bag.materials||typeof bag.materials!=='object')bag.materials={};
 bag.materials[m.id]=(Number(bag.materials[m.id])||0)+1;
 return {ok:true,material:m,cost:m.trashCost,stock:bag.trashStock,count:bag.materials[m.id]};
}
