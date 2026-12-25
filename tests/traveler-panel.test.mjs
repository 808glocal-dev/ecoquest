/* 여행자 만나기 화면이 실제로 그려지는지 확인합니다.
   jsdom이 없으면 건너뜁니다(서버·CI에 jsdom이 없어도 나머지 테스트는 그대로 돕니다).
   실행: npm test  (jsdom이 있으면 함께 검사) */
import test from 'node:test';
import assert from 'node:assert/strict';

let JSDOM=null;
try{({JSDOM}=await import('jsdom'))}catch(e){}

test('여행자 패널: 로그인·공개·목록·인사·소개',JSDOM?{}:{skip:'jsdom 없음'},async()=>{
 const dom=new JSDOM('<!doctype html><body><div id="host"></div></body>',{url:'https://eco-quest.test/game/'});
 globalThis.window=dom.window;
 globalThis.document=dom.window.document;
 const {mountTravelerPanel}=await import('../game/travelers.js');
 const host=document.getElementById('host');
 const calls=[];
 let sent=null;
 const panel=mountTravelerPanel(host,{
  state:{loggedIn:false,sharing:false,travelers:[],received:[],planetReady:false,now:Date.now()},
  onToggleShare:v=>calls.push(['share',v]),
  onToggleStats:v=>calls.push(['stats',v]),
  onSaveIntro:t=>calls.push(['intro',t]),
  onGreet:(traveler,text)=>{sent={uid:traveler.uid,text};return Promise.resolve(text)},
  onLogin:()=>calls.push(['login']),
 });

 /* 로그인 전: 로그인 버튼만 보이고 공개 스위치는 숨김 */
 const loginBtn=[...host.querySelectorAll('button')].find(b=>b.textContent.includes('Google로 로그인'));
 assert(loginBtn&&!loginBtn.hidden);
 assert(host.textContent.includes('로그인해 주세요'));
 assert.equal(host.querySelector('.opt').hidden,true);

 /* 로그인·착륙·공개 후: 이름·한 줄 소개·접속 표시가 보인다 */
 const now=Date.now();
 panel.update({loggedIn:true,userName:'초록별',sharing:true,publishStats:false,intro:'천천히 걷는 중',planetReady:true,now,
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

 /* 공개 끄기·소개 저장·실천 수치 공개 */
 const hideBtn=[...host.querySelectorAll('.share-state button')].find(b=>b.textContent.includes('숨기기'));
 assert(hideBtn,'공개는 체크박스 대신 ‘이 별에서 숨기기’ 버튼으로 바뀝니다');
 assert.equal(host.querySelector('.share-state input'),null,'공개 체크박스는 없어야 합니다');
 hideBtn.click();
 assert.deepEqual(calls.at(-1),['share',false]);
 const intro=host.querySelector('.intro-input');
 intro.value='  오늘은  초록숨별 ';
 intro.dispatchEvent(new dom.window.Event('input',{bubbles:true}));
 host.querySelector('.my-traveler .pill').click();
 assert.deepEqual(calls.at(-1),['intro','오늘은 초록숨별']);
 host.querySelectorAll('.opt input')[0].click();
 assert.deepEqual(calls.at(-1),['stats',true]);

 /* 받은 인사가 보인다 */
 panel.update({received:[{fromUid:'u2',fromName:'가을',text:'반가워요',createdAt:Date.now()-60000}],now:Date.now()});
 assert(host.querySelector('.received').textContent.includes('가을'));
 assert(host.querySelector('.received').textContent.includes('반가워요'));

 /* 공개를 끄면 목록 대신 안내 */
 panel.update({sharing:false,travelers:[{uid:'u2',name:'가을',intro:'',x:0,z:0,updatedAt:Date.now()}]});
 assert.equal(host.querySelectorAll('.item.traveler').length,0);
 assert(host.textContent.includes('이 별에서 숨기기로 했어요'));
 assert(host.textContent.includes('지금 이 별에서 숨겨져 있어요'));
 const showBtn=[...host.querySelectorAll('.share-state button')].find(b=>b.textContent.includes('다시 보이기'));
 assert(showBtn,'숨긴 뒤에는 ‘다시 보이기’ 버튼이 보입니다');
 showBtn.click();
 assert.deepEqual(calls.at(-1),['share',true]);
 /* 착륙 전에는 체크가 아니라 안내만: 자동 공개임을 알린다 */
 panel.update({sharing:false,planetReady:false});
 assert(host.textContent.includes('착륙하면 이 별의 여행자에게 자동으로 보여요'));
});

test('여행자 패널: 목록이 맨 위, 소개·공개 설정은 접힌 영역, 친구 표시(2026-12-25)',JSDOM?{}:{skip:'jsdom 없음'},async()=>{
 const dom=new JSDOM('<!doctype html><body><div id="host"></div></body>',{url:'https://eco-quest.test/game/'});
 globalThis.window=dom.window;
 globalThis.document=dom.window.document;
 const {mountTravelerPanel}=await import('../game/travelers.js');
 const host=document.getElementById('host');
 const now=Date.now();
 const panel=mountTravelerPanel(host,{
  state:{loggedIn:true,sharing:true,travelers:[{uid:'u2',name:'Kミカミ',intro:'같이 걸어요',x:1,z:1,updatedAt:now,missionCount:null}],received:[],planetReady:true,myUid:'u1',friends:['u2'],now},
 });
 const listPane=host.querySelector('.list-pane');
 assert.ok(listPane,'목록 영역');
 const heading=listPane.querySelector('.travelers-heading');
 const settings=listPane.querySelector('details.travelers-settings');
 assert.ok(settings,'접힌 설정 영역');
 assert.equal(settings.open,false,'로그인한 뒤에는 설정이 접혀 있어야 합니다');
 /* 목록이 설정보다 앞(위)에 있어야 합니다 */
 assert(listPane.firstElementChild===heading,'목록 제목이 맨 위에 있어야 합니다');
 assert(listPane.lastElementChild===settings,'설정은 맨 아래에 있어야 합니다');
 assert(settings.textContent.includes('내 소개 · 공개 설정'));
 assert(settings.querySelector('.share-state'),'공개 설정은 설정 영역 안에 있습니다');
 assert(settings.querySelector('.my-traveler'),'내 소개 편집은 설정 영역 안에 있습니다');
 /* 줄 안의 인사·대화 버튼과 친구 표시 */
 const row=host.querySelector('.item.traveler');
 assert.ok([...row.querySelectorAll('button')].find(b=>b.textContent.includes('인사하기')));
 assert.ok([...row.querySelectorAll('button')].find(b=>b.textContent.includes('대화')));
 assert(row.textContent.includes('🤝 친구'),'친구로 기억한 사람에게는 표시가 보입니다');
 /* 로그인 전에는 로그인 버튼이 보이도록 설정이 펼쳐집니다 */
 panel.update({loggedIn:false});
 assert.equal(settings.open,true,'로그인 전에는 로그인 버튼이 보이도록 설정이 열립니다');
});
