/* 랭킹 화면(rank.html) · 관리 화면(admin/index.html) 점검 (2026-12-27)
   jsdom 으로 실제 HTML 을 열고, fetch·Firebase 인증만 가짜로 바꿔 끼워 화면 흐름을 확인합니다.
   jsdom 이 없으면 건너뜁니다. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

let JSDOM = null;
try { ({ JSDOM } = await import('jsdom')); } catch (e) {}

const rankHtml = fs.readFileSync(new URL('../rank.html', import.meta.url), 'utf8');
const adminHtml = fs.readFileSync(new URL('../admin/index.html', import.meta.url), 'utf8');
const tick = () => new Promise((r) => setTimeout(r, 0));
const jsonRes = (body, ok = true, status = 200) => ({ ok, status, json: async () => body });

const PUBLIC = {
  ok: true,
  generatedAt: Date.parse('2026-12-27T00:30:00Z'),
  totals: { participants: 225, activeParticipants: 67, totalPoint: 203694, totalCo2Kg: 2781.22, totalMissionCount: 2608 },
  ranking: [
    { rank: 1, nickname: '루크', point: 166743, co2Kg: 1792.93 },
    { rank: 2, nickname: '연필', point: 12785, co2Kg: 295.68 },
  ],
};

function rankDom() {
  const dom = new JSDOM(rankHtml, { url: 'https://eco-quest.kr/rank' });
  return { dom, doc: dom.window.document, win: dom.window };
}

/* ── 랭킹 화면 ─────────────────────────────────────────────────────────── */

test('랭킹 화면: 로그인 없이도 총합·랭킹·로그인 안내를 그리고 API 는 한 번만 부른다', JSDOM ? {} : { skip: 'jsdom 없음' }, async () => {
  const { doc, win } = rankDom();
  const calls = [];
  const fetchImpl = async (url, init) => { calls.push({ url, headers: (init && init.headers) || {} }); return jsonRes(PUBLIC); };
  const { initRankPage } = await import('../rank-page.js');
  await initRankPage({ doc, win, fetchImpl, initAuth: async () => ({ user: null }) });

  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, '/api/pposong-community');
  assert.equal(calls[0].headers.Authorization, undefined, '로그인 전에는 토큰을 붙이지 않는다');

  const totals = doc.getElementById('totals').innerHTML;
  assert.match(totals, /225/);
  assert.match(totals, /203,694/);
  assert.match(totals, /2,781\.22/);
  assert.match(totals, /그중 67명이 실천을 남겼어요/);
  assert.match(totals, /2,608/);

  const ranking = doc.getElementById('ranking').innerHTML;
  assert.match(ranking, /루크/);
  assert.match(ranking, /166,743 P/);
  assert.match(ranking, /1,792\.93 kg/);
  assert.match(ranking, /🥇/);
  assert.match(ranking, /🥈/);

  assert.match(doc.getElementById('me').innerHTML, /로그인하면 내 순위와 쌓은 별빛을 볼 수 있어요/);
  assert.match(doc.getElementById('loadedAt').textContent, /불러온 시각 2026-12-27 09:30 \(한국 시간\)/);
});

test('랭킹 화면: 같은 도메인에 로그인 세션이 있으면 토큰을 붙여 내 순위·내 줄 강조를 그린다', JSDOM ? {} : { skip: 'jsdom 없음' }, async () => {
  const { doc, win } = rankDom();
  const authz = [];
  const fetchImpl = async (url, init) => {
    authz.push(((init && init.headers) || {}).Authorization || '');
    if (authz.length === 1) return jsonRes(PUBLIC);
    return jsonRes({
      ...PUBLIC,
      meState: 'ranked',
      me: { rank: 2, totalRanked: 66, nickname: '연필', point: 12785, co2Kg: 295.68, missionCount: 174 },
      ranking: PUBLIC.ranking.map((e, i) => (i === 1 ? { ...e, isMe: true } : e)),
    });
  };
  const { initRankPage } = await import('../rank-page.js');
  await initRankPage({
    doc, win, fetchImpl,
    initAuth: async () => ({ user: { uid: 'me' }, getIdToken: async () => 'tok-123' }),
  });

  assert.equal(authz.length, 2);
  assert.equal(authz[0], '');
  assert.equal(authz[1], 'Bearer tok-123');

  const ranking = doc.getElementById('ranking').innerHTML;
  assert.match(ranking, /class="rank-row top top-2 me"/);
  assert.match(ranking, /<span class="me-tag">나<\/span>/);
  assert.equal((ranking.match(/me-tag/g) || []).length, 1, '내 줄 하나만 강조');

  const me = doc.getElementById('me').innerHTML;
  assert.match(me, />2위</);
  assert.match(me, /66명 중/);
  assert.match(me, /12,785 P · 295\.68 kg CO₂ · 실천 174회/);
});

test('랭킹 화면: 새로고침 버튼을 누를 때만 다시 읽는다', JSDOM ? {} : { skip: 'jsdom 없음' }, async () => {
  const { doc, win } = rankDom();
  let calls = 0;
  const fetchImpl = async () => { calls++; return jsonRes(PUBLIC); };
  const { initRankPage } = await import('../rank-page.js');
  await initRankPage({ doc, win, fetchImpl, initAuth: async () => ({ user: null }) });
  assert.equal(calls, 1);
  doc.getElementById('refreshBtn').click();
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(calls, 2);
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(calls, 2, '자동으로 다시 부르지 않는다');
});

test('랭킹 화면: 쌓인 것이 없을 때(사용자 0명)도 빈 화면 없이 안내를 보여 준다', JSDOM ? {} : { skip: 'jsdom 없음' }, async () => {
  const { doc, win } = rankDom();
  const empty = { ok: true, generatedAt: PUBLIC.generatedAt, totals: { participants: 0, activeParticipants: 0, totalPoint: 0, totalCo2Kg: 0, totalMissionCount: 0 }, ranking: [] };
  const { initRankPage } = await import('../rank-page.js');
  await initRankPage({ doc, win, fetchImpl: async () => jsonRes(empty), initAuth: async () => ({ user: null }) });

  assert.match(doc.getElementById('totals').innerHTML, /첫 번째 여행자가 되어 보세요/);
  assert.match(doc.getElementById('totals').innerHTML, /0\.00/);
  assert.match(doc.getElementById('ranking').innerHTML, /아직 아무도 별빛을 쌓지 않았어요/);
  assert.match(doc.getElementById('ranking').innerHTML, /href="\/game\/"/);
});

test('랭킹 화면: 서버 오류면 안내를 띄우고, 닉네임에 HTML 이 들어 있어도 글자로만 보여 준다', JSDOM ? {} : { skip: 'jsdom 없음' }, async () => {
  const { doc, win } = rankDom();
  const { initRankPage } = await import('../rank-page.js');
  await initRankPage({ doc, win, fetchImpl: async () => jsonRes({ error: '집계를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.' }, false, 500), initAuth: async () => ({ user: null }) });
  const notice = doc.getElementById('notice');
  assert.equal(notice.hidden, false);
  assert.match(notice.textContent, /집계를 불러오지 못했어요/);

  const xss = rankDom();
  const bad = { ...PUBLIC, ranking: [{ rank: 1, nickname: '<img src=x onerror=alert(1)>', point: 1, co2Kg: 0 }] };
  await initRankPage({ doc: xss.doc, win: xss.win, fetchImpl: async () => jsonRes(bad), initAuth: async () => ({ user: null }) });
  assert.equal(xss.doc.getElementById('ranking').querySelector('img'), null, '닉네임은 HTML 로 해석되지 않는다');
  assert.match(xss.doc.getElementById('ranking').textContent, /<img src=x onerror=alert\(1\)>/);
});

/* ── 관리 화면 ─────────────────────────────────────────────────────────── */

const ADMIN_PAYLOAD = {
  ok: true,
  generatedAt: Date.parse('2026-12-27T00:30:00Z'),
  admin: { email: '808glocal@gmail.com' },
  totals: {
    memberCount: 2, authCount: 3, anonymousCount: 1, noWalletCount: 1, activeMemberCount: 2,
    totalPoint: 179528, totalCo2Kg: 2088.61, totalMissionCount: 1940,
    newMembers7d: 1, missions7d: 2, co2Last7dKg: 0.46, pointGain7d: 25, missionPoint7d: 10, ledgerNet7d: 15, ledgerDocCount7d: 3,
    sevenDayCutoff: 0, activityTruncated: false,
  },
  globalDoc: { totalUsers: 222, totalParticipants: 62, totalCo2: 2765.008, todayUsers: 2, todayDate: '2026-12-26', guestCount: 61 },
  authTruncated: false,
  rows: [
    { uid: 'u1', hasWallet: true, nickname: '루크', signIn: 'google', point: 166743, co2Kg: 1792.93, missionCount: 1766, streak: 0, shopItemCount: 0, createdAt: Date.parse('2026-06-24T00:00:00Z'), lastAt: Date.parse('2026-12-26T12:15:00Z'), lastRewardAt: null, lastActivityAt: Date.parse('2026-12-26T12:15:00Z'), lastSignInAt: null },
    { uid: 'u2', hasWallet: true, nickname: '연필', signIn: 'email', point: 12785, co2Kg: 295.68, missionCount: 174, streak: 1, shopItemCount: 0, createdAt: Date.parse('2026-12-01T00:00:00Z'), lastAt: Date.parse('2026-12-26T10:00:00Z'), lastRewardAt: null, lastActivityAt: Date.parse('2026-12-26T10:00:00Z'), lastSignInAt: null },
    { uid: 'u3', hasWallet: false, nickname: '', signIn: 'anonymous', point: null, co2Kg: null, missionCount: null, streak: null, shopItemCount: 0, createdAt: Date.parse('2026-12-26T11:00:00Z'), lastAt: null, lastRewardAt: null, lastActivityAt: null, lastSignInAt: null },
  ],
};

function adminDom() {
  const dom = new JSDOM(adminHtml, { url: 'https://eco-quest.kr/admin/' });
  return { dom, doc: dom.window.document, win: dom.window };
}
function authStub(state) {
  let watcher = null;
  return {
    watch(cb) { watcher = cb; queueMicrotask(() => cb(state.user)); },
    async signIn() { state.signIns = (state.signIns || 0) + 1; },
    async signOut() { state.signOuts = (state.signOuts || 0) + 1; if (watcher) watcher(null); },
    async token() { return 'admin-id-token'; },
  };
}

test('관리 화면: 로그인 전에는 로그인 안내만 보이고 API 를 부르지 않는다', JSDOM ? {} : { skip: 'jsdom 없음' }, async () => {
  const { doc, win } = adminDom();
  let calls = 0;
  const state = { user: null };
  const { initWalletAdmin } = await import('../admin/page.js');
  await initWalletAdmin({ doc, win, authAdapter: authStub(state), fetchImpl: async () => { calls++; return jsonRes(ADMIN_PAYLOAD); } });
  await tick();

  assert.equal(doc.getElementById('gate').hidden, false);
  assert.equal(doc.getElementById('dashboard').hidden, true);
  assert.equal(calls, 0);

  doc.getElementById('loginBtn').click();
  await tick();
  assert.equal(state.signIns, 1, '로그인 버튼은 Google 로그인을 부른다');
});

test('관리 화면: 808 이 아닌 계정은 서버가 403 을 주면 아무 데이터도 그리지 않는다', JSDOM ? {} : { skip: 'jsdom 없음' }, async () => {
  const { doc, win } = adminDom();
  const state = { user: { email: 'someone@gmail.com' } };
  const { initWalletAdmin } = await import('../admin/page.js');
  await initWalletAdmin({
    doc, win, authAdapter: authStub(state),
    fetchImpl: async () => jsonRes({ error: '이 화면은 808glocal@gmail.com 계정으로만 볼 수 있어요' }, false, 403),
  });
  await tick();

  assert.equal(doc.getElementById('forbidden').hidden, false);
  assert.equal(doc.getElementById('whoText').textContent, 'someone@gmail.com');
  assert.equal(doc.getElementById('dashboard').hidden, true);
  assert.equal(doc.getElementById('rowsBody').innerHTML, '');
  assert.equal(doc.getElementById('summary').innerHTML, '');
});

test('관리 화면: 808 계정이면 합계·사람별 표를 그리고, 찾기·정렬·익명 보기가 동작한다', JSDOM ? {} : { skip: 'jsdom 없음' }, async () => {
  const { doc, win } = adminDom();
  const state = { user: { email: '808glocal@gmail.com' } };
  const calls = [];
  const { initWalletAdmin } = await import('../admin/page.js');
  await initWalletAdmin({
    doc, win, authAdapter: authStub(state),
    fetchImpl: async (url, init) => { calls.push({ url, headers: init.headers }); return jsonRes(ADMIN_PAYLOAD); },
  });
  await tick();

  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, '/api/admin-wallet');
  assert.equal(calls[0].headers.Authorization, 'Bearer admin-id-token');
  assert.equal(doc.getElementById('dashboard').hidden, false);
  assert.equal(doc.getElementById('refreshBtn').hidden, false);
  assert.equal(doc.getElementById('whoAmI').textContent, '808glocal@gmail.com');

  const summary = doc.getElementById('summary').innerHTML;
  assert.match(summary, /179,528/);
  assert.match(summary, /2,088\.61/);
  assert.match(summary, /2명/);
  assert.match(summary, /그중 2명이 실천을 남겼어요/);
  assert.match(summary, /최근 7일/);
  assert.match(doc.getElementById('globalNote').textContent, /누적 회원 222명/);
  assert.match(doc.getElementById('loadedAt').textContent, /2026-12-27 09:30/);

  const body = doc.getElementById('rowsBody').innerHTML;
  assert.match(body, /루크/);
  assert.match(body, /166,743 P/);
  assert.match(body, /1,792\.93 kg/);
  assert.match(body, /1,766회/);
  assert.match(body, /2026-12-26 21:15/, '마지막 활동은 한국 시간');
  assert.equal(doc.getElementById('rowsBody').querySelectorAll('tr').length, 2, '기본은 지갑 있는 사람만');
  assert.match(doc.getElementById('countText').textContent, /^2명 표시 · 지갑 있는 사람 2명 · 인증 계정 3개\(익명 1개\)$/);

  /* 닉네임 찾기 */
  const search = doc.getElementById('search');
  search.value = '연';
  search.dispatchEvent(new win.Event('input', { bubbles: true }));
  assert.equal(doc.getElementById('rowsBody').querySelectorAll('tr').length, 1);
  assert.match(doc.getElementById('rowsBody').innerHTML, /연필/);
  assert.ok(!doc.getElementById('rowsBody').innerHTML.includes('루크'));
  search.value = '';
  search.dispatchEvent(new win.Event('input', { bubbles: true }));

  /* 지갑 없는 익명 방문자 보기 */
  const check = doc.getElementById('showNoWallet');
  check.checked = true;
  check.dispatchEvent(new win.Event('change', { bubbles: true }));
  const withGuest = doc.getElementById('rowsBody').innerHTML;
  assert.equal(doc.getElementById('rowsBody').querySelectorAll('tr').length, 3);
  assert.match(withGuest, /이름 없는 여행자/);
  assert.match(withGuest, /지갑 없음/);
  assert.match(withGuest, /익명/);
  assert.match(doc.getElementById('countText').textContent, /^3명 표시/);

  /* 정렬 — 포인트 많은 순에서 루크가 먼저 */
  assert.ok(withGuest.indexOf('루크') < withGuest.indexOf('연필'));

  /* 새로고침 버튼을 누르면 다시 읽는다 */
  doc.getElementById('refreshBtn').click();
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(calls.length, 2);
});

test('관리 화면: 서버 오류면 오류 안내와 다시 시도 버튼을 보여 준다', JSDOM ? {} : { skip: 'jsdom 없음' }, async () => {
  const { doc, win } = adminDom();
  const state = { user: { email: '808glocal@gmail.com' } };
  let calls = 0;
  const { initWalletAdmin } = await import('../admin/page.js');
  await initWalletAdmin({
    doc, win, authAdapter: authStub(state),
    fetchImpl: async () => { calls++; return jsonRes({ error: '지갑 기록을 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요' }, false, 500); },
  });
  await tick();
  assert.equal(doc.getElementById('errorCard').hidden, false);
  assert.match(doc.getElementById('errorText').textContent, /지갑 기록을 불러오지 못했어요/);
  assert.equal(doc.getElementById('dashboard').hidden, true);

  doc.getElementById('retryBtn').click();
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(calls, 2, '다시 시도 버튼이 서버를 다시 부른다');
});

test('관리 화면: 로그아웃하면 로그인 안내로 돌아가고, 다른 계정으로 로그인이 로그아웃 뒤 로그인을 부른다', JSDOM ? {} : { skip: 'jsdom 없음' }, async () => {
  const { doc, win } = adminDom();
  const state = { user: { email: 'someone@gmail.com' } };
  const { initWalletAdmin } = await import('../admin/page.js');
  await initWalletAdmin({
    doc, win, authAdapter: authStub(state),
    fetchImpl: async () => jsonRes({ error: 'forbidden' }, false, 403),
  });
  await tick();
  assert.equal(doc.getElementById('forbidden').hidden, false);

  doc.getElementById('switchBtn').click();
  await tick();
  assert.equal(state.signOuts, 1);
  assert.equal(state.signIns, 1);
  assert.equal(doc.getElementById('gate').hidden, false);
});
