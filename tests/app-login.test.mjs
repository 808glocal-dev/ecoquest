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
  assert(/function openAccountOrLogin\(\)\{[^}]*renderAccount\(\)/.test(main), '로그인한 뒤 닉네임을 누르면 내 정보를 엽니다(openAccountOrLogin)');
  assert(main.includes("el('loginBtn').onclick=openAccountOrLogin"), '위쪽 계정 칩이 내 정보·로그인 화면을 엽니다');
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
  /* 2026-12-25: 인사·대화를 별 위로(토끼 손 흔들기·말풍선·아래 대화 바, ☰ 메뉴 별도 화면) — style.css v22, main.js v54 */
  /* 2026-12-27 (1.0.4): 보상형 광고·오토 3종·오늘의 추천 미션·랜덤 착륙 — style.css v24, main.js v58 */
  /* 2026-12-27 (1.0.4 스토어 제출): 이메일 없이 익명으로 바로 시작 — main.js v59 (기록 지키기는 내 정보의 선택) */
  /* 2027-01-01 (1.1.0 A안): style.css v33 · main.js v72 */
  /* 2027-01-01: 팀 정원 50명·모임 이름 짓기/수정 — style.css v35, main.js v75 */
  /* 2027-01-02 (1.6.0): 🏡 내 집(아늑한 토끼집) + 전 별 오픈 + 별빛 500 초대 + 로그인 유도 + 광고 한도 20회 — style.css v39, main.js v80 */
  /* 2027-01-02 (1.6.4): 상단 2행 버튼 아이콘만(36×36 원형) — style.css v44, main.js v84 */
  /* 2027-01-02 (1.6.5): 다른 여행자 구름 날개 부유(#87741) + 쓰레기 20개 버그 수정(#87751/#87768) — main.js v86 */
  assert(/style\.css\?v=48/.test(html), 'style.css?v=48');
  /* 2026-12-29: 걸음 적립 — style.css v25, main.js v60 → 간편 소셜 로그인 — style.css v26, main.js v61 → 기프티콘 1P=1원 — main.js v64 */
  assert(/main\.js\?v=92/.test(html), 'main.js?v=92');
  const css = read('../game/style.css');
  assert(css.includes('.wide{width:100%'), '로그아웃 단추를 누르기 좋은 폭(.wide)');
  /* 2026-12-19: 앱 안 로그인 화면 스타일 */
  assert(css.includes('.login-form{'), '로그인 폼 스타일(.login-form)');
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

/* ── 2026-12-19: 앱 안에서 끝나는 로그인(이메일·비밀번호) ───────────────────
   사용자가 "앱에서는 이렇게 로그인 하지 않기로 했잖아"라며 앱에서 구글 로그인 창이
   바깥으로 나가는 것을 싫어했습니다. 앱 셸에서는 앱 안 로그인 화면을 열고,
   웹브라우저의 구글 로그인은 그대로 둡니다. */
test('앱 셸에서는 바깥 브라우저 대신 앱 안 로그인 화면을 연다', () => {
  const data = read('../game/data.js');
  const loginFn = data.slice(data.indexOf('export async function login()'), data.indexOf('/* ── 앱 안에서 끝나는 로그인'));
  assert(loginFn.includes('if(isAppShell())'), '앱 셸인지 먼저 확인합니다');
  assert(loginFn.includes("dispatchEvent(new CustomEvent('pposong-app-login'))"), '앱에서는 앱 안 로그인 화면을 열도록 알립니다');
  assert(!loginFn.includes('openAppGoogleLogin('), '앱 로그인에서 구글 바깥 브라우저 창(openAppGoogleLogin)을 더는 부르지 않습니다');
  assert(loginFn.includes('signInWithRedirect'), '웹브라우저는 지금처럼 구글 리디렉트 로그인을 씁니다');
  /* 옛 흐름(딥링크·토큰 처리)은 지우지 않고 남겨 둡니다. */
  assert(data.includes('export async function openAppGoogleLogin'), '옛 구글 로그인 함수는 남겨 둡니다');
  assert(data.includes('export function completeAppLogin'), '옛 앱 로그인 토큰 처리(completeAppLogin)는 남겨 둡니다');
  assert(data.includes('signInWithCredential'), '옛 흐름의 자격 증명 세션 만들기는 그대로');
  const main = read('../game/main.js');
  assert(main.includes("window.addEventListener('pposong-app-login',()=>openAppLogin())"), 'main.js 가 앱 안 로그인 화면을 엽니다');
  assert(/import \{renderAppLoginBody\} from '\.\/app-login\.js\?v=\d+'/.test(main), 'app-login.js 를 버전 쿼리와 함께 불러야 합니다');
});

test('앱 안 로그인은 Firebase 이메일·비밀번호 인증으로 로그인·가입·재설정을 한다', () => {
  const data = read('../game/data.js');
  for (const name of ['signInWithEmail', 'signUpWithEmail', 'sendPasswordReset', 'isNicknameTaken']) {
    assert(new RegExp(`export (async )?function ${name}\\(`).test(data), name + ' 함수가 있어야 합니다');
  }
  assert(data.includes('A.signInWithEmailAndPassword(auth,mail,pw)'), '이메일·비밀번호 로그인');
  assert(data.includes('A.createUserWithEmailAndPassword(auth,mail,pw)'), '이메일·비밀번호 회원가입');
  assert(data.includes('A.sendPasswordResetEmail(auth,mail)'), '비밀번호 재설정 메일');
  const appLogin = read('../game/app-login.js');
  assert(appLogin.includes("from './data.js?v="), 'app-login.js 도 data.js 버전 쿼리를 씁니다');
  for (const label of ['로그인', '회원가입', '이메일', '비밀번호', '비밀번호 확인', '닉네임', '비밀번호를 잊었어요', '로그인 없이 둘러보기']) {
    assert(appLogin.includes(`'${label}'`), '화면 문구: ' + label);
  }
  assert(appLogin.includes('emailAuthMessage(e)'), '오류는 한국어 안내로 바꿔 보여 줍니다');
  /* 비밀번호 찾기는 메일 링크가 필요하다는 안내를 남깁니다. */
  assert(appLogin.includes('메일의 링크는 웹브라우저에서 열려요'), '재설정 메일 링크가 웹에서 열린다는 안내');
});

test('회원가입은 기존 회원 문서와 같은 모양으로 users/{uid} 를 만들고 닉네임을 저장한다', () => {
  const data = read('../game/data.js');
  const fn = data.slice(data.indexOf('async function ensureProfileDocument'), data.indexOf('/* 닉네임 겹침 확인'));
  for (const k of ['point:0', 'missionCount:0', 'streak:0', 'doneMissions:[]', 'co2:0', 'todayMissions:[]', 'activeChallenges:[]', 'createdAt:F.serverTimestamp()', 'data.nickname=nick']) {
    assert(fn.includes(k), '회원 문서 초기값: ' + k);
  }
  assert(fn.includes('F.setDoc(ref,data)'), 'users/{uid} 생성');
  assert(fn.includes("stats','global") && fn.includes('totalUsers:F.increment(1)'), '전체 회원 수 증가');
  assert(data.includes("F.where('nickname','==',nick)"), '닉네임 겹침은 기존 nickname_unique_patch 처럼 users 의 nickname 으로 확인합니다');
  assert(data.includes('NICKNAME_MIN=2,NICKNAME_MAX=12,PASSWORD_MIN=6'), '닉네임 2~12글자·비밀번호 6자 이상');
});

test('1.0.4(2026-12-27): 로그인 창 없이 익명으로 바로 시작하고, 이메일은 기록 지키기(선택)로만 남긴다', () => {
  const account = read('../game/account.js');
  assert(account.includes("이 기기에만 저장 중 · 이메일 연결하면 기기를 바꿔도 남아요"), '익명 계정 안내 문구');
  assert(account.includes("'이메일 연결 (선택)'"), '내 정보의 선택 항목으로만 이메일 연결');
  assert(account.includes('o.guest'), '익명 계정 상태를 따로 그립니다');
  const main = read('../game/main.js');
  /* 로그인 창을 띄우는 옛 문구가 진행 흐름에 남아 있지 않습니다. */
  assert(!main.includes("isAppShell()?'이메일로 로그인':'Google로 로그인'"), '앱 흐름에 이메일 로그인 유도 문구 없음');
  assert(!main.includes("await login()"), '미션·상점·지갑 흐름이 login() 을 부르지 않습니다');
  const data = read('../game/data.js');
  assert(data.includes('A.signInAnonymously(auth)'), '익명 세션 자동 시작');
  assert(data.includes('A.linkWithCredential(cur,A.EmailAuthProvider.credential(mail,pw))'), '기록 지키기는 linkWithCredential 로 익명 계정을 그대로 연결');
  assert(data.includes('export async function ensureGuestSession'), 'ensureGuestSession 재사용');
  const api = read('../api/pposong-ad-reward.js');
  assert(!api.includes("sign_in_provider === 'anonymous'"), '광고 보상 API 가 익명 토큰을 거절하지 않습니다');
  /* 웹 로그인 화면(app-auth.html)은 지우지 않고 그대로 둡니다. */
  const html = read('../app-auth.html');
  assert(html.includes('signInWithRedirect'), '웹/옛 앱용 구글 로그인 페이지는 그대로');
});

test('앱 안 로그인 문구가 영어로도 자연스럽게 바뀐다', async () => {
  const { english } = await import('../game/i18n.js');
  const cases = [
    ['이메일로 로그인', 'Log in with email'],
    ['회원가입', 'Sign up'],
    ['비밀번호를 잊었어요', 'Forgot password?'],
    ['비밀번호는 6자 이상으로 정해 주세요.', 'Please set a password of 6 characters or more.'],
  ];
  for (const [ko, en] of cases) assert.equal(english(ko), en, ko);
});

/* ── 2027-01-01: 뽀송별 1.0.9 로그인 보완 ─────────────────────────────────────
   ① 첫 화면(deel.)에 Apple 버튼(글리프 SVG + CSS)과 기록 지키기(link) 안내 문구
   ② '기존 계정으로 로그인하기'를 오류 메시지 바로 아래에 미리 두고 오류 때만 보여 줌
   ③ completeAppLogin Apple 분기의 linkWithCredential → signInWithCredential 폴백 */
test('1.0.9 첫 화면(deel.)에 Apple 버튼(글리프 SVG·CSS)과 기록 지키기 안내 문구가 있다', () => {
  const appLogin = read('../game/app-login.js');
  const css = read('../game/style.css');
  assert(appLogin.includes('const APPLE_SVG = '), 'Apple 로고 글리프 SVG');
  assert(appLogin.includes('fill="currentColor"'), 'Apple 글리프는 글자색을 따라감');
  const start = appLogin.slice(appLogin.indexOf('function renderDeelStart(box, o = {})'), appLogin.indexOf('/* ── 이메일 로그인·회원가입·기록 지키기 폼'));
  assert(start.includes("socialProviders().filter((p) => p.id === 'google' || p.id === 'apple')"), '첫 화면에는 Google·Apple 버튼');
  assert(start.includes("icon.innerHTML = id === 'google' ? GOOGLE_G_SVG : APPLE_SVG"), 'Apple 글리프를 그린다');
  assert(start.includes("mk('button', 'deel-btn deel-' + id)"), 'deel-apple 버튼(deel-btn)');
  assert(start.includes("if (o.link) page.append(mk('p', 'deel-note', '지금 이 기기의 기록에 그대로 연결돼요. 폰을 바꿔도 기록이 남아요.'))"), '기록 지키기(link) 문맥 안내 문구');
  assert(appLogin.includes("await o.onSocial('apple')") === false && start.includes('await o.onSocial(id)'), 'Apple 버튼도 onSocial(apple) 로 로그인');
  assert(css.includes('.deel-btn.deel-apple{'), 'Apple 알약 CSS(.deel-btn.deel-apple)');
  assert(css.includes('.deel-skip{'), '로그인 없이 둘러보기 CSS(.deel-skip)');
  assert(css.includes('.deel-note{'), 'link 안내 CSS(.deel-note)');
  /* Apple 은 iOS 앱에서 APPLE_LOGIN_ENABLED 를 켰을 때만 socialProviders() 에 들어온다(지침 4.8) */
  assert(appLogin.includes("if (isAppShell() && isIosPlatform() && APPLE_LOGIN_ENABLED) list.push({ id: 'apple', label: 'Apple로 계속하기' });"), 'Apple 은 iOS 앱에서만');
});

test('1.0.9 기존 계정으로 로그인하기 버튼은 오류 메시지 바로 아래에 미리 두고 오류 때만 보여 준다', () => {
  const appLogin = read('../game/app-login.js');
  const form = appLogin.slice(appLogin.indexOf('function renderLoginForm(box, o = {})'));
  assert(form.includes("const existingBox = mk('div', 'login-existing');\n  existingBox.hidden = true;"), '처음엔 숨김 상태로 만든다');
  assert(form.includes("existingBox.append(existingBtn, existingNote);\n  box.append(existingBox);"), '안내 한 줄과 함께 미리 배치');
  assert(form.includes("function offerExistingLogin(mail, password) {\n    existingMail = mail; existingPw = password;\n    existingBox.hidden = false;\n  }"), '오류 때 hidden=false 만 전환');
  assert(!form.includes('box.append(existingBtn)'), '닫기 아래(패널 맨 끝)로 덧붙이지 않는다');
  const idx = { msg: form.indexOf('box.append(msg)'), existing: form.indexOf('box.append(existingBox)'), reset: form.indexOf('box.append(reset)'), skip: form.indexOf('box.append(skip)') };
  assert(idx.msg > -1 && idx.existing > -1 && idx.reset > -1 && idx.skip > -1, '요소가 모두 있다');
  assert(idx.msg < idx.existing && idx.existing < idx.reset && idx.existing < idx.skip, '순서: 오류 메시지 → 기존 계정 로그인 → 비밀번호 찾기 → 닫기');
  const css = read('../game/style.css');
  assert(css.includes('.login-existing[hidden]{display:none}'), 'hidden 일 때 숨김 CSS');
});

test('1.0.9 completeAppLogin Apple 분기: 기록 지키기(link)면 익명 계정에 연결하고, 실패하면 기존 계정 로그인으로 넘어간다', async () => {
  const data = read('../game/data.js');
  const at = data.indexOf("}else if(provider==='apple'){");
  const fn = data.slice(at, data.indexOf("}else{\n   const gcred=A.GoogleAuthProvider.credential(payload.id_token);", at));
  assert(fn.includes("sp.credential({idToken:payload.id_token,accessToken:payload.access_token||''})"), 'Apple 자격 증명');
  assert(fn.includes("link=localStorage.getItem(APP_AUTH_LINK_KEY)==='1'"), '기록 지키기(link) 플래그');
  assert(fn.includes('if(link&&cur&&cur.isAnonymous){'), '익명 세션일 때만 연결');
  assert(fn.includes('try{cred=await A.linkWithCredential(cur,acred)}'), 'linkWithCredential 로 익명 계정 유지');
  assert(fn.includes("code==='auth/credential-already-in-use'||code==='auth/email-already-in-use'||code==='auth/provider-already-linked')cred=await A.signInWithCredential(auth,acred)"), '이미 다른 계정에 쓰인 Apple 이면 signInWithCredential 폴백');
  assert(fn.includes('else throw e;'), '그 밖의 오류는 그대로 알림');
  assert(fn.includes("}else{\n    cred=await A.signInWithCredential(auth,acred);\n   }"), 'link 가 아니면 지금처럼 signInWithCredential');
  const { english } = await import('../game/i18n.js');
  assert.equal(english('Apple로 이동하는 중…'), 'Opening Apple…');
  assert.equal(english('지금 이 기기의 기록에 그대로 연결돼요. 폰을 바꿔도 기록이 남아요.'), 'Links to the records on this device right here. They stay even if you change phones.');
});

test('1.0.9 패널이 열려 있으면 자동 수확·자동 산책 플로팅 버튼이 패널 위를 덮지 않는다(z-index·숨김)', () => {
  const css = read('../game/style.css');
  const main = read('../game/main.js');
  /* 패널(z-index 19)이 떠 있는 조작 버튼(#landBar 18·#todayBanner 17·#actions 16)보다 위에 있고, 하단 탭바(22)·대화 바(26) 아래 */
  const z = (sel) => {
    /* 같은 선택자의 규칙이 여러 번 나오면(반응형 덮어쓰기) z-index 를 가진 규칙을 찾는다 */
    let i = -1, m = null;
    while ((i = css.indexOf(sel + '{', i + 1)) > -1) {
      const rule = css.slice(i, css.indexOf('}', i));
      m = /z-index:\s*(\d+)/.exec(rule);
      if (m) return Number(m[1]);
    }
    return null;
  };
  const panelZ = z('#panel');
  assert(panelZ >= 16, '#panel z-index 가 플로팅 버튼(#landBar 18·#todayBanner 17·#actions 16)보다 위여야 합니다 (지금 ' + panelZ + ')');
  assert(panelZ > z('#landBar') && panelZ > z('#actions') && panelZ > z('#todayBanner'), '#panel > #landBar·#actions·#todayBanner');
  assert(panelZ < z('#side') && panelZ < z('.chat-dock'), '#panel 은 하단 탭바·대화 바 아래');
  /* 패널이 열려 있는 동안(#world.panel-open) 자동 수확·자동 산책이 들어 있는 #landBar 와 #actions·#todayBanner 를 숨긴다 */
  assert(css.includes('#world.panel-open #landBar,#world.panel-open #actions,#world.panel-open #quick,#world.panel-open #todayBanner,#world.panel-open .visitor-menu{display:none!important}'), 'panel-open 이면 플로팅 버튼 숨김');
  /* showPanel 이 열 때 #world 에 panel-open 을 붙이고 closePanel 이 뗀다 */
  assert(main.includes("el('world').classList.add('panel-open')"), 'showPanel: panel-open 붙임');
  assert(main.includes("el('world').classList.remove('panel-open')"), 'closePanel: panel-open 뗌');
  /* 1.1.0: 자동 산책·자동 수확은 '⏳ 자동 수확'(#boostBtn) 하나로 합쳤고 #landBar 안에 있다 → 패널이 열리면 함께 숨는다 */
  const html = read('../game/index.html');
  const bar = html.slice(html.indexOf('<div id="landBar"'), html.indexOf('</div>', html.indexOf('<div id="landBar"')));
  assert(bar.includes('id="boostBtn"') && bar.includes('id="orbitBtn"') && !bar.includes('autoWalkBtn'), '⏳ 자동 수확(#boostBtn) 하나만 #landBar 안에');
});

test('1.0.9 지갑 화면(앱)에 직접 광고 보상 버튼(mountRewardPanel)이 다시 붙는다', () => {
  const main = read('../game/main.js');
  const ad = read('../game/ad-reward.js');
  /* 1.0.5 에서 import 만 되고 마운트가 빠졌던 mountRewardPanel 을 지갑 맨 위에서 부릅니다(앱에서 광고를 띄울 수 있을 때만). */
  const wallet = main.slice(main.indexOf('function renderWallet(){'), main.indexOf('function renderShop()'));
  assert(wallet.includes('if(adRewardAvailable())mountRewardPanel(b,rewardDeps);'), '지갑 화면에서 앱이면 mountRewardPanel 마운트');
  assert(wallet.indexOf('mountRewardPanel(b,rewardDeps)') < wallet.indexOf("'🎁 포인트로 기프티콘 교환'"), '지갑 맨 위(기프티콘 교환 입구 위)');
  assert(main.includes('mountRewardPanel'), 'mountRewardPanel import');
  assert(ad.includes('export function mountRewardPanel(container, deps = {})'), 'mountRewardPanel 구현');
  assert(ad.includes("card.append(mk('strong', '', '📺 광고 보고 포인트 받기'))"), '광고 보고 포인트 받기 카드');
  assert(ad.includes('`광고 보고 ${AD_REWARD.pointsPerAd}P 받기`'), '광고 보고 +5P 버튼');
  assert(ad.includes("if (pf !== 'ios' && pf !== 'android') return false;"), '웹에서는 adRewardAvailable() 이 false → 지갑 화면 그대로');
});
