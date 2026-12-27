/* 내 정보(계정) 화면과 로그아웃 흐름 점검 (2026-12-17)
   - 로그인 전에는 로그인 단추 안내
   - 로그인 뒤에는 닉네임·기록 보기, 그리고 로그아웃은 '한 번 확인' 뒤에만 실행
   jsdom이 없으면 건너뜁니다. */
import test from 'node:test';
import assert from 'node:assert/strict';

let JSDOM = null;
try { ({ JSDOM } = await import('jsdom')); } catch (e) {}

function mount(options) {
  const dom = new JSDOM('<!doctype html><body><div id="host"></div></body>', { url: 'https://eco-quest.test/game/' });
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  const host = dom.window.document.getElementById('host');
  return { dom, host, options };
}

const signedInOptions = (over = {}) => ({
  signedIn: true,
  name: '현지',
  email: 'info@eco-quest.kr',
  missionCount: 12,
  co2: 3.4,
  number: (n) => (Number(n) || 0).toLocaleString('ko-KR'),
  onLogin: () => {},
  onRecords: () => {},
  onLogout: () => {},
  ...over,
});

test('내 정보: 로그인하지 않았으면 로그인 단추를 보여 준다', JSDOM ? {} : { skip: 'jsdom 없음' }, async () => {
  const { renderAccountBody } = await import('../game/account.js');
  const { host } = mount();
  renderAccountBody(host, { signedIn: false, name: '여행자', number: (n) => String(n) });
  const buttons = [...host.querySelectorAll('button')].map((b) => b.textContent);
  assert.ok(buttons.includes('Google로 로그인'), '로그인 단추가 있어야 합니다');
  assert.ok(!buttons.includes('로그아웃'), '로그인 전에는 로그아웃이 없어야 합니다');
});

test('내 정보: 로그인했으면 닉네임·기록·로그아웃이 보인다', JSDOM ? {} : { skip: 'jsdom 없음' }, async () => {
  const { renderAccountBody } = await import('../game/account.js');
  const { host } = mount();
  let records = 0;
  renderAccountBody(host, signedInOptions({ onRecords: () => records++ }));

  assert.equal(host.querySelector('.metric').textContent, '현지');
  assert.ok(host.textContent.includes('info@eco-quest.kr'));
  assert.ok(host.textContent.includes('실천 12회'), '실천 횟수가 보여야 합니다');
  assert.ok(host.textContent.includes('3.40kg'), 'CO₂ 는 자릿수 그대로 보여 줍니다');

  const buttons = [...host.querySelectorAll('button')];
  assert.ok(buttons.some((b) => b.textContent === '로그아웃'), '로그아웃 단추가 있어야 합니다');

  host.querySelectorAll('button').forEach((b) => { if (b.textContent === '📖 내 기록 보기') b.click(); });
  assert.equal(records, 1, '내 기록 보기를 누르면 기록 화면을 엽니다');
});

test('내 정보: 로그아웃은 확인을 받은 뒤에만 실행한다', JSDOM ? {} : { skip: 'jsdom 없음' }, async () => {
  const { renderAccountBody } = await import('../game/account.js');
  const { host } = mount();
  let loggedOut = 0;
  renderAccountBody(host, signedInOptions({ onLogout: () => { loggedOut++; } }));

  const press = (label) => {
    const b = [...host.querySelectorAll('button')].find((x) => x.textContent === label);
    assert.ok(b, label + ' 단추가 있어야 합니다');
    b.click();
  };

  /* 한 번 누르면 확인만 묻고, 아직 로그아웃하지 않습니다. */
  press('로그아웃');
  assert.equal(loggedOut, 0, '누르자마자 로그아웃하면 안 됩니다');
  assert.ok(host.textContent.includes('로그아웃할까요?'));

  /* 그만두기를 누르면 그대로 남아 있습니다. */
  press('그만두기');
  assert.equal(loggedOut, 0);
  assert.ok([...host.querySelectorAll('button')].some((b) => b.textContent === '로그아웃'));

  /* 확인 단추를 눌렀을 때만 나갑니다. */
  press('로그아웃');
  press('로그아웃하기');
  assert.equal(loggedOut, 1, '로그아웃은 한 번만 실행되어야 합니다');
});

test('1.0.4 익명 시작: 내 정보는 "이 기기에만 저장 중" 안내와 작은 이메일 연결만 보여 준다', JSDOM ? {} : { skip: 'jsdom 없음' }, async () => {
  const { renderAccountBody } = await import('../game/account.js');
  const { host } = mount();
  let linked = 0;
  renderAccountBody(host, { signedIn: false, guest: true, name: '별님1234', missionCount: 2, co2: 0.66, number: (n) => String(n), onLinkEmail: () => { linked++; } });
  const buttons = [...host.querySelectorAll('button')].map((b) => b.textContent);
  assert.ok(host.textContent.includes('이 기기에만 저장 중 · 이메일 연결하면 기기를 바꿔도 남아요'), '기기에만 저장 중 안내');
  assert.ok(buttons.includes('이메일 연결 (선택)'), '이메일 연결은 선택 항목으로만');
  assert.ok(!buttons.some((t) => t.includes('로그인')), '로그인 버튼으로 유도하지 않습니다');
  assert.ok(!buttons.includes('로그아웃'), '익명 계정에는 로그아웃이 없습니다');
  assert.ok(host.textContent.includes('실천 2회'), '익명 계정도 쌓인 기록을 보여 줍니다');
  buttons.forEach((_, i) => { if (buttons[i] === '이메일 연결 (선택)') host.querySelectorAll('button')[i].click(); });
  assert.equal(linked, 1, '이메일 연결을 누르면 연결 화면을 엽니다');
});
