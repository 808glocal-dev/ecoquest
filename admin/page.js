/* 뽀송별 관리 화면 동작 (admin/index.html, 2026-12-27)
   - 808glocal@gmail.com 구글 계정으로 로그인 → Firebase ID 토큰을 /api/admin-wallet 에 Bearer 로 보냅니다.
   - 서버가 토큰의 이메일을 확인해 808 계정에만 데이터를 돌려줍니다. 401·403 이면 어떤 사용자 데이터도 그리지 않습니다.
   - [새로고침]을 누를 때만 다시 읽습니다(자동 새로고침 없음).
   options.doc / options.win / options.fetchImpl / options.authAdapter 는 node:test 에서 가짜로 바꿔 끼우는 자리입니다. */
import { summaryCardsHtml, globalDocText, filterRows, sortRows, rowsHtml, countText, loadedAtText } from './wallet-view.js?v=1';

const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyAMpLdwkyXS1usudjbkI7BcyjvbY8VZzxY',
  authDomain: 'eco-quest.kr',
  projectId: 'ecoquest-c6380',
  storageBucket: 'ecoquest-c6380.firebasestorage.app',
  messagingSenderId: '403119608388',
  appId: '1:403119608388:web:6ab39c611d0df9a81ea211',
};

/* 브라우저 Firebase Auth — 팝업이 막히면 리디렉트로 넘어갑니다. */
async function firebaseAuthAdapter() {
  const fa = await import('https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js');
  const A = await import('https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js');
  const app = fa.getApps().length ? fa.getApps()[0] : fa.initializeApp(FIREBASE_CONFIG);
  const auth = A.getAuth(app);
  try { A.getRedirectResult(auth).catch(() => null); } catch (e) {}
  return {
    watch(callback) { return A.onAuthStateChanged(auth, (u) => callback(u || null)); },
    async signIn() {
      const provider = () => new A.GoogleAuthProvider();
      try {
        await A.signInWithPopup(auth, provider());
      } catch (e) {
        const code = e && e.code;
        if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return;
        if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
          await A.signInWithRedirect(auth, provider());
          return;
        }
        throw e;
      }
    },
    async signOut() { await A.signOut(auth); },
    token(u) { return u.getIdToken(); },
  };
}

export async function initWalletAdmin(options = {}) {
  const doc = options.doc || document;
  const win = options.win || window;
  const fetchImpl = options.fetchImpl || ((url, init) => win.fetch(url, init));
  const $ = (id) => doc.getElementById(id);
  const els = {
    gate: $('gate'), gateNote: $('gateNote'), loginBtn: $('loginBtn'),
    forbidden: $('forbidden'), whoText: $('whoText'), switchBtn: $('switchBtn'), logoutBtn2: $('logoutBtn2'),
    loadingCard: $('loadingCard'),
    errorCard: $('errorCard'), errorText: $('errorText'), retryBtn: $('retryBtn'), logoutBtn3: $('logoutBtn3'),
    dashboard: $('dashboard'), whoAmI: $('whoAmI'), logoutBtn: $('logoutBtn'), refreshBtn: $('refreshBtn'),
    loadedAt: $('loadedAt'), summary: $('summary'), globalNote: $('globalNote'),
    search: $('search'), sort: $('sort'), showNoWallet: $('showNoWallet'), countText: $('countText'), rowsBody: $('rowsBody'),
  };

  let adapter = options.authAdapter || null;
  let user = null;
  let data = null;
  let state = 'boot';

  function showState(next, message, whoEmail) {
    state = next;
    if (els.gate) els.gate.hidden = next !== 'gate';
    if (els.forbidden) els.forbidden.hidden = next !== 'forbidden';
    if (els.loadingCard) els.loadingCard.hidden = next !== 'loading';
    if (els.errorCard) els.errorCard.hidden = next !== 'error';
    if (els.dashboard) els.dashboard.hidden = next !== 'dashboard';
    if (els.refreshBtn) els.refreshBtn.hidden = next !== 'dashboard';
    if (next === 'forbidden' && els.whoText) els.whoText.textContent = whoEmail || '';
    if (next === 'error' && els.errorText) els.errorText.textContent = message || '';
  }

  function renderDashboard() {
    if (!data) return;
    if (els.whoAmI) els.whoAmI.textContent = (user && user.email) || '';
    if (els.loadedAt) els.loadedAt.textContent = loadedAtText(data.generatedAt);
    if (els.summary) els.summary.innerHTML = summaryCardsHtml(data.totals);
    if (els.globalNote) els.globalNote.textContent = globalDocText(data.globalDoc);
    applyFilters();
  }

  function applyFilters() {
    if (!data) return;
    const query = els.search ? els.search.value : '';
    const includeNoWallet = !!(els.showNoWallet && els.showNoWallet.checked);
    const sort = els.sort ? els.sort.value : 'point';
    const list = sortRows(filterRows(data.rows, { query, includeNoWallet }), sort);
    if (els.rowsBody) els.rowsBody.innerHTML = rowsHtml(list);
    if (els.countText) els.countText.textContent = countText(list.length, data.totals);
  }

  async function loadDashboard() {
    if (!user || !adapter) return;
    if (!data) showState('loading');
    if (els.refreshBtn) { els.refreshBtn.disabled = true; els.refreshBtn.textContent = '불러오는 중…'; }
    try {
      let token;
      try { token = await adapter.token(user); } catch (e) { showState('error', '로그인 정보를 확인하지 못했어요. 다시 로그인해 주세요.'); return; }
      let res, body;
      try {
        res = await fetchImpl('/api/admin-wallet', { headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' }, cache: 'no-store' });
        body = res && typeof res.json === 'function' ? await res.json().catch(() => ({})) : {};
      } catch (e) {
        showState('error', '서버에 연결하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.');
        return;
      }
      if (res.status === 403) { showState('forbidden', '', user.email || ''); return; }
      if (res.status === 401) { showState('error', '로그인이 만료됐어요. 로그아웃한 뒤 다시 로그인해 주세요.'); return; }
      if (!res.ok) { showState('error', (body && body.error) || '지갑 기록을 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.'); return; }
      data = body;
      renderDashboard();
      showState('dashboard');
    } finally {
      if (els.refreshBtn) { els.refreshBtn.disabled = false; els.refreshBtn.textContent = '새로고침'; }
    }
  }

  function bind() {
    if (els.loginBtn) els.loginBtn.addEventListener('click', async () => {
      if (!adapter) return;
      if (els.gateNote) els.gateNote.textContent = '로그인 창을 여는 중이에요…';
      try { await adapter.signIn(); if (els.gateNote) els.gateNote.textContent = ''; }
      catch (e) { if (els.gateNote) els.gateNote.textContent = '로그인하지 못했어요: ' + ((e && e.message) || '알 수 없는 오류'); }
    });
    const switchAccount = async () => {
      if (!adapter) return;
      try { await adapter.signOut(); await adapter.signIn(); }
      catch (e) { if (els.gateNote) els.gateNote.textContent = '로그인하지 못했어요: ' + ((e && e.message) || '알 수 없는 오류'); }
    };
    if (els.switchBtn) els.switchBtn.addEventListener('click', switchAccount);
    for (const btn of [els.logoutBtn, els.logoutBtn2, els.logoutBtn3]) {
      if (btn) btn.addEventListener('click', () => { if (adapter) adapter.signOut().catch(() => {}); });
    }
    if (els.refreshBtn) els.refreshBtn.addEventListener('click', () => { loadDashboard(); });
    if (els.retryBtn) els.retryBtn.addEventListener('click', () => { loadDashboard(); });
    if (els.search) els.search.addEventListener('input', applyFilters);
    if (els.sort) els.sort.addEventListener('change', applyFilters);
    if (els.showNoWallet) els.showNoWallet.addEventListener('change', applyFilters);
  }

  bind();
  showState('loading');

  if (!adapter) {
    try { adapter = await firebaseAuthAdapter(); }
    catch (e) {
      adapter = null;
      showState('gate');
      if (els.loginBtn) els.loginBtn.disabled = true;
      if (els.gateNote) els.gateNote.textContent = '로그인 연결을 불러오지 못했어요. 인터넷 연결을 확인하고 새로고침해 주세요.';
      return { loadDashboard, getState: () => state };
    }
  }

  adapter.watch(async (u) => {
    user = u || null;
    if (!user) { data = null; showState('gate'); return; }
    await loadDashboard();
  });

  return { loadDashboard, getState: () => state, applyFilters };
}
