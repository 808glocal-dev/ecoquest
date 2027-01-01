/* 뽀송별 기프티콘 교환 — English(Puffstar) 화면의 해외 기프트카드(Tremendous) 분리 점검 (2027-01-01)
   - English(en) 화면: 다이소(aicon) 대신 POST /api/tremendous-exchange {action:'catalog'} 의 allOffers(8개국)를 그린다.
     · 게이트 닫힘(open:false·sandboxAllowed:false)이면 카탈로그만 보여 주고 교환 버튼은 잠근다(이유 코드는 화면에 안 찍는다).
     · open:true 또는 sandboxAllowed:true 일 때만 [Exchange] → 확인 → redeem(offerId·requestId) → 링크 표시.
   - 한국어(ko) 화면: 지금처럼 기존 국내 교환(/api/aicon-exchange, 다이소) 그대로.
   - 서버: catalog 응답에 8개국 전체 공개 목록(allOffers)이 실린다(한국에서 불러도 offers 는 비어 있고 allOffers 는 8개). */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createTremendousExchangeHandler } from '../lib/tremendous-exchange.js';
import { createMemoryStore } from './memory-store.mjs';

const read = (path) => fs.readFileSync(new URL(path, import.meta.url), 'utf8');
const GIFTICON = read('../game/gifticon.js');

test('gifticon.js 정적 점검: 해외 API 주소·allOffers·data-i18n-skip·교환 함수가 있다', () => {
  assert.ok(GIFTICON.includes("globalApiUrl: 'https://eco-quest.kr/api/tremendous-exchange'"), '해외 교환 API 주소');
  assert.ok(GIFTICON.includes("apiUrl: 'https://eco-quest.kr/api/aicon-exchange'"), '국내 교환 API 주소 유지');
  assert.ok(GIFTICON.includes('export async function loadGlobalCatalog'), 'loadGlobalCatalog');
  assert.ok(GIFTICON.includes('export async function redeemGlobalGift'), 'redeemGlobalGift');
  assert.ok(GIFTICON.includes("action: 'redeem', offerId, requestId"), 'redeem 요청(offerId·requestId)');
  assert.ok(GIFTICON.includes('export function mountGlobalGiftExchange'), '해외 화면 마운트');
  assert.ok(GIFTICON.includes("currentLang(deps) === 'en'"), 'English 화면 분기');
  assert.ok(GIFTICON.includes("container.setAttribute('data-i18n-skip', '')"), '해외 화면은 i18n 자동 번역을 건너뛰고 직접 English 문구를 씁니다');
  assert.ok(!GIFTICON.includes('gate.reasons'), '게이트 이유 코드를 화면에 노출하지 않는다');
  assert.ok(GIFTICON.includes('allOffers'), '8개국 allOffers 사용');
});

/* ── 서버: catalog 응답에 allOffers(8개국) ───────────────────────────────────── */
function mockRes() {
  return { code: 0, body: null, headers: {}, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; }, end() { return this; }, setHeader(k, v) { this.headers[String(k).toLowerCase()] = v; } };
}
const call = async (handler, body, country) => {
  const res = mockRes();
  await handler({ method: 'POST', headers: { 'x-vercel-ip-country': country }, body }, res);
  return res;
};

test('서버 catalog: 한국(KR)에서 불러도 allOffers 에 8개국 공개 상품이 실린다(offers 는 빈 목록 그대로)', async () => {
  const store = createMemoryStore({ users: { u1: { point: 1746, createdAt: Date.now() - 60 * 86400000 } } });
  const handler = createTremendousExchangeHandler({
    verifyToken: async () => ({ uid: 'u1', signInProvider: 'google.com' }), store,
    client: { async getFundingSources() { return { ok: true, status: 200, json: { funding_sources: [] } }; } },
    env: 'sandbox', apiKey: 'TEST_unit_key', skipConfigCheck: true, now: () => Date.parse('2027-01-01T17:00:00+09:00'),
  });
  const cat = await call(handler, { action: 'catalog' }, 'KR');
  assert.equal(cat.code, 200);
  assert.equal(cat.body.route, 'domestic');
  assert.deepEqual(cat.body.offers, [], '한국 라우팅의 offers 는 그대로 빈 목록');
  assert.equal(cat.body.allOffers.length, 8, 'allOffers 8개국');
  assert.deepEqual(cat.body.allOffers.map((o) => o.country), ['US', 'GB', 'DE', 'FR', 'SG', 'JP', 'AU', 'CA']);
  for (const o of cat.body.allOffers) {
    assert.deepEqual(Object.keys(o).sort(), ['brands', 'country', 'countryName', 'currency', 'denomination', 'id', 'label', 'points']);
    assert.ok(o.points > 0 && Array.isArray(o.brands) && o.brands.length > 0, o.id);
  }
  assert.equal(cat.body.open, false, '게이트는 여전히 닫힘');
  assert.equal(cat.body.sandboxAllowed, false);
});

/* ── 화면 동작(gifticon.js) ───────────────────────────────────────────────── */
let JSDOM = null;
try { ({ JSDOM } = await import('jsdom')); } catch (e) { /* 없으면 건너뜀 */ }
const SKIP = JSDOM ? {} : { skip: 'jsdom 없음' };
const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));
const jsonRes = (body, ok = true, status = 200) => ({ ok, status, json: async () => body });

const OFFERS = [
  { id: 'us-5', country: 'US', countryName: 'United States', currency: 'USD', denomination: 5, label: '$5 gift card', points: 7100, brands: ['Amazon.com', 'Starbucks US'] },
  { id: 'gb-5', country: 'GB', countryName: 'United Kingdom', currency: 'GBP', denomination: 5, label: '£5 gift card', points: 9100, brands: ['Amazon.co.uk'] },
  { id: 'de-5', country: 'DE', countryName: 'Deutschland', currency: 'EUR', denomination: 5, label: '5 € Geschenkkarte', points: 7600, brands: ['Amazon.de'] },
  { id: 'fr-5', country: 'FR', countryName: 'France', currency: 'EUR', denomination: 5, label: 'carte cadeau 5 €', points: 7600, brands: ['Amazon.fr'] },
  { id: 'sg-3', country: 'SG', countryName: 'Singapore', currency: 'SGD', denomination: 3, label: 'S$3 gift card', points: 3300, brands: ['7-Eleven'] },
  { id: 'jp-500', country: 'JP', countryName: 'Japan', currency: 'JPY', denomination: 500, label: '¥500 ギフトカード', points: 4400, brands: ['Amazon.jp'] },
  { id: 'au-5', country: 'AU', countryName: 'Australia', currency: 'AUD', denomination: 5, label: 'A$5 gift card', points: 4600, brands: ['Amazon.com.au'] },
  { id: 'ca-5', country: 'CA', countryName: 'Canada', currency: 'CAD', denomination: 5, label: 'C$5 gift card', points: 5000, brands: ['Amazon.ca'] },
];
const GLOBAL_CATALOG = {
  ok: true, loggedIn: true, configured: true, env: 'sandbox', sandbox: true, keyMismatch: false,
  country: 'KR', route: 'domestic', provider: 'aicon', open: false, sandboxAllowed: false,
  gate: { open: false, reasons: ['ENV_NOT_PRODUCTION', 'SWITCH_OFF', 'ADMOB_DATA_MISSING'] },
  supportedCountries: ['AU', 'CA', 'DE', 'FR', 'GB', 'JP', 'SG', 'AU', 'US'].filter((v, i, a) => a.indexOf(v) === i).sort(),
  pointValueKrw: 1, minPoints: 3300,
  limits: { dailyMax: 1, monthlyMax: 1, monthlyMaxPoints: 10000, minAccountAgeDays: 14, requireNonAnonymous: true },
  balance: 1746, usage: { day: '2027-01-01', dayCount: 0, month: '2027-01', monthCount: 0, monthPoints: 0, domesticMonthPoints: 0, combinedMonthPoints: 0 },
  offers: [], allOffers: OFFERS, history: [],
};
const DOMESTIC_CATALOG = {
  ok: true, loggedIn: true, configured: true, testMode: true, pointValueKrw: 1,
  limits: { dailyMax: 1, monthlyMax: 2, monthlyMaxPoints: 10000 },
  balance: 1746, usage: { day: '2027-01-01', dayCount: 0, month: '2027-01', monthCount: 0, monthPoints: 0 },
  products: [{ id: 'daiso-1000', emoji: '🛍️', name: '다이소 모바일금액권 1천원', points: 1000, priceKrw: 1000, validityDays: 60, brand: '다이소' }],
  history: [],
};

function helpers(doc) {
  const mkEl = (tag, cls, txt) => { const e = doc.createElement(tag); e.className = cls || ''; e.textContent = txt || ''; return e; };
  const mkBtn = (label, cb, o = {}) => { const b = doc.createElement('button'); b.type = 'button'; b.className = o.className || 'item'; b.textContent = label; b.disabled = !!o.disabled; b.addEventListener('click', cb); return b; };
  return { makeElement: mkEl, makeButton: mkBtn, makeParagraph: (t, c = 'note') => mkEl('p', c, t) };
}
const buttons = (root) => [...root.querySelectorAll('button')];
const buttonByText = (root, text) => buttons(root).find((b) => b.textContent === text);

test('English 화면 — 게이트 닫힘: 다이소 대신 8개국 Tremendous 카탈로그만 보여 주고 교환 버튼은 잠근다', SKIP, async () => {
  const dom = new JSDOM('<div id="root"></div>');
  const doc = dom.window.document; const root = doc.getElementById('root');
  const h = helpers(doc);
  const calls = []; const prevFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => { calls.push({ url, body: JSON.parse(init.body) }); return jsonRes(GLOBAL_CATALOG); };
  try {
    const { mountGiftExchange } = await import('../game/gifticon.js');
    const ui = mountGiftExchange(root, { ...h, getLang: () => 'en', notify: () => {}, getSession: () => ({ user: { uid: 'u1', getIdToken: async () => 'tok' } }), fetchProfile: async () => {}, ensureGuestSession: async () => {} });
    await tick();
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'https://eco-quest.kr/api/tremendous-exchange', 'English 화면은 해외 교환 API 를 부른다');
    assert.equal(calls[0].body.action, 'catalog');
    assert.equal(root.getAttribute('data-i18n-skip'), '', '해외 화면은 i18n 자동 번역을 건너뛴다');
    const text = root.textContent;
    assert.match(text, /My points 1,746P/);
    assert.match(text, /Today 0\/1 · this month 0\/1 · 0\/10,000P this month/);
    for (const o of OFFERS) {
      assert.ok(text.includes(o.countryName) && text.includes(o.label), o.id + ' 상품 표시');
      assert.ok(text.includes(o.points.toLocaleString('en-US') + 'P'), o.id + ' 필요 P 표시');
    }
    assert.ok(text.includes('Recipient chooses from: Amazon.com · Starbucks US'), '받는 사람이 고르는 브랜드 안내');
    assert.ok(text.includes('Overseas gift cards will open once ad revenue is confirmed'), '게이트 닫힘 안내(English)');
    assert.ok(text.includes('sandbox'), '지금이 시험(샌드박스) 환경이라는 안내');
    assert.ok(!text.includes('다이소') && !text.includes('Daiso'), '다이소 목록이 나오지 않는다');
    assert.ok(!text.includes('ENV_NOT_PRODUCTION') && !text.includes('SWITCH_OFF'), '게이트 이유 코드는 화면에 찍지 않는다');
    /* 게이트가 닫혀 있으면 상품마다 '아직 교환할 수 없어요' 안내만 붙는다(잠금). */
    assert.equal((text.match(/Not available yet/g) || []).length, 8, '상품 8개 모두 잠금 안내');
    assert.equal(buttons(root).filter((b) => b.textContent === 'Exchange' && !b.disabled).length, 0, '교환 버튼이 열리지 않는다');
    assert.equal(ui.state.data.open, false);
    assert.equal(ui.offers().length, 8);
  } finally { globalThis.fetch = prevFetch; dom.window.close(); }
});

test('English 화면 — open:true(게이트 열림): Exchange → 확인 → redeem(offerId·requestId) → 기프트카드 링크 표시', SKIP, async () => {
  const dom = new JSDOM('<div id="root"></div>');
  const doc = dom.window.document; const root = doc.getElementById('root');
  const h = helpers(doc);
  const calls = []; const notices = []; const prevFetch = globalThis.fetch;
  const OPEN = { ...GLOBAL_CATALOG, env: 'production', sandbox: false, open: true, route: 'tremendous', country: 'US', offers: [OFFERS[0]], balance: 20000 };
  const ISSUED = { orderId: 'ppg-abc123', offerId: 'us-5', country: 'US', currency: 'USD', denomination: 5, points: 7100, status: 'issued', link: 'https://www.tremendous.com/r/test-link-abc', expiresAt: '2028-01-01T09:59:59.999Z', createdAt: 1, day: '2027-01-01' };
  globalThis.fetch = async (url, init) => {
    const body = JSON.parse(init.body); calls.push({ url, body });
    if (body.action === 'catalog') return jsonRes(calls.some((c) => c.body.action === 'redeem') ? OPEN : OPEN);
    if (body.action === 'redeem') return jsonRes({ ok: true, exchange: ISSUED });
    return jsonRes({ ok: true });
  };
  try {
    const { mountGiftExchange } = await import('../game/gifticon.js');
    mountGiftExchange(root, { ...h, getLang: () => 'en', notify: (m) => notices.push(m), getSession: () => ({ user: { uid: 'u1', getIdToken: async () => 'tok' } }), fetchProfile: async () => {}, ensureGuestSession: async () => {} });
    await tick();
    const exBtn = buttonByText(root, 'Exchange');
    assert.ok(exBtn && !exBtn.disabled, '게이트가 열리면 Exchange 버튼이 살아난다');
    exBtn.click();
    assert.match(root.textContent, /Once exchanged it cannot be cancelled or returned to points\. Send the link to your recipient\./);
    const okBtn = buttonByText(root, 'Yes, exchange');
    assert.ok(okBtn && !okBtn.disabled, '확인 버튼');
    okBtn.click();
    await tick(40);
    const redeem = calls.find((c) => c.body.action === 'redeem');
    assert.ok(redeem, 'redeem 요청');
    assert.equal(redeem.url, 'https://eco-quest.kr/api/tremendous-exchange');
    assert.equal(redeem.body.offerId, 'us-5');
    assert.match(redeem.body.requestId, /^[0-9a-f]{32}$/, '요청마다 새 requestId(멱등)');
    assert.match(root.textContent, /You got your gift card link!/);
    assert.ok(root.textContent.includes('https://www.tremendous.com/r/test-link-abc'), '받은 링크 표시');
    assert.ok(buttonByText(root, 'Open link') && buttonByText(root, 'Copy'), '링크 열기·복사 버튼');
    assert.ok(root.textContent.includes('Valid until 2028-01-01'), '유효기간');
    assert.ok(notices.some((m) => /got the overseas gift card link/.test(m)));
  } finally { globalThis.fetch = prevFetch; dom.window.close(); }
});

test('English 화면 — sandboxAllowed:true(허용 uid 시험 교환): 시험 모드 안내와 함께 교환이 열린다', SKIP, async () => {
  const dom = new JSDOM('<div id="root"></div>');
  const doc = dom.window.document; const root = doc.getElementById('root');
  const h = helpers(doc);
  const prevFetch = globalThis.fetch;
  globalThis.fetch = async () => jsonRes({ ...GLOBAL_CATALOG, sandboxAllowed: true, balance: 20000 });
  try {
    const { mountGiftExchange } = await import('../game/gifticon.js');
    mountGiftExchange(root, { ...h, getLang: () => 'en', notify: () => {}, getSession: () => ({ user: { uid: 'u1', getIdToken: async () => 'tok' } }), fetchProfile: async () => {}, ensureGuestSession: async () => {} });
    await tick();
    assert.match(root.textContent, /Test \(sandbox\) mode — no real money is charged and the link is for testing only\./);
    const ex = buttons(root).filter((b) => b.textContent === 'Exchange');
    assert.equal(ex.length, 8);
    assert.ok(ex.every((b) => !b.disabled), '허용된 시험 교환은 8개국 모두 버튼이 열린다');
  } finally { globalThis.fetch = prevFetch; dom.window.close(); }
});

test('한국어 화면 — 기존 국내 교환(aicon·다이소) 그대로', SKIP, async () => {
  const dom = new JSDOM('<div id="root"></div>');
  const doc = dom.window.document; const root = doc.getElementById('root');
  const h = helpers(doc);
  const calls = []; const prevFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => { calls.push({ url, body: JSON.parse(init.body) }); return jsonRes(DOMESTIC_CATALOG); };
  try {
    const { mountGiftExchange } = await import('../game/gifticon.js');
    mountGiftExchange(root, { ...h, getLang: () => 'ko', notify: () => {}, getSession: () => ({ user: { uid: 'u1', getIdToken: async () => 'tok' } }), fetchProfile: async () => {}, ensureGuestSession: async () => {} });
    await tick();
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'https://eco-quest.kr/api/aicon-exchange', '한국어 화면은 국내 교환 API 그대로');
    assert.match(root.textContent, /다이소 모바일금액권 1천원/);
    assert.match(root.textContent, /내 포인트 1,746P/);
    assert.ok(!root.hasAttribute('data-i18n-skip'), '국내 화면은 i18n 번역 그대로');
  } finally { globalThis.fetch = prevFetch; dom.window.close(); }
});

test('언어 판단 — 앱 언어(저장값)를 먼저 읽고, Chrome 자동 번역으로 오염된 <html lang> 에 속지 않는다', SKIP, async () => {
  const dom = new JSDOM('<div id="root"></div>');
  const doc = dom.window.document; doc.documentElement.setAttribute('lang', 'en');
  const root = doc.getElementById('root');
  const h = helpers(doc);
  const calls = []; const prevFetch = globalThis.fetch; const prevDoc = globalThis.document;
  globalThis.document = doc;
  const saved = { v: 'ko' };
  const prevLs = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  globalThis.localStorage = { getItem: (k) => (k === 'pposong.lang.v1' ? saved.v : null), setItem: () => {} };
  globalThis.fetch = async (url, init) => { calls.push({ url, body: JSON.parse(init.body) }); return jsonRes(GLOBAL_CATALOG); };
  try {
    const { mountGiftExchange } = await import('../game/gifticon.js');
    /* 앱 언어가 한국어인데 <html lang> 만 'en'(자동 번역 오염) → 국내 화면이어야 한다 */
    mountGiftExchange(root, { ...h, notify: () => {}, getSession: () => ({ user: null }), fetchProfile: async () => {}, ensureGuestSession: async () => {} });
    await tick();
    assert.equal(calls[0].url, 'https://eco-quest.kr/api/aicon-exchange', '앱 언어 ko + 오염된 html lang=en 이어도 국내 화면');
    /* 앱 언어가 English → 해외 화면 */
    saved.v = 'en'; calls.length = 0;
    mountGiftExchange(root, { ...h, notify: () => {}, getSession: () => ({ user: null }), fetchProfile: async () => {}, ensureGuestSession: async () => {} });
    await tick();
    assert.equal(calls[0].url, 'https://eco-quest.kr/api/tremendous-exchange', '앱 언어 en 이면 해외 화면');
    /* deps.getLang 이 있으면 그것이 최우선(저장값·html lang 보다 먼저) */
    saved.v = 'en'; calls.length = 0;
    mountGiftExchange(root, { ...h, getLang: () => 'ko', notify: () => {}, getSession: () => ({ user: null }), fetchProfile: async () => {}, ensureGuestSession: async () => {} });
    await tick();
    assert.equal(calls[0].url, 'https://eco-quest.kr/api/aicon-exchange', 'deps.getLang ko 가 최우선');
  } finally { globalThis.fetch = prevFetch; if (prevLs) Object.defineProperty(globalThis, 'localStorage', prevLs); else delete globalThis.localStorage; if (prevDoc === undefined) delete globalThis.document; else globalThis.document = prevDoc; dom.window.close(); }
});
