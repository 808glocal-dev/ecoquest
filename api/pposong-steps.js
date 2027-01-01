/* 뽀송별 걸음 적립 API (2026-12-29 · 팀 걷기 2027-01-01 1.2.0)
   https://eco-quest.kr/api/pposong-steps  (pposong-ad-reward.js 와 같은 Vercel 함수 형식·같은 환경변수 FIREBASE_SERVICE_ACCOUNT_JSON)
   ※ Vercel Hobby 12개 함수 상한 때문에 팀 걷기도 이 함수 안 action 으로만 둡니다(새 api 파일 금지).

   POST  Authorization: Bearer <Firebase ID token>
   body  { action: "peek" }                                   → 오늘 걸음·목표 상태(적립 없음)
         { action: "sync", steps: 6231 }                      → 오늘 걸음 신고(하루 최댓값 유지).
                                                                5,000걸음 달성 → +1P, 10,000걸음 달성 → +2P (목표마다 하루 한 번 자동 적립)
         { action: "double", goal: 5000, claimId }            → 보상형 광고 1회 시청: 달성한 목표 보상 2배(+1P / +2P) — 목표마다 하루 한 번
         ── 팀 걷기(최대 50명 합산) ──
         { action: "team_status" }                            → 내 팀·팀원·오늘 합산 걸음·팀 보상 상태(읽기만 · 팀원은 걸음 수 내림차순)
         { action: "team_create", name? }                     → 팀 만들기(6자리 초대 코드 발급 · 모임 이름 2~20자, 빈 값이면 '우리 걷기 모임')
         { action: "team_rename", name }                      → 모임 이름 바꾸기(방장만 · 2~20자)
         { action: "team_join", code }                        → 초대 코드로 합류(정원 50명)
         { action: "team_leave" }                             → 팀 나가기(마지막 팀원이 나가면 팀·코드 삭제)
         { action: "team_clap", targetUid }                   → 같은 팀원에게 박수(👏) — 1일 1회·상대 1명당 1번, 포인트 없음
         { action: "team_claim", milestone?, claimId? }       → 팀 보상 받기.
                                                                milestone 없이 → 오늘 닿은(합산 걸음 ≥ 구간) 아직 안 받은 구간을 한 번에(구간당 +1P, 하루 최대 +5P)
                                                                milestone 지정 → 그 구간만
                                                                claimId 지정(광고 시청) → 그 구간 기본 보상을 이미 받았을 때 +1P 더 (구간당 하루 한 번)

   원칙
   - 클라이언트는 포인트를 직접 쓰지 않는다. 적립·하루 한도는 여기서 트랜잭션으로만 한다.
   - 걸음 수는 기기가 신고한 값이다(휴대폰 센서·건강 앱·직접 입력). 하루 30,000걸음이 상한이고, 그 안에서만 적립한다.
   - 하루 경계는 한국 시간(KST) 자정. 하루 기록은 users/{uid}/stepDays/{YYYY-MM-DD}.
   - 팀 합산 걸음 = 팀원 각자의 오늘 stepDays/{day}.steps 합(각 30,000 상한). 팀 문서는 teams/{teamId}, 초대 코드는 teamCodes/{CODE}.
   - claimId 로 같은 2배 보상을 두 번 적립하지 않는다(응답이 끊겨 다시 보내도 한 번만).
   - 아래 STEP·TEAM 숫자는 앱(웹 game/) steps-reward.js 의 STEP_REWARD · team-steps.js 의 TEAM_REWARD 와 같아야 한다.
   - 포인트는 현금 환급 없음 · 앱 안 아이템 전용.
   - 2027-01-01 흑자 단가(1P = 1원): 걸음 목표 5,000 → 1P · 10,000 → 2P, 광고 2배 추가분도 각각 +1P/+2P (광고 1회 상한 5P 안).
     팀 보상은 구간(10k·20k·30k·40k·50k)당 +1P, 광고 1회 시청 때 구간당 +1P 더 — 보상형 광고 eCPM(1회 약 5원)보다 광고 1회 지급이 작게 유지된다.
*/
import admin from 'firebase-admin';

const STEP = {
  goals: [
    { steps: 5000, points: 1 },   // 5,000걸음 달성 → +1P
    { steps: 10000, points: 2 },  // 10,000걸음 달성 → +2P
  ],
  dailyCap: 30000,                // 하루 신고 상한(과도 신고 방지)
};

/* 팀 걷기(2027-01-01 · 1.2.0)
   - 정원 50명 · 오늘 팀원 걸음 합이 10k/20k/30k/40k/50k 구간에 닿으면 팀원 각자 구간당 +1P (하루 최대 +5P)
   - 모임 이름은 2~20자(공백 정리 · HTML/제어문자 제거). 만들 때 빈 값이면 '우리 걷기 모임', 방장만 team_rename 으로 바꿀 수 있습니다.
   - 앱에서 보상형 광고를 보면 구간마다 +1P 더 (구간당 하루 한 번) — 광고 1회당 1P 지급이라 eCPM 대비 흑자
   - 박수(👏)는 1일 1회·상대 1명당 1번, 포인트 없음
   - 숫자는 game/team-steps.js 의 TEAM_REWARD 와 같아야 합니다. */
export const TEAM = Object.freeze({
  maxMembers: 50,
  nameMin: 2,
  nameMax: 20,
  nameDefault: '우리 걷기 모임',
  codeLength: 6,
  codeAlphabet: 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789',
  milestones: Object.freeze([
    Object.freeze({ steps: 10000, points: 1 }),   // 10k +1P
    Object.freeze({ steps: 20000, points: 1 }),   // 20k +1P
    Object.freeze({ steps: 30000, points: 1 }),   // 30k +1P
    Object.freeze({ steps: 40000, points: 1 }),   // 40k +1P
    Object.freeze({ steps: 50000, points: 1 }),   // 50k +1P
  ]),
  adBonus: 1,                     // 광고 시청 시 구간마다 +1P 더
  recentWindowMs: 24 * 60 * 60 * 1000,
});

function loadServiceAccount() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) throw Object.assign(Error('FIREBASE_SERVICE_ACCOUNT_JSON is missing'), { code: 'config' });
  let obj; try { obj = JSON.parse(raw); } catch (e) { throw Object.assign(Error('FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON'), { code: 'config' }); }
  if (typeof obj === 'string') { try { obj = JSON.parse(obj); } catch (e) { throw Object.assign(Error('FIREBASE_SERVICE_ACCOUNT_JSON is double encoded'), { code: 'config' }); } }
  if (!obj || typeof obj !== 'object' || !obj.client_email || !obj.private_key) throw Object.assign(Error('FIREBASE_SERVICE_ACCOUNT_JSON is incomplete'), { code: 'config' });
  obj.private_key = String(obj.private_key).replace(/\\n/g, '\n');
  return obj;
}
function bootstrap() { if (admin.apps.length) return admin.app(); return admin.initializeApp({ credential: admin.credential.cert(loadServiceAccount()) }); }

/* 앱(번들)은 capacitor://localhost(iOS)·https://localhost(Android)·ionic://localhost·http://localhost 출처에서 이 API 를 부릅니다. */
const APP_ORIGINS = new Set(['https://eco-quest.kr', 'https://www.eco-quest.kr', 'capacitor://localhost', 'https://localhost', 'ionic://localhost', 'http://localhost']);
function allowCors(req, res) {
  const origin = String((req.headers && req.headers.origin) || '');
  if (APP_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Max-Age', '86400');
  }
}
const error = (res, status, message) => res.status(status).json({ error: message });
const KST = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const fail = (status, message) => Object.assign(new Error(message), { status });
const toSteps = v => Math.max(0, Math.min(STEP.dailyCap, Math.floor(Number(v) || 0)));
const toList = v => (Array.isArray(v) ? v.map(Number).filter(Number.isFinite) : []);
const fmtSteps = n => Number(n || 0).toLocaleString('ko-KR');

/* 팀 이름·초대 코드·닉네임 정리 */
export function cleanTeamName(v) {
  const s = [...String(v == null ? '' : v)
    .replace(/<[^>]*>/g, '')                 // HTML 태그는 통째로 버림
    .replace(/\s+/g, ' ')                     // 탭·줄바꿈·여러 공백은 한 칸으로
    .replace(/[\u0000-\u001f\u007f<>]/g, '')  // 남은 꺾쇠·제어문자 제거
    .trim()]
    .slice(0, TEAM.nameMax).join('').trim();
  return s;
}
/* 모임 이름 검사: 2~20자. 만들 때 빈 값이면 기본 이름, 바꿀 때 빈 값·1자는 거절합니다. */
function teamNameOrThrow(v, { allowDefault = false } = {}) {
  const s = cleanTeamName(v);
  const msg = `모임 이름은 ${TEAM.nameMin}~${TEAM.nameMax}자로 지어 주세요`;
  if (!s) {
    if (allowDefault) return TEAM.nameDefault;
    throw fail(400, msg);
  }
  if ([...s].length < TEAM.nameMin) throw fail(400, msg);
  return s;
}
function cleanNickname(v) {
  const s = String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16);
  return s || '여행자';
}
export function normalizeTeamCode(raw) {
  const s = String(raw == null ? '' : raw).trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  return /^[A-Z0-9]{4,12}$/.test(s) ? s : '';
}
export function generateTeamCode(rand = Math.random) {
  const alphabet = TEAM.codeAlphabet;
  let out = '';
  for (let i = 0; i < TEAM.codeLength; i++) {
    let r = Number(rand());
    if (!Number.isFinite(r)) r = 0;
    r = Math.min(0.999999, Math.max(0, r));
    out += alphabet[Math.floor(r * alphabet.length)];
  }
  return out;
}
const cleanClaimId = v => String(v == null ? '' : v).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64);

function stepState(balance, daily) {
  const steps = toSteps(daily && daily.steps);
  const granted = toList(daily && daily.granted);
  const doubled = toList(daily && daily.doubled);
  return {
    ok: true, steps, cap: STEP.dailyCap, balance,
    goals: STEP.goals.map(g => ({
      steps: g.steps, points: g.points,
      reached: steps >= g.steps,
      granted: granted.includes(g.steps),
      doubled: doubled.includes(g.steps),
    })),
  };
}

/* ── 팀 상태 읽기(팀 문서 + 팀원 각자의 오늘 stepDays) ────────────────────── */
async function loadTeamView(db, uid, day, nowMs) {
  const empty = { ok: true, day, team: null, members: [], recent: null };
  const usr = await db.collection('users').doc(uid).get();
  if (!usr.exists) return empty;
  const teamId = String(usr.get('teamId') || '');
  if (!teamId) return empty;
  const teamSnap = await db.collection('teams').doc(teamId).get();
  if (!teamSnap.exists) return empty;
  const rawMembers = Array.isArray(teamSnap.get('memberUids')) ? teamSnap.get('memberUids') : [];
  const memberUids = rawMembers.map(String).filter(Boolean).slice(0, TEAM.maxMembers);
  const userRefs = memberUids.map(u => db.collection('users').doc(u));
  const dayRefs = memberUids.map(u => db.collection('users').doc(u).collection('stepDays').doc(day));
  const [userDocs, dayDocs] = await Promise.all([
    Promise.all(userRefs.map(r => r.get())),
    Promise.all(dayRefs.map(r => r.get())),
  ]);

  const clapsSets = dayDocs.map(s => new Set((s.exists && Array.isArray(s.get('claps')) ? s.get('claps') : []).map(String)));
  const myIdx = memberUids.indexOf(uid);
  const myClaps = myIdx >= 0 ? clapsSets[myIdx] : new Set();

  let total = 0, recent = null;
  const members = memberUids.map((muid, i) => {
    const ud = userDocs[i];
    const name = cleanNickname(ud.exists ? (ud.get('nickname') || ud.get('displayName') || '') : '');
    const dd = dayDocs[i];
    const steps = dd.exists ? toSteps(dd.get('steps')) : 0;
    total += steps;
    const lastDelta = dd.exists ? Math.max(0, Math.floor(Number(dd.get('lastDelta')) || 0)) : 0;
    const lastAt = dd.exists ? Number(dd.get('lastAt')) || 0 : 0;
    if (lastDelta > 0 && lastAt > 0 && nowMs - lastAt <= TEAM.recentWindowMs && (!recent || lastAt > recent.at)) {
      recent = { uid: muid, name, delta: Math.min(lastDelta, STEP.dailyCap), at: lastAt, isMe: muid === uid };
    }
    let clapsReceived = 0;
    for (let j = 0; j < memberUids.length; j++) if (j !== i && clapsSets[j].has(muid)) clapsReceived++;
    return { uid: muid, name, steps, isMe: muid === uid, clapped: myClaps.has(muid), clapsReceived };
  });
  /* 최대 50명 목록: 걸음 수 내림차순(같으면 나 먼저, 그다음 이름순) */
  members.sort((a, b) => (b.steps - a.steps) || (Number(b.isMe) - Number(a.isMe)) || a.name.localeCompare(b.name, 'ko'));

  const myDaily = myIdx >= 0 ? dayDocs[myIdx] : null;
  const claimed = toList(myDaily && myDaily.exists ? myDaily.get('teamClaimed') : []);
  const doubled = toList(myDaily && myDaily.exists ? myDaily.get('teamAdClaimed') : []);
  const milestones = TEAM.milestones.map(m => ({
    steps: m.steps, points: m.points,
    reached: total >= m.steps,
    claimed: claimed.includes(m.steps),
    doubled: doubled.includes(m.steps),
  }));
  const claimedPoints = milestones.reduce((a, m) => a + (m.claimed ? m.points : 0) + (m.doubled ? TEAM.adBonus : 0), 0);
  const team = {
    id: teamSnap.id, code: String(teamSnap.get('code') || ''), name: String(teamSnap.get('name') || TEAM.nameDefault),
    steps: total, members: memberUids.length, maxMembers: TEAM.maxMembers,
    isOwner: String(teamSnap.get('ownerUid') || '') === uid,
    milestones, claimedPoints,
  };
  return { ok: true, day, team, members, recent };
}

/* ── 서버 핸들러(테스트에서 가짜 Firestore·verifyToken 을 끼워 넣을 수 있게 공장으로 분리) ── */
export function createStepsHandler(deps = {}) {
  const verifyToken = deps.verifyToken;
  const getDb = deps.getDb;
  const F = deps.FieldValue;
  const now = typeof deps.now === 'function' ? deps.now : () => Date.now();
  const kstDay = typeof deps.kstDay === 'function' ? deps.kstDay : () => KST();
  const rand = typeof deps.rand === 'function' ? deps.rand : Math.random;
  const configReady = typeof deps.configReady === 'function' ? deps.configReady : () => !!process.env.FIREBASE_SERVICE_ACCOUNT_JSON;

  return async function handler(req, res) {
    allowCors(req, res);
    if (req.method === 'OPTIONS') { res.status(204).end(); return; }
    if (req.method !== 'POST') return error(res, 405, 'POST 요청만 가능해요');
    if (!configReady()) return error(res, 503, '인증 서버 설정이 아직 완료되지 않았어요');

    const header = req.headers.authorization || '', token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return error(res, 401, '로그인이 필요해요');

    let uid, db, day, usr;
    try {
      const u = await verifyToken(token);
      uid = u.uid;
      db = getDb();
      day = kstDay(now());
      usr = await db.collection('users').doc(uid).get();
      if (!usr.exists) return error(res, 403, '기존 회원 등록이 먼저 필요해요');
    } catch (e) {
      console.error('steps auth error', e.code || e.message);
      if (e.code === 'config') return error(res, 503, '인증 서버 설정을 읽지 못했어요');
      return error(res, 401, '인증 상태를 확인해 주세요');
    }

    const userRef = db.collection('users').doc(uid);
    const dailyRef = userRef.collection('stepDays').doc(day);
    const body = req.body || {};
    const action = String(body.action || 'peek');

    try {
      /* ── ① peek: 오늘 걸음·목표 상태만 읽습니다 ── */
      if (action === 'peek') {
        const daily = await dailyRef.get();
        return res.status(200).json(stepState(Number(usr.get('point') || 0), daily.exists ? daily.data() : null));
      }

      /* ── ② sync: 오늘 걸음 신고(하루 최댓값 유지) + 새로 닿은 목표 적립 ── */
      if (action === 'sync') {
        const reported = toSteps(body.steps);
        const nowMs = now();
        const out = await db.runTransaction(async tx => {
          const [daily, u] = await Promise.all([tx.get(dailyRef), tx.get(userRef)]);
          if (!u.exists) throw fail(403, '회원 문서를 찾을 수 없어요');
          const d = daily.exists ? daily.data() : {};
          const prevSteps = toSteps(d.steps);
          const nextSteps = Math.max(prevSteps, reported);
          const delta = Math.max(0, nextSteps - prevSteps);
          const granted = toList(d.granted);
          const newly = STEP.goals.filter(g => nextSteps >= g.steps && !granted.includes(g.steps));
          const grant = newly.reduce((a, g) => a + g.points, 0);
          const balance0 = Number(u.get('point') || 0);
          if (!daily.exists || nextSteps !== prevSteps || newly.length) {
            if (grant > 0) tx.update(userRef, { point: F.increment(grant) });
            tx.set(dailyRef, {
              day, steps: nextSteps,
              granted: [...granted, ...newly.map(g => g.steps)],
              ...(delta > 0 ? { lastDelta: delta, lastAt: nowMs } : {}),
              updatedAt: F.serverTimestamp(),
            }, { merge: true });
            newly.forEach(g => tx.set(db.collection('pointLedgers').doc(), {
              uid, amount: g.points, source: 'steps_goal', goal: g.steps, day, createdAt: F.serverTimestamp(),
            }));
          }
          return {
            ...stepState(balance0 + grant, { ...d, steps: nextSteps, granted: [...granted, ...newly.map(g => g.steps)] }),
            granted: grant,
            grantedGoals: newly.map(g => g.steps),
          };
        });
        return res.status(200).json(out);
      }

      /* ── ③ double: 보상형 광고 1회 시청 → 달성한 목표 보상 2배 ── */
      if (action === 'double') {
        const goalSteps = Number(body.goal);
        const goal = STEP.goals.find(g => g.steps === goalSteps);
        if (!goal) return error(res, 400, '목표가 올바르지 않아요');
        const claimId = String(body.claimId || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64);
        if (!claimId) return error(res, 400, 'claimId 가 필요해요');
        const out = await db.runTransaction(async tx => {
          const [daily, u] = await Promise.all([tx.get(dailyRef), tx.get(userRef)]);
          if (!u.exists) throw fail(403, '회원 문서를 찾을 수 없어요');
          const d = daily.exists ? daily.data() : {};
          const balance0 = Number(u.get('point') || 0);
          const granted = toList(d.granted);
          const doubled = toList(d.doubled);
          const claimIds = Array.isArray(d.claimIds) ? d.claimIds.map(String) : [];
          if (claimIds.includes(claimId)) return { ...stepState(balance0, d), duplicate: true, doubledGrant: 0 };
          if (!granted.includes(goal.steps)) throw fail(409, '아직 달성하지 않은 목표예요');
          if (doubled.includes(goal.steps)) throw fail(409, '이 목표의 2배 보상은 오늘 이미 받았어요');
          tx.update(userRef, { point: F.increment(goal.points) });
          tx.set(dailyRef, {
            doubled: [...doubled, goal.steps],
            claimIds: [...claimIds, claimId].slice(-20),
            updatedAt: F.serverTimestamp(),
          }, { merge: true });
          tx.set(db.collection('pointLedgers').doc(), {
            uid, amount: goal.points, source: 'steps_double', goal: goal.steps, claimId, day, createdAt: F.serverTimestamp(),
          });
          return { ...stepState(balance0 + goal.points, { ...d, doubled: [...doubled, goal.steps] }), duplicate: false, doubledGrant: goal.points };
        });
        return res.status(200).json(out);
      }

      /* ── ④ team_status: 내 팀·팀원·오늘 합산 걸음·팀 보상 상태 ── */
      if (action === 'team_status') {
        const view = await loadTeamView(db, uid, day, now());
        return res.status(200).json(view);
      }

      /* ── ⑤ team_create: 팀 만들기(6자리 초대 코드 · 모임 이름 2~20자, 빈 값이면 기본 이름) ── */
      if (action === 'team_create') {
        const name = teamNameOrThrow(body.name, { allowDefault: true });
        let teamId = '';
        for (let attempt = 0; attempt < 5 && !teamId; attempt++) {
          const code = generateTeamCode(rand);
          const codeRef = db.collection('teamCodes').doc(code);
          const teamRef = db.collection('teams').doc();
          try {
            teamId = await db.runTransaction(async tx => {
              const [u, codeSnap] = await Promise.all([tx.get(userRef), tx.get(codeRef)]);
              if (!u.exists) throw fail(403, '회원 문서를 찾을 수 없어요');
              if (codeSnap.exists) throw Object.assign(Error('code taken'), { code_taken: true });
              if (String(u.get('teamId') || '')) throw fail(409, '이미 팀에 속해 있어요. 먼저 팀을 나간 뒤 다시 시도해 주세요.');
              tx.set(teamRef, { name, code, ownerUid: uid, memberUids: [uid], createdAt: F.serverTimestamp(), updatedAt: F.serverTimestamp() });
              tx.set(codeRef, { teamId: teamRef.id, createdAt: F.serverTimestamp() });
              tx.update(userRef, { teamId: teamRef.id });
              return teamRef.id;
            });
          } catch (e) {
            if (e && e.code_taken) continue;
            throw e;
          }
        }
        if (!teamId) throw fail(503, '팀을 만들지 못했어요. 잠시 뒤 다시 시도해 주세요');
        const view = await loadTeamView(db, uid, day, now());
        return res.status(200).json(view);
      }

      /* ── ⑤-2 team_rename: 모임 이름 바꾸기(방장만 · 2~20자) ── */
      if (action === 'team_rename') {
        const name = teamNameOrThrow(body.name);
        await db.runTransaction(async tx => {
          const u = await tx.get(userRef);
          if (!u.exists) throw fail(403, '회원 문서를 찾을 수 없어요');
          const teamId = String(u.get('teamId') || '');
          if (!teamId) throw fail(409, '먼저 팀을 만들어 주세요');
          const teamRef = db.collection('teams').doc(teamId);
          const teamSnap = await tx.get(teamRef);
          if (!teamSnap.exists) throw fail(404, '팀을 찾을 수 없어요');
          if (String(teamSnap.get('ownerUid') || '') !== uid) throw fail(403, '방장만 모임 이름을 바꿀 수 있어요');
          tx.update(teamRef, { name, updatedAt: F.serverTimestamp() });
          return { name };
        });
        const view = await loadTeamView(db, uid, day, now());
        return res.status(200).json({ ...view, renamed: true });
      }

      /* ── ⑥ team_join: 초대 코드로 합류 ── */
      if (action === 'team_join') {
        const code = normalizeTeamCode(body.code);
        if (!code) return error(res, 400, '팀 코드를 확인해 주세요');
        const codeSnap = await db.collection('teamCodes').doc(code).get();
        if (!codeSnap.exists) return error(res, 404, '팀을 찾을 수 없어요. 코드를 다시 확인해 주세요');
        const teamId = String(codeSnap.get('teamId') || '');
        const teamRef = db.collection('teams').doc(teamId);
        const joined = await db.runTransaction(async tx => {
          const [u, team] = await Promise.all([tx.get(userRef), tx.get(teamRef)]);
          if (!u.exists) throw fail(403, '회원 문서를 찾을 수 없어요');
          if (!team.exists) throw fail(404, '팀을 찾을 수 없어요. 코드를 다시 확인해 주세요');
          const members = (Array.isArray(team.get('memberUids')) ? team.get('memberUids') : []).map(String);
          const cur = String(u.get('teamId') || '');
          if (cur === teamId || members.includes(uid)) {
            if (cur !== teamId) tx.update(userRef, { teamId });
            return { already: true };
          }
          if (cur) throw fail(409, '이미 다른 팀에 속해 있어요. 먼저 팀을 나간 뒤 다시 시도해 주세요');
          if (members.length >= TEAM.maxMembers) throw fail(409, `팀 정원(${TEAM.maxMembers}명)이 가득 찼어요`);
          tx.update(teamRef, { memberUids: [...members, uid], updatedAt: F.serverTimestamp() });
          tx.update(userRef, { teamId });
          return { already: false };
        });
        const view = await loadTeamView(db, uid, day, now());
        return res.status(200).json({ ...view, already: joined.already });
      }

      /* ── ⑦ team_leave: 팀 나가기 ── */
      if (action === 'team_leave') {
        const left = await db.runTransaction(async tx => {
          const u = await tx.get(userRef);
          if (!u.exists) throw fail(403, '회원 문서를 찾을 수 없어요');
          const teamId = String(u.get('teamId') || '');
          if (!teamId) return { teamId: '', remaining: 0 };
          const teamRef = db.collection('teams').doc(teamId);
          const team = await tx.get(teamRef);
          let remaining = 0;
          if (team.exists) {
            const members = (Array.isArray(team.get('memberUids')) ? team.get('memberUids') : []).map(String).filter(m => m !== uid);
            remaining = members.length;
            if (members.length === 0) {
              tx.delete(teamRef);
              const code = String(team.get('code') || '');
              if (code) tx.delete(db.collection('teamCodes').doc(code));
            } else {
              const patch = { memberUids: members, updatedAt: F.serverTimestamp() };
              if (String(team.get('ownerUid') || '') === uid) patch.ownerUid = members[0];
              tx.update(teamRef, patch);
            }
          }
          tx.update(userRef, { teamId: '' });
          return { teamId, remaining };
        });
        return res.status(200).json({ ok: true, day, left: !!left.teamId, remaining: left.remaining, team: null, members: [], recent: null });
      }

      /* ── ⑧ team_clap: 같은 팀원에게 박수(1일 1회·상대 1명당 1번, 포인트 없음) ── */
      if (action === 'team_clap') {
        const targetUid = String(body.targetUid || '').trim();
        if (!targetUid) return error(res, 400, '누구에게 보낼지 확인해 주세요');
        if (targetUid === uid) return error(res, 400, '자기 자신에게는 박수를 보낼 수 없어요');
        await db.runTransaction(async tx => {
          const [u, daily] = await Promise.all([tx.get(userRef), tx.get(dailyRef)]);
          if (!u.exists) throw fail(403, '회원 문서를 찾을 수 없어요');
          const teamId = String(u.get('teamId') || '');
          if (!teamId) throw fail(409, '먼저 팀을 만들어 주세요');
          const team = await tx.get(db.collection('teams').doc(teamId));
          const members = (team.exists && Array.isArray(team.get('memberUids')) ? team.get('memberUids') : []).map(String);
          if (!members.includes(targetUid)) throw fail(404, '같은 팀원에게만 박수를 보낼 수 있어요');
          const d = daily.exists ? daily.data() : {};
          const claps = Array.isArray(d.claps) ? d.claps.map(String) : [];
          if (claps.includes(targetUid)) throw fail(409, '오늘은 이미 박수를 보냈어요. 내일 다시 보내 주세요');
          tx.set(dailyRef, { day, claps: [...claps, targetUid], updatedAt: F.serverTimestamp() }, { merge: true });
          return { targetUid };
        });
        const view = await loadTeamView(db, uid, day, now());
        return res.status(200).json({ ...view, clapped: true });
      }

      /* ── ⑨ team_claim: 팀 보상 받기(기본 +1P / 광고 2배 +1P) ── */
      if (action === 'team_claim') {
        const hasMilestone = body.milestone !== undefined && body.milestone !== null && body.milestone !== '';
        const goalSteps = hasMilestone ? Number(body.milestone) : null;
        if (hasMilestone && !TEAM.milestones.some(m => m.steps === goalSteps)) return error(res, 400, '팀 목표가 올바르지 않아요');
        const claimId = cleanClaimId(body.claimId);
        if (claimId && !hasMilestone) return error(res, 400, '광고 2배 보상은 목표별로 받을 수 있어요');
        const out = await db.runTransaction(async tx => {
          const u = await tx.get(userRef);
          if (!u.exists) throw fail(403, '회원 문서를 찾을 수 없어요');
          const teamId = String(u.get('teamId') || '');
          if (!teamId) throw fail(409, '먼저 팀을 만들어 주세요');
          const teamRef = db.collection('teams').doc(teamId);
          const teamSnap = await tx.get(teamRef);
          if (!teamSnap.exists) throw fail(404, '팀을 찾을 수 없어요');
          const memberUids = (Array.isArray(teamSnap.get('memberUids')) ? teamSnap.get('memberUids') : []).map(String).filter(Boolean).slice(0, TEAM.maxMembers);
          const myIdx = memberUids.indexOf(uid);
          if (myIdx < 0) throw fail(409, '팀 정보를 확인하지 못했어요. 다시 시도해 주세요');
          const daySnaps = await Promise.all(memberUids.map(m => tx.get(db.collection('users').doc(m).collection('stepDays').doc(day))));
          const total = daySnaps.reduce((a, s) => a + (s.exists ? toSteps(s.get('steps')) : 0), 0);
          const mine = daySnaps[myIdx];
          const d = mine.exists ? mine.data() : {};
          const balance0 = Number(u.get('point') || 0);
          const claimed = toList(d.teamClaimed);
          const doubled = toList(d.teamAdClaimed);
          const claimIds = Array.isArray(d.teamClaimIds) ? d.teamClaimIds.map(String) : [];

          let targets;
          if (claimId) {
            const milestone = TEAM.milestones.find(m => m.steps === goalSteps);
            if (total < milestone.steps) throw fail(409, `팀 걸음 ${fmtSteps(milestone.steps)}걸음 목표에 아직 닿지 않았어요`);
            if (!claimed.includes(milestone.steps)) throw fail(409, '먼저 기본 보상을 받아 주세요');
            if (claimIds.includes(claimId)) return { duplicate: true, granted: 0, grantedMilestones: [], balance: balance0 };
            if (doubled.includes(milestone.steps)) throw fail(409, '이 목표의 2배 보상은 오늘 이미 받았어요');
            targets = [milestone];
          } else if (hasMilestone) {
            const milestone = TEAM.milestones.find(m => m.steps === goalSteps);
            if (total < milestone.steps) throw fail(409, `팀 걸음 ${fmtSteps(milestone.steps)}걸음 목표에 아직 닿지 않았어요`);
            if (claimed.includes(milestone.steps)) throw fail(409, '이미 받은 보상이에요');
            targets = [milestone];
          } else {
            targets = TEAM.milestones.filter(m => total >= m.steps && !claimed.includes(m.steps));
            if (!targets.length) {
              const reachedAny = TEAM.milestones.some(m => total >= m.steps);
              throw fail(409, reachedAny ? '오늘 받을 수 있는 팀 보상은 모두 받았어요' : '아직 받을 수 있는 팀 보상이 없어요');
            }
          }

          const grant = targets.reduce((a, m) => a + (claimId ? TEAM.adBonus : m.points), 0);
          const nextClaimed = claimId ? claimed : [...claimed, ...targets.map(m => m.steps)];
          const nextDoubled = claimId ? [...doubled, ...targets.map(m => m.steps)] : doubled;
          const nextClaimIds = claimId ? [...claimIds, claimId].slice(-20) : claimIds;
          tx.update(userRef, { point: F.increment(grant) });
          tx.set(dailyRef, {
            day, teamClaimed: nextClaimed, teamAdClaimed: nextDoubled, teamClaimIds: nextClaimIds,
            updatedAt: F.serverTimestamp(),
          }, { merge: true });
          targets.forEach(m => tx.set(db.collection('pointLedgers').doc(), {
            uid, amount: claimId ? TEAM.adBonus : m.points,
            source: claimId ? 'team_steps_ad' : 'team_steps_goal',
            teamId, milestone: m.steps, claimId: claimId || '', day, createdAt: F.serverTimestamp(),
          }));
          return { duplicate: false, granted: grant, grantedMilestones: targets.map(m => m.steps), balance: balance0 + grant };
        });
        const view = await loadTeamView(db, uid, day, now());
        return res.status(200).json({
          ...view, ok: true, granted: out.granted, grantedMilestones: out.grantedMilestones,
          duplicate: !!out.duplicate, balance: out.balance,
        });
      }

      return error(res, 400, '알 수 없는 요청이에요');
    } catch (e) {
      console.error('steps failed', e.message);
      error(res, e.status || 500, e.status ? e.message : '걸음 적립이 완료되지 않았어요. 다시 확인해 주세요');
    }
  };
}

let defaultHandler = null;
export default async function handler(req, res) {
  if (!defaultHandler) {
    defaultHandler = createStepsHandler({
      verifyToken: async token => { bootstrap(); return admin.auth().verifyIdToken(token, true); },
      getDb: () => { bootstrap(); return admin.firestore(); },
      FieldValue: admin.firestore.FieldValue,
      now: () => Date.now(),
      kstDay: () => KST(),
      configReady: () => !!process.env.FIREBASE_SERVICE_ACCOUNT_JSON,
    });
  }
  return defaultHandler(req, res);
}
