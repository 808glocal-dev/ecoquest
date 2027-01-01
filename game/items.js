/** 뽀송별 수집품: 기존 Firebase 포인트와 무관한 기기별 꾸미기 데이터. */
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
];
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
function normBag(raw){const r=raw&&typeof raw==='object'?raw:{};return {materials:r.materials||{},collected:Array.isArray(r.collected)?r.collected:[],owned:Array.isArray(r.owned)?r.owned:[],placed:Array.isArray(r.placed)?r.placed:[],awards:Array.isArray(r.awards)?r.awards:[],dex:r.dex&&typeof r.dex==='object'?r.dex:{},stars:r.stars&&typeof r.stars==='object'?r.stars:{},/* 1.3.0: 내 별 성장(star)·요정 대사(faeryLines)·퀴즈 기록(quiz) — 기존 가방에 합칩니다 */star:r.star&&typeof r.star==='object'?r.star:{},faeryLines:r.faeryLines&&typeof r.faeryLines==='object'?r.faeryLines:{},quiz:r.quiz&&typeof r.quiz==='object'?r.quiz:{},/* 1.4.0: 미니 펫·옷장·출석 */pets:normStrings(r.pets),equippedPet:typeof r.equippedPet==='string'?r.equippedPet:'',wardrobe:normStrings(r.wardrobe),equipped:normEquipped(r.equipped),checkin:normCheckin(r.checkin),/* 1.6.0: 🏡 내 집 */cozy:normCozy(r.cozy)}}
export function loadBag(uid){try{return normBag(JSON.parse(localStorage.getItem(key(uid))||'{}'))}catch{return normBag({})}}
export function emptyBag(){return normBag({})}
export function saveBag(uid,bag){localStorage.setItem(key(uid),JSON.stringify(bag))}
export function findDecor(id){return DECOR.find(x=>x.id===id)}
export function canCraft(bag,item){return item.kind==='explore'&&Object.entries(item.cost||{}).every(([k,n])=>(bag.materials[k]||0)>=n)}
export function craft(bag,item){if(bag.owned.includes(item.id)||!canCraft(bag,item))return false;Object.entries(item.cost).forEach(([k,n])=>bag.materials[k]-=n);bag.owned.push(item.id);return true}
export function collect(bag,key,world){if(bag.collected.includes(key)||!COLLECT[world])return false;bag.collected.push(key);const item=COLLECT[world];bag.materials[item.id]=(bag.materials[item.id]||0)+1;return item}
export function awardVerified(bag,missionId){if(bag.awards.includes(missionId))return null;bag.awards.push(missionId);const item=DECOR.filter(x=>x.kind==='mission')[bag.awards.length%2];if(!bag.owned.includes(item.id))bag.owned.push(item.id);return item}
