/* 뽀송별 2.4 (2027-01-02) — 사운드 팩 + 배터리·발열 다이어트
   · game/sound.js: 외부 MP3 0KB Web Audio 합성(펜타토닉 힐링 BGM·효과음 5종) · Node/브라우저 안전 가드
     · 음소거 키 pposong.soundEnabled (travelers 알림 소리 pposong.travelers.sound 와 분리) · hidden/pagehide suspend
   · engine.js: devicePixelRatio 1.5 상한 · setRenderPaused(모달) · visibilitychange/pagehide 정지 · 대기 30fps 절전
   · cozy-house.js: 숨김/닫힘 시 말풍선·방 렌더 루프 정지
   · main.js: 전면 패널·모달 동안 배경 3D 일시정지 + BGM 잠시 멈춤 · 🔊/🔇 토글 · 버튼/교환/매칭/쓰레기/NPC 인사 사운드 배선 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  SOUND_KEY, SOUND_BGM_MIN, SOUND_BGM_MAX, SOUND_BGM_VOLUME, SOUND_BGM_BEAT_MS, BGM_SCALE, BGM_LEAD,
  readSoundPref, writeSoundPref, isSoundEnabled, setSoundEnabled, toggleSound, onSoundChange, soundIcon,
  playTap, playCoin, playMatch, playClear, playGreet, playTrash, recentSfx,
  unlockAudio, suspendAudio, resumeAudio, initSound, setBgmPaused, isBgmPaused, isBgmPlaying, startBgm, stopBgm,
} from '../game/sound.js';
import { WorldEngine } from '../game/engine.js';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const main = read('../game/main.js');
const html = read('../game/index.html');
const sound = read('../game/sound.js');
const engine = read('../game/engine.js');
const cozy = read('../game/cozy-house.js');
const ecoMatch = read('../game/eco-match.js');
const shopHub = read('../game/shop-pet-hub.js');
const sw = read('../service-worker.js');
const travelers = read('../game/travelers.js');

/* ── 1. sound.js: Node 에서 안전 · 외부 파일 0KB · 볼륨 범위 ─────────────────── */
test('2.4 sound.js: Node 가드 — import·재생·토글이 오류 없이 안전하게 동작한다', () => {
  assert.equal(typeof playTap, 'function');
  assert.equal(SOUND_KEY, 'pposong.soundEnabled');
  /* Node 에는 window·AudioContext 가 없으므로 재생 함수는 조용히 false 만 돌려줍니다 */
  assert.equal(playTap(), false);
  assert.equal(playCoin(), false);
  assert.equal(playMatch(3), false);
  assert.equal(playClear(), false);
  assert.equal(playGreet(), false);
  assert.equal(playTrash(), false);
  assert.equal(unlockAudio(), false);
  assert.equal(startBgm(), false);
  assert.doesNotThrow(() => { suspendAudio(); resumeAudio(); stopBgm(); setBgmPaused(true); setBgmPaused(false); initSound(); });
  assert.equal(isBgmPlaying(), false);
  assert.ok(sound.includes("typeof window !== 'undefined'") && sound.includes("typeof document !== 'undefined'"), '브라우저 전역 가드');
  assert.ok(sound.includes("typeof localStorage !== 'undefined'"), 'localStorage 가드');
  assert.ok(sound.includes('function ensureCtx()') && sound.includes('window.AudioContext || window.webkitAudioContext'), 'Web Audio 합성');
});

test('2.4 sound.js: 외부 오디오 파일 0KB — MP3·Audio 태그 없이 오실레이터 합성만', () => {
  assert.equal(/\.mp3|\.wav|\.ogg|new\s+Audio\s*\(/i.test(sound), false, '외부 오디오 파일·Audio 태그 없음');
  assert.ok(sound.includes('createOscillator'));
  assert.ok(sound.includes('triangle') && sound.includes('sine'), '따뜻한 삼각파·사인파');
  assert.ok(sound.includes('BGM_SCALE') && sound.includes('[0, 2, 4, 7, 9]'), '펜타토닉 음계');
  assert.equal(BGM_SCALE.length, 5);
  assert.ok(BGM_LEAD.length >= 16 && BGM_LEAD.includes(null), '쉼표 섞인 루프');
  assert.ok(SOUND_BGM_MIN === 0.16 && SOUND_BGM_MAX === 0.24, 'iOS 무음 스위치 대응 볼륨 0.16~0.24');
  assert.ok(SOUND_BGM_VOLUME >= SOUND_BGM_MIN && SOUND_BGM_VOLUME <= SOUND_BGM_MAX);
  assert.ok(SOUND_BGM_BEAT_MS >= 400 && SOUND_BGM_BEAT_MS <= 800, '느긋한 박자');
  assert.ok(sound.includes("export function playTap()") && sound.includes("export function playCoin()") && sound.includes("export function playMatch(combo = 1)") && sound.includes("export function playClear()") && sound.includes("export function playGreet()") && sound.includes("export function playTrash()"), '효과음 5종(+인사)');
  assert.ok(sound.includes('Math.pow(2, (c - 1) / 12)'), '콤보가 오를수록 음 높이 상승');
});

test('2.4 sound.js: 첫 사용자 손짓 자동 시작 + visibilitychange(hidden)·pagehide 즉시 suspend · 복귀 resume', () => {
  assert.ok(sound.includes("['pointerdown', 'touchend', 'click', 'keydown']"), '첫 터치/클릭/키에 AudioContext 잠금 해제 · 매 제스처 재시도');
  assert.ok(sound.includes('{ passive: true }') && sound.includes('navigator.audioSession.type = \'playback\''), 'iOS 무음 스위치 우회(audioSession playback) + 제스처마다 재시도');
  assert.ok(sound.includes("document.addEventListener('visibilitychange'"), '탭 숨김 감시');
  assert.ok(sound.includes("window.addEventListener('pagehide'"), '앱 나감 감시');
  assert.ok(sound.includes("if (document.visibilityState === 'hidden') { pageHidden = true; suspendAudio(); }"), 'hidden → 즉시 suspend');
  assert.ok(sound.includes('ctx.suspend()') && sound.includes('ctx.resume()'), 'AudioContext suspend/resume');
  assert.ok(sound.includes('export function setBgmPaused(on)'), '모달 열림 동안 BGM 일시정지');
});

test('2.4 사운드 설정: pposong.soundEnabled 키 · 기본 ON · on/off 저장 · travelers 알림 소리 키와 분리', () => {
  assert.equal(SOUND_KEY, 'pposong.soundEnabled');
  assert.notEqual(SOUND_KEY, 'pposong.travelers.sound');
  assert.ok(travelers.includes("export const SOUND_PREF_KEY='pposong.travelers.sound'"), '여행자 알림 소리 키는 그대로');
  /* 저장소 읽기: 없음/빈 값/on → 켜짐, off 만 꺼짐 */
  const store = (v) => ({ getItem: (k) => (k === SOUND_KEY ? v : null), setItem() {} });
  assert.equal(readSoundPref(store(null)), true);
  assert.equal(readSoundPref(store('')), true);
  assert.equal(readSoundPref(store('on')), true);
  assert.equal(readSoundPref(store('off')), false);
  assert.equal(readSoundPref(null), true, '저장소 없는 환경도 기본 켜짐');
  assert.equal(readSoundPref({ getItem() { throw Error('blocked'); } }), true, '저장소 차단돼도 안전');
  /* 쓰기: on/off 문자열 */
  const mem = {};
  const box = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = v; } };
  writeSoundPref(false, box); assert.equal(mem[SOUND_KEY], 'off');
  writeSoundPref(true, box); assert.equal(mem[SOUND_KEY], 'on');
  /* 토글·아이콘·변경 알림 */
  const before = isSoundEnabled();
  const seen = [];
  const off = onSoundChange((v) => seen.push(v));
  assert.equal(toggleSound(), !before);
  assert.equal(soundIcon(!before), '🔇');
  assert.equal(soundIcon(before), '🔊');
  assert.equal(toggleSound(), before, '두 번 토글하면 원래대로');
  off();
  assert.ok(seen.length >= 2, 'onSoundChange 알림');
  assert.equal(setSoundEnabled(before), before);
});

/* ── 2. engine.js: devicePixelRatio 1.5 상한 ─────────────────────────────── */
test('2.4 engine.js: devicePixelRatio 상한 1.5 — 레티나 3x 아이폰도 1.5x 로만 그린다', () => {
  assert.ok(engine.includes('scale=Math.min(window.devicePixelRatio||1,1.5)'), 'resize 상한 1.5');
  assert.equal(engine.includes('Math.min(window.devicePixelRatio||1,2)'), false, '기존 2x 상한 제거');
  const prev = globalThis.window;
  globalThis.window = { devicePixelRatio: 3 };
  try {
    const o = Object.create(WorldEngine.prototype);
    o.gl = null; o.w = 0; o.h = 0;
    o.canvas = { width: 0, height: 0, getBoundingClientRect: () => ({ width: 390, height: 844 }) };
    o.resize();
    assert.equal(o.w, Math.round(390 * 1.5), '390 * 1.5 = 585');
    assert.equal(o.h, Math.round(844 * 1.5), '844 * 1.5 = 1266');
    assert.equal(o.canvas.width, 585);
    globalThis.window = { devicePixelRatio: 1 };
    o.resize();
    assert.equal(o.w, 390, '1x 기기는 그대로');
  } finally { globalThis.window = prev; }
});

/* ── 3. engine.js: 모달 일시정지 · 숨김 정지 · 대기 30fps ───────────────────── */
function fakeRaf() {
  const q = new Map(); let id = 1;
  return {
    raf: (fn) => { const n = id++; q.set(n, fn); return n; },
    caf: (n) => { q.delete(n); },
    pending: () => q.size,
    step: (t) => { const it = q.entries().next().value; if (!it) return false; q.delete(it[0]); it[1](t); return true; },
  };
}
function engineStub(patch = {}) {
  const o = Object.create(WorldEngine.prototype);
  Object.assign(o, {
    canvas: null, gl: null, objects: [], chunks: new Map(), stations: [], inputs: new Set(), mode: 'land',
    suspended: false, renderPaused: false, docHidden: false, _looping: false, frame: 0, last: 0, _lastDrawT: 0,
    _lastActiveAt: 0, idleFps: 30, idleAfterMs: 1200, walkVelocity: [0, 0], destination: null, down: null,
    frameCount: 0,
  }, patch);
  o.update = () => { o.frameCount++; };
  o.render = () => {};
  return o;
}

test('2.4 engine.js: setRenderPaused(true) → 루프 정지, false → 즉시 재개', () => {
  const prevRaf = globalThis.requestAnimationFrame, prevCaf = globalThis.cancelAnimationFrame;
  const f = fakeRaf();
  globalThis.requestAnimationFrame = f.raf; globalThis.cancelAnimationFrame = f.caf;
  try {
    const o = engineStub();
    o.startLoop();
    assert.equal(o._looping, true);
    assert.equal(f.pending(), 1);
    assert.equal(o.setRenderPaused(true), true);
    assert.equal(o.renderPaused, true);
    assert.equal(o._looping, false);
    assert.equal(f.pending(), 0, '예약된 프레임 취소');
    assert.equal(o.setRenderPaused(true), true, '같은 값이면 그대로');
    o.setRenderPaused(false);
    assert.equal(o.renderPaused, false);
    assert.equal(o._looping, true, '닫으면 즉시 재개');
    assert.equal(f.pending(), 1);
    /* 정지 중에는 update/render 가 한 프레임도 돌지 않는다 */
    o.setRenderPaused(true);
    assert.equal(o.frameCount, 0);
    assert.equal(f.step(1000), false);
  } finally {
    globalThis.requestAnimationFrame = prevRaf; globalThis.cancelAnimationFrame = prevCaf;
  }
});

test('2.4 engine.js: visibilitychange(hidden)·pagehide → rAF 루프 완전 정지, visible → 재개', () => {
  assert.ok(engine.includes("this._visHandler=()=>{if(document.visibilityState==='hidden'){this.docHidden=true;this.stopLoop()}else{this.docHidden=false;this.startLoop()}}"), 'hidden → stopLoop');
  assert.ok(engine.includes('window.addEventListener(\'pagehide\',this._pageHide)'), 'pagehide → 정지');
  assert.ok(engine.includes('destroy(){this._looping=false;'), 'destroy 시 루프 정지');
  const prevDoc = globalThis.document, prevWin = globalThis.window;
  const docHandlers = {}, winHandlers = {};
  globalThis.document = { visibilityState: 'visible', addEventListener: (t, fn) => { docHandlers[t] = fn; }, removeEventListener: (t) => { delete docHandlers[t]; } };
  globalThis.window = { addEventListener: (t, fn) => { winHandlers[t] = fn; }, removeEventListener: (t) => { delete winHandlers[t]; } };
  try {
    const o = engineStub({ _visHandler: null, _pageHide: null, _pageShow: null });
    let stops = 0, starts = 0;
    o.stopLoop = () => { stops++; o._looping = false; };
    o.startLoop = () => { starts++; o._looping = true; };
    o.watchVisibility();
    assert.equal(typeof docHandlers.visibilitychange, 'function');
    globalThis.document.visibilityState = 'hidden';
    docHandlers.visibilitychange();
    assert.equal(o.docHidden, true);
    assert.equal(stops, 1, 'hidden → 정지');
    globalThis.document.visibilityState = 'visible';
    docHandlers.visibilitychange();
    assert.equal(o.docHidden, false);
    assert.equal(starts, 1, 'visible → 재개');
    winHandlers.pagehide();
    assert.equal(o.docHidden, true);
    assert.equal(stops, 2, 'pagehide → 정지');
    o.unwatchVisibility();
    assert.equal(docHandlers.visibilitychange, undefined, 'destroy 시 감시 해제');
  } finally {
    globalThis.document = prevDoc; globalThis.window = prevWin;
  }
});

test('2.4 engine.js: 대기 중에는 30fps 상한, 이동·드래그 중에는 60fps', () => {
  assert.ok(engine.includes('this.idleFps=30;this.idleAfterMs=1200;'), '대기 30fps 설정');
  assert.ok(engine.includes('isIdleInput(){'), '입력·이동 감지');
  const prevRaf = globalThis.requestAnimationFrame, prevCaf = globalThis.cancelAnimationFrame;
  try {
    /* 1) 가만히 서 있음: 60Hz 프레임(16.7ms) 7개 중 30fps 만큼만 그린다 */
    let f = fakeRaf();
    globalThis.requestAnimationFrame = f.raf; globalThis.cancelAnimationFrame = f.caf;
    const o = engineStub();
    o.startLoop();
    [1000, 1016.7, 1033.4, 1050.1, 1066.8, 1083.5, 1100.2].forEach((t) => f.step(t));
    assert.ok(o.frameCount >= 3 && o.frameCount <= 4, '60Hz 7프레임 중 30fps 상한 → ' + o.frameCount + '프레임');
    /* 2) 입력 중(이동·드래그): 매 프레임 그린다(60fps) */
    f = fakeRaf(); globalThis.requestAnimationFrame = f.raf; globalThis.cancelAnimationFrame = f.caf;
    const p = engineStub();
    p.inputs.add('w');
    p.startLoop();
    [2000, 2016.7, 2033.4, 2050.1, 2066.8].forEach((t) => f.step(t));
    assert.equal(p.frameCount, 5, '이동 중에는 모든 프레임 렌더');
    /* 3) 입력이 멈춘 직후 1.2초 안에는 계속 60fps, 그 뒤 30fps */
    p.inputs.clear();
    p._lastActiveAt = 2066.8;
    [2083.5, 2100.2, 2116.9, 2133.6].forEach((t) => f.step(t));
    assert.equal(p.frameCount, 9, '손을 뗀 직후 1.2초는 부드럽게 60fps 유지');
    [3300.0, 3316.7, 3333.4, 3350.1, 3366.8, 3383.5].forEach((t) => f.step(t));
    assert.equal(p.frameCount, 12, '입력이 없던 지 1.2초가 지나면 다시 30fps 절전(6프레임 중 3렌더)');
    /* 4) 드래그 중(down)은 대기 상태가 아니다 */
    const d = engineStub(); d.down = { x: 0, y: 0, drag: true };
    assert.equal(d.isIdleInput(), false);
    assert.equal(engineStub().isIdleInput(), true);
  } finally {
    globalThis.requestAnimationFrame = prevRaf; globalThis.cancelAnimationFrame = prevCaf;
  }
});

/* ── 4. main.js: 모달 동안 배경 3D·BGM 일시정지 + 사운드 배선 ───────────────── */
test('2.4 main.js: 전면 패널·모달(미션·지갑·내 정보·분리수거 팡!·큰 상점·NPC 대화·내 집) 열림 동안 배경 3D 일시정지, 닫으면 재개', () => {
  assert.ok(main.includes('function modalBlocksWorld()') && main.includes("['panel','planetShop','npcDialog','ecoMatch','cozyHouse']"), '다섯 전면 패널·모달 감지');
  assert.ok(main.includes('function syncEnginePause()') && main.includes('engine?.setRenderPaused?.(on)') && main.includes('setBgmPaused(on)'), '3D·BGM 함께 잠시 멈춤');
  /* 열고 닫는 모든 지점에서 호출 */
  for (const [label, re] of [
    ['showPanel', /function showPanel\([^\n]*syncEnginePause\(\);return keepTop\}/],
    ['closePanel', /function closePanel\([^\n]*syncEnginePause\(\)\}/],
    ['closePlanetShop', /function closePlanetShop\(\)\{[\s\S]{0,220}?syncEnginePause\(\)/],
    ['openPlanetShop', /function openPlanetShop\([^\n]*\n(?:[^\n]*\n){0,6}[^\n]*syncEnginePause\(\)/],
    ['closeNpcDialog', /function closeNpcDialog\(\)\{[\s\S]{0,220}?syncEnginePause\(\)/],
    ['openNpcDialog', /function openNpcDialog\(worldId\)\{[\s\S]*?playGreet\(\);syncEnginePause\(\)/],
    ['openForestNpcDialog', /function openForestNpcDialog\(said\)\{[\s\S]*?playGreet\(\);syncEnginePause\(\)/],
    ['openEcoMatch', /function openEcoMatch\(\)\{[\s\S]*?syncEnginePause\(\);[\s\S]*?syncEnginePause\(\);\n\}/],
    ['closeEcoMatch', /function closeEcoMatch\(\)\{[\s\S]{0,400}?syncEnginePause\(\)/],
    ['openCozyHouse', /function openCozyHouse\(\)\{[\s\S]*?syncEnginePause\(\)/],
  ]) assert.ok(re.test(main), label + ' 에서 syncEnginePause 호출');
  assert.ok(main.includes("ecoMatchCtl=null;markDockActive('');syncEnginePause()"), '분리수거 팡! 닫을 때 재개');
  assert.ok(main.includes("cozyCtl=null;syncEnginePause()"), '내 집 닫을 때 재개');
});

test('2.4 사운드 배선: 🔊/🔇 한 탭 토글 · 버튼 톡 · 교환/재료 코인 · 매칭/클리어 · 쓰레기 쏙 · NPC 인사', () => {
  /* 상단 🔊/🔇 칩 + 내 정보 패널 토글 */
  assert.ok(/<button class="chip" id="soundBtn" type="button" aria-label="소리 끄기" title="소리 끄기" aria-pressed="true">🔊<\/button>/.test(html), '상단 오른쪽 🔊 칩');
  assert.ok(main.includes("if(el('soundBtn'))el('soundBtn').onclick=()=>{const on=toggleSound();paintSoundBtn();notify("), '한 탭 토글');
  assert.ok(main.includes('function paintSoundBtn()') && main.includes("b.textContent=on?'🔊':'🔇'"), '🔊/🔇 아이콘 갱신');
  assert.ok(main.includes('onSoundChange(paintSoundBtn);paintSoundBtn();'), '상태 변경 반영');
  assert.ok(main.includes("quick.append(makeButton(isSoundEnabled()?'🔊 소리 켜짐 · 누르면 끄기':'🔇 소리 꺼짐 · 누르면 켜기'"), '내 정보 안 토글');
  /* 전역 톡: 메뉴·버튼·하단 알약·상단 칩 */
  assert.ok(main.includes("e.target.closest('button,.dock,.pill,.chip,[role=\"button\"]')") && main.includes('if(recentSfx(140))return;') && main.includes('playTap();'), '버튼 톡(전용 효과음과 겹침 방지)');
  /* 쓰레기 줍기 */
  assert.ok(main.includes('addTrashStock(bag,1);storeBag();\n playTrash();'), '쓰레기 줍기 → playTrash');
  /* 상점 교환(가구 2종 경로 + 재료) → playCoin */
  assert.equal((main.match(/placeDecorInCozyHouse\(item\.id\);storeBag\(\);playCoin\(\);/g) || []).length, 2, '가구 교환 2경로 코인');
  assert.ok(main.includes('storeBag();playCoin();try{cozyCtl?.refresh?.()}catch(e){}'), '재료 교환 코인');
  /* 쓰레기 한 바퀴 완주 보상 */
  assert.ok(main.includes('playCoin();\n  popReward('), '보상 코인');
  /* eco-match: 매치·클리어·코인 */
  assert.ok(ecoMatch.includes("import { playMatch, playClear, playCoin } from './sound.js?v=2';"));
  assert.ok(ecoMatch.includes('if (ev.match) playMatch(ev.combo);'), '3매치 콤보음');
  assert.ok(ecoMatch.includes("overlay = 'clear';\n    playClear();"), '클리어 멜로디');
  assert.equal((ecoMatch.match(/playCoin\(\);/g) || []).length, 2, '분리수거 팡! 광고 보상 코인 2곳');
  /* shop-pet-hub: 탭 톡 */
  assert.ok(shopHub.includes("import { playTap } from './sound.js?v=2';") && shopHub.includes('playTap();   /* 2.4 사운드 팩: 탭 전환'), '탭 전환 톡');
  /* NPC 인사 2곳(상점 점원·숲속 친구) */
  assert.equal((main.match(/playGreet\(\);/g) || []).length, 2, 'NPC 대화 열기 인사음 2곳');
  assert.ok(main.includes("import {playTap,playCoin,playGreet,playTrash,isSoundEnabled,toggleSound,onSoundChange,recentSfx,setBgmPaused} from './sound.js?v=2';"), 'sound.js 단일 버전 import');
});

/* ── 5. cozy-house.js: 숨김·닫힘 시 내부 루프 정지 ────────────────────────── */
test('2.4 cozy-house.js: 창 숨김·닫힘 시 말풍선 추적 루프·3D 방 렌더 루프 정지(DPR 1.5 는 engine 공유)', () => {
  assert.ok(cozy.includes('function onCozyVisibility()'), '숨김 감시');
  assert.ok(cozy.includes("document.addEventListener('visibilitychange', onCozyVisibility)"));
  assert.ok(cozy.includes("document.removeEventListener('visibilitychange', onCozyVisibility)"), 'cleanup 에서 감시 해제');
  assert.ok(cozy.includes('room?.engine?.stopLoop?.()') && cozy.includes('room?.engine?.startLoop?.()'), '숨김 → 방 루프 정지, 복귀 → 재개');
  assert.ok(cozy.includes("document.visibilityState === 'hidden') { bubbleRaf = 0; return; }"), '숨김 중 말풍선 rAF 재예약 안 함');
  assert.ok(cozy.includes('room?.destroy?.()') && cozy.includes('preview?.destroy?.()'), '닫을 때 방·미리보기 완전 정지');
  assert.ok(engine.includes('scale=Math.min(window.devicePixelRatio||1,1.5)'), '내 집 3D 도 같은 1.5x 상한');
});

/* ── 6. 보존: 버전 쿼리 · CACHE · api 12개 · 앱 무수정 ────────────────────── */
test('2.4 버전 핀: main.js v93 · engine.js v43 · cozy-house.js v10 · eco-match.js v2 · shop-pet-hub.js v5 · sound.js v2 · CACHE v97', () => {
  assert.ok(html.includes('main.js?v=95'), 'main.js?v=95');
  assert.ok(html.includes('style.css?v=50'), 'style.css 는 그대로');
  assert.ok(main.includes("from './engine.js?v=45'") && main.includes("from './cozy-house.js?v=11'") && main.includes("from './eco-match.js?v=2'") && main.includes("from './shop-pet-hub.js?v=5'"), 'main 모듈 버전');
  assert.ok(main.includes("from './sound.js?v=2'") && ecoMatch.includes("from './sound.js?v=2'") && shopHub.includes("from './sound.js?v=2'"), 'sound.js?v=2 통일');
  assert.ok(/pposong-live-v99-\d{8}/.test(sw), 'CACHE v97');
  assert.ok(sw.includes('뽀송별 2.4'), '서비스워커 변경 기록');
  const apiFiles = fs.readdirSync(new URL('../api', import.meta.url)).filter((f) => f.endsWith('.js'));
  assert.equal(apiFiles.length, 12, 'api/*.js 12개 유지');
});
