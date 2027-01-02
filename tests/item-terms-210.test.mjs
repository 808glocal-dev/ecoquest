/* 뽀송별 2.1 (2027-01-02) — 쓰레기 밀도 축소 + 기간제 소모품(내구도)
   · TRASH_SPAWN 6/3 → 2/2 (착륙 직후 26 → 10개 · 5×5 102 → 50개) — huntOf 10/20 · trashStock 누적은 그대로
   · 기능성 한정 5종 7일 · 별 상점 교환 가구 14일 · 제작 가구 30일 (공통 상수 lib/pposong-item-terms.js)
   · 기존 보유자 첫 로드 시드 · D-N/N시간 남음/기간 만료 배지 · 만료 시 착용·배치 해제 · 재구매/재교환/재제작 새 기간 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  ITEM_TERMS, ITEM_TERM_DAYS, TERM_DAY_MS, FUNCTIONAL_WEAR_IDS, termMsOf,
} from '../lib/pposong-item-terms.js';
import {
  emptyBag, DECOR, loadBag, saveBag, itemTermKind, itemTermMs, itemExpiresAt, itemExpiresText,
  isItemExpired, grantItemTerm, expireItemTerms, ensureItemTerms,
  craft, canCraft, canExchangeDecor, exchangeDecor, addTrashStock, trashStockOf,
} from '../game/items.js';
import {
  WARDROBE, FUNCTIONAL_IDS, ownWear, isWearOwned, equipWear, equippedOf, lookEffects, wearModel,
  findWear,
} from '../game/wardrobe.js';
import {
  TRASH_SPAWN, TRASH_TARGET, TRASH_TARGET_MAX, trashForChunk, huntOf, withHunt, huntStore,
  pickFromHunt, nextHunt, storeTrashTotal, seedTrashStock,
} from '../game/trash.js';
import { WorldEngine, WORLDS, OPEN_WORLD_IDS, PLANET_WALK_RADIUS } from '../game/engine.js';
import { createAdRewardHandler } from '../api/pposong-ad-reward.js';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const DAY = TERM_DAY_MS;

function landed(worldId = 'forest') {
  const o = Object.create(WorldEngine.prototype);
  Object.assign(o, {
    cb: {}, gl: null, objects: [], chunks: new Map(), chunkCenter: '', stations: [], planets: [], inputs: new Set(),
    mode: 'orbit', selected: 0, heal: 5, visitors: [], fx: [], butterflies: [], now: 0, suction: new Map(),
    trashPicked: new Set(), trashRound: 0, collectedKeys: new Set(), homeDecor: [],
    equippedWardrobe: { shoes: '', hat: '', cape: '', bag: '' }, equippedPet: '', spots: [], opts: {},
  });
  o.land(WORLDS.findIndex((w) => w.id === worldId));
  return o;
}

/* ── 가짜 Firestore (cozy-house.test.mjs 와 같은 방식) ───────────────────── */
function createFakeDb(seed = {}) {
  const store = new Map(Object.entries(seed).map(([k, v]) => [k, { ...v }]));
  let seq = 0;
  const mergeData = (prev, patch) => {
    const out = { ...(prev || {}) };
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
function setupAd(seed, nowRef) {
  const db = createFakeDb(seed);
  const handler = createAdRewardHandler({
    verifyToken: async (token) => ({ uid: token }),
    getDb: () => db,
    FieldValue: { increment: (n) => ({ __inc: n }), serverTimestamp: () => ({ __ts: true }), delete: () => ({ __delete: true }) },
    now: () => nowRef.t,
    kstDay: () => '2027-01-02',
    configReady: () => true,
  });
  const call = async (uid, body) => { const res = mockRes(); await handler({ method: 'POST', headers: { authorization: 'Bearer ' + uid }, body }, res); return res; };
  return { db, call };
}

/* ── 1. 쓰레기 밀도 축소 ─────────────────────────────────────────────────── */
test('2.1 쓰레기 축소: TRASH_SPAWN 6/3 → 2/2 · 착륙 직후 보이는 쓰레기 26 → 10개(8~12개) · 5×5 구역 102 → 50개', () => {
  assert.deepEqual({ ...TRASH_SPAWN }, { near: 2, far: 2 });
  assert.equal(TRASH_TARGET, 10, '한 바퀴 10/10 완주 목표 유지');
  assert.equal(TRASH_TARGET_MAX, 20, '기능성 바구니 20/20 목표 유지');
  let nearZone = 0, total = 0;
  for (let cx = -2; cx <= 2; cx++) for (let cz = -2; cz <= 2; cz++) {
    const isNear = Math.abs(cx) <= 1 && Math.abs(cz) <= 1;
    const list = trashForChunk('forest', cx, cz, { round: 0, near: isNear });
    total += list.length; if (isNear) nearZone += list.length;
  }
  assert.equal(nearZone, 18, '가운데 3×3 18개(1.6.0 54개)');
  assert.equal(total, 50, '5×5 50개(1.6.0 102개, 약 절반)');
  /* 모든 별: 착륙 직후 동시에 보이는 쓰레기 8~12개 · 반경 65m 안쪽(62m) */
  for (const w of WORLDS) {
    const o = landed(w.id);
    assert.ok(o.trash.length >= 8 && o.trash.length <= 12, `${w.id} 착륙 직후 쓰레기 ${o.trash.length}개 (8~12)`);
    assert.equal(o.trash.length, 10, `${w.id} 10개 — 한 바퀴 목표와 같은 쾌적한 수`);
    for (const t of o.trash) assert.ok(Math.hypot(t.x, t.z) <= PLANET_WALK_RADIUS - 3, '걸어 닿는 62m 안쪽');
    assert.equal(o.objects.filter((x) => x.trashKey).length, o.trash.length, '쓰레기 하나당 스프라이트 하나');
    assert.ok(new Set(o.trash.map((t) => t.typeId)).size >= 5, '여러 종류가 섞여 보임');
  }
  const trashSrc = read('../game/trash.js'), engineSrc = read('../game/engine.js');
  assert.ok(trashSrc.includes('export const TRASH_SPAWN=Object.freeze({near:2,far:2});'));
  assert.ok(trashSrc.includes('if(Math.hypot(x,z)>limit)continue;'), '반경 62m 제한 유지');
  assert.ok(engineSrc.includes('const trashLimit=PLANET_WALK_RADIUS-TRASH_WALK_MARGIN;'));
});

test('2.1 회귀 가드: huntOf 10/20 완주 버그 수정과 bag.trashStock 영구 누적은 그대로', () => {
  /* huntOf 기본 한도는 20 — 10개 뒤에도 잘리지 않는다 */
  let store = huntStore(null);
  const keys = Array.from({ length: 20 }, (_, i) => `t:forest:0:${i}:0:0`);
  for (let i = 0; i < 12; i++) store = withHunt(store, 'forest', pickFromHunt(huntOf(store, 'forest'), { key: keys[i], typeId: 'paper_cup' }, 20).hunt);
  assert.equal(huntOf(store, 'forest').count, 12, 'huntOf 기본 20 · 12까지 셈');
  let h = huntOf(store, 'forest');
  for (let i = 12; i < 20; i++) {
    const r = pickFromHunt(h, { key: keys[i], typeId: 'paper_cup' }, 20);
    h = r.hunt; if (i === 19) assert.equal(r.completed, true, '20/20 완주');
  }
  assert.equal(h.count, 20);
  /* 쓰레기 재고는 한 바퀴를 완주해도 0으로 사라지지 않고 계속 누적 */
  const bag = emptyBag();
  assert.equal(trashStockOf(bag), 0);
  bag.trashStockSeeded = true;
  for (let i = 0; i < 10; i++) addTrashStock(bag, 1);
  const next = nextHunt(h);
  assert.equal(next.count, 0, '새 바퀴 수거 칸 0');
  assert.equal(next.total, 20, '총 주운 기록 유지');
  assert.equal(trashStockOf(bag), 10, '보유 쓰레기 10개 그대로 누적');
  const legacy = { trashStock: 0, trashStockSeeded: false };
  seedTrashStock(legacy, withHunt(huntStore(null), 'forest', { total: 13 }));
  assert.equal(storeTrashTotal(withHunt(huntStore(null), 'forest', { total: 13 })), 13);
  assert.equal(legacy.trashStock, 13, '예전 기록 1회 시드 유지');
});

/* ── 2. 기간 기본값 한 곳(서버·클라이언트 공통) ───────────────────────────── */
test('2.1 기간 기본값: 공통 상수 한 곳 — 기능성 5종 7일 · 상점 교환 가구 14일 · 제작 가구 30일', () => {
  assert.equal(ITEM_TERM_DAYS.functional, 7);
  assert.equal(ITEM_TERM_DAYS.shopFurniture, 14);
  assert.equal(ITEM_TERM_DAYS.craftedFurniture, 30);
  assert.equal(termMsOf('functional'), 7 * DAY);
  assert.equal(termMsOf('shopFurniture'), 14 * DAY);
  assert.equal(termMsOf('craftedFurniture'), 30 * DAY);
  assert.equal(ITEM_TERMS.functional.ms, 7 * 24 * 60 * 60 * 1000);
  assert.deepEqual([...FUNCTIONAL_WEAR_IDS].sort(), [...FUNCTIONAL_IDS].sort(), '공통 상수와 옷장 기능성 5종 일치');
  assert.equal(FUNCTIONAL_WEAR_IDS.length, 5);
  /* 아이템별 기간 분류 */
  for (const id of ['wear-cloud-wings', 'wear-magnet-pack', 'wear-lightning-cape', 'wear-starlight-crown', 'wear-golden-ecobag']) {
    assert.equal(itemTermKind(id), 'functional', id + ' 기능성 7일');
    assert.equal(itemTermMs(id), 7 * DAY);
  }
  assert.equal(itemTermKind('wear-daisy-pin'), '', '일반 꾸미기 옷은 영구');
  assert.equal(itemTermKind('wear-moon-crown'), '', '기능 없는 한정 옷은 영구');
  assert.equal(itemTermKind('mat'), 'craftedFurniture', '제작 가구 30일');
  assert.equal(itemTermKind('monstera-pot'), 'shopFurniture', '상점 교환 가구 14일');
  assert.equal(itemTermKind('shop-mat'), '', '작은 별상점 포인트 가구는 기간제 아님');
  assert.equal(itemTermKind('mission-plant'), '', '미션 보상 장식은 영구');
  assert.equal(DECOR.filter((d) => d.kind === 'recycle').every((d) => itemTermKind(d.id) === 'shopFurniture'), true);
  assert.equal(DECOR.filter((d) => d.kind === 'explore').every((d) => itemTermKind(d.id) === 'craftedFurniture'), true);
  /* 서버도 같은 파일 하나만 읽는다 */
  const api = read('../api/pposong-ad-reward.js'), items = read('../game/items.js'), wear = read('../game/wardrobe.js'), cozy = read('../game/cozy-house.js');
  assert.ok(api.includes("from '../lib/pposong-item-terms.js'"), '서버가 공통 상수 import');
  assert.ok(api.includes('ITEM_TERMS.functional.ms') && api.includes('FUNCTIONAL_WEAR_IDS.includes(itemId)'), '서버 재구매 판정이 공통 상수 사용');
  assert.ok(items.includes("from '../lib/pposong-item-terms.js?v=1'") && wear.includes("from '../lib/pposong-item-terms.js?v=1'") && cozy.includes("from '../lib/pposong-item-terms.js?v=1'"), '클라이언트 3모듈이 공통 상수 import');
  assert.ok(items.includes('itemExpires:normItemExpires(r.itemExpires)'), '가방 저장(normBag)에 itemExpires 포함');
});

/* ── 3. 기존 보유자 첫 로드 시드 · 배지 ───────────────────────────────────── */
test('2.1 기존 보유자: 첫 로드 시점 기준 7/14/30일이 붙고, 이미 있는 만료 시각은 덮어쓰지 않는다', () => {
  const t0 = Date.UTC(2027, 0, 2, 5, 0, 0);
  const bag = emptyBag();
  bag.owned = ['mat', 'monstera-pot', 'shop-mat', 'mission-plant'];
  bag.wardrobe = ['wear-cloud-wings', 'wear-daisy-pin'];
  bag.owned.push('wear-cloud-wings', 'wear-daisy-pin');
  bag.equipped = { shoes: '', hat: '', cape: 'wear-cloud-wings', bag: '' };
  const r = ensureItemTerms(bag, t0);
  assert.equal(r.seeded, 3, '기간 있는 3종만 시드(mat · monstera-pot · cloud-wings)');
  assert.equal(itemExpiresAt(bag, 'wear-cloud-wings'), t0 + 7 * DAY, '기능성 7일');
  assert.equal(itemExpiresAt(bag, 'monstera-pot'), t0 + 14 * DAY, '상점 교환 가구 14일');
  assert.equal(itemExpiresAt(bag, 'mat'), t0 + 30 * DAY, '제작 가구 30일');
  assert.equal(itemExpiresAt(bag, 'wear-daisy-pin'), 0, '일반 옷 영구');
  assert.equal(itemExpiresAt(bag, 'shop-mat'), 0, '포인트 가구 영구');
  assert.equal(itemExpiresAt(bag, 'mission-plant'), 0, '미션 장식 영구');
  /* 다시 불러도 새로 시작하지 않음(기존 만료 시각 유지) */
  const r2 = ensureItemTerms(bag, t0 + 2 * DAY);
  assert.equal(r2.seeded, 0);
  assert.equal(itemExpiresAt(bag, 'wear-cloud-wings'), t0 + 7 * DAY, '카운트다운 계속');

  /* 저장 → 불러오기 왕복: 예전 가방(itemExpires 없음)에서도 첫 로드 시드 */
  const mem = new Map();
  globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
  try {
    const legacy = emptyBag();
    legacy.owned = ['monstera-pot']; legacy.wardrobe = ['wear-golden-ecobag']; legacy.owned.push('wear-golden-ecobag');
    delete legacy.itemExpires;
    localStorage.setItem('pposong-items-v4:u-old', JSON.stringify(legacy));
    const before = Date.now(), back = loadBag('u-old'), after = Date.now();
    assert.ok(back.itemExpires['monstera-pot'] >= before + 14 * DAY && back.itemExpires['monstera-pot'] <= after + 14 * DAY, '첫 로드 기준 14일');
    assert.ok(back.itemExpires['wear-golden-ecobag'] >= before + 7 * DAY && back.itemExpires['wear-golden-ecobag'] <= after + 7 * DAY, '첫 로드 기준 7일');
    saveBag('u-old', back);
    const again = loadBag('u-old');
    assert.equal(again.itemExpires['monstera-pot'], back.itemExpires['monstera-pot'], '저장 왕복에도 유지');
  } finally { delete globalThis.localStorage; }
});

test('2.1 배지 문구: D-7 / D-14 / D-30 · 마지막 날 N시간 남음 · 기간 만료', () => {
  const t0 = Date.UTC(2027, 0, 2, 5, 0, 0);
  assert.equal(itemExpiresText(t0 + 7 * DAY, t0), 'D-7');
  assert.equal(itemExpiresText(t0 + 14 * DAY, t0), 'D-14');
  assert.equal(itemExpiresText(t0 + 30 * DAY, t0), 'D-30');
  assert.equal(itemExpiresText(t0 + 6 * DAY + 60 * 60 * 1000, t0), 'D-7', '하루가 안 됐어도 남은 날 올림');
  assert.equal(itemExpiresText(t0 + 5 * 60 * 60 * 1000, t0), '5시간 남음');
  assert.equal(itemExpiresText(t0, t0), '기간 만료');
  assert.equal(itemExpiresText(t0 - 1, t0), '기간 만료');
  assert.equal(itemExpiresText(t0 + 5 * 60 * 60 * 1000, t0, 'en'), '5h left');
  assert.equal(itemExpiresText(0, t0), '');
  const css = read('../game/style.css'), wear = read('../game/wardrobe.js'), cozy = read('../game/cozy-house.js'), main = read('../game/main.js');
  assert.ok(css.includes('.wear-term,.ps-term,.cozy-term{'), '배지 스타일');
  assert.ok(css.includes('.wear-term.expired,.ps-term.expired,.cozy-term.expired{'), '만료 배지 스타일');
  assert.ok(wear.includes("className = 'wear-term'") && wear.includes("'⏳ 기간 만료'") && wear.includes('P로 다시 받기'), '옷장 배지·다시 받기');
  assert.ok(cozy.includes("'cozy-term'") && cozy.includes('⏳ 기간 만료') && cozy.includes('다시 만들기'), '내 집 가구 목록 배지·다시 만들기');
  assert.ok(main.includes("'ps-term expired'") && main.includes('🔄 쓰레기 ${item.trashCost}개로 다시 교환'), '상점 배지·다시 교환');
});

/* ── 4. 만료 처리와 재구매/재교환/재제작 ───────────────────────────────────── */
test('2.1 기능성 아이템 만료: 착용 해제·효과 꺼짐 → 다시 사면 새 7일로 즉시 복구', () => {
  const now = Date.now();
  const bag = emptyBag();
  ownWear(bag, 'wear-cloud-wings');
  const gotAt = itemExpiresAt(bag, 'wear-cloud-wings');
  assert.ok(gotAt >= now + 7 * DAY - 1000 && gotAt <= Date.now() + 7 * DAY + 1000, '받는 순간 7일 만료 시각 저장');
  assert.equal(equipWear(bag, 'wear-cloud-wings').cape, 'wear-cloud-wings');
  assert.equal(lookEffects(equippedOf(bag)).speedMul, 1.6, '쓰는 동안 효과 그대로');
  assert.equal(lookEffects(equippedOf(bag)).fly, true);
  /* 만료 시각을 지난 것으로 바꾸면 */
  bag.itemExpires['wear-cloud-wings'] = now - 1000;
  assert.equal(isWearOwned(bag, 'wear-cloud-wings'), false, '만료된 기능성은 미보유 취급');
  assert.equal(equippedOf(bag).cape, '', '착용 해제');
  const ex = expireItemTerms(bag, now);
  assert.equal(ex.changed, true); assert.equal(ex.equipped, 1); assert.equal(bag.equipped.cape, '');
  const off = lookEffects(equippedOf(bag));
  assert.equal(off.speedMul, 1); assert.equal(off.fly, false); assert.equal(off.hasFx, false, '효과 비활성화');
  const wm = wearModel(bag);
  const wings = wm.list.find((w) => w.id === 'wear-cloud-wings');
  assert.equal(wings.owned, false); assert.equal(wings.expired, true); assert.equal(wings.termText, '기간 만료');
  /* 다시 받으면(서버가 새 만료 시각을 줌) 새 7일로 즉시 복구 */
  grantItemTerm(bag, 'wear-cloud-wings', now, now + 7 * DAY);
  assert.equal(isWearOwned(bag, 'wear-cloud-wings'), true);
  assert.equal(equipWear(bag, 'wear-cloud-wings').cape, 'wear-cloud-wings');
  assert.equal(lookEffects(equippedOf(bag)).speedMul, 1.6, '효과 다시 켜짐');
  assert.equal(wearModel(bag).list.find((w) => w.id === 'wear-cloud-wings').termText, 'D-7');
  /* 모든 기능성 5종이 같은 규칙 */
  for (const id of FUNCTIONAL_IDS) {
    const b = emptyBag(); const item = findWear(id);
    ownWear(b, id); assert.ok(itemExpiresAt(b, id) > Date.now(), id + ' 7일 시각');
    assert.equal(equipWear(b, id)[item.slot], id, id + ' 착용');
    b.itemExpires[id] = Date.now() - 1;
    assert.equal(expireItemTerms(b).equipped, 1, id + ' 만료 착용 해제');
    assert.equal(equippedOf(b)[item.slot], '', id + ' 슬롯 비움');
    assert.equal(lookEffects(equippedOf(b)).hasFx, false, id + ' 효과 꺼짐');
  }
});

test('2.1 가구 만료: 내 집 배치·좌표 해제 → 쓰레기 재교환(14일)·재제작(30일)로 새 기간', () => {
  const t0 = Date.UTC(2027, 0, 2, 5, 0, 0);
  const bag = emptyBag(); bag.trashStockSeeded = true; bag.trashStock = 100;
  assert.equal(exchangeDecor(bag, 'monstera-pot', t0).ok, true);
  assert.equal(itemExpiresAt(bag, 'monstera-pot'), t0 + 14 * DAY, '상점 교환 가구 14일');
  assert.equal(itemExpiresText(itemExpiresAt(bag, 'monstera-pot'), t0), 'D-14');
  bag.placed = ['monstera-pot'];
  bag.cozyLayout = { 'monstera-pot': { x: 1, z: 2, rot: 1 }, mat: { x: 0, z: 0, rot: 0 } };
  /* 만료 전에는 중복 교환 불가 */
  assert.equal(canExchangeDecor(bag, 'monstera-pot', t0 + DAY), false);
  assert.equal(exchangeDecor(bag, 'monstera-pot', t0 + DAY).reason, 'owned');
  /* 만료 후: 배치·좌표에서 내려가고 '다시 교환' 가능 */
  const t1 = t0 + 14 * DAY;
  assert.equal(isItemExpired(bag, 'monstera-pot', t1), true);
  const ex = expireItemTerms(bag, t1);
  assert.equal(ex.changed, true); assert.equal(ex.released, 1);
  assert.deepEqual(bag.placed, [], '내 집 배치 해제');
  assert.equal('monstera-pot' in bag.cozyLayout, false, '배치 좌표 정리');
  assert.ok('mat' in bag.cozyLayout, '기간 없는 다른 좌표는 유지');
  assert.equal(canExchangeDecor(bag, 'monstera-pot', t1), true, '만료 가구는 다시 교환 가능');
  const stockBefore = bag.trashStock;
  const re = exchangeDecor(bag, 'monstera-pot', t1);
  assert.equal(re.ok, true, '재교환 성공');
  assert.equal(bag.trashStock, stockBefore - 5, '쓰레기 5개 차감');
  assert.equal(re.expiresAt, t1 + 14 * DAY, '새 14일');
  assert.equal(isItemExpired(bag, 'monstera-pot', t1), false, '즉시 복구');
  assert.equal(bag.owned.filter((x) => x === 'monstera-pot').length, 1, '보유 목록 중복 없음');

  /* 제작 가구: 만료 전 재제작 불가 · 만료 후 재료로 다시 만들면 새 30일 */
  const b2 = emptyBag();
  b2.materials = { leaf: 4, flower: 2 };
  const mat = DECOR.find((d) => d.id === 'mat');
  const beforeCraft = Date.now();
  assert.equal(craft(b2, mat), true, '처음 제작');
  const afterCraft = Date.now();
  const exp0 = itemExpiresAt(b2, 'mat');
  assert.ok(exp0 >= beforeCraft + 30 * DAY && exp0 <= afterCraft + 30 * DAY, '제작 시점부터 30일 만료 시각');
  assert.equal(itemExpiresText(exp0, beforeCraft), 'D-30');
  assert.equal(craft(b2, mat), false, '기간 남은 가구는 다시 제작 불가');
  b2.itemExpires.mat = Date.now() - 1;
  b2.placed = ['mat']; b2.cozyLayout = { mat: { x: 0, z: 0, rot: 0 } };
  expireItemTerms(b2);
  assert.deepEqual(b2.placed, []); assert.deepEqual(b2.cozyLayout, {});
  assert.equal(canCraft(b2, mat), true, '재료 남아 있음');
  assert.equal(b2.materials.leaf, 2);
  assert.equal(craft(b2, mat), true, '만료 가구는 다시 제작 가능');
  assert.equal(b2.materials.leaf, 0, '재료 다시 소모');
  assert.equal(b2.materials.flower, 0, '재료 다시 소모');
  assert.ok(itemExpiresAt(b2, 'mat') >= Date.now() + 30 * DAY - 1000, '새 30일');
});

/* ── 5. 서버 포인트 재구매(만료 후 다시 차감 + 새 7일) ─────────────────────── */
test('2.1 서버 spend: 기능성 7일 만료 시각 저장 · 기간 중 already · 만료 후 다시 사면 포인트 새로 차감하고 새 7일', async () => {
  const nowRef = { t: NOW };
  const { db, call } = setupAd({ 'users/u1': { point: 10000, shopOwned: [] } }, nowRef);
  const r1 = await call('u1', { spend: true, itemId: 'wear-cloud-wings' });
  assert.equal(r1.code, 200); assert.equal(r1.body.ok, true); assert.equal(r1.body.already, false);
  assert.equal(r1.body.spent, 1600); assert.equal(r1.body.balance, 8400);
  assert.equal(r1.body.expiresAt, NOW + 7 * DAY, '7일 만료 시각 응답');
  assert.equal(r1.body.termDays, 7);
  assert.equal(db.store.get('users/u1').shopTerms['wear-cloud-wings'], NOW + 7 * DAY, '서버에 만료 시각 저장');
  /* 기간 중 다시 누르면 차감 0 */
  const r2 = await call('u1', { spend: true, itemId: 'wear-cloud-wings' });
  assert.equal(r2.body.already, true); assert.equal(r2.body.spent, 0); assert.equal(r2.body.balance, 8400);
  assert.equal(r2.body.expiresAt, NOW + 7 * DAY);
  /* 8일 뒤: 만료 → 다시 포인트를 받고 새 만료 시각 */
  nowRef.t = NOW + 8 * DAY;
  const r3 = await call('u1', { spend: true, itemId: 'wear-cloud-wings' });
  assert.equal(r3.code, 200); assert.equal(r3.body.already, false, '만료 후에는 재구매');
  assert.equal(r3.body.spent, 1600, '포인트 다시 차감'); assert.equal(r3.body.balance, 6800);
  assert.equal(r3.body.expiresAt, nowRef.t + 7 * DAY, '새 7일');
  assert.equal(db.store.get('users/u1').shopTerms['wear-cloud-wings'], nowRef.t + 7 * DAY);
  const ledgers = [...db.store.entries()].filter(([k]) => k.startsWith('pointLedgers/'));
  assert.equal(ledgers.length, 2, '첫 구매 + 재구매 두 번 기록');
  /* 일반 옷(영구)은 기간 없음 · 두 번째는 already */
  const p1 = await call('u1', { spend: true, itemId: 'wear-daisy-pin' });
  assert.equal(p1.body.spent, 50); assert.equal(p1.body.expiresAt, undefined);
  assert.equal(db.store.get('users/u1').shopTerms['wear-daisy-pin'], undefined, '영구 옷은 만료 시각 없음');
  assert.equal((await call('u1', { spend: true, itemId: 'wear-daisy-pin' })).body.already, true);
});

test('2.1 서버 spend: 예전에 산 기능성 아이템(만료 시각 없음)은 첫 요청에 7일이 붙고, 그 뒤 만료되면 차감한다', async () => {
  const nowRef = { t: NOW };
  const { db, call } = setupAd({ 'users/u2': { point: 3000, shopOwned: ['wear-magnet-pack'] } }, nowRef);
  const r1 = await call('u2', { spend: true, itemId: 'wear-magnet-pack' });
  assert.equal(r1.body.already, true, '기존 보유는 이번 한 번 무료로 기간만 붙음');
  assert.equal(r1.body.spent, 0);
  assert.equal(r1.body.expiresAt, NOW + 7 * DAY, '첫 요청 시점부터 7일');
  assert.equal(db.store.get('users/u2').shopTerms['wear-magnet-pack'], NOW + 7 * DAY);
  assert.equal(db.store.get('users/u2').point, 3000, '포인트 그대로');
  const r2 = await call('u2', { spend: true, itemId: 'wear-magnet-pack' });
  assert.equal(r2.body.already, true, '기간 중에는 already');
  nowRef.t = NOW + 7 * DAY + 1;
  const r3 = await call('u2', { spend: true, itemId: 'wear-magnet-pack' });
  assert.equal(r3.body.already, false, '만료 후 재구매는 차감');
  assert.equal(r3.body.spent, 900); assert.equal(db.store.get('users/u2').point, 2100);
  assert.equal(r3.body.expiresAt, nowRef.t + 7 * DAY);
});

/* ── 6. 배선 · 보존 확인 · 버전 핀 ─────────────────────────────────────────── */
test('2.1 배선: 기존 기능 보존(초록숨별만 오픈 · 3D 원목 방 10×10 · cozyLayout · 동물 NPC · 3갈래 길) + 버전 핀', () => {
  assert.deepEqual([...OPEN_WORLD_IDS], ['forest'], '초록숨별만 오픈 유지');
  assert.equal(DECOR.length, 30, '가구 30종 유지');
  assert.ok(read('../game/cozy-house.js').includes('COZY_ROOM = Object.freeze({ size: 10, half: 5'), '10×10 3D 방 유지');
  const main = read('../game/main.js'), cozy = read('../game/cozy-house.js'), engine = read('../game/engine.js'), items = read('../game/items.js');
  assert.ok(items.includes('cozyLayout:normCozyLayout(r.cozyLayout)') && cozy.includes('bag.cozyLayout = layout'), 'bag.cozyLayout 유지');
  assert.ok(engine.includes('SHOP_NPCS') && main.includes('function openNpcDialog('), '동물 NPC 유지');
  assert.ok(engine.includes('buildPlazaPaths(){') && engine.includes('spawnPlazaSignpost(){'), '3갈래 디딤돌 길·이정표 유지');
  assert.ok(main.includes('expireItemTerms(bag)') && main.includes('ensureItemTerms(bag)'), 'main 기간 점검·시드 배선');
  assert.ok(main.includes('if(isItemExpired(bag,id))return false;'), '만료 가구 배치 차단');
  assert.ok(cozy.includes('expireItemTerms(bag)'), 'cozy 만료 정리');
  assert.ok(read('../game/wardrobe.js').includes('grantItemTerm(d.bag, item.id, Date.now(), r.expiresAt)'), '재구매 응답 만료 시각 반영');

  /* 버전 핀 */
  const html = read('../game/index.html'), sw = read('../service-worker.js');
  assert.ok(html.includes('main.js?v=95') && html.includes('style.css?v=50'), 'html 쿼리 버스트 v89/v46');
  assert.ok(main.includes("from './engine.js?v=45'") && main.includes("from './items.js?v=17'") && main.includes("from './cozy-house.js?v=11'"), 'main 모듈 v40/v16/v7');
  assert.ok(main.includes("from './trash.js?v=11'") && main.includes("from './wardrobe.js?v=6'") && main.includes("from './ad-reward.js?v=10'"), 'main 모듈 v11/v5 · ad-reward v9 유지');
  assert.ok(engine.includes("from './trash.js?v=11'") && engine.includes("from './wardrobe.js?v=6'"), 'engine 모듈 v11/v5');
  assert.ok(cozy.includes("from './items.js?v=17'"), 'cozy-house items v16');
  assert.ok(/pposong-live-v99-\d{8}/.test(sw), 'CACHE v92');
  assert.equal(fs.readdirSync(new URL('../api/', import.meta.url)).filter((f) => f.endsWith('.js')).length, 12, 'api 12개 유지');
});
