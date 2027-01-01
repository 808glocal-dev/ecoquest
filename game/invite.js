/* 뽀송별 친구 초대 (2026-12-31 · 웹 먼저, 1.0.9 앱 번들 포함) — 웹 game/ 과 앱 www/ 에 같은 파일입니다.
   ──────────────────────────────────────────────────────────────────────
   · 내 초대 코드(8자)는 users/{uid}.inviteCode 에 저장하고, 친구는
     https://eco-quest.kr/game/?ref=코드 링크로 들어옵니다.
   · 초대받은 친구가 ?ref=코드로 들어오면 그 코드를 이 기기에 저장해 두었다가,
     로그인(익명 포함) 뒤 내 회원 문서(users/{uid}.refCode)에 한 번만 남깁니다.
   · 2027-01-02(1.6.1) 사용자 확정 "따로 두지마 합쳐" · "한 아이디에 5명초대가능":
     별빛(starlight) 전용 재화를 없애고 내 포인트(P) 하나로 통합. 첫 미션 인증 때 서버(api/pposong-verify.js)가
     초대한 사람과 초대받은 친구에게 각각 +500P 를 트랜잭션으로 지급합니다(1P=1원 · 기프티콘 교환 가능).
     Google / Apple 로그인(비익명)만 · 초대한 사람 기준 평생 최대 5명까지 · 자기 자신 초대 불가 · 계정당 1회만.
   · 이 화면은 초대 코드·링크를 만들고 복사·공유만 합니다. 포인트는 서버만 적립합니다.
   · 숫자는 아래 INVITE 한 곳에서 바꾸고, 서버 api/pposong-verify.js 의 INVITE_POINT·INVITE_MAX_PER_INVITER 과 같아야 합니다. */
import {getLang} from './i18n.js?v=54';

export const INVITE = Object.freeze({
  points: 500,          // 초대 보상 — 초대한 사람·초대받은 친구 각각 +500P (1P=1원 · 2027-01-02 1.6.1)
  maxPerInviter: 5,     // 초대한 사람 한 명이 평생 보상받는 친구 수 상한(5명) — 하루 제한 없음
  codeLength: 8,
  codeAlphabet: 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', // 헷갈리는 0·O·1·I 는 뺍니다
  storageKey: 'pposong.invite.ref',
  urlBase: 'https://eco-quest.kr/game/',
});

/* 초대 코드는 영문 대문자·숫자 4~16자만 받습니다(주소의 ?ref= 값, users.inviteCode). */
export function normalizeInviteCode(raw) {
  const s = String(raw == null ? '' : raw).trim().toUpperCase();
  return /^[A-Z0-9]{4,16}$/.test(s) ? s : '';
}

/* 8자리 초대 코드를 만듭니다. rand 는 테스트에서 바꿔 끼우는 자리입니다. */
export function generateInviteCode(rand = Math.random) {
  const alphabet = INVITE.codeAlphabet;
  let out = '';
  for (let i = 0; i < INVITE.codeLength; i++) {
    let r = Number(rand());
    if (!Number.isFinite(r)) r = 0;
    r = Math.min(0.999999, Math.max(0, r));
    out += alphabet[Math.floor(r * alphabet.length)];
  }
  return out;
}

/* 친구에게 보낼 초대 링크 */
export function inviteLink(code) {
  const c = normalizeInviteCode(code);
  return c ? INVITE.urlBase + '?ref=' + encodeURIComponent(c) : '';
}

/* 주소의 ?ref= 값(또는 임의의 쿼리 문자열)에서 초대 코드를 읽습니다. */
export function readInviteRef(search) {
  try {
    const params = new URLSearchParams(String(search == null ? '' : search));
    return normalizeInviteCode(params.get('ref'));
  } catch (e) { return ''; }
}

/* 공유할 때 함께 보내는 한 줄 소개(링크는 따로 붙입니다). */
export function inviteShareMessage(lang = 'ko') {
  if (String(lang || '').toLowerCase().startsWith('en')) {
    return `Come join me on Puffstar 🌱 Sign in with Google or Apple through my invite link and finish your first mission — we both get +${INVITE.points}P!`;
  }
  return `뽀송별에서 같이 작은 실천 해요 🌱 내 초대 링크로 Google·Apple 로그인 후 첫 미션을 하면 우리 둘 다 +${INVITE.points}P!`;
}

function copyText(text) {
  /* 클립보드 API 가 막혀 있으면(앱 웹뷰·권한 거부) 예전 textarea 방식으로 한 번 더 시도합니다. */
  const legacy = () => new Promise((resolve, reject) => {
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.append(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove();
      ok ? resolve() : reject(Error('copy failed'));
    } catch (e) { reject(e); }
  });
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).catch(() => legacy());
  } catch (e) { /* 아래로 */ }
  return legacy();
}

/* 지갑 화면의 '친구 초대' 칸을 container 에 그립니다.
   deps: makeElement · makeButton · notify · ensureInviteCode(async () => 코드) */
export function mountInviteBox(container, deps = {}) {
  if (!container) return null;
  const d = deps || {};
  const mk = d.makeElement || ((tag, cls, txt) => { const e = document.createElement(tag); e.className = cls || ''; e.textContent = txt || ''; return e; });
  const mkBtn = d.makeButton || ((label, cb, o = {}) => { const b = document.createElement('button'); b.type = 'button'; b.className = o.className || 'pill'; b.textContent = label; b.disabled = !!o.disabled; b.addEventListener('click', cb); return b; });
  const say = (msg) => { try { if (typeof d.notify === 'function') d.notify(msg); } catch (e) { /* 무시 */ } };

  const box = mk('div', 'invite-box');
  const linkEl = mk('div', 'invite-link', '초대 링크를 준비하고 있어요…');
  const row = mk('div', 'gift-actions invite-actions');
  const copyBtn = mkBtn('📋 링크 복사', () => { onCopy(); }, { className: 'pill', disabled: true });
  const shareBtn = mkBtn('📤 공유하기', () => { onShare(); }, { className: 'pill', disabled: true });
  row.append(copyBtn, shareBtn);
  box.append(linkEl, row);
  const noteEl = mk('small', 'invite-note', `초대한 사람과 초대받은 친구 모두 Google·Apple 로그인 후 첫 미션 1회에 한 번만 +${INVITE.points}P를 받고, 자기 자신은 초대할 수 없어요. 초대한 사람은 평생 최대 ${INVITE.maxPerInviter}명까지 보상을 받아요.`);
  box.append(noteEl);
  container.append(box);

  let code = '';
  let link = '';

  function onCopy() {
    if (!link) return;
    copyText(link).then(() => say('초대 링크를 복사했어요! 친구에게 붙여넣어 보내 주세요.'))
      .catch(() => say('링크를 복사하지 못했어요. 길게 눌러 직접 복사해 주세요.'));
  }
  function onShare() {
    if (!link) return;
    const message = inviteShareMessage(getLang());
    const fallback = () => copyText(link)
      .then(() => say('공유 창을 열 수 없어 링크를 복사했어요. 친구에게 붙여넣어 보내 주세요.'))
      .catch(() => say('링크를 복사하지 못했어요. 길게 눌러 직접 복사해 주세요.'));
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        navigator.share({ title: getLang() === 'en' ? 'Puffstar' : '뽀송별', text: message, url: link })
          .catch((err) => { if (err && /abort/i.test(String(err.name || err.message || ''))) return; fallback(); });
        return;
      }
    } catch (e) { /* 아래 복사로 */ }
    fallback();
  }

  async function load() {
    try {
      if (typeof d.ensureInviteCode !== 'function') throw Error('초대 코드를 만들 수 없어요');
      const c = normalizeInviteCode(await d.ensureInviteCode());
      if (!c) throw Error('초대 코드를 만들 수 없어요');
      code = c; link = inviteLink(c);
      linkEl.textContent = link;
      copyBtn.disabled = false; shareBtn.disabled = false;
    } catch (e) {
      linkEl.textContent = '초대 링크를 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.';
      const retry = mkBtn('다시 시도', () => { retry.remove(); linkEl.textContent = '초대 링크를 준비하고 있어요…'; load(); }, { className: 'pill' });
      row.append(retry);
    }
  }
  load();

  return { box, getCode: () => code, getLink: () => link };
}
