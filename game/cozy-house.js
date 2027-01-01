/* 뽀송별 1.6.1 → 1.6.2 🏡 내 집(아늑한 토끼집 — 츠키 감성 코지 하우스) — 2027-01-02
   · 1.6.2(#87369/#87389): 2D 흰 스티커 토끼를 없애고 내 3D 토끼 미리보기(createRabbitPreview)를 방 안에 올립니다.
     먹이를 먹이면 3D 토끼가 폴짝 뛰며 반응하고, 꾸미기 시트가 열려 있을 때 뒤로가기는 시트부터 닫습니다.
   ────────────────────────────────────────────────────────────────────────
   · 방 배경은 game/room-bg-cozy.png(756×1344 = 9:16, 웹은 webp) 한 장. 그 안 6곳 슬롯에
     기존 items.js DECOR 9종을 bag.placed 순서 그대로 그립니다(3D 별 소품과 같은 순서).
   · 밥·차·간식 6종: 물(무료) · 쑥 허브티 3 · 고구마 라떼 4 · 당근 도시락 5 · 별사탕 경단 6 · 특식 도시락(광고).
     2027-01-02 1.6.1 사용자 확정 "따로 두지마 합쳐": 별빛 전용 재화를 없애고 유료 4종도 내 포인트(P, 1P=1원)로 결제합니다.
     서버 차감은 기존 api/pposong-ad-reward.js spend:true 의 COZY_FOOD 분기 — 새 API 없음.
   · 상태(포만감·기분·하트·먹인 횟수)는 이 기기의 bag.cozy(pposong-items-v4)에만 저장합니다.
   · 대사: 시간대별 혼잣말 12개(아침·낮·밤 4개씩, KO+EN) + 먹이 반응 12개 + 배고픔/배부름 보조 대사. */
import { COLLECT, DECOR, findDecor, normCozy } from './items.js?v=12';
import { spendPoints, watchAdAndClaim, adRewardAvailable, kstDay, popReward, fmtNum, getRewardStatus } from './ad-reward.js?v=9';
import { getLang } from './i18n.js?v=54';

/* ── 밥 · 차 · 간식 6종 ───────────────────────────────────────────────────
   pay: 'free'(물 · 로컬만) / 'point'(내 포인트 P 서버 차감) / 'ad'(기존 광고 보상 재사용 + 로컬 지급).
   price 는 포인트(P) 개수 — api/pposong-ad-reward.js COZY_FOOD 의 이름·가격과 같아야 합니다. */
export const COZY_FOOD = Object.freeze([
  { id: 'food-water',   name: '물 한 잔',     nameEn: 'Glass of water', emoji: '💧', price: 0, pay: 'free',      fullness: 2,  mood: 1,  hearts: 1, key: 'water',   dailyMax: 10 },
  { id: 'food-tea',     name: '쑥 허브티',   nameEn: 'Mugwort tea',    emoji: '🍵', price: 3, pay: 'point', fullness: 6,  mood: 6,  hearts: 2, key: 'tea',     dailyMax: 0 },
  { id: 'food-latte',   name: '고구마 라떼', nameEn: 'Sweet potato latte', emoji: '🥛', price: 4, pay: 'point', fullness: 8,  mood: 8,  hearts: 2, key: 'latte',   dailyMax: 0 },
  { id: 'food-bento',   name: '당근 도시락', nameEn: 'Carrot lunchbox', emoji: '🥕', price: 5, pay: 'point', fullness: 14, mood: 10, hearts: 3, key: 'bento',   dailyMax: 0 },
  { id: 'food-dango',   name: '별사탕 경단', nameEn: 'Starcandy dango', emoji: '🍡', price: 6, pay: 'point', fullness: 10, mood: 18, hearts: 3, key: 'dango',   dailyMax: 0 },
  { id: 'food-special', name: '특식 도시락', nameEn: 'Special lunchbox', emoji: '🍱', price: 0, pay: 'ad',        fullness: 20, mood: 20, hearts: 5, key: 'special', dailyMax: 3 },
]);
export function cozyFood(id) { return COZY_FOOD.find((f) => f.id === id) || null; }

/* ── 꾸밈 슬롯 6곳 (무대 % 좌표, anchor = 소품 바닥 가운데) ─────────────── */
export const COZY_SLOTS = Object.freeze([
  { id: 'S0', x: 22, y: 77, scale: 0.86 },
  { id: 'S1', x: 76, y: 77, scale: 0.86 },
  { id: 'S2', x: 30, y: 63, scale: 0.74 },
  { id: 'S3', x: 68, y: 63, scale: 0.74 },
  { id: 'S4', x: 30, y: 91, scale: 1.00 },
  { id: 'S5', x: 70, y: 91, scale: 1.00 },
]);
/* 스프라이트 가로 크기(무대 가로 기준 %, scale 1.0). 세로는 SVG viewBox 비율대로 자동. */
export const COZY_SPRITE_W = Object.freeze({ rug: 34, lamp: 22, chair: 24, plant: 21 });
export const COZY_BUNNY = Object.freeze({ x: 50, y: 86, w: 19.5 });
export const COZY_BUBBLE = Object.freeze({ x: 50, y: 61 });
export const COZY_MAX_DECOR = 6;

/* ── 츠키 감성 랜덤 대사 ────────────────────────────────────────────────── */
export const COZY_LINES = Object.freeze({
  morning: Object.freeze([
    { id: 'm1', ko: '아침 햇살이 마루에 살금살금 내려왔어. 오늘도 천천히 가자.', en: "Morning sunbeams tiptoed onto the floor. Let's take today slow." },
    { id: 'm2', ko: '창문 열면 풀 냄새가 솔솔 나. 한 번 크게 숨 쉬어 볼까?', en: 'When I open the window, I can smell the grass. Shall we take a big breath?' },
    { id: 'm3', ko: '아직 눈이 뻑뻑해… 따뜻한 차 한 잔이면 깨겠지.', en: 'My eyes are still sleepy… A warm cup of tea should wake me up.' },
    { id: 'm4', ko: '화분에 물 주기 좋은 아침이야. 잎사귀가 반짝반짝해.', en: 'A fine morning to water the plants. Their leaves are sparkling.' },
  ]),
  day: Object.freeze([
    { id: 'd1', ko: '바깥이 환해. 창가에 앉아 있으면 시간 가는 줄 모르겠어.', en: "It's so bright outside. Sitting by the window, I lose track of time." },
    { id: 'd2', ko: '햇살이 마루 위에서 낮잠 자는 중이야. 나도 옆에 누울래.', en: "The sunlight is napping on the floor. I'll nap next to it too." },
    { id: 'd3', ko: '배가 꼬르륵… 뭐 맛있는 거 없나?', en: 'My tummy is rumbling… Got anything tasty?' },
    { id: 'd4', ko: '바람이 창문을 톡톡 두드려. 같이 놀자고 그러는 걸까?', en: 'The breeze is tapping on the window. Maybe it wants to play.' },
  ]),
  night: Object.freeze([
    { id: 'n1', ko: '해가 지면 방이 더 포근해지는 것 같아.', en: 'The room feels even cozier once the sun goes down.' },
    { id: 'n2', ko: '등불을 켜면 마음까지 환해져. 오늘 수고했어.', en: 'Lighting the lamp brightens my heart too. You did well today.' },
    { id: 'n3', ko: '별이 하나둘 올라와. 오늘 하루는 어땠어?', en: 'The stars are coming out one by one. How was your day?' },
    { id: 'n4', ko: '조용한 밤이야. 내일의 나에게도 잘 자라고 말해 주자.', en: "It's a quiet night. Let's tell tomorrow's me to sleep well." },
  ]),
});

/* 먹이 반응 대사 (6종 × 2) */
export const COZY_FEED_LINES = Object.freeze({
  'food-water': Object.freeze([
    { ko: '꿀꺽꿀꺽! 물 한 잔이 이렇게 시원할 수가.', en: 'Gulp gulp! A glass of water can be this refreshing.' },
    { ko: '물 마시니 몸이 한결 가벼워졌어.', en: 'After that water, I feel so much lighter.' },
  ]),
  'food-tea': Object.freeze([
    { ko: '음~ 쑥 향이 좋아. 마음이 따뜻해져.', en: 'Mmm, the mugwort scent is lovely. It warms my heart.' },
    { ko: '쑥 허브티 한 모금에 하루가 포근해져.', en: 'One sip of mugwort tea makes the whole day cozy.' },
  ]),
  'food-latte': Object.freeze([
    { ko: '고구마 라떼 달콤해… 손이 따뜻해져.', en: 'The sweet potato latte is so sweet… my hands feel warm.' },
    { ko: '한 모금, 또 한 모금. 오늘의 작은 선물이야.', en: 'One sip, then another. A little gift for today.' },
  ]),
  'food-bento': Object.freeze([
    { ko: '당근이 아삭아삭! 기운이 뿅 나는 도시락이야.', en: 'Crunchy carrots! This lunchbox gives me a burst of energy.' },
    { ko: '냠냠, 이 도시락 최고야! 고마워.', en: 'Nom nom, this lunchbox is the best! Thank you.' },
  ]),
  'food-dango': Object.freeze([
    { ko: '별사탕 경단 반짝반짝! 달콤함이 입안에 퍼져.', en: 'The starcandy dango sparkles! Sweetness fills my mouth.' },
    { ko: '경단 냠! 기분이 별처럼 반짝여.', en: 'Dango yum! My mood sparkles like a star.' },
  ]),
  'food-special': Object.freeze([
    { ko: '와아, 특식 도시락이야! 냄새부터 끝내줘.', en: 'Wow, a special lunchbox! It smells amazing.' },
    { ko: '오늘은 특별한 날이야! 냠냠냠.', en: "Today is a special day! Nom nom nom." },
  ]),
});

/* 상태 보조 대사 */
export const COZY_STATE_LINES = Object.freeze({
  hungry: Object.freeze([
    { ko: '배에서 꼬르륵 소리가 났어… 뭐 좀 먹을까?', en: 'My tummy just growled… Shall we eat something?' },
    { ko: '물 한 잔이라도 마실까? 배에서 소리가 나.', en: 'Maybe a glass of water? My tummy keeps rumbling.' },
    { ko: '배가 너무 고파… 밥 냄새가 그리워.', en: "I'm so hungry… I miss the smell of a warm meal." },
  ]),
  full: Object.freeze([
    { ko: '배가 빵빵해. 행복한 고민이야.', en: 'My tummy is full. What a happy problem.' },
  ]),
});
export const COZY_FULL_TEXT = Object.freeze({ ko: '배가 빵빵해… 더는 못 먹겠어.', en: "I'm full… I couldn't eat another bite." });

/* 9종 DECOR 스프라이트 — 목업(cozy-house-mockup.html)의 인라인 SVG 그대로. */
export const SPRITE = {
  'mat': () => `<svg viewBox="0 0 160 60">
    <ellipse cx="80" cy="31" rx="76" ry="26" fill="#f2b9ab"/>
    <ellipse cx="80" cy="29" rx="76" ry="25" fill="#f7c9bc"/>
    <ellipse cx="80" cy="29" rx="63" ry="19" fill="none" stroke="#fff0dc" stroke-width="3" stroke-dasharray="2 7" stroke-linecap="round"/>
    <g fill="#fff3e2"><circle cx="40" cy="26" r="4"/><circle cx="80" cy="16" r="4"/><circle cx="120" cy="26" r="4"/><circle cx="62" cy="38" r="3.4"/><circle cx="100" cy="38" r="3.4"/></g>
    <g fill="#f08f7c"><circle cx="40" cy="26" r="1.7"/><circle cx="80" cy="16" r="1.7"/><circle cx="120" cy="26" r="1.7"/><circle cx="62" cy="38" r="1.5"/><circle cx="100" cy="38" r="1.5"/></g>
  </svg>`,
  'shop-mat': () => `<svg viewBox="0 0 160 60">
    <ellipse cx="80" cy="31" rx="76" ry="26" fill="#2f4668"/>
    <ellipse cx="80" cy="29" rx="76" ry="25" fill="#3c5882"/>
    <ellipse cx="80" cy="29" rx="63" ry="19" fill="none" stroke="#ffe9a8" stroke-width="2.6" stroke-dasharray="2 7" stroke-linecap="round"/>
    <g fill="#ffe9a8"><path d="M38 22l2.4 5 5.4.7-4 3.7.9 5.3-4.7-2.6-4.7 2.6.9-5.3-4-3.7 5.4-.7z"/><path d="M80 11l2.4 5 5.4.7-4 3.7.9 5.3-4.7-2.6-4.7 2.6.9-5.3-4-3.7 5.4-.7z"/><path d="M120 22l2.4 5 5.4.7-4 3.7.9 5.3-4.7-2.6-4.7 2.6.9-5.3-4-3.7 5.4-.7z"/></g>
    <g fill="#fff7d6" opacity=".9"><circle cx="60" cy="38" r="1.5"/><circle cx="100" cy="38" r="1.5"/><circle cx="80" cy="42" r="1.2"/></g>
  </svg>`,
  'lamp': () => `<svg viewBox="0 0 90 150">
    <ellipse cx="45" cy="144" rx="22" ry="5" fill="rgba(40,25,15,.18)"/>
    <defs><radialGradient id="gl-warm"><stop offset="0" stop-color="#ffe39a" stop-opacity=".72"/><stop offset="1" stop-color="#ffe39a" stop-opacity="0"/></radialGradient></defs>
    <circle cx="45" cy="56" r="40" fill="url(#gl-warm)"/>
    <rect x="41" y="78" width="8" height="60" rx="3.5" fill="#9b7b63"/>
    <rect x="27" y="136" width="36" height="8" rx="4" fill="#8b6a55"/>
    <ellipse cx="45" cy="52" rx="24" ry="28" fill="#fff3cf"/>
    <path d="M25 44 q20 -13 40 0" stroke="#e7b76b" stroke-width="2.2" fill="none"/>
    <path d="M45 27 l4.6 9.3 10.3 1.4-7.5 7.2 1.8 10.2-9.2-4.9-9.2 4.9 1.8-10.2-7.5-7.2 10.3-1.4z" fill="#f2c95c"/>
    <rect x="34" y="22" width="22" height="6" rx="3" fill="#a9835a"/>
    <rect x="37" y="78" width="16" height="6" rx="3" fill="#a9835a"/>
  </svg>`,
  'mission-lamp': () => `<svg viewBox="0 0 90 150">
    <ellipse cx="45" cy="144" rx="22" ry="5" fill="rgba(40,25,15,.18)"/>
    <defs><radialGradient id="gl-mint"><stop offset="0" stop-color="#bff2dc" stop-opacity=".85"/><stop offset="1" stop-color="#bff2dc" stop-opacity="0"/></radialGradient></defs>
    <circle cx="45" cy="60" r="40" fill="url(#gl-mint)"/>
    <rect x="41" y="86" width="8" height="52" rx="3.5" fill="#7e9a8a"/>
    <rect x="27" y="136" width="36" height="8" rx="4" fill="#6f8b7c"/>
    <ellipse cx="45" cy="56" rx="23" ry="27" fill="#f2fff8"/>
    <path d="M22 49 q23 -14 46 0" stroke="#7fcdaf" stroke-width="2.2" fill="none"/>
    <path d="M45 33 l4.4 8.9 9.8 1.3-7.1 6.9 1.7 9.7-8.8-4.7-8.8 4.7 1.7-9.7-7.1-6.9 9.8-1.3z" fill="#4fc39a"/>
    <rect x="35" y="28" width="20" height="6" rx="3" fill="#6f8b7c"/>
    <rect x="38" y="86" width="14" height="6" rx="3" fill="#6f8b7c"/>
  </svg>`,
  'shop-lamp': () => `<svg viewBox="0 0 90 150">
    <ellipse cx="45" cy="144" rx="22" ry="5" fill="rgba(40,25,15,.18)"/>
    <defs><radialGradient id="gl-moon"><stop offset="0" stop-color="#d9e0ff" stop-opacity=".9"/><stop offset="1" stop-color="#d9e0ff" stop-opacity="0"/></radialGradient></defs>
    <circle cx="45" cy="56" r="40" fill="url(#gl-moon)"/>
    <rect x="41" y="78" width="8" height="60" rx="3.5" fill="#9d8aa6"/>
    <rect x="27" y="136" width="36" height="8" rx="4" fill="#8a7794"/>
    <ellipse cx="45" cy="52" rx="24" ry="28" fill="#f6f3ff"/>
    <path d="M55 33 a24 24 0 1 0 0 38 a20 20 0 1 1 0 -38z" fill="#f7d774"/>
    <rect x="34" y="22" width="22" height="6" rx="3" fill="#8a7794"/>
    <rect x="37" y="78" width="16" height="6" rx="3" fill="#8a7794"/>
  </svg>`,
  'chair': () => `<svg viewBox="0 0 110 140">
    <ellipse cx="55" cy="133" rx="36" ry="6" fill="rgba(40,25,15,.18)"/>
    <rect x="20" y="16" width="12" height="72" rx="5" fill="#b58d73"/>
    <rect x="78" y="16" width="12" height="72" rx="5" fill="#b58d73"/>
    <rect x="20" y="26" width="70" height="12" rx="5" fill="#c79e82"/>
    <rect x="16" y="66" width="78" height="16" rx="7" fill="#d1a98b"/>
    <rect x="22" y="80" width="11" height="48" rx="4.5" fill="#a07a63"/>
    <rect x="77" y="80" width="11" height="48" rx="4.5" fill="#a07a63"/>
    <rect x="30" y="100" width="50" height="7" rx="3.5" fill="#a07a63"/>
  </svg>`,
  'shop-chair': () => `<svg viewBox="0 0 120 130">
    <ellipse cx="60" cy="121" rx="40" ry="6.5" fill="rgba(40,25,15,.18)"/>
    <g fill="#fdfdff">
      <circle cx="30" cy="74" r="22"/><circle cx="60" cy="62" r="26"/><circle cx="90" cy="74" r="22"/>
      <rect x="22" y="74" width="76" height="30" rx="15"/>
      <circle cx="60" cy="34" r="20"/>
    </g>
    <path d="M30 63 q10 -9 22 -4 M68 62 q12 -6 22 4" stroke="#dfe6f2" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <ellipse cx="60" cy="80" rx="26" ry="11" fill="#e6ecf7"/>
    <rect x="30" y="104" width="12" height="14" rx="5" fill="#cdd7e8"/>
    <rect x="78" y="104" width="12" height="14" rx="5" fill="#cdd7e8"/>
  </svg>`,
  'mission-plant': () => `<svg viewBox="0 0 90 120">
    <ellipse cx="45" cy="113" rx="24" ry="5" fill="rgba(40,25,15,.18)"/>
    <path d="M45 78 c-1 -16 2 -24 0 -34" stroke="#5da878" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path d="M45 56 c-16 -4 -20 -18 -20 -18 c12 -2 20 6 20 18z" fill="#7fcb95"/>
    <path d="M45 48 c18 -4 22 -18 22 -18 c-13 -2 -22 6 -22 18z" fill="#68b984"/>
    <path d="M45 42 c-3 -10 3 -20 3 -20 c6 8 4 16 -3 20z" fill="#93d8a6"/>
    <path d="M22 82 l46 0 l-5 29 a6 6 0 0 1 -6 5 l-24 0 a6 6 0 0 1 -6 -5z" fill="#d8966a"/>
    <rect x="19" y="76" width="52" height="11" rx="5" fill="#e7ac84"/>
    <ellipse cx="45" cy="82" rx="18" ry="4" fill="#8a5f46"/>
  </svg>`,
  'sea-pot': () => `<svg viewBox="0 0 90 120">
    <ellipse cx="45" cy="113" rx="24" ry="5" fill="rgba(40,25,15,.18)"/>
    <path d="M42 78 c-2 -16 -10 -22 -14 -28 c4 -2 8 0 10 4 c-1 -8 -1 -14 3 -20 c4 6 5 14 4 22 c4 -6 10 -9 14 -8 c-2 8 -8 16 -13 22 l-4 8z" fill="#f0a8a8"/>
    <path d="M48 78 c1 -12 5 -18 10 -22 c3 3 2 8 0 12 c5 -5 10 -6 15 -4 c-3 7 -10 12 -19 14z" fill="#f5bfbf"/>
    <path d="M23 82 l44 0 c0 16 -9 30 -22 30 c-13 0 -22 -14 -22 -30z" fill="#85c7d7"/>
    <rect x="20" y="76" width="50" height="11" rx="5" fill="#a5dbe7"/>
    <path d="M25 97 q10 -6 20 0 q10 6 20 0" stroke="#eef9fc" stroke-width="3" fill="none" stroke-linecap="round"/>
  </svg>`,
};
/* 1.6.2(2027-01-02 · #87369/#87389): 납작한 2D 흰 SVG 토끼(BUNNY_SVG)를 없앴습니다.
   대신 engine.js createRabbitPreview 로 내 3D 토끼(현재 색·왕관·망토·신발·가방·미니 펫 그대로)를
   투명 배경 실시간 WebGL 캔버스(cozy-bunny3d)에 그려 방 가운데 바닥 위에 올립니다. */
/* 3D(engine.setHomeDecor)와 같은 규칙의 종류 판정 */
export function familyOf(id) { return id.includes('mat') ? 'rug' : id.includes('lamp') ? 'lamp' : id.includes('chair') ? 'chair' : 'plant'; }
/* KST 시각 → 시간대(아침 05–10:59 · 낮 11–16:59 · 밤 그 외) */
export function cozyBucket(hour) { const h = Number(hour); return h >= 5 && h < 11 ? 'morning' : h >= 11 && h < 17 ? 'day' : 'night'; }
/* 최근 4개(같은 대사 연속 금지)를 빼고 뽑기. 남는 게 없으면 전체에서. */
export function pickCozyLine(list, recent = [], rnd = Math.random) {
  const arr = Array.isArray(list) ? list : [];
  if (!arr.length) return null;
  const seen = new Set((recent || []).slice(-4).map((x) => (x && typeof x === 'object' ? x.id : x)));
  const pool = arr.filter((x) => x && !seen.has(x.id));
  const from = pool.length ? pool : arr;
  let r = Number(rnd());
  if (!Number.isFinite(r)) r = 0;
  r = Math.min(0.999999, Math.max(0, r));
  return from[Math.floor(r * from.length)] || null;
}
/* 포만감은 15분에 −1 · 기분은 40분에 −1 (오프라인 누적 포함, 최대 24시간까지 반영) */
export function decayCozy(cozy, now) {
  if (!cozy || typeof cozy !== 'object') return cozy;
  const t = Number(now) || Date.now();
  const last = Number(cozy.lastTickAt) || 0;
  if (!last) { cozy.lastTickAt = t; return cozy; }
  const elapsed = Math.min(Math.max(0, t - last), 86400000);
  const dropFull = Math.floor(elapsed / 900000), dropMood = Math.floor(elapsed / 2400000);
  if (dropFull > 0) cozy.fullness = Math.max(0, (Number(cozy.fullness) || 0) - dropFull);
  if (dropMood > 0) cozy.mood = Math.max(0, (Number(cozy.mood) || 0) - dropMood);
  cozy.lastTickAt = t;
  return cozy;
}
/* 날짜(KST)가 바뀌면 오늘 먹인 횟수 초기화 */
export function resetCozyDay(cozy, day) {
  if (!cozy || typeof cozy !== 'object') return cozy;
  const d = String(day || '');
  if (cozy.fedDay !== d) {
    cozy.fedDay = d;
    const fed = cozy.fed && typeof cozy.fed === 'object' ? cozy.fed : {};
    cozy.fed = { water: 0, tea: 0, latte: 0, bento: 0, dango: 0, special: 0 };
    void fed;
  }
  return cozy;
}
export function cozyLineText(line, lang = 'ko') {
  if (!line) return '';
  return lang === 'en' ? (line.en || line.ko || '') : (line.ko || line.en || '');
}
function kstHourNow() {
  try { return Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', hour: '2-digit', hour12: false }).format(new Date())); }
  catch (e) { return 12; }
}

/* ── 꾸미기 목록(가방 > 내 쉼터 패널과 내 집의 '꾸미기' 시트가 함께 씁니다) ── */
export function mountDecorList(container, deps = {}, opts = {}) {
  if (!container) return null;
  const d = deps || {};
  const bag = d.bag || {};
  const mk = d.makeElement || ((tag, cls, txt) => { const e = document.createElement(tag); e.className = cls || ''; e.textContent = txt || ''; return e; });
  const mkBtn = d.makeButton || ((label, cb, o = {}) => { const b = document.createElement('button'); b.type = 'button'; b.className = o.className || 'pill'; b.textContent = label; b.disabled = !!o.disabled; b.addEventListener('click', cb); return b; });
  const mkP = d.makeParagraph || ((text, cls = 'note') => { const p = document.createElement('p'); p.className = cls; p.textContent = text; return p; });
  const say = (msg) => { try { if (typeof d.notify === 'function') d.notify(msg); } catch (e) { /* 무시 */ } };
  function render() {
    const items = mk('div', 'group cozy-decor-list');
    for (const item of DECOR) {
      const box = mk('div', 'item');
      box.append(mk('strong', '', `${item.emoji} ${item.name}`), mk('small', '', item.desc));
      if (item.kind === 'explore') box.append(mk('small', '', `재료: ${Object.entries(item.cost).map(([k, v]) => `${Object.values(COLLECT).find((i) => i.id === k)?.emoji || '✦'} ${v}`).join(' · ')}`));
      else if (item.kind === 'shop') box.append(mk('small', '', `작은 별상점 · ${item.pointCost || 0}P`));
      else box.append(mk('small', '', '환경미션 AI 인증 성공으로 얻는 아이템'));
      const owned = (bag.owned || []).includes(item.id), placed = (bag.placed || []).includes(item.id);
      if (owned) box.append(mkBtn(placed ? '↩️ 쉼터에서 치우기' : '🏡 쉼터에 놓기', () => {
        if (placed) bag.placed = bag.placed.filter((id) => id !== item.id);
        else if ((bag.placed || []).length < COZY_MAX_DECOR) bag.placed.push(item.id);
        else { say('쉼터에는 여섯 개까지만 놓을 수 있어요.'); return; }
        try { if (typeof d.storeBag === 'function') d.storeBag(); } catch (e) { /* 무시 */ }
        try { d.engine?.setHomeDecor?.(bag.placed); } catch (e) { /* 무시 */ }
        try { if (typeof opts.onChange === 'function') opts.onChange(); } catch (e) { /* 무시 */ }
        render();
      }, { className: 'pill' }));
      else if (item.kind === 'explore') box.append(mkBtn('✨ 재료로 만들기', () => {
        if (d.craft && d.craft(bag, item)) { d.storeBag?.(); say(item.name + ' 완성!'); try { opts.onChange?.(); } catch (e) {} render(); }
        else if (d.craft) { /* 재료 부족 */ }
      }, { className: 'pill', disabled: d.canCraft ? !d.canCraft(bag, item) : false }));
      else if (item.kind === 'shop') box.append(mkP(`🌟 작은 별상점에서 포인트 ${item.pointCost || 0}P로 받을 수 있어요.`, 'note'));
      else box.append(mkP('🔒 실천 인증을 통해 발견할 수 있어요.', 'note'));
      items.append(box);
    }
    container.replaceChildren(items);
  }
  render();
  return { render };
}

/* ── 🏡 내 집 오버레이 ────────────────────────────────────────────────────
   deps: bag · storeBag · engine · getSession · ensureGuestSession · fetchProfile · notify · getLang · requireSignIn · onClose */
export function mountCozyHouse(host, deps = {}) {
  if (!host) return { close() { } };
  const d = deps || {};
  const bag = d.bag || (d.bag = {});
  const T = (ko, en) => ((typeof d.getLang === 'function' ? d.getLang() : getLang()) === 'en' ? en : ko);
  const say = (msg) => { try { if (typeof d.notify === 'function') d.notify(msg); } catch (e) { /* 무시 */ } };
  const langNow = () => (typeof d.getLang === 'function' ? d.getLang() : getLang());
  if (!bag.cozy || typeof bag.cozy !== 'object') bag.cozy = normCozy(null);
  else bag.cozy = Object.assign(normCozy(bag.cozy), bag.cozy, { fed: Object.assign(normCozy(null).fed, bag.cozy.fed || {}) });
  const cozy = bag.cozy;
  const prevFocus = (typeof document !== 'undefined' && document.activeElement) || null;

  const h = (tag, cls, text) => { const e = document.createElement(tag); e.className = cls || ''; if (text != null) e.textContent = text; return e; };
  host.replaceChildren();
  host.hidden = false;

  /* ── 상단 바 ── */
  const top = h('section', 'cozy-top');
  const backBtn = h('button', 'cozy-chip cozy-back', T('← 별로', '← Back'));
  backBtn.type = 'button';
  const ttl = h('div', 'cozy-ttl');
  ttl.append(h('strong', '', T('🏡 내 집', '🏡 My Cozy House')));
  const sub = h('small', '', '');
  ttl.append(sub);
  const starsChip = h('button', 'cozy-chip cozy-stars', '');
  starsChip.type = 'button';
  const decoBtn = h('button', 'cozy-chip cozy-deco', T('🛠️ 꾸미기', '🛠️ Decorate'));
  decoBtn.type = 'button';
  top.append(backBtn, ttl, starsChip, decoBtn);

  /* ── 무대(9:16) ── */
  const stageWrap = h('div', 'cozy-stage-wrap');
  const stage = h('div', 'cozy-stage');
  stage.id = 'cozyStage';
  const slotsLayer = h('div', 'cozy-slots');
  /* 1.6.2: 내 3D 토끼 미리보기 캔버스(투명 배경 WebGL) — 방 가운데 바닥 위 */
  const bunny = h('div', 'cozy-bunny');
  const bunnyCanvas = h('canvas', 'cozy-bunny3d');
  bunnyCanvas.setAttribute('aria-hidden', 'true');
  bunny.append(bunnyCanvas);
  bunny.setAttribute('role', 'button');
  bunny.setAttribute('tabindex', '0');
  bunny.setAttribute('aria-label', T('토끼에게 말 걸기', 'Talk to the bunny'));
  const bubble = h('div', 'cozy-bubble');
  bubble.setAttribute('aria-live', 'polite');
  bubble.hidden = true;
  const fxLayer = h('div', 'cozy-fx');
  stage.append(slotsLayer, bunny, bubble, fxLayer);
  stageWrap.append(stage);

  /* ── 하단 트레이 ── */
  const tray = h('section', 'cozy-tray');
  tray.setAttribute('aria-label', T('포만감과 먹을거리', 'Fullness and snacks'));
  const gauges = h('div', 'cozy-gauges');
  const gaugeFull = h('div', 'cozy-gauge full');
  const fullBar = h('i'); const fullPct = h('span', 'cozy-bar'); fullPct.append(fullBar);
  const fullNum = h('b', '', '60');
  gaugeFull.append(h('span', '', T('🍚 포만감', '🍚 Fullness')), fullPct, fullNum);
  const gaugeMood = h('div', 'cozy-gauge mood');
  const moodBar = h('i'); const moodPct = h('span', 'cozy-bar'); moodPct.append(moodBar);
  const moodNum = h('b', '', '60');
  gaugeMood.append(h('span', '', T('💛 기분', '💛 Mood')), moodPct, moodNum);
  const heartsChip = h('span', 'cozy-hearts', '♥ 0');
  gauges.append(gaugeFull, gaugeMood, heartsChip);
  const foodsRow = h('div', 'cozy-foods');
  const foodNote = h('p', 'cozy-note', '');
  foodNote.hidden = true;
  tray.append(gauges, foodsRow, foodNote);

  /* ── 꾸미기 시트 ── */
  const sheet = h('div', 'cozy-sheet');
  sheet.hidden = true;
  const sheetCard = h('div', 'cozy-sheet-card');
  const sheetHead = h('div', 'cozy-sheet-head');
  sheetHead.append(h('strong', '', T('🛠️ 내 집 꾸미기', '🛠️ Decorate my house')));
  const sheetClose = h('button', 'cozy-chip cozy-sheet-close', T('✕ 닫기', '✕ Close'));
  sheetClose.type = 'button';
  sheetHead.append(sheetClose);
  const sheetBody = h('div', 'cozy-sheet-body');
  sheetCard.append(sheetHead, sheetBody);
  sheet.append(sheetCard);

  host.append(top, stageWrap, tray, sheet);

  /* 1.6.2: 같은 engine.js 쇼룸 렌더러로 내 토끼(색·옷·미니 펫)를 방 안에 띄웁니다. WebGL을 못 쓰면 조용히 건너뜁니다. */
  let preview = null;
  try {
    if (typeof d.createRabbitPreview === 'function') {
      preview = d.createRabbitPreview(bunnyCanvas, { color: typeof d.myColor === 'function' ? d.myColor() : null, equipped: bag.equipped || {}, pet: bag.equippedPet || '', onStatus: () => {} });
    }
  } catch (e) { console.warn('[cozy] 3D 토끼 미리보기를 띄우지 못했어요', e && e.message); preview = null; }
  if (!preview) bunny.classList.add('no-3d');

  /* ── 상태 그리기 ── */
  let busy = false, bubbleTimer = null, lineTimer = null, tickTimer = null, recentLines = [], lastStateIdx = -1, closed = false;
  const foodBtns = new Map();

  function pointBalance() {
    let s = {}; try { s = (d.getSession ? d.getSession() : null) || {}; } catch (e) { s = {}; }
    const p = s.profile;
    if (p && Number.isFinite(Number(p.point))) return Math.max(0, Number(p.point));
    const rs = getRewardStatus();
    return Math.max(0, Number(rs && rs.balance) || 0);
  }
  function paintStars() { starsChip.textContent = `🪙 ${fmtNum(pointBalance())}P`; starsChip.title = T('내 포인트 — 토끼집 음식·꾸미기에 쓰는 포인트(1P=1원 · 기프티콘 교환 가능)', 'Points — for cozy house food and decor (1P = ₩1, also good for gift cards)'); }
  function paintWorld() { const w = d.engine && d.engine.world ? d.engine.world.name : ''; sub.textContent = `${w || T('작은 별', 'a little star')} · ${T('아늑한 토끼집', 'a cozy rabbit house')}`; }
  function redrawGauges() {
    const f = Math.max(0, Math.min(100, Number(cozy.fullness) || 0)), m = Math.max(0, Math.min(100, Number(cozy.mood) || 0));
    fullBar.style.width = f + '%'; fullNum.textContent = String(f);
    moodBar.style.width = m + '%'; moodNum.textContent = String(m);
    heartsChip.textContent = `♥ ${fmtNum(Number(cozy.hearts) || 0)}`;
  }
  function redrawSlots() {
    slotsLayer.replaceChildren();
    const placed = Array.isArray(bag.placed) ? bag.placed.slice(0, COZY_SLOTS.length) : [];
    placed.forEach((id, i) => {
      const slot = COZY_SLOTS[i]; if (!slot) return;
      const def = findDecor(id); if (!def) return;          /* 모르는 id → 빈 자리 유지(다음 슬롯을 당기지 않음) */
      const fam = familyOf(id);
      const sprite = SPRITE[id] || SPRITE['mission-plant'];
      const el = h('div', 'cozy-slot' + (fam === 'rug' ? ' rug' : '') + ' fam-' + fam);
      el.dataset.slot = slot.id; el.dataset.decor = id;
      el.style.left = slot.x + '%'; el.style.top = slot.y + '%';
      el.style.width = (COZY_SPRITE_W[fam] * slot.scale) + '%';
      el.style.zIndex = String(Math.round(slot.y * 10) + (fam === 'rug' ? -5 : 0));
      el.innerHTML = sprite();
      slotsLayer.append(el);
    });
  }
  function renderTray() {
    const rs = getRewardStatus();
    const adRemaining = rs && rs.known && rs.uid === ((d.getSession ? d.getSession() : {}).user || {}).uid ? Math.max(0, Number(rs.remaining) || 0) : null;
    const isFull = (Number(cozy.fullness) || 0) >= 100;
    for (const food of COZY_FOOD) {
      const refs = foodBtns.get(food.id); if (!refs) continue;
      const used = (cozy.fed && Number(cozy.fed[food.key])) || 0;
      let locked = busy || isFull;
      if (food.dailyMax && used >= food.dailyMax) locked = true;
      if (food.pay === 'ad') {
        if (!adRewardAvailable()) { locked = true; }
        if ((adRemaining != null && adRemaining <= 0) || used >= food.dailyMax) locked = true;
      }
      refs.btn.disabled = !!locked;
      let priceText;
      if (food.pay === 'free') priceText = T('무료', 'Free');
      else if (food.pay === 'ad') priceText = (locked && used >= food.dailyMax) || (adRemaining != null && adRemaining <= 0) ? T('오늘 완료 · 내일 다시', 'Done today · back tomorrow') : T('광고 보고 받기', 'Watch ad');
      else priceText = `${food.price}P`;
      refs.price.textContent = priceText;
    }
    paintStars();
  }
  function say_text(text) { showBubble(text); }
  function react3d(kind) { try { preview?.react?.(kind); } catch (e) { /* 무시 */ } }
  function showBubble(text) {
    if (!text || closed) return;
    bubble.textContent = text; bubble.hidden = false;
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => { bubble.hidden = true; }, 4000);
  }
  function nextLine() {
    decayCozy(cozy, Date.now()); resetCozyDay(cozy, kstDay());
    redrawGauges();
    const lang = langNow();
    let line = null;
    if (cozy.fullness < 25) { line = pickStateLine(COZY_STATE_LINES.hungry); }
    else if (cozy.fullness >= 95) { line = COZY_STATE_LINES.full[0]; }
    else {
      const bucket = cozyBucket(kstHourNow());
      line = pickCozyLine(COZY_LINES[bucket], recentLines);
      if (line) { recentLines.push(line.id); recentLines = recentLines.slice(-4); }
    }
    showBubble(cozyLineText(line, lang));
  }
  function pickStateLine(list) {
    if (!list || !list.length) return null;
    let i = Math.floor(Math.random() * list.length);
    if (list.length > 1 && i === lastStateIdx) i = (i + 1) % list.length;
    lastStateIdx = i; return list[i];
  }
  function burstHearts(n) {
    const count = Math.max(1, Math.min(8, Number(n) || 1));
    for (let k = 0; k < count; k++) {
      const sp = h('span', 'cozy-heart', '♥');
      sp.style.left = (50 + (Math.random() * 30 - 15)).toFixed(1) + '%';
      sp.style.top = (82 + (Math.random() * 10 - 5)).toFixed(1) + '%';
      sp.style.animationDelay = (k * 140) + 'ms';
      fxLayer.append(sp);
      setTimeout(() => sp.remove(), 3000);
    }
  }

  /* ── 먹이기 ── */
  async function feed(food) {
    if (busy || closed) return;
    decayCozy(cozy, Date.now()); resetCozyDay(cozy, kstDay());
    if (cozy.fullness >= 100) { say(T(COZY_FULL_TEXT.ko, COZY_FULL_TEXT.en)); return; }
    if (food.dailyMax && (cozy.fed[food.key] || 0) >= food.dailyMax) { say(T('오늘은 여기까지! 내일 또 먹자.', "That's all for today! Let's eat again tomorrow.")); return; }
    if (food.pay === 'ad' && !adRewardAvailable()) { say(T('앱에서 광고를 보면 특식 도시락을 받을 수 있어요.', 'In the app, watch an ad to get the special lunchbox.')); return; }
    if (food.pay === 'point') {
      const gate = d.requireSignIn;
      let s = {}; try { s = (d.getSession ? d.getSession() : null) || {}; } catch (e) { s = {}; }
      if (typeof gate === 'function' && (!s.user || s.user.isAnonymous)) { await gate('points'); return; }
      if (pointBalance() < food.price) { say(T(`포인트가 부족해요. 친구를 초대하면 +500P를 받을 수 있어요.`, 'Not enough points. Invite a friend to earn +500P.')); return; }
    }
    if (busy) return;
    busy = true; renderTray();
    try {
      if (food.pay === 'point') {
        let s = {}; try { s = (d.getSession ? d.getSession() : null) || {}; } catch (e) { s = {}; }
        let u = s.user && !s.user.isAnonymous ? s.user : null;
        if (!u) { say(T('Google / Apple 로그인 후 포인트로 먹을 수 있어요.', 'Sign in with Google or Apple to feed with points.')); return; }
        const r = await spendPoints(u, food.id);
        if (!r || !r.ok) throw new Error(T('포인트로 먹지 못했어요. 잠시 뒤 다시 시도해 주세요.', 'Could not feed with points. Please try again in a moment.'));
        try { if (typeof d.fetchProfile === 'function') await d.fetchProfile(); } catch (e) { /* 무시 */ }
      } else if (food.pay === 'ad') {
        if (!adRewardAvailable()) { say(T('앱에서 광고를 보면 특식 도시락을 받을 수 있어요.', 'In the app, watch an ad to get the special lunchbox.')); return; }
        const res = await watchAdAndClaim('ad', d);
        if (!res || !res.ok) return;                          /* 광고 취소·한도 초과 → 먹지 않음(로컬 변화 0) */
      }
      /* 서버/광고 성공 뒤에만 로컬 반영 */
      cozy.fullness = Math.min(100, (Number(cozy.fullness) || 0) + food.fullness);
      cozy.mood = Math.min(100, (Number(cozy.mood) || 0) + food.mood);
      cozy.hearts = (Number(cozy.hearts) || 0) + food.hearts;
      cozy.fed[food.key] = (cozy.fed[food.key] || 0) + 1;
      cozy.lastFedAt = Date.now(); cozy.fedDay = kstDay();
      try { if (typeof d.storeBag === 'function') d.storeBag(); } catch (e) { /* 무시 */ }
      redrawGauges(); burstHearts(food.hearts);
      react3d('feed');      /* 1.6.2: 3D 토끼가 폴짝 뛰며 먹이에 반응 */
      const pool = COZY_FEED_LINES[food.id] || [];
      const line = pool[Math.floor(Math.random() * pool.length)] || null;
      showBubble(cozyLineText(line, langNow()));
    } catch (e) {
      say((e && e.message) || T('잠시 뒤 다시 시도해 주세요.', 'Please try again in a moment.'));
    } finally { busy = false; if (!closed) renderTray(); }
  }

  /* ── 이벤트 ── */
  backBtn.addEventListener('click', () => close());
  bunny.addEventListener('click', () => { react3d('talk'); nextLine(); });
  bunny.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); nextLine(); } });
  starsChip.addEventListener('click', () => say(T('🪙 포인트(1P=1원)는 미션·광고·출석·친구 초대(+500P, 최대 5명)로 모아요. 기프티콘 교환과 내 집 음식·꾸미기, 펫·옷장에 쓸 수 있어요.', '🪙 Points (1P = ₩1) come from missions, ads, check-ins and friend invites (+500P, up to 5 friends). Use them for gift cards, cozy house food and decor, pets and wardrobe.')));
  decoBtn.addEventListener('click', () => { sheet.hidden = !sheet.hidden; if (!sheet.hidden) { mountDecorList(sheetBody, { ...d, bag, storeBag: d.storeBag, engine: d.engine, notify: d.notify }, { onChange: () => { redrawSlots(); } }); } });
  sheetClose.addEventListener('click', () => { sheet.hidden = true; });

  for (const food of COZY_FOOD) {
    if (food.pay === 'ad' && !adRewardAvailable()) continue;   /* 웹: 광고 특식 버튼 숨기고 안내만 */
    const btn = h('button', 'cozy-food');
    btn.type = 'button';
    btn.dataset.food = food.id;
    const nameEl = h('span', 'cozy-food-name', `${food.emoji} ${langNow() === 'en' ? food.nameEn : food.name}`);
    const price = h('span', 'cozy-food-price', '');
    btn.append(nameEl, price);
    btn.addEventListener('click', () => { feed(food); });
    btn.setAttribute('aria-label', `${langNow() === 'en' ? food.nameEn : food.name} ${T('먹이기', 'feed')}`);
    foodsRow.append(btn);
    foodBtns.set(food.id, { btn, price, nameEl });
  }
  if (!adRewardAvailable()) { foodNote.hidden = false; foodNote.textContent = T('📱 앱에서 광고를 보면 특식 도시락을 받을 수 있어요.', '📱 In the app, watch an ad to get the special lunchbox.'); }

  /* ── 열기: 상태 반영·첫 대사·타이머 ── */
  decayCozy(cozy, Date.now()); resetCozyDay(cozy, kstDay());
  const today = kstDay();
  if (cozy.lastVisitDay !== today) { cozy.lastVisitDay = today; cozy.visits = (Number(cozy.visits) || 0) + 1; try { d.storeBag?.(); } catch (e) { /* 무시 */ } }
  paintWorld(); redrawGauges(); redrawSlots(); renderTray();
  try { backBtn.focus({ preventScroll: true }); } catch (e) { /* 무시 */ }
  setTimeout(() => { if (!closed) nextLine(); }, 350);
  lineTimer = setInterval(() => { if (!closed && document.visibilityState !== 'hidden') nextLine(); }, 25000);
  tickTimer = setInterval(() => { if (!closed) { decayCozy(cozy, Date.now()); resetCozyDay(cozy, kstDay()); redrawGauges(); renderTray(); } }, 60000);

  function cleanup() {
    closed = true;
    clearTimeout(bubbleTimer); clearInterval(lineTimer); clearInterval(tickTimer);
    try { preview?.destroy?.(); } catch (e) { /* 무시 */ }
    preview = null;
  }
  function close() {
    if (closed) return;
    cleanup();
    try { if (prevFocus && typeof prevFocus.focus === 'function') prevFocus.focus({ preventScroll: true }); } catch (e) { /* 무시 */ }
    try { if (typeof d.onClose === 'function') d.onClose(); } catch (e) { /* 무시 */ }
  }
  return {
    close, cleanup,
    refresh: () => { if (!closed) { preview?.setLook?.(bag.equipped || {}, bag.equippedPet || ''); redrawSlots(); redrawGauges(); renderTray(); } },
    /* 1.6.2: 뒤로가기(popstate)가 오면 꾸미기 시트를 먼저 닫습니다(열려 있으면 true). */
    backClose: () => { if (!sheet.hidden) { sheet.hidden = true; return true; } return false; },
    preview, el: { top, stage, tray, sheet, bunnyCanvas },
  };
}
