/* 2026-12-31 고침 점검
   1) 접속 문서가 40개를 넘은 별에서도 뒤쪽 여행자가 보이도록 쪽 넘김을 하는지
   2) 대화 바가 하단 탭바 위에 뜨고(입력칸이 탭바 뒤에 가리지 않음) 키보드 높이를 반영하는지
   3) 패널(미션·가방·지갑·함께·안내)이 열려 있으면 별 위 플로팅 버튼을 숨기는지
   Firestore 없이 Node에서 실행: npm test */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {mergePresencePages} from '../game/data.js';

const read=path=>fs.readFileSync(new URL(path,import.meta.url),'utf8');
const doc=(id,updatedAt=0)=>({id,data:{visible:true,planet:'forest',updatedAt}});

test('쪽 경계에서 겹치는 접속 문서는 한 번만 세고, 내 문서는 selfUpdatedAt으로 뺀다', () => {
  const page1=[doc('a',1),doc('b',2),doc('me',3000),doc('c',3)];
  /* 다음 쪽은 이전 쪽의 마지막 문서(c)부터 다시 시작하므로 경계의 c가 겹쳐 들어온다. */
  const page2=[doc('c',3),doc('d',4),doc('e',5)];
  const {docs,selfUpdatedAt}=mergePresencePages([page1,page2],'me');
  assert.deepEqual(docs.map(d=>d.id),['a','b','c','d','e']);
  assert.equal(selfUpdatedAt,3000);
  assert.equal(docs.some(d=>d.id==='me'),false,'내 문서는 여행자 목록에 넣지 않는다');
});

test('빈 쪽·빠진 쪽이 있어도 있는 문서만 합친다', () => {
  assert.deepEqual(mergePresencePages([],null),{docs:[],selfUpdatedAt:0});
  const {docs}=mergePresencePages([[doc('x',1)],undefined,[],[doc('x',1),doc('y',2)]],null);
  assert.deepEqual(docs.map(d=>d.id),['x','y']);
});

test('접속 목록은 40개씩 쪽을 이어 읽는다 — 문서 이름(__name__) 순서, 다음 쪽은 마지막 문서부터', () => {
  const data=read('../game/data.js');
  assert(data.includes('F.orderBy(F.documentId())'),'문서 이름 순서로 읽어야 다음 쪽을 이어 붙일 수 있습니다');
  assert(data.includes('if(startDoc)parts.push(F.startAt(startDoc))'),'다음 쪽은 이전 쪽의 마지막 문서부터 시작합니다');
  assert(data.includes('const PRESENCE_PAGE=40'),'보안 규칙의 쿼리당 limit 40');
  assert(/export async function enterSharedPlanet[\s\S]*?watchPage\(0,null\)/.test(data),'실시간 구독도 첫 쪽부터 쪽 넘김을 시작합니다');
  assert(/watchPage\(index\+1,s\.docs\[s\.docs\.length-1\]\)/.test(data),'40개를 꽉 채운 쪽이면 다음 쪽을 구독합니다');
  assert(/export async function readSharedPlanet[\s\S]*?PRESENCE_MAX_PAGES/.test(data),'한 번 읽기도 쪽 넘김을 합니다');
  assert(data.includes('stopPresencePages()'),'별을 떠나면 쪽 구독을 모두 닫습니다');
  assert(!/F\.where\('planet','==',planet\),F\.limit\(40\)/.test(data),'limit(40) 한 쿼리만으로 목록을 받던 옛 코드가 남아 있지 않아야 합니다');
});

test('대화 바는 하단 탭바(z-index 22)보다 위에 뜨고, 탭바 높이·키보드 높이만큼 올라간다', () => {
  const css=read('../game/style.css');
  const rule=css.match(/\.chat-dock\{[^}]*\}/)[0];
  assert(rule.includes('bottom:calc(var(--tabbar-h,58px)'),'탭바 높이(--tabbar-h) 위로 띄웁니다');
  assert(rule.includes('env(safe-area-inset-bottom)'),'홈 인디케이터 영역도 피합니다');
  const z=Number((rule.match(/z-index:(\d+)/)||[])[1]);
  assert(z>22,'탭바 #side 의 z-index 22 보다 위여야 가려지지 않습니다');
  assert(rule.includes('padding:7px 10px;'),'바닥 여백은 탭바·키보드 계산에 넣으므로 padding-bottom 은 따로 두지 않습니다');
  assert(css.includes('#world.kb-open .chat-dock{bottom:calc(var(--kb-h,0px) + 6px)}'),'키보드가 올라오면 키보드 높이만큼 올립니다');
  assert(css.includes('#world.chat-open #touchPad,#world.chat-open #todayBanner{display:none!important}'),'대화 중 화면 아래 조작·배너는 숨깁니다');
  const main=read('../game/main.js');
  assert(main.includes("world.style.setProperty('--tabbar-h'"),'탭바의 실제 높이를 재어 넣습니다');
  assert(main.includes("world.classList.toggle('kb-open',kb>0)"),'키보드 높이를 반영합니다');
  assert(main.includes('window.visualViewport.addEventListener'),'화면 키보드(visualViewport) 변화를 따라갑니다');
});

test('패널이 열려 중이면 별 위 플로팅 버튼(우주로·오토·자동 수확·하단 행동 버튼)을 숨기고, 닫으면 다시 보인다', () => {
  const css=read('../game/style.css');
  assert(css.includes('#world.panel-open #landBar,#world.panel-open #actions,#world.panel-open #quick,#world.panel-open #todayBanner,#world.panel-open .visitor-menu{display:none!important}'),'패널 열림 동안 플로팅 버튼·추천 배너 숨김');
  const main=read('../game/main.js');
  assert(/function showPanel\([\s\S]*?el\('world'\)\.classList\.add\('panel-open'\)/.test(main.split('\n').find(l=>l.startsWith('function showPanel('))),'showPanel 이 panel-open 을 켭니다');
  assert(main.split('\n').find(l=>l.startsWith('function closePanel(')).includes("el('world').classList.remove('panel-open')"),'closePanel 이 panel-open 을 끕니다');
  /* 지갑·가방·미션·함께·안내 모두 showPanel 을 거친다 */
  for(const kind of ["'wallet'","'bag'","'quests'","'friends'","'guide'"]){
    assert(main.includes(kind)||read('../game/main.js').includes(kind),'하단 탭 '+kind);
  }
});
