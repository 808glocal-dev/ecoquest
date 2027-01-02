import {renderAccountBody} from './account.js?v=8';
import {renderAppLoginBody} from './app-login.js?v=8';
import {initI18n,langRow,getLang} from './i18n.js?v=60';
initI18n();
import {showEcoGames,loadEcoProgress} from './play.js?v=7';
import {COLLECT,DECOR,loadBag,saveBag,findDecor,canCraft,craft,collect,awardVerified,trashStockOf,addTrashStock,recycleDecorOf,canExchangeDecor,exchangeDecor,MATERIAL_EXCHANGE,exchangeMaterial,starActivityDone,markStarActivity,itemTermKind,itemExpiresAt,itemExpiresText,isItemExpired,grantItemTerm,expireItemTerms,ensureItemTerms} from './items.js?v=17';
import {WorldEngine,WORLDS,OPEN_WORLD_IDS,createRabbitPreview,createCozyRoom,STAR_ACTIVITIES,SHOP_NPCS,PLANET_SHOPS,WORLD_LOCK_TEXT} from './engine.js?v=45'; /* 1.1.0 A안: 우주 하늘 데이라이트 색 */
import {MISSIONS,LOCKED_MISSION_COUNT} from './missions.js?v=8';
import {openCameraCapture,cameraSupported} from './camera.js?v=8';
import {planMissionTap,shouldRefreshPanelOnArrival} from './mission-flow.js?v=1';
import {FAERIES,faerieForMission,cleanAction,kstDate,readDex,readStars,recordCatch,mergeRecords,dexSummary,starSummary,HABITATS} from './faeries.js?v=7';
import {initializeSession,observeSession,login,logout,fetchProfile,loadMyRecords,getGlobal,submitVerifiedMission,getSession,enterSharedPlanet,exitSharedPlanet,updateSharedPosition,updateSharedProfile,updateSharedLook,refreshPresence,readSharedPlanet,ensureGuestSession,isAppShell,openSitePath,sendGreeting,watchGreetings,stopGreetings,watchChat,stopChat,sendChatMessage,watchChatPreview,stopChatPreview,stopChatPreviews,socialLogin,socialAuthMessage,ensureInviteCode,applyPendingInviteRef,pendingInviteRef} from './data.js?v=32';
import {travelersFromDocs,greetingsFromDocs,nearestTraveler,createServerClock,cleanIntro,mountTravelerPanel,mountChatDock,nextGreetingChoice,avatarColor,shortName,chatFromDocs,MAX_SHOW_NAME,MAX_INTRO,UNREAD_LOAD,BADGE_MAX,unreadMessages,badgeText,toastAllowed,soundOnFrom,readAtKey,toastText,SOUND_PREF_KEY} from './travelers.js?v=9';
/* 별에서 쓰레기 줍기(2026-12-12): 종류·자리·기록은 game/trash.js에 모여 있습니다. */
import {TRASH_TYPES,TRASH_TARGET,withEul,trashType,fireTrashHook,loadStore as loadTrashStore,saveStore as saveTrashStore,huntOf,withHunt,pickFromHunt,nextHunt,seedTrashStock,storeTrashTotal,TRASH_MAGNET} from './trash.js?v=11';
/* 보상형 광고·오토 포인트(1.0.4 · 2026-12-27): 설정·광고·적립·카드 UI 는 ad-reward.js 한 곳에 있습니다. */
import {AD_REWARD,SHOP_ITEMS,AD_LIMIT_TEXT,AD_DONE_TEXT,adRewardAvailable,isAdPlaying,onAdPlayingChange,getRewardStatus,onRewardStatus,refreshRewardStatus,watchAdAndClaim,showRewardedAd,showAppOpenAd,initAdsOnLaunch,claimAfterAd,popReward,fmtCo2G,co2FromPoints,fmtNum,fmtDuration,mountRewardPanel,mountMissionDouble,spendPoints,kstDay as rewardKstDay} from './ad-reward.js?v=10';
/* 걷기·운동 적립 '걸음 별빛'(2026-12-29): 걸음 세기·직접 입력·목표 적립·광고 2배는 steps-reward.js 한 곳에 있습니다. */
import {mountStepsPanel,STEP_REWARD,initHealthAutoSync,onStepsState,getStepsState} from './steps-reward.js?v=8';
/* 1.3.0(2027-01-01) 재미·지식·정보: 오늘의 1줄 퀴즈 + 돈 되는 혜택·분리배출 + 내 별 성장 5단계·요정 감성 대사. */
import {ensureStar,recordSteps,addTrashRound,addQuizCorrect,addMissionDrop,addTeamRainbow,syncStage} from './star-growth.js?v=1';
import {noteFaeryEvent,noteFaeryLine,todayFaeryLine} from './faery-lines.js?v=1';
import {mountMyStarCard} from './my-star-panel.js?v=4';
import {mountEcoHub} from './eco-hub.js?v=4';
/* 1.4.0(2027-01-02): 🛍️ 출석 · 펫 · 옷장 허브 + 📜 내 탄소 인증서(비매매 · 증명 전용). 새 api 함수 없음(Vercel 12함수 유지). */
import {mountShopPetHub} from './shop-pet-hub.js?v=5';
/* 2.3(2027-01-02): ♻️ 분리수거 팡! — 5칸 트레이에 3개씩 모아 팡! 터뜨리는 분리수거 퍼즐(eco-match.js). 새 api 없음(기존 eco_match kind). */
import {mountEcoMatch} from './eco-match.js?v=2';
import {mountCarbonCertCard,mountCarbonCertPanel} from './carbon-cert.js?v=4';
/* 1.5.0(2027-01-02): 📍 통행 기록 (dMRV) — 수동 시작·종료 GPS 통행 요약 + 탄소 인증서 v2. 새 api 함수 없음(Vercel 12함수 유지). */
import {mountTripEntryCard,mountTripPanel} from './trip-dmrv.js?v=3';
import {onTeamState,getTeamState,teamHooks} from './team-steps.js?v=3';
/* 포인트 기프티콘 교환(2026-12-29): 지갑 화면의 교환 입구와 교환 화면은 gifticon.js 한 곳에 있습니다. */
import {mountGiftExchange} from './gifticon.js?v=4';
/* 친구 초대 링크(2026-12-31 → 2027-01-02 1.6.1 포인트 통합 +500P · 최대 5명): 초대 코드·링크 만들기와 공유·복사 칸은 invite.js 한 곳에 있습니다. */
import {INVITE,mountInviteBox} from './invite.js?v=4';
/* 1.6.0(2027-01-02): 🏡 내 집(아늑한 토끼집) — 방 배경·꾸밈 슬롯 6곳·밥/차/간식 6종·랜덤 대사. 새 api 없음. */
import {mountCozyHouse,mountDecorList,COZY_FOOD,COZY_MAX_DECOR} from './cozy-house.js?v=11';
/* 1.6.2(2027-01-02): 기능성 아이템 5종 효과 — 줍깅 바구니 한도(10 → 20개)를 main.js 가 읽습니다. */
import {lookEffects,equippedOf} from './wardrobe.js?v=6';
/* 2.1(2027-01-02): 기간제 소모품 기본 일수 — 서버·앱 공통 상수(lib/pposong-item-terms.js)를 여기서도 읽습니다. */
import {ITEM_TERM_DAYS} from '../lib/pposong-item-terms.js?v=1';
/* 2.4(2027-01-02): 초경량 Web Audio 사운드 팩 — 외부 파일 0KB, 힐링 BGM·효과음 5종·음소거 토글(sound.js). */
import {playTap,playCoin,playGreet,playTrash,isSoundEnabled,toggleSound,onSoundChange,recentSfx,setBgmPaused} from './sound.js?v=2';
const el=id=>document.getElementById(id),safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* 3D 이름표 층은 WorldEngine 생성(초기 onMode→stopTravelers→syncVisitorLabels) 전에 있어야 합니다. */
const labelLayer=el('visitorLabels'),labelNodes=new Map();
const npcLabelLayer=el('npcLabels');let npcLabelNode=null;const forestNpcLabelNodes=new Map();
/* 2.5: 😈 휙휙(쓰레기 버리는 빌런) 이름표 노드 */
let villainLabelNode=null;
/* 토끼 머리 위 말풍선 층도 엔진 생성 전(초기 정리에서 clearBubbles)에 준비해 둡니다. */
const bubbleLayer=el('bubbleLayer'),bubbles=new Map();
let bag=loadBag(null),bagUID=null;
function currentBagUid(){return getSession().user?.uid||null}
/* 가방 저장: 이 기기에 쓰지 못하면(용량·시크릿 모드) 화면 기록은 그대로 두고 잠시 뒤 다시 시도합니다. */
let bagRetry=0;
function storeBag(){
 try{saveBag(bagUID,bag);bagRetry=0;return true}
 catch(e){
  console.warn('[bag] 저장하지 못했어요. 잠시 뒤 다시 시도합니다.',e);
  if(!bagRetry)notify('기록을 이 화면에 담아 두고 있어요. 조금 뒤 다시 저장할게요.');
  if(bagRetry<3){bagRetry++;setTimeout(()=>{storeBag()},900*bagRetry)}
  return false;
 }
}
/* ── 1.3.0 내 별 성장(별방울) + 요정 감성 대사 (2027-01-01) ─────────────────────────
   별방울은 내 별이 자라는 화면용 숫자입니다(현금·아이템 교환 없음). 포인트(1P=1원)는 지금처럼 서버가 따로 쌓아요.
   기존 기록 흐름(걸음·줍깅 완주·퀴즈 정답·미션 인증·팀 50k 무지개) 옆에 한 줄씩만 답니다. */
function starSync(next,day){const res=syncStage(next,day||kstDate());bag.star=res.star;return res}
function handleQuizSolved(info){
 const day=kstDate();const res=starSync(addQuizCorrect(ensureStar(bag.star)),day);
 noteFaeryEvent(bag,'quiz',{firstCorrect:!!info.firstCorrect,question:info.quiz?info.quiz.question:''},day);
 if(res.stageUp)noteFaeryEvent(bag,'stage:up',null,day);
 storeBag();
}
function handleTipDid(tip){
 const day=kstDate();markDidTip(tip&&tip.id);
 const line=noteFaeryEvent(bag,'tip:done',null,day);storeBag();
 notify(line?`🌱 해봤어요! ${line.text}`:'🌱 해봤어요! 오늘 별이 조금 더 반짝여요.');
 if(panelKind==='hub')renderEcoHub('tips');
}
function readDidTips(){try{const v=JSON.parse(localStorage.getItem('pposong.tipsDid')||'{}');return v&&v.day===kstDate()&&Array.isArray(v.ids)?v.ids:[]}catch(e){return[]}}
function markDidTip(id){if(!id)return;try{const ids=readDidTips();if(!ids.includes(id))ids.push(id);localStorage.setItem('pposong.tipsDid',JSON.stringify({day:kstDate(),ids}))}catch(e){}}
function kstHourNow(){try{return Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Seoul',hour:'2-digit',hour12:false}).format(new Date()))}catch(e){return 12}}
function starFromSteps(s){
 if(!s)return;const day=s.day||kstDate();const before=ensureStar(bag.star);const prevToday=before.stepsDay===day?before.stepsDayCount:0;
 const r=recordSteps(before,s.steps,day);const res=syncStage(r.star,day);bag.star=res.star;
 if(r.delta>0){
  const now=Number(s.steps)||0,h=kstHourNow();
  if(prevToday<1000&&now>=1000)noteFaeryEvent(bag,'steps:1000',null,day);
  if(prevToday<5000&&now>=5000)noteFaeryEvent(bag,'steps:5000',null,day);
  if(h>=12&&h<15)noteFaeryEvent(bag,'steps:noon',null,day);
  if(res.stageUp)noteFaeryEvent(bag,'stage:up',null,day);
  storeBag();
 }
}
function starFromTeam(s){
 if(!s||!s.team||!s.day)return;if(Number(s.team.steps)<50000)return;
 const before=ensureStar(bag.star);if(before.lastRainbowDay===s.day)return;
 const res=starSync(addTeamRainbow(before,s.day),s.day);
 noteFaeryEvent(bag,'team:rainbow',null,s.day);if(res.stageUp)noteFaeryEvent(bag,'stage:up',null,s.day);
 storeBag();
}
try{onStepsState(starFromSteps);starFromSteps(getStepsState())}catch(e){console.warn('[star] 걸음 별방울 배선 실패',e&&e.message)}
try{onTeamState(starFromTeam);starFromTeam(getTeamState())}catch(e){console.warn('[star] 팀 무지개 배선 실패',e&&e.message)}
try{teamHooks.clap=()=>{noteFaeryEvent(bag,'clap',null,kstDate());storeBag()}}catch(e){}
/* 첫 진입이 밤이면 불끄미 요정 대사 한 줄(하루 한 번). */
try{const h0=kstHourNow();if(h0>=22||h0<5)noteFaeryEvent(bag,'night:late',null,kstDate());else if(h0>=18)noteFaeryEvent(bag,'night:evening',null,kstDate());storeBag()}catch(e){}
function syncBag(){const uid=currentBagUid();if(uid!==bagUID){bagUID=uid;bag=loadBag(uid);ensureTrashStock()}
 /* 작은 별상점에서 받은 아이템은 서버(users/{uid}.shopOwned)에 남으므로 이 기기 가방에도 합칩니다.
    1.4.0: 미니 펫(pet-*)·옷장(wear-*) 도 같은 서버 목록에서 이 기기 가방(bag.pets·bag.wardrobe)으로 합쳐요. */
 const shopOwned=getSession().profile?.shopOwned;
 if(Array.isArray(shopOwned)){
  let changed=false;
  for(const id of shopOwned){
   if(typeof id!=='string')continue;
   if(!bag.owned.includes(id)){bag.owned.push(id);changed=true}
   if(id.startsWith('pet-')){if(!Array.isArray(bag.pets))bag.pets=[];if(!bag.pets.includes(id)){bag.pets.push(id);changed=true}}
   else if(id.startsWith('wear-')){if(!Array.isArray(bag.wardrobe))bag.wardrobe=[];if(!bag.wardrobe.includes(id)){bag.wardrobe.push(id);changed=true}}
  }
  if(changed)storeBag();
 }
 /* 2.1(2027-01-02): 기간제 소모품 — 기존 보유자(만료 시각 없음)는 첫 로드 기준 7/14/30일을 받고, 만료된 것은 착용·배치를 풉니다. */
 const termRes=ensureItemTerms(bag);
 if(termRes.changed)storeBag();
 if(engine){engine.setCollectedKeys(bag.collected);engine.setHomeDecor(bag.placed)}
 applyEngineLook();
}
/* 1.4.0: 가방의 착용 옷(bag.equipped)·함께 다니는 펫(bag.equippedPet)을 3D 토끼에게 즉시 반영 */
function applyEngineLook(){try{engine?.setWardrobe(bag.equipped||{});engine?.setPet(bag.equippedPet||'')}catch(e){console.warn('[look] 3D 착용 반영 실패',e&&e.message)}try{cozyCtl?.refresh?.()}catch(e){}syncSharedLook()}
/* 1.6.1(2027-01-02): 착용 옷·미니 펫이 바뀌면 접속 문서(pposongPresence)도 바로 갱신해 다른 유저 화면에 즉시 보이게 합니다. */
function syncSharedLook(){try{Promise.resolve(updateSharedLook(bag.equipped||{},bag.equippedPet||'')).catch(()=>{})}catch(e){console.warn('[look] 옷차림 공개 갱신 실패',e&&e.message||e)}}
let activeMission=null,nearStation=null,pendingWalk=null,share=false,publishStats=false,worldMode='orbit',panelKind='',toastTimer=null,audio=null,recordCache=[],travelers=[];
/* ── 같은 별의 여행자 만나기 ─────────────────────────────────────────────
   별에 착륙하면 그 별의 여행자에게 자동으로 보입니다(공개가 기본).
   완전히 숨기고 싶은 사람만 ‘이 별에서 숨기기’를 누르고, 그 선택은 이 기기에 저장됩니다. */
const SHARE_PREF_KEY='pposong.travelers.show';
const STATS_PREF_KEY='pposong.travelers.stats';
const introKey=uid=>'pposong.travelers.intro.'+uid;
let received=[],shareDenied=false,shareError='',travelerPanel=null,nearTraveler=null,nearTravelerFocus=null;
/* 열려 있는 1:1 대화 상대(같은 별에 있는 사람만). 화면 아래 대화 바에 최근 2~3줄을 보여 줍니다. */
let chatPeer=null,chatMessages=[],chatPresent=true,chatLastBubbleId=null,chatSnapshotPrimed=false,chatDock=null;
/* 토끼를 눌렀을 때 띄우는 인사·대화 아이콘의 대상 여행자(2026-12-25). 초기 modeChanged에서도 닫도록 미리 둡니다. */
let visitorMenuUid=null;
const travelerClock=createServerClock(),travelerKnown=new Set(),greetingSeen=new Set(),greetingBubbled=new Set();
let greetingPrimed=false,greetingUid=null;
function currentUserName(){const s=getSession();return String(s.profile?.nickname||s.user?.displayName||'여행자').slice(0,20)}
function readIntro(uid){try{return cleanIntro(localStorage.getItem(introKey(uid))||'')}catch(e){return ''}}
function writeIntro(uid,text){try{localStorage.setItem(introKey(uid),text)}catch(e){console.warn('[travelers] 소개를 이 기기에 저장하지 못했어요',e)}}
function sharePrefOn(){try{return localStorage.getItem(SHARE_PREF_KEY)!=='off'}catch(e){return true}}
function setSharePref(on){try{localStorage.setItem(SHARE_PREF_KEY,on?'on':'off')}catch(e){}}
/* 실천 횟수·CO₂ 공개는 민감한 활동량이라 기본은 꺼짐. 켠 사람만 이 기기에 기억됩니다. */
function statsPrefOn(){try{return localStorage.getItem(STATS_PREF_KEY)==='1'}catch(e){return false}}
function setStatsPref(on){try{localStorage.setItem(STATS_PREF_KEY,on?'1':'0')}catch(e){}}
/* ── 친구 표시(2026-12-25) ──────────────────────────────────────────────
   한 번 인사하거나 대화를 건넨 사람을 이 기기에 '친구'로 기억해 목록에 보여 줍니다.
   서버에 친구 문서를 새로 만들지 않아(보안 규칙 변경 없이) 이 기기에서만 기억합니다. */
const FRIENDS_PREF_KEY='pposong.travelers.friends';
function readFriends(){try{const list=JSON.parse(localStorage.getItem(FRIENDS_PREF_KEY)||'[]');return Array.isArray(list)?list.filter(x=>typeof x==='string'):[]}catch(e){return[]}}
function addFriend(uid){const id=String(uid||'');if(!id)return;const list=readFriends();if(list.includes(id))return;list.push(id);try{localStorage.setItem(FRIENDS_PREF_KEY,JSON.stringify(list.slice(-200)))}catch(e){}}
/* ── 새 메시지 알림 ─────────────────────────────────────────────────────
   패널이 닫혀 있어도 새 메시지를 알아채도록, 같은 별에 있는 사람마다 최근 몇 개만 구독합니다.
   배지는 여행자 칩·여행자 메뉴에, 알림은 짧은 토스트와 소리로 보여 줍니다(탭 제목은 건드리지 않음).
   '읽음'은 마지막으로 본 메시지 시각을 이 기기에 사람별로 저장합니다(서버 필드·규칙 변경 없음). */
const peerChat=new Map();   // uid → {count,maxAt,lastText,primed,live,toastAt}
let soundOn=soundOnFrom(readSoundPref());
function readSoundPref(){try{return localStorage.getItem(SOUND_PREF_KEY)||''}catch(e){return ''}}
function setSoundPref(on){soundOn=!!on;try{localStorage.setItem(SOUND_PREF_KEY,soundOn?'on':'off')}catch(e){}}
function readSeenAt(myUid,peerUid){const key=readAtKey(myUid,peerUid);if(!key)return 0;try{return Number(localStorage.getItem(key))||0}catch(e){return 0}}
function writeSeenAt(myUid,peerUid,ms){const key=readAtKey(myUid,peerUid);if(!key||!ms)return;try{localStorage.setItem(key,String(ms))}catch(e){}}
let notifAudio=null;
/* 짧은 두 음 비프. 외부 파일 없이 WebAudio로만 만듭니다. */
function pingSound(){
 if(!soundOn)return;
 try{
  const Ctx=window.AudioContext||window.webkitAudioContext;
  if(!Ctx)return;
  notifAudio=notifAudio||new Ctx();
  if(notifAudio.state==='suspended')notifAudio.resume().catch(()=>{});
  const t=notifAudio.currentTime;
  [[880,0],[1174.7,0.09]].forEach(([hz,offset])=>{
   const o=notifAudio.createOscillator(),g=notifAudio.createGain();
   o.type='sine';o.frequency.value=hz;
   g.gain.setValueAtTime(0.0001,t+offset);
   g.gain.exponentialRampToValueAtTime(0.075,t+offset+0.012);
   g.gain.exponentialRampToValueAtTime(0.0001,t+offset+0.18);
   o.connect(g);g.connect(notifAudio.destination);
   o.start(t+offset);o.stop(t+offset+0.2);
  });
 }catch(e){console.warn('[chat] 알림음을 내지 못했어요',e&&e.message)}
}
/* 브라우저가 소리를 막아 두었을 때, 첫 손짓에서 소리를 열어 둡니다. */
function unlockAudio(){try{const Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx)return;notifAudio=notifAudio||new Ctx();if(notifAudio.state==='suspended')notifAudio.resume().catch(()=>{})}catch(e){}}
['pointerdown','keydown','touchstart'].forEach(t=>document.addEventListener(t,unlockAudio,{once:true,passive:true}));
function unreadTotal(){let n=0;for(const [,v] of peerChat)n+=Math.max(0,v.count||0);return n}
function unreadByPeer(){const out={};for(const [uid,v] of peerChat)if(v.count>0)out[uid]=v.count;return out}
/* 배지: 여행자 칩과 여행자 메뉴에 같은 숫자를 붙입니다. */
function renderUnreadBadges(){
 const text=badgeText(unreadTotal());
 /* 1.6.2(#87317/#87327): 화면 아래 '함께 N명 · 나도 보이는 중' 알약을 없앴습니다 — 새 메시지는 토스트·머리 위 말풍선으로 알려요. */
 const dock=document.querySelector('#side [data-panel="friends"]');
 if(dock){dock.classList.toggle('has-unread',!!text);if(text)dock.setAttribute('data-badge',text);else dock.removeAttribute('data-badge')}
}
function peerName(uid){
 const known=(travelers.find(t=>t.uid===uid)||{}).name;
 if(known)return known;
 if(chatPeer&&chatPeer.uid===uid)return chatPeer.name;
 return '여행자';
}
/* 새 메시지가 왔을 때: 배지 갱신 + (그 대화를 보고 있지 않으면) 토스트·소리. */
function announceChat(peerUid,text){
 const entry=peerChat.get(peerUid);
 const now=Date.now();
 if(entry&&!toastAllowed(entry.toastAt,now))return;
 if(entry)entry.toastAt=now;
 notify(text);
 pingSound();
}
/* 사람 한 명의 최근 메시지가 갱신될 때마다: 안 읽은 수를 다시 세고 배지에 반영합니다. */
function onChatPreview(peerUid,docs){
 const s=getSession();
 if(!s.user)return;
 const entry=peerChat.get(peerUid)||{count:0,maxAt:0,lastText:'',primed:false,live:true,toastAt:0};
 const list=chatFromDocs(docs,{selfUid:s.user.uid,max:UNREAD_LOAD});
 const newest=list.length?list[list.length-1]:null;
 const maxAt=list.reduce((m,x)=>Math.max(m,x.createdAt||0),0);
 const unread=unreadMessages(list,readSeenAt(s.user.uid,peerUid));
 const newestUnread=unread.length?unread[unread.length-1]:null;
 const prevMax=entry.maxAt||0;
 const primed=!!entry.primed;
 entry.count=unread.length;
 entry.maxAt=maxAt;
 entry.primed=true;
 if(newest)entry.lastText=newest.text;
 peerChat.set(peerUid,entry);
 refreshTravelerViews();
 /* 처음 받아 온 기록(이미 쌓여 있던 메시지)은 배지만 보여 주고 토스트는 띄우지 않습니다.
    그리고 정말 새로 온 남의 말일 때만(이전에 본 것보다 뒤) 한 번 알립니다. */
 if(primed&&newestUnread&&newestUnread.createdAt>prevMax&&!(chatPeer&&chatPeer.uid===peerUid)){
  announceChat(peerUid,toastText(peerName(peerUid),newestUnread.text));
  /* 대화 바를 열지 않았어도 보낸 토끼 머리 위에 새 말을 띄웁니다(2026-12-25). */
  showBubble(peerUid,newestUnread.text,{kind:'chat',ms:5000});
 }
}
/* 같은 별에 있는 사람마다 구독을 하나씩 맞춥니다(열려 있는 대화 상대는 대화창이 대신 봅니다). */
function syncChatPreviews(){
 const s=getSession();
 if(!s.user||!share){stopAllChatPreviews();return}
 const wanted=new Set(travelers.map(t=>t.uid));
 for(const [uid,entry] of peerChat){
  if(entry.live&&!wanted.has(uid)&&!(chatPeer&&chatPeer.uid===uid)){stopChatPreview(uid);entry.live=false}
 }
 for(const uid of wanted){
  if(chatPeer&&chatPeer.uid===uid)continue;
  const entry=peerChat.get(uid);
  if(entry&&entry.live)continue;
  const next=entry||{count:0,maxAt:0,lastText:'',primed:false,live:false,toastAt:0};
  next.live=true;
  peerChat.set(uid,next);
  watchChatPreview(uid,docs=>onChatPreview(uid,docs),()=>{});
 }
}
function stopAllChatPreviews(){
 try{stopChatPreviews()}catch(e){}
 peerChat.clear();
 renderUnreadBadges();
}
/* 대화창을 보고 있는 동안 받은 메시지는 읽은 것으로 기록해 배지를 지웁니다. */
function markPeerSeen(peerUid,messages){
 const s=getSession();
 if(!s.user||document.visibilityState==='hidden')return;
 const last=(messages||[]).reduce((m,x)=>Math.max(m,x.createdAt||0),0);
 if(last)writeSeenAt(s.user.uid,peerUid,last);
 const entry=peerChat.get(peerUid);
 if(entry){entry.count=0;entry.maxAt=Math.max(entry.maxAt||0,last);entry.primed=true}
 refreshTravelerViews();
}
/* 새로고침해도 ‘실천 횟수·CO₂ 공개’ 선택이 유지되게 복원합니다(기본 꺼짐). */
publishStats=statsPrefOn();
function notify(msg){const o=el('toast');o.textContent=msg;o.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>o.classList.remove('show'),3300)}
/* 앱(뽀송별)에서 크롬 커스텀 탭으로 로그인한 결과가 돌아올 때 */
window.addEventListener('pposong-auth',e=>{try{const pv=e&&e.detail&&e.detail.provider;notify(pv==='kakao'?'카카오 계정으로 로그인했어요':pv==='apple'?'Apple 계정으로 로그인했어요':'구글 계정으로 로그인했어요')}catch(err){}});
window.addEventListener('pposong-auth-error',e=>{try{notify('로그인 실패: '+((e.detail&&e.detail.message)||'알 수 없는 오류'))}catch(err){}});
function status(txt){notify(txt)}
/* ── 별에서 쓰레기 줍기(2026-12-12) ───────────────────────────────────────
   engine.js가 trash.js의 목록대로 별에 쓰레기를 놓고, 밟으면 자동으로, 화면에서
   누르면 걸어가서 주워집니다. 주운 개수는 화면 아래 작은 칩(#trashHud)에 보이고,
   기록은 이 기기(localStorage)에만 남습니다. 포인트·CO₂·요정 도감은 바뀌지 않고,
   기존 보상 체계로 넘길 자리는 trash.js의 trashRewardHooks에 비워 두었습니다. */
let trashStoreState=loadTrashStore();
/* 1.7.0: 🗑️ 보유 쓰레기 재고 — 예전부터 주운 기록(hunt.total)이 있으면 최초 로드 때 그만큼 안전하게 채웁니다(한 번만). */
function ensureTrashStock(){
 const r=seedTrashStock(bag,trashStoreState);
 if(r.changed)storeBag();
 return r;
}
ensureTrashStock();
function trashWorldId(){return engine?.world?.id||'forest'}
function currentTrashHunt(){return huntOf(trashStoreState,trashWorldId())}
/* 1.6.2: 자석 배낭·황금 에코백을 메면 줍깅 바구니 한도가 10 → 20개로 늘어납니다(기본 10). */
function trashTarget(){try{return lookEffects(equippedOf(bag)).basket||TRASH_TARGET}catch(e){return TRASH_TARGET}} /* 2.1: 만료된 기능성 아이템은 바구니 한도도 10으로 돌아갑니다 */
function saveCurrentTrashHunt(hunt){trashStoreState=withHunt(trashStoreState,trashWorldId(),hunt);saveTrashStore(trashStoreState)}
function renderTrashHud(){
 const btn=el('trashHud');if(!btn)return;
 const hunt=currentTrashHunt(),name=engine?.world?.name||'이 별';
 const goal=trashTarget();
 btn.textContent=`🗑️ ${hunt.count}/${goal}`;
 btn.classList.toggle('done',hunt.count>=goal);
 btn.title=`${name}에서 주운 쓰레기 ${hunt.count}개 · 한 바퀴 ${goal}개 · 보유 ${trashStockOf(bag)}개`;
 btn.setAttribute('aria-label',`${name}에서 쓰레기 ${hunt.count}개를 주웠어요. 보유 쓰레기 ${trashStockOf(bag)}개. 눌러서 자세히 보기`);
}
/* 착륙할 때 그 별의 진행을 엔진에 넘기고, 우주로 돌아가면 칩을 감춥니다. */
function trashModeChanged(mode){
 const btn=el('trashHud');
 if(!btn)return;
 btn.hidden=mode!=='land';
 if(mode!=='land')return;
 engine?.setTrashHunt?.(currentTrashHunt());
 try{engine?.setAutoHarvest?.(autoWalkState.on)}catch(e){}
 renderTrashHud();
}
/* 2027-01-01(1.2.0): 쓰레기를 주우면 수거 칸 위로 '+1' 배지가 톡 튀고, 수거 칸·가방 도크가 함께 부풀어 오릅니다. */
function pulseTrashPickup(type){
 const host=el('world')||document.body;
 const badge=document.createElement('div');
 badge.className='trash-plus';badge.setAttribute('aria-hidden','true');
 badge.textContent='+1'+(type&&type.emoji?' '+type.emoji:'');
 const hud=el('trashHud');
 if(hud){const r=hud.getBoundingClientRect();badge.style.left=(r.left+r.width/2)+'px';badge.style.top=(r.top-4)+'px'}
 host.append(badge);
 setTimeout(()=>badge.remove(),900);
 const bagDock=document.querySelector('#side .dock[data-panel="bag"]');
 if(bagDock){bagDock.classList.remove('bump');void bagDock.offsetWidth;bagDock.classList.add('bump');setTimeout(()=>bagDock.classList.remove('bump'),520)}
}
function handleTrashPicked(item){
 const goal=trashTarget();
 const {hunt,added,completed,type}=pickFromHunt(currentTrashHunt(),item,goal);
 if(!added)return;
 saveCurrentTrashHunt(hunt);
 /* 1.7.0: 주울 때마다 보유 쓰레기 재고가 +1 — 한 바퀴 완주·다음 바퀴가 되어도 0으로 사라지지 않고 계속 쌓입니다. */
 addTrashStock(bag,1);storeBag();
 playTrash();
 fireTrashHook('onPickup',item,hunt);
 if(el('planetShop')&&!el('planetShop').hidden)renderPlanetShop();
 const btn=el('trashHud');
 if(btn){btn.classList.remove('pop');void btn.offsetWidth;btn.classList.add('pop');clearTimeout(handleTrashPicked.popTimer);handleTrashPicked.popTimer=setTimeout(()=>btn.classList.remove('pop'),720)}
 pulseTrashPickup(type);
 renderTrashHud();
 /* 2027-01-01(1.2.0) 사용자 확정: 광고 보상 버튼은 한 바퀴(10/10)를 다 주웠을 때만 — '광고 보고 +2P 받기'. */
 if(completed){finishTrashRound(hunt);return}
 notify(`${type?type.emoji+' '+withEul(type.name):'쓰레기를'} 주웠어요 · ${hunt.count}/${goal}`);
}
/* 한 바퀴를 다 주웠을 때: 짧게 축하하고 새 바퀴를 준비합니다. */
function finishTrashRound(hunt){
 const worldId=trashWorldId();
 const result={worldId,round:hunt.round,count:hunt.count,total:hunt.total,byType:{...hunt.byType},done:hunt.done+1,at:Date.now()};
 fireTrashHook('onRoundComplete',result);
 /* 1.3.0(2027-01-01): 줍깅 한 바퀴 완주 → 별방울 +3 + 쓰담 요정 대사 · 단계가 오르면 별빛 요정 대사. */
 {const day=kstDate();const res=starSync(addTrashRound(ensureStar(bag.star)),day);noteFaeryEvent(bag,'trash:round',null,day);if(res.stageUp)noteFaeryEvent(bag,'stage:up',null,day);storeBag()}
 try{pingSound()}catch(e){}
 /* 2027-01-01(1.2.0): 한 바퀴(10/10) 완주 → '광고 보고 +2P 받기' 버튼. 광고를 시청·종료한 뒤에만 +2P 적립. */
 offerTrashRoundReward();
 notify(`🎉 ${engine?.world?.name||'이 별'}의 쓰레기 ${hunt.count}개를 다 주웠어요! 보유 쓰레기 ${trashStockOf(bag)}개는 그대로 쌓여 있어요.`);
 const next=nextHunt(hunt);
 saveCurrentTrashHunt(next);
 clearTimeout(finishTrashRound.timer);
 finishTrashRound.timer=setTimeout(()=>{
  if(worldMode!=='land')return;
  engine?.setTrashHunt?.({round:next.round,picked:[]});
  renderTrashHud();
  notify('🌿 새 쓰레기가 조금씩 흩어졌어요. 다시 주워 볼까요?');
 },1900);
}
/* ── 자동 수확 (2026-12-27 오토 ② '토끼 자동 산책' → 2027-01-01 1.1.0에서 '자동 수확' 하나로 통합) ──
   켜 두면 토끼가 별에 떨어진 쓰레기 중 가까운 것을 알아서 찾아가 주워요(자동 산책).
   앱에서 광고를 보면 3시간 동안 1시간마다 별빛 포인트 +1P가 저절로 쌓여요(자동 수확 부스트, 서버가 정산).
   · 켜기/끄기(토글)는 이 기기에서만 조용히 바뀝니다 — 토글을 눌러도 광고를 부르지 않아요.
   · 광고는 지갑의 '자동 수확' 카드 안 '📺 광고 보고 3시간 부스트 켜기/연장' 버튼을 눌렀을 때만 불러요.
   · 빠른 산책(광고 10분, 1.75배) 타이머(fastUntil)도 그대로 함께 돕니다. */
const AUTO_WALK_KEY='pposong.autoWalk';
function readAutoWalk(){try{const v=JSON.parse(localStorage.getItem(AUTO_WALK_KEY)||'{}');return {on:!!v.on,fastUntil:Number(v.fastUntil)||0}}catch(e){return {on:false,fastUntil:0}}}
function writeAutoWalk(v){try{localStorage.setItem(AUTO_WALK_KEY,JSON.stringify(v))}catch(e){}}
let autoWalkState=readAutoWalk(),autoWalkUI=null;
/* 2.3: 앱을 새로 열 때도 자동 수확은 항상 꺼진 상태로 시작합니다(나갔다 오면 꺼짐). */
if(autoWalkState.on){autoWalkState.on=false;try{writeAutoWalk(autoWalkState)}catch(e){}}
function autoWalkFastLeft(){return Math.max(0,autoWalkState.fastUntil-Date.now())}
function syncAutoWalkSpeed(){try{engine?.setFastWalk?.(autoWalkState.fastUntil)}catch(e){}}
/* 2027-01-01(1.2.0): 광고가 화면에 떠 있는 동안 자동 수확 자석 흡입·수거를 멈춥니다("광고 돌때 그렇게 하지말고").
   광고가 닫혀 보상이 확정되면(rewarded) 켜져 있던 자동 수확이 주변 쓰레기를 슝슝 빨아들이기 시작합니다. */
try{onAdPlayingChange((playing,info)=>{try{engine?.setAdPaused?.(!!playing)}catch(e){}if(!playing&&info&&info.rewarded&&autoWalkState.on){try{engine?.setAutoHarvest?.(true);engine?.startMagnetBurst?.()}catch(e){}}})}catch(e){}
/* 2026-12-27: 자동 산책 켜기/끄기를 미션 패널 안까지 들어가지 않고 바로 누르게 합니다.
   2026-12-29(대표 지시): 바깥 이름을 '🐰 오토'로 줄이고 🪐 우주로 옆(상단 왼쪽)에 두며, 켜짐은 .accent 강조로 보여 줍니다. */
/* 별 위 왼쪽(#landBar)의 단 하나뿐인 자동 컨트롤 '⏳ 자동 수확'. 켜짐/꺼짐만 보여 줍니다. */
function updateAutoWalkHud(){
 const btn=el('boostBtn');if(!btn)return;
 /* 1.6.4(2027-01-02 사용자 지시 #87717 "위 메뉴 아이콘만 냄겨 이름 없애고"): #landBar 버튼은 36×36 원형 아이콘(⏳)만 보이고, 이름은 aria-label·title 로만 읽어 줍니다. 켜짐은 accent 강조로만 보여 줍니다. */
 const on=!!autoWalkState.on;
 btn.classList.toggle('accent',on);
 btn.setAttribute('aria-pressed',on?'true':'false');
 btn.setAttribute('aria-label',on?'⏳ 자동 수확 중':'⏳ 자동 수확');
 btn.title=on?'⏳ 자동 수확 중':'⏳ 자동 수확';
}
/* 토글: 광고를 절대 부르지 않습니다(2027-01-01 대표 지시 — 끌 때도, 켤 때도 광고가 뜨면 안 됨). */
function toggleAutoWalk(){
 autoWalkState.on=!autoWalkState.on;writeAutoWalk(autoWalkState);
 /* 자동 수확을 켜면 엔진이 반경 안 쓰레기를 토끼 가방으로 자석처럼 빨아들입니다. 끄면 끌려오던 쓰레기는 제자리로 돌아갑니다(광고 호출 없음). */
 try{engine?.setAutoHarvest?.(autoWalkState.on)}catch(e){}
 notify(autoWalkState.on?'⏳ 자동 수확을 켰어요. 쓰레기가 토끼 가방으로 자석처럼 빨려와요.':'자동 수확을 껐어요.');
 renderAutoWalkUI();autoWalkTick();
}
/* 2.3(필수 수정 "자동 수확 나가면 꺼짐"): 화면을 나가거나 앱이 숨겨지면 자동 수확을 조용히 꺼 둡니다.
   광고 시청·켜기 로직(toggleAutoWalk·runHarvestBoost)은 그대로 두고, 저장된 on 만 false 로 돌립니다. */
function stopAutoHarvestSilently(){
 if(!autoWalkState.on)return false;
 autoWalkState.on=false;writeAutoWalk(autoWalkState);
 try{engine?.setAutoHarvest?.(false)}catch(e){}
 updateAutoWalkHud();renderAutoWalkUI();
 return true;
}
function renderAutoWalkUI(){
 updateAutoWalkHud();
 const ui=autoWalkUI;if(!ui||!ui.meta)return;
 const st=getRewardStatus(),b=st&&st.boost;
 const fastLeft=autoWalkFastLeft();
 let line=`자동 수확 ${autoWalkState.on?'켜짐':'꺼짐'}`;
 if(b&&b.active){const rem=Math.max(0,Number(b.until)-Date.now());line+=` · 부스트 ${fmtDuration(rem)} 남음 · 지금까지 +${b.ticks}P`}
 if(fastLeft>0)line+=` · 빠른 산책 ${Math.ceil(fastLeft/60000)}분 남음`;
 ui.meta.textContent=line;
 if(ui.toggle){ui.toggle.textContent=autoWalkState.on?'자동 수확 끄기':'자동 수확 켜기';ui.toggle.className=autoWalkState.on?'item':'primary'}
 if(ui.fast){ui.fast.disabled=!!(st&&st.known&&st.remaining<=0&&!(b&&b.active));ui.fast.style.opacity=ui.fast.disabled?'0.55':'';ui.fast.textContent=ui.fast.disabled?AD_DONE_TEXT:(b&&b.active?`📺 광고 보고 ${AD_REWARD.boost.hours}시간 연장하기`:`📺 광고 보고 ${AD_REWARD.boost.hours}시간 부스트 켜기`)}
}
async function runAutoWalkFast(deps){
 const res=await watchAdAndClaim('autowalk',deps);
 if(res.ok){
  const add=AD_REWARD.autoWalkBoost.minutes*60000;
  autoWalkState.fastUntil=Math.max(Date.now(),autoWalkState.fastUntil)+add;writeAutoWalk(autoWalkState);syncAutoWalkSpeed();
  const got=Number((res.result||{}).granted)||AD_REWARD.pointsPerAd;
  popReward(`+${got}P! 🐰 빠른 산책`, `${AD_REWARD.autoWalkBoost.minutes}분 동안 산책 속도 ${AD_REWARD.autoWalkBoost.speed}배`);
  notify(`토끼가 ${AD_REWARD.autoWalkBoost.minutes}분 동안 빠르게 걸어요!`);
  if(!autoWalkState.on){autoWalkState.on=true;writeAutoWalk(autoWalkState);notify('토끼 자동 산책도 함께 켰어요.')}
  /* 광고 보상 확정 뒤 화면으로 돌아오면 주변 쓰레기를 자석처럼 빨아들입니다. */
  try{engine?.setAdPaused?.(false);engine?.setAutoHarvest?.(true);engine?.startMagnetBurst?.()}catch(e){}
 }
 renderAutoWalkUI();
}
/* 지갑의 '⏳ 자동 수확' 카드 하나 — 토글(광고 없음) + 광고로 부스트 켜기/연장(명시적으로 누를 때만 광고).
   2027-01-01 1.1.0: 따로 있던 '토끼 자동 산책' 카드와 '자동 수확 부스트' 카드를 이 카드 하나로 합쳤어요. */
function mountAutoWalkCard(box){
 if(!box)return;
 const card=makeElement('div','item reward-card auto-card');
 card.append(makeElement('strong','','⏳ 자동 수확'));
 card.append(makeElement('small','',`켜 두면 가까운 쓰레기를 자동으로 주워요. 앱에서 광고를 보면 ${AD_REWARD.boost.hours}시간 동안 ${AD_REWARD.boost.pointsPerHour}시간마다 +${AD_REWARD.boost.pointsPerHour}P.`));
 const meta=makeElement('small','','');meta.className='reward-co2';
 const row=makeElement('div','row');
 const toggle=makeButton('자동 수확 켜기',toggleAutoWalk,{className:'primary'});
 row.append(toggle);
 let fast=null;
 if(adRewardAvailable()){fast=makeButton(`📺 광고 보고 ${AD_REWARD.boost.hours}시간 부스트 켜기`,()=>runHarvestBoost(),{className:'item'});row.append(fast)}
 else card.append(makeParagraph(`📱 앱에서 광고를 보면 ${AD_REWARD.boost.hours}시간 부스트가 켜져요.`,'note'));
 card.append(meta,row);
 box.append(card);
 autoWalkUI={meta,toggle,fast};
 renderAutoWalkUI();
}
/* 자동 수확 부스트 — 사용자가 '📺 광고 보고 3시간 부스트 켜기/연장'을 눌렀을 때만 광고를 부릅니다. */
async function runHarvestBoost(){
 const res=await watchAdAndClaim('boost',rewardDeps);
 if(res&&res.ok){
  const got=Number((res.result||{}).granted)||AD_REWARD.pointsPerAd;
  popReward(`+${got}P! ⏳ 자동 수확 시작`,`${AD_REWARD.boost.hours}시간 동안 ${AD_REWARD.boost.pointsPerHour}시간마다 +${AD_REWARD.boost.pointsPerHour}P`);
  notify(`자동 수확 부스트를 켰어요! ${AD_REWARD.boost.hours}시간 동안 별빛 포인트가 저절로 쌓여요.`);
  /* 광고가 닫혀 보상이 확정된 지금: 자동 수확을 켜고 화면으로 돌아오자마자 주변 쓰레기를 자석처럼 빨아들입니다. */
  if(!autoWalkState.on){autoWalkState.on=true;writeAutoWalk(autoWalkState)}
  try{engine?.setAdPaused?.(false);engine?.setAutoHarvest?.(true);engine?.startMagnetBurst?.()}catch(e){}
 }
 refreshRewardStatus(getSession().user,rewardDeps);renderAutoWalkUI();
}
function autoWalkTick(){
 if(isAdPlaying())return;   /* 광고 재생 중에는 자동 수확(자석 흡입·수거)을 멈춥니다 */
 if(!autoWalkState.on||worldMode!=='land'||!engine||engine.mode!=='land')return;
 if(engine.destination)return;
 const a=engine.avatar;let best=null,bestD=Infinity;
 for(const t of engine.trash||[]){if(t.sucking)continue;const d=Math.hypot(t.x-a.x,t.z-a.z);if(d<bestD){bestD=d;best=t}}
 if(best&&bestD<90){engine.destination={x:best.x,z:best.z};if(a.sit||a.seatId!=null){a.sit=false;a.seat=0;a.seatId=null}}
}
setInterval(()=>{autoWalkTick();if(autoWalkUI&&panelKind)renderAutoWalkUI()},700);
/* ── 오늘의 추천 미션 원클릭 배너 (1.0.4 · 2026-12-27) ────────────────────
   들어오면 메뉴를 뒤지지 않아도 지금 바로 누를 수 있는 미션 1개를 띄웁니다.
   [바로 하기] → (로그인 필요 시 로그인 창) → 사진 인증(카메라)으로 직행. */
const TODAY_DONE_KEY='pposong.todayDone';
const TODAY_BANNER_KEY='pposong.todayBanner';
function readTodayDone(){try{const v=JSON.parse(localStorage.getItem(TODAY_DONE_KEY)||'{}');const d=rewardKstDay();return v&&v.day===d&&Array.isArray(v.ids)?v.ids:[]}catch(e){return []}}
function markTodayDone(mid){try{const ids=readTodayDone();if(!ids.includes(mid))ids.push(mid);localStorage.setItem(TODAY_DONE_KEY,JSON.stringify({day:rewardKstDay(),ids}))}catch(e){}}
function doneTodayIds(){const ids=readTodayDone();try{const today=kstDate();(recordCache||[]).forEach(r=>{if(r&&r.date===today&&r.missionId&&!ids.includes(r.missionId))ids.push(r.missionId)})}catch(e){}return ids}
function pickTodayMission(){
 const done=doneTodayIds();if(done.length>=MISSIONS.length)return null;
 const now=new Date(),doy=Math.floor((now-new Date(now.getFullYear(),0,0))/86400000);
 const start=(doy*7)%MISSIONS.length;
 for(let i=0;i<MISSIONS.length;i++){const m=MISSIONS[(start+i)%MISSIONS.length];if(!done.includes(m.id))return m}
 return null;
}
function todayBannerOff(){try{return localStorage.getItem(TODAY_BANNER_KEY)===rewardKstDay()}catch(e){return false}}
function refreshTodayBanner(){
 const box=el('todayBanner');if(!box)return;
 const m=pickTodayMission();
 if(!m||todayBannerOff()){box.hidden=true;return}
 box.hidden=false;
 const sub=el('todaySub');if(sub)sub.textContent=`${m.emoji} ${m.name} · +${AD_REWARD.missionBasePoints}P · 추정 ${m.estimatedCo2}kg CO₂`;
 box.dataset.mid=m.id;
}
async function runTodayMission(){
 const m=pickTodayMission();if(!m)return;
 let s=getSession();
 if(!s.user){const g=await ensureGuestSession().catch(()=>null);if(!g){notify('지금은 기록을 준비하지 못했어요. 잠시 뒤 다시 시도해 주세요.');return} s=getSession()}
 chooseMission(m);
}
function initTodayBanner(){
 const box=el('todayBanner');if(!box)return;
 const go=el('todayGo'),close=el('todayClose');
 if(go)go.onclick=()=>runTodayMission();
 if(close)close.onclick=()=>{try{localStorage.setItem(TODAY_BANNER_KEY,rewardKstDay())}catch(e){};box.hidden=true};
 refreshTodayBanner();
}
/* ── 2.0(#88337/#88368 "야. 시장 없애. 별특색에 맞게만해"): 별마다 특색 활동 1개 — 하루 1회 1탭 활동 ─────────
   학교·전통시장·횡단보도 같은 공통 동네 명소를 없애고, 별 테마에 딱 맞는 고유 활동만 남깁니다.
   가까이 다가가 버튼을 누르거나 활동 스팟을 클릭하면 열립니다. 완료 보상: 🗑️ 쓰레기 재고 +3 · 별방울 +1 · 칭찬 토스트. */
function activityDef(id){return STAR_ACTIVITIES[id]||null}
function activityDoneToday(id){return starActivityDone(bag,id,kstDate())}
function openStarActivity(id){
 const spot=activityDef(id);if(!spot)return;
 const wname=WORLDS.find(w=>w.id===id)?.name||'이 별';
 showPanel('activity',`${spot.emoji} ${spot.name}`,`${wname} 특색 활동`);
 const b=el('panelBody');
 b.append(makeParagraph(`${spot.emoji} ${wname}에만 있는 특색 활동이에요!`));
 b.append(makeElement('div','status',`오늘의 1탭 활동 · ${spot.verb}`));
 if(activityDoneToday(id)){
  b.append(makeParagraph('오늘은 이미 해냈어요! 내일 다시 만나요. 🌙','status'));
 }else{
  b.append(makeButton(`1탭! ${spot.verb}`,()=>doStarActivity(id),{className:'primary wide'}));
  b.append(makeParagraph('완료하면 🗑️ 쓰레기 재고 +3 · 별방울 +1 을 받아요. 하루에 한 번이에요.','note'));
 }
 b.append(makeButton('산책 계속하기',closePanel,{className:'item'}));
}
function doStarActivity(id){
 const spot=activityDef(id);if(!spot)return;
 const day=kstDate();
 if(activityDoneToday(id)){notify('오늘은 이미 해냈어요! 내일 다시 만나요. 🌙');return}
 markStarActivity(bag,id,day);addTrashStock(bag,3);
 try{const res=starSync(addMissionDrop(ensureStar(bag.star)),day);if(res.stageUp)noteFaeryEvent(bag,'stage:up',null,day)}catch(e){}
 storeBag();try{pingSound()}catch(e){}
 notify(`${spot.emoji} ${spot.praise} 🗑️ 쓰레기 재고 +3 · 별방울 +1`);
 try{if(typeof popReward==='function')popReward(`${spot.emoji} ${spot.name} 완료!`,'🗑️ 쓰레기 +3 · 별방울 +1')}catch(e){}
 renderTrashHud();if(el('planetShop')&&!el('planetShop').hidden)renderPlanetShop();
 openStarActivity(id);
}
function openTrashPanel(){
 showPanel('trash','별에서 쓰레기 줍기','걸어가서 밟거나, 눌러서 주워요');
 const box=el('panelBody'),hunt=currentTrashHunt(),world=engine?.world;
 const goal=trashTarget();
 box.append(makeParagraph(`${world?world.name:'이 별'}에서 주운 쓰레기 ${hunt.count}개 / 한 바퀴 ${goal}개 · 지금까지 모두 ${hunt.total}개`));
 box.append(makeParagraph(hunt.count>=goal?'한 바퀴를 다 주웠어요. 곧 새 쓰레기가 흩어져요.':'별을 천천히 걸으면 바닥에 떨어진 쓰레기가 보여요. 밟으면 주워지고, 조금 멀리 있는 쓰레기는 눌러 두면 그 자리로 걸어가 주워요.'));
 box.append(makeParagraph(`🗑️ 보유 쓰레기 ${trashStockOf(bag)}개 — 한 바퀴를 완주해도 0으로 사라지지 않고 계속 쌓여요. 별 상점에서 가구·재료로 바꿀 수 있어요.`,'status'));
 const list=makeElement('div','group');
 TRASH_TYPES.forEach(t=>{
  const n=hunt.byType[t.id]||0,row=makeElement('div','item');
  row.append(makeElement('strong','',`${t.emoji} ${t.name}`),makeElement('small','',n?`이번 바퀴에 ${n}개 주웠어요`:'이번 바퀴에는 아직 못 주웠어요'));
  list.append(row);
 });
 box.append(list);
 box.append(makeParagraph('이 놀이는 이 기기에만 기록되고 포인트·CO₂·요정 도감은 바뀌지 않아요.','note'));
 box.append(makeButton(`🛍️ ${world?world.name:'이 별'} 큰 상점에서 바꾸기`,()=>{closePanel();openPlanetShop(world?.id||engine?.world?.id)},{className:'primary'}));
 box.append(makeButton('산책 계속하기',closePanel,{className:'item'}));
}
/* 가장 가까운 쓰레기 하나에 작은 이름표를 띄웁니다. 작은 화면에서도 무엇을 주우러
   가면 되는지 바로 보이게 하려는 것으로, 3D 물체는 그대로 두고 화면 위에만 그립니다.
   60걸음 안에서 가장 가까운 하나만 띄웁니다. */
function placeTrashHint(){
 const node=el('trashHint');
 if(!node)return;
 if(worldMode!=='land'||!engine?.trash?.length){node.style.display='none';return}
 const a=engine.avatar;let best=null,dist=Infinity;
 for(const t of engine.trash){const d=Math.hypot(t.x-a.x,t.z-a.z);if(d<dist){dist=d;best=t}}
 if(!best||dist>60){node.style.display='none';return}
 if(!engine.w||!engine.h){node.style.display='none';return}
 const point=engine.project([best.x,engine.ground(best.x,best.z)+1.05,best.z]);
 if(!point||!Number.isFinite(point.x)||!Number.isFinite(point.y)||point.w<=.6){node.style.display='none';return}
 const viewW=engine.canvas?.clientWidth||0,viewH=engine.canvas?.clientHeight||0;
 const rx=viewW/(engine.w||1),ry=viewH/(engine.h||1),cssX=point.x*rx,cssY=point.y*ry;
 /* 화면 밖이나 아래 버튼 줄에 걸리는 자리면 표시하지 않습니다. */
 if(!viewW||!viewH||cssX<10||cssX>viewW-10||cssY<46||cssY>viewH-78){node.style.display='none';return}
 const type=trashType(best.typeId);
 node.textContent=`🗑️ ${type?type.name:'쓰레기'}`;
 node.style.display='flex';
 node.style.transform=`translate(-50%,-100%) translate(${cssX.toFixed(1)}px,${cssY.toFixed(1)}px)`;
}
function trashHintTick(ts){
 requestAnimationFrame(trashHintTick);
 if(ts-(trashHintTick.last||0)<120)return;
 trashHintTick.last=ts;
 placeTrashHint();
}
requestAnimationFrame(trashHintTick);
function handleNearby(station){
 const btn=el('nearBtn');
 nearStation=station;
 btn.hidden=!station;
 btn.classList.toggle('accent',station?.kind==='mission');
 const here=(station?.kind==='bench'&&engine?.avatar?.seatId===station.i);
 btn.textContent=station?.kind==='collect'?'✨ 줍기':station?.kind==='play'?'🎮 환경놀이 시작':station?.kind==='mission'?'📷 여기서 사진 인증':station?.kind==='bench'?(here?'🌱 일어나기':'🪑 벤치에 앉기'):station?.kind==='water'?'💧 나무에 물 주기':station?.kind==='knock'?'🚪 문 두드리기':station?.kind==='cozy'?'🏡 내 집 들어가기':station?.kind==='planetshop'?'🛍️ 상점 들어가기':station?.kind==='spot'?`${activityDef(station.spotId)?.emoji||'✨'} ${activityDef(station.spotId)?.verb||'특색 활동'} 1탭`:'📷 장소 살펴보기';
 if(!station)return;
 const fairy=station.kind==='mission'?faerieForMission(station.missionId):null;
 notify(station.kind==='play'?'🎮 이곳에서 환경놀이를 할 수 있어요.':station.kind==='collect'?'✨ 반짝이는 물건이에요. 가까이서 살펴보세요.':station.kind==='mission'?`📷 ${station.missionName||'작은 실천'} 장소에 도착했어요.${fairy?` ${fairy.symbol} ${fairy.name}이 기다리고 있어요.`:''}`:station.kind==='bench'?'🪑 벤치가 있어요. 앉아서 잠시 쉬어 갈까요?':station.kind==='water'?'🌳 나무가 목말라 보여요. 물을 줘 볼까요?':station.kind==='knock'?'🚪 아늑한 집이에요. 문을 두드려 볼까요?':station.kind==='cozy'?'🏡 우리 집 지붕이 보여요. 문을 열어 볼까요?':station.kind==='planetshop'?'🛍️ 큰 상점이에요. 쓰레기로 가구와 재료를 바꿔 볼까요?':station.kind==='spot'?`${activityDef(station.spotId)?.emoji||'✨'} ${activityDef(station.spotId)?.name||'특색 활동'}이 기다리고 있어요. 1탭 활동을 해 볼까요?`:'작은 장소에 도착했어요.');
 // 산책하기로 찾아온 장소면, 도착한 순간 인증 화면을 한 번만 열어 줍니다.
 if(station.kind==='mission'&&pendingWalk===station.missionId){
  pendingWalk=null;
  const m=MISSIONS.find(x=>x.id===station.missionId);
  if(m)setTimeout(()=>{if(shouldRefreshPanelOnArrival(panelKind,activeMission?.id,m.id)&&engine?.mode==='land'&&nearStation?.missionId===m.id)selectMission(m)},700);
 }
}
function injectPhotoFile(file){
 const input=el('photo');
 try{const dt=new DataTransfer();dt.items.add(file);input.files=dt.files}
 catch(e){console.warn('[camera] DataTransfer 미지원',e);verifyPhoto(file);return}
 input.dispatchEvent(new Event('change',{bubbles:true}));
}
function startPhotoCapture(){
 // 인앱 카메라(getUserMedia)로 지금 이 자리를 찍습니다. 쓸 수 없으면 기본 카메라 입력으로 넘겨요.
 if(cameraSupported()){
  try{return openCameraCapture({onFile:injectPhotoFile,nativeInputId:'photo'})}
  catch(e){console.warn('[camera] 모달을 열지 못했어요',e)}
 }
 el('photo').click();
}
/* 별 여행(우주) 화면의 별 이름표 노드 — modeChanged가 엔진 생성 중 먼저 불리므로 선언을 위에 둡니다. */
const orbitLabelNodes=new Map();
/* ── 1.6.2(2027-01-02 · #87177/#87285): 뒤로가기로 앱을 나가지 않게 ─────────────────────────
   앱에 들어오면 history 상태를 하나 쌓아 두고, 뒤로가기(popstate)가 오면 앱을 나가는 대신
   가장 위에 열린 것(내 집 꾸미기 시트 → 내 집 → 패널 → 대화 바 → 인사 메뉴 → 착륙/접근 화면)을
   하나씩 먼저 닫거나 직전 화면(우주)으로 돌아갑니다. 맨 처음 화면에서 뒤로가기를 누르면
   '한 번 더 누르면 종료돼요' 안내를 띄우고, 2초 안에 한 번 더 누르면 그때 나갑니다. */
let backSentinel=false,backSwallow=false,exitArmedUntil=0;
function armBackSentinel(){if(typeof history==='undefined'||!history.pushState)return;try{history.pushState({pposong:'guard'},'')}catch(e){}}
function backCloseTop(){
 const em=el('ecoMatch');
 if(em&&!em.hidden){closeEcoMatch();return true}
 const npcHost=el('npcDialog');
 if(npcHost&&!npcHost.hidden){closeNpcDialog();return true}
 const shopHost=el('planetShop');
 if(shopHost&&!shopHost.hidden){closePlanetShop();return true}
 const cozy=el('cozyHouse');
 if(cozy&&!cozy.hidden){if(cozyCtl&&typeof cozyCtl.backClose==='function'&&cozyCtl.backClose())return true;closeCozyHouse();return true}
 if(panelKind){closePanel();return true}
 if(chatPeer){endChat();return true}
 if(visitorMenuUid){closeVisitorMenu();return true}
 if(worldMode==='approach'||worldMode==='land'){try{engine.setOrbit()}catch(e){}return true}
 return false;
}
function onBackPop(){
 if(backSwallow){backSwallow=false;return}
 if(backCloseTop()){armBackSentinel();return}
 const now=Date.now();
 if(now<exitArmedUntil){exitArmedUntil=0;try{history.back()}catch(e){}return}
 exitArmedUntil=now+2000;notify('한 번 더 누르면 종료돼요');armBackSentinel();
 setTimeout(()=>{if(exitArmedUntil&&Date.now()>=exitArmedUntil)exitArmedUntil=0},2200);
}
function initBackGuard(){
 if(backSentinel||typeof history==='undefined'||!history.pushState||typeof window==='undefined')return;
 backSentinel=true;armBackSentinel();window.addEventListener('popstate',onBackPop);
}
/* 2.3: 상단 가운데 별 이름 칩 — 착륙한 별 이름·아이콘(우주에서는 뽀송별 ☁️). 누르면 별 선택·해금 현황이 열립니다. */
const STAR_EMOJI={forest:'🌱',ocean:'🌊',wind:'☁️',home:'🏠',food:'🍎',sharing:'🤝',quiet:'✨'};
function updateStarChip(mode,world){
 const em=el('starChipEmoji'),nm=el('starChipName'),chip=el('starChip');if(!chip)return;
 const landed=mode==='land'&&world,emoji=landed?(STAR_EMOJI[world.id]||'🌟'):'☁️',name=landed?world.name:'뽀송별';
 if(em)em.textContent=emoji;if(nm)nm.textContent=name;
 const label=`${emoji} ${name} · 별 선택과 해금 현황`;
 chip.setAttribute('aria-label',label);chip.title=label;
}
function modeChanged(mode,world){closeVisitorMenu();worldMode=mode;updateStarChip(mode,world);if(mode!=='orbit'&&orbitLabelNodes?.size){for(const n of orbitLabelNodes.values())n.style.display='none'}if(mode==='orbit')syncOrbitLabels();el('world').classList.toggle('landed',mode==='land');el('location').textContent=mode==='land'?`${world.name} · ${world.detail}`:mode==='approach'?`${world.name} · 접근 중`:'말없이 떠다니는 우주';el('approach').hidden=mode!=='approach';el('orbitBtn').hidden=mode!=='land';if(el('landBar'))el('landBar').hidden=mode!=='land';el('sitBtn').hidden=true;if(el('boostBtn'))el('boostBtn').hidden=mode!=='land';el('nearBtn').hidden=true;el('touchPad').style.display=mode==='land'?'grid':'none';nearStation=null;pendingWalk=null;el('leftTips').textContent=mode==='land'?`${world.detail} · 어디까지든 천천히 걸어가요.\nWASD·방향키 산책 · 바닥 클릭 이동 · 드래그 회전`: '마우스 드래그 · 우주 둘러보기  |  휠 · 확대/축소  |  행성 클릭 · 접근';if(mode==='approach'){el('planetName').textContent=world.name;el('planetInfo').textContent=world.detail}if(mode==='land'){syncBag();resetTravelerList();startTravelers();if(panelKind==='friends')renderFriends()}else{stopTravelers()}trashModeChanged(mode)}
let engine;try{engine=new WorldEngine(el('game'),{onMode:modeChanged,onStatus:status,onNearby:handleNearby,onVisitorTap:handleVisitorTap,onSit(s){el('sitBtn').hidden=s||true;if(nearStation&&nearStation.kind==='bench')el('nearBtn').textContent=s?'🌱 일어나기':'🪑 벤치에 앉기'},onTrashPicked:handleTrashPicked,onShopTap:(wid)=>openNpcDialog(wid||engine?.world?.id),onNpcTap:(wid)=>openNpcDialog(wid||engine?.world?.id),onForestNpcGreet:(said)=>forestNpcBubble(said),onForestNpcTap:(said)=>openForestNpcDialog(said),onVillainSay:(said)=>villainBubble(said),onVillainTap:(caught)=>handleVillainTap(caught),onSpotTap:(id)=>openStarActivity(id),onPosition(p){if(share)updateSharedPosition(p.x,p.z)}})}catch(e){console.error(e);notify('3D 시작 오류: '+e.message)}
/* 화면 자동 점검용 통로: 점검 스크립트가 3D 엔진 상태를 읽을 때만 씁니다(서버·화면 동작과 무관). */
if(typeof window!=='undefined'&&window.__pposongTest)window.__pposongTest.engine=engine;
/* ── 2.4(2027-01-02) 배터리·발열 다이어트 ──────────────────────────────────
   전면 패널·모달(미션·지갑·내 정보·분리수거 팡!·큰 상점·NPC 대화·내 집)이 열려 있는 동안에는
   배경 3D 렌더링 루프를 멈추고(engine.setRenderPaused), 힐링 BGM 도 잠시 쉬게 합니다.
   닫으면 즉시 다시 그립니다. 탭·앱 숨김 정지는 engine.js·sound.js 가 스스로 처리합니다. */
function modalBlocksWorld(){try{return ['panel','planetShop','npcDialog','ecoMatch','cozyHouse'].some(id=>{const n=el(id);return !!(n&&!n.hidden)})}catch(e){return false}}
function syncEnginePause(){const on=modalBlocksWorld();try{engine?.setRenderPaused?.(on)}catch(e){}try{setBgmPaused(on)}catch(e){}return on}
function paintSoundBtn(){const b=el('soundBtn');if(!b)return;const on=isSoundEnabled();b.textContent=on?'🔊':'🔇';b.setAttribute('aria-pressed',on?'true':'false');b.setAttribute('aria-label',on?'소리 끄기':'소리 켜기');b.title=on?'소리 끄기':'소리 켜기'}
/* 화면 맨 아래 얇은 대화 바(2026-12-25): 별과 토끼는 그대로 두고 최근 2~3줄·입력 한 줄만 띠웁니다. */
chatDock=el('chatDock')?mountChatDock(el('chatDock'),{onSend:(peer,text)=>sendChatMessage(peer.uid,{planet:engine?.world?.id,text}),onClose:()=>endChat(),onError:msg=>notify(msg)}):null;
function showPanel(kind,title,subtitle='뽀송별'){const body=el('panelBody');const keepTop=(body&&kind===panelKind)?body.scrollTop:0;panelKind=kind;el('panel').hidden=false;el('world').classList.add('panel-open');el('panel').classList.toggle('deel-login',kind==='login');el('panelTitle').textContent=title;el('panelSubtitle').textContent=subtitle;body.replaceChildren();markDockActive(kind);syncEnginePause();return keepTop}
/* 1.1.0 A안: 지금 열린 패널과 같은 하단 독 아이콘을 .active(숲녹색)로 표시합니다. */
function markDockActive(kind){document.querySelectorAll('#side .dock').forEach(b=>b.classList.toggle('active',!!kind&&b.dataset.panel===kind))}
function closePanel(){if(panelKind==='login')markFirstRunLoginSeen();panelKind='';el('panel').hidden=true;el('world').classList.remove('panel-open');el('panel').classList.remove('deel-login');el('panelBody').classList.remove('deel-start-view');travelerPanel=null;nearTravelerFocus=null;closeVisitorMenu();markDockActive('');syncEnginePause()}
function makeButton(label,cb,{className='item',disabled=false}={}){const b=document.createElement('button');b.type='button';b.className=className;b.textContent=label;b.disabled=disabled;b.addEventListener('click',cb);return b}
function makeParagraph(text,cls='subtext'){const p=document.createElement('p');p.className=cls;p.textContent=text;return p}
function makeElement(tag,cls,txt){const e=document.createElement(tag);e.className=cls||'';e.textContent=txt||'';return e}
/* ── 1.6.0(2027-01-02) 게스트(둘러보기) → Google / Apple 로그인 강제 유도 ─────────────────────────
   포인트 적립·출석체크·친구 초대·기프티콘 교환은 로그인한 계정에만 쌓여야 포인트가 사라지지 않습니다.
   게스트(익명) 사용자가 그 버튼을 누르는 순간 기존 로그인 화면(Google·Apple 간편 로그인)을 바로 띄웁니다. */
function isGuestSession(){const u=getSession().user;return !u||u.isAnonymous}
const SIGNIN_MSG={
 points:'포인트를 받으려면 Google / Apple 로그인을 해 주세요. 게스트로 쌓은 포인트는 기기를 바꾸면 사라져요.',
 checkin:'출석체크는 Google / Apple 로그인 후 받을 수 있어요. 게스트 포인트는 기기를 바꾸면 사라져요.',
 invite:`친구 초대는 Google / Apple 로그인 후 할 수 있어요. 초대 보상 +${INVITE.points}P도 로그인한 계정에 쌓여요.`,
 exchange:'기프티콘 교환은 Google / Apple 로그인 후 할 수 있어요. 게스트 포인트로는 교환할 수 없어요.',
 ads:'광고 보상을 받으려면 Google / Apple 로그인을 해 주세요. 게스트로 받은 포인트는 기기를 바꾸면 사라져요.',
};
function requireSignIn(scope='points'){
 if(!isGuestSession())return true;
 notify(SIGNIN_MSG[scope]||SIGNIN_MSG.points);
 try{loginFromAccount=false;appLoginMode='signin';renderAppLogin()}catch(e){console.warn('[signin] 로그인 창을 열지 못했어요',e&&e.message)}
 return false;
}
/* 1.6.0: 🏡 내 집 — 상단 버튼·홈 버튼·별 위 나무 푯말·가방>내 쉼터에서 부릅니다. */
let cozyCtl=null;
function openCozyHouse(){
 syncBag();const host=el('cozyHouse');if(!host)return;
 try{closePanel()}catch(e){}
 if(cozyCtl){try{cozyCtl.close()}catch(e){}}
 cozyCtl=mountCozyHouse(host,{...rewardDeps,bag,storeBag,engine,craft,canCraft,requireSignIn,createRabbitPreview,createCozyRoom,myColor:()=>avatarColor(getSession().user?.uid||'').num,onClose:()=>{host.hidden=true;document.documentElement.classList.remove('cozy-open');cozyCtl=null;syncEnginePause()}});
 host.hidden=false;document.documentElement.classList.add('cozy-open');syncEnginePause();
}
function closeCozyHouse(){if(cozyCtl)cozyCtl.close();else{el('cozyHouse').hidden=true;document.documentElement.classList.remove('cozy-open');syncEnginePause()}}
/* ── 1.7.0(2027-01-02): 🛍️ 별마다 큰 상점 — 쓰레기 재고로 가구(21종)와 제작 재료(7종)를 바꾸는 모달 ──
   · 🛋️ 가구 교환 탭: 이 별 전용(3종) / 전체 가구(21종) · 쓰레기 N개 → 바로 내 집에 놓기
   · ♻️ 재료 교환 탭: 쓰레기 2~3개 → 초록숨 잎사귀 등 기존 제작 재료 1개 → 내 집 > 🛠️ 꾸미기에서 제작
   · 보유 쓰레기(bag.trashStock)는 한 바퀴를 완주해도 0으로 사라지지 않고 계속 쌓이는 재화임을 늘 보여 줍니다. */
let planetShopView={worldId:'forest',tab:'furniture',filter:'world',notice:'',gain:null};
function planetShopWorld(id){return WORLDS.find(w=>w.id===id)||WORLDS[0]}
function closePlanetShop(){
 const host=el('planetShop');if(host)host.hidden=true;
 document.documentElement.classList.remove('planet-shop-open');syncEnginePause();
}
/* 2.0(#88337 · IMG_6214·IMG_6215): 상점 앞 동물 점원 NPC 의 따뜻한 말풍선 대화 팝업.
   [🛍️ 구경할래요] → 바로 별 상점 모달, [다음에 올게] → 닫기. */
let npcDialogWorld=null;
function closeNpcDialog(){
 const host=el('npcDialog');if(host)host.hidden=true;
 npcDialogWorld=null;document.documentElement.classList.remove('npc-dialog-open');syncEnginePause();
}
function openNpcDialog(worldId){
 const host=el('npcDialog');if(!host)return;
 const w=planetShopWorld(worldId||engine?.world?.id);
 const npc=SHOP_NPCS[w.id]||SHOP_NPCS.forest;
 npcDialogWorld=w.id;
 host.replaceChildren();
 /* 2.3(IMG_6214 모찌 감성): 큰 동물 아바타 + 흰 말풍선 + 큰 컬러 알약 버튼 하나 + 작은 '다음에 올게' */
 const card=makeElement('div','npc-card npc-shop-card');
 card.dataset.npc=w.id;
 const stage=makeElement('div','npc-stage');
 stage.append(makeElement('div','npc-badge',npc.emoji));
 card.append(stage);
 const bubble=makeElement('div','npc-bubble');
 const who=makeElement('div','npc-who');
 who.append(makeElement('strong','npc-name',`${npc.name} 점원`),makeElement('small','npc-species',`${w.name} 상점 · ${npc.species} 점원`));
 bubble.append(who);
 bubble.append(makeElement('p','npc-say',`“${npc.greeting}”`));
 card.append(bubble);
 const actions=makeElement('div','npc-actions');
 actions.append(makeButton('🛍️ 구경할래요',()=>{closeNpcDialog();openPlanetShop(w.id)},{className:'primary'}));
 actions.append(makeButton('다음에 올게',()=>{closeNpcDialog();notify(`${npc.emoji} ${npc.name}: 다음에 또 오세요!`)} ,{className:'quiet'}));
 card.append(actions);
 host.append(card);
 host.hidden=false;document.documentElement.classList.add('npc-dialog-open');
 playGreet();syncEnginePause();
}
/* ── 2.2(2027-01-02 사용자 지시 "npc캐릭터들이랑 인사하게 만들고"): 초록숨별 숲속 친구 NPC 인사 ──
   가까이 가면 머리 위 말풍선으로 먼저 인사하고, 탭하면 같은 말풍선 + 짧은 대화창이 뜹니다.
   상점 점원 대화창(npcDialog)을 그대로 빌려 [👋 또 인사하기] 로 다음 인사 한 마디를 이어 갑니다. */
function forestNpcBubble(said){
 if(!said||!said.id)return;
 showBubble('forestnpc:'+said.id,said.line,{kind:'greet',ms:3400});
}
/* 2.5(2027-01-03 사용자 지시 "같이 산책하기 구동되게"): [같이 걸을게] 로 부른 친구가 실제로 토끼 뒤를 따라옵니다.
   산책 중에 다시 탭하면 대화창에 [🛑 그만 걷기] 가 뜨고, 누르면 제자리(장작터·쉼터)로 돌아갑니다. */
function forestNpcWalkStart(said){
 const go=engine?.forestNpcFollow?.(said.id);
 if(!go){notify(`${said.emoji} ${said.name}: 지금은 같이 못 걸어가…`);return}
 showBubble('forestnpc:'+said.id,'좋아! 같이 걸을게~ 🐾',{kind:'greet',ms:3200});
 notify(`${said.emoji} ${said.name}: 좋아! 같이 걸을게~ 토끼 뒤를 쫄랑쫄랑 따라갈게 🐾`);
}
function forestNpcWalkStop(said){
 const stopped=engine?.forestNpcStop?.(said.id);
 if(!stopped){notify(`${said.emoji} ${said.name}: 같이 걷고 있지 않아`);return}
 showBubble('forestnpc:'+said.id,'앗, 그만 걷는 거야? 내 자리로 돌아갈게~',{kind:'greet',ms:3400});
 notify(`${said.emoji} ${said.name}: 같이 걸어줘서 고마워! 이제 내 자리로 돌아갈게~`);
}
function openForestNpcDialog(said){
 const host=el('npcDialog');if(!host||!said)return;
 forestNpcBubble(said);
 const walking=!!(engine?.forestNpcWalking?.()===said.id);
 /* 2.3(IMG_6214 모찌 감성): 큰 동물 아바타 + 흰 말풍선 + 큰 컬러 알약 버튼 하나 + 작은 보조 버튼 */
 const card=makeElement('div','npc-card forest-npc-card');
 card.dataset.npc=said.id;
 const stage=makeElement('div','npc-stage');
 stage.append(makeElement('div','npc-badge',said.emoji));
 card.append(stage);
 const bubble=makeElement('div','npc-bubble');
 const who=makeElement('div','npc-who');
 who.append(makeElement('strong','npc-name',said.name),makeElement('small','npc-species',`초록숨별 숲속 친구 · ${said.species}`));
 bubble.append(who);
 bubble.append(makeElement('p','npc-say',`“${said.line}”`));
 if(walking)bubble.append(makeElement('p','npc-walk-note','🐾 지금 같이 산책 중! 그만 걷으려면 아래 그만 걷기를 눌러요.'));
 card.append(bubble);
 const actions=makeElement('div','npc-actions');
 if(walking){
  actions.append(makeButton('🛑 그만 걷기',()=>{closeNpcDialog();forestNpcWalkStop(said)},{className:'primary'}));
  actions.append(makeButton('👋 또 인사하기',()=>{const again=engine?.forestNpcSay?.(said.id);if(again)openForestNpcDialog(again)},{className:'quiet'}));
 }else{
  actions.append(makeButton('같이 걸을게',()=>{closeNpcDialog();forestNpcWalkStart(said)},{className:'primary'}));
  actions.append(makeButton('👋 또 인사하기',()=>{const again=engine?.forestNpcSay?.(said.id);if(again)openForestNpcDialog(again)},{className:'quiet'}));
 }
 card.append(actions);
 host.replaceChildren(card);host.hidden=false;document.documentElement.classList.add('npc-dialog-open');
 playGreet();syncEnginePause();
}
/* 2.5: 😈 휙휙(쓰레기 버리는 빌런) — 투기 말풍선 · 탭했을 때의 반응 */
function villainBubble(said){
 if(!said||!said.text)return;
 showBubble('villain',said.text,{kind:'villain',ms:2800});
}
function handleVillainTap(caught){
 if(!caught)return;
 showBubble('villain',caught.text,{kind:'villain',ms:3600});
 if(!caught.reward){notify(`${caught.emoji||'😈'} ${caught.name||'휙휙'}: ${caught.text}`);return}
 /* 보너스 재료는 이 기기의 보유 쓰레기(bag.trashStock)에만 +1 — 서버 point 는 건드리지 않습니다. */
 addTrashStock(bag,1);storeBag();
 playCoin();
 pulseTrashPickup({emoji:'♻️'});
 try{if(el('planetShop')&&!el('planetShop').hidden)renderPlanetShop()}catch(e){}
 renderTrashHud();
 notify(`😈 ${caught.name||'휙휙'}를 잡았어요! 보유 쓰레기 +1 (${trashStockOf(bag)}개) · 20초 뒤에 또 잡을 수 있어요`);
}
function placeDecorInCozyHouse(id){
 if(!Array.isArray(bag.owned)||!bag.owned.includes(id))return false;
 if(isItemExpired(bag,id))return false;                 /* 2.1: 기간이 끝난 가구는 다시 교환·제작해야 놓을 수 있어요 */
 if(!Array.isArray(bag.placed))bag.placed=[];
 if(bag.placed.includes(id))return true;
 if(bag.placed.length>=COZY_MAX_DECOR)return false;
 bag.placed.push(id);return true;
}
function openPlanetShop(worldId){
 const host=el('planetShop');if(!host)return;
 const w=planetShopWorld(worldId||engine?.world?.id);
 planetShopView={worldId:w.id,tab:planetShopView.tab==='material'?'material':'furniture',filter:'world',notice:'',gain:null};
 psLastTab='';psLastFilter='';
 try{closePanel()}catch(e){}
 host.hidden=false;document.documentElement.classList.add('planet-shop-open');syncEnginePause();
 renderPlanetShop();
}
let psLastTab='',psLastFilter='';
function renderPlanetShop(notice){
 const host=el('planetShop');if(!host)return;
 const v=planetShopView;
 if(notice!==undefined)v.notice=String(notice||'');
 /* 1.7.1(#88155): 구매·교환 버튼을 눌러 다시 그려도 .ps-body 스크롤이 맨 위로 튀지 않게 지킵니다. 탭/필터를 바꿀 때만 맨 위로. */
 const sameView=(psLastTab===v.tab&&psLastFilter===v.filter);
 const prevBody=host.querySelector('.ps-body');
 const keepTop=(sameView&&prevBody)?prevBody.scrollTop:0;
 const w=planetShopWorld(v.worldId),stock=trashStockOf(bag);
 const card=makeElement('div','ps-card');
 const head=makeElement('div','ps-head');
 const ttl=makeElement('div','ps-headtitle');
 ttl.append(makeElement('strong','',`🛍️ ${w.name} 큰 상점`),makeElement('small','','쓰레기로 가구와 재료를 바꾸는 별 상점'));
 const closeBtn=makeElement('button','ps-close','✕');closeBtn.type='button';closeBtn.setAttribute('aria-label','상점 닫기');closeBtn.addEventListener('click',closePlanetShop);
 head.append(ttl,closeBtn);card.append(head);
 /* 🗑️ 보유 쓰레기 — 큰 숫자로 늘 보이게 */
 const banner=makeElement('div','ps-stock');
 banner.append(makeElement('span','ps-stock-emoji','🗑️'));
 const sbody=makeElement('div','ps-stock-body');
 sbody.append(makeElement('small','ps-stock-label','보유 쓰레기'),makeElement('strong','ps-stock-num',`${stock}개`));
 banner.append(sbody,makeElement('p','ps-stock-note','한 바퀴를 다 주워도 쓰레기는 0으로 사라지지 않아요. 별을 걸으며 모은 쓰레기가 계속 쌓여요.'));
 card.append(banner);
 /* 탭: 가구 교환 / 재료 교환 */
 const tabs=makeElement('div','ps-tabs');
 for(const [id,label] of [['furniture','🛋️ 가구 교환'],['material','♻️ 재료 교환']]){
  const b=makeElement('button','ps-tab'+(v.tab===id?' on':''),label);
  b.type='button';b.setAttribute('aria-pressed',v.tab===id?'true':'false');
  b.addEventListener('click',()=>{v.tab=id;v.notice='';v.gain=null;renderPlanetShop()});
  tabs.append(b);
 }
 card.append(tabs);
 const body=makeElement('div','ps-body');
 const toast=makeElement('div','ps-toast',v.notice||'');
 toast.setAttribute('aria-live','polite');toast.hidden=!v.notice;
 body.append(toast);
 if(v.tab==='furniture'){
  const filter=makeElement('div','ps-filter');
  for(const [id,label] of [['world',`✨ ${w.name} 전용`],['all','전체 가구']]){
   const b=makeElement('button','ps-filter-btn'+(v.filter===id?' on':''),label);
   b.type='button';b.setAttribute('aria-pressed',v.filter===id?'true':'false');
   b.addEventListener('click',()=>{v.filter=id;v.notice='';v.gain=null;renderPlanetShop()});
   filter.append(b);
  }
  body.append(filter);
  const list=v.filter==='world'?recycleDecorOf(w.id):recycleDecorOf();
  /* 2.3(스티어링): 가구 교환 탭 보유 표시도 또렷하게 — 보유/기간 만료 개수 요약 + 타일 위 보유 배지 */
  {const nowMs=Date.now();const ownedN=list.filter(it=>bag.owned.includes(it.id)&&!isItemExpired(bag,it.id,nowMs)).length;const expN=list.filter(it=>bag.owned.includes(it.id)&&isItemExpired(bag,it.id,nowMs)).length;
   const summary=makeElement('div','ps-owned-summary');summary.append(makeElement('span','ps-owned-pill',`✓ 보유 가구 ${ownedN}개`));if(expN)summary.append(makeElement('span','ps-owned-pill expired',`⏳ 기간 만료 ${expN}개`));body.append(summary)}
  const grid=makeElement('div','ps-grid');
  for(const item of list){
   /* 2.1(2027-01-02): 상점 교환 가구는 14일 기간제 — 만료되면 '기간 만료 · 다시 교환'으로 보여 주고 다시 쓰레기로 교환합니다. */
   const rawOwned=Array.isArray(bag.owned)&&bag.owned.includes(item.id);
   const expired=rawOwned&&isItemExpired(bag,item.id);
   const owned=rawOwned&&!expired;
   const placed=owned&&Array.isArray(bag.placed)&&bag.placed.includes(item.id);
   const tile=makeElement('div','ps-item'+(owned?' owned':'')+(expired?' expired':''));
   if(owned)tile.append(makeElement('span','ps-own-badge','✓ 보유'));
   else if(expired)tile.append(makeElement('span','ps-own-badge expired','기간 만료'));
   tile.append(makeElement('span','ps-item-ico',item.emoji));
   const nm=makeElement('div','ps-item-name');nm.append(makeElement('strong','',item.name));tile.append(nm);
   tile.append(makeElement('small','ps-item-desc',item.desc||''));
   const costRow=makeElement('div','ps-cost-row');
   costRow.append(makeElement('span','ps-cost',`🗑️ ${item.trashCost}개`));
   if(expired)costRow.append(makeElement('span','ps-term expired','⏳ 기간 만료'));
   else if(owned){const txt0=itemExpiresText(itemExpiresAt(bag,item.id),Date.now());const soon=/시간/.test(txt0);costRow.append(makeElement('span','ps-term'+(soon?' soon':''),`⏳ ${txt0}`))}
   else costRow.append(makeElement('span','ps-term',`⏳ ${ITEM_TERM_DAYS.shopFurniture}일 이용`));
   tile.append(costRow);
   if(owned&&placed){
    const b=makeElement('button','ps-btn placed','🏡 내 집에 놓임 · 치우기');b.type='button';
    b.addEventListener('click',()=>{
     bag.placed=bag.placed.filter(x=>x!==item.id);storeBag();
     try{engine?.setHomeDecor?.(bag.placed)}catch(e){}
     try{cozyCtl?.refresh?.()}catch(e){}
     renderPlanetShop(`${item.name}을(를) 내 집에서 치웠어요.`);
    });
    tile.append(b);
   }else if(owned){
    const b=makeElement('button','ps-btn','🏡 바로 내 집에 놓기');b.type='button';
    b.addEventListener('click',()=>{
     if(!placeDecorInCozyHouse(item.id)){renderPlanetShop('내 집 꾸밈 자리가 가득 찼어요. 내 집에서 하나를 치우고 놓아 주세요.');return}
     storeBag();try{engine?.setHomeDecor?.(bag.placed)}catch(e){}try{cozyCtl?.refresh?.()}catch(e){}
     renderPlanetShop(`${item.name}을(를) 내 집에 놓았어요!`);
    });
    tile.append(b);
   }else if(expired){
    const b=makeElement('button','ps-btn','');b.type='button';
    const can=canExchangeDecor(bag,item);
    b.textContent=can?`🔄 쓰레기 ${item.trashCost}개로 다시 교환`:`🗑️ 쓰레기 ${item.trashCost}개 필요`;
    b.disabled=!can;
    b.addEventListener('click',()=>{
     const r=exchangeDecor(bag,item);
     if(!r.ok){renderPlanetShop(r.reason==='stock'?'쓰레기가 조금 더 필요해요. 별을 걸으며 모아 보세요.':'이미 가진 가구예요.');return}
     const put=placeDecorInCozyHouse(item.id);storeBag();playCoin();
     try{engine?.setHomeDecor?.(bag.placed)}catch(e){}try{cozyCtl?.refresh?.()}catch(e){}
     renderPlanetShop(put?`${item.name} 기간 만료 → 다시 교환 완료! 🏡 바로 내 집에 놓았어요.`:`${item.name} 기간 만료 → 다시 교환 완료! 내 집 자리가 가득 차서 가방에 담아 두었어요.`);
    });
    tile.append(b);
   }else{
    const b=makeElement('button','ps-btn','');b.type='button';
    const can=canExchangeDecor(bag,item);
    b.textContent=can?`🗑️ 쓰레기 ${item.trashCost}개로 교환`:`🗑️ 쓰레기 ${item.trashCost}개 필요`;
    b.disabled=!can;
    b.addEventListener('click',()=>{
     const r=exchangeDecor(bag,item);
     if(!r.ok){renderPlanetShop(r.reason==='stock'?'쓰레기가 조금 더 필요해요. 별을 걸으며 모아 보세요.':'이미 가진 가구예요.');return}
     const put=placeDecorInCozyHouse(item.id);storeBag();playCoin();
     try{engine?.setHomeDecor?.(bag.placed)}catch(e){}try{cozyCtl?.refresh?.()}catch(e){}
     renderPlanetShop(put?`${item.name} 교환 완료! 🏡 바로 내 집에 놓았어요.`:`${item.name} 교환 완료! 내 집 자리가 가득 차서 가방에 담아 두었어요.`);
    });
    tile.append(b);
   }
   grid.append(tile);
  }
  body.append(grid);
  body.append(makeElement('p','ps-note',`마음에 드는 가구를 고르면 쓰레기가 차감되고, 고른 가구는 바로 내 집에 놓여요. 가구는 교환한 날부터 ${ITEM_TERM_DAYS.shopFurniture}일 동안 쓸 수 있고, 기간이 끝나면 쓰레기로 다시 교환해 새로 ${ITEM_TERM_DAYS.shopFurniture}일을 받아요. 내 집 꾸미기에서 언제든 자리를 옮기거나 치울 수 있어요.`));
 }else{
  body.append(makeElement('p','ps-note','쓰레기 2~3개를 바꾸면 기존 제작 재료 1개가 돼요. 바꾼 재료는 🏡 내 집 > 🛠️ 꾸미기에서 꽃무늬 돗자리·바다빛 화분·나무 의자·밤하늘 조명을 만드는 데 써요.'));
  const list=makeElement('div','ps-mat-list');
  for(const m of MATERIAL_EXCHANGE){
   const c=Object.values(COLLECT).find(x=>x.id===m.id)||{emoji:'✦',name:m.id};
   const row=makeElement('div','ps-material');
   const left=makeElement('div','ps-mat-left');
   left.append(makeElement('span','ps-mat-ico',c.emoji));
   const info=makeElement('div','ps-mat-info');
   const have=Number(bag.materials&&bag.materials[m.id])||0;
   /* 2.3(사용자 지시 "이거 개수 - 사면 숫자 몇개 있는지 보게끔 해줘"): 재료 이름 옆에 굵은 '보유 N개' 알약 배지 */
   const gain=(v.gain&&v.gain.id===m.id)?v.gain:null;
   const nameRow=makeElement('div','ps-mat-name-row');
   nameRow.append(makeElement('strong','ps-mat-name',c.name),makeElement('span','ps-have-badge'+(gain?' up':''),`보유 ${have}개`));
   if(gain)nameRow.append(makeElement('span','ps-have-plus','+1'));
   info.append(nameRow,makeElement('small','ps-mat-sub',`쓰레기 ${m.trashCost}개 → ${c.name} 1개`));
   left.append(info);row.append(left);
   const can=stock>=m.trashCost;
   const b=makeElement('button','ps-btn ps-mat-btn',can?`♻️ 쓰레기 ${m.trashCost}개 교환`:`🗑️ 쓰레기 ${m.trashCost}개 필요`);
   b.type='button';b.disabled=!can;
   b.addEventListener('click',()=>{
    const r=exchangeMaterial(bag,m.id);
    if(!r.ok){renderPlanetShop('쓰레기가 조금 더 필요해요. 별을 걸으며 모아 보세요.');return}
    storeBag();playCoin();try{cozyCtl?.refresh?.()}catch(e){}
    const nextHave=Number(bag.materials&&bag.materials[m.id])||(have+1);
    v.gain={id:m.id,at:Date.now()};
    renderPlanetShop(`${c.emoji} ${c.name} +1 · 보유 ${nextHave}개`);
   });
   row.append(b);list.append(row);
  }
  body.append(list);
  body.append(makeElement('p','ps-note','바꾼 재료는 내 집 꾸미기 목록에 바로 보여요. 재료가 모이면 ✨ 재료로 만들기 버튼이 켜져요.'));
 }
 card.append(body);
 const foot=makeElement('div','ps-foot');
 const homeBtn=makeElement('button','ps-btn secondary','🏡 내 집에서 꾸미기');homeBtn.type='button';
 homeBtn.addEventListener('click',()=>{closePlanetShop();try{closePanel()}catch(e){}openCozyHouse()});
 foot.append(homeBtn);card.append(foot);
 host.replaceChildren(card);
 const nextBody=host.querySelector('.ps-body');if(nextBody){if(keepTop)nextBody.scrollTop=keepTop;else nextBody.scrollTop=0}
 psLastTab=v.tab;psLastFilter=v.filter;
}
function buttonMissions(filterWorld=null,showAll=false){
 const all=filterWorld?MISSIONS.filter(m=>m.planet===filterWorld):MISSIONS;
 showPanel('quests','작은 실천들',`${all.length}개`);
 const box=el('panelBody');
 {const u=getSession().user;if(u)refreshRewardStatus(u,{fetchProfile})}
 const list=makeElement('div','group');const items=showAll?all:all.slice(0,3);
 /* 1.3.0(2027-01-01): 📚 오늘의 퀴즈 · 팁 — 미션 목록 맨 위에서 오늘의 1줄 퀴즈(+1P)·돈 되는 혜택·분리배출·내 별로 들어갑니다. */
 {const b=document.createElement('button');b.className='item hub-entry';const head=makeElement('strong','','📚 오늘의 퀴즈 · 팁'),sub=makeElement('small','',`🧠 오늘의 1줄 퀴즈 +${AD_REWARD.quiz.points}P · 💰 돈 되는 혜택 10 · ♻️ 분리배출 20 · 🎮 내 별 성장`);b.append(head,sub);b.addEventListener('click',()=>renderEcoHub('quiz'));list.append(b)}
 /* 전자영수증은 카드 결제로 저절로 들어와요 — 누르면 지갑으로 들어갑니다(2026-12-28). */
 {const b=document.createElement('button');b.className='item';const head=makeElement('strong','','🧾 전자영수증 받기'),sub=makeElement('small','',`지갑 · 카드로 결제하면 저절로 · +${AD_REWARD.missionBasePoints}P`);b.append(head,sub);b.addEventListener('click',renderWallet);list.append(b)}
 /* 걸음 적립(2026-12-29): 오늘 걸음으로 5,000·10,000걸음 목표 포인트를 받아요 — 누르면 걸음 화면. */
 {const b=document.createElement('button');b.className='item';const head=makeElement('strong','','🚶 걸음 적립'),sub=makeElement('small','',`걸어서 +${STEP_REWARD.goals.map(g=>g.points).join('P·+')}P · 광고 보면 2배`);b.append(head,sub);b.addEventListener('click',renderSteps);list.append(b)}
 items.forEach(m=>{const b=document.createElement('button');b.className='item';const head=makeElement('strong','',`${m.emoji} ${m.name}`),sub=makeElement('small','',`${WORLDS.find(w=>w.id===m.planet).name} · +${AD_REWARD.missionBasePoints}P`);b.append(head,sub);b.addEventListener('click',()=>chooseMission(m));list.append(b)});
 box.append(list);
 if(!showAll&&all.length>items.length)box.append(makeButton(`전체 ${all.length}개 보기`,()=>buttonMissions(filterWorld,true),{className:'pill wide'}));
 if(LOCKED_MISSION_COUNT>0)box.append(makeParagraph(`🔒 포인트가 모이면 다른 미션 ${LOCKED_MISSION_COUNT}개가 하나씩 열려요.`,'note'));
}
/* 미션의 카메라 장소를 찾습니다. 같은 별에 착륙해 있을 때만 있습니다. */
function missionStationOf(m){return engine?.mode==='land'&&engine.world?.id===m.planet?engine.stations.find(s=>s.missionId===m.id)||null:null}
/* 토끼를 미션 장소로 걷게 합니다. 이미 그 자리에 있으면 걷지 않습니다. */
function walkToMissionStation(m){
 const station=missionStationOf(m);if(!station)return false;
 const plan=planMissionTap(m,{mode:engine.mode,worldId:engine.world.id,station,nearMissionId:nearStation?.missionId||'',avatar:engine.avatar});
 if(!plan.walk||!plan.destination)return false;
 engine.destination=plan.destination;engine.avatar.sit=false;pendingWalk=m.id;
 return true;
}
/* 미션 목록에서 미션을 누르는 순간: 카메라 화면이 바로 열리고, 토끼는 같은 별이면
   그 카메라 장소로 그동안 계속 걸어갑니다(도착을 기다리지 않음, 카메라가 열려도 걷기 유지). */
function chooseMission(m){
 walkToMissionStation(m);
 selectMission(m);
 startPhotoCapture();
}
function selectMission(m){
 activeMission=m;
 const world=WORLDS.find(w=>w.id===m.planet);
 showPanel('mission',`${m.emoji} ${m.name}`,world.name);
 const box=el('panelBody');
 box.append(makeParagraph('이 미션은 '+world.name+'의 작은 카메라 장소에서 진행할 수 있어요. 마음이 내킬 때 천천히 찾아가요.'));
 box.append(makeParagraph('📸 사진에서 보일 내용: '+m.keywords,'status'));
 box.append(makeParagraph(`성공하면 기본 ${AD_REWARD.missionBasePoints}P · 추정 ${m.estimatedCo2}kg CO₂ 감축이 함께 기록돼요. (광고를 보면 2배 +${AD_REWARD.missionDoubleBonus}P 더)`,'status'));
 const fairy=faerieForMission(m.id);
 if(fairy)box.append(faerieHint(fairy));
 const here=engine?.mode==='land'&&engine.world.id===m.planet;
 const atPlace=here&&nearStation?.missionId===m.id;
 if(!atPlace){
  if(here){
   const station=missionStationOf(m);
   if(station&&pendingWalk===m.id){
    box.append(makeParagraph('🐰 토끼가 카메라 장소로 걸어가는 중이에요. 도착하기 전에도 사진을 찍어 인증할 수 있어요.','status'));
   }else if(station){
    box.append(makeButton('🚶 카메라 장소로 산책하기',()=>{walkToMissionStation(m);closePanel();notify('토끼가 카메라 장소로 걸어가요. 도착하면 인증 화면이 열려요.')},{className:'primary'}));
   }
  }else{
   box.append(makeButton('🪐 '+world.name+'로 여행하기',()=>{if(!OPEN_WORLD_IDS.includes(m.planet)){notify(`🚧 ${world.name}은 준비 중이에요 · 곧 열려요`);return}closePanel();engine.setOrbit();engine.approach(WORLDS.findIndex(w=>w.id===m.planet));notify('착륙한 뒤 이 별의 카메라를 찾아가요.')},{className:'primary'}));
  }
  box.append(makeParagraph('미션 목록에서 미션을 누르면 장소에 도착하기 전에도 카메라가 바로 열려요.','note'));
  return;
 }
 const session=getSession();
 if(!session.user)box.append(makeParagraph('잠시 뒤 다시 누르면 사진을 찍을 수 있어요.'));
 box.append(makeButton('📷 여기서 AI 사진 인증하기',async()=>{
  if(!getSession().user){const g=await ensureGuestSession().catch(()=>null);if(!g){notify('지금은 기록을 준비하지 못했어요. 잠시 뒤 다시 시도해 주세요.');return}}
  startPhotoCapture();
 },{className:'primary'}));
 box.append(makeParagraph('사진 검증에 성공한 기록만 서버에서 저장하며, 클라이언트는 포인트를 직접 바꾸지 않아요.','note'));
}

function openStation(){if(!nearStation)return;const {kind}=nearStation;if(kind==='cozy'){openCozyHouse();return}if(kind==='planetshop'){openPlanetShop(engine?.world?.id);return}if(kind==='spot'){openStarActivity(nearStation.spotId);return}if(kind==='bench'){engine.sitOnBench(nearStation);return}if(kind==='water'){if(engine.waterTree(nearStation)){bag.materials.dew=(bag.materials.dew||0)+1;storeBag();notify('💧 나무가 이슬방울을 선물했어요! 가방에 넣었어요.');if(panelKind==='bag')renderBag();}return}if(kind==='knock'){engine.knockDoor(nearStation);return}if(kind==='collect'){const st=nearStation;if(engine.collectNearby(st.collectKey)){const gained=collect(bag,st.collectKey,st.collectType);if(gained){storeBag();notify(`${gained.emoji} ${gained.name}을(를) 가방에 넣었어요!`);renderBag();}}return;}if(kind==='play'){openEcoPlay();return;}if(kind==='mission'){const m=MISSIONS.find(m=>m.id===nearStation.missionId);if(m)selectMission(m);else buttonMissions(engine.world.id)}else if(kind==='record')renderRecords();else renderShop()}
function number(n){return (Number(n)||0).toLocaleString('ko-KR')}
let globalCo2=null,globalCo2At=0,globalCo2Busy=false;
function paintGlobalCo2(){const e=el('allCo2Number');if(!e)return;if(globalCo2==null){e.hidden=true;return}e.hidden=false;const kg=Number(globalCo2)||0;e.textContent=kg>=1000?`🌍 함께 ${(kg/1000).toFixed(1)}t CO₂`:`🌍 함께 ${kg.toFixed(1)}kg CO₂`}
function loadGlobalCo2(){if(globalCo2Busy||Date.now()-globalCo2At<30000)return;globalCo2Busy=true;getGlobal().then(g=>{globalCo2Busy=false;globalCo2At=Date.now();if(g&&g.totalCo2!=null){globalCo2=Number(g.totalCo2)||0;paintGlobalCo2()}}).catch(()=>{globalCo2Busy=false})}
function stats(){const d=getSession().profile||{};el('missionNumber').textContent=`🌱 ${number(d.missionCount)}회`;el('co2Number').textContent=`약 ${Number(d.co2||0).toFixed(2)}kg CO₂`;const pp=el('pointNumber');if(pp)pp.textContent=`${number(d.point)}P`;loadGlobalCo2();const count=Number(d.missionCount||0);if(engine)engine.setHealing(count);document.documentElement.style.setProperty('--earth-heal',Math.min(1,count/150).toFixed(2));}
function renderBag(){
 syncBag();showPanel('bag','나의 작은 가방','산책하며 발견한 것들');const b=el('panelBody');
 /* 1.4.0(2027-01-02): 🛍️ 출석 · 펫 · 옷장 — 매일 출석(7일 스트릭) · 미니 펫 입양 · 레어 신발·옷 상점 진입 카드 */
 {const entry=document.createElement('button');entry.type='button';entry.className='item hub-entry shoppet-entry';const head=makeElement('strong','','🛍️ 출석 · 펫 · 옷장'),sub=makeElement('small','',`📅 매일 출석 +1P(7일차 +3P) · 🐾 미니 펫 입양 · 👟 신발·옷 12종 + ✨ 기능성 5종`);entry.append(head,sub);entry.addEventListener('click',()=>renderShopPetHub('checkin'));b.append(entry)}
 /* 1.3.0(2027-01-01): 내 별 성장 5단계 카드(별방울 게이지 + 오늘의 요정 한마디) — 누르면 내 별 상세로. */
 {const slot=makeElement('div','mystar-slot');mountMyStarCard(slot,{bag,day:kstDate(),onOpen:()=>renderEcoHub('star')});b.append(slot)}
 b.append(makeParagraph('✨ 반짝이는 물건 가까이에 가서 ‘줍기’를 눌러보세요. 별마다 다른 수집품이 있어요.'));
 {const hunt=currentTrashHunt(),nm=engine?.world?.name||'이 별';b.append(makeParagraph(`🗑️ ${nm}에서 주운 쓰레기 ${hunt.count}/${trashTarget()}`,'status'))}
 const list=makeElement('div','group');b.append(list);
 for(const item of Object.values(COLLECT)){if(item.hidden&&!(bag.materials[item.id]>0))continue;const row=makeElement('div','item');row.append(makeElement('strong','',`${item.emoji} ${item.name} × ${bag.materials[item.id]||0}`),makeElement('small','',item.description));list.append(row)}
 b.append(makeParagraph(`꾸미기 아이템 ${bag.owned.length}개 · 내 쉼터에 설치 ${bag.placed.length}개`, 'status'));
 b.append(makeButton('🏡 내 쉼터 꾸미러 가기',renderHome,{className:'primary'}));
 b.append(makeParagraph('가방은 이 브라우저에 저장되는 장식용 데이터입니다. 다른 기기와 자동 동기화되지 않고, 기존 포인트와 무관해요.','note'));
}
function renderHome(){
 syncBag();showPanel('home','나만의 작은 쉼터','원할 때 천천히 꾸며요');const b=el('panelBody');
 /* 1.6.0(2027-01-02): 🏡 내 집(아늑한 토끼집)으로 들어가는 버튼 + 같은 꾸미기 목록(방 안 꾸미기 시트와 함께 씀). */
 b.append(makeButton('🏡 내 집 들어가기',()=>openCozyHouse(),{className:'primary wide'}));
 b.append(makeParagraph('별에 착륙하면 시작 지점 근처에 내 꾸미기 소품이 3D로 나타나요. 최대 12개까지 놓을 수 있어요.'));
 mountDecorList(b,{makeElement,makeButton,makeParagraph,notify,bag,storeBag,engine,craft,canCraft},{onChange:()=>{engine?.setHomeDecor?.(bag.placed)}});
 b.append(makeParagraph('실제 환경 포인트 차감 없음 · 장식 아이템은 이 기기에서만 보관','note'));
}

function openEcoPlay(worldId=engine?.mode==='land'?engine.world.id:null){
 showEcoGames({worldId,worlds:WORLDS,showPanel,closePanel,el,notify,makeButton,makeParagraph});
}

let mergeState='idle',mergePromise=null;
/* 서버 인증 기록에서 도감·별지도를 다시 채워요(이 기기 저장값이 비었거나 기기를 바꿨을 때). */
function refreshDexFromServer(){
 const s=getSession();if(!s.user)return Promise.resolve(false);
 if(mergeState==='done')return Promise.resolve(false);
 if(mergeState==='running')return mergePromise;
 mergeState='running';
 mergePromise=loadMyRecords().then(records=>{recordCache=records;const before=dexSummary(bag).met;mergeRecords(bag,records);storeBag();mergeState='done';return dexSummary(bag).met>before}).catch(e=>{console.warn('[dex] 서버 기록을 합치지 못했어요',e);mergeState='idle';return false});
 return mergePromise;
}
function renderRecords(tab='logs'){
 showPanel('records','내 별빛 기록','작은 실천이 쌓이는 곳');
 const s=getSession(),b=el('panelBody'),ds=dexSummary(bag);
 const tabs=makeElement('div','tabs');
 [['logs','📜 실천 기록'],['dex',`✦ 요정 도감 ${ds.met}/${ds.total}`],['stars','✧ 내 별자리']].forEach(([k,label])=>tabs.append(makeButton(label,()=>renderRecords(k),{className:'pill'+(k===tab?' on':'')})));
 b.append(tabs);
 const body=makeElement('div','tab-body');b.append(body);
 if(tab==='dex')renderDexBody(body);else if(tab==='stars')renderStarsBody(body);else renderLogsBody(body,s);
 document.querySelector('#side [data-panel="records"]')?.classList.remove('has-new');
 if(tab!=='logs')refreshDexFromServer().then(changed=>{if(changed&&panelKind==='records')renderRecords(tab)});
}
function renderLogsBody(body,s){
 if(!s.user){body.append(makeParagraph('실천 기록을 불러오고 있어요. 잠시 뒤 다시 열어 보세요.'),makeButton('기록 불러오기',async()=>{await ensureGuestSession().catch(()=>null);if(panelKind==='records')renderRecords()},{className:'primary'}));return}
 const p=s.profile||{};
 body.append(makeParagraph(`지금까지 ${number(p.missionCount)}번의 실천을 기록했어요.`));
 body.append(makeElement('div','metric',`약 ${Number(p.co2||0).toFixed(2)}kg CO₂`));
 body.append(makeParagraph(`내 포인트 ${number(p.point)}P · 추정 ${Number(p.co2||0).toFixed(2)}kg CO₂ 절감`));
 /* 추정 CO₂는 활동별 추정치 — 포인트와 함께 보여 줍니다(1.0.4). */
 body.append(makeParagraph(`미션 기본 ${AD_REWARD.missionBasePoints}P · 광고 1회 ${AD_REWARD.pointsPerAd}P(하루 ${AD_REWARD.dailyLimit}번) · 자동 수확 부스트 ${AD_REWARD.boost.hours}시간. CO₂는 활동별 추정치예요.`,'note'));
 body.append(makeParagraph('아래는 최근 미션 기록이에요. 기존 인증 내역을 새로운 데이터로 초기화하지 않습니다.','note'));
 const list=makeElement('div','group');body.append(list);list.append(makeParagraph('기록을 불러오는 중…'));
 loadMyRecords().then(records=>{
  recordCache=records;mergeRecords(bag,records);storeBag();mergeState='done';
  if(panelKind!=='records')return;
  list.replaceChildren();
  if(!records.length)list.append(makeParagraph('아직 기록이 없어요.'));
  records.slice(0,40).forEach(r=>{const div=makeElement('div','item');const pt=Number(r.point)>0?` · +${Number(r.point)}P`:'';div.append(makeElement('strong','',String(r.missionName||r.missionId||'작은 실천')),makeElement('small','',`${r.date||''} · 약 ${Number(r.co2||0).toFixed(2)}kg CO₂${pt}`));list.append(div)})
 }).catch(e=>list.replaceChildren(makeParagraph('기록을 읽지 못했어요: '+e.message)));
}
/* 16종 도감: 아직 못 만난 요정은 이름을 감추고 사는 곳과 대사만 살짝 보여줘요. */
function renderDexBody(body){
 const dex=readDex(bag),ds=dexSummary(bag);
 body.append(makeParagraph(`사진 인증을 마치면 그 자리에 살던 요정이 도감에 쌓여요. 지금 ${ds.met}/${ds.total}종을 만났어요.`,'subtext'));
 const grid=makeElement('div','dex-grid');
 const order=[...FAERIES].sort((a,b)=>(Number(dex[b.id]?.count)||0)-(Number(dex[a.id]?.count)||0)||a.rarity-b.rarity);
 for(const f of order){
  const e=dex[f.id],met=Number(e?.count)>0;
  const card=makeElement('div','dex-card'+(met?'':' dim'));
  card.style.setProperty('--fc',met?f.color:'#8fa7bd');
  const info=makeElement('div','dex-body');
  info.append(makeElement('strong','',met?f.name:'· · · 아직 못 만난 요정'));
  info.append(makeElement('small','dex-stars','★'.repeat(f.rarity)));
  info.append(makeElement('small','',(HABITATS[f.id]||[]).map(id=>WORLDS.find(w=>w.id===id)?.name||id).join(' · ')));
  if(met)info.append(makeElement('small','',`처음 만난 날 ${e.first||'-'} · ${Number(e.count)||1}번 만났어요`));
  else info.append(makeElement('small','dex-line',f.line));
  card.append(makeElement('div','dex-sym',f.symbol),info);
  if(met&&e.lastThumb){const img=document.createElement('img');img.className='dex-thumb';img.alt='마지막으로 만난 사진';img.src='data:image/jpeg;base64,'+e.lastThumb;card.append(img)}
  grid.append(card);
 }
 body.append(grid);
 if(ds.met===0)body.append(makeParagraph('미션 장소로 걸어가 사진을 한 장 남기면 그 자리의 요정을 만날 수 있어요.','note'));
 body.append(makeParagraph('도감은 이 기기에 저장되고, 같은 계정의 서버 인증 기록에서도 다시 채워요.','note'));
}
const PLANET_AT={forest:[92,74],wind:[248,64],home:[314,172],food:[258,284],sharing:[122,292],quiet:[40,198],ocean:[176,180]};
const hexColor=n=>'#'+Number(n||0).toString(16).padStart(6,'0');
function starPoint(planet,index){const at=PLANET_AT[planet]||[176,180];if(index<=0)return at;const r=12*Math.sqrt(index),a=index*2.39996+(planet==='ocean'?1.1:0);return [at[0]+Math.cos(a)*r,at[1]+Math.sin(a)*r]}
/* 내 별자리: 행성마다 작은 별무리가 있고, 사진을 남긴 자리가 켜지며 이어진 선이 별자리가 돼요. */ function renderStarsBody(body){
 const stars=readStars(bag),ss=starSummary(bag);
 body.append(makeParagraph('사진을 남긴 자리가 별로 하나씩 켜져요. 한 별에서 두 곳이 이어지면 그 사이로 별자리 선이 그어져요.','subtext'));
 const NS='http://www.w3.org/2000/svg',mk=(t,attrs)=>{const e=document.createElementNS(NS,t);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,typeof v==='number'?String(v):v);return e};
 const svg=mk('svg',{viewBox:'0 0 360 360',class:'starmap',role:'img','aria-label':'내 별자리 지도'});
 for(let i=0;i<48;i++){const x=(i*137.5)%352+4,y=(i*89.7)%352+4;svg.append(mk('circle',{cx:x.toFixed(1),cy:y.toFixed(1),r:i%7?0.7:1.1,fill:'#d8ecff',opacity:i%5?0.16:0.32}))}
 const posOf=new Map();
 WORLDS.forEach(w=>{
  const list=MISSIONS.filter(m=>m.planet===w.id),col=hexColor(w.color);
  list.forEach((m,i)=>posOf.set(m.id,starPoint(w.id,i+1)));
  const lit=list.filter(m=>Number(stars[m.id]?.count)>0).sort((a,b)=>String(stars[a.id]?.first||'').localeCompare(String(stars[b.id]?.first||'')));
  for(let i=1;i<lit.length;i++){const p1=posOf.get(lit[i-1].id),p2=posOf.get(lit[i].id);svg.append(mk('line',{x1:p1[0].toFixed(1),y1:p1[1].toFixed(1),x2:p2[0].toFixed(1),y2:p2[1].toFixed(1),stroke:col,'stroke-width':1.1,opacity:0.52,'stroke-linecap':'round'}))}
  const [ax,ay]=PLANET_AT[w.id]||[176,180],ring=list.length>=7?40:32;
  svg.append(mk('circle',{cx:ax,cy:ay,r:ring,fill:'none',stroke:col,'stroke-width':0.6,opacity:0.15}));
  list.forEach((m,i)=>{
   const [x,y]=posOf.get(m.id),st=stars[m.id],on=Number(st?.count)>0,co2=Number(st?.co2)||0,r=on?4.2+Math.min(2.4,Math.sqrt(co2)*1.3):1.9;
   if(!on){svg.append(mk('circle',{cx:x.toFixed(1),cy:y.toFixed(1),r:r.toFixed(1),fill:'#7fa0bb',opacity:0.42}));return}
   svg.append(mk('line',{x1:ax,y1:ay,x2:x.toFixed(1),y2:y.toFixed(1),stroke:col,'stroke-width':0.5,opacity:0.2}));
   svg.append(mk('circle',{cx:x.toFixed(1),cy:y.toFixed(1),r:(r*3).toFixed(1),fill:col,opacity:0.18}));
   const dot=mk('circle',{cx:x.toFixed(1),cy:y.toFixed(1),r:r.toFixed(1),fill:col,stroke:'#ffffff','stroke-width':0.8,class:'star-node'});
   dot.style.cursor='pointer';
   dot.addEventListener('click',()=>showStarDetail(m,st));
   svg.append(dot);
   svg.append(mk('circle',{cx:x.toFixed(1),cy:y.toFixed(1),r:(r*0.34).toFixed(1),fill:'#ffffff',opacity:0.85,style:'pointer-events:none'}));
  });
  const t=mk('text',{x:ax,y:ay-ring-6,'text-anchor':'middle','font-size':8,fill:col,opacity:0.86});
  t.textContent=w.name;svg.append(t);
 });
 body.append(svg);
 const detail=makeElement('div','star-detail','켜진 별을 누르면 그날의 판독이 보여요.');detail.id='starDetail';body.append(detail);
 body.append(makeParagraph(`지금 ${ss.lit}/${ss.total}곳이 켜졌어요 · 약 ${ss.co2.toFixed(2)}kg CO₂`,'status'));
 if(ss.lit===0)body.append(makeParagraph('아직 켜진 별이 없어요. 미션 장소에서 사진을 한 장 남겨 보세요.','note'));
}
function showStarDetail(mission,st){
 const box=document.getElementById('starDetail');if(!box)return;
 const f=faerieForMission(mission.id),w=WORLDS.find(x=>x.id===mission.planet);
 box.replaceChildren();
 box.append(makeElement('strong','',`${mission.emoji} ${mission.name}`));
 box.append(makeElement('small','',`${w?.name||''} · 처음 켜진 날 ${st?.first||'-'} · ${Number(st?.count)||1}번`));
 box.append(makeElement('small','',`약 ${Number(st?.co2||0).toFixed(2)}kg CO₂`));
 box.append(makeElement('small','',st?.action?`AI 판독 · “${st.action}”`:'AI 판독 · 판독하기 어려워요'));
 if(f)box.append(makeElement('small','',`${f.symbol} ${f.name}이 함께했어요`));
}
/* ── 걸음 적립(2026-12-29): 걷기·운동으로 뽀송별 포인트를 모으는 화면 ──
   오늘 5,000걸음 +1P · 10,000걸음 +2P, 앱에서 보상형 광고를 보면 2배. 적립은 서버(/api/pposong-steps)가 합니다. */
let stepsPanelUI=null;
function renderSteps(){
 showPanel('steps','걸음 적립','걸어서 모으는 별빛 포인트');
 stepsPanelUI=mountStepsPanel(el('panelBody'),rewardDeps);
}
/* ── 1.3.0 📚 오늘의 퀴즈 · 팁 허브 (2027-01-01) ────────────────────────────
   하단 탭바는 5개 그대로 — 미션 패널 맨 위 '📚 오늘의 퀴즈 · 팁' 카드로 들어옵니다.
   탭: 🧠 오늘의 퀴즈(quiz.js) · 💡 혜택·분리배출(tips-panel.js) · 🎮 내 별(my-star-panel.js). */
function renderEcoHub(tab='quiz'){
 showPanel('hub','오늘의 퀴즈 · 팁','매일 하나씩, 작게 아는 환경');
 mountEcoHub(el('panelBody'),{...rewardDeps,bag,storeBag,tab,openTab:(t)=>renderEcoHub(t),onSolved:handleQuizSolved,onDidIt:handleTipDid,day:kstDate(),didTips:readDidTips()});
}
/* ── 1.4.0 🛍️ 출석 · 펫 · 옷장 허브 (2027-01-02) ─────────────────────────────────
   하단 탭바는 5개 그대로 — 가방 패널 맨 위 '🛍️ 출석 · 펫 · 옷장' 카드로 들어옵니다.
   탭: 📅 출석체크(checkin.js) · 🐾 펫 입양(pets.js) · 👟 신발·옷장(wardrobe.js). */
let shopHubTab='';
function renderShopPetHub(tab='checkin'){
 /* 1.7.1(#88155): 같은 탭을 다시 그릴 때(구매·착용·입양) 스크롤 위치를 지킵니다. 탭을 바꾸면 맨 위부터. */
 const body=el('panelBody'),keepTop=(panelKind==='shoppet'&&shopHubTab===tab&&body)?body.scrollTop:0;shopHubTab=tab;
 showPanel('shoppet','출석 · 펫 · 옷장','매일 출석 · 미니 펫 · 옷 17종(기능성 5종)');
 mountShopPetHub(body,{...rewardDeps,bag,storeBag,tab,openTab:(t)=>renderShopPetHub(t),day:kstDate(),
  onEquip:(petId)=>{try{engine?.setPet(petId||'')}catch(e){}try{cozyCtl?.refresh?.()}catch(e){}syncSharedLook()},
  onWardrobe:(equipped)=>{try{engine?.setWardrobe(equipped||{})}catch(e){}try{cozyCtl?.refresh?.()}catch(e){}syncSharedLook()}});
 if(keepTop)requestAnimationFrame(()=>{try{body.scrollTop=keepTop}catch(e){}});
}
/* ── 1.4.0 📜 내 탄소 인증서 (2027-01-02) — 비매매 · 증명 전용(외부 지갑·코인·토큰 기능 0개) ──
   활동 기록(미션·걸음·줍깅·퀴즈)을 SHA-256 지문으로 묶은 증명. RWA 앵커는 빈 슬롯(planned)만 있어요. */
function renderCarbonCert(){
 showPanel('cert','내 탄소 인증서','비매매 · 증명 전용');
 mountCarbonCertPanel(el('panelBody'),{...rewardDeps,bag,day:kstDate()});
}
/* ── 1.5.0 📍 통행 기록 (dMRV) (2027-01-02) — 수동 시작·종료 GPS 통행 단위 요약 ──────────────
   명시적 위치 동의(tripConsent) 없이는 시작할 수 없고, 기록 중에만 위치를 받아 요약 뒤 좌표를 바로 버립니다.
   원본 좌표 미저장 · 백그라운드 상시 추적 없음 · 저장은 이 기기(localStorage)에만. */
function renderTripRecord(){
 showPanel('trip','통행 기록 (dMRV)','수동 시작·종료 GPS · 원본 좌표 미저장');
 mountTripPanel(el('panelBody'),{...rewardDeps,bag,day:kstDate()});
}
/* 내 지갑 — 전자영수증 화면 (2026-12-26 추가, 카드·VAN 연동 전 '예시 화면') */
const WALLET_DEMO=[
 {emoji:'☕',name:'○○카페 삼성점',meta:'12.26 14:12 · 승인 04512831',amt:6500,pt:10},
 {emoji:'🥬',name:'○○생협 강남점',meta:'12.26 11:03 · 승인 04491172',amt:12300,pt:10},
 {emoji:'☕',name:'○○카페 역삼점',meta:'12.25 16:40 · 승인 04410598',amt:4800,pt:10},
 {emoji:'🥐',name:'○○베이커리 논현점',meta:'12.25 09:22 · 승인 04402733',amt:8200,pt:10},
 {emoji:'☕',name:'○○카페 대치점',meta:'12.24 15:05 · 승인 04371902',amt:5500,pt:10}
];
function walletCountUp(node,to,suffix='',ms=650,dec=0,unit=''){
 const n=Number(to)||0,start=performance.now();
 const fmt=v=>dec?(Number(v).toFixed(dec).replace(/\.0$/,'.0')):Math.round(v).toLocaleString('ko-KR');
 node.textContent=fmt(0)+unit+suffix;
 const step=t=>{const k=Math.min(1,(t-start)/ms),e=1-Math.pow(1-k,3);node.textContent=fmt(n*e)+unit+suffix;if(k<1)requestAnimationFrame(step)};
 requestAnimationFrame(step);
}
function walletBurst(host){
 const bits=['🍃','✨','💚','✨','🌱','💫'];
 for(let i=0;i<8;i++){const sp=makeElement('span','wal-bit',bits[i%bits.length]);sp.style.setProperty('--dx',(Math.random()*140-70).toFixed(0)+'px');sp.style.setProperty('--dy',(-30-Math.random()*70).toFixed(0)+'px');sp.style.animationDelay=(i*30)+'ms';host.append(sp);setTimeout(()=>sp.remove(),1200)}
}
function renderWallet(){
 showPanel('wallet','내 지갑','내 포인트(P) · 1P = 1원');
 const b=el('panelBody');
 /* 2.3: 🎁 지갑/가방 — 지갑 맨 위에 가방·상점 바로가기 알약 두 개 */
 {const quick=makeElement('div','wallet-quick');
  quick.append(makeButton('🎒 내 가방',renderBag,{className:'pill'}),makeButton('🛍️ 작은 별상점',renderShop,{className:'pill'}));
  b.append(quick);}
 /* 📺 광고 보고 포인트 받기(1.0.9 복구; 1.1.0 흑자 단가 2P · 1.6.0 하루 20회): 앱(광고를 띄울 수 있는 기기)에서만 지갑 맨 위에 둡니다. */
 if(adRewardAvailable())mountRewardPanel(b,rewardDeps);
 /* 1.6.1(2027-01-02) 사용자 확정 "따로 두지마 합쳐": 별빛 전용 재화를 없애고 내 포인트(P) 카드 하나만 크게 보여 줍니다. */
 {
  const prof=getSession().profile,point=Number(prof?.point)||0;
  const bal=makeElement('div','group wallet-bal');
  const row=makeElement('div','wallet-bal-row single');
  const cell=makeElement('div','wallet-bal-cell');cell.append(makeElement('small','','내 포인트(P)'),makeElement('strong','',`${number(point)}P`));
  row.append(cell);bal.append(row);
  bal.append(makeElement('small','','1P = 1원 · 기프티콘 교환과 내 집 음식·꾸미기에 써요'));
  b.append(bal);
 }
 /* ⏳ 자동 수확 — 광고 부스트 카드(광고 버튼은 앱에서만) */
 mountAutoWalkCard(b);
 /* 🎁 포인트로 기프티콘 교환 — 버튼 하나. 게스트(둘러보기)면 누르는 순간 Google / Apple 로그인으로 유도합니다. */
 {
  const gift=makeElement('div','group');
  gift.append(makeElement('strong','','🎁 포인트로 기프티콘 교환'));
  gift.append(makeButton('🎁 기프티콘 교환하기',()=>{if(requireSignIn('exchange'))renderGiftShop()},{className:'primary wide'}));
  b.append(gift);
 }
 /* 💌 친구 초대(2027-01-02 1.6.1): Google·Apple 로그인 후 친구가 링크로 들어와 첫 미션을 완료하면
    양쪽에 +500P(포인트 통합 · 1P=1원 · 기프티콘 교환 가능) · 초대한 사람 평생 최대 5명. 게스트면 누르는 순간 로그인으로 유도합니다. */
 {
  const invite=makeElement('div','group invite-group');
  invite.append(makeElement('strong','',`💌 친구 초대하고 +${INVITE.points}P 받기`));
  invite.append(makeElement('small','',`나 +${INVITE.points}P, 친구 +${INVITE.points}P · 최대 ${INVITE.maxPerInviter}명 · 로그인 후 첫 미션 완료 시 지급`));
  if(isGuestSession()){
   invite.append(makeButton('🔐 Google / Apple 로그인하고 친구 초대하기',()=>requireSignIn('invite'),{className:'primary'}));
  }else{
   mountInviteBox(invite,{...rewardDeps,ensureInviteCode:async()=>{
    let s=getSession();
    if(isGuestSession()){requireSignIn('invite');throw Error('Google / Apple 로그인 후 초대 링크를 만들 수 있어요')}
    return await ensureInviteCode();
   }});
  }
  b.append(invite);
 }
 /* 📍 통행 기록 (dMRV)(1.5.0 · 2027-01-02): 지갑 → 내 탄소 인증서 위 — 수동 시작·종료 GPS · 원본 좌표 미저장 */
 {const tripSlot=makeElement('div','trip-slot');b.append(tripSlot);mountTripEntryCard(tripSlot,{...rewardDeps,bag,day:kstDate(),onOpen:()=>renderTripRecord()})}
 /* 📜 내 탄소 인증서 보기(1.4.0 · 2027-01-02 → 1.5.0 스키마 v2): 비매매 · 증명 전용 — 인증 ID · 예상 감축량 · SHA-256 앞 16자리 + 통행 요약 */
 {const certSlot=makeElement('div','cert-slot');b.append(certSlot);mountCarbonCertCard(certSlot,{...rewardDeps,bag,day:kstDate(),onOpen:()=>renderCarbonCert()})}
 /* 1.6.0: 전자영수증은 연동 전이라 예시 화면·내역을 다 빼고 '준비 중' 한 줄만 남깁니다. */
 {const es=makeElement('div','group wallet-es');es.append(makeElement('strong','','🧾 전자영수증 · 준비 중'));b.append(es)}
}
/* ── 작은 별상점(1.0.4): 미션·광고·자동 수확으로 모은 포인트로 받는 앱 안 디지털 아이템 ──
   현금·실물·쿠폰 없음(적자 0). 포인트 차감은 서버 /api/pposong-ad-reward(spend) 트랜잭션으로만 합니다. */
let shopBusy=false;
async function buyShopItem(it){
 let s=getSession(),u=s.user||null;
 if(!u){u=await ensureGuestSession().catch(()=>null);if(panelKind==='shop')renderShop();if(!u){notify('지금은 기록을 준비하지 못했어요. 잠시 뒤 다시 시도해 주세요.');return}}
 if(shopBusy)return;shopBusy=true;notify(`${it.emoji} ${it.name} 받는 중…`);
 try{
  const r=await spendPoints(u,it.id);
  if(r&&r.ok&&!r.already){
   if(!bag.owned.includes(it.id))bag.owned.push(it.id);
   if(!bag.placed.includes(it.id)&&bag.placed.length<COZY_MAX_DECOR)bag.placed.push(it.id);
   storeBag();engine?.setHomeDecor(bag.placed);
   popReward(`${it.emoji} ${it.name} 받았어요!`,'내 쉼터에 놓았어요');
   notify(`${it.emoji} ${it.name}을(를) 받았어요! 내 쉼터에 놓아 둘게요.`);
   try{await fetchProfile()}catch(e){}
  }else if(r&&r.already){if(!bag.owned.includes(it.id)){bag.owned.push(it.id);storeBag()}}
 }catch(e){notify((e&&e.message)||'포인트로 받지 못했어요. 잠시 뒤 다시 시도해 주세요.');}
 shopBusy=false;if(panelKind==='shop')renderShop();
}
function renderShop(){
 /* 1.7.1(#88155): 구매·교환 버튼을 눌러 다시 그려도 스크롤이 맨 위로 튀지 않게 위치를 지킵니다. */
 const keepTop=el('panelBody')?.scrollTop||0;
 showPanel('shop','작은 별상점','포인트로 받는 앱 안 아이템');
 const s=getSession(),b=el('panelBody');
 const u=s.user||null;
 const point=Number(s.profile?.point)||0,co2=Number(s.profile?.co2)||0;
 b.append(makeParagraph('미션·광고·자동 수확으로 모은 포인트로 꾸미기 아이템을 받아요. 실제 돈은 나가지 않는 앱 안 디지털 아이템이에요.'));
 b.append(makeElement('div','metric',u?`내 포인트 ${fmtNum(point)}P · 추정 ${co2.toFixed(2)}kg CO₂ 절감`:'기록을 준비하고 있어요…'));
 if(!u)b.append(makeButton('기록 불러오기',async()=>{await ensureGuestSession().catch(()=>null);if(panelKind==='shop')renderShop()},{className:'primary'}));
 const owned=[...(Array.isArray(s.profile?.shopOwned)?s.profile.shopOwned:[]),...bag.owned];
 const list=makeElement('div','group');
 SHOP_ITEMS.forEach(it=>{
  const has=owned.includes(it.id),placed=bag.placed.includes(it.id);
  const row=makeElement('div','item');
  row.append(makeElement('strong','',`${it.emoji} ${it.name} · ${it.price}P`),makeElement('small','',it.desc));
  if(u&&has){row.append(makeElement('small','',placed?'💚 내 쉼터에 놓여 있어요':'✅ 보유 중 — 가방 > 내 쉼터에서 놓을 수 있어요'))}
  else if(u){row.append(makeButton(`✨ ${it.price}P로 받기`,()=>buyShopItem(it),{className:'primary',disabled:point<it.price||shopBusy}))}
  list.append(row);
 });
 b.append(list);
 b.append(makeParagraph('포인트는 현금으로 바꿀 수 없고, 앱 안 디지털 아이템이나 기프티콘(지갑 > 기프티콘 교환)으로 받을 수 있어요.','note'));
 if(keepTop)requestAnimationFrame(()=>{try{b.scrollTop=keepTop}catch(e){}});
}
/* ── 기프티콘 교환(2026-12-29): 모은 포인트로 다이소·CU·올리브영·투썸플레이스 등 기프티콘(PIN)을 받는 화면 ──
   상품·교환가는 서버(lib/aicon-products.js)가 정하고, 포인트 차감·복구는 서버(api/aicon-exchange.js) 트랜잭션으로만 합니다. */
function renderGiftShop(){
 /* 1.6.0: 기프티콘 교환은 Google / Apple 로그인한 계정의 포인트로만 — 게스트면 로그인 유도 */
 if(!requireSignIn('exchange'))return;
 showPanel('gift','기프티콘 교환','모은 포인트로 받는 기프티콘');
 mountGiftExchange(el('panelBody'),rewardDeps);
}
/* ── 내 정보(계정) 화면 ───────────────────────────────────────────────────
   위쪽 닉네임 칩을 누르면 열립니다. 로그아웃은 여기 한 곳에 모으고,
   바로 나가 지지 않게 한 번 확인을 받은 뒤에 실행합니다. (2026-12-17 추가) */
function renderAccount(){
 const s=getSession();
 const linked=!!(s.user&&!s.user.isAnonymous);
 const guest=!!(s.user&&s.user.isAnonymous);
 showPanel('account','내 정보',linked?'계정과 기록':'내 기록');
 renderAccountBody(el('panelBody'),{
  signedIn:linked,
  guest,
  appShell:isAppShell(),
  name:currentUserName(),
  email:s.user?.email||'',
  missionCount:s.profile?.missionCount,
  co2:s.profile?.co2,
  number,
  onLogin:()=>{appLoginMode='signin';renderAppLogin()},
  onLinkEmail:()=>{appLoginMode='link';renderAppLogin()},
  onSocial:(provider)=>handleSocialLogin(provider,{link:true}),
  onRecords:()=>renderRecords(),
  onLogout:doLogout,
 });
 /* 2.3: 상단 EN 버튼을 줄이고 내 정보 안에 언어·안내·함께를 모읍니다. */
 const box=el('panelBody');
 if(box){
  box.append(makeParagraph('언어 / Language','note'),langRow());
  const quick=makeElement('div','group account-quick');
  quick.append(makeButton('🧭 쉬어 가는 방법 · 안내',renderGuide,{className:'item'}));
  quick.append(makeButton('🌍 함께 쌓은 것 보기',()=>{closePanel();openRankPage()},{className:'item'}));
  quick.append(makeButton('🐰 이 별의 여행자 보기',renderFriends,{className:'item'}));
  quick.append(makeButton(isSoundEnabled()?'🔊 소리 켜짐 · 누르면 끄기':'🔇 소리 꺼짐 · 누르면 켜기',()=>{toggleSound();paintSoundBtn();renderAccount()},{className:'item'}));
  quick.append(makeButton('✧ 내 별빛 기록',()=>renderRecords('logs'),{className:'item'}));
  box.append(quick);
 }
}
/* ── 간편 소셜 로그인(2026-12-29): 구글 · 카카오 · (iOS) Apple ───────────────
   내 정보 화면과 로그인 패널의 버튼이 data.js 의 socialLogin 을 부릅니다.
   앱: 바깥 로그인 창(AppAuthSession/커스텀 탭) → kr.ecoquest.app://auth 복귀 → completeAppLogin
   웹: 구글·Apple 은 signInWithRedirect, 카카오는 /api/kakao-login → /kakao-auth.html → /game/ */
let socialBusy=false;
async function handleSocialLogin(provider,{link=false}={}){
 if(socialBusy)return;
 socialBusy=true;
 try{
  const res=await socialLogin(provider,{link});
  if(res==='redirect')return;              // 웹 리디렉트: 페이지가 넘어갑니다
  if(res===null)return;                    // 사용자가 로그인 창을 닫음
  const u=getSession().user;
  if(u&&!u.isAnonymous){markFirstRunLoginSeen();notify(provider==='kakao'?'카카오 계정으로 로그인했어요':provider==='apple'?'Apple 계정으로 로그인했어요':'구글 계정으로 로그인했어요');if(panelKind==='login'||panelKind==='account')renderAccount()}
 }catch(e){
  const msg=socialAuthMessage(e);
  if(msg)notify(msg);
  console.warn('[social-login] 실패',provider,e?.code||e?.message||e);
 }finally{socialBusy=false}
}
/* ── 앱 안 로그인 화면(2026-12-19) ──────────────────────────────────────────
   앱(뽀송별)에서는 구글 로그인 페이지를 바깥 브라우저로 띄우지 않고, 이 패널 안에서
   이메일·비밀번호로 로그인하고 새 계정을 만듭니다. 웹브라우저는 지금처럼 구글 로그인입니다.
   data.js 의 login() 이 앱에서 불리면 'pposong-app-login' 이벤트를 보내 여기서 받습니다. */
let appLoginMode='link',loginFromAccount=false;
/* 1.0.9(2027-01-01): 앱을 처음 열면(deel. 첫 화면) Google·Apple·이메일로 시작하기를 먼저 보여 줍니다.
   '로그인 없이 둘러보기'·닫기·로그인 뒤에는 이 기기에 기억해 두어 다음 실행부터는 게스트로 바로 시작합니다. */
const FIRST_RUN_LOGIN_KEY='pposong.firstRunLoginSeen';
function firstRunLoginSeen(){try{return localStorage.getItem(FIRST_RUN_LOGIN_KEY)==='1'}catch(e){return true}}
function markFirstRunLoginSeen(){try{localStorage.setItem(FIRST_RUN_LOGIN_KEY,'1')}catch(e){}}
function renderAppLogin(){
 const signup=appLoginMode==='signup',link=appLoginMode==='link';
 loginFromAccount=panelKind==='account';   /* 내 정보에서 연 것이면 닫을 때 내 정보로 돌아갑니다(첫 실행 화면은 게임으로). */
 showPanel('login',link?'기록 지키기':'로그인',link?'이메일 연결 (선택)':signup?'이메일로 새 계정 만들기':'간편 로그인 · 이메일');
 renderAppLoginBody(el('panelBody'),{
  mode:appLoginMode,
  onMode:m=>{appLoginMode=m},   /* 탭 전환은 app-login.js 안에서 다시 그립니다(맨 위 첫 화면을 건너뛰지 않게). */
  onSocial:(provider)=>handleSocialLogin(provider,{link:appLoginMode==='link'}),
  onClose:()=>{const back=loginFromAccount;loginFromAccount=false;closePanel();if(back&&getSession().user)renderAccount()},
  notify,
  onDone:(user,m)=>{loginFromAccount=false;markFirstRunLoginSeen();notify(m==='link'?'이메일을 연결했어요. 이제 기기를 바꿔도 기록이 남아요.':m==='signup'?'가입을 마쳤어요. 어서 오세요!':'로그인했어요.');appLoginMode='link';renderAccount()},
 });
}
/* 1.0.9: 앱 셸 + 익명 세션 + 이 기기에서 첫 실행일 때만 로그인 첫 화면을 엽니다(웹·이미 로그인·다시 실행은 게스트 그대로). */
function openFirstRunLogin(){
 if(!isAppShell()||firstRunLoginSeen()||panelKind==='login')return false;
 const u=getSession().user;
 if(!u||!u.isAnonymous)return false;
 loginFromAccount=false;appLoginMode='signin';renderAppLogin();
 return true;
}
/* 1.0.4: 웹에서는 로그인 창 없이 익명으로 바로 시작합니다. 앱에서도 첫 실행 화면에서 '로그인 없이 둘러보기'를 고르면
   다음부터는 이 화면 없이 게스트로 바로 시작하고, 로그인 화면은 내 정보의 '이메일 연결(선택)'로만 다시 엽니다. */
function openAppLogin(mode){
 if(mode==='link'){appLoginMode='link';renderAppLogin();return}
 openAccountOrLogin();
}
window.addEventListener('pposong-app-login',()=>openAppLogin());
async function doLogout(){
 try{
  /* 아직 로그인 상태일 때 접속 문서부터 정리합니다. 로그아웃한 뒤에는 권한이 없어 지울 수 없어요. */
  try{await exitSharedPlanet();share=false}catch(e){console.warn('[account] 접속 정리 실패',e?.code||e)}
  await logout();
 }catch(e){
  console.warn('[account] 로그아웃 실패',e);
  notify('로그아웃하지 못했어요: '+(e?.message||'알 수 없는 오류'));
  return;
 }
 /* signOut 은 바로 끝나지만 화면 상태는 잠시 뒤에 바뀝니다. 실제로 나갔는지 확인하고 알려 줍니다. */
 for(let i=0;i<20&&getSession().user;i++)await new Promise(r=>setTimeout(r,100));
 if(getSession().user)notify('로그아웃을 마무리하지 못했어요. 잠시 뒤 다시 눌러 주세요.');
 else notify('로그아웃했어요. 다음에 다시 로그인하면 기록이 그대로 보여요.');
 /* 1.0.4: 로그아웃 뒤에도 앱을 쓰는 데 이메일이 필요 없으니, 새 익명 계정으로 바로 이어서 씁니다. */
 if(!getSession().user){try{await ensureGuestSession()}catch(e){}}
 if(panelKind==='account')renderAccount();
}
/* ── 여행자 만나기 화면과 흐름 ─────────────────────────────────────────── */
/* 1.6.2: 아래쪽 알약(updateTravelerChip)은 없앴고, 같은 별의 여행자는 토끼 머리 위 작은 닉네임 라벨로 보여요. */
function refreshTravelerViews(){
 renderUnreadBadges();
 const s=getSession();
 travelerPanel?.update({loggedIn:!!s.user,userName:currentUserName(),myUid:s.user?.uid||'',sharing:share,publishStats,soundOn,intro:s.user?readIntro(s.user.uid):'',travelers,received,unread:unreadByPeer(),friends:readFriends(),planetReady:worldMode==='land',denied:shareDenied,error:shareError,now:travelerClock.now()});
 /* 대화 바가 열려 있으면 상대가 아직 이 별에 있는지 함께 알려 줍니다. */
 if(chatPeer)updateChatDock({present:peerPresent(chatPeer.uid)});
 applyMyColor();
}
function peerPresent(uid){return travelers.some(t=>t.uid===uid)}
function applyMyColor(){try{engine?.setMyColor(avatarColor(getSession().user?.uid||'').num)}catch(e){}}
/* ── 1:1 대화 연결(2026-12-25: 패널 대화창 → 화면 아래 대화 바) ──────
   같은 별에 있는 사람과만 엽니다. 상대가 별을 떠나도 기록은 남고 보내기만 막습니다.
   별(3D)과 토끼는 그대로 보이고, 새 메시지는 토끼 머리 위 말풍선으로도 띄웁니다. */
function openChatDock(uid){
 const target=travelers.find(t=>t.uid===uid);
 if(!target){notify('지금 이 별에 없는 여행자예요.');return}
 closeVisitorMenu();
 if(chatPeer)endChat();
 if(panelKind)closePanel();
 startChatWith({uid:target.uid,name:target.name});
 chatMessages=[];chatPresent=peerPresent(target.uid);chatSnapshotPrimed=false;chatLastBubbleId=null;
 chatDock?.open({uid:target.uid,name:target.name,present:chatPresent});
 document.getElementById('world')?.classList.add('chat-open');
}
function startChatWith(peer){
 if(!peer||!peer.uid)return;
 addFriend(peer.uid);
 chatPeer={uid:peer.uid,name:peer.name||'여행자'};
 /* 대화 바가 이 사람의 메시지를 직접 보므로, 미리보기 구독은 잠시 닫아 둡니다(읽기 중복 방지). */
 stopChatPreview(peer.uid);
 const preview=peerChat.get(peer.uid);
 if(preview)preview.live=false;
 try{
  watchChat(peer.uid,docs=>{
   const messages=chatFromDocs(docs,{selfUid:getSession().user?.uid});
   markPeerSeen(peer.uid,messages);
   const first=!chatSnapshotPrimed;chatSnapshotPrimed=true;
   updateChatDock({messages,present:peerPresent(peer.uid),initial:first});
  },err=>{
   notify(err?.code==='permission-denied'?'대화를 열 권한이 없어요. 관리자가 보안 규칙을 확인해야 해요.':`대화를 불러오지 못했어요: ${err?.message||err}`);
  });
 }catch(e){
  console.warn('[chat] 대화를 열지 못했어요',e?.code||e);
  notify('대화를 열지 못했어요. 잠시 뒤 다시 시도해 주세요.');
 }
}
/* 대화 바와 토끼 위 말풍선을 함께 갱신합니다. 처음 받아 온 기록은 말풍선 없이 보여 줍니다. */
function updateChatDock(next={}){
 if(!chatPeer)return;
 if(next.messages)chatMessages=next.messages;
 if(next.present!==undefined)chatPresent=!!next.present;
 chatDock?.update({messages:chatMessages,present:chatPresent});
 const last=chatMessages.at(-1),lastId=last?.id||null;
 if(next.initial){chatLastBubbleId=lastId;return}
 if(lastId&&lastId!==chatLastBubbleId){
  chatLastBubbleId=lastId;
  if(last.mine)showBubble('me',last.text,{kind:'mine',ms:6000});
  else{showBubble(chatPeer.uid,last.text,{kind:'chat',ms:6000});pingSound()}
 }
}
function endChat(){chatPeer=null;stopChat();chatMessages=[];chatLastBubbleId=null;chatSnapshotPrimed=false;chatDock?.close();document.getElementById('world')?.classList.remove('chat-open');syncChatPreviews()}
function resetTravelerList(){
 travelers=[];travelerKnown.clear();nearTraveler=null;engine?.setVisitors([]);setNearTraveler(null);syncVisitorLabels();clearBubbles();
}
function setNearTraveler(traveler){
 nearTraveler=traveler||null;
 const btn=el('nearTravelerBtn');if(!btn)return;
 btn.hidden=!nearTraveler||worldMode!=='land';
 if(nearTraveler)btn.textContent=`🐰 ${nearTraveler.name}님에게 인사`;
}
/* ── 3D 이름표 ──────────────────────────────────────────────────────────
   누가 누구인지 보이도록 아바타 위에 이름과 색을 붙입니다(최대 10자, 넘으면 줄임표).
   위치는 매 프레임 engine.project로 계산하고, 값은 목록과 같은 avatarColor를 씁니다. */
function syncVisitorLabels(){
 if(!labelLayer)return;
 const wanted=new Set(travelers.map(t=>t.uid));
 for(const [uid,node] of labelNodes)if(!wanted.has(uid)){node.remove();labelNodes.delete(uid)}
 for(const traveler of travelers){
  let node=labelNodes.get(traveler.uid);
  if(!node){
   node=document.createElement('div');
   node.className='visitor-label';
   node.append(document.createElement('span'),document.createElement('span'));
   labelLayer.append(node);
   labelNodes.set(traveler.uid,node);
  }
  node.style.setProperty('--vc',avatarColor(traveler.uid).hex);
  node.children[0].className='visitor-label-dot';
  node.children[1].textContent=shortName(traveler.name,MAX_SHOW_NAME);
 }
}
/* ── 별 여행 화면(우주)의 별 이름표 (2026-12-28) ──────────────────────────
   별 목록이 아니라 원래 우주 화면 그대로 별을 보여 주고, 별 옆에 이름을 적어요.
   아직 안 연 별은 🔒 를 붙여 흐리게 보여 줍니다. */
function syncOrbitLabels(){
 if(!labelLayer)return;
 WORLDS.forEach((w,i)=>{const key=String(i);let node=orbitLabelNodes.get(key);
  if(!node){node=document.createElement('div');node.className='visitor-label star-label';labelLayer.append(node);orbitLabelNodes.set(key,node)}
  const open=OPEN_WORLD_IDS.includes(w.id);node.textContent=(open?'':'🚧 ')+w.name+(open?'':' · 준비 중');node.classList.toggle('locked',!open);
 });
}
function placeOrbitLabels(){
 if(!engine||!labelLayer)return;
 if(!orbitLabelNodes.size)syncOrbitLabels();
 const ratioX=(engine.canvas?.clientWidth||1)/(engine.w||1),ratioY=(engine.canvas?.clientHeight||1)/(engine.h||1);
 const planets=engine.planets||[];let shown=0;
 for(const node of orbitLabelNodes.values())node.style.display='none';
 for(const p of planets){
  const node=orbitLabelNodes.get(String(p.planet));if(!node)continue;
  const point=engine.project(p.pos);if(!point||point.w<=.6)continue;
  const foot=engine.project([p.pos[0],p.pos[1]-(p.size?.[0]||2.4),p.pos[2]]);
  const yOff=foot?Math.max(18,Math.abs(foot.y-point.y)):26;
  node.style.display='flex';
  node.style.transform=`translate(-50%,0) translate(${(point.x*ratioX).toFixed(1)}px,${(point.y*ratioY+yOff*.9).toFixed(1)}px)`;
  shown++;
 }
 labelLayer.hidden=shown===0;
}
function placeVisitorLabels(){
 if(!labelLayer)return;
 if(worldMode==='orbit'&&engine){placeOrbitLabels();return}
 if(worldMode!=='land'||!engine||!labelNodes.size){labelLayer.hidden=true;return}
 labelLayer.hidden=false;
 const anchors=engine.visitorAnchors||[];
 const ratioX=(engine.canvas?.clientWidth||1)/(engine.w||1),ratioY=(engine.canvas?.clientHeight||1)/(engine.h||1);
 const seen=new Set();
 for(const anchor of anchors){
  const node=labelNodes.get(anchor.uid);
  if(!node)continue;
  seen.add(anchor.uid);
  const point=engine.project([anchor.x,anchor.y,anchor.z]);
  if(!point||point.w<=.6){node.style.display='none';continue}
  node.style.display='flex';
  node.style.transform=`translate(-50%,-100%) translate(${(point.x*ratioX).toFixed(1)}px,${(point.y*ratioY).toFixed(1)}px)`;
 }
 for(const [uid,node] of labelNodes)if(!seen.has(uid))node.style.display='none';
}
function placeNpcLabel(){
 if(!npcLabelLayer)return;
 const npc=engine?.planetNpc,fnpcs=engine?.forestNpcs||[],villain=engine?.villain||null;
 if(worldMode!=='land'||!engine||(!npc&&!fnpcs.length&&!villain)){if(npcLabelNode)npcLabelNode.style.display='none';for(const node of forestNpcLabelNodes.values())node.style.display='none';if(villainLabelNode)villainLabelNode.style.display='none';npcLabelLayer.hidden=true;return}
 npcLabelLayer.hidden=false;
 const ratioX=(engine.canvas?.clientWidth||1)/(engine.w||1),ratioY=(engine.canvas?.clientHeight||1)/(engine.h||1);
 if(npc){
  if(!npcLabelNode){npcLabelNode=document.createElement('div');npcLabelNode.className='npc-label';npcLabelLayer.append(npcLabelNode)}
  npcLabelNode.textContent=`${npc.emoji} ${npc.name}`;
  const point=engine.project(npc.anchor);
  if(!point||point.w<=.6){npcLabelNode.style.display='none'}
  else{npcLabelNode.style.display='flex';npcLabelNode.style.transform=`translate(-50%,-100%) translate(${(point.x*ratioX).toFixed(1)}px,${(point.y*ratioY).toFixed(1)}px)`}
 }
 /* 2.5: 😈 휙휙 빌런 이름표 — 멀리서도 한눈에 구분되게 머리 위에 붙입니다. */
 if(villain){
  if(!villainLabelNode){villainLabelNode=document.createElement('div');villainLabelNode.className='npc-label villain-npc-label';npcLabelLayer.append(villainLabelNode)}
  villainLabelNode.textContent=`${villain.emoji} ${villain.name}`;
  const point=engine.project(villain.anchor);
  if(!point||point.w<=.6){villainLabelNode.style.display='none'}
  else{villainLabelNode.style.display='flex';villainLabelNode.style.transform=`translate(-50%,-100%) translate(${(point.x*ratioX).toFixed(1)}px,${(point.y*ratioY).toFixed(1)}px)`}
 }else if(villainLabelNode)villainLabelNode.style.display='none';
 /* 2.2: 숲속 친구 NPC 이름표(🦊 버찌 · 🦉 부엉)도 머리 위에 붙입니다. */
 for(const n of fnpcs){
  let node=forestNpcLabelNodes.get(n.id);
  if(!node){node=document.createElement('div');node.className='npc-label forest-npc-label';npcLabelLayer.append(node);forestNpcLabelNodes.set(n.id,node)}
  node.textContent=`${n.emoji} ${n.name}`;
  const point=engine.project(n.anchor);
  if(!point||point.w<=.6){node.style.display='none';continue}
  node.style.display='flex';
  node.style.transform=`translate(-50%,-100%) translate(${(point.x*ratioX).toFixed(1)}px,${(point.y*ratioY).toFixed(1)}px)`;
 }
}
function visitorLabelTick(ts){
 requestAnimationFrame(visitorLabelTick);
 if(ts-(visitorLabelTick.last||0)<70)return;
 visitorLabelTick.last=ts;
 placeVisitorLabels();
 placeNpcLabel();
 placeVisitorMenu();
 placeBubbles();
}
requestAnimationFrame(visitorLabelTick);
/* ── 토끼 머리 위 말풍선(2026-12-25) ──────────────────────────────────────
   인사·대화가 패널이 아니라 별 위에서 이루어지도록, 말은 그 토끼 머리 위에
   말풍선으로 띄웁니다. key는 여행자 uid, 내 토끼는 'me'. 시간이 지나면 스스로 사라집니다. */
function showBubble(key,text,{kind='chat',ms=3600}={}){
 const id=String(key||''),value=String(text||'').trim();
 if(!id||!value||!bubbleLayer)return;
 let b=bubbles.get(id);
 if(!b){
  const node=document.createElement('div');node.className='bubble';
  const span=document.createElement('span');span.className='bubble-text';
  node.append(span);bubbleLayer.append(node);
  b={node,span};bubbles.set(id,b);
 }
 b.span.textContent=value;
 /* 대화 내용은 사용자가 쓴 글이므로 화면 번역에서 건너뜁니다. */
 if(kind==='chat'||kind==='mine')b.span.setAttribute('data-i18n-skip','');
 else b.span.removeAttribute('data-i18n-skip');
 b.node.dataset.kind=kind;
 b.until=Date.now()+ms;
 b.node.classList.remove('show','pop');
 b.node.classList.add('show');
 void b.node.offsetWidth;
 b.node.classList.add('pop');
}
function clearBubbles(){for(const [,b] of bubbles)b.node.remove();bubbles.clear()}
function bubbleAnchor(key){
 if(!engine||worldMode!=='land')return null;
 if(key==='me'){const a=engine.avatar;return [a.x,engine.ground(a.x,a.z)+2.26,a.z]}
 /* 2.2: 숲속 친구 NPC 머리 위 인사 말풍선 */
 if(typeof key==='string'&&key.startsWith('forestnpc:')){const id=key.slice(10),n=(engine.forestNpcs||[]).find(v=>v.id===id);return n?[n.x,(n.anchor?n.anchor[1]:n.y+1.9)+.62,n.z]:null}
 /* 2.5: 😈 휙휙 빌런 머리 위 말풍선 */
 if(key==='villain'){const v=engine.villain;return v?[v.x,(v.anchor?v.anchor[1]:v.y+1.72)+.34,v.z]:null}
 const anchor=(engine.visitorAnchors||[]).find(a=>a.uid===key);
 return anchor?[anchor.x,anchor.y+.58,anchor.z]:null;
}
function placeBubbles(){
 const now=Date.now();
 for(const [key,b] of bubbles){
  if(now>=b.until){b.node.remove();bubbles.delete(key);continue}
  const pos=bubbleAnchor(key);
  if(!pos){b.node.classList.remove('show');continue}
  const point=engine.project(pos);
  if(!point||point.w<=.6){b.node.classList.remove('show');continue}
  const cw=engine.canvas?.clientWidth||window.innerWidth,ch=engine.canvas?.clientHeight||window.innerHeight;
  const ratioX=cw/(engine.w||1),ratioY=ch/(engine.h||1);
  const bw=b.node.offsetWidth||120;
  const x=Math.max(bw/2+4,Math.min(cw-bw/2-4,point.x*ratioX)),y=Math.max(38,point.y*ratioY);
  if(y>ch){b.node.classList.remove('show');continue}
  b.node.classList.add('show');
  b.node.style.transform=`translate(-50%,-100%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
 }
}
/* ── 토끼를 누르면 뜨는 작은 인사·대화 아이콘(2026-12-25) ──────────────────
   별 위의 다른 여행자 토끼를 누르면 그 자리 위에 두 버튼이 뜨고,
   👋 인사하기를 누르면 토끼가 손을 흔들며 머리 위 말풍선으로 인사를 전하고,
   💬 대화를 누르면 화면 맨 아래 얇은 대화 바가 열립니다. 큰 패널은 열리지 않습니다. */
function closeVisitorMenu(){visitorMenuUid=null;const box=el('visitorMenu');if(box)box.hidden=true}
function handleVisitorTap(uid){
 if(!uid||worldMode!=='land'){closeVisitorMenu();return}
 if(!travelers.some(t=>t.uid===uid)){closeVisitorMenu();return}
 visitorMenuUid=uid;
 const box=el('visitorMenu');
 if(!box)return;
 box.hidden=false;
 placeVisitorMenu();
}
function placeVisitorMenu(){
 const box=el('visitorMenu');
 if(!box)return;
 if(!visitorMenuUid||worldMode!=='land'||!engine){box.hidden=true;return}
 const anchor=(engine.visitorAnchors||[]).find(a=>a.uid===visitorMenuUid);
 if(!anchor){box.hidden=true;return}
 const point=engine.project([anchor.x,anchor.y+.15,anchor.z]);
 if(!point||point.w<=.6){box.hidden=true;return}
 const ratioX=(engine.canvas?.clientWidth||1)/(engine.w||1),ratioY=(engine.canvas?.clientHeight||1)/(engine.h||1);
 box.style.transform=`translate(-50%,-100%) translate(${(point.x*ratioX).toFixed(1)}px,${(point.y*ratioY).toFixed(1)}px)`;
}
/* ── 한 번에 보내는 인사(2026-12-25) ────────────────────────────────────
   누른 토끼와 내 토끼가 손을 흔들고, 누른 토끼 머리 위에 짧은 인사 말풍선을 띄우며
   실제로 인사를 보냅니다. 차례로 '👋 안녕하세요!' → '🌿 같이 걸어요' … */
const greetCounts=new Map();
function greetEffects(uid,text){
 try{engine?.waveVisitor?.(uid,2800);engine?.waveOwn?.(2400)}catch(e){console.warn('[greet] 손 흔들기 실패',e)}
 showBubble(uid,text,{kind:'greet',ms:3200});
}
function greetVisitor(uid){
 const target=travelers.find(t=>t.uid===uid);
 if(!target)return;
 closeVisitorMenu();
 const text=nextGreetingChoice(greetCounts.get(uid)||0);
 greetCounts.set(uid,(greetCounts.get(uid)||0)+1);
 greetEffects(uid,text);
 sendGreeting(uid,{planet:engine?.world?.id,fromName:currentUserName(),text}).then(()=>{
  addFriend(uid);refreshTravelerViews();
  notify(`👋 ${shortName(target.name,MAX_SHOW_NAME)}님에게 인사를 보냈어요`);
 }).catch(err=>{
  console.warn('[greet] 인사를 보내지 못했어요',err?.code||err);
  notify(err?.code==='permission-denied'?'인사함이 아직 열리지 않았어요. 관리자 설정이 필요합니다.':`인사를 보내지 못했어요: ${err?.message||err}`);
 });
}
function sendGreet(traveler,text){
 if(!traveler||!traveler.uid)return Promise.resolve();
 greetEffects(traveler.uid,text);
 return sendGreeting(traveler.uid,{planet:engine?.world?.id,fromName:currentUserName(),text}).then(saved=>{addFriend(traveler.uid);refreshTravelerViews();return saved});
}
if(el('visitorMenu')){
 el('visitorMenu').addEventListener('click',event=>{
  const btn=event.target.closest('[data-act]');
  if(!btn)return;
  const uid=visitorMenuUid;
  closeVisitorMenu();
  if(!uid)return;
  if(btn.dataset.act==='greet')greetVisitor(uid);
  else if(btn.dataset.act==='chat')openChatDock(uid);
 });
}
function onTravelerDocs(docs,err,selfUpdatedAt){
 if(err){
  shareDenied=true;travelers=[];engine?.setVisitors([]);
  console.warn('[travelers] 여행자 목록을 받지 못했어요',err?.code||err);
  refreshTravelerViews();
  return;
 }
 if(selfUpdatedAt)travelerClock.note(selfUpdatedAt,Date.now());
 shareDenied=false;
 const next=travelersFromDocs(docs,{selfUid:getSession().user?.uid,planet:engine?.world?.id,now:travelerClock.now()});
 const arrived=next.filter(t=>!travelerKnown.has(t.uid));
 const firstLoad=travelerKnown.size===0;
 next.forEach(t=>travelerKnown.add(t.uid));
 travelers=next;
 engine?.setVisitors(next.map(t=>({uid:t.uid,name:shortName(t.name,MAX_SHOW_NAME),color:avatarColor(t.uid).num,x:t.x,z:t.z,equipped:t.equipped,equippedPet:t.equippedPet})));
 syncVisitorLabels();
 applyMyColor();
 if(!firstLoad&&arrived.length&&panelKind!=='friends')notify(`🌙 ${arrived[0].name}님이 이 별에 도착했어요`);
 /* 이 별에 막 도착한 사람에게서 최근 받은 인사가 있으면 그 토끼 머리 위에 말풍선으로 띄웁니다. */
 if(arrived.length&&received.length){
  for(const g of received){
   if(greetingBubbled.has(g.fromUid)||!arrived.some(t=>t.uid===g.fromUid))continue;
   if(g.ageMs!=null&&g.ageMs>5*60*1000)continue;
   greetingBubbled.add(g.fromUid);
   try{engine?.waveVisitor?.(g.fromUid,2600)}catch(e){}
   showBubble(g.fromUid,`💌 ${g.text}`,{kind:'greet',ms:4500});
  }
 }
 refreshTravelerViews();
 syncChatPreviews();
}
let travelerStart=null;
/* 접속이 실패했을 때, 이유를 화면에 짧게 보여 줍니다(조용히 묻히지 않게). */
function shareErrorMessage(err){
 const code=String(err?.code||err?.message||'');
 if(code.includes('permission-denied'))return '여행자 접속 저장이 거부됐어요. 관리자가 보안 규칙을 확인해야 해요.';
 if(code.includes('unavailable')||code.includes('offline')||code.includes('network'))return '인터넷 연결이 잠시 끊겨 여행자 목록을 받지 못했어요.';
 if(code.includes('auth'))return '기록 연결이 끊겼어요. 잠시 뒤 다시 착륙해 보세요.';
 return '여행자 연결에 실패했어요. 잠시 뒤 다시 착륙해 보세요.';
}
function startTravelers(force=false){
 /* 착륙·화면 복귀가 겹쳐도 접속 구독이 두 개 생기지 않게 한 번만 시작합니다. */
 if(travelerStart)return travelerStart;
 travelerStart=(async()=>{
 if(worldMode!=='land'){share=false;refreshTravelerViews();return false}
 if(!force&&!sharePrefOn()){share=false;refreshTravelerViews();return false}
 let s=getSession();
 /* 로그인하지 않은 방문자도 아무것도 누르지 않고 보이게: 착륙할 때 익명 세션을 만들어 붙입니다.
    (익명 계정은 회원 문서가 없어 미션 인증은 되지 않습니다.) */
 if(!s.user){
  const guest=await ensureGuestSession().catch(()=>null);
  if(!guest){share=false;shareDenied=true;shareError='로그인 연결을 만들지 못했어요.';refreshTravelerViews();return false}
  s=getSession();
 }
 const planet=engine?.world?.id;
 if(!planet){share=false;refreshTravelerViews();return false}
 try{
  resetTravelerList();
  await enterSharedPlanet(planet,onTravelerDocs,{publishStats,intro:readIntro(s.user?.uid||''),equipped:bag.equipped||{},equippedPet:bag.equippedPet||''});
  share=true;shareDenied=false;shareError='';
 }catch(e){
  share=false;shareDenied=true;shareError=shareErrorMessage(e);
  console.warn('[travelers] 여행자 만나기를 시작하지 못했어요',e?.code||e);
  if(!startTravelers.warned){startTravelers.warned=true;notify(shareError)}
 }
 refreshTravelerViews();
 return share;
 })();
 return travelerStart.finally(()=>{travelerStart=null});
}
async function stopTravelers(){
 share=false;
 endChat();
 stopAllChatPreviews();
 resetTravelerList();
 try{await exitSharedPlanet()}catch(e){console.warn('[travelers] 접속 정리 실패',e?.code||e)}
 refreshTravelerViews();
}
function startGreetings(){
 const s=getSession();if(!s.user)return;
 watchGreetings(docs=>{
  const list=greetingsFromDocs(docs,{now:travelerClock.now()});
  const fresh=list.filter(g=>!greetingSeen.has(g.fromUid));
  const first=!greetingPrimed;
  list.forEach(g=>greetingSeen.add(g.fromUid));
  greetingPrimed=true;received=list;
  /* 이 별에 있는 사람이 보낸 인사는 그 토끼 머리 위 말풍선으로 띄우고, 토끼가 손을 흔들어 답합니다. */
  const showOnBunny=g=>{
   if(!travelers.some(t=>t.uid===g.fromUid))return false;
   greetingBubbled.add(g.fromUid);
   try{engine?.waveVisitor?.(g.fromUid,2600)}catch(e){}
   showBubble(g.fromUid,`💌 ${g.text}`,{kind:'greet',ms:4500});
   return true;
  };
  if(!first&&fresh.length){
   document.querySelector('#side [data-panel="friends"]')?.classList.add('has-new');
   fresh.forEach(g=>showOnBunny(g));
   if(panelKind!=='friends')notify(`💌 ${fresh[0].fromName}님이 인사를 남겼어요`);
  }else if(first){
   /* 별에 막 착륙했을 때: 최근 5분 안에 받은 인사라면 그 토끼 머리 위에 보여 줍니다. */
   list.filter(g=>g.ageMs==null||g.ageMs<5*60*1000).forEach(g=>showOnBunny(g));
  }
  refreshTravelerViews();
 },()=>{});
}
let travelerTickCount=0;
function travelersTick(){
 if(worldMode!=='land')return;
 const near=nearestTraveler(travelers,engine?.avatar||{x:0,z:0});
 setNearTraveler(near?.traveler||null);
 /* 목록의 ‘몇 초 전’ 표시는 12초에 한 번만 다시 그립니다. */
 if(travelerPanel&&++travelerTickCount%3===0)travelerPanel.update({travelers,received,now:travelerClock.now()});
}
/* ── 함께 머무는 별: ☰ 메뉴에서 필요할 때만 여는 화면들(2026-12-25) ────────
   큰 패널에서 인사·대화를 하지 않고, 여행자 목록·내 소개·공개 설정·알림 소리·
   자신 숨기기·로그인은 각각 따로 연 화면에서 다룹니다. */
async function toggleShare(next){
 let session=getSession();
 if(!session.user){const g=await ensureGuestSession().catch(()=>null);if(!g){notify('지금은 기록을 준비하지 못했어요. 잠시 뒤 다시 시도해 주세요.');return}session=getSession()}
 if(next){
  setSharePref(true);
  if(worldMode!=='land'){notify('먼저 한 별에 착륙해 주세요.');refreshTravelerViews();return}
  if(await startTravelers(true))notify('이 별의 여행자에게 다시 보여요.');
 }else{
  setSharePref(false);
  await stopTravelers();
  notify('이 별에서는 보이지 않아요. 착륙할 때마다 숨김으로 시작해요.');
 }
 refreshTravelerViews();
}
async function togglePublishStats(next){
 publishStats=!!next;
 setStatsPref(publishStats);
 try{await updateSharedProfile({publishStats})}catch(e){console.warn('[travelers] 공개 설정 저장 실패',e?.code||e)}
 refreshTravelerViews();
 notify(publishStats?'실천 횟수와 추정 CO₂도 함께 보여요.':'실천 기록은 공개하지 않아요.');
}
function openAccountOrLogin(){
 const s=getSession();
 if(s.user){renderAccount();return}
 /* 1.0.4: 로그인 화면 대신 익명 세션을 준비하고 바로 내 정보를 엽니다. */
 ensureGuestSession().then(()=>getSession().user?renderAccount():notify('기록을 준비하지 못했어요. 잠시 뒤 다시 시도해 주세요.')).catch(e=>notify('기록을 준비하지 못했어요. 잠시 뒤 다시 시도해 주세요.'));
}
function renderFriends(){
 const landed=worldMode==='land',s=getSession();
 closeVisitorMenu();
 showPanel('friends','여행자 목록',landed?`${engine.world.name} · 지금 이 별에 있는 사람`:'한 별에 착륙하면 만날 수 있어요');
 travelerPanel=mountTravelerPanel(el('panelBody'),{
  state:{loggedIn:!!s.user,userName:currentUserName(),myUid:s.user?.uid||'',sharing:share,publishStats,soundOn,intro:s.user?readIntro(s.user.uid):'',travelers,received,unread:unreadByPeer(),friends:readFriends(),planetReady:landed,denied:shareDenied,error:shareError,now:travelerClock.now()},
  /* 인사·대화를 누르면 패널을 닫고 별 위로 돌아가 토끼 머리 위 말풍선·아래 대화 바로 이어집니다. */
  onGreet:(traveler,text)=>sendGreet(traveler,text),
  onOpenChat:peer=>openChatDock(peer.uid),
 });
 /* 패널을 열 때 한 번은 바로 조회합니다. 실시간 구독이 잠시 끊겼거나 오래됐어도 최신 목록을 봅니다. */
 if(landed&&share)readSharedPlanet(engine?.world?.id).then(r=>{if(r)onTravelerDocs(r.docs,null,r.selfUpdatedAt)}).catch(e=>console.warn('[travelers] 목록 새로고침 실패',e?.code||e));
 document.querySelector('#side [data-panel="friends"]')?.classList.remove('has-new');
}
function renderIntroScreen(){
 const s=getSession();
 showPanel('intro','내 소개','이 별의 여행자에게 한 줄로 보여요');
 const box=el('panelBody');
 if(!s.user){
  box.append(makeParagraph('잠시만요, 기록을 준비하고 있어요…'));
  box.append(makeButton('준비하기',async()=>{await ensureGuestSession().catch(()=>null);if(panelKind==='intro')renderIntroScreen()},{className:'primary'}));
   return;
 }
 const input=document.createElement('input');
 input.className='intro-input';input.type='text';input.maxLength=MAX_INTRO;input.placeholder='예: 오늘은 초록숨별에서 천천히 걷는 중';input.value=readIntro(s.user.uid);
 const count=makeElement('small','intro-count',`${Array.from(input.value).length}/${MAX_INTRO}`);
 const save=makeButton('소개 저장',()=>{
  const text=cleanIntro(input.value);input.value=text;count.textContent=`${Array.from(text).length}/${MAX_INTRO}`;
  writeIntro(s.user.uid,text);
  updateSharedProfile({intro:text}).then(saved=>{if(!saved)notify('소개는 이 기기에 저장했어요. 별에 머물면 함께 보여요.')}).catch(()=>{});
  refreshTravelerViews();
  notify('한 줄 소개를 저장했어요.');
 },{className:'primary wide'});
 input.addEventListener('input',()=>{count.textContent=`${Array.from(input.value).length}/${MAX_INTRO}`});
 input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();save.click()}});
 box.append(makeParagraph('같은 별에 있는 여행자에게 닉네임과 함께 보여요. 비워 두면 소개가 없는 상태로 보여요.'));
 box.append(input,count,save);
}
function renderShareScreen(){
 const s=getSession();
 showPanel('share','공개 설정','실천 기록을 함께 보여 줄지 정해요');
 const box=el('panelBody');
 if(!s.user){
  box.append(makeParagraph('잠시만요, 기록을 준비하고 있어요…'));
  box.append(makeButton('준비하기',async()=>{await ensureGuestSession().catch(()=>null);if(panelKind==='share')renderShareScreen()},{className:'primary'}));
   return;
 }
 box.append(makeParagraph('닉네임과 한 줄 소개는 같은 별의 여행자에게 기본으로 보여요. 실천 횟수와 추정 CO₂는 이 설정을 켰을 때만 함께 보여요.'));
 const label=makeElement('label','opt');
 const cb=document.createElement('input');cb.type='checkbox';cb.checked=!!publishStats;
 cb.addEventListener('change',()=>togglePublishStats(!!cb.checked));
 label.append(cb,makeElement('span','','내 실천 횟수·추정 CO₂도 함께 공개'));
 box.append(label);
 box.append(makeParagraph('이 선택은 이 기기에도 저장되어 다음에 착륙할 때 그대로 적용돼요.','note'));
}
function renderVisibilityScreen(){
 const s=getSession(),landed=worldMode==='land';
 showPanel('visibility','자신 숨기기','이 별의 여행자에게 보일지 정해요');
 const box=el('panelBody');
 box.append(makeParagraph(landed?(share?'지금 이 별의 여행자에게 보이고 있어요.':'지금 이 별에서 숨겨져 있어요.'):'착륙하면 이 별의 여행자에게 자동으로 보여요.'));
 if(!s.user){
  box.append(makeParagraph('잠시만요, 기록을 준비하고 있어요…'));
  box.append(makeButton('준비하기',async()=>{await ensureGuestSession().catch(()=>null);if(panelKind==='visibility')renderVisibilityScreen()},{className:'primary'}));
   return;
 }
 if(landed){
  box.append(makeButton(share?'🙈 이 별에서 숨기기':'👀 다시 보이기',async()=>{await toggleShare(!share);if(panelKind==='visibility')renderVisibilityScreen()},{className:'primary wide'}));
  box.append(makeParagraph('숨기면 이 별의 여행자 목록에서 내 토끼와 이름표가 보이지 않아요. 착륙할 때마다 이 기기에 저장한 선택대로 시작해요.','note'));
 }else{
  box.append(makeParagraph('한 별에 착륙하면 여기서 보이기·숨기기를 바꿀 수 있어요.','note'));
 }
}
function renderSoundScreen(){
 showPanel('sound','알림 소리','새 메시지가 왔을 때 알려 줘요');
 const box=el('panelBody');
 const label=makeElement('label','opt');
 const cb=document.createElement('input');cb.type='checkbox';cb.checked=soundOn!==false;
 cb.addEventListener('change',()=>{
  setSoundPref(!!cb.checked);refreshTravelerViews();
  notify(cb.checked?'새 메시지 알림 소리를 켰어요.':'새 메시지 알림 소리를 껐어요. 배지는 그대로 보여요.');
  if(cb.checked)pingSound();
 });
 label.append(cb,makeElement('span','','새 메시지 알림 소리'));
 box.append(label);
 box.append(makeParagraph('꺼도 새 메시지 배지와 토끼 위 말풍선은 그대로 보여요.','note'));
}
function renderGuide(){showPanel('guide','쉬어 가는 방법','게임 안내');const b=el('panelBody');b.append(makeButton('📚 오늘의 퀴즈 · 팁 — 오늘의 1줄 퀴즈 · 혜택·분리배출 · 내 별',()=>renderEcoHub('quiz'),{className:'primary wide'}));['우주: 마우스 드래그로 둘러보고 휠로 확대·축소해요. 급하게 이동할 필요 없어요.','행성을 클릭하면 가까이 다가간 뒤, 착륙 버튼을 누를 수 있어요.','지상: WASD 또는 방향키로 걸어요. 바닥 클릭으로도 이동할 수 있어요.','별마다 다른 풍경이 있어요. 걸어가면 새로운 지형이 이어져요. Shift 키를 누르면 조금 빨리 걸을 수 있어요.','벤치 근처에서 앉기 버튼을 누르거나 그냥 가만히 있어도 돼요.','미션 40개는 각 행성의 카메라 장소에 있어요. 미션 목록에서 미션을 누르면 카메라가 바로 열리고, 토끼는 그 카메라 장소로 걸어가요. 도착하기 전에도 사진을 찍어 인증할 수 있어요. 미션 화면의 산책하기를 누르면 토끼가 찾아가고, 도착하면 인증 화면이 열려요.','사진 인증을 누르면 앱 안에서 카메라가 켜져요. 처음 한 번은 카메라 허용을 눌러 주세요. 지금 이 자리에서 찍은 사진만 인증에 쓰여요.','사진 인증은 서버 검증을 통과한 경우에만 기록돼요. 확인 전에는 회원 기록을 변경하지 않아요.','반짝이는 수집품을 주워 가방에 모으고, 모은 재료로 내 쉼터를 꾸며보세요.','별놀이 🎮에서는 사진 없이 별 안에서 직접 환경 게임을 할 수 있어요. 게임 기록은 이 기기에만 저장되며 실제 CO₂와 포인트는 바꾸지 않아요.','별에 있는 다른 여행자 토끼를 누르면 그 자리 위에 👋 인사하기·💬 대화 아이콘이 떠요. 인사하기를 누르면 토끼가 손을 흔들고 머리 위 말풍선으로 짧은 인사를 보내요. 대화는 화면 맨 아래 얇은 대화 바에서 이어지고, 말은 토끼 머리 위 말풍선으로도 보여요. 별에 착륙하면 같은 별의 여행자끼리 닉네임·한 줄 소개가 자동으로 서로 보여요.','걸음 적립: 미션 목록의 ‘🚶 걸음 적립’에서 오늘 걸음 수를 직접 넣거나 화면을 켜 둔 동안 센 걸음으로 5,000걸음 +1P·10,000걸음 +2P를 받아요. 앱에서 광고를 보면 2배가 돼요.','아이템은 이 기기에만 저장되는 별도 꾸미기 기록입니다.','새 메시지가 오면 화면 아래 대화 바와 토끼 머리 위 말풍선으로 알려 주고, 대화 바를 열지 않았을 때는 짧은 알림과 소리로도 알려 줘요.','위쪽에 보이는 내 닉네임(로그인하기 전에는 로그인 단추)을 누르면 내 정보 화면이 열려요. 로그아웃도 거기서 할 수 있어요.'].forEach(t=>b.append(makeParagraph('✦ '+t)));const links=makeElement('div','row');[['회사 소개','/company.html'],['개인정보처리방침','/privacy'],['이용약관','/terms'],['계정 및 데이터 삭제','/account-delete']].forEach(([label,href])=>{const a=document.createElement('a');a.className='pill';a.href=href;a.textContent=label;links.append(a)});b.append(makeParagraph('에코퀘스트코리아 유한회사 · 대표 오현지 · 사업자등록번호 773-87-03988','note'));b.append(links);b.append(makeParagraph('언어 / Language','note'),langRow());if(getSession().user)b.append(makeButton(getSession().user.isAnonymous?'👤 내 정보':'👤 내 정보 · 로그아웃',renderAccount,{className:'quiet wide'}));}
/* ── 2.3(2027-01-02 예지몽 초간결 HUD): 상단 별 칩 · 🎁 선물/보상 · ♻️ 분리수거 팡! ───────────
   첫 화면은 뻥 뚫고 귀엽게: 상단은 별 이름 칩 하나 + 🎁·👤 두 버튼, 아래는 흰 알약 바 4개(♻️🏠✅🎁)만.
   보조 기능(가이드·함께·여행자·기록·통행·인증서·걸음)은 별 칩 패널과 내 정보 안에 숨겨 두되 기능은 그대로예요. */
function renderStarPanel(){
 closeVisitorMenu();
 showPanel('stars','별 선택 · 해금 현황','지금은 초록숨별만 열려 있어요');
 const box=el('panelBody');
 box.append(makeParagraph('별을 누르면 그 별로 떠나요. 아직 준비 중인 별은 잠겨 있어요.'));
 const list=makeElement('div','group star-list');
 WORLDS.forEach((w,i)=>{
  const open=OPEN_WORLD_IDS.includes(w.id),here=worldMode==='land'&&engine?.world?.id===w.id;
  const b=document.createElement('button');b.type='button';b.className='item star-pick'+(here?' on':'')+(open?'':' locked');
  const emoji=STAR_EMOJI[w.id]||'🌟';
  b.append(makeElement('strong','',`${emoji} ${w.name}${here?' · 지금 이 별':''}`),makeElement('small','',open?(w.detail||''):WORLD_LOCK_TEXT));
  if(!open)b.disabled=true;
  b.addEventListener('click',()=>{closePanel();if(here){notify(`이미 ${w.name}에 있어요.`);return}engine.setOrbit();engine.approach(i);notify(`🪐 ${w.name}(으)로 출발해요!`)});
  list.append(b);
 });
 box.append(list);
 box.append(makeParagraph('별에서 할 수 있는 것','note'));
 const more=makeElement('div','group star-more');
 more.append(makeButton('🧭 쉬어 가는 방법 · 안내',renderGuide,{className:'item'}));
 more.append(makeButton('🌍 함께 쌓은 것 보기',()=>{closePanel();openRankPage()},{className:'item'}));
 more.append(makeButton('🐰 이 별의 여행자 보기',renderFriends,{className:'item'}));
 more.append(makeButton('✧ 내 별빛 기록',()=>renderRecords('logs'),{className:'item'}));
 more.append(makeButton('📍 통행 기록 (dMRV)',()=>renderTripRecord(),{className:'item'}));
 more.append(makeButton('📜 내 탄소 인증서',()=>renderCarbonCert(),{className:'item'}));
 more.append(makeButton('🚶 걸음 적립',()=>renderSteps(),{className:'item'}));
 box.append(more);
}
function renderGiftPanel(){
 closeVisitorMenu();
 showPanel('giftbox','🎁 출석 · 선물 · 보상','매일 챙기는 작은 선물');
 const box=el('panelBody');
 box.append(makeParagraph('매일 출석하고, 퀴즈·팁·걸음으로 별빛 포인트를 모아요.'));
 const list=makeElement('div','group gift-list');
 list.append(makeButton('📅 출석체크 · 🐾 미니 펫 · 👟 옷장',()=>renderShopPetHub('checkin'),{className:'item'}));
 list.append(makeButton('🧠 오늘의 퀴즈 · 💡 혜택·분리배출',()=>renderEcoHub('quiz'),{className:'item'}));
 list.append(makeButton('📺 광고 보고 포인트 받기 · 내 지갑',renderWallet,{className:'item'}));
 list.append(makeButton('🎁 포인트로 기프티콘 교환',()=>{if(requireSignIn('exchange'))renderGiftShop()},{className:'item'}));
 list.append(makeButton('🛍️ 작은 별상점',renderShop,{className:'item'}));
 list.append(makeButton('🏠 내 집에 놀러 가기',()=>{closePanel();openCozyHouse()},{className:'item'}));
 box.append(list);
}
let ecoMatchCtl=null;
function openEcoMatch(){
 try{closePanel()}catch(e){}
 const host=el('ecoMatch');if(!host)return;
 if(ecoMatchCtl){try{ecoMatchCtl.close()}catch(e){}}
 markDockActive('ecomatch');
 host.hidden=false;document.documentElement.classList.add('eco-match-open');
 ecoMatchCtl=mountEcoMatch(host,{...rewardDeps,bag,storeBag,day:kstDate,notify,onClose:()=>{host.hidden=true;document.documentElement.classList.remove('eco-match-open');ecoMatchCtl=null;markDockActive('');syncEnginePause()}});
 syncEnginePause();
}
function closeEcoMatch(){
 if(ecoMatchCtl){try{ecoMatchCtl.close()}catch(e){}}
 const host=el('ecoMatch');if(host)host.hidden=true;
 ecoMatchCtl=null;document.documentElement.classList.remove('eco-match-open');markDockActive('');syncEnginePause();
}
/* 잔잔한 배경 음악 — 파일 없이 WebAudio로 바로 켜니다. 우주에서는 별빛처럼 느리고 넓게, 별에 내리면 숲과 계절의 음을 냅니다. */
let musicTimer=null,musicPad=[];
function musicStop(){if(musicTimer){clearInterval(musicTimer);musicTimer=null}if(audio){const c=audio;audio=null;try{c.gainNode.gain.linearRampToValueAtTime(0,c.currentTime+.2)}catch(e){}setTimeout(()=>{try{c.close()}catch(e){}},320)}el('musicBtn').textContent='♫ 음악 켜기'}
function musicStart(){
 const Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx){notify('이 브라우저는 음악 재생을 지원하지 않아요');return}
 const ctx=new Ctx();try{ctx.resume()}catch(e){}
 const master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination);master.gain.linearRampToValueAtTime(.55,ctx.currentTime+2.2);
 const delay=ctx.createDelay(1.6);delay.delayTime.value=.44;const fb=ctx.createGain();fb.gain.value=.34;const wet=ctx.createGain();wet.gain.value=.34;delay.connect(fb);fb.connect(delay);delay.connect(wet);wet.connect(master);
 const tone=(hz,when,vol,type,dur)=>{const o=ctx.createOscillator(),g=ctx.createGain();o.type=type||'sine';o.frequency.value=hz;g.gain.setValueAtTime(0,when);g.gain.linearRampToValueAtTime(vol,when+.1);g.gain.exponentialRampToValueAtTime(.0008,when+dur);o.connect(g);g.connect(master);g.connect(delay);o.start(when);o.stop(when+dur+.1)};
 const landed=engine?.mode==='land',wid=engine?.world?.id||'';
 const roots={ocean:220,wind:246.94,home:293.66,food:261.63,sharing:293.66,quiet:196};
 const scales={forest:[0,2,4,7,9,12,14],ocean:[0,3,5,7,10,12,15],wind:[0,2,5,7,9,12,14],home:[0,4,7,9,12,16,19],food:[0,2,4,7,9,12,14],sharing:[0,2,5,7,9,12,17],quiet:[0,3,7,10,12,15,19]};
 const root=landed?(roots[wid]||261.63):130.81;
 const scale=landed?(scales[wid]||scales.forest):[0,2,7,9,12,14,19,21];
 /* 바탕 화음: 별빛처럼 가만히 깔리는 5도·옥타브 */
 for(const [semi,v] of [[0,.045],[7,.03],[12,.022]]){const o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.value=root*Math.pow(2,semi/12);g.gain.value=v;o.connect(g);g.connect(master);o.start();musicPad.push(o)}
 let n=0;const walk=[0,1,2,4,3,2,1,3,5,4,2,3,4,2,1,0];
 const beat=()=>{const t=ctx.currentTime+.06,idx=walk[n%walk.length],hz=root*Math.pow(2,scale[Math.min(idx,scale.length-1)]/12)*2;
  tone(hz,t,.085,'triangle',landed?1.5:2.3);tone(hz*2,t,.018,'sine',1.0);
  tone(hz*1.5,t+.02,.028,'sine',landed?1.2:2.0);
  if(n%4===0)tone(root,t,.11,'sine',landed?2.8:4.2);
  if(n%8===2||n%8===6)tone(hz*3,t+.16,.022,'sine',.9);
  n++};
 beat();musicTimer=setInterval(beat,landed?640:1050);
 audio=ctx;audio.gainNode=master;el('musicBtn').textContent='♫ 음악 끄기';
}
function musicToggle(){if(audio){musicStop();return}musicStart()}
async function decodeImage(file){if(window.createImageBitmap){try{return await createImageBitmap(file)}catch(e){}}return await new Promise((res,rej)=>{const url=URL.createObjectURL(file),img=new Image();img.onload=()=>{URL.revokeObjectURL(url);res(img)};img.onerror=()=>{URL.revokeObjectURL(url);rej(Error('사진을 읽지 못했어요. 다시 찍어 주세요'))};img.src=url})}
async function preparePhoto(file){if(!file)return null;if(!file.type.startsWith('image/'))throw Error('사진 파일만 사용할 수 있어요');if(file.size>12e6)throw Error('12MB 이하의 사진을 선택해 주세요');const src=await decodeImage(file),sw=src.width||src.naturalWidth,sh=src.height||src.naturalHeight,max=800,scale=Math.min(1,max/Math.max(sw,sh));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(sw*scale));canvas.height=Math.max(1,Math.round(sh*scale));canvas.getContext('2d').drawImage(src,0,0,canvas.width,canvas.height);src.close?.();return canvas.toDataURL('image/jpeg',.77).split(',')[1]}
/* 화면 자동 점검용 통로: 서버 검증을 대신하지 않고, 점검에서만 응답을 흉내 낼 때 씁니다. */
const testHook=()=>(typeof window!=='undefined'&&window.__pposongTest)||{};
/* 도감 카드에 넣을 작은 사진(긴 변 200px) */
async function prepareThumb(file){try{const src=await decodeImage(file),sw=src.width||src.naturalWidth,sh=src.height||src.naturalHeight,scale=Math.min(1,200/Math.max(sw,sh)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(sw*scale));c.height=Math.max(1,Math.round(sh*scale));c.getContext('2d').drawImage(src,0,0,c.width,c.height);src.close?.();return c.toDataURL('image/jpeg',.55).split(',')[1]}catch(e){console.warn('[thumb] 도감 사진을 만들지 못했어요',e);return null}}
function faerieCard(faerie,{count=0,isNew=false,line=true}={}){const card=makeElement('div','faerie-card');card.style.setProperty('--fc',faerie.color);const info=makeElement('div','faerie-info');info.append(makeElement('strong','',`${faerie.name} ${'★'.repeat(faerie.rarity)}`));info.append(makeElement('small','',isNew?'새로 만난 요정이에요!':`이 요정과 ${count}번째 만남이에요`));if(line)info.append(makeElement('small','faerie-line',faerie.line));card.append(makeElement('div','faerie-sym',faerie.symbol),info);return card}
function faerieHint(faerie){const card=makeElement('div','faerie-card');card.style.setProperty('--fc',faerie.color);const info=makeElement('div','faerie-info');info.append(makeElement('strong','',`${faerie.name} ${'★'.repeat(faerie.rarity)}`));info.append(makeElement('small','',`이 장소에 살아요. ${faerie.line}`));card.append(makeElement('div','faerie-sym',faerie.symbol),info);return card}
/* 포획 연출: 요정이 화면 위에서 빛나며 도감 카드로 날아들어요. 1.5초, 조작을 막지 않습니다. */
function showCatchFX(faerie,target){
 const layer=el('catchFX');if(!layer||!faerie)return;
 const r=target?.getBoundingClientRect();
 const cx=r?r.left+r.width/2:window.innerWidth/2,cy=r?r.top+r.height/2:window.innerHeight*.34;
 const node=makeElement('div','catch-fly',faerie.symbol);
 node.style.setProperty('--fc',faerie.color);
 node.style.setProperty('--tx',Math.round(cx-window.innerWidth/2)+'px');
 node.style.setProperty('--ty',Math.round(cy-window.innerHeight*.34)+'px');
 layer.replaceChildren(node);layer.classList.add('show');
 clearTimeout(showCatchFX.timer);
 showCatchFX.timer=setTimeout(()=>{layer.classList.remove('show');layer.replaceChildren()},1750);
 if(target){target.classList.add('caught-pop');setTimeout(()=>target.classList.remove('caught-pop'),1700)}
}
async function verifyPhoto(file){
 if(!file||!activeMission)return;
 const mid=activeMission.id,mission=activeMission;
 showPanel('verifying','사진을 살펴보고 있어요','조용한 인증 시간');
 const box=el('panelBody');
 box.append(makeParagraph('사진에 실천 내용이 보이는지 AI가 확인하는 중이에요.'));
 try{
  const imageBase64=await preparePhoto(file);
  const thumb=await prepareThumb(file);
  const response=testHook().verifyOverride?await testHook().verifyOverride(mid,imageBase64):await submitVerifiedMission(mid,imageBase64);
  // AI 판독 한 줄이 없으면 '판독하기 어려워요'로 두고, CO₂는 기존 계산식 기본값을 씁니다.
  const action=cleanAction(response?.action);
  const co2=Number(response?.estimatedCo2)||Number(mission.estimatedCo2)||0;
  const caught=recordCatch(bag,{missionId:mid,date:kstDate(),action,co2,thumb});
  const gift=awardVerified(bag,mid);
  /* 1.3.0(2027-01-01): 미션 사진 인증 → 별방울 +1 + 요정별 감성 대사(첫 만남·세 번째 만남 포함) · 단계가 오르면 별빛 요정 대사. */
  {const dayStr=kstDate();const res=starSync(addMissionDrop(ensureStar(bag.star)),dayStr);noteFaeryEvent(bag,'mission',{faeryId:caught.faerie?.id||'',isNew:caught.isNew,count:caught.count},dayStr);if(res.stageUp)noteFaeryEvent(bag,'stage:up',null,dayStr)}
  storeBag();
  engine?.cheerFaerie?.(mid);
  document.querySelector('#side [data-panel="records"]')?.classList.add('has-new');
  box.replaceChildren(makeParagraph('🌿 오늘의 실천이 차곡차곡 기록됐어요.'));
  el('panelTitle').textContent=caught.faerie?'✦ 요정을 만났어요':'기록을 마쳤어요';
  let card=null;
  if(caught.faerie){card=faerieCard(caught.faerie,{count:caught.count,isNew:caught.isNew});box.append(card)}
  box.append(makeParagraph(action?`AI 판독 · “${action}”`:'AI 판독 · 판독하기 어려워요. 기록은 기본 계산식으로 저장했어요.','note'));
  box.append(makeParagraph(`예상 CO₂ 회피량 약 ${co2.toFixed(2)}kg · 별 지도에 이 자리가 켜졌어요`));
  /* 1.0.4: 미션 기본 포인트 팡팡 피드백 + 바로 광고 보고 2배 버튼 (1.1.0: 기본 2P · 2배 +2P) */
  const baseP=Number(response?.point)||AD_REWARD.missionBasePoints;
  box.append(makeParagraph(`✨ +${baseP}P 적립 · 추정 ${co2.toFixed(2)}kg CO₂ 감축`,'reward-line'));
  /* 2027-01-02(1.6.1): 친구 초대 보상은 내 포인트(P) 하나로 +500P — Google/Apple 로그인 · 초대한 사람 평생 최대 5명 */
  const inviteBonus=Number(response?.inviteBonus)||0;
  if(inviteBonus>0)box.append(makeParagraph(`💌 친구 초대 보너스 +${inviteBonus}P! 초대한 친구에게도 +${inviteBonus}P를 드렸어요.`,'reward-line'));
  popReward(`+${baseP}P! 🌿`, `약 ${co2.toFixed(2)}kg CO₂ 절감 (추정)`);
  mountMissionDouble(box,{makeElement,makeButton,notify,getSession,fetchProfile,ensureGuestSession,login},{missionId:mid,co2Kg:co2,basePoints:baseP});
  markTodayDone(mid);refreshTodayBanner();
  {const u=getSession().user;if(u)refreshRewardStatus(u,{fetchProfile})}
  if(gift)box.append(makeParagraph(`${gift.emoji} 새 꾸미기 아이템: ${gift.name} (기기 내 가방에 저장)`));
  box.append(makeButton('✧ 내 별자리 보기',()=>renderRecords('stars'),{className:'quiet'}));
  box.append(makeButton('산책 계속하기',closePanel,{className:'primary'}));
  showCatchFX(caught.faerie,card);
  globalCo2At=0;stats();
  notify(caught.faerie?`${caught.faerie.symbol} ${caught.faerie.name}을(를) 만났어요!`:'초록지구별에 작은 빛이 더해졌어요.');
 }catch(err){
  box.replaceChildren(makeParagraph('인증을 마무리하지 못했어요. '+err.message));
  const needLogin=/로그인|세션|기록을 준비/.test(String(err?.message||''));
  if(needLogin)box.append(makeButton('🔄 다시 준비하기',async()=>{await ensureGuestSession().catch(()=>null);selectMission(MISSIONS.find(m=>m.id===mid))},{className:'primary'}));
  box.append(makeButton('다시 미션 보기',()=>selectMission(MISSIONS.find(m=>m.id===mid)),{className:needLogin?'item':'primary'}));
  notify('인증 결과를 확인해 주세요.');
 }
}
el('photo').addEventListener('change',e=>{const file=e.target.files?.[0];e.target.value='';verifyPhoto(file)});
/* 앱(번들)에서는 사이트 안쪽 주소(/privacy·/terms 등)를 앱 안에서 열지 않고 브라우저 탭으로 엽니다. */
document.addEventListener('click',ev=>{const a=ev.target&&ev.target.closest?ev.target.closest('a[href]'):null;if(!a)return;const href=a.getAttribute('href')||'';if(isAppShell()&&href.startsWith('/')&&!href.startsWith('//')){ev.preventDefault();openSitePath(href)}});
/* ── 랜덤 별 자동 착륙(1.0.4 · 2026-12-27) ────────────────────────────────
   들어가면 별을 고르지 않아도 바로 랜덤 별 하나에 '슈류륙' 착륙해요.
   다른 별로 가고 싶을 때는 그대로 🪐 우주로 버튼을 쓰면 돼요. */
let autoLanding=false;
function beginLanding(i){
 if(autoLanding)return;
 const idx=Number.isFinite(i)?i:(engine&&Number.isFinite(engine.selected)?engine.selected:0);
 const world=WORLDS[idx];
 if(world&&!OPEN_WORLD_IDS.includes(world.id)){notify(`🚧 ${world.name}은 준비 중이에요 · 곧 열려요`);return}
 autoLanding=true;el('landBtn').disabled=true;
 try{const s=el('landingFX')?.querySelector('small');if(s)s.textContent=`슈류륙! ${world?world.name+'에 ':''}착륙하고 있어요…`}catch(e){}
 el('landingFX').classList.add('show');
 setTimeout(()=>{
  engine.land(idx);closePanel();el('landingFX').classList.remove('show');el('landBtn').disabled=false;autoLanding=false;
  notify(world?`🚀 슈류륙! ${world.name}에 착륙했어요.`:'도착했어요. 천천히 둘러봐요.');
  syncAutoWalkSpeed();renderAutoWalkUI();
 },680);
}
function autoLandRandom(){
 if(autoLanding)return;
 /* 2026-12-28 — 지금은 연 별(초록숨별) 하나에만 착륙해요. */
 const open=OPEN_WORLD_IDS.map(id=>WORLDS.findIndex(w=>w.id===id)).filter(i=>i>=0);if(!open.length)return;
 const i=open[0];try{localStorage.setItem('pposong.lastWorld',String(i))}catch(e){}
 engine.setOrbit();engine.approach(i);
 notify(`🪐 ${WORLDS[i].name}(으)로 슈류륙 착륙해요!`);
 setTimeout(()=>{if(engine.mode==='approach'&&engine.selected===i)beginLanding(i)},700);
}
el('start').onclick=()=>{el('welcome').hidden=true;el('game').focus();autoLandRandom()};el('landBtn').onclick=()=>beginLanding();el('backOrbit').onclick=()=>engine.setOrbit();el('orbitBtn').onclick=()=>{engine.setOrbit();closePanel()};el('sitBtn').onclick=()=>{engine.sit();el('sitBtn').textContent=engine.avatar.sit?'🌱 일어나기':'🪑 앉기'};el('nearBtn').onclick=openStation;
/* 요소가 잠시 없더라도(화면 판본 차이) 여기서 멈춰 다른 메뉴까지 막히지 않게 합니다. */
if(el('nearTravelerBtn'))el('nearTravelerBtn').onclick=()=>{if(nearTraveler)greetVisitor(nearTraveler.uid)};
el('musicBtn').onclick=musicToggle;el('panelClose').onclick=closePanel;
/* 2.4 사운드 팩: 상단 🔊/🔇 한 탭 토글(기본 켜짐 · localStorage pposong.soundEnabled) + 메뉴·버튼 '톡' 소리 */
if(el('soundBtn'))el('soundBtn').onclick=()=>{const on=toggleSound();paintSoundBtn();notify(on?'🔊 소리를 켰어요 · 힐링 음악과 효과음':'🔇 소리를 껐어요')};
onSoundChange(paintSoundBtn);paintSoundBtn();
document.addEventListener('click',e=>{
 const t=e.target&&e.target.closest?e.target.closest('button,.dock,.pill,.chip,[role="button"]'):null;
 if(!t||t.disabled)return;
 if(t.dataset&&t.dataset.sfx==='off')return;
 if(recentSfx(140))return;   /* 교환·매치·인사처럼 전용 효과음이 먼저 났으면 겹쳐 내지 않음 */
 playTap();
},{passive:true});
/* 1.6.0(2027-01-02): 🏡 내 집 진입 — 상단 #landBar 버튼(착륙 중)과 첫 화면 #welcome 버튼 */
if(el('cozyBtn'))el('cozyBtn').onclick=()=>openCozyHouse();
if(el('cozyStart'))el('cozyStart').onclick=()=>openCozyHouse();
/* 1.7.0: 별 상점 모달 — 바깥을 누르거나 Esc 로 닫습니다. */
if(el('planetShop'))el('planetShop').addEventListener('click',e=>{if(e.target===el('planetShop'))closePlanetShop()});
if(el('npcDialog'))el('npcDialog').addEventListener('click',e=>{if(e.target===el('npcDialog'))closeNpcDialog()});
window.addEventListener('keydown',e=>{if(e.key==='Escape'){if(el('npcDialog')&&!el('npcDialog').hidden)closeNpcDialog();else if(el('planetShop')&&!el('planetShop').hidden)closePlanetShop();else if(el('ecoMatch')&&!el('ecoMatch').hidden)closeEcoMatch()}});
/* 1.0.4(2026-12-27): 함께 쌓은 것 — 모두의 총합·랭킹 페이지(https://eco-quest.kr/rank)를 사이트 열기 방식으로 엽니다. */
function openRankPage(){try{closePanel()}catch(e){}openSitePath('/rank')}
const friendScreens={friends:()=>renderFriends(),intro:renderIntroScreen,share:renderShareScreen,sound:renderSoundScreen,visibility:renderVisibilityScreen,account:openAccountOrLogin};
if(el('trashHud'))el('trashHud').onclick=openTrashPanel;el('loginBtn').onclick=openAccountOrLogin;
/* 2.3: 🎁 선물/보상 · 가운데 별 칩 · 왼쪽 포인트 칩(누르면 지갑) */
if(el('giftBtn'))el('giftBtn').onclick=renderGiftPanel;
if(el('starChip'))el('starChip').onclick=renderStarPanel;
if(el('pointChip')){el('pointChip').onclick=()=>renderWallet();el('pointChip').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();renderWallet()}})}
const rewardDeps={makeElement,makeButton,makeParagraph,notify,getSession,fetchProfile,ensureGuestSession,login,getLang,requireSignIn};
/* 2027-01-01 1.1.0: 별 위 자동 컨트롤은 '⏳ 자동 수확' 하나뿐입니다(#boostBtn).
   누르면 켜기/끄기만 조용히 바뀌고 광고는 부르지 않아요(끌 때도, 켤 때도 광고 없음).
   광고는 지갑의 자동 수확 카드 안 '📺 광고 보고 3시간 부스트 켜기/연장'을 눌렀을 때만 불러요(runHarvestBoost). */
if(el('boostBtn'))el('boostBtn').onclick=toggleAutoWalk;
updateAutoWalkHud();
async function hudAd(){
 const res=await watchAdAndClaim('ad',rewardDeps);
 if(res&&res.ok){const got=Number((res.result||{}).granted)||AD_REWARD.pointsPerAd;popReward(`+${got}P! 📺`,`광고 보상 · 추정 ${fmtCo2G(co2FromPoints(got))} 절감`)}
 refreshRewardStatus(getSession().user,rewardDeps);updateQuickButtons();
}
function updateQuickButtons(){updateAutoWalkHud();renderAutoWalkUI();const st=getRewardStatus();if(st&&st.known){const pp=el('pointNumber');if(pp)pp.textContent=`${number(st.balance)}P`}}
/* 2026-12-29: 자연스러운 지점(쓰레기 5개·한 바퀴, 걸음 목표)에서 보상형 광고 한 번을 권합니다.
   앱에서만 보이고, 하루 5회 한도는 서버(adClaims)가 셉니다. 45초 뒤 저절로 숨습니다. */
let adOfferTimer=null,trashAdKey='';
function showAdOffer(text,ms=45000,locked=false){const b=el('adOfferBtn');if(!b)return;b.textContent=text;b.disabled=!!locked;b.hidden=false;clearTimeout(adOfferTimer);adOfferTimer=setTimeout(()=>{b.hidden=true},ms)}
function hideAdOffer(){const b=el('adOfferBtn');if(b)b.hidden=true;clearTimeout(adOfferTimer)}
/* 2027-01-01(1.2.0) 사용자 확정: 쓰레기 줍깅 한 바퀴(10/10) 완주 → '광고 보고 +2P 받기' 버튼(#adOfferBtn).
   광고를 끝까지 보고 창이 닫힌 뒤에만 서버(kind:'trash')가 +2P를 적립합니다(하루 3회 · 일반 광고 5회 한도와 따로). */
function trashRoundRemaining(){
 const st=getRewardStatus(),t=st&&st.trashRound;
 return t&&typeof t.remaining==='number'?t.remaining:AD_REWARD.trashRoundReward.dailyMax;
}
function offerTrashRoundReward(){
 const h=currentTrashHunt(),key=`${trashWorldId()}:${h.round}`;
 if(trashAdKey===key)return;trashAdKey=key;
 const pts=AD_REWARD.trashRoundReward.points;
 if(!adRewardAvailable()){
  notify(`🗑️ 한 바퀴 다 주웠어요! 앱에서 광고를 보면 +${pts}P 보너스를 받을 수 있어요.`);
  return;
 }
 if(trashRoundRemaining()<=0){
  /* 1.6.0: 오늘 줍깅 광고 보상 3회를 다 채웠으면 — 버튼을 '오늘 완료 · 내일 다시'로 잠그고 광고를 부르지 않습니다. */
  showAdOffer(AD_DONE_TEXT,90000,true);
  notify('🗑️ 한 바퀴 다 주웠어요! 오늘 줍깅 광고 보상은 다 받았어요. 내일 다시 받아요.');
  return;
 }
 showAdOffer(`📺 광고 보고 +${pts}P 받기`,90000);
}
/* 광고 시청 → 창이 닫힘 → 서버 적립이 끝난 뒤에만 '+2P 받았어요!' 를 띄웁니다. */
async function runTrashRoundReward(){
 hideAdOffer();
 if(isAdPlaying())return;
 if(trashRoundRemaining()<=0){notify(AD_LIMIT_TEXT);return}
 const pts=AD_REWARD.trashRoundReward.points;
 const res=await watchAdAndClaim('trash',rewardDeps);
 if(res&&res.ok){
  const got=Number((res.result||{}).granted)||pts;
  playCoin();
  popReward(`+${got}P! 🗑️ 줍깅 완주`,`한 바퀴 10개 완주 · 추정 ${fmtCo2G(co2FromPoints(got))} 절감`);
  notify(`+${got}P 받았어요! 한 바퀴 줍깅 완주 보상`);
  updateQuickButtons();
 }
}
if(el('adOfferBtn'))el('adOfferBtn').onclick=runTrashRoundReward;
updateQuickButtons();onRewardStatus(()=>{try{refreshRewardStatus(getSession().user,rewardDeps)}catch(e){}updateQuickButtons()});

document.querySelectorAll('[data-panel]').forEach(b=>b.onclick=()=>({play:()=>openEcoPlay(),quests:()=>buttonMissions(worldMode==='land'?engine.world.id:null),steps:()=>renderSteps(),bag:renderBag,home:renderHome,records:renderRecords,shop:renderShop,friends:renderFriends,rank:()=>openRankPage(),guide:renderGuide,wallet:renderWallet,ecomatch:()=>openEcoMatch(),cozy:()=>{closePanel();openCozyHouse()}}[b.dataset.panel]||renderGuide)());
document.querySelectorAll('[data-dir]').forEach(b=>{let step;const k=b.dataset.dir;const advance=()=>{if(engine.mode!=='land')return;const y=engine.yaw,f=[-Math.sin(y),-Math.cos(y)],r=[Math.cos(y),-Math.sin(y)];const v=k==='w'?f:k==='s'?[-f[0],-f[1]]:k==='a'?[-r[0],-r[1]]:r;engine.move(...v)};b.addEventListener('pointerdown',e=>{e.preventDefault();advance();step=setInterval(advance,90)});['pointerup','pointercancel','pointerleave'].forEach(t=>b.addEventListener(t,()=>clearInterval(step)))});
observeSession(({user,profile,ready})=>{syncBag();const signedIn=!!(user&&!user.isAnonymous);const guest=!!(user&&user.isAnonymous);const name=signedIn?(profile?.nickname||user.displayName||'내 기록'):(guest?(profile?.nickname||'여행자'):'여행자');/* 1.6.3(2027-01-02 사용자 지시 "잉글리시 e 동그랗게 조그맣게 ... 깔끔하게"): 좁은 원형 버튼은 👤 아이콘만, 전체 닉네임은 title·aria-label 에 */el('loginBtn').textContent='👤';el('loginBtn').title=signedIn?`${name} · 내 정보와 로그아웃`:`${name} · 내 정보`;el('loginBtn').setAttribute('aria-label',el('loginBtn').title);stats();if(user&&panelKind==='mission'&&activeMission)selectMission(activeMission);
 /* 로그인·로그아웃이 끝나면 열려 있는 내 정보·로그인 화면을 그 상태로 다시 그립니다. */
 if(panelKind==='account')renderAccount();
 if(panelKind==='login'&&signedIn)renderAccount();
 /* 로그인한 회원이면 받은 인사함을 실시간으로 봐요. 로그아웃하면 닫습니다. */
 if(user&&user.uid!==greetingUid){greetingUid=user.uid;greetingPrimed=false;greetingSeen.clear();greetingBubbled.clear();received=[];startGreetings()}
 if(!user&&greetingUid){greetingUid=null;stopGreetings();received=[];stopTravelersOnLogout();peerChat.clear();stopAllChatPreviews()}
 if(!user&&chatPeer)endChat();
 /* 별에 착륙한 뒤 로그인한 경우에도 바로 보이게: 공개 접속을 이어서 시작합니다. */
 if(user&&worldMode==='land'&&!share&&sharePrefOn()&&!travelerStart)startTravelers();
 refreshTravelerViews()});
function stopTravelersOnLogout(){if(worldMode==='land'&&share)stopTravelers()}
/* 접속이 12초마다 갱신되므로 4초마다 화면의 ‘몇 초 전’과 가까운 여행자를 다시 셉니다. */
setInterval(travelersTick,4000);
/* 앱을 다시 열었을 때는 곧바로 내 접속을 다시 남기고 목록을 새로 받아요. */
document.addEventListener('visibilitychange',()=>{
 if(document.visibilityState==='hidden'){stopAutoHarvestSilently();return}
 if(worldMode!=='land'||!getSession().user)return;
 if(share)refreshPresence();else if(sharePrefOn())startTravelers();
});
initBackGuard();
/* 화면 자동 점검용 통로(점검 스크립트가 window.__pposongTest 를 넣었을 때만): 다른 여행자 목록을 직접 넣어 머리 위 닉네임 라벨을 확인합니다. */
if(typeof window!=='undefined'&&window.__pposongTest){window.__pposongTest.setVisitors=(list)=>{travelers=Array.isArray(list)?list:[];try{engine?.setVisitors(travelers.map(t=>({uid:t.uid,name:shortName(t.name,MAX_SHOW_NAME),color:avatarColor(t.uid).num,x:t.x,z:t.z,equipped:t.equipped,equippedPet:t.equippedPet})))}catch(e){}syncVisitorLabels();refreshTravelerViews();return travelers.length}}
initializeSession().then(async()=>{
 if(getSession().ready)stats();
 if(!getSession().user){try{await ensureGuestSession()}catch(e){}}
 /* 1.0.9: 앱 첫 실행이면 게스트 세션을 만든 뒤 로그인 첫 화면(deel. 스타일)을 먼저 보여 줍니다. */
 openFirstRunLogin();
});
window.addEventListener('pagehide',()=>{stopAutoHarvestSilently();exitSharedPlanet();musicStop()});
/* ── 화면 맨 아래 자리 맞춤 (2026-12-31) ─────────────────────────────────────
   대화 바가 하단 탭바(z-index 22) 뒤에 깔려 입력칸·보내기 버튼이 가려지던 문제를 막습니다.
   탭바의 실제 높이(+아래 여백 8px)를 재어 CSS 변수(--tabbar-h)로 넣으면 대화 바가 그 위에 뜹니다.
   화면 키보드가 올라오면(visualViewport 가 줄면) 그만큼(--kb-h) 대화 바를 더 올립니다.
   안드로이드처럼 창 높이 자체가 줄어드는 경우(resize)에는 kb=0이 그대로 유지됩니다. */
function syncBottomLayout(){
 const world=el('world');if(!world)return;
 const side=el('side');
 const sideH=side&&side.getClientRects().length?Math.round(side.getBoundingClientRect().height):0;
 world.style.setProperty('--tabbar-h',(sideH?sideH+8:0)+'px');
 /* 2026-12-31: 오늘의 추천 미션 배너가 #actions(여행자 칩·쓰레기 칩) 바로 위에 오도록 #actions 실제 높이를 넣습니다. */
 const actions=el('actions');
 const actionsH=actions&&actions.getClientRects().length?Math.round(actions.getBoundingClientRect().height):0;
 world.style.setProperty('--actions-h',actionsH+'px');
 const vv=window.visualViewport,active=document.activeElement;
 let kb=0;
 if(vv&&active&&(active.tagName==='INPUT'||active.tagName==='TEXTAREA'))kb=Math.max(0,Math.round(window.innerHeight-vv.height-vv.offsetTop));
 world.classList.toggle('kb-open',kb>0);
 world.style.setProperty('--kb-h',kb+'px');
}
window.addEventListener('resize',syncBottomLayout);
window.addEventListener('orientationchange',()=>setTimeout(syncBottomLayout,150));
if(window.visualViewport){window.visualViewport.addEventListener('resize',syncBottomLayout);window.visualViewport.addEventListener('scroll',syncBottomLayout)}
document.addEventListener('focusin',()=>setTimeout(syncBottomLayout,60));
document.addEventListener('focusout',()=>setTimeout(syncBottomLayout,60));
/* 버튼이 켜지고 꺼질 때(#actions 높이 변화·패널 열림)도 배너 자리를 다시 맞춥니다. */
try{const ro=new ResizeObserver(syncBottomLayout);const act=el('actions');if(act)ro.observe(act)}catch(e){}
syncBottomLayout();
/* 1.0.4: 오늘의 추천 미션 배너 + 보상 상태 동기화(부스트가 켜져 있을 때만 1분마다, 그 밖에는 5분마다) */
initTodayBanner();
/* 친구 초대 링크(?ref=)로 들어온 코드를 로그인(익명 포함) 뒤 내 회원 문서에 한 번만 남깁니다(2026-12-31). */
let inviteRefChecked='';
observeSession(({user,profile,ready})=>{
 if(!ready||!user||!profile)return;
 if(!pendingInviteRef())return;
 const key=user.uid+'|'+String(profile.refCode||'')+'|'+String(profile.referralRewarded||'')+'|'+String(profile.missionCount||0);
 if(inviteRefChecked===key)return;
 inviteRefChecked=key;
 applyPendingInviteRef().then(res=>{
  if(!res)return;
  if(res.status==='applied')notify(`🎉 친구 초대 링크로 들어왔어요! Google·Apple 로그인 후 첫 미션을 완료하면 +${INVITE.points}P를 받아요.`);
  else if(res.status==='existing')notify('초대 링크를 확인했어요. 초대 보상은 첫 미션을 하는 새 친구에게만 드려요.');
  else if(res.status==='self')notify('내 초대 링크로는 보상을 받을 수 없어요.');
  else if(res.status==='invalid')notify('초대 코드를 찾을 수 없어요.');
  else if(res.status==='error')inviteRefChecked='';
 }).catch(()=>{inviteRefChecked=''});
});
let lastRewardSync=0,rewardSyncUid='';
function rewardSyncTick(force=false){
 if(document.visibilityState!=='visible')return;
 const u=getSession().user;if(!u)return;
 const st=getRewardStatus(),now=Date.now();
 if(force||(st.boost&&st.boost.active)||now-lastRewardSync>5*60*1000){lastRewardSync=now;refreshRewardStatus(u)}
}
setInterval(()=>rewardSyncTick(),60000);
/* 2.1(2027-01-02): 기간제 소모품 — 1분마다 만료를 확인해 기능성 옷은 벗기고 가구는 내 집 배치에서 내린 뒤 화면을 새로 그립니다. */
setInterval(()=>{const r=expireItemTerms(bag);if(!r.changed)return;storeBag();applyEngineLook();try{if(panelKind==='shoppet')renderShopPetHub(shopHubTab||'checkin')}catch(e){}try{if(el('planetShop')&&!el('planetShop').hidden)renderPlanetShop()}catch(e){}},60000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')rewardSyncTick(true)});
/* 2027-01-01(1.2.0): 건강 앱 자동 연동을 켜 둔 기기면 앱 진입·포그라운드 복귀 때 오늘 걸음을 자동으로 읽어 반영합니다(steps-health.js). */
try{initHealthAutoSync(rewardDeps)}catch(e){}
const _origObserveAdd=observeSession(({user})=>{if(user&&user.uid!==rewardSyncUid){rewardSyncUid=user.uid;refreshRewardStatus(user)}});
/* 2026-12-31: 앱을 열면 바로 AdMob SDK 초기화 + 보상형 광고 미리 불러오기(버튼을 누르지 않아도 첫 광고 요청이 나감).
   2026-12-29: 앱 진입 App Open 광고 자리 — AdMob 콘솔에서 App Open 광고 단위를 만들어 AD_REWARD.appOpen 에 넣기 전까지는 꺼져 있습니다(아무 일도 안 함). */
try{if(isAppShell())setTimeout(()=>{initAdsOnLaunch(rewardDeps).then(()=>{try{showAppOpenAd(rewardDeps).catch(()=>{})}catch(e){}}).catch(()=>{})},400)}catch(e){}
