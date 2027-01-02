/* 뽀송별 1.7.0 (2027-01-02) — 🏪 별마다 큰 3D 상점 · 쓰레기 보유 재고 · 가구 21종(총 30종) · 재료 교환 (#87820/#87833/#87967) */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  DECOR, RECYCLE_DECOR, MATERIAL_EXCHANGE, COLLECT, TRASH_SHOP_WORLDS,
  emptyBag, trashStockOf, addTrashStock, spendTrashStock,
  recycleDecorOf, canExchangeDecor, exchangeDecor, findMaterialExchange, exchangeMaterial,
} from '../game/items.js';
import { huntStore, withHunt, nextHunt, pickFromHunt, huntOf, storeTrashTotal, seedTrashStock } from '../game/trash.js';
import { WorldEngine, WORLDS, PLANET_SHOPS } from '../game/engine.js';
import { COZY_SLOTS, COZY_SPRITE_W, COZY_MAX_DECOR, SPRITE, familyOf } from '../game/cozy-house.js';
import { english } from '../game/i18n.js';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
function landed(worldId = 'forest') {
  const o = Object.create(WorldEngine.prototype);
  Object.assign(o, { cb: {}, gl: null, objects: [], chunks: new Map(), chunkCenter: '', stations: [], planets: [], inputs: new Set(), mode: 'orbit', selected: 0, heal: 5, visitors: [], fx: [], butterflies: [], now: 0, suction: new Map(), trashPicked: new Set(), trashRound: 0, collectedKeys: new Set(), homeDecor: [], equippedWardrobe: { shoes: '', hat: '', cape: '', bag: '' }, equippedPet: '' });
  o.land(WORLDS.findIndex((w) => w.id === worldId));
  return o;
}

/* ── 1. 쓰레기 누적 재고(bag.trashStock) ──────────────────────────────── */
test('쓰레기 재고: 주울 때마다 +1 누적 · 한 바퀴 완주(nextHunt) 뒤에도 0으로 사라지지 않고 그대로 남는다', () => {
  const bag = emptyBag();
  assert.equal(bag.trashStock, 0);
  assert.equal(bag.trashStockSeeded, false);
  bag.trashStockSeeded = true;
  for (let i = 0; i < 10; i++) addTrashStock(bag, 1);
  assert.equal(trashStockOf(bag), 10, '10개 누적');
  const store = huntStore(null);
  let h = huntOf(store, 'forest', 10);
  for (let i = 0; i < 10; i++) h = pickFromHunt(h, { key: `t:forest:0:${i}:0:0`, typeId: 'paper_cup' }, 10).hunt;
  assert.equal(h.count, 10);
  const next = nextHunt(h);
  assert.equal(next.count, 0, '한 바퀴 수거 칸은 새 바퀴로 0');
  assert.equal(next.total, 10, '총 주운 기록은 유지');
  assert.equal(trashStockOf(bag), 10, '보유 쓰레기 재고는 0으로 사라지지 않고 그대로');
  assert.equal(spendTrashStock(bag, 4), true);
  assert.equal(trashStockOf(bag), 6, '상점에서 쓴 만큼만 줄어듦');
  assert.equal(spendTrashStock(bag, 99), false, '재고보다 많이 쓰면 실패');
  assert.equal(trashStockOf(bag), 6);
});

test('예전 기기 최초 로드: hunt.total 이 있으면 그만큼 trashStock 을 한 번만 안전하게 채운다', () => {
  const store = withHunt(withHunt(huntStore(null), 'forest', { round: 1, total: 13 }), 'ocean', { total: 7 });
  assert.equal(storeTrashTotal(store), 20);
  const legacy = { trashStock: 0, trashStockSeeded: false };
  const r = seedTrashStock(legacy, store);
  assert.equal(r.changed, true);
  assert.equal(r.seeded, 20);
  assert.equal(legacy.trashStock, 20);
  assert.equal(legacy.trashStockSeeded, true);
  /* 써서 줄어든 뒤에는 다시 채우지 않는다(무한 충전 방지) */
  legacy.trashStock = 3;
  const again = seedTrashStock(legacy, store);
  assert.equal(again.changed, false);
  assert.equal(legacy.trashStock, 3);
  const fresh = { trashStock: 0, trashStockSeeded: false };
  assert.equal(seedTrashStock(fresh, huntStore(null)).stock, 0, '기록 없는 새 기기는 0');
});

/* ── 2. 가구 21종 신규(총 30종) · 재료 7종 교환 ─────────────────────────── */
test('꾸미기 가구 21종 신규(총 30종): 7개 별마다 3종 · 쓰레기 5~20개 · 모든 가구에 SVG 스프라이트', () => {
  assert.equal(DECOR.length, 30);
  assert.equal(RECYCLE_DECOR.length, 21, '신규 쓰레기 교환 가구 21종(15종+)');
  assert.deepEqual([...new Set(RECYCLE_DECOR.map((d) => d.world))], TRASH_SHOP_WORLDS);
  for (const wid of TRASH_SHOP_WORLDS) {
    const list = recycleDecorOf(wid);
    assert.equal(list.length, 3, wid + ' 전용 가구 3종');
    for (const it of list) {
      assert.equal(it.kind, 'recycle');
      assert(it.trashCost >= 5 && it.trashCost <= 20, it.id + ' 쓰레기 5~20개');
      assert(it.name && it.emoji && it.desc, it.id + ' 문구');
      assert.equal(typeof SPRITE[it.id], 'function', it.id + ' 스프라이트');
      assert(SPRITE[it.id]().includes('<svg'), it.id + ' SVG');
      assert(COZY_SPRITE_W[familyOf(it.id)] > 0, it.id + ' 폭');
    }
  }
  assert.equal(new Set(DECOR.map((d) => d.id)).size, DECOR.length, 'id 중복 없음');
  assert.equal(recycleDecorOf().length, 21, '전체 보기');
});

test('별 상점 교환: 쓰레기 N개로 가구 1개(중복 구매 불가·재고 부족 차단) · 재료는 쓰레기 2~3개 → 재료 1개', () => {
  const bag = emptyBag(); bag.trashStockSeeded = true;
  bag.trashStock = 10;
  assert.equal(canExchangeDecor(bag, 'monstera-pot'), true);
  const r = exchangeDecor(bag, 'monstera-pot');
  assert.equal(r.ok, true);
  assert.equal(bag.trashStock, 5, '10 - 5');
  assert(bag.owned.includes('monstera-pot'));
  assert.equal(exchangeDecor(bag, 'monstera-pot').ok, false, '이미 가진 가구는 다시 못 바꿈');
  assert.equal(exchangeDecor(bag, 'fabric-sofa').reason, 'stock', '20개 필요한데 5개는 부족');
  assert.equal(bag.trashStock, 5, '실패 시 재고 그대로');
  /* 재료 교환 탭(#87833) */
  assert.equal(MATERIAL_EXCHANGE.length, 7);
  for (const m of MATERIAL_EXCHANGE) {
    assert(m.trashCost === 2 || m.trashCost === 3, m.id + ' 쓰레기 2~3개');
    assert(Object.values(COLLECT).some((c) => c.id === m.id), m.id + ' 기존 제작 재료');
  }
  const m1 = exchangeMaterial(bag, 'leaf');
  assert.equal(m1.ok, true); assert.equal(bag.trashStock, 3); assert.equal(bag.materials.leaf, 1);
  const m2 = exchangeMaterial(bag, 'star');
  assert.equal(m2.ok, true); assert.equal(bag.trashStock, 0); assert.equal(bag.materials.star, 1);
  assert.equal(exchangeMaterial(bag, 'shell').reason, 'stock', '재고 0이면 실패');
  assert.equal(bag.materials.shell || 0, 0);
});

/* ── 3. 별 7개 큰 3D 상점 ─────────────────────────────────────────────── */
test('별 7개 모두 큰 3D 상점 건물·입구 스테이션을 세운다 — 내 집 푯말(-x) 반대편(+x), 오브젝트 상한 유지', () => {
  for (const w of WORLDS) {
    const o = landed(w.id);
    const shop = o.objects.filter((x) => x.planetShop === w.id);
    assert(shop.length >= 3, w.id + ' 상점 몸통·빛·그림자');
    assert(shop.some((x) => x.planetShopPart === 'body' && x.useVC), w.id + ' 건물 몸통(정점 색)');
    assert(shop.some((x) => x.planetShopPart === 'glow' && x.emis > 0), w.id + ' 쇼윈도 빛');
    assert(o.planetShop && o.planetShop.worldId === w.id, w.id + ' planetShop 좌표');
    assert(o.planetShop.x > 0 && o.planetShop.x > 1.2, w.id + ' 착륙 지점 오른쪽(내 집 푯말 반대)');
    const st = o.stations.find((s) => s.kind === 'planetshop');
    assert(st, w.id + ' 상점 스테이션');
    assert.equal(PLANET_SHOPS.x, o.planetShop.x);
    assert(o.objects.length <= 850, w.id + ' 오브젝트 ' + o.objects.length + ' ≤ 850');
    assert(!o.objects.some((x) => x.shape === 'pedestal' && Math.abs(x.pos[0] - st.x) < .01 && Math.abs(x.pos[2] - st.z) < .01), '상점 입구에 기둥이 겹치지 않음');
  }
  const f = landed('forest'); f.w = 800; f.h = 600;
  const p = f.project(f.planetShop.anchor);
  assert.equal(f.shopAtScreen(p.x, p.y), true, '건물을 화면에서 누르면 상점 열림');
  assert.equal(f.shopAtScreen(p.x + 700, p.y), false);
});

/* ── 4. 내 집 슬롯 12곳 · 바로 배치 ─────────────────────────────────────── */
test('내 집 꾸미기 슬롯 12곳(COZY_MAX_DECOR 12) · 산 새 가구를 바로 배치할 수 있다(12개 넘으면 차단)', () => {
  assert.equal(COZY_SLOTS.length, 12);
  assert.equal(COZY_MAX_DECOR, 12);
  const bag = emptyBag(); bag.trashStockSeeded = true; bag.trashStock = 500;
  for (const it of RECYCLE_DECOR) {
    const r = exchangeDecor(bag, it);
    assert.equal(r.ok, true, it.id);
  }
  assert.equal(bag.owned.filter((id) => RECYCLE_DECOR.some((d) => d.id === id)).length, 21);
  const main = read('../game/main.js');
  assert(main.includes('function placeDecorInCozyHouse(id)'), '바로 내 집에 놓기 헬퍼');
  assert(main.includes('if(bag.placed.length>=COZY_MAX_DECOR)return false'), '12개 한도');
  assert(main.includes("bag.placed.push(id);return true"), 'placed 슬롯 추가');
});

/* ── 5. 상점 UI · 쓰레기 재고 표시 · 재료 교환 탭 ─────────────────────────── */
test('상점 모달 openPlanetShop: 🗑️ 보유 쓰레기 · 가구 교환/재료 교환 두 탭 · 바로 내 집에 놓기 · 뒤로가기 닫기', () => {
  const main = read('../game/main.js'), html = read('../game/index.html'), css = read('../game/style.css');
  assert(html.includes('id="planetShop"') && html.includes('class="planet-shop"'));
  assert(main.includes('function openPlanetShop(') && main.includes('function renderPlanetShop(') && main.includes('function closePlanetShop('));
  assert(main.includes("'🛋️ 가구 교환'") && main.includes("'♻️ 재료 교환'"), '두 탭');
  assert(main.includes('✨ ${w.name} 전용') && main.includes("'전체 가구'"), '이 별 전용/전체 보기');
  assert(main.includes("'보유 쓰레기'") && main.includes('🗑️'), '보유 쓰레기 표시');
  assert(main.includes('한 바퀴를 다 주워도 쓰레기는 0으로 사라지지 않아요'), '쓰레기 재고가 사라지지 않음 안내');
  assert(main.includes('쓰레기 ${item.trashCost}개로 교환'), '쓰레기 N개로 교환 버튼');
  assert(main.includes('🏡 바로 내 집에 놓기'), '바로 내 집에 놓기');
  assert(main.includes('exchangeMaterial(bag,m.id)') && main.includes('MATERIAL_EXCHANGE'), '재료 교환 탭 동작');
  assert(main.includes("if(kind==='planetshop'){openPlanetShop(engine?.world?.id);return}"), '입구 station → 상점 모달');
  assert(main.includes("station?.kind==='planetshop'?'🛍️ 상점 들어가기'"), '입구 버튼 문구');
  assert(main.includes('onShopTap:(wid)=>openNpcDialog('), '건물 클릭 → 점원 대화창(2.0)');
  assert(main.includes('if(shopHost&&!shopHost.hidden){closePlanetShop();return true}'), '뒤로가기로 상점 닫기');
  assert(css.includes('.planet-shop .ps-stock') && css.includes('.planet-shop .ps-tabs') && css.includes('.planet-shop .ps-grid'), '상점 스타일');
  /* 쓰레기 패널 · HUD 에도 보유 쓰레기 표시 */
  assert(main.includes('🗑️ 보유 쓰레기 ${trashStockOf(bag)}개 — 한 바퀴를 완주해도 0으로 사라지지 않고 계속 쌓여요.'), '쓰레기 패널 재고 안내');
  assert(main.includes('addTrashStock(bag,1);storeBag();'), '주울 때마다 재고 +1');
  /* 영어 번역 */
  assert.equal(english('보유 쓰레기'), 'Trash in stock');
  assert.equal(english('🛋️ 가구 교환'), '🛋️ Trade furniture');
  assert.equal(english('♻️ 재료 교환'), '♻️ Trade materials');
  assert.equal(english('몬스테라 화분'), 'Monstera pot');
});

/* ── 6. 버전 핀 ──────────────────────────────────────────────────────── */
test('버전 핀 1.7.0: main.js v86 · style.css v44 · engine.js v37 · items.js v13 · trash.js v8 · cozy-house.js v4 · i18n.js v56 · CACHE v89 · api 12개 유지', () => {
  const html = read('../game/index.html'), main = read('../game/main.js'), sw = read('../service-worker.js'), engine = read('../game/engine.js');
  assert(html.includes('main.js?v=94') && html.includes('style.css?v=50'));
  assert(main.includes("from './engine.js?v=44'") && main.includes("from './items.js?v=17'") && main.includes("from './cozy-house.js?v=11'"));
  assert(main.includes("from './trash.js?v=11'") && main.includes("from './i18n.js?v=60'"));
  assert(engine.includes("from './trash.js?v=11'"));
  assert(/pposong-live-v98-\d{8}/.test(sw), 'CACHE v90');
  assert.equal(fs.readdirSync(new URL('../api/', import.meta.url)).filter((f) => f.endsWith('.js')).length, 12, 'api 12개 유지');
});
