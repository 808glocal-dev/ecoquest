/* 기존 Firebase 프로젝트 읽기. 서버가 검증한 인증만 기록하며 클라이언트는 포인트를 쓰지 않습니다. */
const CONFIG={apiKey:'AIzaSyAMpLdwkyXS1usudjbkI7BcyjvbY8VZzxY',authDomain:'ecoquest-c6380.firebaseapp.com',projectId:'ecoquest-c6380',storageBucket:'ecoquest-c6380.firebasestorage.app',messagingSenderId:'403119608388',appId:'1:403119608388:web:6ab39c611d0df9a81ea211'};
let auth,db,F,A,ready=false,user=null,profile=null,initPromise;
const listeners=new Set();const emit=()=>listeners.forEach(f=>f({user,profile,ready}));
export function observeSession(fn){listeners.add(fn);fn({user,profile,ready});return()=>listeners.delete(fn)}
export async function initializeSession(){if(initPromise)return initPromise;initPromise=(async()=>{try{
 const fa=await import('https://www.gstatic.com/firebasejs/12.10.0/firebase-app.js');
 A=await import('https://www.gstatic.com/firebasejs/12.10.0/firebase-auth.js');
 F=await import('https://www.gstatic.com/firebasejs/12.10.0/firebase-firestore.js');
 const app=fa.getApps().length?fa.getApps()[0]:fa.initializeApp(CONFIG);auth=A.getAuth(app);db=F.getFirestore(app);
 A.onAuthStateChanged(auth,async next=>{user=next;profile=null;if(user){try{profile=await fetchProfile()}catch(e){console.warn('회원 읽기 실패',e);}}ready=true;emit()});
 }catch(e){ready=true;emit();console.warn('Firebase 연결 불가: 체험 모드로 계속 진행',e)}})();return initPromise}
/* ── 구글 로그인 ───────────────────────────────────────────────────────────
   구글은 앱 웹뷰 안의 OAuth 를 disallowed_useragent 로 막습니다. 그래서 앱(뽀송별)에서는
   웹뷰 대신 크롬 커스텀 탭으로 /app-auth.html 을 열어 로그인하고, 끝나면 그 페이지가
   kr.ecoquest.app://auth?id_token=...&state=... 로 앱을 다시 부릅니다.
   앱(native)은 그 결과를 웹뷰에 넣어 주고, 여기 completeAppLogin 이 Firebase 세션을 만듭니다.
   웹브라우저에서는 지금처럼 signInWithPopup 을 씁니다. */
const APP_AUTH_PAGE='https://eco-quest.kr/app-auth.html';
const APP_AUTH_STATE_KEY='eq_app_auth_state';
const APP_AUTH_TOKEN_KEY='eq_app_auth_token';
let appLoginInFlight=null,lastAppToken='';
function nativePlugins(){try{return (typeof window!=='undefined'&&window.Capacitor&&window.Capacitor.Plugins)||null}catch(e){return null}}
/* 앱 껍데기(뽀송별) 안에서 열렸는지. MainActivity 가 UA 에 PposongApp/1.0 을 붙입니다. */
export function isAppShell(){try{return !!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform())||/PposongApp\//.test(navigator.userAgent||'')}catch(e){return false}}
function newAppAuthState(){try{const raw=(typeof crypto!=='undefined'&&crypto.randomUUID)?crypto.randomUUID():String(Date.now())+Math.random().toString(36).slice(2);const s=String(raw).replace(/-/g,'');localStorage.setItem(APP_AUTH_STATE_KEY,s);return s}catch(e){return ''}}
/* 크롬 커스텀 탭으로 로그인 페이지를 엽니다(@capacitor/browser). */
export async function openAppGoogleLogin(){
 const p=nativePlugins(),s=newAppAuthState();
 const url=APP_AUTH_PAGE+'?app=1'+(s?'&state='+encodeURIComponent(s):'');
 if(p&&p.Browser&&p.Browser.open){try{await p.Browser.open({url})}catch(e){window.open(url,'_blank');return url}return url}
 window.open(url,'_blank','noopener');return url;
}
/* 크롬에서 돌아온 구글 ID 토큰으로 웹뷰의 Firebase 세션을 만듭니다. */
export function completeAppLogin(payload){
 if(!payload||!payload.id_token)return Promise.reject(Error('구글 로그인 결과를 받지 못했습니다'));
 const fp=String(payload.id_token).slice(-24);
 let seen='';try{seen=localStorage.getItem(APP_AUTH_TOKEN_KEY)||''}catch(e){}
 if(fp&&fp===seen)return Promise.resolve(getSession().user);      // 이미 처리한 결과(재전달·새로고침)
 if(payload.id_token===lastAppToken)return Promise.resolve(getSession().user);
 if(appLoginInFlight)return appLoginInFlight;
 appLoginInFlight=(async()=>{
  if(!auth)await initializeSession();
  if(!auth)throw Error('로그인 모듈 연결에 실패했습니다');
  let saved='';try{saved=localStorage.getItem(APP_AUTH_STATE_KEY)||''}catch(e){}
  if(saved&&payload.state&&payload.state!==saved)throw Error('로그인 요청을 확인하지 못했어요. 앱에서 다시 시도해 주세요');
  lastAppToken=payload.id_token;
  const cred=await A.signInWithCredential(auth,A.GoogleAuthProvider.credential(payload.id_token));
  try{localStorage.setItem(APP_AUTH_TOKEN_KEY,fp)}catch(e){}
  try{const p=nativePlugins();if(p&&p.Browser&&p.Browser.close)await p.Browser.close()}catch(e){}
  const signedIn=(cred&&cred.user)||getSession().user;
  try{window.dispatchEvent(new CustomEvent('pposong-auth',{detail:{user:signedIn}}))}catch(e){}
  return signedIn;
 })().catch(err=>{
  lastAppToken='';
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
}
export async function login(){
 if(!auth){await initializeSession();if(!auth)throw Error('로그인 모듈 연결에 실패했습니다')}
 if(isAppShell()&&nativePlugins()&&nativePlugins().Browser){
  await openAppGoogleLogin();
  return null; // 결과는 kr.ecoquest.app://auth 로 돌아와 completeAppLogin 이 처리합니다.
 }
 return A.signInWithPopup(auth,new A.GoogleAuthProvider())
}
export async function logout(){if(auth)await A.signOut(auth)}
export async function fetchProfile(){if(!user||!db)return null;const s=await F.getDoc(F.doc(db,'users',user.uid));profile=s.exists()?s.data():null;emit();return profile}
export function getSession(){return{user,profile,ready}}
export async function loadMyRecords(){if(!user||!db)return [];const q=F.query(F.collection(db,'missionLogs'),F.where('uid','==',user.uid),F.limit(100));const s=await F.getDocs(q);return s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.createdAt?.seconds||0)-(a.createdAt?.seconds||0))}
export async function getGlobal(){if(!db)return null;const d=await F.getDoc(F.doc(db,'stats','global'));return d.exists()?d.data():null}
export async function submitVerifiedMission(missionId,imageBase64){if(!user)throw Error('로그인이 필요해요');let token=await user.getIdToken();let response=await fetch('/api/pposong-verify',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},body:JSON.stringify({missionId,imageBase64})});let data=await response.json().catch(()=>({error:'서버 응답을 읽을 수 없어요'}));if(!response.ok)throw Error(data.error||data.comment||'인증 실패');/* 서버에는 이미 저장됐으므로, 회원 정보 읽기가 실패해도 결과는 그대로 돌려줍니다. */try{await fetchProfile()}catch(e){console.warn('회원 정보 새로고침 실패',e)}return data}
/* 접속 기능은 보안 규칙이 배포된 뒤에만 사용. 허락 없이 저장하지 않습니다. */
let timer=null,unsub=null,activePlanet=null,lastPresenceUpdate=0;
export async function enterSharedPlanet(planet,onTravelers,{publishStats=false}={}){
 if(!user||!db)throw Error('로그인이 필요해요');await exitSharedPlanet();activePlanet=planet;const me=F.doc(db,'pposongPresence',user.uid);
 const write=()=>F.setDoc(me,{visible:true,planet,displayName:(profile?.nickname||user.displayName||'여행자').slice(0,20),avatar:'bunny',x:0,z:0,missionCount:publishStats?Number(profile?.missionCount||0):null,estimatedCo2:publishStats?Number(profile?.co2||0):null,updatedAt:F.serverTimestamp()},{merge:false});
 await write();timer=setInterval(()=>write().catch(console.warn),15000);
 const q=F.query(F.collection(db,'pposongPresence'),F.where('visible','==',true),F.where('planet','==',planet),F.limit(40));
 unsub=F.onSnapshot(q,s=>{const t=Date.now()/1000;const people=s.docs.filter(d=>d.id!==user.uid).map(d=>({uid:d.id,...d.data()})).filter(x=>t-(x.updatedAt?.seconds||0)<55);onTravelers(people)},e=>onTravelers([],e));return true}
export async function updateSharedPosition(x,z){if(!activePlanet||!user||!db||Date.now()-lastPresenceUpdate<4500)return;lastPresenceUpdate=Date.now();try{await F.updateDoc(F.doc(db,'pposongPresence',user.uid),{x:Math.max(-100000,Math.min(100000,Number(x)||0)),z:Math.max(-100000,Math.min(100000,Number(z)||0)),updatedAt:F.serverTimestamp()})}catch(e){console.warn('위치 전송 실패',e)}}
export async function exitSharedPlanet(){activePlanet=null;if(timer){clearInterval(timer);timer=null}if(unsub){unsub();unsub=null}if(user&&db){try{await F.deleteDoc(F.doc(db,'pposongPresence',user.uid))}catch(e){console.warn('여행자 공개 해제 실패',e)}}}

/* 앱 네이티브가 페이지 로드 전에 넣어 둔 로그인 결과가 있으면 바로 처리합니다. */
try{initAppAuth()}catch(e){console.warn("앱 로그인 초기화 실패",e)}
