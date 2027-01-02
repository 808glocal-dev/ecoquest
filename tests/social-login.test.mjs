/* 뽀송별 간편 소셜 로그인(구글·카카오·Apple) 점검 (2026-12-29)
   - 카카오 OAuth 도우미(lib/kakao-login.js): state 모양·인가 주소·옛 계정 이메일·사용자 응답 해석
   - api/kakao-login.js: REST 키는 환경변수에만, 맞춤 토큰 발급, 옛 공개 비밀번호 계정 잠금
   - kakao-auth.html: 앱(딥링크) / 웹(signInWithCustomToken) 두 길
   - 데이터층: socialLogin / openAppSocialLogin / completeAppLogin(구글·카카오·애플)
   - 화면: 계정·로그인 패널의 간편 로그인 버튼, 기록 지키기 탭·비밀번호 찾기
   - 앱 번들(www)·Android MainActivity 가 같은 모양을 받는다
   jsdom 없이 파일 읽기와 순수 함수만 씁니다. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  parseAuthState, makeAuthState, buildKakaoAuthorizeUrl, legacyKakaoEmail, newKakaoUid,
  parseKakaoUser, buildAppKakaoDeepLink, exchangeKakaoCode, fetchKakaoUser, KAKAO_REDIRECT_URI,
} from '../lib/kakao-login.js';
import { english } from '../game/i18n.js';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');

test('카카오 state 는 app_/web_ + nonce 만 받는다', () => {
  const a = makeAuthState('app', 'abcdef0123456789');
  assert.equal(a, 'app_abcdef0123456789');
  assert.deepEqual(parseAuthState(a), { surface: 'app', nonce: 'abcdef0123456789' });
  assert.deepEqual(parseAuthState(makeAuthState('web', '12345678-abcd')), { surface: 'web', nonce: '12345678-abcd' });
  for (const bad of ['', 'web_short', 'app_abc', 'x_abcdefghij', '../web_abcdefghij', 'web_abcdefghij<script>']) {
    assert.equal(parseAuthState(bad).surface, '', '잘못된 state: ' + bad);
  }
});

test('카카오 인가 주소는 REST 키·등록된 redirect_uri(www.eco-quest.kr)·state 를 싣는다', () => {
  const url = buildKakaoAuthorizeUrl({ restKey: 'RESTKEY', state: 'app_12345678' });
  const u = new URL(url);
  assert.equal(u.origin + u.pathname, 'https://kauth.kakao.com/oauth/authorize');
  assert.equal(u.searchParams.get('client_id'), 'RESTKEY');
  assert.equal(u.searchParams.get('redirect_uri'), 'https://www.eco-quest.kr');
  assert.equal(u.searchParams.get('response_type'), 'code');
  assert.equal(u.searchParams.get('state'), 'app_12345678');
  assert.equal(KAKAO_REDIRECT_URI, 'https://www.eco-quest.kr');
});

test('카카오 사용자 응답을 읽고, 옛 계정 이메일·새 uid 를 만든다', () => {
  assert.equal(legacyKakaoEmail(4960879023), 'kakao_4960879023@ecoquest.kakao');
  assert.equal(newKakaoUid(4960879023), 'kakao_4960879023');
  const p = parseKakaoUser({ id: 4960879023, kakao_account: { profile: { nickname: '  숲  지기 ', profile_image_url: 'https://img.example/a.jpg' } } });
  assert.deepEqual(p, { kakaoId: '4960879023', nickname: '숲 지기', photoUrl: 'https://img.example/a.jpg' });
  /* 닉네임·사진 동의를 안 했어도 id 만 있으면 로그인할 수 있어야 합니다. */
  assert.deepEqual(parseKakaoUser({ id: 12345 }), { kakaoId: '12345', nickname: '', photoUrl: '' });
  assert.equal(parseKakaoUser({}), null);
  assert.equal(parseKakaoUser({ id: 'abc' }), null);
  /* 사진은 https 주소만 받습니다. */
  assert.equal(parseKakaoUser({ id: 1, properties: { profile_image: 'javascript:alert(1)' } }).photoUrl, '');
});

test('앱 복귀 딥링크에는 provider=kakao·custom_token·state 가 들어간다', () => {
  const link = new URL(buildAppKakaoDeepLink({ customToken: 'ct_abc', state: 'app_12345678', nickname: '숲지기' }));
  assert.equal(link.protocol, 'kr.ecoquest.app:');
  assert.equal(link.hostname, 'auth');
  assert.equal(link.searchParams.get('provider'), 'kakao');
  assert.equal(link.searchParams.get('custom_token'), 'ct_abc');
  assert.equal(link.searchParams.get('state'), 'app_12345678');
});

test('카카오 코드 교환·사용자 조회는 실제 요청 모양대로 동작한다(가짜 fetch)', async () => {
  const calls = [];
  const fakeFetch = async (url, opt) => {
    calls.push({ url, opt });
    if (url.includes('/oauth/token')) return { ok: true, status: 200, json: async () => ({ access_token: 'AT' }) };
    return { ok: true, status: 200, json: async () => ({ id: 777, properties: { nickname: '별' } }) };
  };
  const token = await exchangeKakaoCode({ code: 'CODE12345', restKey: 'RK', fetchImpl: fakeFetch });
  assert.equal(token, 'AT');
  const body = new URLSearchParams(calls[0].opt.body);
  assert.equal(body.get('grant_type'), 'authorization_code');
  assert.equal(body.get('client_id'), 'RK');
  assert.equal(body.get('redirect_uri'), 'https://www.eco-quest.kr');
  assert.equal(body.get('code'), 'CODE12345');
  const user = await fetchKakaoUser({ accessToken: 'AT', fetchImpl: fakeFetch });
  assert.deepEqual(user, { kakaoId: '777', nickname: '별', photoUrl: '' });
  assert.equal(calls[1].opt.headers.Authorization, 'Bearer AT');
  await assert.rejects(() => exchangeKakaoCode({ code: 'x', restKey: 'RK', fetchImpl: async () => ({ ok: false, status: 400, json: async () => ({ error: 'invalid_grant', error_description: 'bad code' }) }) }), /bad code/);
});

test('api/kakao-login.js: 키는 환경변수에만 있고, 확인한 사용자에게 맞춤 토큰을 발급한다', () => {
  const api = read('../api/kakao-login.js');
  assert(api.includes("process.env.KAKAO_REST_API_KEY"), 'REST 키는 환경변수에서 읽습니다');
  assert(!/649f9467c7050c5be787d09b97ed7023/.test(api) && !/kko_/.test(api), '옛 카카오 키·공개 비밀번호가 서버 코드에 남으면 안 됩니다');
  assert(api.includes('createCustomToken'), 'Firebase 맞춤 토큰 발급');
  assert(api.includes('verifyIdToken') === false, '익명 연결은 쓰지 않고 카카오 계정 uid 로 로그인합니다');
  assert(api.includes('legacyKakaoEmail'), '옛 카카오 계정(kakao_<id>@ecoquest.kakao) 이어 쓰기');
  assert(api.includes('updateUser') && api.includes('randomBytes'), '옛 공개 비밀번호는 임의값으로 잠급니다');
  assert(api.includes("res.status(302)"), 'GET ?start=1 은 카카오로 302');
  assert(api.includes('buildKakaoAuthorizeUrl'), '인가 주소는 공용 도우미로 만듭니다');
  assert(api.includes("process.env.KAKAO_REDIRECT_URI || KAKAO_REDIRECT_URI"), 'redirect_uri 는 기본값 + 환경변수 덮어쓰기');
});

test('kakao-auth.html: 앱은 딥링크로, 웹은 signInWithCustomToken 으로 끝난다', () => {
  const html = read('../kakao-auth.html');
  assert(html.includes("fetch('/api/kakao-login'"), '카카오 인가 코드를 서버에 보냅니다');
  assert(html.includes("provider', 'kakao'"), '딥링크에 provider=kakao');
  assert(html.includes("custom_token"), '딥링크에 custom_token');
  assert(html.includes('kr.ecoquest.app://auth'), '앱 복귀 주소');
  assert(html.includes('signInWithCustomToken'), '웹은 Firebase 맞춤 토큰 로그인');
  assert(html.includes("location.replace('/game/')"), '웹은 뽀송별 화면으로 이동');
  assert(/authDomain:\s*'eco-quest\.kr'/.test(html), 'authDomain 은 eco-quest.kr');
  assert(!/KAKAO_REST_API_KEY/.test(html), 'REST 키는 페이지에 없습니다');
});

test('루트 index.html 이 카카오 복귀(?code=&state=app_|web_)를 kakao-auth.html 로 넘긴다', () => {
  const html = read('../index.html');
  assert(html.includes("location.replace('/kakao-auth.html'+location.search)"), '카카오 코드 복귀 전달');
  assert(html.includes('/^(app|web)_[A-Za-z0-9-]{8,64}$/'), '뽀송별 카카오 로그인 state 만 넘깁니다');
});

test('data.js: 간편 소셜 로그인·맞춤 토큰·애플 로그인 경로', () => {
  const data = read('../game/data.js');
  assert(data.includes('export async function socialLogin('), 'socialLogin');
  assert(data.includes('export async function openAppSocialLogin('), 'openAppSocialLogin');
  assert(data.includes("SITE_ORIGIN+'/api/kakao-login?start=1&state=app_'"), '앱 카카오 시작 주소');
  assert(data.includes('/api/kakao-login?start=1&state=web_'), '웹 카카오 시작 주소');
  assert(data.includes("p.AppAuthSession.start({url,callbackScheme:'kr.ecoquest.app'})"), 'iOS 는 AppAuthSession');
  assert(data.includes('A.signInWithCustomToken(auth,payload.custom_token)'), '카카오 맞춤 토큰 로그인');
  assert(data.includes("new A.OAuthProvider('apple.com')") && data.includes('sp.credential({idToken:payload.id_token,accessToken:payload.access_token||\'\'})'), '애플 로그인 자격 증명');
  assert(data.includes('A.linkWithCredential(cur,gcred)'), '기록 지키기: 익명 계정에 구글 연결');
  assert(data.includes('export const APPLE_LOGIN_ENABLED=true'), '2026-12-31: Apple 콘솔 설정을 마친 뒤 켰다(iOS 1.0.8)');
  assert(data.includes('for(const k of [\'provider\',\'id_token\',\'access_token\',\'custom_token\',\'state\',\'nickname\'])'), 'iOS 복귀 주소에서 모든 값 읽기');
  /* 옛 흐름(테스트 보호): login() 은 앱에서 패널만 연다 */
  const loginFn = data.slice(data.indexOf('export async function login()'), data.indexOf('/* ── 간편 소셜 로그인'));
  assert(loginFn.includes("dispatchEvent(new CustomEvent('pposong-app-login'))"), 'login() 은 앱 안 패널을 엽니다');
});

test('화면: 계정과 로그인 패널에 구글·카카오 버튼, 기록 지키기 탭·비밀번호 찾기', () => {
  const appLogin = read('../game/app-login.js');
  assert(appLogin.includes("id: 'google', label: 'Google로 계속하기'"), '구글 버튼');
  assert(appLogin.includes("id: 'kakao', label: '카카오로 계속하기'"), '카카오 버튼');
  assert(appLogin.includes("id: 'apple', label: 'Apple로 계속하기'"), '애플 버튼');
  assert(appLogin.includes("isAppShell() && isIosPlatform() && APPLE_LOGIN_ENABLED"), '애플 버튼은 iOS 앱에서 설정을 켤 때만');
  assert(appLogin.includes("['signin', '로그인'], ['signup', '회원가입'], ['link', '기록 지키기']"), '세 탭 모두 늘 보임');
  assert(appLogin.includes("if (mode === 'signin' || mode === 'link')"), '기록 지키기 화면에도 비밀번호 찾기');
  const account = read('../game/account.js');
  assert(account.includes("from './app-login.js?v=8'"), 'account.js 가 간편 버튼을 같이 씁니다');
  assert(account.includes('renderSocialButtons(host, { onSocial: o.onSocial, link: true })'), '익명(내 정보) 화면에도 간편 로그인 버튼');
  const main = read('../game/main.js');
  assert(main.includes('async function handleSocialLogin('), 'handleSocialLogin');
  assert(main.includes('onSocial:(provider)=>handleSocialLogin(provider,{link:appLoginMode===\'link\'})'), '로그인 패널에서 socialLogin 연결');
  assert(main.includes('onSocial:(provider)=>handleSocialLogin(provider,{link:true})'), '내 정보에서 socialLogin 연결');
  /* 2026-12-29 사용자 지시: ☰ 메뉴 걸음 타일 제거(미션 목록 타일은 유지) */
  assert(!main.includes("['steps','🚶','걸음']"), '☰ 메뉴 걸음 타일 없음');
  assert(main.includes('🚶 걸음 적립'), '미션 목록의 걸음 적립 타일은 유지');
});

test('간편 로그인 문구가 영어로 있다', () => {
  for (const [ko, en] of [
    ['Google로 계속하기', 'Continue with Google'],
    ['카카오로 계속하기', 'Continue with Kakao'],
    ['Apple로 계속하기', 'Continue with Apple'],
    ['또는 이메일로', 'Or with email'],
    ['카카오 계정으로 로그인했어요', 'Signed in with Kakao'],
    ['Apple 계정으로 로그인했어요', 'Signed in with Apple'],
  ]) assert.equal(english(ko), en, ko);
});

test('앱 번들(www)과 Android 복귀 처리도 같은 모양을 받는다', () => {
  /* 2026-12-31: 1.0.8(웹 39f17d6 번들)이 스토어 심사 중이라 그 번들은 웹의 새 수정(대화 바 탭바 위로·접속 문서
     쪽 넘김·패널 위 플로팅 버튼 숨김)을 아직 담지 않습니다. 1.0.9 번들을 만들 때 game/ 을 www/ 로 그대로
     복사하면 아래 '같다' 검사가 두 벌을 다시 맞춰 봅니다. */
  const appHtml = read('../../apps/ecoquest-app/www/index.html');
  const pending108 = /main\.js\?v=67/.test(appHtml);
  /* 2027-01-01: 1.0.9(main.js v71)가 양 스토어 심사 중이라 그 번들(www/)은 이 브랜치(1.1.0 A안 미리보기)의
     data.js·main.js·i18n.js·style.css 수정을 담지 않습니다. 1.1.0 번들을 구울 때 www/ 를 새로 복사합니다. */
  const pending109 = /main\.js\?v=71/.test(appHtml);
  /* 2027-01-02: 1.4.0 앱 번들(main.js v78)이 심사 중이라 1.6.0 웹 수정(별빛·광고 한도·로그인 유도·초대 500 별빛)을 담지 않습니다.
     안 바뀌지 않은 파일(app-login·account)만 맞춰 보고, 1.6.0 번들을 구울 때 www/ 를 새로 복사합니다. */
  const pending140 = /main\.js\?v=78/.test(appHtml);
  /* 2027-01-02 2.3: 웹(app-login.js·account.js 포함)이 모듈 버전 통일·내 정보 개편으로 바뀌어 1.4.0 번들(www/)과 맞는 파일이 없습니다. */
  const pending230 = /main\.js\?v=9[234]/.test(read('../game/index.html'));
  /* 2027-01-03 2.5: 웹(main.js v94)이 2.4.0 앱 번들(www/ · main.js v93)보다 먼저 나갑니다(2.4.0 은 스토어 심사 중).
     2.5.0 앱 번들을 구울 때 www/ 를 새로 복사하면 두 벌이 다시 같아집니다. */
  const pending250 = /main\.js\?v=95/.test(read('../game/index.html')) && /main\.js\?v=93/.test(appHtml);
  const bundleSame = pending250 ? [] : pending108 ? ['account.js', 'i18n.js'] : pending109 ? ['app-login.js', 'account.js'] : pending140 ? (pending230 ? [] : ['app-login.js', 'account.js']) : ['data.js', 'app-login.js', 'account.js', 'main.js', 'i18n.js', 'style.css'];
  for (const f of bundleSame) {
    assert.equal(read('../../apps/ecoquest-app/www/' + f), read('../game/' + f), f + ' 가 웹과 앱 번들에서 달라요');
  }
  const java = read('../../apps/ecoquest-app/android/app/src/main/java/kr/ecoquest/app/MainActivity.java');
  for (const k of ['"provider"', '"id_token"', '"access_token"', '"custom_token"', '"state"', '"nickname"']) {
    assert(java.includes(k), 'MainActivity 복귀 파라미터 ' + k);
  }
  assert(java.includes('custom_token'), '카카오 맞춤 토큰 복귀');
  const plist = read('../../apps/ecoquest-app/ios/App/App/Info.plist');
  assert(plist.includes('<string>kr.ecoquest.app</string>'), 'iOS URL 스킴 유지');
});
