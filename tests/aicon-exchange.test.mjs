/* 뽀송별 포인트 기프티콘 교환 API 점검 (2026-12-29)
   실제 Firestore·aicon 에 붙지 않고, verifyToken·store·aicon 을 가짜로 바꿔 끼워 서버 동작을 확인합니다.
   - 포인트 차감·한도·환불·보류(pending)·재확인(reconcile)·같은 요청 두 번(멱등)
   - 상품 목록·교환 비율이 lib/aicon-products.js 한 곳에 있는지
   - 화면(gifticon.js · /shop/)·앱 번들·i18n 배선 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createAiconExchangeHandler } from '../api/aicon-exchange.js';
import { EXCHANGE, PRODUCTS, publicProduct, findProduct } from '../lib/aicon-products.js';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');

function mockRes() {
  return {
    code: 0, body: null, headers: {}, ended: false,
    status(c) { this.code = c; return this; },
    json(b) { this.body = b; return this; },
    end() { this.ended = true; return this; },
    setHeader(k, v) { this.headers[String(k).toLowerCase()] = v; },
  };
}
function mockReq(body, { token, origin } = {}) {
  const headers = {};
  if (token) headers.authorization = 'Bearer ' + token;
  if (origin) headers.origin = origin;
  return { method: 'POST', headers, body };
}

/* ── 가짜 저장소: Firestore 저장소(createFirestoreStore)와 같은 규칙 ─────────── */
function createMemoryStore({ users = {}, counters = {} } = {}) {
  const points = new Map(Object.entries(users));
  const counter = new Map(Object.entries(counters));
  const exchanges = [];
  const ledger = [];
  const find = (uid, orderId) => exchanges.find((r) => r.uid === uid && r.orderId === orderId) || null;
  return {
    ledger, exchanges, points, counter,
    async loadOverview(uid, { historyLimit }) {
      if (!points.has(uid)) return null;
      const history = exchanges.filter((r) => r.uid === uid).slice().sort((a, b) => b.createdAt - a.createdAt).slice(0, historyLimit);
      return { balance: points.get(uid), counter: counter.get(uid) || {}, history };
    },
    async beginRedeem({ uid, orderId, requestId, idempotencyKey, product, day, month, limits, now }) {
      const existing = find(uid, orderId);
      if (existing) return existing.productId !== product.id ? { kind: 'mismatch', record: existing } : { kind: 'existing', record: existing };
      if (!points.has(uid)) return { kind: 'rejected', code: 'NOT_MEMBER' };
      const balance = points.get(uid);
      const c = counter.get(uid) || {};
      const dayCount = c.day === day ? c.dayCount || 0 : 0;
      const monthCount = c.month === month ? c.monthCount || 0 : 0;
      const monthPoints = c.month === month ? c.monthPoints || 0 : 0;
      if (balance < product.points) return { kind: 'rejected', code: 'INSUFFICIENT_POINTS', balance };
      if (dayCount >= limits.dailyMax) return { kind: 'rejected', code: 'LIMIT_DAILY' };
      if (monthCount >= limits.monthlyMax) return { kind: 'rejected', code: 'LIMIT_MONTHLY_COUNT' };
      if (monthPoints + product.points > limits.monthlyMaxPoints) return { kind: 'rejected', code: 'LIMIT_MONTHLY_POINTS' };
      const rec = {
        uid, orderId, requestId, productId: product.id, brand: product.brand, name: product.name, emoji: product.emoji,
        priceKrw: product.priceKrw, points: product.points, couponId: product.couponId,
        status: 'pending', idempotencyKey, day, month, createdAt: now, updatedAt: now,
      };
      exchanges.push(rec);
      points.set(uid, balance - product.points);
      counter.set(uid, { day, dayCount: dayCount + 1, month, monthCount: monthCount + 1, monthPoints: monthPoints + product.points });
      ledger.push({ uid, amount: -product.points, source: 'gifticon_exchange', orderId });
      return { kind: 'started', record: rec, balance: balance - product.points };
    },
    async markIssued(uid, orderId, fields) {
      const rec = find(uid, orderId); if (!rec) return null;
      if (rec.status === 'issued') return rec;
      for (const k of ['issuanceId', 'orderNumber', 'pinNumber', 'couponViewUrl', 'validity', 'price', 'purchasePrice']) if (fields[k] !== undefined && fields[k] !== null) rec[k] = fields[k];
      rec.status = 'issued'; rec.errorCode = ''; rec.errorMessage = '';
      return rec;
    },
    async markPending(uid, orderId, { code, message }) {
      const rec = find(uid, orderId); if (!rec) return null;
      if (rec.status !== 'pending') return rec;
      rec.errorCode = code || ''; rec.errorMessage = message || '';
      return rec;
    },
    async markFailed(uid, orderId, { code, message }) {
      const rec = find(uid, orderId); if (!rec) return null;
      if (rec.status !== 'pending') return rec;
      rec.status = 'failed'; rec.errorCode = code || ''; rec.errorMessage = message || '';
      points.set(uid, (points.get(uid) || 0) + rec.points);
      const c = counter.get(uid);
      if (c) {
        if (c.day === rec.day) c.dayCount = Math.max(0, c.dayCount - 1);
        if (c.month === rec.month) { c.monthCount = Math.max(0, c.monthCount - 1); c.monthPoints = Math.max(0, c.monthPoints - rec.points); }
      }
      ledger.push({ uid, amount: rec.points, source: 'gifticon_refund', orderId });
      return rec;
    },
    async listPending(uid, { olderThanMs, now, limit }) {
      return exchanges.filter((r) => r.uid === uid && r.status === 'pending' && r.createdAt <= now - olderThanMs).slice(0, limit);
    },
    async getExchange(uid, orderId) { return find(uid, orderId); },
  };
}

function fakeAicon({ issue = [], lookup = [] } = {}) {
  const calls = { issue: [], lookup: [] };
  return {
    calls,
    async issuePin(args) { calls.issue.push(args); return issue.shift(); },
    async lookupByOrderId(orderId) { calls.lookup.push(orderId); return lookup.shift() || { status: 404, ok: false, json: { status: 404, code: 'ISSUANCE_NOT_FOUND', message: '발급 내역을 찾을 수 없습니다.' } }; },
  };
}

const ISSUED = (pin = '1234-5678-9012') => ({
  status: 201, ok: true,
  json: {
    issuanceId: 'iss_test_1', couponId: 'cpn_x', orderId: 'pp_x', orderNumber: '569217522824',
    price: 3000, purchasePrice: 2850, pinNumber: pin, couponViewUrl: 'https://coupon.aiconbiz.kr/c/abc?code=def',
    validity: { from: '2026-12-29', to: '2027-02-26' },
  },
});
const LOOKUP_ISSUED = (pin = '1234-5678-9012') => ({
  status: 200, ok: true,
  json: {
    id: 'iss_test_1', orderId: 'pp_x', orderNumber: '569217522824', price: 3000, purchasePrice: 2850,
    couponViewUrl: 'https://coupon.aiconbiz.kr/c/abc?code=def', type: 'PIN',
    coupon: { status: 'ISSUED', pinNumber: pin, validity: { from: '2026-12-29', to: '2027-02-26' }, issuedAt: '2026-12-29T10:00:00+09:00' },
  },
});

function setup({ users = { u1: 20000 }, counters = {}, issue = [], lookup = [], apiKey = 'test_sk_abcdef', now = 1798600000000 } = {}) {
  const store = createMemoryStore({ users, counters });
  const aicon = fakeAicon({ issue, lookup });
  const clock = { t: now };
  const handler = createAiconExchangeHandler({
    skipConfigCheck: true, apiKey, aicon, store,
    verifyToken: async (t) => {
      if (t === 'tok-u1') return { uid: 'u1' };
      if (t === 'tok-u2') return { uid: 'u2' };
      throw Object.assign(new Error('bad token'), { code: 'auth/invalid' });
    },
    now: () => clock.t,
  });
  const call = async (body, token = 'tok-u1') => {
    const res = mockRes();
    await handler(mockReq(body, { token }), res);
    return res;
  };
  return { store, aicon, clock, handler, call };
}

/* ── 상품·비율 설정 ─────────────────────────────────────────────────────── */

test('상품 10종: 견적서 10종 그대로이고, 교환가는 1P=1원(정가×1P)이며 원가보다 비싸다', () => {
  assert.equal(PRODUCTS.length, 10);
  assert.equal(EXCHANGE.pointValueKrw, 1);
  for (const p of PRODUCTS) {
    assert.equal(p.points, p.priceKrw / EXCHANGE.pointValueKrw, p.id + ' 교환가');
    assert.match(p.couponId, /^cpn_[0-9a-f]+$/, p.id + ' couponId');
    assert.ok(p.supplyKrw < p.priceKrw, p.id + ' 견적 할인 반영');
    /* 1P 당 원가: 1원 이하 → 교환가(1원/P)보다 낮아 손해 없음 */
    assert.ok(p.supplyKrw / p.points <= EXCHANGE.pointValueKrw, p.id + ' 원가/P');
    assert.ok(p.validityDays >= 30, p.id + ' 유효기간');
  }
  /* 대표 확정 2026-12-29 05:14 KST: 1P = 1원 — 정가 1,000원=1,000P … 10,000원=10,000P */
  assert.equal(findProduct('daiso-1000').points, 1000);
  assert.equal(findProduct('daiso-3000').points, 3000);
  assert.equal(findProduct('cu-3000').points, 3000);
  assert.equal(findProduct('twosome-5000').points, 5000);
  assert.equal(findProduct('twosome-10000').points, 10000);
  /* 한 달 한도(10,000P) 안에 가장 비싼 상품(10,000P)이 들어온다 */
  assert.ok(Math.max(...PRODUCTS.map((p) => p.points)) <= EXCHANGE.monthlyMaxPoints);
  assert.equal(EXCHANGE.dailyMax, 1);
  assert.equal(EXCHANGE.monthlyMax, 2);
  assert.equal(EXCHANGE.monthlyMaxPoints, 10000);
  /* 화면에 내보내는 상품에는 couponId·원가가 없다 */
  const pub = publicProduct(PRODUCTS[0]);
  assert.equal(pub.couponId, undefined);
  assert.equal(pub.supplyKrw, undefined);
  assert.ok(pub.points > 0 && pub.name.includes('다이소'));
  assert.equal(findProduct('cu-3000').couponId, 'cpn_019d8aedeef47348a48767a2b2922e5b');
  assert.equal(findProduct('없는상품'), null);
});

/* ── catalog ─────────────────────────────────────────────────────────────── */

test('catalog: 로그인 없이도 상품 목록 10종을 주고, 내 정보(포인트·내역)는 비워 둔다', async () => {
  const { call } = setup();
  const res = await call({ action: 'catalog' }, null);
  assert.equal(res.code, 200);
  assert.equal(res.body.ok, true);
  assert.equal(res.body.loggedIn, false);
  assert.equal(res.body.balance, null);
  assert.equal(res.body.usage, null);
  assert.deepEqual(res.body.history, []);
  assert.equal(res.body.products.length, 10);
  assert.equal(res.body.testMode, true);
  assert.equal(res.body.configured, true);
  assert.equal(res.body.pointValueKrw, 1);
  assert.deepEqual(res.body.limits, { dailyMax: 1, monthlyMax: 2, monthlyMaxPoints: 10000 });
  assert.ok(!JSON.stringify(res.body).includes('cpn_'), 'couponId 는 밖으로 내보내지 않는다');
  assert.ok(!JSON.stringify(res.body).includes('supplyKrw'), '원가는 밖으로 내보내지 않는다');
});

test('catalog: 로그인하면 내 포인트·이번 달 사용량·최근 교환 내역을 준다', async () => {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(1798600000000));
  const month = day.slice(0, 7);
  const { call } = setup({ counters: { u1: { day, dayCount: 1, month, monthCount: 1, monthPoints: 3000 } } });
  const res = await call({ action: 'catalog' }, 'tok-u1');
  assert.equal(res.code, 200);
  assert.equal(res.body.loggedIn, true);
  assert.equal(res.body.balance, 20000);
  assert.deepEqual(res.body.usage, { day, dayCount: 1, month, monthCount: 1, monthPoints: 3000 });
});

test('catalog: 잘못된 토큰이면 로그인하지 않은 것으로 보고 상품 목록만 준다', async () => {
  const { call } = setup();
  const res = await call({ action: 'catalog' }, 'tok-bad');
  assert.equal(res.code, 200);
  assert.equal(res.body.loggedIn, false);
  assert.equal(res.body.balance, null);
});

test('catalog: AICON_API_KEY 가 없으면 configured:false — 화면이 준비 중 안내를 띄운다', async () => {
  const { call } = setup({ apiKey: '' });
  const res = await call({ action: 'catalog' }, null);
  assert.equal(res.code, 200);
  assert.equal(res.body.configured, false);
  assert.equal(res.body.testMode, false);
});

/* ── redeem: 성공 ─────────────────────────────────────────────────────────── */

test('redeem: 포인트를 차감하고 aicon PIN 을 받아 저장·반환한다 (Basic Auth·orderId·멱등키)', async () => {
  const { call, store, aicon } = setup({ issue: [ISSUED('1111-2222-3333')] });
  const res = await call({ action: 'redeem', productId: 'cu-3000', requestId: 'req12345678' });
  assert.equal(res.code, 200);
  assert.equal(res.body.ok, true);
  assert.equal(res.body.already, false);
  assert.equal(res.body.exchange.status, 'issued');
  assert.equal(res.body.exchange.pinNumber, '1111-2222-3333');
  assert.equal(res.body.exchange.couponViewUrl, 'https://coupon.aiconbiz.kr/c/abc?code=def');
  assert.deepEqual(res.body.exchange.validity, { from: '2026-12-29', to: '2027-02-26' });
  assert.equal(res.body.exchange.orderNumber, '569217522824');

  /* 포인트 20,000 → 17,000, 원장에 -3,000 */
  assert.equal(store.points.get('u1'), 17000);
  assert.equal(store.ledger.length, 1);
  assert.deepEqual([store.ledger[0].amount, store.ledger[0].source], [-3000, 'gifticon_exchange']);
  const rec = store.exchanges[0];
  assert.equal(rec.status, 'issued');
  assert.equal(rec.couponId, 'cpn_019d8aedeef47348a48767a2b2922e5b');
  assert.equal(rec.points, 3000);

  /* aicon 호출: orderId = pp-<requestId>, Idempotency-Key = UUID, couponId = 상품의 것 */
  assert.equal(aicon.calls.issue.length, 1);
  const args = aicon.calls.issue[0];
  assert.equal(args.orderId, 'pp-req12345678');
  assert.equal(args.couponId, 'cpn_019d8aedeef47348a48767a2b2922e5b');
  assert.match(args.idempotencyKey, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
});

test('redeem: requestId 가 없으면 서버가 만들고, 있으면 그대로 orderId 로 쓴다', async () => {
  const { call, aicon } = setup({ issue: [ISSUED(), ISSUED()], users: { u1: 50000 } });
  const res = await call({ action: 'redeem', productId: 'daiso-1000' });
  assert.equal(res.code, 200);
  assert.match(aicon.calls.issue[0].orderId, /^pp-[0-9a-f]{32}$/);
});

test('redeem: 같은 requestId 로 다시 보내면 두 번 차감·두 번 발급하지 않고 같은 결과를 돌려준다', async () => {
  const { call, store, aicon } = setup({ issue: [ISSUED()] });
  const first = await call({ action: 'redeem', productId: 'cu-3000', requestId: 'same-req-001' });
  const second = await call({ action: 'redeem', productId: 'cu-3000', requestId: 'same-req-001' });
  assert.equal(first.code, 200);
  assert.equal(second.code, 200);
  assert.equal(second.body.already, true);
  assert.equal(second.body.exchange.pinNumber, '1234-5678-9012');
  assert.equal(aicon.calls.issue.length, 1, 'aicon 은 한 번만 부른다');
  assert.equal(store.points.get('u1'), 17000, '포인트는 한 번만 빠진다');
  assert.equal(store.exchanges.length, 1);
});

test('redeem: 같은 requestId 를 다른 상품에 쓰면 409 REQUEST_CONFLICT', async () => {
  const { call, aicon } = setup({ issue: [ISSUED()] });
  await call({ action: 'redeem', productId: 'cu-3000', requestId: 'same-req-002' });
  const res = await call({ action: 'redeem', productId: 'daiso-1000', requestId: 'same-req-002' });
  assert.equal(res.code, 409);
  assert.equal(res.body.code, 'REQUEST_CONFLICT');
  assert.equal(aicon.calls.issue.length, 1);
});

test('redeem: 로그인(토큰)이 없으면 401 — 포인트·aicon 을 건드리지 않는다', async () => {
  const { call, store, aicon } = setup({ issue: [ISSUED()] });
  const res = await call({ action: 'redeem', productId: 'cu-3000' }, null);
  assert.equal(res.code, 401);
  assert.equal(store.points.get('u1'), 20000);
  assert.equal(aicon.calls.issue.length, 0);
});

/* ── redeem: 거절(차감 전) ─────────────────────────────────────────────────── */

test('redeem: 포인트가 모자라면 409 INSUFFICIENT_POINTS — 차감·aicon 호출 없음', async () => {
  const { call, store, aicon } = setup({ users: { u1: 2999 } });
  const res = await call({ action: 'redeem', productId: 'cu-3000' });
  assert.equal(res.code, 409);
  assert.equal(res.body.code, 'INSUFFICIENT_POINTS');
  assert.match(res.body.error, /3,000P/);
  assert.equal(store.points.get('u1'), 2999);
  assert.equal(aicon.calls.issue.length, 0);
});

test('redeem: 하루 1건 한도 — 오늘 이미 받았으면 409 LIMIT_DAILY', async () => {
  const { call, store, aicon } = setup({ users: { u1: 50000 }, issue: [ISSUED()] });
  const a = await call({ action: 'redeem', productId: 'daiso-1000', requestId: 'r-day-1' });
  assert.equal(a.code, 200);
  const b = await call({ action: 'redeem', productId: 'daiso-1000', requestId: 'r-day-2' });
  assert.equal(b.code, 409);
  assert.equal(b.body.code, 'LIMIT_DAILY');
  assert.equal(store.exchanges.length, 1);
  assert.equal(aicon.calls.issue.length, 1);
});

test('redeem: 한 달 2건·10,000P 한도 — 건수 초과와 금액 초과를 구분한다', async () => {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(1798600000000));
  const month = day.slice(0, 7);
  {
    const { call } = setup({ users: { u1: 50000 }, counters: { u1: { day: '2000-01-01', dayCount: 1, month, monthCount: 2, monthPoints: 4000 } } });
    const res = await call({ action: 'redeem', productId: 'daiso-1000' });
    assert.equal(res.code, 409);
    assert.equal(res.body.code, 'LIMIT_MONTHLY_COUNT');
  }
  {
    const { call } = setup({ users: { u1: 50000 }, counters: { u1: { day: '2000-01-01', dayCount: 1, month, monthCount: 1, monthPoints: 8000 } } });
    const res = await call({ action: 'redeem', productId: 'cu-3000' });
    assert.equal(res.code, 409);
    assert.equal(res.body.code, 'LIMIT_MONTHLY_POINTS');
  }
  {
    /* 어제 사용한 건은 오늘 한도에 걸리지 않는다(하루 경계는 KST 자정) */
    const { call } = setup({ users: { u1: 50000 }, counters: { u1: { day: '2000-01-01', dayCount: 1, month: '2000-01', monthCount: 2, monthPoints: 10000 } }, issue: [ISSUED()] });
    const res = await call({ action: 'redeem', productId: 'daiso-1000' });
    assert.equal(res.code, 200);
  }
});

test('redeem: 회원 문서가 없으면 403 NOT_MEMBER', async () => {
  const { call } = setup({ users: {} });
  const res = await call({ action: 'redeem', productId: 'daiso-1000' });
  assert.equal(res.code, 403);
  assert.equal(res.body.code, 'NOT_MEMBER');
});

test('redeem: 없는 상품·키 없음은 400/503', async () => {
  {
    const { call } = setup();
    const res = await call({ action: 'redeem', productId: 'no-such' });
    assert.equal(res.code, 400);
    assert.equal(res.body.code, 'PRODUCT_NOT_FOUND');
  }
  {
    const { call } = setup({ apiKey: '' });
    const res = await call({ action: 'redeem', productId: 'cu-3000' });
    assert.equal(res.code, 503);
    assert.equal(res.body.code, 'NOT_CONFIGURED');
  }
});

/* ── redeem: aicon 실패 → 포인트 복구 ─────────────────────────────────────── */

test('redeem: aicon 이 402(크레딧 부족)로 거절하면 포인트·한도를 되돌리고 502 refunded', async () => {
  const { call, store, aicon } = setup({ issue: [{ status: 402, ok: false, json: { status: 402, code: 'CREDIT_INSUFFICIENT_BALANCE', message: '크레딧 잔액이 부족합니다.' } }] });
  const res = await call({ action: 'redeem', productId: 'cu-3000', requestId: 'r-refund-1' });
  assert.equal(res.code, 502);
  assert.equal(res.body.ok, false);
  assert.equal(res.body.refunded, true);
  assert.equal(res.body.code, 'ISSUE_FAILED');
  assert.match(res.body.error, /포인트는 그대로 돌려드렸어요/);
  assert.equal(store.points.get('u1'), 20000, '포인트가 그대로 돌아온다');
  assert.deepEqual(store.ledger.map((l) => [l.amount, l.source]), [[-3000, 'gifticon_exchange'], [3000, 'gifticon_refund']]);
  assert.equal(store.exchanges[0].status, 'failed');
  assert.equal(aicon.calls.lookup.length, 0, '분명한 거절은 조회하지 않는다');
});

test('redeem: aicon 5xx 후 조회에서도 발급이 없으면(404) 바로 환불한다', async () => {
  const { call, store, aicon } = setup({ issue: [{ status: 500, ok: false, json: { status: 500, code: 'COMMON_INTERNAL_ERROR' } }], lookup: [{ status: 404, ok: false, json: { status: 404, code: 'ISSUANCE_NOT_FOUND' } }] });
  const res = await call({ action: 'redeem', productId: 'cu-3000' });
  assert.equal(res.code, 502);
  assert.equal(res.body.refunded, true);
  assert.equal(store.points.get('u1'), 20000);
  assert.equal(store.exchanges[0].status, 'failed');
  assert.equal(aicon.calls.lookup.length, 1);
});

test('redeem: 응답을 못 받았지만(네트워크 오류) 조회에서 발급이 확인되면 성공으로 확정한다', async () => {
  const { call, store } = setup({ issue: [{ status: 0, ok: false, network: true, error: 'timeout' }], lookup: [LOOKUP_ISSUED('9999-8888-7777')] });
  const res = await call({ action: 'redeem', productId: 'cu-3000' });
  assert.equal(res.code, 200);
  assert.equal(res.body.ok, true);
  assert.equal(res.body.exchange.status, 'issued');
  assert.equal(res.body.exchange.pinNumber, '9999-8888-7777');
  assert.equal(store.points.get('u1'), 17000, '발급됐으므로 환불하지 않는다');
});

/* ── pending → reconcile ──────────────────────────────────────────────────── */

test('redeem: 409·조회 404 면 바로 환불하지 않고 pending(202)으로 두고, 시간이 지난 뒤 reconcile 이 환불한다', async () => {
  const { call, store, clock, aicon } = setup({
    issue: [{ status: 409, ok: false, json: { status: 409, code: 'COMMON_IDEMPOTENCY_KEY_IN_PROGRESS' } }],
    lookup: [{ status: 404, ok: false, json: { status: 404, code: 'ISSUANCE_NOT_FOUND' } }, { status: 404, ok: false, json: { status: 404, code: 'ISSUANCE_NOT_FOUND' } }],
  });
  const res = await call({ action: 'redeem', productId: 'cu-3000' });
  assert.equal(res.code, 202);
  assert.equal(res.body.pending, true);
  assert.equal(store.points.get('u1'), 17000, '확인 전에는 포인트를 보류한다');
  assert.equal(store.exchanges[0].status, 'pending');

  /* 아직 20초가 안 지났으면 catalog 가 다시 조회하지 않는다 */
  clock.t += 5000;
  const early = await call({ action: 'catalog' });
  assert.equal(early.code, 200);
  assert.equal(aicon.calls.lookup.length, 1, '처음 한 번만 조회');

  /* 20초가 지나면 catalog 가 다시 조회 → 발급이 없으므로 환불 */
  clock.t += EXCHANGE.pendingSettleMs + 1000;
  const later = await call({ action: 'catalog' });
  assert.equal(later.code, 200);
  assert.equal(store.points.get('u1'), 20000, '환불로 포인트가 돌아온다');
  assert.equal(store.exchanges[0].status, 'failed');
  assert.equal(later.body.balance, 20000);
  assert.equal(later.body.history[0].status, 'failed');
  assert.equal(later.body.usage.dayCount, 0, '한도도 돌려놓는다');
  assert.equal(later.body.usage.monthCount, 0);
  assert.equal(later.body.usage.monthPoints, 0);
});

test('redeem: pending 이던 건이 나중에 발급된 것으로 확인되면 reconcile 이 issued 로 확정하고 PIN 을 내역에 남긴다', async () => {
  const { call, store, clock } = setup({
    issue: [{ status: 500, ok: false, json: null }],
    lookup: [{ status: 500, ok: false, json: null }, LOOKUP_ISSUED('5555-6666-7777')],
  });
  const res = await call({ action: 'redeem', productId: 'cu-3000' });
  assert.equal(res.code, 202);
  assert.equal(store.exchanges[0].status, 'pending');

  clock.t += EXCHANGE.pendingSettleMs + 1000;
  const rec = await call({ action: 'reconcile' });
  assert.equal(rec.code, 200);
  assert.equal(rec.body.issued.length, 1);
  assert.equal(rec.body.issued[0].pinNumber, '5555-6666-7777');
  assert.equal(store.exchanges[0].status, 'issued');
  assert.equal(store.points.get('u1'), 17000);
});

test('redeem: pending 이던 요청을 같은 requestId 로 다시 보내면 aicon 에 같은 orderId·멱등키로 다시 요청한다', async () => {
  const { call, aicon } = setup({
    issue: [{ status: 500, ok: false, json: null }, ISSUED('2222-3333-4444')],
    lookup: [{ status: 500, ok: false, json: null }],
  });
  const first = await call({ action: 'redeem', productId: 'cu-3000', requestId: 'r-retry-1' });
  assert.equal(first.code, 202);
  const second = await call({ action: 'redeem', productId: 'cu-3000', requestId: 'r-retry-1' });
  assert.equal(second.code, 200);
  assert.equal(second.body.exchange.pinNumber, '2222-3333-4444');
  assert.equal(aicon.calls.issue.length, 2);
  assert.equal(aicon.calls.issue[0].orderId, aicon.calls.issue[1].orderId);
  assert.equal(aicon.calls.issue[0].idempotencyKey, aicon.calls.issue[1].idempotencyKey, '멱등키는 같아야 한다');
});

/* ── HTTP·환경 ───────────────────────────────────────────────────────────── */

test('POST 가 아니면 405, CORS 는 앱·사이트 출처만 허용', async () => {
  const { handler } = setup();
  const res = mockRes();
  await handler({ method: 'GET', headers: {} }, res);
  assert.equal(res.code, 405);

  const res2 = mockRes();
  await handler({ method: 'POST', headers: { origin: 'https://eco-quest.kr' }, body: { action: 'catalog' } }, res2);
  assert.equal(res2.headers['access-control-allow-origin'], 'https://eco-quest.kr');
  const res3 = mockRes();
  await handler({ method: 'POST', headers: { origin: 'https://evil.example' }, body: { action: 'catalog' } }, res3);
  assert.equal(res3.headers['access-control-allow-origin'], undefined);
});

test('서버는 환경변수 AICON_API_KEY 를 읽고, aicon 은 Basic Auth(secretKey:)로 부른다', async () => {
  const api = read('../api/aicon-exchange.js');
  assert.match(api, /process\.env\.AICON_API_KEY/);
  assert.match(api, /Basic ' \+ Buffer\.from\(String\(apiKey\)\.trim\(\) \+ ':'/);
  assert.match(api, /\/v1\/coupons\/issued\/pin/);
  assert.match(api, /\/v1\/coupons\/issued\?orderId=/);
  assert.match(api, /'Idempotency-Key': idempotencyKey/);
  assert.match(api, /source: 'gifticon_exchange'/);
  assert.match(api, /source: 'gifticon_refund'/);
  assert.match(api, /gifticonExchanges/);
  assert.match(api, /runTransaction/);
});

/* ── 화면·번들·번역 배선 ─────────────────────────────────────────────────── */

test('화면: 지갑에 교환 입구가 있고, gifticon.js 가 교환 API 를 불러온다', () => {
  const main = read('../game/main.js');
  assert.match(main, /from '\.\/gifticon\.js\?v=\d+'/, 'main.js 가 gifticon.js 를 불러와야 합니다');
  assert.ok(main.includes('function renderGiftShop()'), 'renderGiftShop 화면');
  assert.ok(main.includes('mountGiftExchange('), '지갑·교환 화면 마운트');
  assert.ok(main.includes('🎁 포인트로 기프티콘 교환'), '지갑 안 교환 입구');
  const gf = read('../game/gifticon.js');
  assert.ok(gf.includes('https://eco-quest.kr/api/aicon-exchange'), '교환 API 주소');
  assert.ok(gf.includes("action: 'catalog'"), 'catalog 요청');
  assert.ok(gf.includes("action: 'redeem'"), 'redeem 요청');
  assert.ok(gf.includes('pinNumber'), 'PIN 표시');
  assert.ok(gf.includes('couponViewUrl'), '쿠폰 확인 페이지 링크');
  const html = read('../shop/index.html');
  assert.ok(html.includes('https://eco-quest.kr/api/aicon-exchange') || html.includes('/api/aicon-exchange'), '상점 페이지가 교환 API 를 부른다');
  assert.ok(!html.includes('미리보기 예시 데이터'), '상점 페이지의 예시 미리보기 문구가 사라졌다');
  assert.ok(!html.includes('기프티쇼 비즈'), '기프티쇼 비즈 안내가 남아 있지 않다');
});

test('번역: 기프티콘 교환 문구가 영어로 바뀐다', async () => {
  const { english } = await import('../game/i18n.js');
  const cases = [
    ['🎁 포인트로 기프티콘 교환', '🎁 Trade points for gift cards'],
    ['🎁 기프티콘 교환하기', '🎁 Exchange for a gift card'],
    ['기프티콘 교환', 'Gift card exchange'],
    ['모은 포인트로 받는 기프티콘', 'Gift cards you can get with your points'],
    ['내 포인트 12,785P', 'My points 12,785P'],
    ['지금 12,785P', 'Now 12,785P'],
    ['네, 교환할게요', 'Yes, exchange'],
    ['취소', 'Cancel'],
    ['복사', 'Copy'],
    ['사용 안내 보기', 'View usage details'],
    ['내 교환 내역', 'My exchanges'],
    ['기프티콘을 받았어요!', 'You got your gift card!'],
    ['유효기간 60일 · 정가 1,000원', 'Valid for 60 days · regular price ₩1,000'],
    ['유효기간 2026-12-29 ~ 2027-02-26', 'Valid 2026-12-29 ~ 2027-02-26'],
    ['주문번호 569217522824', 'Order No. 569217522824'],
    ['오늘 0/1건, 이번 달 0/2건, 이번 달 0/10,000P', 'Today 0/1 · this month 0/2 · 0/10,000P this month'],
    ['1P = 1원 상당으로 계산해요. 예: 다이소 1,000원권 = 1,000P', '1P counts as ₩1. Example: Daiso ₩1,000 = 1,000P'],
    ['1P = 1원 상당으로 계산해요. 하루 1건, 한 달 2건, 한 달 10,000P까지 받을 수 있어요.', '1P counts as ₩1. Up to 1 a day, 2 a month, and 10,000P a month.'],
    ['정가 1,000원 · 1P = 1원 상당', 'Regular price ₩1,000 · 1P = ₩1'],
    ['확인 중', 'Checking'],
    ['발급 실패 · 포인트를 돌려드렸어요', 'Issue failed · points refunded'],
    ['오늘 한도 초과', 'Daily limit reached'],
    ['이 달 한도 초과', 'Monthly limit reached'],
    ['포인트 부족', 'Not enough points'],
  ];
  for (const [ko, en] of cases) assert.equal(english(ko), en, ko);
  /* 상품 10종 이름 줄이 모두 영어로 바뀐다(상품 이름을 바꾸면 사전도 같이 고치라는 점검) */
  for (const p of PRODUCTS) {
    const line = `${p.emoji} ${p.name} · ${p.points.toLocaleString('ko-KR')}P`;
    const en = english(line);
    assert.ok(!/[가-힣]/.test(en), line + ' → ' + en);
  }
});

/* ── 화면 동작(gifticon.js) ───────────────────────────────────────────────── */
let JSDOM = null;
try { ({ JSDOM } = await import('jsdom')); } catch (e) { /* 없으면 건너뜀 */ }
const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const jsonRes = (body, ok = true, status = 200) => ({ ok, status, json: async () => body });
const CATALOG = {
  ok: true, loggedIn: true, configured: true, testMode: true, pointValueKrw: 1,
  limits: { dailyMax: 1, monthlyMax: 2, monthlyMaxPoints: 10000 },
  balance: 20000, usage: { day: '2026-12-29', dayCount: 0, month: '2026-12', monthCount: 0, monthPoints: 0 },
  products: PRODUCTS.map(publicProduct), history: [],
};
const ISSUED_EX = {
  orderId: 'pp-test', productId: 'cu-3000', brand: 'CU', name: 'CU 모바일상품권 3,000원', emoji: '🏪',
  priceKrw: 3000, points: 3000, status: 'issued', pinNumber: '1234-5678-9012',
  couponViewUrl: 'https://coupon.aiconbiz.kr/c/abc?code=def', validity: { from: '2026-12-29', to: '2027-02-26' },
  orderNumber: '569217522824', createdAt: 1, day: '2026-12-29',
};

test('화면: gifticon.js — 상품·포인트를 그리고, 교환 → 확인 → PIN 을 보여 준다', JSDOM ? {} : { skip: 'jsdom 없음' }, async () => {
  const dom = new JSDOM('<div id="root"></div>');
  const doc = dom.window.document;
  const root = doc.getElementById('root');
  const mkEl = (tag, cls, txt) => { const e = doc.createElement(tag); e.className = cls || ''; e.textContent = txt || ''; return e; };
  const mkBtn = (label, cb, o = {}) => { const b = doc.createElement('button'); b.type = 'button'; b.className = o.className || 'item'; b.textContent = label; b.disabled = !!o.disabled; b.addEventListener('click', cb); return b; };
  const calls = [], notices = [];
  const prevFetch = globalThis.fetch;
  let redeemReply = jsonRes({ ok: true, exchange: ISSUED_EX });
  globalThis.fetch = async (url, init) => {
    const body = JSON.parse(init.body); calls.push({ url, body, auth: (init.headers || {}).Authorization });
    if (body.action === 'catalog') return jsonRes(CATALOG);
    if (body.action === 'redeem') return redeemReply;
    return jsonRes({ ok: true });
  };
  try {
    const { mountGiftExchange } = await import('../game/gifticon.js');
    mountGiftExchange(root, {
      getLang: () => 'ko', makeElement: mkEl, makeButton: mkBtn, makeParagraph: (t, c = 'note') => mkEl('p', c, t), notify: (m) => notices.push(m),
      getSession: () => ({ user: { uid: 'u1', getIdToken: async () => 'tok-123' } }),
      fetchProfile: async () => {}, ensureGuestSession: async () => {},
    });
    await tick();
    assert.match(root.textContent, /내 포인트 20,000P/);
    assert.match(root.textContent, /1P = 1원 상당으로 계산해요\. 예: 다이소 1,000원권 = 1,000P/);
    assert.match(root.textContent, /CU 모바일상품권 3,000원 · 3,000P/);
    assert.match(root.textContent, /유효기간 59일 · 정가 3,000원/);
    assert.equal(calls[0].body.action, 'catalog');
    assert.equal(calls[0].auth, 'Bearer tok-123');

    /* [교환] → 확인 문구 → [네, 교환할게요] */
    const cuRow = [...root.querySelectorAll('.item')].find((r) => r.textContent.includes('CU 모바일상품권 3,000원'));
    const exchangeBtn = [...cuRow.querySelectorAll('button')].find((b) => b.textContent === '교환');
    assert.ok(exchangeBtn, '교환 버튼');
    exchangeBtn.click();
    assert.match(root.textContent, /교환한 뒤에는 취소하거나 포인트로 되돌릴 수 없어요\./);
    const confirmBtn = [...root.querySelectorAll('button')].find((b) => b.textContent === '네, 교환할게요');
    assert.ok(confirmBtn, '확인 버튼');
    confirmBtn.click();
    await tick(30);
    const redeem = calls.find((c) => c.body.action === 'redeem');
    assert.ok(redeem, 'redeem 요청을 보낸다');
    assert.equal(redeem.body.productId, 'cu-3000');
    assert.match(redeem.body.requestId, /^[0-9a-f]{32}$/, '요청마다 새 requestId');
    assert.match(root.textContent, /기프티콘을 받았어요!/);
    assert.match(root.textContent, /1234-5678-9012/);
    assert.match(root.textContent, /유효기간 2026-12-29 ~ 2027-02-26/);
    assert.ok(notices.some((m) => /기프티콘을 받았어요/.test(m)));
  } finally { globalThis.fetch = prevFetch; dom.window.close(); }
});

test('화면: gifticon.js — 발급이 실패하면(환불) 서버 안내를 그대로 보여 준다', JSDOM ? {} : { skip: 'jsdom 없음' }, async () => {
  const dom = new JSDOM('<div id="root"></div>');
  const doc = dom.window.document; const root = doc.getElementById('root');
  const mkEl = (tag, cls, txt) => { const e = doc.createElement(tag); e.className = cls || ''; e.textContent = txt || ''; return e; };
  const mkBtn = (label, cb, o = {}) => { const b = doc.createElement('button'); b.type = 'button'; b.className = o.className || 'item'; b.textContent = label; b.disabled = !!o.disabled; b.addEventListener('click', cb); return b; };
  const notices = []; const prevFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const body = JSON.parse(init.body);
    if (body.action === 'catalog') return jsonRes(CATALOG);
    if (body.action === 'redeem') return jsonRes({ ok: false, refunded: true, code: 'ISSUE_FAILED', error: '지금은 기프티콘 준비가 잠시 멈췄어요. 포인트는 그대로 돌려드렸어요.' }, false, 502);
    return jsonRes({ ok: true });
  };
  try {
    const { mountGiftExchange } = await import('../game/gifticon.js');
    mountGiftExchange(root, {
      getLang: () => 'ko', makeElement: mkEl, makeButton: mkBtn, makeParagraph: (t, c = 'note') => mkEl('p', c, t), notify: (m) => notices.push(m),
      getSession: () => ({ user: { uid: 'u1', getIdToken: async () => 'tok' } }), fetchProfile: async () => {}, ensureGuestSession: async () => {},
    });
    await tick();
    [...root.querySelectorAll('button')].find((b) => b.textContent === '교환').click();
    [...root.querySelectorAll('button')].find((b) => b.textContent === '네, 교환할게요').click();
    await tick(30);
    assert.ok(notices.some((m) => /포인트는 그대로 돌려드렸어요/.test(m)), '서버 안내 문구');
    assert.match(root.textContent, /포인트는 그대로 돌려드렸어요/);
  } finally { globalThis.fetch = prevFetch; dom.window.close(); }
});

test('화면: gifticon.js — 설정 전(configured:false)이면 상품마다 준비 중으로 막는다', JSDOM ? {} : { skip: 'jsdom 없음' }, async () => {
  const dom = new JSDOM('<div id="root"></div>');
  const doc = dom.window.document; const root = doc.getElementById('root');
  const mkEl = (tag, cls, txt) => { const e = doc.createElement(tag); e.className = cls || ''; e.textContent = txt || ''; return e; };
  const mkBtn = (label, cb, o = {}) => { const b = doc.createElement('button'); b.type = 'button'; b.className = o.className || 'item'; b.textContent = label; b.disabled = !!o.disabled; b.addEventListener('click', cb); return b; };
  const prevFetch = globalThis.fetch;
  globalThis.fetch = async () => jsonRes({ ...CATALOG, configured: false, testMode: false });
  try {
    const { mountGiftExchange } = await import('../game/gifticon.js');
    mountGiftExchange(root, { getLang: () => 'ko', makeElement: mkEl, makeButton: mkBtn, makeParagraph: (t, c = 'note') => mkEl('p', c, t), notify: () => {}, getSession: () => ({ user: null }), fetchProfile: async () => {}, ensureGuestSession: async () => {} });
    await tick();
    assert.match(root.textContent, /지금은 기프티콘 교환을 준비하고 있어요/);
    assert.ok(![...root.querySelectorAll('button')].some((b) => b.textContent === '교환'), '교환 버튼이 열리지 않는다');
  } finally { globalThis.fetch = prevFetch; dom.window.close(); }
});
