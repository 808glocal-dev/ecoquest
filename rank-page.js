/* 뽀송별 ‘함께 쌓은 별빛’ 화면(rank.html) 동작 (2026-12-27)
   - 열 때와 [새로고침]을 누를 때만 /api/pposong-community 를 부릅니다(자동 새로고침 없음).
   - 로그인하지 않아도 총합·랭킹이 보여요. 같은 도메인(eco-quest.kr)에 Firebase 로그인 세션이 있으면
     ID 토큰을 함께 보내 내 순위(me)를 받아 내 줄을 강조합니다.
   options.doc / options.fetchImpl / options.initAuth 는 node:test 에서 가짜로 바꿔 끼우는 자리입니다. */
import { totalsHtml, rankingHtml, meCardHtml, loadedAtText } from './rank-view.js?v=1';

const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyAMpLdwkyXS1usudjbkI7BcyjvbY8VZzxY',
  authDomain: 'eco-quest.kr',
  projectId: 'ecoquest-c6380',
  storageBucket: 'ecoquest-c6380.firebasestorage.app',
  messagingSenderId: '403119608388',
  appId: '1:403119608388:web:6ab39c611d0df9a81ea211',
};

/* 같은 도메인에 남아 있는 로그인 세션을 한 번만 확인합니다. */
async function loadFirebaseAuth() {
  const fa = await import('https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js');
  const A = await import('https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js');
  const app = fa.getApps().length ? fa.getApps()[0] : fa.initializeApp(FIREBASE_CONFIG);
  const auth = A.getAuth(app);
  return new Promise((resolve) => {
    let settled = false;
    A.onAuthStateChanged(auth, (u) => {
      if (settled) return;
      settled = true;
      resolve(u ? { user: u, getIdToken: () => u.getIdToken() } : { user: null });
    });
  });
}

export async function initRankPage(options = {}) {
  const doc = options.doc || document;
  const win = options.win || window;
  const fetchImpl = options.fetchImpl || ((url, init) => win.fetch(url, init));
  const $ = (id) => doc.getElementById(id);
  const els = { totals: $('totals'), ranking: $('ranking'), me: $('me'), loadedAt: $('loadedAt'), notice: $('notice'), refresh: $('refreshBtn') };

  let data = null;
  let phase = 'loading';      // loading | logged-out | signed-in | error
  let authInfo = null;        // { user, getIdToken } 또는 { user:null }
  let busy = false;

  const paint = () => {
    if (!data) return;
    if (els.totals) els.totals.innerHTML = totalsHtml(data.totals);
    if (els.ranking) els.ranking.innerHTML = rankingHtml(data.ranking);
    if (els.me) els.me.innerHTML = meCardHtml(data, phase);
    if (els.loadedAt) els.loadedAt.textContent = loadedAtText(data.generatedAt);
  };
  const setNotice = (text) => {
    if (!els.notice) return;
    els.notice.textContent = text || '';
    els.notice.hidden = !text;
  };

  async function getJson(withToken) {
    const headers = { Accept: 'application/json' };
    if (withToken && authInfo && authInfo.user && authInfo.getIdToken) {
      try { const t = await authInfo.getIdToken(); if (t) headers.Authorization = 'Bearer ' + t; } catch (e) {}
    }
    const res = await fetchImpl('/api/pposong-community', { headers, cache: 'no-store' });
    const body = res && typeof res.json === 'function' ? await res.json().catch(() => ({})) : {};
    if (!res || !res.ok) throw Error((body && body.error) || '집계를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.');
    return body;
  }

  async function load() {
    if (busy) return;
    busy = true;
    if (els.refresh) { els.refresh.disabled = true; els.refresh.textContent = '불러오는 중…'; }
    setNotice('');
    try {
      const signedIn = !!(authInfo && authInfo.user);
      data = await getJson(signedIn);
      phase = signedIn ? 'signed-in' : (authInfo ? 'logged-out' : 'loading');
      paint();
    } catch (e) {
      setNotice((e && e.message) || '집계를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.');
      if (!data) { if (els.totals) els.totals.innerHTML = ''; if (els.ranking) els.ranking.innerHTML = ''; if (els.me) els.me.innerHTML = ''; }
    } finally {
      busy = false;
      if (els.refresh) { els.refresh.disabled = false; els.refresh.textContent = '새로고침'; }
    }
  }

  if (els.refresh) els.refresh.addEventListener('click', () => { load(); });

  // ① 로그인 없이 공개 집계를 먼저 그립니다
  await load();
  // ② 같은 도메인의 로그인 세션을 확인하고, 있으면 내 순위를 붙여 한 번 더 그립니다
  try {
    authInfo = await (options.initAuth ? options.initAuth() : loadFirebaseAuth());
    if (authInfo && authInfo.user) {
      try { data = await getJson(true); phase = 'signed-in'; }
      catch (e) { phase = 'error'; }
    } else {
      authInfo = { user: null };
      phase = 'logged-out';
    }
    paint();
  } catch (e) {
    phase = 'error';
    paint();
  }
  return { load, getData: () => data };
}
