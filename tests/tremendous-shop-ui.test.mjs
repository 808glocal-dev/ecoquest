/* /shop/ 해외(Tremendous)·국내(aicon) 안전 분기 점검 (2026-12-30)
   - /shop/ 이 POST /api/tremendous-exchange {action:'catalog'} 의 route 로 화면을 가르는지
     (domestic → 지금 국내 교환 그대로 / tremendous → 해외 섹션 / unsupported·unknown → 상품 없이 안내 / 오류 → 국내 기본값)
   - 게이트가 닫힌 응답(open:false, sandboxAllowed:false)이면 교환 버튼이 잠기고,
     sandboxAllowed:true 일 때만 시험 교환이 살아나는지
   - 교환(redeem) 200 이면 링크와 '기프트카드 링크 열기'·'복사' 버튼이 나오는지
   jsdom 이 있으면 실제로 shop/index.html 스크립트를 그려서 확인하고, 없으면 그 부분은 건너뜁니다. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (path) => fs.readFileSync(new URL(path, import.meta.url), 'utf8');
const SHOP = read('../shop/index.html');

test('shop/index.html: 해외 API 주소와 catalog·redeem·offerId 를 쓰고 국내 API 는 그대로 남는다', () => {
  assert.ok(SHOP.includes('/api/tremendous-exchange'), '해외 교환 API 주소');
  assert.ok(SHOP.includes('/api/aicon-exchange'), '국내 교환 API 주소 유지');
  assert.ok(SHOP.includes("postGlobal({ action: 'catalog' })"), 'catalog 요청');
  assert.ok(SHOP.includes("action: 'redeem', offerId: o.id"), 'redeem 요청(offerId)');
  assert.ok(SHOP.includes('requestId: newRequestId()'), '요청마다 requestId(멱등)');
});

test('shop/index.html: route 로 domestic / tremendous(global) / unsupported / unknown 을 가른다', () => {
  assert.ok(SHOP.includes('function routeKind(route)'), 'routeKind 분기 함수');
  assert.ok(SHOP.includes("route === 'domestic'"), 'domestic 분기');
  assert.ok(SHOP.includes("route === 'tremendous' || route === 'global'"), '해외 분기(tremendous/global)');
  assert.ok(SHOP.includes("route === 'unsupported'"), 'unsupported 분기');
  assert.ok(SHOP.includes("const mode = tr ? routeKind(tr.route) : 'domestic'"), '해외 API 오류 시 국내 기본값');
});

test('shop/index.html: 해외 교환 버튼은 open 또는 sandboxAllowed 일 때만 열린다', () => {
  assert.ok(SHOP.includes('if (!d.configured) return { can: false'), '설정 전에는 잠금');
  assert.ok(SHOP.includes('if (d.open) return { can: true'), '게이트 열림일 때만');
  assert.ok(SHOP.includes('if (d.sandboxAllowed) return { can: true, sandbox: true'), '샌드박스 시험 허용');
  assert.ok(SHOP.includes('광고 수익이 확인되면 열려요'), '게이트 닫힘 안내 문구');
  assert.ok(SHOP.includes('b.disabled = !avail.can || !!reason || !!state.globalBusy'), '버튼 잠금');
  /* 게이트 이유 코드(gate.reasons)를 화면에 그대로 찍지 않는다 */
  assert.ok(!SHOP.includes('gate.reasons'), '이유 코드를 화면에 노출하지 않는다');
});

test('shop/index.html: 해외 섹션은 data-i18n-skip 이라 문구를 JS 가 현재 언어로 쓴다', () => {
  assert.ok(SHOP.includes('id="globalSection" data-i18n-skip'), 'globalSection');
  assert.ok(SHOP.includes('function L(ko, en)'), '언어 선택 헬퍼');
  assert.ok(SHOP.includes('getLang'), 'game/i18n.js 의 현재 언어');
});

/* ── Vercel Hobby 12함수 한도 대응(2026-12-30): /api/tremendous-exchange 는 rewrite 로 aicon-exchange 한 함수가 받는다 ── */
test('배포: /api/tremendous-exchange 는 vercel.json rewrite 로 /api/aicon-exchange?exchange=tremendous 에 들어간다', () => {
  const vercel = JSON.parse(read('../vercel.json'));
  const rw = (vercel.rewrites || []).find((r) => r.source === '/api/tremendous-exchange');
  assert.ok(rw, 'rewrite 규칙');
  assert.equal(rw.destination, '/api/aicon-exchange?exchange=tremendous');
});

test('배포: api/ 서버리스 함수는 12개 이하 — 해외 핸들러는 lib/tremendous-exchange.js 에 있다', () => {
  const files = fs.readdirSync(new URL('../api', import.meta.url)).filter((f) => /\.(?:js|mjs|ts)$/.test(f));
  assert.ok(files.length <= 12, 'Hobby 플랜 한도 12개: ' + files.length + '개 — ' + files.join(', '));
  assert.ok(!files.includes('tremendous-exchange.js'), 'api/ 에 따로 두면 13번째 함수가 된다');
  assert.ok(fs.existsSync(new URL('../lib/tremendous-exchange.js', import.meta.url)), 'lib/tremendous-exchange.js');
  const api = read('../api/aicon-exchange.js');
  assert.ok(api.includes("from '../lib/tremendous-exchange.js'"), '해외 핸들러 import');
  assert.ok(api.includes('export function isTremendousRequest(req)'), '분기 함수');
  assert.ok(api.includes('export function createAiconExchangeHandler'), '국내 핸들러 export 유지');
});

test('배포: isTremendousRequest — exchange=tremendous 또는 tremendous-exchange 경로만 해외로 보낸다', async () => {
  const { isTremendousRequest } = await import('../api/aicon-exchange.js');
  assert.equal(isTremendousRequest({ query: { exchange: 'tremendous' }, url: '/api/aicon-exchange?exchange=tremendous' }), true);
  assert.equal(isTremendousRequest({ query: {}, url: '/api/tremendous-exchange' }), true);
  assert.equal(isTremendousRequest({ query: {}, url: '/api/aicon-exchange' }), false);
  assert.equal(isTremendousRequest({ query: { action: 'catalog' }, url: '/api/aicon-exchange?exchange=domestic' }), false);
  assert.equal(isTremendousRequest({}), false);
});

let JSDOM = null;
try { ({ JSDOM } = await import('jsdom')); } catch (e) { /* 없으면 건너뜀 */ }
const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));
const SKIP = JSDOM ? {} : { skip: 'jsdom 없음' };

const GLOBAL_CATALOG = {
  ok: true, loggedIn: true, configured: true, env: 'sandbox', sandbox: true, keyMismatch: false,
  country: 'US', route: 'tremendous', provider: 'tremendous',
  open: false, sandboxAllowed: false,
  gate: { open: false, reasons: ['ENV_NOT_PRODUCTION', 'SWITCH_OFF', 'ADMOB_DATA_MISSING'] },
  supportedCountries: ['AU', 'CA', 'DE', 'FR', 'GB', 'JP', 'SG', 'US'],
  pointValueKrw: 1, minPoints: 3300,
  limits: { dailyMax: 1, monthlyMax: 1, monthlyMaxPoints: 10000, minAccountAgeDays: 14, requireNonAnonymous: true },
  balance: 12000,
  usage: { day: '2026-12-30', dayCount: 0, month: '2026-12', monthCount: 0, monthPoints: 0, domesticMonthPoints: 0, combinedMonthPoints: 0 },
  offers: [{ id: 'us-5', country: 'US', countryName: 'United States', currency: 'USD', denomination: 5, label: '$5 gift card', points: 7100, brands: ['Amazon.com', 'Starbucks'] }],
  history: [],
};
const DOMESTIC_CATALOG = {
  ok: true, loggedIn: true, configured: true, testMode: true, pointValueKrw: 1,
  limits: { dailyMax: 1, monthlyMax: 2, monthlyMaxPoints: 10000 },
  balance: 20000,
  usage: { day: '2026-12-30', dayCount: 0, month: '2026-12', monthCount: 0, monthPoints: 0 },
  products: [{ id: 'daiso-1000', emoji: '🛒', brand: '다이소', name: '다이소 모바일금액권 1,000원', points: 1000, priceKrw: 1000, validityDays: 60 }],
  history: [],
};

function makeFetch(handler) {
  const calls = [];
  const fn = async (url, init) => {
    const body = init && init.body ? JSON.parse(init.body) : {};
    const auth = (init && init.headers && init.headers.Authorization) || null;
    const u = String(url);
    calls.push({ url: u, body, auth });
    const r = (await handler(u, body, calls)) || { status: 404, body: { error: 'not found' } };
    return { ok: r.status >= 200 && r.status < 300, status: r.status, json: async () => r.body };
  };
  fn.calls = calls;
  return fn;
}

const dataUrl = (code) => 'data:text/javascript;base64,' + Buffer.from(code).toString('base64');
/* jsdom 안에서는 gstatic 의 Firebase 모듈을 못 부르므로, 같은 모양의 가짜 모듈을 data URL 로 끼웁니다. */
const FB_APP_STUB = dataUrl("export const getApps = () => []; export const initializeApp = () => ({});");
const FB_AUTH_STUB = dataUrl(`
  export const getAuth = () => ({});
  export const getRedirectResult = () => Promise.resolve(null);
  export const onAuthStateChanged = (auth, cb) => { setTimeout(() => cb({ uid: 'u-test', displayName: '테스터', getIdToken: async () => 'tok-test' }), 0); };
  export class GoogleAuthProvider { setCustomParameters() {} }
  export const signInWithRedirect = async () => {};
  export const signOut = async () => {};
`);

function loadShop(fetchFn) {
  const html = SHOP.replace(/<script type="module">[\s\S]*?<\/script>/, '');
  const m = SHOP.match(/<script type="module">([\s\S]*?)<\/script>/);
  assert.ok(m, 'shop/index.html 모듈 스크립트');
  /* game/i18n.js 는 브라우저용 모듈이라 여기서는 번역층을 비워 끼웁니다(한국어 기본). */
  const code = m[1].replace(
    /^import\s+\{[^}]*\}\s+from\s+'[^']+';?\s*$/m,
    "const initI18n = () => {}; const getLang = () => 'ko';"
  )
    .replace("'https://www.gstatic.com/firebasejs/' + FB_VER + '/firebase-app.js'", JSON.stringify(FB_APP_STUB))
    .replace("'https://www.gstatic.com/firebasejs/' + FB_VER + '/firebase-auth.js'", JSON.stringify(FB_AUTH_STUB));
  assert.ok(!/^\s*import\s/m.test(code), 'import 줄을 비움');
  const dom = new JSDOM(html, { runScripts: 'outside-only', url: 'https://eco-quest.kr/shop/' });
  dom.window.fetch = fetchFn;
  dom.window.eval(code);
  return dom;
}

test('화면: 해외 나라(route:tremendous)이고 게이트가 닫혀 있으면 해외 안내만, 교환 버튼은 잠긴다 — 국내 API 는 부르지 않는다', SKIP, async () => {
  let aiconCalls = 0;
  const fetchFn = makeFetch((url, body) => {
    if (url.endsWith('/api/tremendous-exchange') && body.action === 'catalog') return { status: 200, body: GLOBAL_CATALOG };
    if (url.endsWith('/api/aicon-exchange')) { aiconCalls++; return { status: 200, body: DOMESTIC_CATALOG }; }
    return null;
  });
  const dom = loadShop(fetchFn);
  try {
    await tick(30);
    const doc = dom.window.document;
    assert.equal(doc.getElementById('globalSection').hidden, false, '해외 섹션 보임');
    assert.equal(doc.getElementById('giftGrid').hidden, true, '국내 상품 숨김');
    assert.equal(doc.getElementById('domesticTitle').hidden, true, '국내 제목 숨김');
    const gs = doc.getElementById('globalSection');
    assert.match(gs.textContent, /해외 기프트카드 · United States \(US\)/);
    assert.match(gs.textContent, /\$5 gift card/);
    assert.match(gs.textContent, /7,100P/);
    assert.match(gs.textContent, /Amazon\.com · Starbucks/);
    assert.match(gs.textContent, /광고 수익이 확인되면 열려요/);
    const btn = [...gs.querySelectorAll('button')].find((b) => /교환/.test(b.textContent));
    assert.ok(btn, '교환 버튼이 있다');
    assert.equal(btn.disabled, true, '게이트 닫힘 — 교환 버튼이 잠겨 있다');
    assert.equal(aiconCalls, 0, '해외 나라에서는 국내 aicon API 를 부르지 않는다');
    assert.equal(fetchFn.calls.filter((c) => c.url.endsWith('/api/tremendous-exchange') && c.body.action === 'catalog').length >= 1, true);
  } finally { dom.window.close(); }
});

test('화면: 국내(route:domestic)면 지금처럼 국내 교환 화면만 보여 준다', SKIP, async () => {
  const fetchFn = makeFetch((url, body) => {
    if (url.endsWith('/api/tremendous-exchange')) return { status: 200, body: { ok: true, loggedIn: true, configured: true, env: 'sandbox', sandbox: true, route: 'domestic', provider: 'aicon', country: 'KR', offers: [], history: [], gate: { open: false, reasons: ['ENV_NOT_PRODUCTION'] }, limits: { dailyMax: 1, monthlyMax: 1, monthlyMaxPoints: 10000 } } };
    if (url.endsWith('/api/aicon-exchange')) return { status: 200, body: DOMESTIC_CATALOG };
    return null;
  });
  const dom = loadShop(fetchFn);
  try {
    await tick(30);
    const doc = dom.window.document;
    assert.equal(doc.getElementById('globalSection').hidden, true, '해외 섹션 숨김');
    assert.equal(doc.getElementById('giftGrid').hidden, false, '국내 상품 보임');
    assert.equal(doc.getElementById('domesticTitle').hidden, false, '국내 제목 보임');
    assert.match(doc.getElementById('giftGrid').textContent, /다이소 모바일금액권 1,000원/);
    assert.equal(fetchFn.calls.filter((c) => c.url.endsWith('/api/aicon-exchange')).length >= 1, true, '국내 API 를 부른다');
  } finally { dom.window.close(); }
});

test('화면: 지원하지 않는 나라(route:unsupported)면 상품 없이 안내만', SKIP, async () => {
  let aiconCalls = 0;
  const fetchFn = makeFetch((url, body) => {
    if (url.endsWith('/api/tremendous-exchange')) return { status: 200, body: { ...GLOBAL_CATALOG, country: 'BR', route: 'unsupported', provider: null, offers: [] } };
    if (url.endsWith('/api/aicon-exchange')) { aiconCalls++; return { status: 200, body: DOMESTIC_CATALOG }; }
    return null;
  });
  const dom = loadShop(fetchFn);
  try {
    await tick(30);
    const doc = dom.window.document;
    assert.equal(doc.getElementById('globalSection').hidden, true);
    assert.equal(doc.getElementById('giftGrid').hidden, true);
    assert.equal(doc.getElementById('domesticTitle').hidden, true);
    assert.match(doc.getElementById('noticeBox').textContent, /아직 기프티콘 교환을 준비하고 있지 않아요/);
    assert.equal(aiconCalls, 0);
  } finally { dom.window.close(); }
});

test('화면: 해외 API 를 읽지 못하면 국내 화면을 그대로 보여 준다(안전한 기본값)', SKIP, async () => {
  const fetchFn = makeFetch((url, body) => {
    if (url.endsWith('/api/tremendous-exchange')) return { status: 500, body: { error: 'fail' } };
    if (url.endsWith('/api/aicon-exchange')) return { status: 200, body: DOMESTIC_CATALOG };
    return null;
  });
  const dom = loadShop(fetchFn);
  try {
    await tick(30);
    const doc = dom.window.document;
    assert.equal(doc.getElementById('giftGrid').hidden, false);
    assert.match(doc.getElementById('giftGrid').textContent, /다이소 모바일금액권 1,000원/);
  } finally { dom.window.close(); }
});

test('화면: 샌드박스 시험 허용(sandboxAllowed)이면 교환 버튼이 살아나고, 200 이면 링크와 열기·복사 버튼을 보여 준다', SKIP, async () => {
  const ISSUED = {
    orderId: 'ppg-test', offerId: 'us-5', country: 'US', currency: 'USD', denomination: 5, points: 7100, status: 'issued',
    link: 'https://testflight.tremendous.com/rewards/payout/test-link-abc', expiresAt: '2028-01-01T09:59:59.999Z', createdAt: 1, day: '2026-12-30',
  };
  let redeemCalls = 0;
  const fetchFn = makeFetch((url, body) => {
    if (url.endsWith('/api/tremendous-exchange') && body.action === 'catalog') {
      return { status: 200, body: { ...GLOBAL_CATALOG, sandboxAllowed: true } };
    }
    if (url.endsWith('/api/tremendous-exchange') && body.action === 'redeem') {
      redeemCalls++;
      return { status: 200, body: { ok: true, already: false, testMode: true, exchange: ISSUED } };
    }
    return null;
  });
  const dom = loadShop(fetchFn);
  try {
    await tick(30);
    const doc = dom.window.document;
    const gs = doc.getElementById('globalSection');
    assert.match(gs.textContent, /테스트\(샌드박스\) 링크로 시험 교환 중이에요/);
    assert.match(gs.textContent, /테스트 링크 \(샌드박스\)/);
    const btn = [...gs.querySelectorAll('button')].find((b) => b.textContent === '교환하기');
    assert.ok(btn, '교환하기 버튼');
    assert.equal(btn.disabled, false, '샌드박스 시험 허용 — 버튼 살아남');

    btn.click();
    await tick(10);
    const sheet = doc.getElementById('sheet');
    assert.equal(sheet.hidden, false, '바텀 시트 열림');
    const confirm = [...sheet.querySelectorAll('button')].find((b) => b.textContent === '네, 교환할게요');
    assert.ok(confirm, '확인 버튼');
    assert.equal(confirm.disabled, false);
    confirm.click();
    await tick(40);
    assert.equal(redeemCalls, 1, 'redeem 한 번');
    const redeem = fetchFn.calls.find((c) => c.body.action === 'redeem');
    assert.equal(redeem.body.offerId, 'us-5');
    assert.match(redeem.body.requestId, /^[0-9a-f]{32}$/, '요청마다 새 requestId');
    assert.match(sheet.textContent, /https:\/\/testflight\.tremendous\.com\/rewards\/payout\/test-link-abc/);
    assert.ok([...sheet.querySelectorAll('button')].find((b) => b.textContent === '기프트카드 링크 열기'), '링크 열기 버튼');
    assert.ok([...sheet.querySelectorAll('button')].find((b) => b.textContent === '복사'), '복사 버튼');
    assert.match(sheet.textContent, /테스트\(샌드박스\) 링크예요/);
  } finally { dom.window.close(); }
});
