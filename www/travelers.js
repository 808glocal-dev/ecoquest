/* 뽀송별 — 같은 별에서 다른 여행자를 만나는 기능의 순수 로직과 화면 조각.
   Firebase 없이 Node에서도 돌아가게 두어 tests/travelers.test.mjs가 그대로 검사합니다.
   공개하는 것: 표시 이름, 한 줄 소개, 머무는 별, 게임 속 좌표, 최근 접속 시각, 짧은 인사뿐입니다.
   이메일·전화번호·UID 원본은 다른 사람의 화면이나 목록으로 내보내지 않습니다. */

export const PLANETS=['forest','ocean','wind','home','food','sharing','quiet'];

/* 접속이 45초 넘게 갱신되지 않은 여행자는 목록에서 사라집니다.
   12초마다 내 접속을 다시 남기므로 두 번쯤 놓쳐도 45초까지는 남아 있어요. */
export const PRESENCE_TTL_MS=45000;
export const PRESENCE_PING_MS=12000;
export const MIN_PING_GAP_MS=3500;
export const MAX_TRAVELERS=24;
export const MAX_RECEIVED=20;
export const MAX_NAME=20;
export const MAX_INTRO=40;
export const MAX_GREETING=40;
export const NEAR_DISTANCE=5;
export const GREETING_CHOICES=['👋 안녕하세요!','🌿 같이 걸어요','✨ 반가워요','🐰 조용히 산책 중이에요'];

/* ── 1:1 대화 ─────────────────────────────────────────────────────────────
   같은 별에 있는 여행자와만 대화합니다. 방은 두 uid를 정렬해 이어 붙인 id 하나이고,
   메시지는 그 방 아래에 쌓입니다(pposongChats/{chatId}/messages/{msgId}). */
export const MAX_CHAT=200;
export const CHAT_LOAD=50;
export const MAX_SHOW_NAME=10;
/* ── 새 메시지 알림 ───────────────────────────────────────────────────────
   패널이 닫혀 있어도 새 메시지를 알아채도록, 같은 별에 있는 사람마다 최근 몇 개만 구독합니다.
   "읽음"은 마지막으로 본 메시지의 시각(서버가 찍은 값)을 이 기기에 저장하는 방식이라
   서버 필드 추가나 보안 규칙 변경이 필요 없습니다. */
export const UNREAD_LOAD=8;      // 사람마다 받아 두는 최근 메시지 수(구독 1건당 읽기)
export const BADGE_MAX=9;        // 배지는 9까지 숫자, 그 위는 '9+'
export const TOAST_GAP_MS=3000;  // 같은 사람 메시지가 연달아 와도 3초에 한 번만 알린다
export const SOUND_PREF_KEY='pposong.travelers.sound';
export const TOAST_TEXT_MAX=40;
/* 보안 규칙(firestore.rules.여행자만남)의 hasOnly 목록과 같아야 합니다. */
export const CHAT_KEYS=['from','to','text','createdAt','planet'];

/* 여행자마다 다른 색. uid를 해시해 고르므로 같은 사람은 언제나 같은 색입니다.
   3D 아바타와 목록·대화창이 같은 값을 씁니다. */
export const AVATAR_COLORS=[
 {key:'rose',hex:'#f7c3d0',num:0xf7c3d0},
 {key:'butter',hex:'#f6d98d',num:0xf6d98d},
 {key:'leaf',hex:'#bfe39a',num:0xbfe39a},
 {key:'mint',hex:'#92dcdc',num:0x92dcdc},
 {key:'sky',hex:'#a9cdf5',num:0xa9cdf5},
 {key:'lavender',hex:'#cbbcf2',num:0xcbbcf2},
 {key:'peach',hex:'#f5b992',num:0xf5b992},
 {key:'sand',hex:'#ddd0b0',num:0xddd0b0},
];
export function hashString(text){
 const value=String(text??'');
 let h=0x811c9dc5;
 for(let i=0;i<value.length;i++){h^=value.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0}
 return h>>>0;
}
export function avatarColor(uid){
 const index=hashString(uid)%AVATAR_COLORS.length;
 const color=AVATAR_COLORS[index];
 return {index,key:color.key,hex:color.hex,num:color.num};
}

/* 보안 규칙(firestore.rules.여행자만남)의 hasOnly 목록과 같아야 합니다.
   1.6.1(2027-01-02): equipped(착용한 옷 4슬롯)·equippedPet(함께 다니는 미니 펫)을 더해
   다른 유저 화면에도 내 토끼의 머리핀·모자·신발·망토·가방과 미니 펫이 보이게 합니다. */
export const PRESENCE_KEYS=['visible','planet','displayName','avatar','intro','x','z','missionCount','estimatedCo2','equipped','equippedPet','updatedAt'];
export const GREETING_KEYS=['fromName','text','planet','createdAt'];
/* 옷 id(wear-*)·펫 id(pet-*)만 실어 보냅니다 — 이상한 문자열은 버리고 기본 모습으로 보여 줍니다. */
export const LOOK_SLOTS=['shoes','hat','cape','bag'];
const WEAR_ID=/^wear-[a-z0-9-]{1,26}$/, PET_ID=/^pet-[a-z0-9-]{1,26}$/;
export function cleanEquipped(raw){
 const e=raw&&typeof raw==='object'?raw:{};
 const out={shoes:'',hat:'',cape:'',bag:''};
 for(const slot of LOOK_SLOTS){const id=typeof e[slot]==='string'?e[slot].trim():'';out[slot]=WEAR_ID.test(id)?id:''}
 return out;
}
export function cleanPetId(raw){
 const id=typeof raw==='string'?raw.trim():'';
 return PET_ID.test(id)?id:'';
}

const CONTROL=/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028\u2029\u2060\ufeff]/g;

/* 글자 수는 이모지를 한 글자로 세고, 줄바꿈·제어문자는 공백 한 칸으로 줄입니다. */
function cut(text,max){
 const chars=Array.from(text);
 return chars.length>max?chars.slice(0,max).join('').trim():text;
}
export function cleanText(raw,max=MAX_INTRO){
 const text=String(raw??'').replace(CONTROL,' ').replace(/\s+/g,' ').trim();
 return cut(text,max);
}
export function cleanName(raw){return cleanText(raw,MAX_NAME)||'여행자'}
export function cleanIntro(raw){return cleanText(raw,MAX_INTRO)}
export function cleanGreeting(raw){return cleanText(raw,MAX_GREETING)}
export function cleanChat(raw){return cleanText(raw,MAX_CHAT)}
/* 이름표처럼 짧게 보여 줄 때: 10자를 넘으면 줄임표로 줄입니다(이모지는 한 글자). */
export function shortName(raw,max=MAX_SHOW_NAME){
 const name=cleanName(raw);
 const chars=Array.from(name);
 if(chars.length<=max)return name;
 return chars.slice(0,Math.max(1,max-1)).join('')+'…';
}
/* 두 사람의 방 id. uid에는 밑줄이 없으므로(익명·구글 uid 모두 영숫자) 정렬해 이어 붙입니다. */
export function chatIdFor(uidA,uidB){
 const a=String(uidA??''),b=String(uidB??'');
 if(!a||!b||a===b)return '';
 if(a.includes('_')||b.includes('_'))return '';
 return [a,b].sort().join('_');
}
/* 메시지 문서들 → 보낸 순서대로. 내 말인지(mine)는 selfUid로 판단합니다. */
export function chatFromDocs(docs,{selfUid=null,max=CHAT_LOAD}={}){
 const out=[];
 for(const raw of docs||[]){
  const data=docData(raw);
  if(!data)continue;
  const text=cleanChat(data.text);
  if(!text)continue;
  const from=String(data.from??''),to=String(data.to??'');
  if(!from||!to)continue;
  out.push({
   id:String(raw?.id??''),
   from,
   to,
   text,
   mine:!!selfUid&&from===String(selfUid),
   planet:validPlanet(data.planet)?data.planet:null,
   createdAt:toMillis(data.createdAt),
  });
 }
 out.sort((a,b)=>a.createdAt-b.createdAt||String(a.id).localeCompare(String(b.id)));
 return out.slice(Math.max(0,out.length-Math.max(1,max)));
}
/* 말풍선 옆 시각(기기 시간대 기준, 24시간제). */
export function clockLabel(value){
 const ms=toMillis(value);
 if(!ms)return '';
 const date=new Date(ms);
 return `${String(date.getHours()).padStart(2,'0')}:${String(date.getMinutes()).padStart(2,'0')}`;
}
export function validPlanet(id){return PLANETS.includes(id)}

/* ── 새 메시지 알림 로직 ─────────────────────────────────────────────────
   chatFromDocs가 정리한 메시지 목록에서, 마지막으로 본 시각 이후에 온 남의 말만 골라냅니다.
   시각은 서버가 찍은 값을 그대로 비교하므로 기기 시계가 틀어져 있어도 순서가 흔들리지 않습니다. */
export function unreadMessages(messages,lastReadAt){
 const since=Number(lastReadAt)||0;
 return (messages||[]).filter(m=>m&&!m.mine&&Number(m.createdAt)>since);
}
/* 배지에 쓸 숫자 문자열. 0이면 빈 문자열(배지 숨김). */
export function badgeText(count){
 const n=Math.floor(Number(count)||0);
 if(n<=0)return '';
 return n>BADGE_MAX?`${BADGE_MAX}+`:String(n);
}
/* 같은 사람의 토스트는 minGap 안에 한 번만. */
export function toastAllowed(lastAt,now=Date.now(),minGap=TOAST_GAP_MS){
 const prev=Number(lastAt)||0;
 if(!prev)return true;
 return Number(now)-prev>=minGap;
}
/* 알림 소리는 기본 켜짐. 기기에 'off'라고 저장했을 때만 꺼집니다. */
export function soundOnFrom(raw){return String(raw??'')!=='off'}
/* 읽음 시각을 저장할 열쇠. 사람(uid)마다 따로 둡니다. */
export function readAtKey(myUid,peerUid){
 const a=String(myUid??''),b=String(peerUid??'');
 if(!a||!b)return '';
 return `pposong.travelers.read.${a}.${b}`;
}
/* 토스트 한 줄: "💬 유스리더: 안녕하세요". 길면 줄여 씁니다. */
export function toastText(name,text){
 const who=shortName(name,MAX_SHOW_NAME);
 const body=cleanText(text,TOAST_TEXT_MAX);
 return `💬 ${who}: ${body}`;
}

/* Firestore Timestamp·Date·숫자·{seconds} 모두 밀리초로. 알 수 없으면 0. */
export function toMillis(value){
 if(value==null)return 0;
 if(typeof value==='number')return Number.isFinite(value)?value:0;
 if(typeof value==='string'){const t=Date.parse(value);return Number.isFinite(t)?t:0}
 if(value instanceof Date)return Number.isFinite(value.getTime())?value.getTime():0;
 if(typeof value.toMillis==='function'){const t=Number(value.toMillis());return Number.isFinite(t)?t:0}
 if(typeof value.seconds==='number')return value.seconds*1000+Math.round((Number(value.nanoseconds)||0)/1e6);
 return 0;
}
export function ageOf(updatedAt,now=Date.now()){
 const t=toMillis(updatedAt);
 if(!t)return null;
 return Math.max(0,Number(now)-t);   // 기기 시계가 서버보다 느리면 음수가 나오므로 0으로
}
export function isFresh(updatedAt,now=Date.now(),ttl=PRESENCE_TTL_MS){
 const age=ageOf(updatedAt,now);
 return age!=null&&age<=ttl;
}
export function ageLabel(updatedAt,now=Date.now()){
 const age=ageOf(updatedAt,now);
 if(age==null)return '접속 시각을 알 수 없어요';
 if(age<20000)return '지금 이 별에 있어요';
 if(age<60000)return `${Math.max(5,Math.round(age/5000)*5)}초 전`;
 const minutes=Math.round(age/60000);
 return `${minutes}분 전`;
}

/* 접속 문서에서 실제 필드를 꺼냅니다.
   Firestore 스냅샷(data() 함수)·data.js가 넘기는 {id,data} 묶음·평평한 객체 셋 다 받아 줍니다. */
function docData(raw){
 const inner=raw?.data;
 if(typeof inner==='function')return inner();
 if(inner&&typeof inner==='object')return inner;
 return raw;
}
function docId(raw,data){return String(raw?.id??raw?.uid??data?.uid??'')}
function optionalNumber(value){
 if(value==null||value==='')return null;
 const n=Number(value);
 return Number.isFinite(n)&&n>=0?n:null;
}

/* 접속 문서들 → 지금 이 별에 있는 다른 여행자 목록(이름순으로 고정해 화면이 덜 흔들리게). */
export function travelersFromDocs(docs,{selfUid=null,planet=null,now=Date.now(),ttl=PRESENCE_TTL_MS,max=MAX_TRAVELERS}={}){
 const out=[];
 for(const raw of docs||[]){
  const data=docData(raw);
  if(!data)continue;
  const uid=docId(raw,data);
  if(!uid||uid===selfUid)continue;
  if(data.visible!==true)continue;
  if(!validPlanet(data.planet))continue;
  if(planet&&data.planet!==planet)continue;
  if(!isFresh(data.updatedAt,now,ttl))continue;
  const name=cleanName(data.displayName);
  out.push({
   uid,
   name,
   intro:cleanIntro(data.intro),
   planet:data.planet,
   x:Number(data.x)||0,
   z:Number(data.z)||0,
   missionCount:optionalNumber(data.missionCount),
   estimatedCo2:optionalNumber(data.estimatedCo2),
   /* 1.6.1: 상대 토끼의 착용 옷·미니 펫. 예전 클라이언트가 안 보내면 기본 토끼(빈 값)로 안전하게 그립니다. */
   equipped:cleanEquipped(data.equipped),
   equippedPet:cleanPetId(data.equippedPet),
   updatedAt:toMillis(data.updatedAt),
  });
 }
 out.sort((a,b)=>a.name.localeCompare(b.name,'ko')||a.uid.localeCompare(b.uid));
 return out.slice(0,max);
}

/* 내 토끼에게 가장 가까이 있는 여행자. 가까이 있으면 3D 화면에서 바로 인사할 수 있어요. */
export function nearestTraveler(list,pos,{max=NEAR_DISTANCE}={}){
 const x=Number(pos?.x)||0,z=Number(pos?.z)||0;
 let best=null;
 for(const traveler of list||[]){
  const distance=Math.hypot((Number(traveler.x)||0)-x,(Number(traveler.z)||0)-z);
  if(distance<=max&&(!best||distance<best.distance))best={traveler,distance};
 }
 return best;
}

/* 받은 인사들 → 최근 것이 위로. 보낸 사람 한 명당 마지막 인사 하나(문서 하나)만 남습니다. */
export function greetingsFromDocs(docs,{now=Date.now(),max=MAX_RECEIVED}={}){
 const out=[];
 for(const raw of docs||[]){
  const data=docData(raw);
  if(!data)continue;
  const fromUid=docId(raw,data);
  const text=cleanGreeting(data.text);
  if(!fromUid||!text)continue;
  out.push({
   fromUid,
   fromName:cleanName(data.fromName),
   text,
   planet:validPlanet(data.planet)?data.planet:null,
   createdAt:toMillis(data.createdAt),
   ageMs:ageOf(data.createdAt,now),
  });
 }
 out.sort((a,b)=>b.createdAt-a.createdAt);
 return out.slice(0,max);
}

/* 보내는 접속 문서. updatedAt은 부르는 쪽이 serverTimestamp()로 채웁니다.
   1.6.1: equipped{shoes,hat,cape,bag}·equippedPet 도 함께 싣습니다(보안 규칙이 허용하는 두 필드). */
export function presencePayload({name,intro='',planet,x=0,z=0,missionCount=null,estimatedCo2=null,equipped=null,equippedPet=''}){
 const coord=n=>Math.max(-100000,Math.min(100000,Number(n)||0));
 return {
  visible:true,
  planet:validPlanet(planet)?planet:PLANETS[0],
  displayName:cleanName(name),
  avatar:'bunny',
  intro:cleanIntro(intro),
  x:coord(x),
  z:coord(z),
  missionCount:estimate(missionCount),
  estimatedCo2:estimate(estimatedCo2),
  equipped:cleanEquipped(equipped),
  equippedPet:cleanPetId(equippedPet),
  updatedAt:null,   // 부르는 쪽이 serverTimestamp()로 채웁니다
 };
}
function estimate(value){
 if(value==null||value==='')return null;
 const n=Number(value);
 if(!Number.isFinite(n)||n<0)return null;
 return Math.round(n*100)/100;
}

/* 서버 시각과 기기 시계의 차이를 몇 개 표본의 중앙값으로 어림합니다.
   기기 시계가 몇 초 틀어져 있어도 다른 여행자가 사라지지 않게 하려는 것입니다. */
export function createServerClock(){
 let offset=0;
 const samples=[];
 return {
  now(){return Date.now()+offset},
  get offset(){return offset},
  note(serverMs,localMs=Date.now()){
   const server=Number(serverMs);
   if(!Number.isFinite(server)||server<=0)return offset;
   const candidate=server-Number(localMs||Date.now());
   if(!Number.isFinite(candidate)||Math.abs(candidate)>10*60*1000)return offset;
   samples.push(candidate);
   if(samples.length>7)samples.shift();
   const sorted=[...samples].sort((a,b)=>a-b);
   offset=Math.round(sorted[Math.floor(sorted.length/2)]);
   return offset;
  },
 };
}

/* ── 화면 조각 ─────────────────────────────────────────────────────────────
   패널을 한 번 만들고 update(state)로 목록만 다시 그립니다. 인사말을 쓰는 중이거나
   소개를 고치는 중에 12초마다 새 접속이 들어와도 입력하던 글이 지워지지 않게 하려는 것입니다. */
function h(tag,props={},...children){
 const node=document.createElement(tag);
 if(props.className)node.className=props.className;
 if(props.text!=null)node.textContent=String(props.text);
 if(props.type)node.type=props.type;
 if(props.tabIndex!=null)node.tabIndex=props.tabIndex;
 if(props.style)node.style.cssText=props.style;
 if(props.value!=null)node.value=String(props.value);
 if(props.placeholder)node.placeholder=props.placeholder;
 if(props.maxLength)node.maxLength=props.maxLength;
 if(props.hidden)node.hidden=true;
 if(props.disabled)node.disabled=true;
 if(props.inputMode)node.inputMode=props.inputMode;
 if(props.role)node.setAttribute('role',props.role);
 children.forEach(child=>{if(child!=null)node.append(child)});
 return node;
}
function p(text,className='subtext'){return h('p',{className,text})}

/* ── 화면 조각 ─────────────────────────────────────────────────────────────
   별(3D)이 화면의 주인입니다(2026-12-25). 인사·대화는 패널이 아니라 토끼 머리 위
   말풍선과 화면 맨 아래 얇은 대화 바에서 이뤄지고, 여기 있는 화면들은 ☰ 메뉴에서
   필요할 때만 여는 '여행자 목록(받은 인사 포함)'과 '대화 바'입니다. */

/* 인사하기를 누를 때마다 차례로 골라 주는 한 줄 인사. 처음은 늘 '👋 안녕하세요!'. */
export function nextGreetingChoice(count=0){
 const n=Math.floor(Number(count)||0);
 const len=GREETING_CHOICES.length;
 return GREETING_CHOICES[((n%len)+len)%len];
}

/* 대화 바에 보여 줄 최근 몇 줄(기본 3줄). 사용자 글이 섞이므로 화면에서는 번역하지 않습니다. */
export function chatDockLines(messages,{selfLabel='나',peerLabel='여행자',max=3}={}){
 const list=(messages||[]).filter(m=>m&&m.text);
 return list.slice(-Math.max(1,max)).map(m=>({
  mine:!!m.mine,
  label:m.mine?selfLabel:shortName(peerLabel,MAX_SHOW_NAME),
  text:cleanChat(m.text),
 }));
}

/* ── 여행자 목록 화면(☰ 메뉴 → 여행자 목록) ────────────────────────────────
   같은 별에 있는 사람과 '받은 인사'를 봅니다. 인사·대화 버튼은 별 위로 돌아가
   토끼 머리 위 말풍선·화면 아래 대화 바로 이어집니다(콜백으로 main.js 가 처리). */
export function mountTravelerPanel(host,opts={}){
 const {onGreet=()=>{},onOpenChat=()=>{}}=opts;
 const state={loggedIn:false,sharing:false,travelers:[],received:[],unread:{},userName:'',myUid:'',planetReady:false,denied:false,error:'',focusUid:null,now:Date.now()};
 let openUid=null,draft='',greeted=new Set(),flash='',flashTimer=null;
 function setFlash(text){
  flash=text;drawList();
  if(flashTimer)clearTimeout(flashTimer);
  flashTimer=setTimeout(()=>{if(flash===text){flash='';drawList()}},5000);
 }

 const wrap=h('div',{className:'travelers list-pane'});
 const heading=h('strong',{className:'travelers-heading',text:'이 별의 여행자'});
 const listBox=h('div',{className:'group'});
 const receivedHeading=h('strong',{className:'travelers-heading',text:'받은 인사'});
 const receivedBox=h('div',{className:'group received'});
 wrap.append(heading,listBox,receivedHeading,receivedBox);
 host.append(wrap);

 function syncChrome(){
  const s=state;
  heading.textContent=s.planetReady&&s.sharing?`이 별의 여행자 ${s.travelers.length+1}명(나 포함)`:'이 별의 여행자';
 }

 function sendGreetingButton(traveler){
  const wants=openUid===traveler.uid;
  const button=h('button',{className:'pill',text:wants?'✕ 닫기':greeted.has(traveler.uid)?'👋 다시 인사':'👋 인사하기'});
  button.type='button';
  button.addEventListener('click',()=>{
   openUid=wants?null:traveler.uid;
   if(!wants)draft='';
   drawList();
  });
  return button;
 }

 function talkButton(traveler){
  const button=h('button',{className:'pill talk-btn',text:'💬 대화'});
  button.type='button';
  button.addEventListener('click',()=>onOpenChat(traveler));
  return button;
 }

 function composer(traveler){
  const box=h('div',{className:'greet-box'});
  const pills=h('div',{className:'row'});
  const input=h('input',{className:'greet-input',type:'text',maxLength:MAX_GREETING,placeholder:'짧은 인사를 적어 보세요'});
  input.value=draft;
  input.addEventListener('input',()=>{draft=input.value});
  const send=h('button',{className:'primary',text:'보내기'});
  send.type='button';
  const status=p('','note');
  const go=text=>{
   const message=cleanGreeting(text);
   if(!message){status.textContent='인사말을 한 글자라도 적어 주세요.';return}
   send.disabled=true;
   Promise.resolve(onGreet(traveler,message)).then(()=>{
    greeted.add(traveler.uid);openUid=null;draft='';
    setFlash(`${traveler.name}님에게 인사를 남겼어요.`);
   }).catch(err=>{
    send.disabled=false;
    status.textContent=err?.code==='permission-denied'?'인사함이 아직 열리지 않았어요. 관리자 설정이 필요합니다.':`보내지 못했어요: ${err?.message||err}`;
   });
  };
  GREETING_CHOICES.forEach(text=>{
   const pill=h('button',{className:'pill',text});
   pill.type='button';
   pill.addEventListener('click',()=>go(text));
   pills.append(pill);
  });
  send.addEventListener('click',()=>go(input.value));
  input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();go(input.value)}});
  box.append(p('가벼운 인사 한 줄이면 충분해요.','note'),pills,input,h('div',{className:'row'},send),status);
  return box;
 }

 function drawList(){
  const s=state;
  listBox.replaceChildren();
  if(!s.loggedIn){listBox.append(p('로그인하면 이 별에 있는 여행자를 볼 수 있어요.'));return}
  if(!s.planetReady){listBox.append(p('착륙한 별에서 여행자를 만날 수 있어요.'));return}
  if(!s.sharing){listBox.append(p('이 별에서 숨기기로 했어요. 다시 보이기를 켜면 여행자에게 보여요.'));return}
  if(s.denied&&!s.travelers.length){listBox.append(p(s.error||'여행자 목록을 받지 못했어요. 잠시 뒤 다시 열어 보세요.','status'));return}
  if(flash)listBox.append(p(flash,'status'));
  if(!s.travelers.length){listBox.append(p('지금은 이 별에 나 혼자예요. 조금 기다리면 다른 여행자가 나타날지도 몰라요.'));return}
  s.travelers.forEach(traveler=>{
   const color=avatarColor(traveler.uid);
   const row=h('div',{className:'item traveler',role:'button',tabIndex:0});
   row.style.setProperty('--tc',color.hex);
   const isFriend=Array.isArray(s.friends)?s.friends.includes(traveler.uid):!!(s.friends&&s.friends.has&&s.friends.has(traveler.uid));
   const head=h('strong',{className:''},h('span',{className:'dot'}),h('span',{className:'traveler-name',text:`${shortName(traveler.name,MAX_SHOW_NAME)}`}),isFriend?h('span',{className:'friend-mark',text:'🤝 친구'}):null);
   const actions=h('div',{className:'traveler-actions'},sendGreetingButton(traveler),talkButton(traveler));
   const headRow=h('div',{className:'traveler-head'},head,actions);
   row.append(headRow,h('small',{className:'traveler-intro',text:traveler.intro||'아직 소개를 남기지 않았어요'}));
   const meta=[ageLabel(traveler.updatedAt,s.now)];
   if(traveler.missionCount!=null)meta.push(`공개한 실천 ${Math.round(traveler.missionCount).toLocaleString('ko-KR')}회`);
   row.append(h('small',{text:meta.join(' · ')}));
   /* 안 읽은 메시지가 있으면 줄에도 표시합니다(배지와 같은 숫자). */
   const unread=Number(s.unread?.[traveler.uid])||0;
   if(unread>0){row.classList.add('has-unread');row.append(h('small',{className:'unread-line',text:`💬 새 메시지 ${unread>BADGE_MAX?`${BADGE_MAX}개 이상`:`${unread}개`}`}))}
   /* 여행자를 누르면 별 위 토끼 옆 대화 바가 열립니다(패널 대화창은 없앴습니다). */
   row.addEventListener('click',event=>{
    if(event.target.closest('button'))return;
    onOpenChat(traveler);
   });
   row.addEventListener('keydown',event=>{
    if(event.target!==row)return;
    if(event.key==='Enter'||event.key===' '){event.preventDefault();onOpenChat(traveler)}
   });
   if(openUid===traveler.uid)row.append(composer(traveler));
   listBox.append(row);
  });
 }

 function drawReceived(){
  receivedBox.replaceChildren();
  if(!state.loggedIn){receivedBox.append(p('로그인하면 받은 인사를 볼 수 있어요.'));return}
  if(!state.received.length){receivedBox.append(p('아직 받은 인사가 없어요.'));return}
  state.received.slice(0,8).forEach(item=>{
   const row=h('div',{className:'item received-item'});
   row.append(h('strong',{text:`💌 ${item.fromName}`}),h('small',{className:'traveler-intro',text:item.text}),h('small',{text:ageLabel(item.createdAt,state.now)}));
   receivedBox.append(row);
  });
 }

 function update(next={}){
  Object.assign(state,next||{});
  if(state.now==null)state.now=Date.now();
  const focus=state.focusUid;
  if(focus&&focus!==openUid){openUid=focus;draft='';state.focusUid=null}
  syncChrome();
  /* 인사말을 쓰는 중에는 목록을 다시 그리지 않아 입력하던 글이 끊기지 않게 합니다. */
  const typing=document.activeElement&&host.contains(document.activeElement)&&document.activeElement.tagName==='INPUT';
  if(!typing){drawList();drawReceived()}
 }

 update(opts.state||{});
 return {update};
}

/* ── 화면 맨 아래 얇은 대화 바 ─────────────────────────────────────────────
   최근 2~3줄 반투명 스트립 + 입력 한 줄. 별과 토끼는 그대로 보입니다.
   말풍선은 별 위 토끼 머리 위에 따로 뜨고(main.js), 여기는 최근 말만 보여 줍니다. */
export function mountChatDock(host,opts={}){
 const {onSend=()=>{},onClose=()=>{},onError=()=>{},maxLines=3}=opts;
 const state={open:false,peer:null,messages:[],present:true,sending:false};

 const head=h('div',{className:'chat-dock-head'});
 const dot=h('span',{className:'chat-dot'});
 const nameEl=h('strong',{className:'chat-dock-name',text:''});
 const presenceEl=h('small',{className:'chat-dock-presence',text:''});
 const closeBtn=h('button',{className:'chat-dock-close',type:'button',text:'✕'});
 closeBtn.setAttribute('aria-label','대화 닫기');
 head.append(dot,nameEl,presenceEl,closeBtn);
 const log=h('div',{className:'chat-dock-log'});
 const input=h('input',{className:'chat-dock-input',type:'text',maxLength:MAX_CHAT,placeholder:'짧은 메시지를 적어 보세요'});
 input.setAttribute('autocomplete','off');
 const sendBtn=h('button',{className:'primary chat-dock-send',type:'button',text:'보내기'});
 const form=h('div',{className:'chat-dock-form'},input,sendBtn);
 host.append(head,log,form);
 host.hidden=true;

 function render(){
  if(!state.open||!state.peer){host.hidden=true;return}
  host.hidden=false;
  dot.style.background=avatarColor(state.peer.uid).hex||'#cfe6b4';
  nameEl.textContent=shortName(state.peer.name,MAX_SHOW_NAME);
  presenceEl.textContent=state.present?'지금 이 별에 있어요':'지금 이 별에 없어요';
  presenceEl.classList.toggle('away',!state.present);
  const lines=chatDockLines(state.messages,{peerLabel:state.peer.name,max:maxLines});
  log.replaceChildren();
  if(!lines.length)log.append(h('p',{className:'chat-dock-empty',text:'아직 주고받은 말이 없어요. 짧게 인사를 건네 보세요.'}));
  for(const line of lines){
   const row=h('div',{className:'chat-dock-line'+(line.mine?' mine':'')});
   row.append(h('b',{text:line.label}));
   const span=h('span',{className:'chat-dock-text',text:line.text});
   span.setAttribute('data-i18n-skip','');
   row.append(span);
   log.append(row);
  }
  sendBtn.disabled=!state.present||state.sending||!input.value.trim();
 }

 function send(){
  if(!state.open||!state.peer||state.sending)return;
  const text=cleanChat(input.value);
  if(!text){input.focus();return}
  if(!state.present){onError('지금 이 별에 없어서 보내지 못했어요. 이 별로 돌아오면 이어서 이야기할 수 있어요.');return}
  state.sending=true;
  input.value='';
  render();
  const peer={uid:state.peer.uid,name:state.peer.name};
  Promise.resolve(onSend(peer,text)).then(()=>{
   state.sending=false;
   render();
  }).catch(err=>{
   state.sending=false;
   render();
   onError(err?.code==='permission-denied'?'대화 보내기가 아직 열리지 않았어요. 관리자 설정이 필요합니다.':`보내지 못했어요: ${err?.message||err}`);
  });
 }

 input.addEventListener('input',()=>render());
 input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send()}});
 sendBtn.addEventListener('click',()=>send());
 closeBtn.addEventListener('click',()=>{close();onClose()});

 function open(peer){
  if(!peer||!peer.uid)return;
  state.open=true;
  state.peer={uid:peer.uid,name:cleanName(peer.name)};
  state.messages=[];
  state.present=peer.present!==false;
  state.sending=false;
  input.value='';
  render();
 }

 function close(){
  state.open=false;state.peer=null;state.messages=[];state.present=true;state.sending=false;
  render();
 }

 function update(next={}){
  if(!state.open)return;
  if(next.messages)state.messages=next.messages;
  if(next.present!==undefined)state.present=!!next.present;
  render();
 }

 render();
 return {open,close,update,isOpen:()=>state.open,peer:()=>state.peer,messages:()=>state.messages,input,sendBtn};
}
