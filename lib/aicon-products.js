/* 뽀송별 포인트 기프티콘 교환 — 상품 목록·교환 비율·한도 (2026-12-29)
   서버(api/aicon-exchange.js)와 점검(tests/aicon-exchange.test.mjs)이 함께 읽습니다.

   · 상품·유효기간·couponId 는 aicon 견적서(ALV-261229-01, 2026-12-29 오주현 대표 회신)의 10종 그대로입니다.
     couponId 는 2026-12-29 테스트 키로 GET /v1/coupons/{couponId} 를 직접 불러 확인했습니다(전부 200, PIN 가능).
   · supplyKrw 는 견적서의 할인 공급가(PIN·무통장입금 충전 기준)입니다. aicon 계정에 할인율이 등록되기 전까지는
     실제 차감액(purchasePrice)이 정가(priceKrw)와 같습니다. 화면·응답에는 supplyKrw 를 내보내지 않습니다.
   · 교환 가격(pricePoints)은 1P = 0.5원 기준입니다. 프로필의 한 줄 요약:
       다이소 1천원 2,000P(원가 990원 → 0.495원/P) · CU 3천원 6,000P(2,850원 → 0.475원/P) ·
       투썸 5천원 10,000P(4,700원 → 0.470원/P)
     지금은 광고 수익이 사실상 0원(AdMob 노출 0건)이라, 광고·걷기로 쌓인 포인트가 1P=1원이면 적자가 납니다.
     1P=0.5원이면 보상형 광고 1회(5P=2.5원)가 광고 수익(eCPM 5,000원 이상이면 1회 5원~) 안쪽에 들어옵니다.
   · 한도: 1인 하루 1건 · 한 달 2건 · 한 달 20,000P(= 10,000원 상당). 한 계정에서 한 달에 최대 9,850원(다이소 1만원권 원가)이 나갑니다.
   · 바꿀 때는 이 파일의 숫자만 고치면 서버·화면·점검이 함께 따라갑니다(화면은 서버가 내려주는 상품 목록을 그립니다). */

export const EXCHANGE = Object.freeze({
  pointValueKrw: 0.5,       // 1P = 0.5원 (2P = 1원)
  dailyMax: 1,              // 1인 하루 최대 1건
  monthlyMax: 2,            // 1인 한 달 최대 2건
  monthlyMaxPoints: 20000,  // 1인 한 달 최대 20,000P
  pendingSettleMs: 20000,   // 발급 결과를 확인하지 못한 건을 다시 조회하기까지 기다리는 시간(ms)
});

export const PRODUCTS = Object.freeze([
  /* 1천원권 */
  { id: 'daiso-1000',      brand: '다이소',       name: '다이소 모바일금액권 1천원',        emoji: '🛍️', priceKrw: 1000,  points: 2000,  validityDays: 60, couponId: 'cpn_019d84ef011a7637b1734a45e6e988c7', supplyKrw: 990 },
  /* 3천원권 */
  { id: 'daiso-3000',      brand: '다이소',       name: '다이소 모바일금액권 3천원',        emoji: '🛍️', priceKrw: 3000,  points: 6000,  validityDays: 30, couponId: 'cpn_019d84f233a7720cb0f9be8b0f2f18d4', supplyKrw: 2955 },
  { id: 'oliveyoung-3000', brand: '올리브영',     name: '올리브영 모바일 금액권 3천원',     emoji: '💄', priceKrw: 3000,  points: 6000,  validityDays: 30, couponId: 'cpn_019c2c9b19c376eaad287071070d63ca', supplyKrw: 2955 },
  { id: 'cu-3000',         brand: 'CU',           name: 'CU 모바일상품권 3,000원',          emoji: '🏪', priceKrw: 3000,  points: 6000,  validityDays: 59, couponId: 'cpn_019d8aedeef47348a48767a2b2922e5b', supplyKrw: 2850 },
  /* 5천원권 */
  { id: 'twosome-5000',    brand: '투썸플레이스', name: '투썸플레이스 5천원권',              emoji: '☕', priceKrw: 5000,  points: 10000, validityDays: 60, couponId: 'cpn_01a09db4559674968448a829bc010114', supplyKrw: 4700 },
  { id: 'gscharge-5000',   brand: 'GS차지비',     name: 'GS차지비 모바일 충전권 5,000원권', emoji: '⚡', priceKrw: 5000,  points: 10000, validityDays: 30, couponId: 'cpn_019ed98465b47eb28451261804257453', supplyKrw: 4900 },
  { id: 'salady-5000',     brand: '샐러디',       name: '샐러디 5천원권',                    emoji: '🥗', priceKrw: 5000,  points: 10000, validityDays: 60, couponId: 'cpn_01a05610448a70dda5aaf852097d8c2c', supplyKrw: 4750 },
  /* 1만원권 */
  { id: 'oliveyoung-10000', brand: '올리브영',    name: '올리브영 1만원권',                  emoji: '💄', priceKrw: 10000, points: 20000, validityDays: 60, couponId: 'cpn_019e6236eb56730fabb4062986521f8c', supplyKrw: 9700 },
  { id: 'daiso-10000',      brand: '다이소',      name: '다이소 모바일금액권 1만원',          emoji: '🛍️', priceKrw: 10000, points: 20000, validityDays: 30, couponId: 'cpn_019d84f0bd7077c4b69322395facd93e', supplyKrw: 9850 },
  { id: 'twosome-10000',    brand: '투썸플레이스', name: '투썸플레이스 1만원권',              emoji: '☕', priceKrw: 10000, points: 20000, validityDays: 90, couponId: 'cpn_019ea9ea431277c1a67c8dc7dd22fbed', supplyKrw: 9600 },
]);

/* 화면·응답에 내보내는 모양(원가·couponId 는 뺍니다). */
export function publicProduct(p) {
  return { id: p.id, brand: p.brand, name: p.name, emoji: p.emoji, priceKrw: p.priceKrw, points: p.points, validityDays: p.validityDays };
}
export function findProduct(id) {
  return PRODUCTS.find((p) => p.id === id) || null;
}
