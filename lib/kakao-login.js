/* 뽀송별 카카오 간편 로그인 — 서버·시험 공용 도우미 (2026-12-29)
   ─────────────────────────────────────────────────────────────────────
   · 카카오 OAuth 인가 코드 → 액세스 토큰 → 사용자 정보(카카오 id) 를 거쳐
     Firebase 맞춤 토큰(custom token) 으로 뽀송별 세션을 만듭니다.
   · 인가 코드는 카카오 디벨로퍼스에 이미 등록돼 있는 https://www.eco-quest.kr 로 돌아옵니다.
     www 주소는 Vercel 이 https://eco-quest.kr 로 308 넘기며 쿼리(?code=&state=)를 그대로 지킵니다.
     → 루트 index.html 이 /kakao-auth.html 로 넘김 → kakao-auth.html 이 이 API 에 code 를 보냄.
   · state 앞글자로 어디서 시작했는지 구분합니다: app_<nonce>(뽀송별 앱 · 딥링크로 복귀) / web_<nonce>(웹).
   · REST API 키는 서버 환경변수(KAKAO_REST_API_KEY)에만 두고 브라우저 코드에 넣지 않습니다. */

export const KAKAO_REDIRECT_URI = 'https://www.eco-quest.kr';
export const KAKAO_AUTHORIZE_URL = 'https://kauth.kakao.com/oauth/authorize';
export const KAKAO_TOKEN_URL = 'https://kauth.kakao.com/oauth/token';
export const KAKAO_USER_URL = 'https://kapi.kakao.com/v2/user/me';
export const LEGACY_EMAIL_DOMAIN = '@ecoquest.kakao';
export const KAKAO_UID_PREFIX = 'kakao_';
export const APP_DEEP_LINK = 'kr.ecoquest.app://auth';

/* state: 'app_<nonce>' | 'web_<nonce>' — nonce 는 영문·숫자·하이픈 8~64자 */
export function parseAuthState(raw) {
  const s = String(raw || '').trim();
  const m = /^(app|web)_([A-Za-z0-9-]{8,64})$/.exec(s);
  if (!m) return { surface: '', nonce: '' };
  return { surface: m[1], nonce: m[2] };
}
export function makeAuthState(surface, nonce) {
  const sf = surface === 'app' ? 'app' : 'web';
  const n = String(nonce || '').replace(/[^A-Za-z0-9-]/g, '').slice(0, 64);
  return n ? `${sf}_${n}` : '';
}
export function randomNonce() {
  const bytes = new Uint8Array(16);
  if (typeof globalThis.crypto?.getRandomValues === 'function') globalThis.crypto.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/* 카카오 로그인 화면 주소. redirect_uri 는 카카오 디벨로퍼스에 등록된 값과 글자 그대로 같아야 합니다. */
export function buildKakaoAuthorizeUrl({ restKey, redirectUri = KAKAO_REDIRECT_URI, state = '' } = {}) {
  const u = new URL(KAKAO_AUTHORIZE_URL);
  u.searchParams.set('client_id', String(restKey || ''));
  u.searchParams.set('redirect_uri', redirectUri);
  u.searchParams.set('response_type', 'code');
  if (state) u.searchParams.set('state', state);
  return u.toString();
}

/* 2024년 홈페이지 카카오 로그인(kakao_login_patch.js)이 만든 옛 계정의 이메일 모양.
   새 로그인도 이 계정이 있으면 같은 uid 를 이어 씁니다(기록 유지). */
export function legacyKakaoEmail(kakaoId) {
  return `kakao_${String(kakaoId)}${LEGACY_EMAIL_DOMAIN}`;
}
/* 새로 만드는 카카오 계정의 uid (Firebase uid 규칙: 1~128자, 영문·숫자·밑줄) */
export function newKakaoUid(kakaoId) {
  return `${KAKAO_UID_PREFIX}${String(kakaoId)}`;
}
export function isLegacyKakaoEmail(email) {
  return typeof email === 'string' && email.endsWith(LEGACY_EMAIL_DOMAIN) && /^kakao_\d+@/.test(email);
}

/* 카카오 /v2/user/me 응답에서 필요한 것만 꺼냅니다. 동의 항목에 따라 닉네임·사진은 없을 수 있어요. */
export function parseKakaoUser(data) {
  const id = data && data.id != null ? String(data.id) : '';
  if (!id || !/^\d{1,32}$/.test(id)) return null;
  const account = (data && data.kakao_account) || {};
  const profile = account.profile || {};
  const props = (data && data.properties) || {};
  const rawName = profile.nickname || props.nickname || '';
  const nickname = String(rawName || '').replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20);
  const photo = String(profile.profile_image_url || props.profile_image || props.thumbnail_image || '').slice(0, 500);
  const photoUrl = /^https:\/\//.test(photo) ? photo : '';
  return { kakaoId: id, nickname, photoUrl };
}

/* 앱에 돌려줄 복귀 주소(kr.ecoquest.app://auth?...). 카카오는 토큰이 아니라 Firebase 맞춤 토큰을 넘깁니다. */
export function buildAppKakaoDeepLink({ customToken, state = '', nickname = '' }) {
  const params = new URLSearchParams();
  params.set('provider', 'kakao');
  params.set('custom_token', String(customToken || ''));
  if (state) params.set('state', String(state));
  if (nickname) params.set('nickname', String(nickname));
  return `${APP_DEEP_LINK}?${params.toString()}`;
}

/* 카카오 인가 코드를 액세스 토큰으로 바꿉니다. (서버 전용 — client_secret 이 필요한 앱이면 env 로 넣습니다) */
export async function exchangeKakaoCode({ code, restKey, redirectUri = KAKAO_REDIRECT_URI, clientSecret = '', fetchImpl = fetch }) {
  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    client_id: String(restKey || ''),
    redirect_uri: redirectUri,
    code: String(code || ''),
  });
  if (clientSecret) body.set('client_secret', clientSecret);
  const res = await fetchImpl(KAKAO_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8' },
    body: body.toString(),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error || !data.access_token) {
    const err = Error(data.error_description || data.error || '카카오 인가 코드를 확인하지 못했어요.');
    err.code = 'kakao/token_failed';
    err.kakaoError = data.error || '';
    err.status = res.status;
    throw err;
  }
  return data.access_token;
}
export async function fetchKakaoUser({ accessToken, fetchImpl = fetch }) {
  const res = await fetchImpl(KAKAO_USER_URL, { headers: { Authorization: `Bearer ${accessToken}` } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = Error('카카오 사용자 정보를 읽지 못했어요.');
    err.code = 'kakao/user_failed';
    err.status = res.status;
    throw err;
  }
  const user = parseKakaoUser(data);
  if (!user) {
    const err = Error('카카오 사용자 번호를 받지 못했어요.');
    err.code = 'kakao/no_id';
    throw err;
  }
  return user;
}
