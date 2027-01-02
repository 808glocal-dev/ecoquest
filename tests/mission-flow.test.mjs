/* 미션 누르는 순간 카메라 열기(2026-12-16) — 순수 판단 + 화면 연결 점검
   네트워크·Firebase·브라우저 없이 node --test 로 돕니다. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {planMissionTap,shouldRefreshPanelOnArrival} from '../game/mission-flow.js';
import {MISSIONS} from '../game/missions.js';

const read=path=>fs.readFileSync(new URL(path,import.meta.url),'utf8');
const mission=MISSIONS.find(m=>m.id==='m1'); // planet: forest
const station={i:0,x:10,z:-4,kind:'mission',missionId:'m1'};

test('미션을 누르는 순간: 같은 별에 착륙해 있으면 카메라를 바로 열고 그동안 걸어간다', () => {
  const plan=planMissionTap(mission,{mode:'land',worldId:'forest',station,nearMissionId:'',avatar:{x:0,z:7}});
  assert.equal(plan.cameraNow,true,'도착을 기다리지 않고 바로 카메라');
  assert.equal(plan.onPlanet,true);
  assert.equal(plan.atPlace,false);
  assert.equal(plan.walk,true,'걷기도 그대로 유지');
  assert(plan.destination,'걸을 목적지가 있다');
  /* 장소에서 토끼 쪽으로 1.7만큼 떨어진 자리 — 예전 산책하기 버튼과 같은 목적지 */
  const dx=0-station.x,dz=7-station.z,d=Math.hypot(dx,dz);
  assert(Math.abs(plan.destination.x-(station.x+dx/d*1.7))<1e-9);
  assert(Math.abs(plan.destination.z-(station.z+dz/d*1.7))<1e-9);
  /* 목적지가 도착 판정 반경(2.2) 안이라 엔진이 걸어가 도착하면 장소로 인식한다 */
  assert(Math.hypot(plan.destination.x-station.x,plan.destination.z-station.z)<2.2);
});

test('이미 미션 장소에 있으면 걷지 않고 카메라만 바로 연다', () => {
  const plan=planMissionTap(mission,{mode:'land',worldId:'forest',station,nearMissionId:'m1',avatar:{x:10.5,z:-3.5}});
  assert.equal(plan.cameraNow,true);
  assert.equal(plan.atPlace,true);
  assert.equal(plan.walk,false);
  assert.equal(plan.destination,null);
});

test('다른 별·우주에 있을 때도 카메라는 바로 열고, 걸을 수 없으면 걷지 않는다', () => {
  for(const opts of [
    {mode:'orbit',worldId:'',station:null,nearMissionId:'',avatar:{x:0,z:7}},
    {mode:'land',worldId:'home',station:null,nearMissionId:'',avatar:{x:0,z:7}},
    {mode:'land',worldId:'forest',station:null,nearMissionId:'',avatar:{x:0,z:7}},
  ]){
    const plan=planMissionTap(mission,opts);
    assert.equal(plan.cameraNow,true,'카메라는 언제나 바로');
    assert.equal(plan.walk,false);
    assert.equal(plan.destination,null);
  }
});

test('도착했을 때 미션 패널만 새 상태로 갱신하고, 검증 중·다른 미션 패널은 건드리지 않는다', () => {
  assert.equal(shouldRefreshPanelOnArrival('',null,'m1'),true,'패널이 닫혀 있으면 예전처럼 연다');
  assert.equal(shouldRefreshPanelOnArrival('mission','m1','m1'),true,'같은 미션 패널은 갱신');
  assert.equal(shouldRefreshPanelOnArrival('mission','m1','m2'),false,'다른 미션 패널은 그대로');
  assert.equal(shouldRefreshPanelOnArrival('verifying','m1','m1'),false,'검증 중 패널은 그대로');
  assert.equal(shouldRefreshPanelOnArrival('quests',null,'m1'),false,'미션 목록은 그대로');
});

test('main.js: 미션 목록 항목은 chooseMission으로 이어지고 즉시 촬영을 시작한다', () => {
  const main=read('../game/main.js');
  assert(/b\.addEventListener\('click',\(\)=>chooseMission\(m\)\)/.test(main),'목록 항목 클릭 → chooseMission');
  const fn=main.match(/function chooseMission\(m\)\{([\s\S]*?)\n\}/);
  assert(fn,'chooseMission 함수가 있다');
  const body=fn[1];
  const order=['walkToMissionStation(m)','selectMission(m)','startPhotoCapture()'].map(s=>body.indexOf(s));
  assert(order.every(i=>i>=0),'걷기 시작 → 미션 패널 → 카메라 순서');
  assert(order[0]<order[1]&&order[1]<order[2],'카메라를 열기 전에 걷기를 먼저 시작한다');
  assert(/import \{planMissionTap,shouldRefreshPanelOnArrival\} from '\.\/mission-flow\.js\?v=1'/.test(main));
  /* 기존 '여기서 AI 사진 인증하기' 경로는 남아 있다 */
  assert(main.includes("여기서 AI 사진 인증하기"));
  /* 도착 시 패널을 다시 그릴 때 판단 함수를 거친다 */
  assert(main.includes('shouldRefreshPanelOnArrival(panelKind,activeMission?.id,m.id)'));
  /* 안내 문구도 새 흐름을 말한다 */
  assert(main.includes('미션 목록에서 미션을 누르면 카메라가 바로 열리고'));
});

test('카메라 모달은 게임 엔진을 멈추지 않는다(engine을 건드리지 않는 오버레이)', () => {
  const camera=read('../game/camera.js');
  const main=read('../game/main.js');
  assert(!/engine\./.test(camera.replace(/engine\b/g,'engine')),'camera.js는 엔진 상태를 건드리지 않는다');
  assert(!/suspended\s*=/.test(camera),'camera.js가 엔진을 멈추지 않는다');
  assert(main.includes("if(modal) return;")||camera.includes('if (modal) return;'),'카메라 모달은 한 번에 하나만(중복 열림 방지)');
});

test('캐시 갱신 버전이 이어서 올라갔다', () => {
  /* 2026-12-16: 첫 화면이 회사 홈페이지로 바뀌어 게임 화면은 /game/ 한 곳에서만 서비스됩니다.
     2026-12-17: 내 정보·로그아웃 화면을 넣으며 main.js v26, style.css v14 로 올렸습니다.
     2026-12-18: 회사 홈페이지에도 한국어/English 전환(루트 i18n.js)을 넣으며 CACHE를 v29로 올렸습니다.
     2026-12-18: 영어 앱 이름을 Puffstar로 바꾸며 game/main.js v30, game/i18n.js v4, CACHE v30 으로 올렸습니다.
     2026-12-18: 회사 홈페이지의 뽀송별 스크린샷을 지금 화면으로 교체하며 CACHE v31 로 올렸습니다.
     2026-12-18: 앱 번들 호환(앱 안 API 주소·사이트 링크 브라우저 열기·iOS 로그인)으로 main.js v31·data.js v20·CACHE v32 로 올렸습니다.
     2026-12-19: 앱 안 로그인(이메일·비밀번호, app-login.js)으로 main.js v52·data.js v22·i18n.js v39·style.css v20·CACHE v47 로 올렸습니다.
     2026-12-21: 회사 홈페이지 '하는 일'에 탄소 감축사업 축을 추가하며 CACHE v48 로 올렸습니다.
     2026-12-22: 홈페이지에 배출권 외부사업·태양광 발전사업을 사업별 섹션으로 나누어 싣고 i18n.js를 고쳐 CACHE v49 로 올렸습니다.
     2026-12-22: 홈페이지를 탭별 페이지로 나누고 공용 site.css를 넣어 CACHE v50 으로 올렸습니다.
     2026-12-22: 앵커 도착 지점 scroll-margin 추가(site.css v2)로 CACHE v51 로 올렸습니다.
     2026-12-25: 함께 머무는 별 패널 축소·☰ 메뉴 위쪽 이동·토끼 위 인사/대화 아이콘으로 main.js v53·i18n.js v40·style.css v21·CACHE v52 로 올렸습니다.
     2026-12-25: 인사·대화를 별 위로(토끼 손 흔들기·머리 위 말풍선·아래 대화 바, ☰ 메뉴 별도 화면) 옮기며 main.js v54·i18n.js v41·style.css v22·engine.js v25·travelers.js v8·CACHE v53 으로 올렸습니다. */
  /* 2026-12-27 (1.0.4): 보상형 광고·오토 3종·추정 CO₂·미션 5P·추천 미션·랜덤 착륙 — main.js v58, data.js v23, style.css v24, engine.js v26, items.js v9, ad-reward.js v1, CACHE v58 */
  /* 2026-12-27 (1.0.4 스토어 제출): 이메일 없이 익명으로 바로 시작·함께 쌓은 것 메뉴 — main.js v59, data.js v24, ad-reward.js v2, account.js v3, app-login.js v3, CACHE v59 */
  /* 2026-12-29: 걷기·운동 적립 '걸음 별빛' — main.js v60, style.css v25, steps-reward.js v1, CACHE v60 */
  /* 2026-12-29: 간편 소셜 로그인(구글·카카오·Apple)·☰ 메뉴 걸음 타일 제거 — main.js v61, i18n.js v43, data.js v26, account.js v4, app-login.js v4, style.css v26, CACHE v61 */
  /* 2026-12-29: 포인트 기프티콘 교환(aicon PIN) — main.js v62, i18n.js v44, style.css v27, gifticon.js v1, CACHE v62 */
  /* 2026-12-29: 기프티콘 교환 비율 1P=1원 확정(한 달 10,000P) — main.js v64, i18n.js v45, gifticon.js v2, CACHE v64 */
  /* 2026-12-29: 우주로·오토·자동 수확 상단 왼쪽 한 줄 · ☰ 메뉴 제거 — main.js v65, style.css v28, i18n.js v46, CACHE v65 */
  /* 2026-12-30: 로그인 화면 deel. 스타일 개편 — main.js v66, style.css v29, i18n.js v47, app-login.js v5, account.js v5, CACHE v66 */
  /* 2026-12-31: 앱 시작 시 AdMob SDK 초기화·보상형 미리 불러오기 + 여행자 칩·쓰레기 칩 복구 — main.js v67, ad-reward.js v4, CACHE v69 */
  /* 2026-12-31: 대화 바 탭바 위로·연속 40명 넘은 별 여행자 안 보임·패널 위 플로팅 버튼 숨김 — main.js v68, data.js v27, style.css v30, CACHE v70 */
  /* 2026-12-31: 오늘의 추천 미션 배너를 여행자 칩 위로 + 친구 초대 링크·+50P 보상 — main.js v69, data.js v28, i18n.js v48, style.css v31, invite.js v1, app-login.js v6, account.js v6, CACHE v71 */
  const game=read('../game/index.html'),main=read('../game/main.js'),sw=read('../service-worker.js');
  /* 2027-01-01 (1.0.9): 앱 첫 실행 로그인 첫 화면(deel. 스타일) — main.js v70, data.js v29, i18n.js v49, style.css v32, app-login.js v7, account.js v7, CACHE v72 */
  /* 2027-01-01 (1.1.0 A안): main.js v72, style.css v33, engine.js v28, CACHE v75 */
  /* 2027-01-01 (1.2.0): 팀 걷기 + 건강 앱 자동 연동 브리지 + 자동 수확 자석 흡입 + 줍깅 한 바퀴 +2P + 기프티콘 로딩 수정 — main.js v74, style.css v34, engine.js v29, trash.js v4, ad-reward.js v5, gifticon.js v3, i18n.js v50, steps-reward.js v3, team-steps.js v1, steps-health.js v1, CACHE v76 */
  /* 2027-01-01 (1.2.0 갱신): 팀 정원 50명·모임 이름 짓기/수정 — main.js v75, style.css v35, i18n.js v51, steps-reward.js v4, team-steps.js v2, CACHE v77 */
  /* 2027-01-02 (1.4.0): 출석·펫·옷장 + 탄소 인증서 — main.js v78, style.css v37, carbon-cert.js v1, CACHE v80 */
  /* 2027-01-02 (1.5.0): 📍 통행 기록 (dMRV) + 탄소 인증서 스키마 v2 — main.js v79, style.css v38, carbon-cert.js v2, trip-dmrv.js v1, CACHE v81 */
  assert(main.includes("from './engine.js?v=43'"),'main.js engine.js v38');
  assert(main.includes("from './trash.js?v=11'"),'main.js trash.js v9');
  assert(game.includes('./main.js?v=93'),'game/index.html main.js v87');
  assert(main.includes("from './i18n.js?v=59'"),'main.js i18n.js v56');
  assert(main.includes("from './data.js?v=32'"),'main.js data.js v29');
  assert(main.includes("from './ad-reward.js?v=10'"),'main.js ad-reward.js v8');
  assert(main.includes("from './account.js?v=8'"),'main.js account.js v7');
  assert(main.includes("from './app-login.js?v=8'"),'main.js app-login.js v7');
  assert(main.includes("from './steps-reward.js?v=8'"),'main.js steps-reward.js v6');
  assert(read('../game/steps-reward.js').includes("from './team-steps.js?v=3'"),'steps-reward.js team-steps.js v3');
  assert(main.includes("from './gifticon.js?v=4'"),'main.js gifticon.js v4');
  assert(main.includes("from './trip-dmrv.js?v=3'"),'main.js trip-dmrv.js v1');
  assert(main.includes("from './carbon-cert.js?v=4'"),'main.js carbon-cert.js v2');
  /* 2027-01-01: English(Puffstar) 기프티콘 교환 화면 Tremendous 8개국 분리 — gifticon.js 내용 갱신, CACHE v73 */
  /* 2027-01-01: 지갑 맨 위에 '📺 광고 보고 포인트 받기'(mountRewardPanel) 복구 — main.js v71, CACHE v74 */
  /* 2027-01-01: 1.1.0 A안 UI 리뉴얼 + 흑자 단가 + 자동 수확 통합 — main.js v72, style.css v33, engine.js v28, CACHE v75 */
  assert(/pposong-live-v97-\d{8}/.test(sw),'service-worker CACHE v90');
  /* 2027-01-02 (1.6.0): 🏡 내 집(아늑한 토끼집) + 전 별 오픈 + 쓰레기 증량 + 로그인 유도 + 초대 500 별빛 + 광고 한도 20회 — main.js v80, style.css v39, engine.js v32, items.js v13, trash.js v5, ad-reward.js v8, i18n.js v52, invite.js v2, cozy-house.js v1, CACHE v83 */
  assert(main.includes("from './cozy-house.js?v=10'"),'main.js cozy-house.js v5');
  assert(main.includes("from './invite.js?v=4'"),'main.js invite.js v2');
  assert(game.includes('style.css?v=49'),'game/index.html style.css v44');
});
