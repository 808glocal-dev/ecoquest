/* 1:1 대화 — 순수 로직 테스트 (Firebase 없이 Node에서 실행)
   방 이름, 메시지 정리, 읽어 온 메시지 정렬, 색·이름표를 검사합니다. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
 MAX_CHAT,CHAT_LOAD,CHAT_KEYS,MAX_SHOW_NAME,AVATAR_COLORS,
 chatIdFor,cleanChat,chatFromDocs,clockLabel,shortName,avatarColor,hashString,
 cleanText,
} from '../game/travelers.js';

const NOW=Date.parse('2026-12-11T12:00:00Z');
const doc=(id,data)=>({id,data:()=>data});
const msg=(id,from,to,text,ms,extra={})=>doc(id,{from,to,text,planet:'forest',createdAt:ms,...extra});

test('방 id는 두 uid를 정렬해 만든 하나의 이름이다', () => {
 assert.equal(chatIdFor('bbb','aaa'),'aaa_bbb');
 assert.equal(chatIdFor('aaa','bbb'),'aaa_bbb','누가 먼저 열어도 같은 방');
 assert.equal(chatIdFor('u1','u1'),'','자기 자신과는 방을 만들지 않는다');
 assert.equal(chatIdFor('','u2'),'');
 assert.equal(chatIdFor(null,undefined),'');
 /* uid에 밑줄이 있으면 규칙(참여자 두 명)이 깨지므로 방을 만들지 않는다 */
 assert.equal(chatIdFor('a_b','c'),'');
});

test('메시지 글자 수는 200자까지, 줄바꿈·제어문자는 공백으로', () => {
 assert.equal(MAX_CHAT,200);
 assert.equal(cleanChat('  안녕\n하세요  '),'안녕 하세요');
 assert.equal(cleanChat('가\u200b나'),'가 나');
 assert.equal(cleanChat('가'.repeat(300)).length,200);
 assert.equal(cleanChat('  '),'');
 assert.equal(cleanChat(undefined),'');
 const emoji='🌿'.repeat(201);
 assert.deepEqual(Array.from(cleanChat(emoji)).length,200,'이모지는 한 글자로 센다');
 assert.equal(cleanText('가'.repeat(300),MAX_CHAT).length,200);
});

test('보안 규칙과 같은 필드 목록을 쓴다', () => {
 assert.deepEqual([...CHAT_KEYS].sort(),['createdAt','from','planet','text','to'].sort());
});

test('읽어 온 메시지는 보낸 순서대로, 내 말은 mine으로 표시', () => {
 const docs=[
  msg('m2','u2','u1','두 번째',NOW+2000),
  msg('m1','u1','u2','첫 번째',NOW+1000),
  msg('m3','u2','u1','세 번째',NOW+3000),
 ];
 const list=chatFromDocs(docs,{selfUid:'u1'});
 assert.deepEqual(list.map(m=>m.text),['첫 번째','두 번째','세 번째']);
 assert.deepEqual(list.map(m=>m.mine),[true,false,false]);
 assert.deepEqual(list.map(m=>m.id),['m1','m2','m3']);
 assert.equal(list[0].createdAt,NOW+1000);
});

test('최근 50개만 남기고, 깨진 문서는 건너뛴다', () => {
 const docs=[];
 for(let i=0;i<60;i++)docs.push(msg('m'+i,'u2','u1','글 '+i,NOW+i*1000));
 docs.push(msg('bad1','u2','u1','   ',NOW+90000));
 docs.push(msg('bad2','','u1','보낸 사람 없음',NOW+91000));
 const list=chatFromDocs(docs,{selfUid:'u1'});
 assert.equal(list.length,CHAT_LOAD);
 assert.equal(list.at(-1).text,'글 59','가장 최근 것이 마지막');
 assert.equal(list[0].text,'글 10','오래된 것부터 잘라 낸다');
 assert(!list.some(m=>m.id==='bad1'||m.id==='bad2'));
});

test('{id,data} 묶음·스냅샷·평평한 객체 모두에서 읽는다', () => {
 const bundle={id:'x1',data:{from:'u2',to:'u1',text:'묶음',createdAt:NOW,planet:'ocean'}};
 const flat={id:'x2',from:'u2',to:'u1',text:'평평',createdAt:NOW};
 const list=chatFromDocs([bundle,flat],{selfUid:'u1'});
 assert.deepEqual(list.map(m=>m.text),['묶음','평평']);
 assert.equal(list[0].planet,'ocean');
 assert.equal(list[1].planet,null);
});

test('시각 표시는 24시간제 HH:MM', () => {
 const label=clockLabel(new Date(2026,11,11,9,5).getTime());
 assert.equal(label,'09:05');
 assert.equal(clockLabel(0),'');
 assert.equal(clockLabel(null),'');
});

test('여행자마다 다른 색: 같은 사람은 언제나 같은 색', () => {
 assert.equal(AVATAR_COLORS.length,8);
 const a=avatarColor('uid-alpha'),b=avatarColor('uid-alpha'),c=avatarColor('uid-beta');
 assert.deepEqual(a,b);
 assert.match(a.hex,/^#[0-9a-f]{6}$/);
 assert.equal(a.num,parseInt(a.hex.slice(1),16),'3D 색과 화면 색이 같은 값');
 /* 색 하나하나가 서로 다른지(같은 색이 두 번 나오면 구분이 안 됩니다) */
 assert.equal(new Set(AVATAR_COLORS.map(c=>c.hex)).size,AVATAR_COLORS.length);
 assert.equal(typeof hashString('uid-alpha'),'number');
 const colors=new Set();
 for(const uid of ['a','b','c','d','e','f','g','h','i','j','k','l'])colors.add(avatarColor(uid).hex);
 assert(colors.size>=4,'여러 사람이 서로 다른 색을 받는다');
 const seen=new Set(AVATAR_COLORS.map(c=>c.hex));
 assert(seen.has(a.hex));
});

test('이름표는 10자까지, 넘으면 줄임표', () => {
 assert.equal(MAX_SHOW_NAME,10);
 assert.equal(shortName('가을'),'가을');
 assert.equal(shortName('열글자이름입니다'),'열글자이름입니다');
 const long='아주아주긴이름입니다정말로';
 assert.equal(Array.from(shortName(long)).length,10);
 assert(shortName(long).endsWith('…'));
 assert.equal(shortName(''),'여행자');
});
