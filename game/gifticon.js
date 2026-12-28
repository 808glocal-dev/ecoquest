/* 뽀송별 포인트 기프티콘 교환 (2026-12-29) — 웹 game/ 과 앱 www/ 에 같은 파일입니다.
   ──────────────────────────────────────────────────────────────────────
   · 모은 포인트로 다이소·CU·올리브영·투썸플레이스·GS차지비·샐러디 기프티콘(PIN)을 받습니다.
   · 상품 목록·교환가(P)·한도는 서버(ecoquest/api/aicon-exchange.js · lib/aicon-products.js)가 정하고,
     이 화면은 그 목록을 받아 그립니다. 숫자를 여기에 적지 않습니다.
   · 포인트 차감·복구는 서버 트랜잭션으로만 합니다. 이 화면은 요청을 보내고 결과를 보여 줄 뿐입니다.
   · 같은 교환을 다시 보내도 두 번 차감되지 않도록 요청마다 requestId 를 하나 만들어 보냅니다.
   · 받은 PIN 은 교환 내역에 남아 다시 볼 수 있고, 사용 안내·바코드는 couponViewUrl(쿠폰 확인 페이지)에서 봅니다. */
export const GIFT_EXCHANGE = Object.freeze({
  apiUrl: 'https://eco-quest.kr/api/aicon-exchange',
  requestTimeoutMs: 30000,
});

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

async function postGift(user, body) {
  const headers = { 'Content-Type': 'application/json' };
  if (user && typeof user.getIdToken === 'function') {
    try { const token = await user.getIdToken(); if (token) headers.Authorization = 'Bearer ' + token; } catch (e) { /* 토큰 없이: catalog 만 열림 */ }
  }
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => { try { ctrl.abort(); } catch (e) { /* 무시 */ } }, GIFT_EXCHANGE.requestTimeoutMs) : null;
  try {
    const res = await fetch(GIFT_EXCHANGE.apiUrl, {
      method: 'POST', headers, body: JSON.stringify(body || {}),
      ...(ctrl ? { signal: ctrl.signal } : {}),
    });
    let data = {}; try { data = await res.json(); } catch (e) { /* 본문 없음 */ }
    return { status: res.status, ok: !!res.ok, data: data && typeof data === 'object' ? data : {} };
  } finally { if (timer) clearTimeout(timer); }
}

/* 상품 목록(+로그인했으면 내 포인트·사용량·교환 내역) */
export async function loadGiftCatalog(user) {
  const r = await postGift(user, { action: 'catalog' });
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

/* 지갑 · 기프티콘 교환 화면을 container 에 그립니다.
   deps: makeElement · makeButton · makeParagraph · notify · getSession · ensureGuestSession · fetchProfile */
export function mountGiftExchange(container, deps = {}) {
  if (!container) return null;
  const mk = deps.makeElement || ((tag, cls, txt) => { const e = document.createElement(tag); e.className = cls || ''; e.textContent = txt || ''; return e; });
  const mkBtn = deps.makeButton || ((label, cb, o = {}) => { const b = document.createElement('button'); b.type = 'button'; b.className = o.className || 'item'; b.textContent = label; b.disabled = !!o.disabled; b.addEventListener('click', cb); return b; });
  const mkP = deps.makeParagraph || ((text, cls = 'note') => { const p = document.createElement('p'); p.className = cls; p.textContent = text; return p; });
  const say = (msg) => { try { if (typeof deps.notify === 'function') deps.notify(msg); } catch (e) { /* 무시 */ } };
  const getSession = () => { try { return (deps.getSession && deps.getSession()) || {}; } catch (e) { return {}; } };
  const currentUser = () => getSession().user || null;

  const state = { loading: true, data: null, loadError: '', notice: '', confirmId: '', busy: '', result: null };

  function blockReason(d, p) {
    if (!d.configured) return '준비 중';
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

    container.append(mk('div', 'metric', d.loggedIn ? `내 포인트 ${fmtP(d.balance)}` : '기록을 준비하고 있어요…'));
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
      const d = await loadGiftCatalog(currentUser());
      state.data = d; state.loadError = '';
    } catch (e) {
      state.loadError = (e && e.message) || '기프티콘 목록을 불러오지 못했어요.';
    }
    state.loading = false;
    render();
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
