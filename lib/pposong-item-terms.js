/* 뽀송별 2.1(2027-01-02) — 기간제 소모품(내구도) 기본 기간.
   서버(api/pposong-ad-reward.js)와 앱(game/items.js · wardrobe.js · cozy-house.js · main.js)이
   이 파일 하나만 읽습니다. 숫자를 바꾸면 앱과 서버가 함께 바뀝니다. */
export const TERM_DAY_MS = 24 * 60 * 60 * 1000;
export const ITEM_TERMS = Object.freeze({
  /* 기능성 한정 아이템 5종 — 자석 배낭 · 황금 에코백 · 구름 날개 · 번개 망토 · 별빛 왕관 */
  functional: Object.freeze({ id: 'functional', days: 7, ms: 7 * TERM_DAY_MS }),
  /* 별 상점에서 쓰레기로 바꾸는 가구 — 14일 */
  shopFurniture: Object.freeze({ id: 'shopFurniture', days: 14, ms: 14 * TERM_DAY_MS }),
  /* 내 집 > 꾸미기에서 재료로 만드는 가구 — 30일 */
  craftedFurniture: Object.freeze({ id: 'craftedFurniture', days: 30, ms: 30 * TERM_DAY_MS }),
});
export const ITEM_TERM_DAYS = Object.freeze({ functional: 7, shopFurniture: 14, craftedFurniture: 30 });
export const FUNCTIONAL_WEAR_IDS = Object.freeze([
  'wear-cloud-wings', 'wear-magnet-pack', 'wear-lightning-cape', 'wear-starlight-crown', 'wear-golden-ecobag',
]);
export function termMsOf(kind) { const t = ITEM_TERMS[kind]; return t ? t.ms : 0; }
export function termDaysOf(kind) { const t = ITEM_TERMS[kind]; return t ? t.days : 0; }
export function isFunctionalWear(id) { return FUNCTIONAL_WEAR_IDS.includes(id); }
