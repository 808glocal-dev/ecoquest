/* 뽀송별 요정 도감 + 내 별자리
   저장은 새 스키마를 만들지 않고 기존 가방(로컬 저장)에 dex·stars 필드로 합칩니다.
   기기가 바뀌어도 기존 서버 인증 기록(missionLogs)에서 다시 채울 수 있어요(mergeRecords). */
import {MISSIONS} from './missions.js';

/* 16종: 행성과 미션 성격에 맞춰 만든 작은 요정들. rarity 1(흔함)~3(귀함) */
export const FAERIES=[
 {id:'step',name:'걸음걸음 요정',symbol:'✧',color:'#bcd4f2',rarity:1,home:'wind',line:'한 걸음이 바람을 맑게 해요.'},
 {id:'lightsout',name:'불끄미 요정',symbol:'✺',color:'#f6e3ae',rarity:1,home:'home',line:'스위치 하나로 별이 잘 보여요.'},
 {id:'revive',name:'되살이 요정',symbol:'❀',color:'#c7d9ec',rarity:1,home:'sharing',line:'버린 것이 다시 태어나는 걸 좋아해요.'},
 {id:'totte',name:'장바구니 요정',symbol:'❋',color:'#f3cdb6',rarity:1,home:'food',line:'가방 속에 바다를 담아 왔어요.'},
 {id:'crumb',name:'그릇비움 요정',symbol:'✽',color:'#e8d6b8',rarity:1,home:'food',line:'남긴 음식이 없으면 쓰레기도 없어요.'},
 {id:'tumbler',name:'텀불러 요정',symbol:'✦',color:'#a9e0c8',rarity:2,home:'forest',line:'컵 하나가 숲을 조금 더 초록하게 해요.'},
 {id:'greenbite',name:'새참 요정',symbol:'✿',color:'#cfe8b0',rarity:2,home:'food',line:'초록 한 입이 땅을 가볍게 해요.'},
 {id:'sprinkle',name:'물방울 요정',symbol:'✹',color:'#a8dcea',rarity:2,home:'ocean',line:'아껴 쓴 물은 다시 별로 돌아가요.'},
 {id:'sprout',name:'새싹 요정',symbol:'☘',color:'#b6e2a8',rarity:2,home:'forest',line:'천천히 자라는 걸 기다려 줄래요?'},
 {id:'shell',name:'조개 요정',symbol:'❃',color:'#f6d3c8',rarity:2,home:'ocean',line:'빨대 없이 마시면 파도가 웃어요.'},
 {id:'sparkle',name:'반짝이 요정',symbol:'✶',color:'#efd8ef',rarity:2,home:'sharing',line:'좋은 물건은 오래 함께해요.'},
 {id:'neighbor',name:'나눔 요정',symbol:'✵',color:'#e6c9d8',rarity:2,home:'sharing',line:'나눌수록 마음이 가벼워져요.'},
 {id:'sweep',name:'쓰담 요정',symbol:'✻',color:'#d8e8c4',rarity:3,home:'forest',line:'오늘 별이 조금 더 반짝여요.'},
 {id:'starlight',name:'별빛 요정',symbol:'✴',color:'#c9c2f0',rarity:3,home:'quiet',line:'고맙다고 말하면 별이 대답해요.'},
 {id:'pocket',name:'주머니 요정',symbol:'❉',color:'#cfd8e6',rarity:3,home:'home',line:'안 쓰는 전자도 다시 반짝여요.'},
 {id:'noon',name:'햇살 요정',symbol:'☀',color:'#f7dca8',rarity:3,home:'wind',line:'햇빛과 바람으로 달려요.'}
];

/* 미션 40개 → 요정. 같은 요정은 여러 장소에서 만날 수 있어요(만난 횟수가 쌓입니다). */
export const MISSION_FAERIE={
 m1:'tumbler',m2:'step',m3:'greenbite',m4:'lightsout',m5:'revive',m6:'totte',m7:'sprinkle',m8:'step',m9:'sprout',m10:'lightsout',
 m11:'sweep',m12:'totte',m13:'tumbler',m14:'lightsout',m15:'crumb',m16:'sparkle',m17:'greenbite',m18:'shell',m19:'sprout',m20:'pocket',
 m21:'shell',m22:'noon',m23:'sparkle',m24:'revive',m25:'pocket',m26:'neighbor',m27:'sprout',m28:'noon',m29:'revive',m30:'tumbler',
 m31:'starlight',m32:'step',m33:'lightsout',m34:'crumb',m35:'greenbite',m36:'sprinkle',m37:'neighbor',m38:'starlight',m39:'step',m40:'neighbor'
};

const byId=Object.fromEntries(FAERIES.map(f=>[f.id,f]));
/* 요정별로 만날 수 있는 행성 목록 */
export const HABITATS=(()=>{const out={};for(const f of FAERIES)out[f.id]=[];
 for(const m of MISSIONS){const id=MISSION_FAERIE[m.id];if(!id||!out[id])continue;if(!out[id].includes(m.planet))out[id].push(m.planet)}
 return out})();
/* 요정별 미션 목록 */
export const FAERIE_MISSIONS=(()=>{const out={};for(const f of FAERIES)out[f.id]=[];
 for(const m of MISSIONS){const id=MISSION_FAERIE[m.id];if(out[id])out[id].push(m.id)}
 return out})();

export const foundFaerie=id=>byId[id]||null;
export const faerieForMission=missionId=>byId[MISSION_FAERIE[missionId]]||null;

export function kstDate(d=new Date()){
 try{return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(d)}catch{return new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)}
}
/* AI 판독 문구: 한 줄, 40자까지만. 비어 있으면 null(판독 실패와 같게 다룹니다) */
export function cleanAction(text){
 if(typeof text!=='string')return null;
 const t=text.replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim();
 return t?t.slice(0,40):null;
}
const num=v=>{const n=Number(v);return Number.isFinite(n)&&n>0?n:0};

/* ── 문서(가방) 안의 도감·별지도 ── */
export function readDex(bag){return bag&&typeof bag.dex==='object'&&bag.dex?bag.dex:{}}
export function readStars(bag){return bag&&typeof bag.stars==='object'&&bag.stars?bag.stars:{}}

/* 포획 1회 기록: 도감(요정별) + 별지도(장소별)에 함께 남깁니다. */
export function recordCatch(bag,{missionId,date,action,co2,thumb}={}){
 const faerie=faerieForMission(missionId);
 const day=typeof date==='string'&&date?date:kstDate();
 const dex=readDex(bag),stars=readStars(bag);
 let entry=null,isNew=false;
 if(faerie){
  entry=dex[faerie.id];
  if(!entry){entry={first:day,count:0,lastMission:null,lastThumb:null};dex[faerie.id]=entry;isNew=true}
  entry.first=entry.first&&entry.first<day?entry.first:day;
  entry.count=Math.max(0,Number(entry.count)||0)+1;
  entry.lastMission=missionId;
  entry.lastSeen=day;
  if(typeof thumb==='string'&&thumb.length>64)entry.lastThumb=thumb;
 }
 const prev=stars[missionId];
 const star={first:prev?.first&&prev.first<day?prev.first:day,count:(Number(prev?.count)||0)+1,co2:co2||prev?.co2||0,action:cleanAction(action),faerie:faerie?.id||null,lastSeen:day};
 stars[missionId]=star;
 bag.dex=dex;bag.stars=stars;
 return {faerie,isNew,count:entry?.count||0,star};
}

/* 서버 인증 기록에서 도감·별지도를 다시 채웁니다(기기 변경·캐시 삭제 대비).
   같은 인증을 두 번 세지 않도록 '더 많이/더 이른 쪽'을 남깁니다. */
export function mergeRecords(bag,records=[]){
 const dex=readDex(bag),stars=readStars(bag);
 const counts=new Map(),first=new Map(),lastStar=new Map();
 for(const r of records||[]){
  const id=r?.missionId;if(!id)continue;
  const day=typeof r.date==='string'?r.date:'';
  const f=MISSION_FAERIE[id];
  if(f){counts.set(f,(counts.get(f)||0)+1);const prev=first.get(f);if(!prev||(day&&day<prev))first.set(f,day)}
  const p=lastStar.get(id)||{count:0,first:'',co2:0};
  p.count++;if(day&&(!p.first||day<p.first))p.first=day;
  p.co2=Math.max(p.co2,num(r.co2));lastStar.set(id,p);
 }
 for(const [f,n] of counts){
  const e=dex[f];
  if(!e){dex[f]={first:first.get(f)||'',count:n,lastMission:null,lastThumb:null,lastSeen:''};continue}
  e.count=Math.max(Number(e.count)||0,n);
  const fd=first.get(f);if(fd&&(!e.first||fd<e.first))e.first=fd;
 }
 for(const [id,p] of lastStar){
  const s=stars[id];
  if(!s){stars[id]={first:p.first,count:p.count,co2:p.co2,action:null,faerie:MISSION_FAERIE[id]||null,lastSeen:''};continue}
  s.count=Math.max(Number(s.count)||0,p.count);
  s.co2=Math.max(num(s.co2),p.co2);
  if(p.first&&(!s.first||p.first<s.first))s.first=p.first;
 }
 bag.dex=dex;bag.stars=stars;
 return bag;
}

export function dexSummary(bag){
 const dex=readDex(bag),met=Object.keys(dex).filter(id=>byId[id]&&Number(dex[id].count)>0);
 return {met:met.length,total:FAERIES.length,caught:met.length};
}
export function starSummary(bag){
 const stars=readStars(bag);
 const lit=Object.keys(stars).filter(id=>Number(stars[id]?.count)>0);
 return {lit:lit.length,total:MISSIONS.length,co2:lit.reduce((s,id)=>s+num(stars[id].co2),0)};
}
