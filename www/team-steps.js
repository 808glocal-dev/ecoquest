/* 뽀송별 팀 걷기 (2027-01-01 · 1.2.0, feat/team-steps-120) — 웹 game/ 과 앱 www/ 에 같은 파일입니다.
   ─────────────────────────────────────────────────────────────────────────────
   · 최대 50명이 오늘 걸음을 합산해 10k / 20k / 30k / 40k / 50k 5구간을 넘기면 팀원 각자 구간당 +1P (하루 최대 +5P).
   · 모임 이름: 만들 때 직접 짓고(2~20자, 빈 값이면 '우리 걷기 모임'), 방장은 헤더의 '이름 수정'으로 바꿉니다(team_rename).
     앱에서 보상형 광고를 보면 구간마다 +1P 더 (구간당 하루 한 번 · 광고 1회 지급 1P 라 eCPM 대비 흑자).
   · 팀원에게 박수(👏) — 1일 1회 · 상대 1명당 1번, 포인트 없음.
   · 서버는 기존 api/pposong-steps.js 한 함수 안 team_* action 입니다(Vercel Hobby 12함수 유지 · 새 api 파일 없음).
   · 클라이언트는 포인트를 직접 쓰지 않습니다. 적립·정원·중복 수령 방지는 서버 트랜잭션에서만 합니다.
   · 숫자(TEAM_REWARD)는 서버 api/pposong-steps.js 의 TEAM 과 같아야 합니다.
   · 초대 링크: https://eco-quest.kr/game/?team=CODE (기존 ?ref= 초대 코드와 함께 와도 각각 따로 처리됩니다)
   ───────────────────────────────────────────────────────────────────────────── */

export const TEAM_REWARD = Object.freeze({
  maxMembers: 50,
  nameMin: 2,
  nameMax: 20,
  nameDefault: '우리 걷기 모임',
  codeLength: 6,
  codeAlphabet: 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', // 헷갈리는 0·O·1·I 는 뺍니다
  adBonus: 1,            // 광고 시청 시 구간마다 +1P 더
  dailyCap: 30000,       // 개인 하루 신고 상한(서버 STEP.dailyCap 과 같음)
  milestones: Object.freeze([
    Object.freeze({ steps: 10000, points: 1 }),
    Object.freeze({ steps: 20000, points: 1 }),
    Object.freeze({ steps: 30000, points: 1 }),
    Object.freeze({ steps: 40000, points: 1 }),
    Object.freeze({ steps: 50000, points: 1 }),
  ]),
  apiUrl: 'https://eco-quest.kr/api/pposong-steps',
  pendingKey: 'pposong.team.pending',
  handledKey: 'pposong.team.handled',
  urlBase: 'https://eco-quest.kr/game/',
});

const fmt = (n) => (Number(n) || 0).toLocaleString('ko-KR');

/* ── 순수 도우미(테스트에서 그대로 부릅니다) ───────────────────────────────── */
export function normalizeTeamCode(raw) {
  const s = String(raw == null ? '' : raw).trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  return /^[A-Z0-9]{4,12}$/.test(s) ? s : '';
}
export function teamInviteLink(code) {
  const c = normalizeTeamCode(code);
  return c ? TEAM_REWARD.urlBase + '?team=' + encodeURIComponent(c) : '';
}
/* 모임 이름 정리(서버 cleanTeamName 과 같은 규칙): HTML/제어문자 제거 · 공백 정리 · 20자까지 */
export function cleanTeamName(raw) {
  return [...String(raw == null ? '' : raw)
    .replace(/<[^>]*>/g, '')                 // HTML 태그는 통째로 버림
    .replace(/\s+/g, ' ')                     // 탭·줄바꿈·여러 공백은 한 칸으로
    .replace(/[\u0000-\u001f\u007f<>]/g, '')  // 남은 꺾쇠·제어문자 제거
    .trim()]
    .slice(0, TEAM_REWARD.nameMax).join('').trim();
}
/* 팀원 정렬: 걸음 수 내림차순(같으면 나 먼저, 그다음 이름순) */
export function sortTeamMembers(list) {
  return (Array.isArray(list) ? list.slice() : []).sort((a, b) =>
    ((Number(b.steps) || 0) - (Number(a.steps) || 0))
    || (Number(!!b.isMe) - Number(!!a.isMe))
    || String(a.name || '').localeCompare(String(b.name || ''), 'ko'));
}
/* 2~20자면 정리된 이름, 아니면 빈 문자열 */
export function validTeamName(raw) {
  const s = cleanTeamName(raw);
  const n = [...s].length;
  return n >= TEAM_REWARD.nameMin && n <= TEAM_REWARD.nameMax ? s : '';
}
/* 주소의 ?team= 값(또는 임의의 쿼리 문자열)에서 팀 코드를 읽습니다. */
export function readTeamCode(search) {
  try {
    const params = new URLSearchParams(String(search == null ? '' : search));
    return normalizeTeamCode(params.get('team'));
  } catch (e) { return ''; }
}
export function teamShareMessage(lang = 'ko') {
  if (String(lang || '').toLowerCase().startsWith('en')) {
    return 'Walk together on Puffstar 👥 Join my team — every 10k~50k team steps gives +1P, and more with a quick ad!';
  }
  return '뽀송별에서 같이 걸어요 👥 내 팀에 합류해요 — 팀 걸음 10k·20k·30k·40k·50k 구간마다 +1P!';
}
/* 오늘 팀 합산 걸음과 구간별 수령 상태 계산(화면·테스트 공용) */
export function sumTeamProgress(totalSteps, { claimed = [], doubled = [] } = {}) {
  const total = Math.max(0, Math.floor(Number(totalSteps) || 0));
  const cList = (Array.isArray(claimed) ? claimed : []).map(Number);
  const dList = (Array.isArray(doubled) ? doubled : []).map(Number);
  const reached = TEAM_REWARD.milestones.filter(m => total >= m.steps);
  const unclaimed = reached.filter(m => !cList.includes(m.steps));
  const adAvailable = reached.filter(m => cList.includes(m.steps) && !dList.includes(m.steps));
  const next = TEAM_REWARD.milestones.find(m => total < m.steps) || null;
  return {
    total,
    reachedCount: reached.length,
    unclaimed: unclaimed.map(m => m.steps),
    claimablePoints: unclaimed.reduce((a, m) => a + m.points, 0),
    adAvailable: adAvailable.map(m => m.steps),
    adCount: adAvailable.length,
    earnedPoints: reached.reduce((a, m) => a + (cList.includes(m.steps) ? m.points : 0) + (dList.includes(m.steps) ? TEAM_REWARD.adBonus : 0), 0),
    next: next ? { steps: next.steps, left: next.steps - total } : null,
  };
}
/* 밀려 있던 초대 코드(?team=)를 이 기기에 저장해 두었다가 합류 때 한 번만 씁니다. */
export function savePendingTeamCode(code) {
  const c = normalizeTeamCode(code);
  if (!c) return '';
  try {
    if (localStorage.getItem(TEAM_REWARD.handledKey) === c) return '';
    localStorage.setItem(TEAM_REWARD.pendingKey, c);
  } catch (e) { /* 저장 못 해도 화면은 계속 */ }
  return c;
}
export function pendingTeamCode() {
  try { return normalizeTeamCode(localStorage.getItem(TEAM_REWARD.pendingKey)); } catch (e) { return ''; }
}
export function clearPendingTeamCode(code) {
  try {
    localStorage.removeItem(TEAM_REWARD.pendingKey);
    if (code) localStorage.setItem(TEAM_REWARD.handledKey, normalizeTeamCode(code));
  } catch (e) { /* 무시 */ }
}

/* ── 상태(모듈 하나로 공유) ─────────────────────────────────────────────── */
let state = { loaded: false, loading: false, day: '', team: null, members: [], recent: null };
const listeners = new Set();
export function onTeamState(fn) { listeners.add(fn); return () => listeners.delete(fn); }
/* 1.3.0: 팀원에게 박수를 보낸 순간을 화면(main.js)이 알 수 있게 두는 작은 훅 — 요정 대사(나눔 요정)에 씁니다. */
export const teamHooks = { clap: null };
export function fireTeamHook(name, ...args) { const fn = teamHooks[name]; if (typeof fn !== 'function') return null; try { return fn(...args); } catch (e) { return null; } }
export function getTeamState() {
  return {
    loaded: state.loaded, loading: state.loading, day: state.day,
    team: state.team ? { ...state.team, milestones: (state.team.milestones || []).map(m => ({ ...m })) } : null,
    members: state.members.map(m => ({ ...m })),
    recent: state.recent ? { ...state.recent } : null,
  };
}
function applyView(view) {
  if (!view || typeof view !== 'object') return;
  state = {
    loaded: true, loading: false, day: String(view.day || state.day || ''),
    team: view.team ? {
      id: String(view.team.id || ''), code: String(view.team.code || ''), name: String(view.team.name || TEAM_REWARD.nameDefault),
      steps: Math.max(0, Number(view.team.steps) || 0),
      members: Number(view.team.members) || 0, maxMembers: Number(view.team.maxMembers) || TEAM_REWARD.maxMembers,
      isOwner: !!view.team.isOwner,
      milestones: (view.team.milestones || []).map(m => ({
        steps: Number(m.steps) || 0, points: Number(m.points) || 0,
        reached: !!m.reached, claimed: !!m.claimed, doubled: !!m.doubled,
      })),
      claimedPoints: Number(view.team.claimedPoints) || 0,
    } : null,
    members: sortTeamMembers(Array.isArray(view.members) ? view.members.map(m => ({
      uid: String(m.uid || ''), name: String(m.name || '여행자'), steps: Math.max(0, Number(m.steps) || 0),
      isMe: !!m.isMe, clapped: !!m.clapped, clapsReceived: Number(m.clapsReceived) || 0,
    })) : []),
    recent: view.recent ? { uid: String(view.recent.uid || ''), name: String(view.recent.name || ''), delta: Number(view.recent.delta) || 0, isMe: !!view.recent.isMe } : null,
  };
  emit();
}
function resetTeamView() { applyView({ day: state.day, team: null, members: [], recent: null }); }
function emit() { const s = getTeamState(); listeners.forEach(f => { try { f(s); } catch (e) { /* 무시 */ } }); }

/* ── 서버 통신(api/pposong-steps.js) ─────────────────────────────────────── */
function newClaimId() {
  try { if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID().replace(/-/g, ''); } catch (e) { /* 무시 */ }
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}
async function postTeam(user, body) {
  const token = await user.getIdToken();
  const res = await fetch(TEAM_REWARD.apiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: JSON.stringify(body || {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || '팀 요청에 실패했어요'), { status: res.status });
  return data;
}
export async function refreshTeam(user) {
  if (!user || !user.uid) { resetTeamView(); return getTeamState(); }
  try {
    const r = await postTeam(user, { action: 'team_status' });
    applyView(r);
  } catch (e) {
    /* 네트워크가 잠깐 끊겨도 화면은 마지막 상태를 지킵니다. */
  }
  return getTeamState();
}
export async function createTeam(user, name) {
  const r = await postTeam(user, { action: 'team_create', ...(name ? { name } : {}) });
  applyView(r);
  return r;
}
export async function renameTeam(user, name) {
  const r = await postTeam(user, { action: 'team_rename', name });
  applyView(r);
  return r;
}
export async function joinTeam(user, code) {
  const r = await postTeam(user, { action: 'team_join', code: normalizeTeamCode(code) });
  applyView(r);
  return r;
}
export async function leaveTeam(user) {
  const r = await postTeam(user, { action: 'team_leave' });
  resetTeamView();
  return r;
}
export async function clapTeam(user, targetUid) {
  const r = await postTeam(user, { action: 'team_clap', targetUid });
  applyView(r);
  return r;
}
export async function claimTeam(user, milestone) {
  const body = { action: 'team_claim', ...(milestone ? { milestone: Number(milestone) } : {}) };
  const r = await postTeam(user, body);
  applyView(r);
  return r;
}
export async function claimTeamAd(user, milestone, claimId) {
  const r = await postTeam(user, { action: 'team_claim', milestone: Number(milestone), claimId: claimId || newClaimId() });
  applyView(r);
  return r;
}

/* ── 화면(걸음 적립 패널 맨 위 '팀 걷기' 칸) ─────────────────────────────── */
function copyText(text) {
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

export function mountTeamSection(container, deps = {}) {
  if (!container) return null;
  const d = deps || {};
  const mk = d.makeElement || ((tag, cls, txt) => { const e = document.createElement(tag); e.className = cls || ''; e.textContent = txt || ''; return e; });
  const mkBtn = d.makeButton || ((label, cb, o = {}) => { const b = document.createElement('button'); b.type = 'button'; b.className = o.className || 'item'; b.textContent = label; b.disabled = !!o.disabled; b.addEventListener('click', cb); return b; });
  const say = (msg) => { try { if (typeof d.notify === 'function') d.notify(msg); } catch (e) { /* 무시 */ } };
  const ensureUser = async () => {
    try {
      let u = d.getSession ? (d.getSession() || {}).user : null;
      if (u) return u;
      const fn = d.ensureUser || d.ensureGuestSession || d.login;
      if (typeof fn === 'function') await fn();
      return d.getSession ? (d.getSession() || {}).user : null;
    } catch (e) { return null; }
  };
  const adOn = () => { try { return typeof d.adRewardAvailable === 'function' ? !!d.adRewardAvailable() : false; } catch (e) { return false; } };
  const pop = (title, sub) => { try { if (typeof d.popReward === 'function') d.popReward(title, sub); } catch (e) { /* 무시 */ } };

  container.replaceChildren();
  const wrap = mk('div', 'team-panel');

  /* ── 팀이 없을 때: 만들기 / 코드로 합류 ── */
  const intro = mk('div', 'team-intro');
  intro.append(mk('strong', 'team-intro-title', '👥 팀 걷기'));
  intro.append(mk('small', 'team-intro-sub', '최대 50명이 오늘 걸음을 합쳐 10k·20k·30k·40k·50k 구간마다 +1P를 받아요.'));
  const joinRow = mk('div', 'row team-join-row');
  const codeInput = document.createElement('input');
  codeInput.type = 'text'; codeInput.inputMode = 'text'; codeInput.autocapitalize = 'characters'; codeInput.autocomplete = 'off';
  codeInput.maxLength = 12; codeInput.className = 'steps-input team-code-input'; codeInput.placeholder = '팀 코드 6자리';
  codeInput.setAttribute('aria-label', '팀 코드');
  const joinBtn = mkBtn('합류', () => doJoin(), { className: 'primary team-join-btn' });
  joinRow.append(codeInput, joinBtn);
  const createRow = mk('div', 'row team-create-row');
  const nameInput = document.createElement('input');
  nameInput.type = 'text'; nameInput.autocomplete = 'off';
  nameInput.maxLength = TEAM_REWARD.nameMax; nameInput.className = 'steps-input team-name-input';
  nameInput.placeholder = '예: 서울 산책 모임';
  nameInput.setAttribute('aria-label', '모임 이름');
  nameInput.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); doCreate(); } });
  const createBtn = mkBtn('팀 만들기', () => doCreate(), { className: 'primary team-create-btn' });
  createRow.append(nameInput, createBtn);
  intro.append(joinRow, createRow);
  intro.append(mk('small', 'team-intro-note', '팀을 만들면 초대 링크를 복사해 친구에게 보낼 수 있어요. 링크로 들어오면 바로 합류돼요.'));
  wrap.append(intro);

  /* ── 팀이 있을 때: 모임 이름 헤더 + 합산 걸음 + 팀 보상 바 + 내 팀 ── */
  const teamBox = mk('div', 'team-box');
  const teamHead = mk('div', 'team-head');
  const teamTitle = mk('strong', 'team-title', '');
  const renameBtn = mkBtn('이름 수정', () => startRename(), { className: 'team-rename-btn' });
  teamHead.append(teamTitle, renameBtn);
  const renameRow = mk('div', 'row team-rename-row');
  const renameInput = document.createElement('input');
  renameInput.type = 'text'; renameInput.autocomplete = 'off';
  renameInput.maxLength = TEAM_REWARD.nameMax; renameInput.className = 'steps-input team-rename-input';
  renameInput.placeholder = '예: 서울 산책 모임';
  renameInput.setAttribute('aria-label', '모임 이름');
  renameInput.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') { ev.preventDefault(); doRename(); }
    else if (ev.key === 'Escape') { ev.preventDefault(); cancelRename(); }
  });
  const renameSave = mkBtn('저장', () => doRename(), { className: 'primary team-rename-save' });
  const renameCancel = mkBtn('취소', () => cancelRename(), { className: 'team-rename-cancel' });
  renameRow.append(renameInput, renameSave, renameCancel);
  renameRow.hidden = true;
  teamBox.append(teamHead, renameRow);
  const hero = mk('div', 'team-hero');
  hero.append(mk('small', 'team-hero-lbl', '오늘 함께 걸은 걸음 수'));
  const bigRow = mk('div', 'team-big');
  const bigNum = mk('strong', '', '0');
  const bigUnit = mk('span', '', '걸음');
  bigRow.append(bigNum, bigUnit);
  hero.append(bigRow);
  const recentLine = mk('div', 'team-recent', '');
  hero.append(recentLine);
  teamBox.append(hero);

  const reward = mk('div', 'team-reward');
  const rewardHead = mk('div', 'team-reward-head');
  rewardHead.append(mk('strong', '', '팀 보상'));
  const maxTag = mk('span', 'team-max', '하루 최대 +5P');
  rewardHead.append(maxTag);
  reward.append(rewardHead);
  const badges = mk('div', 'team-badges');
  const badgeRefs = TEAM_REWARD.milestones.map(m => {
    const cell = mk('div', 'team-badge');
    const circle = mk('div', 'team-badge-circle', String(m.steps / 1000));
    const label = mk('span', 'team-badge-label', `${m.steps / 1000}k`);
    const adSlot = mk('div', 'team-badge-ad');
    cell.append(circle, label, adSlot);
    badges.append(cell);
    return { goal: m, cell, circle, label, adSlot };
  });
  reward.append(badges);
  const claimSlot = mk('div', 'team-claim-slot');
  reward.append(claimSlot);
  teamBox.append(reward);

  const membersBox = mk('div', 'team-members');
  const membersHead = mk('div', 'team-members-head');
  membersHead.append(mk('strong', '', '내 팀'));
  membersHead.append(mk('small', '', '팀원 걸음 수가 내 보상에 더해져요'));
  membersBox.append(membersHead);
  const memberList = mk('div', 'team-member-list');
  membersBox.append(memberList);
  const teamFoot = mk('div', 'team-foot');
  const footRow = mk('div', 'row team-foot-row');
  const copyBtn = mkBtn('🔗 초대 링크 복사', () => doCopy(), { className: 'team-share-btn' });
  const shareBtn = mkBtn('📤 공유', () => doShare(), { className: 'team-share-btn' });
  const leaveBtn = mkBtn('팀 나가기', () => doLeave(), { className: 'team-leave-btn' });
  footRow.append(copyBtn, shareBtn, leaveBtn);
  const teamCodeLine = mk('small', 'team-code-line', '');
  teamFoot.append(footRow, teamCodeLine);
  membersBox.append(teamFoot);
  teamBox.append(membersBox);
  wrap.append(teamBox);
  container.append(wrap);

  let busy = false, leaveArmed = false, leaveTimer = null, renaming = false;
  let lastState = getTeamState();

  function recentText(s) {
    if (!s.team) return '';
    if (!s.recent || !(s.recent.delta > 0)) return '오늘 함께 걸음을 모으고 있어요. 팀원이 걸으면 여기에 바로 보여요.';
    const who = s.recent.isMe ? '내가' : `${s.recent.name}님이`;
    return `${who} 방금 ${fmt(s.recent.delta)}걸음 추가했어요`;
  }

  function render() {
    if (!wrap.isConnected) return;
    const s = lastState = getTeamState();
    const hasTeam = !!s.team;
    intro.hidden = hasTeam;
    teamBox.hidden = !hasTeam;
    if (!hasTeam) {
      renaming = false;
      joinBtn.disabled = busy; createBtn.disabled = busy; nameInput.disabled = busy;
      renameRow.hidden = true;
      return;
    }

    /* 상단 헤더: '모임 이름 · N/50명' + 방장에게만 '이름 수정' */
    teamHead.hidden = false;
    teamTitle.textContent = `${s.team.name} · ${s.team.members}/${s.team.maxMembers}명`;
    renameBtn.hidden = !s.team.isOwner;
    renameBtn.disabled = busy || renaming;
    renameRow.hidden = !renaming;
    renameInput.disabled = busy;
    renameSave.disabled = busy;
    renameCancel.disabled = busy;

    bigNum.textContent = fmt(s.team.steps);
    recentLine.textContent = recentText(s);
    recentLine.classList.toggle('has-recent', !!(s.recent && s.recent.delta > 0));

    const claimedList = s.team.milestones.filter(m => m.claimed).map(m => m.steps);
    const doubledList = s.team.milestones.filter(m => m.doubled).map(m => m.steps);
    const prog = sumTeamProgress(s.team.steps, { claimed: claimedList, doubled: doubledList });
    maxTag.textContent = `하루 최대 +${TEAM_REWARD.milestones.reduce((a, m) => a + m.points, 0)}P`;

    badgeRefs.forEach(ref => {
      const st = s.team.milestones.find(m => m.steps === ref.goal.steps) || { reached: false, claimed: false, doubled: false };
      ref.cell.classList.toggle('reached', !!st.reached);
      ref.cell.classList.toggle('claimed', !!st.claimed);
      ref.cell.classList.toggle('doubled', !!st.doubled);
      ref.circle.textContent = st.reached ? '✓' : String(ref.goal.steps / 1000);
      ref.adSlot.replaceChildren();
      if (st.claimed && !st.doubled && adOn()) {
        const b = mkBtn('📺 +1P', (ev) => { if (ev) ev.stopPropagation(); runAd(ref.goal.steps, b); }, { className: 'team-ad-btn' });
        b.setAttribute('aria-label', `${ref.goal.steps}걸음 구간 광고 보고 +1P 더 받기`);
        ref.adSlot.append(b);
      } else if (st.claimed && st.doubled) {
        ref.adSlot.append(mk('span', 'team-ad-done', '2배'));
      }
    });

    claimSlot.replaceChildren();
    if (prog.claimablePoints > 0) {
      const b = mkBtn(`🎁 오늘 +${prog.claimablePoints}P 받기`, () => doClaim(), { className: 'primary team-claim-btn' });
      b.disabled = busy;
      claimSlot.append(b);
    } else {
      const line = mk('div', 'team-claimed-line', '');
      if (prog.reachedCount > 0) line.textContent = `오늘 ${prog.earnedPoints}P 받았어요`;
      else if (prog.next) line.textContent = `팀 목표 ${fmt(prog.next.steps)}걸음까지 ${fmt(prog.next.left)}걸음 남았어요`;
      else line.textContent = `오늘 ${prog.earnedPoints}P 받았어요`;
      claimSlot.append(line);
    }

    memberList.replaceChildren();
    s.members.forEach(m => {
      const row = mk('div', 'team-member');
      if (m.isMe) row.classList.add('me');
      const avatar = mk('span', 'team-avatar', String(m.name || '?').slice(0, 1));
      const info = mk('div', 'team-member-info');
      const nameRow = mk('div', 'team-member-name');
      nameRow.append(mk('strong', '', m.name));
      if (m.isMe) nameRow.append(mk('span', 'team-me-tag', '(나)'));
      const steps = mk('small', '', `${fmt(m.steps)}걸음`);
      info.append(nameRow, steps);
      row.append(avatar, info);
      if (!m.isMe) {
        const clap = mkBtn(m.clapsReceived > 0 ? `👏 ${m.clapsReceived}` : '👏', () => doClap(m.uid), { className: 'team-clap-btn' });
        if (m.clapped) { clap.classList.add('clapped'); clap.disabled = true; clap.title = '오늘 박수를 보냈어요'; }
        clap.setAttribute('aria-label', `${m.name}님에게 박수 보내기${m.clapped ? ' (오늘 완료)' : ''}`);
        if (busy) clap.disabled = true;
        row.append(clap);
      } else if (m.clapsReceived > 0) {
        row.append(mk('span', 'team-claps-got', `👏 ${m.clapsReceived}`));
      }
      memberList.append(row);
    });

    teamCodeLine.textContent = `팀 코드 ${s.team.code}`;
    copyBtn.disabled = busy || !s.team.code; shareBtn.disabled = busy || !s.team.code;
    leaveBtn.textContent = leaveArmed ? '한 번 더 누르면 나가요' : '팀 나가기';
    leaveBtn.classList.toggle('armed', leaveArmed);
    leaveBtn.disabled = busy;
  }

  async function withBusy(fn) {
    if (busy) return;
    busy = true; render();
    try { return await fn(); }
    finally { busy = false; render(); }
  }

  async function doCreate() {
    const cleaned = cleanTeamName(nameInput.value);
    if (cleaned && [...cleaned].length < TEAM_REWARD.nameMin) { say('모임 이름은 2~20자로 지어 주세요.'); return; }
    const teamName = cleaned || TEAM_REWARD.nameDefault;
    await withBusy(async () => {
      const u = await ensureUser();
      if (!u) { say('지금은 기록을 준비하지 못했어요. 잠시 뒤 다시 시도해 주세요.'); return; }
      try {
        await createTeam(u, teamName);
        nameInput.value = '';
        say('👥 팀을 만들었어요! 초대 링크를 복사해 친구에게 보내 보세요.');
      } catch (e) { say((e && e.message) || '팀을 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.'); }
    });
  }
  function startRename() {
    const t = getTeamState().team;
    if (!t || !t.isOwner) return;
    renaming = true;
    renameInput.value = t.name || '';
    render();
    try { renameInput.focus(); renameInput.select(); } catch (e) { /* 무시 */ }
  }
  function cancelRename() {
    renaming = false;
    render();
  }
  async function doRename() {
    const cleaned = cleanTeamName(renameInput.value);
    if ([...cleaned].length < TEAM_REWARD.nameMin) { say('모임 이름은 2~20자로 지어 주세요.'); return; }
    await withBusy(async () => {
      const u = await ensureUser();
      if (!u) { say('지금은 기록을 준비하지 못했어요. 잠시 뒤 다시 시도해 주세요.'); return; }
      try {
        await renameTeam(u, cleaned);
        renaming = false;
        say('모임 이름을 바꿨어요.');
      } catch (e) { say((e && e.message) || '모임 이름을 바꾸지 못했어요. 잠시 뒤 다시 시도해 주세요.'); }
    });
  }
  async function doJoin(codeArg) {
    await withBusy(async () => {
      const raw = codeArg !== undefined ? codeArg : codeInput.value;
      const code = normalizeTeamCode(raw);
      if (!code) { say('팀 코드를 확인해 주세요.'); return; }
      const u = await ensureUser();
      if (!u) { say('지금은 기록을 준비하지 못했어요. 잠시 뒤 다시 시도해 주세요.'); return; }
      try {
        const r = await joinTeam(u, code);
        codeInput.value = '';
        say(r.already ? '이미 이 팀에 들어 있어요.' : `👥 팀에 합류했어요! 오늘 함께 ${fmt((r.team && r.team.steps) || 0)}걸음 걸었어요.`);
      } catch (e) { say((e && e.message) || '팀에 합류하지 못했어요. 잠시 뒤 다시 시도해 주세요.'); }
    });
  }
  async function doLeave() {
    if (!leaveArmed) {
      leaveArmed = true; render();
      clearTimeout(leaveTimer);
      leaveTimer = setTimeout(() => { leaveArmed = false; render(); }, 4000);
      return;
    }
    leaveArmed = false; clearTimeout(leaveTimer);
    await withBusy(async () => {
      const u = await ensureUser();
      if (!u) { say('지금은 기록을 준비하지 못했어요. 잠시 뒤 다시 시도해 주세요.'); return; }
      try {
        await leaveTeam(u);
        say('팀에서 나왔어요. 오늘 받은 보상은 그대로 남아 있어요.');
      } catch (e) { say((e && e.message) || '팀을 나가지 못했어요. 잠시 뒤 다시 시도해 주세요.'); }
    });
  }
  async function doClap(targetUid) {
    const member = getTeamState().members.find(m => m.uid === targetUid);
    await withBusy(async () => {
      const u = await ensureUser();
      if (!u) { say('지금은 기록을 준비하지 못했어요. 잠시 뒤 다시 시도해 주세요.'); return; }
      try {
        await clapTeam(u, targetUid);
        fireTeamHook('clap', targetUid);
        say(`👏 ${(member && member.name) || '팀원'}님에게 박수를 보냈어요!`);
      } catch (e) { say((e && e.message) || '박수를 보내지 못했어요. 잠시 뒤 다시 시도해 주세요.'); }
    });
  }
  async function doClaim() {
    await withBusy(async () => {
      const u = await ensureUser();
      if (!u) { say('지금은 기록을 준비하지 못했어요. 잠시 뒤 다시 시도해 주세요.'); return; }
      try {
        const r = await claimTeam(u);
        const got = Number(r.granted) || 0;
        if (got > 0) {
          pop(`+${fmt(got)}P! 👥 팀 보상`, `함께 걸은 ${fmt((r.team && r.team.steps) || 0)}걸음 · ${(r.grantedMilestones || []).map(x => fmt(x)).join(' · ')}걸음 구간`);
          say(`팀 보상 +${fmt(got)}P를 받았어요!`);
          try { if (typeof d.fetchProfile === 'function') Promise.resolve(d.fetchProfile()).catch(() => {}); } catch (e) { /* 무시 */ }
        }
      } catch (e) { say((e && e.message) || '팀 보상을 받지 못했어요. 잠시 뒤 다시 시도해 주세요.'); }
    });
  }
  async function runAd(goalSteps, btn) {
    if (busy) return;
    if (typeof d.showRewardedAd !== 'function') { say('광고를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.'); return; }
    busy = true; if (btn) { btn.disabled = true; btn.textContent = '광고 불러오는 중…'; }
    try {
      const ad = await d.showRewardedAd(d);
      if (!ad || !ad.ok) { say('광고를 끝까지 보면 +1P를 더 받을 수 있어요.'); return; }
      const r = await claimTeamAd(ad.user || await ensureUser(), goalSteps, newClaimId());
      if (r.duplicate) say('이미 받은 2배 보상이에요.');
      else if ((Number(r.granted) || 0) > 0) {
        pop('+1P! 📺 팀 보상 2배', `${fmt(goalSteps)}걸음 구간 · 광고를 봤어요`);
        say('광고를 봤어요! 팀 보상 +1P를 더 받았어요.');
        try { if (typeof d.fetchProfile === 'function') Promise.resolve(d.fetchProfile()).catch(() => {}); } catch (e) { /* 무시 */ }
      }
    } catch (e) { say((e && e.message) || '광고는 봤어요. 2배 보상 적립이 잠시 밀려서 다음에 다시 확인할게요.'); }
    finally { busy = false; render(); }
  }

  function doCopy() {
    const code = (getTeamState().team || {}).code;
    const link = teamInviteLink(code);
    if (!link) return;
    copyText(link).then(() => say('팀 초대 링크를 복사했어요! 친구에게 붙여넣어 보내 주세요.'))
      .catch(() => say('링크를 복사하지 못했어요. 길게 눌러 직접 복사해 주세요.'));
  }
  function doShare() {
    const code = (getTeamState().team || {}).code;
    const link = teamInviteLink(code);
    if (!link) return;
    const message = teamShareMessage(d && d.getLang ? d.getLang() : 'ko');
    const fallback = () => copyText(link).then(() => say('팀 초대 링크를 복사했어요! 친구에게 붙여넣어 보내 주세요.')).catch(() => say('링크를 복사하지 못했어요. 길게 눌러 직접 복사해 주세요.'));
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        navigator.share({ title: '뽀송별 팀 걷기', text: message, url: link }).catch((err) => { if (err && /abort/i.test(String(err.name || err.message || ''))) return; fallback(); });
        return;
      }
    } catch (e) { /* 아래 복사로 */ }
    fallback();
  }

  const off = onTeamState((s) => { lastState = s; render(); });

  /* ── 처음 열 때: ?team= 코드 저장 → 로그인 준비 → 밀린 초대 코드 합류 → 상태 새로 읽기 ── */
  (async () => {
    try {
      const search = (typeof location !== 'undefined' && location.search) || '';
      const fromUrl = readTeamCode(search);
      if (fromUrl) savePendingTeamCode(fromUrl);
    } catch (e) { /* 무시 */ }
    const u = await ensureUser();
    if (!u) { render(); return; }
    await refreshTeam(u);
    const pending = pendingTeamCode();
    if (pending) {
      const cur = getTeamState();
      if (cur.team && cur.team.code === pending) {
        clearPendingTeamCode(pending);
      } else if (!cur.team) {
        try {
          const r = await joinTeam(u, pending);
          say(`👥 초대 링크로 팀에 합류했어요! 오늘 함께 ${fmt((r.team && r.team.steps) || 0)}걸음 걸었어요.`);
        } catch (e) { say((e && e.message) || '팀에 합류하지 못했어요.'); }
        clearPendingTeamCode(pending);
      } else {
        say('이미 다른 팀에 속해 있어요. 먼저 팀을 나간 뒤 초대 링크를 다시 열어 주세요.');
        clearPendingTeamCode(pending);
      }
    }
    render();
  })();

  render();
  return {
    redraw: render,
    refresh: async () => { const u = await ensureUser(); if (u) await refreshTeam(u); render(); },
    dispose: () => { try { off(); } catch (e) { /* 무시 */ } clearTimeout(leaveTimer); },
  };
}
