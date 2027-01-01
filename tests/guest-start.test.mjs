/* 뽀송별 1.0.4(2026-12-27) — 이메일 없이 익명 계정으로 바로 시작 점검.
   · 앱을 열면 로그인 창 없이 익명 세션을 자동으로 만든다.
   · 익명 계정에도 users/{uid} 문서와 기본 닉네임이 자동으로 생긴다.
   · 미션·상점·광고 보상이 익명 계정을 거절하지 않는다.
   · 이메일은 '기록 지키기(선택)'로만 남기고 linkWithCredential 로 익명 계정을 그대로 연결한다.
   · '함께 쌓은 것'(/rank)은 하단 dock의 함께 버튼으로 연다.
   jsdom 없이 파일 읽기만 씁니다. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');

test('앱을 열면 익명 세션을 자동으로 만들고 회원 문서(닉네임 자동)를 준비한다', () => {
  const data = read('../game/data.js');
  const main = read('../game/main.js');
  const fn = data.slice(data.indexOf('export async function ensureGuestSession()'), data.indexOf('export async function linkEmailWithAnonymous'));
  assert(fn.includes('A.signInAnonymously(auth)'), '익명 로그인');
  assert(fn.includes('ensureProfileDocumentOnce(user,\'\')'), '익명 계정에도 users/{uid} 문서를 준비');
  assert(data.includes("let nick=cleanNickname(nickname||u.displayName||'')"), '닉네임 기본값 처리');
  assert(data.includes('defaultNickname()'), '기본 닉네임 자동 생성');
  assert(data.includes("if(taken!==true)return cand"), '닉네임이 겹치면 다시 뽑기');
  assert(/initializeSession\(\)\.then\(async\(\)=>\{[\s\S]*?ensureGuestSession\(\)[\s\S]*?openFirstRunLogin\(\)/.test(main), '앱 시작 시 익명 세션 자동 시작 → 첫 실행 로그인 화면');
});

test('이메일 연결(기록 지키기)은 linkWithCredential 로 익명 계정을 그대로 유지한다', () => {
  const data = read('../game/data.js');
  const fn = data.slice(data.indexOf('export async function linkEmailWithAnonymous'));
  assert(fn.includes('A.linkWithCredential(cur,A.EmailAuthProvider.credential(mail,pw))'), '익명 계정에 이메일·비밀번호 연결');
  assert(fn.includes('auth/email-already-in-use'), '이미 쓰는 이메일이면 안내');
  assert(fn.includes('옮겨지지 않아요'), '기록이 옮겨지지 않는다는 한 줄 안내');
  const appLogin = read('../game/app-login.js');
  assert(appLogin.includes("mode === 'link'"), '연결(link) 화면');
  assert(appLogin.includes('기존 계정으로 로그인하기'), '연결이 안 되면 기존 로그인으로 안내');
  assert(appLogin.includes('linkEmailWithAnonymous'), '연결은 linkEmailWithAnonymous 를 씁니다');
});

test('1.6.0: 서버(광고·미션·상점)는 익명 토큰을 그대로 받고, 웹 화면은 게스트가 포인트 적립·출석·초대·교환을 누르면 Google/Apple 로그인으로 유도한다', () => {
  const main = read('../game/main.js');
  const ad = read('../game/ad-reward.js');
  const api = read('../api/pposong-ad-reward.js');
  assert(!main.includes("&&!s.user.isAnonymous?s.user:null"), '상점이 익명 사용자를 걸러내지 않습니다');
  /* 1.6.0: 서버는 익명 토큰을 거절하지 않는다(심사 중 1.4.0 앱 번들도 같은 API 를 씀) — 로그인 유도는 화면(클라이언트)에서 한다. */
  assert(!api.includes("sign_in_provider === 'anonymous'"), '광고 보상 API 가 익명 토큰을 거절하지 않습니다');
  assert(api.includes('count >= REWARD.dailyLimit'), '익명 uid 도 하루 한도를 그대로 겁니다');
  /* 1.6.0(2027-01-02): 게스트(둘러보기)가 포인트 적립·출석·친구 초대·기프티콘 교환을 누르면 즉시 Google/Apple 로그인 모달 */
  assert(main.includes('function isGuestSession(){const u=getSession().user;return !u||u.isAnonymous}'), '게스트 판정');
  assert(main.includes('function requireSignIn(scope=') && main.includes("notify(SIGNIN_MSG[scope]||SIGNIN_MSG.points)") && main.includes("appLoginMode='signin';renderAppLogin()"), '로그인 유도 모달');
  assert(main.includes("if(requireSignIn('exchange'))renderGiftShop()"), '기프티콘 교환 전 로그인 유도');
  assert(main.includes("requireSignIn('invite')"), '친구 초대 전 로그인 유도');
  assert(main.includes('const rewardDeps={makeElement,makeButton,makeParagraph,notify,getSession,fetchProfile,ensureGuestSession,login,getLang,requireSignIn};'), '광고·출석 등 보상 모듈에 requireSignIn 전달');
  assert(ad.includes('async function signInRequired(deps, scope)') && ad.includes("const gate = await signInRequired(deps, 'points');"), '포인트 적립(광고) 전 게스트면 로그인 유도');
  assert(ad.includes("const checkinGate = await signInRequired(deps, 'checkin');"), '출석체크 전 게스트면 로그인 유도');
  assert(ad.includes("const quizGate = await signInRequired(deps, 'points');"), '퀴즈 적립 전 게스트면 로그인 유도');
  const verify = read('../api/pposong-verify.js');
  assert(verify.includes("if(!usr.exists)return error(res,403,'기존 회원 등록이 먼저 필요해요')"), '미션 인증은 users/{uid} 문서가 있으면 익명도 통과');
  assert(verify.includes("sign_in_provider!=='anonymous'"), '친구 초대 보상은 Google/Apple 등 정식 로그인(비익명)만');
  assert(!/email_verified|u\.email\b/.test(verify + api), '토큰의 email·email_verified 를 요구하지 않습니다');
});

test('로그인 창은 게스트가 포인트 적립·출석·초대·교환을 누를 때만 띄우고, 이메일 연결은 내 정보 안에만 둔다', () => {
  const main = read('../game/main.js');
  assert(!main.includes('await login()'), '진행 흐름에서 login() 을 부르지 않습니다');
  assert(main.includes("onLinkEmail:()=>{appLoginMode='link';renderAppLogin()}"), '내 정보에서만 연결 화면 열기');
  assert(main.includes("window.addEventListener('pposong-app-login',()=>openAppLogin())"), '옛 이벤트도 로그인 창 대신 계정 화면으로');
  const account = read('../game/account.js');
  assert(account.includes('/account-delete'), '계정 및 데이터 삭제 통로를 익명 계정에도 연결');
  const del = read('../account-delete.html');
  assert(del.includes('익명'), '계정 삭제 안내에 익명 계정 경우를 적습니다');
});

test('함께 쌓은 것(/rank)은 하단 dock의 함께 버튼으로 연다(☰ 메뉴는 2026-12-29 제거)', () => {
  const main = read('../game/main.js');
  const html = read('../game/index.html');
  assert(html.includes('data-panel="rank"'), 'dock 함께 버튼');
  assert(!html.includes('id="menuBtn"'), '☰ 메뉴 버튼은 없다');
  assert(!main.includes('renderMenuHome'), '☰ 메뉴 화면 없음');
  assert(main.includes('rank:()=>openRankPage()'), 'dock 동작');
  assert(main.includes("function openRankPage(){try{closePanel()}catch(e){}openSitePath('/rank')}"), 'openSitePath 로 /rank 열기');
});

test('기존 로그인 사용자도 로그인 창 없이 바로 시작한다 — 세션 복원·익명 진입·이메일 로그인 후 기록 복구', () => {
  const data = read('../game/data.js');
  const main = read('../game/main.js');
  const appLogin = read('../game/app-login.js');

  /* ① 앱을 다시 열었을 때 저장된 로그인 세션은 자동으로 복원된다(앱은 localStorage 저장 + Preferences 복사본). */
  assert(data.includes('A.browserLocalPersistence'), '앱은 localStorage 저장으로 로그인 유지');
  assert(data.includes('restoreAuthMirror()'), 'Preferences 복사본에서 세션 복원');
  assert(data.includes('A.onAuthStateChanged(auth,async next=>{'), '세션 변화를 받아 자동으로 로그인 상태가 됨');

  /* ②③ 세션이 없거나 익명이면 익명 자동 시작. 복원 중인 기존 세션은 익명으로 덮지 않는다. */
  const guest = data.slice(data.indexOf('export async function ensureGuestSession()'), data.indexOf('export async function linkEmailWithAnonymous'));
  assert(guest.includes('if(user)return user;'), '이미 세션(복원된 기존 계정 포함)이 있으면 그대로 씁니다');
  assert(guest.includes('while(!ready&&!user&&Date.now()-t0<2500)'), '세션 복원을 잠시 기다린 뒤에만 익명 로그인');
  assert(/initializeSession\(\)\.then\(async\(\)=>\{[\s\S]*?if\(!getSession\(\)\.user\)\{try\{await ensureGuestSession\(\)\}catch\(e\)\{\}\}/.test(main), '앱 시작 시 세션이 없으면 익명 자동 시작');
  assert(!main.includes('await login()'), '어떤 흐름도 로그인 창을 강제로 띄우지 않습니다');

  /* ③ '기록 지키기'에서 기존 이메일로 로그인하면 원래 기록·포인트가 그대로 보인다. */
  assert(appLogin.includes('signInWithEmail(existingMail, existingPw)'), '이미 쓰는 이메일이면 기존 계정으로 로그인하기');
  const signin = data.slice(data.indexOf('export async function signInWithEmail'), data.indexOf('export async function signUpWithEmail'));
  assert(signin.includes('fetchProfile()'), '로그인 직후 회원 정보(포인트·실천 기록)를 불러옵니다');
  assert(signin.includes('emit()'), '화면 상태를 바로 갱신합니다');
  assert(main.includes("onDone:(user,m)=>{loginFromAccount=false;markFirstRunLoginSeen();notify(m==='link'?'이메일을 연결했어요. 이제 기기를 바꿔도 기록이 남아요.':m==='signup'?'가입을 마쳤어요. 어서 오세요!':'로그인했어요.');appLoginMode='link';renderAccount()}"), '로그인 후 계정 화면에 원래 기록을 보여 줍니다');

  /* ④ 1.0.3 에서 올라온 기기도 같은 화면 코드를 쓰므로 같은 흐름이다(가능하면 앱 저장소 값 확인).
     2026-12-29: 1.0.4 → 1.0.7(versionCode 8)로 올라갔고, 2026-12-31: 1.0.8(versionCode 9)로 올라갔습니다.
     2026-12-31: 1.0.9 준비(release/1.0.9-prep, versionCode 10)로 웹 번들을 동기화했습니다(빌드·제출은 안 함). */
  const appGradle = new URL('../../apps/ecoquest-app/android/app/build.gradle', import.meta.url);
  if (fs.existsSync(appGradle)) {
    const gradle = fs.readFileSync(appGradle, 'utf8');
    assert(/versionCode (\d+)\b/.test(gradle) && /versionName "1\.0\.\d+"/.test(gradle), '앱 저장소: versionCode / versionName');
    const vc = Number(/versionCode (\d+)/.exec(gradle)[1]); const vn = /versionName "(1\.0\.\d+)"/.exec(gradle)[1];
    assert(vc >= 10 && vn === '1.0.9', '앱 저장소: versionCode 10 / versionName 1.0.9');
  }
});

test('1.0.9: 앱 첫 실행이면 게스트로 시작한 뒤 로그인 첫 화면(deel.)을 먼저 띄우고, 로그인 없이 둘러보기를 고르면 다시 띄우지 않는다', () => {
  const main = read('../game/main.js');
  const appLogin = read('../game/app-login.js');

  /* ① 첫 실행 판정 — 앱 셸이고, 이 기기에 기억된 플래그가 없고, 세션이 익명일 때만 */
  assert(main.includes("const FIRST_RUN_LOGIN_KEY='pposong.firstRunLoginSeen'"), '첫 실행 플래그 키');
  assert(main.includes("function firstRunLoginSeen(){try{return localStorage.getItem(FIRST_RUN_LOGIN_KEY)==='1'}catch(e){return true}}"), '기억된 플래그 읽기(못 읽으면 띄우지 않음)');
  assert(main.includes("function markFirstRunLoginSeen(){try{localStorage.setItem(FIRST_RUN_LOGIN_KEY,'1')}catch(e){}}"), '둘러보기 플래그 저장');
  const open = main.slice(main.indexOf('function openFirstRunLogin()'), main.indexOf('function openAppLogin(mode)'));
  assert(open.includes("if(!isAppShell()||firstRunLoginSeen()||panelKind==='login')return false;"), '앱 셸·첫 실행·다른 패널이 아닐 때만');
  assert(open.includes('const u=getSession().user;') && open.includes('if(!u||!u.isAnonymous)return false;'), '익명 세션일 때만');
  assert(open.includes("loginFromAccount=false;appLoginMode='signin';renderAppLogin();"), 'deel. 스타일 첫 화면(signin)을 먼저 연다');
  assert(main.includes("if(!getSession().user){try{await ensureGuestSession()}catch(e){}}\n /* 1.0.9: 앱 첫 실행이면 게스트 세션을 만든 뒤 로그인 첫 화면(deel. 스타일)을 먼저 보여 줍니다. */\n openFirstRunLogin();"), '앱 시작: 게스트 세션 뒤 첫 실행 화면 확인');

  /* ② 로그인 없이 둘러보기·닫기·로그인을 마치면 이 기기에 기억해 다음 실행은 게스트 유지 */
  assert(main.includes("function closePanel(){if(panelKind==='login')markFirstRunLoginSeen();"), '로그인 패널을 닫으면 기억');
  assert(main.includes("onClose:()=>{const back=loginFromAccount;loginFromAccount=false;closePanel();if(back&&getSession().user)renderAccount()}"), 'onClose → closePanel(플래그 저장), 내 정보에서 연 경우만 내 정보로');
  assert(main.includes("onDone:(user,m)=>{loginFromAccount=false;markFirstRunLoginSeen();"), '로그인을 마쳐도 기억');
  assert(main.includes("if(u&&!u.isAnonymous){markFirstRunLoginSeen();"), '소셜 로그인을 마쳐도 기억');

  /* ③ 첫 화면 버튼: 이메일로 시작하기 · Google · (iOS 앱) Apple + 로그인 없이 둘러보기 */
  const start = appLogin.slice(appLogin.indexOf('function renderDeelStart(box, o = {})'), appLogin.indexOf('/* ── 이메일 로그인·회원가입·기록 지키기 폼'));
  for (const k of ["'이메일로 시작하기'", "'Google'", "'Apple'", "'로그인 없이 둘러보기'"]) assert(start.includes(k), '첫 화면 문구 ' + k);
  assert(start.includes('socialProviders().filter((p) => p.id === \'google\' || p.id === \'apple\')'), 'Google·Apple 소셜 버튼');
  assert(start.includes('await o.onSocial(id)') && start.includes("b.dataset.provider = id"), '버튼이 그 provider 로 로그인');
  assert(start.includes("if (typeof o.onClose === 'function')") && start.includes("skip.addEventListener('click', () => o.onClose())"), '로그인 없이 둘러보기 → onClose');
  assert(appLogin.includes('onClose: o.onClose'), 'renderAppLoginBody 가 onClose 를 첫 화면에 넘긴다');
  /* 웹·이미 로그인한 기기는 첫 실행 화면을 띄우지 않는다(익명 자동 시작은 그대로) */
  assert(open.includes('if(!isAppShell()'), '웹에서는 첫 실행 로그인 화면 없음');
});
