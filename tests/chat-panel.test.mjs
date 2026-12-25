/* 화면 맨 아래 얇은 대화 바(2026-12-25: 패널 대화창 → 대화 바)와
   인사 한 줄 고르기·대화 줄 정리 로직을 확인합니다.
   jsdom이 없으면 건너뜁니다(서버·CI에 jsdom이 없어도 나머지 테스트는 그대로 돕니다). */
import test from 'node:test';
import assert from 'node:assert/strict';

let JSDOM=null;
try{({JSDOM}=await import('jsdom'))}catch(e){}

test('인사 한 줄 고르기: 처음은 늘 안녕하세요, 다음은 차례로',async()=>{
 const {nextGreetingChoice,GREETING_CHOICES}=await import('../game/travelers.js');
 assert.equal(nextGreetingChoice(),'👋 안녕하세요!');
 assert.equal(nextGreetingChoice(0),'👋 안녕하세요!');
 assert.equal(nextGreetingChoice(1),GREETING_CHOICES[1]);
 assert.equal(nextGreetingChoice(GREETING_CHOICES.length),'👋 안녕하세요!');
 assert.equal(nextGreetingChoice(-1),GREETING_CHOICES[GREETING_CHOICES.length-1]);
});

test('대화 바 줄: 최근 3줄만, 내 말/상대 말 구분, 긴 이름은 10자로',async()=>{
 const {chatDockLines,MAX_SHOW_NAME,shortName}=await import('../game/travelers.js');
 const messages=[
  {id:'m1',from:'u2',to:'u1',text:'첫 말',mine:false,createdAt:1},
  {id:'m2',from:'u1',to:'u2',text:'두 번째',mine:true,createdAt:2},
  {id:'m3',from:'u2',to:'u1',text:'세 번째',mine:false,createdAt:3},
  {id:'m4',from:'u1',to:'u2',text:'네 번째',mine:true,createdAt:4},
 ];
 const lines=chatDockLines(messages,{peerLabel:'가을여행자의긴이름입니다'});
 assert.equal(lines.length,3,'최근 3줄만 보여 줍니다');
 assert.equal(lines[0].text,'두 번째');
 assert.equal(lines[0].mine,true);
 assert.equal(lines[0].label,'나');
 assert.equal(lines[2].text,'네 번째');
 assert.equal(lines[2].mine,true);
 assert.equal(chatDockLines(messages,{peerLabel:'가을여행자의긴이름입니다',max:5})[0].label,shortName('가을여행자의긴이름입니다'));
 assert.equal(Array.from(chatDockLines(messages,{peerLabel:'가을여행자의긴이름입니다',max:5})[0].label).length,MAX_SHOW_NAME);
 assert.deepEqual(chatDockLines([],{}),[]);
});

test('대화 바: 열기·최근 줄·보내기·상대가 떠나면 막힘·닫기',JSDOM?{}:{skip:'jsdom 없음'},async()=>{
 const dom=new JSDOM('<!doctype html><body><section id="dock"></section></body>',{url:'https://eco-quest.test/game/'});
 globalThis.window=dom.window;
 globalThis.document=dom.window.document;
 const {mountChatDock}=await import('../game/travelers.js');
 const host=document.getElementById('dock');
 const calls=[];
 let sent=null,shouldFail=false;
 const dock=mountChatDock(host,{
  onSend:(peer,text)=>{sent={peer,text};if(shouldFail)return Promise.reject(Object.assign(new Error('no'),{code:'permission-denied'}));return Promise.resolve(text)},
  onClose:()=>calls.push('close'),
  onError:msg=>calls.push(msg),
 });

 /* 처음에는 숨김 */
 assert.equal(host.hidden,true);
 dock.open({uid:'u2',name:'가을여행자의긴이름입니다'});
 assert.equal(host.hidden,false);
 assert.equal(Array.from(host.querySelector('.chat-dock-name').textContent).length,10,'이름표는 최대 10자');
 assert(host.textContent.includes('지금 이 별에 있어요'));
 assert(host.querySelector('.chat-dock-log').textContent.includes('아직 주고받은 말이 없어요'));
 assert.equal(host.querySelector('.chat-dock-send').disabled,true,'빈 입력은 보낼 수 없습니다');

 /* 들어온 메시지: 최근 3줄만 남고 내 말은 따로 표시 */
 const now=Date.now();
 dock.update({messages:[
  {id:'m1',from:'u2',to:'u1',text:'안녕하세요',mine:false,createdAt:now-60000},
  {id:'m2',from:'u1',to:'u2',text:'반가워요',mine:true,createdAt:now-30000},
  {id:'m3',from:'u2',to:'u1',text:'같이 걸어요',mine:false,createdAt:now-10000},
  {id:'m4',from:'u1',to:'u2',text:'좋아요',mine:true,createdAt:now-5000},
 ],present:true});
 const lines=[...host.querySelectorAll('.chat-dock-line')];
 assert.equal(lines.length,3);
 assert.equal(lines[0].classList.contains('mine'),true);
 assert.equal(lines[1].classList.contains('mine'),false);
 assert.equal(lines[2].classList.contains('mine'),true);
 assert.equal(lines[2].querySelector('.chat-dock-text').textContent,'좋아요');
 assert(lines[2].querySelector('.chat-dock-text').getAttribute('data-i18n-skip')!==null,'사용자 글은 번역하지 않습니다');

 /* 보내기: 앞뒤 공백은 정리, 입력창은 비워진다 */
 const input=host.querySelector('.chat-dock-input');
 const send=host.querySelector('.chat-dock-send');
 input.value='  같이 걸어요  ';
 input.dispatchEvent(new dom.window.Event('input',{bubbles:true}));
 assert.equal(send.disabled,false);
 send.click();
 await new Promise(r=>setTimeout(r,0));
 assert.deepEqual(sent,{peer:{uid:'u2',name:'가을여행자의긴이름입니다'},text:'같이 걸어요'});
 assert.equal(input.value,'');
 assert.equal(send.disabled,true);

 /* 상대가 별을 떠나면 안내만 하고 보내기는 막힌다(기록은 남는다) */
 dock.update({present:false});
 assert(host.querySelector('.chat-dock-head').textContent.includes('지금 이 별에 없어요'));
 assert.equal(send.disabled,true);
 assert.equal(host.querySelectorAll('.chat-dock-line').length,3,'대화 기록은 그대로');
 input.value='또 보내기';
 input.dispatchEvent(new dom.window.Event('input',{bubbles:true}));
 assert.equal(send.disabled,true,'떠난 상대에게는 보내기 단추가 막힙니다');
 send.click();
 await new Promise(r=>setTimeout(r,0));
 assert.equal(sent.text,'같이 걸어요','떠난 상대에게는 보내지 않습니다');

 /* 닫기 */
 dock.update({present:true});
 assert.equal(send.disabled,false);
 host.querySelector('.chat-dock-close').click();
 assert.equal(host.hidden,true);
 assert.equal(calls.at(-1),'close');
 assert.equal(dock.isOpen(),false);
});

test('대화 바: 보내기 실패는 안내로 알린다',JSDOM?{}:{skip:'jsdom 없음'},async()=>{
 const dom=new JSDOM('<!doctype html><body><section id="dock"></section></body>',{url:'https://eco-quest.test/game/'});
 globalThis.window=dom.window;
 globalThis.document=dom.window.document;
 const {mountChatDock}=await import('../game/travelers.js');
 const host=document.getElementById('dock');
 const errors=[];
 const dock=mountChatDock(host,{
  onSend:()=>Promise.reject(Object.assign(new Error('권한 없음'),{code:'permission-denied'})),
  onError:msg=>errors.push(msg),
 });
 dock.open({uid:'u3',name:'초록별'});
 const input=host.querySelector('.chat-dock-input');
 input.value='안녕';
 input.dispatchEvent(new dom.window.Event('input',{bubbles:true}));
 host.querySelector('.chat-dock-send').click();
 await new Promise(r=>setTimeout(r,0));
 assert(errors.at(-1).includes('관리자 설정이 필요합니다'));
});
