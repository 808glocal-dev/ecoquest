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
import { COLLECT, DECOR, findDecor, normCozy, normCozyLayout, setCozySpot, trashStockOf, recycleDecorOf, canExchangeDecor, exchangeDecor, MATERIAL_EXCHANGE, exchangeMaterial, itemTermKind, itemExpiresAt, itemExpiresText, isItemExpired, expireItemTerms, normHouseLevel, useCozyRoomLevel } from './items.js?v=17';
/* 2.1(2027-01-02): 기간제 가구 기본 일수 — 상점 교환 14일 · 제작 30일 (서버와 공통 상수) */
import { ITEM_TERM_DAYS } from '../lib/pposong-item-terms.js?v=1';
import { spendPoints, watchAdAndClaim, adRewardAvailable, kstDay, popReward, fmtNum, getRewardStatus } from './ad-reward.js?v=10';
import { getLang } from './i18n.js?v=60';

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

/* ── 꾸밈 슬롯 12곳 (무대 % 좌표, anchor = 소품 바닥 가운데) ───────────────
   1.7.0: 가구가 30종으로 늘어나 방 안을 더 풍성하게 꾸밀 수 있도록 슬롯을 6 → 12곳으로 확장했습니다.
   앞 6곳(S0~S5)은 기존 자리 그대로, 뒤 6곳은 벽 선반·벽걸이·창가·앞줄 가장자리 자리입니다. */
export const COZY_SLOTS = Object.freeze([
  { id: 'S0', x: 22, y: 77, scale: 0.86 },
  { id: 'S1', x: 76, y: 77, scale: 0.86 },
  { id: 'S2', x: 30, y: 63, scale: 0.74 },
  { id: 'S3', x: 68, y: 63, scale: 0.74 },
  { id: 'S4', x: 30, y: 91, scale: 1.00 },
  { id: 'S5', x: 70, y: 91, scale: 1.00 },
  { id: 'S6', x: 84, y: 44, scale: 0.80 },
  { id: 'S7', x: 58, y: 34, scale: 0.74 },
  { id: 'S8', x: 20, y: 44, scale: 0.78 },
  { id: 'S9', x: 87, y: 61, scale: 0.70 },
  { id: 'S10', x: 10, y: 74, scale: 0.70 },
  { id: 'S11', x: 91, y: 74, scale: 0.70 },
]);
/* 스프라이트 가로 크기(무대 가로 기준 %, scale 1.0). 세로는 SVG viewBox 비율대로 자동. */
export const COZY_SPRITE_W = Object.freeze({ rug: 34, lamp: 22, chair: 24, plant: 21, small: 17, shelf: 19, table: 24, wall: 17, cushion: 18, sofa: 28, tank: 23 });
export const COZY_BUNNY = Object.freeze({ x: 50, y: 86, w: 19.5 });
export const COZY_BUBBLE = Object.freeze({ x: 50, y: 61 });
export const COZY_MAX_DECOR = COZY_SLOTS.length;
/* 2.0(2027-01-02 · #88216/#88251/#88303): 3D 내 집 — 10×10 유닛 원목 방 안 배치 좌표·기본 자리.
   bag.cozyLayout = { [itemId]: { x, z, rot } } (rot 0~3 = 90°씩 회전) 로 기기에 저장합니다.
   기본 자리 12곳은 방 외곽을 따라 숲의 방처럼 여유롭게 펼쳐 둡니다(중앙은 토끼가 걸어 다닐 빈 공간). */
export const COZY_ROOM = Object.freeze({ size: 10, half: 5, min: -4.3, max: 4.3, bunny: Object.freeze({ x: .9, z: 2.2 }) });
/* 2.2(2027-01-02 사용자 지시 "집도 너무 작아 늘릴수잇게해"): 🏠 내 집 넓히기 3단계.
   1단계 아늑한 집 10×10(무료·기본) · 2단계 넓은 집 14×14(300P) · 3단계 큰 집 18×18(800P).
   bag.houseLevel(기본 1)에 저장하고, 포인트 차감은 서버 api/pposong-ad-reward.js 의 house-lv2/house-lv3 트랜잭션이 합니다. */
export const HOUSE_LEVELS = Object.freeze([
  { level: 1, size: 10, price: 0, id: '', name: '아늑한 집', nameEn: 'Cozy house' },
  { level: 2, size: 14, price: 300, id: 'house-lv2', name: '넓은 집', nameEn: 'Wide house' },
  { level: 3, size: 18, price: 800, id: 'house-lv3', name: '큰 집', nameEn: 'Big house' },
]);
export function houseLevelOf(bag) { return normHouseLevel(bag && bag.houseLevel); }
export function houseLevelInfo(level) { return HOUSE_LEVELS[normHouseLevel(level) - 1]; }
export function nextHouseLevel(level) { const lv = normHouseLevel(level); return lv < 3 ? HOUSE_LEVELS[lv] : null; }
export const COZY_DEFAULT_SPOTS = Object.freeze([
  { x: -3.4, z: -3.8, rot: 0 }, { x: -1.2, z: -3.9, rot: 0 }, { x: 1.1, z: -3.8, rot: 0 }, { x: 3.4, z: -3.7, rot: 0 },
  { x: -3.6, z: -1.9, rot: 1 }, { x: 3.6, z: -1.8, rot: 1 }, { x: -3.5, z: .9, rot: 1 },
  { x: 3.5, z: 1.0, rot: 1 }, { x: -3.5, z: 3.2, rot: 0 }, { x: -1.0, z: 3.6, rot: 0 },
  { x: 2.6, z: 3.5, rot: 0 }, { x: 3.7, z: 3.1, rot: 0 },
]);
export function defaultCozySpot(i = 0) { const n = COZY_DEFAULT_SPOTS.length; return COZY_DEFAULT_SPOTS[((Math.floor(Number(i) || 0) % n) + n) % n]; }
/* placed 순서대로 빠진 배치를 기본 자리로 채워 돌려줍니다(원본은 건드리지 않음). */
export function ensureCozyLayout(layout, placed) {
  const out = normCozyLayout(layout);
  (Array.isArray(placed) ? placed : []).slice(0, COZY_MAX_DECOR).forEach((id, i) => {
    if (!id) return;
    if (!out[id]) { const s = defaultCozySpot(i); out[id] = { x: s.x, z: s.z, rot: s.rot }; }
  });
  return out;
}
/* ↻ 90° 회전: rot 0→1→2→3→0 */
export function nextCozyRot(rot) { return (((Math.round(Number(rot) || 0) + 1) % 4) + 4) % 4; }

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
  /* ── 1.7.0 별 상점 가구 21종 스프라이트 ── */
  'monstera-pot': () => `<svg viewBox="0 0 110 140">
    <ellipse cx="55" cy="133" rx="27" ry="6" fill="rgba(40,25,15,.18)"/>
    <path d="M55 106 c1 -30 -2 -48 2 -70" stroke="#4f9b6b" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path d="M57 72 c-26 -2 -36 -20 -34 -38 c20 0 34 14 34 38z" fill="#4f9b6b"/>
    <path d="M57 62 c25 -6 35 -24 33 -42 c-21 2 -34 18 -33 42z" fill="#6cbb84"/>
    <path d="M56 92 c-20 0 -29 -13 -28 -27 c17 0 27 11 28 27z" fill="#7cc990"/>
    <path d="M56 86 c20 -2 29 -14 28 -27 c-16 1 -27 11 -28 27z" fill="#5aa877"/>
    <path d="M30 82 l50 0 l-6 41 a7 7 0 0 1 -7 6 l-24 0 a7 7 0 0 1 -7 -6z" fill="#d8966a"/>
    <rect x="26" y="76" width="58" height="12" rx="6" fill="#e7ac84"/>
    <ellipse cx="55" cy="82" rx="20" ry="4" fill="#8a5f46"/>
  </svg>`,
  'moss-terrarium': () => `<svg viewBox="0 0 100 100">
    <ellipse cx="50" cy="91" rx="27" ry="5" fill="rgba(40,25,15,.18)"/>
    <path d="M28 38 h44 v35 a14 14 0 0 1 -14 14 h-16 a14 14 0 0 1 -14 -14z" fill="#dff3f1" opacity=".82"/>
    <path d="M28 38 h44 v35 a14 14 0 0 1 -14 14 h-16 a14 14 0 0 1 -14 -14z" fill="none" stroke="#a9d2d1" stroke-width="2.5"/>
    <rect x="36" y="29" width="28" height="11" rx="5" fill="#c49a6c"/>
    <ellipse cx="42" cy="76" rx="16" ry="12" fill="#74b987"/>
    <ellipse cx="60" cy="78" rx="15" ry="11" fill="#95d09a"/>
    <ellipse cx="51" cy="68" rx="12" ry="10" fill="#5ea677"/>
    <circle cx="42" cy="72" r="3" fill="#ffe39a"/><circle cx="61" cy="73" r="2.5" fill="#ffd1dc"/>
    <path d="M50 79 q2 -9 7 -12 q1 8 -7 12z" fill="#f4e2c2"/>
  </svg>`,
  'wood-bookshelf': () => `<svg viewBox="0 0 100 140">
    <ellipse cx="50" cy="133" rx="35" ry="6" fill="rgba(40,25,15,.18)"/>
    <rect x="13" y="14" width="74" height="114" rx="8" fill="#c89d78"/>
    <rect x="19" y="20" width="62" height="31" rx="4" fill="#f5e7d2"/>
    <rect x="19" y="57" width="62" height="31" rx="4" fill="#f5e7d2"/>
    <rect x="19" y="94" width="62" height="28" rx="4" fill="#f5e7d2"/>
    <rect x="24" y="27" width="8" height="24" fill="#e47c6a"/><rect x="34" y="24" width="9" height="27" fill="#6aa6d8"/><rect x="45" y="29" width="8" height="22" fill="#f0c15b"/><rect x="55" y="26" width="10" height="25" fill="#7cc48d"/>
    <rect x="23" y="68" width="9" height="20" fill="#b493d8"/><rect x="34" y="65" width="8" height="23" fill="#f19b8b"/><rect x="44" y="70" width="10" height="18" fill="#6ab5a5"/>
    <circle cx="72" cy="31" r="7" fill="#8dc99a"/><rect x="69" y="36" width="6" height="8" rx="2" fill="#d9966a"/>
    <rect x="24" y="101" width="46" height="8" rx="3" fill="#d9b38d"/><circle cx="70" cy="104" r="7" fill="#f5d277"/>
  </svg>`,
  'shell-lamp': () => `<svg viewBox="0 0 100 150">
    <defs><radialGradient id="gl-shell"><stop offset="0" stop-color="#ffe7c2" stop-opacity=".8"/><stop offset="1" stop-color="#ffe7c2" stop-opacity="0"/></radialGradient></defs>
    <ellipse cx="50" cy="143" rx="23" ry="5" fill="rgba(40,25,15,.18)"/>
    <circle cx="50" cy="52" r="42" fill="url(#gl-shell)"/>
    <rect x="46" y="76" width="8" height="62" rx="4" fill="#c9a78f"/>
    <rect x="31" y="136" width="38" height="8" rx="4" fill="#b28d77"/>
    <path d="M50 24 c24 10 34 34 26 54 h-52 c-8 -20 2 -44 26 -54z" fill="#f7c8cf"/>
    <path d="M50 28 v50 M31 39 l8 39 M69 39 l-8 39 M22 52 l10 26 M78 52 l-10 26" stroke="#e79aa9" stroke-width="2.2" fill="none" stroke-linecap="round"/>
    <ellipse cx="50" cy="79" rx="27" ry="6" fill="#ffeed2"/>
    <circle cx="50" cy="70" r="8" fill="#fff3d6" opacity=".9"/>
  </svg>`,
  'coral-tank': () => `<svg viewBox="0 0 130 120">
    <ellipse cx="65" cy="112" rx="44" ry="6" fill="rgba(40,25,15,.18)"/>
    <rect x="22" y="26" width="86" height="72" rx="14" fill="#cdeef7" opacity=".85"/>
    <rect x="22" y="26" width="86" height="72" rx="14" fill="none" stroke="#8fc9dd" stroke-width="3"/>
    <path d="M24 72 q16 -7 32 0 t32 0 t20 -2 v18 a12 12 0 0 1 -12 12 h-60 a12 12 0 0 1 -12 -12z" fill="#7cc7e3" opacity=".7"/>
    <path d="M46 86 c-2 -15 -9 -22 -13 -28 c5 -2 9 0 11 5 c-1 -9 -1 -15 3 -22 c4 6 5 15 4 24 c4 -7 10 -9 15 -8 c-3 9 -9 17 -14 23z" fill="#f29aa9"/>
    <path d="M74 86 c2 -12 5 -21 11 -27 c4 4 3 10 1 15 c5 -5 11 -5 16 -2 c-5 7 -13 11 -22 14z" fill="#ffb6c1"/>
    <path d="M64 84 q3 -9 8 -4 q3 5 8 1 q2 6 -5 7 h-7 q-5 -1 -4 -4z" fill="#f5a65b"/>
    <circle cx="70" cy="80" r="1.5" fill="#3b3b48"/><circle cx="88" cy="54" r="2.5" fill="#fff" opacity=".8"/><circle cx="96" cy="44" r="1.8" fill="#fff" opacity=".8"/>
    <rect x="18" y="96" width="94" height="11" rx="4" fill="#9a775e"/>
    <rect x="24" y="103" width="8" height="10" rx="3" fill="#7f614e"/><rect x="98" y="103" width="8" height="10" rx="3" fill="#7f614e"/>
  </svg>`,
  'wave-rug': () => `<svg viewBox="0 0 160 60">
    <ellipse cx="80" cy="32" rx="76" ry="25" fill="#4d9fca"/>
    <ellipse cx="80" cy="29" rx="76" ry="24" fill="#6dc1e0"/>
    <path d="M14 29 q14 -10 28 0 t28 0 t28 0 t28 0 t18 -2" stroke="#e8fbff" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path d="M22 40 q12 -7 24 0 t24 0 t24 0 t24 0" stroke="#bfeaf7" stroke-width="3" fill="none" stroke-linecap="round"/>
    <circle cx="42" cy="22" r="4" fill="#fff" opacity=".8"/><circle cx="104" cy="21" r="3" fill="#fff" opacity=".8"/>
  </svg>`,
  'cloud-cushion': () => `<svg viewBox="0 0 110 100">
    <ellipse cx="55" cy="91" rx="35" ry="6" fill="rgba(40,25,15,.16)"/>
    <g fill="#fdfdff"><circle cx="31" cy="62" r="20"/><circle cx="55" cy="48" r="25"/><circle cx="80" cy="62" r="20"/><rect x="24" y="60" width="62" height="24" rx="12"/></g>
    <path d="M33 53 q9 -8 19 -4 M58 52 q10 -5 19 3" stroke="#d9e2f0" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <path d="M42 68 q5 5 10 0 q5 5 10 0" stroke="#9aa9bf" stroke-width="1.8" fill="none" stroke-linecap="round"/>
    <circle cx="42" cy="66" r="1.8" fill="#7b8ba2"/><circle cx="65" cy="66" r="1.8" fill="#7b8ba2"/>
    <path d="M30 84 l-3 7 M80 84 l3 7 M55 86 v6" stroke="#e7c78f" stroke-width="3" stroke-linecap="round"/>
  </svg>`,
  'wind-chime': () => `<svg viewBox="0 0 90 140">
    <path d="M45 4 v24" stroke="#b8a48f" stroke-width="2.4"/>
    <ellipse cx="45" cy="31" rx="23" ry="7" fill="#d7b58e"/>
    <ellipse cx="45" cy="29" rx="22" ry="5" fill="#ecd0aa"/>
    <path d="M33 36 v34 M45 38 v46 M57 36 v38" stroke="#c9a979" stroke-width="2"/>
    <rect x="29" y="70" width="8" height="34" rx="4" fill="#9ec9d8"/><rect x="41" y="84" width="8" height="38" rx="4" fill="#c7b0e3"/><rect x="53" y="74" width="8" height="34" rx="4" fill="#f3c98e"/>
    <circle cx="45" cy="66" r="5" fill="#fff2c2"/><path d="M45 86 v30" stroke="#d9c3a1" stroke-width="1.6"/>
    <path d="M37 118 h16 l-3 12 h-10z" fill="#f5d98f"/>
  </svg>`,
  'sky-curtain': () => `<svg viewBox="0 0 110 150">
    <rect x="8" y="12" width="94" height="7" rx="3.5" fill="#b38d6d"/>
    <path d="M14 22 h38 c-3 28 4 48 10 66 c-14 14 -34 14 -48 0 c6 -18 13 -38 0 -66z" fill="#e4f0ff"/>
    <path d="M58 22 h38 c-13 28 -6 48 0 66 c-14 14 -34 14 -48 0 c6 -18 13 -38 10 -66z" fill="#d2e6fb"/>
    <path d="M24 30 q8 24 4 52 M88 30 q-8 24 -4 52" stroke="#b5d2f0" stroke-width="2" fill="none" stroke-linecap="round"/>
    <g fill="#fff3b0"><path d="M34 42l1.8 3.8 4 .6-3 2.7.7 4-3.5-2-3.5 2 .7-4-3-2.7 4-.6z"/><path d="M70 52l1.5 3.2 3.4.5-2.5 2.3.6 3.4-3-1.7-3 1.7.6-3.4-2.5-2.3 3.4-.5z"/></g>
    <path d="M18 92 q14 8 28 0 M64 92 q14 8 28 0" stroke="#f5d98f" stroke-width="3" fill="none" stroke-linecap="round"/>
  </svg>`,
  'tea-table': () => `<svg viewBox="0 0 140 100">
    <ellipse cx="70" cy="91" rx="45" ry="6" fill="rgba(40,25,15,.18)"/>
    <path d="M27 55 h86 l-6 13 h-74z" fill="#c69a72"/>
    <ellipse cx="70" cy="52" rx="49" ry="15" fill="#e4c39c"/>
    <ellipse cx="70" cy="50" rx="45" ry="12" fill="#f0d5b3"/>
    <rect x="34" y="64" width="9" height="27" rx="4" fill="#a77f5e"/><rect x="97" y="64" width="9" height="27" rx="4" fill="#a77f5e"/>
    <path d="M84 44 c0 -13 7 -20 18 -20 c8 0 10 6 10 12 c0 8 -6 13 -13 13z" fill="#fbf3e4"/>
    <path d="M112 32 q9 2 6 10 q-4 3 -9 0" stroke="#fbf3e4" stroke-width="4" fill="none"/>
    <path d="M92 24 q4 -4 8 0" stroke="#e7d6bf" stroke-width="3" fill="none" stroke-linecap="round"/>
    <circle cx="52" cy="43" r="10" fill="#d9e6cf"/><ellipse cx="52" cy="42" rx="6" ry="3" fill="#9db58e"/>
    <path d="M52 30 q3 -4 6 -2" stroke="#e7d6bf" stroke-width="2.5" fill="none" stroke-linecap="round"/>
  </svg>`,
  'wall-shelf': () => `<svg viewBox="0 0 120 90">
    <path d="M10 54 h100 v10 h-100z" fill="#b98f6c"/>
    <path d="M22 64 l0 12 M98 64 l0 12" stroke="#9c7657" stroke-width="6" stroke-linecap="round"/>
    <rect x="27" y="22" width="22" height="32" rx="5" fill="#d9eef0" opacity=".85"/><rect x="27" y="22" width="22" height="32" rx="5" fill="none" stroke="#9ec8cd" stroke-width="2"/>
    <circle cx="38" cy="42" r="8" fill="#7cc18c"/><circle cx="35" cy="36" r="4" fill="#94d2a0"/><rect x="34" y="18" width="8" height="6" rx="2" fill="#c49a6c"/>
    <rect x="66" y="28" width="12" height="26" rx="4" fill="#fff4d4"/><path d="M72 18 q4 -5 0 -9 q-4 5 0 9z" fill="#ffd067"/>
    <rect x="88" y="24" width="18" height="24" rx="3" fill="#f0e3cd" stroke="#b78f6c" stroke-width="2"/><circle cx="97" cy="36" r="4" fill="#e9a1ae"/>
  </svg>`,
  'fabric-sofa': () => `<svg viewBox="0 0 150 110">
    <ellipse cx="75" cy="102" rx="58" ry="6" fill="rgba(40,25,15,.18)"/>
    <rect x="18" y="34" width="114" height="48" rx="18" fill="#e8a48f"/>
    <rect x="28" y="42" width="46" height="28" rx="10" fill="#f3c1ad"/><rect x="76" y="42" width="46" height="28" rx="10" fill="#f0b8a3"/>
    <rect x="10" y="56" width="24" height="38" rx="11" fill="#dd937d"/><rect x="116" y="56" width="24" height="38" rx="11" fill="#dd937d"/>
    <rect x="26" y="78" width="98" height="14" rx="7" fill="#cc856f"/>
    <rect x="28" y="91" width="10" height="9" rx="4" fill="#8f6a55"/><rect x="112" y="91" width="10" height="9" rx="4" fill="#8f6a55"/>
    <path d="M54 50 q6 4 12 0 q6 4 12 0" stroke="#d5856e" stroke-width="2" fill="none" stroke-linecap="round"/>
    <ellipse cx="92" cy="58" rx="14" ry="10" fill="#a9c9b2"/><path d="M82 58 q10 -5 20 0" stroke="#8eb19a" stroke-width="2" fill="none"/>
  </svg>`,
  'picnic-basket': () => `<svg viewBox="0 0 110 100">
    <ellipse cx="55" cy="92" rx="34" ry="5" fill="rgba(40,25,15,.18)"/>
    <path d="M24 46 q31 -58 62 0" fill="none" stroke="#b9875d" stroke-width="6" stroke-linecap="round"/>
    <path d="M20 46 h70 l-8 42 a6 6 0 0 1 -6 5 h-42 a6 6 0 0 1 -6 -5z" fill="#cf9f6f"/>
    <path d="M24 58 h62 M26 70 h58 M29 81 h52" stroke="#ad7e54" stroke-width="2.2"/>
    <path d="M20 46 h70 l-3 14 q-12 8 -24 0 q-10 8 -20 0 q-10 6 -18 0z" fill="#f0d8c2"/>
    <rect x="42" y="24" width="10" height="26" rx="5" fill="#f7e3c0"/><rect x="50" y="22" width="10" height="28" rx="5" fill="#efc9a0"/>
    <path d="M76 44 q4 -14 12 -18 q4 8 0 18z" fill="#e8896f"/><path d="M80 24 q3 -5 6 -3" stroke="#7cb886" stroke-width="3" fill="none" stroke-linecap="round"/>
  </svg>`,
  'teacup-set': () => `<svg viewBox="0 0 120 90">
    <ellipse cx="60" cy="82" rx="46" ry="6" fill="rgba(40,25,15,.18)"/>
    <ellipse cx="60" cy="75" rx="41" ry="8" fill="#d9c2a0"/>
    <ellipse cx="60" cy="72" rx="40" ry="7" fill="#f1dfc2"/>
    <path d="M42 44 c0 -14 8 -22 22 -22 c13 0 20 8 20 20 c0 11 -8 18 -20 18 c-12 0 -22 -5 -22 -16z" fill="#fbf8ee"/>
    <path d="M84 34 q11 3 7 13 q-5 4 -12 1" fill="none" stroke="#fbf8ee" stroke-width="5" stroke-linecap="round"/>
    <path d="M50 26 q10 -8 22 0" fill="none" stroke="#9fc8b5" stroke-width="3" stroke-linecap="round"/>
    <circle cx="62" cy="17" r="4" fill="#9fc8b5"/>
    <ellipse cx="26" cy="64" rx="12" ry="4" fill="#dbe8dd"/><path d="M16 50 h20 l-3 12 a5 5 0 0 1 -5 4 h-4 a5 5 0 0 1 -5 -4z" fill="#dbe8dd"/><ellipse cx="26" cy="50" rx="10" ry="3" fill="#7fae96"/>
    <path d="M88 58 q-5 -8 -10 -4 q-3 4 2 7 M100 61 q4 -7 9 -4 q2 4 -2 6" stroke="#c5d6cf" stroke-width="2" fill="none" stroke-linecap="round"/>
  </svg>`,
  'fruit-basket': () => `<svg viewBox="0 0 110 100">
    <ellipse cx="55" cy="91" rx="35" ry="6" fill="rgba(40,25,15,.18)"/>
    <circle cx="37" cy="42" r="15" fill="#ec7c6c"/><circle cx="33" cy="38" r="4" fill="#ffb0a1"/>
    <circle cx="60" cy="36" r="16" fill="#f2a25c"/><circle cx="56" cy="31" r="4" fill="#ffd09b"/>
    <circle cx="80" cy="44" r="13" fill="#e36b7e"/><circle cx="77" cy="40" r="3.5" fill="#ffa9b7"/>
    <path d="M55 22 q8 -8 16 -4 q-4 8 -16 4z" fill="#7dbb80"/>
    <path d="M20 50 h70 l-8 32 a7 7 0 0 1 -7 5 h-40 a7 7 0 0 1 -7 -5z" fill="#cfa071"/>
    <path d="M24 62 h64 M28 74 h55" stroke="#aa7c55" stroke-width="2.4"/>
    <rect x="18" y="46" width="74" height="10" rx="5" fill="#e0b488"/>
  </svg>`,
  'flower-vase': () => `<svg viewBox="0 0 90 130">
    <ellipse cx="45" cy="122" rx="21" ry="5" fill="rgba(40,25,15,.18)"/>
    <path d="M45 78 c-9 -16 -14 -24 -16 -38 M45 78 c5 -18 12 -26 14 -42 M45 78 c-2 -20 1 -34 0 -48" stroke="#5da878" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M33 55 c-9 -3 -12 -10 -12 -10 c7 -1 12 3 12 10z" fill="#7fcb95"/><path d="M57 48 c8 -4 11 -11 11 -11 c-7 -1 -12 3 -11 11z" fill="#68b984"/>
    <circle cx="28" cy="32" r="9" fill="#f6a4b8"/><circle cx="28" cy="32" r="3.5" fill="#ffe27a"/>
    <circle cx="60" cy="28" r="9" fill="#c6a9ef"/><circle cx="60" cy="28" r="3.5" fill="#ffe27a"/>
    <circle cx="45" cy="22" r="10" fill="#ffd479"/><circle cx="45" cy="22" r="3.5" fill="#f19b62"/>
    <path d="M32 78 h26 l5 26 c-2 11 -10 16 -18 16 c-8 0 -16 -5 -18 -16z" fill="#a8d6e2"/>
    <path d="M28 78 h34" stroke="#d7f0f5" stroke-width="5" stroke-linecap="round"/>
    <path d="M37 92 q8 6 16 0" stroke="#effafd" stroke-width="2.4" fill="none" stroke-linecap="round"/>
  </svg>`,
  'arch-lamp': () => `<svg viewBox="0 0 100 150">
    <defs><radialGradient id="gl-arch"><stop offset="0" stop-color="#ffe9b5" stop-opacity=".82"/><stop offset="1" stop-color="#ffe9b5" stop-opacity="0"/></radialGradient></defs>
    <ellipse cx="50" cy="143" rx="30" ry="5" fill="rgba(40,25,15,.18)"/>
    <circle cx="62" cy="40" r="36" fill="url(#gl-arch)"/>
    <path d="M40 136 v-28 a30 30 0 0 1 60 0 v10" fill="none" stroke="#b9976f" stroke-width="5" stroke-linecap="round"/>
    <rect x="26" y="132" width="32" height="9" rx="4.5" fill="#9e7d5c"/>
    <path d="M44 84 h38 l8 26 h-54z" fill="#f6d79a"/>
    <path d="M50 110 h26" stroke="#e3b974" stroke-width="3" stroke-linecap="round"/>
    <path d="M63 52 v26" stroke="#b9976f" stroke-width="4" stroke-linecap="round"/>
  </svg>`,
  'postbox-decor': () => `<svg viewBox="0 0 100 130">
    <ellipse cx="50" cy="121" rx="24" ry="5" fill="rgba(40,25,15,.18)"/>
    <rect x="40" y="102" width="7" height="17" rx="3" fill="#8d6a58"/><rect x="53" y="102" width="7" height="17" rx="3" fill="#8d6a58"/>
    <path d="M24 40 q0 -24 26 -24 q26 0 26 24 v58 h-52z" fill="#e26f5e"/>
    <path d="M24 46 h52" stroke="#c9584a" stroke-width="3"/>
    <rect x="33" y="56" width="34" height="7" rx="3.5" fill="#5f3d38"/>
    <rect x="30" y="72" width="22" height="15" rx="3" fill="#fff4e2"/><path d="M30 73 l11 8 l11 -8" stroke="#d9bfa3" stroke-width="2" fill="none"/>
    <circle cx="64" cy="80" r="3.5" fill="#f6d277"/>
    <path d="M38 34 q12 -8 24 0" stroke="#ffb3a3" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M50 14 v-6" stroke="#c9584a" stroke-width="3" stroke-linecap="round"/><circle cx="50" cy="6" r="4" fill="#f6d277"/>
  </svg>`,
  'star-mobile': () => `<svg viewBox="0 0 100 140">
    <path d="M50 4 v16 M50 20 l-24 12 M50 20 l24 12 M50 20 v24" stroke="#c9b9a2" stroke-width="2"/>
    <ellipse cx="50" cy="20" rx="20" ry="5" fill="#d7b991"/>
    <path d="M26 34 v18 M74 34 v26 M50 46 v16" stroke="#cfc3b0" stroke-width="1.8"/>
    <path d="M26 52 l3.6 7.4 8.2 1.1-6 5.7 1.5 8.1-7.3-3.9-7.3 3.9 1.5-8.1-6-5.7 8.2-1.1z" fill="#f6d36e"/>
    <path d="M74 60 l3.6 7.4 8.2 1.1-6 5.7 1.5 8.1-7.3-3.9-7.3 3.9 1.5-8.1-6-5.7 8.2-1.1z" fill="#cbb0e8"/>
    <path d="M50 62 c9 -1 13 7 13 12 c-8 2 -16 -3 -13 -12z" fill="#ffeaa0"/>
    <circle cx="50" cy="88" r="5" fill="#fff3c2"/><circle cx="26" cy="82" r="4" fill="#f3b8c8"/><circle cx="74" cy="94" r="4" fill="#a9cfe8"/>
  </svg>`,
  'constellation-frame': () => `<svg viewBox="0 0 110 110">
    <rect x="10" y="12" width="90" height="82" rx="8" fill="#b98f6c"/>
    <rect x="18" y="20" width="74" height="66" rx="4" fill="#2f436b"/>
    <path d="M30 68 l14 -18 l16 8 l14 -22 l10 6" stroke="#9fc4ee" stroke-width="1.8" fill="none" stroke-linejoin="round"/>
    <g fill="#fff3c2"><circle cx="30" cy="68" r="3"/><circle cx="44" cy="50" r="3.4"/><circle cx="60" cy="58" r="2.8"/><circle cx="74" cy="36" r="3.4"/><circle cx="84" cy="42" r="2.5"/></g>
    <path d="M70 64 a9 9 0 1 0 0 14 a7 7 0 1 1 0 -14z" fill="#f8d87d"/>
    <circle cx="34" cy="36" r="1.8" fill="#fff" opacity=".8"/><circle cx="52" cy="30" r="1.5" fill="#fff" opacity=".8"/>
    <path d="M40 16 v6 M70 16 v6" stroke="#8f6b4c" stroke-width="3" stroke-linecap="round"/>
  </svg>`,
  'crescent-lamp': () => `<svg viewBox="0 0 100 140">
    <defs><radialGradient id="gl-crescent"><stop offset="0" stop-color="#fff0b3" stop-opacity=".85"/><stop offset="1" stop-color="#fff0b3" stop-opacity="0"/></radialGradient></defs>
    <ellipse cx="50" cy="132" rx="27" ry="5" fill="rgba(40,25,15,.18)"/>
    <circle cx="50" cy="54" r="42" fill="url(#gl-crescent)"/>
    <path d="M34 108 h32 l6 17 h-44z" fill="#c59a73"/>
    <rect x="30" y="124" width="40" height="8" rx="4" fill="#a98060"/>
    <path d="M58 18 a30 30 0 1 0 0 66 a24 24 0 1 1 0 -66z" fill="#ffe27d"/>
    <path d="M58 18 a30 30 0 0 1 14 28 a24 24 0 0 0 -14 -28z" fill="#fff0aa"/>
    <path d="M78 30 l2.6 5.4 6 .9-4.3 4.2 1 6-5.3-2.8-5.3 2.8 1-6-4.3-4.2 6-.9z" fill="#fff6c9"/>
    <circle cx="82" cy="58" r="2.2" fill="#fff6c9"/><circle cx="20" cy="42" r="2" fill="#e8d3a0"/>
    <rect x="44" y="88" width="12" height="22" rx="4" fill="#9d8aa6"/>
  </svg>`,
};
/* 1.6.2(2027-01-02 · #87369/#87389): 납작한 2D 흰 SVG 토끼(BUNNY_SVG)를 없앴습니다.
   대신 engine.js createRabbitPreview 로 내 3D 토끼(현재 색·왕관·망토·신발·가방·미니 펫 그대로)를
   투명 배경 실시간 WebGL 캔버스(cozy-bunny3d)에 그려 방 가운데 바닥 위에 올립니다. */
/* 3D(engine.setHomeDecor)와 같은 규칙의 종류 판정 */
export function familyOf(id) { const def = findDecor(id); if (def && def.family) return def.family; return id.includes('mat') ? 'rug' : id.includes('lamp') ? 'lamp' : id.includes('chair') ? 'chair' : 'plant'; }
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
function scrollHostOf(node){let n=node;while(n&&n!==document.body&&n!==document.documentElement){let cs=null;try{cs=typeof getComputedStyle==='function'?getComputedStyle(n):null}catch(e){}const oy=cs&&cs.overflowY;if((oy==='auto'||oy==='scroll'||oy==='overlay')&&n.scrollHeight>n.clientHeight+1)return n;n=n.parentElement}return node&&node.parentElement?node.parentElement:null}
/* 1.7.1(#88155): 구매·착용·교환 버튼으로 다시 그려도 스크롤이 맨 위로 튀지 않게 위치를 지킵니다. */
function withScrollKeep(node,fn){const sp=scrollHostOf(node);const top=sp?sp.scrollTop:0;fn();if(sp&&top)sp.scrollTop=top;}
export function mountDecorList(container, deps = {}, opts = {}) {
  if (!container) return null;
  const d = deps || {};
  const bag = d.bag || {};
  const mk = d.makeElement || ((tag, cls, txt) => { const e = document.createElement(tag); e.className = cls || ''; e.textContent = txt || ''; return e; });
  const mkBtn = d.makeButton || ((label, cb, o = {}) => { const b = document.createElement('button'); b.type = 'button'; b.className = o.className || 'pill'; b.textContent = label; b.disabled = !!o.disabled; b.addEventListener('click', cb); return b; });
  const mkP = d.makeParagraph || ((text, cls = 'note') => { const p = document.createElement('p'); p.className = cls; p.textContent = text; return p; });
  const say = (msg) => { try { if (typeof d.notify === 'function') d.notify(msg); } catch (e) { /* 무시 */ } };
  const T2 = (ko, en) => ((typeof d.getLang === 'function' ? d.getLang() : getLang()) === 'en' ? en : ko);
  function render() {
    const sp = scrollHostOf(container), top = sp ? sp.scrollTop : 0;
    /* 2.1: 꾸미기 목록을 열 때 기간이 끝난 기능성·가구는 착용/배치에서 내리고 '기간 만료'로 보여 줍니다. */
    try { expireItemTerms(bag); } catch (e) { /* 무시 */ }
    const wrap = mk('div', 'cozy-decor-wrap');
    const meta = mk('div', 'cozy-decor-meta');
    const mats = Object.values(COLLECT).filter((c) => !c.hidden).map((c) => `${c.emoji} ${c.name.replace(' ', ' ')} ${bag.materials?.[c.id] || 0}`).join(' · ');
    meta.append(mk('strong', '', `🗑️ 보유 쓰레기 ${trashStockOf(bag)}개`), mk('small', '', `보유 재료 — ${mats}`));
    meta.append(mk('small', '', '✨ 재료로 꾸미기 아이템을 만들 수 있고, 🛋️ 쓰레기 가구는 별 상점에서 쓰레기로 교환해요.'));
    wrap.append(meta);
    const items = mk('div', 'group cozy-decor-list');
    for (const item of DECOR) {
      const box = mk('div', 'item');
      box.append(mk('strong', '', `${item.emoji} ${item.name}`), mk('small', '', item.desc));
      if (item.kind === 'explore') box.append(mk('small', '', `재료: ${Object.entries(item.cost).map(([k, v]) => `${Object.values(COLLECT).find((i) => i.id === k)?.emoji || '✦'} ${v}`).join(' · ')}`));
      else if (item.kind === 'shop') box.append(mk('small', '', `작은 별상점 · ${item.pointCost || 0}P`));
      else if (item.kind === 'recycle') box.append(mk('small', '', `🗑️ 별 상점 · 쓰레기 ${item.trashCost || 0}개 교환`));
      else box.append(mk('small', '', '환경미션 AI 인증 성공으로 얻는 아이템'));
      const rawOwned = (bag.owned || []).includes(item.id);
      const expired = rawOwned && isItemExpired(bag, item.id);
      const owned = rawOwned && !expired, placed = owned && (bag.placed || []).includes(item.id);
      /* 2.1: 기간제 가구 배지 — 보유 중이면 D-14 / D-30, 만료면 '기간 만료', 아직 없으면 'N일 이용' */
      const termDays = ITEM_TERM_DAYS[itemTermKind(item.id)] || 0;
      if (termDays) {
        const termText = expired
          ? T2('⏳ 기간 만료', '⏳ Expired')
          : owned
            ? `⏳ ${itemExpiresText(itemExpiresAt(bag, item.id), Date.now(), typeof d.getLang === 'function' && d.getLang() === 'en' ? 'en' : 'ko')}`
            : T2(`⏳ ${termDays}일 이용`, `⏳ ${termDays} days`);
        const soon = !expired && owned && /시간|h left/.test(termText);
        box.append(mk('span', 'cozy-term' + (expired ? ' expired' : (soon ? ' soon' : '')), termText));
      }
      if (owned) box.append(mkBtn(placed ? '↩️ 쉼터에서 치우기' : '🏡 쉼터에 놓기', () => {
        if (placed) bag.placed = bag.placed.filter((id) => id !== item.id);
        else if ((bag.placed || []).length < COZY_MAX_DECOR) bag.placed.push(item.id);
        else { say('쉼터에는 열두 개까지만 놓을 수 있어요.'); return; }
        try { if (typeof d.storeBag === 'function') d.storeBag(); } catch (e) { /* 무시 */ }
        try { d.engine?.setHomeDecor?.(bag.placed); } catch (e) { /* 무시 */ }
        try { if (typeof opts.onChange === 'function') opts.onChange(); } catch (e) { /* 무시 */ }
        render();
      }, { className: 'pill' }));
      else if (item.kind === 'explore') box.append(mkBtn(expired ? T2('✨ 기간 만료 · 다시 만들기', '✨ Expired — craft again') : '✨ 재료로 만들기', () => {
        if (d.craft && d.craft(bag, item)) { d.storeBag?.(); say(item.name + ' 완성!'); try { opts.onChange?.(); } catch (e) {} render(); }
        else if (d.craft) { /* 재료 부족 */ }
      }, { className: 'pill', disabled: d.canCraft ? !d.canCraft(bag, item) : false }));
      else if (item.kind === 'shop') box.append(mkP(`🌟 작은 별상점에서 포인트 ${item.pointCost || 0}P로 받을 수 있어요.`, 'note'));
      else if (item.kind === 'recycle') box.append(mkP(expired ? T2(`⏳ 기간이 끝났어요 — 🛍️ 별 상점에서 쓰레기 ${item.trashCost || 0}개로 다시 교환할 수 있어요.`, `⏳ Term ended — trade ${item.trashCost || 0} trash at the star shop to renew.`) : `🛍️ 별 상점에서 쓰레기 ${item.trashCost || 0}개로 교환할 수 있어요.`, 'note'));
      else box.append(mkP('🔒 실천 인증을 통해 발견할 수 있어요.', 'note'));
      items.append(box);
    }
    wrap.append(items);
    container.replaceChildren(wrap);
    if (sp && top) sp.scrollTop = top;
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
  /* 2.2: 넓힌 집 단계(기본 1) — 가방에 저장하고 배치 경계도 그 단계에 맞춥니다. */
  let houseLevel = houseLevelOf(bag);
  if (bag.houseLevel !== houseLevel) bag.houseLevel = houseLevel;
  useCozyRoomLevel(houseLevel);
  const T = (ko, en) => ((typeof d.getLang === 'function' ? d.getLang() : getLang()) === 'en' ? en : ko);
  const say = (msg) => { try { if (typeof d.notify === 'function') d.notify(msg); } catch (e) { /* 무시 */ } };
  const langNow = () => (typeof d.getLang === 'function' ? d.getLang() : getLang());
  if (!bag.cozy || typeof bag.cozy !== 'object') bag.cozy = normCozy(null);
  else bag.cozy = Object.assign(normCozy(bag.cozy), bag.cozy, { fed: Object.assign(normCozy(null).fed, bag.cozy.fed || {}) });
  const cozy = bag.cozy;
  /* 2.1: 내 집을 열 때 기간이 끝난 기능성 옷·가구를 먼저 정리합니다(착용 해제·배치 해제). */
  try { expireItemTerms(bag); } catch (e) { /* 무시 */ }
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
  /* 2.2: 🏠 넓히기 — 상단 버튼 하나로 포인트를 내고 집을 14×14(300P)·18×18(800P)로 넓힙니다. */
  const expandBtn = h('button', 'cozy-chip cozy-expand', T('🏠 넓히기', '🏠 Expand'));
  expandBtn.type = 'button';
  top.append(backBtn, ttl, starsChip, expandBtn, decoBtn);

  /* ── 무대(9:16) ── */
  const stageWrap = h('div', 'cozy-stage-wrap');
  const stage = h('div', 'cozy-stage');
  stage.id = 'cozyStage';
  /* 2.0(2027-01-02 · #88207/#88251): 3D 미니어처 원목 방 캔버스(아이소메트릭 3/4 줌아웃) —
     기존 2D 방 배경·납평한 SVG 스티커는 WebGL 이 없는 기기에서만 쓰는 대체 화면으로 물려주었습니다. */
  const roomCanvas = h('canvas', 'cozy-room3d');
  roomCanvas.setAttribute('role', 'img');
  roomCanvas.setAttribute('aria-label', T('3D 내 집 방 — 가구를 끌어 옮기고 바닥을 눌러 토끼를 걸어 보내요', '3D cozy room — drag furniture and tap the floor to walk the bunny'));
  const slotsLayer = h('div', 'cozy-slots');
  /* 1.6.2: 내 3D 토끼 미리보기 캔버스(투명 배경 WebGL) — 방 엔진을 못 쓸 때만 쓰는 2D 대체 방 */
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
  /* 2.0(#88216): 가구를 선택하면 뜨는 미니 바 — ↻ 90° 회전 · ↩️ 치우기 */
  const decorBar = h('div', 'cozy-decor-bar');
  decorBar.hidden = true;
  decorBar.setAttribute('role', 'toolbar');
  decorBar.setAttribute('aria-label', T('가구 꾸미기', 'Furniture options'));
  stage.append(roomCanvas, slotsLayer, bunny, bubble, fxLayer, decorBar);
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

  /* 2.0(2027-01-02 · #88207/#88216/#88303): 🏡 3D 입체 방(원목 바닥 10×10 · 크림 벽 두 면 · 햇살 창문 · 줄전구)
     + 아담한 3D 토끼(바닥 탭 이동) + 보유 가구 30종 3D 입체 모델(끌어 옮기기 · ↻ 90° 회전).
     배치 좌표·각도는 bag.cozyLayout = { [id]: { x, z, rot } } 로 기기에 저장합니다.
     WebGL 을 못 쓰면 조용히 예전 2D 방(room-bg-cozy + createRabbitPreview)으로 물러납니다. */
  let room = null, preview = null, decorListCtl = null, decorSel = null, bubbleRaf = 0;
  let layout = ensureCozyLayout(bag.cozyLayout, bag.placed);
  bag.cozyLayout = layout;
  function hideDecorBar() { decorSel = null; decorBar.hidden = true; try { room?.selectItem?.(null); } catch (e) { /* 무시 */ } }
  function paintDecorBar() {
    decorBar.replaceChildren();
    if (!decorSel) { decorBar.hidden = true; return; }
    const def = findDecor(decorSel) || { emoji: '🪑', name: decorSel };
    decorBar.hidden = false;
    decorBar.append(h('span', 'cozy-decor-name', `${def.emoji} ${def.name}`));
    /* 2.5(2027-01-03 사용자 지시 "내가 누르면 옮길수있게해"): 고른 가구라는 표시 — 가구 발밑에 금빛 선택 링(3D)이
       둘레를 돌고, 이 배지가 붙습니다. 바닥을 한 번 탭하면 그 자리로 쏙 이동해요. */
    decorBar.append(h('span', 'cozy-decor-pick', T('✓ 선택됨 · 바닥 탭 → 이동', '✓ Selected · tap floor to move')));
    const termAt = itemExpiresAt(bag, decorSel), termTxt = termAt ? itemExpiresText(termAt, Date.now(), langNow()) : '';
    if (termTxt) decorBar.append(h('span', 'cozy-term' + (Date.now() >= termAt ? ' expired' : ''), `⏳ ${termTxt}`));
    const rotBtn = h('button', 'cozy-chip cozy-decor-rot', T('↻ 90° 회전', '↻ Rotate 90°'));
    rotBtn.type = 'button';
    rotBtn.addEventListener('click', () => {
      if (!decorSel) return;
      const cur = layout[decorSel] || { x: 0, z: 0, rot: 0 };
      const nr = nextCozyRot(cur.rot);
      setCozySpot(layout, decorSel, cur.x, cur.z, nr);
      bag.cozyLayout = layout;
      try { room?.rotateItem?.(decorSel, nr); } catch (e) { /* 무시 */ }
      try { d.storeBag?.(); } catch (e) { /* 무시 */ }
    });
    const putBtn = h('button', 'cozy-chip cozy-decor-put', T('↩️ 치우기', '↩️ Put away'));
    putBtn.type = 'button';
    putBtn.addEventListener('click', () => {
      if (!decorSel) return;
      bag.placed = (bag.placed || []).filter((x) => x !== decorSel);
      try { d.storeBag?.(); } catch (e) { /* 무시 */ }
      try { d.engine?.setHomeDecor?.(bag.placed); } catch (e) { /* 무시 */ }
      hideDecorBar(); syncRoom(); redrawSlots();
      try { decorListCtl?.render?.(); } catch (e) { /* 무시 */ }
      say(T('가구를 방에서 치웠어요. 꾸미기에서 다시 놓을 수 있어요.', 'Furniture put away. You can place it again from Decorate.'));
    });
    const closeBtn = h('button', 'cozy-chip cozy-decor-close', '✕');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', T('선택 해제', 'Deselect'));
    closeBtn.addEventListener('click', hideDecorBar);
    decorBar.append(rotBtn, putBtn, closeBtn);
  }
  function selectDecor(id) {
    if (!id || !(bag.placed || []).includes(id)) { hideDecorBar(); return; }
    const changed = decorSel !== id;
    decorSel = id; try { room?.selectItem?.(id); } catch (e) { /* 무시 */ } paintDecorBar();
    if (changed) say(T('가구를 골랐어요! 바닥의 다른 곳을 한 번 탭하면 그 자리로 옮겨져요.', 'Furniture selected! Tap another spot on the floor once to move it there.'));
  }
  function syncRoom() {
    layout = ensureCozyLayout(bag.cozyLayout, bag.placed);
    bag.cozyLayout = layout;
    try { room?.setLayout?.(layout, bag.placed || []); } catch (e) { /* 무시 */ }
  }
  try {
    if (typeof d.createCozyRoom === 'function') {
      room = d.createCozyRoom(roomCanvas, {
        color: typeof d.myColor === 'function' ? d.myColor() : null, equipped: bag.equipped || {}, pet: bag.equippedPet || '',
        layout, placed: bag.placed || [], houseLevel,
        onSelect: (id) => { if (id) selectDecor(id); else hideDecorBar(); },
        onMove: (id, x, z) => { setCozySpot(layout, id, x, z); bag.cozyLayout = layout; },
        onDrop: (id) => { setCozySpot(layout, id, layout[id]?.x, layout[id]?.z); bag.cozyLayout = layout; try { d.storeBag?.(); } catch (e) { /* 무시 */ } },
        onBunny: () => { react3d('talk'); nextLine(); },
      });
    }
  } catch (e) { console.warn('[cozy] 3D 방을 띄우지 못했어요', e && e.message); room = null; }
  if (room) {
    stage.classList.add('room3d');
    slotsLayer.hidden = true; bunny.hidden = true;
  } else {
    roomCanvas.hidden = true;
    /* 1.6.2: 같은 engine.js 쇼룸 렌더러로 내 토끼(색·옷·미니 펫)를 방 안에 띄웁니다. WebGL을 못 쓰면 조용히 건너뜁니다. */
    try {
      if (typeof d.createRabbitPreview === 'function') {
        preview = d.createRabbitPreview(bunnyCanvas, { color: typeof d.myColor === 'function' ? d.myColor() : null, equipped: bag.equipped || {}, pet: bag.equippedPet || '', onStatus: () => {} });
      }
    } catch (e) { console.warn('[cozy] 3D 토끼 미리보기를 띄우지 못했어요', e && e.message); preview = null; }
    if (!preview) bunny.classList.add('no-3d');
  }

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
  function paintWorld() { const w = d.engine && d.engine.world ? d.engine.world.name : '', info = houseLevelInfo(houseLevel); sub.textContent = `${w || T('작은 별', 'a little star')} · ${T(info.name, info.nameEn)} ${info.size}×${info.size} · 🗑️ ${trashStockOf(bag)}개`; }
  function paintExpand() {
    const nx = nextHouseLevel(houseLevel);
    if (!nx) { expandBtn.textContent = T('🏠 가장 큰 집', '🏠 Largest'); expandBtn.disabled = true; expandBtn.title = T('이미 가장 큰 집이에요', 'This is already the biggest house'); return; }
    expandBtn.disabled = false;
    expandBtn.textContent = T(`🏠 넓히기 ${nx.price}P`, `🏠 Expand ${nx.price}P`);
    expandBtn.title = T(`${nx.name} ${nx.size}×${nx.size}로 넓혀요 (${nx.price}P)`, `Expand to ${nx.nameEn} ${nx.size}×${nx.size} (${nx.price}P)`);
  }
  async function expandHouse() {
    if (busy || closed) return;
    const nx = nextHouseLevel(houseLevel);
    if (!nx) { say(T('이미 가장 큰 집이에요! 🏡', 'This is already the biggest house! 🏡')); return; }
    const gate = d.requireSignIn;
    let s = {}; try { s = (d.getSession ? d.getSession() : null) || {}; } catch (e) { s = {}; }
    if (typeof gate === 'function' && (!s.user || s.user.isAnonymous)) { await gate('points'); return; }
    if (pointBalance() < nx.price) { say(T(`포인트가 부족해요. ${nx.name}은(는) ${nx.price}P예요.`, `Not enough points. The ${nx.nameEn} costs ${nx.price}P.`)); return; }
    if (busy) return;
    busy = true; renderTray();
    try {
      const u = s.user && !s.user.isAnonymous ? s.user : null;
      if (!u) { say(T('Google / Apple 로그인 후 포인트로 넓힐 수 있어요.', 'Sign in with Google or Apple to expand with points.')); return; }
      const r = await spendPoints(u, nx.id);
      if (!r || !r.ok) throw new Error((r && r.error) || T('집을 넓히지 못했어요. 잠시 뒤 다시 시도해 주세요.', 'Could not expand the house. Please try again in a moment.'));
      try { if (typeof d.fetchProfile === 'function') await d.fetchProfile(); } catch (e) { /* 무시 */ }
      /* 서버가 돌려준 단계(이미 넓힌 집이면 already)로 가방·방 크기·경계를 맞춥니다. 가구 위치·회전은 그대로. */
      houseLevel = normHouseLevel(Number(r.houseLevel) || nx.level);
      bag.houseLevel = houseLevel; useCozyRoomLevel(houseLevel);
      try { if (typeof d.storeBag === 'function') d.storeBag(); } catch (e) { /* 무시 */ }
      try { room?.setHouseLevel?.(houseLevel); } catch (e) { /* 무시 */ }
      paintExpand(); paintWorld(); redrawSlots();
      const info = houseLevelInfo(houseLevel);
      const msg = T(`🏠 집을 ${info.size}×${info.size} ${info.name}(으)로 넓혔어요! (${nx.price}P)`, `🏠 Your house is now the ${info.nameEn} ${info.size}×${info.size}! (${nx.price}P)`);
      say(msg); showBubble(msg);
    } catch (e) {
      say((e && e.message) || T('잠시 뒤 다시 시도해 주세요.', 'Please try again in a moment.'));
    } finally { busy = false; if (!closed) renderTray(); }
  }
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
      const spriteW = COZY_SPRITE_W[fam] || COZY_SPRITE_W.small;
      const el = h('div', 'cozy-slot' + (fam === 'rug' ? ' rug' : '') + ' fam-' + fam);
      el.dataset.slot = slot.id; el.dataset.decor = id;
      el.style.left = slot.x + '%'; el.style.top = slot.y + '%';
      el.style.width = (spriteW * slot.scale) + '%';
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
  function react3d(kind) { try { if (room) room.react?.(kind); else preview?.react?.(kind); } catch (e) { /* 무시 */ } }
  /* 2.0: 3D 방에서는 토끼가 돌아다니므로 말풍선을 토끼 머리 위를 따라가게 합니다. */
  function placeCozyBubble() {
    if (!room || bubble.hidden || closed) return;
    try {
      const s = room.bunnyScreen?.();
      if (!s) return;
      bubble.style.left = Math.min(86, Math.max(14, s.x)).toFixed(1) + '%';
      bubble.style.top = Math.max(8, s.y - 5).toFixed(1) + '%';
    } catch (e) { /* 무시 */ }
  }
  /* 2.4(2027-01-02) 배터리 다이어트: 창이 숨겨지면(visibilitychange hidden) 말풍선 추적 루프와
     3D 방 렌더 루프(engine.js·devicePixelRatio 1.5 상한)를 멈추고, 창이 닫히면 cleanup 에서 완전히 정지합니다. */
  function bubbleTick() {
    if (closed) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') { bubbleRaf = 0; return; }
    placeCozyBubble();
    bubbleRaf = requestAnimationFrame(bubbleTick);
  }
  function onCozyVisibility() {
    if (closed) return;
    const hid = typeof document !== 'undefined' && document.visibilityState === 'hidden';
    try { if (hid) room?.engine?.stopLoop?.(); else room?.engine?.startLoop?.(); } catch (e) { /* 무시 */ }
    try {
      if (hid) { if (bubbleRaf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(bubbleRaf); bubbleRaf = 0; }
      else if (room && !bubbleRaf && typeof requestAnimationFrame === 'function') bubbleRaf = requestAnimationFrame(bubbleTick);
    } catch (e) { /* 무시 */ }
  }
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') document.addEventListener('visibilitychange', onCozyVisibility);
  if (room && typeof requestAnimationFrame === 'function') bubbleRaf = requestAnimationFrame(bubbleTick);
  function showBubble(text) {
    if (!text || closed) return;
    bubble.textContent = text; bubble.hidden = false;
    placeCozyBubble();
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
  expandBtn.addEventListener('click', () => { expandHouse(); });
  bunny.addEventListener('click', () => { react3d('talk'); nextLine(); });
  bunny.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); nextLine(); } });
  starsChip.addEventListener('click', () => say(T('🪙 포인트(1P=1원)는 미션·광고·출석·친구 초대(+500P, 최대 5명)로 모아요. 기프티콘 교환과 내 집 음식·꾸미기, 펫·옷장에 쓸 수 있어요.', '🪙 Points (1P = ₩1) come from missions, ads, check-ins and friend invites (+500P, up to 5 friends). Use them for gift cards, cozy house food and decor, pets and wardrobe.')));
  decoBtn.addEventListener('click', () => { sheet.hidden = !sheet.hidden; if (!sheet.hidden) { decorListCtl = mountDecorList(sheetBody, { ...d, bag, storeBag: d.storeBag, engine: d.engine, notify: d.notify }, { onChange: () => { syncRoom(); try { d.storeBag?.(); } catch (e) { /* 무시 */ } redrawSlots(); } }); } });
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
  paintExpand(); paintWorld(); redrawGauges(); redrawSlots(); renderTray();
  try { backBtn.focus({ preventScroll: true }); } catch (e) { /* 무시 */ }
  setTimeout(() => { if (!closed) nextLine(); }, 350);
  lineTimer = setInterval(() => { if (!closed && document.visibilityState !== 'hidden') nextLine(); }, 25000);
  tickTimer = setInterval(() => { if (!closed) { decayCozy(cozy, Date.now()); resetCozyDay(cozy, kstDay()); redrawGauges(); renderTray(); } }, 60000);

  function cleanup() {
    closed = true;
    clearTimeout(bubbleTimer); clearInterval(lineTimer); clearInterval(tickTimer);
    try { if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') document.removeEventListener('visibilitychange', onCozyVisibility); } catch (e) { /* 무시 */ }
    try { if (bubbleRaf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(bubbleRaf); } catch (e) { /* 무시 */ }
    bubbleRaf = 0;
    try { room?.destroy?.(); } catch (e) { /* 무시 */ }
    room = null;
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
    refresh: () => { if (!closed) { try { expireItemTerms(bag); } catch (e) { /* 무시 */ } const hl = houseLevelOf(bag); if (hl !== houseLevel) { houseLevel = hl; useCozyRoomLevel(houseLevel); try { room?.setHouseLevel?.(houseLevel); } catch (e) { /* 무시 */ } } if (room) { room.setLook?.(bag.equipped || {}, bag.equippedPet || ''); syncRoom(); } else preview?.setLook?.(bag.equipped || {}, bag.equippedPet || ''); paintExpand(); paintWorld(); redrawSlots(); redrawGauges(); renderTray(); } },
    /* 1.6.2: 뒤로가기(popstate)가 오면 꾸미기 시트를 먼저 닫습니다(열려 있으면 true). */
    backClose: () => { if (!sheet.hidden) { sheet.hidden = true; return true; } return false; },
    preview, room, el: { top, stage, tray, sheet, bunnyCanvas, roomCanvas, decorBar },
  };
}
