/* 뽀송별 2.4 (2027-01-02) — 초경량 Web Audio 사운드 팩 (외부 파일 다운로드 0KB)
   ────────────────────────────────────────────────────────────────────────────
   · MP3·WAV 같은 오디오 파일을 하나도 받지 않습니다. 오실레이터·필터 합성만으로
     포근한 힐링 BGM(오르골/칼림바 느낌 펜타토닉 루프, 낮은 볼륨 0.06~0.09)과
     효과음 5종(톡·코인·매치·클리어/인사·쓰레기)을 만듭니다.
   · 브라우저 정책: 첫 사용자 터치/클릭(pointerdown·keydown·touchstart) 때 AudioContext 를
     만들고 BGM 을 자동 시작합니다.
   · 탭/앱 숨김(visibilitychange hidden · pagehide)이면 오디오 컨텍스트를 즉시 suspend(),
     복귀하면 resume() 합니다. 전면 모달이 열려 있는 동안에는 setBgmPaused(true) 로 BGM 만
     멈추고 효과음은 계속 낼 수 있습니다.
   · 음소거 토글은 localStorage 'pposong.soundEnabled' (기본 ON) 에 저장합니다.
     기존 여행자 알림 소리('pposong.travelers.sound' · travelers.js)와는 키가 달라 서로 영향을 주지 않습니다.
   · Node(테스트)·오디오 미지원 브라우저에서도 import 만으로 안전하도록 모든 브라우저 접근을 가드합니다. */
export const SOUND_KEY = 'pposong.soundEnabled';
export const SOUND_BGM_MIN = 0.16;
export const SOUND_BGM_MAX = 0.24;
export const SOUND_BGM_VOLUME = 0.20;
export const SOUND_BGM_BEAT_MS = 560;

/* 펜타토닉(C D E G A) 반음 오프셋 — 오르골처럼 듬성듬성 쉼표를 섞어 반복합니다. */
export const BGM_SCALE = Object.freeze([0, 2, 4, 7, 9]);
export const BGM_LEAD = Object.freeze([
  0, 2, 4, 7, 4, 2, 0, null,
  2, 4, 7, 9, 7, 4, 2, null,
  4, 7, 9, 12, 9, 7, 4, 2,
  0, 2, 4, 2, 0, null, null, null,
]);
const BGM_BASE = 261.63; /* C4 */

/* ── 환경 가드 ─────────────────────────────────────────────────────────── */
const hasWindow = () => typeof window !== 'undefined';
const hasDocument = () => typeof document !== 'undefined';

/* localStorage 를 직접 받는 순수 도우미(테스트용) — 값이 없거나 'off' 가 아니면 켜짐. */
export function readSoundPref(storage) {
  try {
    const raw = storage && typeof storage.getItem === 'function' ? storage.getItem(SOUND_KEY) : null;
    return raw !== 'off';
  } catch (e) { return true; }
}
export function writeSoundPref(on, storage) {
  try { if (storage && typeof storage.setItem === 'function') storage.setItem(SOUND_KEY, on ? 'on' : 'off'); } catch (e) { /* 무시 */ }
  return !!on;
}
function defaultStorage() {
  try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; }
}

/* ── 상태 ──────────────────────────────────────────────────────────────── */
let enabled = readSoundPref(defaultStorage());
let ctx = null, master = null, bgmBus = null, sfxBus = null;
let unlocked = false, wired = false;
let bgmTimer = null, bgmStep = 0, bgmNextT = 0;
let bgmPaused = false, pageHidden = false;
let lastSfxAt = 0;
const listeners = new Set();

export function isSoundEnabled() { return enabled; }
export function isAudioUnlocked() { return unlocked; }
export function isBgmPlaying() { return !!bgmTimer; }
export function soundIcon(on = enabled) { return on ? '🔊' : '🔇'; }
export function onSoundChange(fn) {
  if (typeof fn !== 'function') return () => {};
  listeners.add(fn);
  return () => listeners.delete(fn);
}
function emit() { for (const fn of listeners) { try { fn(enabled); } catch (e) { /* 무시 */ } } }

/* ── AudioContext 만들기(첫 손짓 뒤에만) ──────────────────────────────── */
function ensureCtx() {
  if (ctx) return ctx;
  if (!hasWindow()) return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  try {
    ctx = new Ctx();
    master = ctx.createGain(); master.gain.value = 1; master.connect(ctx.destination);
    bgmBus = ctx.createGain(); bgmBus.gain.value = 1; bgmBus.connect(master);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 1; sfxBus.connect(master);
  } catch (e) { ctx = null; master = bgmBus = sfxBus = null; return null; }
  return ctx;
}

/* ── BGM: 포근한 오르골/칼림바 펜타토닉 루프 ──────────────────────────── */
function bgmNote(freq, when, vol, type, dur) {
  const c = ctx; if (!c || !bgmBus) return;
  const peak = Math.min(SOUND_BGM_MAX, Math.max(SOUND_BGM_MIN, vol));
  const o = c.createOscillator(), g = c.createGain();
  o.type = type || 'triangle';
  o.frequency.setValueAtTime(freq, when);
  g.gain.setValueAtTime(0.0001, when);
  g.gain.linearRampToValueAtTime(peak, when + 0.014);
  g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  o.connect(g); g.connect(bgmBus);
  o.start(when); o.stop(when + dur + 0.05);
}
function scheduleBgm() {
  if (!ctx || !bgmTimer) return;
  const ahead = ctx.currentTime + 0.75;
  let guard = 0;
  while (bgmNextT < ahead && guard++ < 8) {
    const i = bgmStep % BGM_LEAD.length;
    const semi = BGM_LEAD[i];
    if (semi !== null && semi !== undefined) {
      const f = BGM_BASE * Math.pow(2, semi / 12) * 2;
      bgmNote(f, bgmNextT, 0.22, 'triangle', 1.05);   /* 오르골 본음 */
      bgmNote(f * 2, bgmNextT, 0.16, 'sine', 0.5);    /* 맑은 배음 */
    }
    if (i % 8 === 0) bgmNote(BGM_BASE, bgmNextT, 0.16, 'sine', 2.6); /* 따뜻한 낮은 바탕 */
    bgmNextT += SOUND_BGM_BEAT_MS / 1000;
    bgmStep += 1;
  }
}
export function startBgm() {
  if (!enabled || !unlocked || pageHidden || bgmPaused) return false;
  if (!ctx || ctx.state !== 'running') return false;
  if (bgmTimer) return true;
  try { bgmBus.gain.cancelScheduledValues(ctx.currentTime); bgmBus.gain.setValueAtTime(0.0001, ctx.currentTime); bgmBus.gain.linearRampToValueAtTime(1, ctx.currentTime + 1.2); } catch (e) { /* 무시 */ }
  bgmNextT = ctx.currentTime + 0.12;
  bgmTimer = setInterval(scheduleBgm, 250);
  scheduleBgm();
  return true;
}
export function stopBgm() {
  if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; }
  if (ctx && bgmBus) {
    try {
      bgmBus.gain.cancelScheduledValues(ctx.currentTime);
      bgmBus.gain.setValueAtTime(bgmBus.gain.value, ctx.currentTime);
      bgmBus.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.18);
    } catch (e) { /* 무시 */ }
  }
}
/* 전면 모달이 열려 있는 동안 BGM 만 잠시 멈춥니다(효과음은 그대로). */
export function setBgmPaused(on) {
  const next = !!on;
  if (bgmPaused === next) return bgmPaused;
  bgmPaused = next;
  if (bgmPaused) stopBgm(); else startBgm();
  return bgmPaused;
}
export function isBgmPaused() { return bgmPaused; }

/* ── 효과음 5종 ───────────────────────────────────────────────────────── */
function sfxTone(freq, when, dur, type, peak, slideTo) {
  const c = ctx; if (!c || !sfxBus) return;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(freq, when);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, when + dur);
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), when + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  o.connect(g); g.connect(sfxBus);
  o.start(when); o.stop(when + dur + 0.03);
}
function ready() { return !!(enabled && ctx && ctx.state === 'running' && sfxBus); }
function mark() { lastSfxAt = Date.now(); }
/* 같은 클릭에 효과음이 이미 났으면 전역 '톡' 소리를 겹쳐 내지 않도록 확인합니다. */
export function recentSfx(ms = 140) { return Date.now() - lastSfxAt < ms; }

export function playTap() {
  if (!ready()) return false; mark();
  const t = ctx.currentTime;
  sfxTone(760, t, 0.08, 'triangle', 0.30, 980);
  return true;
}
export function playCoin() {
  if (!ready()) return false; mark();
  const t = ctx.currentTime;
  [[0, 987.77], [0.07, 1318.51], [0.14, 1567.98]].forEach(([dt, hz]) => sfxTone(hz, t + dt, 0.30, 'triangle', 0.28));
  sfxTone(1975.53, t + 0.21, 0.32, 'sine', 0.16);
  return true;
}
export function playMatch(combo = 1) {
  if (!ready()) return false; mark();
  const t = ctx.currentTime;
  const c = Math.min(6, Math.max(1, Math.floor(Number(combo) || 1)));
  const base = 523.25 * Math.pow(2, (c - 1) / 12);  /* 콤보가 오를수록 살짝 높게 */
  [0, 1.25, 1.5].forEach((k, i) => sfxTone(base * k, t + i * 0.055, 0.32, 'triangle', 0.32));
  sfxTone(base * 3, t + 0.11, 0.36, 'sine', 0.16);
  return true;
}
export function playClear() {
  if (!ready()) return false; mark();
  const t = ctx.currentTime;
  [523.25, 659.25, 783.99, 1046.5].forEach((hz, i) => sfxTone(hz, t + i * 0.11, 0.52, 'triangle', i === 3 ? 0.26 : 0.30));
  sfxTone(261.63, t, 1.2, 'sine', 0.18);
  return true;
}
export function playGreet() {
  if (!ready()) return false; mark();
  const t = ctx.currentTime;
  sfxTone(587.33, t, 0.32, 'triangle', 0.28);
  sfxTone(783.99, t + 0.1, 0.36, 'sine', 0.26);
  return true;
}
export function playTrash() {
  if (!ready()) return false; mark();
  const t = ctx.currentTime;
  sfxTone(520, t, 0.10, 'triangle', 0.30, 320);
  sfxTone(660, t + 0.05, 0.14, 'sine', 0.16);
  return true;
}

/* ── 켜기/끄기 · 첫 손짓 · 탭 숨김 ────────────────────────────────────── */
export function unlockAudio() {
  if (!hasWindow()) return false;
  /* iOS 17+ 무음 스위치 상태에서도 Web Audio 가 나오도록 playback 세션 요청 */
  try {
    if (typeof navigator !== 'undefined' && navigator.audioSession && navigator.audioSession.type !== 'playback') {
      navigator.audioSession.type = 'playback';
    }
  } catch (e) { /* 무시 */ }
  const c = ensureCtx(); if (!c) return false;
  unlocked = true;
  if (c.state === 'suspended' || c.state === 'interrupted') {
    try { c.resume().then(() => { if (enabled) startBgm(); }).catch(() => {}); } catch (e) { /* 무시 */ }
  }
  /* iOS Safari/WKWebView 깨우기용 초단기 무음 버퍼 재생 */
  try {
    const buf = c.createBuffer(1, 1, 22050);
    const src = c.createBufferSource();
    src.buffer = buf;
    src.connect(c.destination);
    src.start(0);
  } catch (e) { /* 무시 */ }
  if (enabled) startBgm();
  return true;
}
export function setSoundEnabled(on) {
  const next = !!on;
  const changed = next !== enabled;
  enabled = next;
  writeSoundPref(enabled, defaultStorage());
  if (!enabled) {
    stopBgm();
    try { if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {}); } catch (e) { /* 무시 */ }
  } else {
    /* 끄기 → 켜기 토글 자체가 사용자 손짓이므로 바로 깨워 BGM 을 시작합니다. */
    unlockAudio();
  }
  if (changed) emit();
  return enabled;
}
export function toggleSound() { return setSoundEnabled(!enabled); }

export function suspendAudio() {
  stopBgm();
  try { if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {}); } catch (e) { /* 무시 */ }
}
export function resumeAudio() {
  if (pageHidden || !enabled || !unlocked) return false;
  try {
    if (ctx && ctx.state === 'suspended') ctx.resume().then(() => startBgm()).catch(() => {});
  } catch (e) { /* 무시 */ }
  startBgm();
  return true;
}

export function initSound() {
  if (wired || !hasDocument()) return false;
  wired = true;
  const onGesture = () => {
    if (!enabled) return;
    if (!ctx || ctx.state !== 'running' || !unlocked) unlockAudio();
    else if (!bgmTimer && !pageHidden && !bgmPaused) startBgm();
  };
  ['pointerdown', 'touchend', 'click', 'keydown'].forEach((t) => document.addEventListener(t, onGesture, { passive: true }));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { pageHidden = true; suspendAudio(); }
    else { pageHidden = false; resumeAudio(); }
  });
  if (hasWindow() && typeof window.addEventListener === 'function') {
    window.addEventListener('pagehide', () => { pageHidden = true; suspendAudio(); });
  }
  return true;
}

/* 브라우저에서 import 되는 순간 첫 손짓·탭 숨김 감시를 걸어 둡니다(Node 는 아무 일도 안 함). */
initSound();
