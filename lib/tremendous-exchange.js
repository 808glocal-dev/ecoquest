/* 뽀송별 해외 기프트카드 교환 API — Tremendous LINK 주문 (2026-12-30)
   https://eco-quest.kr/api/tremendous-exchange
   · Vercel Hobby 플랜은 배포당 서버리스 함수가 12개까지라, 이 핸들러는 api/aicon-exchange.js 한 함수가
     vercel.json rewrite(/api/tremendous-exchange → /api/aicon-exchange?exchange=tremendous)로 함께 받칩니다.
     (공개 주소는 그대로 https://eco-quest.kr/api/tremendous-exchange 입니다.)

   POST (JSON)   Authorization: Bearer <Firebase ID token> — redeem·reconcile 은 필수, catalog 는 있으면 좋음
     { action: "catalog" }                          → 이 나라에서 받을 수 있는 상품 · 내 포인트 · 사용량 · 최근 해외 교환
     { action: "redeem", offerId, requestId? }      → 포인트 차감 → Tremendous 주문(external_id 멱등) → 링크 반환
     { action: "reconcile" }                        → 결과가 확정되지 않아 보류된 주문을 조회해 링크 확보 또는 환불

   환경변수
     FIREBASE_SERVICE_ACCOUNT_JSON   다른 pposong API 와 같은 서비스 계정
     TREMENDOUS_ENV                  'production' 일 때만 실서버(api.tremendous.com). 비었거나 다른 값이면 샌드박스(testflight)
     TREMENDOUS_API_KEY              샌드박스 TEST_… / 실서버 PROD_…  ← 환경과 키 접두사가 다르면 거절
     GLOBAL_EXCHANGE_ENABLED         '1' 이고 게이트(lib/tremendous-gate.js)가 열려야 실서버 교환 허용. 기본 꺼짐
     ADMOB_REVENUE_USD_7D · ADMOB_IMPRESSIONS_7D · POINTS_ISSUED_7D   게이트 판정용 주간 실측값(운영자가 콘솔·원장에서 채움)
     TREMENDOUS_SANDBOX_ALLOWLIST    (선택) 샌드박스에서 시험 교환할 수 있는 uid 목록(쉼표)

   나라 라우팅 (lib/country-router.js)
     요청 헤더 x-vercel-ip-country 기준 — KR 은 'domestic'(기존 aicon 교환 그대로, 이 API 는 409 USE_DOMESTIC),
     US·GB·DE·FR·SG·JP·AU·CA 는 'tremendous', 그 밖은 unsupported. body.country 는 점검(deps.allowBodyCountry)에서만 읽는다.

   안전 규칙
   - 포인트 차감·복구는 Firestore 트랜잭션으로만 합니다(클라이언트는 포인트를 직접 바꾸지 못합니다).
   - 요청 하나에 external_id = ppg-<requestId> 하나를 써서, 응답이 끊겨 다시 보내도 두 번 차감·두 번 주문되지 않습니다.
     · Tremendous 는 같은 external_id·같은 본문을 다시 받으면 201 + 기존 주문(+새 링크)을 돌려줍니다(주문은 새로 만들지 않음).
     · 같은 external_id·다른 본문이면 409 — 환불하지 않고 보류(pending)로 두고 확인합니다.
   - 거절(400·401·402·422·429)이면 같은 트랜잭션에서 포인트를 되돌리고 pointLedgers 에 global_gift_refund 로 남깁니다.
   - 결과가 불확실하면(5xx·네트워크) 주문을 external_id 로 조회합니다:
       주문 있음 → 저장해 둔 같은 본문을 다시 보내(멱등 201) 링크를 받아 issued
       주문 없음 → pending 보류 → reconcile 에서 다시 확인, pendingFailAfterMs(60초) 넘도록 없으면 환불
   - 상품은 수수료 0% 기프트카드(merchant_card)만: lib/tremendous-products.js 의 OFFERS → lib/tremendous-client.js 에서 허용 목록 검사.
     PayPal·Venmo·은행·월렛·Cash App(수수료 4~6%)·기부·Visa 선불카드는 상품 목록에 아예 없다.
   - 잔액(funding_sources) 이 액면가보다 적으면 주문하지 않습니다(FUNDING_LOW).
   - 해외 교환 한도(하루 1건·한 달 1건·한 달 10,000P)는 국내 aicon 사용분(gifticonCounters.monthPoints)과 합산합니다.
   - 충전·환율·상품·한도 숫자는 lib/tremendous-products.js, 게이트는 lib/tremendous-gate.js 한 곳에 있습니다. */
import admin from 'firebase-admin';
import { randomBytes } from 'node:crypto';
import {
  GLOBAL_EXCHANGE, OFFERS, findOffer, publicOffer, MIN_POINTS,
} from './tremendous-products.js';
import {
  createTremendousClient, buildOrderPayload, classifyCreateResponse, parseOrder, externalIdForRequest,
} from './tremendous-client.js';
import { countryFromRequest, routeFor, supportedCountries } from './country-router.js';
import { resolveTremendousEnv, keyMatchesEnv, evaluateOpenGate, gateInputsFromEnv } from './tremendous-gate.js';

const HISTORY_LIMIT = 20;
const PENDING_CHECK_LIMIT = 5;
/* 2027-01-01(1.3.0 버그 수정): catalog 는 보류 주문 확인을 이만큼만 기다리고 상품 목록을 먼저 돌려줍니다.
   외부 조회가 느리거나 Firestore 할당량이 소진돼도 해외 기프트카드 화면이 오래 멈추지 않게 합니다. */
const CATALOG_RECONCILE_WAIT_MS = 2500;
function raceShort(promise, ms) {
  return new Promise((resolve) => {
    let done = false;
    const timer = setTimeout(() => { if (!done) { done = true; resolve(null); } }, Math.max(1, Number(ms) || 1));
    if (timer && typeof timer.unref === 'function') timer.unref();
    Promise.resolve(promise).then((v) => { if (!done) { done = true; clearTimeout(timer); resolve(v); } }, () => { if (!done) { done = true; clearTimeout(timer); resolve(null); } });
  });
}
const PENDING_MESSAGE = '기프트카드 주문 결과를 확인하고 있어요. 잠시 뒤 기프트카드 내역에서 다시 확인해 주세요.';
const REFUNDED_MESSAGE = '기프트카드 주문이 완료되지 않아 포인트를 돌려드렸어요.';
const LINK_PENDING_MESSAGE = '기프트카드 주문은 접수됐는데 링크를 받는 중이에요. 잠시 뒤 기프트카드 내역에서 다시 확인해 주세요.';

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

/* 앱(번들)은 capacitor://localhost(iOS)·https://localhost(Android)·ionic://localhost·http://localhost 출처에서 이 API 를 부릅니다. */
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

/* 주문 응답 오류 문구 */
function orderErrorMessage(call) {
  const st = call && call.status;
  const msg = String((call && call.json && call.json.errors && call.json.errors.message) || '').toLowerCase();
  if (st === 402 || msg.includes('not enough funds')) return '지금은 해외 기프트카드 준비가 잠시 멈췄어요. 포인트는 그대로 돌려드렸어요.';
  if (st === 401 || st === 403) return '지금은 해외 기프트카드 발급이 잠시 멈췄어요. 포인트는 그대로 돌려드렸어요.';
  if (st === 429) return '지금 교환 요청이 많아요. 잠시 뒤 다시 시도해 주세요. 포인트는 그대로 돌려드렸어요.';
  if (st === 400 || st === 422) return '이 기프트카드는 지금 보낼 수 없어요. 포인트는 그대로 돌려드렸어요.';
  return '해외 기프트카드 주문에 실패해서 포인트를 돌려드렸어요. 잠시 뒤 다시 시도해 주세요.';
}
function orderErrorCode(call) {
  const st = call && call.status;
  if (st === 402) return 'INSUFFICIENT_FUNDS';
  if (st === 401) return 'AUTH';
  if (st === 429) return 'RATE_LIMITED';
  if (st === 400 || st === 422) return 'VALIDATION';
  return 'HTTP_' + st;
}

/* 교환 내역 문서 → 돌려주는 모양 (링크는 issued 일 때만) */
function publicRecord(rec) {
  if (!rec) return null;
  const out = {
    orderId: rec.orderId, offerId: rec.offerId, country: rec.country || '', currency: rec.currency || '',
    denomination: Number(rec.denomination) || 0, points: Number(rec.points) || 0, status: rec.status,
    createdAt: toMs(rec.createdAt), day: rec.day || '',
  };
  if (rec.status === 'issued') {
    out.link = rec.link || '';
    out.expiresAt = rec.expiresAt || '';
    out.tremendousOrderId = rec.tremendousOrderId || '';
    out.rewardId = rec.rewardId || '';
  }
  if (rec.status === 'failed') out.errorMessage = rec.errorMessage || '';
  if (rec.status === 'pending') out.errorMessage = rec.errorMessage || PENDING_MESSAGE;
  return out;
}
function usageView(counter, domesticPoints, day, month) {
  const c = counter || {};
  const monthPoints = c.month === month ? Number(c.monthPoints || 0) : 0;
  const domesticMonthPoints = Number(domesticPoints || 0);
  return {
    day, dayCount: c.day === day ? Number(c.dayCount || 0) : 0,
    month, monthCount: c.month === month ? Number(c.monthCount || 0) : 0,
    monthPoints, domesticMonthPoints, combinedMonthPoints: monthPoints + domesticMonthPoints,
  };
}
function recordFromData(orderId, v) {
  const r = v || {};
  return {
    orderId: r.orderId || orderId, requestId: r.requestId || '', externalId: r.externalId || orderId,
    offerId: r.offerId || '', country: r.country || '', currency: r.currency || '',
    denomination: Number(r.denomination) || 0, points: Number(r.points) || 0,
    status: r.status || 'pending', payload: r.payload || null, checks: Number(r.checks) || 0,
    tremendousOrderId: r.tremendousOrderId || '', rewardId: r.rewardId || '', link: r.link || '',
    expiresAt: r.expiresAt || '', feesUsd: r.feesUsd == null ? null : Number(r.feesUsd), totalUsd: r.totalUsd == null ? null : Number(r.totalUsd),
    errorCode: r.errorCode || '', errorMessage: r.errorMessage || '',
    createdAt: toMs(r.createdAt), updatedAt: toMs(r.updatedAt), issuedAt: toMs(r.issuedAt), day: r.day || '', month: r.month || '',
  };
}

/* ── Firestore 저장소 ───────────────────────────────────────────────────────────
   users/{uid}                                   point (기존 지갑)
   users/{uid}/gifticonCounters/current          국내 aicon 사용량(월 포인트 합산용으로 읽기만 함)
   users/{uid}/globalGiftCounters/current        { day, dayCount, month, monthCount, monthPoints }
   users/{uid}/globalGiftExchanges/{orderId}     해외 교환 1건 전체 기록(pending → issued | failed)
   pointLedgers/{auto}                           -points source:'global_gift_exchange' / +points source:'global_gift_refund' */
function createFirestoreStore(db, F) {
  const userRef = (uid) => db.collection('users').doc(uid);
  const counterRef = (uid) => userRef(uid).collection('globalGiftCounters').doc('current');
  const domesticCounterRef = (uid) => userRef(uid).collection('gifticonCounters').doc('current');
  const exchangesRef = (uid) => userRef(uid).collection('globalGiftExchanges');
  const exchangeRef = (uid, orderId) => exchangesRef(uid).doc(orderId);

  return {
    async loadOverview(uid, { historyLimit }) {
      const [usr, counter, dom, exSnap] = await Promise.all([
        userRef(uid).get(), counterRef(uid).get(), domesticCounterRef(uid).get(),
        exchangesRef(uid).orderBy('createdAt', 'desc').limit(historyLimit).get(),
      ]);
      if (!usr.exists) return null;
      const domData = dom.exists ? dom.data() : {};
      return {
        balance: Number(usr.get('point') || 0),
        counter: counter.exists ? counter.data() : {},
        domesticMonthPoints: Number(domData.monthPoints || 0),
        createdAt: toMs(usr.get('createdAt')),
        history: exSnap.docs.map((d) => recordFromData(d.id, d.data())),
      };
    },

    async beginRedeem({ uid, orderId, requestId, offer, payload, day, month, limits, now }) {
      return db.runTransaction(async (tx) => {
        const exRef = exchangeRef(uid, orderId), uRef = userRef(uid), cRef = counterRef(uid), dRef = domesticCounterRef(uid);
        const [exSnap, usr, cSnap, dSnap] = await Promise.all([tx.get(exRef), tx.get(uRef), tx.get(cRef), tx.get(dRef)]);
        if (exSnap.exists) {
          const rec = recordFromData(orderId, exSnap.data());
          if (rec.offerId !== offer.id) return { kind: 'mismatch', record: rec };
          return { kind: 'existing', record: rec };
        }
        if (!usr.exists) return { kind: 'rejected', code: 'NOT_MEMBER' };
        const createdAt = toMs(usr.get('createdAt'));
        const ageDays = createdAt > 0 ? Math.floor((now - createdAt) / 86400000) : 0;
        if (limits.minAccountAgeDays > 0 && ageDays < limits.minAccountAgeDays) return { kind: 'rejected', code: 'ACCOUNT_TOO_NEW', ageDays };
        const balance = Number(usr.get('point') || 0);
        const c = cSnap.exists ? cSnap.data() : {};
        const d = dSnap.exists ? dSnap.data() : {};
        const dayCount = c.day === day ? Number(c.dayCount || 0) : 0;
        const monthCount = c.month === month ? Number(c.monthCount || 0) : 0;
        const monthPoints = c.month === month ? Number(c.monthPoints || 0) : 0;
        const domesticMonthPoints = d.month === month ? Number(d.monthPoints || 0) : 0;
        if (balance < offer.points) return { kind: 'rejected', code: 'INSUFFICIENT_POINTS', balance };
        if (dayCount >= limits.dailyMax) return { kind: 'rejected', code: 'LIMIT_DAILY' };
        if (monthCount >= limits.monthlyMax) return { kind: 'rejected', code: 'LIMIT_MONTHLY_COUNT' };
        if (monthPoints + domesticMonthPoints + offer.points > limits.monthlyMaxPoints) return { kind: 'rejected', code: 'LIMIT_MONTHLY_POINTS', remaining: Math.max(0, limits.monthlyMaxPoints - monthPoints - domesticMonthPoints) };
        const record = {
          orderId, requestId, externalId: orderId, offerId: offer.id, country: offer.country, currency: offer.currency,
          denomination: offer.denomination, points: offer.points, payload,
          status: 'pending', checks: 0, day, month, createdAt: new Date(now), updatedAt: new Date(now),
        };
        tx.set(exRef, record);
        tx.update(uRef, { point: balance - offer.points });
        tx.set(cRef, { day, dayCount: dayCount + 1, month, monthCount: monthCount + 1, monthPoints: monthPoints + offer.points, updatedAt: F.serverTimestamp() }, { merge: true });
        tx.set(db.collection('pointLedgers').doc(), { uid, amount: -offer.points, source: 'global_gift_exchange', orderId, offerId: offer.id, country: offer.country, day, createdAt: F.serverTimestamp() });
        return { kind: 'started', record: { ...record, createdAt: now, updatedAt: now }, balance: balance - offer.points };
      });
    },

    async markIssued(uid, orderId, fields) {
      const ref = exchangeRef(uid, orderId);
      const snap = await ref.get();
      if (!snap.exists) return null;
      const cur = recordFromData(orderId, snap.data());
      if (cur.status === 'issued') return cur;
      const clean = {};
      for (const k of ['tremendousOrderId', 'rewardId', 'link', 'expiresAt', 'feesUsd', 'totalUsd']) {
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
      await ref.update({ checks: cur.checks + 1, errorCode: code || '', errorMessage: message || '', updatedAt: F.serverTimestamp() });
      return { ...cur, checks: cur.checks + 1, errorCode: code || '', errorMessage: message || '' };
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
        tx.set(db.collection('pointLedgers').doc(), { uid, amount: rec.points, source: 'global_gift_refund', orderId, offerId: rec.offerId, country: rec.country, day: rec.day, createdAt: F.serverTimestamp() });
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
  if (!d || !d.uid) return null;
  return { uid: d.uid, signInProvider: String((d.firebase && d.firebase.sign_in_provider) || '') };
}

/* deps: verifyToken · store · client · apiKey · env · enabled · gateInputs · sandboxAllowlist ·
         allowBodyCountry · fetchImpl · now · timeoutMs · skipConfigCheck — 점검에서 바꿔 끼우는 자리 */
export function createTremendousExchangeHandler(deps = {}) {
  const verifyToken = deps.verifyToken || verifyDefault;
  const now = deps.now || (() => Date.now());
  const allowBodyCountry = deps.allowBodyCountry === true;

  const envName = () => resolveTremendousEnv(deps.env !== undefined ? deps.env : process.env.TREMENDOUS_ENV);
  const apiKeyNow = () => String(deps.apiKey !== undefined ? deps.apiKey : (process.env.TREMENDOUS_API_KEY || '')).trim();
  const enabledNow = () => (deps.enabled !== undefined ? !!deps.enabled : String(process.env.GLOBAL_EXCHANGE_ENABLED || '') === '1');
  const gateInputsNow = () => {
    if (deps.gateInputs !== undefined) {
      const g = deps.gateInputs || {};
      return g.admob ? g : { enabled: enabledNow(), admob: g };
    }
    return gateInputsFromEnv(process.env);
  };
  const sandboxAllowlist = () => {
    const raw = deps.sandboxAllowlist !== undefined ? deps.sandboxAllowlist : (process.env.TREMENDOUS_SANDBOX_ALLOWLIST || '');
    return String(raw).split(',').map((s) => s.trim()).filter(Boolean);
  };

  let memoStore = null, memoClient = null, memoClientKey = '';
  let fundingCache = { at: 0, value: null };

  const getStore = () => {
    if (deps.store) return deps.store;
    if (!memoStore) { bootstrap(); memoStore = createFirestoreStore(admin.firestore(), admin.firestore.FieldValue); }
    return memoStore;
  };
  const getClient = () => {
    if (deps.client) return deps.client;
    const key = envName() + '|' + apiKeyNow();
    if (!memoClient || memoClientKey !== key) {
      memoClient = createTremendousClient({ env: envName(), apiKey: apiKeyNow(), fetchImpl: deps.fetchImpl, timeoutMs: deps.timeoutMs || GLOBAL_EXCHANGE.apiTimeoutMs });
      memoClientKey = key;
    }
    return memoClient;
  };
  const gateNow = () => {
    const g = gateInputsNow() || {};
    return evaluateOpenGate({
      env: envName(), apiKey: apiKeyNow(),
      enabled: g.enabled !== undefined ? !!g.enabled : enabledNow(),
      admob: g.admob || g || {},
      fundingFeeRate: GLOBAL_EXCHANGE.fundingFeeRate,
    });
  };

  /* 잔액(funding_sources) 확인 — 잔액이 액면가보다 적으면 주문하지 않는다. 60초 캐시. */
  async function checkFunding(client, denomination) {
    const nowMs = now();
    if (!fundingCache.value || nowMs - fundingCache.at > GLOBAL_EXCHANGE.fundingCacheMs) {
      let call = null;
      try { call = await client.getFundingSources(); } catch (e) { call = null; }
      fundingCache = { at: nowMs, value: call };
    }
    const call = fundingCache.value;
    if (!call || !call.ok || !call.json) return { ok: false, reason: 'FUNDING_UNKNOWN' };
    const list = Array.isArray(call.json.funding_sources) ? call.json.funding_sources : [];
    const bal = list.find((f) => f && f.method === 'balance') || list.find((f) => f && Array.isArray(f.usage_permissions) && f.usage_permissions.includes('api_orders'));
    if (!bal) return { ok: false, reason: 'NO_BALANCE_SOURCE' };
    const meta = bal.meta || {};
    const avail = meta.available_amount != null ? Number(meta.available_amount) : (meta.available_cents != null ? Number(meta.available_cents) / 100 : NaN);
    const apiOk = Array.isArray(bal.usage_permissions) && bal.usage_permissions.includes('api_orders');
    const active = String(bal.status || '') === 'active';
    if (!Number.isFinite(avail) || !apiOk || !active) return { ok: false, reason: 'NO_BALANCE_SOURCE', availableUsd: Number.isFinite(avail) ? avail : null };
    if (avail < denomination) return { ok: false, reason: 'FUNDING_LOW', availableUsd: avail };
    return { ok: true, availableUsd: avail };
  }

  /* 보류(pending) 교환 다시 확인 — 주문 조회 → 있으면 같은 본문 재전송(멱등 201)으로 링크 확보, 없으면 60초 뒤 환불 */
  async function reconcilePending(store, client, uid, nowMs, limit) {
    const out = { checked: 0, issued: [], failed: [], pending: [] };
    const pending = await store.listPending(uid, { olderThanMs: GLOBAL_EXCHANGE.pendingSettleMs, now: nowMs, limit });
    for (const rec of pending) {
      out.checked++;
      let look = null;
      try { look = await client.getOrderByExternalId(rec.externalId); } catch (e) { look = null; }
      const found = look && look.ok && look.json && Array.isArray(look.json.orders) && look.json.orders.length ? look.json.orders[0] : null;
      if (found) {
        const st = String(found.status || '').toUpperCase();
        if (st === 'FAILED' || st === 'CANCELED') {
          const done = await store.markFailed(uid, rec.orderId, { code: 'ORDER_' + st, message: REFUNDED_MESSAGE });
          out.failed.push(publicRecord(done));
          continue;
        }
        let again = null;
        try { again = await client.createLinkOrder(rec.payload); } catch (e) { again = null; }
        const cls = classifyCreateResponse(again);
        if ((cls === 'created' || cls === 'existing') && again.json && again.json.order) {
          const parsed = parseOrder(again.json.order);
          if (parsed && parsed.link) {
            const done = await store.markIssued(uid, rec.orderId, {
              tremendousOrderId: parsed.tremendousOrderId, rewardId: parsed.rewardId, link: parsed.link,
              expiresAt: parsed.expiresAt, feesUsd: parsed.payment.fees, totalUsd: parsed.payment.total,
            });
            out.issued.push(publicRecord(done));
            continue;
          }
        }
        const p = await store.markPending(uid, rec.orderId, { code: 'LINK_PENDING', message: LINK_PENDING_MESSAGE });
        out.pending.push(publicRecord(p));
        continue;
      }
      if (look && (look.ok || look.status === 404)) {
        /* 주문 없음 — 충분히 기다렸으면 환불 */
        if (nowMs - rec.createdAt >= GLOBAL_EXCHANGE.pendingFailAfterMs) {
          const done = await store.markFailed(uid, rec.orderId, { code: 'ORDER_NOT_CREATED', message: REFUNDED_MESSAGE });
          out.failed.push(publicRecord(done));
        } else {
          const p = await store.markPending(uid, rec.orderId, { code: 'ORDER_UNCONFIRMED', message: PENDING_MESSAGE });
          out.pending.push(publicRecord(p));
        }
        continue;
      }
      const p = await store.markPending(uid, rec.orderId, { code: 'ORDER_UNKNOWN', message: PENDING_MESSAGE });
      out.pending.push(publicRecord(p));
    }
    return out;
  }

  async function obtainLinkAfterAmbiguous(store, client, uid, rec, payload) {
    /* 5xx·네트워크: 주문이 생겼는지 조회 → 있으면 같은 본문 재전송으로 링크를 받는다 */
    let look = null;
    try { look = await client.getOrderByExternalId(rec.externalId); } catch (e) { look = null; }
    const found = look && look.ok && look.json && Array.isArray(look.json.orders) && look.json.orders.length ? look.json.orders[0] : null;
    if (found) {
      const st = String(found.status || '').toUpperCase();
      if (st === 'FAILED' || st === 'CANCELED') {
        const done = await store.markFailed(uid, rec.orderId, { code: 'ORDER_' + st, message: REFUNDED_MESSAGE });
        return { outcome: 'failed', record: done };
      }
      let again = null;
      try { again = await client.createLinkOrder(payload); } catch (e) { again = null; }
      const cls = classifyCreateResponse(again);
      if ((cls === 'created' || cls === 'existing') && again.json && again.json.order) {
        const parsed = parseOrder(again.json.order);
        if (parsed && parsed.link) {
          const done = await store.markIssued(uid, rec.orderId, {
            tremendousOrderId: parsed.tremendousOrderId, rewardId: parsed.rewardId, link: parsed.link,
            expiresAt: parsed.expiresAt, feesUsd: parsed.payment.fees, totalUsd: parsed.payment.total,
          });
          return { outcome: 'issued', record: done };
        }
      }
      const p = await store.markPending(uid, rec.orderId, { code: 'LINK_PENDING', message: LINK_PENDING_MESSAGE });
      return { outcome: 'pending', record: p };
    }
    const p = await store.markPending(uid, rec.orderId, { code: 'ORDER_UNCONFIRMED', message: PENDING_MESSAGE });
    return { outcome: 'pending', record: p };
  }

  return async function handler(req, res) {
    allowCors(req, res);
    if (req.method === 'OPTIONS') { res.status(204).end(); return; }
    if (req.method !== 'POST') return error(res, 405, 'POST 요청만 가능해요');
    res.setHeader('Cache-Control', 'no-store');
    if (!deps.skipConfigCheck && !process.env.FIREBASE_SERVICE_ACCOUNT_JSON) return error(res, 503, '교환 서버 설정이 아직 완료되지 않았어요');

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const action = String(body.action || 'catalog');
    const env = envName();
    const key = apiKeyNow();
    const configured = !!key && keyMatchesEnv(key, env);
    const keyMismatch = !!key && !keyMatchesEnv(key, env);

    const token = bearerToken(req);
    let uid = null, signInProvider = '';
    if (token) {
      try {
        const v = await verifyToken(token);
        uid = v ? (v.uid || (typeof v === 'string' ? v : null)) : null;
        signInProvider = v && typeof v === 'object' ? String(v.signInProvider || '') : '';
      } catch (e) { uid = null; }
    }
    if ((action === 'redeem' || action === 'reconcile') && !uid) return error(res, 401, '로그인이 필요해요');

    const nowMs = now();
    const day = kstDay(nowMs), month = day.slice(0, 7);
    const country = countryFromRequest(req, body, { allowBodyCountry });
    const routed = routeFor(country);
    const gate = gateNow();
    const sandboxAllowed = env === 'sandbox' && !!uid && sandboxAllowlist().includes(uid);

    let store;
    try { store = getStore(); } catch (e) { console.error('tremendous-exchange store error', e.code || e.message); return error(res, 503, '교환 서버 설정을 읽지 못했어요'); }

    try {
      /* ── ① catalog: 이 나라 상품 · 내 포인트 · 사용량 · 최근 해외 교환 ── */
      if (action === 'catalog') {
        let ov = null, degraded = false;
        if (uid && configured) {
          const rec = reconcilePending(store, getClient(), uid, nowMs, 2).catch((e) => { console.warn('tremendous reconcile skipped', e.message); return null; });
          await raceShort(rec, CATALOG_RECONCILE_WAIT_MS);
        }
        /* Firestore 할당량 초과 등으로 내 기록을 못 읽어도 나라별 상품 목록은 그대로 보여 줍니다. 읽기도 짧게만 기다립니다. */
        if (uid) {
          try {
            const o = await raceShort(store.loadOverview(uid, { historyLimit: HISTORY_LIMIT }), CATALOG_RECONCILE_WAIT_MS);
            if (o) ov = o; else degraded = true;
          } catch (e) { degraded = true; console.error('tremendous catalog overview failed', e.code || e.message); }
        }
        const open = env === 'production' && configured && gate.open && routed.route === 'tremendous';
        return res.status(200).json({
          ok: true, loggedIn: !!uid, degraded, configured, env, sandbox: env === 'sandbox', keyMismatch,
          country: routed.country, route: routed.route, provider: routed.provider,
          open, sandboxAllowed,
          gate: { open: gate.open, reasons: gate.reasons },
          supportedCountries: supportedCountries(),
          pointValueKrw: 1,
          minPoints: MIN_POINTS,
          limits: {
            dailyMax: GLOBAL_EXCHANGE.dailyMax, monthlyMax: GLOBAL_EXCHANGE.monthlyMax,
            monthlyMaxPoints: GLOBAL_EXCHANGE.monthlyMaxPoints, minAccountAgeDays: GLOBAL_EXCHANGE.minAccountAgeDays,
            requireNonAnonymous: GLOBAL_EXCHANGE.requireNonAnonymous,
          },
          balance: ov ? ov.balance : null,
          usage: ov ? usageView(ov.counter, ov.domesticMonthPoints, day, month) : null,
          offers: routed.route === 'tremendous' ? routed.offers.map(publicOffer) : [],
          /* 8개국 전체 상품 미리보기 — English(Puffstar) 화면은 접속 나라와 상관없이 이 목록을 보여 준다.
             (공개 정보: 나라·액면가·필요 P·브랜드 이름뿐 — 교환은 여전히 서버 게이트·나라 라우팅이 판정한다.) */
          allOffers: OFFERS.map(publicOffer),
          history: ov ? ov.history.map(publicRecord) : [],
        });
      }

      /* ── ② reconcile: 보류된 주문 다시 확인 ── */
      if (action === 'reconcile') {
        if (!configured) return error(res, 503, '지금은 해외 기프트카드 교환을 준비하고 있어요', { code: 'NOT_CONFIGURED' });
        const out = await reconcilePending(store, getClient(), uid, nowMs, PENDING_CHECK_LIMIT);
        return res.status(200).json({ ok: true, ...out });
      }

      if (action !== 'redeem') return error(res, 400, '알 수 없는 요청이에요');

      /* ── ③ redeem: 포인트 차감 → Tremendous LINK 주문 ── */
      const offer = findOffer(String(body.offerId || ''));
      if (!offer) return error(res, 400, '상품을 찾을 수 없어요', { code: 'OFFER_NOT_FOUND' });
      if (routed.route === 'domestic') return error(res, 409, '한국에서는 국내 기프티콘 교환을 이용해 주세요.', { code: 'USE_DOMESTIC' });
      if (routed.route !== 'tremendous' || offer.country !== routed.country) return error(res, 400, '지금 있는 나라에서는 이 상품을 교환할 수 없어요.', { code: 'OFFER_NOT_AVAILABLE', country: routed.country });
      if (!configured) return error(res, 503, '지금은 해외 기프트카드 교환을 준비하고 있어요. 조금 뒤 다시 시도해 주세요', { code: keyMismatch ? 'KEY_ENV_MISMATCH' : 'NOT_CONFIGURED' });

      let sandboxTest = false;
      if (env === 'production') {
        if (!gate.open) return error(res, 503, '지금은 해외 기프트카드 교환을 준비하고 있어요. 조금 뒤 다시 시도해 주세요.', { code: 'GATE_CLOSED', reasons: gate.reasons });
      } else {
        if (!sandboxAllowed) return error(res, 403, '지금은 해외 기프트카드 교환을 시험하는 중이에요.', { code: 'SANDBOX_NOT_ALLOWED' });
        sandboxTest = true;
      }

      if (GLOBAL_EXCHANGE.requireNonAnonymous) {
        if (!signInProvider) return error(res, 403, '해외 기프트카드는 이메일로 가입한 계정에서만 받을 수 있어요.', { code: 'ACCOUNT_UNVERIFIED' });
        if (signInProvider === 'anonymous') return error(res, 403, '해외 기프트카드는 이메일로 가입한 계정에서만 받을 수 있어요.', { code: 'ACCOUNT_REQUIRES_SIGNIN' });
      }

      const client = getClient();
      const fund = await checkFunding(client, offer.denomination);
      if (!fund.ok) return error(res, 503, '지금은 해외 기프트카드를 준비하고 있어요. 조금 뒤 다시 시도해 주세요.', { code: fund.reason === 'FUNDING_LOW' ? 'FUNDING_LOW' : 'FUNDING_UNKNOWN' });

      const requestId = String(body.requestId || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 48) || randomBytes(16).toString('hex');
      const orderId = externalIdForRequest(requestId);
      const payload = buildOrderPayload({ externalId: orderId, offer, recipientName: 'Puffstar member', language: 'en' });

      const begun = await store.beginRedeem({ uid, orderId, requestId, offer, payload, day, month, limits: GLOBAL_EXCHANGE, now: nowMs });

      if (begun.kind === 'rejected') {
        const messages = {
          NOT_MEMBER: '기존 회원 등록이 먼저 필요해요',
          ACCOUNT_TOO_NEW: `해외 기프트카드는 가입 ${GLOBAL_EXCHANGE.minAccountAgeDays}일이 지난 계정부터 받을 수 있어요.`,
          INSUFFICIENT_POINTS: `포인트가 부족해요. ${offer.label}은(는) ${fmt(offer.points)}P가 필요해요.`,
          LIMIT_DAILY: `오늘은 이미 해외 기프트카드를 받았어요. 하루 ${GLOBAL_EXCHANGE.dailyMax}건까지 받을 수 있어요.`,
          LIMIT_MONTHLY_COUNT: `이번 달 해외 기프트카드 한도(${GLOBAL_EXCHANGE.monthlyMax}건)를 다 썼어요. 다음 달에 다시 만나요.`,
          LIMIT_MONTHLY_POINTS: `이번 달 기프티콘 교환 한도(${fmt(GLOBAL_EXCHANGE.monthlyMaxPoints)}P, 국내·해외 합산)를 넘어서 받을 수 없어요.`,
        };
        const status = begun.code === 'NOT_MEMBER' || begun.code === 'ACCOUNT_TOO_NEW' ? 403 : 409;
        const extra = { code: begun.code };
        if (begun.balance != null) extra.balance = begun.balance;
        if (begun.remaining != null) extra.remaining = begun.remaining;
        return error(res, status, messages[begun.code] || '지금은 교환할 수 없어요', extra);
      }
      if (begun.kind === 'mismatch') return error(res, 409, '요청 번호가 다른 상품에 이미 쓰였어요. 다시 시도해 주세요.', { code: 'REQUEST_CONFLICT' });

      const rec = begun.record;
      if (begun.kind === 'existing') {
        if (rec.status === 'issued') return res.status(200).json({ ok: true, already: true, testMode: sandboxTest, exchange: publicRecord(rec) });
        if (rec.status === 'failed') return res.status(409).json({ ok: false, code: 'ALREADY_FAILED', refunded: true, error: rec.errorMessage || '이 요청은 이미 실패했어요. 다시 시도해 주세요.', exchange: publicRecord(rec) });
        /* pending: 처음 호출이 끊겼을 수 있다 — 저장해 둔 같은 본문으로 다시 보낸다(멱등) */
      }
      const sendPayload = rec.payload || payload;

      let call;
      try { call = await client.createLinkOrder(sendPayload); } catch (e) { call = { status: 0, ok: false, network: true, error: String((e && e.message) || e) }; }
      const cls = classifyCreateResponse(call);

      if (cls === 'created' || cls === 'existing') {
        const parsed = parseOrder(call.json && call.json.order);
        if (parsed && parsed.link) {
          const done = await store.markIssued(uid, orderId, {
            tremendousOrderId: parsed.tremendousOrderId, rewardId: parsed.rewardId, link: parsed.link,
            expiresAt: parsed.expiresAt, feesUsd: parsed.payment.fees, totalUsd: parsed.payment.total,
          });
          return res.status(200).json({ ok: true, already: begun.kind === 'existing', testMode: sandboxTest, exchange: publicRecord(done) });
        }
        const p = await store.markPending(uid, orderId, { code: 'LINK_MISSING', message: PENDING_MESSAGE });
        return res.status(202).json({ ok: false, pending: true, code: 'LINK_PENDING', error: PENDING_MESSAGE, exchange: publicRecord(p) });
      }

      if (cls === 'rejected') {
        const done = await store.markFailed(uid, orderId, { code: orderErrorCode(call), message: orderErrorMessage(call) });
        return res.status(502).json({ ok: false, code: 'ORDER_FAILED', refunded: true, error: (done && done.errorMessage) || orderErrorMessage(call), exchange: publicRecord(done) });
      }

      if (cls === 'conflict') {
        /* 같은 external_id 로 다른 내용의 주문이 이미 있다 — 주문이 있을 수 있으니 환불하지 않고 보류 */
        const p = await store.markPending(uid, orderId, { code: 'EXTERNAL_ID_CONFLICT', message: PENDING_MESSAGE });
        return res.status(202).json({ ok: false, pending: true, code: 'ORDER_PENDING', error: PENDING_MESSAGE, exchange: publicRecord(p) });
      }

      /* ambiguous: 5xx·네트워크·알 수 없는 응답 */
      const out = await obtainLinkAfterAmbiguous(store, client, uid, rec, sendPayload);
      if (out.outcome === 'issued') return res.status(200).json({ ok: true, already: false, testMode: sandboxTest, exchange: publicRecord(out.record) });
      if (out.outcome === 'failed') return res.status(502).json({ ok: false, code: 'ORDER_FAILED', refunded: true, error: (out.record && out.record.errorMessage) || REFUNDED_MESSAGE, exchange: publicRecord(out.record) });
      return res.status(202).json({ ok: false, pending: true, code: 'ORDER_PENDING', error: (out.record && out.record.errorMessage) || PENDING_MESSAGE, exchange: publicRecord(out.record) });
    } catch (e) {
      console.error('tremendous-exchange failed', e.code || e.message);
      return error(res, e.status || 500, e.status ? e.message : '교환을 처리하지 못했어요. 잠시 뒤 다시 시도해 주세요');
    }
  };
}

export default createTremendousExchangeHandler();
