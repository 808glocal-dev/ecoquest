/* 뽀송별 해외 기프트카드 — Tremendous API v2 클라이언트 (2026-12-30)
   ─────────────────────────────────────────────────────────────────────────
   공식 문서(developers.tremendous.com)와 2026-12-30 샌드박스 실호출로 확인한 것만 씁니다.
     · 인증   Authorization: Bearer <API key>
     · 샌드박스 https://testflight.tremendous.com/api/v2   (키 접두사 TEST_, 무료 잔액 $100,000)
       실서버   https://api.tremendous.com/api/v2           (키 접두사 PROD_; 프로덕션 승인·충전 필요)
     · 주문   POST /orders  { external_id, payment:{funding_source_id:'BALANCE'},
                              reward:{ value:{denomination, currency_code}, delivery:{method:'LINK'},
                                       recipient:{name}, products:[…], language } }
              → 200 { order:{ id, status:'EXECUTED', payment:{subtotal,total,fees}, rewards:[{ id, expires_at,
                      delivery:{method:'LINK', status:'SUCCEEDED', link}, value, recipient }] } }
                201 같은 external_id·같은 내용으로 다시 보냄 → 기존 주문 + '새 링크' (주문은 새로 생기지 않음; 멱등)
                409 같은 external_id·다른 내용 → 충돌(새 주문 안 생김)
                400·401·402(잔액 부족)·422·429 → 거절(주문 안 생김)
                5xx·네트워크 → 결과 불확실
     · 조회   GET /orders?external_id=… → { orders:[…], total_count }   ※ 조회 응답에는 link 가 없다(링크는 비밀값 취급)
              GET /orders/{id}
     · 링크   POST /rewards/{id}/generate_link → 새 링크 (조직 전체 하루 10회 제한 — 비상용)
     · 잔액   GET /funding_sources → balance(api_orders 가능·active·available_amount)
     · 상품   GET /products?id=ALL_FEE_FREE&country=US,GB → 수수료 0% 상품만

   안전장치
     · 환경은 호출 때마다 resolveTremendousEnv 로 정한다 — 'production' 만 실서버, 나머지는 샌드박스.
     · 샌드박스 키(TEST_)와 실서버 키(PROD_)가 바뀌면 첫 요청 전에 거절한다(환경·키 불일치).
     · createLinkOrder 는 external_id 가 없으면 던진다(멱등 키 필수).
     · 상품은 lib/tremendous-catalog.js 의 '수수료 0% 기프트카드'(merchant_card)만 허용한다.
       PayPal·Venmo·은행·월렛·Cash App(수수료 4~6%)·기부·Visa 선불카드는 던진다. */
import { TREMENDOUS_BASE } from './tremendous-products.js';
import { GIFT_CARD_SET, FEE_BEARING_SET } from './tremendous-catalog.js';
import { resolveTremendousEnv, keyMatchesEnv } from './tremendous-gate.js';

export const EXTERNAL_ID_RE = /^[A-Za-z0-9._:-]{4,64}$/;
const EXTERNAL_ID_PREFIX = 'ppg-';

/* 요청 번호(requestId) → external_id. 같은 requestId 는 언제나 같은 external_id. */
export function externalIdForRequest(requestId) {
  const clean = String(requestId || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 48);
  return clean ? EXTERNAL_ID_PREFIX + clean : null;
}

/* 주문 요청 본문 — 저장해 두었다가 '똑같은 본문'으로 다시 보내면(멱등) 링크를 다시 받을 수 있다. */
export function buildOrderPayload({ externalId, offer, recipientName = 'Puffstar member', language = 'en' }) {
  if (!EXTERNAL_ID_RE.test(String(externalId || ''))) throw Object.assign(new Error('external_id 형식이 올바르지 않아요'), { code: 'BAD_EXTERNAL_ID' });
  if (!offer || !offer.currency || !(Number(offer.denomination) > 0)) throw Object.assign(new Error('상품 정보가 올바르지 않아요'), { code: 'BAD_OFFER' });
  return {
    external_id: externalId,
    payment: { funding_source_id: 'BALANCE' },
    reward: {
      value: { denomination: offer.denomination, currency_code: offer.currency },
      delivery: { method: 'LINK' },
      recipient: { name: String(recipientName || 'Puffstar member').slice(0, 60) },
      products: [...offer.products],
      language: String(language || 'en').slice(0, 5),
    },
  };
}

/* 주문 응답 상태 구분 */
export function classifyCreateResponse(call) {
  if (!call) return 'ambiguous';
  const st = call.status;
  if (call.ok && (st === 200 || st === 201) && call.json && call.json.order) return st === 201 ? 'existing' : 'created';
  if (st === 409) return 'conflict';
  if (st >= 400 && st < 500 && st !== 409) return 'rejected';
  return 'ambiguous';
}

/* 주문 JSON → 우리가 쓰는 필드만 */
export function parseOrder(order) {
  if (!order || typeof order !== 'object') return null;
  const reward = Array.isArray(order.rewards) && order.rewards.length ? order.rewards[0] : null;
  const payment = order.payment || {};
  const value = (reward && reward.value) || {};
  const delivery = (reward && reward.delivery) || {};
  return {
    tremendousOrderId: String(order.id || ''),
    externalId: String(order.external_id || ''),
    status: String(order.status || ''),
    payment: {
      subtotal: Number(payment.subtotal) || 0,
      total: Number(payment.total) || 0,
      fees: Number(payment.fees) || 0,
      currency: String(payment.currency_code || value.currency_code || ''),
    },
    rewardId: String((reward && reward.id) || ''),
    link: String(delivery.link || ''),
    deliveryStatus: String(delivery.status || ''),
    expiresAt: String((reward && reward.expires_at) || ''),
    denomination: Number(value.denomination) || 0,
    currency: String(value.currency_code || ''),
  };
}

export function createTremendousClient({ env, apiKey, fetchImpl, timeoutMs = 15000 } = {}) {
  const resolveEnv = () => resolveTremendousEnv(env);
  const keyNow = () => String(apiKey === undefined ? (process.env.TREMENDOUS_API_KEY || '') : apiKey).trim();
  /* 알 수 없는 환경 이름은 절대 실서버로 가지 않는다 — 샌드박스로 떨어진다 */
  const baseFor = (e) => (e === 'production' ? TREMENDOUS_BASE.production : TREMENDOUS_BASE.sandbox);

  async function request(method, path, { body } = {}) {
    const e = resolveEnv();
    const key = keyNow();
    if (!key) return { status: 0, ok: false, network: true, code: 'NO_API_KEY', error: 'TREMENDOUS_API_KEY is missing' };
    if (!keyMatchesEnv(key, e)) return { status: 0, ok: false, network: true, code: 'KEY_ENV_MISMATCH', error: `key does not match ${e} environment` };
    const doFetch = fetchImpl || fetch;
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => { try { ctrl.abort(); } catch (err) { /* 무시 */ } }, timeoutMs) : null;
    try {
      const res = await doFetch(baseFor(e) + path, {
        method,
        headers: { Authorization: 'Bearer ' + key, ...(body ? { 'Content-Type': 'application/json' } : {}) },
        body: body ? JSON.stringify(body) : undefined,
        ...(ctrl ? { signal: ctrl.signal } : {}),
      });
      let json = null; try { json = await res.json(); } catch (err) { /* 본문 없음 */ }
      return { status: res.status, ok: !!res.ok, json };
    } catch (err) {
      return { status: 0, ok: false, network: true, error: String((err && err.message) || err) };
    } finally { if (timer) clearTimeout(timer); }
  }

  return {
    get env() { return resolveEnv(); },
    get baseUrl() { return baseFor(resolveEnv()); },

    ping: () => request('GET', '/ping'),

    /* 수수료 0% 상품만 (점검·운영 갱신용) */
    listFeeFreeProducts: ({ country } = {}) => request('GET', '/products?id=ALL_FEE_FREE' + (country ? '&country=' + encodeURIComponent(country) : '')),

    getFundingSources: () => request('GET', '/funding_sources'),

    /* 주문 만들기 — externalId 필수(멱등). payload 를 그대로 넘기면 저장해 둔 본문 재전송에도 쓴다. */
    createLinkOrder: (payload) => {
      if (!payload || typeof payload !== 'object') throw Object.assign(new Error('주문 본문이 없어요'), { code: 'BAD_PAYLOAD' });
      if (!EXTERNAL_ID_RE.test(String(payload.external_id || ''))) throw Object.assign(new Error('external_id 가 필요해요(멱등 키)'), { code: 'BAD_EXTERNAL_ID' });
      const products = (payload.reward && payload.reward.products) || [];
      if (!Array.isArray(products) || products.length === 0) throw Object.assign(new Error('상품 목록이 비어 있어요'), { code: 'BAD_PRODUCTS' });
      const bad = products.filter((id) => !GIFT_CARD_SET.has(id));
      if (bad.length) {
        const fee = bad.filter((id) => FEE_BEARING_SET.has(id));
        throw Object.assign(new Error('수수료가 있는 상품·현금성 상품·비기프트카드는 보낼 수 없어요: ' + bad.join(',')), { code: fee.length ? 'FEE_PRODUCT_BLOCKED' : 'PRODUCT_NOT_ALLOWED', products: bad });
      }
      if (!payload.reward || !payload.reward.delivery || payload.reward.delivery.method !== 'LINK') throw Object.assign(new Error('LINK 전달만 씁니다'), { code: 'BAD_DELIVERY' });
      return request('POST', '/orders', { body: payload });
    },

    getOrderByExternalId: (externalId) => request('GET', '/orders?external_id=' + encodeURIComponent(externalId)),
    getOrder: (orderId) => request('GET', '/orders/' + encodeURIComponent(orderId)),
    generateRewardLink: (rewardId) => request('POST', '/rewards/' + encodeURIComponent(rewardId) + '/generate_link'),
  };
}
