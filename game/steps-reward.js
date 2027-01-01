/* 뽀송별 걷기·운동 적립 — '걸음 별빛' (2026-12-29) · 웹 game/ 과 앱 www/ 에 같은 파일입니다.
   ─────────────────────────────────────────────────────────────────────────
   · 걸음 수 읽기(현실적인 세 가지 길)
       ① 기기 모션 센서(DeviceMotionEvent): 이 화면을 켜 둔 동안 휴대폰 움직임으로 걸음을 '근사로' 셉니다.
          iOS 사파리는 사용자가 버튼을 눌러야 권한을 묻습니다(DeviceMotionEvent.requestPermission).
       ② 직접 입력: 휴대폰 건강 앱(애플 건강·삼성 헬스 등)에 보이는 오늘 걸음 수를 넣습니다.
       ③ 네이티브 걸음 센서(HealthKit·Health Connect): 다음 앱 버전 숙제입니다. 지금 앱에는 플러그인이 없어요.
          (iOS 웹/웹뷰는 HealthKit 에 접근할 수 없습니다.)
   · 보상(2027-01-01 흑자 단가): 오늘 5,000걸음 → +1P · 10,000걸음 → +2P (서버 /api/pposong-steps 가 목표마다 하루 한 번 적립)
     앱에서 보상형 광고를 보면 달성한 목표의 보상을 2배로 (+1P / +2P 더, 광고 1회 지급 상한 5P 안) — ad-reward.js 의 showRewardedAd 재사용.
   · 기존 '토끼 자동 산책'(별 안 쓰레기 줍기 + 광고 시 10분 빠르게)과는 별개이고 겹치지 않습니다.
   · 서버가 진실: 클라이언트는 걸음 수를 신고만 하고, 적립은 서버 트랜잭션에서만 합니다.
     하루 신고 상한 30,000걸음 · 하루 경계는 한국 시간(KST) 자정.
   · 숫자는 client(STEP_REWARD)와 server(api/pposong-steps.js 의 STEP)가 같아야 합니다.
*/
import { AD_REWARD, adRewardAvailable, showRewardedAd, kstDay, refreshRewardStatus, popReward, fmtNum, fmtCo2G, co2FromPoints } from './ad-reward.js?v=4';

export const STEP_REWARD = Object.freeze({
  enabled: true,
  goals: Object.freeze([
    Object.freeze({ steps: 5000, points: 1 }),   // 5,000걸음 → +1P
    Object.freeze({ steps: 10000, points: 2 }),  // 10,000걸음 → +2P
  ]),
  dailyCap: 30000,
  apiUrl: 'https://eco-quest.kr/api/pposong-steps',
  storageKey: 'pposong.steps.v1',
});

/* ── 이 기기의 오늘 걸음 기록(서버 응답 + 센서·직접 입력) ─────────────────── */
function mkGoals() { return STEP_REWARD.goals.map(g => ({ steps: g.steps, points: g.points, reached: false, granted: false, doubled: false })); }
function freshLocal() { return { day: kstDay(), steps: 0 }; }
function readLocal() {
  try {
    const v = JSON.parse(localStorage.getItem(STEP_REWARD.storageKey) || '{}');
    if (!v || typeof v !== 'object' || v.day !== kstDay()) return freshLocal();
    return { day: v.day, steps: Math.max(0, Math.min(STEP_REWARD.dailyCap, Math.floor(Number(v.steps) || 0))) };
  } catch (e) { return freshLocal(); }
}
function writeLocal(l) { try { localStorage.setItem(STEP_REWARD.storageKey, JSON.stringify(l)); } catch (e) { /* 저장 못 해도 화면은 계속 */ } }

let state = { known: false, day: kstDay(), steps: 0, balance: 0, goals: mkGoals() };
const listeners = new Set();
export function onStepsState(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function ensureDay() { const d = kstDay(); if (state.day !== d) state = { known: false, day: d, steps: 0, balance: 0, goals: mkGoals() }; }
export function getStepsState() {
  ensureDay();
  const local = readLocal();
  return {
    known: state.known, day: state.day,
    steps: Math.max(state.steps, local.steps), // 화면에 보이는 오늘 걸음(신고 전 포함)
    serverSteps: state.steps, localSteps: local.steps,
    balance: state.balance, goals: state.goals.map(g => ({ ...g })),
    cap: STEP_REWARD.dailyCap,
  };
}
function emit() { const s = getStepsState(); listeners.forEach(f => { try { f(s); } catch (e) { /* 무시 */ } }); }
function applyServer(r) {
  if (!r || !r.ok) return;
  state = {
    known: true, day: r.day || kstDay(), steps: Number(r.steps) || 0, balance: Number(r.balance) || 0,
    goals: (r.goals || []).map(g => ({ steps: Number(g.steps), points: Number(g.points), reached: !!g.reached, granted: !!g.granted, doubled: !!g.doubled })),
  };
  try { const l = readLocal(); if (l.steps < state.steps) { l.steps = state.steps; writeLocal(l); } } catch (e) { /* 무시 */ }
  emit();
}
export function addLocalSteps(n = 1) {
  const l = readLocal();
  const next = Math.min(STEP_REWARD.dailyCap, l.steps + Math.max(0, Math.floor(Number(n) || 0)));
  if (next === l.steps) return l;
  l.steps = next; writeLocal(l); emit();
  return l;
}
export function setLocalSteps(n) {
  const l = readLocal();
  const v = Math.max(0, Math.min(STEP_REWARD.dailyCap, Math.floor(Number(n) || 0)));
  if (v > l.steps) { l.steps = v; writeLocal(l); emit(); }
  return readLocal();
}

/* ── 서버 통신 ───────────────────────────────────────────────────────────── */
function newClaimId() {
  try { if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID().replace(/-/g, ''); } catch (e) { /* 무시 */ }
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}
async function postStep(user, body) {
  const token = await user.getIdToken();
  const res = await fetch(STEP_REWARD.apiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: JSON.stringify(body || {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || '걸음 적립 요청에 실패했어요'), { status: res.status });
  return data;
}
function say(deps, msg) { try { if (deps && typeof deps.notify === 'function') deps.notify(msg); } catch (e) { /* 무시 */ } }
function signedInUser(deps) { try { const s = deps && deps.getSession ? deps.getSession() || {} : {}; return s.user || null; } catch (e) { return null; } }
async function ensureUser(deps) {
  let u = signedInUser(deps);
  if (u) return u;
  try { const fn = deps && (deps.ensureGuestSession || deps.login); if (typeof fn === 'function') await fn(); } catch (e) { /* 무시 */ }
  return signedInUser(deps);
}

/* 오늘 걸음 수를 서버에 신고합니다. 새로 닿은 목표가 있으면 서버가 적립하고, 여기서 팡팡 알려 줍니다. */
export async function syncSteps(user, deps = {}) {
  if (!user || !user.uid) return null;
  try {
    const local = readLocal();
    const r = await postStep(user, { action: 'sync', steps: local.steps });
    applyServer(r);
    const got = Number(r.granted) || 0;
    if (got > 0) {
      popReward(`+${fmtNum(got)}P! 🚶 걸음 달성`, `${fmtNum(Number(r.steps) || local.steps)}걸음 달성 · 추정 ${fmtCo2G(co2FromPoints(got))} 절감`);
      say(deps, `걸음 ${fmtNum(Number(r.steps) || local.steps)}걸음 · +${fmtNum(got)}P 적립!`);
      try { if (deps.fetchProfile) Promise.resolve(deps.fetchProfile()).catch(() => {}); } catch (e) { /* 무시 */ }
      try { refreshRewardStatus(user, deps); } catch (e) { /* 무시 */ }
    }
    return r;
  } catch (e) {
    if (e && e.status === 401) say(deps, '인증 상태를 확인해 주세요. 잠시 뒤 다시 시도해 주세요.');
    return null;
  }
}

/* 보상형 광고를 본 뒤 달성한 목표의 보상을 2배로 받습니다. */
export async function doubleStepGoal(goalSteps, deps = {}) {
  const u = await ensureUser(deps);
  if (!u) { say(deps, '지금은 기록을 준비하지 못했어요. 잠시 뒤 다시 시도해 주세요.'); return { ok: false, reason: 'login' }; }
  const ad = await showRewardedAd(deps);
  if (!ad || !ad.ok) return ad || { ok: false, reason: 'ad' };
  try {
    const r = await postStep(ad.user, { action: 'double', goal: Number(goalSteps), claimId: newClaimId() });
    applyServer(r);
    const got = Number(r.doubledGrant) || 0;
    if (got > 0) {
      popReward(`+${fmtNum(got)}P! 📺 2배 보상`, `${fmtNum(goalSteps)}걸음 · 추정 ${fmtCo2G(co2FromPoints(got))} 절감`);
      say(deps, `광고를 봤어요! ${fmtNum(goalSteps)}걸음 보상을 2배로 받았어요.`);
      try { refreshRewardStatus(ad.user, deps); } catch (e) { /* 무시 */ }
    }
    return { ok: true, user: ad.user, result: r };
  } catch (e) {
    say(deps, (e && e.message) || '광고는 봤어요. 2배 보상 적립이 잠시 밀려서 다음에 다시 확인할게요.');
    return { ok: false, reason: 'claim', message: e && e.message };
  }
}

/* ── 기기 모션 센서로 걸음 세기(근사) ───────────────────────────────────── */
export function motionSupported() { try { return typeof window !== 'undefined' && typeof window.DeviceMotionEvent !== 'undefined'; } catch (e) { return false; } }
export function motionNeedsPermission() { try { return motionSupported() && typeof window.DeviceMotionEvent.requestPermission === 'function'; } catch (e) { return false; } }
export async function requestMotionPermission() {
  if (!motionSupported()) return 'unsupported';
  if (!motionNeedsPermission()) return 'granted';
  try { const r = await window.DeviceMotionEvent.requestPermission(); return r === 'granted' ? 'granted' : 'denied'; } catch (e) { return 'denied'; }
}
/* 가속도 크기(중력 포함)에서 느린 기준선(τ≈6초)을 빼고, 한 번 솟았다가(>기준) 내려앉을 때(<재장전) 1걸음으로 셉니다. */
export function createStepDetector({ threshold = 0.9, rearm = 0.25, minIntervalMs = 250, tauMs = 6000 } = {}) {
  let baseline = null, high = false, last = -Infinity, lastNow = null;
  return {
    push(ax, ay, az, now = 0) {
      const mag = Math.sqrt((ax || 0) * (ax || 0) + (ay || 0) * (ay || 0) + (az || 0) * (az || 0));
      if (!Number.isFinite(mag) || mag <= 0) return false;
      if (baseline === null) { baseline = mag; lastNow = now; return false; }
      const dt = Math.max(5, Math.min(250, now - lastNow));
      lastNow = now;
      baseline += (1 - Math.exp(-dt / tauMs)) * (mag - baseline);
      const dev = mag - baseline;
      if (high) { if (dev < rearm) high = false; return false; }
      if (dev > threshold && now - last >= minIntervalMs) { last = now; high = true; return true; }
      return false;
    },
    reset() { baseline = null; high = false; last = -Infinity; lastNow = null; },
  };
}
export async function startMotionCounting({ onStep } = {}) {
  const perm = await requestMotionPermission();
  if (perm !== 'granted') return { ok: false, reason: perm };
  const det = createStepDetector();
  let count = 0;
  const handler = (ev) => {
    const a = ev && (ev.accelerationIncludingGravity || ev.acceleration);
    if (!a) return;
    const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    if (det.push(a.x || 0, a.y || 0, a.z || 0, now)) {
      count++;
      try { if (typeof onStep === 'function') onStep(count); } catch (e) { /* 무시 */ }
    }
  };
  try { window.addEventListener('devicemotion', handler); } catch (e) { return { ok: false, reason: 'unsupported' }; }
  return { ok: true, get count() { return count; }, stop() { try { window.removeEventListener('devicemotion', handler); } catch (e) { /* 무시 */ } } };
}

/* ── 걸음 적립 화면 ─────────────────────────────────────────────────────── */
let motionSession = null;      // 화면을 닫아도 세기는 계속됩니다(페이지를 닫을 때까지).
let motionCount = 0;
let activeDispose = null;

export function mountStepsPanel(container, deps = {}) {
  if (!container) return null;
  if (activeDispose) { try { activeDispose(); } catch (e) { /* 무시 */ } activeDispose = null; }
  const mk = deps.makeElement || ((tag, cls, txt) => { const e = document.createElement(tag); e.className = cls || ''; e.textContent = txt || ''; return e; });
  const mkBtn = deps.makeButton || ((label, cb, o = {}) => { const b = document.createElement('button'); b.type = 'button'; b.className = o.className || 'item'; b.textContent = label; b.addEventListener('click', cb); return b; });
  const mkP = deps.makeParagraph || ((t, cls) => { const p = document.createElement('p'); p.className = cls || 'subtext'; p.textContent = t; return p; });

  container.replaceChildren();
  const wrap = mk('div', 'steps-panel');

  /* ① 오늘 걸음 큰 숫자 + 막대 */
  const hero = mk('div', 'steps-hero');
  hero.append(mk('span', 'steps-tag', '오늘'));
  hero.append(mk('div', 'steps-lbl', '오늘 걸음'));
  const bigRow = mk('div', 'steps-big');
  const bigNum = mk('strong', '', '0');
  const bigUnit = mk('span', '', '걸음');
  bigRow.append(bigNum, bigUnit);
  hero.append(bigRow);
  const progressSub = mk('div', 'steps-sub', '');
  const bar = mk('div', 'steps-bar');
  const fill = mk('div', 'steps-fill');
  bar.append(fill);
  const pointLine = mk('div', 'steps-points', '');
  hero.append(progressSub, bar, pointLine);
  wrap.append(hero);

  /* ② 목표 2개 (5,000 · 10,000) */
  const goalBox = mk('div', 'group');
  const goalRefs = STEP_REWARD.goals.map(g => {
    const card = mk('div', 'item steps-goal');
    const title = mk('strong', '', `🚶 ${fmtNum(g.steps)}걸음 · +${g.points}P`);
    const status = mk('small', '', '');
    card.append(title, status);
    const adSlot = mk('div', 'row');
    card.append(adSlot);
    goalBox.append(card);
    return { goal: g, card, status, adSlot };
  });
  wrap.append(goalBox);

  /* ③ 센서로 세기 */
  const sensorCard = mk('div', 'item steps-sensor');
  sensorCard.append(mk('strong', '', '📱 걸음 세기'));
  sensorCard.append(mk('small', '', '이 화면을 켜 둔 동안만 휴대폰 움직임으로 걸음을 근사로 세어요. 정확한 걸음 수는 휴대폰 건강 앱에서 직접 넣어 주세요.'));
  const sensorMeta = mk('small', 'steps-meta', '');
  sensorCard.append(sensorMeta);
  const sensorRow = mk('div', 'row');
  const sensorBtn = mkBtn('걸음 세기 시작', () => toggleSensor(), { className: 'primary' });
  sensorRow.append(sensorBtn);
  if (!motionSupported()) {
    sensorBtn.disabled = true; sensorBtn.style.opacity = '0.5';
    sensorCard.append(mk('small', '', '이 기기에서는 움직임 센서로 걸음을 셀 수 없어요. 아래에 오늘 걸음 수를 직접 넣어 주세요.'));
  }
  sensorCard.append(sensorRow);
  wrap.append(sensorCard);

  /* ④ 직접 입력 */
  const manualCard = mk('div', 'item steps-manual');
  manualCard.append(mk('strong', '', '✍️ 오늘 걸음 수 직접 넣기'));
  const manualRow = mk('div', 'row steps-manual-row');
  const input = document.createElement('input');
  input.type = 'number'; input.inputMode = 'numeric'; input.min = '0'; input.max = String(STEP_REWARD.dailyCap); input.step = '1';
  input.className = 'steps-input'; input.placeholder = '예: 6200'; input.setAttribute('aria-label', '오늘 걸음 수');
  const saveBtn = mkBtn('저장하고 적립', () => saveManual(), { className: 'primary' });
  manualRow.append(input, saveBtn);
  manualCard.append(manualRow);
  manualCard.append(mk('small', '', '휴대폰 건강 앱(애플 건강·삼성 헬스 등)에 보이는 오늘 걸음 수를 넣어 주세요. 하루 30,000걸음까지 반영돼요.'));
  wrap.append(manualCard);

  /* ⑤ 안내 */
  wrap.append(mkP('보상은 하루 한 번, 5,000걸음 +1P · 10,000걸음 +2P예요. 앱에서 광고를 보면 각각 2배로 받을 수 있어요. 포인트는 현금으로 바꿀 수 없고 앱 안 아이템에만 써요. 걸음 수는 기기가 신고한 값으로 적립돼요.', 'note'));
  container.append(wrap);

  let busy = false, syncBusy = false, lastSync = 0, lastAutoTry = 0;

  function renderGoal(ref, s) {
    const g = ref.goal;
    const st = s.goals.find(x => x.steps === g.steps) || { reached: false, granted: false, doubled: false };
    const left = Math.max(0, g.steps - s.steps);
    const reached = s.steps >= g.steps;
    let statusText;
    if (!reached) statusText = `${fmtNum(left)}걸음 남았어요`;
    else if (st.doubled) statusText = '달성 · 2배까지 받았어요';
    else if (st.granted) statusText = `달성 · +${g.points}P 받았어요`;
    else statusText = `${fmtNum(g.steps)}걸음 달성`;
    ref.status.textContent = statusText;
    ref.card.classList.toggle('done', reached);
    ref.adSlot.replaceChildren();
    if (st.granted && !st.doubled) {
      if (adRewardAvailable()) {
        const b = mkBtn(`📺 광고 보고 2배 (+${g.points}P)`, () => runDouble(g.steps, b), { className: 'primary' });
        ref.adSlot.append(b);
      } else {
        ref.adSlot.append(mk('small', 'steps-ad-note', `📱 앱(안드로이드·아이폰)에서 광고를 보면 2배(+${g.points}P)로 받을 수 있어요.`));
      }
    }
  }

  function update() {
    if (wrap.isConnected === false) return;
    const s = getStepsState();
    const top = STEP_REWARD.goals[STEP_REWARD.goals.length - 1].steps;
    bigNum.textContent = fmtNum(s.steps);
    progressSub.textContent = s.steps >= top ? `${fmtNum(top)}걸음 목표 달성` : `목표 ${fmtNum(top)}걸음까지 ${fmtNum(top - s.steps)}걸음 남았어요`;
    fill.style.width = `${Math.min(100, Math.round(s.steps / top * 1000) / 10)}%`;
    pointLine.textContent = s.known ? `내 포인트 ${fmtNum(s.balance)}P` : '기록을 준비하고 있어요…';
    goalRefs.forEach(ref => renderGoal(ref, s));
    if (motionSession) sensorMeta.textContent = `세는 중 · 이 화면에서 ${fmtNum(motionCount)}걸음 셈`;
    else if (motionCount > 0) sensorMeta.textContent = `세기 멈춤 · 이번에 ${fmtNum(motionCount)}걸음 셈`;
    else sensorMeta.textContent = '';
    sensorBtn.textContent = motionSession ? '걸음 세기 그만두기' : '걸음 세기 시작';
    sensorBtn.className = motionSession ? 'item' : 'primary';
    saveBtn.disabled = busy || syncBusy; saveBtn.style.opacity = saveBtn.disabled ? '0.55' : '';
    autoCheck(s);
  }

  /* 목표에 새로 닿았거나 신고 안 된 걸음이 500 이상 쌓이면 조용히 서버에 신고합니다. */
  function autoCheck(s) {
    if (syncBusy || busy) return;
    const u = signedInUser(deps); if (!u) return;
    const now = Date.now();
    if (now - lastAutoTry < 4000) return;
    const missed = s.goals.find(g => s.steps >= g.steps && !g.granted);
    if (missed || (s.localSteps - s.serverSteps) >= 500) { lastAutoTry = now; doSync(); }
  }

  async function doSync() {
    if (syncBusy) return null;
    const u = await ensureUser(deps);
    if (!u) { update(); return null; }
    syncBusy = true; update();
    try { const r = await syncSteps(u, deps); lastSync = Date.now(); return r; }
    finally { syncBusy = false; update(); }
  }

  async function toggleSensor() {
    if (motionSession) { try { motionSession.stop(); } catch (e) { /* 무시 */ } motionSession = null; say(deps, '걸음 세기를 멈췄어요.'); update(); return; }
    const res = await startMotionCounting({ onStep: (n) => { motionCount = n; addLocalSteps(1); } });
    if (!res.ok) {
      if (res.reason === 'unsupported') say(deps, '이 기기에서는 걸음 센서를 쓸 수 없어요. 직접 입력으로 넣어 주세요.');
      else say(deps, '걸음 센서 권한을 허용해야 걸음을 셀 수 있어요.');
      update(); return;
    }
    motionSession = res; motionCount = 0;
    say(deps, '걸음 세기를 시작해요. 휴대폰을 들고 걸어 보세요.');
    update();
  }

  async function saveManual() {
    if (busy) return;
    const raw = String(input.value || '').replace(/[^\d]/g, '');
    const v = Number(raw);
    if (!raw || !Number.isFinite(v) || v <= 0) { say(deps, '걸음 수를 숫자로 넣어 주세요.'); return; }
    const cur = readLocal().steps;
    if (v <= cur) { say(deps, `오늘 ${fmtNum(cur)}걸음은 이미 기록돼 있어요.`); input.value = ''; return; }
    busy = true;
    setLocalSteps(v);
    input.value = '';
    const r = await doSync();
    busy = false;
    if (!r) say(deps, '걸음을 기록하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
    update();
  }

  async function runDouble(goalSteps, btn) {
    if (busy) return;
    busy = true; if (btn) { btn.disabled = true; btn.textContent = '광고를 불러오고 있어요…'; }
    const res = await doubleStepGoal(goalSteps, deps);
    busy = false;
    update();
  }

  const offState = onStepsState(update);
  const dispose = () => { try { offState(); } catch (e) { /* 무시 */ } if (activeDispose === dispose) activeDispose = null; };
  activeDispose = dispose;

  update();
  doSync(); // 열면 오늘 걸음을 서버에 맞춰 신고합니다(손님 세션도 포함).
  return { redraw: update, dispose };
}
