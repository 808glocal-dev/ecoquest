/* 뽀송별 걸음 적립 API (2026-12-29)
   https://eco-quest.kr/api/pposong-steps  (pposong-ad-reward.js 와 같은 Vercel 함수 형식·같은 환경변수 FIREBASE_SERVICE_ACCOUNT_JSON)

   POST  Authorization: Bearer <Firebase ID token>
   body  { action: "peek" }                                   → 오늘 걸음·목표 상태(적립 없음)
         { action: "sync", steps: 6231 }                      → 오늘 걸음 신고(하루 최댓값 유지).
                                                                5,000걸음 달성 → +1P, 10,000걸음 달성 → +2P (목표마다 하루 한 번 자동 적립)
         { action: "double", goal: 5000, claimId }            → 보상형 광고 1회 시청: 달성한 목표 보상 2배(+1P / +2P) — 목표마다 하루 한 번

   원칙
   - 클라이언트는 포인트를 직접 쓰지 않는다. 적립·하루 한도는 여기서 트랜잭션으로만 한다.
   - 걸음 수는 기기가 신고한 값이다(휴대폰 센서·직접 입력). 하루 30,000걸음이 상한이고, 그 안에서만 적립한다.
   - 하루 경계는 한국 시간(KST) 자정. 하루 기록은 users/{uid}/stepDays/{YYYY-MM-DD}.
   - claimId 로 같은 2배 보상을 두 번 적립하지 않는다(응답이 끊겨 다시 보내도 한 번만).
   - 아래 STEP 숫자는 앱(웹 game/) steps-reward.js 의 STEP_REWARD 와 같아야 한다.
   - 포인트는 현금 환급 없음 · 앱 안 아이템 전용.
  - 2027-01-01 흑자 단가(1P = 1원): 걸음 목표 5,000 → 1P · 10,000 → 2P, 광고 2배 추가분도 각각 +1P/+2P (광고 1회 상한 5P 안).
*/
import admin from 'firebase-admin';

const STEP = {
  goals: [
    { steps: 5000, points: 1 },   // 5,000걸음 달성 → +1P
    { steps: 10000, points: 2 },  // 10,000걸음 달성 → +2P
  ],
  dailyCap: 30000,                // 하루 신고 상한(과도 신고 방지)
};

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

/* 앱(번들)은 capacitor://localhost(iOS)·https://localhost(Android) 출처에서 이 API 를 부릅니다. */
const APP_ORIGINS = new Set(['https://eco-quest.kr', 'https://www.eco-quest.kr', 'capacitor://localhost', 'https://localhost', 'ionic://localhost']);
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

export default async function handler(req, res) {
  allowCors(req, res);
  if (req.method === 'OPTIONS') { res.status(204).end(); return; }
  if (req.method !== 'POST') return error(res, 405, 'POST 요청만 가능해요');
  if (!process.env.FIREBASE_SERVICE_ACCOUNT_JSON) return error(res, 503, '인증 서버 설정이 아직 완료되지 않았어요');

  const header = req.headers.authorization || '', token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return error(res, 401, '로그인이 필요해요');

  let uid, db, F, day;
  try {
    bootstrap();
    const u = await admin.auth().verifyIdToken(token, true);
    uid = u.uid; db = admin.firestore(); F = admin.firestore.FieldValue; day = KST();
    const usr = await db.collection('users').doc(uid).get();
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
      const [daily, usr] = await Promise.all([dailyRef.get(), userRef.get()]);
      return res.status(200).json(stepState(Number(usr.get('point') || 0), daily.exists ? daily.data() : null));
    }

    /* ── ② sync: 오늘 걸음 신고(하루 최댓값 유지) + 새로 닿은 목표 적립 ── */
    if (action === 'sync') {
      const reported = toSteps(body.steps);
      const out = await db.runTransaction(async tx => {
        const [daily, usr] = await Promise.all([tx.get(dailyRef), tx.get(userRef)]);
        if (!usr.exists) throw fail(403, '회원 문서를 찾을 수 없어요');
        const d = daily.exists ? daily.data() : {};
        const prevSteps = toSteps(d.steps);
        const nextSteps = Math.max(prevSteps, reported);
        const granted = toList(d.granted);
        const newly = STEP.goals.filter(g => nextSteps >= g.steps && !granted.includes(g.steps));
        const grant = newly.reduce((a, g) => a + g.points, 0);
        const balance0 = Number(usr.get('point') || 0);
        if (!daily.exists || nextSteps !== prevSteps || newly.length) {
          if (grant > 0) tx.update(userRef, { point: F.increment(grant) });
          tx.set(dailyRef, {
            day, steps: nextSteps,
            granted: [...granted, ...newly.map(g => g.steps)],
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
        const [daily, usr] = await Promise.all([tx.get(dailyRef), tx.get(userRef)]);
        if (!usr.exists) throw fail(403, '회원 문서를 찾을 수 없어요');
        const d = daily.exists ? daily.data() : {};
        const balance0 = Number(usr.get('point') || 0);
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

    return error(res, 400, '알 수 없는 요청이에요');
  } catch (e) {
    console.error('steps failed', e.message);
    error(res, e.status || 500, e.status ? e.message : '걸음 적립이 완료되지 않았어요. 다시 확인해 주세요');
  }
}
