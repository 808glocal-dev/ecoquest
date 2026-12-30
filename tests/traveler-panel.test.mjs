/* 여행자 목록 화면(☰ 메뉴 → 여행자 목록)이 실제로 그려지는지 확인합니다.
   2026-12-25: 인사·대화는 별 위(토끼 머리 위 말풍선·화면 아래 대화 바)에서 이뤄지고,
   이 화면에는 여행자 목록과 받은 인사(보조)만 남았습니다. 내 소개·공개 설정·알림 소리·
   로그인·자신 숨기기는 ☰ 메뉴의 별도 화면으로 옮겼습니다.
   jsdom이 없으면 건너뜁니다(서버·CI에 jsdom이 없어도 나머지 테스트는 그대로 돕니다). */
import test from 'node:test';
import assert from 'node:assert/strict';

let JSDOM=null;
try{({JSDOM}=await import('jsdom'))}catch(e){}

test('여행자 목록: 로그인 전 안내 → 목록·인사 입력창·받은 인사',JSDOM?{}:{skip:'jsdom 없음'},async()=>{
 const dom=new JSDOM('<!doctype html><body><div id="host"></div></body>',{url:'https://eco-quest.test/game/'});
 globalThis.window=dom.window;
 globalThis.document=dom.window.document;
 const {mountTravelerPanel}=await import('../game/travelers.js');
 const host=document.getElementById('host');
 let sent=null;
 const panel=mountTravelerPanel(host,{
  state:{loggedIn:false,sharing:false,travelers:[],received:[],planetReady:false,now:Date.now()},
  onGreet:(traveler,text)=>{sent={uid:traveler.uid,text};return Promise.resolve(text)},
 });

 /* 로그인 전: 로그인 안내만 보이고 설정 화면(내 소개·공개·소리)은 이 화면에 없습니다 */
 assert(host.textContent.includes('로그인하면 이 별에 있는 여행자를 볼 수 있어요'));
 assert.equal(host.querySelector('.share-state'),null,'공개 설정은 ☰ 메뉴 별도 화면으로 옮겼습니다');
 assert.equal(host.querySelector('.intro-input'),null,'내 소개는 ☰ 메뉴 별도 화면으로 옮겼습니다');
 assert.equal(host.querySelector('label.opt'),null,'알림 소리는 ☰ 메뉴 별도 화면으로 옮겼습니다');
 assert.equal(host.querySelector('.chat-view'),null,'패널 대화창은 없앴습니다');
 assert(!host.textContent.includes('☰'),'없어진 ☰ 메뉴 안내가 남지 않습니다');

 /* 로그인·착륙·공개 후: 이름·한 줄 소개·접속 표시가 보인다 */
 const now=Date.now();
 panel.update({loggedIn:true,userName:'초록별',sharing:true,intro:'천천히 걷는 중',planetReady:true,now,
  travelers:[
   {uid:'u2',name:'가을',intro:'산책 중이에요',x:1,z:1,updatedAt:now-3000,missionCount:null},
   {uid:'u3',name:'초록별',intro:'',x:2,z:2,updatedAt:now-40000,missionCount:7},
  ]});
 const rows=[...host.querySelectorAll('.item.traveler')];
 assert.equal(rows.length,2);
 assert(rows[0].textContent.includes('가을'));
 assert(rows[0].textContent.includes('산책 중이에요'));
 assert(rows[0].textContent.includes('지금 이 별에 있어요'));
 assert(rows[1].textContent.includes('아직 소개를 남기지 않았어요'));
 assert(rows[1].textContent.includes('공개한 실천 7회'));
 assert(rows[1].textContent.includes('40초 전'));
 assert(host.querySelector('.travelers-heading').textContent.includes('3명(나 포함)'));

 /* 인사하기 → 짧은 인사 고르기 → 보내기 */
 const greetBtn=[...rows[0].querySelectorAll('button')].find(b=>b.textContent.includes('인사하기'));
 greetBtn.click();
 const box=host.querySelector('.greet-box');
 assert(box,'인사 입력창이 열려야 합니다');
 const preset=[...box.querySelectorAll('button')].find(b=>b.textContent.includes('안녕하세요'));
 preset.click();
 await new Promise(r=>setTimeout(r,0));
 assert.deepEqual(sent,{uid:'u2',text:'👋 안녕하세요!'});
 assert(host.textContent.includes('가을님에게 인사를 남겼어요'));

 /* 직접 쓴 인사도 보낼 수 있다 */
 const again=[...host.querySelectorAll('.item.traveler')][0].querySelectorAll('button');
 [...again].find(b=>b.textContent.includes('다시 인사')).click();
 const input=host.querySelector('.greet-input');
 input.value='같이 걸어요';
 input.dispatchEvent(new dom.window.Event('input',{bubbles:true}));
 [...host.querySelectorAll('.greet-box button')].find(b=>b.textContent==='보내기').click();
 await new Promise(r=>setTimeout(r,0));
 assert.equal(sent.text,'같이 걸어요');

 /* 받은 인사가 보인다(보조 목록) */
 panel.update({received:[{fromUid:'u2',fromName:'가을',text:'반가워요',createdAt:Date.now()-60000}],now:Date.now()});
 assert(host.querySelector('.received').textContent.includes('가을'));
 assert(host.querySelector('.received').textContent.includes('반가워요'));

 /* 공개를 끄면 목록 대신 안내 */
 panel.update({sharing:false,travelers:[{uid:'u2',name:'가을',intro:'',x:0,z:0,updatedAt:Date.now()}]});
 assert.equal(host.querySelectorAll('.item.traveler').length,0);
 assert(host.textContent.includes('이 별에서 숨기기로 했어요'));
 /* 착륙 전에는 안내만 */
 panel.update({sharing:false,planetReady:false});
 assert(host.textContent.includes('착륙한 별에서 여행자를 만날 수 있어요'));
});

test('여행자 목록: 대화 버튼·줄 누르기는 대화 바 콜백으로, 친구 표시·안 읽은 메시지',JSDOM?{}:{skip:'jsdom 없음'},async()=>{
 const dom=new JSDOM('<!doctype html><body><div id="host"></div></body>',{url:'https://eco-quest.test/game/'});
 globalThis.window=dom.window;
 globalThis.document=dom.window.document;
 const {mountTravelerPanel}=await import('../game/travelers.js');
 const host=document.getElementById('host');
 const now=Date.now();
 const opened=[];
 mountTravelerPanel(host,{
  state:{loggedIn:true,sharing:true,myUid:'u1',unread:{u2:2},friends:['u2'],planetReady:true,now,
   travelers:[{uid:'u2',name:'가을',intro:'산책 중',x:1,z:1,updatedAt:now-1000,missionCount:null},{uid:'u3',name:'봄',intro:'',x:2,z:2,updatedAt:now-1000,missionCount:null}]},
  onOpenChat:peer=>opened.push(peer.uid),
 });
 const rows=[...host.querySelectorAll('.item.traveler')];
 const withBadge=rows.find(r=>r.textContent.includes('가을'));
 const without=rows.find(r=>r.textContent.includes('봄'));
 assert(withBadge.classList.contains('has-unread'));
 assert(withBadge.textContent.includes('새 메시지 2개'));
 assert(!without.classList.contains('has-unread'));
 assert(withBadge.textContent.includes('🤝 친구'));
 assert(!without.textContent.includes('🤝 친구'));

 /* 대화 버튼은 패널을 열지 않고 대화 바를 여는 콜백을 부릅니다 */
 const talk=[...withBadge.querySelectorAll('button')].find(b=>b.textContent.includes('대화'));
 talk.click();
 assert.deepEqual(opened,['u2']);
 /* 줄 아무 곳이나 눌러도 같습니다 */
 without.click();
 assert.deepEqual(opened,['u2','u3']);
 assert.equal(host.querySelector('.chat-view'),null);
});
