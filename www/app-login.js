/* 앱(뽀송별) 안에서 끝나는 로그인 화면.
   앱 껍데기에서는 구글 로그인 페이지를 바깥 브라우저로 띄우지 않고,
   이 화면(#panel) 안에서 이메일·비밀번호로 로그인하고 새 계정을 만듭니다.
   실제 Firebase 처리는 data.js 의 signInWithEmail / signUpWithEmail / sendPasswordReset 이 맡습니다.
   (2026-12-19) */

import {signInWithEmail, signUpWithEmail, sendPasswordReset, linkEmailWithAnonymous, isNicknameTaken, emailAuthMessage, NICKNAME_MIN, NICKNAME_MAX, PASSWORD_MIN} from './data.js?v=24';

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

/**
 * @param {HTMLElement} box   패널 본문(#panelBody)
 * @param {object} o
 * @param {'signin'|'signup'} [o.mode]
 * @param {Function} [o.onMode]  로그인 ↔ 회원가입 전환
 * @param {Function} [o.onDone]  로그인·가입 성공 (user, mode)
 * @param {Function} [o.onClose] '로그인 없이 둘러보기'
 * @param {Function} [o.notify]
 */
export function renderAppLoginBody(box, o = {}) {
  /* mode: 'signin' | 'signup' | 'link'(기록 지키기 — 익명 계정에 이메일 연결) */
  const mode = o.mode === 'signup' ? 'signup' : o.mode === 'link' ? 'link' : 'signin';
  box.replaceChildren();

  /* 로그인 / 회원가입 전환 탭 — 연결(link) 화면에는 없습니다. */
  if (mode !== 'link') {
    const tabs = mk('div', 'tabs login-tabs');
    [['signin', '로그인'], ['signup', '회원가입']].forEach(([key, label]) => {
      const b = mk('button', 'pill' + (mode === key ? ' on' : ''), label);
      b.type = 'button';
      b.setAttribute('aria-pressed', mode === key ? 'true' : 'false');
      b.addEventListener('click', () => { if (mode !== key && typeof o.onMode === 'function') o.onMode(key); });
      tabs.append(b);
    });
    box.append(tabs);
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

  /* 비밀번호 찾기: 가입한 이메일로 재설정 메일을 보내고, 링크는 웹브라우저에서 엽니다. */
  if (mode === 'signin') {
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
