/* 뽀송별 2.3 ♻️ 분리수거 팡! — 환경 테마 캐주얼 3매치·분리수거 퍼즐 (2027-01-02)
   ──────────────────────────────────────────────────────────────────────────────
   · 캠핑 테이블 위 접시(바구니)에 섞여 있는 재활용품을 눌러 5칸 임시 바구니(트레이)로 옮기고,
     같은 종류 3개가 모이면 '팡!' 하고 비워지는 1분 컷 퍼즐(출퇴근길 리듬).
   · 접시 아이템을 모두 비우면 스테이지 클리어 → 다음 레벨(접시 수·종류 4→6종으로 난이도 상승).
     트레이 5칸이 가득 차면 실패 → '다시 하기' · (앱) '광고 보고 1칸 비우기'.
   · 보조 도구: 되돌리기(직전 수 되돌림) · 섞기(남은 재활용품 다시 섞기) · 힌트(다음에 누를 접시 강조).
   · 보상(흑자 구조 유지):
     - 스테이지 클리어 → 이 기기 가방의 재활용 재료(bag.trashStock) +1~2개(콤보 4 이상이면 +2). 하루 5판까지.
       내 집 가구 제작·상점 교환에 바로 쓰는 쓰레기 재고(items.js addTrashStock)와 같은 값이에요.
     - 포인트는 서버(api/pposong-ad-reward.js kind:'eco_match')가 광고 시청 뒤 +1P · 하루 5회만 적립합니다.
       클라이언트에서 point 를 직접 올리지 않습니다. 웹에서는 광고를 띄울 수 없어(adRewardAvailable()===false) 안내만 보여 줍니다.
   · 새 api 파일 없음(Vercel 12함수 유지). 화면 문구는 i18n.js 사전(EXACT·PATTERNS)으로 영어 전환.
   · 순수 규칙(planLevel·createGame·pickItem·undo·shufflePlates·hintMove·applyClear)은 DOM 없이 돌아가
     tests/eco-match-230.test.mjs 에서 그대로 확인합니다. */
import { AD_REWARD, adRewardAvailable, watchAdAndClaim, popReward, getRewardStatus } from './ad-reward.js?v=10';
import { addTrashStock, trashStockOf } from './items.js?v=17';
import { playMatch, playClear, playCoin } from './sound.js?v=1';

export const ECO_MATCH = Object.freeze({
  traySize: 5,            // 임시 바구니(트레이) 5칸
  matchCount: 3,          // 같은 종류 3개 → 팡!
  goalCount: 2,           // 목표 수거함 2칸
  goalNeed: 3,            // 수거함 한 칸 = 3개
  materialDailyMax: 5,    // 하루 재료 보상(클리어) 5판까지
  materialBase: 1,        // 기본 재활용 재료 +1개
  materialBonus: 1,       // 콤보 4 이상이면 +1개 더 → 1~2개
  comboBonusAt: 4,
  maxPlates: 14,          // 접시 최대 14개(레벨 8부터)
  maxKinds: 6,            // 재활용품 종류 4 → 6종
  maxTriples: 11,         // 한 판 최대 33개
  plateMaxItems: 4,       // 접시 하나에 최대 4개
  pointsPerAd: AD_REWARD.ecoMatch.points,       // 1P (광고 1회 시청)
  pointsDailyMax: AD_REWARD.ecoMatch.dailyMax,  // 하루 5회
  storageKey: 'pposong.ecoMatch.v1',
});

/* 재활용품 6종 — 이름과 한 줄 분리수거 팁 */
export const ECO_ITEMS = Object.freeze([
  { id: 'pet', name: '페트병', tip: '💡 페트병은 라벨을 떼고 찌그러뜨려 배출해요!' },
  { id: 'can', name: '알루미늄 캔', tip: '💡 알루미늄 캔은 물로 헹군 뒤 찌그러뜨려요!' },
  { id: 'glass', name: '유리병', tip: '💡 유리병은 뚜껑을 빼고 색깔별로 모아요!' },
  { id: 'box', name: '종이상자', tip: '💡 종이상자는 테이프를 떼고 펼쳐서 접어요!' },
  { id: 'cup', name: '종이컵', tip: '💡 종이컵은 물로 헹궈 겹쳐서 버려요!' },
  { id: 'battery', name: '건전지', tip: '💡 폐건전지는 일반 쓰레기가 아니라 전용 수거함에 넣어요!' },
]);
export const ECO_KINDS = Object.freeze(ECO_ITEMS.map((it) => it.id));
const KIND_COLOR = Object.freeze({ pet: '#67c3ef', can: '#ff9a3d', glass: '#36a973', box: '#cf9550', cup: '#7fcf9a', battery: '#ffd84d' });

export function itemOf(kind) { return ECO_ITEMS.find((it) => it.id === kind) || null; }
export function itemName(kind) { const it = itemOf(kind); return it ? it.name : String(kind || ''); }
export function tipFor(kind) { const it = itemOf(kind); return it ? it.tip : ECO_ITEMS[0].tip; }

/* ── 작은 도우미 ─────────────────────────────────────────────────────────── */
export function shuffleInPlace(list, rng = Math.random) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rng() * (i + 1)));
    const t = list[i]; list[i] = list[j]; list[j] = t;
  }
  return list;
}
/* 레벨마다 같은 접시 배치가 나오도록 씨앗을 고정한 난수(테스트용) */
export function mulberry32(seed) {
  let a = (Number(seed) >>> 0) || 1;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ── 레벨 설계 ───────────────────────────────────────────────────────────── */
export function levelConfig(level) {
  const lv = Math.max(1, Math.floor(Number(level) || 1));
  const kinds = lv <= 2 ? 4 : lv <= 4 ? 5 : 6;
  const plates = Math.min(ECO_MATCH.maxPlates, 6 + lv);      // L1 7개 → L8+ 14개
  const triples = Math.min(ECO_MATCH.maxTriples, 4 + lv);    // L1 5묶음(15개) → L7+ 11묶음(33개)
  return { level: lv, kinds, plates, triples, items: triples * 3 };
}

const DISH_SPOTS = Object.freeze({
  0: [[50, 50]],
  1: [[50, 50]],
  2: [[38, 42], [62, 58]],
  3: [[50, 33], [35, 62], [65, 62]],
  4: [[36, 36], [64, 36], [36, 64], [64, 64]],
});

/* 한 레벨의 접시 배치를 만든다. 모든 종류의 개수는 3의 배수 → 아무 순서로 다 비워도 트레이가 비고,
   목표 수거함 2칸(각 3개)은 각각 정확히 한 묶음(3개)만 접시에 오릅니다. */
export function planLevel(level, rng = null) {
  const cfg = levelConfig(level);
  const rand = typeof rng === 'function' ? rng : mulberry32((0x9e3779b1 ^ Math.imul(cfg.level, 2654435761)) >>> 0);
  const kinds = ECO_KINDS.slice(0, cfg.kinds);
  const order = shuffleInPlace(kinds.slice(), rand);
  const goalKinds = order.slice(0, Math.min(ECO_MATCH.goalCount, order.length));
  const counts = {};
  kinds.forEach((k) => { counts[k] = 0; });
  goalKinds.forEach((k) => { counts[k] = ECO_MATCH.goalNeed; });
  let left = cfg.triples - goalKinds.length;
  const others = order.filter((k) => !goalKinds.includes(k));
  for (const k of others) { if (left > 0 && counts[k] === 0) { counts[k] += ECO_MATCH.matchCount; left -= 1; } }
  let guard = 0;
  while (left > 0 && others.length && guard++ < 200) {
    const k = others[Math.floor(rand() * others.length) % others.length];
    counts[k] += ECO_MATCH.matchCount; left -= 1;
  }
  const pool = [];
  for (const k of kinds) for (let i = 0; i < counts[k]; i++) pool.push(k);
  shuffleInPlace(pool, rand);
  const dish = Array.from({ length: cfg.plates }, () => []);
  for (let i = 0; i < pool.length; i++) {
    let idx;
    if (i < cfg.plates) idx = i;
    else {
      idx = Math.floor(rand() * cfg.plates) % cfg.plates;
      let tries = 0;
      while (dish[idx].length >= ECO_MATCH.plateMaxItems && tries++ < 60) idx = (idx + 1) % cfg.plates;
      if (dish[idx].length >= ECO_MATCH.plateMaxItems) idx = dish.findIndex((d) => d.length < ECO_MATCH.plateMaxItems);
    }
    dish[idx].push(pool[i]);
  }
  return {
    level: cfg.level,
    kinds,
    total: pool.length,
    goals: goalKinds.map((k) => ({ kind: k, need: ECO_MATCH.goalNeed })),
    plates: dish.map((items, i) => ({ id: 'p' + (i + 1), items })),
  };
}

/* ── 게임 상태 ───────────────────────────────────────────────────────────── */
export function createGame(level = 1, rng = null) {
  const plan = planLevel(level, rng);
  return {
    level: plan.level,
    kinds: plan.kinds.slice(),
    plates: plan.plates.map((p) => ({ id: p.id, items: p.items.slice() })),
    tray: [],
    goals: plan.goals.map((g) => ({ kind: g.kind, need: g.need, got: 0 })),
    total: plan.total,
    matched: 0,
    score: 0,
    combo: 0,
    maxCombo: 0,
    moves: 0,
    shuffles: 0,
    hints: 0,
    status: 'playing',     // 'playing' | 'clear' | 'fail'
    history: [],
    last: null,
  };
}

function snapshotOf(s) {
  return {
    plates: s.plates.map((p) => ({ id: p.id, items: p.items.slice() })),
    tray: s.tray.slice(),
    goals: s.goals.map((g) => ({ ...g })),
    matched: s.matched, score: s.score, combo: s.combo, maxCombo: s.maxCombo, moves: s.moves, status: s.status,
  };
}
function restoreOf(s, snap) {
  s.plates = snap.plates.map((p) => ({ id: p.id, items: p.items.slice() }));
  s.tray = snap.tray.slice();
  s.goals = snap.goals.map((g) => ({ ...g }));
  s.matched = snap.matched; s.score = snap.score; s.combo = snap.combo; s.maxCombo = snap.maxCombo; s.moves = snap.moves; s.status = snap.status;
}
function pushHistory(s) { s.history.push(snapshotOf(s)); if (s.history.length > 20) s.history.shift(); }

/* 같은 종류끼리 자동으로 모이게 트레이에 끼워 넣는다(같은 종류 묶음 끝에 추가). */
export function insertTray(tray, kind) {
  let at = -1;
  for (let i = tray.length - 1; i >= 0; i--) if (tray[i] === kind) { at = i; break; }
  if (at < 0) tray.push(kind); else tray.splice(at + 1, 0, kind);
  return tray;
}

export function remainingItems(state) { return state.plates.reduce((n, p) => n + p.items.length, 0); }
export function progressOf(state) {
  const total = state.total || 0;
  return { matched: state.matched, total, percent: total ? Math.round((state.matched / total) * 100) : 0 };
}

/* 접시에서 재활용품 하나를 눌러 트레이로 옮긴다. index<0 이면 접시 맨 위(마지막) 아이템. */
export function pickItem(state, plateId, index = -1) {
  if (!state || state.status !== 'playing') return { ok: false, kind: '', type: 'none' };
  const plate = state.plates.find((p) => p.id === plateId);
  if (!plate || !plate.items.length) return { ok: false, kind: '', type: 'none' };
  const i = (index == null || index < 0 || index >= plate.items.length) ? plate.items.length - 1 : index;
  const kind = plate.items[i];
  pushHistory(state);
  plate.items.splice(i, 1);
  state.moves += 1;
  insertTray(state.tray, kind);
  const inTray = state.tray.filter((x) => x === kind).length;
  let ev = { ok: true, kind, plateId, index: i, match: false, removed: 0, combo: 0, score: state.score, trayIndex: state.tray.indexOf(kind), status: state.status, type: 'move' };
  if (inTray >= ECO_MATCH.matchCount) {
    let removed = 0;
    state.tray = state.tray.filter((x) => { if (x === kind && removed < ECO_MATCH.matchCount) { removed += 1; return false; } return true; });
    state.matched += removed;
    const goal = state.goals.find((g) => g.kind === kind);
    if (goal) goal.got = Math.min(goal.need, goal.got + removed);
    state.combo += 1;
    state.maxCombo = Math.max(state.maxCombo, state.combo);
    state.score += 100 * state.combo;
    ev = { ...ev, match: true, removed, combo: state.combo, score: state.score, trayIndex: -1, type: 'match' };
  } else {
    state.combo = 0;
  }
  if (remainingItems(state) === 0 && state.tray.length === 0) { state.status = 'clear'; ev.status = 'clear'; }
  else if (state.tray.length >= ECO_MATCH.traySize) { state.status = 'fail'; ev.status = 'fail'; }
  state.last = ev;
  return ev;
}

/* 되돌리기: 직전 수(또는 섞기)를 되돌린다. 되돌릴 기록이 없거나 이미 끝났으면 false. */
export function undo(state) {
  if (!state || state.status !== 'playing' || !state.history.length) return false;
  restoreOf(state, state.history.pop());
  state.last = { ok: true, type: 'undo' };
  return true;
}

/* 섞기: 접시에 남은 재활용품을 접시별 칸 수 그대로 다시 섞어 담는다(트레이는 그대로). */
export function shufflePlates(state, rng = Math.random) {
  if (!state || state.status !== 'playing') return false;
  const counts = state.plates.map((p) => p.items.length);
  const pool = [];
  state.plates.forEach((p) => { for (const k of p.items) pool.push(k); });
  if (pool.length < 2) return false;
  pushHistory(state);
  shuffleInPlace(pool, rng);
  let at = 0;
  state.plates.forEach((p, i) => { p.items = pool.slice(at, at + counts[i]); at += counts[i]; });
  state.shuffles += 1;
  state.last = { ok: true, type: 'shuffle' };
  return true;
}

/* 힌트: 트레이에 2개 모인 종류 → 1개 모인 종류 → 남은 개수가 많은 종류 순으로 누를 아이템 하나. */
export function hintMove(state) {
  if (!state || state.status !== 'playing') return null;
  const trayCount = {};
  for (const k of state.tray) trayCount[k] = (trayCount[k] || 0) + 1;
  const plateCount = {};
  for (const p of state.plates) for (const k of p.items) plateCount[k] = (plateCount[k] || 0) + 1;
  let best = null, bestScore = -1;
  for (const p of state.plates) {
    for (let i = p.items.length - 1; i >= 0; i--) {
      const k = p.items[i], t = trayCount[k] || 0;
      const sc = (t >= ECO_MATCH.matchCount - 1 ? 100 : t * 10) + Math.min(9, plateCount[k] || 0);
      if (sc > bestScore) { bestScore = sc; best = { plateId: p.id, index: i, kind: k }; }
    }
  }
  if (best) state.hints += 1;
  state.last = best ? { ok: true, type: 'hint', ...best } : state.last;
  return best;
}

/* 클리어 보상 재료: 기본 1개 + 콤보 4 이상이면 1개 더(1~2개) */
export function materialReward(state) {
  if (!state) return 0;
  return ECO_MATCH.materialBase + (state.maxCombo >= ECO_MATCH.comboBonusAt ? ECO_MATCH.materialBonus : 0);
}

/* ── 하루 기록(레벨·재료 보상 횟수) ─────────────────────────────────────── */
export function todayString(date = new Date()) {
  try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date); }
  catch (e) { return new Date(date || Date.now()).toISOString().slice(0, 10); }
}
function defaultStorage() {
  try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; }
}
export function normalizeRecord(raw, day) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const same = r.day === day;
  const level = Math.max(1, Math.floor(Number(r.level) || 1));
  return {
    day,
    clears: same ? Math.max(0, Math.floor(Number(r.clears) || 0)) : 0,
    material: same ? Math.max(0, Math.floor(Number(r.material) || 0)) : 0,
    level,
    bestLevel: Math.max(level, Math.floor(Number(r.bestLevel) || 1)),
  };
}
export function loadRecord(day, storage = defaultStorage()) {
  let raw = null;
  try { raw = JSON.parse((storage && storage.getItem(ECO_MATCH.storageKey)) || 'null'); } catch (e) { raw = null; }
  return normalizeRecord(raw, day);
}
export function saveRecord(record, storage = defaultStorage()) {
  try { if (storage) storage.setItem(ECO_MATCH.storageKey, JSON.stringify(record)); } catch (e) { /* 저장 못 해도 게임은 계속 */ }
  return record;
}
/* 스테이지 클리어 기록: 레벨 +1 · 하루 5판까지 재료 보상 · 자정이 지나면 횟수 초기화(레벨은 유지) */
export function applyClear(record, day, level, reward = ECO_MATCH.materialBase) {
  const cur = normalizeRecord(record, day);
  const want = Math.max(0, Math.floor(Number(reward) || 0));
  const room = Math.max(0, ECO_MATCH.materialDailyMax - cur.material);
  const granted = Math.min(want, room);
  const cleared = Math.max(1, Math.floor(Number(level) || cur.level));
  return {
    material: granted,
    record: { day, clears: cur.clears + 1, material: cur.material + granted, level: cleared + 1, bestLevel: Math.max(cur.bestLevel, cleared) },
  };
}

/* ── 재활용품 캔버스 일러스트(100×100 논리 좌표) ─────────────────────────── */
function roundRect(c, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + rr, y);
  c.arcTo(x + w, y, x + w, y + h, rr);
  c.arcTo(x + w, y + h, x, y + h, rr);
  c.arcTo(x, y + h, x, y, rr);
  c.arcTo(x, y, x + w, y, rr);
  c.closePath();
}
function cuteFace(c, cx, cy, gap, r, color = '#3b2b1b') {
  c.fillStyle = 'rgba(255,138,138,.5)';
  c.beginPath(); c.arc(cx - gap * 1.75, cy + r * 1.25, r * 1.15, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.arc(cx + gap * 1.75, cy + r * 1.25, r * 1.15, 0, Math.PI * 2); c.fill();
  c.fillStyle = color;
  c.beginPath(); c.arc(cx - gap, cy, r, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.arc(cx + gap, cy, r, 0, Math.PI * 2); c.fill();
  c.strokeStyle = color; c.lineWidth = Math.max(1.4, r * 0.72); c.lineCap = 'round';
  c.beginPath(); c.arc(cx, cy + r * 1.15, gap * 0.72, 0.16 * Math.PI, 0.84 * Math.PI); c.stroke();
}
function drawPet(c) {
  c.fillStyle = '#3a86d4'; roundRect(c, 40, 8, 20, 13, 4.5); c.fill();
  c.strokeStyle = '#1f5e9e'; c.lineWidth = 2; c.stroke();
  c.fillStyle = '#d3effc'; roundRect(c, 43.5, 19, 13, 14, 3); c.fill();
  const g = c.createLinearGradient(28, 30, 72, 92);
  g.addColorStop(0, '#effaff'); g.addColorStop(.45, '#b9e5f9'); g.addColorStop(1, '#79c5ef');
  c.fillStyle = g; roundRect(c, 29, 29, 42, 62, 14); c.fill();
  c.strokeStyle = '#357aa5'; c.lineWidth = 2.4; c.stroke();
  c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2.6;
  c.beginPath(); c.moveTo(36, 38); c.lineTo(36, 46); c.stroke();
  cuteFace(c, 50, 41, 6.2, 2.4, '#234a63');
  c.fillStyle = '#ffffff'; roundRect(c, 29.5, 57, 41, 19, 4); c.fill();
  c.fillStyle = '#57b07a'; c.fillRect(36, 62, 28, 3.4); c.fillRect(36, 68, 18, 3.4);
  c.fillStyle = '#bfe0c8'; c.fillRect(58, 62, 6, 9.4);
}
function drawCan(c) {
  const g = c.createLinearGradient(28, 0, 72, 0);
  g.addColorStop(0, '#c9d4db'); g.addColorStop(.32, '#fbfdfe'); g.addColorStop(.68, '#cfd9e0'); g.addColorStop(1, '#9aa9b5');
  c.fillStyle = g; roundRect(c, 29, 24, 42, 67, 10); c.fill();
  c.strokeStyle = '#63737f'; c.lineWidth = 2.4; c.stroke();
  c.fillStyle = '#ff9a3d'; c.fillRect(30, 42, 40, 24);
  c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(30, 42, 40, 2.4); c.fillRect(30, 63.6, 40, 2.4);
  cuteFace(c, 50, 53, 6.4, 2.4, '#5a2d05');
  c.fillStyle = '#e8eef2'; c.beginPath(); c.ellipse(50, 24, 21, 6.4, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#63737f'; c.lineWidth = 2.2; c.stroke();
  c.strokeStyle = '#7b8b97'; c.lineWidth = 2.2; c.beginPath(); c.ellipse(50, 24, 6.4, 2.6, 0, 0, Math.PI * 2); c.stroke();
}
function drawGlass(c) {
  c.fillStyle = '#c98a4b'; roundRect(c, 41, 5, 18, 13, 4); c.fill(); c.strokeStyle = '#8a5624'; c.lineWidth = 2.2; c.stroke();
  const g = c.createLinearGradient(28, 0, 72, 0);
  g.addColorStop(0, '#1e7750'); g.addColorStop(.42, '#82e0a8'); g.addColorStop(1, '#1f7a52');
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(43, 18); c.lineTo(57, 18); c.lineTo(57, 31);
  c.quadraticCurveTo(70, 35, 70, 48);
  c.lineTo(70, 81); c.quadraticCurveTo(70, 92, 58, 92);
  c.lineTo(42, 92); c.quadraticCurveTo(30, 92, 30, 81);
  c.lineTo(30, 48); c.quadraticCurveTo(30, 35, 43, 31);
  c.closePath(); c.fill();
  c.strokeStyle = '#165c3c'; c.lineWidth = 2.4; c.stroke();
  c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(36, 50); c.lineTo(36, 62); c.stroke();
  c.fillStyle = '#fff8e7'; roundRect(c, 32.5, 56, 35, 20, 4.5); c.fill();
  cuteFace(c, 50, 65, 6, 2.3, '#27452f');
  c.fillStyle = '#8fd5a4'; c.fillRect(32.5, 56, 35, 2.6);
}
function drawBox(c) {
  c.fillStyle = '#c58b4a';
  c.beginPath(); c.moveTo(21, 42); c.lineTo(34, 22); c.lineTo(50, 29); c.lineTo(37, 46); c.closePath(); c.fill(); c.strokeStyle = '#8a5a28'; c.lineWidth = 2; c.stroke();
  c.beginPath(); c.moveTo(79, 42); c.lineTo(66, 22); c.lineTo(50, 29); c.lineTo(63, 46); c.closePath(); c.fill(); c.stroke();
  const g = c.createLinearGradient(0, 38, 0, 91);
  g.addColorStop(0, '#e7b97c'); g.addColorStop(1, '#bd8444');
  c.fillStyle = g; roundRect(c, 20, 39, 60, 51, 7); c.fill();
  c.strokeStyle = '#86582a'; c.lineWidth = 2.4; c.stroke();
  c.fillStyle = 'rgba(255,246,222,.9)'; c.fillRect(43, 39, 14, 11);
  c.strokeStyle = '#86582a'; c.lineWidth = 1.8; c.strokeRect(43, 39, 14, 11);
  cuteFace(c, 50, 62, 8, 2.6, '#4a2f14');
  c.fillStyle = 'rgba(90,55,20,.22)'; c.fillRect(25, 82, 50, 2);
}
function drawCup(c) {
  const g = c.createLinearGradient(0, 0, 100, 0);
  g.addColorStop(0, '#e9e2d2'); g.addColorStop(.5, '#fffefb'); g.addColorStop(1, '#ddd4c0');
  c.fillStyle = g;
  c.beginPath(); c.moveTo(27, 27); c.lineTo(73, 27); c.lineTo(64, 88); c.quadraticCurveTo(62.5, 93, 56, 93); c.lineTo(44, 93); c.quadraticCurveTo(37.5, 93, 36, 88); c.closePath(); c.fill();
  c.strokeStyle = '#9e9078'; c.lineWidth = 2.4; c.stroke();
  c.fillStyle = '#8fce9f'; c.beginPath(); c.moveTo(29, 46); c.lineTo(71, 46); c.lineTo(67, 69); c.lineTo(33, 69); c.closePath(); c.fill();
  c.fillStyle = '#6fb585'; c.fillRect(31.5, 46, 37, 2.4);
  cuteFace(c, 50, 58, 6.4, 2.4, '#1f4a35');
  c.fillStyle = '#e5ddca'; roundRect(c, 24, 18, 52, 11, 5.5); c.fill(); c.strokeStyle = '#9e9078'; c.lineWidth = 2.2; c.stroke();
}
function drawBattery(c) {
  c.fillStyle = '#e3a53c'; roundRect(c, 43, 6, 14, 11, 3); c.fill(); c.strokeStyle = '#8a5c14'; c.lineWidth = 2; c.stroke();
  c.fillStyle = '#eab249'; roundRect(c, 30, 15, 40, 13, 4.5); c.fill(); c.strokeStyle = '#8a5c14'; c.lineWidth = 2.2; c.stroke();
  const g = c.createLinearGradient(30, 0, 70, 0);
  g.addColorStop(0, '#1c5540'); g.addColorStop(.42, '#3d9a6f'); g.addColorStop(1, '#14402d');
  c.fillStyle = g; roundRect(c, 30, 26, 40, 65, 9); c.fill(); c.strokeStyle = '#0e3122'; c.lineWidth = 2.4; c.stroke();
  c.fillStyle = '#ffe066';
  c.beginPath(); c.moveTo(55, 33); c.lineTo(41, 58); c.lineTo(48.5, 58); c.lineTo(44, 79); c.lineTo(60, 51); c.lineTo(51.5, 51); c.closePath(); c.fill();
  c.fillStyle = 'rgba(255,255,255,.25)'; roundRect(c, 34, 31, 5, 55, 2.5); c.fill();
}
export function drawEcoItemOn(ctx, kind) {
  if (!ctx) return;
  try {
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (kind === 'pet') drawPet(ctx);
    else if (kind === 'can') drawCan(ctx);
    else if (kind === 'glass') drawGlass(ctx);
    else if (kind === 'box') drawBox(ctx);
    else if (kind === 'cup') drawCup(ctx);
    else if (kind === 'battery') drawBattery(ctx);
    ctx.restore();
  } catch (e) { try { ctx.restore(); } catch (_) { /* 무시 */ } }
}
/* canvas 에 재활용품 하나를 그린다. size 가 숫자면 px, 문자열이면 CSS 길이(예: '100%'). */
export function drawEcoItem(canvas, kind, size = 48) {
  if (!canvas || typeof canvas.getContext !== 'function') return false;
  const dpr = Math.min(3, (typeof window !== 'undefined' && window.devicePixelRatio) || 2);
  const px = Math.max(32, Math.round((typeof size === 'number' ? size : 64) * dpr));
  try { canvas.width = px; canvas.height = px; if (canvas.style) { canvas.style.width = typeof size === 'string' ? size : size + 'px'; canvas.style.height = typeof size === 'string' ? size : size + 'px'; } } catch (e) { /* 무시 */ }
  let ctx = null;
  try { ctx = canvas.getContext('2d'); } catch (e) { ctx = null; }
  if (!ctx) return false;
  try { if (typeof ctx.setTransform === 'function') ctx.setTransform(px / 100, 0, 0, px / 100, 0, 0); } catch (e) { /* 무시 */ }
  drawEcoItemOn(ctx, kind);
  return true;
}

/* ── 화면(모달) ──────────────────────────────────────────────────────────── */
function h(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

export function mountEcoMatch(host, deps = {}) {
  if (!host) return null;
  const d = deps || {};
  const dayOf = () => (typeof d.day === 'function' ? d.day() : (d.day || todayString()));
  let day = dayOf();
  let record = loadRecord(day);
  let state = null;
  let overlay = '';           // '' | 'clear' | 'fail'
  let clearInfo = null;       // { level, reward, granted, stock, score, maxCombo }
  let currentTip = ECO_ITEMS[0].tip;
  let hintPlate = '', hintIndex = -1, hintTimer = 0;
  let busy = false;
  let closed = false;

  function newGame(level) {
    const lv = Math.max(1, Math.floor(Number(level) || 1));
    state = createGame(lv, mulberry32(((Date.now() ^ Math.imul(lv, 7919)) >>> 0) || 1));
    overlay = '';
    clearInfo = null;
    hintPlate = ''; hintIndex = -1;
    currentTip = state.goals.length ? tipFor(state.goals[0].kind) : ECO_ITEMS[0].tip;
  }
  newGame(record.level || 1);

  host.replaceChildren();
  host.hidden = false;
  const shell = h('div', 'em-shell');
  host.append(shell);

  function canvasFor(kind, size) {
    const cv = h('canvas', 'em-ico');
    cv.setAttribute('aria-hidden', 'true');
    drawEcoItem(cv, kind, size);
    return cv;
  }

  function closeSelf() {
    if (closed) return;
    closed = true;
    clearTimeout(hintTimer);
    try { host.replaceChildren(); } catch (e) { /* 무시 */ }
    if (typeof d.onClose === 'function') d.onClose();
  }

  function onPick(plateId, index) {
    if (closed || busy || overlay || state.status !== 'playing') return null;
    const ev = pickItem(state, plateId, index);
    if (!ev.ok) return null;
    hintPlate = ''; hintIndex = -1;
    clearTimeout(hintTimer);
    if (ev.match) currentTip = tipFor(ev.kind);
    /* 2.4 사운드 팩: 3매치 '팡!' 과 콤보 상승음 · 클리어 멜로디 */
    if (ev.match) playMatch(ev.combo);
    if (ev.status === 'clear') finishClear();
    else if (ev.status === 'fail') { overlay = 'fail'; if (typeof d.notify === 'function') d.notify('🧺 바구니가 가득 찼어요! 다시 해볼까요?'); }
    render();
    if (ev.match) burst(ev.kind, ev.combo);
    return ev;
  }

  function finishClear() {
    day = dayOf();
    const reward = materialReward(state);
    const out = applyClear(record, day, state.level, reward);
    record = out.record;
    saveRecord(record);
    let stock = 0;
    if (out.material > 0 && d.bag) {
      try { addTrashStock(d.bag, out.material); if (typeof d.storeBag === 'function') d.storeBag(); stock = trashStockOf(d.bag); }
      catch (e) { console.warn('[eco-match] 재활용 재료 적립 실패', e && e.message); }
    } else if (d.bag) {
      try { stock = trashStockOf(d.bag); } catch (e) { /* 무시 */ }
    }
    clearInfo = { level: state.level, reward, granted: out.material, stock, score: state.score, maxCombo: state.maxCombo };
    overlay = 'clear';
    playClear();
    if (typeof d.notify === 'function') {
      if (out.material > 0) d.notify(`🎉 분리수거 팡 클리어! ♻️ 재활용 재료 +${out.material}개`);
      else d.notify('🎉 분리수거 팡 클리어! 오늘의 재료 보상은 다 받았어요');
    }
  }

  function onUndo() {
    if (closed || busy || overlay) return false;
    const ok = undo(state);
    if (ok) { hintPlate = ''; hintIndex = -1; render(); }
    return ok;
  }
  function onShuffle() {
    if (closed || busy || overlay) return false;
    const ok = shufflePlates(state, Math.random);
    if (ok) { hintPlate = ''; hintIndex = -1; render(); }
    return ok;
  }
  function onHint() {
    if (closed || busy || overlay) return null;
    const mv = hintMove(state);
    if (!mv) return null;
    hintPlate = mv.plateId; hintIndex = mv.index;
    render();
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => { hintPlate = ''; hintIndex = -1; if (!closed) render(); }, 2600);
    return mv;
  }
  function nextLevel() {
    if (closed) return;
    overlay = ''; clearInfo = null;
    newGame(record.level || 1);
    render();
  }
  function retry() {
    if (closed) return;
    overlay = ''; clearInfo = null;
    newGame(state ? state.level : 1);
    render();
  }

  /* 스테이지 클리어: 광고(보상형) 1회 시청 → 서버(kind:'eco_match')가 +1P · 하루 5회 */
  async function claimEcoPoint() {
    if (closed || busy) return { ok: false, reason: 'busy' };
    busy = true; render();
    let res = null;
    try { res = await watchAdAndClaim('eco_match', d.rewardDeps || d); } catch (e) { res = { ok: false, reason: 'error' }; }
    busy = false;
    if (res && res.ok) {
      const got = Number((res.result || {}).granted) || ECO_MATCH.pointsPerAd;
      playCoin();
      try { popReward(`+${got}P! ♻️`, '분리수거 팡 클리어 보상'); } catch (e) { /* 무시 */ }
    }
    if (!closed) render();
    return res || { ok: false, reason: 'error' };
  }

  /* 실패: 광고 1회 시청 → 트레이에서 가장 적게 모인 칸 하나를 비우고 이어서 */
  async function clearSlotWithAd() {
    if (closed || busy) return { ok: false, reason: 'busy' };
    busy = true; render();
    let res = null;
    try { res = await watchAdAndClaim('ad', d.rewardDeps || d); } catch (e) { res = { ok: false, reason: 'error' }; }
    busy = false;
    if (res && res.ok) {
      if (state && state.tray.length) {
        const counts = {};
        state.tray.forEach((k) => { counts[k] = (counts[k] || 0) + 1; });
        let pickKind = state.tray[state.tray.length - 1], least = 99;
        for (const k of state.tray) { if (counts[k] < least) { least = counts[k]; pickKind = k; } }
        state.tray.splice(state.tray.lastIndexOf(pickKind), 1);
        state.status = 'playing';
        state.combo = 0;
        state.history = [];
      }
      overlay = '';
      const got = Number((res.result || {}).granted) || AD_REWARD.pointsPerAd;
      playCoin();
      try { popReward(`+${got}P! 📺`, '바구니 1칸 비우기'); } catch (e) { /* 무시 */ }
      if (typeof d.notify === 'function') d.notify('🧺 바구니 1칸을 비웠어요! 이어서 정리해요');
    }
    if (!closed) render();
    return res || { ok: false, reason: 'error' };
  }

  function burst(kind, combo) {
    const fx = shell.querySelector('.em-fx'); if (!fx) return;
    const tr = shell.querySelector('.em-tray');
    if (tr && tr.getBoundingClientRect && shell.getBoundingClientRect) {
      try {
        const a = tr.getBoundingClientRect(), b = shell.getBoundingClientRect();
        if (a.width > 0 && b.width > 0) { fx.style.left = (a.left - b.left + a.width / 2) + 'px'; fx.style.top = (a.top - b.top + a.height / 2) + 'px'; }
      } catch (e) { /* 무시 */ }
    }
    const color = KIND_COLOR[kind] || '#ffd166';
    for (let i = 0; i < 12; i++) {
      const p = h('i', 'em-p');
      const ang = (Math.PI * 2 * i) / 12 + Math.random() * 0.6;
      const dist = 46 + Math.random() * 54;
      p.style.setProperty('--dx', Math.round(Math.cos(ang) * dist) + 'px');
      p.style.setProperty('--dy', Math.round(Math.sin(ang) * dist) + 'px');
      p.style.background = color;
      p.style.animationDelay = (i * 7) + 'ms';
      fx.append(p);
    }
    fx.append(h('b', 'em-pop', '팡!'));
    if (combo >= 2) fx.append(h('b', 'em-combo', `콤보 ×${combo}`));
  }

  function goalCard(g) {
    const done = g.got >= g.need;
    const gi = h('div', 'em-goal' + (done ? ' done' : ''));
    gi.dataset.kind = g.kind;
    gi.append(canvasFor(g.kind, 44));
    const info = h('div', 'em-goal-info');
    const nameRow = h('div', 'em-goal-name');
    nameRow.append(h('strong', '', itemName(g.kind)), h('span', 'em-need', `×${g.need}`));
    const dots = h('div', 'em-dots');
    for (let i = 0; i < g.need; i++) dots.append(h('i', i < g.got ? 'on' : ''));
    info.append(nameRow, dots);
    gi.append(info);
    return gi;
  }

  function trayBar() {
    const wrap = h('section', 'em-traybar'); wrap.setAttribute('aria-label', '임시 바구니');
    wrap.append(h('span', 'em-tray-label', '임시 바구니'));
    const counts = {};
    state.tray.forEach((k) => { counts[k] = (counts[k] || 0) + 1; });
    const near = state.tray.length >= ECO_MATCH.traySize - 1;
    const tray = h('div', 'em-tray' + (near ? ' near' : ''));
    for (let i = 0; i < ECO_MATCH.traySize; i++) {
      const kind = state.tray[i] || '';
      const pair = kind && counts[kind] >= ECO_MATCH.matchCount - 1;
      const s = h('div', 'em-slot' + (kind ? ' filled' : '') + (pair ? ' pair' : ''));
      s.dataset.slot = String(i + 1);
      if (kind) s.append(canvasFor(kind, 38));
      tray.append(s);
    }
    wrap.append(tray);
    return wrap;
  }

  function tableEl() {
    const table = h('div', 'em-table');
    state.plates.forEach((p) => {
      const n = p.items.length;
      const plate = h('button', 'em-plate' + (n ? '' : ' empty') + (p.id === hintPlate ? ' hinted' : ''));
      plate.type = 'button';
      plate.dataset.plate = p.id;
      plate.setAttribute('aria-label', n ? `${n}개 접시` : '빈 접시');
      const dish = h('div', 'em-dish');
      const spots = DISH_SPOTS[n] || DISH_SPOTS[0];
      const cs = n >= 4 ? '36%' : n === 3 ? '40%' : n === 2 ? '47%' : '56%';
      p.items.forEach((kind, i) => {
        const at = spots[i % spots.length];
        const it = h('span', 'em-item' + (p.id === hintPlate && i === hintIndex ? ' em-hint' : ''));
        it.dataset.kind = kind;
        it.dataset.plate = p.id;
        it.dataset.index = String(i);
        it.style.left = at[0] + '%';
        it.style.top = at[1] + '%';
        it.style.width = cs;
        it.style.height = cs;
        it.append(canvasFor(kind, '100%'));
        dish.append(it);
      });
      plate.append(dish);
      plate.addEventListener('click', (ev) => {
        const t = ev && ev.target && ev.target.closest ? ev.target.closest('.em-item') : null;
        onPick(p.id, t ? Number(t.dataset.index) : -1);
      });
      table.append(plate);
    });
    return table;
  }

  function clearCard() {
    const c = clearInfo || { level: state.level, granted: 0, reward: 0, stock: 0, score: state.score, maxCombo: state.maxCombo };
    const card = h('div', 'em-card em-card-clear');
    card.append(h('div', 'em-card-badge', '🎉'));
    card.append(h('h2', 'em-card-title', '분리수거 완료!'));
    const sub = h('p', 'em-card-sub');
    sub.append(h('span', '', `레벨 ${c.level} 클리어`), h('span', '', '·'), h('span', '', `⭐ ${c.score}`), h('span', '', '·'), h('span', '', `최고 콤보 ×${c.maxCombo}`));
    card.append(sub);
    const rewards = h('div', 'em-rewards');
    if (c.granted > 0) {
      rewards.append(h('span', 'em-reward on', `♻️ 재활용 재료 +${c.granted}개`));
      if (c.stock > 0) rewards.append(h('span', 'em-reward', `보유 쓰레기 ${c.stock}개`));
    } else {
      rewards.append(h('span', 'em-reward off', '오늘의 재료 보상은 다 받았어요. 내일 또 받아요!'));
    }
    card.append(rewards);
    card.append(h('p', 'em-card-tip', currentTip));
    card.append(adBox('eco'));
    const actions = h('div', 'em-card-actions');
    const next = h('button', 'em-btn primary', '다음 레벨 →'); next.type = 'button'; next.addEventListener('click', nextLevel);
    const closeB = h('button', 'em-btn', '닫기'); closeB.type = 'button'; closeB.addEventListener('click', closeSelf);
    actions.append(next, closeB);
    card.append(actions);
    return card;
  }

  function failCard() {
    const card = h('div', 'em-card em-card-fail');
    card.append(h('div', 'em-card-badge fail', '🧺'));
    card.append(h('h2', 'em-card-title', '바구니가 가득 찼어요!'));
    card.append(h('p', 'em-card-sub', '같은 재활용품 3개를 모으면 팡! 하고 비워져요.'));
    card.append(adBox('slot'));
    const actions = h('div', 'em-card-actions');
    const again = h('button', 'em-btn primary', '다시 하기'); again.type = 'button'; again.addEventListener('click', retry);
    const quit = h('button', 'em-btn', '나가기'); quit.type = 'button'; quit.addEventListener('click', closeSelf);
    actions.append(again, quit);
    card.append(actions);
    return card;
  }

  /* 광고 자리: 'eco' = 클리어 후 +1P(하루 5회) · 'slot' = 실패 후 1칸 비우기(기존 kind:'ad') */
  function adBox(mode) {
    const box = h('div', 'em-ad');
    if (!adRewardAvailable()) {
      box.append(h('small', 'em-ad-note', mode === 'eco' ? '앱에서 광고를 보면 +1P를 받을 수 있어요' : '앱에서 광고를 보면 바구니 1칸을 비울 수 있어요'));
      return box;
    }
    if (mode === 'eco') {
      const st = getRewardStatus();
      const em = st && st.ecoMatch ? st.ecoMatch : null;
      const remaining = em && typeof em.remaining === 'number' ? em.remaining : ECO_MATCH.pointsDailyMax;
      if (remaining > 0) {
        const btn = h('button', 'em-btn em-ad-btn', busy ? '광고 여는 중…' : `📺 광고 보고 +${ECO_MATCH.pointsPerAd}P 받기`);
        btn.type = 'button'; btn.disabled = busy;
        btn.addEventListener('click', () => { claimEcoPoint(); });
        box.append(btn, h('small', 'em-ad-note', `오늘 ${ECO_MATCH.pointsDailyMax - remaining}/${ECO_MATCH.pointsDailyMax}회 받았어요`));
      } else {
        box.append(h('small', 'em-ad-note', '오늘 분리수거 광고 보상은 다 받았어요. 내일 다시 받아요!'));
      }
    } else {
      const btn = h('button', 'em-btn em-ad-btn', busy ? '광고 여는 중…' : '📺 광고 보고 1칸 비우기');
      btn.type = 'button'; btn.disabled = busy;
      btn.addEventListener('click', () => { clearSlotWithAd(); });
      box.append(btn);
    }
    return box;
  }

  function render() {
    if (closed) return;
    shell.replaceChildren();
    const prog = progressOf(state);

    /* 상단: 닫기 · 레벨 표지판(진행 바) · 점수 */
    const top = h('header', 'em-top');
    const close = h('button', 'em-close', '✕'); close.type = 'button'; close.setAttribute('aria-label', '닫기'); close.addEventListener('click', closeSelf);
    const sign = h('div', 'em-sign');
    sign.append(h('span', 'em-sign-rope'));
    const board = h('div', 'em-board');
    board.append(h('strong', 'em-level', `레벨 ${state.level}`));
    const bar = h('div', 'em-bar'); const fill = h('i'); fill.style.width = prog.percent + '%'; bar.append(fill);
    board.append(bar, h('small', 'em-progress', `${state.matched}/${state.total}`));
    sign.append(board);
    const score = h('div', 'em-score'); score.append(h('span', '', '⭐'), h('b', '', String(state.score)));
    top.append(close, sign, score);

    /* 목표 수거함 2칸 */
    const goals = h('section', 'em-goals'); goals.setAttribute('aria-label', '목표 수거함');
    state.goals.forEach((g) => goals.append(goalCard(g)));

    /* 접시 테이블 */
    const table = tableEl();

    /* 한 줄 분리수거 팁 */
    const tipbar = h('div', 'em-tipbar');
    tipbar.append(h('span', 'em-tip', currentTip));

    /* 보조 버튼 3개 */
    const tools = h('footer', 'em-tools');
    const mkTool = (emoji, label, fn, disabled) => {
      const b = h('button', 'em-tool' + (disabled ? ' off' : ''));
      b.type = 'button'; b.disabled = !!disabled;
      b.append(h('span', 'em-tool-ico', emoji), h('small', '', label));
      b.addEventListener('click', fn);
      return b;
    };
    tools.append(
      mkTool('↩️', '되돌리기', onUndo, !state.history.length || !!overlay),
      mkTool('🔀', '섞기', onShuffle, !!overlay),
      mkTool('💡', '힌트', onHint, !!overlay),
    );

    const fx = h('div', 'em-fx'); fx.setAttribute('aria-hidden', 'true');

    shell.append(top, goals, trayBar(), table, tipbar, tools, fx);
    if (overlay) {
      const ov = h('div', 'em-overlay');
      ov.append(overlay === 'clear' ? clearCard() : failCard());
      shell.append(ov);
    }
  }

  render();

  return {
    close: closeSelf,
    render,
    get state() { return state; },
    get record() { return record; },
    get overlay() { return overlay; },
    pick: onPick, undo: onUndo, shuffle: onShuffle, hint: onHint,
    nextLevel, retry, claimEcoPoint, clearSlotWithAd,
  };
}
