/* 관리 API(api/admin-wallet.js) · 공개 API(api/pposong-community.js) 접근 제한과 공개 범위 점검 (2026-12-27)
   실제 Firestore·Auth 에 붙지 않고, verifyToken·loadAll·loadRows 만 바꿔 끼워 서버 동작을 확인합니다. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createAdminWalletHandler } from '../api/admin-wallet.js';
import { createCommunityHandler } from '../api/pposong-community.js';

function mockRes() {
  return {
    code: 0, body: null, headers: {}, ended: false,
    status(c) { this.code = c; return this; },
    json(b) { this.body = b; return this; },
    end() { this.ended = true; return this; },
    setHeader(k, v) { this.headers[String(k).toLowerCase()] = v; },
  };
}
function mockReq(method, { token, origin } = {}) {
  const headers = {};
  if (token) headers.authorization = 'Bearer ' + token;
  if (origin) headers.origin = origin;
  return { method, headers };
}

const NOW = Date.now();
const members = [
  { uid: 'u1', data: { nickname: '루크', point: 166743, co2: 1792.93, missionCount: 1766, streak: 0, createdAt: { toMillis: () => NOW - 40 * 86400000 }, lastAt: { toMillis: () => NOW - 3600000 } } },
  { uid: 'u2', data: { nickname: '연필', point: 12785, co2: 295.68, missionCount: 174, streak: 1, createdAt: { toMillis: () => NOW - 2 * 86400000 }, lastAt: { toMillis: () => NOW - 7200000 } } },
  { uid: 'u3', data: { point: 0, co2: 0, missionCount: 0, createdAt: { toMillis: () => NOW - 10 * 86400000 } } },
];
const authAccounts = [
  { uid: 'u1', displayName: '루크', providerIds: ['google.com'], anonymous: false, creationTime: NOW - 40 * 86400000, lastSignInTime: NOW - 1000 },
  { uid: 'u2', displayName: '연필', providerIds: ['password'], anonymous: false, creationTime: NOW - 2 * 86400000, lastSignInTime: NOW - 2000 },
  { uid: 'u3', displayName: '학생박민하', providerIds: ['password'], anonymous: false, creationTime: NOW - 10 * 86400000 },
  { uid: 'anon-1', displayName: '', providerIds: [], anonymous: true, creationTime: NOW - 5000 },
];
const loaded = {
  members, authAccounts, authTruncated: false,
  activity7: { missionCount: 2, missionCo2: 0.46, missionPoint: 10, ledgerNet: 15, ledgerDocCount: 3, truncated: false },
  globalDoc: { totalUsers: 222, totalParticipants: 62, totalCo2: 2765.008, todayUsers: 2, todayDate: '2026-12-26', guestCount: 61 },
};

function adminHandlerWith(counters, verify) {
  return createAdminWalletHandler({
    skipConfigCheck: true,
    verifyToken: verify || (async (t) => {
      if (t === 'admin-token') return { uid: 'admin-uid', email: '808glocal@gmail.com', email_verified: true };
      if (t === 'ADMIN-CASE-token') return { uid: 'admin-uid', email: ' 808GLOCAL@Gmail.com ' };
      if (t === 'user-token') return { uid: 'u1', email: 'someone@gmail.com' };
      if (t === 'anon-token') return { uid: 'anon-1', firebase: { sign_in_provider: 'anonymous' } };
      throw Object.assign(Error('invalid token'), { code: 'auth/argument-error' });
    }),
    loadAll: async () => { counters.loads += 1; return loaded; },
  });
}

test('관리 API: 비로그인(토큰 없음)은 401 — 데이터를 읽지 않는다', async () => {
  const counters = { loads: 0 };
  const res = mockRes();
  await adminHandlerWith(counters)(mockReq('GET'), res);
  assert.equal(res.code, 401);
  assert.ok(res.body.error);
  assert.equal(res.body.rows, undefined);
  assert.equal(counters.loads, 0, '거절하면 Firestore 를 읽지 않아야 한다');
});

test('관리 API: 엉터리 토큰은 401 — 데이터를 읽지 않는다', async () => {
  const counters = { loads: 0 };
  const res = mockRes();
  await adminHandlerWith(counters)(mockReq('GET', { token: 'garbage' }), res);
  assert.equal(res.code, 401);
  assert.equal(res.body.rows, undefined);
  assert.equal(counters.loads, 0);
});

test('관리 API: 다른 계정은 403 — 데이터를 읽지 않는다', async () => {
  for (const token of ['user-token', 'anon-token']) {
    const counters = { loads: 0 };
    const res = mockRes();
    await adminHandlerWith(counters)(mockReq('GET', { token }), res);
    assert.equal(res.code, 403, token);
    assert.equal(res.body.rows, undefined, token);
    assert.ok(!JSON.stringify(res.body).includes('루크'), token);
    assert.equal(counters.loads, 0, token + ' — 거절하면 읽지 않는다');
  }
});

test('관리 API: 808glocal@gmail.com 토큰이면 사람별 지갑과 합계를 돌려준다', async () => {
  const counters = { loads: 0 };
  const res = mockRes();
  await adminHandlerWith(counters)(mockReq('GET', { token: 'admin-token', origin: 'https://eco-quest.kr' }), res);
  assert.equal(res.code, 200);
  assert.equal(res.body.ok, true);
  assert.equal(res.body.admin.email, '808glocal@gmail.com');
  assert.equal(res.body.rows.length, 4);
  assert.equal(res.body.rows[0].nickname, '루크', '포인트 많은 순');
  assert.equal(res.body.rows[0].point, 166743);
  assert.equal(res.body.totals.memberCount, 3);
  assert.equal(res.body.totals.authCount, 4);
  assert.equal(res.body.totals.totalPoint, 179528);
  assert.equal(res.body.totals.pointGain7d, 25);
  assert.equal(res.body.globalDoc.totalUsers, 222);
  assert.equal(res.headers['cache-control'], 'no-store');
  assert.equal(res.headers['access-control-allow-origin'], 'https://eco-quest.kr');
  const text = JSON.stringify(res.body);
  assert.ok(!text.includes('someone@gmail.com'), '다른 사람 이메일은 넣지 않는다');
  assert.ok(!text.includes('@') || text.split('@').length === 2, '응답의 이메일은 관리자 자기 주소 하나뿐');
  assert.equal(counters.loads, 1);
});

test('관리 API: 이메일 대소문자·공백이 달라도 808 계정이면 통과', async () => {
  const counters = { loads: 0 };
  const res = mockRes();
  await adminHandlerWith(counters)(mockReq('GET', { token: 'ADMIN-CASE-token' }), res);
  assert.equal(res.code, 200);
});

test('관리 API: GET 만 받는다 — POST 405 · OPTIONS 204 · 다른 출처에는 CORS 헤더 없음', async () => {
  const counters = { loads: 0 };
  const handler = adminHandlerWith(counters);
  let res = mockRes();
  await handler(mockReq('POST', { token: 'admin-token' }), res);
  assert.equal(res.code, 405);
  res = mockRes();
  await handler(mockReq('OPTIONS'), res);
  assert.equal(res.code, 204);
  assert.equal(res.ended, true);

  res = mockRes();
  await handler(mockReq('GET', { token: 'admin-token', origin: 'https://evil.example' }), res);
  assert.equal(res.code, 200);
  assert.equal(res.headers['access-control-allow-origin'], undefined, '허용한 출처가 아니면 CORS 헤더를 주지 않는다');
});

test('관리 API: 읽기가 실패하면 500 이고 데이터는 없다', async () => {
  const handler = createAdminWalletHandler({
    skipConfigCheck: true,
    verifyToken: async () => ({ uid: 'admin-uid', email: '808glocal@gmail.com' }),
    loadAll: async () => { throw Error('boom'); },
  });
  const res = mockRes();
  await handler(mockReq('GET', { token: 'admin-token' }), res);
  assert.equal(res.code, 500);
  assert.equal(res.body.rows, undefined);
});

/* ── 공개 집계·랭킹 ─────────────────────────────────────────────────────── */

const walletRows = [
  { uid: 'uid-secret-1', hasWallet: true, nickname: '루크', point: 166743, co2Kg: 1792.93, missionCount: 1766 },
  { uid: 'uid-secret-2', hasWallet: true, nickname: '연필', point: 12785, co2Kg: 295.68, missionCount: 174 },
  { uid: 'uid-secret-3', hasWallet: true, nickname: '', point: 50, co2Kg: 0.33, missionCount: 1 },
  { uid: 'uid-secret-4', hasWallet: true, nickname: '게스트', point: 0, co2Kg: 0, missionCount: 0 },
];

function communityWith(counters, { cacheMs = 0 } = {}) {
  return createCommunityHandler({
    skipConfigCheck: true,
    cacheMs,
    loadRows: async () => { counters.reads += 1; return walletRows; },
    verifyToken: async (t) => {
      if (t === 'me-token') return 'uid-secret-2';
      if (t === 'anon-token') return 'uid-not-a-wallet';
      throw Error('invalid token');
    },
  });
}

test('공개 API: 로그인 없이 총합과 상위 20명을 돌려주고, 민감 정보는 없다', async () => {
  const counters = { reads: 0 };
  const res = mockRes();
  await communityWith(counters)(mockReq('GET', { origin: 'https://eco-quest.kr' }), res);
  assert.equal(res.code, 200);
  assert.equal(res.body.ok, true);
  assert.equal(res.body.me, undefined, '토큰이 없으면 me 가 없다');
  assert.deepEqual(res.body.totals, { participants: 4, activeParticipants: 3, totalPoint: 179578, totalCo2Kg: 2088.94, totalMissionCount: 1941 });
  assert.deepEqual(res.body.ranking, [
    { rank: 1, nickname: '루크', point: 166743, co2Kg: 1792.93 },
    { rank: 2, nickname: '연필', point: 12785, co2Kg: 295.68 },
    { rank: 3, nickname: '이름 없는 여행자', point: 50, co2Kg: 0.33 },
  ]);
  const text = JSON.stringify(res.body);
  for (const leak of ['uid-secret', 'missionCount', 'email', '@', 'createdAt', 'lastAt', 'phone']) {
    assert.ok(!text.includes(leak), '공개 응답에 ' + leak + ' 이(가) 있으면 안 된다');
  }
  assert.equal(res.headers['access-control-allow-origin'], 'https://eco-quest.kr');
  assert.equal(res.headers['cache-control'], 'no-store');
});

test('공개 API: 유효한 토큰이면 내 순위·누적을 붙이고 uid 대신 isMe 만 단다', async () => {
  const counters = { reads: 0 };
  const res = mockRes();
  await communityWith(counters)(mockReq('GET', { token: 'me-token' }), res);
  assert.equal(res.code, 200);
  assert.equal(res.body.meState, 'ranked');
  assert.deepEqual(res.body.me, { rank: 2, totalRanked: 3, nickname: '연필', point: 12785, co2Kg: 295.68, missionCount: 174 });
  assert.deepEqual(res.body.ranking.map((e) => !!e.isMe), [false, true, false]);
  assert.ok(!JSON.stringify(res.body).includes('uid-secret'), 'uid 는 응답에 없다');
});

test('공개 API: 지갑이 없는 익명 토큰은 me:null + no-wallet, 엉터리 토큰은 me 없이 공개 집계만', async () => {
  const counters = { reads: 0 };
  let res = mockRes();
  await communityWith(counters)(mockReq('GET', { token: 'anon-token' }), res);
  assert.equal(res.code, 200);
  assert.equal(res.body.me, null);
  assert.equal(res.body.meState, 'no-wallet');
  assert.equal(res.body.ranking.length, 3);

  res = mockRes();
  await communityWith(counters)(mockReq('GET', { token: 'bad-token' }), res);
  assert.equal(res.code, 200);
  assert.equal(res.body.me, undefined);
  assert.equal(res.body.ranking.length, 3);
});

test('공개 API: 60초 동안은 같은 숫자를 다시 읽지 않는다(읽기 절약)', async () => {
  const counters = { reads: 0 };
  const handler = communityWith(counters, { cacheMs: 60000 });
  await handler(mockReq('GET'), mockRes());
  await handler(mockReq('GET'), mockRes());
  await handler(mockReq('GET', { token: 'me-token' }), mockRes());
  assert.equal(counters.reads, 1);
});

test('공개 API: GET 만 받고, 읽기 실패는 500', async () => {
  const counters = { reads: 0 };
  const handler = communityWith(counters);
  let res = mockRes();
  await handler(mockReq('POST'), res);
  assert.equal(res.code, 405);
  res = mockRes();
  await handler(mockReq('OPTIONS'), res);
  assert.equal(res.code, 204);

  const failing = createCommunityHandler({ skipConfigCheck: true, cacheMs: 0, loadRows: async () => { throw Error('boom'); } });
  res = mockRes();
  await failing(mockReq('GET'), res);
  assert.equal(res.code, 500);
  assert.equal(res.body.ranking, undefined);
});
