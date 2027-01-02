/* 뽀송별 1.4.0 → 1.6.2 👟 레어 신발·옷 상점 — 신발·모자·망토·가방 12종 + 기능성 5종 (2027-01-02)
   ────────────────────────────────────────────────────────────────────────
   · 등급 기본 / 레어 / 한정, 가격 50P ~ 3,000P. 포인트 싱크(앱 안 디지털 꾸미기 — 현금·실물 없음).
   · 1.6.2(2027-01-02) 사용자 확정: 레어·한정 기능성 아이템 5종을 더하고 engine.js·main.js 의 실제 기능과 연결합니다.
       wear-cloud-wings     구름 날개   (레어 · 한정, cape) — 둥둥 부유 이동 + 이동 속도 1.6배
       wear-magnet-pack     자석 배낭   (레어,        bag ) — 쓰레기 자동 흡입 반경 2.5배 + 줍깅 바구니 10 → 20개
       wear-lightning-cape  번개 망토   (에픽 · 한정, cape) — 이동 속도 2.0배 + 황금·하늘빛 반짝이 잔상
       wear-starlight-crown 별빛 왕관   (전설 · 한정, hat ) — 머리 위 황금빛 아우라 파티클 + 다른 여행자에게도 보임
       wear-golden-ecobag   황금 에코백 (레어,        bag ) — 줍깅 바구니 2배(20개) + 줍는 순간 황금 반짝 이펙트
     효과 수치는 아이템의 fx 객체 한 곳에 있고, lookEffects(equipped) 가 슬롯별 최댓값을 합쳐 돌려줍니다.
     (슬롯이 하나라 같은 슬롯 아이템은 동시에 착용할 수 없어요 — cape: 구름 날개 / 번개 망토, bag: 자석 배낭 / 황금 에코백)
   · 구매는 서버 api/pposong-ad-reward.js spend:true 흐름 재사용(SHOP 표와 같은 가격),
     소유는 bag.wardrobe(및 bag.owned), 착용은 bag.equipped = { shoes, hat, cape, bag } 에 저장합니다.
   · engine.js 의 setWardrobe(equipped) 이 3D 토끼에게 즉시 입혀요(신발·모자·망토·가방).
   · 보유 여부의 최종 기준은 서버(users/{uid}.shopOwned)이고, 이 기기 가방에도 합쳐 둡니다. */
import { spendPoints, popReward, fmtNum } from './ad-reward.js?v=10';
import { getLang } from './i18n.js?v=60';
/* 2.1(2027-01-02): 기능성 한정 아이템 5종은 기간제(7일) 소모품 — 만료 시각·배지·착용 해제는 items.js(공통 상수 lib/pposong-item-terms.js)가 관리합니다. */
import { ITEM_TERM_DAYS } from '../lib/pposong-item-terms.js?v=1';
import { grantItemTerm, isItemExpired, itemExpiresAt, itemExpiresText, expireItemTerms } from './items.js?v=17';

export const WEAR_SLOTS = Object.freeze([
  { id: 'shoes', label: '신발', labelEn: 'Shoes', emoji: '👟' },
  { id: 'hat', label: '모자', labelEn: 'Hat', emoji: '🧢' },
  { id: 'cape', label: '망토', labelEn: 'Cape', emoji: '🧣' },
  { id: 'bag', label: '가방', labelEn: 'Bag', emoji: '🎒' },
]);
export const WEAR_TIERS = Object.freeze({
  basic: { id: 'basic', label: '기본', labelEn: 'Basic' },
  rare: { id: 'rare', label: '레어', labelEn: 'Rare' },
  limited: { id: 'limited', label: '한정', labelEn: 'Limited' },
});
/* 1.6.2: 기능성 아이템의 세기 구분 — 레어 / 에픽 / 전설(화면 배지 표시용) */
export const WEAR_GRADES = Object.freeze({
  rare: { id: 'rare', label: '레어', labelEn: 'Rare' },
  epic: { id: 'epic', label: '에픽', labelEn: 'Epic' },
  legendary: { id: 'legendary', label: '전설', labelEn: 'Legendary' },
});
/* 줍깅 바구니 한도 — 기본 10개, 자석 배낭·황금 에코백을 메면 20개 */
export const BASKET_BASE = 10;
export const BASKET_DOUBLE = 20;
/* 기능성 5종 id (옷장 '✨ 기능성' 갈래 · 테스트 · 화면 안내가 함께 씁니다) */
export const FUNCTIONAL_IDS = Object.freeze(['wear-cloud-wings', 'wear-magnet-pack', 'wear-lightning-cape', 'wear-starlight-crown', 'wear-golden-ecobag']);
export const WARDROBE = Object.freeze([
  { id: 'wear-daisy-pin', name: '데이지 머리핀', nameEn: 'Daisy hairpin', slot: 'hat', tier: 'basic', price: 50, emoji: '🌼', desc: '머리 옆에 살짝, 하얀 데이지 한 송이', descEn: 'A little white daisy tucked by the ear' },
  { id: 'wear-sprout-sneakers', name: '새싹 스니커즈', nameEn: 'Sprout sneakers', slot: 'shoes', tier: 'basic', price: 100, emoji: '👟', desc: '발끝에 연둣빛 새싹이 퐁', descEn: 'Two tiny green sprouts peeking from your steps' },
  { id: 'wear-clover-pouch', name: '클로버 크로스백', nameEn: 'Clover crossbag', slot: 'bag', tier: 'basic', price: 150, emoji: '🍀', desc: '가슴 앞에 두는 네잎클로버 주머니', descEn: 'A four-leaf clover pouch across your chest' },
  { id: 'wear-moss-cape', name: '이끼 망토', nameEn: 'Moss cape', slot: 'cape', tier: 'basic', price: 250, emoji: '🍃', desc: '이끼처럼 포근한 연두 망토', descEn: 'A soft moss-green cape' },
  { id: 'wear-cloud-runners', name: '구름 러닝화', nameEn: 'Cloud runners', slot: 'shoes', tier: 'rare', price: 600, emoji: '👟', desc: '구름을 밟은 듯 폭신한 흰 러닝화', descEn: 'White runners soft as stepping on clouds' },
  { id: 'wear-mushroom-hat', name: '버섯 포인트 모자', nameEn: 'Mushroom hat', slot: 'hat', tier: 'rare', price: 700, emoji: '🍄', desc: '빨간 갓에 흰 점박이 버섯 모자', descEn: 'A red-capped polka-dot mushroom hat' },
  { id: 'wear-star-backpack', name: '별가루 배낭', nameEn: 'Stardust backpack', slot: 'bag', tier: 'rare', price: 1100, emoji: '⭐', desc: '별가루가 반짝이는 남빛 작은 배낭', descEn: 'A navy satchel sparkling with stardust' },
  { id: 'wear-forest-cape', name: '숲요정 망토', nameEn: 'Forest faerie cape', slot: 'cape', tier: 'rare', price: 1500, emoji: '🌲', desc: '숲의 잎결이 흐르는 초록 망토', descEn: 'A deep-forest green cape with leaf trim' },
  { id: 'wear-moon-crown', name: '달빛 왕관', nameEn: 'Moonlight crown', slot: 'hat', tier: 'limited', limited: true, price: 1800, emoji: '👑', desc: '은은한 달빛을 두른 한정 왕관', descEn: 'A limited crown brushed with moonlight' },
  { id: 'wear-aurora-cape', name: '오로라 망토', nameEn: 'Aurora cape', slot: 'cape', tier: 'limited', limited: true, price: 2000, emoji: '🌌', desc: '분홍·연두·보라 빛이 흐르는 한정 망토', descEn: 'A limited cape flowing pink, mint and violet' },
  { id: 'wear-starlight-sneakers', name: '별빛 에디션 스니커즈', nameEn: 'Starlight sneakers', slot: 'shoes', tier: 'limited', limited: true, price: 2500, emoji: '✨', desc: '걸을 때마다 별빛이 반짝이는 한정 스니커즈', descEn: 'Limited sneakers that twinkle as you walk' },
  { id: 'wear-rainbow-satchel', name: '무지개 별빛 가방', nameEn: 'Rainbow satchel', slot: 'bag', tier: 'limited', limited: true, price: 3000, emoji: '🌈', desc: '무지개빛이 감도는 한정 가방', descEn: 'A limited satchel shimmering with rainbow light' },
  /* ── 1.6.2(2027-01-02) 레어·한정 기능성 5종 — 입는 순간 3D 모습과 실제 놀이 효과가 함께 바뀝니다 ── */
  { id: 'wear-magnet-pack', name: '자석 배낭', nameEn: 'Magnet backpack', slot: 'bag', tier: 'rare', grade: 'rare', price: 900, emoji: '🧲', fx: { magnet: 2.5, basket: BASKET_DOUBLE }, fxLabel: '🧲 기능성',
    desc: '은회색 자석이 달린 배낭 — 가까이 있는 쓰레기가 스르륵 끌려와요', descEn: 'A silver-magnet backpack — nearby litter slides right to you',
    fxKo: '쓰레기 자동 흡입 반경 2.5배 · 줍깅 바구니 10 → 20개', fxEn: 'Trash magnet radius ×2.5 · plogging basket 10 → 20' },
  { id: 'wear-golden-ecobag', name: '황금 에코백', nameEn: 'Golden eco bag', slot: 'bag', tier: 'rare', grade: 'rare', price: 1200, emoji: '👜', fx: { basket: BASKET_DOUBLE, pickFx: 'gold' }, fxLabel: '🟡 기능성',
    desc: '금실로 짠 넉넉한 에코백 — 담을수록 반짝여요', descEn: 'A roomy gold-woven eco bag that sparkles as it fills',
    fxKo: '줍깅 바구니 2배(20개) · 줍는 순간 황금 반짝 이펙트', fxEn: 'Plogging basket doubled (20) · golden sparkle when you pick up trash' },
  { id: 'wear-cloud-wings', name: '구름 날개', nameEn: 'Cloud wings', slot: 'cape', tier: 'rare', grade: 'rare', limited: true, price: 1600, emoji: '🪶', fx: { speed: 1.6, fly: true }, fxLabel: '🪶 기능성',
    desc: '솜구름처럼 폭신한 날개 — 바닥을 살짝 떠서 둥둥 날아가요', descEn: 'Cloud-soft wings — float just above the ground as you glide',
    fxKo: '둥둥 날아다니듯 부유 이동 · 이동 속도 1.6배', fxEn: 'Hovering glide · movement speed ×1.6' },
  { id: 'wear-lightning-cape', name: '번개 망토', nameEn: 'Lightning cape', slot: 'cape', tier: 'limited', grade: 'epic', limited: true, price: 2200, emoji: '⚡', fx: { speed: 2.0, trail: 'lightning' }, fxLabel: '⚡ 기능성',
    desc: '금빛 번개가 흐르는 남보라 망토 — 달릴수록 반짝이가 따라와요', descEn: 'A deep-indigo cape veined with gold lightning that leaves a sparkle trail',
    fxKo: '이동 속도 2.0배 · 황금·하늘빛 반짝이 잔상', fxEn: 'Movement speed ×2.0 · golden and sky-blue sparkle trail' },
  { id: 'wear-starlight-crown', name: '별빛 왕관', nameEn: 'Starlight crown', slot: 'hat', tier: 'limited', grade: 'legendary', limited: true, price: 2800, emoji: '🌟', fx: { aura: 'starlight' }, fxLabel: '🌟 기능성',
    desc: '황금빛 다섯 봉우리와 루비·사파이어·진주가 빛나는 전설의 왕관', descEn: 'A legendary five-peaked gold crown with ruby, sapphire and pearl',
    fxKo: '머리 위 황금빛 아우라 파티클 · 다른 여행자에게도 그대로 보여요', fxEn: 'Golden aura particles above your head · visible to other travelers too' },
]);

export function findWear(id) { return WARDROBE.find(w => w.id === id) || null; }
/* 착용한 옷의 실제 기능 효과 — engine.js(이동·자석·바구니·잔상·아우라·줍기 이펙트)와 main.js(바구니 20개)가 함께 씁니다.
   슬롯이 하나라 같은 슬롯 아이템 중 하나만 들어 있고, 각 효과는 가장 센 값(max)을 씁니다. */
export function lookEffects(equipped) {
  const e = equipped && typeof equipped === 'object' ? equipped : {};
  const out = { speedMul: 1, fly: false, magnetMul: 1, basket: BASKET_BASE, trail: '', aura: '', pickFx: '', hasFx: false };
  for (const slot of WEAR_SLOTS) {
    const item = findWear(typeof e[slot.id] === 'string' ? e[slot.id] : '');
    if (!item || !item.fx) continue;
    const fx = item.fx;
    if (typeof fx.speed === 'number' && fx.speed > out.speedMul) out.speedMul = fx.speed;
    if (fx.fly) out.fly = true;
    if (typeof fx.magnet === 'number') out.magnetMul = Math.max(out.magnetMul, fx.magnet);
    if (typeof fx.basket === 'number') out.basket = Math.max(out.basket, fx.basket);
    if (fx.trail) out.trail = fx.trail;
    if (fx.aura) out.aura = fx.aura;
    if (fx.pickFx) out.pickFx = fx.pickFx;
  }
  out.hasFx = out.speedMul > 1 || out.fly || out.magnetMul > 1 || out.basket > BASKET_BASE || !!out.trail || !!out.aura || !!out.pickFx;
  return out;
}
export function slotOf(slot) { return WEAR_SLOTS.find(s => s.id === slot) || null; }
export function isWearOwned(bag, id) {
  if (!bag || !id || !findWear(id)) return false;
  const owned = (Array.isArray(bag.wardrobe) && bag.wardrobe.includes(id)) || (Array.isArray(bag.owned) && bag.owned.includes(id));
  if (!owned) return false;
  /* 2.1: 기능성 아이템은 기간이 끝나면 착용·효과가 꺼지고 다시 받아야 합니다. */
  return !isItemExpired(bag, id);
}
export function emptyEquipped() { return { shoes: '', hat: '', cape: '', bag: '' }; }
/* 저장된 착용값을 정리 — 보유한 아이템만 남기고, 슬롯이 맞지 않으면 비웁니다. */
export function equippedOf(bag) {
  const out = emptyEquipped();
  const e = bag && bag.equipped && typeof bag.equipped === 'object' ? bag.equipped : {};
  for (const s of WEAR_SLOTS) {
    const id = typeof e[s.id] === 'string' ? e[s.id] : '';
    const item = findWear(id);
    if (item && item.slot === s.id && isWearOwned(bag, id)) out[s.id] = id;
  }
  return out;
}
/* 구매 표시(로컬) — 이미 있으면 false */
export function ownWear(bag, id) {
  const item = findWear(id);
  if (!bag || !item) return false;
  if (!Array.isArray(bag.wardrobe)) bag.wardrobe = [];
  if (!Array.isArray(bag.owned)) bag.owned = [];
  let added = false;
  if (!bag.wardrobe.includes(id)) { bag.wardrobe.push(id); added = true; }
  if (!bag.owned.includes(id)) bag.owned.push(id);
  /* 2.1: 기능성 아이템을 처음 받으면 지금부터 기본 기간(7일)을 줍니다. */
  if (item.fx && !(itemExpiresAt(bag, id) > 0)) grantItemTerm(bag, id);
  return added;
}
/* 착용 ↔ 해제 토글 — 같은 슬롯에 이미 다른 아이템이 있으면 바꿔 입습니다. */
export function equipWear(bag, id) {
  if (!bag) return emptyEquipped();
  const item = findWear(id);
  const cur = equippedOf(bag);
  if (!item || !isWearOwned(bag, id)) { bag.equipped = cur; return cur; }
  cur[item.slot] = cur[item.slot] === id ? '' : id;
  bag.equipped = cur;
  return cur;
}
export function wearModel(bag) {
  const equipped = equippedOf(bag);
  const now = Date.now();
  const list = WARDROBE.map(w => {
    const owned = isWearOwned(bag, w.id);
    const everOwned = (Array.isArray(bag && bag.wardrobe) && bag.wardrobe.includes(w.id)) || (Array.isArray(bag && bag.owned) && bag.owned.includes(w.id));
    const term = !!w.fx;
    const expiresAt = term ? itemExpiresAt(bag, w.id) : 0;
    return {
      ...w, owned, equipped: equipped[w.slot] === w.id,
      expired: term && !owned && everOwned,
      expiresAt, termText: term ? itemExpiresText(expiresAt, now) : '',
    };
  });
  return {
    equipped, list,
    ownedCount: WARDROBE.filter(w => isWearOwned(bag, w.id)).length, total: WARDROBE.length,
  };
}

function scrollHostOf(node){let n=node;while(n&&n!==document.body&&n!==document.documentElement){let cs=null;try{cs=typeof getComputedStyle==='function'?getComputedStyle(n):null}catch(e){}const oy=cs&&cs.overflowY;if((oy==='auto'||oy==='scroll'||oy==='overlay')&&n.scrollHeight>n.clientHeight+1)return n;n=n.parentElement}return node&&node.parentElement?node.parentElement:null}
/* 1.7.1(#88155): 구매·착용·교환 버튼으로 다시 그려도 스크롤이 맨 위로 튀지 않게 위치를 지킵니다. */
function withScrollKeep(node,fn){const sp=scrollHostOf(node);const top=sp?sp.scrollTop:0;fn();if(sp&&top)sp.scrollTop=top;}
export function mountWardrobePanel(container, deps = {}) {
  if (!container) return null;
  const d = deps || {};
  const lang = d.lang || getLang();
  const T = (ko, en) => (lang === 'en' ? en : ko);
  const state = { busy: '', filter: 'all', message: '' };
  const wrap = document.createElement('div');
  wrap.className = 'wear-wrap';

  function render() {
    if (!container.isConnected) return;
    /* 2.1: 옷장을 열 때 기간이 끝난 기능성 아이템은 착용을 풀고(효과 끔) 다시 받기 상태로 보여 줍니다. */
    const ex = d.bag ? expireItemTerms(d.bag) : { changed: false };
    if (ex.changed) {
      try { if (typeof d.storeBag === 'function') d.storeBag(); } catch (e) { /* 무시 */ }
      try { if (typeof d.onWardrobe === 'function') d.onWardrobe(d.bag.equipped || {}); } catch (e) { /* 무시 */ }
    }
    withScrollKeep(container, renderBody);
  }

  function renderBody() {
    if (!container.isConnected) return;
    wrap.replaceChildren();
    const m = wearModel(d.bag);
    const s = d.getSession ? (d.getSession() || {}) : {};
    const hasUser = !!s.user;
    const point = Number(s.profile && s.profile.point) || 0;

    const head = document.createElement('div');
    head.className = 'wear-head';
    const hStrong = document.createElement('strong');
    hStrong.textContent = T(`👟 신발·옷장 (${m.ownedCount}/${m.total})`, `👟 Shoes & wardrobe (${m.ownedCount}/${m.total})`);
    const hSmall = document.createElement('small');
    hSmall.textContent = hasUser ? T(`내 포인트 ${fmtNum(point)}P · 입는 즉시 3D 토끼에게 반영돼요`, `My points ${fmtNum(point)}P · Equipped items show on your bunny right away`) : T('잠시 뒤 포인트가 함께 보여요', 'Your points will appear in a moment');
    head.append(hStrong, hSmall);
    wrap.append(head);

    /* 지금 착용 중인 옷 */
    const now = document.createElement('div');
    now.className = 'wear-now';
    for (const s2 of WEAR_SLOTS) {
      const id = m.equipped[s2.id];
      const item = id ? findWear(id) : null;
      const chip = document.createElement('span');
      chip.className = 'wear-now-chip' + (item ? ' on' : '');
      chip.textContent = item ? `${item.emoji} ${lang === 'en' ? item.nameEn : item.name}` : `${s2.emoji} —`;
      now.append(chip);
    }
    wrap.append(now);

    /* 갈래 필터: 전체 / ✨ 기능성 / 신발 / 모자 / 망토 / 가방 */
    const filters = document.createElement('div');
    filters.className = 'tabs wear-filters';
    const fnCount = m.list.filter(w => w.fx).length;
    const defs = [{ id: 'all', label: T('전체', 'All') }, { id: 'fx', label: T(`✨ 기능성 ${fnCount}`, `✨ Special ${fnCount}`) }, ...WEAR_SLOTS.map(x => ({ id: x.id, label: `${x.emoji} ${lang === 'en' ? x.labelEn : x.label}` }))];
    for (const f of defs) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pill' + (state.filter === f.id ? ' on' : '');
      b.setAttribute('aria-pressed', state.filter === f.id ? 'true' : 'false');
      b.textContent = f.label;
      b.addEventListener('click', () => { state.filter = f.id; render(); });
      filters.append(b);
    }
    wrap.append(filters);

    const list = document.createElement('div');
    list.className = 'wear-list';
    const items = m.list.filter(w => state.filter === 'all' || (state.filter === 'fx' ? !!w.fx : w.slot === state.filter));
    for (const item of items) {
      const tier = WEAR_TIERS[item.tier];
      const grade = item.grade ? WEAR_GRADES[item.grade] : null;
      const slot = slotOf(item.slot);
      const card = document.createElement('div');
      card.className = `item wear-card tier-${item.tier}` + (item.fx ? ' wear-functional' : '') + (item.equipped ? ' equipped' : '') + (item.owned ? ' owned' : '');
      card.dataset.wearId = item.id;
      const art = document.createElement('div');
      art.className = 'wear-art';
      art.textContent = item.emoji;
      const body = document.createElement('div');
      body.className = 'wear-body';
      const titleRow = document.createElement('div');
      titleRow.className = 'wear-title-row';
      const name = document.createElement('strong');
      name.textContent = lang === 'en' ? item.nameEn : item.name;
      const badge = document.createElement('span');
      badge.className = `wear-tier tier-${item.tier}`;
      badge.textContent = lang === 'en' ? tier.labelEn : tier.label;
      const slotTag = document.createElement('span');
      slotTag.className = 'wear-slot-tag';
      slotTag.textContent = `${slot ? slot.emoji : ''} ${slot ? (lang === 'en' ? slot.labelEn : slot.label) : ''}`;
      titleRow.append(name, badge);
      /* 1.6.2: 기능성 등급(에픽·전설)과 한정 배지 — 레어·한정 기능성 5종이 한눈에 보이게 */
      if (grade && item.grade !== item.tier) {
        const gb = document.createElement('span');
        gb.className = `wear-tier wear-grade grade-${item.grade}`;
        gb.textContent = lang === 'en' ? grade.labelEn : grade.label;
        titleRow.append(gb);
      }
      if (item.limited && item.tier !== 'limited') {
        const lb = document.createElement('span');
        lb.className = 'wear-tier wear-limited';
        lb.textContent = T('한정', 'Limited');
        titleRow.append(lb);
      }
      titleRow.append(slotTag);
      const desc = document.createElement('small');
      desc.textContent = lang === 'en' ? item.descEn : item.desc;
      body.append(titleRow, desc);
      if (item.fx) {
        const fxl = document.createElement('small');
        fxl.className = 'wear-fx';
        fxl.textContent = `✦ ${lang === 'en' ? item.fxEn : item.fxKo}`;
        body.append(fxl);
      }
      /* 2.1: 기간제(기능성 7일) — 남은 기간 D-7 / N시간 남음 / 기간 만료 배지 */
      if (item.fx) {
        const termText = item.expired ? T('⏳ 기간 만료', '⏳ Expired') : (item.termText ? `⏳ ${item.termText}` : T(`⏳ ${ITEM_TERM_DAYS.functional}일 이용`, `⏳ ${ITEM_TERM_DAYS.functional} days`));
        if (termText) {
          const tb = document.createElement('span');
          const soon = !item.expired && (item.termText.includes('시간') || item.termText.includes('h left'));
          tb.className = 'wear-term' + (item.expired ? ' expired' : (soon ? ' soon' : ''));
          tb.textContent = termText;
          body.append(tb);
        }
      }
      if (item.owned && item.equipped) {
        const on = document.createElement('span');
        on.className = 'wear-badge on';
        on.textContent = T('✅ 착용 중', '✅ Equipped');
        body.append(on);
      } else if (item.owned) {
        const ownedTag = document.createElement('span');
        ownedTag.className = 'wear-badge';
        ownedTag.textContent = T('🏠 보유 중', '🏠 Owned');
        body.append(ownedTag);
      } else {
        const price = document.createElement('span');
        price.className = 'wear-price';
        price.textContent = item.expired ? T(`🔄 ${fmtNum(item.price)}P로 다시 받기 · ${ITEM_TERM_DAYS.functional}일 새로`, `🔄 Get again for ${fmtNum(item.price)}P · fresh ${ITEM_TERM_DAYS.functional} days`) : `${fmtNum(item.price)}P`;
        body.append(price);
      }
      let action;
      if (item.owned) {
        action = document.createElement('button');
        action.type = 'button';
        action.className = item.equipped ? 'pill wear-btn' : 'primary wear-btn';
        action.textContent = item.equipped ? T('벗기', 'Take off') : T('입기', 'Wear');
        action.addEventListener('click', () => toggleEquip(item));
      } else {
        action = document.createElement('button');
        action.type = 'button';
        action.className = 'primary wear-btn';
        const short = hasUser && point < item.price;
        const priceLabel = item.expired ? T(`🔄 ${fmtNum(item.price)}P로 다시 받기`, `🔄 Get again for ${fmtNum(item.price)}P`) : T(`✨ ${fmtNum(item.price)}P로 받기`, `✨ Get for ${fmtNum(item.price)}P`);
        action.textContent = state.busy === item.id ? T('받는 중…', 'Getting…') : (short ? T(`${fmtNum(item.price - point)}P 부족`, `${fmtNum(item.price - point)}P short`) : priceLabel);
        action.disabled = state.busy === item.id || short;
        action.addEventListener('click', () => buy(item));
      }
      card.append(art, body, action);
      list.append(card);
    }
    wrap.append(list);
    if (state.message) {
      const msg = document.createElement('p');
      msg.className = 'wear-msg status';
      msg.textContent = state.message;
      wrap.append(msg);
    }
    const note = document.createElement('p');
    note.className = 'note';
    note.textContent = T(
      `신발·옷은 포인트(1P = 1원)로 받는 앱 안 디지털 꾸미기예요. 현금·실물·환급은 없고, 입은 옷은 가방에 저장돼 3D 별의 토끼에게 바로 보여요. ✨ 기능성 아이템은 입는 순간 이동 속도·자석 반경·바구니 한도가 실제로 바뀌고, 받은 때부터 ${ITEM_TERM_DAYS.functional}일 동안 쓸 수 있어요 — 기간이 끝나면 착용이 풀리고 포인트로 다시 받으면 새로 시작돼요.`,
      `Shoes and outfits are in-app digital cosmetics bought with points (1P = 1 won). No cash, goods or refunds — what you wear is saved in your bag and shown on your bunny right away. Special items really change your speed, magnet radius and basket size while worn, and last ${ITEM_TERM_DAYS.functional} days from purchase — when the term ends they come off, and getting one again starts a fresh term.`
    );
    wrap.append(note);
  }

  async function ensureUser() {
    let s = d.getSession ? (d.getSession() || {}) : {};
    if (s.user) return s.user;
    try { if (typeof d.ensureGuestSession === 'function') await d.ensureGuestSession(); } catch (e) { /* 무시 */ }
    s = d.getSession ? (d.getSession() || {}) : {};
    return s.user || null;
  }

  async function buy(item) {
    if (state.busy) return;
    const name = lang === 'en' ? item.nameEn : item.name;
    const u = await ensureUser();
    if (!u) {
      state.message = T('지금은 기록을 준비하지 못했어요. 잠시 뒤 다시 시도해 주세요.', 'Could not prepare your record right now. Please try again shortly.');
      render();
      return;
    }
    state.busy = item.id; state.message = ''; render();
    try {
      const wasExpired = isItemExpired(d.bag, item.id);
      const r = await spendPoints(u, item.id);
      if (r && r.ok) {
        ownWear(d.bag, item.id);
        /* 2.1: 서버가 준 새 만료 시각(재구매·기존 보유자 첫 기간)을 그대로 저장합니다. */
        if (r.expiresAt) grantItemTerm(d.bag, item.id, Date.now(), r.expiresAt);
        /* 받으면 바로 입어 봅니다(같은 슬롯의 다른 옷은 바뀌어요). */
        const cur = equippedOf(d.bag); if (cur[item.slot] === item.id || !isItemExpired(d.bag, item.id)) cur[item.slot] = item.id; d.bag.equipped = cur;
        try { if (typeof d.storeBag === 'function') d.storeBag(); } catch (e) { /* 무시 */ }
        if (typeof d.onWardrobe === 'function') { try { d.onWardrobe(d.bag.equipped); } catch (e) { /* 무시 */ } }
        if (!r.already) {
          popReward(`${item.emoji} ${name} 받았어요!`, T('바로 입었어요', 'Equipped right away'));
          if (typeof d.notify === 'function') d.notify(T(`${item.emoji} ${name}을(를) 받았어요! 토끼가 바로 입었어요.`, `Got ${name}! Your bunny is wearing it now.`));
          try { if (typeof d.fetchProfile === 'function') await d.fetchProfile(); } catch (e) { /* 무시 */ }
        } else if (wasExpired && r.expiresAt) {
          popReward(`${item.emoji} ${name} 기간이 새로 시작됐어요!`, T(`다시 ${ITEM_TERM_DAYS.functional}일`, `Fresh ${ITEM_TERM_DAYS.functional} days`));
          if (typeof d.notify === 'function') d.notify(T(`${item.emoji} ${name}을(를) 다시 입었어요! 오늘부터 ${ITEM_TERM_DAYS.functional}일 동안 쓸 수 있어요.`, `${name} is on again — good for ${ITEM_TERM_DAYS.functional} more days.`));
        } else if (typeof d.notify === 'function') {
          d.notify(T('이미 가진 옷이에요. 바로 입었어요.', 'You already own this — equipped it.'));
        }
      }
    } catch (e) {
      state.message = (e && e.message) || T('받지 못했어요. 잠시 뒤 다시 시도해 주세요.', 'Could not get it. Please try again shortly.');
      if (typeof d.notify === 'function') d.notify(state.message);
    }
    state.busy = ''; render();
  }

  function toggleEquip(item) {
    if (state.busy) return;
    const next = equipWear(d.bag, item.id);
    try { if (typeof d.storeBag === 'function') d.storeBag(); } catch (e) { /* 무시 */ }
    if (typeof d.onWardrobe === 'function') { try { d.onWardrobe(next); } catch (e) { /* 무시 */ } }
    const name = lang === 'en' ? item.nameEn : item.name;
    const wearing = next[item.slot] === item.id;
    if (typeof d.notify === 'function') d.notify(wearing ? T(`${item.emoji} ${name} 착용! 토끼에게 바로 보여요.`, `${name} on — your bunny wears it now.`) : T(`${name}을(를) 벗었어요.`, `Took off ${name}.`));
    render();
  }

  render();
  container.append(wrap);
  return { state, render, buy, toggleEquip };
}
