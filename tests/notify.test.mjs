/* 새 메시지 알림 — 순수 로직 테스트 (Firebase·브라우저 없이 Node에서 실행)
   안 읽은 메시지 세기, 배지 숫자, 토스트 간격, 읽음 열쇠, 소리 기본값을 검사합니다. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
 UNREAD_LOAD,BADGE_MAX,TOAST_GAP_MS,SOUND_PREF_KEY,
 unreadMessages,badgeText,toastAllowed,soundOnFrom,readAtKey,toastText,chatFromDocs,
} from '../game/travelers.js';

const NOW=Date.parse('2026-12-11T12:00:00Z');
const doc=(id,data)=>({id,data:()=>data});
const msg=(id,from,to,text,ms)=>doc(id,{from,to,text,planet:'quiet',createdAt:ms});

test('안 읽은 메시지는 마지막으로 본 시각 뒤에 온 남의 말만', () => {
 const list=chatFromDocs([
  msg('m1','u2','u1','이전에 온 말',NOW-5000),
  msg('m2','u1','u2','내가 보낸 말',NOW-4000),
  msg('m3','u2','u1','마지막으로 본 말',NOW-3000),
  msg('m4','u2','u1','본 뒤에 온 말',NOW-1000),
  msg('m5','u2','u1','그다음 말',NOW),
 ],{selfUid:'u1'});
 const unread=unreadMessages(list,NOW-3000);
 assert.deepEqual(unread.map(m=>m.text),['본 뒤에 온 말','그다음 말'],'같은 시각 메시지는 이미 본 것으로 친다');
 assert(!unread.some(m=>m.mine),'내가 보낸 말은 알림·배지에 넣지 않는다');
 /* 처음 켠 기기(저장된 읽음 시각 없음)에는 남의 말 전부가 안 읽은 것이 된다 */
 assert.equal(unreadMessages(list,0).length,4);
 assert.equal(unreadMessages(list,null).length,4);
 assert.equal(unreadMessages(list,'').length,4);
 /* 전부 읽었으면 0 */
 assert.equal(unreadMessages(list,NOW+9999).length,0);
 /* 깨진 입력에도 터지지 않는다 */
 assert.deepEqual(unreadMessages(null,0),[]);
 assert.deepEqual(unreadMessages(undefined,NOW),[]);
 /* 한 사람당 구독하는 양(UNREAD_LOAD)은 8개 — 배지 숫자는 그 안에서 센다 */
 assert.equal(UNREAD_LOAD,8);
 const many=[];
 for(let i=0;i<12;i++)many.push(msg('m'+i,'u2','u1','말 '+i,NOW-20000+i*1000));
 const recent=chatFromDocs(many,{selfUid:'u1',max:UNREAD_LOAD});
 assert.equal(recent.length,UNREAD_LOAD);
 assert.equal(unreadMessages(recent,0).length,UNREAD_LOAD);
});

test('배지 숫자는 1~9, 그 위는 9+', () => {
 assert.equal(BADGE_MAX,9);
 assert.equal(badgeText(0),'');
 assert.equal(badgeText(null),'');
 assert.equal(badgeText(undefined),'');
 assert.equal(badgeText(-3),'');
 assert.equal(badgeText('abc'),'');
 assert.equal(badgeText(1),'1');
 assert.equal(badgeText(9),'9');
 assert.equal(badgeText(10),'9+');
 assert.equal(badgeText(120),'9+');
 assert.equal(badgeText('3'),'3');
});

test('같은 사람 메시지는 3초에 한 번만 알린다', () => {
 assert.equal(TOAST_GAP_MS,3000);
 assert.equal(toastAllowed(0,NOW),true,'처음 온 메시지는 바로 알린다');
 assert.equal(toastAllowed(null,NOW),true);
 assert.equal(toastAllowed(NOW-100,NOW),false);
 assert.equal(toastAllowed(NOW-2999,NOW),false);
 assert.equal(toastAllowed(NOW-3000,NOW),true,'3초가 지나면 다시 알린다');
 assert.equal(toastAllowed(NOW-500,NOW,500),true,'간격을 바꿀 수 있다');
});

test('알림 소리는 기본 켜짐, 기기에 off라고 저장했을 때만 꺼진다', () => {
 assert.equal(SOUND_PREF_KEY,'pposong.travelers.sound');
 assert.equal(soundOnFrom(null),true);
 assert.equal(soundOnFrom(undefined),true);
 assert.equal(soundOnFrom(''),true);
 assert.equal(soundOnFrom('on'),true);
 assert.equal(soundOnFrom('off'),false);
 assert.equal(soundOnFrom('OFF'),true,'알 수 없는 값은 켜짐으로 본다');
});

test('읽음 시각 열쇠: 사람마다 따로, 빈 값이면 만들지 않는다', () => {
 assert.equal(readAtKey('meUid','peerUid'),'pposong.travelers.read.meUid.peerUid');
 assert.equal(readAtKey('','peerUid'),'');
 assert.equal(readAtKey('meUid',''),'');
 assert.equal(readAtKey(null,undefined),'');
 assert.notEqual(readAtKey('me','a'),readAtKey('me','b'));
});

test('토스트 한 줄: "💬 이름: 내용" — 이름 10자·내용 40자로 줄인다', () => {
 assert.equal(toastText('유스리더','안녕하세요'),'💬 유스리더: 안녕하세요');
 assert.equal(toastText('','안녕'),'💬 여행자: 안녕','이름이 없으면 여행자');
 const long='아주아주긴이름입니다정말로';
 const line=toastText(long,'가'.repeat(80));
 assert(line.startsWith('💬 '));
 assert(line.includes('…'),'긴 이름은 줄임표');
 assert.equal(Array.from(line.split(': ')[1]).length,40,'내용은 40자까지');
 assert.equal(toastText('가을','  두\n줄  '),'💬 가을: 두 줄','줄바꿈은 공백 한 칸으로');
});
