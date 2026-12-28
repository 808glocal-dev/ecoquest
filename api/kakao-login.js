/* 뽀송별 카카오 간편 로그인 — Vercel 서버리스 함수 (2026-12-29)
   https://eco-quest.kr/api/kakao-login

   GET  ?start=1&state=<app_…|web_…>
        → 카카오 로그인 화면으로 302.
          (REST API 키는 서버 환경변수 KAKAO_REST_API_KEY 에만 있고 브라우저로 나가지 않습니다.)
   POST { code }   Content-Type: application/json
        → 카카오 인가 코드를 액세스 토큰으로 바꾸고 → /v2/user/me 로 사용자를 확인하고 →
          Firebase 맞춤 토큰(customToken)을 돌려줍니다. { ok, customToken, uid, nickname, isNew }
          · 2024년 홈페이지 카카오 로그인이 만든 옛 계정(kakao_<id>@ecoquest.kakao)이 있으면 그 uid 를 이어 씁니다.
            (옛 방식은 비밀번호가 페이지 코드에 박혀 있어 아무나 알 수 있었으므로, 이어 쓰는 계정의 비밀번호는 임의값으로 바꿔 막습니다.)
          · 없으면 uid = kakao_<id> 로 새 계정을 만듭니다.

   흐름
     앱:     data.js socialLogin('kakao') → 이 주소 ?start=1&state=app_<nonce> → 카카오 →
             https://www.eco-quest.kr/?code=… (308 → https://eco-quest.kr/?code=…) → index.html 이 /kakao-auth.html 로 넘김 →
             kakao-auth.html 이 POST → kr.ecoquest.app://auth?provider=kakao&custom_token=…&state=… 로 앱에 복귀
     웹:     /game/ → 이 주소 ?start=1&state=web_<nonce> → 같은 길 → kakao-auth.html 이 signInWithCustomToken → /game/
   환경변수: KAKAO_REST_API_KEY (이미 있음) · FIREBASE_SERVICE_ACCOUNT_JSON (다른 API 와 같은 것)
             선택 KAKAO_REDIRECT_URI (기본 https://www.eco-quest.kr — 카카오 디벨로퍼스에 등록된 값) · KAKAO_CLIENT_SECRET
*/
import admin from 'firebase-admin';
import crypto from 'node:crypto';
import {
  KAKAO_REDIRECT_URI, parseAuthState, buildKakaoAuthorizeUrl,
  legacyKakaoEmail, newKakaoUid, exchangeKakaoCode, fetchKakaoUser,
} from '../lib/kakao-login.js';

const APP_ORIGINS = new Set(['https://eco-quest.kr', 'https://www.eco-quest.kr']);

function loadServiceAccount() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) throw Object.assign(Error('FIREBASE_SERVICE_ACCOUNT_JSON is missing'), { code: 'config' });
  let obj; try { obj = JSON.parse(raw); } catch (e) { throw Object.assign(Error('FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON'), { code: 'config' }); }
  if (typeof obj === 'string') { try { obj = JSON.parse(obj); } catch (e) { throw Object.assign(Error('FIREBASE_SERVICE_ACCOUNT_JSON is double encoded'), { code: 'config' }); } }
  if (!obj || typeof obj !== 'object' || !obj.client_email || !obj.private_key) throw Object.assign(Error('FIREBASE_SERVICE_ACCOUNT_JSON is incomplete'), { code: 'config' });
  obj.private_key = String(obj.private_key).replace(/\\n/g, '\n');
  return obj;
}
function bootstrap() {
  if (admin.apps.length) return admin.app();
  return admin.initializeApp({ credential: admin.credential.cert(loadServiceAccount()) });
}

function allowCors(req, res) {
  const origin = String((req.headers && req.headers.origin) || '');
  if (APP_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Max-Age', '86400');
  }
}

const redirectUri = () => String(process.env.KAKAO_REDIRECT_URI || KAKAO_REDIRECT_URI);

/* 카카오 사용자 → Firebase uid. 옛 계정이 있으면 그대로 잇고, 없으면 kakao_<id> 로 새로 만듭니다. */
async function resolveFirebaseUid({ kakaoId, nickname, photoUrl }) {
  const auth = admin.auth();
  /* 1) 2024년 홈페이지가 만든 옛 카카오 계정 */
  try {
    const legacy = await auth.getUserByEmail(legacyKakaoEmail(kakaoId));
    if (legacy && legacy.uid) {
      const hasPassword = (legacy.providerData || []).some((p) => p.providerId === 'password');
      if (hasPassword) {
        /* 옛 방식은 비밀번호가 공개 코드에 그대로 있었습니다(누구나 로그인 가능). 임의 비밀번호로 바꿔 그 길을 막습니다. */
        try { await auth.updateUser(legacy.uid, { password: crypto.randomBytes(24).toString('base64url') }); }
        catch (e) { console.warn('[kakao-login] 옛 계정 비밀번호 잠금 실패', e && e.code); }
      }
      return { uid: legacy.uid, isNew: false, legacy: true };
    }
  } catch (e) {
    if (!e || e.code !== 'auth/user-not-found') console.warn('[kakao-login] 옛 계정 조회 실패', e && e.code);
  }
  /* 2) 새 계정 kakao_<id> */
  const uid = newKakaoUid(kakaoId);
  try {
    await auth.getUser(uid);
    return { uid, isNew: false, legacy: false };
  } catch (e) {
    if (!e || e.code !== 'auth/user-not-found') throw e;
  }
  try {
    const createProps = { uid };
    if (nickname) createProps.displayName = nickname;
    if (photoUrl) createProps.photoURL = photoUrl;
    await auth.createUser(createProps);
    return { uid, isNew: true, legacy: false };
  } catch (e) {
    if (e && e.code === 'auth/uid-already-exists') return { uid, isNew: false, legacy: false };
    throw e;
  }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  allowCors(req, res);
  if (req.method === 'OPTIONS') return res.status(204).end();

  const restKey = process.env.KAKAO_REST_API_KEY;

  /* ① 시작: 카카오 로그인 화면으로 보냅니다. */
  if (req.method === 'GET') {
    const q = req.query || {};
    const st = parseAuthState(q.state);
    if (!q.start || !st.surface) {
      return res.status(400).json({ error: '카카오 로그인 시작 주소가 올바르지 않아요 (start=1&state=app_…|web_…).' });
    }
    if (!restKey) return res.status(500).json({ error: 'KAKAO_REST_API_KEY 환경변수가 설정되지 않았어요.' });
    res.setHeader('Location', buildKakaoAuthorizeUrl({ restKey, redirectUri: redirectUri(), state: String(q.state) }));
    return res.status(302).end();
  }

  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  const code = String((body && body.code) || '').trim();
  if (!code || code.length < 8 || code.length > 512) return res.status(400).json({ error: '카카오 인가 코드가 올바르지 않아요.' });
  if (!restKey) return res.status(500).json({ error: 'KAKAO_REST_API_KEY 환경변수가 설정되지 않았어요.' });

  try {
    bootstrap();
    const accessToken = await exchangeKakaoCode({ code, restKey, redirectUri: redirectUri(), clientSecret: process.env.KAKAO_CLIENT_SECRET || '' });
    const user = await fetchKakaoUser({ accessToken });
    const who = await resolveFirebaseUid(user);
    const customToken = await admin.auth().createCustomToken(who.uid, { provider: 'kakao', kakaoId: user.kakaoId });
    return res.status(200).json({
      ok: true,
      customToken,
      uid: who.uid,
      nickname: user.nickname || '',
      isNew: who.isNew,
    });
  } catch (e) {
    const code2 = String((e && e.code) || '');
    if (code2 === 'config') return res.status(500).json({ error: '서버 Firebase 설정이 준비되지 않았어요.' });
    if (code2 === 'kakao/token_failed') {
      console.warn('[kakao-login] 인가 코드 확인 실패', e && e.kakaoError);
      return res.status(400).json({ error: '카카오 로그인을 확인하지 못했어요. 뽀송별에서 다시 시도해 주세요.' });
    }
    if (code2 === 'kakao/user_failed' || code2 === 'kakao/no_id') {
      return res.status(400).json({ error: e.message || '카카오 로그인을 확인하지 못했어요.' });
    }
    console.error('[kakao-login] 실패', e);
    return res.status(500).json({ error: '카카오 로그인을 마치지 못했어요. 잠시 뒤 다시 시도해 주세요.' });
  }
}
