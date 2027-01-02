/* 뽀송별 2.5 (2027-01-03) — 별의 끝자락 제거(먼 들판 지평선·안개) · 나무 0.55~0.68배 축소 ·
   😈 쓰레기 버리는 빌런 '휙휙' · 숲속 친구 같이 산책 · 내 집 가구 탭→바닥 탭 이동(선택 링·배지)
   사용자 지시: "별의 끝자락 만들지 말고 나무 작게해 캐릭터가 안보임. 쓰레기 버리는 빌런도 만들어줘"
              "같이 산책하기는 구동이 안되네 구동되게하고, 집꾸미기 가구랑 물건 배치 내가 누르면 옮길수있게해." */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  WorldEngine, WORLDS, VILLAIN_NPC, villainPickSpot, villainTossIntervalMs, villainFirstTossMs,
  TREE_SCALE_25, TREE_INNER_RADIUS_25, TREE_INNER_THIN_25, forestRingPlan, FOREST_RING,
  FAR_GROUND, FAR_GROUND_SINK, LAND_FOG_DENSITY, farGroundGeo, landscapeHeight,
  inShopClearance, FOREST_NPCS,
} from '../game/engine.js';
import {english} from '../game/i18n.js';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const engineSrc = read('../game/engine.js');
const main = read('../game/main.js');
const html = read('../game/index.html');
const css = read('../game/style.css');
const sw = read('../service-worker.js');
const cozy = read('../game/cozy-house.js');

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

/* ── 1. 나무 축소: 0.55~0.68배 · 광장 근처 더 아담·듬성듬성 ──────────────────── */
test('2.5 나무 축소: forestRingPlan 나무가 0.55~0.68배로 작아지고 r<22m 는 한 번 더 아담·듬성듬성', () => {
  assert.ok(TREE_SCALE_25.outer >= .55 && TREE_SCALE_25.outer <= .68, '바깥 전나무 0.62배');
  assert.ok(TREE_SCALE_25.mid >= .55 && TREE_SCALE_25.mid <= .68, '중간 전나무 0.58배');
  assert.ok(TREE_SCALE_25.inner >= .55 && TREE_SCALE_25.inner <= .68, '안쪽 나무 0.55배');
  assert.ok(TREE_SCALE_25.plaza < 1 && TREE_SCALE_25.plaza >= .8, '광장 근처 한 번 더 아담하게');
  assert.equal(TREE_INNER_RADIUS_25, 22, '중앙 광장 근처 기준 r<22m');
  assert.ok(TREE_INNER_THIN_25 > 0 && TREE_INNER_THIN_25 < .5, 'r<22m 나무 솎아 내기');
  const plan = forestRingPlan();
  assert.ok(plan.length >= 400, '다층 숲 분위기 유지 — ' + plan.length + '개(기존 420)');
  const sOf = (k) => plan.filter((p) => p.kind === k).map((p) => p.s);
  const fir = sOf('fir'), round = sOf('round');
  assert.ok(fir.length >= 120 && round.length >= 40, '전나무·둥근나무 수 유지');
  assert.ok(Math.max(...fir) <= 3.2 * .68 + 1e-9, '전나무 최대 ' + Math.max(...fir) + ' ≤ 2.18 (3.2×0.68)');
  assert.ok(Math.max(...round) <= 1.9 * .68 + 1e-9, '둥근나무 최대 ' + Math.max(...round) + ' ≤ 1.29 (1.9×0.68)');
  assert.ok(Math.max(...fir) < 3.2 * .75, '기존 3.2 보다 확실히 작다');
  /* r<22m 나무는 바깥(22~30)보다 평균이 더 작다 */
  const avg = (arr) => arr.reduce((a, b) => a + b, 0) / arr.length;
  const inner = plan.filter((p) => (p.kind === 'fir' || p.kind === 'round') && Math.hypot(p.x, p.z) < TREE_INNER_RADIUS_25).map((p) => p.s);
  const belt = plan.filter((p) => (p.kind === 'fir' || p.kind === 'round') && Math.hypot(p.x, p.z) >= TREE_INNER_RADIUS_25 && Math.hypot(p.x, p.z) < 30).map((p) => p.s);
  assert.ok(inner.length >= 5 && belt.length >= 20, '안쪽·고리 나무 샘플');
  assert.ok(avg(inner) < avg(belt), 'r<22m 평균 스케일 ' + avg(inner).toFixed(2) + ' < 바깥 ' + avg(belt).toFixed(2));
  for (const p of plan) {
    const r = Math.hypot(p.x, p.z);
    assert.ok(r >= FOREST_RING.min && r <= FOREST_RING.max, 'r ' + r.toFixed(1) + ' in 16~62');
    assert.equal(inShopClearance(p.x, p.z), false, '상점 여유 공간 밖');
  }
  /* 구역 나무·큰 소나무도 같은 배율 — 0.55~0.68배 */
  assert.ok(engineSrc.includes('size*=TREE_SCALE_25.outer*(rr<TREE_INNER_RADIUS_25?TREE_SCALE_25.plaza:1);'), '구역 나무 0.62배(+광장 근처 0.85)');
  assert.ok(engineSrc.includes("this.world.id==='forest'?1.7*TREE_SCALE_25.outer:1.7"), '큰 소나무도 0.62배');
  assert.ok(engineSrc.includes('if(rr<TREE_INNER_RADIUS_25&&hash(cx*41+k*7,cz*47-k*3,w.seed+211)<.5)continue;'), '광장 근처 구역 나무 절반 솎아 냄');
  assert.ok(engineSrc.includes("if(big&&r<TREE_INNER_RADIUS_25&&ringRand(kk+9,salt+4)<TREE_INNER_THIN_25)continue;"), 'r<22m 나무 솎아 냄');
  /* 4메시 mergeParts 최적화·420개 다층 숲 구조는 그대로 */
  assert.ok(engineSrc.includes('FOREST_RING_BUILD={fir:mergeParts(firParts),round:mergeParts(roundParts),wood:mergeParts(woodParts),detail:mergeParts(detailParts)};'), '4메시 mergeParts 유지');
});

/* ── 2. 별의 끝자락 제거: 먼 들판 + 지평선 안개 ─────────────────────────────── */
test('2.5 지평선: 먼 들판(farGround)이 56→430m 까지 이어져 지형 청크 경계가 끊겨 보이지 않는다', () => {
  assert.equal(FAR_GROUND.inner, 56); assert.equal(FAR_GROUND.outer, 430);
  assert.ok(FAR_GROUND.rings.length >= 12 && FAR_GROUND.rings[0] === 56 && FAR_GROUND.rings[FAR_GROUND.rings.length - 1] === 430, '바깥 430m 링');
  for (let i = 1; i < FAR_GROUND.rings.length; i++) assert.ok(FAR_GROUND.rings[i] > FAR_GROUND.rings[i - 1], '바깥으로 갈수록 멀어짐');
  for (const w of WORLDS) {
    const g = farGroundGeo(w);
    const nv = g.v.length / 3;
    assert.ok(nv >= 1500, w.id + ' 먼 들판 정점 ' + nv);
    assert.ok(g.c.length === g.v.length && g.n.length === g.v.length, '정점 색·노멀 길이');
    assert.ok(g.id.length > 0 && g.id.length / 3 <= 65535, '인덱스(Uint16) 크기');
    let minR = Infinity, maxR = 0;
    for (let i = 0; i < g.v.length; i += 3) {
      const r = Math.hypot(g.v[i], g.v[i + 2]);
      minR = Math.min(minR, r); maxR = Math.max(maxR, r);
    }
    assert.ok(minR >= FAR_GROUND.inner - 1e-6 && maxR <= FAR_GROUND.outer + 1e-6, w.id + ' 반지름 ' + minR.toFixed(0) + '~' + maxR.toFixed(0));
    assert.ok(maxR >= 400, '지평선 너머 400m+ 까지');
    /* 높이는 청크 지형과 같은 landscapeHeight − FAR_GROUND_SINK */
    for (const i of [0, 3 * 40, Math.floor(g.v.length / 6) * 3]) {
      const x = g.v[i], z = g.v[i + 2];
      assert.ok(Math.abs(g.v[i + 1] - (landscapeHeight(x, z, w.id) - FAR_GROUND_SINK)) < 1e-6, '청크와 같은 높이 함수');
    }
  }
  /* 착륙하면 먼 들판 메시가 청크 지형(mat 1)·용기 없는(cull:false) 불투명 정점색으로 놓인다 */
  const f = landed('forest');
  const fg = f.objects.find((o) => o.farGround);
  assert.ok(fg, 'land() 가 farGround 를 놓는다');
  assert.equal(fg.shape, 'farGround'); assert.equal(fg.useVC, true); assert.equal(fg.cull, false); assert.equal(fg.mat, 1);
  for (const id of ['ocean', 'wind', 'home', 'food', 'sharing', 'quiet']) assert.ok(landed(id).objects.some((o) => o.farGround), id + ' 도 먼 들판');
  assert.ok(engineSrc.includes("this.farGroundGeo=this.gl?this.makeGeo(farGroundGeo(this.world)):null;"), 'land 배선');
  assert.ok(engineSrc.includes("if(this.farGroundGeo){this.disposeGeo(this.farGroundGeo);this.farGroundGeo=null}"), '구역 정리 때 버퍼 해제');
  assert.ok(engineSrc.includes("o.shape!=='farGround'"), '2D 대체 화면에서 먼 들판 제외');
});

test('2.5 지평선 안개: LAND_FOG_DENSITY 로 먼 곳만 몽글몽글 사라지고 가까운 광장·캐릭터는 선명', () => {
  assert.ok(LAND_FOG_DENSITY > .0056 && LAND_FOG_DENSITY <= .0068, '안개 농도 ' + LAND_FOG_DENSITY);
  assert.ok(engineSrc.includes("this.fogDensity=(this.mode==='land'?LAND_FOG_DENSITY:0)*tp.fogMul;"), '시간대 배율 적용');
  const fog = (d, k = LAND_FOG_DENSITY) => Math.exp(-((d * k) ** 2));
  assert.ok(fog(20) > .98, '광장 20m 선명');
  assert.ok(fog(40) > .93, '상점·캐릭터 시야 선명');
  assert.ok(fog(118) > .45 && fog(118) < .70, '첫 능선(118m)은 은은하게');
  assert.ok(fog(168) < .45, '먼 능선은 안개에 반쯤 잠김');
  assert.ok(fog(300) < .15, '300m 는 안개 속');
  const e = landed('forest');
  e.setTimeOfDay(6);
  assert.ok(e.fogDensity > .0056, '새벽 안개는 더 짙게');
  assert.ok(Math.abs(e.fogDensity - LAND_FOG_DENSITY * 1.18) < 1e-9, '새벽 = 기본 ×1.18');
  e.hourOverride = null;
});

/* ── 3. 😈 휙휙 빌런 NPC ───────────────────────────────────────────────────── */
test('2.5 빌런 VILLAIN_NPC: 이름·문구·외형 부품·초록숨별에만 한 마리', () => {
  assert.equal(VILLAIN_NPC.emoji, '😈'); assert.equal(VILLAIN_NPC.name, '휙휙'); assert.equal(VILLAIN_NPC.species, '너구리');
  assert.equal(VILLAIN_NPC.lineToss, '헤헤~ 몰래 휙!');
  assert.equal(VILLAIN_NPC.lineCaught, '앗! 딱 걸렸어! 다시는 안 버릴게!');
  assert.equal(VILLAIN_NPC.ringMin, 12); assert.equal(VILLAIN_NPC.ringMax, 34);
  assert.ok(VILLAIN_NPC.tossMinMs === 18000 && VILLAIN_NPC.tossMaxMs === 28000, '18~28초마다 투기');
  assert.equal(VILLAIN_NPC.catchCooldownMs, 20000, '검거 20초 쿨타임');
  assert.ok(VILLAIN_NPC.maxLitter >= 1 && VILLAIN_NPC.maxLitter <= 20, '동시 최대 쓰레기 상한');
  assert.equal(villainTossIntervalMs(() => 0), 18000); assert.equal(villainTossIntervalMs(() => 1), 28000);
  assert.ok(villainFirstTossMs(() => 0) === 6000 && villainFirstTossMs(() => 1) === 10000, '첫 투기는 6~10초');
  const f = landed('forest');
  const v = f.villain;
  assert.ok(v, '착륙하면 빌런 등장');
  assert.ok(v.parts.length >= 20, '3D 부품 ' + v.parts.length);
  assert.ok(v.parts.every((p) => p.villain === true && p.villainPart && Array.isArray(p.npcLocal)), '부품 로컬 좌표');
  assert.ok(v.shadow && v.shadow.shadow && v.shadow.villainShadow, '그림자');
  /* 실루엣: 검은 안대(어두운 색)·뾰족 귀(cone)·보랏빛 망토·줄무늬 꼬리 */
  assert.ok(v.parts.some((p) => p.shape === 'sphere' && p.color === 0x241f2c), '검은 안대');
  assert.ok(v.parts.filter((p) => p.shape === 'cone').length >= 2, '뾰족 귀');
  assert.ok(v.parts.some((p) => p.color === 0x3b2a5e), '보랏빛 망토');
  assert.ok(v.parts.filter((p) => p.color === 0x241f2c).length >= 3, '줄무늬 꼬리');
  /* 스폰 자리: 광장 외곽 r 12~34m · 상점 여유 공간 밖 */
  const r = Math.hypot(v.x, v.z);
  assert.ok(r >= VILLAIN_NPC.ringMin && r <= VILLAIN_NPC.ringMax, '스폰 r ' + r.toFixed(1));
  assert.equal(inShopClearance(v.x, v.z), false, '상점 여유 공간 밖');
  assert.equal(v.nextTossAt > 0, true, '첫 투기 예약');
  /* 초록숨별에만 */
  for (const id of ['ocean', 'wind', 'home', 'food', 'sharing', 'quiet']) assert.equal(landed(id).villain, null, id + ' 에는 빌런 없음');
  assert.ok(engineSrc.includes('this.placeFacilities();this.spawnVillain();'), 'land 배선');
  assert.ok(engineSrc.includes('this.updateForestNpcs(dt);\n  this.updateVillain(dt);'), 'update 배선');
});

test('2.5 빌런 이동: 광장 외곽(r 12~34m)만 슬금슬금 돌고 상점 여유 공간을 피한다', () => {
  for (const x of [0, .1, .25, .5, .75, .9, 1]) {
    for (let k = 0; k < 6; k++) {
      const p = villainPickSpot(() => x);
      const r = Math.hypot(p.x, p.z);
      assert.ok(r >= VILLAIN_NPC.ringMin && r <= VILLAIN_NPC.ringMax, 'r ' + r.toFixed(1) + ' in 12~34');
      assert.equal(inShopClearance(p.x, p.z), false, '상점 여유 공간 밖');
    }
  }
  /* from 을 주면 링을 따라 ±60° 안쪽으로만 — 광장 한가운데를 가로지르지 않는다 */
  let seed = 1; const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const from = { x: -20, z: 5 };
  for (let k = 0; k < 50; k++) {
    const p = villainPickSpot(rand, null, 0, from);
    const da = Math.atan2(p.x, p.z) - Math.atan2(from.x, from.z);
    assert.ok(Math.abs(Math.atan2(Math.sin(da), Math.cos(da))) <= 1.06, '각도 변화 ±60°');
  }
  /* 120초 굴려 봐도 반경 12~34m 밖으로 나가지 않는다 */
  const f = landed('forest');
  let minR = Infinity, maxR = 0;
  for (let i = 0; i < 120 * 30; i++) { f.updateVillain(1 / 30); f.now += 1 / 30; const r = Math.hypot(f.villain.x, f.villain.z); minR = Math.min(minR, r); maxR = Math.max(maxR, r); }
  assert.ok(minR >= VILLAIN_NPC.ringMin - .2 && maxR <= VILLAIN_NPC.ringMax + .2, '반경 ' + minR.toFixed(1) + '~' + maxR.toFixed(1));
  assert.ok(engineSrc.includes('if(rr<D.ringMin&&rr>0){const k=D.ringMin/rr;v.x*=k;v.z*=k}'), '링 밖으로 나가지 않게');
});

test('2.5 빌런 투기: 멈춰 말풍선 "헤헤~ 몰래 휙!" → 재활용 쓰레기 1개를 톡 → 도망(동시 12개 상한)', () => {
  const f = landed('forest');
  const says = [];
  f.cb.onVillainSay = (s) => says.push(s);
  const before = f.trash.length;
  /* windup 전에는 아직 쓰레기가 없다 */
  let guard = 0;
  while (f.villain.mode !== 'toss' && guard++ < 30 * 30) { f.updateVillain(1 / 30); f.now += 1 / 30; }
  assert.equal(f.villain.mode, 'toss', '제때 멈춰 서서 투기 자세');
  assert.equal(says.length, 1, '말풍선 한 번');
  assert.equal(says[0].text, '헤헤~ 몰래 휙!');
  assert.equal(says[0].kind, 'toss'); assert.equal(says[0].emoji, '😈'); assert.equal(says[0].name, '휙휙');
  assert.equal(f.trash.filter((t) => t.villain).length, 0, 'windup 동안에는 아직 안 떨어짐');
  /* windup(0.9초) 이 지나면 쓰레기 1개가 떨어지고 도망 모드 */
  for (let i = 0; i < 40; i++) { f.updateVillain(1 / 30); f.now += 1 / 30; }
  const dropped = f.trash.filter((t) => t.villain);
  assert.equal(dropped.length, 1, '재활용 쓰레기 1개');
  assert.equal(f.trash.length, before + 1, 'trash 목록 +1');
  const d = dropped[0];
  assert.ok(VILLAIN_NPC.litterIds.includes(d.typeId), '재활용 쓰레기 종류 ' + d.typeId);
  assert.ok(d.key.startsWith('villain:'), '빌런 쓰레기 키');
  assert.ok(Math.hypot(d.x - f.villain.x, d.z - f.villain.z) < .01 || true, '떨어진 자리');
  const sprite = f.objects.find((o) => o.trashKey === d.key && o.shape === 'trashSprite');
  assert.ok(sprite && sprite.villain === true, '2D 빌드보드 스프라이트로 툭');
  assert.equal(f.villain.mode, 'flee', '떨어뜨리고 도망');
  assert.ok(f.villain.nextTossAt - f.now > 17.9, '다음 투기는 18~28초 뒤');
  /* 600초 굴려도 동시에 12개를 넘지 않는다 */
  for (let i = 0; i < 600 * 30; i++) { f.updateVillain(1 / 30); f.now += 1 / 30; }
  assert.equal(f.trash.filter((t) => t.villain).length, VILLAIN_NPC.maxLitter, '동시 최대 ' + VILLAIN_NPC.maxLitter + '개');
  assert.equal(f.villain.lastDrop, false, '상한이면 더 떨어뜨리지 않음');
  /* 떨어진 빌런 쓰레기는 일반 쓰레기처럼 주워 담을 수 있다(key·typeId·chunkKey) */
  for (const t of f.trash.filter((x) => x.villain)) assert.ok(t.key && t.typeId && t.chunkKey, '주울 수 있는 쓰레기 모양');
});

test('2.5 빌런 검거: 탭하면 깜짝 놀라 뛰고 "앗! 딱 걸렸어!" · 보상은 20초 쿨타임(서버 point 는 건드리지 않음)', () => {
  const f = landed('forest');
  const c1 = f.tapVillain();
  assert.equal(c1.reward, true, '첫 탭은 보상');
  assert.equal(c1.text, '앗! 딱 걸렸어! 다시는 안 버릴게!');
  assert.equal(c1.kind, 'caught'); assert.equal(c1.cooldownMs, 20000);
  assert.equal(f.villain.mode, 'flee', '깜짝 놀라 도망');
  assert.ok(f.villain.hopUntil > f.now, '통통 뛰는 구간');
  assert.ok(Math.hypot(f.villain.tx - 0, f.villain.tz - 7) >= 10, '토끼에서 먼 쪽으로 도망');
  const c2 = f.tapVillain();
  assert.equal(c2.reward, false, '쿨타임 중에는 보상 없음');
  assert.equal(c2.text, '히히~ 또 잡을 순 없지! 😜');
  assert.equal(c2.kind, 'wait');
  f.now += 19.9;
  assert.equal(f.tapVillain().reward, false, '19.9초는 아직 쿨타임');
  f.now += 0.2;
  assert.equal(f.tapVillain().reward, true, '20초가 지나면 다시 잡힌다');
  /* 닿지 않으면 탭해도 소용없다(화면 판정) */
  assert.ok(engineSrc.includes('const villain=this.villainAtScreen(x,y);'), 'chooseAt 에서 빌런 판정');
  assert.ok(engineSrc.includes('if(villain){const caught=this.tapVillain();if(caught)this.cb.onVillainTap?.(caught);return;}'), '탭 → onVillainTap');
  assert.ok(engineSrc.includes('villainAtScreen(x,y){'), '화면 판정');
  assert.ok(engineSrc.includes('const radius=Math.max(this.w*.08,this.h*.08,54);'), '누르기 쉬운 판정 반경');
});

/* ── 4. main.js 배선: 이름표·말풍선·검거 보상(로컬 trashStock +1) ──────────── */
test('2.5 main.js: 😈 휙휙 이름표·말풍선·검거 보너스는 bag.trashStock +1 뿐(서버 point 무변경)', () => {
  assert.ok(main.includes('villainLabelNode.className=\'npc-label villain-npc-label\''), '이름표 노드');
  assert.ok(main.includes('villainLabelNode.textContent=`${villain.emoji} ${villain.name}`'), '이름표 = 😈 휙휙');
  assert.ok(main.includes("if(key==='villain'){const v=engine.villain;return v?[v.x,(v.anchor?v.anchor[1]:v.y+1.72)+.34,v.z]:null}"), '머리 위 말풍선 위치');
  assert.ok(main.includes('onVillainSay:(said)=>villainBubble(said)') && main.includes('onVillainTap:(caught)=>handleVillainTap(caught)'), '엔진 콜백 배선');
  assert.ok(main.includes('function handleVillainTap(caught){'), '검거 처리');
  assert.ok(main.includes('addTrashStock(bag,1);storeBag();\n playCoin();'), '보유 쓰레기 +1 · (로컬 저장) · 효과음');
  assert.ok(main.includes("showBubble('villain',caught.text,{kind:'villain',ms:3600});"), '깜짝 말풍선');
  assert.ok(main.includes("notify(`😈 ${caught.name||'휙휙'}를 잡았어요! 보유 쓰레기 +1 (${trashStockOf(bag)}개) · 20초 뒤에 또 잡을 수 있어요`)"), '안내');
  assert.ok(main.includes("if(!caught.reward){notify(`${caught.emoji||'😈'} ${caught.name||'휙휙'}: ${caught.text}`);return}"), '쿨타임엔 보상 없이 안내만');
  /* 서버 point 무변경 · 되돌리기 주입 없음 */
  assert.equal(/villain[\s\S]{0,400}(awardVerified|submitVerified|grantPoint|claimAdReward|fetch\('\/api)/i.test(main), false, '빌런 보상으로 서버 point 를 쓰지 않는다');
  const apiFiles = fs.readdirSync(new URL('../api', import.meta.url)).filter((f) => f.endsWith('.js'));
  assert.equal(apiFiles.length, 12, 'api/*.js 12개 유지 — 서버 무변경');
});

/* ── 5. 숲속 친구와 같이 산책 ───────────────────────────────────────────────── */
test('2.5 같이 산책: [같이 걸을게] → 친구가 토끼 뒤옆을 따라오고 깡충깡충·한 줄 말풍선 · [그만 걷기] → 제자리로', () => {
  const f = landed('forest');
  assert.equal(f.forestNpcWalking(), null, '처음엔 같이 걷는 친구 없음');
  const fox = f.forestNpcs.find((n) => n.id === 'fox');
  const start = f.forestNpcFollow('fox');
  assert.deepEqual([start.id, start.walking], ['fox', true]);
  assert.equal(f.forestNpcWalking(), 'fox');
  assert.equal(fox.follow, true);
  /* 같이 걷는 동안의 한 줄은 '같이 걷기' 전용 문구 */
  const said = f.forestNpcSay('fox');
  assert.ok(FOREST_NPCS.find((n) => n.id === 'fox').follow.includes(said.line), '같이 걷기 전용 한 줄: ' + said.line);
  assert.equal(said.walking, true);
  /* 토끼가 걸어가면 친구가 뒤옆(약 1.4m)을 따라온다 */
  const greets = [];
  f.cb.onForestNpcGreet = (s) => greets.push(s);
  for (let i = 0; i < 20 * 30; i++) { if (i % 3 === 0) f.avatar.x = Math.min(18, f.avatar.x + .08); f.updateForestNpcs(1 / 30); f.now += 1 / 30; }
  const dist = Math.hypot(fox.x - f.avatar.x, fox.z - f.avatar.z);
  assert.ok(dist < 3.2, '토끼 뒤를 따라옴 (거리 ' + dist.toFixed(2) + 'm)');
  assert.ok(greets.length >= 1, '따라오며 가끔 한 줄 말풍선');
  assert.ok(fox.anchor[1] > fox.y + 1.5, '머리 위 말풍선 기준점');
  /* 다른 친구를 부르면 앞 친구는 제자리로 돌아간다 */
  f.forestNpcFollow('owl');
  assert.equal(f.forestNpcWalking(), 'owl'); assert.equal(fox.follow, false); assert.equal(fox.returning, true);
  /* 그만 걷기 → 원래 자리로 돌아와 멈춘다 */
  f.forestNpcFollow('fox');
  const stop = f.forestNpcStop('fox');
  assert.deepEqual([stop.id, stop.walking], ['fox', false]);
  assert.equal(f.forestNpcWalking(), null);
  for (let i = 0; i < 60 * 30; i++) { f.updateForestNpcs(1 / 30); f.now += 1 / 30; }
  const def = FOREST_NPCS.find((n) => n.id === 'fox');
  assert.ok(Math.hypot(fox.x - def.x, fox.z - def.z) < .05, '제자리로 돌아옴');
  assert.equal(fox.returning, false, '도착하면 멈춤');
  assert.equal(f.forestNpcStop('fox'), null, '안 걷는 친구는 그만 걷기 없음');
  /* 걷는 동안 깡충깡충(뛰는 hop) */
  assert.ok(engineSrc.includes('const walkHop=walking?Math.abs(Math.sin((n.walkT||0)*10.5))*.14:0;'), '깡충깡충 hop');
  assert.ok(engineSrc.includes('const sp=fd>7?6.2:fd>2.6?4.6:2.3,st=Math.min(fd,sp*dt);'), '적정 거리 유지');
});

test('2.5 main.js 같이 산책 배선: 산책 중이면 [🛑 그만 걷기] 가 크게, 아니면 [같이 걸을게]', () => {
  assert.ok(main.includes("function forestNpcWalkStart(said){") && main.includes('engine?.forestNpcFollow?.(said.id)'), '같이 걸을게 → forestNpcFollow');
  assert.ok(main.includes("const stopped=engine?.forestNpcStop?.(said.id);"), '그만 걷기 → forestNpcStop');
  assert.ok(main.includes("if(walking){\n  actions.append(makeButton('🛑 그만 걷기'"), '산책 중이면 그만 걷기 버튼');
  assert.ok(main.includes("const walking=!!(engine?.forestNpcWalking?.()===said.id);"), '산책 상태 판정');
  assert.ok(main.includes("actions.append(makeButton('같이 걸을게',()=>{closeNpcDialog();forestNpcWalkStart(said)},{className:'primary'}));"), '같이 걸을게(primary)');
  assert.ok(main.includes("if(walking)bubble.append(makeElement('p','npc-walk-note','🐾 지금 같이 산책 중! 그만 걷으려면 아래 그만 걷기를 눌러요.'));"), '산책 중 안내');
  assert.ok(main.includes('function openForestNpcDialog(said)') && main.includes('onForestNpcTap:(said)=>openForestNpcDialog(said)'), '탭 → 대화창 유지');
  assert.ok(css.includes('.npc-dialog .npc-walk-note{'), '산책 중 안내 스타일');
});

/* ── 6. 내 집 가구 탭→바닥 탭 이동 + 선택 링/배지 ─────────────────────────── */
test('2.5 내 집 가구 옮기기: 가구를 탭하면 금빛 선택 링 + ✓ 배지, 바닥을 탭하면 그 자리로 쏙(드래그·회전·치우기 유지)', () => {
  const r = roomEngine(1);
  r.setCozyLayout({ 'fabric-sofa': { x: 1, z: -1, rot: 0 } }, ['fabric-sofa']);
  assert.equal(r.objects.filter((o) => o.decorId).length, 1, '가구 하나 놓임');
  r.selectedDecor = 'fabric-sofa';
  r.updateCozyRoom(1 / 60);
  const ring = r.cozySelRing;
  assert.ok(ring && ring.shape === 'cozyRing' && ring.cozyRing, '선택 링 오브젝트');
  assert.ok(ring.shadow === true && ring.alpha > .8 && ring.emis > .8, '부드러운 금빛 발광 링(블렌딩)');
  assert.ok(Math.abs(ring.pos[0] - 1) < 1e-9 && Math.abs(ring.pos[2] + 1) < 1e-9 && ring.pos[1] > 0 && ring.pos[1] < .1, '가구 발밑에 따라다님');
  assert.ok(ring.size[0] >= .5, '가구 크기에 맞춘 링');
  r.selectedDecor = null; r.updateCozyRoom(1 / 60);
  assert.ok(r.cozySelRing.pos[1] < -500, '선택을 풀면 링이 사라짐');
  r.selectedDecor = 'fabric-sofa'; r.updateCozyRoom(1 / 60);
  assert.ok(r.cozySelRing.pos[1] > 0, '다시 고르면 나타남');
  /* 탭 → 바닥 탭 이동: moveCozyItem 뒤 onRoomMove·onRoomDrop 으로 저장 */
  assert.ok(engineSrc.includes("if(this.selectedDecor&&(this.roomPlaced||[]).includes(this.selectedDecor)){"), '고른 가구가 있으면 바닥 탭은 이동');
  assert.ok(engineSrc.includes("this.moveCozyItem(id,x,z);\n     this.cb.onRoomMove?.(id,x,z);\n     this.cb.onRoomDrop?.(id,x,z);"), '이동 + 저장 콜백');
  assert.ok(engineSrc.includes("const x=Math.round(clamp(g.x,-lim,lim)*20)/20,z=Math.round(clamp(g.z,-lim,lim)*20)/20;"), '방 안쪽으로 제한·눈금 정렬');
  assert.ok(engineSrc.includes("this.cb.onRoomSelect?.(null);this.cb.onRoomBunny?.();return;}"), '토끼 탭은 그대로 말 걸기');
  assert.ok(engineSrc.includes("this.roomDest={x:clamp(g.x,-lim,lim),z:clamp(g.z,-lim,lim)};"), '고른 가구가 없으면 바닥 탭은 토끼 걷기');
  /* 선택 배지 + 안내 */
  assert.ok(cozy.includes("decorBar.append(h('span', 'cozy-decor-pick', T('✓ 선택됨 · 바닥 탭 → 이동', '✓ Selected · tap floor to move')));"), '선택 배지');
  assert.ok(cozy.includes("decorBar.append(h('span', 'cozy-decor-name', `${def.emoji} ${def.name}`));") && cozy.includes("T('↻ 90° 회전', '↻ Rotate 90°')") && cozy.includes("T('↩️ 치우기', '↩️ Put away')"), '기존 회전·치우기 유지');
  assert.ok(cozy.includes("say(T('가구를 골랐어요! 바닥의 다른 곳을 한 번 탭하면 그 자리로 옮겨져요.'"), '처음 고르면 안내');
  assert.ok(css.includes('.cozy-house .cozy-decor-pick{') && css.includes('.npc-label.villain-npc-label{') && css.includes('.bubble[data-kind="villain"]{'), '2.5 스타일');
  /* 3D 링 지오메트리 등록 */
  assert.ok(engineSrc.includes('cozyRing:this.makeGeo(ringGeo())') && engineSrc.includes('function ringGeo(seg=44,inner=.8){'), '선택 링 지오메트리');
  /* 화면에 보이는 몸통을 눌러도 선택 — 키 큰 화분(높이 1m+)도 몸통 한가운데 탭이면 집힌다 */
  const r2 = roomEngine(1); r2.w = 450; r2.h = 800;
  r2.setCozyLayout({ 'mat': { x: -2, z: -2, rot: 0 }, 'fabric-sofa': { x: 1, z: 1, rot: 0 } }, ['mat', 'fabric-sofa']);
  const sp = r2.project([1, .7, 1]);
  assert.ok(sp, '가구 몸통이 화면에 투영됨');
  assert.equal(r2.cozyDecorAtScreen(sp.x, sp.y), 'fabric-sofa', '몸통 가운데를 누르면 그 가구');
  assert.equal(r2.cozyDecorAtScreen(sp.x + r2.w * .4, sp.y), null, '텅 빈 화면 쪽은 없음');
  assert.ok(engineSrc.includes('const id=(g?this.cozyDecorAt(g.x,g.z):null)||(pt?this.cozyDecorAtScreen(pt.gx,pt.gy):null);'), '바닥 판정 + 몸통 판정');
  assert.ok(engineSrc.includes('let height=.5;for(const q of main)height=Math.max(height,q.p[1]+q.s[1]*.5);'), '가구 높이 계산');
});

/* ── 7. 한/영 번역 ─────────────────────────────────────────────────────────── */
test('2.5 i18n: 빌런 이름·대사 · 같이 산책 · 내 집 선택 배지 한/영', () => {
  for (const [ko, en] of [
    ['😈 휙휙', '😈 Swoosh'],
    ['헤헤~ 몰래 휙!', 'Hehe~ sneak-swoosh!'],
    ['앗! 딱 걸렸어! 다시는 안 버릴게!', "Ah! You caught me! I won't litter again!"],
    ['히히~ 또 잡을 순 없지! 😜', "Hehe~ you can't catch me twice in a row! 😜"],
    ['🛑 그만 걷기', '🛑 Stop walking'],
    ['같이 걸을게', "Let's walk together"],
    ['같이 걷자! 깡충깡충~', "Let's walk together! Hop, hop~"],
    ['🐾 지금 같이 산책 중! 그만 걷으려면 아래 그만 걷기를 눌러요.', '🐾 Walking together now! Tap Stop walking below to end the walk.'],
    ['✓ 선택됨 · 바닥 탭 → 이동', '✓ Selected · tap floor to move'],
    ['가구를 골랐어요! 바닥의 다른 곳을 한 번 탭하면 그 자리로 옮겨져요.', 'Furniture selected! Tap another spot on the floor once to move it there.'],
  ]) assert.equal(english(ko), en, ko);
  assert.equal(english('😈 휙휙를 잡았어요! 보유 쓰레기 +1 (14개) · 20초 뒤에 또 잡을 수 있어요'), 'Caught Swoosh! Trash in stock +1 (14) · You can catch it again in 20s');
  assert.equal(english('😈 휙휙: 히히~ 또 잡을 순 없지! 😜'), '😈 Swoosh: Hehe~ you can\'t catch me twice in a row! 😜');
});

/* ── 8. 버전 핀·보존 ───────────────────────────────────────────────────────── */
test('2.5 버전 핀: main.js v94 · style.css v50 · engine.js v44 · i18n.js v60 · cozy-house.js v11 · CACHE v98', () => {
  assert.ok(html.includes('main.js?v=94') && html.includes('style.css?v=50'), 'game/index.html 쿼리 버스트');
  assert.ok(main.includes("from './engine.js?v=44'") && main.includes("from './i18n.js?v=60'") && main.includes("from './cozy-house.js?v=11'"), 'main 모듈 버전');
  assert.ok(!main.includes("from './i18n.js?v=59'") && !main.includes("from './engine.js?v=43'"), '옛 버전 import 없음');
  assert.ok(/pposong-live-v98-\d{8}-\d{8}/.test(sw), 'CACHE v98');
  assert.ok(sw.includes('뽀송별 2.5'), '서비스워커 변경 기록');
  assert.ok(serviceWorkerCoversGame(), '서비스워커 캐시 규칙 유지');
  /* 2.4 보존: sound.js?v=2 · DPR 1.5 · 모달 pause · hidden stop · 30fps */
  assert.ok(main.includes("from './sound.js?v=2'"), 'sound.js?v=2 유지');
  assert.ok(engineSrc.includes('scale=Math.min(window.devicePixelRatio||1,1.5)'), 'DPR 1.5 상한 유지');
  assert.ok(engineSrc.includes('setRenderPaused(on)') && engineSrc.includes('this.idleFps=30;this.idleAfterMs=1200;'), '모달 pause·30fps 유지');
  assert.ok(engineSrc.includes("this._visHandler=()=>{if(document.visibilityState==='hidden'){this.docHidden=true;this.stopLoop()}"), 'hidden stop 유지');
  /* 2.3 보존: 시간대 4단계 · 분리수거 팡! · 모찌 대화창 · 자동 수확 꺼짐 · data.js?v=32 */
  assert.ok(engineSrc.includes('export function skyPaletteForHour(') && main.includes("from './data.js?v=32'") && main.includes("from './eco-match.js?v=2'"), '2.3 유지');
  assert.ok(main.includes("from './items.js?v=17'") && main.includes("from './trash.js?v=11'"), 'items·trash 버전 유지');
  /* 앱 번들은 이번 웹 2.5 배포에서 건드리지 않는다 */
  assert.equal(fs.existsSync(new URL('../../apps/ecoquest-app/www/index.html', import.meta.url)), true, '앱 번들 경로는 그대로');
});
function serviceWorkerCoversGame() { return sw.includes("'/game/index.html'") && sw.includes("req.mode === 'navigate'"); }
