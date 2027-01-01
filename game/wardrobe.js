/* 뽀송별 1.4.0 👟 레어 신발·옷 상점 — 신발·모자·망토·가방 12종 (2027-01-02)
   ────────────────────────────────────────────────────────────────────────
   · 등급 기본 / 레어 / 한정, 가격 50P ~ 3,000P. 포인트 싱크(앱 안 디지털 꾸미기 — 현금·실물 없음).
   · 구매는 서버 api/pposong-ad-reward.js spend:true 흐름 재사용(SHOP 표와 같은 가격),
     소유는 bag.wardrobe(및 bag.owned), 착용은 bag.equipped = { shoes, hat, cape, bag } 에 저장합니다.
   · engine.js 의 setWardrobe(equipped) 이 3D 토끼에게 즉시 입혀요(신발·모자·망토·가방).
   · 보유 여부의 최종 기준은 서버(users/{uid}.shopOwned)이고, 이 기기 가방에도 합쳐 둡니다. */
import { spendPoints, popReward, fmtNum } from './ad-reward.js?v=9';
import { getLang } from './i18n.js?v=53';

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
export const WARDROBE = Object.freeze([
  { id: 'wear-daisy-pin', name: '데이지 머리핀', nameEn: 'Daisy hairpin', slot: 'hat', tier: 'basic', price: 50, emoji: '🌼', desc: '머리 옆에 살짝, 하얀 데이지 한 송이', descEn: 'A little white daisy tucked by the ear' },
  { id: 'wear-sprout-sneakers', name: '새싹 스니커즈', nameEn: 'Sprout sneakers', slot: 'shoes', tier: 'basic', price: 100, emoji: '👟', desc: '발끝에 연둣빛 새싹이 퐁', descEn: 'Two tiny green sprouts peeking from your steps' },
  { id: 'wear-clover-pouch', name: '클로버 크로스백', nameEn: 'Clover crossbag', slot: 'bag', tier: 'basic', price: 150, emoji: '🍀', desc: '가슴 앞에 두는 네잎클로버 주머니', descEn: 'A four-leaf clover pouch across your chest' },
  { id: 'wear-moss-cape', name: '이끼 망토', nameEn: 'Moss cape', slot: 'cape', tier: 'basic', price: 250, emoji: '🍃', desc: '이끼처럼 포근한 연두 망토', descEn: 'A soft moss-green cape' },
  { id: 'wear-cloud-runners', name: '구름 러닝화', nameEn: 'Cloud runners', slot: 'shoes', tier: 'rare', price: 600, emoji: '👟', desc: '구름을 밟은 듯 폭신한 흰 러닝화', descEn: 'White runners soft as stepping on clouds' },
  { id: 'wear-mushroom-hat', name: '버섯 포인트 모자', nameEn: 'Mushroom hat', slot: 'hat', tier: 'rare', price: 700, emoji: '🍄', desc: '빨간 갓에 흰 점박이 버섯 모자', descEn: 'A red-capped polka-dot mushroom hat' },
  { id: 'wear-star-backpack', name: '별가루 배낭', nameEn: 'Stardust backpack', slot: 'bag', tier: 'rare', price: 1100, emoji: '⭐', desc: '별가루가 반짝이는 남빛 작은 배낭', descEn: 'A navy satchel sparkling with stardust' },
  { id: 'wear-forest-cape', name: '숲요정 망토', nameEn: 'Forest faerie cape', slot: 'cape', tier: 'rare', price: 1500, emoji: '🌲', desc: '숲의 잎결이 흐르는 초록 망토', descEn: 'A deep-forest green cape with leaf trim' },
  { id: 'wear-moon-crown', name: '달빛 왕관', nameEn: 'Moonlight crown', slot: 'hat', tier: 'limited', price: 1800, emoji: '👑', desc: '은은한 달빛을 두른 한정 왕관', descEn: 'A limited crown brushed with moonlight' },
  { id: 'wear-aurora-cape', name: '오로라 망토', nameEn: 'Aurora cape', slot: 'cape', tier: 'limited', price: 2000, emoji: '🌌', desc: '분홍·연두·보라 빛이 흐르는 한정 망토', descEn: 'A limited cape flowing pink, mint and violet' },
  { id: 'wear-starlight-sneakers', name: '별빛 에디션 스니커즈', nameEn: 'Starlight sneakers', slot: 'shoes', tier: 'limited', price: 2500, emoji: '✨', desc: '걸을 때마다 별빛이 반짝이는 한정 스니커즈', descEn: 'Limited sneakers that twinkle as you walk' },
  { id: 'wear-rainbow-satchel', name: '무지개 별빛 가방', nameEn: 'Rainbow satchel', slot: 'bag', tier: 'limited', price: 3000, emoji: '🌈', desc: '무지개빛이 감도는 한정 가방', descEn: 'A limited satchel shimmering with rainbow light' },
]);

export function findWear(id) { return WARDROBE.find(w => w.id === id) || null; }
export function slotOf(slot) { return WEAR_SLOTS.find(s => s.id === slot) || null; }
export function isWearOwned(bag, id) {
  if (!bag || !id || !findWear(id)) return false;
  return (Array.isArray(bag.wardrobe) && bag.wardrobe.includes(id)) || (Array.isArray(bag.owned) && bag.owned.includes(id));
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
  return {
    equipped,
    list: WARDROBE.map(w => ({ ...w, owned: isWearOwned(bag, w.id), equipped: equipped[w.slot] === w.id })),
    ownedCount: WARDROBE.filter(w => isWearOwned(bag, w.id)).length, total: WARDROBE.length,
  };
}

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

    /* 갈래 필터: 전체 / 신발 / 모자 / 망토 / 가방 */
    const filters = document.createElement('div');
    filters.className = 'tabs wear-filters';
    const defs = [{ id: 'all', label: T('전체', 'All') }, ...WEAR_SLOTS.map(x => ({ id: x.id, label: `${x.emoji} ${lang === 'en' ? x.labelEn : x.label}` }))];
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
    const items = m.list.filter(w => state.filter === 'all' || w.slot === state.filter);
    for (const item of items) {
      const tier = WEAR_TIERS[item.tier];
      const slot = slotOf(item.slot);
      const card = document.createElement('div');
      card.className = `item wear-card tier-${item.tier}` + (item.equipped ? ' equipped' : '') + (item.owned ? ' owned' : '');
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
      titleRow.append(name, badge, slotTag);
      const desc = document.createElement('small');
      desc.textContent = lang === 'en' ? item.descEn : item.desc;
      body.append(titleRow, desc);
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
        price.textContent = `${fmtNum(item.price)}P`;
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
        action.textContent = state.busy === item.id ? T('받는 중…', 'Getting…') : (short ? T(`${fmtNum(item.price - point)}P 부족`, `${fmtNum(item.price - point)}P short`) : T(`✨ ${fmtNum(item.price)}P로 받기`, `✨ Get for ${fmtNum(item.price)}P`));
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
      '신발·옷은 포인트(1P = 1원)로 받는 앱 안 디지털 꾸미기예요. 현금·실물·환급은 없고, 입은 옷은 가방에 저장돼 3D 별의 토끼에게 바로 보여요.',
      'Shoes and outfits are in-app digital cosmetics bought with points (1P = 1 won). No cash, goods or refunds — what you wear is saved in your bag and shown on your bunny on the 3D star right away.'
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
      const r = await spendPoints(u, item.id);
      if (r && r.ok) {
        ownWear(d.bag, item.id);
        /* 받으면 바로 입어 봅니다(같은 슬롯의 다른 옷은 바뀌어요). */
        const cur = equippedOf(d.bag); cur[item.slot] = item.id; d.bag.equipped = cur;
        try { if (typeof d.storeBag === 'function') d.storeBag(); } catch (e) { /* 무시 */ }
        if (typeof d.onWardrobe === 'function') { try { d.onWardrobe(d.bag.equipped); } catch (e) { /* 무시 */ } }
        if (!r.already) {
          popReward(`${item.emoji} ${name} 받았어요!`, T('바로 입었어요', 'Equipped right away'));
          if (typeof d.notify === 'function') d.notify(T(`${item.emoji} ${name}을(를) 받았어요! 토끼가 바로 입었어요.`, `Got ${name}! Your bunny is wearing it now.`));
          try { if (typeof d.fetchProfile === 'function') await d.fetchProfile(); } catch (e) { /* 무시 */ }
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
