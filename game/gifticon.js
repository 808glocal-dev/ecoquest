/* 뽀송별 포인트 기프티콘 교환 (2026-12-29 / 2027-01-01 해외(Tremendous) 화면 분리) — 웹 game/ 과 앱 www/ 에 같은 파일입니다.
   ──────────────────────────────────────────────────────────────────────
   · 화면 언어가 한국어(ko)이면: 지금처럼 모은 포인트로 다이소·CU·올리브영·투썸플레이스·GS차지비·샐러디 기프티콘(PIN)을 받습니다.
     상품 목록·교환가(P)·한도는 서버(ecoquest/api/aicon-exchange.js · lib/aicon-products.js)가 정하고,
     이 화면은 그 목록을 받아 그립니다. 숫자를 여기에 적지 않습니다.
   · 화면 언어가 English(en, Puffstar)이면: 한국 다이소 대신 **해외 기프트카드(Tremendous, 8개국: US·GB·DE·FR·SG·JP·AU·CA)**
     화면을 그립니다(https://eco-quest.kr/api/tremendous-exchange). 상품·한도·게이트 판정은 서버(lib/tremendous-products.js·
     lib/tremendous-gate.js)가 정합니다. 게이트가 닫혀 있으면(open:false·sandboxAllowed:false) 카탈로그만 보여 주고
     교환 버튼은 잠급니다. 여는 조건은 서버 응답의 open·sandboxAllowed 뿐입니다.
   · 포인트 차감·복구는 서버 트랜잭션으로만 합니다. 이 화면은 요청을 보내고 결과를 보여 줄 뿐입니다.
   · 같은 교환을 다시 보내도 두 번 차감되지 않도록 요청마다 requestId 를 하나 만들어 보냅니다.
   · 받은 PIN 은 교환 내역에 남아 다시 볼 수 있고, 사용 안내·바코드는 couponViewUrl(쿠폰 확인 페이지)에서 봅니다.
     해외 기프트카드는 받은 링크(link)를 복사하거나 열어 받는 사람에게 보냅니다. */
export const GIFT_EXCHANGE = Object.freeze({
  apiUrl: 'https://eco-quest.kr/api/aicon-exchange',
  globalApiUrl: 'https://eco-quest.kr/api/tremendous-exchange',
  requestTimeoutMs: 10000,
  /* 2027-01-01(1.3.0 버그 수정): 목록 요청은 이 시간 안에 반드시 끝냅니다(그 뒤에는 [다시 불러오기] 를 보여 줌). */
  catalogDeadlineMs: 15000,
  /* 2027-01-01(1.2.0): iOS 1.0.8 에서 '기프티콘 목록을 불러오고 있어요…' 에서 멈추던 버그 —
     Firebase 토큰 갱신(getIdToken)이 WKWebView 안에서 끝나지 않으면 요청 자체가 시작되지 않았습니다.
     토큰은 최대 3.5초만 기다리고, 늦거나 실패하면 토큰 없이 catalog 를 진행합니다(서버가 비로그인 목록을 돌려줌). */
  tokenTimeoutMs: 3500,
  /* fetch 가 'Load failed'(WKWebView TypeError)로 끊기면 이만큼 뒤 한 번 자동으로 다시 보냅니다(2027-01-01 · 1.2.0). */
  retryDelayMs: 400,
});

/* 지금 화면 언어 — i18n 의 실제 언어 상태를 먼저 읽습니다.
   Chrome/Google 자동 번역이 <html lang> 을 바꿔 놓아도(2027-01-01 사용자 신고: 한국어 화면에서 해외 기프트카드가 열림)
   여기서는 <html lang> 을 마지막에만 보고, deps.getLang() → 앱 언어 저장값(pposong.lang.v1) → 주소 ?lang= → 기기 언어 순으로
i18n.js 의 detectInitial 과 같은 규칙으로 고릅니다. */
function currentLang(deps) {
  try {
    if (deps && typeof deps.getLang === 'function') { const g = deps.getLang(); if (g === 'en' || g === 'ko') return g; }
  } catch (e) { /* 아래로 */ }
  try { const saved = localStorage.getItem('pposong.lang.v1'); if (saved === 'en' || saved === 'ko') return saved; } catch (e) { /* 아래로 */ }
  try { const q = new URLSearchParams(location.search).get('lang'); if (q === 'en' || q === 'ko') return q; } catch (e) { /* 아래로 */ }
  try {
    const primary = (navigator.languages && navigator.languages[0]) || navigator.language || 'ko';
    return String(primary).toLowerCase().startsWith('ko') ? 'ko' : 'en';
  } catch (e) { return 'ko'; }
}

function fmtNum(n) { return (Number(n) || 0).toLocaleString('ko-KR'); }
function fmtP(n) { return fmtNum(n) + 'P'; }
function newRequestId() {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID().replace(/-/g, '').slice(0, 32);
  } catch (e) { /* 아래로 */ }
  let s = '';
  for (let i = 0; i < 32; i++) s += Math.floor(Math.random() * 16).toString(16);
  return s;
}
function copyText(text) {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
  } catch (e) { /* 아래로 */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove();
    return Promise.resolve();
  } catch (e) { return Promise.resolve(); }
}
function openExternal(url) {
  if (!url) return;
  try {
    const p = (typeof window !== 'undefined' && window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Browser) || null;
    if (p && typeof p.open === 'function') { p.open({ url }); return; }
  } catch (e) { /* 아래로 */ }
  try { window.open(url, '_blank', 'noopener'); } catch (e) { try { location.href = url; } catch (e2) { /* 무시 */ } }
}

/* promise 가 ms 안에 끝나지 않으면 fallback 으로 넘어갑니다(끝나지 않아도 타이머가 남지 않게 정리). */
function withTimeout(promise, ms, fallback = null) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (v) => { if (done) return; done = true; clearTimeout(timer); resolve(v); };
    const timer = setTimeout(() => finish(fallback), Math.max(1, Number(ms) || 1));
    Promise.resolve(promise).then((v) => finish(v), () => finish(fallback));
  });
}
/* 전체 데드라인 — 이 시간 안에 끝나지 않으면 TIMEOUT 오류로 끊습니다(거부는 그대로 전달). */
function withDeadline(promise, ms) {
  return new Promise((resolve, reject) => {
    let done = false;
    const timer = setTimeout(() => { if (!done) { done = true; reject(Object.assign(new Error('응답이 오지 않아요.'), { code: 'TIMEOUT' })); } }, Math.max(1, Number(ms) || 1));
    Promise.resolve(promise).then((v) => { if (!done) { done = true; clearTimeout(timer); resolve(v); } }, (e) => { if (!done) { done = true; clearTimeout(timer); reject(e); } });
  });
}
/* Firebase 토큰 얻기 — 짧게만 기다립니다(멈춘 토큰 갱신에 화면이 갇히지 않게). 실패·시간 초과면 빈 문자열. */
export async function getTokenWithTimeout(user, ms = GIFT_EXCHANGE.tokenTimeoutMs) {
  if (!user || typeof user.getIdToken !== 'function') return '';
  try {
    const token = await withTimeout(Promise.resolve().then(() => user.getIdToken()), ms, '');
    return typeof token === 'string' ? token : '';
  } catch (e) { return ''; }
}

export async function postGift(user, body, apiUrl, opts = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const tokenMs = Number(opts.tokenTimeoutMs) > 0 ? Number(opts.tokenTimeoutMs) : GIFT_EXCHANGE.tokenTimeoutMs;
  const token = await getTokenWithTimeout(user, tokenMs);
  if (token) headers.Authorization = 'Bearer ' + token; /* 토큰을 못 얻으면 토큰 없이: catalog 는 비로그인으로도 열림 */
  const timeoutMs = Number(opts.requestTimeoutMs) > 0 ? Number(opts.requestTimeoutMs) : GIFT_EXCHANGE.requestTimeoutMs;
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => { try { ctrl.abort(); } catch (e) { /* 무시 */ } }, timeoutMs) : null;
  try {
    let res;
    try {
      res = await fetch(apiUrl || GIFT_EXCHANGE.apiUrl, {
        method: 'POST', headers, body: JSON.stringify(body || {}),
        ...(ctrl ? { signal: ctrl.signal } : {}),
      });
    } catch (e) {
      /* 2027-01-01(1.2.0): iOS WKWebView 는 연결이 끊기면 TypeError 'Load failed' 를 던집니다.
         그 영어 원문 대신 친절한 한국어 안내로 바꾸고, loadGiftCatalog 가 한 번 자동 재시도합니다. */
      if (e && (e.name === 'AbortError' || e.code === 20)) throw Object.assign(new Error('응답이 오지 않아요. 잠시 뒤 다시 시도해 주세요.'), { code: 'TIMEOUT' });
      throw Object.assign(new Error('연결이 잠시 끊겼어요. 다시 불러와 주세요.'), { code: 'NETWORK', cause: e && e.message });
    }
    let data = {}; try { data = await res.json(); } catch (e) { /* 본문 없음 */ }
    return { status: res.status, ok: !!res.ok, data: data && typeof data === 'object' ? data : {} };
  } finally { if (timer) clearTimeout(timer); }
}

function waitMs(ms) { return new Promise((r) => setTimeout(r, Math.max(1, Number(ms) || 1))); }

/* 목록 요청은 연결이 한 번 끊겨도('Load failed') 짧게 쉬었다가 한 번 더 보냅니다. */
async function postGiftWithRetry(user, body, apiUrl, opts = {}) {
  const delayMs = Number(opts.retryDelayMs) > 0 ? Number(opts.retryDelayMs) : GIFT_EXCHANGE.retryDelayMs;
  try { return await postGift(user, body, apiUrl, opts); }
  catch (e) {
    if (!e || e.code !== 'NETWORK' || opts.retry === false) throw e;
    await waitMs(delayMs);
    return postGift(user, body, apiUrl, opts);   /* 자동 재시도 1회 */
  }
}

/* 상품 목록(+로그인했으면 내 포인트·사용량·교환 내역) */
export async function loadGiftCatalog(user, opts) {
  const r = await postGiftWithRetry(user, { action: 'catalog' }, undefined, opts);
  if (!r.ok || !r.data.ok) throw Object.assign(new Error(r.data.error || '기프티콘 목록을 불러오지 못했어요.'), { status: r.status, code: r.data.code });
  return r.data;
}

/* 교환 요청: 서버가 포인트 차감 → aicon PIN 발급 → 결과 저장 */
export async function redeemGift(user, productId, requestId) {
  const r = await postGift(user, { action: 'redeem', productId, requestId: requestId || newRequestId() });
  return r;   /* { status, ok, data } — 200 성공 / 202 확인 중 / 4xx·5xx 실패 */
}

/* 확인 중(pending)으로 남은 교환을 다시 확인 */
export async function reconcileGifts(user) {
  const r = await postGift(user, { action: 'reconcile' });
  if (!r.ok || !r.data.ok) throw new Error(r.data.error || '교환 내역을 확인하지 못했어요.');
  return r.data;
}

/* 해외 기프트카드(Tremendous) 목록(+로그인했으면 내 포인트·사용량·최근 해외 교환) */
export async function loadGlobalCatalog(user, opts) {
  const r = await postGiftWithRetry(user, { action: 'catalog' }, GIFT_EXCHANGE.globalApiUrl, opts);
  if (!r.ok || !r.data.ok) throw Object.assign(new Error(r.data.error || 'Could not load overseas gift cards.'), { status: r.status, code: r.data.code });
  return r.data;
}

/* 해외 기프트카드 교환 요청: 서버가 포인트 차감 → Tremendous LINK 주문 → 링크 반환 */
export async function redeemGlobalGift(user, offerId, requestId) {
  return postGift(user, { action: 'redeem', offerId, requestId: requestId || newRequestId() }, GIFT_EXCHANGE.globalApiUrl);
}

/* 지갑 · 기프티콘 교환 화면을 container 에 그립니다.
   deps: makeElement · makeButton · makeParagraph · notify · getSession · ensureGuestSession · fetchProfile */
export function mountGiftExchange(container, deps = {}) {
  if (!container) return null;
  /* English(Puffstar) 화면은 해외(Tremendous) 기프트카드 화면으로 — 한국어 화면만 기존 aicon 국내 교환. */
  if (currentLang(deps) === 'en') return mountGlobalGiftExchange(container, deps);
  try { container.removeAttribute('data-i18n-skip'); } catch (e) { /* 무시 */ }
  const mk = deps.makeElement || ((tag, cls, txt) => { const e = document.createElement(tag); e.className = cls || ''; e.textContent = txt || ''; return e; });
  const mkBtn = deps.makeButton || ((label, cb, o = {}) => { const b = document.createElement('button'); b.type = 'button'; b.className = o.className || 'item'; b.textContent = label; b.disabled = !!o.disabled; b.addEventListener('click', cb); return b; });
  const mkP = deps.makeParagraph || ((text, cls = 'note') => { const p = document.createElement('p'); p.className = cls; p.textContent = text; return p; });
  const say = (msg) => { try { if (typeof deps.notify === 'function') deps.notify(msg); } catch (e) { /* 무시 */ } };
  const getSession = () => { try { return (deps.getSession && deps.getSession()) || {}; } catch (e) { return {}; } };
  const currentUser = () => getSession().user || null;

  const state = { loading: true, data: null, loadError: '', notice: '', confirmId: '', busy: '', result: null };

  function blockReason(d, p) {
    if (!d.configured) return '준비 중';
    if (d.degraded) return '잠시 뒤 다시';
    if (!d.loggedIn) return '기록 필요';
    const u = d.usage || { dayCount: 0, monthCount: 0, monthPoints: 0 };
    if (u.dayCount >= d.limits.dailyMax) return '오늘 한도 초과';
    if (u.monthCount >= d.limits.monthlyMax) return '이 달 한도 초과';
    if ((u.monthPoints || 0) + p.points > d.limits.monthlyMaxPoints) return '이 달 한도 초과';
    if (Number(d.balance || 0) < p.points) return '포인트 부족';
    return '';
  }

  function giftCard(rec, { fresh = false } = {}) {
    const box = mk('div', fresh ? 'item gift-result' : 'item');
    box.append(mk('strong', '', `${rec.emoji || '🎁'} ${rec.name} · ${fmtP(rec.points)}`));
    if (rec.status === 'issued') {
      if (fresh) box.append(mk('small', '', '기프티콘을 받았어요!'));
      const pin = mk('div', 'gift-pin', rec.pinNumber || '');
      box.append(pin);
      const row = mk('div', 'gift-actions');
      row.append(mkBtn('복사', () => { copyText(rec.pinNumber || '').then(() => say('기프티콘 번호를 복사했어요')); }, { className: 'pill' }));
      if (rec.couponViewUrl) row.append(mkBtn('사용 안내 보기', () => openExternal(rec.couponViewUrl), { className: 'pill' }));
      box.append(row);
      if (rec.validity && rec.validity.from && rec.validity.to) box.append(mk('small', '', `유효기간 ${rec.validity.from} ~ ${rec.validity.to}`));
      if (rec.orderNumber) box.append(mk('small', '', `주문번호 ${rec.orderNumber}`));
    } else if (rec.status === 'pending') {
      box.append(mk('small', '', '확인 중'));
    } else {
      box.append(mk('small', '', '발급 실패 · 포인트를 돌려드렸어요'));
    }
    return box;
  }

  function render() {
    container.replaceChildren();
    if (state.loading) { container.append(mkP('기프티콘 목록을 불러오고 있어요…')); return; }
    if (state.loadError && !state.data) {
      container.append(mkP(state.loadError));
      container.append(mkBtn('다시 불러오기', load, { className: 'primary' }));
      return;
    }
    const d = state.data;
    if (!d) return;

    if (state.result) container.append(giftCard(state.result, { fresh: true }));

    container.append(mk('div', 'metric', (d.loggedIn && !d.degraded) ? `내 포인트 ${fmtP(d.balance)}` : (d.degraded ? '내 포인트를 불러오지 못했어요' : '기록을 준비하고 있어요…')));
    if (d.degraded) {
      container.append(mkP('지금은 내 포인트를 불러오지 못했어요. 상품 목록만 먼저 보여 드려요. 잠시 뒤 다시 불러와 주세요.'));
      container.append(mkBtn('다시 불러오기', load, { className: 'primary' }));
    }
    if (d.loggedIn && d.usage) {
      const u = d.usage;
      container.append(mkP(`오늘 ${u.dayCount}/${d.limits.dailyMax}건, 이번 달 ${u.monthCount}/${d.limits.monthlyMax}건, 이번 달 ${fmtNum(u.monthPoints)}/${fmtNum(d.limits.monthlyMaxPoints)}P`));
    }
    const pv = Number(d.pointValueKrw) || 1;
    const sample = (d.products || []).find((p) => p.id === 'daiso-1000') || (d.products || [])[0];
    container.append(mkP(`1P = ${fmtNum(pv)}원 상당으로 계산해요.` + (sample ? ` 예: 다이소 1,000원권 = ${fmtP(sample.points)}` : '')));
    if (d.testMode) container.append(mkP('테스트 모드로 동작 중이에요 — 지금 받는 번호는 실제 매장에서 쓸 수 없는 시험용 번호예요.'));
    if (!d.configured) container.append(mkP('지금은 기프티콘 교환을 준비하고 있어요. 조금 뒤 다시 열어 주세요.'));
    if (!d.loggedIn) {
      container.append(mkBtn('기록 불러오기', async () => {
        try { if (typeof deps.ensureGuestSession === 'function') await deps.ensureGuestSession(); } catch (e) { /* 무시 */ }
        try { if (typeof deps.fetchProfile === 'function') await deps.fetchProfile(); } catch (e) { /* 무시 */ }
        load();
      }, { className: 'primary' }));
    }

    const list = mk('div', 'group');
    (d.products || []).forEach((p) => {
      const row = mk('div', 'item');
      row.append(mk('strong', '', `${p.emoji || '🎁'} ${p.name} · ${fmtP(p.points)}`));
      row.append(mk('small', '', `유효기간 ${p.validityDays}일 · 정가 ${fmtNum(p.priceKrw)}원`));
      const reason = blockReason(d, p);
      if (state.confirmId === p.id && !reason) {
        row.append(mkP('교환한 뒤에는 취소하거나 포인트로 되돌릴 수 없어요.', 'note'));
        const acts = mk('div', 'gift-actions');
        const busy = state.busy === p.id;
        acts.append(mkBtn(busy ? '교환하고 있어요…' : '네, 교환할게요', () => doRedeem(p), { className: 'primary', disabled: !!state.busy }));
        acts.append(mkBtn('취소', () => { state.confirmId = ''; render(); }, { className: 'pill', disabled: !!state.busy }));
        row.append(acts);
      } else if (reason) {
        row.append(mk('small', 'note', reason));
      } else {
        row.append(mkBtn('교환', () => { state.confirmId = p.id; state.result = null; render(); }, { className: 'primary', disabled: !!state.busy || !!state.confirmId }));
      }
      list.append(row);
    });
    container.append(list);

    const hist = d.history || [];
    if (d.loggedIn) {
      container.append(mk('div', 'metric', '내 교환 내역'));
      if (!hist.length) container.append(mkP('아직 교환한 기프티콘이 없어요.'));
      else {
        const hlist = mk('div', 'group');
        hist.forEach((rec) => hlist.append(giftCard(rec)));
        container.append(hlist);
      }
    }

    container.append(mkP('포인트는 현금으로 환불되지 않아요. 교환이 끝난 기프티콘은 취소·환불·재발급이 안 돼요(발급 실패 시 포인트는 자동으로 돌려드려요).'));
    container.append(mkP('유효기간 안에 사용해야 해요.'));
    if (state.notice) container.append(mkP(state.notice));
  }

  async function load() {
    state.loading = true;
    render();
    try {
      const d = await withDeadline(loadGiftCatalog(currentUser()), GIFT_EXCHANGE.catalogDeadlineMs);
      state.data = d; state.loadError = '';
    } catch (e) {
      state.loadError = (e && e.code === 'NETWORK') ? '연결이 잠시 끊겼어요. 다시 불러와 주세요.'
        : (e && e.code === 'TIMEOUT') ? '응답이 오지 않아요. 잠시 뒤 다시 시도해 주세요.'
        : (e && e.message) || '기프티콘 목록을 불러오지 못했어요.';
    } finally {
      /* 어떤 일이 있어도 로딩에서 빠져나와 [다시 불러오기] 를 보여 줍니다(2027-01-01 · 1.2.0). */
      state.loading = false;
      render();
    }
  }

  async function doRedeem(product) {
    if (state.busy) return;
    let user = currentUser();
    if (!user) {
      try { if (typeof deps.ensureGuestSession === 'function') await deps.ensureGuestSession(); } catch (e) { /* 무시 */ }
      user = currentUser();
    }
    if (!user) { say('지금은 기록을 준비하지 못했어요. 잠시 뒤 다시 시도해 주세요.'); return; }
    state.busy = product.id; state.notice = '';
    render();
    const requestId = newRequestId();
    let message = '';
    try {
      const r = await redeemGift(user, product.id, requestId);
      const data = r.data || {};
      if (r.status === 200 && data.ok && data.exchange) {
        state.result = data.exchange; state.confirmId = '';
        message = '🎁 기프티콘을 받았어요! 번호를 확인해 주세요.';
      } else if (r.status === 202 || data.pending) {
        state.confirmId = '';
        state.result = data.exchange || null;
        message = data.error || '발급 결과를 확인하고 있어요. 잠시 뒤 교환 내역에서 다시 확인해 주세요.';
      } else {
        state.confirmId = '';
        message = data.error || '교환하지 못했어요. 잠시 뒤 다시 시도해 주세요.';
      }
    } catch (e) {
      state.confirmId = '';
      message = '인터넷 연결을 확인해 주세요. 교환이 됐는지는 잠시 뒤 내역에서 다시 확인해 주세요.';
    }
    say(message);
    state.busy = '';
    try { if (typeof deps.fetchProfile === 'function') await deps.fetchProfile(); } catch (e) { /* 무시 */ }
    await load();
    state.notice = message; render();
  }

  load();
  return { reload: load, state };
}

/* ── English(Puffstar) 화면: 해외 기프트카드(Tremendous · 8개국) (2027-01-01) ───────────────
   · 한국어 화면의 다이소(aicon) 목록 대신 영어 화면에서만 이 화면을 그립니다(mountGiftExchange 가 갈라 줍니다).
   · 카탈로그는 서버 POST /api/tremendous-exchange {action:'catalog'} 응답 — allOffers(8개국 공개 목록)를 씁니다.
     (접속 나라가 한국이면 서버 route 는 domestic 이라 offers 는 비어 있고 allOffers 만 8개국 전체를 담아 옵니다.)
   · 교환 버튼은 서버 응답의 open 또는 sandboxAllowed 일 때만 살아납니다. 막히면 이유만 보여 줍니다.
   · 여기 적힌 문구는 data-i18n-skip 으로 i18n 자동 번역을 건너뛰고, L(ko, en)로 직접 씁니다(실제로는 en 만 그려집니다). */
export function mountGlobalGiftExchange(container, deps = {}) {
  if (!container) return null;
  const mk = deps.makeElement || ((tag, cls, txt) => { const e = document.createElement(tag); e.className = cls || ''; e.textContent = txt || ''; return e; });
  const mkBtn = deps.makeButton || ((label, cb, o = {}) => { const b = document.createElement('button'); b.type = 'button'; b.className = o.className || 'item'; b.textContent = label; b.disabled = !!o.disabled; b.addEventListener('click', cb); return b; });
  const mkP = deps.makeParagraph || ((text, cls = 'note') => { const p = document.createElement('p'); p.className = cls; p.textContent = text; return p; });
  const say = (msg) => { try { if (typeof deps.notify === 'function') deps.notify(msg); } catch (e) { /* 무시 */ } };
  const getSession = () => { try { return (deps.getSession && deps.getSession()) || {}; } catch (e) { return {}; } };
  const currentUser = () => getSession().user || null;
  const isEn = () => currentLang(deps) === 'en';
  const L = (ko, en) => (isEn() ? en : ko);
  try { container.setAttribute('data-i18n-skip', ''); } catch (e) { /* 무시 */ }

  const state = { loading: true, data: null, loadError: '', notice: '', confirmId: '', busy: '', result: null };

  function allOffers(d) {
    if (Array.isArray(d.allOffers) && d.allOffers.length) return d.allOffers;
    return Array.isArray(d.offers) ? d.offers : [];
  }
  /* 해외 교환을 지금 할 수 있는지 — 서버 응답의 open·sandboxAllowed 만 따릅니다(최종 판정은 서버). */
  function availability(d) {
    if (!d.configured) return { can: false, note: L('지금은 해외 기프트카드 교환을 준비하고 있어요. 조금 뒤 다시 열어 주세요.', 'Overseas gift card exchange is being prepared. Please check back soon.') };
    if (d.open) return { can: true, note: '' };
    if (d.sandboxAllowed) return { can: true, note: L('테스트(샌드박스) 모드예요 — 실제 돈은 결제되지 않고 받는 링크도 시험용이에요.', 'Test (sandbox) mode — no real money is charged and the link is for testing only.') };
    return { can: false, note: L('해외 기프트카드는 광고 수익이 확인되면 열려요. 지금은 나라별 상품만 미리 볼 수 있어요.', 'Overseas gift cards will open once ad revenue is confirmed. For now you can preview the gift cards by country.') };
  }
  function blockReason(d, o) {
    if (!d.configured) return L('준비 중', 'Coming soon');
    if (d.degraded) return L('잠시 뒤 다시', 'Try again shortly');
    if (!availability(d).can) return L('아직 교환할 수 없어요', 'Not available yet');
    if (!d.loggedIn) return L('기록 필요', 'Sign in first');
    const u = d.usage || {}, l = d.limits || {};
    if (Number(u.dayCount || 0) >= l.dailyMax) return L('오늘 한도 초과', 'Daily limit reached');
    if (Number(u.monthCount || 0) >= l.monthlyMax) return L('이 달 한도 초과', 'Monthly limit reached');
    const used = u.combinedMonthPoints != null ? Number(u.combinedMonthPoints) : Number(u.monthPoints || 0);
    if (used + Number(o.points || 0) > Number(l.monthlyMaxPoints || 0)) return L('이 달 한도 초과', 'Monthly limit reached');
    if (Number(d.balance || 0) < Number(o.points || 0)) return L('포인트 부족', 'Not enough points');
    return '';
  }
  /* 서버 오류 코드 → English 안내(서버 문구는 한국어라 코드로 바꿔 보여 줍니다) */
  const ERROR_EN = Object.freeze({
    NOT_MEMBER: 'Please load your record first.',
    ACCOUNT_TOO_NEW: 'Overseas gift cards are available for accounts more than 14 days old.',
    INSUFFICIENT_POINTS: 'Not enough points for this gift card.',
    LIMIT_DAILY: 'You already received an overseas gift card today.',
    LIMIT_MONTHLY_COUNT: "This month's overseas gift card limit is used up.",
    LIMIT_MONTHLY_POINTS: "This would go over this month's combined gift card limit.",
    GATE_CLOSED: 'Overseas gift cards will open once ad revenue is confirmed.',
    SANDBOX_NOT_ALLOWED: 'Overseas gift card exchange is in test mode right now.',
    FUNDING_LOW: 'Overseas gift cards are temporarily unavailable. Please try again later.',
    FUNDING_UNKNOWN: 'Overseas gift cards are temporarily unavailable. Please try again later.',
    OFFER_NOT_AVAILABLE: 'This gift card cannot be sent right now.',
    USE_DOMESTIC: 'In Korea, please switch to Korean to use domestic gift cards.',
  });
  const errorText = (data, fallback) => (data && data.code && ERROR_EN[data.code]) || fallback;

  function recordCard(rec, { fresh = false } = {}) {
    const d = state.data || {};
    const offer = allOffers(d).find((o) => o.id === rec.offerId);
    const title = offer ? `${offer.countryName || offer.country} · ${offer.label}` : (rec.offerId || 'Gift card');
    const box = mk('div', fresh ? 'item gift-result' : 'item');
    box.append(mk('strong', '', `🌍 ${title} · ${fmtP(rec.points)}`));
    if (rec.status === 'issued') {
      if (fresh) box.append(mk('small', '', L('기프트카드 링크를 받았어요!', 'You got your gift card link!')));
      if (rec.link) {
        box.append(mk('div', 'invite-link', rec.link));
        const row = mk('div', 'gift-actions');
        row.append(mkBtn(L('링크 열기', 'Open link'), () => openExternal(rec.link), { className: 'pill' }));
        row.append(mkBtn(L('복사', 'Copy'), () => { copyText(rec.link).then(() => say(L('기프트카드 링크를 복사했어요', 'Gift card link copied'))); }, { className: 'pill' }));
        box.append(row);
        if (rec.expiresAt) box.append(mk('small', '', L('유효기간 ', 'Valid until ') + String(rec.expiresAt).slice(0, 10)));
      }
      if (d.sandbox) box.append(mk('small', '', L('테스트(샌드박스) 링크예요 — 실제 금액은 결제되지 않았어요.', 'This is a sandbox test link — no real money was charged.')));
    } else if (rec.status === 'pending') {
      box.append(mk('small', '', L('확인 중', 'Checking')));
    } else {
      box.append(mk('small', '', L('발급 실패 · 포인트를 돌려드렸어요', 'Issue failed · points refunded')));
    }
    return box;
  }

  function render() {
    container.replaceChildren();
    if (state.loading) { container.append(mkP(L('해외 기프트카드를 불러오고 있어요…', 'Loading overseas gift cards…'))); return; }
    if (state.loadError && !state.data) {
      container.append(mkP(state.loadError));
      container.append(mkBtn(L('다시 불러오기', 'Try again'), load, { className: 'primary' }));
      return;
    }
    const d = state.data;
    if (!d) return;
    const av = availability(d);

    if (state.result) container.append(recordCard(state.result, { fresh: true }));

    container.append(mk('div', 'metric', (d.loggedIn && !d.degraded) ? `${L('내 포인트', 'My points')} ${fmtP(d.balance)}` : (d.degraded ? L('내 포인트를 불러오지 못했어요', 'Could not load your points') : L('기록을 준비하고 있어요…', 'Preparing your record…'))));
    if (d.degraded) {
      container.append(mkP(L('지금은 내 포인트를 불러오지 못했어요. 상품 목록만 먼저 보여 드려요. 잠시 뒤 다시 불러와 주세요.', 'Could not load your points right now. Here are the gift cards first — please try again shortly.')));
      container.append(mkBtn(L('다시 불러오기', 'Try again'), load, { className: 'primary' }));
    }
    if (d.loggedIn && d.usage) {
      const u = d.usage, l = d.limits || {};
      const used = u.combinedMonthPoints != null ? Number(u.combinedMonthPoints) : Number(u.monthPoints || 0);
      container.append(mkP(L(
        `오늘 ${u.dayCount || 0}/${l.dailyMax}건 · 이번 달 ${u.monthCount || 0}/${l.monthlyMax}건 · 이번 달 ${fmtNum(used)}/${fmtNum(l.monthlyMaxPoints)}P`,
        `Today ${u.dayCount || 0}/${l.dailyMax} · this month ${u.monthCount || 0}/${l.monthlyMax} · ${fmtNum(used)}/${fmtNum(l.monthlyMaxPoints)}P this month`
      )));
    }
    container.append(mkP(L('해외 기프트카드는 나라별로 준비돼 있어요. 받는 사람이 링크를 열어 그 나라에서 쓸 수 있는 기프트카드 중에서 골라요.', 'Overseas gift cards are available by country. The recipient opens the link and picks a gift card usable in that country.')));
    if (d.sandbox) container.append(mkP(L('지금은 해외 기프트카드 시험(샌드박스) 환경이에요 — 실제 돈은 결제되지 않아요.', 'Currently in the overseas gift card test (sandbox) environment — no real money is charged.')));
    if (av.note) container.append(mkP(av.note));
    if (!d.loggedIn) {
      container.append(mkBtn(L('기록 불러오기', 'Load my record'), async () => {
        try { if (typeof deps.ensureGuestSession === 'function') await deps.ensureGuestSession(); } catch (e) { /* 무시 */ }
        try { if (typeof deps.fetchProfile === 'function') await deps.fetchProfile(); } catch (e) { /* 무시 */ }
        load();
      }, { className: 'primary' }));
    }

    const list = mk('div', 'group');
    allOffers(d).forEach((o) => {
      const row = mk('div', 'item');
      row.append(mk('strong', '', `🌍 ${o.countryName} (${o.country}) · ${o.label} · ${fmtP(o.points)}`));
      row.append(mk('small', '', `${o.denomination} ${o.currency}`));
      if ((o.brands || []).length) row.append(mk('small', '', L('받는 사람이 고르는 기프트카드: ', 'Recipient chooses from: ') + o.brands.join(' · ')));
      const reason = blockReason(d, o);
      if (state.confirmId === o.id && !reason) {
        row.append(mkP(L('교환한 뒤에는 취소하거나 포인트로 되돌릴 수 없어요. 링크를 받는 사람에게 보내 주세요.', 'Once exchanged it cannot be cancelled or returned to points. Send the link to your recipient.'), 'note'));
        const acts = mk('div', 'gift-actions');
        const busy = state.busy === o.id;
        acts.append(mkBtn(busy ? L('교환하고 있어요…', 'Exchanging…') : L('네, 교환할게요', 'Yes, exchange'), () => doRedeem(o), { className: 'primary', disabled: !!state.busy }));
        acts.append(mkBtn(L('취소', 'Cancel'), () => { state.confirmId = ''; render(); }, { className: 'pill', disabled: !!state.busy }));
        row.append(acts);
      } else if (reason) {
        row.append(mk('small', 'note', reason));
      } else {
        row.append(mkBtn(L('교환', 'Exchange'), () => { state.confirmId = o.id; state.result = null; render(); }, { className: 'primary', disabled: !!state.busy || !!state.confirmId }));
      }
      list.append(row);
    });
    container.append(list);

    if (d.loggedIn) {
      container.append(mk('div', 'metric', L('내 해외 기프트카드', 'My overseas gift cards')));
      const hist = d.history || [];
      if (!hist.length) container.append(mkP(L('아직 받은 해외 기프트카드가 없어요.', 'No overseas gift cards yet.')));
      else {
        const hlist = mk('div', 'group');
        hist.forEach((rec) => hlist.append(recordCard(rec)));
        container.append(hlist);
      }
    }

    container.append(mkP(L('포인트는 현금으로 환불되지 않아요. 교환이 끝난 기프트카드는 취소·환불·재발급이 안 돼요(발급 실패 시 포인트는 자동으로 돌려드려요).', 'Points cannot be refunded for cash. Exchanged gift cards cannot be cancelled, refunded, or reissued (points are returned automatically if issuing fails).')));
    if (state.notice) container.append(mkP(state.notice));
  }

  async function load() {
    state.loading = true;
    render();
    try {
      const d = await withDeadline(loadGlobalCatalog(currentUser()), GIFT_EXCHANGE.catalogDeadlineMs);
      state.data = d; state.loadError = '';
    } catch (e) {
      state.loadError = (e && e.code === 'NETWORK') ? L('연결이 잠시 끊겼어요. 다시 불러와 주세요.', 'The connection dropped for a moment. Please try again.')
        : (e && e.code === 'TIMEOUT') ? L('응답이 오지 않아요. 잠시 뒤 다시 시도해 주세요.', 'No response. Please try again in a moment.')
        : (e && e.message) || L('해외 기프트카드 정보를 불러오지 못했어요.', 'Could not load overseas gift card information.');
    } finally {
      /* 실패해도 반드시 로딩을 끝내고 [다시 불러오기] 를 보여 줍니다(2027-01-01 · 1.2.0). */
      state.loading = false;
      render();
    }
  }

  async function doRedeem(offer) {
    if (state.busy) return;
    let user = currentUser();
    if (!user) {
      try { if (typeof deps.ensureGuestSession === 'function') await deps.ensureGuestSession(); } catch (e) { /* 무시 */ }
      user = currentUser();
    }
    if (!user) { say(L('지금은 기록을 준비하지 못했어요. 잠시 뒤 다시 시도해 주세요.', 'Could not prepare your record. Please try again in a moment.')); return; }
    state.busy = offer.id; state.notice = '';
    render();
    const requestId = newRequestId();
    let message = '';
    try {
      const r = await redeemGlobalGift(user, offer.id, requestId);
      const data = r.data || {};
      if (r.status === 200 && data.ok && data.exchange) {
        state.result = data.exchange; state.confirmId = '';
        message = L('🎁 해외 기프트카드 링크를 받았어요! 받는 사람에게 보내 주세요.', '🎁 You got the overseas gift card link! Send it to your recipient.');
      } else if (r.status === 202 || data.pending) {
        state.confirmId = ''; state.result = data.exchange || null;
        message = L('주문 결과를 확인하고 있어요. 잠시 뒤 내역에서 다시 확인해 주세요.', 'We are confirming your order. Please check your history shortly.');
      } else {
        state.confirmId = '';
        message = errorText(data, L('교환하지 못했어요. 잠시 뒤 다시 시도해 주세요.', 'Could not exchange. Please try again in a moment.'));
      }
    } catch (e) {
      state.confirmId = '';
      message = L('인터넷 연결을 확인해 주세요. 교환이 됐는지는 잠시 뒤 내역에서 다시 확인해 주세요.', 'Please check your internet connection. Check your history in a moment to see if it went through.');
    }
    say(message);
    state.busy = '';
    try { if (typeof deps.fetchProfile === 'function') await deps.fetchProfile(); } catch (e) { /* 무시 */ }
    await load();
    state.notice = message; render();
  }

  load();
  return { reload: load, state, offers: () => allOffers(state.data || {}) };
}
