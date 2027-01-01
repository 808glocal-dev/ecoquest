/* 뽀송별 포인트 기프티콘 교환 API — aicon PIN 발급 (2026-12-29)
   https://eco-quest.kr/api/aicon-exchange

   POST (JSON)   Authorization: Bearer <Firebase ID token> — redeem·reconcile 은 필수, catalog 는 있으면 좋음
     { action: "catalog" }                        → 상품 목록 · 내 포인트 · 이번 달 사용량 · 최근 교환 내역
     { action: "redeem", productId, requestId? }  → 포인트 차감 → aicon PIN 발급 → PIN · 쿠폰 확인 링크 저장·반환
     { action: "reconcile" }                      → 결과가 확정되지 않아 보류된 교환을 aicon 발급 조회로 확정(또는 포인트 복구)

   환경변수
     FIREBASE_SERVICE_ACCOUNT_JSON  다른 pposong API 와 같은 서비스 계정
     AICON_API_KEY                  aicon 콘솔의 테스트(test_sk_…) 또는 라이브(live_sk_…) Secret Key — Basic Auth 의 username(콜론 포함)
     AICON_API_BASE                 (선택) 기본 https://api.aiconbiz.kr — 점검에서 가짜 서버를 가리킬 때만 씁니다

   aicon API (2026-12-29 문서·테스트 키로 직접 확인)
     인증  Authorization: Basic base64(secretKey + ":")
     발급  POST /v1/coupons/issued/pin   { couponId, orderId }  + Idempotency-Key: <UUID>
           → 201 { issuanceId, couponId, orderId, orderNumber, price, purchasePrice, pinNumber, couponViewUrl, validity:{from,to} }
     조회  GET  /v1/coupons/issued?orderId=… → 200 { id, orderNumber, price, purchasePrice, couponViewUrl, coupon:{status, pinNumber, validity, issuedAt, usedAt, canceledAt}, … }
     실패  400·401·402(크레딧 부족)·403·404·422·429 요청 거절 / 409 orderId·멱등키 충돌 / 5xx·네트워크는 결과 불확실

   안전 규칙
   - 포인트 차감·복구는 Firestore 트랜잭션으로만 합니다(클라이언트는 포인트를 직접 바꾸지 못합니다).
   - 요청 하나에 orderId(pp-<requestId>)와 Idempotency-Key(UUID)를 하나만 써서, 응답이 끊겨 다시 보내도 두 번 차감·두 번 발급되지 않습니다.
   - 요청 거절(4xx)이면 같은 트랜잭션에서 포인트를 되돌리고 pointLedgers 에 gifticon_refund 로 남깁니다.
   - 결과가 불확실하면(409·5xx·네트워크) aicon 발급 조회로 먼저 확인합니다:
       발급됨 → issued 저장 / 발급 없음(5xx·네트워크 + 조회 404) → 환불 / 확인 불가 → 포인트를 보류한 pending
     pending 은 다음 catalog·reconcile 때 다시 조회해 issued 또는 환불로 마무리합니다.
   - 충전·라이브 키 전환·할인율 등록은 이 API 가 하지 않습니다. AICON_API_KEY 값만 테스트 키 ↔ 라이브 키로 바꾸면 됩니다.
   - 수수료·상품 가격·한도는 lib/aicon-products.js 한 곳에 있습니다. */
import admin from 'firebase-admin';
import { randomBytes, randomUUID } from 'node:crypto';
import { EXCHANGE, PRODUCTS, publicProduct, findProduct } from '../lib/aicon-products.js';
import { createTremendousExchangeHandler } from '../lib/tremendous-exchange.js';

const AICON_TIMEOUT_MS = 15000;
/* 2027-01-01(1.3.0 버그 수정): catalog 는 보류(pending) 교환 확인을 이만큼만 기다리고 상품 목록을 먼저 돌려줍니다.
   외부 발급 조회가 느리거나 Firestore 할당량이 소진돼도 기프티콘 화면이 오래 멈추지 않게 합니다. */
const CATALOG_RECONCILE_WAIT_MS = 2500;
function raceShort(promise, ms) {
  return new Promise((resolve) => {
    let done = false;
    const timer = setTimeout(() => { if (!done) { done = true; resolve(null); } }, Math.max(1, Number(ms) || 1));
    if (timer && typeof timer.unref === 'function') timer.unref();
    Promise.resolve(promise).then((v) => { if (!done) { done = true; clearTimeout(timer); resolve(v); } }, () => { if (!done) { done = true; clearTimeout(timer); resolve(null); } });
  });
}
const HISTORY_LIMIT = 20;
const PENDING_CHECK_LIMIT = 5;
const PENDING_MESSAGE = '발급 결과를 확인하고 있어요. 잠시 뒤 교환 내역에서 다시 확인해 주세요.';
const REFUNDED_MESSAGE = '기프티콘 발급이 완료되지 않아 포인트를 돌려드렸어요.';

function loadServiceAccount() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) throw Object.assign(Error('FIREBASE_SERVICE_ACCOUNT_JSON is missing'), { code: 'config' });
  let obj; try { obj = JSON.parse(raw); } catch (e) { throw Object.assign(Error('FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON'), { code: 'config' }); }
  if (typeof obj === 'string') { try { obj = JSON.parse(obj); } catch (e) { throw Object.assign(Error('FIREBASE_SERVICE_ACCOUNT_JSON is double encoded'), { code: 'config' }); } }
  if (!obj || typeof obj !== 'object' || !obj.client_email || !obj.private_key) throw Object.assign(Error('FIREBASE_SERVICE_ACCOUNT_JSON is incomplete'), { code: 'config' });
  obj.private_key = String(obj.private_key).replace(/\\n/g, '\n');
  return obj;
}
function bootstrap() { if (admin.apps.length) return admin.app(); return admin.initializeApp({ credential: admin.credential.cert(loadServiceAccount()) }); }

/* 앱(번들)은 capacitor://localhost(iOS)·https://localhost(Android)·ionic://localhost·http://localhost(개발 빌드) 출처에서 이 API 를 부릅니다.
   2027-01-01(1.2.0): WKWebView 'Load failed' 점검 — http://localhost 출처도 허용(앱은 androidScheme https 라 실제로는 https://localhost). */
const APP_ORIGINS = new Set(['https://eco-quest.kr', 'https://www.eco-quest.kr', 'capacitor://localhost', 'https://localhost', 'ionic://localhost', 'http://localhost']);
function allowCors(req, res) {
  const origin = String((req.headers && req.headers.origin) || '');
  if (APP_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Max-Age', '86400');
  }
}
const error = (res, status, message, extra) => res.status(status).json({ error: message, ...(extra || {}) });
const kstDay = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms));
const bearerToken = (req) => {
  const h = String((req.headers && req.headers.authorization) || '');
  return h.startsWith('Bearer ') ? h.slice(7).trim() || null : null;
};
const fmt = (n) => Number(n || 0).toLocaleString('ko-KR');

function toMs(v) {
  if (!v) return 0;
  if (typeof v === 'number') return v;
  if (typeof v.toMillis === 'function') return v.toMillis();
  if (v instanceof Date) return v.getTime();
  if (v.seconds != null) return Number(v.seconds) * 1000;
  const t = Date.parse(String(v)); return Number.isFinite(t) ? t : 0;
}

/* ── aicon 테스트 키 클라이언트 (실제 API 문서의 필드 이름 그대로) ───────────── */
function createAiconClient({ base, apiKey, fetchImpl, timeoutMs }) {
  const auth = 'Basic ' + Buffer.from(String(apiKey).trim() + ':', 'utf8').toString('base64');
  async function request(method, path, { body, headers } = {}) {
    const doFetch = fetchImpl || fetch;
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => { try { ctrl.abort(); } catch (e) {} }, timeoutMs) : null;
    try {
      const res = await doFetch(base + path, {
        method,
        headers: { Authorization: auth, ...(body ? { 'Content-Type': 'application/json' } : {}), ...(headers || {}) },
        body: body ? JSON.stringify(body) : undefined,
        ...(ctrl ? { signal: ctrl.signal } : {}),
      });
      let json = null; try { json = await res.json(); } catch (e) { /* 본문 없음 */ }
      return { status: res.status, ok: !!res.ok, json };
    } catch (e) {
      return { status: 0, ok: false, network: true, error: String((e && e.message) || e) };
    } finally { if (timer) clearTimeout(timer); }
  }
  return {
    testMode: /^test_/.test(String(apiKey).trim()),
    issuePin: ({ couponId, orderId, idempotencyKey }) => request('POST', '/v1/coupons/issued/pin', {
      body: { couponId, orderId }, headers: { 'Idempotency-Key': idempotencyKey },
    }),
    lookupByOrderId: (orderId) => request('GET', '/v1/coupons/issued?orderId=' + encodeURIComponent(orderId)),
  };
}

/* aicon 발급 응답 상태 구분 */
function classifyIssueResponse(call) {
  if (call && call.ok && call.json && typeof call.json.pinNumber === 'string' && call.json.pinNumber) return 'issued';
  const st = call && call.status;
  if (st >= 400 && st < 500 && st !== 409) return 'rejected';   // 400·401·402·403·404·422·429: 요청이 거절됨(발급 없음)
  if (st === 409) return 'conflict';                             // orderId·멱등키 충돌: 조회로 확인
  return 'ambiguous';                                            // 5xx·네트워크·200인데 PIN 없음
}
function interpretLookup(look) {
  if (!look) return 'unknown';
  if (look.status === 404) return 'not_found';
  if (look.ok && look.status === 200 && look.json) {
    const st = String((look.json.coupon && look.json.coupon.status) || '').toUpperCase();
    if (st === 'ISSUED' || st === 'USED') return 'issued';
    if (st === 'FAIL' || st === 'CANCELED') return 'failed';
    return 'unknown';
  }
  return 'unknown';
}
function failureMessage(call) {
  const status = call && call.status, code = call && call.json && call.json.code;
  if (status === 402 || code === 'CREDIT_INSUFFICIENT_BALANCE') return '지금은 기프티콘 준비가 잠시 멈췄어요. 포인트는 그대로 돌려드렸어요.';
  if (status === 401 || status === 403 || code === 'AUTH_INVALID_API_KEY' || code === 'AUTH_ORGANIZATION_NOT_ACTIVE' || code === 'AUTH_IP_NOT_ALLOWED') return '지금은 기프티콘 발급이 잠시 멈췄어요. 포인트는 그대로 돌려드렸어요.';
  if (status === 429) return '지금 교환 요청이 많아요. 잠시 뒤 다시 시도해 주세요. 포인트는 그대로 돌려드렸어요.';
  if (status === 400 || status === 404 || status === 422) return '이 상품은 지금 받을 수 없어요. 포인트는 그대로 돌려드렸어요.';
  return `기프티콘 발급에 실패해서 포인트를 돌려드렸어요. 잠시 뒤 다시 시도해 주세요.`;
}
function fieldsFromIssue(json, rec) {
  return {
    issuanceId: String(json.issuanceId || ''),
    orderNumber: String(json.orderNumber || ''),
    pinNumber: String(json.pinNumber || ''),
    couponViewUrl: String(json.couponViewUrl || ''),
    validity: json.validity ? { from: String(json.validity.from || ''), to: String(json.validity.to || '') } : null,
    price: Number.isFinite(Number(json.price)) ? Number(json.price) : rec.priceKrw,
    purchasePrice: json.purchasePrice != null && Number.isFinite(Number(json.purchasePrice)) ? Number(json.purchasePrice) : null,
  };
}
function fieldsFromLookup(json, rec) {
  const c = (json && json.coupon) || {};
  return {
    issuanceId: String(json.id || json.issuanceId || ''),
    orderNumber: String(json.orderNumber || ''),
    pinNumber: String(c.pinNumber || ''),
    couponViewUrl: String(json.couponViewUrl || ''),
    validity: c.validity ? { from: String(c.validity.from || ''), to: String(c.validity.to || '') } : null,
    price: Number.isFinite(Number(json.price)) ? Number(json.price) : rec.priceKrw,
    purchasePrice: json.purchasePrice != null && Number.isFinite(Number(json.purchasePrice)) ? Number(json.purchasePrice) : null,
  };
}

/* 교환 내역 문서 → 돌려주는 모양 (PIN·쿠폰 링크는 issued 일 때만) */
function publicRecord(rec) {
  if (!rec) return null;
  const out = {
    orderId: rec.orderId, productId: rec.productId, brand: rec.brand || '', name: rec.name || '', emoji: rec.emoji || '',
    priceKrw: Number(rec.priceKrw) || 0, points: Number(rec.points) || 0, status: rec.status,
    createdAt: Number(rec.createdAt) || 0, day: rec.day || '',
  };
  if (rec.status === 'issued') {
    out.pinNumber = rec.pinNumber || '';
    out.couponViewUrl = rec.couponViewUrl || '';
    out.validity = rec.validity || null;
    out.orderNumber = rec.orderNumber || '';
    out.issuanceId = rec.issuanceId || '';
  }
  if (rec.status === 'failed') out.errorMessage = rec.errorMessage || '';
  return out;
}
function usageView(counter, day, month) {
  const c = counter || {};
  return {
    day, dayCount: c.day === day ? Number(c.dayCount || 0) : 0,
    month, monthCount: c.month === month ? Number(c.monthCount || 0) : 0,
    monthPoints: c.month === month ? Number(c.monthPoints || 0) : 0,
  };
}
function recordFromData(orderId, v) {
  const r = v || {};
  return {
    orderId: r.orderId || orderId, requestId: r.requestId || '', productId: r.productId || '',
    brand: r.brand || '', name: r.name || '', emoji: r.emoji || '',
    priceKrw: Number(r.priceKrw) || 0, points: Number(r.points) || 0, couponId: r.couponId || '',
    status: r.status || 'pending', idempotencyKey: r.idempotencyKey || '',
    issuanceId: r.issuanceId || '', orderNumber: r.orderNumber || '', pinNumber: r.pinNumber || '',
    couponViewUrl: r.couponViewUrl || '', validity: r.validity || null,
    price: r.price == null ? null : Number(r.price), purchasePrice: r.purchasePrice == null ? null : Number(r.purchasePrice),
    errorCode: r.errorCode || '', errorMessage: r.errorMessage || '',
    createdAt: toMs(r.createdAt), updatedAt: toMs(r.updatedAt), day: r.day || '', month: r.month || '',
  };
}

/* ── Firestore 저장소 ───────────────────────────────────────────────────────────
   users/{uid}                                     point (기존 지갑)
   users/{uid}/gifticonCounters/current            { day, dayCount, month, monthCount, monthPoints }
   users/{uid}/gifticonExchanges/{orderId}         교환 1건의 전체 기록(상태 pending → issued | failed)
   pointLedgers/{auto}                             -points source:'gifticon_exchange' / +points source:'gifticon_refund' */
function createFirestoreStore(db, F) {
  const userRef = (uid) => db.collection('users').doc(uid);
  const counterRef = (uid) => userRef(uid).collection('gifticonCounters').doc('current');
  const exchangesRef = (uid) => userRef(uid).collection('gifticonExchanges');
  const exchangeRef = (uid, orderId) => exchangesRef(uid).doc(orderId);

  return {
    async loadOverview(uid, { historyLimit }) {
      const [usr, counter, exSnap] = await Promise.all([
        userRef(uid).get(), counterRef(uid).get(),
        exchangesRef(uid).orderBy('createdAt', 'desc').limit(historyLimit).get(),
      ]);
      if (!usr.exists) return null;
      return {
        balance: Number(usr.get('point') || 0),
        counter: counter.exists ? counter.data() : {},
        history: exSnap.docs.map((d) => recordFromData(d.id, d.data())),
      };
    },

    async beginRedeem({ uid, orderId, requestId, idempotencyKey, product, day, month, limits, now }) {
      return db.runTransaction(async (tx) => {
        const exRef = exchangeRef(uid, orderId), uRef = userRef(uid), cRef = counterRef(uid);
        const [exSnap, usr, cSnap] = await Promise.all([tx.get(exRef), tx.get(uRef), tx.get(cRef)]);
        if (exSnap.exists) {
          const rec = recordFromData(orderId, exSnap.data());
          if (rec.productId !== product.id) return { kind: 'mismatch', record: rec };
          return { kind: 'existing', record: rec };
        }
        if (!usr.exists) return { kind: 'rejected', code: 'NOT_MEMBER' };
        const balance = Number(usr.get('point') || 0);
        const c = cSnap.exists ? cSnap.data() : {};
        const dayCount = c.day === day ? Number(c.dayCount || 0) : 0;
        const monthCount = c.month === month ? Number(c.monthCount || 0) : 0;
        const monthPoints = c.month === month ? Number(c.monthPoints || 0) : 0;
        if (balance < product.points) return { kind: 'rejected', code: 'INSUFFICIENT_POINTS', balance };
        if (dayCount >= limits.dailyMax) return { kind: 'rejected', code: 'LIMIT_DAILY' };
        if (monthCount >= limits.monthlyMax) return { kind: 'rejected', code: 'LIMIT_MONTHLY_COUNT' };
        if (monthPoints + product.points > limits.monthlyMaxPoints) return { kind: 'rejected', code: 'LIMIT_MONTHLY_POINTS' };
        const record = {
          orderId, requestId, productId: product.id, brand: product.brand, name: product.name, emoji: product.emoji,
          priceKrw: product.priceKrw, points: product.points, couponId: product.couponId,
          status: 'pending', idempotencyKey, day, month, createdAt: new Date(now), updatedAt: new Date(now),
        };
        tx.set(exRef, record);
        tx.update(uRef, { point: balance - product.points });
        tx.set(cRef, { day, dayCount: dayCount + 1, month, monthCount: monthCount + 1, monthPoints: monthPoints + product.points, updatedAt: F.serverTimestamp() }, { merge: true });
        tx.set(db.collection('pointLedgers').doc(), { uid, amount: -product.points, source: 'gifticon_exchange', orderId, productId: product.id, productName: product.name, day, createdAt: F.serverTimestamp() });
        return { kind: 'started', record: { ...record, createdAt: now, updatedAt: now }, balance: balance - product.points };
      });
    },

    async markIssued(uid, orderId, fields) {
      const ref = exchangeRef(uid, orderId);
      const snap = await ref.get();
      if (!snap.exists) return null;
      const cur = recordFromData(orderId, snap.data());
      if (cur.status === 'issued') return cur;
      const clean = {};
      for (const k of ['issuanceId', 'orderNumber', 'pinNumber', 'couponViewUrl', 'validity', 'price', 'purchasePrice']) {
        if (fields[k] !== undefined && fields[k] !== null) clean[k] = fields[k];
      }
      await ref.update({ ...clean, status: 'issued', issuedAt: F.serverTimestamp(), updatedAt: F.serverTimestamp(), errorCode: '', errorMessage: '' });
      return { ...cur, ...clean, status: 'issued', errorCode: '', errorMessage: '' };
    },

    async markPending(uid, orderId, { code, message }) {
      const ref = exchangeRef(uid, orderId);
      const snap = await ref.get();
      if (!snap.exists) return null;
      const cur = recordFromData(orderId, snap.data());
      if (cur.status !== 'pending') return cur;
      await ref.update({ errorCode: code || '', errorMessage: message || '', updatedAt: F.serverTimestamp() });
      return { ...cur, errorCode: code || '', errorMessage: message || '' };
    },

    async markFailed(uid, orderId, { code, message }) {
      return db.runTransaction(async (tx) => {
        const exRef = exchangeRef(uid, orderId), uRef = userRef(uid), cRef = counterRef(uid);
        const [exSnap, usr, cSnap] = await Promise.all([tx.get(exRef), tx.get(uRef), tx.get(cRef)]);
        if (!exSnap.exists) return null;
        const rec = recordFromData(orderId, exSnap.data());
        if (rec.status !== 'pending') return rec;   /* 이미 issued/failed — 다시 건드리지 않음 */
        const balance = Number(usr.exists ? usr.get('point') || 0 : 0);
        if (usr.exists) tx.update(uRef, { point: balance + rec.points });
        tx.update(exRef, { status: 'failed', errorCode: code || '', errorMessage: message || '', refundedAt: F.serverTimestamp(), updatedAt: F.serverTimestamp() });
        if (cSnap.exists) {
          const c = cSnap.data(); const upd = { updatedAt: F.serverTimestamp() };
          if (c.day === rec.day) upd.dayCount = Math.max(0, Number(c.dayCount || 0) - 1);
          if (c.month === rec.month) { upd.monthCount = Math.max(0, Number(c.monthCount || 0) - 1); upd.monthPoints = Math.max(0, Number(c.monthPoints || 0) - rec.points); }
          tx.set(cRef, upd, { merge: true });
        }
        tx.set(db.collection('pointLedgers').doc(), { uid, amount: rec.points, source: 'gifticon_refund', orderId, productId: rec.productId, day: rec.day, createdAt: F.serverTimestamp() });
        return { ...rec, status: 'failed', errorCode: code || '', errorMessage: message || '' };
      });
    },

    async listPending(uid, { olderThanMs, now, limit }) {
      const snap = await exchangesRef(uid).where('status', '==', 'pending').limit(10).get();
      return snap.docs.map((d) => recordFromData(d.id, d.data())).filter((r) => r.createdAt <= now - olderThanMs).slice(0, limit);
    },

    async getExchange(uid, orderId) {
      const snap = await exchangeRef(uid, orderId).get();
      return snap.exists ? recordFromData(orderId, snap.data()) : null;
    },
  };
}

async function verifyDefault(token) {
  bootstrap();
  const d = await admin.auth().verifyIdToken(token, true);
  return d && d.uid ? { uid: d.uid } : null;
}

/* deps: verifyToken · store · aicon · apiKey · apiBase · fetchImpl · now · timeoutMs · skipConfigCheck — 점검에서 바꿔 끼우는 자리 */
export function createAiconExchangeHandler(deps = {}) {
  const verifyToken = deps.verifyToken || verifyDefault;
  const now = deps.now || (() => Date.now());
  const timeoutMs = deps.timeoutMs || AICON_TIMEOUT_MS;
  const apiKeyNow = () => String(deps.apiKey !== undefined ? deps.apiKey : (process.env.AICON_API_KEY || '')).trim();
  const apiBaseNow = () => String(deps.apiBase || process.env.AICON_API_BASE || 'https://api.aiconbiz.kr').replace(/\/+$/, '');
  let memoStore = null, memoClient = null, memoClientKey = '';
  const getStore = () => {
    if (deps.store) return deps.store;
    if (!memoStore) { bootstrap(); memoStore = createFirestoreStore(admin.firestore(), admin.firestore.FieldValue); }
    return memoStore;
  };
  const getAicon = () => {
    if (deps.aicon) return deps.aicon;
    const key = apiKeyNow();
    if (!memoClient || memoClientKey !== key) { memoClient = createAiconClient({ base: apiBaseNow(), apiKey: key, fetchImpl: deps.fetchImpl, timeoutMs }); memoClientKey = key; }
    return memoClient;
  };

  async function resolveIssue(store, aicon, uid, rec, call) {
    const cls = classifyIssueResponse(call);
    if (cls === 'issued') {
      const done = await store.markIssued(uid, rec.orderId, fieldsFromIssue(call.json, rec));
      return { outcome: 'issued', record: done };
    }
    if (cls === 'rejected') {
      const done = await store.markFailed(uid, rec.orderId, { code: (call.json && call.json.code) || ('HTTP_' + call.status), message: failureMessage(call) });
      return { outcome: done && done.status === 'issued' ? 'issued' : 'failed', record: done };
    }
    /* conflict(409) · ambiguous(5xx·네트워크): 실제로 발급됐는지 조회로 확인 */
    const look = await aicon.lookupByOrderId(rec.orderId);
    const kind = interpretLookup(look);
    if (kind === 'issued') {
      if (look.json.coupon && look.json.coupon.pinNumber) {
        const done = await store.markIssued(uid, rec.orderId, fieldsFromLookup(look.json, rec));
        return { outcome: 'issued', record: done };
      }
      const done = await store.markPending(uid, rec.orderId, { code: 'ISSUE_PENDING', message: PENDING_MESSAGE });
      return { outcome: 'pending', record: done };
    }
    if (kind === 'failed' || (cls === 'ambiguous' && kind === 'not_found')) {
      const done = await store.markFailed(uid, rec.orderId, { code: (call.json && call.json.code) || (kind === 'failed' ? 'ISSUANCE_FAILED' : 'ISSUE_UNCONFIRMED'), message: kind === 'failed' ? REFUNDED_MESSAGE : failureMessage(call) });
      return { outcome: done && done.status === 'issued' ? 'issued' : 'failed', record: done };
    }
    const done = await store.markPending(uid, rec.orderId, { code: (call.json && call.json.code) || 'ISSUE_PENDING', message: PENDING_MESSAGE });
    return { outcome: 'pending', record: done };
  }

  async function reconcilePending(store, aicon, uid, day, nowMs, limit) {
    const out = { checked: 0, issued: [], failed: [], pending: [] };
    const pending = await store.listPending(uid, { olderThanMs: EXCHANGE.pendingSettleMs, now: nowMs, limit });
    for (const rec of pending) {
      out.checked++;
      let look; try { look = await aicon.lookupByOrderId(rec.orderId); } catch (e) { look = null; }
      const kind = interpretLookup(look);
      if (kind === 'issued') {
        if (look.json.coupon && look.json.coupon.pinNumber) {
          const done = await store.markIssued(uid, rec.orderId, fieldsFromLookup(look.json, rec));
          out.issued.push(publicRecord(done));
        } else out.pending.push(publicRecord(rec));
      } else if (kind === 'failed' || kind === 'not_found') {
        const done = await store.markFailed(uid, rec.orderId, { code: kind === 'not_found' ? 'ISSUANCE_NOT_FOUND' : 'ISSUANCE_FAILED', message: '발급이 확인되지 않아 포인트를 돌려드렸어요.' });
        out.failed.push(publicRecord(done));
      } else out.pending.push(publicRecord(rec));
    }
    return out;
  }

  return async function handler(req, res) {
    allowCors(req, res);
    if (req.method === 'OPTIONS') { res.status(204).end(); return; }
    if (req.method !== 'POST') return error(res, 405, 'POST 요청만 가능해요');
    res.setHeader('Cache-Control', 'no-store');
    if (!deps.skipConfigCheck && !process.env.FIREBASE_SERVICE_ACCOUNT_JSON) return error(res, 503, '교환 서버 설정이 아직 완료되지 않았어요');

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const action = String(body.action || 'catalog');
    const token = bearerToken(req);
    let uid = null;
    if (token) {
      try { const v = await verifyToken(token); uid = v ? (v.uid || (typeof v === 'string' ? v : null)) : null; } catch (e) { uid = null; }
    }
    if ((action === 'redeem' || action === 'reconcile') && !uid) return error(res, 401, '로그인이 필요해요');

    const nowMs = now();
    const day = kstDay(nowMs), month = day.slice(0, 7);
    let store;
    try { store = getStore(); } catch (e) { console.error('aicon-exchange store error', e.code || e.message); return error(res, 503, '교환 서버 설정을 읽지 못했어요'); }

    try {
      /* ── ① catalog: 상품 목록 · 내 포인트 · 사용량 · 최근 교환 ── */
      if (action === 'catalog') {
        const key = apiKeyNow();
        let ov = null, degraded = false;
        if (uid) {
          /* 보류 교환 확인은 짧게만 기다립니다. 실패·지연돼도 상품 목록은 그대로 나갑니다. */
          const rec = reconcilePending(store, getAicon(), uid, day, nowMs, 2).catch((e) => { console.warn('aicon reconcile skipped', e.message); return null; });
          await raceShort(rec, CATALOG_RECONCILE_WAIT_MS);
          /* Firestore 할당량 초과 등으로 내 기록을 못 읽어도 상품 목록은 보여 줍니다(degraded:true → 화면은 목록+재시도 안내).
             Firestore SDK 가 재시도를 오래 물고 늘어질 수 있어 읽기도 짧게만 기다립니다. */
          try {
            const o = await raceShort(store.loadOverview(uid, { historyLimit: HISTORY_LIMIT }), CATALOG_RECONCILE_WAIT_MS);
            if (o) ov = o; else degraded = true;
          } catch (e) { degraded = true; console.error('aicon catalog overview failed', e.code || e.message); }
        }
        return res.status(200).json({
          ok: true, loggedIn: !!uid, degraded, configured: !!key, testMode: !!key && /^test_/.test(key),
          pointValueKrw: EXCHANGE.pointValueKrw,
          limits: { dailyMax: EXCHANGE.dailyMax, monthlyMax: EXCHANGE.monthlyMax, monthlyMaxPoints: EXCHANGE.monthlyMaxPoints },
          balance: ov ? ov.balance : null,
          usage: ov ? usageView(ov.counter, day, month) : null,
          products: PRODUCTS.map(publicProduct),
          history: ov ? ov.history.map(publicRecord) : [],
        });
      }

      /* ── ② reconcile: 보류된 교환 다시 확인 ── */
      if (action === 'reconcile') {
        const out = await reconcilePending(store, getAicon(), uid, day, nowMs, PENDING_CHECK_LIMIT);
        return res.status(200).json({ ok: true, ...out });
      }

      if (action !== 'redeem') return error(res, 400, '알 수 없는 요청이에요');

      /* ── ③ redeem: 포인트 차감 → aicon PIN 발급 ── */
      const product = findProduct(String(body.productId || ''));
      if (!product) return error(res, 400, '상품을 찾을 수 없어요', { code: 'PRODUCT_NOT_FOUND' });
      if (!apiKeyNow()) return error(res, 503, '지금은 기프티콘 교환을 준비하고 있어요. 조금 뒤 다시 시도해 주세요', { code: 'NOT_CONFIGURED' });

      const requestId = String(body.requestId || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 48) || randomBytes(16).toString('hex');
      const orderId = 'pp-' + requestId;
      const begun = await store.beginRedeem({ uid, orderId, requestId, idempotencyKey: randomUUID(), product, day, month, limits: EXCHANGE, now: nowMs });

      if (begun.kind === 'rejected') {
        const messages = {
          NOT_MEMBER: '기존 회원 등록이 먼저 필요해요',
          INSUFFICIENT_POINTS: `포인트가 부족해요. ${product.name}은(는) ${fmt(product.points)}P가 필요해요.`,
          LIMIT_DAILY: `오늘은 이미 교환했어요. 하루 ${EXCHANGE.dailyMax}건까지 받을 수 있어요.`,
          LIMIT_MONTHLY_COUNT: `이번 달 교환 한도(${EXCHANGE.monthlyMax}건)를 다 썼어요. 다음 달에 다시 만나요.`,
          LIMIT_MONTHLY_POINTS: `이번 달 교환 한도(${fmt(EXCHANGE.monthlyMaxPoints)}P)를 넘어서 받을 수 없어요.`,
        };
        const status = begun.code === 'NOT_MEMBER' ? 403 : 409;
        return error(res, status, messages[begun.code] || '지금은 교환할 수 없어요', { code: begun.code, ...(begun.balance != null ? { balance: begun.balance } : {}) });
      }
      if (begun.kind === 'mismatch') return error(res, 409, '요청 번호가 다른 상품에 이미 쓰였어요. 다시 시도해 주세요.', { code: 'REQUEST_CONFLICT' });

      const rec = begun.record;
      if (begun.kind === 'existing') {
        if (rec.status === 'issued') return res.status(200).json({ ok: true, already: true, exchange: publicRecord(rec) });
        if (rec.status === 'failed') return res.status(409).json({ ok: false, code: 'ALREADY_FAILED', error: rec.errorMessage || '이 요청은 이미 실패했어요. 다시 시도해 주세요.', exchange: publicRecord(rec) });
        /* pending: 처음 호출이 끊겼을 수 있으니 같은 orderId·멱등키로 다시 요청한다 */
      }

      const aicon = getAicon();
      const call = await aicon.issuePin({ couponId: rec.couponId, orderId: rec.orderId, idempotencyKey: rec.idempotencyKey });
      const out = await resolveIssue(store, aicon, uid, rec, call);
      if (out.outcome === 'issued') return res.status(200).json({ ok: true, already: false, exchange: publicRecord(out.record) });
      if (out.outcome === 'failed') return res.status(502).json({ ok: false, code: 'ISSUE_FAILED', refunded: true, error: (out.record && out.record.errorMessage) || failureMessage(call), exchange: publicRecord(out.record) });
      return res.status(202).json({ ok: false, pending: true, code: 'ISSUE_PENDING', error: (out.record && out.record.errorMessage) || PENDING_MESSAGE, exchange: publicRecord(out.record) });
    } catch (e) {
      console.error('aicon-exchange failed', e.code || e.message);
      return error(res, e.status || 500, e.status ? e.message : '교환을 처리하지 못했어요. 잠시 뒤 다시 시도해 주세요');
    }
  };
}

/* Vercel Hobby 플랜은 배포당 서버리스 함수가 12개까지라(2026-12-30), 해외 기프트카드 교환
   (/api/tremendous-exchange)은 vercel.json rewrite 로 이 함수에 들어옵니다:
     /api/tremendous-exchange → /api/aicon-exchange?exchange=tremendous
    · /api/aicon-exchange            → 기존 국내 aicon 교환 (그대로)
    · /api/tremendous-exchange       → lib/tremendous-exchange.js (해외 Tremendous, 게이트 닫힘 기본) */
export function isTremendousRequest(req) {
  const q = (req && req.query) || {};
  const url = String((req && req.url) || '');
  if (q.exchange === 'tremendous') return true;
  return /tremendous-exchange/.test(url) && !/aicon-exchange/.test(url);
}
const aiconExchangeHandler = createAiconExchangeHandler();
const tremendousExchangeHandler = createTremendousExchangeHandler();
export default function handler(req, res) {
  return isTremendousRequest(req) ? tremendousExchangeHandler(req, res) : aiconExchangeHandler(req, res);
}
