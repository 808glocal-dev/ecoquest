/* 뽀송별 1.6.2 — 2027-01-02 비주얼 리메이크·기능성 5종·UX 정리 점검 (feat/remake-162)
   - 기본 토끼 가방 제거(#87257) · 3D 조형 리메이크(왕관·망토·신발·모자·미니 펫) · 초록숨별 잔디·들꽃·돌길·꽃가루·따뜻한 햇살
   - 레어·한정 기능성 5종(구름 날개·자석 배낭·번개 망토·별빛 왕관·황금 에코백) — lookEffects·trash 목표 20·engine 실제 효과
   - 내 집 3D 토끼 미리보기(2D SVG 제거) · 하단 '함께 N명' 알약 제거 + 머리 위 닉네임 라벨 · 터치 글자 선택 방지 · 뒤로가기(popstate) */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  WARDROBE, WEAR_SLOTS, WEAR_GRADES, FUNCTIONAL_IDS, BASKET_BASE, BASKET_DOUBLE,
  findWear, lookEffects, equipWear, ownWear, equippedOf, emptyEquipped,
} from '../game/wardrobe.js';
import { WorldEngine, WORLDS, visitorLookSpecs, visitorPetSpecs, petSpecs, createRabbitPreview } from '../game/engine.js';
import { TRASH_TARGET, TRASH_TARGET_MAX, pickFromHunt, nextHunt, emptyHunt, huntStore, withHunt, huntText } from '../game/trash.js';
import { english } from '../game/i18n.js';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');

function landEngine(worldId = 'forest') {
  const o = Object.create(WorldEngine.prototype);
  Object.assign(o, { cb: {}, gl: null, objects: [], chunks: new Map(), chunkCenter: '', stations: [], planets: [], inputs: new Set(), mode: 'orbit', selected: 0, heal: 5, visitors: [], fx: [], butterflies: [], now: 0, suction: new Map(), trashPicked: new Set(), trashRound: 0, collectedKeys: new Set(), homeDecor: [], equippedWardrobe: {shoes:'',hat:'',cape:'',bag:''}, equippedPet: '' });
  o.land(WORLDS.findIndex(w => w.id === worldId));
  return o;
}

/* ── 1. 기본 토끼 가방 제거 (#87257) ─────────────────────────────────────── */
test('기본 토끼의 분홍 가방이 사라졌다 — 가방은 bag 슬롯을 명시적으로 착용했을 때만 보인다', () => {
  const o = landEngine('forest');
  assert.equal(o.rabbit.filter(p => p.partRole === 'bag').length, 0, '기본 토끼에 bag 부품 없음');
  assert.equal(o.rabbit.some(p => !p.wardrobePart && p.partRole === 'bag'), false, '기본 가방 부품 없음');
  o.setWardrobe({});
  assert.equal(o.rabbit.filter(p => p.partRole === 'bag').length, 0, '가방 슬롯이 비면 등에 아무것도 없음');
  o.setWardrobe({ bag: 'wear-magnet-pack' });
  assert.ok(o.rabbit.filter(p => p.partRole === 'bag').length >= 8, '자석 배낭을 착용해야 등에 나타남');
  o.setWardrobe({});
  /* 다른 여행자 토끼의 기본 가방도 빠졌다 */
  o.setVisitors([{ uid: 'u2', name: '친구', color: 0xf6c6d2, x: 1, z: 1 }]);
  const base = o.objects.filter(x => x.visitor && !x.visitorLook && !x.visitorPet);
  assert.equal(base.length, 17, '다른 여행자 기본 토끼 17개 부품(전 21개 = 기본 가방 4개 포함)');
  assert.equal(base.some(p => p.visitorRole.startsWith('bag')), false, '다른 여행자 기본 가방 없음');
  o.setVisitors([{ uid: 'u2', name: '친구', color: 0xf6c6d2, x: 1, z: 1, equipped: { bag: 'wear-golden-ecobag' } }]);
  assert.ok(o.objects.some(x => x.visitorLook && x.visitorRole === 'bag'), '착용한 bag 아이템만 다른 여행자에게도 보임');
});

/* ── 2. 3D 조형 리메이크 ─────────────────────────────────────────────────── */
test('3D 조형 리메이크: 왕관은 뾰족한 다섯 봉우리 + 보석 + 아우라, 망토는 흔들림(sway), 신발은 밑창·토캡·끈, 미니 펫은 디테일·부유', () => {
  const o = landEngine('forest');
  /* 별빛 왕관: cone 봉우리 5개 · 루비/사파이어/진주 · 아우라(shadow pass) · 반짝이 */
  o.setWardrobe({ hat: 'wear-starlight-crown' });
  const crown = o.wardrobeParts;
  assert.equal(crown.filter(p => p.shape === 'cone').length, 5, '뾰족한 5봉우리');
  assert.ok(crown.some(p => p.color === 0xe8324c), '루비'); assert.ok(crown.some(p => p.color === 0x3c7fe8), '사파이어'); assert.ok(crown.some(p => p.color === 0xfff7e8), '진주');
  assert.ok(crown.some(p => p.aura === 1 && p.shadow === true && p.alpha < 1), '은은한 황금 아우라(반투명)');
  assert.ok(crown.some(p => p.sparkle === 1), '반짝이 파티클');
  /* 달빛 왕관도 같은 입체 크라운 */
  o.setWardrobe({ hat: 'wear-moon-crown' });
  assert.equal(o.wardrobeParts.filter(p => p.shape === 'cone').length, 5, '달빛 왕관도 5봉우리');
  /* 망토: 넓은 천 + 금색 버클/단추 + sway */
  o.setWardrobe({ cape: 'wear-aurora-cape' });
  const cape = o.wardrobeParts;
  assert.ok(cape.filter(p => p.sway > 0).length >= 6, '흔들리는 천 조각들');
  assert.ok(cape.some(p => p.color === 0xffe3a0), '금색 버클·단추');
  assert.ok(cape.some(p => p.shape === 'rbox' && p.size[0] > p.size[1] * 1.1), '아래로 펼쳐지는 넓은 아랫단');
  /* 신발: 밑창(rbox)·토캡(앞코)·끈(흰 rbox)·포인트 */
  o.setWardrobe({ shoes: 'wear-cloud-runners' });
  const shoes = o.wardrobeParts;
  assert.equal(shoes.filter(p => p.shape === 'rbox').length >= 6, true, '밑창·중창·끈·뒤꿈치');
  assert.equal(shoes.filter(p => p.shape === 'sphere').length >= 10, true, '발등·토캡·칼라·텅·날개 포인트');
  /* 미니 펫: 지느러미·꼬리·물줄기 등 디테일 */
  assert.ok(petSpecs('pet-moon-whale').length >= 18, '아기 고래 디테일');
  assert.ok(petSpecs('pet-moss-cat').length >= 18, '이끼 고양이 디테일');
  assert.ok(petSpecs('pet-rainbow-fox').length >= 16, '무지개 여우 디테일');
  for (const id of ['pet-cloud-baby', 'pet-moss-cat', 'pet-pine-squirrel', 'pet-starlight-pup', 'pet-moon-whale', 'pet-rainbow-fox']) assert.ok(petSpecs(id).length >= 12, id + ' 부품 수');
  /* 망토 sway 는 실제로 update() 에서 흔들린다 */
  o.setWardrobe({ cape: 'wear-moss-cape' });
  o.update(0.016);
  const sways = o.wardrobeParts.filter(p => p.sway > 0);
  assert.ok(sways.every(p => Array.isArray(p.rot)), '망토 조각 rot 이 프레임마다 갱신');
});

/* ── 3. 기능성 5종 카탈로그 ──────────────────────────────────────────────── */
test('기능성 5종 카탈로그: 슬롯·등급·한정 배지·가격(800P~3,000P) · 서버 SHOP 표와 이름·가격 일치', () => {
  assert.deepEqual([...FUNCTIONAL_IDS], ['wear-cloud-wings', 'wear-magnet-pack', 'wear-lightning-cape', 'wear-starlight-crown', 'wear-golden-ecobag']);
  assert.equal(BASKET_BASE, 10); assert.equal(BASKET_DOUBLE, 20);
  const expect = {
    'wear-cloud-wings': { slot: 'cape', tier: 'rare', grade: 'rare', limited: true, price: 1600, fx: { speed: 1.6, fly: true } },
    'wear-magnet-pack': { slot: 'bag', tier: 'rare', grade: 'rare', price: 900, fx: { magnet: 2.5, basket: 20 } },
    'wear-lightning-cape': { slot: 'cape', tier: 'limited', grade: 'epic', limited: true, price: 2200, fx: { speed: 2.0, trail: 'lightning' } },
    'wear-starlight-crown': { slot: 'hat', tier: 'limited', grade: 'legendary', limited: true, price: 2800, fx: { aura: 'starlight' } },
    'wear-golden-ecobag': { slot: 'bag', tier: 'rare', grade: 'rare', price: 1200, fx: { basket: 20, pickFx: 'gold' } },
  };
  const api = read('../api/pposong-ad-reward.js');
  for (const [id, e] of Object.entries(expect)) {
    const w = findWear(id);
    assert.ok(w, id + ' 존재');
    assert.equal(w.slot, e.slot, id + ' 슬롯'); assert.equal(w.tier, e.tier, id + ' tier'); assert.equal(w.grade, e.grade, id + ' 등급');
    assert.equal(!!w.limited, !!e.limited, id + ' limited 배지'); assert.equal(w.price, e.price, id + ' 가격');
    assert.deepEqual({ ...w.fx }, e.fx, id + ' fx');
    assert.ok(w.price >= 800 && w.price <= 3000, id + ' 800P~3,000P');
    assert.ok(w.name && w.nameEn && w.desc && w.descEn && w.fxKo && w.fxEn && w.emoji, id + ' 문구·이모지');
    assert.ok(api.includes(`'${id}': { name: '${w.name}', price: ${w.price} }`), id + ' 서버 SHOP 표');
  }
  assert.ok(WARDROBE.length === 17, '기존 12종 + 기능성 5종 = 17종');
  assert.ok(WEAR_GRADES.epic && WEAR_GRADES.legendary, '에픽·전설 등급');
  for (const id of ['wear-moon-crown', 'wear-aurora-cape', 'wear-starlight-sneakers', 'wear-rainbow-satchel']) assert.equal(findWear(id).limited, true, id + ' 기존 한정 배지');
});

test('lookEffects: 착용한 기능성 아이템의 실제 효과를 슬롯별로 합쳐 돌려준다', () => {
  const none = lookEffects({});
  assert.deepEqual(none, { speedMul: 1, fly: false, magnetMul: 1, basket: 10, trail: '', aura: '', pickFx: '', hasFx: false });
  const wings = lookEffects({ cape: 'wear-cloud-wings' });
  assert.equal(wings.speedMul, 1.6); assert.equal(wings.fly, true); assert.equal(wings.hasFx, true);
  const bolt = lookEffects({ cape: 'wear-lightning-cape' });
  assert.equal(bolt.speedMul, 2.0); assert.equal(bolt.trail, 'lightning'); assert.equal(bolt.fly, false);
  const magnet = lookEffects({ bag: 'wear-magnet-pack' });
  assert.equal(magnet.magnetMul, 2.5); assert.equal(magnet.basket, 20);
  const eco = lookEffects({ bag: 'wear-golden-ecobag' });
  assert.equal(eco.basket, 20); assert.equal(eco.pickFx, 'gold'); assert.equal(eco.magnetMul, 1);
  const crown = lookEffects({ hat: 'wear-starlight-crown' });
  assert.equal(crown.aura, 'starlight');
  /* 서로 다른 슬롯은 함께 적용, 같은 슬롯은 하나만 */
  const both = lookEffects({ hat: 'wear-starlight-crown', cape: 'wear-cloud-wings', bag: 'wear-magnet-pack' });
  assert.equal(both.speedMul, 1.6); assert.equal(both.fly, true); assert.equal(both.magnetMul, 2.5); assert.equal(both.basket, 20); assert.equal(both.aura, 'starlight');
  assert.equal(lookEffects({ hat: 'wear-daisy-pin', cape: 'wear-moss-cape', bag: 'wear-clover-pouch' }).hasFx, false, '일반 옷은 효과 없음');
  /* 착용 저장(equipWear)에도 그대로 들어간다 */
  const bag = { wardrobe: ['wear-cloud-wings'], owned: [], equipped: emptyEquipped() };
  assert.equal(equipWear(bag, 'wear-cloud-wings').cape, 'wear-cloud-wings');
  assert.equal(lookEffects(equippedOf(bag)).speedMul, 1.6);
  void ownWear; void WEAR_SLOTS;
});

/* ── 4. 줍깅 바구니 10 → 20개 (자석 배낭·황금 에코백) ─────────────────────── */
test('줍깅 바구니: 기본 10개 그대로 · 기능성 가방을 메면 목표 20개에서 완주 · 저장은 20개까지 보존', () => {
  assert.equal(TRASH_TARGET, 10); assert.equal(TRASH_TARGET_MAX, 20);
  const pick = (h, i, target) => pickFromHunt(h, { key: `t:forest:0:${i}:0:0`, typeId: 'paper_cup' }, target);
  let h = emptyHunt();
  for (let i = 0; i < 9; i++) { const r = pick(h, i, 20); assert.equal(r.completed, false); h = r.hunt; }
  const tenth = pick(h, 9, 20);
  assert.equal(tenth.added, true); assert.equal(tenth.hunt.count, 10); assert.equal(tenth.completed, false, '20개 바구니에서는 10개로 완주하지 않는다');
  h = tenth.hunt;
  for (let i = 10; i < 19; i++) { const r = pick(h, i, 20); assert.equal(r.completed, false); h = r.hunt; }
  const twentieth = pick(h, 19, 20);
  assert.equal(twentieth.hunt.count, 20); assert.equal(twentieth.completed, true, '20/20 에서 완주');
  /* 기본 10개 바구니는 예전 그대로 10에서 완주 */
  let h10 = emptyHunt();
  for (let i = 0; i < 10; i++) { const r = pick(h10, i, 10); h10 = r.hunt; assert.equal(r.completed, i === 9, `기본 ${i + 1}개`); }
  assert.equal(h10.count, 10);
  /* 저장/불러오기에서 15개가 잘리지 않는다 */
  const store = withHunt(huntStore(null), 'forest', { round: 0, count: 15, picked: [], done: 0, total: 15, byType: {} });
  assert.equal(huntStore(store).worlds.forest.count, 15, '20개까지 저장 유지');
  assert.equal(nextHunt(h10).count, 0); assert.equal(nextHunt(h10).total, 10);
  assert.equal(huntText({ count: 3 }, '초록숨별', 20), '초록숨별 · 3/20');
});

/* ── 5. engine 실제 기능 연동 ────────────────────────────────────────────── */
function walkDistance(o, ms = 90) {
  o.avatar.x = 0; o.avatar.z = 7; o.walkVelocity = [0, 0]; o.yaw = 0; o.destination = null; o.inputs.clear(); o.inputs.add('w');
  const z0 = o.avatar.z;
  for (let i = 0; i < ms; i++) o.update(1 / 60);
  o.inputs.clear();
  return Math.abs(o.avatar.z - z0);
}
test('engine 기능성: 구름 날개 1.6배 부유 · 번개 망토 2.0배 잔상 · 자석 배낭 반경 2.5배 · 황금 에코백 이펙트 · 별빛 왕관 아우라', () => {
  const o = landEngine('forest');
  o.trash = []; o.autoHarvest = false;
  o.setWardrobe({}); const d0 = walkDistance(o);
  o.setWardrobe({ cape: 'wear-cloud-wings' });
  assert.equal(o.look.fly, true);
  const dw = walkDistance(o); assert.ok(Math.abs(dw / d0 - 1.6) < 0.03, `구름 날개 이동 거리 ${dw.toFixed(2)} / ${d0.toFixed(2)} ≈ 1.6`);
  o.setWardrobe({ cape: 'wear-lightning-cape' });
  const dl = walkDistance(o); assert.ok(Math.abs(dl / d0 - 2.0) < 0.03, `번개 망토 이동 거리 ${dl.toFixed(2)} / ${d0.toFixed(2)} ≈ 2.0`);
  /* 번개 망토 잔상: 걷는 동안 trail fx 가 생긴다 */
  o.fx.length = 0; walkDistance(o, 12);
  assert.ok(o.fx.some(f => f.fxKind === 'trail'), '번개 망토 반짝이 잔상 fx');
  /* 자동 수확 반경: 기본 7.5, 자석 배낭 18.75 */
  o.trash = []; o.fx.length = 0;
  o.setAutoHarvest(true); o.setWardrobe({}); o.inputs.clear(); o.avatar.x = 0; o.avatar.z = 7;
  o.add('sphere', [12, 0, 7], [.1, .1, .1], 0xffffff, { trashKey: 't:far' });
  o.trash = [{ key: 't:far', typeId: 'cola_can', x: 12, z: 7, chunkKey: '0,0' }];
  o.update(0.016);
  assert.equal(o.suction.size, 0, '기본 반경 7.5 밖(12m)은 끌려오지 않음');
  o.setWardrobe({ bag: 'wear-magnet-pack' }); o.update(0.016);
  assert.equal(o.suction.size, 1, '자석 배낭(반경 18.75) 안이면 끌려옴');
  o.setAutoHarvest(false); o.trash = [];
  /* 황금 에코백: 줍는 순간 황금 반짝 버스트가 더 크다 */
  o.setWardrobe({ bag: 'wear-clover-pouch' }); o.fx.length = 0; o.spawnPickBurst(0, 1, 7);
  const plainFx = o.fx.length;
  o.setWardrobe({ bag: 'wear-golden-ecobag' }); o.fx.length = 0; o.spawnPickBurst(0, 1, 7);
  assert.ok(o.fx.length > plainFx + 6, '황금 반짝 이펙트 추가');
  assert.ok(o.fx.some(f => f.color === 0xffe27a), '황금색 파티클');
  /* 별빛 왕관: 머리 위 아우라 파티클이 프레임마다 솟는다 */
  o.setWardrobe({ hat: 'wear-starlight-crown' }); o.fx.length = 0; o.avatar.x = 0; o.avatar.z = 7; o.inputs.clear();
  for (let i = 0; i < 20; i++) o.update(1 / 60);
  assert.ok(o.fx.some(f => f.fxKind === 'rise' && f.color === 0xffe27a), '황금빛 아우라 파티클');
  /* 다른 여행자에게도 새 기능성 옷이 그대로 보인다 */
  const look = visitorLookSpecs({ cape: 'wear-cloud-wings', bag: 'wear-magnet-pack', hat: 'wear-starlight-crown', shoes: 'wear-starlight-sneakers' });
  assert.ok(look.length > 50, '새 기능성 옷도 다른 여행자 부품으로');
  assert.ok(visitorPetSpecs('pet-moon-whale').length >= 18);
});

/* ── 5-2. 1.6.5: 다른 여행자 구름 날개도 나와 똑같이 둥둥·날갯짓·솜구름 잔상 (#87741) ── */
test('1.6.5 다른 여행자 구름 날개: 나와 똑같이 hoverY(0.56/0.82) 둥둥 · 날갯짓 · 이동 시 발밑 솜구름 잔상', () => {
  const o = landEngine('forest');
  o.trash = []; o.autoHarvest = false; o.inputs.clear();
  o.setVisitors([
    { uid: 'wing', name: '날개친구', color: 0xf6c6d2, x: 1, z: 1, equipped: { cape: 'wear-cloud-wings' } },
    { uid: 'plain', name: '그냥친구', color: 0xbcd6f2, x: 3, z: 1, equipped: {} },
  ]);
  const wing = o.visitorNodes.get('wing'), plain = o.visitorNodes.get('plain');
  assert.equal(wing.fly, true, '구름 날개를 낀 다른 여행자는 fly');
  assert.equal(plain.fly, false, '안 낀 여행자는 그대로');
  /* 서 있기: 모든 부품이 발밑에서 0.56 안팎 둥둥(내 토끼와 같은 hoverY 공식) */
  let minOff = 9;
  for (let i = 0; i < 40; i++) {
    o.update(1 / 60);
    for (const m of wing.parts) if (m !== wing.armR) minOff = Math.min(minOff, m.pos[1] - m.basePos[1]);
  }
  assert.ok(minOff > 0.30, `서 있기 최저 높이 ${minOff.toFixed(2)} > 0.30`);
  assert.ok(plain.parts.every(m => Math.abs(m.pos[1] - m.basePos[1]) < 1e-9), '안 낀 여행자는 제자리');
  /* 날갯짓: wingSide 부품의 높낮이가 시간에 따라 출렁인다 */
  const wparts = wing.parts.filter(m => m.wingSide);
  assert.ok(wparts.length >= 12, '좌우 날개 부품');
  const wp = wparts.reduce((a, b) => (b.wingK || 0) > (a.wingK || 0) ? b : a);
  assert.ok(wp.wingK > 1, '날개 끝 부품');
  const wingOs = [];
  for (let i = 0; i < 90; i++) { o.update(1 / 60); wingOs.push(wp.pos[1] - wing.parts[0].pos[1]); }
  assert.ok(Math.max(...wingOs) - Math.min(...wingOs) > 0.03, '날갯짓으로 날개 높이가 출렁임');
  /* 이동: 스냅샷이 새 자리로 오면 moving 판정 → 더 높이(0.82) + 발밑 흰 솜구름 잔상 */
  for (let i = 0; i < 20; i++) o.update(1 / 60);
  const before = o.now;
  o.setVisitors([
    { uid: 'wing', name: '날개친구', color: 0xf6c6d2, x: 2.4, z: 1, equipped: { cape: 'wear-cloud-wings' } },
    { uid: 'plain', name: '그냥친구', color: 0xbcd6f2, x: 3, z: 1, equipped: {} },
  ]);
  const wing2 = o.visitorNodes.get('wing');
  assert.ok(wing2.movingUntil > before, '새 자리 스냅샷으로 이동 판정(movingUntil)');
  o.fx.length = 0;
  const realRandom = Math.random;
  let moveSum = 0, moveN = 0;
  try { Math.random = () => 0; for (let i = 0; i < 30; i++) { o.update(1 / 60); moveSum += wing2.parts[0].pos[1] - wing2.parts[0].basePos[1]; moveN++; } } finally { Math.random = realRandom; }
  assert.ok(moveSum / moveN > 0.7, '이동 중에는 0.82 안팎으로 더 높이 둥둥');
  assert.ok(o.fx.some(f => f.fxKind === 'cloud'), '이동 중 발밑 흰 솜구름 잔상 fx');
  assert.ok(o.visitorAnchors.find(a => a.uid === 'wing').y > wing2.ground + 2.4, '이름표도 떠 있는 높이를 따라감');
});

/* ── 6. 초록숨별 바닥·풍경 ──────────────────────────────────────────────── */
/* ── 5-1. 1.6.3: 구름 날개 비행 높이·날갯짓·솜구름 잔상 + 상단 HUD 정리 ───────── */
test('1.6.3 구름 날개: 서 있기 0.56 · 이동 0.82 둥둥 · 날갯짓 1.4배(0.065/0.15) · 이동 중 발밑 흰 솜구름 잔상', () => {
  const engine = read('../game/engine.js');
  assert.ok(engine.includes('const hoverY=lookFx.fly?((moving?.82:.56)+Math.sin(this.now*(moving?2.6:1.9))*.11):0;'), '비행 높이 상향');
  assert.ok(engine.includes('(moving?.15:.065)*(m.wingK||1)'), '날갯짓 폭 1.4배');
  const o = landEngine('forest');
  o.trash = []; o.autoHarvest = false; o.inputs.clear();
  o.setWardrobe({ cape: 'wear-cloud-wings' });
  assert.equal(o.look.fly, true);
  const ground = o.ground(o.avatar.x, o.avatar.z);
  /* 서 있을 때: 모든 토끼 부품이 예전(0.24±0.06)보다 훨씬 높이 떠 있다 */
  let standMin = 9, standSum = 0, standN = 0;
  for (let i = 0; i < 40; i++) { o.update(1 / 60); const lo = Math.min(...o.rabbit.map(m => m.pos[1])) - ground; standMin = Math.min(standMin, lo); standSum += lo; standN++; }
  assert.ok(standMin > 0.35, `서 있기 최저 높이 ${standMin.toFixed(2)} > 0.35`);
  const standAvg = standSum / standN;
  /* 이동할 때: 더 높이 둥둥 + 발밑에 흰 솜구름 잔상이 남는다 */
  o.avatar.x = 0; o.avatar.z = 7; o.yaw = 0; o.walkVelocity = [0, 0]; o.fx.length = 0; o._cloudAt = 0;
  o.inputs.add('w');
  const realRandom = Math.random;
  try {
    Math.random = () => 0;
    for (let i = 0; i < 30; i++) o.update(1 / 60);
  } finally { Math.random = realRandom; }
  o.inputs.clear();
  const moveMin = Math.min(...o.rabbit.filter(m => !m.wingSide).map(m => m.pos[1])) - o.ground(o.avatar.x, o.avatar.z);
  assert.ok(moveMin > 0.55, `이동 중 높이 ${moveMin.toFixed(2)} > 0.55`);
  assert.ok(moveMin > standAvg - 0.05, '이동 중에는 서 있을 때보다 높이');
  const cloud = o.fx.find(f => f.fxKind === 'cloud');
  assert.ok(cloud, '이동 중 발밑 흰 솜구름 잔상 fx');
  assert.equal(cloud.shape, 'sphere'); assert.equal(cloud.color, 0xffffff); assert.ok(cloud.alpha < 1 && cloud.alpha > 0, '반투명 흰 구름');
  /* 서 있기만 하면 구름 잔상은 나오지 않는다 */
  o.walkVelocity = [0, 0]; o.destination = null; o.fx.length = 0; o._cloudAt = 0; const rr = Math.random; try { Math.random = () => 0; for (let i = 0; i < 10; i++) o.update(1 / 60); } finally { Math.random = rr; }
  assert.equal(o.fx.some(f => f.fxKind === 'cloud'), false, '제자리에서는 구름 잔상 없음');
});

test('1.6.3~1.6.4 상단 HUD: 1행 36px 일직선(브랜드 1줄 · CO₂ 콤팩트 · EN 원형 · 👤 원형) · 2행 36×36 완전 원형 아이콘(🪐·🏡·⏳)만 · style.css v44 · i18n.js v56', () => {
  const html = read('../game/index.html');
  const css = read('../game/style.css');
  const main = read('../game/main.js');
  const i18n = read('../game/i18n.js');
  assert.ok(html.includes('id="brand"') && html.includes('style.css?v=50'), '브랜드 id · style.css v44');
  assert.ok(/<button class="chip" id="langBtn"[^>]*>EN<\/button>/.test(html), '언어 버튼 EN');
  assert.ok(/<button class="chip" id="loginBtn"[^>]*>👤<\/button>/.test(html), '프로필 버튼 👤');
  assert.ok(css.includes('#topbar{display:flex!important;flex-wrap:nowrap!important;align-items:center!important'), '1행 가로 정렬');
  assert.ok(/#topbar \.brand small,#topbar #location\{display:none!important\}/.test(css), '모바일 부제 숨겨 1줄 알약');
  assert.ok(/#topbar \.impact\{[^}]*height:36px[^}]*white-space:nowrap/.test(css), 'CO₂ 칩 36px 1줄');
  assert.ok(/#topbar #langBtn,#topbar #loginBtn\{[^}]*width:36px![^}]*height:36px![^}]*border-radius:999px!important/.test(css), '언어·프로필 완전 원형 36px');
  assert.ok(/#landBar \.pill,#landBar #orbitBtn\{[^}]*height:36px!important/.test(css), '#landBar 36px');
  assert.ok(/#landBar \.pill,#landBar #orbitBtn\{[^}]*display:grid!important[^}]*place-items:center!important[^}]*width:36px!important[^}]*height:36px!important[^}]*padding:0!important[^}]*border-radius:999px!important/.test(css), '#landBar 36×36 완전 원형 · 아이콘 가운데 · padding 0');
  /* 1.6.4(사용자 지시 #87717 "위 메뉴 아이콘만 냄겨 이름 없애고"): 2행 버튼은 표시 글자 없이 아이콘만, 이름은 aria-label·title 로 유지 */
  const bar = html.slice(html.indexOf('<div id="landBar"'), html.indexOf('</div>', html.indexOf('<div id="landBar"')));
  const barIcons = [...bar.matchAll(/<button[^>]*>([^<]*)<\/button>/g)].map(m => m[1]);
  assert.deepEqual(barIcons, ['🪐', '🏡', '⏳'], '#landBar 표시 글자는 아이콘만');
  for (const label of ['aria-label="🪐 우주로"', 'title="🪐 우주로"', 'aria-label="🏡 내 집"', 'title="🏡 내 집"', 'aria-label="⏳ 자동 수확"', 'title="⏳ 자동 수확"']) assert.ok(bar.includes(label), label);
  assert.ok(main.includes("btn.setAttribute('aria-label',on?'⏳ 자동 수확 중':'⏳ 자동 수확')") && !main.includes("btn.textContent=autoWalkState.on?'⏳ 자동 수확 중':'⏳ 자동 수확'"), '자동 수확 버튼은 켜짐/꺼짐 글자를 넣지 않고 accent·aria-label 로만 표시');
  assert.ok(i18n.includes("b.textContent=lang==='ko'?'EN':'한';"), '언어 버튼 EN ↔ 한');
  assert.ok(main.includes("el('loginBtn').textContent='👤'") && main.includes("el('loginBtn').setAttribute('aria-label',el('loginBtn').title)"), '닉네임은 title·aria-label 로');
});

test('초록숨별 풍경: 잔디 뭉치·들꽃 군락·둥근 돌길·꽃가루·따뜻한 햇살(림라이트)이 생기고 오브젝트 수는 상한(850) 안', () => {
  const forest = landEngine('forest');
  assert.ok(forest.objects.some(o => o.shape === 'tuft'), '잔디 뭉치');
  assert.ok(forest.objects.some(o => o.shape === 'wildflower'), '들꽃 군락');
  assert.ok(forest.objects.some(o => o.shape === 'meadow'), '착륙 지점 둘레 잔디·들꽃 한 묶음');
  assert.ok(forest.objects.filter(o => o.shape === 'blob' && o.gloss === 0.22).length >= 10, '둥근 디딤돌 길');
  assert.equal(forest.motes.length, 12, '떠올라 떠다니는 꽃가루');
  forest.avatar.x = 0; forest.avatar.z = 7; forest.inputs.clear(); forest.update(0.016);
  assert.ok(forest.motes.every(m => Number.isFinite(m.pos[0]) && Number.isFinite(m.pos[1])), '꽃가루 위치 갱신');
  assert.ok(forest.motes.some(m => Math.abs(m.pos[0]) < 8 && Math.abs(m.pos[2] - 7) < 8), '토끼 주위에 떠 있음');
  /* 따뜻한 햇살: 초록숨별 팔레트의 태양색이 따뜻한 금빛이고 옆뒤에서 비스듬히 */
  const pal = WORLDS.find(w => w.id === 'forest').pal;
  assert.equal(pal.sun, 0xffe6b4, '따뜻한 햇살');
  assert.ok(pal.sunDir[0] < -0.3 && pal.sunDir[1] > 0.5 && pal.sunDir[2] > 0.2, '비스듬한 햇살(림라이트)');
  for (const w of WORLDS) {
    const o = landEngine(w.id);
    assert.ok(o.objects.length <= 850, `${w.id} 오브젝트 ${o.objects.length}개 ≤ 850`);
  }
});

/* ── 7. 내 집 3D 토끼 미리보기 ────────────────────────────────────────────── */
test('내 집: 2D 흰 SVG 토끼를 없애고 engine.js createRabbitPreview(투명 WebGL)로 진짜 내 3D 토끼를 올린다', () => {
  const cozy = read('../game/cozy-house.js');
  const engine = read('../game/engine.js');
  const main = read('../game/main.js');
  assert.equal(/BUNNY_SVG\s*=/.test(cozy), false, '2D 스티커 토끼 SVG 제거');
  assert.equal(cozy.includes('bunny.innerHTML'), false, '2D 토끼 innerHTML 제거');
  assert.ok(cozy.includes("h('canvas', 'cozy-bunny3d')"), '투명 WebGL 캔버스');
  assert.ok(cozy.includes('createRabbitPreview'), '미리보기 렌더러 호출');
  assert.ok(cozy.includes("react3d('feed')"), '먹이 반응 모션');
  assert.ok(cozy.includes('backClose:'), '꾸미기 시트 뒤로가기 닫기');
  assert.ok(engine.includes('export function createRabbitPreview'), 'engine.js 미리보기 export');
  assert.ok(engine.includes('setupShowroom()') && engine.includes('updateShowroom(dt)'), '쇼룸 모드(토끼만·투명 배경)');
  assert.ok(engine.includes('alpha:transparent') || engine.includes('alpha:transparent,premultipliedAlpha'), '투명 배경 WebGL');
  assert.ok(engine.includes("this.sunCol=rgb(0xffe7bc)"), '따뜻한 창가 햇살 톤');
  assert.ok(engine.includes('showroomReact('), '먹이 반응');
  assert.ok(main.includes('createRabbitPreview,createCozyRoom,myColor:()=>avatarColor('), 'main 이 내 토끼 색·옷·펫·3D 방을 넘김');
  /* 브라우저 없이(gl 없음): createRabbitPreview 는 null 로 조용히 돌려준다 */
  const fakeCanvas = { getContext: () => null, getBoundingClientRect: () => ({ width: 0, height: 0 }) };
  assert.equal(createRabbitPreview(fakeCanvas, {}), null, 'WebGL 없으면 null');
  assert.ok(read('../game/style.css').includes('.cozy-bunny3d'), '3D 토끼 캔버스 스타일');
});

/* ── 8. 하단 알약 제거 + 머리 위 닉네임 라벨 ──────────────────────────────── */
test("하단 '함께 N명 · 나도 보이는 중' 알약 제거 — 다른 유저 토끼 머리 위 작은 반투명 닉네임 라벨", () => {
  const html = read('../game/index.html');
  const main = read('../game/main.js');
  const css = read('../game/style.css');
  assert.equal(html.includes('travelerChip'), false, '하단 알약(#travelerChip) 삭제');
  assert.equal(html.includes('나도 보이는 중'), false, '문구 삭제');
  assert.equal(main.includes("el('travelerChip')"), false, '알약을 찾는 코드 없음');
  assert.equal(main.includes('function updateTravelerChip'), false, '알약 갱신 함수 제거');
  assert.ok(main.includes('function syncVisitorLabels()') && main.includes('function placeVisitorLabels()'), '머리 위 라벨');
  assert.ok(main.includes('engine.project([anchor.x,anchor.y,anchor.z])'), '3D 좌표를 화면 2D로 투영');
  assert.ok(css.includes('.visitor-label{') && css.includes('rgba(255,255,255,.78)'), '작고 깔끔한 반투명 라벨');
  /* 위험한 과다 확대 방지: 라벨 글자 크기 고정(px) */
  assert.ok(/\.visitor-label\{[^}]*font-size:11px/.test(css), '라벨 글자 크기 고정');
  /* main 이 다른 여행자 라벨을 항상 3D 엔진의 visitorAnchors 에 맞춰 배치 */
  assert.ok(main.includes('requestAnimationFrame(visitorLabelTick)'), '매 프레임 라벨 위치 갱신');
});

/* ── 9. 글자 선택 방지 ──────────────────────────────────────────────────── */
test('터치·클릭할 때 글자 드래그 방지 CSS — body·버튼·독·패널·알약 user-select:none, 입력칸은 text 유지', () => {
  const css = read('../game/style.css');
  assert.ok(css.includes('body, button, nav, .dock, .panel, #hud, .pill'), '공통 선택 방지 대상');
  assert.ok(css.includes('-webkit-user-select:none; user-select:none; -webkit-touch-callout:none; -webkit-tap-highlight-color:transparent'), 'iOS 롱프레스 콜아웃·탭 하이라이트 제거');
  assert.ok(css.includes('input, textarea, .selectable, [contenteditable="true"] { -webkit-user-select:text; user-select:text'), '입력칸은 글자 선택 유지');
});

/* ── 10. 뒤로가기(popstate) ──────────────────────────────────────────────── */
test('뒤로가기: popstate 로 열린 창(내 집 꾸미기 → 내 집 → 패널 → 대화 → 착륙/접근)을 먼저 닫고, 최상위에서는 두 번 눌러 종료', () => {
  const main = read('../game/main.js');
  const cozy = read('../game/cozy-house.js');
  assert.ok(main.includes('function initBackGuard()') && main.includes('function onBackPop()'), '뒤로가기 처리');
  assert.ok(main.includes("history.pushState({pposong:'guard'},'')"), '히스토리 가드 상태');
  assert.ok(main.includes("window.addEventListener('popstate',onBackPop)"), 'popstate 등록');
  assert.ok(main.includes('function backCloseTop()'), '열린 창부터 하나씩 닫기');
  const order = main.slice(main.indexOf('function backCloseTop()'), main.indexOf('function onBackPop()'));
  for (const needle of ['cozyCtl.backClose()', 'closeCozyHouse()', 'if(panelKind){closePanel();return true}', 'if(chatPeer){endChat();return true}', 'if(visitorMenuUid){closeVisitorMenu();return true}', "engine.setOrbit()"]) assert.ok(order.includes(needle), needle);
  assert.ok(main.includes("notify('한 번 더 누르면 종료돼요')"), '더블 백 안내 토스트');
  assert.ok(main.includes('initBackGuard();'), '앱 시작 때 설치');
  assert.ok(cozy.includes('backClose: () => { if (!sheet.hidden) { sheet.hidden = true; return true; } return false; }'), '꾸미기 시트 먼저 닫기');
  assert.equal(english('한 번 더 누르면 종료돼요'), 'Press back once more to exit', '영어 문구');
});

/* ── 11. 버전·불변 제약 ──────────────────────────────────────────────────── */
test('버전 핀 1.6.5: main.js v86 · style.css v44 · engine.js v37 · wardrobe.js v3 · cozy-house.js v4 · trash.js v8 · i18n.js v56 · CACHE v89 · api 12개 유지', () => {
  const html = read('../game/index.html'), main = read('../game/main.js'), sw = read('../service-worker.js');
  assert.ok(html.includes('main.js?v=95') && html.includes('style.css?v=50'));
  assert.ok(main.includes("from './engine.js?v=45'") && main.includes("from './wardrobe.js?v=6'") && main.includes("from './cozy-house.js?v=11'"));
  assert.ok(main.includes("from './trash.js?v=11'") && main.includes("from './i18n.js?v=60'"));
  assert.ok(read('../game/engine.js').includes("from './wardrobe.js?v=6'"));
  assert.ok(/pposong-live-v99-\d{8}/.test(sw), 'CACHE v90');
  assert.equal(fs.readdirSync(new URL('../api/', import.meta.url)).filter(f => f.endsWith('.js')).length, 12, 'api 12개 유지');
  /* 화면이 부르는 스크립트·스타일 파일이 모두 실제로 있다 */
  const read2 = (p) => fs.existsSync(new URL(p, import.meta.url));
  for (const f of ['main.js', 'engine.js', 'wardrobe.js', 'cozy-house.js', 'trash.js', 'i18n.js', 'style.css']) assert.ok(read2('../game/' + f), f);
});
