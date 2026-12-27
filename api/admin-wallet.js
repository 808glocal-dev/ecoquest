/* 뽀송별 관리 화면 — 사람별 지갑·전체 합계 (2026-12-27)
   https://eco-quest.kr/api/admin-wallet   [GET]  Authorization: Bearer <Firebase ID token>

   · 서버에서 Firebase ID 토큰을 검증하고, 토큰의 이메일이 808glocal@gmail.com 인 계정에만 데이터를 돌려줍니다.
     비로그인(401) · 다른 계정(403) · 익명 토큰(403)은 어떤 사용자 데이터도 받지 못합니다.
   · 읽기 전용입니다. Firestore·Auth 를 쓰거나 고치지 않습니다.
   · 환경변수는 pposong-verify.js 와 같은 FIREBASE_SERVICE_ACCOUNT_JSON 하나만 씁니다(새 환경변수 없음).

   돌려주는 것
     totals   : 지갑 있는 사람 수 · 인증 계정 수 · 익명 계정 수 · 활동한 사람 수 · 총 포인트 · 총 추정 CO₂ ·
                총 실천 횟수 · 최근 7일 새 가입 · 최근 7일 미션·CO₂·쌓인 포인트
     rows[]   : 사람마다 닉네임 · 가입 방식(google/email/anonymous/none) · 포인트 · 추정 CO₂ · 실천 횟수 ·
                연속 · 보유 아이템 수 · 가입일 · 마지막 활동 시각 · 마지막 로그인 시각 · 지갑 문서 유무
     globalDoc: stats/global 참고값(사이트 통계 문서에 적힌 숫자)
   읽는 위치
     users/{uid}          (nickname, point, co2, missionCount, streak, createdAt, lastAt, lastAdRewardAt, shopOwned)
     missionLogs          최근 7일분 (co2, point) — 집계 함수(sum)는 색인이 필요해 일반 조회로 셉니다
     pointLedgers         최근 7일분 (amount) — 1.0.4 광고·부스트·상점 기록, 아직 없을 수 있음
     stats/global         참고용 누적 통계
     Firebase Auth        listUsers — 가입 방식·가입 시각·마지막 로그인(이메일 주소는 응답에 넣지 않음) */
import admin from 'firebase-admin';
import { ADMIN_EMAIL, isAdminEmail, buildRows, buildAdminSummary, WEEK_MS } from '../lib/pposong-wallet-stats.js';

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

/* 관리 화면은 eco-quest.kr(같은 출처)에서 부릅니다. 미리보기·앱 껍데기에서도 열 수 있게 같은 목록만 허용합니다. */
const APP_ORIGINS = new Set(['https://eco-quest.kr', 'https://www.eco-quest.kr', 'capacitor://localhost', 'https://localhost', 'ionic://localhost']);
function allowCors(req, res) {
  const origin = String((req.headers && req.headers.origin) || '');
  if (APP_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Max-Age', '86400');
  }
}
const error = (res, status, message) => res.status(status).json({ error: message });
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const pickNum = (o, k) => (typeof o[k] === 'number' && Number.isFinite(o[k]) ? o[k] : null);

const USER_FIELDS = ['nickname', 'point', 'co2', 'missionCount', 'streak', 'createdAt', 'lastAt', 'lastAdRewardAt', 'shopOwned'];
const ACTIVITY_CAP = 2000;   // 최근 7일 문서가 이보다 많으면 앞의 2000건만 셉니다(truncated:true)

/* Firebase Auth 계정 목록. 이메일 주소는 담지 않고 가입 방식만 남깁니다. */
async function listAuthAccounts(maxPages = 10) {
  const accounts = [];
  let pageToken;
  for (let i = 0; i < maxPages; i++) {
    const page = await admin.auth().listUsers(1000, pageToken);
    for (const u of page.users) {
      const providerIds = (u.providerData || []).map((p) => p.providerId).filter(Boolean);
      accounts.push({
        uid: u.uid,
        displayName: u.displayName || '',
        providerIds,
        anonymous: providerIds.length === 0 && !u.email,
        creationTime: u.metadata && u.metadata.creationTime ? Date.parse(u.metadata.creationTime) : 0,
        lastSignInTime: u.metadata && u.metadata.lastSignInTime ? Date.parse(u.metadata.lastSignInTime) : 0,
      });
    }
    pageToken = page.pageToken;
    if (!pageToken) return { accounts, truncated: false };
  }
  return { accounts, truncated: true };
}

/* 최근 7일: 미션 기록(missionLogs)과 포인트 원장(pointLedgers, 1.0.4 광고·상점)을 셉니다. */
async function readLast7Days(db, cutoff) {
  const since = new Date(cutoff);
  const out = { missionCount: 0, missionCo2: 0, missionPoint: 0, ledgerNet: 0, ledgerDocCount: 0, truncated: false };
  try {
    const ms = await db.collection('missionLogs').where('createdAt', '>=', since).select('co2', 'point').limit(ACTIVITY_CAP + 1).get();
    if (ms.size > ACTIVITY_CAP) out.truncated = true;
    ms.docs.slice(0, ACTIVITY_CAP).forEach((d) => {
      out.missionCount += 1;
      out.missionCo2 += num(d.get('co2'));
      out.missionPoint += num(d.get('point'));
    });
  } catch (e) { console.error('admin-wallet missionLogs 7d', e.code || e.message); out.missionError = true; }
  try {
    const ls = await db.collection('pointLedgers').where('createdAt', '>=', since).select('amount').limit(ACTIVITY_CAP + 1).get();
    if (ls.size > ACTIVITY_CAP) out.truncated = true;
    ls.docs.slice(0, ACTIVITY_CAP).forEach((d) => {
      out.ledgerDocCount += 1;
      out.ledgerNet += num(d.get('amount'));
    });
  } catch (e) { console.error('admin-wallet pointLedgers 7d', e.code || e.message); out.ledgerError = true; }
  return out;
}

/* 실제 읽기 — 읽기만 합니다. 테스트에서는 deps.loadAll 로 바꿔 끼웁니다. */
async function loadAll({ cutoff }) {
  const db = admin.firestore();
  const [usersSnap, authRes, activity7, globalSnap] = await Promise.all([
    db.collection('users').select(...USER_FIELDS).get(),
    listAuthAccounts(),
    readLast7Days(db, cutoff),
    db.collection('stats').doc('global').get().catch(() => null),
  ]);
  const members = usersSnap.docs.map((d) => ({ uid: d.id, data: d.data() || {} }));
  const g = globalSnap && globalSnap.exists ? globalSnap.data() || {} : {};
  return {
    members,
    authAccounts: authRes.accounts,
    authTruncated: authRes.truncated,
    activity7,
    globalDoc: {
      totalUsers: pickNum(g, 'totalUsers'),
      totalParticipants: pickNum(g, 'totalParticipants'),
      totalCo2: pickNum(g, 'totalCo2'),
      todayUsers: pickNum(g, 'todayUsers'),
      todayDate: typeof g.todayDate === 'string' ? g.todayDate : null,
      guestCount: pickNum(g, 'guestCount'),
    },
  };
}

async function verifyDefault(token) {
  bootstrap();
  return admin.auth().verifyIdToken(token, true);
}

export function createAdminWalletHandler(deps = {}) {
  const verifyToken = deps.verifyToken || verifyDefault;
  const readAll = deps.loadAll || loadAll;

  return async function handler(req, res) {
    allowCors(req, res);
    if (req.method === 'OPTIONS') { res.status(204).end(); return; }
    if (req.method !== 'GET') return error(res, 405, 'GET 요청만 가능해요');
    res.setHeader('Cache-Control', 'no-store');
    if (!deps.skipConfigCheck && !process.env.FIREBASE_SERVICE_ACCOUNT_JSON) return error(res, 503, '인증 서버 설정이 아직 완료되지 않았어요');

    const header = (req.headers && req.headers.authorization) || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return error(res, 401, '로그인이 필요해요');

    /* ① 토큰 검증 — 실패하면 여기서 끝. 데이터를 읽기 전에 거절합니다. */
    let decoded;
    try {
      decoded = await verifyToken(token);
    } catch (e) {
      console.error('admin-wallet auth', e.code || e.message);
      if (e.code === 'config') return error(res, 503, '인증 서버 설정을 읽지 못했어요');
      return error(res, 401, '로그인 상태를 확인해 주세요. 다시 로그인해 주세요');
    }
    /* ② 808glocal@gmail.com 계정만 — 다른 계정·익명 토큰은 403. 여기서 데이터를 읽지 않습니다. */
    if (!decoded || !isAdminEmail(decoded.email)) return error(res, 403, `이 화면은 ${ADMIN_EMAIL} 계정으로만 볼 수 있어요`);

    /* ③ 읽기만 합니다 */
    try {
      const now = Date.now();
      const cutoff = now - WEEK_MS;
      const loaded = await readAll({ now, cutoff });
      const rows = buildRows({ members: loaded.members, authAccounts: loaded.authAccounts });
      rows.sort((a, b) => num(b.point) - num(a.point) || (b.lastActivityAt || 0) - (a.lastActivityAt || 0) || a.nickname.localeCompare(b.nickname, 'ko'));
      const summary = buildAdminSummary({ rows, activity7: loaded.activity7, globalDoc: loaded.globalDoc, now });

      res.status(200).json({
        ok: true,
        generatedAt: summary.generatedAt,
        admin: { email: ADMIN_EMAIL },
        totals: summary.totals,
        globalDoc: summary.globalDoc,
        authTruncated: !!loaded.authTruncated,
        rows,
      });
    } catch (e) {
      console.error('admin-wallet read failed', e.code || e.message);
      return error(res, 500, '지갑 기록을 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요');
    }
  };
}

export default createAdminWalletHandler();
