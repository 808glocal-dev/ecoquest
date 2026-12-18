/* 앱(안드로이드·iOS) 구글 로그인 수정 점검 (2026-12-17)
   - 안드로이드 크롬 커스텀 탭에서 "missing initial state" 로 실패한 원인:
     로그인 페이지(eco-quest.kr)와 Firebase 인증 도우미(firebaseapp.com)의 도메인이 달라
     브라우저가 서드파티 저장소를 막은 것. 같은 도메인으로 맞추고 /__/auth/* 를
     투명하게 프록시하는 방식(Firebase 문서 '리디렉션 베스트 프랙티스' Option 3)으로 고칩니다.
   이 파일은 그 설정이 다시 흐트러지지 않게 지킵니다. jsdom 없이 파일 읽기만 씁니다. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const FIREBASE_HOST = 'ecoquest-c6380.firebaseapp.com';

test('vercel.json 이 /__/auth/* 를 firebaseapp.com 으로 투명하게 넘긴다', () => {
  const cfg = JSON.parse(read('../vercel.json'));
  const rewrites = cfg.rewrites || [];
  const auth = rewrites.find((r) => r.source === '/__/auth/:path*');
  assert.ok(auth, '/__/auth/:path* rewrite 가 있어야 합니다');
  assert.equal(auth.destination, `https://${FIREBASE_HOST}/__/auth/:path*`);
  /* 리디렉트가 아니라 리라이트여야 합니다(302 로 넘기면 저장소가 다시 갈라집니다). */
  assert.ok(!(cfg.redirects || []).some((r) => String(r.source).startsWith('/__/auth')),
    '인증 경로는 리디렉트가 아니라 리라이트로 넘깁니다');
  /* 리라이트는 위에서부터 먼저 맞는 규칙이 쓰이므로 인증 경로가 앞에 있어야 합니다. */
  assert.equal(rewrites[0].source, '/__/auth/:path*', '인증 경로 rewrite 를 가장 앞에 둡니다');
});

test('로그인 페이지는 자기 도메인을 authDomain 으로 쓴다', () => {
  const html = read('../app-auth.html');
  assert(/authDomain:\s*'eco-quest\.kr'/.test(html), "authDomain 은 'eco-quest.kr' 이어야 합니다");
  assert(!new RegExp(`authDomain:\\s*'${FIREBASE_HOST.replace(/\./g, '\\.')}'`).test(html),
    'authDomain 을 다시 firebaseapp.com 으로 두면 안 됩니다');
  /* 나머지 설정은 그대로 */
  assert(html.includes("apiKey: 'AIzaSyAMpLdwkyXS1usudjbkI7BcyjvbY8VZzxY'"));
  assert(html.includes("projectId: 'ecoquest-c6380'"));
});

test('로그인 방식(리디렉트 → 딥링크 → 앱 세션)은 그대로 유지된다', () => {
  const html = read('../app-auth.html');
  assert(html.includes('signInWithRedirect'), '구글 리디렉트 로그인을 씁니다');
  assert(html.includes('getRedirectResult'), '돌아온 결과를 확인합니다');
  assert(html.includes("const APP_DEEP_LINK = 'kr.ecoquest.app://auth'"), '앱 복귀 주소가 그대로여야 합니다');
  assert(html.includes('id_token='), '앱에 넘기는 ID 토큰 처리가 남아 있어야 합니다');
  /* 앱 웹뷰 쪽(completeAppLogin)은 손대지 않았는지: 자격 증명으로 세션을 만드는 부분 */
  const data = read('../game/data.js');
  assert(data.includes('signInWithCredential'), '웹뷰는 ID 토큰으로 세션을 만듭니다');
  assert(data.includes("const APP_AUTH_PAGE='https://eco-quest.kr/app-auth.html'"), '앱이 여는 로그인 주소가 그대로여야 합니다');
});

test('게임 화면 위쪽 계정 칩이 내 정보(로그아웃) 화면을 연다', () => {
  const main = read('../game/main.js');
  assert(/import \{renderAccountBody\} from '\.\/account\.js\?v=\d+'/.test(main), 'account.js 를 버전 쿼리와 함께 불러야 합니다');
  assert(/el\('loginBtn'\)\.onclick=\(\)=>\{[^}]*renderAccount\(\)/.test(main), '로그인한 뒤 닉네임을 누르면 내 정보를 엽니다');
  /* 안내 패널에도 내 정보로 가는 길을 남깁니다. */
  assert(main.includes('👤 내 정보 · 로그아웃'), '안내 패널에서도 내 정보로 갈 수 있어야 합니다');
  assert(main.includes("if(panelKind==='account')renderAccount()"), '로그아웃·로그인 뒤 화면을 다시 그립니다');
});

test('로그아웃은 data.js 의 logout 을 부르고 상태 정리를 그대로 탄다', () => {
  const main = read('../game/main.js');
  const body = main.slice(main.indexOf('async function doLogout()'));
  const fn = body.slice(0, body.indexOf('\n}\n') + 3);
  /* 로그아웃하기 전에 접속 문서를 먼저 정리해야 합니다(로그아웃 뒤에는 권한이 없어요). */
  assert(fn.indexOf('exitSharedPlanet()') > -1, 'doLogout 은 접속 문서를 먼저 정리합니다');
  assert(fn.indexOf('exitSharedPlanet()') < fn.indexOf('await logout()'), '접속 정리가 로그아웃보다 앞서야 합니다');
  assert(fn.includes('await logout()'), 'doLogout 은 await logout() 을 부릅니다');
  /* 로그아웃하면 여행자 공개·인사함·대화 구독이 닫히는 기존 처리가 살아 있어야 합니다. */
  assert(main.includes('if(!user&&greetingUid){greetingUid=null;stopGreetings();received=[];stopTravelersOnLogout();peerChat.clear();stopAllChatPreviews()}'));
  const data = read('../game/data.js');
  assert(data.includes("deleteDoc(F.doc(db,'pposongPresence',user.uid))"), '로그아웃하면 접속 문서를 지웁니다');
});

test('화면 파일 버전을 올려 기존 기기에서도 새 화면이 내려온다', () => {
  const html = read('../game/index.html');
  assert(/style\.css\?v=16/.test(html), 'style.css?v=16');
  assert(/main\.js\?v=31/.test(html), 'main.js?v=31');
  const css = read('../game/style.css');
  assert(css.includes('.wide{width:100%'), '로그아웃 단추를 누르기 좋은 폭(.wide)');
});

test('앱 번들(로컬 오리진)에서도 인증·API·사이트 링크가 맞게 동작한다', () => {
  const data = read('../game/data.js');
  /* 앱은 로컬 오리진에서 열리므로 미션 인증 API 를 사이트 주소로 절대 경로로 부릅니다. */
  assert(data.includes("fetch((isAppShell()?SITE_ORIGIN:'')+'/api/pposong-verify'"), '앱에서는 인증 API 를 사이트 절대 주소로 부릅니다');
  /* iOS 는 ASWebAuthenticationSession 네이티브 플러그인으로 로그인 결과를 직접 받습니다. */
  assert(data.includes("p.AppAuthSession.start({url,callbackScheme:'kr.ecoquest.app'})"), 'iOS 앱 로그인은 AppAuthSession 을 씁니다');
  assert(data.includes('export function openSitePath'), '사이트 안쪽 링크를 브라우저로 여는 함수');
  const main = read('../game/main.js');
  assert(main.includes("isAppShell()&&href.startsWith('/')&&!href.startsWith('//')"), '앱에서는 /privacy 같은 링크를 앱 안에서 열지 않습니다');
  const api = read('../api/pposong-verify.js');
  assert(api.includes("'capacitor://localhost'") && api.includes("'https://localhost'"), '앱 출처 CORS 허용');
  assert(api.includes("req.method==='OPTIONS'"), 'CORS 사전 요청(OPTIONS) 응답');
});
