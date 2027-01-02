/* 기존 Firebase 프로젝트 읽기. 서버가 검증한 인증만 기록하며 클라이언트는 포인트를 쓰지 않습니다. */
/* 같은 별의 여행자 만나기: 공개 항목은 표시 이름·한 줄 소개·별·게임 좌표·접속 시각뿐입니다. */
import {presencePayload,cleanGreeting,cleanName,toMillis,PRESENCE_PING_MS,chatIdFor,cleanChat,UNREAD_LOAD} from './travelers.js?v=9';
import {getLang} from './i18n.js?v=59';
import {INVITE,normalizeInviteCode,generateInviteCode,readInviteRef} from './invite.js?v=4';
const CONFIG={apiKey:'AIzaSyAMpLdwkyXS1usudjbkI7BcyjvbY8VZzxY',authDomain:'eco-quest.kr',projectId:'ecoquest-c6380',storageBucket:'ecoquest-c6380.firebasestorage.app',messagingSenderId:'403119608388',appId:'1:403119608388:web:6ab39c611d0df9a81ea211'};
let auth,db,F,A,ready=false,user=null,profile=null,initPromise;
const listeners=new Set();const emit=()=>listeners.forEach(f=>f({user,profile,ready}));
export function observeSession(fn){listeners.add(fn);fn({user,profile,ready});return()=>listeners.delete(fn)}
/* ── 친구 초대 링크(?ref=코드) (2026-12-31) ──────────────────────────────────
   초대 링크로 들어오면 코드를 이 기기에 저장해 두었다가, 로그인(익명 포함) 뒤
   내 회원 문서(users/{uid}.refCode)에 한 번만 남깁니다. 보상 지급은 서버가 합니다
   (api/pposong-verify.js — 첫 미션 인증 때 초대한 사람·초대받은 친구 각각 +500P(포인트 통합) · Google/Apple 로그인 필수 · 초대한 사람 평생 최대 5명 · 2027-01-02 1.6.1)). */
function readStoredInviteRef(){try{return normalizeInviteCode(typeof localStorage!=='undefined'?localStorage.getItem(INVITE.storageKey)||'':'')}catch(e){return ''}}
function storeInviteRef(code){try{if(typeof localStorage==='undefined')return;if(code)localStorage.setItem(INVITE.storageKey,code);else localStorage.removeItem(INVITE.storageKey)}catch(e){}}
function captureInviteRefFromLocation(){
 try{
  if(typeof location==='undefined')return '';
  const code=readInviteRef(location.search||'');
  if(!code)return '';
  storeInviteRef(code);
  /* 주소창의 ?ref= 는 지워서 새로고침해도 같은 주소가 계속 남지 않게 합니다. */
  try{const u=new URL(location.href);u.searchParams.delete('ref');if(typeof history!=='undefined'&&history.replaceState)history.replaceState(null,'',u.pathname+u.search+u.hash)}catch(e){}
  return code;
 }catch(e){return ''}
}
captureInviteRefFromLocation();
export function pendingInviteRef(){return readStoredInviteRef()}
/* ── 로그인 상태 유지·멈춤 방지 (2026-12-27) ──────────────────────────────
   · 앱 껍데기(iOS WKWebView capacitor://localhost)에서는 Firebase 기본 IndexedDB 저장이
     로그인 중 멈추거나 앱을 껐다 켤 때 세션을 잃는 일이 있어(이용자 신고 12-27),
     앱에서는 localStorage 저장(browserLocalPersistence)을 씁니다. 로그아웃 전까지 유지됩니다.
   · 같은 로그인 값을 네이티브 저장소(Capacitor Preferences)에도 한 벌 복사해 두었다가
     WebView 저장소가 비어 있으면 앱을 켠 직후 되돌립니다.
   · 모든 네트워크 단계에 타임아웃을 둬서 '로그인하는 중…'·'잠시만 기다려 주세요.'에 영구히 잠기지 않습니다. */
const FB_VER='12.19.0';
const AUTH_MIRROR_KEY='pposong.auth.mirror';
const authStorageKey=()=>`firebase:authUser:${CONFIG.apiKey}:[DEFAULT]`;
function withTimeout(promise,ms,message){
 let timer;const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Object.assign(Error(message||'응답이 오지 않아요. 잠시 뒤 다시 시도해 주세요.'),{code:'app/timeout'})),ms)});
 return Promise.race([Promise.resolve(promise),timeout]).finally(()=>clearTimeout(timer));
}
function prefsPlugin(){try{const p=nativePlugins();return p&&p.Preferences&&typeof p.Preferences.get==='function'?p.Preferences:null}catch(e){return null}}
async function restoreAuthMirror(){
 try{
  const P=prefsPlugin();if(!P)return;
  const key=authStorageKey();let cur='';try{cur=localStorage.getItem(key)||''}catch(e){}
  if(cur)return;
  const res=await withTimeout(P.get({key:AUTH_MIRROR_KEY}),2500,'');
  const value=res&&res.value;
  if(value){try{localStorage.setItem(key,value)}catch(e){}}
 }catch(e){console.warn('[auth] 저장해 둔 로그인을 되돌리지 못했어요',e&&e.message||e)}
}
function saveAuthMirror(){
 try{
  const P=prefsPlugin();if(!P)return;
  const value=localStorage.getItem(authStorageKey());
  if(value)Promise.resolve(P.set({key:AUTH_MIRROR_KEY,value})).catch(()=>{});
 }catch(e){}
}
async function clearAuthMirror(){try{const P=prefsPlugin();if(P)await P.remove({key:AUTH_MIRROR_KEY})}catch(e){}}
export async function initializeSession(){if(initPromise)return initPromise;initPromise=(async()=>{try{
 const fa=await import('https://www.gstatic.com/firebasejs/'+FB_VER+'/firebase-app.js');
 A=await import('https://www.gstatic.com/firebasejs/'+FB_VER+'/firebase-auth.js');
 F=await import('https://www.gstatic.com/firebasejs/'+FB_VER+'/firebase-firestore.js');
 const app=fa.getApps().length?fa.getApps()[0]:fa.initializeApp(CONFIG);
 await restoreAuthMirror();
 if(isAppShell()){
  /* 앱: localStorage 저장을 먼저 씁니다(IndexedDB 저장은 WKWebView 에서 멈추거나 사라질 수 있음). */
  try{auth=A.initializeAuth(app,{persistence:[A.browserLocalPersistence]})}
  catch(e){
   auth=A.getAuth(app);
   try{await withTimeout(A.setPersistence(auth,A.browserLocalPersistence),3000,'')}catch(err){console.warn('로그인 저장 방식 설정 실패',err?.code||err)}
  }
 }else{
  /* 2.2(2027-01-02 사용자 제보 "로그인이 자꾸 풀려"): 웹(아이폰 사파리·인앱브라우저)에서도 앱처럼
     localStorage 저장(browserLocalPersistence)을 먼저 씁니다 — IndexedDB가 비워지며 로그인이 풀리는 일을 줄이고,
     쓸 수 없으면 indexedDB 저장으로 떨어집니다. 실패하면 기본 getAuth + setPersistence 로 한 번 더 시도합니다. */
  try{auth=A.initializeAuth(app,{persistence:[A.browserLocalPersistence,A.indexedDBLocalPersistence]})}
  catch(e){
   auth=A.getAuth(app);
   try{await withTimeout(A.setPersistence(auth,A.browserLocalPersistence),3000,'')}catch(err){console.warn('로그인 저장 방식 설정 실패',err?.code||err)}
  }
  /* 웹 브라우저에서 구글 로그인 리디렉트로 돌아온 결과를 받습니다(앱 안에서는 쓰지 않음). */
  A.getRedirectResult(auth).catch(e=>console.warn('리디렉트 결과 확인 실패',e?.code||e));
 }
 db=F.getFirestore(app);
 A.onAuthStateChanged(auth,async next=>{
  /* 로그아웃하면 남아 있던 접속 문서를 바로 지웁니다(다른 여행자에게 보이지 않게). */
  if(!next&&user&&db){try{await withTimeout(F.deleteDoc(F.doc(db,'pposongPresence',user.uid)),2500,'')}catch(e){console.warn('접속 문서 정리 실패',e?.code||e)}}
  user=next;profile=null;
  if(user){try{profile=await withTimeout(fetchProfile(),5000,'회원 정보 응답 없음')}catch(e){console.warn('회원 읽기 실패',e);}}
  /* 1.0.4: 익명(게스트) 계정도 회원 문서 users/{uid} 를 자동으로 만들어 기록·포인트가 바로 쌓이게 합니다. */
  if(user&&!profile&&user.isAnonymous){try{await withTimeout(ensureProfileDocumentOnce(user,''),5000,'');profile=await withTimeout(fetchProfile(),5000,'')}catch(e){console.warn('익명 기록 문서 준비 실패',e?.code||e)}}
  if(user)saveAuthMirror();
  ready=true;emit();
 });
 /* 토큰이 갱신될 때마다 네이티브 복사본도 새로 씁니다. */
 try{if(typeof A.onIdTokenChanged==='function')A.onIdTokenChanged(auth,u=>{if(u)saveAuthMirror()})}catch(e){}
 }catch(e){ready=true;initPromise=null;emit();console.warn('Firebase 연결 불가: 체험 모드로 계속 진행',e)}})();return initPromise}
/* ── 구글 로그인 ───────────────────────────────────────────────────────────
   구글은 앱 웹뷰 안의 OAuth 를 disallowed_useragent 로 막습니다. 그래서 앱(뽀송별)에서는
   웹뷰 대신 크롬 커스텀 탭으로 /app-auth.html 을 열어 로그인하고, 끝나면 그 페이지가
   kr.ecoquest.app://auth?id_token=...&state=... 로 앱을 다시 부릅니다.
   앱(native)은 그 결과를 웹뷰에 넣어 주고, 여기 completeAppLogin 이 Firebase 세션을 만듭니다.
   웹브라우저에서는 같은 창에서 구글을 거쳐 돌아오는 signInWithRedirect 를 씁니다. */
const SITE_ORIGIN='https://eco-quest.kr';
/* 구글 로그인은 계정 선택 창을 항상 띄웁니다(대표 지시 2026-12-29: 다른 구글 계정으로 바꿔 로그인). */
function googleProvider(){const g=new A.GoogleAuthProvider();try{g.setCustomParameters({prompt:'select_account'})}catch(e){}return g}

const APP_AUTH_PAGE='https://eco-quest.kr/app-auth.html';
const APP_AUTH_STATE_KEY='eq_app_auth_state';
const APP_AUTH_TOKEN_KEY='eq_app_auth_token';
const APP_AUTH_LINK_KEY='eq_app_auth_link';
/* App Store 심사 4.8 — 구글·카카오 로그인을 넣으면 Sign in with Apple 도 함께 있어야 합니다.
   2026-12-31: Apple Developer(App ID capability·Services ID kr.ecoquest.app.signin·Key 8T4F524T9Y)와
   Firebase Apple 제공자(kr.ecoquest.app.signin, Team HHRL6XLZ85) 설정을 마치고 켰습니다(1.0.8). */
export const APPLE_LOGIN_ENABLED=true;
let appLoginInFlight=null,lastAppToken='';
function nativePlugins(){try{return (typeof window!=='undefined'&&window.Capacitor&&window.Capacitor.Plugins)||null}catch(e){return null}}
/* 앱 껍데기(뽀송별) 안에서 열렸는지. MainActivity 가 UA 에 PposongApp/1.0 을 붙입니다. */
export function isAppShell(){try{return !!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform())||/PposongApp\//.test(navigator.userAgent||'')}catch(e){return false}}
export function isIosPlatform(){try{const cap=typeof window!=='undefined'?window.Capacitor:null;return !!(cap&&typeof cap.getPlatform==='function'&&cap.getPlatform()==='ios')}catch(e){return false}}
function newAppAuthState(){try{const raw=(typeof crypto!=='undefined'&&crypto.randomUUID)?crypto.randomUUID():String(Date.now())+Math.random().toString(36).slice(2);const s=String(raw).replace(/-/g,'');localStorage.setItem(APP_AUTH_STATE_KEY,s);return s}catch(e){return ''}}
function randomNonce(){try{if(typeof crypto!=='undefined'&&crypto.randomUUID)return crypto.randomUUID().replace(/-/g,'');}catch(e){}return Date.now().toString(36)+Math.random().toString(36).slice(2,10)}
/* 앱에서 간편 소셜 로그인(구글·카카오·애플)을 엽니다.
   · 구글·애플: https://eco-quest.kr/app-auth.html (구글 리디렉트 → kr.ecoquest.app://auth?id_token=… / 애플 → id_token+access_token)
   · 카카오   : https://eco-quest.kr/api/kakao-login?start=1&state=app_<nonce> → 카카오 → /kakao-auth.html → kr.ecoquest.app://auth?custom_token=…
   iOS 는 ASWebAuthenticationSession(네이티브 AppAuthSession)으로 결과 주소를 직접 돌려받고,
   Android 는 크롬 커스텀 탭으로 열면 MainActivity.onNewIntent 가 결과를 웹뷰로 넣어 줍니다.
   link=true(기록 지키기)이면 구글 로그인을 지금 익명 계정에 연결(linkWithCredential)해 기록을 그대로 지킵니다. */
export async function openAppSocialLogin(provider='google',{link=false}={}){
 const pv=provider==='kakao'?'kakao':provider==='apple'?'apple':'google';
 const p=nativePlugins(),s=newAppAuthState();
 try{if(link)localStorage.setItem(APP_AUTH_LINK_KEY,'1');else localStorage.removeItem(APP_AUTH_LINK_KEY)}catch(e){}
 const url=pv==='kakao'
  ? SITE_ORIGIN+'/api/kakao-login?start=1&state=app_'+(s||randomNonce())
  : APP_AUTH_PAGE+'?app=1&provider='+pv+(s?'&state='+encodeURIComponent(s):'');
 /* iOS: Browser(SFSafariViewController)는 사용자 지정 스킴(kr.ecoquest.app://) 복귀를 놓치는 일이 있어,
    ASWebAuthenticationSession(네이티브 AppAuthSession)으로 로그인하고 결과 주소를 직접 돌려받습니다. */
 const cap=typeof window!=='undefined'?window.Capacitor:null;
 const ios=!!(cap&&typeof cap.getPlatform==='function'&&cap.getPlatform()==='ios');
 if(ios&&p&&p.AppAuthSession&&typeof p.AppAuthSession.start==='function'){
  let res=null,failed=null;
  try{res=await p.AppAuthSession.start({url,callbackScheme:'kr.ecoquest.app'})}catch(e){failed=e}
  if(failed){
   if(failed.code==='CANCELED'||/cancel/i.test(String(failed.message||''))){try{localStorage.removeItem(APP_AUTH_LINK_KEY)}catch(e){}return null}
   console.warn('iOS 로그인 세션을 쓰지 못해 브라우저 탭으로 다시 시도합니다',failed);
  }else{
   const cb=new URL(String((res&&res.url)||''));
   if(cb.protocol==='kr.ecoquest.app:'&&cb.hostname==='auth'){
    const payload={provider:pv};
    for(const k of ['id_token','access_token','custom_token','state','nickname']){const v=cb.searchParams.get(k);if(v)payload[k]=v}
    if(payload.id_token||payload.custom_token){await completeAppLogin(payload);return url}
   }
   throw Error('로그인 결과 주소를 읽지 못했어요');
  }
 }
 if(p&&p.Browser&&p.Browser.open){try{await p.Browser.open({url})}catch(e){window.open(url,'_blank');return url}return url}
 window.open(url,'_blank','noopener');return url;
}
/* 옛 이름(12/11~12/19 흐름) — 구글 로그인으로 엽니다. */
export async function openAppGoogleLogin(){return openAppSocialLogin('google')}
/* 앱(번들)에서는 사이트 안쪽 주소(/privacy·/terms·/company.html 등)를 브라우저 탭으로 엽니다. */
export function openSitePath(path){
 const url=SITE_ORIGIN+String(path||'/');
 try{const p=nativePlugins();if(isAppShell()&&p&&p.Browser&&p.Browser.open){p.Browser.open({url});return}}catch(e){console.warn('브라우저 탭 열기 실패',e)}
 try{window.open(url,'_blank','noopener')}catch(e){}
}
/* 앱이 돌려준 로그인 결과(구글·애플 id_token / 카카오 custom_token)로 웹뷰의 Firebase 세션을 만듭니다. */
export function completeAppLogin(payload){
 const token=String((payload&&(payload.custom_token||payload.id_token))||'');
 if(!payload||!token)return Promise.reject(Error('로그인 결과를 받지 못했습니다'));
 const fp=String(payload.provider||'')+':'+token.slice(-24);
 let seen='';try{seen=localStorage.getItem(APP_AUTH_TOKEN_KEY)||''}catch(e){}
 if(fp&&fp===seen)return Promise.resolve(getSession().user);      // 이미 처리한 결과(재전달·새로고침)
 if(token===lastAppToken)return Promise.resolve(getSession().user);
 if(appLoginInFlight)return appLoginInFlight;
 appLoginInFlight=(async()=>{
  if(!auth)await initializeSession();
  if(!auth)throw Error('로그인 모듈 연결에 실패했습니다');
  let saved='';try{saved=localStorage.getItem(APP_AUTH_STATE_KEY)||''}catch(e){}
  const st=String(payload.state||'').replace(/^app_/,'');
  if(saved&&st&&st!==saved)throw Error('로그인 요청을 확인하지 못했어요. 앱에서 다시 시도해 주세요');
  lastAppToken=token;
  const provider=payload.provider||(payload.custom_token?'kakao':'google');
  let cred;
  if(payload.custom_token){
   /* 카카오: 서버(/api/kakao-login)가 인가 코드를 확인하고 만든 Firebase 맞춤 토큰 */
   cred=await A.signInWithCustomToken(auth,payload.custom_token);
  }else if(provider==='apple'){
   const sp=new A.OAuthProvider('apple.com');
   const acred=sp.credential({idToken:payload.id_token,accessToken:payload.access_token||''});
   let link=false;try{link=localStorage.getItem(APP_AUTH_LINK_KEY)==='1'}catch(e){}
   const cur=auth.currentUser;
   if(link&&cur&&cur.isAnonymous){
    /* 기록 지키기: 지금 익명 계정(같은 uid)에 Apple 을 연결합니다. 이미 다른 계정에 쓰인 Apple 이면 기존 계정으로 로그인합니다. */
    try{cred=await A.linkWithCredential(cur,acred)}
    catch(e){
     const code=String((e&&e.code)||'');
     if(code==='auth/credential-already-in-use'||code==='auth/email-already-in-use'||code==='auth/provider-already-linked')cred=await A.signInWithCredential(auth,acred);
     else throw e;
    }
   }else{
    cred=await A.signInWithCredential(auth,acred);
   }
  }else{
   const gcred=A.GoogleAuthProvider.credential(payload.id_token);
   let link=false;try{link=localStorage.getItem(APP_AUTH_LINK_KEY)==='1'}catch(e){}
   const cur=auth.currentUser;
   if(link&&cur&&cur.isAnonymous){
    /* 기록 지키기: 지금 익명 계정(같은 uid)에 구글을 연결합니다. 이미 다른 계정에 쓰인 구글이면 기존 계정으로 로그인합니다. */
    try{cred=await A.linkWithCredential(cur,gcred)}
    catch(e){
     const code=String((e&&e.code)||'');
     if(code==='auth/credential-already-in-use'||code==='auth/email-already-in-use'||code==='auth/provider-already-linked')cred=await A.signInWithCredential(auth,gcred);
     else throw e;
    }
   }else{
    cred=await A.signInWithCredential(auth,gcred);
   }
  }
  try{localStorage.removeItem(APP_AUTH_LINK_KEY)}catch(e){}
  try{localStorage.setItem(APP_AUTH_TOKEN_KEY,fp)}catch(e){}
  try{const p=nativePlugins();if(p&&p.Browser&&p.Browser.close)await p.Browser.close()}catch(e){}
  const signedIn=(cred&&cred.user)||getSession().user;
  /* 처음 소셜 계정으로 들어온 사람도 회원 문서(users/{uid})를 만들어 기록·포인트가 바로 쌓이게 합니다. */
  try{await withTimeout(ensureProfileDocument(signedIn,payload.nickname||''),6000,'')}catch(e){console.warn('회원 문서 준비 실패',e?.code||e)}
  try{profile=await withTimeout(fetchProfile(),4000,'')}catch(e){}
  emit();
  try{window.dispatchEvent(new CustomEvent('pposong-auth',{detail:{user:signedIn,provider}}))}catch(e){}
  return signedIn;
 })().catch(err=>{
  lastAppToken='';
  try{localStorage.removeItem(APP_AUTH_LINK_KEY)}catch(e){}
  try{window.dispatchEvent(new CustomEvent('pposong-auth-error',{detail:err}))}catch(e){}
  throw err;
 });
 appLoginInFlight.then(()=>{appLoginInFlight=null},()=>{appLoginInFlight=null});
 return appLoginInFlight;
}
/* 앱 네이티브가 넣어 둔 로그인 결과를 처리합니다(페이지 로드 직후에도 이어서 처리). */
export function initAppAuth(){
 window.__pposongAuthHandle=(payload)=>{
  completeAppLogin(payload).catch(err=>console.warn('앱 로그인 처리 실패',err));
 };
 try{
  const q=window.__pposongAuthQueue;
  if(Array.isArray(q)&&q.length){const items=q.splice(0,q.length);items.forEach(p=>window.__pposongAuthHandle(p))}
 }catch(e){}
 /* iOS: 커스텀 스킴 복귀(kr.ecoquest.app://auth?id_token=...&state=...)는 @capacitor/app 의 appUrlOpen 으로 들어옵니다.
    Android 는 MainActivity 가 같은 형상의 payload 를 __pposongAuthQueue/__pposongAuthHandle 로 넣어 줍니다. */
 try{
  const cap=typeof window!=='undefined'?window.Capacitor:null;
  const app=cap&&cap.Plugins&&cap.Plugins.App;
  if(!window.__pposongAppUrlBound&&app&&typeof app.addListener==='function'&&typeof cap.getPlatform==='function'&&cap.getPlatform()==='ios'){
   window.__pposongAppUrlBound=true;
   app.addListener('appUrlOpen',(ev)=>{
    try{
     const u=new URL(String((ev&&ev.url)||''));
     if(u.protocol!=='kr.ecoquest.app:'||u.hostname!=='auth')return;
     if(!u.searchParams.get('id_token')&&!u.searchParams.get('custom_token'))return;
     const payload={};
     for(const k of ['provider','id_token','access_token','custom_token','state','nickname']){const v=u.searchParams.get(k);if(v)payload[k]=v}
     if(typeof window.__pposongAuthHandle==='function')window.__pposongAuthHandle(payload);
    }catch(e){console.warn('앱 로그인 링크를 읽지 못했습니다',e)}
   });
  }
 }catch(e){}
}
export async function login(){
 /* 2026-12-19: 앱(뽀송별)에서는 구글 로그인 페이지를 바깥 브라우저로 띄우지 않고,
    앱 화면 안의 이메일·비밀번호 로그인 화면(main.js)을 엽니다.
    위의 openAppGoogleLogin·completeAppLogin·initAppAuth 흐름은 웹/옛 앱 호환용으로 남겨 두고,
    앱 로그인 버튼에서는 더 이상 부르지 않습니다. */
 if(isAppShell()){
  try{window.dispatchEvent(new CustomEvent('pposong-app-login'))}catch(e){}
  return null;
 }
 if(!auth){await initializeSession();if(!auth)throw Error('로그인 모듈 연결에 실패했습니다')}
 /* 아이폰 사파리은 팝업 창을 바로 닫아 버려(팝업 클로즈드 바이 유저) 같은 창에서 구글을 거쳐 돌아오는 리디렉트 로그인을 씁니다. 결과는 initializeSession 의 getRedirectResult 가 받습니다. */
 await A.signInWithRedirect(auth,googleProvider());
 return null
}
/* ── 간편 소셜 로그인(2026-12-29): 구글 · 카카오 · 애플 ──────────────────────────
   앱에서는 바깥 로그인 창(AppAuthSession/커스텀 탭)으로, 웹에서는 리디렉트로 진행합니다.
   · 구글: 웹 signInWithRedirect / 앱 app-auth.html → id_token → signInWithCredential
   · 카카오: 웹·앱 모두 https://eco-quest.kr/api/kakao-login → 카카오 → /kakao-auth.html(또는 앱 딥링크) → signInWithCustomToken
   · 애플: 앱 app-auth.html(provider=apple) → Firebase OAuthProvider('apple.com')(APPLE_LOGIN_ENABLED 를 켤 때만 버튼 표시) */
export function startWebKakaoLogin(){
 const nonce=randomNonce();
 try{sessionStorage.setItem('pposong.kakao.nonce',nonce)}catch(e){}
 location.assign(SITE_ORIGIN+'/api/kakao-login?start=1&state=web_'+encodeURIComponent(nonce));
}
export async function socialLogin(provider='google',{link=false}={}){
 const p=provider==='kakao'?'kakao':provider==='apple'?'apple':'google';
 if(p==='apple'&&!APPLE_LOGIN_ENABLED)throw Error('애플 로그인은 준비 중이에요.');
 if(isAppShell())return openAppSocialLogin(p,{link});
 if(p==='kakao'){startWebKakaoLogin();return 'redirect'}
 if(!auth){await initializeSession();if(!auth)throw Error('로그인 모듈 연결에 실패했습니다')}
 const prov=p==='apple'?new A.OAuthProvider('apple.com'):googleProvider();
 await A.signInWithRedirect(auth,prov);
 return 'redirect';
}
/* 간편 로그인에서 난 오류를 화면에 보여 줄 한국어 문장으로 바꿉니다. ('' 이면 조용히 넘김 — 사용자가 창을 닫은 경우) */
export function socialAuthMessage(err){
 const code=String((err&&err.code)||'');
 switch(code){
  case 'auth/popup-closed-by-user':case 'auth/cancelled-popup-request':case 'auth/user-cancelled':return '';
  case 'auth/network-request-failed':return '인터넷 연결을 확인해 주세요.';
  case 'auth/operation-not-allowed':case 'auth/configuration-not-found':return '지금은 이 로그인을 쓸 수 없어요. info@eco-quest.kr로 알려 주세요.';
  case 'auth/unauthorized-domain':case 'auth/unauthorized-continue-uri':return '로그인 주소가 아직 허용되지 않았어요. info@eco-quest.kr로 알려 주세요.';
  case 'auth/account-exists-with-different-credential':return '같은 이메일로 다른 방법으로 가입된 계정이 있어요. 그 방법으로 로그인해 주세요.';
  case 'auth/credential-already-in-use':return '이미 다른 계정에 연결된 계정이에요. 기존 계정으로 로그인했어요.';
  case 'auth/too-many-requests':return '잠시 뒤에 다시 시도해 주세요.';
  case 'auth/invalid-credential':case 'auth/invalid-id-token':return '로그인 정보를 확인하지 못했어요. 다시 시도해 주세요.';
 }
 if(err&&err.message&&!code.startsWith('auth/'))return String(err.message);
 return '간편 로그인을 마치지 못했어요. 잠시 뒤 다시 시도해 주세요.';
}
/* ── 앱 안에서 끝나는 로그인(이메일·비밀번호) ─────────────────────────────
   앱(뽀송별)에서는 바깥 브라우저로 나가지 않고 앱 화면 안에서 로그인·회원가입을 마칩니다.
   회원 문서 users/{uid} 는 기존 홈페이지 loadUser() 와 같은 모양으로 만들고,
   닉네임은 기존 nickname_unique_patch 와 같은 방식(users 에서 nickname 검색)으로 겹침을 봅니다. */
export const NICKNAME_MIN=2,NICKNAME_MAX=12,PASSWORD_MIN=6;
let emailAuthBusy=false,emailAuthPromise=null;
export function cleanNickname(v){return String(v??'').replace(/[\u0000-\u001f\u007f]/g,'').replace(/\s+/g,' ').trim().slice(0,NICKNAME_MAX)}
/* 이메일·비밀번호 로그인에서 난 오류를 화면에 보여 줄 한국어 문장으로 바꿉니다. */
export function emailAuthMessage(err){
 const code=String((err&&err.code)||'');
 switch(code){
  case 'auth/invalid-email':return '이메일 주소를 다시 확인해 주세요.';
  case 'auth/missing-password':return '비밀번호를 입력해 주세요.';
  case 'auth/missing-email':return '이메일을 입력해 주세요.';
  case 'auth/weak-password':return `비밀번호는 ${PASSWORD_MIN}자 이상으로 정해 주세요.`;
  case 'auth/email-already-in-use':return '이미 가입된 이메일이에요. 로그인으로 들어와 보시고, 비밀번호를 모르면 비밀번호 재설정을 눌러 주세요.';
  case 'auth/invalid-credential':case 'auth/wrong-password':case 'auth/user-not-found':case 'auth/invalid-login-credentials':
   return '이메일이나 비밀번호가 맞지 않아요. 처음이라면 회원가입을 눌러 주세요.';
  case 'auth/user-disabled':return '이 계정은 지금 로그인할 수 없어요. info@eco-quest.kr로 알려 주세요.';
  case 'auth/too-many-requests':return '잠시 뒤에 다시 시도해 주세요.';
  case 'auth/network-request-failed':return '인터넷 연결을 확인해 주세요.';
  case 'auth/operation-not-allowed':return '지금은 이메일 로그인을 쓸 수 없어요. 웹사이트에서 구글로 로그인해 주세요.';
  case 'app/timeout':return (err&&err.message)||'응답이 오지 않아요. 잠시 뒤 다시 시도해 주세요.';
 }
 if(err&&err.message&&(!code||!code.startsWith('auth/')))return String(err.message);
 return '로그인하지 못했어요. 잠시 뒤 다시 시도해 주세요.';
}
async function ensureAuthModule(){
 if(auth)return;
 try{await initializeSession()}catch(e){}
 if(!auth)throw Error('로그인 연결을 만들지 못했어요. 인터넷 연결을 확인해 주세요.');
}
/* 로그인하지 않고 둘러보느라 생긴 익명 접속 문서를 정리합니다(로그아웃과 같은 정리). */
async function dropAnonymousPresence(u){try{if(u&&u.isAnonymous&&db)await F.deleteDoc(F.doc(db,'pposongPresence',u.uid))}catch(e){console.warn('익명 접속 문서 정리 실패',e?.code||e)}}
/* 회원 문서 users/{uid} 가 없으면 기존 홈페이지 loadUser() 와 같은 초기값으로 만듭니다. */
async function ensureProfileDocument(u,nickname){
 if(!u||!db)return null;
 const ref=F.doc(db,'users',u.uid);
 const snap=await F.getDoc(ref);
 if(snap.exists()){
  const d=snap.data()||{};
  if(nickname&&!d.nickname){try{await F.updateDoc(ref,{nickname})}catch(e){console.warn('닉네임 저장 실패',e?.code||e)}}
  /* 1.0.4: 익명 계정에 닉네임이 없으면 기본 닉네임을 자동으로 붙입니다. */
  else if(!d.nickname&&u.isAnonymous){try{const auto=await defaultNickname();await F.updateDoc(ref,{nickname:auto});d.nickname=auto}catch(e){console.warn('기본 닉네임 저장 실패',e?.code||e)}}
  return d;
 }
 const data={point:0,missionCount:0,streak:0,doneMissions:[],co2:0,todayMissions:[],activeChallenges:[],createdAt:F.serverTimestamp()};
 let nick=cleanNickname(nickname||u.displayName||'');
 /* 1.0.4: 이메일 없이 시작한 익명 계정 — 닉네임을 묻지 않고 기본값을 자동으로 정합니다(겹치면 다시 뽑기).
    2026-12-29: 소셜 로그인(카카오·애플·구글)으로 처음 들어온 계정도 닉네임이 없으면 기본 닉네임을 붙입니다. */
 if(!nick){try{nick=await defaultNickname()}catch(e){console.warn('기본 닉네임 만들기 실패',e?.code||e)}}
 if(nick)data.nickname=nick;
 await F.setDoc(ref,data);
 try{await F.setDoc(F.doc(db,'stats','global'),{totalUsers:F.increment(1),todayUsers:F.increment(1)},{merge:true})}catch(e){console.warn('전체 회원 수 갱신 실패',e?.code||e)}
 return data;
}
/* 익명 계정 기본 닉네임: 한국어 '별님' / 영어 'Starry' + 4자리 숫자. 이미 쓰는 닉네임이면 다시 뽑습니다(최대 6번). */async function defaultNickname(){
 const base=getLang()==='en'?'Starry':'별님';
 for(let i=0;i<6;i++){
  const cand=base+String(Math.floor(1000+Math.random()*9000));
  let taken=null;try{taken=await isNicknameTaken(cand)}catch(e){}
  if(taken!==true)return cand;
 }
 return base+String(Math.floor(10000+Math.random()*90000));
}
/* 같은 uid 에 대해 프로필 문서 준비가 두 번(로그인 상태 변경과 ensureGuestSession) 겹쳐 실행되지 않게 묶습니다. */
const profileSetupInFlight=new Map();
function ensureProfileDocumentOnce(u,nickname){
 if(!u)return Promise.resolve(null);
 const key=u.uid+'|'+String(nickname||'');
 if(!profileSetupInFlight.has(key))profileSetupInFlight.set(key,Promise.resolve().then(()=>ensureProfileDocument(u,nickname)).finally(()=>profileSetupInFlight.delete(key)));
 return profileSetupInFlight.get(key);
}
/* 닉네임 겹침 확인. 로그인 전(익명 세션도 없음)에는 users 를 읽을 권한이 없어 null(모름)을 돌려줍니다.
   기존 nickname_unique_patch 처럼 확인하지 못하면 통과시킵니다. */
export async function isNicknameTaken(nickname){
 const nick=cleanNickname(nickname);if(!nick||!db)return null;
 try{
  const q=F.query(F.collection(db,'users'),F.where('nickname','==',nick),F.limit(3));
  const s=await F.getDocs(q);
  return s.docs.length>0;
 }catch(e){console.warn('[auth] 닉네임 중복 확인을 못 했어요',e?.code||e);return null}
}
/* 로그인·가입 요청은 하나만 진행하고, 버튼을 연달아 눌러도 같은 요청을 함께 기다립니다.
   2026-12-27: 오프라인에서 dropAnonymousPresence(Firestore 쓰기)가 끝나지 않아 emailAuthBusy 가
   영구히 잠겨 '잠시만 기다려 주세요.'만 뜨던 버그를 고쳤습니다. 모든 단계에 타임아웃이 있습니다. */
const LOGIN_STEP_TIMEOUT={init:12000,presence:1500,signin:20000,profile:5000};
export async function signInWithEmail(email,password){
 const mail=String(email||'').trim(),pw=String(password||'');
 if(!mail)throw Error('이메일을 입력해 주세요.');
 if(!pw)throw Error('비밀번호를 입력해 주세요.');
 if(emailAuthPromise)return emailAuthPromise;
 emailAuthBusy=true;
 emailAuthPromise=(async()=>{
  try{
   await withTimeout(ensureAuthModule(),LOGIN_STEP_TIMEOUT.init,'로그인 준비가 오래 걸려요. 인터넷 연결을 확인하고 다시 시도해 주세요.');
   /* 익명 접속 문서 정리는 최대 1.5초만 기다립니다(오프라인일 때 Firestore 쓰기가 멈춰 로그인이 막히는 일 방지). */
   try{await withTimeout(dropAnonymousPresence(auth.currentUser),LOGIN_STEP_TIMEOUT.presence,'')}catch(e){console.warn('익명 접속 정리 건너뜀',e?.code||e)}
   const cred=await withTimeout(A.signInWithEmailAndPassword(auth,mail,pw),LOGIN_STEP_TIMEOUT.signin,'로그인 응답이 오지 않아요. 인터넷 연결을 확인하고 다시 시도해 주세요.');
   user=cred.user;ready=true;
   /* 예전 구글·카카오 계정으로 들어와 users 문서가 없으면 만들어 줍니다. 최대 5초만 기다리고, 늦으면 뒤에서 이어서 처리합니다. */
   withTimeout((async()=>{await ensureProfileDocument(cred.user,'');const p=await fetchProfile();if(user&&p)emit()})(),LOGIN_STEP_TIMEOUT.profile,'').catch(e=>console.warn('회원 문서 준비 실패',e?.code||e));
   profile=await withTimeout(fetchProfile(),LOGIN_STEP_TIMEOUT.profile,'').catch(e=>{console.warn('회원 정보 새로고침 실패',e?.code||e);return null});
   emit();
   return cred.user;
  }finally{emailAuthBusy=false;emailAuthPromise=null}
 })();
 return emailAuthPromise;
}
export async function signUpWithEmail(email,password,nickname){
 const mail=String(email||'').trim(),pw=String(password||''),nick=cleanNickname(nickname);
 if(!mail||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail))throw Error('이메일 주소를 다시 확인해 주세요.');
 if(pw.length<PASSWORD_MIN)throw Error('비밀번호는 6자 이상으로 정해 주세요.');
 const nickLen=[...nick].length;
 if(nickLen<NICKNAME_MIN||nickLen>NICKNAME_MAX)throw Error('닉네임은 2~12글자로 정해 주세요.');
 if(emailAuthPromise)return emailAuthPromise;
 emailAuthBusy=true;
 emailAuthPromise=(async()=>{
  try{
   await withTimeout(ensureAuthModule(),LOGIN_STEP_TIMEOUT.init,'회원가입 준비가 오래 걸려요. 인터넷 연결을 확인하고 다시 시도해 주세요.');
   let taken=null;try{taken=await withTimeout(isNicknameTaken(nick),3000,'')}catch(e){console.warn('닉네임 확인 건너뜀',e?.code||e)}
   if(taken===true)throw Error('이미 쓰는 닉네임이에요. 다른 닉네임을 정해 주세요.');
   try{await withTimeout(dropAnonymousPresence(auth.currentUser),LOGIN_STEP_TIMEOUT.presence,'')}catch(e){console.warn('익명 접속 정리 건너뜀',e?.code||e)}
   const cred=await withTimeout(A.createUserWithEmailAndPassword(auth,mail,pw),LOGIN_STEP_TIMEOUT.signin,'가입 응답이 오지 않아요. 인터넷 연결을 확인하고 다시 시도해 주세요.');
   try{await withTimeout(A.updateProfile(cred.user,{displayName:nick}),3000,'')}catch(e){console.warn('닉네임 설정 실패',e)}
   try{await withTimeout(ensureProfileDocument(cred.user,nick),6000,'')}
   catch(e){console.warn('회원 문서 만들기 실패',e);throw Error('가입은 됐는데 회원 정보를 저장하지 못했어요. 잠시 뒤 로그인해 보세요.')}
   user=cred.user;ready=true;
   profile=await withTimeout(fetchProfile(),LOGIN_STEP_TIMEOUT.profile,'').catch(e=>{console.warn('회원 정보 새로고침 실패',e?.code||e);return null});
   emit();
   return cred.user;
  }finally{emailAuthBusy=false;emailAuthPromise=null}
 })();
 return emailAuthPromise;
}
/* 비밀번호 재설정 메일을 보냅니다. 메일에 담긴 링크는 웹브라우저에서 열립니다. */
export async function sendPasswordReset(email){
 await ensureAuthModule();
 const mail=String(email||'').trim();
 if(!mail)throw Error('가입한 이메일을 먼저 입력해 주세요.');
 await A.sendPasswordResetEmail(auth,mail);
 return mail;
}
export async function logout(){try{if(auth)await A.signOut(auth)}finally{await clearAuthMirror()}}
export async function fetchProfile(){if(!user||!db)return null;const s=await F.getDoc(F.doc(db,'users',user.uid));profile=s.exists()?s.data():null;emit();return profile}
export function getSession(){return{user,profile,ready}}
/* 내 초대 코드(users/{uid}.inviteCode) — 없으면 만들어 저장하고 돌려줍니다. */
export async function ensureInviteCode(){
 if(!user||!db)return null;
 const ref=F.doc(db,'users',user.uid);
 for(let attempt=0;attempt<4;attempt++){
  const snap=await F.getDoc(ref);
  if(!snap.exists()){try{await ensureProfileDocumentOnce(user,'')}catch(e){}}
  const cur=normalizeInviteCode(snap.exists()?snap.get('inviteCode'):'');
  if(cur){if(profile)profile.inviteCode=cur;return cur}
  const code=generateInviteCode();
  /* 다른 사람이 이미 쓰는 코드면 다시 뽑습니다(읽기는 로그인 회원에게 허용). */
  try{const taken=await F.getDocs(F.query(F.collection(db,'users'),F.where('inviteCode','==',code),F.limit(1)));if(!taken.empty)continue}catch(e){console.warn('[invite] 코드 겹침 확인을 못 했어요',e?.code||e)}
  await F.updateDoc(ref,{inviteCode:code});
  if(profile)profile.inviteCode=code;
  return code;
 }
 throw Error('초대 코드를 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.');
}
/* ?ref= 로 저장해 둔 초대 코드를 내 회원 문서에 한 번만 남깁니다. */
export async function applyPendingInviteRef(){
 const code=readStoredInviteRef();if(!code)return null;
 if(!user||!db||!profile)return null;
 if(profile.referralRewarded||normalizeInviteCode(profile.refCode)){storeInviteRef('');return {status:'already',code}}
 if(Number(profile.missionCount||0)>0){storeInviteRef('');return {status:'existing',code}}
 try{
  const q=F.query(F.collection(db,'users'),F.where('inviteCode','==',code),F.limit(2));
  const snap=await withTimeout(F.getDocs(q),6000,'');
  if(snap.empty){storeInviteRef('');return {status:'invalid',code}}
  if(snap.size>1||snap.docs[0].id===user.uid){storeInviteRef('');return {status:snap.docs[0].id===user.uid?'self':'invalid',code}}
  await withTimeout(F.updateDoc(F.doc(db,'users',user.uid),{refCode:code}),6000,'');
  profile={...profile,refCode:code};emit();
  storeInviteRef('');
  return {status:'applied',code};
 }catch(e){console.warn('[invite] 초대 코드를 저장하지 못했어요',e?.code||e);return {status:'error',code}}
}
export async function loadMyRecords(){if(!user||!db)return [];const q=F.query(F.collection(db,'missionLogs'),F.where('uid','==',user.uid),F.limit(100));const s=await F.getDocs(q);return s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.createdAt?.seconds||0)-(a.createdAt?.seconds||0))}
export async function getGlobal(){if(!db)return null;const d=await F.getDoc(F.doc(db,'stats','global'));return d.exists()?d.data():null}
export async function submitVerifiedMission(missionId,imageBase64){if(!user){try{await ensureGuestSession()}catch(e){}}if(!user)throw Error('지금은 기록을 저장할 수 없어요. 잠시 뒤 다시 시도해 주세요.');if(!profile){try{await ensureProfileDocumentOnce(user,'')}catch(e){}}let token=await user.getIdToken();let response=await fetch((isAppShell()?SITE_ORIGIN:'')+'/api/pposong-verify',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},body:JSON.stringify({missionId,imageBase64})});let data=await response.json().catch(()=>({error:'서버 응답을 읽을 수 없어요'}));if(!response.ok)throw Error(data.error||data.comment||'인증 실패');/* 서버에는 이미 저장됐으므로, 회원 정보 읽기가 실패해도 결과는 그대로 돌려줍니다. */try{await fetchProfile()}catch(e){console.warn('회원 정보 새로고침 실패',e)}return data}
/* 접속 기능은 보안 규칙이 배포된 뒤에만 사용. 허락 없이 저장하지 않습니다.
   별에 머무는 동안 12초마다 접속을 다시 남기고, 목록은 Firestore 실시간 구독으로 받습니다.
   목록에서 지난 접속을 걸러내는 판단은 travelers.js가 맡습니다(45초 넘으면 사라짐). */
let timer=null,activePlanet=null,lastPresenceUpdate=0,lastPos={x:0,z:0};
/* 1.6.1: equipped·equippedPet — 다른 유저 화면에도 내 토끼의 옷·미니 펫을 보여 주기 위한 착용 정보. */
let presenceOptions={publishStats:false,intro:'',equipped:{},equippedPet:''},greetingUnsub=null;
/* 보안 규칙이 equipped·equippedPet 을 허용하기 전이면(permission-denied) 예전 10필드 형식으로 다시 써서
   여행자 보이기를 유지합니다. 한 번 막히면 그 별에 머무는 동안은 처음부터 예전 형식으로 씁니다. */
let presenceLookSupported=true;
function presenceDoc(){return F.doc(db,'pposongPresence',user.uid)}
function presenceBaseFields(){return {
  name:profile?.nickname||user.displayName||'여행자',
  intro:presenceOptions.intro,
  planet:activePlanet,
  x:lastPos.x,z:lastPos.z,
  missionCount:presenceOptions.publishStats?profile?.missionCount:null,
  estimatedCo2:presenceOptions.publishStats?profile?.co2:null,
}}
function presenceWrite(){
 const base=presenceBaseFields();
 if(!presenceLookSupported)return F.setDoc(presenceDoc(),{...presencePayload(base),updatedAt:F.serverTimestamp()},{merge:false});
 return F.setDoc(presenceDoc(),{...presencePayload({...base,equipped:presenceOptions.equipped,equippedPet:presenceOptions.equippedPet}),updatedAt:F.serverTimestamp()},{merge:false})
  .catch(e=>{
   const code=String((e&&e.code)||'');
   if(code.includes('permission-denied')){
    presenceLookSupported=false;
    console.warn('[travelers] 옷차림 필드가 아직 보안 규칙에 없어 기본 모습으로 보여요',code);
    return F.setDoc(presenceDoc(),{...presencePayload(base),updatedAt:F.serverTimestamp()},{merge:false});
   }
   throw e;
  });
}
/* ── 접속 문서 읽기 (2026-12-31 고침) ───────────────────────────────────────
   접속 문서는 별마다 남고, 45초가 지난 문서도 지워지지 않습니다(보안 규칙상 남의 문서는 지울 수 없음).
   별에 문서가 40개를 넘게 쌓이자, limit(40) 한 쿼리가 문서 이름 순서 앞쪽 40개만 돌려줘
   뒤쪽 uid의 여행자(별님7234)가 다른 기기(별님6285) 화면에 보이지 않았습니다(초록숨별 53개).
   보안 규칙이 쿼리당 limit 40을 넘지 못하게 하므로, 문서 이름 순서(__name__)로 40개씩 다음 쪽을
   이어 붙여 읽습니다. 다음 쪽은 이전 쪽의 마지막 문서부터 다시 시작(startAt)하므로 중간에 문서가
   늘거나 줄어도 빠지는 문서가 없고, 쪽 경계에서 겹치는 문서는 id로 한 번만 셉니다. */
const PRESENCE_PAGE=40;
const PRESENCE_MAX_PAGES=12;
let presencePages=[];
function stopPresencePages(){for(const off of presencePages){try{off&&off()}catch(e){}}presencePages=[]}
function presencePageQuery(planet,startDoc){
 const parts=[F.collection(db,'pposongPresence'),F.where('visible','==',true),F.where('planet','==',planet),F.orderBy(F.documentId())];
 if(startDoc)parts.push(F.startAt(startDoc));
 parts.push(F.limit(PRESENCE_PAGE));
 return F.query(...parts);
}
/* 쪽마다 받은 접속 문서를 하나로 합칩니다(겹치는 문서는 id로 한 번만, 내 문서는 selfUpdatedAt으로). */
export function mergePresencePages(pageDocs,selfUid=null){
 const seen=new Set(),docs=[];let selfUpdatedAt=0;
 for(const list of pageDocs||[]){
  for(const d of list||[]){
   if(!d||!d.id||seen.has(d.id))continue;seen.add(d.id);
   if(selfUid&&d.id===selfUid){selfUpdatedAt=toMillis((d.data||{}).updatedAt);continue}
   docs.push({id:d.id,data:d.data||{}});
  }
 }
 return {docs,selfUpdatedAt};
}
export async function enterSharedPlanet(planet,onTravelers,{publishStats=false,intro='',equipped={},equippedPet=''}={}){
 if(!user||!db)throw Error('로그인이 필요해요');
 await exitSharedPlanet();
 activePlanet=planet;lastPos={x:0,z:0};
 presenceOptions={publishStats:!!publishStats,intro:String(intro||''),equipped:equipped&&typeof equipped==='object'?{...equipped}:{},equippedPet:String(equippedPet||'')};
 presenceLookSupported=true;   /* 새 ruleset 배포 뒤에는 다시 옷차림과 함께 남겨 봅니다. */
 await presenceWrite();
 timer=setInterval(()=>{presenceWrite().catch(e=>console.warn('접속 갱신 실패',e?.code||e))},PRESENCE_PING_MS);
 const me=user.uid,pages=[];
 function publish(){
  const {docs,selfUpdatedAt}=mergePresencePages(pages,me);
  onTravelers(docs,null,selfUpdatedAt);
 }
 function watchPage(index,startDoc){
  if(index>=PRESENCE_MAX_PAGES)return;
  presencePages[index]=F.onSnapshot(presencePageQuery(planet,startDoc),s=>{
   pages[index]=s.docs.map(d=>({id:d.id,data:d.data()||{}}));
   publish();
   /* 이 쪽이 40개를 꽉 채웠으면 다음 쪽을 이어서 구독합니다(마지막 문서부터 다시 시작). */
   if(s.docs.length>=PRESENCE_PAGE&&!presencePages[index+1])watchPage(index+1,s.docs[s.docs.length-1]);
  },e=>onTravelers([],e,0));
 }
 watchPage(0,null);
 return true;
}
/* 접속을 지금 바로 한 번 더 남깁니다(화면으로 돌아왔을 때 등). */
export async function refreshPresence(){
 if(!activePlanet||!user||!db)return false;
 try{await presenceWrite();return true}catch(e){console.warn('접속 갱신 실패',e?.code||e);return false}
}
/* 한 줄 소개나 실천 수치 공개 여부를 바꿀 때, 별을 다시 들어가지 않고 접속 문서만 고칩니다. */
export async function updateSharedProfile({intro,publishStats}={}){
 if(intro!==undefined)presenceOptions.intro=String(intro||'');
 if(publishStats!==undefined)presenceOptions.publishStats=!!publishStats;
 if(!activePlanet||!user||!db)return false;
 try{await presenceWrite();return true}catch(e){console.warn('공개 설정 저장 실패',e?.code||e);return false}
}
/* 착용 옷·미니 펫이 바뀌면 별을 다시 들어가지 않고 접속 문서를 바로 갱신합니다(다른 유저 화면에 즉시 반영). */
export async function updateSharedLook(equipped,equippedPet){
 presenceOptions.equipped=equipped&&typeof equipped==='object'?{...equipped}:{};
 presenceOptions.equippedPet=String(equippedPet||'');
 if(!activePlanet||!user||!db)return false;
 try{await presenceWrite();return true}catch(e){console.warn('옷차림 공개 저장 실패',e?.code||e);return false}
}
export async function updateSharedPosition(x,z){
 if(!activePlanet||!user||!db||Date.now()-lastPresenceUpdate<4500)return;
 lastPresenceUpdate=Date.now();
 lastPos={x:Math.max(-100000,Math.min(100000,Number(x)||0)),z:Math.max(-100000,Math.min(100000,Number(z)||0))};
 /* 접속 갱신이 위치까지 함께 보내므로, 여기서는 위치만 조용히 담아 둡니다. */
 try{await F.updateDoc(presenceDoc(),{x:lastPos.x,z:lastPos.z,updatedAt:F.serverTimestamp()})}catch(e){console.warn('위치 전송 실패',e?.code||e)}
}
export async function exitSharedPlanet(){
 activePlanet=null;lastPos={x:0,z:0};
 if(timer){clearInterval(timer);timer=null}
 stopPresencePages();
 if(user&&db){try{await F.deleteDoc(presenceDoc())}catch(e){console.warn('여행자 공개 해제 실패',e?.code||e)}}
}
/* ── 짧은 인사(방명록) ─────────────────────────────────────────────────────
   상대의 인사함(pposongGreetings/{받는사람uid}/inbox/{보낸사람uid})에 한 줄을 남깁니다.
   보낸 사람 한 명당 마지막 인사 하나만 남고, 받는 사람만 자기 인사함을 읽을 수 있어요. */
export async function sendGreeting(toUid,{planet,fromName,text}={}){
 if(!user||!db)throw Error('로그인이 필요해요');
 const target=String(toUid||'');
 if(!target||target===user.uid)throw Error('자기 자신에게는 인사를 보낼 수 없어요');
 const message=cleanGreeting(text);
 if(!message)throw Error('인사말을 한 글자라도 적어 주세요');
 await F.setDoc(F.doc(db,'pposongGreetings',target,'inbox',user.uid),{
  fromName:cleanName(fromName||profile?.nickname||user.displayName||'여행자'),
  text:message,
  planet:activePlanet||planet||'',
  createdAt:F.serverTimestamp(),
 },{merge:false});
 return message;
}
/* 내 인사함을 실시간으로 봅니다. 문서 규칙이 아직 배포되지 않았으면 조용히 실패합니다. */
export function watchGreetings(onList,onError){
 if(!user||!db)return null;
 if(greetingUnsub){greetingUnsub();greetingUnsub=null}
 const q=F.query(F.collection(db,'pposongGreetings',user.uid,'inbox'),F.limit(30));
 greetingUnsub=F.onSnapshot(q,s=>{
  const docs=[];s.forEach(d=>docs.push({id:d.id,data:d.data()||{}}));onList(docs);
 },e=>{console.warn('받은 인사를 읽지 못했어요',e?.code||e);onError?.(e)});
 return greetingUnsub;
}
export function stopGreetings(){if(greetingUnsub){try{greetingUnsub()}catch(e){}greetingUnsub=null}}
/* ── 1:1 대화 ─────────────────────────────────────────────────────────────
   방은 두 uid를 정렬해 만든 id 하나(pposongChats/{chatId}/messages).
   최근 50개만 실시간으로 받고, 읽기·쓰기는 그 방의 두 사람만 할 수 있습니다.
   같은 별에 있는 사람과만 열지만, 화면이 아닌 규칙은 참여자 두 명을 기준으로 막습니다. */
let chatUnsub=null;
export function watchChat(peerUid,onMessages,onError){
 if(!user||!db)return null;
 const target=String(peerUid||'');
 const id=chatIdFor(user.uid,target);
 if(!id)return null;
 stopChat();
 const q=F.query(F.collection(db,'pposongChats',id,'messages'),F.orderBy('createdAt','desc'),F.limit(50));
 chatUnsub=F.onSnapshot(q,s=>{
  const docs=[];s.forEach(d=>docs.push({id:d.id,data:d.data()||{}}));
  onMessages(docs);
 },e=>{
  console.warn('[chat] 대화를 읽지 못했어요',e?.code||e);
  onError?.(e);
 });
 return chatUnsub;
}
export function stopChat(){if(chatUnsub){try{chatUnsub()}catch(e){}chatUnsub=null}}
/* ── 새 메시지 미리보기 ───────────────────────────────────────────────────
   패널이 닫혀 있을 때도 새 메시지를 알아채려고, 같은 별에 있는 사람마다
   그 사람과의 방에서 최근 몇 개만 구독합니다(읽기 비용을 작게 두기 위해 UNREAD_LOAD개).
   구독은 사람(uid) 단위로 하나씩 두고, 별을 떠날 때 모두 닫습니다. */
const previewUnsubs=new Map();
export function watchChatPreview(peerUid,onMessages,onError){
 if(!user||!db)return null;
 const target=String(peerUid||'');
 const id=chatIdFor(user.uid,target);
 if(!id)return null;
 stopChatPreview(target);
 const q=F.query(F.collection(db,'pposongChats',id,'messages'),F.orderBy('createdAt','desc'),F.limit(UNREAD_LOAD));
 const unsub=F.onSnapshot(q,s=>{
  const docs=[];s.forEach(d=>docs.push({id:d.id,data:d.data()||{}}));
  onMessages(docs);
 },e=>{
  console.warn('[chat] 새 메시지 알림을 읽지 못했어요',e?.code||e);
  onError?.(e);
 });
 previewUnsubs.set(target,unsub);
 return unsub;
}
export function stopChatPreview(peerUid){
 const target=String(peerUid||'');
 const unsub=previewUnsubs.get(target);
 if(unsub){try{unsub()}catch(e){}previewUnsubs.delete(target)}
}
export function stopChatPreviews(){
 for(const [uid,unsub] of previewUnsubs){try{unsub()}catch(e){}previewUnsubs.delete(uid)}
}
export async function sendChatMessage(peerUid,{text,planet}={}){
 if(!user||!db)throw Error('로그인이 필요해요');
 const to=String(peerUid||'');
 if(!to||to===user.uid)throw Error('자기 자신에게는 보낼 수 없어요');
 const message=cleanChat(text);
 if(!message)throw Error('메시지를 한 글자라도 적어 주세요');
 const id=chatIdFor(user.uid,to);
 if(!id)throw Error('대화 상대를 확인하지 못했어요');
 await F.addDoc(F.collection(db,'pposongChats',id,'messages'),{
  from:user.uid,
  to,
  text:message,
  planet:activePlanet||planet||'',
  createdAt:F.serverTimestamp(),
 });
 return message;
}
/* ── 1.0.4(2026-12-27): 이메일 없이 바로 시작 ─────────────────────────────
   앱을 처음 열면 로그인 없이 익명 세션을 자동으로 만들고, 회원 문서(users/{uid})도
   자동으로 만들어 미션 인증·포인트 적립·광고 보상·상점이 그대로 동작합니다.
   이메일은 선택 — '기록 지키기'로 기존 익명 계정에 이메일·비밀번호를 연결(linkWithCredential)합니다. */
export async function ensureGuestSession(){
 if(user)return user;
 if(!auth){try{await initializeSession()}catch(e){}}
 if(!auth)return null;
 /* 1.0.4: 앱을 다시 열었을 때 저장된 로그인 세션이 복원되고 있을 수 있으니, 잠시 기다렸다가
    복원된 계정이 있으면 그대로 그 계정을 씁니다(익명 세션으로 덮어쓰지 않음). */
 if(!ready&&!user){const t0=Date.now();while(!ready&&!user&&Date.now()-t0<2500)await new Promise(r=>setTimeout(r,50))}
 if(user)return user;
 try{
  const cred=await withTimeout(A.signInAnonymously(auth),15000,'기록을 준비하는 데 오래 걸려요. 인터넷 연결을 확인하고 다시 시도해 주세요.');
  user=cred.user;ready=true;
  /* 익명 계정에도 users/{uid} 문서를 만들어 기록·포인트가 바로 쌓이게 합니다(닉네임은 자동). */
  try{await withTimeout(ensureProfileDocumentOnce(user,''),6000,'');profile=await withTimeout(fetchProfile(),5000,'')}catch(e){console.warn('익명 기록 문서 준비 실패',e?.code||e)}
  emit();return user;
 }catch(e){console.warn('익명 세션을 만들지 못했어요',e?.code||e);return null}
}
/* ── 기록 지키기(선택): 지금 익명 계정에 이메일·비밀번호를 연결합니다 ──────────
   linkWithCredential 은 같은 uid 를 그대로 유지하므로 지금까지 쌓은 기록·포인트가 옮겨집니다.
   이미 쓰고 있는 이메일이면 연결하지 못하고(기록은 그대로 이 기기에 남음) 오류 코드를 돌려줍니다. */
export async function linkEmailWithAnonymous(email,password){
 const mail=String(email||'').trim(),pw=String(password||'');
 if(!mail||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail))throw Error('이메일 주소를 다시 확인해 주세요.');
 if(!pw)throw Error('비밀번호를 입력해 주세요.');
 if(pw.length<PASSWORD_MIN)throw Error('비밀번호는 6자 이상으로 정해 주세요.');
 if(emailAuthPromise)return emailAuthPromise;
 emailAuthBusy=true;
 emailAuthPromise=(async()=>{
  try{
   await withTimeout(ensureAuthModule(),LOGIN_STEP_TIMEOUT.init,'연결 준비가 오래 걸려요. 인터넷 연결을 확인하고 다시 시도해 주세요.');
   let cur=auth.currentUser||user;
   if(!cur){cur=await ensureGuestSession()}
   if(!cur)throw Error('기록을 준비하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
   if(!cur.isAnonymous)throw Error('이미 이메일이 연결돼 있어요.');
   let cred;
   try{
    cred=await withTimeout(A.linkWithCredential(cur,A.EmailAuthProvider.credential(mail,pw)),LOGIN_STEP_TIMEOUT.signin,'연결 응답이 오지 않아요. 인터넷 연결을 확인하고 다시 시도해 주세요.');
   }catch(e){
    const code=String((e&&e.code)||'');
    if(code==='auth/email-already-in-use'||code==='auth/credential-already-in-use'||code==='auth/provider-already-linked'){
     throw Object.assign(Error('이미 쓰는 이메일이에요. 기존 계정으로 로그인할 수 있지만, 이 기기의 익명 기록은 옮겨지지 않아요.'),{code});
    }
    if(code==='auth/weak-password')throw Error('비밀번호는 6자 이상으로 정해 주세요.');
    if(code==='auth/invalid-email')throw Error('이메일 주소를 다시 확인해 주세요.');
    throw e;
   }
   user=(cred&&cred.user)||auth.currentUser;ready=true;
   try{await withTimeout(ensureProfileDocumentOnce(user,''),5000,'')}catch(e){console.warn('회원 문서 준비 실패',e?.code||e)}
   profile=await withTimeout(fetchProfile(),LOGIN_STEP_TIMEOUT.profile,'').catch(e=>{console.warn('회원 정보 새로고침 실패',e?.code||e);return null});
   emit();
   return user;
  }finally{emailAuthBusy=false;emailAuthPromise=null}
 })();
 return emailAuthPromise;
}
/* 패널을 열 때 구독과 별개로 목록을 한 번 즉시 읽습니다(구독이 끊겼거나 기기가 잠들었던 경우 대비). */
export async function readSharedPlanet(planet){
 if(!user||!db||!planet)return null;
 /* 한 쿼리에 40개까지만 받을 수 있으므로(보안 규칙) 다음 쪽을 이어 읽어 모두 모읍니다. */
 let startDoc=null;const raw=[];
 for(let page=0;page<PRESENCE_MAX_PAGES;page++){
  const s=await F.getDocs(presencePageQuery(planet,startDoc));
  for(const d of s.docs)raw.push({id:d.id,data:d.data()||{}});
  if(s.docs.length<PRESENCE_PAGE)break;
  startDoc=s.docs[s.docs.length-1];
 }
 return mergePresencePages([raw],user.uid);
}

/* 앱 네이티브가 페이지 로드 전에 넣어 둔 로그인 결과가 있으면 바로 처리합니다. */
try{initAppAuth()}catch(e){console.warn("앱 로그인 초기화 실패",e)}
