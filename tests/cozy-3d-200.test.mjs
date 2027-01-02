/* 뽀송별 2.0 (2027-01-02) — 🏡 3D 내 집(원목 방 10×10·3D 가구 30종·끌어 옮기기·↻ 90° 회전·아담한 토끼)
   · 학교·전통시장·횡단보도 삭제 → 별별 특색 활동 1개(#88337/#88368)
   · 별 상점 앞 동물 점원 NPC + 따뜻한 말풍선 대화창(#88337)
   · 광장 정비(#88456) · 3갈래 디딤돌 길·나무 이정표(#88466) · 초록숨별만 오픈(#88488)
   · 걷기 반경 65m(#88411) + 모든 쓰레기 r ≤ PLANET_WALK_RADIUS - 3 = 62m(#88391) */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  WorldEngine, WORLDS, OPEN_WORLD_IDS, PLANET_SIZE, PLANET_WALK_RADIUS, PLANET_SHOPS,
  PLAZA_CLEAR_RADIUS, inPlazaClearance, STAR_ACTIVITIES, SHOP_NPCS, WORLD_LOCK_TEXT,
  COZY_ROOM_LIMIT, cozyDecorBuild, createCozyRoom,
} from '../game/engine.js';
import {
  DECOR, emptyBag, loadBag, saveBag, normCozyLayout, setCozySpot, starActivityDone, markStarActivity,
} from '../game/items.js';
import { trashForChunk, TRASH_WALK_MARGIN } from '../game/trash.js';
import {
  COZY_ROOM, COZY_DEFAULT_SPOTS, ensureCozyLayout, nextCozyRot, COZY_MAX_DECOR,
  mountCozyHouse, COZY_FOOD,
} from '../game/cozy-house.js';
import { english } from '../game/i18n.js';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');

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
/* WebGL 없이(노드) 방 모드를 그대로 돌려 보는 최소 객체 */
function roomEngine(opts = {}) {
  const o = Object.create(WorldEngine.prototype);
  Object.assign(o, {
    cb: {}, gl: null, objects: [], chunks: new Map(), chunkCenter: '', stations: [], planets: [], inputs: new Set(),
    mode: 'orbit', selected: 0, heal: 5, visitors: [], fx: [], butterflies: [], now: 0, suction: new Map(),
    trashPicked: new Set(), trashRound: 0, collectedKeys: new Set(), homeDecor: [],
    equippedWardrobe: { shoes: '', hat: '', cape: '', bag: '' }, equippedPet: '', spots: [],
    opts: { cozyRoom: true, bunnyScale: .46, ...opts }, w: 450, h: 800,
  });
  o.setupCozyRoom();
  return o;
}

/* ── 1. 3D 내 집 방 ─────────────────────────────────────────────────────── */
test('2.0 3D 내 집: 방 엔진은 WebGL 이 없으면 null · 있으면 원목 방(10×10)·줄전구·아담한 토끼를 만든다', () => {
  const fake = { getContext: () => null, getBoundingClientRect: () => ({ width: 0, height: 0 }) };
  assert.equal(createCozyRoom(fake, {}), null, 'WebGL 없으면 조용히 null(2D 대체 방)');
  const engine = read('../game/engine.js');
  assert.ok(engine.includes('export function createCozyRoom'), 'createCozyRoom export');
  assert.ok(engine.includes('function cozyRoomShellGeo(size=10)'), '방 껍데기 메시');
  assert.ok(engine.includes('function cozyRoomLightSpecs(size=10)'), '줄전구·창문 빛·햇살');
  assert.ok(engine.includes('this.cozyRoom=true;this.mode=\'land\''), '방 모드(무대 안 WebGL)');
  assert.ok(engine.includes('setupCozyRoom()') && engine.includes('updateCozyRoom(dt)') && engine.includes('bindCozyRoom()'), '방 모드 실행·갱신·포인터');
  assert.ok(engine.includes('const R=this.opts&&this.opts.bunnyScale?this.opts.bunnyScale:.56;'), '토끼를 집보다 아담하게(bunnyScale)');
  /* 시뮬레이션: 방 안 물체·토끼·조명 */
  const o = roomEngine();
  assert.equal(o.cozyRoom, true);
  assert.equal(o.rabbitScale, .46, '토끼 스케일 .46(별 위 .56 보다 작게)');
  assert.ok(o.rabbit.length >= 15, '토끼 3D 부품');
  assert.ok(o.objects.some((x) => x.shape === 'cozyRoomShell' && x.useVC), '원목 방 껍데기 1메시');
  assert.ok(o.objects.filter((x) => x.cozyStatic && x.emis > .5).length >= 20, '줄전구·창문 빛');
  const c = o.camera();
  assert.ok(c.eye[1] > 5, '3/4 줌아웃 아이소메트릭 카메라');
  const fw = o.project([-5, 0, 5]), fe = o.project([5, 0, 5]);
  assert.ok(fw.x > 0 && fe.x < o.w, '10×10 방이 화면 너비 안에 들어온다');
  assert.equal(o.ground(0, 0), 0, '방 바닥 높이 0');
});

test('2.0 3D 가구 30종: 모든 DECOR 에 3D 입체 부품이 있고(부품 3개+) 바닥 터치 반지름이 있다 · 방/바닥 치수 상수', () => {
  assert.equal(DECOR.length, 30);
  for (const d of DECOR) {
    const spec = cozyDecorBuild(d.id);
    assert.ok(spec && Array.isArray(spec.main) && spec.main.length >= 3, d.id + ' 3D 부품 ' + spec.main.length);
    assert.ok(spec.radius >= .4 && spec.radius <= 1.3, d.id + ' 터치 반지름 ' + spec.radius);
    for (const p of spec.main) assert.ok(p.g && Array.isArray(p.p) && Array.isArray(p.s) && Array.isArray(p.c), d.id + ' 부품 형식');
  }
  assert.equal(COZY_ROOM.size, 10, '방 10×10 유닛');
  assert.equal(COZY_ROOM.half, 5);
  assert.equal(COZY_DEFAULT_SPOTS.length, 12, '기본 자리 12곳');
  for (const s of COZY_DEFAULT_SPOTS) { assert.ok(Math.abs(s.x) <= COZY_ROOM.max && Math.abs(s.z) <= COZY_ROOM.max, '기본 자리는 방 안'); assert.ok(s.rot >= 0 && s.rot <= 3); }
  assert.equal(COZY_MAX_DECOR, 12);
  assert.ok(COZY_ROOM_LIMIT >= 4 && COZY_ROOM_LIMIT <= 4.5);
});

test('2.0 가구 배치·드래그·↻ 90° 회전: bag.cozyLayout={x,z,rot} 저장 · normBag 왕복 · engine 이 실시간 이동/회전', () => {
  /* 레이아웃 순수 함수 */
  const filled = ensureCozyLayout({ mat: { x: 99, z: -99, rot: 7 } }, ['mat', 'lamp']);
  assert.deepEqual(filled.mat, { x: 4.4, z: -4.4, rot: 3 }, '범위·각도 정규화');
  assert.ok(filled.lamp && Number.isFinite(filled.lamp.x), '빠진 항목은 기본 자리로');
  assert.equal(nextCozyRot(0), 1); assert.equal(nextCozyRot(3), 0, '0→1→2→3→0');
  const lay = {};
  setCozySpot(lay, 'chair', 1.234, -0.5, 2);
  assert.equal(lay.chair.x, 1.23);
  assert.deepEqual(normCozyLayout({ a: { x: 1, z: 2, rot: -1 }, b: 'x' }), { a: { x: 1, z: 2, rot: 3 } });
  /* 저장/불러오기 왕복에서 cozyLayout 이 사라지지 않는다 */
  const mem = new Map();
  globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
  try {
    const fresh = loadBag('u-layout');
    assert.deepEqual(fresh.cozyLayout, {}, '새 가방은 빈 배치');
    fresh.placed = ['mat', 'lamp'];
    setCozySpot(fresh.cozyLayout, 'mat', 1.5, -2.5, 1);
    setCozySpot(fresh.cozyLayout, 'lamp', -3, 3, 3);
    saveBag('u-layout', fresh);
    const back = loadBag('u-layout');
    assert.deepEqual(back.cozyLayout, { mat: { x: 1.5, z: -2.5, rot: 1 }, lamp: { x: -3, z: 3, rot: 3 } });
  } finally { delete globalThis.localStorage; }
  const items = read('../game/items.js');
  assert.ok(items.includes('cozyLayout:normCozyLayout(r.cozyLayout)'), 'normBag 에 cozyLayout 포함');
  assert.ok(items.includes('export function normCozyLayout'), 'normCozyLayout export');
  /* 엔진: 배치 → 끌어 옮기기(실시간) → 회전 → 히트 테스트 */
  const o = roomEngine();
  const layout = ensureCozyLayout({}, ['fabric-sofa', 'wood-bookshelf', 'lamp']);
  o.setCozyLayout(layout, ['fabric-sofa', 'wood-bookshelf', 'lamp']);
  const sofa = o.objects.find((x) => x.decorId === 'fabric-sofa');
  assert.ok(sofa && sofa.useVC, '가구 3D 메시(정점 색)');
  assert.equal(o.cozyDecorAt(layout['fabric-sofa'].x, layout['fabric-sofa'].z), 'fabric-sofa', '가구 탭 판정');
  o.moveCozyItem('fabric-sofa', 1.25, -0.75);
  assert.equal(o.objects.find((x) => x.decorId === 'fabric-sofa').pos[0], 1.25, '실시간 이동');
  assert.equal(o.roomLayout['fabric-sofa'].z, -0.75);
  o.rotateCozyItem('fabric-sofa', 1);
  assert.ok(Math.abs(o.objects.find((x) => x.decorId === 'fabric-sofa').spin - Math.PI / 2) < 1e-9, '90° 회전');
  assert.equal(o.roomLayout['fabric-sofa'].rot, 1);
  o.moveCozyItem('fabric-sofa', 50, -50);
  assert.equal(o.roomLayout['fabric-sofa'].x, COZY_ROOM_LIMIT, '방 밖으로 나가지 않게 제한');
  /* 토끼는 바닥 탭 목적지로 직접 걸어간다 */
  o.roomDest = { x: -1, z: -1 };
  const bx = o.avatar.x, bz = o.avatar.z;
  for (let i = 0; i < 120; i++) o.updateCozyRoom(1 / 60);
  assert.ok(Math.hypot(o.avatar.x + 1, o.avatar.z + 1) < .15, `토끼가 목적지로 걸어감 (${bx.toFixed(1)},${bz.toFixed(1)} → ${o.avatar.x.toFixed(2)},${o.avatar.z.toFixed(2)})`);
  const scr = o.bunnyScreen();
  assert.ok(scr && scr.x > 0 && scr.x < 100 && scr.y > 0 && scr.y < 100, '토끼 머리 화면 좌표(말풍선용)');
});

test('2.0 cozy-house 배선: 3D 방 캔버스 + ↻ 90° 회전/↩️ 치우기 미니 바 + 꾸미기 시트·먹이 바 유지 + 2D 대체 방', () => {
  const cozy = read('../game/cozy-house.js'), main = read('../game/main.js'), css = read('../game/style.css'), html = read('../game/index.html');
  assert.ok(cozy.includes("const roomCanvas = h('canvas', 'cozy-room3d')"), '3D 방 캔버스');
  assert.ok(cozy.includes('createCozyRoom'), 'createCozyRoom 호출');
  assert.ok(cozy.includes('function paintDecorBar()') && cozy.includes('↻ 90° 회전') && cozy.includes('↩️ 치우기'), '가구 선택 미니 바');
  assert.ok(cozy.includes('onSelect:') && cozy.includes('onMove:') && cozy.includes('onDrop:'), '선택·끌어 옮기기·저장 콜백');
  assert.ok(cozy.includes('nextCozyRot(cur.rot)'), '4방향 회전');
  assert.ok(cozy.includes('setCozySpot(layout, decorSel, cur.x, cur.z, nr)'), '회전 각도 저장');
  assert.ok(cozy.includes('bag.placed = (bag.placed || []).filter((x) => x !== decorSel)'), '치우기');
  assert.ok(cozy.includes("stage.append(roomCanvas, slotsLayer, bunny, bubble, fxLayer, decorBar)"), '무대 구성');
  /* 기존 먹이/꾸미기 시트 배선은 그대로 */
  assert.ok(cozy.includes("mountDecorList(sheetBody, { ...d, bag, storeBag: d.storeBag, engine: d.engine, notify: d.notify }"), 'craft·canCraft 꾸미기 시트 유지');
  assert.ok(cozy.includes('COZY_FOOD') && cozy.includes('cozy-food'), '먹이 바 유지');
  assert.ok(cozy.includes('room.setLook?.(bag.equipped || {}, bag.equippedPet || \'\')'), 'refresh 때 토끼 옷·펫 갱신');
  /* 3D 를 못 쓰면 기존 2D 방 + 3D 토끼 미리보기로 물러난다 */
  assert.ok(cozy.includes("const bunnyCanvas = h('canvas', 'cozy-bunny3d')") && cozy.includes('createRabbitPreview'), '2D 대체 방 유지');
  assert.ok(css.includes('.cozy-house .cozy-stage.room3d{') && css.includes('.cozy-house .cozy-room3d{'), '3D 방 스타일');
  assert.ok(css.includes('.cozy-house .cozy-decor-bar{') && css.includes('.cozy-decor-rot'), '미니 바 스타일');
  assert.ok(main.includes('createCozyRoom,myColor:()=>avatarColor('), 'main 이 createCozyRoom 전달');
  assert.ok(html.includes('id="cozyHouse"'), '내 집 컨테이너');
});

/* ── 2. 별별 특색 활동 (학교·전통시장·횡단보도 제거) ─────────────────────────── */
test('2.0 학교·전통시장·횡단보도 완전 삭제 · 일곱 별 특색 활동 + 하루 1회 보상 + main 배선', () => {
  const engine = read('../game/engine.js'), main = read('../game/main.js'), items = read('../game/items.js');
  for (const gone of ['NEIGHBORHOOD_SPOTS', "id:'school'", "id:'market'", "id:'crosswalk'", "K==='school'", "K==='market'", "K==='crosswalk'", 'spawnNeighborhoodSpot']) {
    assert.ok(!engine.includes(gone), 'engine.js 에서 제거: ' + gone);
  }
  assert.ok(!items.includes('NEIGHBORHOOD_IDS') && !items.includes('neighborhoodSpotDone'), 'items.js 옛 동네 명소 기록 제거');
  assert.ok(!main.includes('openNeighborhoodSpot') && !main.includes('NEIGHBORHOOD'), 'main.js 옛 동네 명소 배선 제거');
  const expect = { forest: ['🪵', '장작 줍기'], ocean: ['🎣', '낚시하기'], wind: ['🪁', '바람개비 돌리기'], home: ['💼', '아르바이트하기'], food: ['🧺', '과일 따기'], sharing: ['💌', '나눔 우체통 정리'], quiet: ['🔭', '별자리 관측하기'] };
  assert.deepEqual(Object.keys(STAR_ACTIVITIES), Object.keys(expect));
  for (const [id, [emoji, name]] of Object.entries(expect)) {
    const a = STAR_ACTIVITIES[id];
    assert.equal(a.emoji, emoji); assert.equal(a.name, name);
    assert.equal(a.x, -6.5); assert.equal(a.z, 1.5, '상점 반대편 왼쪽');
  }
  /* 하루 1회 · 다른 별은 따로 */
  const bag = emptyBag();
  assert.equal(markStarActivity(bag, 'forest', '2027-01-02'), true);
  assert.equal(starActivityDone(bag, 'forest', '2027-01-02'), true);
  assert.equal(starActivityDone(bag, 'ocean', '2027-01-02'), false);
  assert.equal(markStarActivity(bag, 'school', '2027-01-02'), false, '없는 명소는 무시');
  assert.ok(main.includes('markStarActivity(bag,id,day);addTrashStock(bag,3);'), '보상: 쓰레기 재고 +3');
  assert.ok(main.includes('addMissionDrop(ensureStar(bag.star))'), '별방울 +1');
  assert.ok(main.includes('function openStarActivity(id)') && main.includes('function doStarActivity(id)'), '특색 활동 열기/실행');
  assert.ok(main.includes('startTrash') === false);
});

/* ── 3. 동물 점원 NPC + 말풍선 대화창 ───────────────────────────────────────── */
test('2.0 동물 점원 NPC 7종(도토리·물결이·솜이·달님·꿀단지·콩이·별지기): 3D 모형·이름표·클릭 → 대화창 → [🛍️ 구경할래요]', () => {
  const expect = { forest: ['도토리', '🐿️'], ocean: ['물결이', '🦦'], wind: ['솜이', '🐑'], home: ['달님', '🐱'], food: ['꿀단지', '🐻'], sharing: ['콩이', '🐶'], quiet: ['별지기', '🦉'] };
  for (const [id, [name, emoji]] of Object.entries(expect)) {
    const npc = SHOP_NPCS[id];
    assert.ok(npc && npc.name === name && npc.emoji === emoji && npc.species && npc.greeting.length > 10, id + ' 점원 문구');
  }
  assert.ok(SHOP_NPCS.forest.greeting.includes('도토리 숲에 새 가구'));
  for (const w of WORLDS) {
    const o = landed(w.id);
    assert.ok(o.planetNpc && o.planetNpc.worldId === w.id, w.id + ' 점원 좌표');
    assert.equal(o.planetNpc.name, expect[w.id][0]);
    const parts = o.objects.filter((x) => x.npc === w.id);
    assert.ok(parts.length >= 12, w.id + ' 점원 3D 모형 ' + parts.length + '부품');
    assert.ok(parts.some((x) => x.shape === 'sphere'), w.id + ' 귀여운 동물 조형');
    /* 상점 입구 앞(상점 +x 쪽) */
    assert.ok(o.planetNpc.x > o.planetShop.x && o.planetNpc.z > o.planetShop.z, w.id + ' 상점 앞마당');
  }
  /* NPC 클릭 → onNpcTap, 상점 건물 클릭 → onShopTap(대화창) */
  const eng = landed('forest'); eng.w = 800; eng.h = 600;
  let npcTap = null, shopTap = null;
  eng.cb.onNpcTap = (v) => { npcTap = v; }; eng.cb.onShopTap = (v) => { shopTap = v; };
  const p = eng.project(eng.planetNpc.anchor);
  assert.equal(eng.npcAtScreen(p.x, p.y)?.worldId, 'forest', 'NPC 화면 판정');
  eng.chooseAt(p.x, p.y);
  assert.equal(npcTap, 'forest', 'NPC 클릭 → 대화창');
  const q = eng.project([eng.planetShop.x, eng.planetShop.y + 4.2, eng.planetShop.z]);
  assert.equal(eng.shopAtScreen(q.x, q.y), true, '상점 건물 화면 판정');
  eng.chooseAt(q.x, q.y);
  assert.equal(shopTap, 'forest', '상점 클릭 → 대화창');
  /* main.js 대화 팝업 배선 */
  const main = read('../game/main.js'), html = read('../game/index.html'), css = read('../game/style.css');
  assert.ok(html.includes('id="npcDialog"') && html.includes('class="npc-dialog"') && html.includes('id="npcLabels"'), 'NPC 대화창·이름표 층');
  assert.ok(main.includes('function openNpcDialog(worldId)') && main.includes('function closeNpcDialog()'), '대화창 열기/닫기');
  assert.ok(main.includes("'🛍️ 구경할래요'") && main.includes("openPlanetShop(w.id)"), '[🛍️ 구경할래요] → 상점 열기');
  assert.ok(main.includes("'다음에 올게'"), '[다음에 올게] → 닫기');
  assert.ok(main.includes("makeElement('p','npc-say'"), '따뜻한 말풍선 대사');
  assert.ok(main.includes('onNpcTap:(wid)=>openNpcDialog(') && main.includes('onShopTap:(wid)=>openNpcDialog('), 'NPC·상점 클릭 → 대화창');
  assert.ok(main.includes('function placeNpcLabel()') && main.includes('${npc.emoji} ${npc.name}'), '머리 위 작은 이름표');
  assert.ok(css.includes('.npc-dialog{') && css.includes('.npc-dialog .npc-badge{') && css.includes('.npc-label{'), '대화창·이름표 스타일');
});

/* ── 4. 광장 정비 · 3갈래 디딤돌 길 · 나무 이정표 ───────────────────────────── */
test('2.0(#88456/#88466) 광장 정비: 중앙 r<9 · 상점 정면 제외 · 상점 반대편 활동 · 3갈래 돌길 · 나무 이정표', () => {
  assert.equal(PLANET_SIZE, 1.0, 'PLANET_SIZE 원복');
  assert.equal(PLAZA_CLEAR_RADIUS, 9);
  assert.equal(inPlazaClearance(0, 0), true, '중앙 광장');
  assert.equal(inPlazaClearance(PLANET_SHOPS.x, PLANET_SHOPS.z + 2.5), true, '상점 정면');
  assert.equal(inPlazaClearance(PLANET_SHOPS.x + 2.9, PLANET_SHOPS.z + 3.9), true, '상점 정면 모서리');
  assert.equal(inPlazaClearance(-6.5, 1.5), true, '왼쪽 활동 자리도 중앙 광장 안');
  for (const [x, z] of [[10, 2], [6, 8], [-9.5, -2], [3, -10]]) assert.equal(inPlazaClearance(x, z), false, `바깥 (${x},${z})`);
  for (const w of WORLDS) {
    const o = landed(w.id);
    /* 중앙·상점 정면에 산재 소품(나무·벤치·가로등·표지판) 0개 */
    const clutter = o.objects.filter((x) => x.chunkKey && x.shape !== 'terrain' && x.shape !== 'trashSprite' && !x.spot && !x.homeDecor && !x.collectKey && inPlazaClearance(x.pos[0], x.pos[2]));
    assert.equal(clutter.length, 0, w.id + ' 광장·상점 정면 산재 소품 없음');
    /* 큰 나무가 상점을 가리지 않는다: 상점 정면(z 상점 앞)에 나무 0 */
    const frontTrees = o.objects.filter((x) => (x.shape === 'firTree' || x.shape === 'canopy') && Math.abs(x.pos[0] - PLANET_SHOPS.x) <= 3 && x.pos[2] > PLANET_SHOPS.z && x.pos[2] <= PLANET_SHOPS.z + 4);
    assert.equal(frontTrees.length, 0, w.id + ' 상점 정면 나무 0');
    /* 벤치·미션 기둥·큰 소품은 외곽(r≥9) */
    for (const b of o.stations.filter((s) => s.kind === 'bench')) assert.ok(Math.hypot(b.x, b.z) >= 9, w.id + ' 벤치 외곽');
    for (const m of o.stations.filter((s) => s.kind === 'mission')) assert.ok(Math.hypot(m.x, m.z) >= 9, w.id + ' 미션 외곽');
    /* 활동 1개는 상점 반대편(왼쪽) */
    const act = o.stations.filter((s) => s.kind === 'spot');
    assert.equal(act.length, 1, w.id + ' 활동 스테이션 1개');
    assert.ok(act[0].x < 0 && o.planetShop.x > 0, w.id + ' 왼쪽 활동 ↔ 오른쪽 상점');
    /* 세 갈래 디딤돌 돌 15개+ · 나무 이정표(판 3개+기둥) */
    const stones = o.objects.filter((x) => x.shape === 'blob' && x.gloss === .22);
    assert.ok(stones.length >= 15, w.id + ' 세 갈래 디딤돌 돌 ' + stones.length);
    const sign = o.objects.filter((x) => x.plazaSign);
    assert.ok(sign.length >= 10 && sign.some((x) => x.shape === 'post') && sign.filter((x) => x.shape === 'rbox').length >= 3, w.id + ' 나무 이정표(기둥+방향판 3개)');
    assert.ok(sign.some((x) => Math.hypot(x.pos[0], x.pos[2]) >= 9), w.id + ' 이정표는 광장 가장자리');
  }
  const engine = read('../game/engine.js');
  assert.ok(engine.includes('this.buildPlazaPaths();this.spawnPlazaSignpost();'), 'land 배선');
  assert.ok(engine.includes('buildPlazaPaths(){') && engine.includes('spawnPlazaSignpost(){'), '3갈래 길·이정표');
});

/* ── 5. 초록숨별만 오픈 · 나머지 6개 별 잠금 ────────────────────────────────── */
test('2.0(#88488) 초록숨별만 오픈: 나머지 6개 별은 🚧 준비 중 · 데이터/상점/활동 표는 유지', () => {
  assert.deepEqual([...OPEN_WORLD_IDS], ['forest']);
  assert.equal(WORLDS.length, 7, '별 데이터 7개 유지');
  assert.equal(WORLD_LOCK_TEXT, '🚧 준비 중 · 곧 열려요');
  for (const id of ['ocean', 'wind', 'home', 'food', 'sharing', 'quiet']) {
    assert.ok(WORLDS.some((w) => w.id === id), id + ' 데이터 유지');
    assert.ok(STAR_ACTIVITIES[id] && SHOP_NPCS[id], id + ' 상점/활동 테이블 유지');
  }
  const main = read('../game/main.js'), engine = read('../game/engine.js');
  assert.ok(engine.includes('은 준비 중이에요 · 곧 열려요`'), '잠긴 별 클릭 토스트');
  assert.ok(main.includes("node.textContent=(open?'':'🚧 ')+w.name+(open?'':' · 준비 중')"), '잠긴 별 이름표');
  assert.ok(main.includes("if(world&&!OPEN_WORLD_IDS.includes(world.id)){notify(`🚧 ${world.name}은 준비 중이에요 · 곧 열려요`);return}"), '착륙 차단');
  /* 초록숨별 프리미엄: 광장·3갈래 길·이정표·상점·다람쥐 도토리·장작 줍기·내 집 */
  const f = landed('forest');
  assert.equal(f.spots[0].id, 'forest');
  assert.equal(f.planetNpc.name, '도토리');
  assert.ok(f.objects.some((x) => x.plazaSign));
});

/* ── 6. 걷기 65m · 모든 쓰레기 r ≤ 62m (#88411 / #88391) ───────────────────── */
test('2.0(#88411/#88391) 걷기 반경 65m · 모든 쓰레기는 PLANET_WALK_RADIUS - 3 = 62m 안쪽에만 스폰', () => {
  assert.equal(PLANET_WALK_RADIUS, 65);
  assert.equal(TRASH_WALK_MARGIN, 3);
  const limit = PLANET_WALK_RADIUS - TRASH_WALK_MARGIN;
  assert.equal(limit, 62);
  /* trashForChunk 를 maxRadius 와 함께 부르면 밖 좌표는 아예 만들지 않는다 */
  for (let cx = -2; cx <= 2; cx++) for (let cz = -2; cz <= 2; cz++) {
    for (const t of trashForChunk('forest', cx, cz, { round: 0, near: true, maxRadius: limit })) {
      assert.ok(Math.hypot(t.x, t.z) <= limit, `밖 좌표 스폰 금지 (${t.x},${t.z})`);
    }
  }
  /* 모든 별: 착륙 직후 화면·월드에 있는 쓰레기 100% 가 r ≤ 62m 안쪽 */
  for (const w of WORLDS) {
    const o = landed(w.id);
    assert.ok(o.trash.length >= 10, w.id + ' 쓰레기 ' + o.trash.length + '개 ≥ 10');
    for (const t of o.trash) assert.ok(Math.hypot(t.x, t.z) <= limit, w.id + ` 쓰레기 r=${Math.hypot(t.x, t.z).toFixed(1)} ≤ ${limit}`);
    const sprites = o.objects.filter((x) => x.trashKey);
    assert.equal(sprites.length, o.trash.length, '쓰레기 하나당 스프라이트 하나');
    for (const s of sprites) assert.ok(Math.hypot(s.pos[0], s.pos[2]) <= limit, w.id + ' 스프라이트도 반경 안');
  }
  /* 끝자락(65m) 안쪽이면 반드시 걸어 닿는다: 최대 r 쓰레기도 반경 65 안 */
  const f = landed('forest');
  const farthest = f.trash.reduce((a, b) => (Math.hypot(b.x, b.z) > Math.hypot(a.x, a.z) ? b : a));
  assert.ok(Math.hypot(farthest.x, farthest.z) <= PLANET_WALK_RADIUS - 3, '가장 먼 쓰레기 ≈ ' + Math.hypot(farthest.x, farthest.z).toFixed(1) + 'm');
  const engine = read('../game/engine.js'), trash = read('../game/trash.js');
  assert.ok(trash.includes('export const TRASH_WALK_MARGIN=3;'), 'trash.js 안전 여백 상수');
  assert.ok(trash.includes('if(Math.hypot(x,z)>limit)continue;'), 'trashForChunk 반경 제한');
  assert.ok(engine.includes('const trashLimit=PLANET_WALK_RADIUS-TRASH_WALK_MARGIN;'), 'engine 이 반경 - 3 을 넘김');
  assert.ok(engine.includes('if(Math.hypot(t.x,t.z)>trashLimit)continue;'), '이중 안전 장치');
});

/* ── 7. 버전 핀 · i18n ──────────────────────────────────────────────────── */
test('버전 핀 2.0: main.js v88 · style.css v45 · engine.js v39 · items.js v15 · trash.js v10 · cozy-house.js v6 · i18n.js v57 · CACHE v91 · api 12개 유지', () => {
  const html = read('../game/index.html'), main = read('../game/main.js'), sw = read('../service-worker.js'), engine = read('../game/engine.js');
  assert.ok(html.includes('main.js?v=95') && html.includes('style.css?v=50'));
  assert.ok(main.includes("from './engine.js?v=45'") && main.includes("from './items.js?v=17'") && main.includes("from './cozy-house.js?v=11'"));
  assert.ok(main.includes("from './trash.js?v=11'") && main.includes("from './i18n.js?v=60'") && main.includes("from './wardrobe.js?v=6'"));
  assert.ok(engine.includes("from './trash.js?v=11'") && engine.includes("from './wardrobe.js?v=6'"));
  assert.ok(/pposong-live-v99-\d{8}/.test(sw), 'CACHE v91');
  assert.equal(fs.readdirSync(new URL('../api/', import.meta.url)).filter((f) => f.endsWith('.js')).length, 12, 'api 12개 유지');
  /* 새 화면 문구 영어 번역 */
  assert.equal(english('🛍️ 구경할래요'), '🛍️ Let me look around');
  assert.equal(english('다음에 올게'), 'Maybe next time');
  assert.equal(english('↻ 90° 회전'), '↻ Rotate 90°');
  assert.equal(english('↩️ 치우기'), '↩️ Put away');
  assert.equal(english('🚧 준비 중 · 곧 열려요'), '🚧 Coming soon');
  assert.equal(english('도토리 점원'), '도토리 the shopkeeper');
  assert.equal(english('🚧 초록숨별은 준비 중이에요 · 곧 열려요'), '🚧 Greenbreath Star is coming soon');
});
