/* 앱(뽀송별)과 웹 안에서 끝나는 로그인 화면 (2026-12-19 → 2026-12-29 간편 로그인 → 2026-12-30 deel. 스타일 개편).
   · 첫 화면(deel. 스타일): 브랜드 '뽀송별' + 한 줄 슬로건, 흰 알약 '이메일로 시작하기',
     반투명 알약 'Google' 하나만 — 누르면 구글 계정 선택 창(select_account)이 바로 떠서 한 번에 로그인합니다.
   · '이메일로 시작하기' → 이메일·비밀번호 로그인 / 회원가입 / 기록 지키기(익명 계정에 이메일 연결) 폼.
   · 카카오 버튼은 2026-12-30 대표 지시로 지금은 숨김(KAKAO_LOGIN_ENABLED=false). 서버(/api/kakao-login)·콜백은 그대로 두어
     이 값을 true 로 바꾸면 다시 보입니다. Apple 은 iOS 앱에서 APPLE_LOGIN_ENABLED 를 켤 때만 보입니다.
   실제 Firebase 처리는 data.js 의 socialLogin / signInWithEmail / signUpWithEmail / linkEmailWithAnonymous 가 맡습니다. */

import {signInWithEmail, signUpWithEmail, sendPasswordReset, linkEmailWithAnonymous, isNicknameTaken, emailAuthMessage, NICKNAME_MIN, NICKNAME_MAX, PASSWORD_MIN, isAppShell, isIosPlatform, APPLE_LOGIN_ENABLED} from './data.js?v=28';

/* 간편 로그인(1.0.4): 마지막으로 입력한 이메일만 이 기기에 기억해 다음에 자동으로 채워 둡니다.
   비밀번호는 절대 저장하지 않습니다. */
const LAST_EMAIL_KEY = 'pposong.lastEmail';
function readLastEmail() { try { return localStorage.getItem(LAST_EMAIL_KEY) || ''; } catch (e) { return ''; } }
function saveLastEmail(v) { try { const m = String(v || '').trim(); if (m && m.includes('@')) localStorage.setItem(LAST_EMAIL_KEY, m); } catch (e) { /* 무시 */ } }

function mk(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function field(labelText, input) {
  const wrap = mk('label', 'login-field');
  wrap.append(mk('span', '', labelText), input);
  return wrap;
}

/* 2026-12-30 (대표 지시): 로그인 화면은 구글만 남기고 깔끔하게. 카카오 버튼은 지금은 숨깁니다(백엔드·콜백은 그대로). */
const KAKAO_LOGIN_ENABLED = false;

/* 이 기기에서 지금 쓸 수 있는 간편 로그인 목록. Apple 은 iOS 앱에서 콘솔 설정을 마치고 APPLE_LOGIN_ENABLED 를 켤 때만 보입니다. */
export function socialProviders() {
  const list = [{ id: 'google', label: 'Google로 계속하기' }, { id: 'kakao', label: '카카오로 계속하기', hidden: !KAKAO_LOGIN_ENABLED }];
  if (isAppShell() && isIosPlatform() && APPLE_LOGIN_ENABLED) list.push({ id: 'apple', label: 'Apple로 계속하기' });
  return list.filter((p) => !p.hidden);
}

/* 구글 4색 G 로고(deel. 스타일의 반투명 Google 알약에 씁니다). */
const GOOGLE_G_SVG = '<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true" focusable="false"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
const MAIL_SVG = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="2.5" y="4.5" width="19" height="15" rx="2.6" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M3.5 6.5 12 13l8.5-6.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/**
 * 간편 로그인 버튼 묶음을 그립니다. (내 정보 화면과 로그인 패널이 같이 씁니다)
 * @param {HTMLElement} host
 * @param {object} o
 * @param {Function} [o.onSocial]  (provider) => Promise|void
 * @param {boolean} [o.link]       기록 지키기 문맥인지
 */
export function renderSocialButtons(host, o = {}) {
  const wrap = mk('div', 'social-login');
  const note = mk('p', 'login-note');
  if (o.link) note.textContent = 'Google은 지금 기록에 그대로 연결돼요.';
  const buttons = [];
  let busy = false;
  function setBusy(on, activeId) {
    busy = on;
    buttons.forEach(({ id, el }) => { el.disabled = on; el.classList.toggle('busy', on && id === activeId); });
  }
  socialProviders().forEach(({ id, label }) => {
    const b = mk('button', 'social-btn ' + id);
    b.type = 'button';
    b.dataset.provider = id;
    const icon = mk('span', 'social-icon');
    if (id === 'google') { icon.innerHTML = GOOGLE_G_SVG; icon.classList.add('g'); }
    else if (id === 'kakao') { icon.innerHTML = '<svg width="20" height="20" viewBox="0 0 22 22" aria-hidden="true"><path d="M11 2C5.925 2 2 5.364 2 9.5c0 2.636 1.643 4.95 4.142 6.28L5.2 19.5l4.643-3.077c.38.052.765.077 1.157.077 5.075 0 9-3.364 9-7.5S16.075 2 11 2z" fill="#191919"/></svg>'; }
    else if (id === 'apple') { icon.textContent = ''; }
    const text = mk('span', 'social-label', label);
    b.append(icon, text);
    b.addEventListener('click', async () => {
      if (busy || typeof o.onSocial !== 'function') return;
      setBusy(true, id);
      text.textContent = (id === 'google' ? 'Google' : id === 'kakao' ? '카카오' : 'Apple') + '로 이동하는 중…';
      try { await o.onSocial(id); } finally { setBusy(false); text.textContent = label; }
    });
    buttons.push({ id, el: b });
    wrap.append(b);
  });
  host.append(wrap);
  if (o.link) host.append(note);
  return wrap;
}

/**
 * @param {HTMLElement} box   패널 본문(#panelBody)
 * @param {object} o
 * @param {'signin'|'signup'|'link'} [o.mode]
 * @param {Function} [o.onMode]  로그인 ↔ 회원가입 ↔ 기록 지키기 전환
 * @param {Function} [o.onSocial] 간편 로그인 실행 (provider) => Promise
 * @param {Function} [o.onDone]  로그인·가입 성공 (user, mode)
 * @param {Function} [o.onClose] '로그인 없이 둘러보기'
 * @param {Function} [o.notify]
 */
export function renderAppLoginBody(box, o = {}) {
  /* mode: 'signin' | 'signup' | 'link'(기록 지키기 — 익명 계정에 이메일 연결)
     view: 'start'(deel. 스타일 첫 화면) | 'form'(이메일 로그인·회원가입·기록 지키기 폼) */
  const mode = o.mode === 'signup' ? 'signup' : o.mode === 'link' ? 'link' : 'signin';
  let curMode = mode;
  let view = o.view === 'form' ? 'form' : 'start';
  function paint() {
    box.replaceChildren();
    box.classList.toggle('deel-start-view', view === 'start');
    if (view === 'start') {
      renderDeelStart(box, {
        link: curMode === 'link',
        onSocial: o.onSocial,
        onEmailStart: () => { view = 'form'; paint(); },
      });
      return;
    }
    renderLoginForm(box, {
      ...o,
      mode: curMode,
      onMode: (m) => { curMode = m; view = 'form'; if (typeof o.onMode === 'function') o.onMode(m); paint(); },
      onBack: () => { view = 'start'; paint(); },
    });
  }
  paint();
  return box;
}

/* ── deel. 스타일 첫 로그인 화면(2026-12-30) ──────────────────────────────
   배경(별 우주) 위에 브랜드 타이틀 + 슬로건을 아래쪽에 두고,
   흰 알약 '이메일로 시작하기' 와 반투명 알약 'Google' 만 둡니다.
   맨 아래에는 로그인 문의(info@eco-quest.kr) 한 줄. */
function renderDeelStart(box, o = {}) {
  const page = mk('div', 'deel-start');
  const hero = mk('div', 'deel-hero');
  hero.append(mk('h1', 'deel-brand', '뽀송별'));
  hero.append(mk('p', 'deel-slogan', '작은 하루가 포근해지는 별'));
  page.append(hero);

  const actions = mk('div', 'deel-actions');

  /* ① 흰 알약: 이메일로 시작하기 → 이메일 로그인·회원가입·기록 지키기 폼 */
  const email = mk('button', 'deel-btn deel-email');
  email.type = 'button';
  const eIcon = mk('span', 'deel-ico');
  eIcon.innerHTML = MAIL_SVG;
  email.append(eIcon, mk('span', 'deel-label', '이메일로 시작하기'));
  email.addEventListener('click', () => { if (typeof o.onEmailStart === 'function') o.onEmailStart(); });
  actions.append(email);

  /* ② 반투명 알약: Google — 누르면 계정 선택 창이 바로 떠서 한 번 탭으로 로그인 */
  const hasGoogle = typeof o.onSocial === 'function' && socialProviders().some((p) => p.id === 'google');
  if (hasGoogle) {
    const g = mk('button', 'deel-btn deel-google');
    g.type = 'button';
    g.dataset.provider = 'google';
    const gIcon = mk('span', 'social-icon g');
    gIcon.innerHTML = GOOGLE_G_SVG;
    const gLabel = mk('span', 'deel-label', 'Google');
    g.append(gIcon, gLabel);
    let busy = false;
    g.addEventListener('click', async () => {
      if (busy) return;
      busy = true; g.disabled = true; g.classList.add('busy'); gLabel.textContent = 'Google로 이동하는 중…';
      try { await o.onSocial('google'); } finally { busy = false; g.disabled = false; g.classList.remove('busy'); gLabel.textContent = 'Google'; }
    });
    actions.append(g);
  }
  page.append(actions);

  /* 하단 작은 안내: 로그인 문의 */
  const help = mk('p', 'deel-help', '로그인에 문제가 있나요?');
  help.append(mk('span', 'deel-help-gap', ' '));
  const mail = mk('a', 'deel-help-link', '문의하기');
  mail.href = 'mailto:info@eco-quest.kr';
  help.append(mail);
  page.append(help);

  box.append(page);
}

/* ── 이메일 로그인·회원가입·기록 지키기 폼(기존 흐름 그대로) ─────────────── */
function renderLoginForm(box, o = {}) {
  /* mode: 'signin' | 'signup' | 'link'(기록 지키기 — 익명 계정에 이메일 연결) */
  const mode = o.mode === 'signup' ? 'signup' : o.mode === 'link' ? 'link' : 'signin';
  box.replaceChildren();

  /* 맨 위: deel. 첫 화면으로 돌아가는 작은 길 */
  if (typeof o.onBack === 'function') {
    const back = mk('button', 'login-back', '← 다른 방법으로');
    back.type = 'button';
    back.addEventListener('click', () => o.onBack());
    box.append(back);
  }

  /* 로그인 / 회원가입 / 기록 지키기 전환 탭 — 어느 화면에서도 다른 길로 바로 갈 수 있게 늘 보여 줍니다. */
  const tabs = mk('div', 'tabs login-tabs');
  [['signin', '로그인'], ['signup', '회원가입'], ['link', '기록 지키기']].forEach(([key, label]) => {
    const b = mk('button', 'pill' + (mode === key ? ' on' : ''), label);
    b.type = 'button';
    b.setAttribute('aria-pressed', mode === key ? 'true' : 'false');
    b.addEventListener('click', () => { if (mode !== key && typeof o.onMode === 'function') o.onMode(key); });
    tabs.append(b);
  });
  box.append(tabs);

  /* 간편 로그인: 구글 · 카카오 · (아이폰 앱) Apple */
  if (typeof o.onSocial === 'function') {
    renderSocialButtons(box, { onSocial: o.onSocial, link: mode === 'link' });
    const sep = mk('div', 'login-sep');
    sep.append(mk('span', '', '또는 이메일로'));
    box.append(sep);
  }

  const msg = mk('p', 'login-msg');
  msg.setAttribute('role', 'alert');
  msg.hidden = true;
  function showMessage(text, kind = 'err') {
    msg.className = 'login-msg ' + (kind === 'ok' ? 'ok' : 'err');
    msg.textContent = text;
    msg.hidden = false;
  }
  function clearMessage() { msg.hidden = true; msg.textContent = ''; }

  const form = mk('form', 'login-form');
  form.noValidate = true;

  const email = mk('input', 'login-input');
  email.type = 'email';
  email.name = 'email';
  email.autocomplete = 'email';
  email.inputMode = 'email';
  email.maxLength = 120;
  email.placeholder = '예) name@example.com';
  email.value = String(o.email || readLastEmail());

  const pw = mk('input', 'login-input');
  pw.type = 'password';
  pw.name = mode === 'signup' || mode === 'link' ? 'new-password' : 'password';
  pw.autocomplete = mode === 'signup' || mode === 'link' ? 'new-password' : 'current-password';
  pw.placeholder = mode === 'signup' || mode === 'link' ? '비밀번호 (6자 이상)' : '비밀번호';
  pw.maxLength = 128;

  const pw2 = mk('input', 'login-input');
  pw2.type = 'password';
  pw2.name = 'confirm-password';
  pw2.autocomplete = 'new-password';
  pw2.placeholder = '비밀번호 확인';
  pw2.maxLength = 128;

  const nick = mk('input', 'login-input');
  nick.type = 'text';
  nick.name = 'nickname';
  nick.autocomplete = 'nickname';
  nick.maxLength = NICKNAME_MAX;
  nick.placeholder = '별에서 쓸 닉네임 (2~12글자)';

  const nickNote = mk('small', 'login-note');
  nickNote.hidden = true;

  if (mode === 'signup') {
    box.append(mk('p', 'subtext', '이메일과 비밀번호로 뽀송별 계정을 만들어요. 가입하면 실천 기록이 서버에 쌓여요.'));
    form.append(field('이메일', email));
    form.append(field('비밀번호', pw));
    form.append(field('비밀번호 확인', pw2));
    form.append(field('닉네임', nick), nickNote);
  } else if (mode === 'link') {
    box.append(mk('p', 'subtext', '지금 이 기기에 저장된 기록을 이메일 계정에 그대로 연결해요. 폰을 바꾸거나 다시 깔아도 기록이 남아요.'));
    form.append(field('이메일', email));
    form.append(field('비밀번호', pw));
  } else {
    box.append(mk('p', 'subtext', '앱 안에서 이메일과 비밀번호로 로그인해요.'));
    form.append(field('이메일', email));
    form.append(field('비밀번호', pw));
  }

  box.append(form);
  box.append(msg);

  const submit = mk('button', 'primary wide', mode === 'signup' ? '가입하고 시작하기' : mode === 'link' ? '이메일 연결하기' : '로그인');
  submit.type = 'submit';
  form.append(submit);

  let busy = false;
  function setBusy(on) {
    busy = on;
    email.disabled = pw.disabled = pw2.disabled = nick.disabled = submit.disabled = on;
    submit.textContent = on ? (mode === 'signup' ? '가입하는 중…' : mode === 'link' ? '연결하는 중…' : '로그인하는 중…') : (mode === 'signup' ? '가입하고 시작하기' : mode === 'link' ? '이메일 연결하기' : '로그인');
  }
  /* 이미 쓰는 이메일이면 기존 계정으로 로그인하는 길을 한 줄로 안내합니다(기록은 옮겨지지 않음). */
  let existingBtn = null;
  function offerExistingLogin(mail, password) {
    if (existingBtn) return;
    existingBtn = mk('button', 'quiet wide', '기존 계정으로 로그인하기');
    existingBtn.type = 'button';
    existingBtn.addEventListener('click', async () => {
      if (busy) return;
      clearMessage();
      setBusy(true);
      try {
        const user = await signInWithEmail(mail, password);
        setBusy(false);
        if (typeof o.onDone === 'function') o.onDone(user, 'signin');
      } catch (e) { setBusy(false); showMessage(emailAuthMessage(e)); }
    });
    box.append(existingBtn);
    box.append(mk('p', 'login-note', '기존 계정으로 로그인하면 이 기기의 익명 기록은 옮겨지지 않아요.'));
  }

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (busy) return;
    clearMessage();
    const mail = email.value.trim();
    if (!mail) { showMessage('이메일을 입력해 주세요.'); email.focus(); return; }
    if (!pw.value) { showMessage('비밀번호를 입력해 주세요.'); pw.focus(); return; }
    if (mode === 'signup') {
      if (pw.value.length < PASSWORD_MIN) { showMessage('비밀번호는 6자 이상으로 정해 주세요.'); pw.focus(); return; }
      if (!pw2.value) { showMessage('비밀번호 확인을 입력해 주세요.'); pw2.focus(); return; }
      if (pw.value !== pw2.value) { showMessage('비밀번호가 서로 같지 않아요. 다시 한 번 확인해 주세요.'); pw2.focus(); return; }
      const n = nick.value.trim();
      const len = [...n].length;
      if (len < NICKNAME_MIN || len > NICKNAME_MAX) { showMessage('닉네임은 2~12글자로 정해 주세요.'); nick.focus(); return; }
    }
    if (mode === 'link' && pw.value.length < PASSWORD_MIN) { showMessage('비밀번호는 6자 이상으로 정해 주세요.'); pw.focus(); return; }
    setBusy(true);
    saveLastEmail(mail);
    try {
      const user = mode === 'signup' ? await signUpWithEmail(mail, pw.value, nick.value) : mode === 'link' ? await linkEmailWithAnonymous(mail, pw.value) : await signInWithEmail(mail, pw.value);
      setBusy(false);
      if (typeof o.onDone === 'function') o.onDone(user, mode);
    } catch (e) {
      setBusy(false);
      showMessage(emailAuthMessage(e));
      if (mode === 'link' && (e?.code === 'auth/email-already-in-use' || e?.code === 'auth/credential-already-in-use')) offerExistingLogin(mail, pw.value);
    }
  });

  /* 회원가입: 닉네임이 겹치는지 미리 알려 줍니다(읽을 권한이 없어 확인 못 하면 조용히 지나갑니다). */
  if (mode === 'signup') {
    let timer = 0;
    nick.addEventListener('input', () => {
      clearTimeout(timer);
      nickNote.hidden = true;
      const n = nick.value.trim();
      const len = [...n].length;
      if (len < NICKNAME_MIN || len > NICKNAME_MAX) return;
      timer = setTimeout(async () => {
        const taken = await isNicknameTaken(n);
        if (n !== nick.value.trim() || taken === null) { nickNote.hidden = true; return; }
        nickNote.textContent = taken ? '이미 쓰는 닉네임이에요.' : '사용할 수 있는 닉네임이에요.';
        nickNote.className = 'login-note' + (taken ? ' bad' : ' good');
        nickNote.hidden = false;
      }, 450);
    });
  }

  /* 비밀번호 찾기: 가입한 이메일로 재설정 메일을 보내고, 링크는 웹브라우저에서 엽니다.
     로그인·기록 지키기 화면 모두에 둡니다(기록 지키기에서 막혔을 때 빠져나갈 길). */
  if (mode === 'signin' || mode === 'link') {
    const reset = mk('button', 'quiet wide login-reset', '비밀번호를 잊었어요');
    reset.type = 'button';
    let resetting = false;
    reset.addEventListener('click', async () => {
      if (resetting) return;
      const mail = email.value.trim();
      if (!mail) { showMessage('가입한 이메일을 먼저 입력해 주세요.'); email.focus(); return; }
      resetting = true;
      reset.disabled = true;
      reset.textContent = '메일 보내는 중…';
      try {
        await sendPasswordReset(mail);
        showMessage('입력한 이메일로 비밀번호 재설정 메일을 보냈어요. 메일함을 확인해 주세요. 메일의 링크는 웹브라우저에서 열려요.', 'ok');
        reset.textContent = '메일을 다시 보내기';
      } catch (e) {
        showMessage(emailAuthMessage(e));
        reset.textContent = '비밀번호를 잊었어요';
      }
      resetting = false;
      reset.disabled = false;
    });
    box.append(reset);
    box.append(mk('p', 'login-note', '예전에 구글로 가입한 이메일은 ‘비밀번호를 잊었어요’로 새 비밀번호를 정한 뒤 이 화면에서 로그인할 수 있어요. 웹사이트에서는 지금처럼 구글로도 로그인해요.'));
  }

  if (typeof o.onClose === 'function') {
    const skip = mk('button', 'quiet wide login-skip', mode === 'link' ? '닫기' : '로그인 없이 둘러보기');
    skip.type = 'button';
    skip.addEventListener('click', () => o.onClose());
    box.append(skip);
  }

  return box;
}
