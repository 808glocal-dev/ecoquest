/* 뽀송별 해외 기프트카드(Tremendous) 서버 모듈 점검 (2026-12-30)
   실제 Firestore·Tremendous 에 붙지 않고 verifyToken·store·client 를 가짜로 바꿔 끼워 확인합니다.
   - 환경 기본값(샌드박스)·키/환경 불일치 거절·configured:false 안전 응답
   - 수수료 0% 기프트카드 허용 목록(lib/tremendous-catalog.js 스냅샷) 검증 — PayPal·월렛·Visa·기부 차단
   - 나라 라우팅(KR → 국내, US/GB/DE/FR/SG/JP/AU/CA → Tremendous)
   - 절대 적자 안 나는 오픈 게이트(lib/tremendous-gate.js)
   - 포인트 차감·한도(일/월/합산 10,000P)·계정 나이·익명 차단·환불·보류·재확인·멱등 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createTremendousExchangeHandler } from '../lib/tremendous-exchange.js';
import {
  OFFERS, GLOBAL_EXCHANGE, FX_KRW_PER_UNIT, USD_KRW, findOffer, publicOffer, offersForCountry,
  costKrw, costKrwPerPoint, worstKrwPerPoint, breakEvenRate, MIN_POINTS, offerBrandNames, TREMENDOUS_BASE,
} from '../lib/tremendous-products.js';
import {
  GIFT_CARDS, GIFT_CARD_IDS, GIFT_CARD_SET, OTHER_FEE_FREE_IDS, FEE_BEARING_IDS, FEE_BEARING_SET, CATALOG_SNAPSHOT,
} from '../lib/tremendous-catalog.js';
import {
  createTremendousClient, buildOrderPayload, classifyCreateResponse, parseOrder, externalIdForRequest,
} from '../lib/tremendous-client.js';
import { normalizeCountry, countryFromRequest, routeFor, supportedCountries } from '../lib/country-router.js';
import { resolveTremendousEnv, keyMatchesEnv, evaluateOpenGate, gateInputsFromEnv, GATE_CONFIG } from '../lib/tremendous-gate.js';
import { createMemoryStore } from './memory-store.mjs';

const NOW = Date.parse('2026-12-30T22:30:00+09:00');      // 2026-12-30 13:30 UTC
const DAY = '2026-12-30';
const MONTH = '2026-12';
const OLD = NOW - 60 * 86400000;

function mockRes() {
  return {
    code: 0, body: null, headers: {}, ended: false,
    status(c) { this.code = c; return this; },
    json(b) { this.body = b; return this; },
    end() { this.ended = true; return this; },
    setHeader(k, v) { this.headers[String(k).toLowerCase()] = v; },
  };
}
function mockReq(body, { token, country, origin } = {}) {
  const headers = {};
  if (token) headers.authorization = 'Bearer ' + token;
  if (country) headers['x-vercel-ip-country'] = country;
  if (origin) headers.origin = origin;
  return { method: 'POST', headers, body };
}
async function call(handler, body, opts) {
  const res = mockRes();
  await handler(mockReq(body, opts), res);
  return res;
}

/* Tremendous 주문 JSON 모형(샌드박스 실응답 2026-12-30 모양 그대로) */
function makeOrder(payload, { id = 'ORD12345678', rewardId = 'REW12345678', link = 'https://testflight.tremendous.com/rewards/payout/test-link-abc', fees = 0, status = 'EXECUTED' } = {}) {
  return {
    id, external_id: payload.external_id, campaign_id: null, created_at: '2026-12-30T13:00:23.431Z', channel: 'API', status,
    payment: { subtotal: payload.reward.value.denomination, total: payload.reward.value.denomination + fees, fees, discount: 0.0, currency_code: payload.reward.value.currency_code },
    rewards: [{
      id: rewardId, order_id: id, created_at: '2026-12-30T13:00:23.537Z', expires_at: '2028-01-01T09:59:59.999Z',
      value: { denomination: payload.reward.value.denomination, currency_code: payload.reward.value.currency_code },
      delivery: { method: 'LINK', status: 'SUCCEEDED', ...(link ? { link } : {}) },
      recipient: { email: '', name: payload.reward.recipient.name, phone: '' },
    }],
  };
}

function createFakeClient(opts = {}) {
  const calls = [];
  return {
    calls,
    createCalls: () => calls.filter((c) => c[0] === 'create'),
    async getFundingSources() {
      calls.push(['funding']);
      if (opts.funding) return opts.funding;
      return { status: 200, ok: true, json: { funding_sources: [{ method: 'balance', id: 'TX5BM6RVRBSK', status: 'active', usage_permissions: ['api_orders', 'dashboard_orders'], meta: { available_amount: opts.available === undefined ? 100 : opts.available, currency_code: 'USD' } }] } };
    },
    async createLinkOrder(payload) {
      calls.push(['create', payload]);
      if (opts.create) return opts.create(payload, calls);
      return { status: 200, ok: true, json: { order: makeOrder(payload) } };
    },
    async getOrderByExternalId(externalId) {
      calls.push(['lookup', externalId]);
      if (opts.lookup) return opts.lookup(externalId, calls);
      return { status: 200, ok: true, json: { orders: [], total_count: 0 } };
    },
  };
}

const PASSING_ADMOB = { revenueUsd7d: 10, impressions7d: 2000, pointsIssued7d: 100 };   // eCPM $5 · $10

function productionDeps(store, client, overrides = {}) {
  return {
    verifyToken: async (t) => ({ uid: t.replace(/^tok-/, ''), signInProvider: 'google.com' }),
    store, client,
    env: 'production', apiKey: 'PROD_test_key_for_unit', enabled: true, gateInputs: PASSING_ADMOB,
    skipConfigCheck: true, allowBodyCountry: true, now: () => NOW,
    ...overrides,
  };
}

/* ════════════════════════════════════════════════════════════════════════════
   ① 숫자·상품표·카탈로그 스냅샷
   ════════════════════════════════════════════════════════════════════════════ */

test('상품 8종 — 모든 Tremendous 상품 ID 가 수수료 0% 기프트카드(merchant_card)이고 그 나라·통화·금액을 지원한다', () => {
  assert.equal(OFFERS.length, 8);
  assert.deepEqual(supportedCountries(), ['AU', 'CA', 'DE', 'FR', 'GB', 'JP', 'SG', 'US']);
  for (const o of OFFERS) {
    assert.ok(Number.isInteger(o.points) && o.points > 0, o.id);
    assert.ok(o.products.length >= 3, o.id);
    for (const id of o.products) {
      assert.ok(GIFT_CARD_SET.has(id), `${o.id}: ${id} 는 수수료 0% 기프트카드가 아니다`);
      assert.ok(!FEE_BEARING_SET.has(id), `${o.id}: ${id} 는 수수료 상품`);
      assert.ok(!OTHER_FEE_FREE_IDS.includes(id), `${o.id}: ${id} 는 기부·Visa`);
      const p = GIFT_CARDS[id];
      assert.ok(p.currencies.includes(o.currency), `${o.id}: ${id} 통화 불일치`);
      assert.ok(p.countries.includes(o.country), `${o.id}: ${id} 국가 불일치`);
      assert.ok(p.skus.some(([min, max]) => min <= o.denomination && o.denomination <= max), `${o.id}: ${id} 금액 ${o.denomination} 미지원`);
    }
    assert.equal(offerBrandNames(o).length, o.products.length);
  }
});

test('카탈로그 스냅샷 — ALL_FEE_FREE 805개 중 기프트카드 753개만 허용, PayPal·월렛·Visa·기부는 빠져 있다', () => {
  assert.equal(CATALOG_SNAPSHOT.feeFreeCount, 805);
  assert.equal(GIFT_CARD_IDS.length, 753);
  assert.equal(OTHER_FEE_FREE_IDS.length, 52);                       // 기부 50 + Visa 2
  assert.ok(FEE_BEARING_SET.has('KV934TZ93NQM'));                    // PayPal USA
  assert.ok(FEE_BEARING_SET.has('TKIHHHAJU20C'));                    // Venmo
  assert.ok(FEE_BEARING_SET.has('C9HQ7AHCVBAE'));                    // Naver Pay
  assert.ok(FEE_BEARING_SET.has('ET0ZVETV5ILN'));                    // Bank Transfer
  for (const id of ['Q24BD9EZ332JT', 'A2J05SWPI2QG']) assert.ok(OTHER_FEE_FREE_IDS.includes(id));  // Visa 선불
  for (const id of FEE_BEARING_IDS) assert.ok(!GIFT_CARD_SET.has(id));
  assert.ok(GIFT_CARD_SET.has('OKMHM2X2OHYV'));                      // Amazon.com
  assert.ok(GIFT_CARD_SET.has('H0XIP5LE85LJ'));                      // Grab eGift SG
});

test('가격표 — 환율 여유 6% 를 얹어 P 를 정하고, 1P 원가는 국내 aicon(0.94~0.99원) 안쪽이다', () => {
  for (const o of OFFERS) {
    const expected = Math.ceil((o.denomination * FX_KRW_PER_UNIT[o.currency] * (1 + GLOBAL_EXCHANGE.fxBufferRate)) / 100) * 100;
    assert.equal(o.points, expected, o.id);
    const cpp = costKrwPerPoint(o);
    assert.ok(cpp >= 0.92 && cpp <= 0.9412, `${o.id} 원가/P ${cpp}`);
    assert.ok(breakEvenRate(o) > FX_KRW_PER_UNIT[o.currency] * 1.05, `${o.id} 손익분기 환율 여유`);
    assert.ok(Math.abs(costKrw(o) - o.denomination * FX_KRW_PER_UNIT[o.currency]) < 0.02);
  }
  assert.equal(MIN_POINTS, 3300);
  assert.equal(findOffer('us-5').points, 7100);
  assert.equal(findOffer('gb-5').points, 9100);
  assert.equal(findOffer('de-5').points, 7600);
  assert.equal(findOffer('fr-5').points, 7600);
  assert.equal(findOffer('sg-3').points, 3300);
  assert.equal(findOffer('jp-500').points, 4400);
  assert.equal(findOffer('au-5').points, 4600);
  assert.equal(findOffer('ca-5').points, 5000);
  assert.ok(worstKrwPerPoint() <= 0.9415);
  // 환율·상수 고정 확인(바뀌면 이 점검이 깨져서 다시 보게 한다)
  assert.equal(USD_KRW, 1331.34);
  assert.equal(GLOBAL_EXCHANGE.fundingFeeRate, 0);
  assert.equal(GLOBAL_EXCHANGE.monthlyMaxPoints, 10000);
  assert.equal(GLOBAL_EXCHANGE.dailyMax, 1);
  assert.equal(GLOBAL_EXCHANGE.monthlyMax, 1);
  assert.equal(GLOBAL_EXCHANGE.minAccountAgeDays, 14);
});

test('publicOffer 는 원가·Tremendous 상품 ID·요청 본문을 내보내지 않는다', () => {
  const p = publicOffer(findOffer('us-5'));
  assert.deepEqual(Object.keys(p).sort(), ['brands', 'country', 'countryName', 'currency', 'denomination', 'id', 'label', 'points']);
  const raw = JSON.stringify(p);
  assert.ok(!raw.includes('OKMHM2X2OHYV'));
  assert.ok(!raw.includes('cost'));
  assert.ok(raw.includes('Amazon.com'));
});

/* ════════════════════════════════════════════════════════════════════════════
   ② 환경·키·게이트
   ════════════════════════════════════════════════════════════════════════════ */

test('env 기본값은 샌드박스 — 정확히 production 일 때만 실서버', () => {
  assert.equal(resolveTremendousEnv(undefined), 'sandbox');
  assert.equal(resolveTremendousEnv(''), 'sandbox');
  assert.equal(resolveTremendousEnv('sandbox'), 'sandbox');
  assert.equal(resolveTremendousEnv('PROD'), 'sandbox');
  assert.equal(resolveTremendousEnv('production '), 'production');
  assert.equal(TREMENDOUS_BASE.sandbox, 'https://testflight.tremendous.com/api/v2');
  assert.equal(TREMENDOUS_BASE.production, 'https://api.tremendous.com/api/v2');
});

test('키 접두사가 환경과 맞아야 한다 — 샌드박스 TEST_, 실서버 PROD_', () => {
  assert.equal(keyMatchesEnv('TEST_abc', 'sandbox'), true);
  assert.equal(keyMatchesEnv('PROD_abc', 'production'), true);
  assert.equal(keyMatchesEnv('PROD_abc', 'sandbox'), false);
  assert.equal(keyMatchesEnv('TEST_abc', 'production'), false);
  assert.equal(keyMatchesEnv('', 'sandbox'), false);
});

test('오픈 게이트 — 지금(AdMob 0원) 상태와 샌드박스에서는 반드시 닫혀 있다', () => {
  const base = { env: 'production', apiKey: 'PROD_k', enabled: true, admob: PASSING_ADMOB };
  assert.equal(evaluateOpenGate(base).open, true);
  // 샌드박스(TEST_ 키)
  const sb = evaluateOpenGate({ ...base, env: undefined, apiKey: 'TEST_k' });
  assert.equal(sb.open, false);
  assert.ok(sb.reasons.includes('ENV_NOT_PRODUCTION'));
  // 샌드박스에 실서버 키(PROD_)를 넣은 경우
  const sbProdKey = evaluateOpenGate({ ...base, env: 'sandbox', apiKey: 'PROD_k' });
  assert.equal(sbProdKey.open, false);
  assert.ok(sbProdKey.reasons.includes('KEY_ENV_MISMATCH'));
  // AdMob 0원(2026-12-30 현재)
  const zero = evaluateOpenGate({ ...base, admob: { revenueUsd7d: 0, impressions7d: 0, pointsIssued7d: 0 } });
  assert.equal(zero.open, false);
  assert.ok(zero.reasons.includes('ADMOB_NO_REVENUE'));
  // 실측값 없음
  const missing = evaluateOpenGate({ ...base, admob: {} });
  assert.equal(missing.open, false);
  assert.ok(missing.reasons.includes('ADMOB_DATA_MISSING'));
  // 스위치 꺼짐
  const off = evaluateOpenGate({ ...base, enabled: false });
  assert.equal(off.open, false);
  assert.ok(off.reasons.includes('SWITCH_OFF'));
  // 수익이 너무 작음
  const small = evaluateOpenGate({ ...base, admob: { revenueUsd7d: 3, impressions7d: 500, pointsIssued7d: 10 } });
  assert.ok(small.reasons.includes('ADMOB_REVENUE_TOO_SMALL'));
  // eCPM 太低
  const low = evaluateOpenGate({ ...base, admob: { revenueUsd7d: 10, impressions7d: 10000, pointsIssued7d: 10 } });
  assert.ok(low.reasons.includes('ADMOB_ECPM_TOO_LOW'));
  // 광고 1회 수익 < 2P 원가×1.2 (2027-01-01 흑자 단가) — 필요한 eCPM 은 약 $1.70
  const m = evaluateOpenGate(base).metrics;
  assert.ok(m.requiredEcpmUsd > 1.65 && m.requiredEcpmUsd < 1.75, String(m.requiredEcpmUsd));
  assert.equal(m.ecpmUsd, 5);
  assert.ok(Math.abs(m.costPerPointKrw - 0.9458) < 0.001, String(m.costPerPointKrw));
  // 7일 지급 포인트 원가를 수익이 못 덮음
  const lowCoverage = evaluateOpenGate({ ...base, admob: { revenueUsd7d: 10, impressions7d: 2000, pointsIssued7d: 20000 } });
  assert.equal(lowCoverage.open, false);
  assert.ok(lowCoverage.reasons.includes('COVERAGE_TOO_LOW'));
  // 신용카드 충전(3%)으로 바꾸면 닫힘
  const fee = evaluateOpenGate({ ...base, fundingFeeRate: 0.03 });
  assert.equal(fee.open, false);
  assert.ok(fee.reasons.includes('FUNDING_FEE_NOT_FREE'));
  assert.equal(GATE_CONFIG.pointsPerAdImpression, 2, '2027-01-01 흑자 단가: 광고 1회 지급 2P');
  assert.equal(GATE_CONFIG.marginRatio, 1.2);
});

test('gateInputsFromEnv — 환경변수가 없으면 null(게이트 닫힘)', () => {
  const empty = gateInputsFromEnv({});
  assert.equal(empty.enabled, false);
  assert.deepEqual(empty.admob, { revenueUsd7d: null, impressions7d: null, pointsIssued7d: null });
  const set = gateInputsFromEnv({ GLOBAL_EXCHANGE_ENABLED: '1', ADMOB_REVENUE_USD_7D: '12.5', ADMOB_IMPRESSIONS_7D: '3000', POINTS_ISSUED_7D: '500' });
  assert.equal(set.enabled, true);
  assert.equal(set.admob.revenueUsd7d, 12.5);
  assert.equal(set.admob.impressions7d, 3000);
  assert.equal(set.admob.pointsIssued7d, 500);
});

/* ════════════════════════════════════════════════════════════════════════════
   ③ 나라 라우팅
   ════════════════════════════════════════════════════════════════════════════ */

test('나라 정규화·요청 헤더 우선·라우팅', () => {
  assert.equal(normalizeCountry('uk'), 'GB');
  assert.equal(normalizeCountry(' United States '), 'US');
  assert.equal(normalizeCountry('kor'), null);
  assert.equal(normalizeCountry(''), null);
  assert.equal(countryFromRequest({ headers: { 'x-vercel-ip-country': 'fr' } }, { country: 'US' }), 'FR');
  assert.equal(countryFromRequest({ headers: {} }, { country: 'US' }), null);
  assert.equal(countryFromRequest({ headers: {} }, { country: 'US' }, { allowBodyCountry: true }), 'US');
  assert.equal(routeFor('KR').route, 'domestic');
  assert.equal(routeFor('KR').offers.length, 0);
  assert.equal(routeFor('US').route, 'tremendous');
  assert.deepEqual(routeFor('US').offers.map((o) => o.id), ['us-5']);
  assert.deepEqual(routeFor('DE').offers.map((o) => o.id), ['de-5']);
  assert.deepEqual(routeFor('FR').offers.map((o) => o.id), ['fr-5']);
  assert.equal(routeFor('XX').route, 'unsupported');
  assert.equal(routeFor(null).route, 'unknown');
});

/* ════════════════════════════════════════════════════════════════════════════
   ④ Tremendous 클라이언트 (fetch 가짜)
   ════════════════════════════════════════════════════════════════════════════ */

test('클라이언트 — 샌드박스 기본 주소, Bearer 헤더, LINK·BALANCE·external_id·products 본문', async () => {
  const captured = [];
  const fetchImpl = async (url, init) => { captured.push({ url, init }); return { ok: true, status: 200, json: async () => ({ order: makeOrder(JSON.parse(init.body)) }) }; };
  const client = createTremendousClient({ env: undefined, apiKey: 'TEST_abc', fetchImpl });
  assert.equal(client.baseUrl, 'https://testflight.tremendous.com/api/v2');
  const payload = buildOrderPayload({ externalId: externalIdForRequest('req-0001'), offer: findOffer('us-5') });
  const res = await client.createLinkOrder(payload);
  assert.equal(res.status, 200);
  assert.equal(captured[0].url, 'https://testflight.tremendous.com/api/v2/orders');
  assert.equal(captured[0].init.method, 'POST');
  assert.equal(captured[0].init.headers.Authorization, 'Bearer TEST_abc');
  const sent = JSON.parse(captured[0].init.body);
  assert.equal(sent.external_id, 'ppg-req-0001');
  assert.equal(sent.payment.funding_source_id, 'BALANCE');
  assert.equal(sent.reward.delivery.method, 'LINK');
  assert.equal(sent.reward.value.denomination, 5);
  assert.equal(sent.reward.value.currency_code, 'USD');
  assert.deepEqual(sent.reward.products, [...findOffer('us-5').products]);
  assert.equal(sent.reward.recipient.name, 'Puffstar member');
  assert.equal(sent.reward.language, 'en');
  // 실서버 주소
  const prod = createTremendousClient({ env: 'production', apiKey: 'PROD_abc', fetchImpl });
  assert.equal(prod.baseUrl, 'https://api.tremendous.com/api/v2');
});

test('클라이언트 — 키가 없거나 환경과 다르면 요청을 보내지 않는다', async () => {
  let called = 0;
  const fetchImpl = async () => { called++; return { ok: true, status: 200, json: async () => ({}) }; };
  const noKey = createTremendousClient({ env: undefined, apiKey: '', fetchImpl });
  const r1 = await noKey.ping();
  assert.equal(r1.code, 'NO_API_KEY');
  const mismatch = createTremendousClient({ env: 'sandbox', apiKey: 'PROD_abc', fetchImpl });
  const r2 = await mismatch.createLinkOrder(buildOrderPayload({ externalId: 'ppg-x1', offer: findOffer('us-5') }));
  assert.equal(r2.code, 'KEY_ENV_MISMATCH');
  const mismatch2 = createTremendousClient({ env: 'production', apiKey: 'TEST_abc', fetchImpl });
  const r3 = await mismatch2.createLinkOrder(buildOrderPayload({ externalId: 'ppg-x1', offer: findOffer('us-5') }));
  assert.equal(r3.code, 'KEY_ENV_MISMATCH');
  assert.equal(called, 0);
});

test('클라이언트 — 수수료 상품(PayPal)·월렛·Visa·기부는 주문 요청 자체를 거절한다', () => {
  const client = createTremendousClient({ env: 'sandbox', apiKey: 'TEST_abc', fetchImpl: async () => { throw new Error('fetch 가 불려서는 안 된다'); } });
  const make = (products) => ({ external_id: 'ppg-x1', payment: { funding_source_id: 'BALANCE' }, reward: { value: { denomination: 5, currency_code: 'USD' }, delivery: { method: 'LINK' }, recipient: { name: 'x' }, products, language: 'en' } });
  assert.throws(() => client.createLinkOrder(make(['KV934TZ93NQM'])), (e) => e.code === 'FEE_PRODUCT_BLOCKED');     // PayPal
  assert.throws(() => client.createLinkOrder(make(['TKIHHHAJU20C'])), (e) => e.code === 'FEE_PRODUCT_BLOCKED');     // Venmo
  assert.throws(() => client.createLinkOrder(make(['C9HQ7AHCVBAE'])), (e) => e.code === 'FEE_PRODUCT_BLOCKED');     // Naver Pay
  assert.throws(() => client.createLinkOrder(make(['ET0ZVETV5ILN'])), (e) => e.code === 'FEE_PRODUCT_BLOCKED');     // Bank Transfer
  assert.throws(() => client.createLinkOrder(make(['Q24BD9EZ332JT'])), (e) => e.code === 'PRODUCT_NOT_ALLOWED');     // Virtual Visa(수수료 0%지만 기프트카드 아님)
  assert.throws(() => client.createLinkOrder(make(['OUSQELYW2TVK'])), (e) => e.code === 'PRODUCT_NOT_ALLOWED');      // 자선기부
  assert.throws(() => client.createLinkOrder(make(['OKMHM2X2OHYV', 'KV934TZ93NQM'])), (e) => e.code === 'FEE_PRODUCT_BLOCKED'); // 섞어도 거절
  assert.throws(() => client.createLinkOrder(make([])), (e) => e.code === 'BAD_PRODUCTS');
  assert.throws(() => client.createLinkOrder({ ...make(['OKMHM2X2OHYV']), external_id: '' }), (e) => e.code === 'BAD_EXTERNAL_ID');
  assert.throws(() => client.createLinkOrder({ ...make(['OKMHM2X2OHYV']), reward: { ...make(['OKMHM2X2OHYV']).reward, delivery: { method: 'EMAIL' } } }), (e) => e.code === 'BAD_DELIVERY');
  assert.equal(externalIdForRequest(''), null);
  assert.equal(externalIdForRequest('a b/c'), 'ppg-abc');
});

test('클라이언트 — 응답 분류(200/201/409/402/500)와 주문 필드 읽기', () => {
  const order = makeOrder({ external_id: 'ppg-1', reward: { value: { denomination: 5, currency_code: 'USD' }, recipient: { name: 'x' } } }, { fees: 0.25 });
  assert.equal(classifyCreateResponse({ status: 200, ok: true, json: { order } }), 'created');
  assert.equal(classifyCreateResponse({ status: 201, ok: true, json: { order } }), 'existing');
  assert.equal(classifyCreateResponse({ status: 409, ok: false, json: { errors: { message: 'conflict' } } }), 'conflict');
  assert.equal(classifyCreateResponse({ status: 402, ok: false, json: {} }), 'rejected');
  assert.equal(classifyCreateResponse({ status: 422, ok: false, json: {} }), 'rejected');
  assert.equal(classifyCreateResponse({ status: 500, ok: false, json: {} }), 'ambiguous');
  assert.equal(classifyCreateResponse({ status: 0, ok: false, network: true }), 'ambiguous');
  assert.equal(classifyCreateResponse(null), 'ambiguous');
  const p = parseOrder(order);
  assert.equal(p.tremendousOrderId, 'ORD12345678');
  assert.equal(p.rewardId, 'REW12345678');
  assert.equal(p.status, 'EXECUTED');
  assert.equal(p.link, 'https://testflight.tremendous.com/rewards/payout/test-link-abc');
  assert.equal(p.expiresAt, '2028-01-01T09:59:59.999Z');
  assert.equal(p.payment.fees, 0.25);
  assert.equal(p.payment.total, 5.25);
  assert.equal(p.denomination, 5);
  assert.equal(p.currency, 'USD');
  // 조회 응답처럼 링크가 없는 주문
  const noLink = parseOrder(makeOrder({ external_id: 'ppg-1', reward: { value: { denomination: 5, currency_code: 'USD' }, recipient: { name: 'x' } } }, { link: '' }));
  assert.equal(noLink.link, '');
});

/* ════════════════════════════════════════════════════════════════════════════
   ⑤ 서버 핸들러
   ════════════════════════════════════════════════════════════════════════════ */

test('API 키가 없으면 configured:false 안전 응답, 교환은 503 NOT_CONFIGURED — Tremendous 를 부르지 않는다', async () => {
  const store = createMemoryStore({ users: { u1: { point: 10000, createdAt: OLD } } });
  const client = createFakeClient();
  const handler = createTremendousExchangeHandler({ verifyToken: async () => ({ uid: 'u1', signInProvider: 'google.com' }), store, client, env: undefined, apiKey: '', skipConfigCheck: true, allowBodyCountry: true, now: () => NOW });
  const cat = await call(handler, { action: 'catalog' }, { token: 'tok-u1', country: 'US' });
  assert.equal(cat.code, 200);
  assert.equal(cat.body.configured, false);
  assert.equal(cat.body.open, false);
  assert.equal(cat.body.sandbox, true);
  assert.ok(cat.body.gate.reasons.includes('ENV_NOT_PRODUCTION'));
  assert.ok(cat.body.gate.reasons.includes('NO_API_KEY'));
  assert.deepEqual(cat.body.offers.map((o) => o.id), ['us-5']);
  assert.equal(cat.body.offers[0].points, 7100);

  const r = await call(handler, { action: 'redeem', offerId: 'us-5', requestId: 'req-no-key' }, { token: 'tok-u1', country: 'US' });
  assert.equal(r.code, 503);
  assert.equal(r.body.code, 'NOT_CONFIGURED');
  assert.equal(store.users.get('u1').point, 10000);
  assert.equal(client.calls.length, 0);
});

test('실서버에 샌드박스 키(TEST_)를 넣으면 configured:false · KEY_ENV_MISMATCH — 실서버로 나가지 않는다', async () => {
  const store = createMemoryStore({ users: { u1: { point: 10000, createdAt: OLD } } });
  const client = createFakeClient();
  const handler = createTremendousExchangeHandler(productionDeps(store, client, { apiKey: 'TEST_abc' }));
  const cat = await call(handler, { action: 'catalog' }, { token: 'tok-u1', country: 'US' });
  assert.equal(cat.body.configured, false);
  assert.equal(cat.body.keyMismatch, true);
  assert.equal(cat.body.open, false);
  const r = await call(handler, { action: 'redeem', offerId: 'us-5', requestId: 'req-mismatch' }, { token: 'tok-u1', country: 'US' });
  assert.equal(r.code, 503);
  assert.equal(r.body.code, 'KEY_ENV_MISMATCH');
  assert.equal(client.calls.length, 0);
  assert.equal(store.users.get('u1').point, 10000);
});

test('국내(KR) 사용자는 route:domestic · offers 빈 목록, 교환은 409 USE_DOMESTIC', async () => {
  const store = createMemoryStore({ users: { u1: { point: 10000, createdAt: OLD } } });
  const client = createFakeClient();
  const handler = createTremendousExchangeHandler(productionDeps(store, client));
  const cat = await call(handler, { action: 'catalog' }, { token: 'tok-u1', country: 'KR' });
  assert.equal(cat.body.route, 'domestic');
  assert.equal(cat.body.provider, 'aicon');
  assert.deepEqual(cat.body.offers, []);
  assert.equal(cat.body.open, false);
  const r = await call(handler, { action: 'redeem', offerId: 'us-5', requestId: 'req-kr' }, { token: 'tok-u1', country: 'KR' });
  assert.equal(r.code, 409);
  assert.equal(r.body.code, 'USE_DOMESTIC');
  assert.equal(store.users.get('u1').point, 10000);
});

test('나라가 상품과 안 맞으면 400 OFFER_NOT_AVAILABLE (미국에서 영국 상품 등)', async () => {
  const store = createMemoryStore({ users: { u1: { point: 20000, createdAt: OLD } } });
  const client = createFakeClient();
  const handler = createTremendousExchangeHandler(productionDeps(store, client));
  const r = await call(handler, { action: 'redeem', offerId: 'gb-5', requestId: 'req-wrong-country' }, { token: 'tok-u1', country: 'US' });
  assert.equal(r.code, 400);
  assert.equal(r.body.code, 'OFFER_NOT_AVAILABLE');
  const r2 = await call(handler, { action: 'redeem', offerId: 'us-5', requestId: 'req-unsup' }, { token: 'tok-u1', country: 'XX' });
  assert.equal(r2.code, 400);
  assert.equal(store.users.get('u1').point, 20000);
});

test('게이트가 닫혀 있으면(AdMob 0원) 실서버 교환은 503 GATE_CLOSED — 포인트를 건드리지 않는다', async () => {
  const store = createMemoryStore({ users: { u1: { point: 10000, createdAt: OLD } } });
  const client = createFakeClient();
  const handler = createTremendousExchangeHandler(productionDeps(store, client, { gateInputs: { revenueUsd7d: 0, impressions7d: 0, pointsIssued7d: 0 } }));
  const r = await call(handler, { action: 'redeem', offerId: 'us-5', requestId: 'req-gate' }, { token: 'tok-u1', country: 'US' });
  assert.equal(r.code, 503);
  assert.equal(r.body.code, 'GATE_CLOSED');
  assert.ok(r.body.reasons.includes('ADMOB_NO_REVENUE'));
  assert.equal(store.users.get('u1').point, 10000);
  assert.equal(client.calls.length, 0);
});

test('샌드박스 — 허용 목록 밖 uid 는 403 SANDBOX_NOT_ALLOWED, 허용된 uid 는 시험 교환(testMode:true)', async () => {
  const store = createMemoryStore({ users: { u1: { point: 10000, createdAt: OLD }, u2: { point: 10000, createdAt: OLD } } });
  const client = createFakeClient();
  const handler = createTremendousExchangeHandler({
    verifyToken: async (t) => ({ uid: t.replace(/^tok-/, ''), signInProvider: 'google.com' }),
    store, client, env: undefined, apiKey: 'TEST_abc', sandboxAllowlist: 'u1', skipConfigCheck: true, allowBodyCountry: true, now: () => NOW,
  });
  const r1 = await call(handler, { action: 'redeem', offerId: 'us-5', requestId: 'req-sb-u2' }, { token: 'tok-u2', country: 'US' });
  assert.equal(r1.code, 403);
  assert.equal(r1.body.code, 'SANDBOX_NOT_ALLOWED');
  assert.equal(store.users.get('u2').point, 10000);

  const cat = await call(handler, { action: 'catalog' }, { token: 'tok-u1', country: 'US' });
  assert.equal(cat.body.sandboxAllowed, true);
  assert.equal(cat.body.open, false);                 // 샌드박스는 '열림'이 아니다 — 시험만
  assert.equal(cat.body.configured, true);

  const r2 = await call(handler, { action: 'redeem', offerId: 'us-5', requestId: 'req-sb-u1' }, { token: 'tok-u1', country: 'US' });
  assert.equal(r2.code, 200);
  assert.equal(r2.body.ok, true);
  assert.equal(r2.body.testMode, true);
  assert.equal(r2.body.exchange.status, 'issued');
  assert.ok(r2.body.exchange.link.startsWith('https://testflight.tremendous.com/rewards/payout/'));
  assert.equal(store.users.get('u1').point, 2900);
  assert.equal(client.createCalls().length, 1);
  assert.equal(client.createCalls()[0][1].external_id, 'ppg-req-sb-u1');
});

test('익명 계정·신원 미확인 계정은 해외 교환 불가(403 ACCOUNT_REQUIRES_SIGNIN / ACCOUNT_UNVERIFIED)', async () => {
  const store = createMemoryStore({ users: { u1: { point: 10000, createdAt: OLD }, u2: { point: 10000, createdAt: OLD } } });
  const client = createFakeClient();
  const h1 = createTremendousExchangeHandler(productionDeps(store, client, { verifyToken: async () => ({ uid: 'u1', signInProvider: 'anonymous' }) }));
  const r1 = await call(h1, { action: 'redeem', offerId: 'us-5', requestId: 'req-anon' }, { token: 'tok-u1', country: 'US' });
  assert.equal(r1.code, 403);
  assert.equal(r1.body.code, 'ACCOUNT_REQUIRES_SIGNIN');
  const h2 = createTremendousExchangeHandler(productionDeps(store, client, { verifyToken: async () => ({ uid: 'u2' }) }));
  const r2 = await call(h2, { action: 'redeem', offerId: 'us-5', requestId: 'req-unknown-provider' }, { token: 'tok-u2', country: 'US' });
  assert.equal(r2.code, 403);
  assert.equal(r2.body.code, 'ACCOUNT_UNVERIFIED');
  assert.equal(store.users.get('u1').point, 10000);
  assert.equal(client.createCalls().length, 0);
});

test('가입 14일 미만 계정은 403 ACCOUNT_TOO_NEW — 포인트를 건드리지 않는다', async () => {
  const store = createMemoryStore({ users: { u1: { point: 10000, createdAt: NOW - 5 * 86400000 } } });
  const client = createFakeClient();
  const handler = createTremendousExchangeHandler(productionDeps(store, client));
  const r = await call(handler, { action: 'redeem', offerId: 'us-5', requestId: 'req-new' }, { token: 'tok-u1', country: 'US' });
  assert.equal(r.code, 403);
  assert.equal(r.body.code, 'ACCOUNT_TOO_NEW');
  assert.equal(store.users.get('u1').point, 10000);
  assert.equal(client.createCalls().length, 0);
});

test('포인트 부족 → 409 INSUFFICIENT_POINTS', async () => {
  const store = createMemoryStore({ users: { u1: { point: 1000, createdAt: OLD } } });
  const client = createFakeClient();
  const handler = createTremendousExchangeHandler(productionDeps(store, client));
  const r = await call(handler, { action: 'redeem', offerId: 'us-5', requestId: 'req-poor' }, { token: 'tok-u1', country: 'US' });
  assert.equal(r.code, 409);
  assert.equal(r.body.code, 'INSUFFICIENT_POINTS');
  assert.equal(r.body.balance, 1000);
  assert.equal(client.createCalls().length, 0);
});

test('성공 — 포인트 차감 · 원장 · 한도 카운터 · 링크 반환', async () => {
  const store = createMemoryStore({ users: { u1: { point: 10000, createdAt: OLD } } });
  const client = createFakeClient();
  const handler = createTremendousExchangeHandler(productionDeps(store, client));

  const r = await call(handler, { action: 'redeem', offerId: 'us-5', requestId: 'req-ok-1' }, { token: 'tok-u1', country: 'US' });
  assert.equal(r.code, 200);
  assert.equal(r.body.ok, true);
  assert.equal(r.body.already, false);
  assert.equal(r.body.exchange.status, 'issued');
  assert.equal(r.body.exchange.offerId, 'us-5');
  assert.equal(r.body.exchange.points, 7100);
  assert.equal(r.body.exchange.link, 'https://testflight.tremendous.com/rewards/payout/test-link-abc');
  assert.equal(r.body.exchange.expiresAt, '2028-01-01T09:59:59.999Z');
  assert.equal(r.body.exchange.orderId, 'ppg-req-ok-1');
  // 원가·상품 ID·요청 본문이 응답에 새지 않는다
  const raw = JSON.stringify(r.body);
  assert.ok(!raw.includes('OKMHM2X2OHYV'));
  assert.ok(!raw.includes('payload'));
  assert.ok(!raw.includes('feesUsd'));
  // 저장 상태
  assert.equal(store.users.get('u1').point, 2900);
  assert.equal(store.counters.get('u1').dayCount, 1);
  assert.equal(store.counters.get('u1').monthCount, 1);
  assert.equal(store.counters.get('u1').monthPoints, 7100);
  assert.equal(store.ledger.length, 1);
  assert.deepEqual({ ...store.ledger[0], orderId: undefined }, { uid: 'u1', amount: -7100, source: 'global_gift_exchange', orderId: undefined });
  assert.equal(store.exchanges[0].status, 'issued');
  assert.equal(store.exchanges[0].tremendousOrderId, 'ORD12345678');
  assert.equal(store.exchanges[0].rewardId, 'REW12345678');

  // 카탈로그에 내역·사용량·잔액이 보인다
  const cat = await call(handler, { action: 'catalog' }, { token: 'tok-u1', country: 'US' });
  assert.equal(cat.body.balance, 2900);
  assert.equal(cat.body.usage.monthCount, 1);
  assert.equal(cat.body.usage.monthPoints, 7100);
  assert.equal(cat.body.history.length, 1);
  assert.equal(cat.body.history[0].link, 'https://testflight.tremendous.com/rewards/payout/test-link-abc');
});

test('멱등 — 같은 requestId 를 두 번 보내도 한 번만 차감·주문', async () => {
  const store = createMemoryStore({ users: { u1: { point: 10000, createdAt: OLD } } });
  const client = createFakeClient();
  const handler = createTremendousExchangeHandler(productionDeps(store, client));
  const r1 = await call(handler, { action: 'redeem', offerId: 'us-5', requestId: 'req-idem' }, { token: 'tok-u1', country: 'US' });
  const r2 = await call(handler, { action: 'redeem', offerId: 'us-5', requestId: 'req-idem' }, { token: 'tok-u1', country: 'US' });
  assert.equal(r1.code, 200);
  assert.equal(r2.code, 200);
  assert.equal(r2.body.already, true);
  assert.equal(r2.body.exchange.orderId, r1.body.exchange.orderId);
  assert.equal(r2.body.exchange.link, r1.body.exchange.link);
  assert.equal(store.users.get('u1').point, 2900);
  assert.equal(store.ledger.length, 1);
  assert.equal(client.createCalls().length, 1);
  assert.equal(store.exchanges.length, 1);
});

test('한도 — 하루 1건 → 다음 날엔 한 달 1건에 막힌다', async () => {
  let nowMs = NOW;
  const store = createMemoryStore({ users: { u1: { point: 20000, createdAt: OLD } } });
  const client = createFakeClient();
  const handler = createTremendousExchangeHandler(productionDeps(store, client, { now: () => nowMs }));
  const r1 = await call(handler, { action: 'redeem', offerId: 'us-5', requestId: 'req-limit-1' }, { token: 'tok-u1', country: 'US' });
  assert.equal(r1.code, 200);
  const r2 = await call(handler, { action: 'redeem', offerId: 'us-5', requestId: 'req-limit-2' }, { token: 'tok-u1', country: 'US' });
  assert.equal(r2.code, 409);
  assert.equal(r2.body.code, 'LIMIT_DAILY');
  nowMs = NOW + 86400000;   // 다음 날
  const r3 = await call(handler, { action: 'redeem', offerId: 'us-5', requestId: 'req-limit-3' }, { token: 'tok-u1', country: 'US' });
  assert.equal(r3.code, 409);
  assert.equal(r3.body.code, 'LIMIT_MONTHLY_COUNT');
  assert.equal(store.users.get('u1').point, 12900);   // 한 번만 차감
  assert.equal(client.createCalls().length, 1);
});

test('월 10,000P 한도는 국내 aicon 사용분과 합산한다', async () => {
  const store = createMemoryStore({
    users: { u1: { point: 20000, createdAt: OLD } },
    domestic: { u1: { month: MONTH, monthPoints: 5000 } },   // 국내 aicon 에서 이미 5,000P 사용
  });
  const client = createFakeClient();
  const handler = createTremendousExchangeHandler(productionDeps(store, client));
  // US $5 = 7,100P → 5,000 + 7,100 = 12,100 > 10,000 → 막힘
  const r1 = await call(handler, { action: 'redeem', offerId: 'us-5', requestId: 'req-comb-1' }, { token: 'tok-u1', country: 'US' });
  assert.equal(r1.code, 409);
  assert.equal(r1.body.code, 'LIMIT_MONTHLY_POINTS');
  assert.equal(r1.body.remaining, 5000);
  assert.equal(store.users.get('u1').point, 20000);
  // SG S$3 = 3,300P → 5,000 + 3,300 = 8,300 ≤ 10,000 → 가능
  const r2 = await call(handler, { action: 'redeem', offerId: 'sg-3', requestId: 'req-comb-2' }, { token: 'tok-u1', country: 'SG' });
  assert.equal(r2.code, 200);
  assert.equal(store.users.get('u1').point, 16700);
  // 카탈로그 usage 에 합산이 보인다
  const cat = await call(handler, { action: 'catalog' }, { token: 'tok-u1', country: 'SG' });
  assert.equal(cat.body.usage.monthPoints, 3300);
  assert.equal(cat.body.usage.domesticMonthPoints, 5000);
  assert.equal(cat.body.usage.combinedMonthPoints, 8300);
});

test('잔액(funding) 부족·확인 불가는 503, 주문하지 않는다', async () => {
  const store = createMemoryStore({ users: { u1: { point: 10000, createdAt: OLD } } });
  const low = createFakeClient({ available: 3 });
  const h1 = createTremendousExchangeHandler(productionDeps(store, low));
  const r1 = await call(h1, { action: 'redeem', offerId: 'us-5', requestId: 'req-fund-low' }, { token: 'tok-u1', country: 'US' });
  assert.equal(r1.code, 503);
  assert.equal(r1.body.code, 'FUNDING_LOW');
  assert.equal(store.users.get('u1').point, 10000);
  assert.equal(low.createCalls().length, 0);

  const unknown = createFakeClient({ funding: { status: 500, ok: false, json: null } });
  const h2 = createTremendousExchangeHandler(productionDeps(store, unknown));
  const r2 = await call(h2, { action: 'redeem', offerId: 'us-5', requestId: 'req-fund-unknown' }, { token: 'tok-u1', country: 'US' });
  assert.equal(r2.code, 503);
  assert.equal(r2.body.code, 'FUNDING_UNKNOWN');
  assert.equal(store.users.get('u1').point, 10000);

  // api_orders 권한이 없는 잔액도 거절
  const noPerm = createFakeClient({ funding: { status: 200, ok: true, json: { funding_sources: [{ method: 'balance', status: 'active', usage_permissions: [], meta: { available_amount: 100 } }] } } });
  const h3 = createTremendousExchangeHandler(productionDeps(store, noPerm));
  const r3 = await call(h3, { action: 'redeem', offerId: 'us-5', requestId: 'req-fund-perm' }, { token: 'tok-u1', country: 'US' });
  assert.equal(r3.code, 503);
  assert.equal(r3.body.code, 'FUNDING_UNKNOWN');
});

test('Tremendous 거절(402 잔액 부족) → 같은 트랜잭션에서 환불 · 한도 복구 · 원장 refund', async () => {
  const store = createMemoryStore({ users: { u1: { point: 10000, createdAt: OLD } } });
  const client = createFakeClient({ create: () => ({ status: 402, ok: false, json: { errors: { message: 'Not enough funds to carry out the request. Please topup your account' } } }) });
  const handler = createTremendousExchangeHandler(productionDeps(store, client));
  const r = await call(handler, { action: 'redeem', offerId: 'us-5', requestId: 'req-402' }, { token: 'tok-u1', country: 'US' });
  assert.equal(r.code, 502);
  assert.equal(r.body.code, 'ORDER_FAILED');
  assert.equal(r.body.refunded, true);
  assert.equal(store.users.get('u1').point, 10000);
  assert.equal(store.exchanges[0].status, 'failed');
  assert.equal(store.exchanges[0].errorCode, 'INSUFFICIENT_FUNDS');
  assert.equal(store.counters.get('u1').dayCount, 0);
  assert.equal(store.counters.get('u1').monthCount, 0);
  assert.equal(store.counters.get('u1').monthPoints, 0);
  assert.equal(store.ledger.length, 2);
  assert.equal(store.ledger[1].amount, 7100);
  assert.equal(store.ledger[1].source, 'global_gift_refund');

  // 같은 requestId 로 다시 보내면 이미 실패한 요청이라고 알려 준다(다시 차감하지 않음)
  const again = await call(handler, { action: 'redeem', offerId: 'us-5', requestId: 'req-402' }, { token: 'tok-u1', country: 'US' });
  assert.equal(again.code, 409);
  assert.equal(again.body.code, 'ALREADY_FAILED');
  assert.equal(store.users.get('u1').point, 10000);
});

test('422·429 거절도 환불된다', async () => {
  for (const status of [400, 422, 429]) {
    const store = createMemoryStore({ users: { u1: { point: 10000, createdAt: OLD } } });
    const client = createFakeClient({ create: () => ({ status, ok: false, json: { errors: { message: 'err' } } }) });
    const handler = createTremendousExchangeHandler(productionDeps(store, client));
    const r = await call(handler, { action: 'redeem', offerId: 'us-5', requestId: 'req-' + status }, { token: 'tok-u1', country: 'US' });
    assert.equal(r.code, 502, String(status));
    assert.equal(r.body.refunded, true);
    assert.equal(store.users.get('u1').point, 10000);
    assert.equal(store.exchanges[0].status, 'failed');
  }
});

test('5xx·네트워크 → 주문 조회에서 있으면 같은 본문 재전송(멱등 201)으로 링크를 받아 issued', async () => {
  const store = createMemoryStore({ users: { u1: { point: 10000, createdAt: OLD } } });
  let n = 0;
  const client = createFakeClient({
    create: (payload) => {
      n++;
      if (n === 1) return { status: 500, ok: false, json: { errors: { message: 'boom' } } };
      return { status: 201, ok: true, json: { order: makeOrder(payload, { link: 'https://testflight.tremendous.com/rewards/payout/second-link' }) } };
    },
    lookup: (externalId) => ({ status: 200, ok: true, json: { orders: [{ id: 'ORD12345678', external_id: externalId, status: 'EXECUTED', rewards: [{ id: 'REW12345678', delivery: { method: 'LINK', status: 'SUCCEEDED' } }] }], total_count: 1 } }),
  });
  const handler = createTremendousExchangeHandler(productionDeps(store, client));
  const r = await call(handler, { action: 'redeem', offerId: 'us-5', requestId: 'req-500' }, { token: 'tok-u1', country: 'US' });
  assert.equal(r.code, 200);
  assert.equal(r.body.ok, true);
  assert.equal(r.body.exchange.status, 'issued');
  assert.equal(r.body.exchange.link, 'https://testflight.tremendous.com/rewards/payout/second-link');
  assert.equal(store.users.get('u1').point, 2900);
  assert.equal(client.createCalls().length, 2);
  // 두 번 보낸 본문이 완전히 같다(멱등)
  assert.deepEqual(client.createCalls()[0][1], client.createCalls()[1][1]);
  assert.equal(client.calls.filter((c) => c[0] === 'lookup').length, 1);
  assert.equal(store.exchanges[0].status, 'issued');
});

test('5xx 후 주문 조회에 없으면 pending 보류(포인트 유지) → reconcile 로 확인·환불', async () => {
  let nowMs = NOW;
  const store = createMemoryStore({ users: { u1: { point: 10000, createdAt: OLD } } });
  let orderExists = false;
  const client = createFakeClient({
    create: () => ({ status: 503, ok: false, json: {} }),
    lookup: (externalId) => orderExists
      ? { status: 200, ok: true, json: { orders: [{ id: 'ORD12345678', external_id: externalId, status: 'EXECUTED' }], total_count: 1 } }
      : { status: 200, ok: true, json: { orders: [], total_count: 0 } },
  });
  const handler = createTremendousExchangeHandler(productionDeps(store, client, { now: () => nowMs }));
  const r = await call(handler, { action: 'redeem', offerId: 'us-5', requestId: 'req-pending' }, { token: 'tok-u1', country: 'US' });
  assert.equal(r.code, 202);
  assert.equal(r.body.pending, true);
  assert.equal(r.body.code, 'ORDER_PENDING');
  assert.equal(store.exchanges[0].status, 'pending');
  assert.equal(store.users.get('u1').point, 2900);                 // 보류 — 아직 차감 상태

  // 30초 뒤 reconcile: 아직 주문 없음 → 여전히 pending (60초 안)
  nowMs = NOW + 30000;
  const rc1 = await call(handler, { action: 'reconcile' }, { token: 'tok-u1', country: 'US' });
  assert.equal(rc1.code, 200);
  assert.equal(rc1.body.checked, 1);
  assert.equal(rc1.body.pending.length, 1);
  assert.equal(rc1.body.failed.length, 0);
  assert.equal(store.users.get('u1').point, 2900);

  // 61초 뒤에도 주문이 없으면 환불
  nowMs = NOW + 61000;
  const rc2 = await call(handler, { action: 'reconcile' }, { token: 'tok-u1', country: 'US' });
  assert.equal(rc2.body.failed.length, 1);
  assert.equal(store.exchanges[0].status, 'failed');
  assert.equal(store.users.get('u1').point, 10000);
  assert.equal(store.counters.get('u1').monthCount, 0);
  assert.equal(store.ledger[store.ledger.length - 1].source, 'global_gift_refund');

  // 이미 failed 인 건은 다시 돌려도 포인트가 두 번 들어오지 않는다
  const again = await call(handler, { action: 'reconcile' }, { token: 'tok-u1', country: 'US' });
  assert.equal(again.body.checked, 0);
  assert.equal(store.users.get('u1').point, 10000);
});

test('pending 이던 주문이 reconcile 때 조회되면 같은 본문 재전송으로 링크를 받아 issued', async () => {
  let nowMs = NOW;
  const store = createMemoryStore({ users: { u1: { point: 10000, createdAt: OLD } } });
  let createdOnce = 0;
  const client = createFakeClient({
    create: (payload) => {
      createdOnce++;
      if (createdOnce === 1) return { status: 0, ok: false, network: true, error: 'timeout' };
      return { status: 201, ok: true, json: { order: makeOrder(payload, { link: 'https://testflight.tremendous.com/rewards/payout/recovered-link' }) } };
    },
    lookup: (externalId) => ({ status: 200, ok: true, json: { orders: [{ id: 'ORD12345678', external_id: externalId, status: 'EXECUTED' }], total_count: 1 } }),
  });
  const handler = createTremendousExchangeHandler(productionDeps(store, client, { now: () => nowMs }));
  const r = await call(handler, { action: 'redeem', offerId: 'us-5', requestId: 'req-recover' }, { token: 'tok-u1', country: 'US' });
  assert.equal(r.code, 200);                     // 5xx 후 조회에서 있으니 바로 회수
  assert.equal(r.body.exchange.status, 'issued');
  assert.equal(r.body.exchange.link, 'https://testflight.tremendous.com/rewards/payout/recovered-link');
  assert.equal(store.users.get('u1').point, 2900);
});

test('409 충돌(external_id 다른 내용)은 환불하지 않고 pending 보류', async () => {
  const store = createMemoryStore({ users: { u1: { point: 10000, createdAt: OLD } } });
  const client = createFakeClient({ create: () => ({ status: 409, ok: false, json: { errors: { message: 'already used the external_id' } } }) });
  const handler = createTremendousExchangeHandler(productionDeps(store, client));
  const r = await call(handler, { action: 'redeem', offerId: 'us-5', requestId: 'req-409' }, { token: 'tok-u1', country: 'US' });
  assert.equal(r.code, 202);
  assert.equal(r.body.pending, true);
  assert.equal(store.exchanges[0].status, 'pending');
  assert.equal(store.exchanges[0].errorCode, 'EXTERNAL_ID_CONFLICT');
  assert.equal(store.users.get('u1').point, 2900);
});

test('catalog — 실서버·게이트 열림이면 open:true, 응답에 내부 지표를 싣지 않는다', async () => {
  const store = createMemoryStore({ users: { u1: { point: 10000, createdAt: OLD } } });
  const client = createFakeClient();
  const handler = createTremendousExchangeHandler(productionDeps(store, client));
  const cat = await call(handler, { action: 'catalog' }, { token: 'tok-u1', country: 'US' });
  assert.equal(cat.code, 200);
  assert.equal(cat.body.open, true);
  assert.equal(cat.body.gate.open, true);
  assert.equal(cat.body.gate.metrics, undefined);
  assert.equal(cat.body.env, 'production');
  assert.equal(cat.body.sandbox, false);
  assert.equal(cat.body.pointValueKrw, 1);
  assert.equal(cat.body.minPoints, 3300);
  assert.equal(cat.body.limits.monthlyMaxPoints, 10000);
  assert.equal(cat.body.limits.minAccountAgeDays, 14);
  assert.deepEqual(cat.body.supportedCountries, ['AU', 'CA', 'DE', 'FR', 'GB', 'JP', 'SG', 'US']);
  assert.equal(cat.body.offers[0].id, 'us-5');
  // 로그인 없이 catalog → loggedIn:false, 잔액 없음
  const anon = await call(handler, { action: 'catalog' }, { country: 'US' });
  assert.equal(anon.body.loggedIn, false);
  assert.equal(anon.body.balance, null);
  assert.equal(anon.body.history.length, 0);
});

test('CORS — 앱·웹 출처만 허용, OPTIONS 204, POST 외 405', async () => {
  const store = createMemoryStore({});
  const handler = createTremendousExchangeHandler(productionDeps(store, createFakeClient()));
  const r = await call(handler, { action: 'catalog' }, { country: 'US', origin: 'capacitor://localhost' });
  assert.equal(r.headers['access-control-allow-origin'], 'capacitor://localhost');
  const r2 = await call(handler, { action: 'catalog' }, { country: 'US', origin: 'https://evil.example' });
  assert.equal(r2.headers['access-control-allow-origin'], undefined);
  const res3 = mockRes();
  await handler({ method: 'OPTIONS', headers: {} }, res3);
  assert.equal(res3.code, 204);
  const res4 = mockRes();
  await handler({ method: 'GET', headers: {} }, res4);
  assert.equal(res4.code, 405);
});

test('reconcile·redeem 은 로그인 필수(401)', async () => {
  const store = createMemoryStore({});
  const handler = createTremendousExchangeHandler(productionDeps(store, createFakeClient()));
  const r = await call(handler, { action: 'redeem', offerId: 'us-5', requestId: 'req-noauth' }, { country: 'US' });
  assert.equal(r.code, 401);
  const r2 = await call(handler, { action: 'reconcile' }, { country: 'US' });
  assert.equal(r2.code, 401);
});
