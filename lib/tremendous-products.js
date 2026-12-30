/* 뽀송별(Puffstar) 해외 기프트카드 교환 — 상품·환율·한도·게이트 숫자 한 곳 (2026-12-30)
   ─────────────────────────────────────────────────────────────────────────────
   · 이 파일 숫자만 고치면 서버(api/tremendous-exchange.js)·게이트(lib/tremendous-gate.js)·점검이 함께 따라갑니다.
   · 해외 교환은 Tremendous(https://www.tremendous.com) 의 '수수료 0% 기프트카드'(ALL_FEE_FREE, merchant_card)만 씁니다.
     PayPal·Venmo·은행송금·디지털월렛·Cash App 같은 현금성 상품(수수료 4~6%)과 기부·Visa 선불카드는 넣지 않습니다.
     상품 ID 허용 목록은 lib/tremendous-catalog.js (2026-12-30 샌드박스 카탈로그 스냅샷, 753개).
   · 국내 교환(aicon, 1P = 1원)은 그대로 두고, 해외는 '환율 여유 6%'를 얹어 P 수를 정합니다.
     시장 환율로 본 1P 원가는 0.925~0.941원 — 국내 aicon 공급 원가(0.94~0.99원/P)와 같은 범위라 손해가 없습니다.
     (USD/KRW 1,331.34 · 2026-12-30 00:02 UTC open.er-api.com 기준)
   · 한도: 하루 1건 · 한 달 1건 · 한 달 10,000P — 국내 aicon 한 달 10,000P 와 '합산'해서 셉니다(거대 잔액 방어).
   · 계정 조건: 이메일 있는 계정(익명 불가) · 계정 나이 14일 이상.
   · 게이트(절대 적자 안 나는 조건)는 lib/tremendous-gate.js — 지금은 닫혀 있고, AdMob 실수익이 확인된 뒤에만 열립니다. */

import { GIFT_CARDS } from './tremendous-catalog.js';

/* Tremendous API 주소 — 환경 이름이 정확히 'production' 일 때만 실서버, 나머지는 전부 샌드박스 */
export const TREMENDOUS_BASE = Object.freeze({
  sandbox: 'https://testflight.tremendous.com/api/v2',
  production: 'https://api.tremendous.com/api/v2',
});

/* 2026-12-30 00:02 UTC 환율(open.er-api.com) — 1단위당 원 */
export const FX_AS_OF = '2026-12-30';
export const USD_KRW = 1331.34;
export const FX_KRW_PER_UNIT = Object.freeze({
  USD: 1331.34,
  GBP: 1698.80,
  EUR: 1418.00,
  SGD: 1023.76,
  JPY: 8.1838,
  AUD: 865.80,
  CAD: 925.42,
});

export const GLOBAL_EXCHANGE = Object.freeze({
  /* 가격표: 교환 P = ceil(액면가 × FX × (1 + fxBufferRate) / 100) × 100 */
  fxBufferRate: 0.06,             // 환율 여유 6% — 시장 환율이 6% 넘게 오르면 가격표를 다시 봅니다
  fundingFeeRate: 0,              // 충전 수수료: Wise USD ACH 입금 0%. 신용카드(3%)로 바꾸면 게이트가 닫힌다
  wiseConversionFeeRate: 0.005,   // Wise KRW→USD 환전 수수료 가정 0.5% (원가 계산에만 넣는다)
  /* 한도 */
  dailyMax: 1,                    // 1인 하루 1건
  monthlyMax: 1,                  // 1인 한 달 1건 (해외만)
  monthlyMaxPoints: 10000,        // 1인 한 달 10,000P — 국내 aicon 사용분과 합산
  minAccountAgeDays: 14,          // 신규 계정 쿨다운: 가입 14일 미만은 해외 교환 불가
  requireNonAnonymous: true,      // 익명(게스트) 계정은 해외 교환 불가 — 이메일 있는 계정만
  /* 결과 확인·링크 */
  pendingSettleMs: 20000,         // 응답을 못 받은 주문을 다시 조회하기까지 기다리는 시간(ms)
  pendingFailAfterMs: 60000,      // 재확인에서도 주문이 없으면 이 시간 뒤 환불
  fundingCacheMs: 60000,          // 잔액(funding_sources) 조회 캐시
  apiTimeoutMs: 15000,
  /* Tremendous '수수료 0%' 기프트카드만 허용 */
  allowedCategory: 'merchant_card',
  blockedCategories: Object.freeze(['paypal', 'venmo', 'cash_app', 'ach', 'instant_debit_transfer', 'international_bank', 'wallet', 'crypto_currency', 'visa_card', 'charity']),
});

/* 해외 교환 상품 8종 — 국가별 '선택권(Choice Link)' 하나.
   products = 수수료 0% 기프트카드(merchant_card) 중 2026-12-30 카탈로그에서 그 나라·그 금액을 지원하는 것만 골랐다.
   받는 사람은 링크를 열어 자기가 나라에서 보이는 브랜드 중에서 고른다(Tremendous 가 나라·금액에 맞는 것만 보여 준다). */
export const OFFERS = Object.freeze([
  {
    id: 'us-5', country: 'US', countryName: 'United States', currency: 'USD', denomination: 5, points: 7100,
    label: '$5 gift card',
    products: Object.freeze(['OKMHM2X2OHYV', '2XG0FLQXBDCZ', 'DPIPLH0SRBO6', 'SRDHFATO9KHN', '9OEIQ5EWBWT9', 'SUCNT639A6H9']),
  },
  {
    id: 'gb-5', country: 'GB', countryName: 'United Kingdom', currency: 'GBP', denomination: 5, points: 9100,
    label: '£5 gift card',
    products: Object.freeze(['4TBIQ4KWEWW7', 'A70XAQX7SWFF', 'ZE43LIIZ9B8J', '6963AIF2MGDK', 'TV4B990V0XC5', 'JUC0LNL0KEEC']),
  },
  {
    id: 'de-5', country: 'DE', countryName: 'Deutschland', currency: 'EUR', denomination: 5, points: 7600,
    label: '5 € Geschenkkarte',
    products: Object.freeze(['OVUMJ67R6L3A', 'RZ2D717RGMK8', 'KHPI1QB8ZZHZ', 'KPYMBY3UBNL1', '264X2F3WQOVQ', 'F70ILMRKE6PZ', '8UVVCJYTGX3O', '0QGDBSSU3MNX']),
  },
  {
    id: 'fr-5', country: 'FR', countryName: 'France', currency: 'EUR', denomination: 5, points: 7600,
    label: 'carte cadeau 5 €',
    products: Object.freeze(['PEWG3XDANAC1', '8QDLW1XONFA6', '36E9QMTK052M', 'LID9LYDAPJHE', 'GMHMQRIDHYK3', 'F71RO8DUIYGO', 'MB6PEHUVM3FL']),
  },
  {
    id: 'sg-3', country: 'SG', countryName: 'Singapore', currency: 'SGD', denomination: 3, points: 3300,
    label: 'S$3 gift card',
    products: Object.freeze(['H0XIP5LE85LJ', 'ZJD6SJZ56GCB', 'G8C0RDYYQZSM', 'IDVCBKGVXVQA', '20VF7G0T6OKI', 'Q5QY9A6BJWLQ']),
  },
  {
    id: 'jp-500', country: 'JP', countryName: 'Japan', currency: 'JPY', denomination: 500, points: 4400,
    label: '¥500 ギフトカード',
    products: Object.freeze(['Z2EDFCZV0WDL', 'R6CYSYRXT8ZY', 'V1BD80PQNQAQ']),
  },
  {
    id: 'au-5', country: 'AU', countryName: 'Australia', currency: 'AUD', denomination: 5, points: 4600,
    label: 'A$5 gift card',
    products: Object.freeze(['GR7PKQA4WH4L', '1IJ7Y1M32JKS', '8PMCFYFU2Z2W', 'F01L7FJGPLGC', 'RG0AHV5JA7WV', '8AGW24FH3JZG']),
  },
  {
    id: 'ca-5', country: 'CA', countryName: 'Canada', currency: 'CAD', denomination: 5, points: 5000,
    label: 'C$5 gift card',
    products: Object.freeze(['P6CG5IZOCVV7', 'RZSG610PUVU2', 'Z62EWVA7QHZP']),
  },
]);

/* 시장 환율로 본 원가(원) — 참고·게이트 계산용. 응답에는 내보내지 않는다. */
export function costKrw(offer) {
  const fx = FX_KRW_PER_UNIT[offer.currency];
  return Math.round(offer.denomination * fx * 100) / 100;
}
export function costKrwPerPoint(offer) {
  return costKrw(offer) / offer.points;
}
/* 가장 비싼(원가/P 가 가장 높은) 상품 — 게이트는 이 값으로 보수적으로 계산한다 */
export function worstKrwPerPoint() {
  return Math.max(...OFFERS.map(costKrwPerPoint));
}
/* 이 상품의 손익분기 환율(1단위당 원) — 시장 환율이 이걸 넘으면 가격표를 다시 봐야 한다 */
export function breakEvenRate(offer) {
  const factor = 1 + GLOBAL_EXCHANGE.wiseConversionFeeRate;
  return offer.points / (offer.denomination * factor);
}
export const MIN_POINTS = Math.min(...OFFERS.map((o) => o.points));

export function findOffer(id) {
  return OFFERS.find((o) => o.id === String(id || '')) || null;
}
export function offersForCountry(country) {
  return OFFERS.filter((o) => o.country === country);
}

/* 화면·응답에 내보내는 모양 — 원가·Tremendous 상품 ID·요청 본문은 뺍니다. */
export function publicOffer(offer) {
  return {
    id: offer.id,
    country: offer.country,
    countryName: offer.countryName,
    currency: offer.currency,
    denomination: offer.denomination,
    label: offer.label,
    points: offer.points,
    // 브랜드 이름은 화면 안내용(어떤 기프트카드 중에서 고르는지)
    brands: offerBrandNames(offer),
  };
}

/* 브랜드 이름은 카탈로그 스냅샷(GIFT_CARDS)에서 읽는다. */
export function offerBrandNames(offer) {
  return offer.products.map((id) => (GIFT_CARDS[id] && GIFT_CARDS[id].name) || id);
}
