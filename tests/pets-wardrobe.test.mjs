/* 뽀송별 1.4.0 🐾 미니 펫 입양 상점 · 👟 레어 신발·옷 상점(포인트 싱크) 점검 (2027-01-02 · feat/shop-pet-checkin-140)
   - 펫 6종(150P~2,000P) · 옷 12종(기본/레어/한정 · 50P~3,000P · 신발·모자·망토·가방)
   - 입양/구매 표시는 bag.pets·bag.wardrobe(및 bag.owned), 동행/착용은 bag.equippedPet·bag.equipped
   - engine.js 3D 토끼에게 즉시 반영(옷장 부품 + 따라다니는 미니 펫) · 서버 차감은 기존 spendPoints 재사용 · api 12개 그대로 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PETS, findPet, isPetOwned, equippedPetOf, adoptPet, equipPet, petModel } from '../game/pets.js';
import { WARDROBE, WEAR_SLOTS, WEAR_TIERS, findWear, isWearOwned, equippedOf, ownWear, equipWear, wearModel, emptyEquipped } from '../game/wardrobe.js';
import { WorldEngine, WORLDS } from '../game/engine.js';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');

test('미니 펫 카탈로그 6종: id·이름·가격(150P~2,000P)·이모지·설명(한/영)이 빠짐없다', () => {
  assert.ok(PETS.length >= 4 && PETS.length <= 6, '펫 4~6종');
  assert.equal(PETS.length, 6);
  assert.equal(new Set(PETS.map(p => p.id)).size, PETS.length);
  for (const p of PETS) {
    assert.ok(p.id.startsWith('pet-'), p.id + ' 접두사 pet-');
    assert.ok(p.name && p.nameEn && p.emoji && p.desc && p.descEn, p.id + ' 내용');
    assert.ok(Number.isInteger(p.price) && p.price >= 150 && p.price <= 2000, p.id + ' 가격');
  }
  /* brief 의 예시 이름들이 그대로 들어 있다 */
  for (const name of ['아기 구름이', '이끼 고양이', '솔방울 다람쥐', '별빛 강아지', '무지개 여우']) {
    assert.ok(PETS.some(p => p.name === name), '포함: ' + name);
  }
  assert.equal(findPet('pet-moss-cat').name, '이끼 고양이');
  assert.equal(findPet('nope'), null);
});

test('옷장 카탈로그 12종: 기본/레어/한정 × 신발·모자·망토·가방 · 50P~3,000P', () => {
  assert.ok(WARDROBE.length >= 10 && WARDROBE.length <= 12, '옷 10~12종');
  assert.equal(WARDROBE.length, 12);
  assert.equal(new Set(WARDROBE.map(w => w.id)).size, WARDROBE.length);
  const slots = WEAR_SLOTS.map(s => s.id);
  assert.deepEqual(slots, ['shoes', 'hat', 'cape', 'bag']);
  const tiers = Object.keys(WEAR_TIERS);
  assert.deepEqual(tiers, ['basic', 'rare', 'limited']);
  for (const slot of slots) {
    for (const tier of tiers) {
      assert.ok(WARDROBE.some(w => w.slot === slot && w.tier === tier), `${slot} · ${tier} 아이템`);
    }
  }
  for (const w of WARDROBE) {
    assert.ok(w.id.startsWith('wear-'), w.id + ' 접두사 wear-');
    assert.ok(slots.includes(w.slot), w.id + ' 슬롯');
    assert.ok(tiers.includes(w.tier), w.id + ' 등급');
    assert.ok(w.name && w.nameEn && w.emoji && w.desc && w.descEn, w.id + ' 내용');
    assert.ok(Number.isInteger(w.price) && w.price >= 50 && w.price <= 3000, w.id + ' 가격');
  }
  const prices = WARDROBE.map(w => w.price);
  assert.equal(Math.min(...prices), 50, '50P 아이템 포함');
  assert.ok(Math.max(...prices) >= 3000, '3,000P 아이템 포함');
  const pick = (n) => WARDROBE.find(w => w.name === n);
  assert.equal(pick('새싹 스니커즈').price, 100);
  assert.equal(pick('구름 러닝화').price, 600);
  assert.equal(pick('별빛 에디션 스니커즈').price, 2500);
  assert.equal(pick('숲요정 망토').price, 1500);
  assert.equal(findWear('wear-rainbow-satchel').tier, 'limited');
  assert.equal(findWear('nope'), null);
});

test('펫 입양·동행: bag.pets·bag.equippedPet · 보유하지 않은 펫은 동행 불가 · 토글', () => {
  const bag = { pets: [], owned: [], equippedPet: '' };
  assert.equal(isPetOwned(bag, 'pet-moss-cat'), false);
  assert.equal(equipPet(bag, 'pet-moss-cat'), '', '보유 전엔 동행 불가');
  assert.equal(adoptPet(bag, 'pet-moss-cat'), true);
  assert.equal(adoptPet(bag, 'pet-moss-cat'), false, '이미 있으면 false');
  assert.deepEqual(bag.pets, ['pet-moss-cat']);
  assert.ok(bag.owned.includes('pet-moss-cat'));
  assert.equal(isPetOwned(bag, 'pet-moss-cat'), true);
  assert.equal(equipPet(bag, 'pet-moss-cat'), 'pet-moss-cat');
  assert.equal(equippedPetOf(bag), 'pet-moss-cat');
  assert.equal(adoptPet(bag, 'pet-x'), false, '모르는 펫은 안 받음');
  assert.equal(equipPet(bag, 'pet-moss-cat'), '', '다시 누르면 잠시 쉬기');
  assert.equal(equippedPetOf(bag), '');
  /* 서버 shopOwned 가 bag.owned 에만 합쳐진 경우도 보유로 인정 */
  const bag2 = { pets: [], owned: ['pet-cloud-baby'], equippedPet: 'pet-cloud-baby' };
  assert.equal(isPetOwned(bag2, 'pet-cloud-baby'), true);
  assert.equal(equippedPetOf(bag2), 'pet-cloud-baby');
  const m = petModel(bag2);
  assert.equal(m.ownedCount, 1);
  assert.equal(m.total, 6);
  assert.equal(m.equipped, 'pet-cloud-baby');
  assert.equal(m.list.find(p => p.id === 'pet-cloud-baby').equipped, true);
});

test('옷장 구매·착용: bag.wardrobe·bag.equipped{shoes,hat,cape,bag} · 같은 슬롯 교체 · 보유 안 한 옷은 무시', () => {
  const bag = { wardrobe: [], owned: [], equipped: emptyEquipped() };
  assert.equal(ownWear(bag, 'wear-sprout-sneakers'), true);
  assert.equal(ownWear(bag, 'wear-sprout-sneakers'), false);
  assert.equal(ownWear(bag, 'nope'), false);
  assert.deepEqual(bag.wardrobe, ['wear-sprout-sneakers']);
  assert.equal(isWearOwned(bag, 'wear-sprout-sneakers'), true);

  let eq = equipWear(bag, 'wear-sprout-sneakers');
  assert.equal(eq.shoes, 'wear-sprout-sneakers');
  assert.equal(bag.equipped.shoes, 'wear-sprout-sneakers');
  /* 다른 슬롯은 그대로 */
  ownWear(bag, 'wear-daisy-pin');
  eq = equipWear(bag, 'wear-daisy-pin');
  assert.equal(eq.hat, 'wear-daisy-pin');
  assert.equal(eq.shoes, 'wear-sprout-sneakers');
  /* 같은 슬롯의 새 신발을 신으면 바꿔 신는다 */
  ownWear(bag, 'wear-starlight-sneakers');
  eq = equipWear(bag, 'wear-starlight-sneakers');
  assert.equal(eq.shoes, 'wear-starlight-sneakers');
  /* 한 번 더 누르면 벗기 */
  eq = equipWear(bag, 'wear-starlight-sneakers');
  assert.equal(eq.shoes, '');
  assert.equal(eq.hat, 'wear-daisy-pin', '다른 슬롯은 유지');
  /* 보유하지 않은 옷은 착용되지 않는다 */
  eq = equipWear(bag, 'wear-moon-crown');
  assert.equal(eq.hat, 'wear-daisy-pin');
  /* 이상한 값이 저장돼 있어도 보유한 옷만 남긴다 */
  const dirty = { wardrobe: ['wear-moss-cape'], owned: [], equipped: { shoes: 'wear-cloud-runners', hat: 'wear-moss-cape', cape: 'wear-moss-cape', bag: 'garbage' } };
  assert.deepEqual(equippedOf(dirty), { shoes: '', hat: '', cape: 'wear-moss-cape', bag: '' }, '슬롯이 틀리거나 보유하지 않은 값은 버림');
  const wm = wearModel(bag);
  assert.equal(wm.ownedCount, 3);
  assert.equal(wm.total, 12);
  assert.equal(wm.equipped.hat, 'wear-daisy-pin');
});

test('가방(loadBag·emptyBag)에 1.4.0 필드(pets·equippedPet·wardrobe·equipped·checkin)가 합쳐지고, 예전 저장값도 안전하다', async () => {
  const mem = new Map();
  globalThis.localStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => { mem.set(k, String(v)); },
    removeItem: (k) => { mem.delete(k); },
  };
  const items = await import('../game/items.js');
  const empty = items.emptyBag();
  assert.deepEqual(empty.pets, []);
  assert.equal(empty.equippedPet, '');
  assert.deepEqual(empty.wardrobe, []);
  assert.deepEqual(empty.equipped, { shoes: '', hat: '', cape: '', bag: '' });
  assert.deepEqual(empty.checkin, { lastDay: '', streak: 0, doubledDay: '' });

  /* 예전 저장값(1.3.0 이전: 새 필드 없음)을 읽어도 기본값으로 채워진다 */
  mem.set('pposong-items-v4:u1', JSON.stringify({ materials: { leaf: 2 }, collected: ['a'], owned: ['shop-mat'], placed: [], awards: [], dex: {}, stars: {}, star: {}, faeryLines: {}, quiz: {} }));
  const legacy = items.loadBag('u1');
  assert.equal(legacy.materials.leaf, 2);
  assert.deepEqual(legacy.pets, []);
  assert.equal(legacy.equippedPet, '');
  assert.deepEqual(legacy.equipped, { shoes: '', hat: '', cape: '', bag: '' });
  assert.deepEqual(legacy.checkin, { lastDay: '', streak: 0, doubledDay: '' });

  /* 저장 → 다시 읽기 왕복 */
  legacy.pets.push('pet-moss-cat');
  legacy.equippedPet = 'pet-moss-cat';
  legacy.wardrobe.push('wear-sprout-sneakers');
  legacy.equipped.shoes = 'wear-sprout-sneakers';
  legacy.checkin = { lastDay: '2027-01-02', streak: 3, doubledDay: '2027-01-02' };
  items.saveBag('u1', legacy);
  const back = items.loadBag('u1');
  assert.deepEqual(back.pets, ['pet-moss-cat']);
  assert.equal(back.equippedPet, 'pet-moss-cat');
  assert.deepEqual(back.wardrobe, ['wear-sprout-sneakers']);
  assert.equal(back.equipped.shoes, 'wear-sprout-sneakers');
  assert.deepEqual(back.checkin, { lastDay: '2027-01-02', streak: 3, doubledDay: '2027-01-02' });

  /* 깨진 저장값도 기본 모양으로 */
  mem.set('pposong-items-v4:u2', '{broken');
  assert.deepEqual(items.loadBag('u2').pets, []);
  mem.set('pposong-items-v4:u3', JSON.stringify({ pets: 'oops', equippedPet: 5, wardrobe: [1, 'wear-daisy-pin'], equipped: { shoes: 7, hat: 'wear-daisy-pin' }, checkin: { streak: -3 } }));
  const fixed = items.loadBag('u3');
  assert.deepEqual(fixed.pets, []);
  assert.equal(fixed.equippedPet, '');
  assert.deepEqual(fixed.wardrobe, ['wear-daisy-pin']);
  assert.deepEqual(fixed.equipped, { shoes: '', hat: 'wear-daisy-pin', cape: '', bag: '' });
  assert.deepEqual(fixed.checkin, { lastDay: '', streak: 0, doubledDay: '' });
});

function landEngine() {
  const o = Object.create(WorldEngine.prototype);
  Object.assign(o, { cb: {}, gl: null, objects: [], chunks: new Map(), chunkCenter: '', stations: [], planets: [], inputs: new Set(), mode: 'orbit', selected: 0, heal: 5, visitors: [], fx: [], butterflies: [] });
  o.land(0);
  return o;
}

test('engine.js 3D: setWardrobe 로 토끼에게 옷이 입혀지고 setPet 으로 미니 펫이 토끼 뒤옆을 따라다닌다', () => {
  const o = landEngine();
  assert.equal(o.mode, 'land');
  const baseObjects = o.objects.length, baseRabbit = o.rabbit.length;

  /* 옷 4벌(신발·모자·망토·가방) → 토끼 부품이 늘고 objects 에 들어간다 */
  o.setWardrobe({ shoes: 'wear-sprout-sneakers', hat: 'wear-daisy-pin', cape: 'wear-moss-cape', bag: 'wear-clover-pouch' });
  assert.ok(o.wardrobeParts.length > 0, '옷장 부품');
  assert.equal(o.rabbit.length, baseRabbit + o.wardrobeParts.length, '토끼와 함께 움직이도록 rabbit 에 붙음');
  assert.equal(o.objects.length, baseObjects + o.wardrobeParts.length);
  for (const part of o.wardrobeParts) {
    assert.ok(Array.isArray(part.rabbitOffset), '토끼 좌표 오프셋');
    assert.equal(part.wardrobePart, true);
  }
  /* 모자를 바꾸면 이전 모자 부품은 빠지고 새 부품만 남는다 */
  const hatCount = o.wardrobeParts.length;
  o.setWardrobe({ shoes: 'wear-sprout-sneakers', hat: 'wear-moon-crown', cape: 'wear-moss-cape', bag: 'wear-clover-pouch' });
  assert.equal(o.wardrobeParts.length, hatCount + 2, '데이지 2개 → 왕관 4개');
  assert.ok(o.rabbit.some(p => p.wardrobePart), '새 옷 부품이 rabbit 에');

  /* 미니 펫: 부품이 생기고 update() 가 토끼 뒤옆으로 따라오게 한다 */
  o.setPet('pet-moss-cat');
  assert.ok(o.petParts.length >= 6, '펫 부품');
  assert.equal(o.pet.id, 'pet-moss-cat');
  for (const part of o.petParts) assert.equal(part.petPart, true);
  assert.equal(o.objects.length, baseObjects + o.wardrobeParts.length + o.petParts.length);
  o.update(0.016);
  assert.ok(o.pet.init, '펫 위치 초기화');
  const d0 = Math.hypot(o.pet.x - o.avatar.x, o.pet.z - o.avatar.z);
  assert.ok(d0 > 0.5 && d0 < 2.2, '토끼 뒤옆(약 1.4) 거리: ' + d0.toFixed(2));
  for (let i = 0; i < 90; i++) o.update(0.016);
  const d1 = Math.hypot(o.pet.x - o.avatar.x, o.pet.z - o.avatar.z);
  assert.ok(d1 < 2.0, '가만히 서 있으면 옆에 머문다');
  const head = o.petParts.find(p => !p.shadow);
  assert.ok(Math.abs(head.pos[0] - o.pet.x) < 0.3 && Math.abs(head.pos[2] - o.pet.z) < 0.3, '펫 부품이 펫 위치를 따라감');

  /* 토끼가 걸어가면 펫도 따라온다 */
  o.inputs.add('w');
  for (let i = 0; i < 120; i++) o.update(0.016);
  o.inputs.delete('w');
  for (let i = 0; i < 60; i++) o.update(0.016);
  const d2 = Math.hypot(o.pet.x - o.avatar.x, o.pet.z - o.avatar.z);
  assert.ok(d2 < 2.4, '걸어간 뒤에도 따라와 있음: ' + d2.toFixed(2));

  /* 내 토끼 색(setMyColor)은 옷 색을 바꾸지 않는다 */
  const hatColor = o.wardrobeParts[0].color;
  o.setMyColor(0xcfe6b4);
  assert.equal(o.wardrobeParts[0].color, hatColor, '옷 색 유지');

  /* 정리: 펫·옷을 비우면 object 가 원래대로 돌아오고, 부품은 objects·rabbit 에서 빠진다 */
  o.setPet('');
  o.setWardrobe({});
  assert.equal(o.petParts.length, 0);
  assert.equal(o.wardrobeParts.length, 0);
  assert.equal(o.rabbit.length, baseRabbit);
  assert.equal(o.objects.filter(x => x.petPart || x.wardrobePart).length, 0);

  /* 모든 펫·옷 아이템이 오류 없이 만들어지고, object 수가 상한(850+여유) 안 */
  for (const p of PETS) {
    o.setPet(p.id);
    assert.ok(o.petParts.length >= 6, p.id + ' 부품');
    o.setPet('');
  }
  for (const w of WARDROBE) {
    o.setWardrobe({ [w.slot]: w.id });
    assert.ok(o.wardrobeParts.length >= 2, w.id + ' 부품');
  }
  o.setPet('pet-rainbow-fox');
  assert.ok(o.objects.length <= 850 + 60, '객체 수 상한: ' + o.objects.length);
});

test('engine.js: 행성에 착륙할 때 가방의 착용 옷·미니 펫이 그대로 적용된다(land → applyLook)', () => {
  const o = Object.create(WorldEngine.prototype);
  Object.assign(o, {
    cb: {}, gl: null, objects: [], chunks: new Map(), chunkCenter: '', stations: [], planets: [], inputs: new Set(), mode: 'orbit', selected: 0, heal: 5,
    avatars: 0, visitors: [], fx: [], butterflies: [],
    equippedWardrobe: { shoes: 'wear-cloud-runners', hat: 'wear-mushroom-hat', cape: 'wear-aurora-cape', bag: 'wear-rainbow-satchel' }, equippedPet: 'pet-rainbow-fox',
  });
  o.land(WORLDS.findIndex(w => w.id === 'forest'));
  assert.ok(o.wardrobeParts.length >= 10, '착륙 직후 옷 입음');
  assert.ok(o.petParts.length >= 6 && o.pet.id === 'pet-rainbow-fox', '착륙 직후 펫 동행');
  /* 다른 별에 다시 착륙해도 유지된다 */
  o.land(1);
  assert.ok(o.wardrobeParts.length >= 10 && o.pet && o.pet.id === 'pet-rainbow-fox', '다른 별에서도 유지');
});

test('배선: 가방 진입 카드 · 허브 3탭 · spendPoints 재사용 · 내 별 카드에 펫 표시 · 새 api 없음(12개)', () => {
  const main = read('../game/main.js');
  const hub = read('../game/shop-pet-hub.js');
  const pets = read('../game/pets.js');
  const wear = read('../game/wardrobe.js');
  const engine = read('../game/engine.js');
  const star = read('../game/my-star-panel.js');

  assert.ok(main.includes('🛍️ 출석 · 펫 · 옷장'), '가방 진입 카드');
  assert.ok(main.includes("entry.addEventListener('click',()=>renderShopPetHub('checkin'))"), '진입 카드 클릭 → 허브');
  assert.ok(main.includes("showPanel('shoppet','출석 · 펫 · 옷장'"), '허브 패널');
  assert.ok(main.includes('applyEngineLook()'), '가방 착용값을 3D 에 반영');
  assert.ok(main.includes("engine?.setWardrobe(bag.equipped||{})") && main.includes("engine?.setPet(bag.equippedPet||'')"), 'engine setWardrobe·setPet 호출');
  assert.ok(main.includes("id.startsWith('pet-')") && main.includes("id.startsWith('wear-')"), '서버 shopOwned 를 가방 pets·wardrobe 로 합침');
  assert.ok(!main.includes('data-panel="shoppet"'), '하단 탭 5개 유지');

  assert.ok(hub.includes("id: 'checkin'") && hub.includes("id: 'pets'") && hub.includes("id: 'wardrobe'"), '허브 3탭');
  assert.ok(hub.includes("mountCheckinPanel") && hub.includes("mountPetsPanel") && hub.includes("mountWardrobePanel"), '세 탭 마운트');

  assert.ok(pets.includes("spendPoints(u, pet.id)"), '펫 입양은 기존 spendPoints(서버 spend:true) 재사용');
  assert.ok(wear.includes("spendPoints(u, item.id)"), '옷 구매는 기존 spendPoints 재사용');
  assert.ok(pets.includes("from './ad-reward.js?v=7'") && wear.includes("from './ad-reward.js?v=7'"), 'ad-reward v7 공유');
  assert.ok(pets.includes('bag.equippedPet') || pets.includes('d.bag.equippedPet = pet.id'), 'bag.equippedPet 저장');
  assert.ok(wear.includes('d.bag.equipped = cur'), 'bag.equipped 저장');

  assert.ok(engine.includes('setWardrobe(equipped={})') && engine.includes('setPet(id)') && engine.includes('applyLook()'), 'engine 3D 옷·펫');
  assert.ok(engine.includes("'pet-cloud-baby'") && engine.includes("'pet-rainbow-fox'") && engine.includes("'pet-moon-whale'"), '펫 6종 3D 모양');
  assert.ok(engine.includes("'wear-starlight-sneakers'") && engine.includes("'wear-aurora-cape'") && engine.includes("'wear-rainbow-satchel'"), '옷 3D 모양');

  assert.ok(star.includes("from './pets.js?v=1'"), '내 별 카드가 펫을 읽음');
  assert.ok(star.includes('mystar-pet'), '내 별 카드에 함께 다니는 펫 한 줄');
  assert.ok(star.includes('equippedPetOf'), '동행 펫 계산');

  const apiFiles = fs.readdirSync(new URL('../api/', import.meta.url)).filter(f => f.endsWith('.js'));
  assert.equal(apiFiles.length, 12, 'Vercel 서버리스 함수 12개 유지 — 새 api 파일 금지');
  const api = read('../api/pposong-ad-reward.js');
  for (const id of [...PETS.map(p => p.id), ...WARDROBE.map(w => w.id)]) assert.ok(api.includes(`'${id}'`), '서버 SHOP: ' + id);
});
