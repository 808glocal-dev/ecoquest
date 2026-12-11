/* 같은 별의 여행자 만나기 — 순수 로직 테스트 (Firebase 없이 Node에서 실행)
   실행: npm test   (= node --test tests/travelers.test.mjs) */
import test from 'node:test';
import assert from 'node:assert/strict';
import {WORLDS} from '../game/engine.js';
import {
 PLANETS,PRESENCE_TTL_MS,MAX_TRAVELERS,MAX_INTRO,MAX_GREETING,PRESENCE_KEYS,GREETING_KEYS,NEAR_DISTANCE,
 cleanText,cleanName,cleanIntro,cleanGreeting,validPlanet,toMillis,ageOf,isFresh,ageLabel,
 travelersFromDocs,nearestTraveler,greetingsFromDocs,presencePayload,createServerClock,
} from '../game/travelers.js';

const NOW=Date.parse('2026-12-11T10:00:00Z');
const doc=(id,data)=>({id,data:()=>data});
const presence=(uid,extra={})=>doc(uid,{visible:true,planet:'forest',displayName:uid,avatar:'bunny',intro:'',x:1,z:2,missionCount:null,estimatedCo2:null,updatedAt:NOW-5000,...extra});

test('행성 목록이 게임의 별 7개와 같다', () => {
 assert.equal(PLANETS.length,7);
 assert.deepEqual([...PLANETS].sort(),WORLDS.map(w=>w.id).sort());
 for(const w of WORLDS)assert(validPlanet(w.id));
 assert.equal(validPlanet('moon'),false);
 assert.equal(validPlanet(undefined),false);
});

test('글자 정리: 줄바꿈·제어문자·중복 공백을 없애고 이모지를 한 글자로 센다', () => {
 assert.equal(cleanText('  안녕\n하세요\t '),'안녕 하세요');
 assert.equal(cleanText('가\u200b나\ufeff다'),'가 나 다');
 assert.equal(cleanText(null),'');
 assert.equal(cleanText(undefined),'');
 const long='가'.repeat(60);
 assert.equal(cleanIntro(long).length,MAX_INTRO);
 const emoji='🌿'.repeat(60);
 assert.equal(Array.from(cleanIntro(emoji)).length,MAX_INTRO);
 assert.equal(cleanGreeting('  같이\n걸어요  '),'같이 걸어요');
 assert.equal(cleanName('   '),'여행자');
 assert.equal(cleanName('가'.repeat(40)).length,20);
});

test('서버 시각을 여러 모양에서 밀리초로 읽는다', () => {
 assert.equal(toMillis(NOW),NOW);
 assert.equal(toMillis(new Date(NOW)),NOW);
 assert.equal(toMillis({seconds:NOW/1000,nanoseconds:0}),NOW);
 assert.equal(toMillis({toMillis:()=>NOW}),NOW);
 assert.equal(toMillis('2026-12-11T10:00:00Z'),NOW);
 assert.equal(toMillis(null),0);
 assert.equal(toMillis(undefined),0);
 assert.equal(toMillis('이상한 값'),0);
});

test('45초가 지난 접속은 목록에서 사라진다', () => {
 assert.equal(isFresh(NOW-1000,NOW),true);
 assert.equal(isFresh(NOW-PRESENCE_TTL_MS,NOW),true);
 assert.equal(isFresh(NOW-PRESENCE_TTL_MS-1,NOW),false);
 assert.equal(isFresh(null,NOW),false);
 /* 기기 시계가 서버보다 느려 음수가 나와도 신선한 접속으로 본다 */
 assert.equal(ageOf(NOW+3000,NOW),0);
 assert.equal(isFresh(NOW+3000,NOW),true);
 assert.equal(ageLabel(NOW-3000,NOW),'지금 이 별에 있어요');
 assert.equal(ageLabel(NOW-30000,NOW),'30초 전');
 assert.equal(ageLabel(null,NOW),'접속 시각을 알 수 없어요');
});

test('같은 별의 다른 여행자만 이름순으로 보여 준다', () => {
 const docs=[
  presence('me',{displayName:'나'}),
  presence('u2',{displayName:'초록별',intro:'  텀블러\n챙겨요 ',updatedAt:NOW-30000}),
  presence('u3',{displayName:'가을',intro:'산책 중'}),
  presence('u4',{planet:'ocean',displayName:'바다'}),
  presence('u5',{visible:false,displayName:'숨은사람'}),
  presence('u6',{updatedAt:NOW-PRESENCE_TTL_MS-1,displayName:'오래된사람'}),
  presence('u7',{planet:'hacked',displayName:'이상한별'}),
  {id:'u8',data:()=>({visible:true,planet:'forest',updatedAt:NOW})},   // 이름 없음 → 여행자
 ];
 const list=travelersFromDocs(docs,{selfUid:'me',planet:'forest',now:NOW});
 assert.deepEqual(list.map(x=>x.uid),['u3','u8','u2']);
 assert.equal(list[1].name,'여행자');
 assert.equal(list[2].intro,'텀블러 챙겨요');
 assert.equal(list[2].x,1);
 assert.equal(list[2].missionCount,null);
 assert.equal(list[2].updatedAt,NOW-30000);
 assert.equal(travelersFromDocs(docs,{selfUid:'me',planet:'ocean',now:NOW}).length,1);
 assert.equal(travelersFromDocs(docs,{selfUid:'me',planet:'forest',now:NOW,ttl:-1}).length,0);
});

test('목록은 정해진 수를 넘지 않고, 실천 수치는 공개한 사람만 보인다', () => {
 const many=Array.from({length:40},(_,i)=>presence('u'+String(i).padStart(2,'0'),{displayName:'여'+(i%5)}));
 const list=travelersFromDocs(many,{selfUid:'me',planet:'forest',now:NOW});
 assert.equal(list.length,MAX_TRAVELERS);
 const withStats=travelersFromDocs([presence('a',{missionCount:12,estimatedCo2:3.4})],{selfUid:'me',planet:'forest',now:NOW});
 assert.equal(withStats[0].missionCount,12);
 assert.equal(withStats[0].estimatedCo2,3.4);
});

test('가까이 있는 여행자를 찾는다', () => {
 const list=[{uid:'a',x:10,z:10},{uid:'b',x:2,z:1},{uid:'c',x:0,z:0}];
 const near=nearestTraveler(list,{x:0,z:0});
 assert.equal(near.traveler.uid,'c');
 assert(Math.abs(near.distance)<1e-9);
 assert.equal(nearestTraveler([{uid:'a',x:50,z:50}],{x:0,z:0}),null);
 assert.equal(nearestTraveler([{uid:'a',x:NEAR_DISTANCE,z:0}],{x:0,z:0}).traveler.uid,'a');
 assert.equal(nearestTraveler([{uid:'a',x:NEAR_DISTANCE+0.01,z:0}],{x:0,z:0}),null);
});

test('받은 인사는 최근 것부터, 빈 글은 버린다', () => {
 const docs=[
  doc('a',{fromName:'초록별',text:'안녕하세요',planet:'forest',createdAt:NOW-30000}),
  doc('b',{fromName:'가을',text:'같이 걸어요',planet:'forest',createdAt:NOW-1000}),
  doc('c',{fromName:'빈',text:'   ',planet:'forest',createdAt:NOW}),
 ];
 const list=greetingsFromDocs(docs,{now:NOW});
 assert.deepEqual(list.map(x=>x.fromUid),['b','a']);
 assert.equal(list[0].fromName,'가을');
 assert.equal(list[0].ageMs,1000);
 assert.equal(greetingsFromDocs(docs,{now:NOW,max:1}).length,1);
});

test('보내는 접속 문서는 규칙의 키 목록과 정확히 같다', () => {
 const payload=presencePayload({name:'초록별',intro:'  천천히\n걷는 중 ',planet:'forest',x:1e9,z:-1e9,missionCount:'7',estimatedCo2:'1.234'});
 assert.deepEqual(Object.keys(payload).sort(),[...PRESENCE_KEYS].sort());
 assert.equal(payload.visible,true);
 assert.equal(payload.avatar,'bunny');
 assert.equal(payload.displayName,'초록별');
 assert.equal(payload.intro,'천천히 걷는 중');
 assert.equal(payload.planet,'forest');
 assert.equal(payload.x,100000);
 assert.equal(payload.z,-100000);
 assert.equal(payload.missionCount,7);
 assert.equal(payload.estimatedCo2,1.23);
 const fallback=presencePayload({name:'',planet:'moon'});
 assert.equal(fallback.planet,'forest');
 assert.equal(fallback.displayName,'여행자');
 assert.equal(fallback.missionCount,null);
 assert.deepEqual([...GREETING_KEYS].sort(),['createdAt','fromName','planet','text']);
});

test('기기 시계가 서버보다 늦어도 여행자가 사라지지 않는다', () => {
 const clock=createServerClock();
 const local=Date.now();
 const server=local+9000;            // 서버가 9초 앞
 clock.note(server,local);
 assert(Math.abs(clock.now()-(local+9000))<50);
 clock.note(server+12000,local+12000);
 const fresh={updatedAt:clock.now()-5000};
 assert.equal(isFresh(fresh.updatedAt,clock.now()),true);
 /* 말도 안 되는 표본(10분 이상 차이)은 버린다 */
 clock.note(local+3600e3,local);
 assert(Math.abs(clock.now()-(local+9000))<50);
});

/* data.js는 Firestore 문서를 {id, data:{...}} 묶음으로 넘깁니다.
   (예전에는 이 묶음을 평평한 문서로 읽어 다른 여행자·인사를 모두 걸러 버렸습니다.) */
test('data.js가 넘기는 {id,data} 묶음에서도 다른 여행자를 읽는다', () => {
 const wrapped=(uid,data)=>({id:uid,data});
 const docs=[
  wrapped('u1',{visible:true,planet:'forest',displayName:'가을',avatar:'bunny',intro:'산책 중',x:1,z:2,missionCount:null,estimatedCo2:null,updatedAt:NOW-4000}),
  wrapped('u2',{visible:true,planet:'forest',displayName:'유스리더',avatar:'bunny',intro:'',x:0,z:7,missionCount:null,estimatedCo2:null,updatedAt:NOW-9000}),
 ];
 const list=travelersFromDocs(docs,{selfUid:'me',planet:'forest',now:NOW});
 assert.equal(list.length,2);
 assert.deepEqual(list.map(t=>t.name).sort(),['가을','유스리더']);
 assert.equal(list.find(t=>t.uid==='u2').z,7);
});

test('받은 인사도 {id,data} 묶음에서 읽는다', () => {
 const docs=[{id:'u1',data:{fromName:'가을',text:'반가워요',planet:'forest',createdAt:NOW-2000}}];
 const list=greetingsFromDocs(docs,{now:NOW});
 assert.equal(list.length,1);
 assert.equal(list[0].fromUid,'u1');
 assert.equal(list[0].text,'반가워요');
});
