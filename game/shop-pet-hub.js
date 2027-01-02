/* 뽀송별 1.4.0 🛍️ 출석 · 펫 · 옷장 — 허브 화면 (2027-01-02)
   ────────────────────────────────────────────────────────────────────────
   · 가방 탭 맨 위 '🛍️ 출석 · 펫 · 옷장' 카드를 누르면 열립니다(하단 탭바는 5개 그대로).
   · 세 갈래를 탭으로 오갑니다: 📅 출석체크(checkin.js) · 🐾 펫 입양(pets.js) · 👟 신발·옷장(wardrobe.js).
   · 정적 모듈만 씁니다 — 새 api 함수 없음(Vercel 12함수 유지). 포인트 적립·차감은 기존
     api/pposong-ad-reward.js(kind:'checkin' · spend:true)를 그대로 씁니다. */
import { mountCheckinPanel } from './checkin.js?v=4';
import { mountPetsPanel } from './pets.js?v=4';
import { mountWardrobePanel } from './wardrobe.js?v=6';
import { getLang } from './i18n.js?v=60';
import { playTap } from './sound.js?v=2';

export const SHOP_HUB_TABS = Object.freeze([
  { id: 'checkin', label: '📅 출석체크', labelEn: '📅 Check-in' },
  { id: 'pets', label: '🐾 펫 입양', labelEn: '🐾 Pets' },
  { id: 'wardrobe', label: '👟 신발·옷장', labelEn: '👟 Wardrobe' },
]);

export function mountShopPetHub(container, deps = {}) {
  if (!container) return null;
  const d = deps || {};
  const lang = d.lang || getLang();
  let tab = SHOP_HUB_TABS.some(t => t.id === d.tab) ? d.tab : 'checkin';
  const wrap = document.createElement('div');
  wrap.className = 'hub-wrap shop-hub';

  function draw() {
    wrap.replaceChildren();
    const tabs = document.createElement('div');
    tabs.className = 'tabs hub-tabs shop-tabs';
    tabs.setAttribute('role', 'tablist');
    SHOP_HUB_TABS.forEach(t => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pill' + (tab === t.id ? ' on' : '');
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', tab === t.id ? 'true' : 'false');
      b.textContent = lang === 'en' ? t.labelEn : t.label;
      b.addEventListener('click', () => {
        playTap();   /* 2.4 사운드 팩: 탭 전환 '톡' */
        tab = t.id;
        if (typeof d.openTab === 'function') d.openTab(tab);
        else draw();
      });
      tabs.append(b);
    });
    wrap.append(tabs);
    const body = document.createElement('div');
    body.className = 'hub-body';
    wrap.append(body);
    const shared = { ...d, lang };
    if (tab === 'checkin') mountCheckinPanel(body, shared);
    else if (tab === 'pets') mountPetsPanel(body, shared);
    else mountWardrobePanel(body, shared);
  }

  container.append(wrap);
  draw();
  return { get tab() { return tab; }, draw };
}
