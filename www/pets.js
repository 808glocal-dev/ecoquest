/* 뽀송별 1.4.0 🐾 토끼의 미니 펫 입양 상점 (2027-01-02)
   ────────────────────────────────────────────────────────────────────────
   · 미니 펫 6종 — 포인트로 입양(서버 api/pposong-ad-reward.js spend:true 흐름 재사용 · SHOP 표와 같은 가격).
     현금·실물 없음, 앱 안 디지털 친구예요.
   · 입양하면 bag.pets 에 남고, '함께 다니기'로 고른 펫은 bag.equippedPet 에 남습니다.
     engine.js 의 setPet(id) 이 3D 행성에서 토끼 옆을 쫄랑쫄랑 따라다니게 그리고, 내 별 카드에도 함께 보여요.
   · 보유 여부의 최종 기준은 서버(users/{uid}.shopOwned)이고, 이 기기 가방(bag.pets·bag.owned)에도 합쳐 둡니다. */
import { spendPoints, popReward, fmtNum } from './ad-reward.js?v=10';
import { getLang } from './i18n.js?v=59';

export const PETS = Object.freeze([
  { id: 'pet-cloud-baby', name: '아기 구름이', nameEn: 'Little Cloud', emoji: '☁️', price: 150, color: '#cfe3f2', desc: '폭신한 구름 조각이 토끼 곁을 졸졸 따라와요', descEn: 'A fluffy bit of cloud trails right beside your bunny' },
  { id: 'pet-moss-cat', name: '이끼 고양이', nameEn: 'Moss Cat', emoji: '🐱', price: 300, color: '#9cc79a', desc: '이끼처럼 폭신한 발소리의 초록 고양이', descEn: 'A soft-footed green cat like a patch of moss' },
  { id: 'pet-pine-squirrel', name: '솔방울 다람쥐', nameEn: 'Pine Squirrel', emoji: '🐿️', price: 500, color: '#c8975f', desc: '솔방울을 꼭 안고 다니는 부지런한 친구', descEn: 'A busy little friend hugging a pine cone' },
  { id: 'pet-starlight-pup', name: '별빛 강아지', nameEn: 'Starlight Pup', emoji: '🐶', price: 800, color: '#f2e2b8', desc: '별가루가 묻은 꼬리를 살랑살랑 흔들어요', descEn: 'Wags a tail dusted with starlight' },
  { id: 'pet-moon-whale', name: '달빛 아기 고래', nameEn: 'Moon Whale', emoji: '🐳', price: 1400, color: '#a5bfe8', desc: '공중을 유영하듯 천천히 따라오는 아기 고래', descEn: 'A baby whale drifting softly behind you' },
  { id: 'pet-rainbow-fox', name: '무지개 여우', nameEn: 'Rainbow Fox', emoji: '🦊', price: 2000, color: '#f0a35e', desc: '꼬리 끝에 무지개빛이 번지는 한정 미니 펫', descEn: 'A limited mini pet with a rainbow-tipped tail' },
]);

export function findPet(id) { return PETS.find(p => p.id === id) || null; }
export function isPetOwned(bag, id) {
  if (!bag || !id) return false;
  return (Array.isArray(bag.pets) && bag.pets.includes(id)) || (Array.isArray(bag.owned) && bag.owned.includes(id));
}
export function equippedPetOf(bag) {
  const id = bag && typeof bag.equippedPet === 'string' ? bag.equippedPet : '';
  return id && isPetOwned(bag, id) ? id : '';
}
/* 입양 표시(로컬) — 이미 있으면 false */
export function adoptPet(bag, id) {
  if (!bag || !findPet(id)) return false;
  if (!Array.isArray(bag.pets)) bag.pets = [];
  if (!Array.isArray(bag.owned)) bag.owned = [];
  let added = false;
  if (!bag.pets.includes(id)) { bag.pets.push(id); added = true; }
  if (!bag.owned.includes(id)) bag.owned.push(id);
  return added;
}
/* 함께 다니기 ↔ 잠시 쉬기 토글 — 고른 펫 id(또는 '')를 돌려줍니다 */
export function equipPet(bag, id) {
  if (!bag) return '';
  if (!id || !isPetOwned(bag, id)) { bag.equippedPet = ''; return ''; }
  bag.equippedPet = bag.equippedPet === id ? '' : id;
  return bag.equippedPet;
}
export function petModel(bag) {
  const equipped = equippedPetOf(bag);
  return {
    equipped,
    list: PETS.map(p => ({ ...p, owned: isPetOwned(bag, p.id), equipped: equipped === p.id })),
    ownedCount: PETS.filter(p => isPetOwned(bag, p.id)).length, total: PETS.length,
  };
}

function scrollHostOf(node){let n=node;while(n&&n!==document.body&&n!==document.documentElement){let cs=null;try{cs=typeof getComputedStyle==='function'?getComputedStyle(n):null}catch(e){}const oy=cs&&cs.overflowY;if((oy==='auto'||oy==='scroll'||oy==='overlay')&&n.scrollHeight>n.clientHeight+1)return n;n=n.parentElement}return node&&node.parentElement?node.parentElement:null}
/* 1.7.1(#88155): 구매·착용·교환 버튼으로 다시 그려도 스크롤이 맨 위로 튀지 않게 위치를 지킵니다. */
function withScrollKeep(node,fn){const sp=scrollHostOf(node);const top=sp?sp.scrollTop:0;fn();if(sp&&top)sp.scrollTop=top;}
export function mountPetsPanel(container, deps = {}) {
  if (!container) return null;
  const d = deps || {};
  const lang = d.lang || getLang();
  const T = (ko, en) => (lang === 'en' ? en : ko);
  const state = { busy: '', message: '' };
  const wrap = document.createElement('div');
  wrap.className = 'pets-wrap';

  function render() {
    if (!container.isConnected) return;
    withScrollKeep(container, renderBody);
  }

  function renderBody() {
    if (!container.isConnected) return;
    wrap.replaceChildren();
    const m = petModel(d.bag);
    const s = d.getSession ? (d.getSession() || {}) : {};
    const hasUser = !!s.user;
    const point = Number(s.profile && s.profile.point) || 0;
    const head = document.createElement('div');
    head.className = 'pets-head';
    const hStrong = document.createElement('strong');
    hStrong.textContent = T(`🐾 미니 펫 입양 (${m.ownedCount}/${m.total})`, `🐾 Mini pet adoption (${m.ownedCount}/${m.total})`);
    const hSmall = document.createElement('small');
    hSmall.textContent = hasUser ? T(`내 포인트 ${fmtNum(point)}P · 입양한 펫은 토끼 곁을 따라다녀요`, `My points ${fmtNum(point)}P · adopted pets follow your bunny`) : T('잠시 뒤 포인트가 함께 보여요', 'Your points will appear in a moment');
    head.append(hStrong, hSmall);
    wrap.append(head);

    const list = document.createElement('div');
    list.className = 'pets-list';
    for (const pet of m.list) {
      const card = document.createElement('div');
      card.className = 'item pet-card' + (pet.equipped ? ' equipped' : '') + (pet.owned ? ' owned' : '');
      const art = document.createElement('div');
      art.className = 'pet-art';
      art.style.setProperty('--pc', pet.color);
      art.textContent = pet.emoji;
      const body = document.createElement('div');
      body.className = 'pet-body';
      const name = document.createElement('strong');
      name.textContent = `${lang === 'en' ? pet.nameEn : pet.name}`;
      const desc = document.createElement('small');
      desc.textContent = lang === 'en' ? pet.descEn : pet.desc;
      body.append(name, desc);
      let action = null;
      if (pet.owned) {
        const badge = document.createElement('span');
        badge.className = 'pet-badge' + (pet.equipped ? ' on' : '');
        badge.textContent = pet.equipped ? T('🐾 함께 다니는 중', '🐾 Walking with you') : T('🏠 보관 중', '🏠 Resting');
        body.append(badge);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = pet.equipped ? 'pill pet-btn' : 'primary pet-btn';
        btn.textContent = pet.equipped ? T('💤 잠시 쉬기', '💤 Rest a while') : T('🐾 함께 다니기', '🐾 Walk with me');
        btn.addEventListener('click', () => toggleEquip(pet));
        action = btn;
      } else {
        const price = document.createElement('span');
        price.className = 'pet-price';
        price.textContent = `${fmtNum(pet.price)}P`;
        body.append(price);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'primary pet-btn';
        const short = hasUser && point < pet.price;
        btn.textContent = state.busy === pet.id ? T('입양하는 중…', 'Adopting…') : (short ? T(`${fmtNum(pet.price - point)}P 부족`, `${fmtNum(pet.price - point)}P short`) : T(`✨ ${fmtNum(pet.price)}P 입양`, `✨ Adopt ${fmtNum(pet.price)}P`));
        btn.disabled = state.busy === pet.id || short;
        btn.addEventListener('click', () => adopt(pet));
        action = btn;
      }
      card.append(art, body, action);
      list.append(card);
    }
    wrap.append(list);
    if (state.message) {
      const msg = document.createElement('p');
      msg.className = 'pets-msg status';
      msg.textContent = state.message;
      wrap.append(msg);
    }
    const note = document.createElement('p');
    note.className = 'note';
    note.textContent = T(
      '미니 펫은 포인트(1P = 1원)로 입양하는 앱 안 디지털 친구예요. 현금·실물·환급은 없고, 입양한 펫은 가방에 저장돼 3D 별에서 토끼를 따라다녀요.',
      'Mini pets are in-app digital friends adopted with points (1P = 1 won). No cash, goods or refunds — adopted pets are saved in your bag and follow your bunny on the 3D star.'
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

  async function adopt(pet) {
    if (state.busy) return;
    const name = lang === 'en' ? pet.nameEn : pet.name;
    const u = await ensureUser();
    if (!u) {
      state.message = T('지금은 기록을 준비하지 못했어요. 잠시 뒤 다시 시도해 주세요.', 'Could not prepare your record right now. Please try again shortly.');
      render();
      return;
    }
    state.busy = pet.id; state.message = ''; render();
    try {
      const r = await spendPoints(u, pet.id);
      if (r && r.ok) {
        const first = adoptPet(d.bag, pet.id);
        d.bag.equippedPet = pet.id;   /* 입양하면 바로 함께 다님 */
        try { if (typeof d.storeBag === 'function') d.storeBag(); } catch (e) { /* 무시 */ }
        if (typeof d.onEquip === 'function') { try { d.onEquip(d.bag.equippedPet); } catch (e) { /* 무시 */ } }
        if (!r.already) {
          popReward(`${pet.emoji} ${name} 입양!`, T('이제 토끼 곁을 따라다녀요', 'Now follows your bunny'));
          if (typeof d.notify === 'function') d.notify(T(`${pet.emoji} ${name}을(를) 입양했어요! 이제 별에서 토끼와 함께 다녀요.`, `Adopted ${name}! It now walks beside your bunny.`));
          try { if (typeof d.fetchProfile === 'function') await d.fetchProfile(); } catch (e) { /* 무시 */ }
        } else if (typeof d.notify === 'function') {
          d.notify(T(`이미 입양한 펫이에요. 함께 다니게 했어요.`, 'Already adopted — now walking with you.'));
        }
        if (!first && !r.already) { /* 로컬에 없던 펫을 서버 기록으로 복구한 경우 */ }
      }
    } catch (e) {
      state.message = (e && e.message) || T('입양하지 못했어요. 잠시 뒤 다시 시도해 주세요.', 'Could not adopt. Please try again shortly.');
      if (typeof d.notify === 'function') d.notify(state.message);
    }
    state.busy = ''; render();
  }

  function toggleEquip(pet) {
    if (state.busy) return;
    const next = equipPet(d.bag, pet.id);
    try { if (typeof d.storeBag === 'function') d.storeBag(); } catch (e) { /* 무시 */ }
    if (typeof d.onEquip === 'function') { try { d.onEquip(next); } catch (e) { /* 무시 */ } }
    const name = lang === 'en' ? pet.nameEn : pet.name;
    if (typeof d.notify === 'function') d.notify(next ? T(`🐾 ${name}와 함께 다녀요!`, `🐾 ${name} walks with you!`) : T(`${name}는 잠시 쉬어요.`, `${name} rests for now.`));
    render();
  }

  render();
  container.append(wrap);
  return { state, render, adopt, toggleEquip };
}
