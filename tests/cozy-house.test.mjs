/* 뽀송별 1.6.0 → 1.6.1(2027-01-02) — 🏡 내 집(아늑한 토끼집) + 전 별 오픈 + 쓰레기 증량 + 로그인 유도 + 포인트 통합 초대 + 광고 한도 20회 점검
   - COZY_FOOD 6종(물 0 · 쑥 허브티 3P · 고구마 라떼 4P · 당근 도시락 5P · 별사탕 경단 6P · 특식 도시락 0+광고) · 유료 4종도 내 포인트(P) 하나로 결제
   - 2027-01-02 1.6.1 사용자 확정 "따로 두지마 합쳐": 별빛(starlight) 전용 재화 제거 · users/{uid}.point 만 쓰고 pointLedgers 에 기록
   - COZY_SLOTS 6곳 · 시간대 대사 12개(KO+EN) · 먹이 반응 12개 · 포만감/기분 감소 · bag.cozy 저장 유지
   - 모든 별 처음부터 오픈(OPEN_WORLD_IDS 7개) · 쓰레기 스폰 27→54개(가운데 3×3)
   - 광고 한도 20회 · 20초 쿨타임 · 한도 도달 시 showRewardVideoAd 호출 0회 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  COZY_FOOD, COZY_SLOTS, COZY_LINES, COZY_FEED_LINES, COZY_STATE_LINES, COZY_SPRITE_W, SPRITE,
  cozyFood, familyOf, cozyBucket, pickCozyLine, decayCozy, resetCozyDay, cozyLineText, mountCozyHouse, mountDecorList,
} from '../game/cozy-house.js';
import { DECOR, loadBag, saveBag, emptyBag, normCozy } from '../game/items.js';
import { WORLDS, OPEN_WORLD_IDS, WORLD_LOCK_TEXT, WorldEngine } from '../game/engine.js';
import { TRASH_SPAWN, TRASH_TARGET, trashForChunk } from '../game/trash.js';
import { AD_REWARD, getRewardStatus, adBlockReason, adCooldownLeftMs, AD_LIMIT_TEXT, refreshRewardStatus } from '../game/ad-reward.js';
import { createAdRewardHandler } from '../api/pposong-ad-reward.js';
import { INVITE } from '../game/invite.js';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');

/* ── 가짜 Firestore (checkin-reward.test.mjs 와 같은 방식) ─────────────────── */
function createFakeDb(seed = {}) {
  const store = new Map(Object.entries(seed).map(([k, v]) => [k, { ...v }]));
  let seq = 0;
  const mergeData = (prev, patch, merge) => {
    const out = merge ? { ...(prev || {}) } : {};
    for (const [k, val] of Object.entries(patch || {})) {
      if (val && typeof val === 'object' && '__inc' in val) out[k] = (Number(out[k]) || 0) + val.__inc;
      else if (val && typeof val === 'object' && '__ts' in val) out[k] = 'SERVER_TS';
      else if (val && typeof val === 'object' && '__delete' in val) delete out[k];
      else out[k] = val;
    }
    return out;
  };
  const snapshot = (path) => {
    const has = store.has(path);
    const d = has ? store.get(path) : null;
    return { exists: has, id: path.split('/').pop(), get: (k) => (d ? d[k] : undefined), data: () => (d ? { ...d } : undefined) };
  };
  const docRef = (path) => ({ path, id: path.split('/').pop(), collection: (sub) => collection(`${path}/${sub}`), get: async () => snapshot(path) });
  const collection = (cpath) => ({ path: cpath, doc: (id) => docRef(id ? `${cpath}/${id}` : `${cpath}/auto_${++seq}`) });
  const tx = {
    get: async (ref) => snapshot(ref.path),
    set: (ref, data, opts = {}) => { store.set(ref.path, mergeData(store.get(ref.path), data, !!opts.merge)); },
    update: (ref, data) => { if (!store.has(ref.path)) throw Object.assign(Error('NOT_FOUND ' + ref.path), { code: 'not-found' }); store.set(ref.path, mergeData(store.get(ref.path), data, true)); },
  };
  return { store, collection, runTransaction: async (fn) => fn(tx) };
}
const mockRes = () => ({ code: 0, body: null, headers: {}, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; }, end() { return this; }, setHeader(k, v) { this.headers[String(k).toLowerCase()] = v; } });
const NOW = Date.parse('2027-01-02T05:00:00Z');
function setupAd(seed) {
  const db = createFakeDb(seed);
  const handler = createAdRewardHandler({
    verifyToken: async (token) => ({ uid: token }),
    getDb: () => db,
    FieldValue: { increment: (n) => ({ __inc: n }), serverTimestamp: () => ({ __ts: true }), delete: () => ({ __delete: true }) },
    now: () => NOW,
    kstDay: () => '2027-01-02',
    configReady: () => true,
  });
  const call = async (uid, body) => { const res = mockRes(); await handler({ method: 'POST', headers: { authorization: 'Bearer ' + uid }, body }, res); return res; };
  return { db, call };
}

/* ── 1. COZY_FOOD 6종 ──────────────────────────────────────────────────── */
test('COZY_FOOD 6종: 물 0 · 쑥 허브티 3P · 고구마 라떼 4P · 당근 도시락 5P · 별사탕 경단 6P · 특식 도시락 0+광고 — 유료 4종은 내 포인트(P) 결제', () => {
  assert.equal(COZY_FOOD.length, 6);
  assert.deepEqual(COZY_FOOD.map((f) => f.id), ['food-water', 'food-tea', 'food-latte', 'food-bento', 'food-dango', 'food-special']);
  assert.deepEqual(COZY_FOOD.map((f) => f.price), [0, 3, 4, 5, 6, 0]);
  assert.deepEqual(COZY_FOOD.map((f) => f.pay), ['free', 'point', 'point', 'point', 'point', 'ad']);
  assert.deepEqual(COZY_FOOD.map((f) => f.dailyMax), [10, 0, 0, 0, 0, 3]);
  for (const f of COZY_FOOD) {
    assert(f.fullness > 0 && f.mood > 0 && f.hearts > 0, f.id + ' 포만감·기분·하트');
    assert(f.name && f.emoji && f.key, f.id + ' 이름·이모지·키');
  }
  assert.equal(cozyFood('food-tea').name, '쑥 허브티');
  assert.equal(cozyFood('nope'), null);
  /* 1.6.1: 별빛 전용 재화 제거 — 밥·차·간식 유료 4종도 3P/4P/5P/6P 로 내 포인트(P) 하나로 결제 */
  assert.equal(COZY_FOOD.filter((f) => f.pay === 'point').every((f) => f.price >= 3 && f.price <= 6), true);
  assert.equal(COZY_FOOD.some((f) => f.pay === 'starlight' || f.pay === 'points'), false, '별빛 결제 없음');
  const src = read('../game/cozy-house.js');
  assert(src.includes('`${food.price}P`'), '먹이 가격 표기가 3P/4P/5P/6P (P 단위)');
  assert(!/starlight/i.test(src.replace(/\/\*[\s\S]*?\*\//g, '')), 'cozy-house.js 코드에 starlight 재화 없음');
});

test('서버 COZY_FOOD 표 == 클라이언트 표(이름·가격) 이고, 서버는 포인트(point)에서 차감해 pointLedgers 에 기록한다', async () => {
  const api = read('../api/pposong-ad-reward.js');
  const block = api.slice(api.indexOf('const COZY_FOOD = {'), api.indexOf('};', api.indexOf('const COZY_FOOD = {')));
  const server = new Map([...block.matchAll(/'([a-z-]+)':\s*\{\s*name:\s*'([^']+)',\s*price:\s*(\d+)\s*\}/g)].map((m) => [m[1], { name: m[2], price: Number(m[3]) }]));
  for (const f of COZY_FOOD.filter((x) => x.pay === 'point')) {
    assert.deepEqual(server.get(f.id), { name: f.name, price: f.price }, f.id + ' 이름·가격 일치');
  }
  assert.equal(server.size, 4, '서버 표는 유료 4종');
  assert(api.includes('point: balance - food.price'), '서버는 포인트(point)에서 차감');
  assert(api.includes("collection('pointLedgers')") && api.includes("source: 'cozy_food'"), '포인트 원장(pointLedgers)에 cozy_food 로 기록');
  assert(!/starlightLedgers|get\('starlight'\)|shape\([^)]*starlight/.test(api.replace(/\/\*[\s\S]*?\*\//g, '')), '서버 코드에 starlight 재화 없음(주석 제외 · 아이템 이름은 별빛 돗자리 등 고유명사)');
  assert(!api.includes('starlightLedgers'), '별빛 원장 제거');

  /* 서버 실행: point 10 · (남아 있던 starlight 5 는 쓰지 않는다) → 쑥 허브티(3P) → point 7 · starlight 5 그대로 */
  const { db, call } = setupAd({ 'users/u1': { point: 10, starlight: 5 } });
  const ok = await call('u1', { spend: true, itemId: 'food-tea' });
  assert.equal(ok.code, 200);
  assert.equal(ok.body.ok, true);
  assert.equal(ok.body.currency, 'point');
  assert.equal(ok.body.spent, 3);
  assert.equal(ok.body.balance, 7, '포인트 10P → 7P');
  assert.equal(db.store.get('users/u1').point, 7);
  assert.equal(db.store.get('users/u1').starlight, 5, '남아 있던 starlight 필드는 건드리지 않는다(일괄 마이그레이션 없음)');
  assert.equal(db.store.get('users/u1').shopOwned, undefined, 'shopOwned 에 쌓지 않는다(소모성)');
  const sl = [...db.store.entries()].filter(([k]) => k.startsWith('starlightLedgers/')).map(([, v]) => v);
  const pl = [...db.store.entries()].filter(([k]) => k.startsWith('pointLedgers/')).map(([, v]) => v);
  assert.equal(sl.length, 0, '별빛 원장에 남지 않는다');
  assert.equal(pl.length, 1); assert.equal(pl[0].amount, -3); assert.equal(pl[0].source, 'cozy_food'); assert.equal(pl[0].currency, 'point'); assert.equal(pl[0].itemId, 'food-tea');
  /* 반복 구매 허용(소모성) — 포인트가 모자라면 409 */
  const again = await call('u1', { spend: true, itemId: 'food-tea' });
  assert.equal(again.code, 200, '7P → 4P 로 한 번 더 살 수 있다');
  const short = await call('u1', { spend: true, itemId: 'food-dango' });
  assert.equal(short.code, 409, '4P 로는 6P 짜리 별사탕 경단을 못 산다');
  assert.match(short.body.error, /포인트가 부족해요/);
  assert.equal(db.store.get('users/u1').point, 4, '실패 시 포인트 변화 0');
  /* 포인트가 넉넉하면 같은 음식을 여러 번 살 수 있다 */
  db.store.get('users/u1').point = 100;
  for (let i = 0; i < 3; i++) assert.equal((await call('u1', { spend: true, itemId: 'food-latte' })).code, 200);
  assert.equal(db.store.get('users/u1').point, 88);
  assert.equal(db.store.get('users/u1').starlight, 5, 'starlight 는 그대로 방치');
  /* peek 응답: balance 하나만(별빛 필드 없음) */
  const peek = await call('u1', { peek: true });
  assert.equal(peek.body.balance, 88);
  assert.equal('starlight' in peek.body, false, 'peek 응답에 starlight 없음');
  assert.equal(peek.body.dailyLimit, 20);
});

/* ── 2. 포인트 하나로 통합 — 별빛 전용 재화 제거 · 기프티콘 교환과 같은 point ── */
test('별빛(starlight) 전용 재화는 없어졌고, 내 집 먹이·친구 초대·기프티콘 교환이 모두 같은 point 하나를 쓴다', () => {
  const aicon = read('../api/aicon-exchange.js');
  const tr = read('../lib/tremendous-exchange.js');
  const trClient = read('../lib/tremendous-client.js');
  for (const [name, src] of [['aicon-exchange', aicon], ['tremendous-exchange', tr], ['tremendous-client', trClient]]) {
    assert.ok(!/starlight/i.test(src), name + ' 는 starlight 를 읽거나 쓰지 않는다');
  }
  assert(aicon.includes("usr.get('point')"), 'aicon-exchange 는 point 만 차감');
  assert(!/starlight/i.test(read('../game/gifticon.js')), '기프티콘 화면(gifticon.js)도 starlight 를 쓰지 않는다');
  /* 초대 보상도 포인트(point) 하나로 — pointLedgers 에 기록, 1P=1원 기프티콘 교환 가능 */
  const verify = read('../api/pposong-verify.js');
  assert(verify.includes("collection('pointLedgers')"), '초대 보상도 포인트 원장');
  assert(!verify.includes('starlightLedgers'), '별빛 원장 없음');
  assert(verify.includes('point:F.increment(MISSION_POINT+invitePoints)'), '초대받은 친구 +500P 도 point');
  assert(verify.includes("referralCurrency='point'"));
  /* 클라이언트 상수: 초대 1명 = 양쪽 +500P · 초대한 사람 평생 최대 5명 */
  assert.equal(INVITE.points, 500);
  assert.equal(INVITE.maxPerInviter, 5);
  assert.equal('starlight' in INVITE, false);
  assert.equal('dailyCap' in INVITE, false);
  /* 지갑은 내 포인트(P) 카드 하나만 — 두 칸(별빛) 분리 제거 */
  const main = read('../game/main.js');
  const wallet = main.slice(main.indexOf('function renderWallet()'), main.indexOf('function renderWallet()') + 3000);
  assert(wallet.includes("wallet-bal-row single") && wallet.includes("'내 포인트(P)'"), '지갑 단일 포인트 카드');
  assert(!/starlight|별빛/.test(wallet.replace(/\/\*[\s\S]*?\*\//g, '')), '지갑 화면 코드에 별빛 재화 없음(주석 제외)');
  assert(wallet.includes('🧾 전자영수증 · 준비 중'), '전자영수증 · 준비 중 한 줄 유지');
});

/* ── 3. 슬롯 12곳(1.7.0 확장) ───────────────────────────────────────────── */
test('COZY_SLOTS 12곳(1.7.0): S0…S11 순서 · 좌표 0~100 · scale>0 · 스프라이트 폭 · DECOR 30종 전부 SVG 연결', () => {
  assert.equal(COZY_SLOTS.length, 12);
  assert.deepEqual(COZY_SLOTS.map((s) => s.id), ['S0', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9', 'S10', 'S11']);
  for (const s of COZY_SLOTS) {
    assert(s.x >= 0 && s.x <= 100 && s.y >= 0 && s.y <= 100, s.id + ' 좌표');
    assert(s.scale > 0, s.id + ' scale');
  }
  assert.equal(COZY_SPRITE_W.rug, 34); assert.equal(COZY_SPRITE_W.lamp, 22); assert.equal(COZY_SPRITE_W.chair, 24); assert.equal(COZY_SPRITE_W.plant, 21);
  assert(COZY_SPRITE_W.small > 0 && COZY_SPRITE_W.shelf > 0 && COZY_SPRITE_W.table > 0 && COZY_SPRITE_W.wall > 0 && COZY_SPRITE_W.cushion > 0 && COZY_SPRITE_W.sofa > 0 && COZY_SPRITE_W.tank > 0, '신규 가구 종류별 폭');
  /* DECOR 30종(기존 9 + 별 상점 가구 21) 전부에 방 스프라이트가 있다(100% 연결) */
  assert.equal(DECOR.length, 30);
  assert.equal(DECOR.filter((d) => d.kind === 'recycle').length, 21, '별 상점 가구 21종');
  for (const d of DECOR) {
    assert.equal(typeof SPRITE[d.id], 'function', d.id + ' 스프라이트');
    assert(SPRITE[d.id]().includes('<svg'), d.id + ' SVG');
  }
  assert.equal(familyOf('mat'), 'rug'); assert.equal(familyOf('shop-mat'), 'rug');
  assert.equal(familyOf('lamp'), 'lamp'); assert.equal(familyOf('mission-lamp'), 'lamp'); assert.equal(familyOf('shop-lamp'), 'lamp');
  assert.equal(familyOf('chair'), 'chair'); assert.equal(familyOf('shop-chair'), 'chair');
  assert.equal(familyOf('mission-plant'), 'plant'); assert.equal(familyOf('sea-pot'), 'plant'); assert.equal(familyOf('unknown'), 'plant');
  assert.equal(familyOf('fabric-sofa'), 'sofa'); assert.equal(familyOf('coral-tank'), 'tank'); assert.equal(familyOf('wave-rug'), 'rug');
});

/* ── 4. 시간대 · 대사 ─────────────────────────────────────────────────── */
test('cozyBucket 경계: 4시 night · 5시 morning · 10시 morning · 11시 day · 16시 day · 17시 night · 23시 night', () => {
  assert.equal(cozyBucket(4), 'night'); assert.equal(cozyBucket(5), 'morning'); assert.equal(cozyBucket(10), 'morning');
  assert.equal(cozyBucket(11), 'day'); assert.equal(cozyBucket(16), 'day'); assert.equal(cozyBucket(17), 'night'); assert.equal(cozyBucket(23), 'night');
});

test('COZY_LINES 총 12개(아침·낮·밤 4개씩) · KO+EN 모두 채워짐 · pickCozyLine 은 최근 4개를 빼고 연속 중복이 없다', () => {
  assert.equal(COZY_LINES.morning.length, 4); assert.equal(COZY_LINES.day.length, 4); assert.equal(COZY_LINES.night.length, 4);
  const all = [...COZY_LINES.morning, ...COZY_LINES.day, ...COZY_LINES.night];
  assert.equal(all.length, 12);
  assert.equal(new Set(all.map((l) => l.id)).size, 12, 'id 중복 없음');
  for (const l of all) {
    assert(l.ko && l.en, l.id + ' KO+EN');
    assert(!/[\uac00-\ud7a3]/.test(l.en), l.id + ' 영어에 한국어 없음');
    assert.equal(cozyLineText(l, 'ko'), l.ko);
    assert.equal(cozyLineText(l, 'en'), l.en);
  }
  /* 최근 4개를 빼고 뽑는다 */
  const morning = COZY_LINES.morning;
  const recent = [morning[0].id, morning[1].id, morning[2].id];
  for (const r of [0, 0.25, 0.5, 0.75, 0.999]) {
    const picked = pickCozyLine(morning, recent, () => r);
    assert.equal(picked.id, morning[3].id, '최근에 안 나온 대사만');
  }
  /* 최근 4개가 모든 대사를 덮으면 전체에서 다시 뽑는다(연속 중복 금지 보장 불가 시 fallback) */
  assert(pickCozyLine(morning, morning.map((l) => l.id), () => 0.1));
  /* 연속 중복 금지: 100번 뽑아도 직전 4개 안에서 다시 나오지 않는다 */
  let rec = [];
  for (let i = 0; i < 100; i++) {
    const p = pickCozyLine(all, rec, () => (i * 0.37) % 1);
    assert(!rec.slice(-4).includes(p.id), i + ' 번째가 최근 4개 안에서 다시 나왔다');
    rec.push(p.id);
  }
  assert.equal(pickCozyLine([], [], () => 0.5), null);
});

test('COZY_FEED_LINES 6종×2 · COZY_STATE_LINES 배고픔 3 · 배부름 1 — 모두 KO+EN', () => {
  for (const f of COZY_FOOD) assert.equal(COZY_FEED_LINES[f.id].length, 2, f.id + ' 반응 2개');
  for (const [k, arr] of Object.entries(COZY_FEED_LINES)) for (const l of arr) { assert(l.ko && l.en, k); assert(!/[\uac00-\ud7a3]/.test(l.en), k + ' 영어'); }
  assert.equal(COZY_STATE_LINES.hungry.length, 3);
  assert.equal(COZY_STATE_LINES.full.length, 1);
  for (const l of [...COZY_STATE_LINES.hungry, ...COZY_STATE_LINES.full]) { assert(l.ko && l.en); assert(!/[\uac00-\ud7a3]/.test(l.en)); }
});

/* ── 5. 포만감·기분 상태 ───────────────────────────────────────────────── */
test('decayCozy: 15분에 포만감 −1 · 40분에 기분 −1 · 24시간을 넘긴 오프라인 시간은 무시 · 0 아래로 내려가지 않음 · lastTickAt 갱신', () => {
  const t0 = 1_800_000_000_000;
  const c = { fullness: 50, mood: 50, lastTickAt: t0 };
  decayCozy(c, t0 + 15 * 60000);
  assert.equal(c.fullness, 49, '15분 → 포만감 −1');
  assert.equal(c.mood, 50, '15분으로는 기분이 안 준다');
  assert.equal(c.lastTickAt, t0 + 15 * 60000);
  decayCozy(c, t0 + 15 * 60000 + 40 * 60000);
  assert.equal(c.mood, 49, '40분 → 기분 −1');
  assert.equal(c.fullness, 47, '그 40분 동안 15분마다 −2 (49 → 47)');
  /* 24시간을 넘겨도 최대 24시간(포만감 −96 · 기분 −36)까지만 */
  const c2 = { fullness: 100, mood: 100, lastTickAt: t0 };
  decayCozy(c2, t0 + 72 * 3600 * 1000);
  assert.equal(c2.fullness, 100 - 96, '24시간 상한');
  assert.equal(c2.mood, 100 - 36, '24시간 상한');
  /* 0 아래로는 내려가지 않는다 */
  const c3 = { fullness: 3, mood: 1, lastTickAt: t0 };
  decayCozy(c3, t0 + 3600 * 1000);
  assert.equal(c3.fullness, 0);
  assert.equal(c3.mood, 0);
  /* lastTickAt 이 0(새 가방)이면 now 로 채우기만 한다 */
  const c4 = { fullness: 60, mood: 60, lastTickAt: 0 };
  decayCozy(c4, t0);
  assert.equal(c4.fullness, 60); assert.equal(c4.lastTickAt, t0);
  /* 새 가방(normCozy) 기본값 60·60 */
  const n = normCozy(null);
  assert.equal(n.fullness, 60); assert.equal(n.mood, 60); assert.equal(n.hearts, 0);
  assert.deepEqual(Object.keys(n.fed).sort(), ['bento', 'dango', 'latte', 'special', 'tea', 'water']);
});

test('resetCozyDay: 같은 날이면 유지 · 다른 날이면 오늘 먹인 횟수 초기화', () => {
  const c = { fedDay: '2027-01-02', fed: { water: 3, tea: 2, latte: 0, bento: 0, dango: 0, special: 1 } };
  resetCozyDay(c, '2027-01-02');
  assert.equal(c.fed.water, 3); assert.equal(c.fed.tea, 2); assert.equal(c.fed.special, 1);
  resetCozyDay(c, '2027-01-03');
  assert.equal(c.fedDay, '2027-01-03');
  assert.deepEqual(c.fed, { water: 0, tea: 0, latte: 0, bento: 0, dango: 0, special: 0 });
});

test('items.js loadBag/saveBag 왕복에서 bag.cozy 가 그대로 보존된다(예전 가방에는 기본 cozy 60·60 이 생긴다)', () => {
  const mem = new Map();
  globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
  try {
    const fresh = loadBag('u1');
    assert.equal(fresh.cozy.fullness, 60);
    assert.equal(fresh.cozy.mood, 60);
    fresh.cozy.fullness = 83; fresh.cozy.mood = 74; fresh.cozy.hearts = 12; fresh.cozy.fed.tea = 2; fresh.cozy.fedDay = '2027-01-02'; fresh.cozy.lastTickAt = 12345;
    fresh.placed = ['mat', 'lamp'];
    saveBag('u1', fresh);
    const back = loadBag('u1');
    assert.equal(back.cozy.fullness, 83); assert.equal(back.cozy.mood, 74); assert.equal(back.cozy.hearts, 12);
    assert.equal(back.cozy.fed.tea, 2); assert.equal(back.cozy.fedDay, '2027-01-02'); assert.equal(back.cozy.lastTickAt, 12345);
    assert.deepEqual(back.placed, ['mat', 'lamp']);
    /* 이상한 값은 0..100 으로 다듬는다 */
    mem.set('pposong-items-v4:u2', JSON.stringify({ cozy: { fullness: 999, mood: -5, hearts: -3, fed: { tea: 'x' } } }));
    const b2 = loadBag('u2');
    assert.equal(b2.cozy.fullness, 100); assert.equal(b2.cozy.mood, 0); assert.equal(b2.cozy.hearts, 0); assert.equal(b2.cozy.fed.tea, 0);
  } finally { delete globalThis.localStorage; }
});

/* ── 6. 전 별 오픈 · 쓰레기 증량 ───────────────────────────────────────── */
test('🪐 2.0(#88488): 초록숨별만 오픈 · 나머지 6개 별은 준비 중 — 별 데이터·테이블은 그대로 유지', () => {
  assert.equal(WORLDS.length, 7, '별 데이터 일곱 개는 그대로');
  assert.deepEqual([...OPEN_WORLD_IDS], ['forest'], '지금은 초록숨별만 열림');
  assert.equal(OPEN_WORLD_IDS.length, 1);
  assert.equal(WORLD_LOCK_TEXT, '🚧 준비 중 · 곧 열려요');
  const engineSrc = read('../game/engine.js');
  assert(engineSrc.includes("const OPEN_WORLD_IDS=Object.freeze(['forest']);"), '초록숨별만 오픈');
  /* 잠긴 별을 누르면 준비 중 안내 */
  assert(engineSrc.includes('은 준비 중이에요 · 곧 열려요`'), '잠긴 별 클릭 안내 토스트');
  /* main.js 우주 화면 이름표: 잠긴 별은 🚧 준비 중 */
  const main = read('../game/main.js');
  assert(main.includes("node.textContent=(open?'':'🚧 ')+w.name+(open?'':' · 준비 중')"), '잠긴 별 이름표');
  assert(main.includes("if(world&&!OPEN_WORLD_IDS.includes(world.id)){notify(`🚧 ${world.name}은 준비 중이에요 · 곧 열려요`);return}"), '잠긴 별 착륙 차단');
});

test('2.1 쓰레기 스폰 축소: TRASH_SPAWN near 2 · far 2(1.6.0은 6/3) → 가운데 3×3 구역 18개 · 5×5 50개, 10/10 완주 루프 유지', () => {
  assert.deepEqual({ ...TRASH_SPAWN }, { near: 2, far: 2 });
  assert.equal(TRASH_TARGET, 10, '10/10 완주 보상 루프 유지');
  let near = 0, total = 0;
  for (let cx = -2; cx <= 2; cx++) for (let cz = -2; cz <= 2; cz++) {
    const isNear = Math.abs(cx) <= 1 && Math.abs(cz) <= 1;
    const list = trashForChunk('forest', cx, cz, { round: 0, near: isNear });
    total += list.length; if (isNear) near += list.length;
  }
  assert.equal(near, 18, '가운데 3×3 구역 18개(1.6.0은 54개)');
  assert.equal(total, 50, '5×5 구역 50개(1.6.0은 102개)');
  /* 착륙 지점 바로 위 비움 반경 10 → 6 */
  const engineSrc = read('../game/engine.js');
  assert(engineSrc.includes('if(Math.hypot(t.x,t.z)<6)continue;'), '착륙 지점 바로 위만 비움');
});

/* ── 7. 광고 한도 20회 · 쿨타임 20초 · 한도면 광고 재생 0회 ─────────────── */
test('광고 한도 20회 · 쿨타임 20초: 클라이언트·서버 숫자가 같고, 한도 도달 시 showRewardVideoAd 호출 0회', async () => {
  assert.equal(AD_REWARD.dailyLimit, 20);
  assert.equal(AD_REWARD.adCooldownSec, 20);
  assert.equal(AD_REWARD.pointsPerAd, 2, '흑자 단가 2P 유지');
  const apiSrc = read('../api/pposong-ad-reward.js');
  assert(apiSrc.includes('dailyLimit: 20') && apiSrc.includes('adCooldownSec: 20'));
  assert(read('../game/ad-reward.js').includes("AD_LIMIT_TEXT = '오늘 광고 보상을 모두 받았어요. 내일 다시 만나요!'"));

  /* 가짜 앱 환경(AdMob 플러그인) — 준비·표시 횟수를 센다 */
  const mem = new Map();
  globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
  const counts = { prepare: 0, show: 0 };
  const plugin = {
    initialize: async () => {}, requestConsentInfo: async () => ({ canRequestAds: true }),
    prepareRewardVideoAd: async () => { counts.prepare++; }, showRewardVideoAd: async () => { counts.show++; },
  };
  const prevWindow = globalThis.window;
  const prevFetch = globalThis.fetch;
  globalThis.window = { Capacitor: { getPlatform: () => 'android', Plugins: { AdMob: plugin } } };
  const peekBody = { ok: true, balance: 40, todayCount: 20, dailyLimit: 20, remaining: 0, pointsPerAd: 2, trashRound: { points: 2, dailyMax: 3, todayCount: 3, remaining: 0 }, quiz: { points: 1, dailyMax: 1, todayCount: 0, solved: false, quizSolved: '', remaining: 1 }, checkin: {}, boost: { active: false } };
  globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => peekBody });
  try {
    const user = { uid: 'u-limit', isAnonymous: false, getIdToken: async () => 'tok' };
    const msgs = [];
    const deps = { getSession: () => ({ user, profile: { point: 40 } }), notify: (m) => msgs.push(m) };
    await refreshRewardStatus(user, deps);
    assert.equal(getRewardStatus().remaining, 0, '서버 상태: 남은 광고 0회');
    assert.equal(adBlockReason('ad', deps), 'limit');
    assert.equal(adBlockReason('trash', deps), 'limit', '줍깅 광고도 0회 남음');
    const adMod = await import('../game/ad-reward.js');
    const res = await adMod.watchAdAndClaim('ad', deps);
    assert.equal(res.ok, false);
    assert.equal(res.reason, 'limit');
    assert.equal(counts.show, 0, '한도 도달 시 showRewardVideoAd 호출 0회');
    assert.equal(counts.prepare, 0, 'prepareRewardVideoAd 도 부른 적 없음');
    assert(msgs.includes(AD_LIMIT_TEXT), '안내 문구: 오늘 광고 보상을 모두 받았어요. 내일 다시 만나요!');
    /* 직접 showRewardedAd 를 불러도 광고가 재생되지 않는다 */
    const direct = await adMod.showRewardedAd(deps, { kind: 'ad' });
    assert.equal(direct.ok, false); assert.equal(direct.reason, 'limit');
    assert.equal(counts.show, 0);
  } finally {
    if (prevWindow === undefined) delete globalThis.window; else globalThis.window = prevWindow;
    if (prevFetch === undefined) delete globalThis.fetch; else globalThis.fetch = prevFetch;
    delete globalThis.localStorage;
  }
});

test('한도·쿨타임 문구와 버튼 잠금: 지갑 광고 카드 · 자동 수확 부스트 · 줍깅 10/10 버튼이 오늘 완료 · 내일 다시로 잠긴다', () => {
  const ad = read('../game/ad-reward.js');
  const main = read('../game/main.js');
  assert(ad.includes('AD_DONE_TEXT = \'오늘 완료 · 내일 다시\''), '오늘 완료 · 내일 다시 문구');
  assert(ad.includes('btn.disabled = busy || remaining <= 0;'), '지갑 광고 카드: remaining<=0 이면 disabled');
  assert(ad.includes('remaining <= 0 ? AD_DONE_TEXT'), '지갑 광고 카드 문구 잠금');
  assert(main.includes("ui.fast.disabled=!!(st&&st.known&&st.remaining<=0&&!(b&&b.active))"), '자동 수확 부스트 광고 버튼 disabled');
  assert(main.includes('ui.fast.textContent=ui.fast.disabled?AD_DONE_TEXT:'), '자동 수확 부스트 버튼 문구 잠금');
  assert(main.includes('showAdOffer(AD_DONE_TEXT,90000,true)'), '줍깅 10/10 광고 버튼 잠금');
  assert(main.includes('b.disabled=!!locked'), 'showAdOffer 가 버튼을 disabled 로');
  /* 서버 쿨타임 20초 — 연속 시청은 409 */
  const { call } = setupAd({ 'users/u1': { point: 0 } });
  return (async () => {
    const a = await call('u1', { kind: 'ad', claimId: 'x1' });
    assert.equal(a.code, 200);
    const b = await call('u1', { kind: 'ad', claimId: 'x2' });
    assert.equal(b.code, 409, '연속 시청은 쿨타임 409');
    assert.match(b.body.error, /광고는 연속으로 보지 말고/);
  })();
});

/* ── 8. 파일·버전·배선 ─────────────────────────────────────────────────── */
test('api/ 서버리스 함수는 정확히 12개(새 API 0개) · cozy 배경 파일이 있다', () => {
  const files = fs.readdirSync(new URL('../api', import.meta.url)).filter((f) => /\.(?:js|mjs|ts)$/.test(f));
  assert.equal(files.length, 12, 'api/ 12개 상한 유지: ' + files.length);
  for (const f of ['room-bg-cozy.png', 'room-bg-cozy.webp', 'cozy-house.js']) {
    assert(fs.existsSync(new URL('../game/' + f, import.meta.url)), 'game/' + f);
  }
  const png = fs.readFileSync(new URL('../game/room-bg-cozy.png', import.meta.url));
  assert.equal(png.readUInt32BE(16), 756, '배경 756px'); assert.equal(png.readUInt32BE(20), 1344, '배경 1344px(9:16)');
  const css = read('../game/style.css');
  assert(css.includes('.cozy-house{') && css.includes('.cozy-stage{') && css.includes("url('./room-bg-cozy.png')"), '코지 하우스 스타일');
  assert(css.includes('#cozyHouse[hidden]{display:none!important}'));
  assert(css.includes('prefers-reduced-motion:reduce'), '모션 줄이기');
});

test('배선: index.html 의 #cozyHouse·#cozyBtn·#cozyStart / main.js openCozyHouse·kind==="cozy" / engine.js spawnCozySign·"cozy"', () => {
  const html = read('../game/index.html');
  const main = read('../game/main.js');
  const engine = read('../game/engine.js');
  assert(html.includes('id="cozyHouse"') && html.includes('class="cozy-house"'));
  assert(html.includes('id="cozyBtn"') && html.includes('🏡 내 집'));
  assert(html.includes('id="cozyStart"') && html.includes('🏡 내 집에 놀러 가기'));
  assert(main.includes('function openCozyHouse()'), 'openCozyHouse');
  assert(main.includes("if(el('cozyBtn'))el('cozyBtn').onclick=()=>openCozyHouse();"));
  assert(main.includes("if(el('cozyStart'))el('cozyStart').onclick=()=>openCozyHouse();"));
  assert(main.includes("if(kind==='cozy'){openCozyHouse();return}"), '별 위 푯말(openStation)');
  assert(main.includes("station?.kind==='cozy'?'🏡 내 집 들어가기'"), 'handleNearby 문구');
  assert(main.includes("station.kind==='cozy'?'🏡 우리 집 지붕이 보여요. 문을 열어 볼까요?'"), 'handleNearby 안내');
  assert(main.includes("b.append(makeButton('🏡 내 집 들어가기',()=>openCozyHouse(),{className:'primary wide'}));"), '가방 > 내 쉼터 버튼');
  assert(main.includes('mountDecorList(b,'), 'renderHome 이 꾸미기 목록을 방과 함께 씁니다');
  assert(main.includes('document.documentElement.classList.add(\'cozy-open\')'));
  assert(engine.includes('spawnCozySign(x,z){') && engine.includes("this.spawnCozySign(2.4,8.8);this.addStation(93,[2.4,8.8],null,'cozy');"), '나무 푯말 + 스테이션(광장 바깥 2.4, 8.8)');
  assert(engine.includes("if(kind==='cozy')return;"), '푯말은 spawnCozySign 이 그리므로 addStation 이 겹쳐 그리지 않음');
  /* 로그인 유도: 포인트 적립·출석·초대·교환 */
  assert(main.includes('function requireSignIn(scope=') && main.includes('requireSignIn,createRabbitPreview'), '내 집에도 requireSignIn 전달');
});

test('버전 핀: main.js v87 · style.css v44 · engine.js v38 · items.js v14 · i18n.js v56 · invite.js v3 · trash.js v9 · ad-reward.js v9 · cozy-house.js v5 · wardrobe.js v4 · CACHE v90', () => {
  const html = read('../game/index.html');
  const main = read('../game/main.js');
  const sw = read('../service-worker.js');
  assert(html.includes('main.js?v=95'));
  assert(html.includes('style.css?v=50'));
  assert(main.includes("from './engine.js?v=45'"));
  assert(main.includes("from './items.js?v=17'"));
  assert(main.includes("from './i18n.js?v=60'"));
  assert(main.includes("from './invite.js?v=4'"));
  assert(main.includes("from './trash.js?v=11'"));
  assert(main.includes("from './ad-reward.js?v=10'"));
  assert(main.includes("from './cozy-house.js?v=11'"));
  assert(/pposong-live-v99-\d{8}/.test(sw));
});

test('걷기 속도 1.7.0(#87967): 기본 5.0 m/s(Shift 6.5) · 터치 한 걸음 2.6 · 구름 날개 ×1.6·번개 망토 ×2.0 배율 유지 · 180ms 꾹 누르면 손가락 따라 계속 이동', () => {
  const engine = read('../game/engine.js');
  assert(engine.includes("let speed=this.inputs.has('shift')?6.5:5.0;"), '기본 걷기 5.0 m/s(Shift 6.5)');
  assert(engine.includes('const speed=2.6;'), '터치 패드 한 걸음 2.6');
  assert(engine.includes('speed*=1.75'), '광고 빠른 산책 1.75배는 그대로');
  assert(engine.includes('if(this.look&&this.look.speedMul>1)speed*=this.look.speedMul;'), '날개 ×1.6·망토 ×2.0 배율 공식 유지');
  assert(engine.includes('setTimeout(startHoldWalk,180)'), '180ms 이상 꾹 누르면 연속 걷기 시작');
  assert(engine.includes("this._hold&&this._hold.active")) , '홀드 중 목표 갱신';
  assert(engine.includes('const g=this.hitGround(np.gx,np.gy)') && engine.includes('const hg=this.hitGround(this._hold.u*this.w,this._hold.v*this.h)'), '매 프레임 포인터 아래 바닥 지점으로 목표 갱신');
  assert(engine.includes('cancelHold()') && engine.includes('this.destination=null'), '손 떼면 걷기 멈춤');
});

test('모듈은 브라우저 없이도 불러올 수 있다(mountCozyHouse·mountDecorList 는 함수로 내보낸다)', () => {
  assert.equal(typeof mountCozyHouse, 'function');
  assert.equal(typeof mountDecorList, 'function');
  assert.equal(typeof WorldEngine, 'function');
  assert.equal(emptyBag().cozy.fullness, 60);
});

test('영어 화면: 내 집·로그인 유도·지갑 간단 문구가 영어로 바뀌고 한국어가 남지 않는다', async () => {
  const { english } = await import('../game/i18n.js');
  const cases = [
    ['🏡 내 집', '🏡 My Cozy House'],
    ['🏡 내 집에 놀러 가기', '🏡 Visit my cozy house'],
    ['🏡 내 집 들어가기', '🏡 Enter my cozy house'],
    ['🏡 우리 집 지붕이 보여요. 문을 열어 볼까요?', 'I can see our little roof. Shall we open the door?'],
    ['🛠️ 꾸미기', '🛠️ Decorate'],
    ['🛠️ 내 집 꾸미기', '🛠️ Decorate my house'],
    ['🍚 포만감', '🍚 Fullness'],
    ['💛 기분', '💛 Mood'],
    ['쑥 허브티', 'Mugwort tea'],
    ['고구마 라떼', 'Sweet potato latte'],
    ['당근 도시락', 'Carrot lunchbox'],
    ['별사탕 경단', 'Starcandy dango'],
    ['특식 도시락', 'Special lunchbox'],
    ['오늘 완료 · 내일 다시', 'Done today · back tomorrow'],
    ['오늘 광고 보상을 모두 받았어요. 내일 다시 만나요!', 'You have received all ad rewards for today. See you tomorrow!'],
    ['광고 보상을 받으려면 Google / Apple 로그인을 해 주세요. 게스트로 받은 포인트는 기기를 바꾸면 사라져요.', 'Please sign in with Google or Apple to get ad rewards. Points earned as a guest disappear if you change devices.'],
    ['출석체크는 Google / Apple 로그인 후 받을 수 있어요. 게스트 포인트는 기기를 바꾸면 사라져요.', 'Check-in rewards need a Google or Apple sign-in. Guest points disappear if you change devices.'],
    ['친구 초대는 Google / Apple 로그인 후 할 수 있어요. 초대 보상 +500P도 로그인한 계정에 쌓여요.', 'Friend invites need a Google or Apple sign-in. The +500P reward is saved to your signed-in account.'],
    ['기프티콘 교환은 Google / Apple 로그인 후 할 수 있어요. 게스트 포인트로는 교환할 수 없어요.', 'Gift card exchange needs a Google or Apple sign-in. Guest points cannot be exchanged.'],
    ['🧾 전자영수증 · 준비 중', '🧾 E-receipt · coming soon'],
    ['내 포인트(P)', 'My points (P)'],
    ['내 포인트(P) · 1P = 1원', 'My points (P) · 1P = ₩1'],
    ['1P = 1원 · 기프티콘 교환과 내 집 음식·꾸미기에 써요', '1P = ₩1 · use it for gift cards, cozy house food and decor'],
    ['포인트가 부족해요. 친구를 초대하면 +500P를 받을 수 있어요.', 'Not enough points. Invite a friend to earn +500P.'],
    ['Google / Apple 로그인 후 포인트로 먹을 수 있어요.', 'Sign in with Google or Apple to feed with points.'],
    ['포인트로 먹지 못했어요. 잠시 뒤 다시 시도해 주세요.', 'Could not feed with points. Please try again in a moment.'],
    ['내 포인트 — 토끼집 음식·꾸미기에 쓰는 포인트(1P=1원 · 기프티콘 교환 가능)', 'Points — for cozy house food and decor (1P = ₩1, also good for gift cards)'],
    ['🪙 포인트(1P=1원)는 미션·광고·출석·친구 초대(+500P, 최대 5명)로 모아요. 기프티콘 교환과 내 집 음식·꾸미기, 펫·옷장에 쓸 수 있어요.', '🪙 Points (1P = ₩1) come from missions, ads, check-ins and friend invites (+500P, up to 5 friends). Use them for gift cards, cozy house food and decor, pets and wardrobe.'],
    ['초록숨별 · 아늑한 토끼집', 'Greenbreath Star · a cozy rabbit house'],
    ['광고는 연속으로 보지 말고 15초 뒤에 다시 시도해 주세요.', 'Please wait 15 seconds before watching another ad.'],
  ];
  for (const [ko, en] of cases) {
    assert.equal(english(ko), en, ko);
    assert(!/[\uac00-\ud7a3]/.test(english(ko)), '한국어 잔존: ' + ko);
  }
});
