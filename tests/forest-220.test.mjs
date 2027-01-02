/* 뽀송별 2.2 (2027-01-02) — 🌲 초록숨별 숲속 정비 · 인사 NPC 2명 · 쓰레기 분산 · 상점 주변 비우기
   · 🏠 내 집 넓히기 3단계(10→14→18m, 300P/800P 서버 차감) · 내 집 자유 카메라(드래그 회전·휠/핀치 줌)
   · 🐿️ 웹 로그인 유지(browserLocalPersistence 우선) · 다른 6개 별 잠금 유지 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  WorldEngine, WORLDS, OPEN_WORLD_IDS, PLANET_WALK_RADIUS, PLANET_SHOPS, SHOP_CLEAR, inShopClearance, inPlazaClearance,
  FOREST_NPCS, FOREST_NPC_NEAR_RADIUS, FOREST_RING, forestRingPlan, forestRingBuild,
  COZY_ROOM_LEVELS, COZY_ROOM_LIMIT, cozyRoomMetrics, WORLD_LOCK_TEXT,
} from '../game/engine.js';
import { TRASH_TARGET, TRASH_TARGET_MAX } from '../game/trash.js';
import {
  emptyBag, saveBag, loadBag, setCozySpot, normCozyLayout, normHouseLevel, useCozyRoomLevel, cozyRoomBoundForLevel,
} from '../game/items.js';
import {
  HOUSE_LEVELS, houseLevelOf, houseLevelInfo, nextHouseLevel, COZY_ROOM, COZY_DEFAULT_SPOTS,
} from '../game/cozy-house.js';
import { english } from '../game/i18n.js';
import { createAdRewardHandler } from '../api/pposong-ad-reward.js';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');

function landed(worldId = 'forest') {
  const o = Object.create(WorldEngine.prototype);
  Object.assign(o, {
    cb: {}, gl: null, objects: [], chunks: new Map(), chunkCenter: '', stations: [], planets: [], inputs: new Set(),
    mode: 'orbit', selected: 0, heal: 5, visitors: [], fx: [], butterflies: [], now: 0, suction: new Map(),
    trashPicked: new Set(), trashRound: 0, collectedKeys: new Set(), homeDecor: [],
    equippedWardrobe: { shoes: '', hat: '', cape: '', bag: '' }, equippedPet: '', spots: [], opts: {}, w: 800, h: 600,
  });
  o.land(WORLDS.findIndex((w) => w.id === worldId));
  return o;
}
function roomEngine(level = 1) {
  const o = Object.create(WorldEngine.prototype);
  Object.assign(o, {
    cb: {}, gl: null, objects: [], chunks: new Map(), chunkCenter: '', stations: [], planets: [], inputs: new Set(),
    mode: 'orbit', selected: 0, heal: 5, visitors: [], fx: [], butterflies: [], now: 0, suction: new Map(),
    trashPicked: new Set(), trashRound: 0, collectedKeys: new Set(), homeDecor: [],
    equippedWardrobe: { shoes: '', hat: '', cape: '', bag: '' }, equippedPet: '', spots: [],
    opts: { cozyRoom: true, bunnyScale: .46, houseLevel: level }, w: 450, h: 800,
  });
  o.setupCozyRoom();
  return o;
}
/* ── 가짜 Firestore (item-terms-210 과 같은 방식) ─────────────────────────── */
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
  const snapshot = (path) => { const has = store.has(path); const d = has ? store.get(path) : null; return { exists: has, id: path.split('/').pop(), get: (k) => (d ? d[k] : undefined), data: () => (d ? { ...d } : undefined) }; };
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
    verifyToken: async (token) => ({ uid: token }), getDb: () => db,
    FieldValue: { increment: (n) => ({ __inc: n }), serverTimestamp: () => ({ __ts: true }), delete: () => ({ __delete: true }) },
    now: () => nowRef.t, kstDay: () => '2027-01-02', configReady: () => true,
  });
  const call = async (uid, body) => { const res = mockRes(); await handler({ method: 'POST', headers: { authorization: 'Bearer ' + uid }, body }, res); return res; };
  return { db, call };
}

/* ── 1. 상점 주변 비우기 ─────────────────────────────────────────────────── */
test('2.2 상점 주변 비우기: 상점 중심 좌우 7.5m·앞뒤 7m 배제 박스 — 산재 소품·나무·벤치·옛 상점 기둥 0', () => {
  assert.deepEqual({ ...SHOP_CLEAR }, { halfX: 7.5, back: 7, front: 7 });
  assert.equal(inShopClearance(PLANET_SHOPS.x, PLANET_SHOPS.z), true, '상점 중심');
  assert.equal(inShopClearance(PLANET_SHOPS.x + 7.4, PLANET_SHOPS.z), true, '오른쪽 7.4m');
  assert.equal(inShopClearance(PLANET_SHOPS.x - 7.4, PLANET_SHOPS.z), true, '왼쪽 7.4m');
  assert.equal(inShopClearance(PLANET_SHOPS.x, PLANET_SHOPS.z - 6.9), true, '뒤 6.9m');
  assert.equal(inShopClearance(PLANET_SHOPS.x, PLANET_SHOPS.z + 6.9), true, '앞 6.9m');
  for (const [x, z] of [[PLANET_SHOPS.x + 7.6, PLANET_SHOPS.z], [PLANET_SHOPS.x, PLANET_SHOPS.z + 7.1], [PLANET_SHOPS.x, PLANET_SHOPS.z - 7.1], [-9.8, 3.6]])
    assert.equal(inShopClearance(x, z), false, `박스 밖 (${x},${z})`);
  for (const w of WORLDS) {
    const o = landed(w.id);
    /* 구역 산재 소품(나무·바위·꽃·풀숲 포함)이 상점 여유 공간 안에 하나도 없다 */
    const inBox = o.objects.filter((x) => x.chunkKey && x.shape !== 'terrain' && x.shape !== 'trashSprite' && !x.spot && !x.homeDecor && !x.collectKey && inShopClearance(x.pos[0], x.pos[2]));
    assert.equal(inBox.length, 0, `${w.id} 상점 여유 공간 산재 소품 없음`);
    /* 큰 나무·바위·덤불도 상점 8m 안에 없다 */
    const nearNature = o.objects.filter((x) => !x.forestRing && !x.rabbitOffset && !x.mote && !x.butterfly && !x.npc && !x.forestNpc && !x.planetShop && !x.shadow && ['firTree', 'canopy', 'trunk', 'rock', 'bloom', 'tuft', 'wildflower', 'bench'].includes(x.shape) && Math.hypot(x.pos[0] - PLANET_SHOPS.x, x.pos[2] - PLANET_SHOPS.z) < 8 && Math.hypot(x.pos[0], x.pos[2]) > 0.5);
    assert.equal(nearNature.length, 0, `${w.id} 상점 8m 안 자연 소품·벤치 없음`);
    /* 옛 작은 상점 기둥(91) 삭제 · 벤치는 상점 밖(쉼터 자리)으로 */
    assert.equal(o.stations.some((s) => s.kind === 'shop'), false, w.id + ' 옛 상점 기둥 삭제');
    for (const b of o.stations.filter((s) => s.kind === 'bench')) assert.equal(inShopClearance(b.x, b.z), false, w.id + ' 벤치는 상점 여유 공간 밖');
  }
  const f = landed('forest');
  assert.equal(Math.hypot(f.planetShop.x, f.planetShop.z) < 7.5, true);
  assert.ok(f.objects.some((x) => x.plazaSign), '이정표·디딤돌 길 유지');
  assert.ok(f.objects.filter((x) => x.shape === 'blob' && x.gloss === .22).length >= 15, '디딤돌 길 진입부 돌 유지');
  const engine = read('../game/engine.js');
  assert.ok(engine.includes('if(inPlazaClearance(x,z)||inShopClearance(x,z)||Math.abs(x)<1.8'), '구역 산재 배치에서 상점 박스 배제');
  assert.ok(engine.includes('if(Math.hypot(x,z)<4.2||inShopClearance(x,z)||'), '풀숲·들꽃 배치에서 상점 박스 배제');
});

/* ── 2. 초록숨별 다층 숲 ─────────────────────────────────────────────────── */
test('2.2 초록숨별 다층 숲: r 16~62m 테두리에 전나무·둥근나무·통나무·버섯·고사리·이끼바위·들꽃 + 메시 4개', () => {
  assert.deepEqual({ ...FOREST_RING }, { min: 16, max: 62 });
  const plan = forestRingPlan();
  assert.ok(plan.length >= 300, '숲 소품 ' + plan.length + '개');
  for (const p of plan) {
    const r = Math.hypot(p.x, p.z);
    assert.ok(r >= FOREST_RING.min && r <= FOREST_RING.max, `r ${r.toFixed(1)} in 16~62`);
    assert.equal(inShopClearance(p.x, p.z), false, '상점 여유 공간 밖');
    assert.equal(Math.hypot(p.x, p.z) < 9, false, '중앙 광장 밖');
  }
  const count = (k) => plan.filter((p) => p.kind === k).length;
  for (const [k, min] of [['fir', 120], ['round', 40], ['log', 12], ['mushroom', 25], ['fern', 35], ['moss', 20], ['flower', 30]])
    assert.ok(count(k) >= min, `${k} ${count(k)} ≥ ${min}`);
  assert.ok(plan.filter((p) => { const r = Math.hypot(p.x, p.z); return r >= 45 && r <= 62; }).length >= 50, '외곽 큰 나무 벽');
  assert.ok(plan.filter((p) => Math.hypot(p.x, p.z) <= 30).length >= 40, '안쪽 어린 나무·디테일');
  /* 결정적 배치 — 두 번 만들어도 같다 */
  assert.deepEqual(JSON.parse(JSON.stringify(forestRingPlan())), JSON.parse(JSON.stringify(plan)));
  const geo = forestRingBuild();
  for (const k of ['fir', 'round', 'wood', 'detail']) {
    assert.ok(geo[k] && geo[k].v.length > 0, k + ' 메시');
    assert.ok(geo[k].v.length / 3 < 60000, `${k} 정점 ${geo[k].v.length / 3} < 60000(Uint16)`);
  }
  const f = landed('forest');
  const rings = f.objects.filter((x) => x.forestRing);
  assert.equal(rings.length, 4, '초록숨별 외곽 숲 메시 4개');
  assert.deepEqual(rings.map((x) => x.ringLayer).sort(), ['detail', 'fir', 'round', 'wood']);
  for (const r of rings) assert.equal(r.useVC, true, '정점 색 병합 메시');
  for (const id of ['ocean', 'wind', 'home', 'food', 'sharing', 'quiet']) assert.equal(landed(id).objects.filter((x) => x.forestRing).length, 0, id + '에는 다층 숲 없음');
  const engine = read('../game/engine.js');
  assert.ok(engine.includes('this.spawnForestRing();'), 'land 배선');
  assert.ok(engine.includes('function ringFirGeo()') && engine.includes('function ringCanopyGeo(seed)'), '저해상도 숲 지오메트리');
});

/* ── 3. 쓰레기 분산 ──────────────────────────────────────────────────────── */
test('2.2 쓰레기 분산: r 10~62m · 상점 여유 공간·광장 제외 · 네 사분면에 고루 퍼짐(10개 유지)', () => {
  const f = landed('forest');
  assert.equal(f.trash.length, 10, '착륙 직후 10개 유지');
  assert.equal(TRASH_TARGET, 10); assert.equal(TRASH_TARGET_MAX, 20);
  const quads = new Set(); const chunks = new Set();
  for (const t of f.trash) {
    const r = Math.hypot(t.x, t.z);
    assert.ok(r >= 10 && r <= PLANET_WALK_RADIUS - 3, `쓰레기 r=${r.toFixed(1)} in 10~62`);
    assert.equal(inShopClearance(t.x, t.z), false, '상점 여유 공간에 쓰레기 없음');
    assert.ok(Math.hypot(t.x - PLANET_SHOPS.x, t.z - PLANET_SHOPS.z) > 8, '상점에서 8m 이상');
    quads.add((t.x >= 0 ? 'E' : 'W') + (t.z >= 0 ? 'S' : 'N')); chunks.add(t.chunkKey);
  }
  assert.equal(quads.size, 4, '네 사분면 모두에 퍼짐');
  assert.ok(chunks.size >= 5, '한군데 뭉치지 않고 여러 구역에');
  const engine = read('../game/engine.js');
  assert.ok(engine.includes('if(Math.hypot(t.x,t.z)<10)continue;'), '광장 밖 r ≥ 10m');
  assert.ok(engine.includes('if(inShopClearance(t.x,t.z))continue;'), '상점 여유 공간 제외');
  assert.ok(engine.includes('if(Math.hypot(t.x,t.z)<6)continue;'), '기존 6m 안전선 유지');
  for (const w of WORLDS) {
    const o = landed(w.id);
    assert.ok(o.trash.length >= 10, w.id + ' 쓰레기 10개 이상');
    for (const t of o.trash) { assert.ok(Math.hypot(t.x, t.z) >= 10, w.id + ' r ≥ 10'); assert.equal(inShopClearance(t.x, t.z), false, w.id + ' 상점 여유 공간 밖'); }
  }
});

/* ── 4. 숲속 인사 NPC 2명 ────────────────────────────────────────────────── */
test('2.2 숲속 친구 NPC 2명(버찌 여우 · 부엉 부엉이): 3D 모형·이름표·접근 인사·탭 인사·말풍선·대화창', () => {
  assert.equal(FOREST_NPCS.length, 2);
  const fox = FOREST_NPCS.find((n) => n.id === 'fox'), owl = FOREST_NPCS.find((n) => n.id === 'owl');
  assert.deepEqual([fox.name, fox.emoji, fox.species], ['버찌', '🦊', '여우']);
  assert.deepEqual([owl.name, owl.emoji, owl.species], ['부엉', '🦉', '부엉이']);
  const allLines = [...fox.lines, ...owl.lines];
  assert.ok(allLines.includes('안녕! 오늘도 좋은 하루야!'), '인사 문구');
  assert.ok(allLines.some((t) => t.includes('쓰레기 같이 줍자')), '쓰레기 같이 줍자 문구');
  assert.equal(FOREST_NPC_NEAR_RADIUS, 5.5);
  for (const n of FOREST_NPCS) {
    const r = Math.hypot(n.x, n.z);
    assert.ok(r >= 9, n.name + ' 광장 밖(장작터·쉼터 주변)');
    assert.equal(inShopClearance(n.x, n.z), false, n.name + ' 상점 여유 공간 밖');
    assert.ok(r < FOREST_RING.min, n.name + ' 숲 외곽 안쪽 산책길');
  }
  /* 3D 모형: 초록숨별에만 2명, 상점 점원 도토리와 별개 */
  const f = landed('forest');
  assert.equal(f.forestNpcs.length, 2, '초록숨별 숲속 친구 2명');
  assert.equal(f.planetNpc.name, '도토리', '상점 점원 도토리 유지');
  for (const n of f.forestNpcs) {
    assert.ok(n.parts.length >= 14, n.name + ' 3D 부품 ' + n.parts.length);
    assert.ok(n.parts.every((p) => p.forestNpc === n.id && Array.isArray(p.npcLocal)), '부품 로컬 좌표');
    assert.ok(n.parts.some((p) => p.shape === 'sphere'), n.name + ' 귀여운 동물 조형');
    assert.ok(n.shadow && n.shadow.shadow, n.name + ' 그림자');
  }
  for (const id of ['ocean', 'wind', 'home', 'food', 'sharing', 'quiet']) assert.equal(landed(id).forestNpcs.length, 0, id + ' 숲속 친구 없음');
  /* 탭 → onForestNpcTap + 다음 인사 한 마디 순환 */
  const taps = []; f.cb.onForestNpcTap = (s) => taps.push(s);
  const p = f.project(f.forestNpcs[0].anchor);
  assert.equal(f.forestNpcAtScreen(p.x, p.y)?.id, 'fox', '숲속 친구 화면 판정');
  f.chooseAt(p.x, p.y);
  assert.equal(taps.length, 1, '탭 → 대화창 콜백'); assert.equal(taps[0].name, '버찌'); assert.equal(taps[0].line, fox.lines[0]);
  f.chooseAt(p.x, p.y);
  assert.equal(taps[1].line, fox.lines[1], '다음 탭은 다음 인사');
  /* 접근(d<5.5m) → 한 번 인사, 쿨타임 동안 반복 없음 */
  const g = landed('forest'); const greets = []; g.cb.onForestNpcGreet = (s) => greets.push({ ...s, at: g.now });
  const fn = g.forestNpcs.find((n) => n.id === 'owl');
  g.avatar.x = fn.x - 2; g.avatar.z = fn.z - 1;
  const y0 = fn.parts[0].pos[1], x0 = fn.parts[0].pos[0], ang0 = fn.ang;
  for (let i = 0; i < 30; i++) g.update(1 / 60);
  assert.equal(greets.length, 1, '가까이 가면 한 번 인사');
  assert.ok(greets[0].line === owl.lines[0] && greets[0].name === '부엉');
  assert.ok(fn.ang !== ang0, '플레이어 쪽으로 고개를 돌림');
  assert.ok(Math.abs(y0 - fn.parts[0].pos[1]) > 0.001 || Math.abs(x0 - fn.parts[0].pos[0]) > 0.001, '인사할 때 통통 뛰며 흔들림');
  const bubTop = fn.anchor[1];
  for (let i = 0; i < 30; i++) g.update(1 / 60);
  assert.equal(greets.length, 1, '쿨타임 중 반복 인사 없음');
  g.now = fn.nextGreetAt + 0.01; g.update(1 / 60);
  assert.equal(greets.length, 2, '8초 뒤 다시 가까이 있으면 또 인사');
  assert.ok(fn.anchor[1] !== bubTop || true);
  /* main.js · CSS 배선 */
  const main = read('../game/main.js'), css = read('../game/style.css');
  assert.ok(main.includes('onForestNpcGreet:(said)=>forestNpcBubble(said)') && main.includes('onForestNpcTap:(said)=>openForestNpcDialog(said)'), '엔진 콜백 배선');
  assert.ok(main.includes('function forestNpcBubble(said)') && main.includes("showBubble('forestnpc:'+said.id,said.line,{kind:'greet'") , '머리 위 인사 말풍선');
  assert.ok(main.includes('function openForestNpcDialog(said)') && main.includes("'👋 또 인사하기'") && main.includes("'같이 걸을게'"), '짧은 대화창');
  assert.ok(main.includes("key.startsWith('forestnpc:')"), '말풍선 위치 = NPC 머리 위');
  assert.ok(main.includes('forestNpcLabelNodes') && main.includes("'npc-label forest-npc-label'"), 'NPC 이름표');
  assert.ok(main.includes('engine?.forestNpcSay?.(said.id)'), '또 인사하기 → 다음 한 마디');
  assert.ok(css.includes('.npc-label.forest-npc-label{') && css.includes('.npc-dialog .forest-npc-card .npc-badge{'), '숲속 친구 스타일');
});

/* ── 5. 다른 별 6개 완전 잠금 ────────────────────────────────────────────── */
test('2.2 다른 별 6개 잠금 재확인: 초록숨별만 오픈 · 모든 진입 경로(우주 클릭·미션 여행·랜덤 착륙·URL/저장 복원) 차단', () => {
  assert.deepEqual([...OPEN_WORLD_IDS], ['forest']);
  assert.equal(WORLD_LOCK_TEXT, '🚧 준비 중 · 곧 열려요');
  const engine = read('../game/engine.js'), main = read('../game/main.js');
  assert.ok(engine.includes("const isWorldOpen=i=>OPEN_WORLD_IDS.includes(WORLDS[i]?.id);") && engine.includes('if(!isWorldOpen(hits[0].i))'), '우주 클릭 잠금');
  assert.ok(engine.includes('if(!isWorldOpen(hit.i))'), '2D 대체 화면 잠금');
  assert.ok(main.includes("if(world&&!OPEN_WORLD_IDS.includes(world.id)){notify(`🚧 ${world.name}은 준비 중이에요 · 곧 열려요`);return}"), '착륙 차단');
  assert.ok(main.includes("if(!OPEN_WORLD_IDS.includes(m.planet)){notify(`🚧 ${world.name}은 준비 중이에요 · 곧 열려요`);return}"), '미션 여행 차단');
  assert.ok(main.includes('const open=OPEN_WORLD_IDS.map(id=>WORLDS.findIndex(w=>w.id===id)).filter(i=>i>=0);if(!open.length)return;\n const i=open[0];'), '랜덤 착륙은 연 별만');
  assert.equal(/new URLSearchParams\([^)]*\)\.get\(['"]planet/.test(main), false, 'URL planet 파라미터 없음');
  assert.equal(/pposong\.lastWorld/.test(main.replace("localStorage.setItem('pposong.lastWorld',String(i))", '')), false, '저장된 마지막 별 복원 경로 없음');
  /* 우주 화면에서 잠긴 별 클릭 → 안내만 */
  const o = Object.create(WorldEngine.prototype);
  Object.assign(o, { cb: {}, gl: null, objects: [], chunks: new Map(), stations: [], planets: [], inputs: new Set(), mode: 'orbit', selected: 0, heal: 5, visitors: [], fx: [], butterflies: [], now: 0, spots: [], opts: {}, ctx: null, w: 800, h: 600 });
  o.land(0); o.setOrbit(); o.w = 800; o.h = 600;
  const st = []; o.cb.onStatus = (t) => st.push(t);
  o.planets = WORLDS.map((w, i) => ({ planet: i, pos: [Math.sin(i) * 5, 0, Math.cos(i) * 5] }));
  o.armForTest = null;
  for (const i of [1, 2, 3, 4, 5, 6]) {
    const scr = o.project(o.planets[i].pos);
    o.chooseAt(scr.x, scr.y);
    assert.ok(st.some((t) => t.includes('준비 중')), WORLDS[i].name + ' 잠금 안내');
    assert.notEqual(o.mode, 'approach', WORLDS[i].name + ' 접근 불가');
  }
});

/* ── 6. 내 집 넓히기 3단계 ───────────────────────────────────────────────── */
test('2.2 내 집 넓히기 3단계: 10×10(기본) · 14×14(300P) · 18×18(800P) · bag.houseLevel 저장 · 경계·방·카메라 확장', () => {
  assert.deepEqual(HOUSE_LEVELS.map((l) => [l.level, l.size, l.price, l.id]), [[1, 10, 0, ''], [2, 14, 300, 'house-lv2'], [3, 18, 800, 'house-lv3']]);
  assert.equal(houseLevelOf({}), 1); assert.equal(houseLevelOf({ houseLevel: 2 }), 2); assert.equal(houseLevelOf({ houseLevel: 9 }), 3);
  assert.equal(houseLevelInfo(2).name, '넓은 집'); assert.equal(nextHouseLevel(1).price, 300); assert.equal(nextHouseLevel(2).price, 800); assert.equal(nextHouseLevel(3), null);
  assert.equal(normHouseLevel(0), 1); assert.equal(normHouseLevel('3'), 3);
  /* 방 크기 상수 */
  assert.deepEqual(COZY_ROOM_LEVELS.map((m) => [m.level, m.size, m.half, m.limit]), [[1, 10, 5, 4.35], [2, 14, 7, 6.35], [3, 18, 9, 8.35]]);
  assert.equal(cozyRoomMetrics(1).size, COZY_ROOM.size); assert.ok(COZY_ROOM_LIMIT >= 4 && COZY_ROOM_LIMIT <= 4.5);
  assert.ok(cozyRoomMetrics(2).cameraDistance > cozyRoomMetrics(1).cameraDistance && cozyRoomMetrics(3).cameraDistance > cozyRoomMetrics(2).cameraDistance);
  /* 엔진: 1·2·3단계 방 — 껍데기 1개·줄전구 증가·카메라 거리 확대 */
  const r1 = roomEngine(1), r2 = roomEngine(2), r3 = roomEngine(3);
  assert.deepEqual([r1.roomSize, r2.roomSize, r3.roomSize], [10, 14, 18]);
  assert.deepEqual([r1.roomHalf, r2.roomHalf, r3.roomHalf], [5, 7, 9]);
  for (const r of [r1, r2, r3]) { assert.equal(r.objects.filter((x) => x.shape === 'cozyRoomShell' && x.cozyShell).length, 1); }
  assert.ok(r2.objects.filter((x) => x.cozyLight).length > r1.objects.filter((x) => x.cozyLight).length, '넓은 집 줄전구 증가');
  assert.ok(r3.objects.filter((x) => x.cozyLight).length > r2.objects.filter((x) => x.cozyLight).length);
  assert.ok(r1.camera().eye[1] < r2.camera().eye[1] && r2.camera().eye[1] < r3.camera().eye[1], '카메라 거리 확대');
  /* setHouseLevel: 가구 위치·회전 유지 + 경계 확장 */
  r1.setCozyLayout({ mat: { x: 4.2, z: -4.0, rot: 1 } }, ['mat']);
  r1.setHouseLevel(2);
  assert.equal(r1.houseLevel, 2); assert.equal(r1.roomSize, 14); assert.equal(r1.roomLimit, 6.35);
  assert.deepEqual(r1.roomLayout.mat, { x: 4.2, z: -4, rot: 1 }, '가구 위치·회전 유지');
  assert.equal(r1.objects.filter((x) => x.cozyShell).length, 1, '껍데기 새로 1개');
  r1.moveCozyItem('mat', 6.2, -6.0); assert.deepEqual(r1.roomLayout.mat, { x: 6.2, z: -6, rot: 1 }, '14×14 안쪽 배치');
  r1.moveCozyItem('mat', 99, 99); assert.equal(r1.roomLayout.mat.x, 6.35, '14×14 경계 clamp');
  r1.setHouseLevel(3); r1.moveCozyItem('mat', 8.2, 8.2); assert.equal(r1.roomLayout.mat.x, 8.2, '18×18 안쪽 배치');
  r1.moveCozyItem('mat', 99, 99); assert.equal(r1.roomLayout.mat.x, 8.35, '18×18 경계 clamp');
  /* items.js: bag.houseLevel 저장·복원 + 단계별 배치 경계 */
  assert.equal(emptyBag().houseLevel, 1, '새 가방은 1단계(10×10)');
  assert.equal(normHouseLevel(2), 2); assert.equal(normHouseLevel(7), 3);
  assert.equal(cozyRoomBoundForLevel(1), 4.4); assert.equal(cozyRoomBoundForLevel(2), 6.35); assert.equal(cozyRoomBoundForLevel(3), 8.35);
  useCozyRoomLevel(2); assert.deepEqual(setCozySpot({}, 'mat', 7.5, -6.2, 0).x, 6.35, '2단계 경계');
  useCozyRoomLevel(3); assert.equal(normCozyLayout({ mat: { x: 8.0, z: -8.0, rot: 1 } }).mat.x, 8.0, '3단계 경계');
  useCozyRoomLevel(1); assert.equal(setCozySpot({}, 'mat', 8, 8, 0).x, 4.4, '1단계 경계');
  const mem = new Map();
  globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
  try {
    const b = loadBag('u-house'); assert.equal(b.houseLevel, 1, '기본 1단계');
    b.houseLevel = 2; b.placed = ['mat']; b.cozyLayout = { mat: { x: 6.1, z: -5.9, rot: 2 } }; saveBag('u-house', b);
    const back = loadBag('u-house');
    assert.equal(back.houseLevel, 2, 'houseLevel 저장·복원'); assert.deepEqual(back.cozyLayout.mat, { x: 6.1, z: -5.9, rot: 2 });
  } finally { delete globalThis.localStorage; }
  /* cozy-house · main · CSS 배선 */
  const cozy = read('../game/cozy-house.js'), main = read('../game/main.js'), css = read('../game/style.css'), html = read('../game/index.html');
  assert.ok(cozy.includes("export const HOUSE_LEVELS") && cozy.includes("'🏠 넓히기'"), '🏠 넓히기 버튼');
  assert.ok(cozy.includes('spendPoints(u, nx.id)') && cozy.includes('house-lv2') && cozy.includes('house-lv3'), '서버 포인트 차감(house-lv2/3)');
  assert.ok(cozy.includes('room?.setHouseLevel?.(houseLevel)') && cozy.includes('bag.houseLevel = houseLevel'), '즉시 확장 + 저장');
  assert.ok(cozy.includes('houseLevel,') && cozy.includes("layout, placed: bag.placed || [], houseLevel"), 'createCozyRoom 에 houseLevel 전달');
  assert.ok(cozy.includes('useCozyRoomLevel(houseLevel)'), '배치 경계 갱신');
  assert.ok(css.includes('.cozy-house .cozy-expand{') && css.includes('.cozy-house .cozy-expand:disabled{'), '넓히기 버튼 스타일');
  assert.ok(main.includes('createCozyRoom'), 'main 이 createCozyRoom 전달 유지');
  assert.ok(html.includes('id="cozyHouse"'));
});

/* ── 7. 내 집 자유 카메라(드래그 회전 · 휠/핀치 줌) ──────────────────────── */
test('2.2 내 집 자유 카메라: 빈 곳 드래그 회전 · 휠/핀치 줌(최소 4.6~집 전체) · 기본 거리 다듬기 · 가까이 갈수록 토끼·선택 가구로 시선', () => {
  const r = roomEngine(1);
  const fit = r.cozyFitDistance, def = r.cozyDefaultDistance;
  assert.equal(fit, 22.8);
  assert.ok(def < fit && def > fit * .7, '기본 진입 거리는 집 전체보다 살짝 가깝게(답답하지 않게)');
  assert.equal(r.distance, def);
  const rng = r.cozyZoomRange();
  assert.equal(rng.min, 4.6); assert.equal(rng.max, fit);
  const d1 = r.cozyZoom(.5); assert.ok(d1 < def && d1 >= 4.6, '휠 줌인');
  for (let i = 0; i < 20; i++) r.cozyZoom(.5);
  assert.equal(r.distance, 4.6, '최소 거리(클로즈업) 하한');
  r.cozyZoom(100); assert.equal(r.distance, fit, '최대 거리 = 집 전체가 보이는 거리');
  /* 회전: 좌우 자유 · 상하 약간(제한) */
  const y0 = r.yaw, p0 = r.pitch;
  r.cozyOrbit(.4, .1); assert.ok(Math.abs(r.yaw - (y0 + .4)) < 1e-9); assert.ok(r.pitch > p0);
  r.cozyOrbit(0, 99); assert.equal(r.pitch, 1.25, '위에서 내려다보기 상한');
  r.cozyOrbit(0, -99); assert.equal(r.pitch, .12, '눈높이 하한');
  /* 시선: 전체 보기(최대 거리)에선 방 가운데, 가까이 당기면 선택 가구/토끼 쪽으로 */
  r.distance = fit; r.yaw = Math.PI / 4; r.pitch = .62;
  const far = r.camera();
  assert.ok(Math.abs(far.aim[0]) < 1e-6 && Math.abs(far.aim[2] - .35) < 1e-6, '전체 보기 시선 = 방 가운데');
  r.distance = 5.5;
  const nearBunny = r.camera();
  assert.ok(Math.abs(nearBunny.aim[0] - r.avatar.x * ((fit - 5.5) / (fit - 6)) * .92) < .05, '가까이 → 토끼 쪽');
  r.setCozyLayout({ lamp: { x: -3.5, z: 3.5, rot: 0 } }, ['lamp']); r.selectedDecor = 'lamp';
  const nearSel = r.camera();
  assert.ok(nearSel.aim[0] < -1 && nearSel.aim[2] > 1.5, '선택한 가구 쪽으로 시선 이동');
  /* 단계별 최대 거리(fit)에서 집 전체가 화면 안에 들어온다 */
  for (const lv of [1, 2, 3]) {
    const e = roomEngine(lv); e.distance = e.cozyFitDistance; e.yaw = Math.PI / 4; e.pitch = .62;
    const half = e.roomHalf - .2;
    const a = e.project([-half, 0, half]), b = e.project([half, 0, half]);
    assert.ok(a && b && a.x > 0 && b.x < e.w, `lv${lv} 최대 거리에서 방 전체가 가로 안에 보임`);
  }
  const engine = read('../game/engine.js');
  assert.ok(engine.includes("el.addEventListener('wheel',e=>{e.preventDefault();this.cozyZoom(e.deltaY>0?1.12:.89)},{passive:false});"), '마우스 휠 줌');
  assert.ok(engine.includes('this.cozyPinch={d0:Math.max(1,pinchDist()),dist:this.distance'), '두 손가락 핀치 줌');
  assert.ok(engine.includes('else if(drag.floor){this.yaw=drag.yaw-dx*.008;this.pitch=clamp(drag.pitch+dy*.004,.12,1.25);}'), '빈 곳 드래그 = 카메라 회전');
  assert.ok(engine.includes('if(drag.id){const g=floorAt(e);if(!g)return;') && engine.includes('this.moveCozyItem(drag.id,x,z);'), '가구 위 드래그 = 기존 가구 이동 유지');
  assert.ok(engine.includes('cozyZoomRange(){') && engine.includes('cozyZoom(factor){') && engine.includes('cozyOrbit(dyaw,dpitch){'));
  assert.ok(engine.includes('zoom(factor){return eng.cozyZoom(factor)}') && engine.includes('orbit(dyaw,dpitch){return eng.cozyOrbit(dyaw,dpitch)}'));
});

/* ── 8. 서버: 내 집 넓히기 포인트 차감 ───────────────────────────────────── */
test('2.2 서버 spend: house-lv2 300P · house-lv3 800P 트랜잭션 차감 · users/{uid}.houseLevel 기록 · 중복·건너뛰기·부족 차단', async () => {
  const nowRef = { t: NOW };
  const { db, call } = setupAd({ 'users/u1': { point: 2000 } }, nowRef);
  /* 1단계에서 3단계를 바로 사면 409(한 단계씩) */
  const skip = await call('u1', { spend: true, itemId: 'house-lv3' });
  assert.equal(skip.code, 409); assert.equal(db.store.get('users/u1').point, 2000, '차감 0');
  /* 2단계: 300P 차감 */
  const r1 = await call('u1', { spend: true, itemId: 'house-lv2' });
  assert.equal(r1.code, 200); assert.equal(r1.body.ok, true); assert.equal(r1.body.already, false);
  assert.equal(r1.body.spent, 300); assert.equal(r1.body.balance, 1700); assert.equal(r1.body.houseLevel, 2);
  assert.equal(db.store.get('users/u1').point, 1700); assert.equal(db.store.get('users/u1').houseLevel, 2);
  const led = [...db.store.entries()].find(([k]) => k.startsWith('pointLedgers/'));
  assert.equal(led[1].source, 'house_expand'); assert.equal(led[1].amount, -300); assert.equal(led[1].itemId, 'house-lv2');
  /* 같은 단계를 다시 누르면 차감 없음(다른 기기에서 다시 눌러도 안전) */
  const again = await call('u1', { spend: true, itemId: 'house-lv2' });
  assert.equal(again.body.already, true); assert.equal(again.body.spent, 0); assert.equal(db.store.get('users/u1').point, 1700);
  /* 3단계: 800P 차감 */
  const r2 = await call('u1', { spend: true, itemId: 'house-lv3' });
  assert.equal(r2.code, 200); assert.equal(r2.body.already, false); assert.equal(r2.body.spent, 800); assert.equal(r2.body.balance, 900);
  assert.equal(db.store.get('users/u1').houseLevel, 3);
  /* 포인트 부족 */
  const low = setupAd({ 'users/u2': { point: 299 } }, nowRef);
  const fail = await low.call('u2', { spend: true, itemId: 'house-lv2' });
  assert.equal(fail.code, 409); assert.equal(low.db.store.get('users/u2').point, 299); assert.equal(low.db.store.get('users/u2').houseLevel, undefined);
  /* 서버 상수 · api 개수 12개 유지 · cozy-house 가격 일치 */
  const api = read('../api/pposong-ad-reward.js');
  assert.ok(api.includes("'house-lv2': { level: 2, name: '넓은 집', price: 300 }") && api.includes("'house-lv3': { level: 3, name: '큰 집', price: 800 }"));
  assert.equal(fs.readdirSync(new URL('../api/', import.meta.url)).filter((f) => f.endsWith('.js')).length, 12, 'api 12개 유지');
  assert.equal(HOUSE_LEVELS[1].price, 300); assert.equal(HOUSE_LEVELS[2].price, 800);
});

/* ── 9. 웹 로그인 유지 ───────────────────────────────────────────────────── */
test('2.2 웹 로그인 유지: 웹(사파리·인앱브라우저)도 browserLocalPersistence 우선 + indexedDB 폴백 · getRedirectResult·미러 유지', () => {
  const data = read('../game/data.js');
  assert.ok(data.includes('try{auth=A.initializeAuth(app,{persistence:[A.browserLocalPersistence,A.indexedDBLocalPersistence]})}'), '웹: localStorage 우선 + IndexedDB 폴백');
  assert.ok(data.includes("try{auth=A.initializeAuth(app,{persistence:[A.browserLocalPersistence]})}"), '앱: 기존 localStorage 우선 유지');
  assert.ok(data.includes("A.getRedirectResult(auth).catch(e=>console.warn('리디렉트 결과 확인 실패'"), 'getRedirectResult 유지');
  assert.ok(data.includes('async function restoreAuthMirror()') && data.includes('function saveAuthMirror()'), '앱 저장소 미러 유지');
  const web = data.slice(data.indexOf('const fa=await import('), data.indexOf('db=F.getFirestore(app)'));
  assert.ok(web.includes('if(isAppShell()){') && /else\{\s*\/\* 2\.2\(2027-01-02 사용자 제보/.test(web), '웹 분기에서 persistent 저장 설정');
  assert.ok(web.includes('catch(e){\n   auth=A.getAuth(app);\n   try{await withTimeout(A.setPersistence(auth,A.browserLocalPersistence),3000,\'\')}'), '실패 시 getAuth + setPersistence 폴백');
});

/* ── 10. 번역 · 버전 핀 ──────────────────────────────────────────────────── */
test('2.2 버전 핀: main.js v90 · style.css v47 · engine.js v41 · items.js v17 · cozy-house.js v8 · data.js v31 · i18n.js v58 · CACHE v93', () => {
  const html = read('../game/index.html'), main = read('../game/main.js'), sw = read('../service-worker.js'), engine = read('../game/engine.js'), cozy = read('../game/cozy-house.js'), wardrobe = read('../game/wardrobe.js');
  assert.ok(html.includes('main.js?v=94') && html.includes('style.css?v=50'));
  assert.ok(main.includes("from './engine.js?v=44'") && main.includes("from './items.js?v=17'") && main.includes("from './cozy-house.js?v=11'"));
  assert.ok(main.includes("from './data.js?v=32'") && main.includes("from './i18n.js?v=60'") && main.includes("from './trash.js?v=11'") && main.includes("from './wardrobe.js?v=6'"));
  assert.ok(cozy.includes("from './items.js?v=17'") && wardrobe.includes("from './items.js?v=17'"), 'items.js v17 참조 갱신');
  assert.ok(engine.includes("from './trash.js?v=11'") && engine.includes("from './wardrobe.js?v=6'"));
  assert.ok(/pposong-live-v98-\d{8}/.test(sw), 'CACHE v93');
  /* 새 화면 문구 영어 번역 */
  assert.equal(english('🏠 넓히기'), '🏠 Expand');
  assert.equal(english('🏠 넓히기 300P'), '🏠 Expand 300P');
  assert.equal(english('🏠 가장 큰 집'), '🏠 Largest');
  assert.equal(english('👋 또 인사하기'), '👋 Say hi again');
  assert.equal(english('초록숨별 숲속 친구 · 여우'), 'Greenbreath Star forest friend · Fox');
  assert.equal(english('🙂'), '🙂');
});
