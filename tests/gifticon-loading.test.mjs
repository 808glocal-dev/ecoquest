/* 뽀송별 기프티콘 교환 로딩 멈춤 수정 점검 (2027-01-01 · 1.2.0 · feat/team-steps-120)
   iPhone 1.0.8 보고: '기프티콘 목록을 불러오고 있어요…' 에서 무한 로딩.
   원인: postGift() 안 await user.getIdToken() 이 AbortController 타임아웃 바깥에 있어,
         iOS WKWebView 에서 Firebase 토큰 갱신이 끝나지 않으면 요청 자체가 나가지 않았음.
   수정: ① getIdToken 을 최대 3.5초만 기다리고(늦거나 실패하면 토큰 없이 catalog 진행)
         ② load() 는 finally 로 항상 state.loading=false + render → 실패 시 [다시 불러오기] 버튼. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { GIFT_EXCHANGE, getTokenWithTimeout, postGift, loadGiftCatalog } from '../game/gifticon.js';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));
const jsonRes = (body, ok = true, status = 200) => ({ ok, status, json: async () => body });
const DOMESTIC_CATALOG = {
  ok: true, loggedIn: false, configured: true, testMode: true, pointValueKrw: 1,
  limits: { dailyMax: 1, monthlyMax: 2, monthlyMaxPoints: 10000 },
  balance: 0, usage: { day: '2027-01-01', dayCount: 0, month: '2027-01', monthCount: 0, monthPoints: 0 },
  products: [{ id: 'daiso-1000', emoji: '🛍️', name: '다이소 모바일금액권 1천원', points: 1000, priceKrw: 1000, validityDays: 60, brand: '다이소' }],
  history: [],
};

let JSDOM = null;
try { ({ JSDOM } = await import('jsdom')); } catch (e) { /* 없으면 건너뜀 */ }
const SKIP = JSDOM ? {} : { skip: 'jsdom 없음' };

test('토큰 대기 상한은 3.5초이고, load() 는 finally 로 로딩을 반드시 끝낸다(소스 점검)', () => {
  assert.equal(GIFT_EXCHANGE.tokenTimeoutMs, 3500);
  assert.ok(GIFT_EXCHANGE.tokenTimeoutMs <= 4000, '짧은 타임아웃');
  const src = read('../game/gifticon.js');
  assert(src.includes('export async function getTokenWithTimeout'), '토큰 타임아웃 도우미');
  /* 국내·해외 두 load() 모두 finally 에서 loading=false · render */
  const loads = src.match(/async function load\(\) \{[\s\S]*?\n  \}/g) || [];
  assert.equal(loads.length, 2, 'load() 두 곳(국내·해외)');
  for (const fn of loads) {
    assert.ok(fn.includes('finally {'), 'load() 에 finally');
    assert.ok(/state\.loading = false/.test(fn), 'finally 안에서 loading=false');
    assert.ok(fn.includes('render()'), '끝나면 다시 그려 [다시 불러오기] 가 보인다');
  }
  const catalog = src.slice(src.indexOf('export async function loadGiftCatalog'), src.indexOf('export async function redeemGift'));
  assert.ok(catalog.includes("action: 'catalog'") && catalog.includes('opts'), 'catalog 요청이 토큰 옵션을 넘긴다');
});

test('getTokenWithTimeout: 빨리 오면 토큰, 실패·멈춤이면 빈 문자열로 넘어간다', async () => {
  assert.equal(await getTokenWithTimeout({ getIdToken: async () => 'tok-1' }, 100), 'tok-1');
  assert.equal(await getTokenWithTimeout({ getIdToken: async () => { throw Error('network'); } }, 100), '');
  assert.equal(await getTokenWithTimeout({ getIdToken: () => { throw Error('sync'); } }, 100), '');
  assert.equal(await getTokenWithTimeout(null, 100), '');
  const t0 = Date.now();
  const never = await getTokenWithTimeout({ getIdToken: () => new Promise(() => {}) }, 30);
  const took = Date.now() - t0;
  assert.equal(never, '', '영원히 안 오는 토큰은 빈 문자열');
  assert.ok(took >= 25 && took < 500, `30ms 안에 포기 (${took}ms)`);
});

test('postGift: 토큰이 멈춰도 catalog 요청은 토큰 없이 곧바로 나간다', async () => {
  const calls = [];
  const prevFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => { calls.push({ url, init, body: JSON.parse(init.body) }); return jsonRes(DOMESTIC_CATALOG); };
  try {
    const user = { uid: 'u1', getIdToken: () => new Promise(() => {}) };   /* iOS WKWebView 에서 멈춘 상황 */
    const t0 = Date.now();
    const res = await postGift(user, { action: 'catalog' }, undefined, { tokenTimeoutMs: 25 });
    const took = Date.now() - t0;
    assert.equal(calls.length, 1, '요청이 실제로 나갔다');
    assert.equal(calls[0].url, GIFT_EXCHANGE.apiUrl);
    assert.equal(calls[0].body.action, 'catalog');
    assert.equal(calls[0].init.headers.Authorization, undefined, '토큰 없이 진행');
    assert.equal(calls[0].init.headers['Content-Type'], 'application/json');
    assert.equal(res.ok, true);
    assert.equal(res.data.products.length, 1);
    assert.ok(took < 600, `토큰 타임아웃(25ms) 뒤 바로 요청 (${took}ms)`);

    /* 토큰이 빨리 오면 그대로 Authorization 헤더를 붙인다 */
    await postGift({ uid: 'u1', getIdToken: async () => 'tok-9' }, { action: 'catalog' }, undefined, { tokenTimeoutMs: 100 });
    assert.equal(calls[1].init.headers.Authorization, 'Bearer tok-9');

    /* 토큰이 실패해도 catalog 는 진행한다 */
    const r3 = await loadGiftCatalog({ uid: 'u1', getIdToken: async () => { throw Error('token failed'); } }, { tokenTimeoutMs: 50 });
    assert.equal(calls.length, 3);
    assert.equal(calls[2].init.headers.Authorization, undefined);
    assert.equal(r3.ok, true);
  } finally { globalThis.fetch = prevFetch; }
});

test('postGift: fetch 가 응답하지 않아도 requestTimeoutMs 에서 끊겨 영원히 기다리지 않는다', async () => {
  const prevFetch = globalThis.fetch;
  let aborted = false;
  globalThis.fetch = (url, init) => new Promise((resolve, reject) => {
    const sig = init.signal;
    if (!sig) { reject(Error('signal 없음')); return; }
    if (sig.aborted) { aborted = true; reject(Object.assign(Error('Aborted'), { name: 'AbortError' })); return; }
    sig.addEventListener('abort', () => { aborted = true; reject(Object.assign(Error('Aborted'), { name: 'AbortError' })); });
  });
  try {
    const t0 = Date.now();
    await assert.rejects(() => postGift({ getIdToken: async () => 'tok' }, { action: 'catalog' }, undefined, { tokenTimeoutMs: 100, requestTimeoutMs: 40 }));
    const took = Date.now() - t0;
    assert.equal(aborted, true, 'AbortController 로 요청을 끊는다');
    assert.ok(took < 600, `40ms 안에 끊김 (${took}ms)`);
  } finally { globalThis.fetch = prevFetch; }
});

function helpers(doc) {
  const mkEl = (tag, cls, txt) => { const e = doc.createElement(tag); e.className = cls || ''; e.textContent = txt || ''; return e; };
  const mkBtn = (label, cb, o = {}) => { const b = doc.createElement('button'); b.type = 'button'; b.className = o.className || 'item'; b.textContent = label; b.disabled = !!o.disabled; b.addEventListener('click', cb); return b; };
  return { makeElement: mkEl, makeButton: mkBtn, makeParagraph: (t, c = 'note') => mkEl('p', c, t) };
}

test('화면(국내): 토큰이 멈춘 사용자도 3.5초 안에 목록이 뜬다 — 무한 로딩 재현 방지', SKIP, async () => {
  const dom = new JSDOM('<div id="root"></div>');
  const doc = dom.window.document; const root = doc.getElementById('root');
  const prevFetch = globalThis.fetch;
  globalThis.fetch = async () => jsonRes(DOMESTIC_CATALOG);
  try {
    const { mountGiftExchange } = await import('../game/gifticon.js');
    const ui = mountGiftExchange(root, {
      ...helpers(doc), getLang: () => 'ko', notify: () => {},
      getSession: () => ({ user: { uid: 'u1', getIdToken: () => new Promise(() => {}) } }),   /* 토큰 갱신이 멈춘 iOS 상태 */
      fetchProfile: async () => {}, ensureGuestSession: async () => {},
    });
    assert.match(root.textContent, /기프티콘 목록을 불러오고 있어요…/, '처음엔 로딩 문구');
    await tick(4200);
    assert.equal(ui.state.loading, false, '로딩이 끝났다');
    assert.ok(!root.textContent.includes('불러오고 있어요…'), '로딩 문구에 갇히지 않는다');
    assert.match(root.textContent, /다이소 모바일금액권/, '목록을 그렸다');
  } finally { globalThis.fetch = prevFetch; dom.window.close(); }
});

test('화면: 목록 요청이 실패하면 로딩 문구 대신 [다시 불러오기] 버튼이 보인다', SKIP, async () => {
  const dom = new JSDOM('<div id="root"></div>');
  const doc = dom.window.document; const root = doc.getElementById('root');
  const prevFetch = globalThis.fetch;
  let fail = true;
  globalThis.fetch = async () => { if (fail) throw Error('인터넷 연결을 확인해 주세요'); return jsonRes(DOMESTIC_CATALOG); };
  try {
    const { mountGiftExchange } = await import('../game/gifticon.js');
    const ui = mountGiftExchange(root, {
      ...helpers(doc), getLang: () => 'ko', notify: () => {},
      getSession: () => ({ user: { uid: 'u1', getIdToken: async () => 'tok' } }),
      fetchProfile: async () => {}, ensureGuestSession: async () => {},
    });
    await tick(700);
    assert.equal(ui.state.loading, false);
    assert.ok(!root.textContent.includes('불러오고 있어요…'), '로딩 문구가 사라졌다');
    assert.match(root.textContent, /연결이 잠시 끊겼어요\. 다시 불러와 주세요\./, 'Load failed 대신 친절한 한국어 안내');
    assert.ok(!/Load failed|Failed to fetch|TypeError/i.test(root.textContent), '영어 원문이 그대로 보이지 않는다');
    const retry = [...root.querySelectorAll('button')].find((b) => b.textContent === '다시 불러오기');
    assert.ok(retry, '[다시 불러오기] 버튼이 보인다');

    /* 다시 불러오기를 누르면 성공해서 목록이 나온다 */
    fail = false;
    retry.click();
    await tick(120);
    assert.equal(ui.state.loading, false);
    assert.match(root.textContent, /다이소 모바일금액권/, '재시도 뒤 목록 표시');
  } finally { globalThis.fetch = prevFetch; dom.window.close(); }
});


test("fetch 'Load failed'(WKWebView TypeError) 는 친절한 한국어로 바꾸고, 목록 요청은 한 번 자동 재시도한다", async () => {
  const prevFetch = globalThis.fetch;
  let n = 0;
  globalThis.fetch = async () => { n++; throw new TypeError('Load failed'); };
  try {
    /* 둘 다 끊기면: 재시도 1회(총 2번) 뒤 NETWORK 오류 + 한국어 안내 */
    await assert.rejects(() => loadGiftCatalog({ uid: 'u1', getIdToken: async () => 'tok' }, { retryDelayMs: 5 }),
      (e) => e.code === 'NETWORK' && e.message === '연결이 잠시 끊겼어요. 다시 불러와 주세요.');
    assert.equal(n, 2, '자동 재시도 1회 — 요청은 두 번 나간다');

    /* 첫 요청만 끊기면: 재시도에서 성공해 목록이 그대로 뜬다 */
    n = 0;
    globalThis.fetch = async () => { n++; if (n === 1) throw new TypeError('Load failed'); return jsonRes(DOMESTIC_CATALOG); };
    const cat = await loadGiftCatalog({ uid: 'u1', getIdToken: async () => 'tok' }, { retryDelayMs: 5 });
    assert.equal(n, 2);
    assert.equal(cat.products.length, 1, '두 번째 요청으로 목록을 받았다');
  } finally { globalThis.fetch = prevFetch; }
});

test('CORS: aicon-exchange·tremendous-exchange·pposong-steps 가 capacitor/ionic/https/http localhost 출처를 모두 허용한다', () => {
  for (const file of ['../api/aicon-exchange.js', '../lib/tremendous-exchange.js', '../api/pposong-steps.js']) {
    const src = read(file);
    for (const origin of ['capacitor://localhost', 'ionic://localhost', 'https://localhost', 'http://localhost', 'https://eco-quest.kr']) {
      assert.ok(src.includes(`'${origin}'`), file + ' 에 ' + origin + ' 출처');
    }
    assert.ok(src.includes("'Access-Control-Allow-Headers', 'Authorization, Content-Type'"), file + ' 허용 헤더');
    assert.ok(src.includes("'Access-Control-Allow-Methods', 'POST, OPTIONS'"), file + ' 허용 메서드');
    assert.ok(/req\.method === 'OPTIONS'/.test(src), file + ' OPTIONS 204 처리');
  }
});

test('CORS 동작: OPTIONS(preflight) 에 Origin 을 되돌려 주고, 허용 밖 출처에는 ACAO 를 붙이지 않는다', async () => {
  const { createAiconExchangeHandler } = await import('../api/aicon-exchange.js');
  const handler = createAiconExchangeHandler({ skipConfigCheck: true, verifyToken: async () => { throw Error('no'); } });
  for (const origin of ['capacitor://localhost', 'ionic://localhost', 'https://localhost', 'http://localhost', 'https://eco-quest.kr']) {
    const res = { code: 0, headers: {}, ended: false, status(c) { this.code = c; return this; }, json() { return this; }, end() { this.ended = true; return this; }, setHeader(k, v) { this.headers[String(k).toLowerCase()] = v; } };
    await handler({ method: 'OPTIONS', headers: { origin } }, res);
    assert.equal(res.code, 204, origin + ' OPTIONS 204');
    assert.equal(res.headers['access-control-allow-origin'], origin, origin + ' ACAO');
    assert.equal(res.headers['access-control-allow-headers'], 'Authorization, Content-Type');
    assert.equal(res.headers['access-control-allow-methods'], 'POST, OPTIONS');
  }
  const bad = { code: 0, headers: {}, ended: false, status(c) { this.code = c; return this; }, json() { return this; }, end() { this.ended = true; return this; }, setHeader(k, v) { this.headers[String(k).toLowerCase()] = v; } };
  await handler({ method: 'OPTIONS', headers: { origin: 'https://evil.example' } }, bad);
  assert.equal(bad.headers['access-control-allow-origin'], undefined, '허용 밖 출처는 ACAO 없음');
});

/* ── 2027-01-01 버그 수정(1.3.0): 자동 번역 차단 · degraded 목록 · 서버 방어 ── */
test('자동 번역 차단: game/index.html 이 notranslate(translate="no" + google meta)이고, gifticon.js?v=4 를 부른다', () => {
  const html = read('../game/index.html');
  assert.ok(/<html[^>]*lang="ko"[^>]*translate="no"/.test(html), 'html translate="no"');
  assert.ok(/<html[^>]*class="notranslate"|<html[^>]*notranslate/.test(html), 'html notranslate');
  assert.ok(html.includes('<meta name="google" content="notranslate">'), 'google notranslate meta');
  const main = read('../game/main.js');
  assert.ok(main.includes("from './gifticon.js?v=4'"), 'main.js gifticon.js v4');
});

test('화면(국내): 서버가 degraded(내 기록을 못 읽음)를 돌려주면 상품 목록은 보여 주고 [다시 불러오기] 를 둔다', SKIP, async () => {
  const dom = new JSDOM('<div id="root"></div>');
  const doc = dom.window.document; const root = doc.getElementById('root');
  const prevFetch = globalThis.fetch;
  globalThis.fetch = async () => jsonRes({ ...DOMESTIC_CATALOG, loggedIn: true, degraded: true, balance: null, usage: null });
  try {
    const { mountGiftExchange } = await import('../game/gifticon.js');
    const ui = mountGiftExchange(root, {
      ...helpers(doc), getLang: () => 'ko', notify: () => {},
      getSession: () => ({ user: { uid: 'u1', getIdToken: async () => 'tok' } }),
      fetchProfile: async () => {}, ensureGuestSession: async () => {},
    });
    await tick(60);
    assert.equal(ui.state.loading, false);
    assert.match(root.textContent, /다이소 모바일금액권/, '상품 목록은 그대로 보인다');
    assert.match(root.textContent, /지금은 내 포인트를 불러오지 못했어요/, '솔직한 안내');
    assert.ok([...root.querySelectorAll('button')].some((b) => b.textContent === '다시 불러오기'), '[다시 불러오기] 버튼');
    assert.ok(![...root.querySelectorAll('button')].some((b) => b.textContent === '교환'), '교환 버튼은 잠겨 있다');
  } finally { globalThis.fetch = prevFetch; dom.window.close(); }
});

test('서버 catalog: Firestore 가 실패(할당량 초과 등)해도 200 degraded:true + 상품 목록을 돌려준다', async () => {
  const { createAiconExchangeHandler } = await import('../api/aicon-exchange.js');
  const handler = createAiconExchangeHandler({
    skipConfigCheck: true, apiKey: 'test_sk_dummy', verifyToken: async () => ({ uid: 'u1' }),
    store: {
      listPending: async () => [],
      loadOverview: async () => { throw Object.assign(Error('Quota exceeded.'), { code: 8 }); },
    },
  });
  const res = { code: 0, body: null, headers: {}, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; }, end() { return this; }, setHeader(k, v) { this.headers[String(k).toLowerCase()] = v; } };
  await handler({ method: 'POST', headers: { authorization: 'Bearer tok' }, body: { action: 'catalog' } }, res);
  assert.equal(res.code, 200, '상품 목록은 즉시 200');
  assert.equal(res.body.ok, true);
  assert.equal(res.body.degraded, true);
  assert.ok(Array.isArray(res.body.products) && res.body.products.length >= 6, '상품 목록 유지');
  assert.equal(res.body.balance, null);
});

test('서버 catalog: 내 기록 읽기가 멈춰(무한 대기)도 4초 안에 200 degraded:true 로 돌아온다(해외 catalog 도 같다)', async () => {
  const { createAiconExchangeHandler } = await import('../api/aicon-exchange.js');
  const { createTremendousExchangeHandler } = await import('../lib/tremendous-exchange.js');
  const never = () => new Promise(() => {});
  const mkRes = () => ({ code: 0, body: null, headers: {}, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; }, end() { return this; }, setHeader(k, v) { this.headers[String(k).toLowerCase()] = v; } });
  const t0 = Date.now();
  const res = mkRes();
  const h1 = createAiconExchangeHandler({
    skipConfigCheck: true, apiKey: 'test_sk_dummy', verifyToken: async () => ({ uid: 'u1' }),
    store: { listPending: never, loadOverview: never },
  });
  await h1({ method: 'POST', headers: { authorization: 'Bearer tok' }, body: { action: 'catalog' } }, res);
  assert.equal(res.code, 200); assert.equal(res.body.degraded, true);
  assert.ok(res.body.products.length >= 6, '국내 상품 목록 200 degraded');
  assert.ok(Date.now() - t0 < 8000, '국내 catalog 가 오래 걸리지 않는다');
  const res2 = mkRes();
  const h2 = createTremendousExchangeHandler({
    skipConfigCheck: true, apiKey: 'sk_test_dummy', env: 'production', verifyToken: async () => ({ uid: 'u1' }),
    store: { listPending: never, loadOverview: never },
  });
  await h2({ method: 'POST', headers: { authorization: 'Bearer tok', 'x-vercel-ip-country': 'US' }, body: { action: 'catalog' } }, res2);
  assert.equal(res2.code, 200); assert.equal(res2.body.degraded, true);
  assert.ok(Array.isArray(res2.body.allOffers) && res2.body.allOffers.length > 0, '해외 8개국 목록 200 degraded');
});
