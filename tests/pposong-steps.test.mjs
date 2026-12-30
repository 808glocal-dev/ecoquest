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
  assert.deepEqual(STEP_REWARD.goals.map(g=>[g.steps,g.points]),[[5000,5],[10000,10]]);
  assert.equal(STEP_REWARD.dailyCap,30000);
  const api=read('../api/pposong-steps.js');
  assert(api.includes('{ steps: 5000, points: 5 }'),'서버 5,000걸음 +5P');
  assert(api.includes('{ steps: 10000, points: 10 }'),'서버 10,000걸음 +10P');
  assert(api.includes('dailyCap: 30000'),'서버 하루 상한 30,000걸음');
  for(const action of ["'peek'","'sync'","'double'"]){
    assert(api.includes(`action === ${action}`),'서버 action '+action);
  }
  assert(api.includes("source: 'steps_goal'")&&api.includes("source: 'steps_double'"),'포인트 원장 기록');
  assert(api.includes("collection('stepDays')"),'하루 기록은 users/{uid}/stepDays/{YYYY-MM-DD}');
});

test('걸음 적립 화면·메뉴 배선이 들어 있다', () => {
  const main=read('../game/main.js');
  assert(main.includes("from './steps-reward.js?v=1'"),'main.js 가 steps-reward.js 를 버전 쿼리와 함께 불러야 합니다');
  assert(main.includes('function renderSteps()'),'renderSteps 화면');
  /* 2026-12-29 사용자 지시: ☰ 메뉴의 걸음 타일은 뺐습니다(미션 목록 안의 '🚶 걸음 적립' 타일만 남김). */
  assert(!main.includes("['steps','🚶','걸음']"),'☰ 메뉴 걸음 타일은 제거');
  /* 2026-12-29 대표 지시: ☰ 메뉴 버튼 자체를 없앴습니다(하단 dock 에 같은 항목이 다 있음). */
  assert(!main.includes('renderMenuHome')&&!main.includes('menuBtn'),'☰ 메뉴 화면·버튼 배선 없음');
  assert(!read('../game/index.html').includes('menuBtn'),'☰ 메뉴 버튼 없음');
  assert(main.includes('🚶 걸음 적립'),'미션 목록에 걸음 적립 타일');
  assert(main.includes('steps:()=>renderSteps()'),'menuActions·data-panel 에 steps');
  const steps=read('../game/steps-reward.js');
  assert(steps.includes("from './ad-reward.js?v=3'"),'보상형 광고는 기존 ad-reward.js 를 그대로 씁니다');
  assert(steps.includes('showRewardedAd'),'showRewardedAd 재사용');
  assert(steps.includes('DeviceMotionEvent'),'기기 모션 센서');
  assert(steps.includes("apiUrl: 'https://eco-quest.kr/api/pposong-steps'"),'걸음 API 주소');
});

test('앱 번들(www)이 웹 게임 파일과 같다', () => {
  for(const f of ['main.js','style.css','i18n.js','ad-reward.js','steps-reward.js']){
    const a=read('../game/'+f), b=read('../../apps/ecoquest-app/www/'+f);
    assert.equal(b,a,f+' 가 웹과 앱 번들에서 달라요');
  }
  const webHtml=read('../game/index.html'), appHtml=read('../../apps/ecoquest-app/www/index.html');
  for(const html of [webHtml,appHtml]){
    assert(/main\.js\?v=66/.test(html),'main.js?v=66');
    assert(/style\.css\?v=29/.test(html),'style.css?v=29');
  }
});

test('걸음 화면 문구가 영어로 바뀐다', () => {
  const cases=[
    ['걸음 적립','Step rewards'],
    ['걸어서 모으는 별빛 포인트','Starlight points from your steps'],
    ['🚶 걸음 적립','🚶 Step rewards'],
    ['🚶 5,000걸음 · +5P','🚶 5,000 steps · +5P'],
    ['3,769걸음 남았어요','3,769 steps to go'],
    ['목표 10,000걸음까지 3,769걸음 남았어요','Goal 10,000 steps · 3,769 to go'],
    ['10,000걸음 목표 달성','10,000-step goal reached'],
    ['달성 · +5P 받았어요','Reached · +5P received'],
    ['달성 · 2배까지 받았어요','Reached · double received'],
    ['📺 광고 보고 2배 (+5P)','📺 Watch ad to double (+5P)'],
    ['걸음 세기 시작','Start counting steps'],
    ['걸음 세기 그만두기','Stop counting steps'],
    ['세는 중 · 이 화면에서 123걸음 셈','Counting · 123 steps counted here'],
    ['+5P! 🚶 걸음 달성','+5P! 🚶 Step goal reached'],
    ['6,231걸음 달성 · 추정 3.0g CO₂ 절감','6,231 steps reached · est. 3.0g CO₂ saved'],
    ['걸음 6,231걸음 · +5P 적립!','Steps 6,231 · +5P added!'],
    ['걸어서 +5P·+10P · 광고 보면 2배','Walk for +5P · +10P · double with an ad'],
  ];
  for(const [ko,en] of cases)assert.equal(english(ko),en,ko);
});
