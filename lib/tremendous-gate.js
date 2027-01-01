/* 뽀송별 해외 기프트카드 — '절대 적자 안 나는' 오픈 게이트 (2026-12-30)
   ─────────────────────────────────────────────────────────────────────────
   해외 교환은 국내 aicon(정가 대비 1~6% 할인)과 달리 Tremendous 기프트카드가 '액면가 그대로'(할인 0%)라
   광고 수익이 사실상 0원인 지금 열면 바로 적자다. 그래서 실서버(production)에서 아래를 모두 만족할 때만 연다.

   필요 조건(모두 참이면 open):
     1) TREMENDOUS_ENV = production 이고 TREMENDOUS_API_KEY 가 PROD_ 로 시작한다 (샌드박스 키·TEST_ 키로는 절대 안 열림)
     2) GLOBAL_EXCHANGE_ENABLED = 1 (운영자가 명시적으로 켜야 함 — 기본 꺼짐)
     3) 충전 수수료 0% (Wise USD ACH). 신용카드(3%)로 바꾸면 닫힘
     4) AdMob 7일 실측: 노출 > 0, 순수익 > 0, 순수익 ≥ $5
     5) AdMob 7일 eCPM ≥ 필요한 eCPM:
          필요한 eCPM(USD) = 보상형 광고 1회 지급 2P × 최악 원가/P × 1.2(여유 20%) ÷ USD/KRW × 1000
          → 2 × 0.9411 × 1.005(해외 환전 수수료) × 1.2 ÷ 1331.34 × 1000 ≈ $1.70
          (2027-01-01 흑자 단가: 광고 1회 지급 5P → 2P 로 낮춰 필요 eCPM 도 $4.26 → $1.70 로 내려갔습니다)
     6) 최근 7일 지급 포인트 전체(광고·미션·걸음)의 원가를 AdMob 7일 수익이 1.2배 이상 덮는다:
          (7일 수익 원화) ÷ (7일 지급 P × 최악 원가/P × 1.005) ≥ 1.2

   ※ 지금(2026-12-30) AdMob: 12/28~12/30 요청·노출·수입 0 · US$0.00 → 4)에서 이미 닫힘.
   ※ 샌드박스(TREMENDOUS_ENV 미설정)는 open=false 이고, 지정된 테스트 uid(TREMENDOUS_SANDBOX_ALLOWLIST)만 시험 교환한다.
   ※ 이 판정은 서버에서만 한다. 클라이언트가 보낸 값으로 게이트를 열지 않는다. */
import { GLOBAL_EXCHANGE, USD_KRW, worstKrwPerPoint, OFFERS, costKrw, costKrwPerPoint } from './tremendous-products.js';

export const GATE_CONFIG = Object.freeze({
  minAdRevenueUsd7d: 5,        // 7일 순수익이 이보다 작으면 표본으로 인정하지 않는다
  marginRatio: 1.2,            // 광고 1회 수익 ≥ 1회 지급 원가 × 1.2
  pointsPerAdImpression: 2,    // pposong-ad-reward.js REWARD.pointsPerAd (2027-01-01 흑자 단가 5P → 2P)
});

export function resolveTremendousEnv(value) {
  /* 정확히 'production' 만 실서버. 그 밖(undefined·''·'sandbox'·오타)은 전부 샌드박스 — 실결제 사고 방지 */
  return String(value || '').trim().toLowerCase() === 'production' ? 'production' : 'sandbox';
}

export function keyMatchesEnv(apiKey, env) {
  const k = String(apiKey || '').trim();
  if (!k) return false;
  return env === 'production' ? /^PROD_/.test(k) : /^TEST_/.test(k);
}

function num(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/* env(환경변수)에서 AdMob·지급 실측값을 읽는다. 환경변수는 운영자가 AdMob 콘솔·원장에서 옮겨 적는다. */
export function gateInputsFromEnv(env = process.env) {
  return {
    enabled: String(env.GLOBAL_EXCHANGE_ENABLED || '') === '1',
    admob: {
      revenueUsd7d: num(env.ADMOB_REVENUE_USD_7D),
      impressions7d: num(env.ADMOB_IMPRESSIONS_7D),
      pointsIssued7d: num(env.POINTS_ISSUED_7D),
    },
  };
}

export function evaluateOpenGate(input = {}) {
  const env = resolveTremendousEnv(input.env);
  const apiKey = String(input.apiKey || '').trim();
  const enabled = input.enabled === true;
  const admob = input.admob || {};
  const revenueUsd7d = num(admob.revenueUsd7d);
  const impressions7d = num(admob.impressions7d);
  const pointsIssued7d = num(admob.pointsIssued7d);
  const fundingFeeRate = input.fundingFeeRate === undefined ? GLOBAL_EXCHANGE.fundingFeeRate : Number(input.fundingFeeRate) || 0;

  const worst = worstKrwPerPoint();
  const factor = 1 + fundingFeeRate + GLOBAL_EXCHANGE.wiseConversionFeeRate;
  const costPerPointKrw = worst * factor;
  const costPerAdKrw = GATE_CONFIG.pointsPerAdImpression * costPerPointKrw;
  const requiredEcpmUsd = (costPerAdKrw * GATE_CONFIG.marginRatio / USD_KRW) * 1000;

  const ecpmUsd = impressions7d !== null && impressions7d > 0 && revenueUsd7d !== null ? (revenueUsd7d / impressions7d) * 1000 : 0;
  const revenueKrw7d = revenueUsd7d === null ? 0 : revenueUsd7d * USD_KRW;
  const coverage = pointsIssued7d !== null && pointsIssued7d > 0 ? revenueKrw7d / (pointsIssued7d * costPerPointKrw) : (pointsIssued7d === 0 ? Infinity : 0);

  const reasons = [];
  if (env !== 'production') reasons.push('ENV_NOT_PRODUCTION');
  if (!apiKey) reasons.push('NO_API_KEY');
  else if (!keyMatchesEnv(apiKey, env)) reasons.push('KEY_ENV_MISMATCH');
  if (!enabled) reasons.push('SWITCH_OFF');
  if (fundingFeeRate > 0) reasons.push('FUNDING_FEE_NOT_FREE');

  if (revenueUsd7d === null || impressions7d === null || pointsIssued7d === null) {
    reasons.push('ADMOB_DATA_MISSING');
  } else {
    if (!(revenueUsd7d > 0) || !(impressions7d > 0)) reasons.push('ADMOB_NO_REVENUE');
    else {
      if (revenueUsd7d < GATE_CONFIG.minAdRevenueUsd7d) reasons.push('ADMOB_REVENUE_TOO_SMALL');
      if (ecpmUsd < requiredEcpmUsd) reasons.push('ADMOB_ECPM_TOO_LOW');
      if (pointsIssued7d > 0 && coverage < GATE_CONFIG.marginRatio) reasons.push('COVERAGE_TOO_LOW');
    }
  }

  return {
    open: reasons.length === 0,
    reasons,
    metrics: {
      env,
      ecpmUsd: Math.round(ecpmUsd * 100) / 100,
      requiredEcpmUsd: Math.round(requiredEcpmUsd * 100) / 100,
      revenueUsd7d,
      impressions7d,
      pointsIssued7d,
      costPerPointKrw: Math.round(costPerPointKrw * 10000) / 10000,
      costPerAdKrw: Math.round(costPerAdKrw * 100) / 100,
      coverageRatio: Number.isFinite(coverage) ? Math.round(coverage * 100) / 100 : null,
      minAdRevenueUsd7d: GATE_CONFIG.minAdRevenueUsd7d,
      marginRatio: GATE_CONFIG.marginRatio,
      fundingFeeRate,
    },
  };
}

/* 상품별 원가 표 — 문서·점검용 */
export function costTable() {
  return OFFERS.map((o) => ({
    id: o.id, country: o.country, currency: o.currency, denomination: o.denomination, points: o.points,
    costKrw: costKrw(o),
    costKrwPerPoint: Math.round(costKrwPerPoint(o) * 10000) / 10000,
  }));
}
