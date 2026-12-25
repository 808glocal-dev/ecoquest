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

/* 보안 규칙(firestore.rules.여행자만남)의 hasOnly 목록과 같아야 합니다. */
export const PRESENCE_KEYS=['visible','planet','displayName','avatar','intro','x','z','missionCount','estimatedCo2','updatedAt'];
export const GREETING_KEYS=['fromName','text','planet','createdAt'];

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

/* 보내는 접속 문서. updatedAt은 부르는 쪽이 serverTimestamp()로 채웁니다. */
export function presencePayload({name,intro='',planet,x=0,z=0,missionCount=null,estimatedCo2=null}){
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

export function mountTravelerPanel(host,opts={}){
 const {
  onToggleShare=()=>{},onToggleStats=()=>{},onToggleSound=()=>{},onSaveIntro=()=>{},onGreet=()=>{},onLogin=()=>{},
  onOpenChat=()=>{},onCloseChat=()=>{},onSendChat=()=>{},
 }=opts;
 const state={loggedIn:false,sharing:false,publishStats:false,soundOn:true,intro:'',travelers:[],received:[],unread:{},userName:'',myUid:'',planetReady:false,denied:false,focusUid:null,now:Date.now()};
 let openUid=null,draft='',greeted=new Set(),flash='',flashTimer=null;
 /* 열려 있는 대화: {uid,name,color,present,messages,error,notice}. 목록 위에 겹쳐 보입니다. */
 let chat=null,chatSig='';
 function setFlash(text){
  flash=text;drawList();
  if(flashTimer)clearTimeout(flashTimer);
  flashTimer=setTimeout(()=>{if(flash===text){flash='';drawList()}},5000);
 }

 const wrap=h('div',{className:'travelers'});
 const note=p('','travelers-note');
 /* 공개는 체크박스 없이 기본입니다. 숨기고 싶은 사람만 작은 버튼으로 숨깁니다. */
 const shareRow=h('div',{className:'opt share-state'});
 const shareText=h('span',{text:''});
 const shareBtn=h('button',{className:'pill',text:'이 별에서 숨기기'});
 shareBtn.type='button';
 shareRow.append(shareText,shareBtn);
 const statsRow=h('label',{className:'opt'});
 const statsBox=h('input',{type:'checkbox'});
 statsRow.append(statsBox,h('span',{text:'내 실천 횟수·추정 CO₂도 함께 공개'}));
 /* 새 메시지 알림 소리: 기본 켜짐, 끄면 이 기기에 기억됩니다(배지·토스트는 그대로). */
 const soundRow=h('label',{className:'opt'});
 const soundBox=h('input',{type:'checkbox'});
 soundRow.append(soundBox,h('span',{text:'새 메시지 알림 소리'}));
 const loginBtn=h('button',{className:'primary',text:'Google로 로그인'});
 loginBtn.type='button';

 const introInput=h('input',{className:'intro-input',type:'text',maxLength:MAX_INTRO,placeholder:'예: 오늘은 초록숨별에서 천천히 걷는 중'});
 const introCount=h('small',{className:'intro-count',text:'0/40'});
 const introSave=h('button',{className:'pill',text:'소개 저장'});
 const myCard=h('div',{className:'item my-traveler'},h('strong',{text:'나'}),introInput,introCount,introSave);
 const meName=h('small',{className:'me-name',text:''});
 myCard.insertBefore(meName,introInput);

 const heading=h('strong',{className:'travelers-heading',text:'이 별의 여행자'});
 const listBox=h('div',{className:'group'});
 const receivedHeading=h('strong',{className:'travelers-heading',text:'받은 인사'});
 const receivedBox=h('div',{className:'group received'});

 /* 2026-12-25: 맨 위에 여행자 목록을 두고, 내 소개·공개 설정·알림 소리는 접힌 설정 영역으로 옮깁니다.
    로그인 전에는 로그인 버튼이 보이도록 설정 영역을 펼쳐 둡니다. */
 const settings=h('details',{className:'travelers-settings'});
 settings.append(h('summary',{text:'내 소개 · 공개 설정'}),note,shareRow,statsRow,soundRow,myCard,loginBtn);
 /* 목록 전체를 한 덩어리로 묶어, 대화창이 열리면 이 덩어리만 숨깁니다. */
 const listPane=h('div',{className:'list-pane'});
 listPane.append(heading,listBox,receivedHeading,receivedBox,settings);

 /* ── 1:1 대화창 ────────────────────────────────────────────────────────
    같은 별에 있는 사람과만 열립니다. 상대가 별을 떠나면 안내만 남기고 보내기는 막습니다. */
 const chatView=h('div',{className:'chat-view',hidden:true});
 const chatBack=h('button',{className:'pill chat-back',text:'← 목록'});
 chatBack.type='button';
 const chatDot=h('span',{className:'chat-dot'});
 const chatNameEl=h('span',{className:'chat-name',text:''});
 const chatWho=h('strong',{className:'chat-who'},chatDot,chatNameEl);
 const chatPresence=h('small',{className:'chat-presence',text:''});
 const chatBar=h('div',{className:'chat-bar'},chatBack,h('div',{className:'chat-title'},chatWho,chatPresence));
 const chatLog=h('div',{className:'chat-log'});
 const chatNotice=p('','chat-notice');
 const chatError=h('small',{className:'chat-error',text:''});
 const chatInput=h('input',{className:'chat-input',type:'text',maxLength:MAX_CHAT,placeholder:'짧은 메시지를 적어 보세요'});
 chatInput.setAttribute('autocomplete','off');
 const chatCount=h('small',{className:'chat-count',text:`0/${MAX_CHAT}`});
 const chatSend=h('button',{className:'primary chat-send',text:'보내기'});
 chatSend.type='button';
 const chatForm=h('div',{className:'chat-form'},chatInput,chatSend);
 const chatFoot=h('div',{className:'chat-foot'},chatNotice,chatError,chatForm,chatCount);
 chatView.append(chatBar,chatLog,chatFoot);
 wrap.append(listPane,chatView);
 host.append(wrap);

 chatBack.addEventListener('click',()=>closeChat());
 chatInput.addEventListener('input',()=>updateChatCount());
 /* 휴대폰에서 키보드가 올라올 때 입력창이 가리지 않게 살짝 밀어 올립니다. */
 chatInput.addEventListener('focus',()=>{setTimeout(()=>{try{chatInput.scrollIntoView({block:'nearest'})}catch(e){}},260)});
 chatInput.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();sendChatMessage()}});
 chatSend.addEventListener('click',()=>sendChatMessage());
 shareBtn.addEventListener('click',()=>onToggleShare(!state.sharing));
 statsBox.addEventListener('change',()=>{onToggleStats(!!statsBox.checked)});
 soundBox.addEventListener('change',()=>{state.soundOn=!!soundBox.checked;onToggleSound(state.soundOn)});
 loginBtn.addEventListener('click',()=>onLogin());
 introInput.addEventListener('input',()=>{introCount.textContent=`${Array.from(introInput.value).length}/${MAX_INTRO}`});
 introInput.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();introSave.click()}});
 introSave.addEventListener('click',()=>{const text=cleanIntro(introInput.value);introInput.value=text;introCount.textContent=`${Array.from(text).length}/${MAX_INTRO}`;onSaveIntro(text)});

 function updateChatCount(){
  chatCount.textContent=`${Array.from(chatInput.value).length}/${MAX_CHAT}`;
  chatSend.disabled=!chat||chat.present===false||!chatInput.value.trim();
 }

 function sendChatMessage(){
  if(!chat)return;
  const text=cleanChat(chatInput.value);
  if(!text){chatInput.focus();return}
  if(chat.present===false){chat.error='지금 이 별에 없어서 보내지 못했어요. 이 별로 돌아오면 이어서 이야기할 수 있어요.';drawChat(true);return}
  chat.error='';chat.sending=true;chatSig='';
  chatInput.value='';updateChatCount();
  Promise.resolve(onSendChat({uid:chat.uid,name:chat.name},text)).then(()=>{
   if(chat)chat.sending=false;
   drawChat(true);
  }).catch(err=>{
   if(!chat)return;
   chat.sending=false;
   chat.error=err?.code==='permission-denied'
    ? '대화 보내기가 아직 열리지 않았어요. 관리자 설정이 필요합니다.'
    : `보내지 못했어요: ${err?.message||err}`;
   drawChat(true);
  });
 }

 function drawChat(force=false){
  if(!chat){chatView.hidden=true;listPane.hidden=false;return}
  listPane.hidden=true;chatView.hidden=false;
  const sig=[chat.uid,chat.messages.length,(chat.messages.at(-1)||{}).id||'',chat.present,chat.error,chat.sending].join('|');
  chatDot.style.background=chat.color?.hex||'#cfe6b4';
  chatNameEl.textContent=shortName(chat.name,MAX_SHOW_NAME);
  chatPresence.textContent=chat.present?'지금 이 별에 있어요':'지금 이 별에 없어요';
  chatPresence.classList.toggle('away',chat.present===false);
  chatNotice.textContent=chat.present===false?'지금 이 별에 없어요. 이 사람이 이 별로 돌아오면 이어서 이야기할 수 있어요. 대화는 그대로 남아 있어요.':'';
  chatNotice.hidden=chat.present!==false;
  chatError.textContent=chat.error||'';
  chatError.hidden=!chat.error;
  chatSend.disabled=chat.present===false||!chatInput.value.trim();
  if(!force&&sig===chatSig)return;
  chatSig=sig;
  const log=chatLog;
  const nearBottom=log.scrollHeight-log.scrollTop-log.clientHeight<56;
  log.replaceChildren();
  if(!chat.messages.length)log.append(p('아직 주고받은 말이 없어요. 짧게 인사를 건네 보세요.','note chat-empty'));
  for(const message of chat.messages){
   const row=h('div',{className:`chat-msg${message.mine?' mine':''}`});
   row.append(h('div',{className:'chat-bubble',text:message.text}),h('small',{className:'chat-time',text:clockLabel(message.createdAt)}));
   log.append(row);
  }
  if(nearBottom||force)log.scrollTop=log.scrollHeight;
 }

 function openChat(traveler){
  if(!traveler||!traveler.uid)return;
  chat={uid:traveler.uid,name:cleanName(traveler.name),color:avatarColor(traveler.uid),present:traveler.present!==false,messages:[],error:'',sending:false};
  chatSig='';
  openUid=null;draft='';
  chatInput.value='';updateChatCount();
  syncChrome();drawChat(true);
  onOpenChat({uid:chat.uid,name:chat.name});
 }
 function closeChat(){
  if(!chat)return;
  chat=null;chatSig='';
  chatInput.value='';
  syncChrome();drawList();drawReceived();
  onCloseChat();
 }
 function updateChat(next={}){
  if(!chat)return;
  Object.assign(chat,next||{});
  drawChat(false);
 }

 function syncChrome(){
  const s=state;
  note.textContent=s.loggedIn
   ? (s.planetReady
      ? (s.denied
         ? (s.error||'지금은 다른 여행자를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.')
         : '같은 별에 있는 여행자끼리 자동으로 서로 보여요. 숨기고 싶을 때만 아래 버튼을 누르세요.')
      : '먼저 한 별에 착륙하면 그 별의 여행자와 자동으로 서로 보여요.')
   : '여행자를 만나려면 먼저 로그인해 주세요. 보이는 것은 닉네임·한 줄 소개·머무는 별뿐이에요.';
  heading.textContent=s.planetReady&&s.sharing?`이 별의 여행자 ${s.travelers.length+1}명(나 포함)`:'이 별의 여행자';
  shareRow.hidden=!s.loggedIn;
  shareText.textContent=!s.planetReady
   ? '착륙하면 이 별의 여행자에게 자동으로 보여요.'
   : (s.sharing?'지금 이 별의 여행자에게 보이고 있어요.':'지금 이 별에서 숨겨져 있어요.');
  shareBtn.textContent=s.sharing?'이 별에서 숨기기':'다시 보이기';
  shareBtn.hidden=!s.planetReady;
  statsRow.hidden=!s.loggedIn||!s.sharing;
  statsBox.checked=!!s.publishStats;
  soundRow.hidden=!s.loggedIn;
  soundBox.checked=s.soundOn!==false;
  loginBtn.hidden=!!s.loggedIn;
  if(!s.loggedIn)settings.open=true;
  myCard.hidden=!s.loggedIn||!s.planetReady;
  meName.textContent=s.userName?`${s.userName}으로 머무는 중`:'';
  meName.style.setProperty('--me',avatarColor(s.myUid||s.userName||'').hex);
  listPane.hidden=!!chat;
  chatView.hidden=!chat;
  if(document.activeElement!==introInput){
   introInput.value=s.intro||'';
   introCount.textContent=`${Array.from(introInput.value).length}/${MAX_INTRO}`;
  }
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
  button.addEventListener('click',()=>openChat(traveler));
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
  if(!s.sharing){listBox.append(p('이 별에서 숨기기로 했어요. 위의 ‘다시 보이기’를 누르면 이 별의 여행자가 나타나요.'));return}
  if(s.denied&&!s.travelers.length){listBox.append(p(s.error||'여행자 목록을 받지 못했어요. 잠시 뒤 다시 열어 보세요.','status'));return}
  if(flash)listBox.append(p(flash,'status'));
  if(!s.travelers.length){listBox.append(p('지금은 이 별에 나 혼자예요. 조금 기다리면 다른 여행자가 나타날지도 몰라요.'));return}
  s.travelers.forEach(traveler=>{
   const color=avatarColor(traveler.uid);
   const row=h('div',{className:'item traveler',role:'button',tabIndex:0});
   row.style.setProperty('--tc',color.hex);
   const isFriend=Array.isArray(s.friends)?s.friends.includes(traveler.uid):!!(s.friends&&s.friends.has&&s.friends.has(traveler.uid));
   const head=h('strong',{className:''},h('span',{className:'dot'}),h('span',{className:'traveler-name',text:`${shortName(traveler.name,MAX_SHOW_NAME)}`}),isFriend?h('span',{className:'friend-mark',text:'🤝 친구'}):null);
   /* 2026-12-25: 인사·대화 아이콘을 이름 옆에 두어 목록에서 한 번에 누를 수 있게 합니다. */
   const actions=h('div',{className:'traveler-actions'},sendGreetingButton(traveler),talkButton(traveler));
   const headRow=h('div',{className:'traveler-head'},head,actions);
   row.append(headRow,h('small',{className:'traveler-intro',text:traveler.intro||'아직 소개를 남기지 않았어요'}));
   const meta=[ageLabel(traveler.updatedAt,s.now)];
   if(traveler.missionCount!=null)meta.push(`공개한 실천 ${Math.round(traveler.missionCount).toLocaleString('ko-KR')}회`);
   row.append(h('small',{text:meta.join(' · ')}));
   /* 안 읽은 메시지가 있으면 줄에도 표시합니다(배지와 같은 숫자). */
   const unread=Number(s.unread?.[traveler.uid])||0;
   if(unread>0){row.classList.add('has-unread');row.append(h('small',{className:'unread-line',text:`💬 새 메시지 ${unread>BADGE_MAX?`${BADGE_MAX}개 이상`:`${unread}개`}`}))}
   /* 여행자를 누르면 대화창이 열립니다. 인사 버튼은 그 위에서 따로 동작해요. */
   row.addEventListener('click',event=>{
    if(event.target.closest('button'))return;
    openChat(traveler);
   });
   row.addEventListener('keydown',event=>{
    if(event.target!==row)return;
    if(event.key==='Enter'||event.key===' '){event.preventDefault();openChat(traveler)}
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
  /* 인사말·소개·대화를 쓰는 중에는 목록을 다시 그리지 않아 입력하던 글이 끊기지 않게 합니다. */
  const typing=document.activeElement&&host.contains(document.activeElement)&&document.activeElement.tagName==='INPUT';
  if(chat){drawChat(false);return}
  if(!typing){drawList();drawReceived()}
 }

 update(opts.state||{});
 return {update,openChat,updateChat,closeChat};
}
