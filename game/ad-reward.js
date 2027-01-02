/* 뽀송별 보상형 광고·오토 포인트 (1.0.4 · 2026-12-27 / 앱 시작 시 SDK 초기화·미리 불러오기 2026-12-31) — 웹 game/ 과 앱 www/ 에 같은 파일입니다.
   ──────────────────────────────────────────────────────────────────────
   · 포인트를 주는 곳(2027-01-01 흑자 단가 · 1P = 1원): ① 미션 사진 인증 완료(기본 2P, 서버 ecoquest/api/pposong-verify.js)
     ② 보상형 광고 1회 시청(2P, 하루 5회 한도) ③ 자동 수확 부스트(광고 1회 → 2P + 3시간, 1시간마다 +1P 자동 적립 = 한 번에 최대 5P)
   · 미션 2배: 인증 후 광고를 보면 +2P 더(총 4P). 토끼 자동 산책: 광고를 보면 10분 동안 산책 속도가 빨라져요(광고 보상 2P).
   · 쓰레기 줍깅 한 바퀴(10/10) 완주: '광고 보고 +2P 받기' → 광고 시청·종료 뒤 +2P(kind 'trash', 하루 3회).
   · 흑자 단가 근거: 2027-01-01 AdMob 실측 보상형 1회당 약 15~16원(US$0.011) → 광고 1회 지급은 최대 5P(부스트 포함)로 묶어 순이익을 남깁니다.
     광고 1회로 5P를 넘겨 주는 자리는 없습니다(포인트 적립 코드 전수 점검).
   · 전자영수증(내 지갑)에는 우리 포인트를 얹지 않습니다(기술원 10원 제도 그대로).
   · 클라이언트는 포인트를 직접 쓰지 않습니다. 서버(/api/pposong-ad-reward)가 트랜잭션으로 적립·차감합니다.
   · 웹 브라우저에서는 AdMob 광고를 띄울 수 없으므로(adRewardAvailable() === false) 광고 버튼을 숨기고
     '앱에서 광고를 보면 …' 안내만 보여 줍니다. 앱(Android·iOS)에서는 실제 보상형 광고가 뜹니다.
   · 뽀송별은 만 14세 미만도 쓰는 앱 → 아동 대상 광고(tagForChildDirectedTreatment:true)와
     비개인화 광고(npa:true)만 씁니다. 맞춤 광고·IDFA/ATT(requestTrackingAuthorization)는 요청하지 않습니다.
   · 숫자는 모두 아래 AD_REWARD 한 곳에서 바꿉니다. 서버 ecoquest/api/pposong-ad-reward.js 의 REWARD·SHOP 과 같은 값이어야 합니다.
*/
export const AD_REWARD = Object.freeze({
  enabled: true, // 1.0.4: 켬. 앱(Android·iOS)에서 AdMob 플러그인이 있을 때만 광고 버튼이 보입니다.
  testMode: false, // 1.0.4 스토어 제출: 실제 AdMob 광고(프로덕션 광고 단위). 검증할 때만 true(Google 테스트 광고)로 바꿉니다.
  publisherId: 'pub-5642056067207123', // AdMob 게시자 ID — app-ads.txt 에 들어감
  appId: {
    android: 'ca-app-pub-5642056067207123~6638263092', // kr.ecoquest.app → AndroidManifest admob_app_id
    ios: 'ca-app-pub-5642056067207123~9671620545',     // Puffstar 뽀송별 (6848208844) → Info.plist GADApplicationIdentifier
  },
  adUnitId: {
    android: 'ca-app-pub-5642056067207123/1217223488', // Puffstar_Android_Rewarded_Point (보상형)
    ios: 'ca-app-pub-5642056067207123/6604960731',     // Puffstar_iOS_Rewarded_Point (보상형)
  },
  /* 아동 대상 정책(2026-12-27 확정) — 만 14세 미만 이용 앱. 맞춤 광고·IDFA/ATT 추적 미사용. */
  tagForChildDirectedTreatment: true,
  nonPersonalizedAds: true,
  pointsPerAd: 2,        // 2027-01-01 흑자 단가: 광고 1회 시청 보상 2P — 2027-01-02(1.6.0) 하루 20회 한도(최대 40P/일)
  dailyLimit: 20,        // 1.6.0(2027-01-02) 사용자 지시 "10포인트에서 안 오르는데 계속 오르게" — 하루 5회 → 20회(최대 40P/일). 서버 REWARD.dailyLimit 와 같은 값
  adCooldownSec: 20,     // 1.6.0: 연속 시청 최소 쿨타임 20초(무효 트래픽·계정 정지 방지). 서버 REWARD.adCooldownSec 와 같은 값
  missionBasePoints: 2,  // 미션 인증 기본 2P (광고 없음)
  missionDoubleBonus: 2, // 미션 2배(광고 1회) 추가분 +2P → 총 4P — 광고 1회 지급 상한 5P 안
  boost: { hours: 3, pointsPerHour: 1 },             // 자동 수확 부스트: 광고 1회 → 2P + 3시간 동안 1시간마다 +1P = 한 번에 최대 5P
  autoWalkBoost: { minutes: 10, speed: 1.75 },        // 토끼 자동 산책: 광고 1회 → 10분 동안 산책 속도 1.75배
  /* 2026-12-29: 앱 진입 App Open 광고 자리 — AdMob 콘솔에서 App Open 광고 단위를 만들어 아래 adUnitId 를 넣고
     enabled: true 로 바꾸면 켜집니다. 지금은 광고 단위가 없어 꺼져 있고, 빈도 제한은 4시간에 한 번·하루 첫 진입 위주입니다.
     (뽀송별 본앱에는 잠금화면 광고를 넣지 않습니다 — Google Play 정책상 별도 잠금화면 전용 앱이 필요해요.) */
  appOpen: { enabled: false, adUnitId: { android: '', ios: '' }, minIntervalMs: 4 * 60 * 60 * 1000 },
  /* 2027-01-01(1.2.0) 사용자 확정: 쓰레기 줍깅 한 바퀴(10/10)를 다 주우면 '광고 보고 +2P 받기' 버튼 →
     광고를 끝까지 보고 닫힌 뒤에만 서버(kind:'trash')가 +2P 적립. 하루 3회까지(일반 광고 5회 한도와 따로).
     1P=1원 흑자 단가 — 광고 1회 지급 2P (광고 1회 수익권 안). 서버 pposong-ad-reward.js REWARD.trashRound* 와 같은 값. */
  trashRoundReward: { points: 2, dailyMax: 3 },
  /* 2027-01-01(1.3.0): 오늘의 1줄 환경 퀴즈 — 정답이면 +1P, 하루 1회, 광고 없음(일반 광고 한도와 따로).
     서버(api/pposong-ad-reward.js kind:'quiz')가 오늘의 문제·정답을 직접 확인하고 적립합니다.
     틀렸을 때의 '광고 보고 힌트·재도전'은 기존 kind:'ad'(2P · 하루 5회)를 그대로 씁니다. 서버 REWARD.quiz* 와 같은 값. */
  quiz: { points: 1, dailyMax: 1 },
  /* 2027-01-02(1.4.0): 매일 출석체크 — 7일 스트릭. 1~6일차 +1P, 7일차 +3P, 하루 1회(KST), 광고 없음.
     앱의 '광고 보고 2배' 보너스는 기존 kind:'ad'(+2P · 하루 5회)를 그대로 씁니다. 서버 REWARD.checkin* 와 같은 값. */
  checkin: { points: 1, day7Points: 3, cycleDays: 7, dailyMax: 1 },
  /* 2027-01-02(2.3): ♻️ 분리수거 팡! — 스테이지 클리어 뒤 광고 1회 시청 → +1P, 하루 5회까지(일반 광고 한도와 따로).
     서버(api/pposong-ad-reward.js kind:'eco_match')가 적립하고, 클라이언트는 포인트를 직접 바꾸지 않습니다. */
  ecoMatch: { points: 1, dailyMax: 5 },
  co2PerPointG: 0.59, // 참고 환산값(전자영수증 1건 0.59gCO₂e, 한국환경공단 공개 기준) — 공식 기준 아님, '추정' 라벨로만 표시
  claimUrl: 'https://eco-quest.kr/api/pposong-ad-reward',
});

/* 앱 안 디지털 상점(포인트 전용 · 현금·실물 없음). 서버 SHOP 목록·가격과 같은 값. */
export const SHOP_ITEMS = Object.freeze([
  { id: 'shop-mat', name: '별빛 돗자리', emoji: '🌟', price: 30, desc: '별빛이 반짝이는 돗자리 — 내 쉼터에 놓을 수 있어요' },
  { id: 'shop-lamp', name: '달빛 조명', emoji: '🌙', price: 50, desc: '은은한 달빛으로 쉼터를 밝혀 주는 조명' },
  { id: 'shop-chair', name: '구름 의자', emoji: '☁️', price: 80, desc: '폭신한 구름처럼 생긴 의자' },
]);

const USAGE_KEY = 'pposong.adReward.usage';     // {uid, day, count} — 버튼 표시용. 기준은 서버
const PENDING_KEY = 'pposong.adReward.pending'; // {uid, day, claimId, body} — 광고는 봤는데 적립이 밀린 건
const AD_LAST_KEY = 'pposong.adReward.lastAdAt'; // 1.6.0: 마지막 광고 보상 시각(ms) — 연속 시청 쿨타임 20초
/* 1.6.0(2027-01-02) 사용자 지시 "한도 채웠는데 광고가 계속 나오면 안 되지" — 한도·쿨타임 안내 한곳 */
export const AD_LIMIT_TEXT = '오늘 광고 보상을 모두 받았어요. 내일 다시 만나요!';
export const AD_COOLDOWN_TEXT = '광고는 연속으로 보지 말고 잠시 뒤 다시 시도해 주세요.';
export const AD_DONE_TEXT = '오늘 완료 · 내일 다시';
const PLACEMENT = 'pposong_ad_reward';

function capGlobal() { try { return (typeof window !== 'undefined' && window.Capacitor) || null; } catch (e) { return null; } }
function platform() {
  const c = capGlobal();
  try { return c && typeof c.getPlatform === 'function' ? c.getPlatform() : String((c && c.platform) || 'web'); } catch (e) { return 'web'; }
}
/* 네이티브에 AdMob 플러그인이 실려 있을 때만 Capacitor 프록시를 만듭니다(별도 번들러 불필요). */
function admob() {
  const c = capGlobal(); if (!c) return null;
  try {
    const p = c.Plugins && c.Plugins.AdMob;
    if (p && typeof p.prepareRewardVideoAd === 'function') return p;
    if (typeof c.registerPlugin === 'function' && typeof c.isPluginAvailable === 'function' && c.isPluginAvailable('AdMob')) return c.registerPlugin('AdMob');
  } catch (e) { console.warn('[ad-reward] AdMob 플러그인을 찾지 못했어요', e && e.message); }
  return null;
}
function hasRealUnitId(id) { return typeof id === 'string' && id.length > 10 && !/X{4,}/.test(id); }

/* 광고를 띄울 수 있는 상태인지 — 웹에서는 항상 false. */
export function adRewardAvailable() {
  if (!AD_REWARD.enabled) return false;
  const pf = platform();
  if (pf !== 'ios' && pf !== 'android') return false;
  if (!hasRealUnitId(AD_REWARD.adUnitId[pf])) return false;
  return !!admob();
}

export function kstDay() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
function readJSON(key) { try { const v = JSON.parse(localStorage.getItem(key) || ''); return v && typeof v === 'object' ? v : null; } catch (e) { return null; } }
function writeJSON(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* 저장 못 해도 화면은 계속 */ } }
function readUsage(uid) {
  const today = kstDay(), u = readJSON(USAGE_KEY);
  if (!u || u.uid !== uid || u.day !== today) return { uid, day: today, count: 0 };
  return { uid, day: today, count: Math.max(0, Number(u.count) || 0) };
}
function writeUsage(uid, count) { writeJSON(USAGE_KEY, { uid, day: kstDay(), count: Math.max(0, Number(count) || 0) }); }
function readPending(uid) { const p = readJSON(PENDING_KEY); return p && p.uid === uid && p.day === kstDay() && p.claimId ? p : null; }
function writePending(uid, claimId, body) { writeJSON(PENDING_KEY, { uid, day: kstDay(), claimId, body: body || {}, at: Date.now() }); }
function clearPending() { try { localStorage.removeItem(PENDING_KEY); } catch (e) { /* 무시 */ } }
function newClaimId() {
  try { if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID().replace(/-/g, ''); } catch (e) { /* 무시 */ }
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

/* ── 보상 상태(모듈 하나로 공유) ─────────────────────────────────────────── */
let rewardStatus = {
  known: false, balance: 0, todayCount: 0, dailyLimit: AD_REWARD.dailyLimit,
  remaining: AD_REWARD.dailyLimit, pointsPerAd: AD_REWARD.pointsPerAd,
  trashRound: { points: AD_REWARD.trashRoundReward.points, dailyMax: AD_REWARD.trashRoundReward.dailyMax, todayCount: 0, remaining: AD_REWARD.trashRoundReward.dailyMax },
  quiz: { points: AD_REWARD.quiz.points, dailyMax: AD_REWARD.quiz.dailyMax, todayCount: 0, solved: false, quizSolved: '', remaining: AD_REWARD.quiz.dailyMax },
  checkin: { pointsPerDay: AD_REWARD.checkin.points, day7Points: AD_REWARD.checkin.day7Points, cycleDays: AD_REWARD.checkin.cycleDays, done: false, day: 1, streak: 0, reward: AD_REWARD.checkin.points, nextDay: 1, nextReward: AD_REWARD.checkin.points },
  ecoMatch: { points: AD_REWARD.ecoMatch.points, dailyMax: AD_REWARD.ecoMatch.dailyMax, todayCount: 0, remaining: AD_REWARD.ecoMatch.dailyMax },
  boost: { active: false, since: 0, until: 0, ticks: 0, maxTicks: 0, pointsPerHour: AD_REWARD.boost.pointsPerHour },
};
const statusListeners = new Set();
export function getRewardStatus() { return rewardStatus; }
export function onRewardStatus(fn) { statusListeners.add(fn); return () => statusListeners.delete(fn); }
/* 1.6.0(2027-01-02): 광고를 띄우기 전에 한도부터 본다 — 한도(하루 20회)·줍깅 3회를 다 채웠으면
   showRewardVideoAd 를 절대 부르지 않습니다(광고는 나오는데 포인트는 안 오르는 버그 방지).
   돌려줄 값: 'limit' 이면 한도 초과, '' 이면 광고를 볼 수 있음. */
export function adBlockReason(kind = 'ad', deps = {}) {
  const s = deps && typeof deps.getSession === 'function' ? (deps.getSession() || {}) : {};
  const u = s.user || null;
  const st = rewardStatus;
  const same = !!(st && st.known && u && st.uid === u.uid);
  if (kind === 'trash') {
    if (same && Number(st.trashRound && st.trashRound.remaining) <= 0) return 'limit';
    return '';
  }
  if (kind === 'eco_match') {
    if (same && Number(st.ecoMatch && st.ecoMatch.remaining) <= 0) return 'limit';
    return '';
  }
  if (same && Number(st.remaining) <= 0) return 'limit';
  if (u) {
    const usage = readUsage(u.uid);
    if (usage.count >= AD_REWARD.dailyLimit) return 'limit';
  }
  return '';
}
let lastAdDoneAt = 0;
function markAdDone(now) { lastAdDoneAt = Number(now) || Date.now(); try { localStorage.setItem(AD_LAST_KEY, String(lastAdDoneAt)); } catch (e) { /* 무시 */ } }
/* 연속 시청 쿨타임(20초) 남은 시간(ms). 서버도 같은 20초를 막으므로, 광고를 띄우기 전에 여기서 먼저 멈춥니다. */
export function adCooldownLeftMs(now = Date.now()) {
  let last = lastAdDoneAt;
  try { last = Math.max(last, Number(localStorage.getItem(AD_LAST_KEY)) || 0); } catch (e) { /* 무시 */ }
  if (!last) return 0;
  return Math.max(0, AD_REWARD.adCooldownSec * 1000 - (Number(now) - last));
}
/* 로그인 강제 유도(1.6.0): deps.requireSignIn 이 있으면 게스트(익명) 사용자는 광고·적립 전에 로그인 모달로 보냅니다. */
async function signInRequired(deps, scope) {
  const gate = deps && typeof deps.requireSignIn === 'function' ? deps.requireSignIn : null;
  if (!gate) return null;
  let u = signedInUser(deps);
  if (u && !u.isAnonymous) return null;
  const ok = await gate(scope || 'points');
  if (!ok) return { ok: false, reason: 'signin' };
  u = signedInUser(deps);
  return (u && !u.isAnonymous) ? null : { ok: false, reason: 'signin' };
}
function applyServer(r, user) {
  if (!r || !r.ok) return;
  const todayCount = Number(r.todayCount) || 0;
  const b = r.boost && typeof r.boost === 'object' ? r.boost : { active: false };
  rewardStatus = {
    known: true, uid: user && user.uid ? user.uid : '',
    balance: Number(r.balance) || 0,
    todayCount,
    dailyLimit: Number(r.dailyLimit) || AD_REWARD.dailyLimit,
    remaining: r.remaining != null ? Math.max(0, Number(r.remaining)) : Math.max(0, AD_REWARD.dailyLimit - todayCount),
    pointsPerAd: Number(r.pointsPerAd) || AD_REWARD.pointsPerAd,
    /* 2027-01-01(1.2.0): 쓰레기 줍깅 한 바퀴 보상(+2P · 하루 3회) 현황 — 서버 peek 응답 */
    trashRound: (() => {
      const t = r.trashRound && typeof r.trashRound === 'object' ? r.trashRound : {};
      const dailyMax = Number(t.dailyMax) || AD_REWARD.trashRoundReward.dailyMax;
      const todayCount = Math.max(0, Number(t.todayCount) || 0);
      return {
        points: Number(t.points) || AD_REWARD.trashRoundReward.points,
        dailyMax, todayCount,
        remaining: t.remaining != null ? Math.max(0, Number(t.remaining)) : Math.max(0, dailyMax - todayCount),
      };
    })(),
    /* 2027-01-01(1.3.0): 오늘의 퀴즈(+1P · 하루 1회) 현황 — 서버 peek 응답의 quiz */
    quiz: (() => {
      const q = r.quiz && typeof r.quiz === 'object' ? r.quiz : {};
      const dailyMax = Number(q.dailyMax) || AD_REWARD.quiz.dailyMax;
      const todayCount = Math.max(0, Number(q.todayCount) || 0);
      return {
        points: Number(q.points) || AD_REWARD.quiz.points,
        dailyMax, todayCount,
        solved: !!q.solved || !!q.quizSolved,
        quizSolved: typeof q.quizSolved === 'string' ? q.quizSolved : '',
        remaining: q.remaining != null ? Math.max(0, Number(q.remaining)) : Math.max(0, dailyMax - todayCount),
      };
    })(),
    /* 2027-01-02(1.4.0): 매일 출석체크(7일 스트릭) 현황 — 서버 peek 응답의 checkin */
    checkin: (() => {
      const c = r.checkin && typeof r.checkin === 'object' ? r.checkin : {};
      const day = Math.min(AD_REWARD.checkin.cycleDays, Math.max(1, Math.floor(Number(c.day) || 1)));
      const nextDay = Math.min(AD_REWARD.checkin.cycleDays, Math.max(1, Math.floor(Number(c.nextDay) || 1)));
      return {
        pointsPerDay: Number(c.pointsPerDay) || AD_REWARD.checkin.points,
        day7Points: Number(c.day7Points) || AD_REWARD.checkin.day7Points,
        cycleDays: AD_REWARD.checkin.cycleDays,
        done: !!c.done,
        day,
        streak: Math.max(0, Math.floor(Number(c.streak) || 0)),
        reward: Number(c.reward) || (day === AD_REWARD.checkin.cycleDays ? AD_REWARD.checkin.day7Points : AD_REWARD.checkin.points),
        nextDay,
        nextReward: Number(c.nextReward) || (nextDay === AD_REWARD.checkin.cycleDays ? AD_REWARD.checkin.day7Points : AD_REWARD.checkin.points),
      };
    })(),
    /* 2027-01-02(2.3): ♻️ 분리수거 팡! 클리어 광고 보상(+1P · 하루 5회) 현황 — 서버 peek 응답의 ecoMatch */
    ecoMatch: (() => {
      const em = r.ecoMatch && typeof r.ecoMatch === 'object' ? r.ecoMatch : {};
      const dailyMax = Number(em.dailyMax) || AD_REWARD.ecoMatch.dailyMax;
      const todayCount = Math.max(0, Number(em.todayCount) || 0);
      return {
        points: Number(em.points) || AD_REWARD.ecoMatch.points,
        dailyMax, todayCount,
        remaining: em.remaining != null ? Math.max(0, Number(em.remaining)) : Math.max(0, dailyMax - todayCount),
      };
    })(),
    boost: {
      active: !!b.active, since: Number(b.since) || 0, until: Number(b.until) || 0,
      ticks: Number(b.ticks) || 0, maxTicks: Number(b.maxTicks) || 0,
      pointsPerHour: Number(b.pointsPerHour) || AD_REWARD.boost.pointsPerHour,
    },
  };
  if (user && user.uid) writeUsage(user.uid, todayCount);
  statusListeners.forEach(f => { try { f(rewardStatus); } catch (e) { /* 무시 */ } });
}

/* ── 숫자·문구 도우미 ───────────────────────────────────────────────────── */
export function fmtNum(n) { return (Number(n) || 0).toLocaleString('ko-KR'); }
export function fmtCo2G(g) {
  const v = Math.max(0, Number(g) || 0);
  if (v >= 1000) return `${(v / 1000).toFixed(2)}kg CO₂`;
  if (v >= 100) return `${Math.round(v)}g CO₂`;
  return `${v.toFixed(1)}g CO₂`;
}
export function co2FromPoints(points) { return (Number(points) || 0) * AD_REWARD.co2PerPointG; }
export function boostRemainingMs(st) {
  const b = st && st.boost; if (!b || !b.active || !b.until) return 0;
  return Math.max(0, Number(b.until) - Date.now());
}
export function fmtDuration(ms) {
  const m = Math.max(0, Math.ceil(Number(ms) / 60000));
  const h = Math.floor(m / 60), mm = m % 60;
  return h > 0 ? `${h}시간 ${mm}분` : `${mm}분`;
}

/* ── '팡팡' 보상 피드백: 숫자가 톡 튀어오르는 토스트 ─────────────────────── */
export function popReward(title, sub = '') {
  try {
    if (typeof document === 'undefined' || !document.body) return;
    const prev = document.querySelectorAll('.reward-pop');
    prev.forEach(n => { if (prev.length >= 2) n.remove(); });
    const el = document.createElement('div');
    el.className = 'reward-pop';
    el.setAttribute('role', 'status');
    const t = document.createElement('strong'); t.textContent = title;
    el.append(t);
    if (sub) { const s = document.createElement('small'); s.textContent = sub; el.append(s); }
    document.body.append(el);
    setTimeout(() => el.remove(), 2100);
  } catch (e) { /* 무시 */ }
}

/* ── 서버 통신 ──────────────────────────────────────────────────────────── */
async function postClaim(user, body) {
  const token = await user.getIdToken();
  const res = await fetch(AD_REWARD.claimUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: JSON.stringify(body || {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || '포인트 적립에 실패했어요'), { status: res.status });
  return data;
}

/* 동의(UMP) → SDK 초기화. 앱을 켜 둔 동안 한 번만 성공하면 다시 하지 않습니다. */
let readyPromise = null;
let sdkInitialized = false;      // initialize 가 끝났는지(광고 요청을 보낼 수 있는 상태)
let rewardedPrepared = false;    // 보상형 광고 한 편을 미리 불러 둔 상태
let rewardedPreparing = null;    // 미리 불러오기가 진행 중일 때 같은 요청을 겹치지 않게
let preloadTimer = null;
let launchPromise = null;
function delay(ms) { return new Promise(r => setTimeout(r, ms)); }

async function ensureSdkReady() {
  if (readyPromise) return readyPromise;
  readyPromise = (async () => {
    const P = admob();
    if (!P) throw Object.assign(new Error('광고 모듈을 찾지 못했어요'), { code: 'NO_PLUGIN' });
    /* 2026-12-31: 플러그인 권장 순서대로 앱을 켤 때마다 동의 정보(UMP)를 먼저 확인합니다.
       UMP 요청 자체가 네트워크·설정 문제로 실패해도 뽀송별은 비개인화(npa)·아동 대상(TFCD) 광고만 요청하므로 초기화를 막지 않습니다.
       다만 동의 정보가 canRequestAds=false 를 돌려주면(동의 거부) 광고를 요청하지 않습니다. */
    let info = { canRequestAds: true };
    try {
      if (typeof P.requestConsentInfo === 'function') {
        info = (await P.requestConsentInfo()) || info;
        if (info && info.isConsentFormAvailable && info.status === 'REQUIRED' && typeof P.showConsentForm === 'function') info = (await P.showConsentForm()) || info;
      }
    } catch (e) {
      console.warn('[ad-reward] 동의 정보 확인 실패 — 비개인화 광고로 계속', e && (e.code || e.message));
    }
    if (info && info.canRequestAds === false) throw Object.assign(new Error('광고 동의가 필요해요'), { code: 'CONSENT' });
    /* 아동 대상(TFCD TRUE)으로 초기화. iOS ATT(requestTrackingAuthorization)는 부르지 않습니다.
       플러그인 9.x Android 는 SDK 초기화 뒤 배너 부모 뷰를 5초 안에 못 찾으면 reject 하는데, 그때도 SDK 는 이미 초기화돼 있습니다. */
    let initError = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        await P.initialize({ tagForChildDirectedTreatment: AD_REWARD.tagForChildDirectedTreatment });
        initError = null; break;
      } catch (e) {
        initError = e;
        const msg = String((e && e.message) || '');
        if (/banner parent/i.test(msg)) {
          console.warn('[ad-reward] SDK 초기화 뒤 배너 자리 확인만 실패했습니다 — 전면 광고는 계속 진행해요', msg);
          initError = null; break;
        }
        console.warn('[ad-reward] SDK 초기화 실패', attempt + 1, e && (e.code || e.message));
        if (attempt === 0) await delay(1500);
      }
    }
    if (initError) throw initError;
    sdkInitialized = true;
    return P;
  })().catch(e => { readyPromise = null; throw e; });
  return readyPromise;
}

/* 보상형 광고 요청 옵션 — 실제 광고 단위(testMode=false), 비개인화 광고(npa), 로그인 사용자는 SSV 식별자 포함. */
function rewardAdOptions(user) {
  const o = { adId: AD_REWARD.adUnitId[platform()], isTesting: AD_REWARD.testMode, npa: AD_REWARD.nonPersonalizedAds };
  if (user && user.uid) o.ssv = { userId: user.uid, customData: PLACEMENT };
  return o;
}

/* 보상형 광고 한 편을 미리 불러 둡니다. 앱을 열 때와 광고를 보여 준 뒤에 불러 두면
   버튼을 누르는 순간 바로 보여 줄 수 있고, 앱을 열 때부터 AdMob 서버에 광고 요청이 나갑니다. */
export async function preloadRewardedAd(deps = {}) {
  if (!adRewardAvailable()) return { ok: false, reason: 'unavailable' };
  if (rewardedPrepared) return { ok: true, cached: true };
  if (rewardedPreparing) return rewardedPreparing;
  rewardedPreparing = (async () => {
    try {
      const P = await ensureSdkReady();
      await P.prepareRewardVideoAd(rewardAdOptions(signedInUser(deps)));
      rewardedPrepared = true;
      return { ok: true };
    } catch (e) {
      rewardedPrepared = false;
      console.warn('[ad-reward] 보상형 광고 미리 불러오기 실패', e && (e.code || e.message));
      return { ok: false, reason: 'error', code: e && e.code, message: e && e.message };
    } finally { rewardedPreparing = null; }
  })();
  return rewardedPreparing;
}
function schedulePreload(deps, ms = 1500) {
  try { clearTimeout(preloadTimer); } catch (e) { /* 무시 */ }
  preloadTimer = setTimeout(() => { preloadTimer = null; preloadRewardedAd(deps || {}); }, ms);
}

/* 앱을 켤 때 한 번: 동의 확인 → SDK 초기화 → 보상형 광고 미리 불러오기(첫 광고 요청).
   사용자가 광고 버튼을 누르지 않아도 앱이 열리면 AdMob 서버에 요청이 나가게 합니다(2026-12-31 — 0 requests 원인 대응). */
export async function initAdsOnLaunch(deps = {}) {
  if (!adRewardAvailable()) return { ok: false, reason: 'unavailable' };
  if (sdkInitialized && rewardedPrepared) return { ok: true, cached: true };
  if (launchPromise) return launchPromise;
  launchPromise = (async () => {
    try {
      await ensureSdkReady();
    } catch (e) {
      console.warn('[ad-reward] 앱 시작 시 AdMob 초기화 실패', e && (e.code || e.message));
      return { ok: false, reason: 'init', code: e && e.code, message: e && e.message };
    }
    return preloadRewardedAd(deps);
  })().finally(() => { launchPromise = null; });
  return launchPromise;
}

/* 앱이 다시 앞으로 나오면: 아직 초기화 전이면 시작 때 초기화를 다시 시도하고, 초기화는 됐는데 준비된 광고가 없으면 한 편 미리 불러 둡니다. */
try {
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !adRewardAvailable()) return;
    if (!sdkInitialized) { initAdsOnLaunch(); return; }
    if (!rewardedPrepared && !rewardedPreparing) schedulePreload(null, 1000);
  });
} catch (e) { /* 무시 */ }

/* 1.0.4(2026-12-27): 로그인 화면 없이 익명으로 시작 — 익명 계정도 그대로 참여합니다. */
function signedInUser(deps) {
  try { const s = deps && deps.getSession ? deps.getSession() || {} : {}; return s.user || null; } catch (e) { return null; }
}
function say(deps, msg) { try { if (deps && typeof deps.notify === 'function') deps.notify(msg); } catch (e) { /* 무시 */ } }
/* 아직 세션이 없을 때만 익명 세션을 준비합니다(로그인 패널을 띄우지 않음). */
async function ensureLogin(deps) {
  try {
    const fn = deps && (deps.ensureGuestSession || deps.login);
    if (typeof fn === 'function') return await fn();
  } catch (e) { say(deps, '잠시 뒤 다시 시도해 주세요.'); }
  return null;
}

/* 앱 진입 App Open 광고(2026-12-29) — AdMob 콘솔에서 App Open 광고 단위를 만들어 AD_REWARD.appOpen 에 넣으면 켜집니다.
   포인트 적립은 없고(노출만), 4시간에 한 번·하루 경계는 KST 기준으로 제한합니다. 웹에서는 항상 꺼짐. */
export async function showAppOpenAd(deps = {}) {
  const cfg = AD_REWARD.appOpen;
  if (!adRewardAvailable() || !cfg || !cfg.enabled) return { ok: false, reason: 'not_configured' };
  const pf = platform(), adId = cfg.adUnitId && cfg.adUnitId[pf];
  if (!hasRealUnitId(adId)) return { ok: false, reason: 'not_configured' };
  const KEY = 'pposong.appOpen.last';
  try {
    const last = Number(localStorage.getItem(KEY) || 0);
    if (last && Date.now() - last < (Number(cfg.minIntervalMs) || 0)) return { ok: false, reason: 'cooldown' };
  } catch (e) { /* 저장소를 못 읽어도 한 번은 띄웁니다 */ }
  try {
    const P = await ensureSdkReady();
    await P.loadAppOpen({ adId });
    await P.showAppOpen({ adId });
    try { localStorage.setItem(KEY, String(Date.now())); } catch (e) { /* 무시 */ }
    return { ok: true };
  } catch (e) {
    console.warn('[ad-reward] App Open 광고 표시 실패', e && (e.code || e.message));
    return { ok: false, reason: 'error', message: e && e.message };
  }
}

/* ── 광고가 화면에 떠 있는 동안 표시(2027-01-01 · 1.2.0) ────────────────────
   사용자 지시: "광고 끝나면 그렇게 보여줘. 광고 돌때 그렇게 하지말고."
   → 광고 재생 중에는 자동 수확 자석 흡입·수거를 멈추고(뒤에서 미리 빨아들이지 않음),
     광고가 닫혀 보상이 확정되면(rewarded:true) 화면 쪽이 자석 연출을 시작합니다. */
let adPlaying = false;
const adPlayingListeners = new Set();
export function isAdPlaying() { return adPlaying; }
export function onAdPlayingChange(fn) { adPlayingListeners.add(fn); return () => adPlayingListeners.delete(fn); }
function setAdPlaying(on, info) {
  const next = !!on;
  if (adPlaying === next) return;
  adPlaying = next;
  adPlayingListeners.forEach(fn => { try { fn(next, info || {}); } catch (e) { /* 무시 */ } });
}

/* 보상형 광고 1편 재생. 성공하면 {ok:true, user} 를 돌려줍니다(포인트 적립은 아직 안 함). */
export async function showRewardedAd(deps = {}, opts = {}) {
  if (!adRewardAvailable()) { say(deps, '광고 보상은 뽀송별 앱(안드로이드·아이폰)에서 볼 수 있어요.'); return { ok: false, reason: 'unavailable' }; }
  /* 1.6.0: 한도(하루 20회·줍깅 3회)를 먼저 확인 — 다 채웠으면 광고를 재생하지 않고 안내만 합니다. */
  const adKind = String((opts && opts.kind) || 'ad');
  if (adBlockReason(adKind, deps) === 'limit') { say(deps, AD_LIMIT_TEXT); return { ok: false, reason: 'limit' }; }
  /* 1.6.0: 연속 시청 쿨타임 20초 — 아직이면 광고를 띄우지 않습니다. */
  const cool = adCooldownLeftMs();
  if (cool > 0) { say(deps, `광고는 연속으로 보지 말고 ${Math.ceil(cool / 1000)}초 뒤에 다시 시도해 주세요.`); return { ok: false, reason: 'cooldown' }; }
  /* 1.6.0: 게스트(익명) 사용자는 광고를 보기 전에 Google / Apple 로그인을 먼저 받습니다. */
  const gate = await signInRequired(deps, 'points');
  if (gate) return gate;
  let u = signedInUser(deps);
  if (!u) { await ensureLogin(deps); u = signedInUser(deps); }
  if (!u) { say(deps, '지금은 기록을 준비하지 못했어요. 잠시 뒤 다시 시도해 주세요.'); return { ok: false, reason: 'login' }; }
  try {
    const P = await ensureSdkReady();
    let shown = false;
    /* 이미 미리 불러 둔 광고가 있으면 다시 load 하지 않고 바로 보여 주고, 실패하면 한 번 더 불러와 다시 보여 줍니다. */
    for (let attempt = 0; attempt < 2 && !shown; attempt++) {
      const alreadyPrepared = rewardedPrepared;
      rewardedPrepared = false;
      if (!alreadyPrepared) {
        try { await P.prepareRewardVideoAd(rewardAdOptions(u)); }
        catch (e) {
          console.warn('[ad-reward] 보상형 광고 불러오기 실패', attempt + 1, e && (e.code || e.message));
          if (attempt === 0) { await delay(2000); continue; }
          throw e;
        }
      }
      try {
        setAdPlaying(true, { rewarded: false });   /* 광고 시작: 화면 연출(자석 흡입 등) 일시 정지 */
        await P.showRewardVideoAd();
        shown = true;
        setAdPlaying(false, { rewarded: true });   /* 광고가 닫히고 보상 확정 → 이제 화면 연출 시작 */
      }
      catch (e) {
        setAdPlaying(false, { rewarded: false });
        const code = String((e && e.code) || ''), msg = String((e && e.message) || '');
        if (code === 'REWARDED_AD_CANCELLED' || /cancel/i.test(code + ' ' + msg)) {
          say(deps, '광고를 끝까지 보면 포인트를 받을 수 있어요.');
          schedulePreload(deps);
          return { ok: false, reason: 'cancelled' };
        }
        console.warn('[ad-reward] 보상형 광고 표시 실패', attempt + 1, code || msg);
        if (attempt === 0) { await delay(1500); continue; }
        throw e;
      }
    }
    schedulePreload(deps);
    return { ok: true, user: u };
  } catch (e) {
    if (e && (e.code === 'CONSENT' || e.code === 'NO_PLUGIN')) say(deps, e.message || '광고를 볼 수 없어요.');
    else say(deps, '지금은 광고를 불러올 수 없어요. 잠시 뒤 다시 시도해 주세요.');
    console.warn('[ad-reward] 광고 표시 실패', e && (e.code || e.message));
    schedulePreload(deps, 4000);
    return { ok: false, reason: 'error', message: e && e.message };
  }
}

/* 광고 1회를 본 뒤 서버에 적립을 요청합니다. 밀린 적립(pending)은 다음에 자동으로 다시 보냅니다. */
export async function claimAfterAd(user, kind, extra = {}, deps = {}) {
  const body = { kind, ...extra };
  const claimId = newClaimId();
  writePending(user.uid, claimId, body);
  try {
    const r = await postClaim(user, { ...body, claimId, adUnit: AD_REWARD.adUnitId[platform()] || '' });
    clearPending();
    markAdDone();   /* 1.6.0: 광고 1편 시청·적립을 마쳤으니 20초 쿨타임을 시작합니다 */
    applyServer(r, user);
    try { if (deps.fetchProfile) Promise.resolve(deps.fetchProfile()).catch(() => {}); } catch (e) { /* 무시 */ }
    return r;
  } catch (e) {
    if (e && e.status === 409) clearPending();
    throw e;
  }
}

/* 광고는 봤는데 적립 응답이 밀린 건을 한 번 다시 보냅니다(서버 claimId 중복 제거). */
export async function flushPending(user) {
  if (!user || !user.uid) return null;
  const p = readPending(user.uid);
  if (!p) return null;
  try {
    const r = await postClaim(user, { ...(p.body || {}), claimId: p.claimId });
    clearPending();
    applyServer(r, user);
    if (r && r.granted > 0) popReward(`+${r.granted}P 💫`, `지난번 광고 보상 · 추정 약 ${fmtCo2G(co2FromPoints(r.granted))} 절감`);
    return r;
  } catch (e) {
    if (e && e.status === 409) clearPending();
    return null;
  }
}

/* 서버에서 오늘 횟수·포인트·부스트 상태를 받아옵니다(부스트 자동 적립분 정산 포함). */
export async function refreshRewardStatus(user, deps = {}) {
  if (!user || !user.uid) return null;
  try {
    await flushPending(user);
    const r = await postClaim(user, { peek: true });
    applyServer(r, user);
    if (r && Number(r.autoGranted) > 0) {
      popReward(`+${r.autoGranted}P 💫 자동 수확`, `추정 약 ${fmtCo2G(co2FromPoints(r.autoGranted))} 절감`);
      try { if (deps.fetchProfile) Promise.resolve(deps.fetchProfile()).catch(() => {}); } catch (e) { /* 무시 */ }
    }
    return r;
  } catch (e) { return null; }
}

/* 광고 1회 시청 + 적립의 공통 흐름. kind: 'ad' | 'boost' | 'autowalk' | 'mission_double' | 'trash' | 'eco_match' */
export async function watchAdAndClaim(kind, deps = {}, extra = {}) {
  const ad = await showRewardedAd(deps, { kind });
  if (!ad.ok) return ad;
  try {
    const r = await claimAfterAd(ad.user, kind, extra, deps);
    return { ok: true, user: ad.user, result: r };
  } catch (e) {
    say(deps, (e && e.status === 409 ? e.message : '광고는 봤어요. 포인트 적립이 잠시 밀려서 다음에 다시 확인할게요.'));
    return { ok: false, reason: 'claim', message: e && e.message, user: ad.user };
  }
}

/* ── 2027-01-01(1.3.0) 오늘의 1줄 환경 퀴즈: 정답 채점·+1P 적립(광고 없음 · 하루 1회) ────────────────
   클라이언트는 choiceIndex 만 보내고, 오늘의 문제인지·정답인지·오늘 이미 받았는지는 서버가 확인합니다.
   돌아올 값: ok:true, result / ok:false, reason:'wrong'|'already'|'not-today'|'login'|'claim' */
export async function claimQuizAnswer(quizId, choiceIndex, deps = {}) {
  /* 1.6.0: 게스트(익명)는 포인트 적립 전에 Google / Apple 로그인을 먼저 받습니다. */
  const quizGate = await signInRequired(deps, 'points');
  if (quizGate) return quizGate;
  let u = signedInUser(deps);
  if (!u) { await ensureLogin(deps); u = signedInUser(deps); }
  if (!u) { say(deps, '지금은 기록을 준비하지 못했어요. 잠시 뒤 다시 시도해 주세요.'); return { ok: false, reason: 'login' }; }
  try {
    const r = await postClaim(u, { kind: 'quiz', claimId: newClaimId(), quizId: String(quizId || ''), choiceIndex: Number(choiceIndex) });
    applyServer(r, u);
    try { if (deps.fetchProfile) Promise.resolve(deps.fetchProfile()).catch(() => {}); } catch (e) { /* 무시 */ }
    return { ok: true, user: u, result: r };
  } catch (e) {
    const msg = String((e && e.message) || '');
    const status = e && e.status;
    if (status === 409) {
      if (/이미 받았/.test(msg)) return { ok: false, reason: 'already', status, message: msg };
      if (/오늘의 퀴즈가 아니/.test(msg)) return { ok: false, reason: 'not-today', status, message: msg };
      return { ok: false, reason: 'wrong', status, message: msg };
    }
    say(deps, '지금은 적립을 확인하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
    return { ok: false, reason: 'claim', status, message: msg };
  }
}

/* ── 2027-01-02(1.4.0) 매일 출석체크: 하루 1회(KST) · 1~6일차 +1P / 7일차 +3P ─────────────────────
   서버(api/pposong-ad-reward.js kind:'checkin')가 오늘 날짜와 연속 출석(checkinLastDay·checkinStreak)을 보고 적립합니다.
   클라이언트는 claimId 만 보냅니다. 돌아올 값: ok:true, result / ok:false, reason:'already'|'login'|'claim'
   앱의 '광고 보고 2배' 보너스는 이 함수가 아니라 기존 watchAdAndClaim('ad', …)(+2P · 하루 5회)를 씁니다. */
export async function claimCheckin(deps = {}) {
  /* 1.6.0: 게스트(익명)는 출석 보상 전에 Google / Apple 로그인을 먼저 받습니다(포인트 분실 방지). */
  const checkinGate = await signInRequired(deps, 'checkin');
  if (checkinGate) return checkinGate;
  let u = signedInUser(deps);
  if (!u) { await ensureLogin(deps); u = signedInUser(deps); }
  if (!u) { say(deps, '지금은 기록을 준비하지 못했어요. 잠시 뒤 다시 시도해 주세요.'); return { ok: false, reason: 'login' }; }
  try {
    const r = await postClaim(u, { kind: 'checkin', claimId: newClaimId() });
    applyServer(r, u);
    try { if (deps.fetchProfile) Promise.resolve(deps.fetchProfile()).catch(() => {}); } catch (e) { /* 무시 */ }
    return { ok: true, user: u, result: r };
  } catch (e) {
    const msg = String((e && e.message) || '');
    const status = e && e.status;
    if (status === 409) {
      if (/이미 받았|이미 출석/.test(msg)) return { ok: false, reason: 'already', status, message: msg };
      return { ok: false, reason: 'claim', status, message: msg };
    }
    say(deps, '지금은 적립을 확인하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
    return { ok: false, reason: 'claim', status, message: msg };
  }
}

/* ── 미션 목록 맨 위: 광고 보고 포인트 받기 + 자동 수확 부스트 카드 ─────── */
export function mountRewardPanel(container, deps = {}) {
  if (!container) return null;
  const mk = deps.makeElement || ((tag, cls, txt) => { const e = document.createElement(tag); e.className = cls || ''; e.textContent = txt || ''; return e; });
  const mkBtn = deps.makeButton || ((label, cb, o = {}) => { const b = document.createElement('button'); b.type = 'button'; b.className = o.className || 'item'; b.textContent = label; b.addEventListener('click', cb); return b; });
  const mkP = deps.makeParagraph || ((t, cls) => { const p = document.createElement('p'); p.className = cls || 'subtext'; p.textContent = t; return p; });
  const canAd = adRewardAvailable();
  const wrap = mk('div', 'group reward-panel');
  const refs = {};

  /* ① 광고 보고 포인트 받기(앱에서만 버튼) */
  if (canAd) {
    const usr = signedInUser(deps);
    const point = Number(usr && (deps.getSession() || {}).profile && (deps.getSession() || {}).profile.point) || 0;
    const co2kg = Number(usr && (deps.getSession() || {}).profile && (deps.getSession() || {}).profile.co2) || 0;
    const card = mk('div', 'item reward-card');
    card.append(mk('strong', '', '📺 광고 보고 포인트 받기'));
    card.append(mk('small', '', `광고 한 편을 끝까지 보면 ${AD_REWARD.pointsPerAd}P를 받아요. 하루 ${AD_REWARD.dailyLimit}번까지(최대 ${AD_REWARD.pointsPerAd * AD_REWARD.dailyLimit}P) 받을 수 있어요.`));
    const meta = mk('small', '', '');
    const co2 = mk('small', '', usr ? `함께 줄인 추정 CO₂ ${co2kg.toFixed(2)}kg · 내 포인트는 미션·광고·오토로 쌓여요` : '잠시 뒤 모은 포인트와 추정 CO₂ 감축량이 함께 보여요.');
    co2.className = 'reward-co2';
    const btn = mkBtn(`광고 보고 ${AD_REWARD.pointsPerAd}P 받기`, () => runAdCard(), { className: 'primary' });
    const rule = mk('small', 'note', '끝까지 보지 않고 닫으면 포인트가 들어오지 않아요.');
    card.append(meta, co2, btn, rule);
    wrap.append(card);
    refs.adMeta = meta; refs.adBtn = btn; refs.adCo2 = co2; refs.adRule = rule;
    let busy = false;
    function renderAd() {
      const s = deps.getSession ? deps.getSession() || {} : {};
      const u = s.user || null;
      if (!u) {
        meta.textContent = '기록을 준비하고 있어요…';
        btn.textContent = busy ? '잠시만 기다려 주세요…' : `광고 보고 ${AD_REWARD.pointsPerAd}P 받기`;
        btn.disabled = busy; btn.style.opacity = btn.disabled ? '0.55' : '';
        return;
      }
      const st = rewardStatus.known && rewardStatus.uid === u.uid ? rewardStatus : null;
      const usage = st ? { count: st.todayCount } : readUsage(u.uid);
      const limit = st ? st.dailyLimit : AD_REWARD.dailyLimit;
      const remaining = Math.max(0, limit - usage.count);
      const p = Number(s.profile && s.profile.point);
      const bal = Number.isFinite(p) ? p : (st ? st.balance : 0);
      meta.textContent = `내 포인트 ${fmtNum(bal)}P · 오늘 ${usage.count}/${limit}번 받았어요 · 추정 ${fmtCo2G(co2FromPoints(bal))} 절감`;
      btn.disabled = busy || remaining <= 0;
      btn.style.opacity = btn.disabled ? '0.55' : '';
      btn.textContent = busy ? '광고를 불러오고 있어요…' : (remaining <= 0 ? AD_DONE_TEXT : `광고 보고 ${AD_REWARD.pointsPerAd}P 받기`);
    }
    async function runAdCard() {
      if (busy) return;
      /* 1.6.0: 게스트는 로그인 유도, 한도 초과면 광고를 아예 부르지 않습니다. */
      const gate = await signInRequired(deps, 'points');
      if (gate) return;
      let u = signedInUser(deps);
      if (!u) { await ensureLogin(deps); u = signedInUser(deps); }
      if (!u) { say(deps, '지금은 기록을 준비하지 못했어요. 잠시 뒤 다시 시도해 주세요.'); return; }
      if (adBlockReason('ad', deps) === 'limit' || readUsage(u.uid).count >= AD_REWARD.dailyLimit) { say(deps, AD_LIMIT_TEXT); renderAd(); return; }
      busy = true; renderAd();
      const res = await watchAdAndClaim('ad', deps);
      busy = false;
      if (res.ok) {
        const r = res.result || {};
        const got = Number(r.granted) || AD_REWARD.pointsPerAd;
        popReward(`+${got}P! 📺`, `광고 보상 · 추정 ${fmtCo2G(co2FromPoints(got))} 절감`);
        say(deps, `광고를 봤어요! ${got}P를 받았어요. (오늘 ${r.todayCount || usage.count + 1}/${AD_REWARD.dailyLimit})`);
      }
      renderAd();
      refreshRewardStatus(signedInUser(deps), deps);
    }
    refs.renderAd = renderAd;
    renderAd();
  }

  /* ② 자동 수확 — 2027-01-01 1.1.0: 자동 산책(토끼 쓰레기 줍기)과 자동 수확 부스트를 하나로 합친 카드는
     main.js 의 mountAutoWalkCard 가 지갑 화면에 그립니다(토글은 광고를 부르지 않고, 광고는 이 카드 안의
     '광고 보고 3시간 부스트 켜기/연장' 버튼을 눌렀을 때만 불러요). 여기서는 광고 보고 포인트 받기 카드만 그립니다. */

  /* 추정 CO₂ 안내 — 1.6.0: 지갑을 간단히 하려고 한 줄로 줄였습니다. */
  wrap.append(mkP('추정 CO₂ 감축량은 참고값이에요.', 'note'));

  container.append(wrap);
  const redraw = () => { try { refs.renderAd && refs.renderAd(); } catch (e) {} };
  const off = onRewardStatus(redraw);
  return { redraw, dispose: off };
}

/* ── 미션 인증 결과 화면: 광고 보고 2배 버튼(+2P 더) / 웹 안내 ─────────────── */
export function mountMissionDouble(container, deps = {}, { missionId, co2Kg = 0, basePoints = AD_REWARD.missionBasePoints } = {}) {
  if (!container) return null;
  const mk = deps.makeElement || ((tag, cls, txt) => { const e = document.createElement(tag); e.className = cls || ''; e.textContent = txt || ''; return e; });
  const mkBtn = deps.makeButton || ((label, cb, o = {}) => { const b = document.createElement('button'); b.type = 'button'; b.className = o.className || 'item'; b.textContent = label; b.addEventListener('click', cb); return b; });
  const total = Number(basePoints) + Number(AD_REWARD.missionDoubleBonus);
  if (!adRewardAvailable()) {
    container.append(mk('p', 'note', `📱 앱에서 광고를 보면 이 미션 보상을 2배(총 ${total}P)로 받을 수 있어요. 지금은 기본 ${basePoints}P만 쌓였어요.`));
    return null;
  }
  const box = mk('div', 'reward-double');
  const btn = mkBtn(`📺 광고 보고 2배 받기 (+${AD_REWARD.missionDoubleBonus}P · 총 ${total}P)`, () => run(), { className: 'primary wide reward-double-btn' });
  box.append(btn);
  container.append(box);
  let busy = false, done = false;
  async function run() {
    if (busy || done) return;
    let u = signedInUser(deps);
    if (!u) { await ensureLogin(deps); u = signedInUser(deps); }
    if (!u) { say(deps, '지금은 기록을 준비하지 못했어요. 잠시 뒤 다시 시도해 주세요.'); return; }
    busy = true; btn.disabled = true; btn.textContent = '광고를 불러오고 있어요…';
    const res = await watchAdAndClaim('mission_double', deps, { missionId });
    busy = false;
    if (res.ok) {
      done = true;
      const got = Number((res.result || {}).granted) || AD_REWARD.missionDoubleBonus;
      btn.disabled = true; btn.textContent = `2배 보상 완료! +${AD_REWARD.missionDoubleBonus}P · 총 ${total}P`;
            popReward(`+${AD_REWARD.missionDoubleBonus}P! 🌟 2배 보상`, `미션 보상 합계 ${total}P · 추정 ${fmtCo2G(co2Kg>0?co2Kg*1000:co2FromPoints(total))} 절감`);
      say(deps, `광고를 봤어요! 2배 보상 +${AD_REWARD.missionDoubleBonus}P를 받았어요.`);
      refreshRewardStatus(u, deps);
    } else {
      btn.disabled = false; btn.textContent = `📺 광고 보고 2배 받기 (+${AD_REWARD.missionDoubleBonus}P · 총 ${total}P)`;
    }
  }
  return { run };
}

/* ── 앱 안 디지털 상점: 포인트로 꾸미기 아이템 받기(서버 차감) ─────────── */
export async function spendPoints(user, itemId) {
  const r = await postClaim(user, { spend: true, itemId });
  applyServer(r, user);
  return r;
}
