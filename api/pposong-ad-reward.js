/* 뽀송별 보상형 광고·오토 포인트 API (1.0.4 · 2026-12-27)
   https://eco-quest.kr/api/pposong-ad-reward  (pposong-verify.js 와 같은 Vercel 함수 형식·같은 환경변수 FIREBASE_SERVICE_ACCOUNT_JSON)

   POST  Authorization: Bearer <Firebase ID token>
   body  { peek: true }                                    → 오늘 받은 횟수·포인트·부스트 남은 시간(자동 적립분 정산 포함, 광고 없음)
         { kind: "ad" | "autowalk", claimId }              → 보상형 광고 1회 시청: +2P (하루 5회 한도)
         { kind: "boost", claimId }                        → 광고 1회 시청: +2P + 3시간 자동 수확 부스트 켜기/연장 (한 번에 최대 5P)
         { kind: "mission_double", claimId, missionId }    → 오늘 인증한 미션의 2배 보상: 광고 1회 시청 → +2P 더(총 4P)
         { kind: "trash", claimId }                       → 쓰레기 줍깅 한 바퀴(10/10) 완주 후 광고 1회 시청: +2P (하루 3회 한도 · 2027-01-01 1.2.0)
         { kind: "quiz", claimId, quizId, choiceIndex }    → 오늘의 1줄 환경 퀴즈 정답: +1P (하루 1회 · 광고 없음 · 2027-01-01 1.3.0 — 서버가 정답·오늘 문제를 직접 확인)
         { kind: "checkin", claimId }                      → 매일 출석체크: 1~6일차 +1P · 7일차 +3P (7일 스트릭 · 하루 1회 · KST · 광고 없음 · 2027-01-02 1.4.0 — 서버가 연속 출석을 직접 셈)
         { kind: "eco_match", claimId }                    → ♻️ 분리수거 팡! 스테이지 클리어 후 광고 1회 시청: +1P (하루 5회 · 2027-01-02 2.3 — 일반 광고 횟수와 따로 셈)
         { spend: true, itemId }                           → 앱 안 디지털 상점: 포인트로 꾸미기 아이템·미니 펫·옷장 아이템 받기

   원칙
   - 클라이언트는 포인트를 직접 쓰지 않는다. 적립·차감·하루 한도는 여기서 트랜잭션으로만 한다.
   - claimId 로 같은 시청을 두 번 적립하지 않는다(응답이 끊겨 다시 보내도 한 번만).
   - 하루 경계는 한국 시간(KST) 자정. 하루 기록은 users/{uid}/adClaims/{YYYY-MM-DD}.
   - 아래 REWARD·SHOP 숫자는 앱(웹 game/) ad-reward.js 의 AD_REWARD 와 같아야 한다.
   - 포인트는 현금 환급 없음 · 앱 안 아이템 전용(적자 방지: 광고 1회 수익 안쪽으로만 지급).
   - 2027-01-01 흑자 단가(1P = 1원): AdMob 실측 보상형 1회당 약 15~16원 → 광고 1회 지급은 최대 5P(부스트 포함)로 묶음.
   - 정식 출시 전 권장(다음 단계): AdMob 콘솔의 광고 단위 → 서버 사이드 검증(SSV) URL 에
     https://eco-quest.kr/api/pposong-ad-ssv 를 등록해 Google 서명이 확인된 콜백만 적립하고
     이 클라이언트 신고 경로는 끈다. (SSV 는 실제 광고에서만 오고 테스트 광고는 오지 않는다.)
*/
import admin from 'firebase-admin';
/* 2.1(2027-01-02): 기간제 소모품 기본 기간 — 앱(game/items.js · wardrobe.js)과 같은 공통 상수 파일 하나를 읽습니다. */
import { FUNCTIONAL_WEAR_IDS, ITEM_TERMS } from '../lib/pposong-item-terms.js';

const HOUR = 60 * 60 * 1000;
/* 광고 1회로 내주는 포인트 상한(2027-01-01 흑자 단가) — AdMob 실측 보상형 1회당 약 15~16원(1P = 1원). */
const AD_POINTS_CAP_PER_AD = 5;
const REWARD = {
  pointsPerAd: 2,          // 광고 1회 시청 보상(2027-01-01 흑자 단가) — ad-reward.js AD_REWARD.pointsPerAd
  dailyLimit: 20,          // 1.6.0(2027-01-02) 하루 광고 시청 한도 5 → 20회(하루 최대 40P · 부스트 포함 60P). ad-reward.js AD_REWARD.dailyLimit
  adCooldownSec: 20,       // 1.6.0: 연속 광고 시청 최소 쿨타임 20초(무효 트래픽·계정 정지 방지) — AD_REWARD.adCooldownSec
  missionBase: 2,          // 미션 인증 기본 2P (pposong-verify.js MISSION_POINT 와 같은 값)
  missionDoubleBonus: 2,   // 미션 2배 광고 시청 추가분 +2P → 총 4P
  boostHours: 3,           // 자동 수확 부스트 1회 = 3시간 (AD_REWARD.boost.hours)
  boostPointsPerHour: 1,   // 부스트 동안 1시간마다 자동 적립 (AD_REWARD.boost.pointsPerHour)
  boostMaxHours: 12,       // 부스트를 이어 붙일 수 있는 최대 시간(하루 과도 적립 방지) — 광고 1회당 2P + 3틱 = 5P 이하
  /* 2027-01-01(1.2.0): 쓰레기 줍깅 한 바퀴(10/10) 완주 → 광고 1회 → +2P. 하루 3회까지(광고 5회 일반 한도와 별도로 셈). */
  trashRoundPoints: 2,     // ad-reward.js AD_REWARD.trashRoundReward.points
  trashRoundDailyMax: 3,   // ad-reward.js AD_REWARD.trashRoundReward.dailyMax
  /* 2027-01-01(1.3.0): 오늘의 1줄 환경 퀴즈 — 정답 +1P, 하루 1회, 광고 없음(일반 광고 5회 한도와 따로). */
  quizPoints: 1,           // ad-reward.js AD_REWARD.quiz.points · quizzes.js QUIZ_REWARD.points
  quizDailyMax: 1,         // ad-reward.js AD_REWARD.quiz.dailyMax
  /* 2027-01-02(1.4.0): 매일 출석체크 — 7일 스트릭, 하루 1회(KST). 1~6일차 +1P · 7일차 +3P(광고 1회 상한 5P 안). */
  checkinPoints: 1,        // ad-reward.js AD_REWARD.checkin.points
  checkinDay7Points: 3,    // ad-reward.js AD_REWARD.checkin.day7Points
  checkinDailyMax: 1,      // ad-reward.js AD_REWARD.checkin.dailyMax
  /* 2027-01-02(2.3): ♻️ 분리수거 팡! 클리어 광고 보상 — +1P, 하루 5회(일반 광고 한도와 따로). */
  ecoMatchPoints: 1,       // ad-reward.js AD_REWARD.ecoMatch.points
  ecoMatchDailyMax: 5,     // ad-reward.js AD_REWARD.ecoMatch.dailyMax
};
/* 1.6.0: 광고를 실제로 시청하는 보상(일반·자동산책·부스트·미션 2배·줍깅 완주) — 연속 시청 20초 쿨타임을 겁니다.
   퀴즈·출석은 광고 없음이라 쿨타임 대상이 아닙니다. */
const AD_KINDS = ['ad', 'autowalk', 'boost', 'mission_double', 'trash', 'eco_match'];
/* 오늘의 퀴즈 정답 — 서버가 알고 있는 값(0부터 시작하는 choices 인덱스). game/quizzes.js 의 answerIndex 와 같아야 합니다.
   클라이언트는 choiceIndex 만 보내고, 채점·적립은 여기서만 합니다. */
const QUIZ_COUNT = 30;
const QUIZ_ANSWER = {
  q01: 1, q02: 1, q03: 0, q04: 1, q05: 0, q06: 1, q07: 1, q08: 1, q09: 1, q10: 0,
  q11: 0, q12: 1, q13: 0, q14: 1, q15: 0, q16: 0, q17: 1, q18: 0, q19: 1, q20: 0,
  q21: 2, q22: 2, q23: 1, q24: 1, q25: 0, q26: 1, q27: 1, q28: 0, q29: 0, q30: 2,
};
/* KST 날짜(YYYY-MM-DD)의 연중 일수 → 오늘의 퀴즈 id (quizzes.js dayQuizIndex 와 같은 식) */
function todayQuizId(day) {
  const [y, m, d] = String(day || '').split('-').map(Number);
  if (!y || !m || !d) return '';
  const doy = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 0)) / 86400000);
  return 'q' + String(((doy - 1) % QUIZ_COUNT) + 1).padStart(2, '0');
}
/* KST 날짜(YYYY-MM-DD)의 전날 — 연속 출석을 이어 세는 데 씁니다. */
function prevDayStr(day) {
  const [y, m, d] = String(day || '').split('-').map(Number);
  if (!y || !m || !d) return '';
  const t = new Date(Date.UTC(y, m - 1, d)); t.setUTCDate(t.getUTCDate() - 1);
  return t.toISOString().slice(0, 10);
}
const checkinRewardFor = (idx) => (idx === 7 ? REWARD.checkinDay7Points : REWARD.checkinPoints);
/* 출석 상태(읽기 전용) — 사용자 문서의 checkinLastDay·checkinStreak 와 오늘(KST)로 계산.
   done: 오늘 이미 받음 · day: 오늘의 칸(1~7, 받기 전엔 오늘 받을 칸) · streak: 연속 일수(받기 전엔 어제까지)
   · reward: 오늘의 보상 · nextDay/nextReward: 다음에 도장 찍을 칸 · 하루 건너뛰면 1일차로 리셋. */
function checkinView(lastDay, streak, day) {
  const s = Math.max(0, Math.floor(Number(streak) || 0));
  const ld = String(lastDay || '');
  if (ld === day && s > 0) {
    const idx = ((s - 1) % 7) + 1;
    const next = (idx % 7) + 1;
    return { done: true, day: idx, streak: s, reward: checkinRewardFor(idx), nextDay: next, nextReward: checkinRewardFor(next) };
  }
  if (s > 0 && ld === prevDayStr(day)) {
    const idx = (s % 7) + 1;
    return { done: false, day: idx, streak: s, reward: checkinRewardFor(idx), nextDay: idx, nextReward: checkinRewardFor(idx) };
  }
  return { done: false, day: 1, streak: 0, reward: checkinRewardFor(1), nextDay: 1, nextReward: checkinRewardFor(1) };
}
/* 앱 안 디지털 상점(포인트 전용, 현금·실물 없음 — 적자 0). ad-reward.js 의 SHOP_ITEMS 와 같은 목록·가격.
   2027-01-02(1.4.0): 미니 펫(pet-*)·옷장(wear-*) 아이템 추가 — game/pets.js · game/wardrobe.js 목록과 같은 값이어야 합니다. */
/* 2027-01-02(1.6.0 → 1.6.1): 🏡 내 집 — 먹을거리(반복 구매·소모성). 별빛 전용 재화를 없애고 포인트(users/{uid}.point, 1P=1원)로 결제합니다.
   shopOwned 에 넣지 않습니다. game/cozy-house.js COZY_FOOD 의 price·이름과 같아야 합니다. */
const COZY_FOOD = {
  'food-tea':   { name: '쑥 허브티',   price: 3 },
  'food-latte': { name: '고구마 라떼', price: 4 },
  'food-bento': { name: '당근 도시락', price: 5 },
  'food-dango': { name: '별사탕 경단', price: 6 },
};
/* 2.2(2027-01-02 사용자 지시 "집도 너무 작아 늘릴수잇게해"): 🏠 내 집 넓히기 2·3단계.
   shopOwned 에 넣지 않고 users/{uid}.houseLevel 에 단계(2·3)를 기록합니다. game/cozy-house.js HOUSE_LEVELS 와 같은 값. */
const HOUSE_LEVELS = {
  'house-lv2': { level: 2, name: '넓은 집', price: 300 },
  'house-lv3': { level: 3, name: '큰 집', price: 800 },
};
const SHOP = {
  'shop-mat': { name: '별빛 돗자리', price: 30 },
  'shop-lamp': { name: '달빛 조명', price: 50 },
  'shop-chair': { name: '구름 의자', price: 80 },
  /* 미니 펫 6종 */
  'pet-cloud-baby': { name: '아기 구름이', price: 150 },
  'pet-moss-cat': { name: '이끼 고양이', price: 300 },
  'pet-pine-squirrel': { name: '솔방울 다람쥐', price: 500 },
  'pet-starlight-pup': { name: '별빛 강아지', price: 800 },
  'pet-moon-whale': { name: '달빛 아기 고래', price: 1400 },
  'pet-rainbow-fox': { name: '무지개 여우', price: 2000 },
  /* 신발·모자·망토·가방 12종 (기본 / 레어 / 한정) */
  'wear-daisy-pin': { name: '데이지 머리핀', price: 50 },
  'wear-sprout-sneakers': { name: '새싹 스니커즈', price: 100 },
  'wear-clover-pouch': { name: '클로버 크로스백', price: 150 },
  'wear-moss-cape': { name: '이끼 망토', price: 250 },
  'wear-cloud-runners': { name: '구름 러닝화', price: 600 },
  'wear-mushroom-hat': { name: '버섯 포인트 모자', price: 700 },
  'wear-star-backpack': { name: '별가루 배낭', price: 1100 },
  'wear-forest-cape': { name: '숲요정 망토', price: 1500 },
  'wear-moon-crown': { name: '달빛 왕관', price: 1800 },
  'wear-aurora-cape': { name: '오로라 망토', price: 2000 },
  'wear-starlight-sneakers': { name: '별빛 에디션 스니커즈', price: 2500 },
  'wear-rainbow-satchel': { name: '무지개 별빛 가방', price: 3000 },
  /* 1.6.2(2027-01-02) 레어·한정 기능성 5종 — game/wardrobe.js WARDROBE 와 이름·가격이 같아야 합니다 */
  'wear-magnet-pack': { name: '자석 배낭', price: 900 },
  'wear-golden-ecobag': { name: '황금 에코백', price: 1200 },
  'wear-cloud-wings': { name: '구름 날개', price: 1600 },
  'wear-lightning-cape': { name: '번개 망토', price: 2200 },
  'wear-starlight-crown': { name: '별빛 왕관', price: 2800 },
};

function loadServiceAccount() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) throw Object.assign(Error('FIREBASE_SERVICE_ACCOUNT_JSON is missing'), { code: 'config' });
  let obj; try { obj = JSON.parse(raw); } catch (e) { throw Object.assign(Error('FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON'), { code: 'config' }); }
  if (typeof obj === 'string') { try { obj = JSON.parse(obj); } catch (e) { throw Object.assign(Error('FIREBASE_SERVICE_ACCOUNT_JSON is double encoded'), { code: 'config' }); } }
  if (!obj || typeof obj !== 'object' || !obj.client_email || !obj.private_key) throw Object.assign(Error('FIREBASE_SERVICE_ACCOUNT_JSON is incomplete'), { code: 'config' });
  obj.private_key = String(obj.private_key).replace(/\\n/g, '\n');
  return obj;
}
function bootstrap() { if (admin.apps.length) return admin.app(); return admin.initializeApp({ credential: admin.credential.cert(loadServiceAccount()) }); }

/* 앱(번들)은 capacitor://localhost(iOS)·https://localhost(Android) 출처에서 이 API 를 부릅니다. */
const APP_ORIGINS = new Set(['https://eco-quest.kr', 'https://www.eco-quest.kr', 'capacitor://localhost', 'https://localhost', 'ionic://localhost']);
function allowCors(req, res) {
  const origin = String((req.headers && req.headers.origin) || '');
  if (APP_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Max-Age', '86400');
  }
}
const error = (res, status, message) => res.status(status).json({ error: message });
const KST = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const toMs = v => {
  if (!v) return 0;
  if (typeof v.toMillis === 'function') return v.toMillis();
  if (typeof v === 'number') return v;
  if (v.seconds != null) return Number(v.seconds) * 1000;
  const t = Date.parse(String(v)); return Number.isFinite(t) ? t : 0;
};

/* 부스트 상태 계산 — since/until 사이에서 1시간마다 1회 적립(가장 최근 정산 시각은 ticks). */
function boostView(b, now) {
  if (!b || !b.since) return null;
  const since = toMs(b.since), until = toMs(b.until);
  const maxTicks = Math.max(0, Math.floor((until - since) / HOUR));
  const elapsed = Math.min(maxTicks, Math.max(0, Math.floor((now - since) / HOUR)));
  const ticks = Math.max(0, Number(b.ticks) || 0);
  const pending = Math.max(0, elapsed - ticks);
  const done = now >= until;
  return { since, until, maxTicks, ticks, elapsed, pending, done, active: !done };
}
const boostPublic = v => v ? { active: !!v.active, since: v.since, until: v.until, ticks: v.ticks, maxTicks: v.maxTicks, pointsPerHour: REWARD.boostPointsPerHour } : { active: false, segments: null };
const shape = (balance, count, boost, trashCount = 0, quiz = {}, checkin = {}, ecoCount = 0) => ({
  ok: true, balance,
  todayCount: count, dailyLimit: REWARD.dailyLimit,
  remaining: Math.max(0, REWARD.dailyLimit - count), pointsPerAd: REWARD.pointsPerAd,
  missionDoubleBonus: REWARD.missionDoubleBonus,
  /* 2027-01-01(1.2.0): 쓰레기 줍깅 한 바퀴 보상(광고 1회 +2P) — 하루 3회 한도 현황 */
  trashRound: { points: REWARD.trashRoundPoints, dailyMax: REWARD.trashRoundDailyMax, todayCount: trashCount, remaining: Math.max(0, REWARD.trashRoundDailyMax - trashCount) },
  /* 2027-01-01(1.3.0): 오늘의 1줄 퀴즈 — 정답 +1P 하루 1회. quizSolved 는 오늘 맞힌 퀴즈 id(없으면 '') */
  quiz: { points: REWARD.quizPoints, dailyMax: REWARD.quizDailyMax, todayCount: Number(quiz.count) || 0, solved: !!quiz.solved, quizSolved: String(quiz.solved || ''), remaining: Math.max(0, REWARD.quizDailyMax - (Number(quiz.count) || 0)) },
  /* 2027-01-02(1.4.0): 매일 출석체크 — 7일 스트릭 현황 */
  checkin: {
    pointsPerDay: REWARD.checkinPoints, day7Points: REWARD.checkinDay7Points, cycleDays: 7,
    done: !!checkin.done, day: Number(checkin.day) || 1, streak: Number(checkin.streak) || 0,
    reward: Number(checkin.reward) || REWARD.checkinPoints,
    nextDay: Number(checkin.nextDay) || 1, nextReward: Number(checkin.nextReward) || REWARD.checkinPoints,
  },
  /* 2027-01-02(2.3): ♻️ 분리수거 팡! 클리어 광고 보상(+1P · 하루 5회) 현황 */
  ecoMatch: { points: REWARD.ecoMatchPoints, dailyMax: REWARD.ecoMatchDailyMax, todayCount: Number(ecoCount) || 0, remaining: Math.max(0, REWARD.ecoMatchDailyMax - (Number(ecoCount) || 0)) },
  boost: boostPublic(boost),
});

export function createAdRewardHandler(deps = {}) {
  const verifyToken = deps.verifyToken;
  const getDb = deps.getDb;
  const F = deps.FieldValue;
  const nowFn = typeof deps.now === 'function' ? deps.now : () => Date.now();
  const kstDay = typeof deps.kstDay === 'function' ? deps.kstDay : () => KST();
  const configReady = typeof deps.configReady === 'function' ? deps.configReady : () => !!process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  return async function handler(req, res) {
  allowCors(req, res);
  if (req.method === 'OPTIONS') { res.status(204).end(); return; }
  if (req.method !== 'POST') return error(res, 405, 'POST 요청만 가능해요');
  if (!configReady()) return error(res, 503, '인증 서버 설정이 아직 완료되지 않았어요');

  const header = req.headers.authorization || '', token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return error(res, 401, '로그인이 필요해요');

  let uid, db, day;   /* F(FieldValue) 는 공장(createAdRewardHandler)에서 받은 것을 씁니다 */
  try {
    const u = await verifyToken(token, true);
    /* 1.0.4(2026-12-27): 이메일 없이 시작하는 익명(게스트) 계정도 똑같이 참여합니다.
       하루 한도(adClaims)와 claimId 중복 제거는 익명 uid 에도 그대로 겁니다. */
    uid = u.uid; db = getDb(); day = kstDay(nowFn());
    const usr = await db.collection('users').doc(uid).get();
    if (!usr.exists) return error(res, 403, '기존 회원 등록이 먼저 필요해요');
  } catch (e) {
    console.error('ad-reward auth error', e.code || e.message);
    if (e.code === 'config') return error(res, 503, '인증 서버 설정을 읽지 못했어요');
    return error(res, 401, '인증 상태를 확인해 주세요');
  }

  const userRef = db.collection('users').doc(uid);
  const dailyRef = userRef.collection('adClaims').doc(day);
  const body = req.body || {};
  const now = nowFn();

  try {
    /* ── ① peek: 오늘 횟수·포인트·부스트 상태. 부스트 자동 적립분이 있으면 같이 정산합니다. ── */
    if (body.peek === true) {
      const out = await db.runTransaction(async tx => {
        const [daily, usr] = await Promise.all([tx.get(dailyRef), tx.get(userRef)]);
        const count = daily.exists ? Number(daily.get('count') || 0) : 0;
        const trashCount0 = daily.exists ? Number(daily.get('trashCount') || 0) : 0;
        const quizSolved0 = daily.exists ? String(daily.get('quizSolved') || '') : '';
        const quizCount0 = daily.exists ? Number(daily.get('quizCount') || 0) : 0;
        const checkin0 = checkinView(usr.get('checkinLastDay'), usr.get('checkinStreak'), day);
        const ecoCount0 = daily.exists ? Number(daily.get('ecoMatchCount') || 0) : 0;
        let balance = Number(usr.get('point') || 0);
        const view = boostView(usr.get('autoBoost'), now);
        let grant = 0, nextBoost = null;
        if (view) {
          if (view.pending > 0) {
            grant = view.pending * REWARD.boostPointsPerHour;
            balance += grant;
            tx.set(db.collection('pointLedgers').doc(), { uid, amount: grant, source: 'auto_boost', day, fromTick: view.ticks, toTick: view.elapsed, createdAt: F.serverTimestamp() });
          }
          if ((view.pending > 0 && view.done) || (view.pending === 0 && view.done)) {
            tx.update(userRef, { point: grant > 0 ? F.increment(grant) : F.increment(0), autoBoost: F.delete() });
          } else if (view.pending > 0) {
            tx.update(userRef, { point: F.increment(grant), autoBoost: { since: usr.get('autoBoost').since, until: usr.get('autoBoost').until, ticks: view.elapsed } });
            nextBoost = { ...view, ticks: view.elapsed, pending: 0 };
          } else {
            nextBoost = view;
          }
        }
        return { ...shape(balance, count, nextBoost, trashCount0, { count: quizCount0, solved: quizSolved0 }, checkin0, ecoCount0), autoGranted: grant };
      });
      return res.status(200).json(out);
    }

    /* ── ② spend: 앱 안 디지털 상점(포인트 차감) ── */
    if (body.spend === true) {
      const itemId = String(body.itemId || '');
      /* 1.6.1: 소모성 먹을거리 — 살 때마다 포인트(point)에서 차감, shopOwned 에 쌓지 않음. 별빛 전용 재화 없음. */
      const food = COZY_FOOD[itemId];
      if (food) {
        const out = await db.runTransaction(async tx => {
          const usr = await tx.get(userRef);
          const balance = Number(usr.get('point') || 0);
          if (balance < food.price) throw Object.assign(new Error(`포인트가 부족해요. ${food.name}은(는) ${food.price}P예요.`), { status: 409 });
          tx.update(userRef, { point: balance - food.price });
          tx.set(db.collection('pointLedgers').doc(), { uid, amount: -food.price, currency: 'point', source: 'cozy_food', itemId, itemName: food.name, day, createdAt: F.serverTimestamp() });
          return { ok: true, already: false, spent: food.price, currency: 'point', balance: balance - food.price, food: { id: itemId, name: food.name } };
        });
        return res.status(200).json(out);
      }
      /* 2.2: 🏠 내 집 넓히기 — 300P/800P 를 서버 트랜잭션으로 차감하고 users/{uid}.houseLevel 을 올립니다.
         이미 그 단계 이상이면 차감 없이 already:true(다른 기기에서 다시 눌러도 두 번 차감되지 않음). */
      const house = HOUSE_LEVELS[itemId];
      if (house) {
        const out = await db.runTransaction(async tx => {
          const usr = await tx.get(userRef);
          const balance = Number(usr.get('point') || 0);
          const cur = Math.max(1, Math.floor(Number(usr.get('houseLevel') || 1)));
          if (cur >= house.level) return { ok: true, already: true, spent: 0, balance, houseLevel: cur, house: { id: itemId, name: house.name, level: house.level, price: house.price } };
          if (house.level > cur + 1) throw Object.assign(new Error('집은 한 단계씩 넓힐 수 있어요.'), { status: 409 });
          if (balance < house.price) throw Object.assign(new Error(`포인트가 부족해요. ${house.name}은(는) ${house.price}P예요.`), { status: 409 });
          tx.update(userRef, { point: balance - house.price, houseLevel: house.level });
          tx.set(db.collection('pointLedgers').doc(), { uid, amount: -house.price, currency: 'point', source: 'house_expand', itemId, itemName: house.name, day, createdAt: F.serverTimestamp() });
          return { ok: true, already: false, spent: house.price, currency: 'point', balance: balance - house.price, houseLevel: house.level, house: { id: itemId, name: house.name, level: house.level, price: house.price } };
        });
        return res.status(200).json(out);
      }
      const item = SHOP[itemId];
      if (!item) return error(res, 400, '상점에 없는 아이템이에요');
      /* 2.1(2027-01-02): 기능성 한정 아이템 5종은 7일 기간제 소모품 — users/{uid}.shopTerms 에 만료 시각(ms)을 남깁니다.
         기간이 끝난 뒤 다시 사면 포인트를 새로 받고 만료 시각을 다시 잡습니다(그 전까지는 기존처럼 already:true · 차감 0). */
      const termMs = FUNCTIONAL_WEAR_IDS.includes(itemId) ? ITEM_TERMS.functional.ms : 0;
      const termDays = termMs ? Math.round(termMs / 86400000) : 0;
      const out = await db.runTransaction(async tx => {
        const usr = await tx.get(userRef);
        const balance = Number(usr.get('point') || 0);
        const owned = Array.isArray(usr.get('shopOwned')) ? usr.get('shopOwned').filter(x => typeof x === 'string') : [];
        const rawTerms = usr.get('shopTerms');
        const terms = rawTerms && typeof rawTerms === 'object' && !Array.isArray(rawTerms) ? { ...rawTerms } : {};
        const curAt = termMs ? Number(terms[itemId] || 0) : 0;
        const expired = !!(termMs && curAt > 0 && now >= curAt);
        if (owned.includes(itemId) && !expired) {
          /* 예전에 산 기능성 아이템(서버에 만료 시각이 없음)은 처음 한 번 지금부터 기간을 붙여 줍니다. */
          if (termMs && !(curAt > 0)) {
            const at = now + termMs;
            tx.update(userRef, { shopTerms: { ...terms, [itemId]: at } });
            return { ok: true, already: true, spent: 0, balance, shopOwned: owned, expiresAt: at, termDays };
          }
          return { ok: true, already: true, spent: 0, balance, shopOwned: owned, ...(curAt > 0 ? { expiresAt: curAt, termDays } : {}) };
        }
        if (balance < item.price) throw Object.assign(new Error(`포인트가 부족해요. ${item.name}은(는) ${item.price}P예요.`), { status: 409 });
        const nextOwned = owned.includes(itemId) ? owned : [...owned, itemId];
        const patch = { point: balance - item.price, shopOwned: nextOwned };
        let expiresAt = 0;
        if (termMs) { expiresAt = now + termMs; patch.shopTerms = { ...terms, [itemId]: expiresAt }; }
        tx.update(userRef, patch);
        tx.set(db.collection('pointLedgers').doc(), { uid, amount: -item.price, source: 'shop_spend', itemId, itemName: item.name, day, createdAt: F.serverTimestamp() });
        return { ok: true, already: false, spent: item.price, balance: balance - item.price, shopOwned: nextOwned, ...(expiresAt ? { expiresAt, termDays } : {}) };
      });
      return res.status(200).json(out);
    }

    /* ── ③ 광고 1회 시청 적립(ad·autowalk·boost·mission_double·trash) + 오늘의 퀴즈 정답(quiz, 광고 없음) + 매일 출석체크(checkin, 광고 없음) ── */
    const kind = ['ad', 'autowalk', 'boost', 'mission_double', 'trash', 'quiz', 'checkin', 'eco_match'].includes(String(body.kind)) ? String(body.kind) : 'ad';
    const claimId = String(body.claimId || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64);
    if (!claimId) return error(res, 400, 'claimId 가 필요해요');
    const adUnit = String(body.adUnit || '').slice(0, 80);
    const missionId = String(body.missionId || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64);

    /* 2027-01-01(1.3.0): 퀴즈는 서버가 오늘의 문제와 정답을 직접 확인합니다 — 클라이언트 신고(choiceIndex)만 보고 채점. */
    const quizId = String(body.quizId || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 8);
    if (kind === 'quiz') {
      if (!quizId || !(quizId in QUIZ_ANSWER)) return error(res, 400, 'quizId 가 필요해요');
      if (quizId !== todayQuizId(day)) return error(res, 409, '오늘의 퀴즈가 아니에요');
      if (QUIZ_ANSWER[quizId] !== Number(body.choiceIndex)) return error(res, 409, '아직 정답이 아니에요');
    }

    /* 2027-01-01: 흑자 단가(1P = 1원) — 광고 1회 수익(약 15~16원) 안쪽에서 지급합니다.
       광고 기본 2P + 부스트 자동 적립 최대 3P = 5P 로, 광고 1회 합계가 5P 를 넘지 않는지 검사합니다.
       퀴즈 정답은 광고 없는 +1P(≤ 5P 상한) 라 여기서도 상한 안에 듭니다. */
    let basePoints = kind === 'trash' ? REWARD.trashRoundPoints : kind === 'quiz' ? REWARD.quizPoints : kind === 'checkin' ? REWARD.checkinPoints : kind === 'eco_match' ? REWARD.ecoMatchPoints : REWARD.pointsPerAd;
    const perAdTotal = basePoints + (kind === 'boost' ? REWARD.boostHours * REWARD.boostPointsPerHour : 0);
    if (perAdTotal > AD_POINTS_CAP_PER_AD) return error(res, 500, '광고 보상 단가가 상한을 넘어요');

    const out = await db.runTransaction(async tx => {
      const reads = [tx.get(dailyRef), tx.get(userRef)];
      let missionClaim = null;
      const missionClaimRef = kind === 'mission_double' && missionId ? userRef.collection('dailyClaims').doc(day + '_' + missionId) : null;
      if (missionClaimRef) reads.push(tx.get(missionClaimRef));
      const [daily, usr, mClaim] = await Promise.all(reads);
      missionClaim = mClaim || null;
      if (!usr.exists) throw Object.assign(new Error('회원 문서를 찾을 수 없어요'), { status: 403 });
      const balance0 = Number(usr.get('point') || 0);
      const count = daily.exists ? Number(daily.get('count') || 0) : 0;
      const trashCount = daily.exists ? Number(daily.get('trashCount') || 0) : 0;
      const quizCount = daily.exists ? Number(daily.get('quizCount') || 0) : 0;
      const quizSolved = daily.exists ? String(daily.get('quizSolved') || '') : '';
      const checkinCount = daily.exists ? Number(daily.get('checkinCount') || 0) : 0;
      const ecoCount = daily.exists ? Number(daily.get('ecoMatchCount') || 0) : 0;
      let checkinStreakNext = 0;   /* kind 'checkin' 일 때만 채워집니다 */
      const ids = daily.exists && Array.isArray(daily.get('claimIds')) ? daily.get('claimIds') : [];
      const dbl = daily.exists && Array.isArray(daily.get('missionDouble')) ? daily.get('missionDouble') : [];
      if (ids.includes(claimId)) {
        const view = boostView(usr.get('autoBoost'), now);
        return { duplicate: true, granted: 0, ...shape(balance0, count, view, trashCount, { count: quizCount, solved: quizSolved || (kind === 'quiz' ? quizId : '') }, checkinView(usr.get('checkinLastDay'), usr.get('checkinStreak'), day), ecoCount) };
      }
      if (kind === 'mission_double') {
        if (!missionId) throw Object.assign(new Error('missionId 가 필요해요'), { status: 400 });
        if (!missionClaim || !missionClaim.exists) throw Object.assign(new Error('오늘 인증한 미션만 2배 보상을 받을 수 있어요'), { status: 409 });
        if (dbl.includes(missionId)) throw Object.assign(new Error('이 미션은 오늘 이미 2배 보상을 받았어요'), { status: 409 });
      }
      if (kind === 'trash') {
        /* 쓰레기 줍깅 한 바퀴 보상은 일반 광고 5회 한도와 따로 하루 3회까지 */
        if (trashCount >= REWARD.trashRoundDailyMax) throw Object.assign(new Error('오늘은 쓰레기 줍깅 보상을 다 받았어요. 내일 다시 만나요.'), { status: 409 });
      } else if (kind === 'eco_match') {
        /* 분리수거 팡 클리어 보상은 일반 광고 한도와 따로 하루 5회 */
        if (ecoCount >= REWARD.ecoMatchDailyMax) throw Object.assign(new Error('오늘은 분리수거 팡 보상을 다 받았어요. 내일 다시 만나요.'), { status: 409 });
      } else if (kind === 'quiz') {
        /* 오늘의 퀴즈 보상은 일반 광고 한도와 따로 하루 1회 */
        if (quizSolved || quizCount >= REWARD.quizDailyMax) throw Object.assign(new Error('오늘의 퀴즈 보상은 이미 받았어요'), { status: 409 });
      } else if (kind === 'checkin') {
        /* 매일 출석체크 — 일반 광고 한도와 따로 한국 시간 하루 1회. 연속 출석은 서버(사용자 문서)가 직접 셈. */
        if (checkinCount >= REWARD.checkinDailyMax || usr.get('checkinLastDay') === day) throw Object.assign(new Error('오늘 출석은 이미 받았어요. 내일 다시 만나요.'), { status: 409 });
        checkinStreakNext = (usr.get('checkinLastDay') === prevDayStr(day)) ? (Math.max(0, Number(usr.get('checkinStreak') || 0)) + 1) : 1;
        /* 1~6일차 +1P · 7일차 +3P — 광고 1회 지급 상한(5P) 안 */
        basePoints = checkinRewardFor(((checkinStreakNext - 1) % 7) + 1);
        if (basePoints > AD_POINTS_CAP_PER_AD) throw Object.assign(new Error('출석 보상이 상한을 넘어요'), { status: 500 });
      } else if (count >= REWARD.dailyLimit) throw Object.assign(new Error('오늘은 광고 포인트를 다 받았어요. 내일 다시 만나요.'), { status: 409 });

      /* 1.6.0(2027-01-02): 연속 광고 시청 쿨타임 20초 — 무효 트래픽·계정 정지 방지(서버 가드). */
      if (AD_KINDS.includes(kind)) {
        const lastAd = Number(usr.get('lastAdAtMs') || 0);
        if (lastAd && now - lastAd < REWARD.adCooldownSec * 1000) throw Object.assign(new Error('광고는 연속으로 보지 말고 잠시 뒤 다시 시도해 주세요.'), { status: 409 });
      }

      /* 자동 수확 부스트 자동 적립분 정산 */
      const view = boostView(usr.get('autoBoost'), now);
      const boostGrant = view && view.pending > 0 ? view.pending * REWARD.boostPointsPerHour : 0;
      let nextBoost = view ? { ...view, ticks: view.ticks + (view.pending > 0 ? view.pending : 0), pending: 0 } : null;
      if (nextBoost && view && view.pending > 0) nextBoost.elapsed = view.elapsed;

      const adPoints = basePoints;
      const granted = adPoints + boostGrant;
      const updates = kind === 'checkin'
        ? { point: F.increment(granted), checkinLastDay: day, checkinStreak: checkinStreakNext }
        : { point: F.increment(granted), lastAdRewardAt: F.serverTimestamp(), lastAdRewardDate: day };
      if (AD_KINDS.includes(kind)) updates.lastAdAtMs = now;   /* 1.6.0: 다음 광고까지 20초 쿨타임 */

      if (kind === 'boost') {
        if (view && view.active) {
          /* 이미 켜져 있으면 남은 시간에 4시간을 더합니다(총 12시간 넘지 않게). */
          const until = Math.min(view.until + REWARD.boostHours * HOUR, view.since + REWARD.boostMaxHours * HOUR);
          const next = boostView({ since: view.since, until, ticks: nextBoost ? nextBoost.ticks : view.ticks }, now);
          tx.update(userRef, { ...updates, autoBoost: { since: new Date(view.since), until: new Date(until), ticks: next.ticks } });
          nextBoost = next;
        } else {
          const since = now, until = now + REWARD.boostHours * HOUR;
          tx.update(userRef, { ...updates, autoBoost: { since: new Date(since), until: new Date(until), ticks: 0 } });
          nextBoost = boostView({ since, until, ticks: 0 }, now);
        }
      } else if (nextBoost && view && view.done) {
        tx.update(userRef, { ...updates, autoBoost: F.delete() });
        nextBoost = null;
      } else if (nextBoost && view && view.pending > 0) {
        const raw = usr.get('autoBoost');
        tx.update(userRef, { ...updates, autoBoost: { since: raw.since, until: raw.until, ticks: view.elapsed } });
      } else {
        tx.update(userRef, updates);
      }

      const dailyUpdate = {
        count: (kind === 'trash' || kind === 'quiz' || kind === 'checkin' || kind === 'eco_match') ? count : count + 1,   /* 줍깅·퀴즈·출석·분리수거 보상은 일반 광고 횟수(count) 를 먹지 않는다 */
        claimIds: [...ids, claimId].slice(-(REWARD.dailyLimit + REWARD.trashRoundDailyMax + REWARD.quizDailyMax + REWARD.checkinDailyMax + REWARD.ecoMatchDailyMax + 4)),
        updatedAt: F.serverTimestamp(),
      };
      if (kind === 'trash') dailyUpdate.trashCount = trashCount + 1;
      if (kind === 'quiz') { dailyUpdate.quizCount = quizCount + 1; dailyUpdate.quizSolved = quizId; }
      if (kind === 'checkin') { dailyUpdate.checkinCount = 1; dailyUpdate.checkinDay = ((checkinStreakNext - 1) % 7) + 1; }
      if (kind === 'eco_match') dailyUpdate.ecoMatchCount = ecoCount + 1;
      if (kind === 'mission_double') dailyUpdate.missionDouble = [...dbl, missionId].slice(-40);
      tx.set(dailyRef, dailyUpdate, { merge: true });

      const source = kind === 'mission_double' ? 'mission_double' : kind === 'boost' ? 'auto_boost_start' : kind === 'autowalk' ? 'auto_walk' : kind === 'trash' ? 'trash_round' : kind === 'quiz' ? 'quiz' : kind === 'checkin' ? 'checkin' : kind === 'eco_match' ? 'eco_match' : 'ad_reward';
      tx.set(db.collection('pointLedgers').doc(), { uid, amount: adPoints, source, claimId, adUnit, ...(missionId ? { missionId } : {}), day, createdAt: F.serverTimestamp() });
      if (boostGrant > 0) tx.set(db.collection('pointLedgers').doc(), { uid, amount: boostGrant, source: 'auto_boost', day, fromTick: view.ticks, toTick: view.elapsed, createdAt: F.serverTimestamp() });

      const checkinAfter = kind === 'checkin'
        ? checkinView(day, checkinStreakNext, day)
        : checkinView(usr.get('checkinLastDay'), usr.get('checkinStreak'), day);
      return {
        duplicate: false, granted, adPoints, boostGrant, kind,
        ...shape(balance0 + granted, (kind === 'trash' || kind === 'quiz' || kind === 'checkin' || kind === 'eco_match') ? count : count + 1, nextBoost, kind === 'trash' ? trashCount + 1 : trashCount, { count: kind === 'quiz' ? quizCount + 1 : quizCount, solved: kind === 'quiz' ? quizId : quizSolved }, checkinAfter, kind === 'eco_match' ? ecoCount + 1 : ecoCount),
      };
    });
    res.status(200).json(out);
  } catch (e) {
    console.error('ad-reward failed', e.message);
    error(res, e.status || 500, e.status ? e.message : '포인트 적립이 완료되지 않았어요. 다시 확인해 주세요');
  }
  };
}

let defaultHandler = null;
export default async function handler(req, res) {
  if (!defaultHandler) {
    defaultHandler = createAdRewardHandler({
      verifyToken: async (token, checkRevoked) => { bootstrap(); return admin.auth().verifyIdToken(token, checkRevoked); },
      getDb: () => { bootstrap(); return admin.firestore(); },
      FieldValue: admin.firestore.FieldValue,
      now: () => Date.now(),
      kstDay: () => KST(),
      configReady: () => !!process.env.FIREBASE_SERVICE_ACCOUNT_JSON,
    });
  }
  return defaultHandler(req, res);
}
