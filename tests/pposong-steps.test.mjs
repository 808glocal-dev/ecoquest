/* 뽀송별 걷기·운동 적립 '걸음 별빛' 점검 (2026-12-29)
   - 걸음 감지기(가속도 → 걸음)가 걸음 파형은 세고, 정지 신호는 세지 않는다
   - 클라이언트 STEP_REWARD 와 서버 api/pposong-steps.js 의 STEP 숫자가 같다
   - 웹 game/ 과 앱 번들 www/ 의 걸음 파일이 같다
   - 화면·번역 배선(☰ 메뉴 걸음 타일, i18n 영어) */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {STEP_REWARD,createStepDetector} from '../game/steps-reward.js';
import {english} from '../game/i18n.js';

const read=(p)=>fs.readFileSync(new URL(p,import.meta.url),'utf8');

test('걸음 감지기: 걸음 파형 20번을 세고, 가만히 있는 신호는 세지 않는다', () => {
  const det=createStepDetector();
  let t=0, count=0;
  /* 걷기: 0.5초에 한 걸음, 걸음마다 가속도 크기가 9.81 → 12.5 부근까지 올라갔다 내려온다 */
  for(let step=0;step<20;step++){
    for(let i=0;i<10;i++){
      const phase=i/10;
      const mag=9.81+2.7*Math.sin(phase*Math.PI);
      if(det.push(0,mag,0,t))count++;
      t+=50;
    }
  }
  assert.equal(count,20,'20걸음을 세어야 합니다');
  /* 정지: 미세한 흔들림만 있으면 0걸음 */
  const still=createStepDetector();
  let quiet=0;
  for(let i=0;i<500;i++){
    const mag=9.81+0.08*Math.sin(i/7);
    if(still.push(0,mag,0,i*20))quiet++;
  }
  assert.equal(quiet,0,'정지 상태에서는 0걸음이어야 합니다');
});

test('클라이언트와 서버의 걸음 목표 숫자가 같다', () => {
  assert.deepEqual(STEP_REWARD.goals.map(g=>[g.steps,g.points]),[[5000,1],[10000,2]],'2027-01-01 흑자 단가: 5,000걸음 +1P · 10,000걸음 +2P');
  assert.equal(STEP_REWARD.dailyCap,30000);
  const api=read('../api/pposong-steps.js');
  assert(api.includes('{ steps: 5000, points: 1 }'),'서버 5,000걸음 +1P');
  assert(api.includes('{ steps: 10000, points: 2 }'),'서버 10,000걸음 +2P');
  assert(api.includes('dailyCap: 30000'),'서버 하루 상한 30,000걸음');
  for(const action of ["'peek'","'sync'","'double'"]){
    assert(api.includes(`action === ${action}`),'서버 action '+action);
  }
  assert(api.includes("source: 'steps_goal'")&&api.includes("source: 'steps_double'"),'포인트 원장 기록');
  assert(api.includes("collection('stepDays')"),'하루 기록은 users/{uid}/stepDays/{YYYY-MM-DD}');
});

test('걸음 적립 화면·메뉴 배선이 들어 있다', () => {
  const main=read('../game/main.js');
  assert(main.includes("from './steps-reward.js?v=8'"),'main.js 가 steps-reward.js 를 버전 쿼리와 함께 불러야 합니다');
  assert(main.includes('initHealthAutoSync'),'main.js 가 앱 진입·복귀 때 건강 앱 자동 연동을 부릅니다');
  assert(main.includes('function renderSteps()'),'renderSteps 화면');
  /* 2026-12-29 사용자 지시: ☰ 메뉴의 걸음 타일은 뺐습니다(미션 목록 안의 '🚶 걸음 적립' 타일만 남김). */
  assert(!main.includes("['steps','🚶','걸음']"),'☰ 메뉴 걸음 타일은 제거');
  /* 2026-12-29 대표 지시: ☰ 메뉴 버튼 자체를 없앴습니다(하단 dock 에 같은 항목이 다 있음). */
  assert(!main.includes('renderMenuHome')&&!main.includes('menuBtn'),'☰ 메뉴 화면·버튼 배선 없음');
  assert(!read('../game/index.html').includes('menuBtn'),'☰ 메뉴 버튼 없음');
  assert(main.includes('🚶 걸음 적립'),'미션 목록에 걸음 적립 타일');
  assert(main.includes('steps:()=>renderSteps()'),'menuActions·data-panel 에 steps');
  const steps=read('../game/steps-reward.js');
  assert(steps.includes("from './ad-reward.js?v=10'"),'보상형 광고는 기존 ad-reward.js 를 그대로 씁니다');
  assert(steps.includes('showRewardedAd'),'showRewardedAd 재사용');
  assert(steps.includes('DeviceMotionEvent'),'기기 모션 센서');
  assert(steps.includes("apiUrl: 'https://eco-quest.kr/api/pposong-steps'"),'걸음 API 주소');
});

test('앱 번들(www)이 웹 게임 파일과 같다', () => {
  const appHtml=read('../../apps/ecoquest-app/www/index.html'), webHtml=read('../game/index.html');
  /* 2026-12-31: 1.0.8(main.js v67·style.css v29, 웹 39f17d6 번들)이 양 스토어 심사 중이라 그 번들은
     웹의 새 수정(대화 바 탭바 위로·접속 문서 쪽 넘김·패널 위 플로팅 버튼 숨김)을 아직 담지 않습니다.
     1.0.9 번들을 만들 때 game/ 의 파일을 www/ 로 그대로 복사하면 아래 '같다' 검사가 두 벌을 다시 맞춰 봅니다. */
  if(/main\.js\?v=67/.test(appHtml)){
    assert(/style\.css\?v=29/.test(appHtml),'심사 중 1.0.8 번들 style.css?v=29');
    for(const f of ['i18n.js','ad-reward.js','steps-reward.js']){
      assert.equal(read('../../apps/ecoquest-app/www/'+f), read('../game/'+f), f+' 가 웹과 앱 번들에서 달라요');
    }
    return;
  }
  /* 2027-01-01: 1.0.9(main.js v71·style.css v32)가 아직 양 스토어 심사 중(Play 검토 중·iOS WAITING_FOR_REVIEW)이라
     그 번들은 이 브랜치(1.1.0 A안 미리보기)의 game/ 수정을 담지 않습니다. 1.1.0 번들을 만들 때 game/ 의 파일을
     www/ 로 그대로 복사하면 아래 '같다' 검사가 두 벌을 다시 맞춰 봅니다. 지금은 이 브랜치에서 손대지 않은 파일만 맞춰 봅니다. */
  if(/main\.js\?v=71/.test(appHtml)){
    assert(/style\.css\?v=32/.test(appHtml),'심사 중 1.0.9 번들 style.css?v=32');
    for(const f of ['app-login.js','account.js']){
      assert.equal(read('../../apps/ecoquest-app/www/'+f), read('../game/'+f), f+' 가 웹과 앱 번들에서 달라요');
    }
    return;
  }
  /* 2027-01-02: 1.4.0(main.js v78·style.css v37)이 앱 번들(www/)로 빌드되어 심사 중이라 그 번들은 이 브랜치
     (1.5.0 📍 통행 기록 dMRV + 탄소 인증서 v2)의 game/ 수정(main.js·style.css·carbon-cert·trip-dmrv)을 담지 않습니다.
     1.5.0 번들을 구울 때 www/ 를 새로 복사하면 아래 '같다' 검사가 두 벌을 다시 맞춰 봅니다. 지금은 안 바뀐 파일만 맞춰 봅니다. */
  if(/main\.js\?v=78/.test(appHtml)){
    assert(/style\.css\?v=37/.test(appHtml),'심사 중 1.4.0 번들 style.css?v=37');
    /* 2027-01-02: 1.6.0 이 data.js·ad-reward.js·steps-reward.js·i18n.js 를 바꿨습니다(별빛·광고 한도 20회·로그인 유도·초대 500 별빛).
       1.4.0 번들(www/)은 그대로 보존하고, 1.6.0 네이티브 번들을 구울 때 www/ 를 새로 복사합니다. 지금은 안 바뀐 파일만 맞춰 봅니다. */
    /* 2.3(2027-01-02): app-login·account 까지 바뀌어(모듈 버전 통일·내 정보 언어/안내) 1.4.0 번들(www/)과 다른 파일이 없습니다. */
    if(/main\.js\?v=9[23]/.test(webHtml)) return;
    for(const f of ['app-login.js','account.js']){
      assert.equal(read('../../apps/ecoquest-app/www/'+f), read('../game/'+f), f+' 가 웹과 앱 번들에서 달라요');
    }
    return;
  }
  /* 2027-01-03: 2.5 웹(main.js v94)이 먼저 나가고 2.4.0 앱 번들(www/ · main.js v93)은 아직 새 번들을 굽기 전입니다.
     2.5.0 앱 번들을 구울 때 www/ 를 웹 game/ 으로 그대로 복사하면 아래 '같다' 검사가 두 벌을 다시 맞춰 봅니다. */
  if(/main\.js\?v=95/.test(webHtml)&&/main\.js\?v=93/.test(appHtml))return;
  for(const f of ['main.js','style.css','data.js','i18n.js','ad-reward.js','steps-reward.js','app-login.js','account.js']){
    const a=read('../game/'+f), b=read('../../apps/ecoquest-app/www/'+f);
    assert.equal(b,a,f+' 가 웹과 앱 번들에서 달라요');
  }
  /* 2027-01-02: 2.4.0 앱 번들을 만들며 www/ 를 웹 2.4(d17b9c4)로 새로 복사해 두 벌이 완전히 같습니다. */
  for(const html of [webHtml,appHtml]){
    assert(/main\.js\?v=95/.test(html),'main.js?v=95');
    assert(/style\.css\?v=50/.test(html),'style.css?v=50');
  }
});
