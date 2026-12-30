/* 뽀송별 기프트카드 교환 — 나라별 라우팅 어댑터 (2026-12-30)
   ─────────────────────────────────────────────────────────────────────────
   · 사용자의 '현재 나라'로 어느 공급사를 쓸지 정한다:
       KR          → domestic  (기존 aicon 국내 기프트콘 교환 그대로)
       US/GB/DE/FR/SG/JP/AU/CA → tremendous (Tremendous 해외 기프트카드)
       그 밖        → unsupported (이번 범위 밖 — 아무 것도 제공하지 않는다)
   · 나라는 서버가 요청 헤더에서 읽는다 — Vercel 이 붙여 주는 x-vercel-ip-country(ISO 3166-1 alpha-2).
     클라이언트가 보낸 body.country 는 원칙적으로 믿지 않는다(점검·로컬에서만 deps.allowBodyCountry 로 허용).
     ※ 이 나라는 '어느 상품 목록을 보여 줄지'에만 쓴다. Tremendous 링크는 받는 사람이 어디서 열든 그 나라 기준으로
       상품을 보여 주므로, 여행 중이면 링크를 연 나라에서 쓸 수 있는 기프트카드가 뜬다.
   · 나라 코드 정규화: UK → GB 같은 별칭을 맞추고, 2글자 알파벳 대문자만 받는다. */
import { OFFERS, offersForCountry } from './tremendous-products.js';

export const DOMESTIC_COUNTRY = 'KR';

const ALIASES = Object.freeze({
  UK: 'GB',
  'UNITED KINGDOM': 'GB',
  USA: 'US',
  'UNITED STATES': 'US',
  KOREA: 'KR',
  'SOUTH KOREA': 'KR',
});

export function normalizeCountry(value) {
  const raw = String(value || '').trim().toUpperCase();
  if (!raw) return null;
  const mapped = ALIASES[raw] || raw;
  return /^[A-Z]{2}$/.test(mapped) ? mapped : null;
}

/* 요청에서 나라를 읽는다. 헤더(서버 지오) 우선, 없을 때만(allowBodyCountry) body.country. */
export function countryFromRequest(req, body, { allowBodyCountry = false } = {}) {
  const h = (req && req.headers) || {};
  const fromHeader = normalizeCountry(h['x-vercel-ip-country'] || h['x-country-code'] || h['cf-ipcountry'] || '');
  if (fromHeader) return fromHeader;
  if (allowBodyCountry) return normalizeCountry(body && body.country);
  return null;
}

export function routeFor(country) {
  const c = normalizeCountry(country);
  if (!c) return { country: null, route: 'unknown', provider: null, offers: [] };
  if (c === DOMESTIC_COUNTRY) return { country: c, route: 'domestic', provider: 'aicon', offers: [] };
  const offers = offersForCountry(c);
  if (offers.length > 0) return { country: c, route: 'tremendous', provider: 'tremendous', offers };
  return { country: c, route: 'unsupported', provider: null, offers: [] };
}

/* 이번에 지원하는 나라 목록(문서·응답 안내용) */
export function supportedCountries() {
  const set = new Set(OFFERS.map((o) => o.country));
  return [...set].sort();
}
