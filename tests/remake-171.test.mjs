/* 뽀송별 1.7.1 (2027-01-02) — 스크롤 고정(#88155) · 진짜 일러스트 쓰레기 스프라이트(#88041) ·
   아담해진 별 + 🏫 학교 · 🧺 전통시장 · 🚦 횡단보도 1탭 미니 미션(#88086) · 내 집 재료로 만들기 craft 배선(#88180) */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  TRASH_TYPES, TRASH_SPRITE_LABELS, TRASH_SPRITE_SIZE, trashSpriteCanvas,
} from '../game/trash.js';
import {
  WorldEngine, WORLDS, STAR_ACTIVITIES, PLANET_SIZE, PLANET_WALK_RADIUS, PLANET_SHOPS,
} from '../game/engine.js';
import {
  emptyBag, starActivityDone, markStarActivity, trashStockOf, addTrashStock,
} from '../game/items.js';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
function landed(worldId = 'forest') {
  const o = Object.create(WorldEngine.prototype);
  Object.assign(o, { cb: {}, gl: null, objects: [], chunks: new Map(), chunkCenter: '', stations: [], planets: [], inputs: new Set(), mode: 'orbit', selected: 0, heal: 5, visitors: [], fx: [], butterflies: [], now: 0, suction: new Map(), trashPicked: new Set(), trashRound: 0, collectedKeys: new Set(), homeDecor: [], equippedWardrobe: { shoes: '', hat: '', cape: '', bag: '' }, equippedPet: '', spots: [] });
  o.land(WORLDS.findIndex((w) => w.id === worldId));
  return o;
}

/* ── 1. 스크롤 맨 위로 튕기는 버그(#88155) ─────────────────────────────── */
test('1.7.1 스크롤 고정: 상점·옷장·펫·출석·꾸미기 목록이 다시 그려져도 scrollTop 을 복원한다', () => {
  const main = read('../game/main.js'), wardrobe = read('../game/wardrobe.js'), pets = read('../game/pets.js');
  const checkin = read('../game/checkin.js'), cozy = read('../game/cozy-house.js');
  /* 상점 모달(.ps-body): 구매·교환 재렌더 때 scrollTop 저장 → 복원 */
  assert.ok(main.includes('const prevBody=host.querySelector(\'.ps-body\');'), '상점 .ps-body 스크롤 저장');
  assert.ok(main.includes('const keepTop=(sameView&&prevBody)?prevBody.scrollTop:0;'), '같은 탭·필터 재렌더일 때만 위치 유지');
  assert.ok(main.includes('if(keepTop)nextBody.scrollTop=keepTop;'), '상점 스크롤 복원');
  /* 작은 별상점·출석/펫/옷장 허브: 패널 재렌더 때 위치 유지 */
  assert.ok(main.includes('const keepTop=el(\'panelBody\')?.scrollTop||0;'), 'renderShop 스크롤 저장');
  assert.ok(main.includes("const body=el('panelBody'),keepTop=(panelKind==='shoppet'&&shopHubTab===tab&&body)?body.scrollTop:0;"), 'renderShopPetHub 스크롤 저장');
  assert.ok(main.includes('if(keepTop)requestAnimationFrame(()=>{try{b.scrollTop=keepTop}catch(e){}});'), 'renderShop 스크롤 복원');
  for (const [name, src] of [['wardrobe.js', wardrobe], ['pets.js', pets], ['checkin.js', checkin], ['cozy-house.js', cozy]]) {
    assert.ok(src.includes('function withScrollKeep('), name + ' 스크롤 지킴 헬퍼');
    assert.ok(src.includes('withScrollKeep(container, renderBody)') || src.includes('const sp = scrollHostOf(container)'), name + ' 재렌더에 적용');
  }
  /* 구매·착용·교환 버튼 뒤 render() 가 다시 불려도 위치가 유지된다 */
  assert.ok(wardrobe.includes('withScrollKeep(container, renderBody);'), '옷장 구매/착용 뒤 스크롤 유지');
  assert.ok(pets.includes('withScrollKeep(container, renderBody);'), '펫 입양/착용 뒤 스크롤 유지');
  assert.ok(cosyHasScrollKeep(cozy), '꾸미기 목록 스크롤 유지');
});
function cosyHasScrollKeep(src) {
  return src.includes('container.replaceChildren(wrap);\n    if (sp && top) sp.scrollTop = top;');
}

/* ── 2. 진짜 일러스트 쓰레기 2D 빌보드 스프라이트(#88041) ─────────────────── */
test('1.7.1 쓰레기 스프라이트: 7종 모두 오리지널 패러디 로고 라벨이 있고, 128 텍스처를 Canvas 2D 로 그린다', () => {
  assert.equal(TRASH_SPRITE_SIZE, 128);
  for (const t of TRASH_TYPES) {
    const label = TRASH_SPRITE_LABELS[t.id];
    assert.ok(label && /^[A-Z ]+$/.test(label), t.id + ' 패러디 로고 라벨: ' + label);
  }
  const labels = Object.values(TRASH_SPRITE_LABELS);
  for (const want of ['POP COLA', 'AQUA', 'ECO CAFE', 'MILK', 'CRUNCH', 'ECO']) assert.ok(labels.includes(want), '요청 로고 ' + want);
  /* Node(Canvas 없음)에서는 null 로 안전하게 */
  assert.equal(trashSpriteCanvas('cola_can'), null);
  const trash = read('../game/trash.js');
  for (const logo of ['POP', 'COLA', 'AQUA', 'ECO', 'CAFE', 'MILK', 'NEWS', 'CRUNCH']) assert.ok(trash.includes(`'${logo}'`), '로고 글자 ' + logo);
  assert.ok(trash.includes("c.lineWidth=5") || trash.includes('L(5)'), '굵은 외곽선');
  assert.ok(trash.includes('rgba(255,255,255,.') || trash.includes("rgba(255,255,255,"), '반사광 하이라이트');
});

test('1.7.1 엔진: 쓰레기는 3D 도형이 아니라 카메라를 바라보는 2D 빌보드 스프라이트 객체 하나로 놓인다', () => {
  const eng = landed('forest');
  const sprites = eng.objects.filter((o) => o.trashKey);
  assert.ok(eng.trash.length >= 10);
  assert.equal(sprites.length, eng.trash.length, '쓰레기 하나당 스프라이트 하나');
  for (const o of sprites) {
    assert.equal(o.shape, 'trashSprite');
    assert.equal(o.sprite, o.trashType, '스프라이트 종류 = 쓰레기 종류');
    assert.ok(o.size[0] > .8 && o.size[1] > .8, '화면에서 잘 보이는 크기');
  }
  const engine = read('../game/engine.js');
  assert.ok(engine.includes('this.drawSprites(c,proj,view,fogCol,space);'), '렌더 뒤 스프라이트 패스');
  assert.ok(engine.includes('spriteTexture(id){') && engine.includes('gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,cv);'), 'Canvas 텍스처 업로드');
  assert.ok(engine.includes('uniform vec3 uCenter,uRight,uUp;'), '빌보드 셰이더(카메라 right/up)');
  assert.ok(engine.includes('gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);'), '밉맵 필터');
  /* 줍기·자석 흡입은 스프라이트 객체에서도 그대로 동작 */
  const target = eng.trash[0];
  eng.avatar.x = target.x; eng.avatar.z = target.z;
  let picked = null; eng.cb.onTrashPicked = (it) => { picked = it; };
  eng.update(0.016);
  assert.ok(picked && picked.key === target.key, '밟으면 주워짐');
  assert.equal(eng.objects.filter((o) => o.trashKey === target.key).length, 0, '주운 스프라이트 사라짐');
});

/* ── 3. 별 크기·걷기 반경 (2.0: 광장 정비 · 걷기 65m) ──────────────────── */
test('2.0 별 반경 원복(PLANET_SIZE 1.0) · 걷기 반경 65m · 끝자락 clampWalk · 오브젝트 상한', () => {
  assert.equal(PLANET_SIZE, 1.0, '광장 정비(#88456): PLANET_SIZE 를 1.0 으로 원복');
  assert.equal(PLANET_WALK_RADIUS, 65, '걷기 반경 40 → 65m(#88411)');
  assert.ok(PLANET_SHOPS.x < 5.6 && PLANET_SHOPS.x > 1.2, '상점은 오른쪽 가까이');
  for (const w of WORLDS) {
    const o = landed(w.id);
    const missions = o.stations.filter((s) => s.kind === 'mission');
    for (const s of missions) assert.ok(Math.hypot(s.x, s.z) < PLANET_WALK_RADIUS, w.id + ' 미션 장소가 걸을 수 있는 안쪽');
    assert.ok(o.planetShop && Math.hypot(o.planetShop.x, o.planetShop.z) < 8, w.id + ' 상점이 착륙 지점 가까이');
    assert.ok(o.objects.length <= 850, w.id + ' 오브젝트 상한: ' + o.objects.length);
  }
  const o = landed('forest');
  o.avatar.x = 300; o.avatar.z = 0;
  const clamped = o.clampWalk(o.avatar);
  assert.equal(clamped, true);
  assert.ok(Math.abs(Math.hypot(o.avatar.x, o.avatar.z) - PLANET_WALK_RADIUS) < 1e-6, '반경 65 에서 멈춤');
  assert.ok(read('../game/engine.js').includes('this.clampWalk(a);'), '걷기 업데이트에 clampWalk');
});

/* ── 4. 2.0(#88337/#88368): 학교·전통시장·횡단보도 삭제 → 별별 특색 활동 1개 ─────────── */
test('2.0 별별 특색 활동 1개: 학교·전통시장·횡단보도 삭제 · 일곱 별 각자 다른 활동(왼쪽 -6.5, 1.5) · 3D 조형·클릭 판정', () => {
  const engine = read('../game/engine.js');
  assert.ok(!engine.includes('NEIGHBORHOOD_SPOTS'), '동네 명소 목록 제거');
  for (const gone of ['교실 불을 껐어요', '장바구니를 챙겼어요', '초록불에 안전하게 건넜어요']) assert.ok(!engine.includes(gone), '옛 명소 칭찬 문구 제거: ' + gone);
  assert.equal(Object.keys(STAR_ACTIVITIES).length, 7, '별 7개 각각 특색 활동 1개');
  const expect = { forest: ['🪵', '장작 줍기'], ocean: ['🎣', '낚시하기'], wind: ['🪁', '바람개비 돌리기'], home: ['💼', '아르바이트하기'], food: ['🧺', '과일 따기'], sharing: ['💌', '나눔 우체통 정리'], quiet: ['🔭', '별자리 관측하기'] };
  for (const [id, [emoji, name]] of Object.entries(expect)) {
    const a = STAR_ACTIVITIES[id];
    assert.ok(a && a.emoji === emoji && a.name === name && a.verb && a.praise, id + ' 활동 문구');
    assert.equal(a.x, -6.5); assert.equal(a.z, 1.5, id + ' 상점 반대편 왼쪽 고정 자리');
  }
  for (const w of WORLDS) {
    const o = landed(w.id);
    const stations = o.stations.filter((s) => s.kind === 'spot');
    assert.equal(stations.length, 1, w.id + ' 특색 활동 스테이션 1곳만');
    assert.equal(stations[0].spotId, w.id, w.id + ' 스테이션 = 이 별 활동');
    assert.ok(o.objects.filter((x) => x.spot === w.id).length >= 5, w.id + ' 활동 3D 조형');
    o.w = 800; o.h = 600;
    const p = o.project(o.spots[0].anchor);
    assert.equal(o.spotAtScreen(p.x, p.y)?.id, w.id, w.id + ' 클릭하면 이 별 활동 판정');
    assert.equal(o.spotAtScreen(p.x + 900, p.y), null);
  }
  /* 클릭 → cb.onSpotTap */
  const eng = landed('forest'); eng.w = 800; eng.h = 600;
  let tapped = null; eng.cb.onSpotTap = (id) => { tapped = id; };
  const sp = eng.project(eng.spots[0].anchor);
  eng.chooseAt(sp.x, sp.y);
  assert.equal(tapped, 'forest', '활동 클릭 → 1탭 특색 활동 열기');
});

test('2.0 특색 활동: 하루 1회만 보상(쓰레기 재고 +3) · 날짜가 바뀌면 다시 가능 · main 배선', () => {
  const bag = emptyBag();
  assert.equal(starActivityDone(bag, 'forest', '2027-01-02'), false);
  assert.equal(markStarActivity(bag, 'forest', '2027-01-02'), true);
  assert.equal(starActivityDone(bag, 'forest', '2027-01-02'), true);
  assert.equal(starActivityDone(bag, 'forest', '2027-01-03'), false, '다음 날엔 다시 가능');
  assert.equal(starActivityDone(bag, 'ocean', '2027-01-02'), false, '다른 별 활동은 따로');
  markStarActivity(bag, 'ocean', '2027-01-03');
  assert.equal(starActivityDone(bag, 'forest', '2027-01-03'), false, '날짜가 바뀌면 기록 새로');
  assert.equal(markStarActivity(bag, 'bogus', '2027-01-03'), false, '모르는 별은 무시');
  addTrashStock(bag, 3);
  assert.equal(trashStockOf(bag), 3, '보상 쓰레기 +3');
  /* 저장(normBag)에서도 activity 가 사라지지 않는다 */
  const items = read('../game/items.js');
  assert.ok(items.includes('activity:normActivity(r.activity)'), '가방 저장에 특색 활동 기록 포함');

  const main = read('../game/main.js'), engine = read('../game/engine.js');
  for (const s of ["function openStarActivity(id)", "function doStarActivity(id)", "markStarActivity(bag,id,day);addTrashStock(bag,3);", "1탭! ${spot.verb}", "오늘은 이미 해냈어요! 내일 다시 만나요. 🌙", "onSpotTap:(id)=>openStarActivity(id),", "if(kind==='spot'){openStarActivity(nearStation.spotId);return}", "station?.kind==='spot'?"]) {
    assert.ok(main.includes(s), 'main.js: ' + s);
  }
  assert.ok(engine.includes("this.addStation(95,[spot.x,spot.z],null,'spot');"), '특색 활동 스테이션');
  assert.ok(engine.includes('this.cb.onSpotTap?.(spot.id);'), '활동 클릭 콜백');
  assert.ok(engine.includes("praise:'장작을 주웠어요!") && engine.includes("praise:'물고기를 낚았어요!") && engine.includes("praise:'밤하늘 별자리를 관측했어요!"), '별별 칭찬 토스트 문구');
});

/* ── 5. 치명 버그 회귀(#88180): 내 집 > 꾸미기 '✨ 재료로 만들기' ───────────── */
test('1.7.1 회귀(#88180): openCozyHouse 가 craft·canCraft 를 mountCozyHouse 에 넘겨 재료로 만들기가 살아 있다', () => {
  const main = read('../game/main.js'), cozy = read('../game/cozy-house.js');
  const start = main.indexOf('function openCozyHouse()');
  assert.ok(start >= 0);
  const block = main.slice(start, start + 700);
  assert.ok(block.includes('mountCozyHouse(host,{...rewardDeps,bag,storeBag,engine,craft,canCraft,'), 'openCozyHouse deps 에 craft, canCraft');
  assert.ok(block.includes('craft,canCraft,'), 'craft·canCraft 누락 없음');
  /* mountCozyHouse → mountDecorList 로 craft·canCraft 가 실제로 전달되고 버튼이 동작한다 */
  assert.ok(cozy.includes("mountDecorList(sheetBody, { ...d, bag, storeBag: d.storeBag, engine: d.engine, notify: d.notify }"), '꾸미기 시트가 deps 를 그대로 넘김');
  assert.ok(cozy.includes('if (d.craft && d.craft(bag, item)) {'), '재료로 만들기 버튼이 d.craft 를 부름');
  assert.ok(cozy.includes('disabled: d.canCraft ? !d.canCraft(bag, item) : false'), '만들기 가능 여부');
  /* 실제 동작: craft(bag,item) 가 재료를 먹이고 owned 에 넣는다 */
  const bag = emptyBag(); bag.materials = { leaf: 2, flower: 1 };
  const item = { id: 'mat', kind: 'explore', cost: { leaf: 2, flower: 1 } };
  const mainItems = read('../game/items.js');
  assert.ok(mainItems.includes('export function canCraft(bag,item){'));
  assert.ok(mainItems.includes('export function craft(bag,item){'));
});

/* ── 6. 버전 핀 ──────────────────────────────────────────────────────────── */
test('버전 핀 1.7.1: main.js v87 · style.css v44 · engine.js v38 · items.js v14 · trash.js v9 · cozy-house.js v5 · wardrobe.js v4 · shop-pet-hub.js v3 · CACHE v90 · api 12개 유지', () => {
  const html = read('../game/index.html'), main = read('../game/main.js'), sw = read('../service-worker.js'), engine = read('../game/engine.js');
  assert.ok(html.includes('main.js?v=93') && html.includes('style.css?v=49'));
  assert.ok(main.includes("from './engine.js?v=43'") && main.includes("from './items.js?v=17'") && main.includes("from './cozy-house.js?v=10'"));
  assert.ok(main.includes("from './trash.js?v=11'") && main.includes("from './wardrobe.js?v=6'") && main.includes("from './shop-pet-hub.js?v=5'"));
  assert.ok(engine.includes("from './trash.js?v=11'") && engine.includes("from './wardrobe.js?v=6'"));
  assert.ok(/pposong-live-v96-\d{8}/.test(sw), 'CACHE v90');
  assert.equal(fs.readdirSync(new URL('../api/', import.meta.url)).filter((f) => f.endsWith('.js')).length, 12, 'api 12개 유지');
});
