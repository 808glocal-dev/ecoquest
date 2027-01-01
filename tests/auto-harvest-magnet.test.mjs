/* 뽀송별 1.2.0 — 자동 수확 자석 흡입 + 수거 피드백 점검 (2027-01-01 · feat/team-steps-120)
   사용자 지적: "자동수확하면 쓰레기들이 자석처럼 들러붙어야지 가방에 넣어야지! 광고만 보면 뭐해"
   - 켜짐(engine.setAutoHarvest(true))일 때만 반경 안 쓰레기가 가속하며 휘어 들어오고(곡선·크기 축소),
     도착하면 바로 pickTrash → main.js 가 '+1' 배지·수거 칸 팝·가방 도크 톡을 띄운다.
   - 꺼짐이면 흡입 없음(끌려오던 쓰레기는 제자리로), 광고 호출 0회. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { TRASH_MAGNET, magnetDuration, magnetPoint } from '../game/trash.js';
import { WorldEngine } from '../game/engine.js';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const main = read('../game/main.js');
const engineSrc = read('../game/engine.js');

test('자석 흡입 수치: 반경 7.5 · 도착 시간 0.34~0.72초 · 크기 1→0.16', () => {
  assert.equal(TRASH_MAGNET.radius, 7.5);
  assert.equal(TRASH_MAGNET.minDur, 0.34);
  assert.equal(TRASH_MAGNET.maxDur, 0.72);
  assert.equal(TRASH_MAGNET.minScale, 0.16);
  assert.equal(magnetDuration(0), 0.34);
  assert.equal(Number(magnetDuration(4).toFixed(3)), 0.52);
  assert.equal(Number(magnetDuration(7.5).toFixed(4)), 0.6775);
  assert.equal(magnetDuration(500), 0.72, '아무리 멀어도 0.72초 안에 도착');
});

test('흡입 곡선: 출발=제자리, 도착=가방, 가속(p²)하며 휘고 작아진다', () => {
  const from = [8, 0, 0], to = [0, 0.95, 0];
  const p0 = magnetPoint(from, to, 0, 1);
  assert.deepEqual([p0.x, p0.y, p0.z], from);
  assert.equal(p0.scale, 1);
  const p1 = magnetPoint(from, to, 1, 1);
  assert.equal(p1.x, to[0]);
  assert.ok(Math.abs(p1.y - to[1]) < 1e-9, '도착 높이는 가방 높이');
  assert.ok(Math.abs(p1.z - to[2]) < 1e-9, '도착 지점은 가방 자리');
  assert.ok(Math.abs(p1.scale - TRASH_MAGNET.minScale) < 1e-9, '도착 크기는 최소 크기 비율');

  const total = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const mid = magnetPoint(from, to, 0.5, 1);
  const moved = Math.hypot(mid.x - from[0], mid.y - from[1], mid.z - from[2]);
  assert.ok(moved < total * 0.45, `중간(0.5)에서 절반보다 덜 와야 가속 흡입 (${(moved / total).toFixed(2)})`);
  /* 직선에서 옆으로 휘는 호(곡선) — z 가 0 이 아니다 */
  assert.ok(Math.abs(mid.z) > 0.1, '직선이 아니라 호를 그려 들어온다');
  /* p 가 커질수록 크기는 줄어든다 */
  const scales = [0, 0.25, 0.5, 0.75, 1].map(p => magnetPoint(from, to, p, 1).scale);
  for (let i = 1; i < scales.length; i++) assert.ok(scales[i] < scales[i - 1], '크기 단조 감소');
  /* 떠오르는 호 — 중간 높이가 직선 보간보다 위 */
  assert.ok(mid.y > to[1] * 0.5 + 0.1, '끌려오며 살짝 떠오른다');
  /* side 를 뒤집으면 반대쪽으로 휜다 */
  const other = magnetPoint(from, to, 0.5, -1);
  assert.ok(Math.abs(other.z + mid.z) < 1e-9, 'side=-1 은 반대편 호');
});

/* 엔진의 자석 흡입 메서드를 가짜 this 로 실행해 실제 상태 전환을 본다(WebGL 불필요). */
function fakeEngine() {
  const picked = [];
  const fake = {
    autoHarvest: false, adPaused: false, magnetBurstUntil: 0, suction: new Map(), now: 0, fx: [],
    avatar: { x: 0, z: 0 },
    trash: [{ key: 't:a', typeId: 'cola_can', x: 6, z: 0, chunkKey: '0,0' }],
    objects: [
      { trashKey: 't:a', pos: [6, 0.24 * 1.25, 0], size: [0.135 * 1.25, 0.46 * 1.25, 0.135 * 1.25] },
      { trashKey: 't:a', pos: [6, 0.485 * 1.25, 0], size: [0.14 * 1.25, 0.05 * 1.25, 0.14 * 1.25] },
      { trashKey: 'other', pos: [9, 0, 9], size: [1, 1, 1] },
    ],
    ground: () => 0,
    addFx(...a) { this.fx.push(a); return { a }; },
    pickTrash(key) {
      picked.push(key);
      const item = this.trash.find(t => t.key === key);
      this.suction.delete(key);
      this.trash = this.trash.filter(t => t.key !== key);
      this.objects = this.objects.filter(o => o.trashKey !== key);
      return item;
    },
  };
  for (const name of ['setAutoHarvest', 'setAdPaused', 'startMagnetBurst', 'cancelSuction', 'beginSuction', 'updateSuction', 'spawnPickBurst']) {
    fake[name] = WorldEngine.prototype[name];
  }
  return { fake, picked };
}

test('엔진 상태 전환: ON 이면 흡입 시작 → 가속·축소 → 도착하면 그 자리에서 수거 + 반짝 링', () => {
  const { fake, picked } = fakeEngine();
  const item = fake.trash[0];
  const startPos = [...fake.objects[0].pos], startSize = [...fake.objects[0].size];

  fake.setAutoHarvest(true);
  assert.equal(fake.autoHarvest, true);
  assert.equal(fake.beginSuction(item), true, '반경 안 쓰레기 흡입 시작(거리 6 ≤ 7.5)');
  assert.equal(item.sucking, true);
  const s = fake.suction.get('t:a');
  assert.equal(s.dur, magnetDuration(6));
  assert.equal(fake.objects.filter(o => o.trashKey === 't:a').length, 2, '쓰레기 조각 전부가 함께 끌려온다');

  /* 1프레임(0.05초): 제자리에서 조금 움직이고 살짝 작아진다 */
  fake.updateSuction(0.05);
  const after1 = [...fake.objects[0].pos], size1 = [...fake.objects[0].size];
  assert.ok(after1[0] < startPos[0], '가방(0,0) 쪽으로 움직인다');
  assert.ok(size1[0] < startSize[0], '끌려오며 작아진다');
  assert.equal(picked.length, 0, '아직 도착 전');

  /* 여러 프레임 뒤 도착 → 수거 1회 + 반짝 파티클(ring + rise 6개) + 흡입 목록 정리 */
  let guard = 0;
  while (fake.suction.size && guard++ < 100) fake.updateSuction(0.05);
  assert.deepEqual(picked, ['t:a'], '도착한 그 자리에서 바로 수거');
  assert.equal(fake.trash.length, 0);
  assert.equal(fake.objects.some(o => o.trashKey === 't:a'), false, '화면에서 사라졌다');
  const fxKinds = fake.fx.map(f => f[5] && f[5].fxKind);
  assert.ok(fxKinds.includes('ring'), '도착 반짝 링');
  assert.ok(fxKinds.filter(k => k === 'rise').length >= 4, '도착 반짝 파티클');
  assert.equal(fake.objects.find(o => o.trashKey === 'other').pos[0], 9, '다른 쓰레기는 그대로');
});

test('엔진: 끄면 끌려오던 쓰레기는 제자리·원래 크기로 돌아가고 수거되지 않는다', () => {
  const { fake, picked } = fakeEngine();
  const item = fake.trash[0];
  const startPos = [...fake.objects[0].pos], startSize = [...fake.objects[0].size];
  fake.setAutoHarvest(true);
  fake.beginSuction(item);
  for (let i = 0; i < 4; i++) fake.updateSuction(0.05);
  assert.notDeepEqual(fake.objects[0].pos, startPos, '끌려오는 중이었음');

  fake.setAutoHarvest(false);
  assert.equal(fake.autoHarvest, false);
  assert.equal(fake.suction.size, 0);
  assert.equal(item.sucking, false);
  assert.deepEqual(fake.objects[0].pos, startPos, '제자리로 복귀');
  assert.deepEqual(fake.objects[0].size, startSize, '원래 크기로 복귀');
  assert.equal(picked.length, 0, '끈 뒤에는 수거되지 않는다');

  /* 꺼짐 상태에서 updateSuction 을 불러도 아무 일도 없다 */
  fake.updateSuction(0.05);
  assert.deepEqual(fake.objects[0].pos, startPos);
});

test('엔진·화면 배선: 자동 수확 켜짐일 때만 흡입 · 도착 즉시 +1/팝/가방 톡 피드백 · OFF 는 광고 0회', () => {
  assert(engineSrc.includes("from './trash.js?v=4'"), 'engine.js 가 trash.js v4 의 자석 도우미를 씁니다');
  assert(engineSrc.includes('setAutoHarvest(on)'), '엔진 자석 흡입 스위치');
  assert(engineSrc.includes('if(this.autoHarvest&&this.trash&&this.trash.length)'), '켜짐일 때만 흡입 시작');
  assert(engineSrc.includes('TRASH_MAGNET.burstRadius:TRASH_MAGNET.radius'), '흡입 반경은 trash.js 한 곳의 값(평소 7.5 · 버스트 16)');
  assert(engineSrc.includes('this.updateSuction(dt)'), '매 프레임 흡입 갱신');
  assert(engineSrc.includes('this.spawnPickBurst('), '도착 반짝 이펙트');
  assert(/if\(!s\.sucking&&Math\.hypot/.test(engineSrc) || engineSrc.includes('!t.sucking&&Math.hypot'), '빨려오는 중에는 밟기 수거와 겹치지 않는다');

  assert(main.includes("from './engine.js?v=29'") && main.includes("from './trash.js?v=4'"), 'main.js 모듈 버전 갱신');
  assert(main.includes("try{engine?.setAutoHarvest?.(autoWalkState.on)}catch(e){}"), '토글·착륙 때 엔진에 자동 수확 상태를 넘김');
  assert(main.includes('TRASH_MAGNET.radius') === false, '반경 숫자는 trash.js 한 곳에만');
  assert(main.includes('function pulseTrashPickup('), '+1 배지·가방 톡 헬퍼');
  assert(main.includes("badge.className='trash-plus'"), '+1 배지');
  assert(main.includes('pulseTrashPickup(type);'), '수거 즉시 피드백 호출');
  assert(main.includes("bagDock.classList.add('bump')"), '가방 도크 톡');
  assert(main.includes("btn.classList.add('pop')"), '수거 칸 팝');

  /* 토글(켜기/끄기) 핸들러 안에는 광고 호출이 없습니다 */
  const start = main.indexOf('function toggleAutoWalk(');
  const end = main.indexOf('\n}', start);
  const toggle = main.slice(start, end);
  for (const bad of ['watchAdAndClaim', 'showRewardedAd', 'runHarvestBoost', 'hudAd', 'claimAfterAd']) {
    assert(!toggle.includes(bad), 'toggleAutoWalk 안에 광고 호출(' + bad + ')이 없어야 합니다');
  }
  /* 흡입 갱신은 autoHarvest 가 켜졌을 때만 돈다 */
  assert(engineSrc.includes('setAutoHarvest(on){\n  const next=!!on;\n  if(this.autoHarvest===next)return;'), '같은 상태면 아무 일도 안 함');
});


test('광고 재생 중에는 자동 수확을 멈춘다 — 엔진이 얼고(update 조기 반환) 흡입·수거가 진행되지 않는다', () => {
  const { fake, picked } = fakeEngine();
  fake.setAutoHarvest(true);
  fake.beginSuction(fake.trash[0]);
  const before = [...fake.objects[0].pos];
  /* 광고가 뜨면 엔진은 update 첫머리에서 멈춘다 */
  fake.setAdPaused(true);
  assert.equal(fake.adPaused, true);
  const frozen = { now: 10, adPaused: true };
  WorldEngine.prototype.update.call(frozen, 0.05);
  assert.equal(frozen.now, 10.05, '시계만 흐르고 시뮬레이션은 그대로 — 광고 뒤에서 쓰레기를 빨아들이지 않는다');
  assert.deepEqual(fake.objects[0].pos, before, '광고 중 위치 변화 없음');
  assert.equal(picked.length, 0);
  assert.equal(fake.suction.size, 1, '끌려오던 것은 광고가 끝난 뒤 이어서 들어온다');
  /* 광고가 닫히면 다시 돈다 */
  fake.setAdPaused(false);
  assert.equal(fake.adPaused, false);
  let guard = 0;
  while (fake.suction.size && guard++ < 100) fake.updateSuction(0.05);
  assert.deepEqual(picked, ['t:a']);
});

test('광고 보상 확정 직후 자석 버스트: 2.6초 동안 넓은 반경(16)에서 한꺼번에 빨아들인다', () => {
  assert.equal(TRASH_MAGNET.burstRadius, 16);
  assert.ok(TRASH_MAGNET.burstRadius > TRASH_MAGNET.radius, '버스트 반경이 평소보다 넓다');
  const { fake } = fakeEngine();
  fake.now = 5;
  fake.startMagnetBurst(2600);
  assert.equal(fake.magnetBurstUntil, 7.6);
  assert(engineSrc.includes('const magR=this.now<this.magnetBurstUntil?TRASH_MAGNET.burstRadius:TRASH_MAGNET.radius;'), '버스트 동안 넓은 반경 사용');
  assert(engineSrc.includes('setAdPaused(on){this.adPaused=!!on}'), '광고 일시정지 스위치');
  assert(engineSrc.includes('if(this.adPaused)return;'), '광고 중 엔진 update 조기 반환');
});

test('광고 흐름 배선: 광고가 뜨면 일시정지, 닫혀 보상이 확정되면 버스트 · 광고 중 autoWalkTick 도 멈춤', () => {
  const ad = read('../game/ad-reward.js');
  assert(ad.includes('export function isAdPlaying()'), '광고 표시 상태');
  assert(ad.includes('export function onAdPlayingChange(fn)'), '광고 표시 상태 구독');
  assert(ad.includes('setAdPlaying(true, { rewarded: false });'), '광고를 띄우기 직전 상태 true');
  assert(ad.includes("setAdPlaying(false, { rewarded: true });"), '광고가 닫히고 보상 확정 → rewarded:true');
  assert(ad.includes("setAdPlaying(false, { rewarded: false });"), '취소·오류로 닫히면 rewarded:false');

  assert(main.includes('isAdPlaying,onAdPlayingChange'), 'main.js 가 광고 상태를 받습니다');
  assert(main.includes("try{onAdPlayingChange((playing,info)=>{try{engine?.setAdPaused?.(!!playing)}catch(e){}if(!playing&&info&&info.rewarded&&autoWalkState.on){try{engine?.setAutoHarvest?.(true);engine?.startMagnetBurst?.()}catch(e){}}})}catch(e){}"), '광고 중 일시정지 → 보상 확정 뒤 버스트');
  assert(main.includes('if(isAdPlaying())return;   /* 광고 재생 중에는 자동 수확(자석 흡입·수거)을 멈춥니다 */'), 'autoWalkTick 광고 중 정지');
  assert(main.includes('try{engine?.setAdPaused?.(false);engine?.setAutoHarvest?.(true);engine?.startMagnetBurst?.()}catch(e){}'), '부스트 광고 보상 확정 뒤 버스트');
});
