/* 1:1 대화창이 실제로 그려지고 동작하는지 확인합니다.
   jsdom이 없으면 건너뜁니다(서버·CI에 jsdom이 없어도 나머지 테스트는 그대로 돕니다). */
import test from 'node:test';
import assert from 'node:assert/strict';

let JSDOM=null;
try{({JSDOM}=await import('jsdom'))}catch(e){}

test('대화창: 목록에서 열기·말풍선·보내기·나가기',JSDOM?{}:{skip:'jsdom 없음'},async()=>{
 const dom=new JSDOM('<!doctype html><body><div id="host"></div></body>',{url:'https://eco-quest.test/game/'});
 globalThis.window=dom.window;
 globalThis.document=dom.window.document;
 const {mountTravelerPanel}=await import('../game/travelers.js');
 const host=document.getElementById('host');
 const calls=[];
 let sent=null;
 const panel=mountTravelerPanel(host,{
  state:{loggedIn:true,sharing:true,travelers:[
   {uid:'u2',name:'가을여행자의긴이름입니다',intro:'산책 중이에요',x:1,z:1,updatedAt:Date.now(),missionCount:null},
  ],received:[],planetReady:true,myUid:'u1',now:Date.now()},
  onOpenChat:peer=>calls.push(['open',peer]),
  onCloseChat:()=>calls.push(['close']),
  onSendChat:(peer,text)=>{sent={peer,text};return Promise.resolve(text)},
 });

 const row=host.querySelector('.item.traveler');
 assert(row,'여행자 줄이 있어야 합니다');
 assert(row.getAttribute('role'),'줄을 눌러 대화를 열 수 있어야 합니다');

 /* 여행자를 누르면 대화창이 열리고 목록은 숨는다 */
 row.querySelector('strong').click();
 assert.deepEqual(calls.at(-1),['open',{uid:'u2',name:'가을여행자의긴이름입니다'}]);
 const chat=host.querySelector('.chat-view');
 assert.equal(chat.hidden,false);
 assert.equal(host.querySelector('.list-pane').hidden,true);
 const shownName=chat.querySelector('.chat-name').textContent;
 assert.equal(Array.from(shownName).length,10,'이름표는 최대 10자');
 assert(shownName.endsWith('…'),'10자를 넘으면 줄임표');
 assert(chat.textContent.includes('지금 이 별에 있어요'));

 /* 들어온 메시지: 내 말은 오른쪽, 상대 말은 왼쪽, 시각 표시 */
 const now=Date.now();
 panel.updateChat({messages:[
  {id:'m1',from:'u2',to:'u1',text:'안녕하세요',mine:false,createdAt:now-60000},
  {id:'m2',from:'u1',to:'u2',text:'반가워요',mine:true,createdAt:now-30000},
 ],present:true});
 const bubbles=[...host.querySelectorAll('.chat-msg')];
 assert.equal(bubbles.length,2);
 assert.equal(bubbles[0].classList.contains('mine'),false);
 assert.equal(bubbles[1].classList.contains('mine'),true);
 assert(bubbles[0].querySelector('.chat-bubble').textContent==='안녕하세요');
 assert(/\d\d:\d\d/.test(bubbles[0].querySelector('.chat-time').textContent));

 /* 보내기: 200자까지, 입력창은 비워진다 */
 const input=host.querySelector('.chat-input');
 const send=host.querySelector('.chat-send');
 input.value='  같이 걸어요  ';
 input.dispatchEvent(new dom.window.Event('input',{bubbles:true}));
 send.click();
 await new Promise(r=>setTimeout(r,0));
 assert.deepEqual(sent,{peer:{uid:'u2',name:'가을여행자의긴이름입니다'},text:'같이 걸어요'});
 assert.equal(input.value,'');
 assert(send.disabled);

 /* 상대가 별을 떠나면 안내만 하고 보내기는 막힌다(기록은 남는다) */
 panel.updateChat({present:false});
 assert(host.querySelector('.chat-view').textContent.includes('지금 이 별에 없어요'));
 assert.equal(host.querySelector('.chat-notice').hidden,false);
 assert.equal(host.querySelector('.chat-send').disabled,true);
 assert.equal(host.querySelectorAll('.chat-msg').length,2,'대화 기록은 그대로');
 /* 목록 갱신(12초마다)에도 대화창이 유지된다 */
 panel.update({travelers:[{uid:'u2',name:'가을여행자의긴이름입니다',intro:'',x:1,z:1,updatedAt:now}]});
 assert.equal(host.querySelector('.chat-view').hidden,false);

 /* 목록으로 돌아가기 */
 host.querySelector('.chat-back').click();
 assert.deepEqual(calls.at(-1),['close']);
 assert.equal(host.querySelector('.chat-view').hidden,true);
 assert.equal(host.querySelector('.list-pane').hidden,false);
 assert.equal(host.querySelectorAll('.item.traveler').length,1);
});

test('대화 버튼도 같은 대화를 연다(인사 버튼과 따로 동작)',JSDOM?{}:{skip:'jsdom 없음'},async()=>{
 const dom=new JSDOM('<!doctype html><body><div id="host"></div></body>',{url:'https://eco-quest.test/game/'});
 globalThis.window=dom.window;
 globalThis.document=dom.window.document;
 const {mountTravelerPanel}=await import('../game/travelers.js');
 const host=document.getElementById('host');
 const calls=[];let greeted=null;
 const panel=mountTravelerPanel(host,{
  state:{loggedIn:true,sharing:true,travelers:[{uid:'u3',name:'초록별',intro:'',x:0,z:0,updatedAt:Date.now()}],received:[],planetReady:true,myUid:'u1',now:Date.now()},
  onOpenChat:peer=>calls.push(['open',peer.uid]),
  onGreet:(traveler,text)=>{greeted={uid:traveler.uid,text};return Promise.resolve(text)},
 });
 const talk=[...host.querySelectorAll('.item.traveler button')].find(b=>b.textContent.includes('대화'));
 assert(talk,'대화 버튼이 있어야 합니다');
 talk.click();
 assert.deepEqual(calls.at(-1),['open','u3']);
 assert.equal(host.querySelector('.chat-view').hidden,false);

 /* 기록이 없을 때 안내 */
 assert(host.querySelector('.chat-log').textContent.includes('아직 주고받은 말이 없어요'));

 /* 인사 버튼은 대화창을 열지 않는다 */
 panel.closeChat();
 const greet=[...host.querySelectorAll('.item.traveler button')].find(b=>b.textContent.includes('인사하기'));
 greet.click();
 const preset=[...host.querySelectorAll('.greet-box button')].find(b=>b.textContent.includes('안녕하세요'));
 preset.click();
 await new Promise(r=>setTimeout(r,0));
 assert.equal(greeted.uid,'u3');
 assert.equal(host.querySelector('.chat-view').hidden,true);
});

test('알림 소리 체크와 안 읽은 메시지 표시',JSDOM?{}:{skip:'jsdom 없음'},async()=>{
 const dom=new JSDOM('<!doctype html><body><div id="host"></div></body>',{url:'https://eco-quest.test/game/'});
 globalThis.window=dom.window;
 globalThis.document=dom.window.document;
 const {mountTravelerPanel}=await import('../game/travelers.js');
 const host=document.getElementById('host');
 let sound=null;
 const panel=mountTravelerPanel(host,{
  state:{loggedIn:true,sharing:true,soundOn:true,travelers:[
   {uid:'u2',name:'가을',intro:'산책 중',x:1,z:1,updatedAt:Date.now()},
   {uid:'u3',name:'봄',intro:'',x:2,z:2,updatedAt:Date.now()},
  ],received:[],unread:{u2:2},planetReady:true,myUid:'u1',now:Date.now()},
  onToggleSound:next=>{sound=next},
 });
 /* 안 읽은 메시지가 있는 사람 줄에 숫자가 보인다 */
 const rows=[...host.querySelectorAll('.item.traveler')];
 const withBadge=rows.find(r=>r.textContent.includes('가을'));
 const without=rows.find(r=>r.textContent.includes('봄'));
 assert(withBadge.classList.contains('has-unread'));
 assert(withBadge.textContent.includes('새 메시지 2개'));
 assert(!without.classList.contains('has-unread'));
 assert(!without.textContent.includes('새 메시지'));

 /* 알림 소리 체크: 기본 켜짐, 끄면 콜백이 불린다 */
 const labels=[...host.querySelectorAll('label.opt')];
 const soundLabel=labels.find(l=>l.textContent.includes('알림 소리'));
 assert(soundLabel,'알림 소리 체크가 패널에 있어야 합니다');
 const soundBox=soundLabel.querySelector('input[type="checkbox"]');
 assert.equal(soundBox.checked,true,'소리는 기본 켜짐');
 soundBox.checked=false;
 soundBox.dispatchEvent(new dom.window.Event('change',{bubbles:true}));
 assert.equal(sound,false);

 /* 다시 켜면 상태와 체크가 함께 바뀐다 */
 soundBox.checked=true;
 soundBox.dispatchEvent(new dom.window.Event('change',{bubbles:true}));
 assert.equal(sound,true);
 panel.update({soundOn:false});
 assert.equal(soundBox.checked,false,'기기에 저장된 설정을 그대로 보여 준다');

 /* 로그인하지 않았으면 소리 설정은 숨긴다 */
 panel.update({loggedIn:false});
 assert.equal(soundLabel.hidden,true);
});
