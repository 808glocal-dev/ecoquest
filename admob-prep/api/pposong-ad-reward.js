/* 뽀송별 보상형 광고 포인트 적립 API — 초안 (2026-12-26). 아직 배포하지 않았습니다.
   나중에 ecoquest 저장소의 api/pposong-ad-reward.js 로 복사하면 https://eco-quest.kr/api/pposong-ad-reward 로 열립니다.
   (pposong-verify.js 와 같은 Vercel 함수 형식·같은 환경변수 FIREBASE_SERVICE_ACCOUNT_JSON)

   POST  Authorization: Bearer <Firebase ID token>
   body  { peek: true }                    → 오늘 받은 횟수만 알려 줌(적립 없음)
         { claimId: "<광고 1회 시청 ID>" }   → 하루 한도 확인 후 users/{uid}.point += pointsPerAd
   원칙
   - 클라이언트는 포인트를 직접 쓰지 않는다. 적립·하루 한도는 여기서 트랜잭션으로만 한다.
   - claimId 로 같은 시청을 두 번 적립하지 않는다(응답이 끊겨 다시 보내도 한 번만).
   - 하루 경계는 한국 시간(KST) 자정. 하루 기록은 users/{uid}/adClaims/{YYYY-MM-DD}.
   - 아래 REWARD 숫자는 앱 www/ad-reward.js 의 AD_REWARD 와 같아야 한다.

   정식 출시 전 권장(다음 단계): AdMob 콘솔의 광고 단위 → 서버 사이드 검증(SSV) URL 에
   https://eco-quest.kr/api/pposong-ad-ssv 를 등록해 Google 서명이 확인된 콜백만 적립하고
   이 클라이언트 신고 경로는 끈다. (SSV 는 실제 광고에서만 오고 테스트 광고는 오지 않는다.)
*/
import admin from 'firebase-admin';

const REWARD = { pointsPerAd: 5, dailyLimit: 5 }; // 기본값(조정 가능) — 앱 AD_REWARD 와 같은 값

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
const shape = (balance, count) => ({
  ok: true, balance,
  todayCount: count, dailyLimit: REWARD.dailyLimit,
  remaining: Math.max(0, REWARD.dailyLimit - count), pointsPerAd: REWARD.pointsPerAd,
});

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
    if (u.firebase && u.firebase.sign_in_provider === 'anonymous') return error(res, 403, '로그인한 회원만 참여할 수 있어요');
    uid = u.uid; db = admin.firestore(); F = admin.firestore.FieldValue; day = KST();
    const usr = await db.collection('users').doc(uid).get();
    if (!usr.exists) return error(res, 403, '기존 회원 등록이 먼저 필요해요');
  } catch (e) {
    console.error('ad-reward auth error', e.code || e.message);
    if (e.code === 'config') return error(res, 503, '인증 서버 설정을 읽지 못했어요');
    return error(res, 401, '인증 상태를 확인해 주세요');
  }

  const userRef = db.collection('users').doc(uid);
  const dailyRef = userRef.collection('adClaims').doc(day);
  const body = req.body || {};

  try {
    if (body.peek === true) {
      const [daily, usr] = await Promise.all([dailyRef.get(), userRef.get()]);
      const count = daily.exists ? Number(daily.get('count') || 0) : 0;
      return res.status(200).json(shape(Number(usr.get('point') || 0), count));
    }

    const claimId = String(body.claimId || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64);
    if (!claimId) return error(res, 400, 'claimId 가 필요해요');
    const adUnit = String(body.adUnit || '').slice(0, 80);

    const out = await db.runTransaction(async tx => {
      const [daily, usr] = await Promise.all([tx.get(dailyRef), tx.get(userRef)]);
      if (!usr.exists) throw Object.assign(new Error('회원 문서를 찾을 수 없어요'), { status: 403 });
      const balance = Number(usr.get('point') || 0);
      const count = daily.exists ? Number(daily.get('count') || 0) : 0;
      const ids = daily.exists && Array.isArray(daily.get('claimIds')) ? daily.get('claimIds') : [];
      if (ids.includes(claimId)) return { duplicate: true, granted: 0, ...shape(balance, count) };
      if (count >= REWARD.dailyLimit) throw Object.assign(new Error('오늘은 광고 포인트를 다 받았어요. 내일 다시 만나요.'), { status: 409 });
      tx.set(dailyRef, { count: count + 1, claimIds: [...ids, claimId].slice(-REWARD.dailyLimit), updatedAt: F.serverTimestamp() }, { merge: true });
      tx.update(userRef, { point: F.increment(REWARD.pointsPerAd), lastAdRewardAt: F.serverTimestamp(), lastAdRewardDate: day });
      tx.set(db.collection('pointLedgers').doc(), { uid, amount: REWARD.pointsPerAd, source: 'ad_reward', claimId, adUnit, day, createdAt: F.serverTimestamp() });
      return { duplicate: false, granted: REWARD.pointsPerAd, ...shape(balance + REWARD.pointsPerAd, count + 1) };
    });
    res.status(200).json(out);
  } catch (e) {
    console.error('ad-reward failed', e.message);
    error(res, e.status || 500, e.status ? e.message : '포인트 적립이 완료되지 않았어요. 다시 확인해 주세요');
  }
}
