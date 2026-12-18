/* 뽀송별(Puffstar) 한국어→English 번역 사전 점검 (2026-12-18).
   game/i18n.js의 english()로 화면 문구가 빈 값·한국어 잔존·깨진 값 없이 자연스러운 영어로 바뀌는지 본다.
   브라우저 없이 node:test만으로 돕니다. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {english} from '../game/i18n.js';

const CASES=[
 /* 첫 화면·상단 */
 ['뽀송별','Puffstar'],
 ['뽀송별 ☁️ — 작은 하루가 포근해지는 별','Puffstar ☁️ — a star that makes your day cozier'],
 ['서두르지 않아도 괜찮아','No need to hurry'],
 ['조용한 우주 여행 시작','Start the quiet space journey'],
 ['로그인','Log in'],
 ['🌱 12회','🌱 12 actions'],
 ['약 1.25kg CO₂','~1.25kg CO₂'],
 ['🌱 —회','🌱 — actions'],
 ['별놀이','Play'],
 /* 별(행성) 이름과 미션 */
 ['초록숨별','Greenbreath Star'],
 ['초록숨별 · 이끼 숲, 고사리 길, 깊은 나무 그늘','Greenbreath Star · Mossy forest, fern paths, deep tree shade'],
 ['🧴 텀블러로 카페 이용하기','🧴 Use a tumbler at the café'],
 ['작은 실천들','Small actions'],
 ['초록숨별 · 추정 0.332kg CO₂','Greenbreath Star · est. 0.332kg CO₂'],
 ['이 미션은 초록숨별의 작은 카메라 장소에서 진행할 수 있어요. 마음이 내킬 때 천천히 찾아가요.','This mission happens at a little camera spot on Greenbreath Star. Take your time heading there whenever you feel like it.'],
 ['📸 사진에서 보일 내용: 텀블러, 개인 컵, 머그컵','📸 What the photo should show: tumbler, personal cup, mug'],
 ['🪐 초록숨별로 여행하기','🪐 Travel to Greenbreath Star'],
 ['📷 텀블러로 카페 이용하기 장소에 도착했어요. ✧ 텀불러 요정이 기다리고 있어요.','📷 You arrived at the Use a tumbler at the café spot. ✧ Tumbler Faerie is waiting for you.'],
 /* 가방·쉼터·기록 */
 ['나의 작은 가방','My little bag'],
 ['🍃 초록숨 잎사귀 × 3','🍃 Greenbreath leaf × 3'],
 ['꾸미기 아이템 2개 · 내 쉼터에 설치 1개','Decor items: 2 · placed in your corner: 1'],
 ['내 별빛 기록','My starlight records'],
 ['✦ 요정 도감 3/16','✦ Faerie dex 3/16'],
 ['지금까지 1,234번의 실천을 기록했어요.','You have recorded 1,234 actions so far.'],
 ['지금 5/40곳이 켜졌어요 · 약 1.23kg CO₂','Lit places: 5/40 · ~1.23kg CO₂'],
 ['처음 만난 날 2026-12-18 · 2번 만났어요','First met 2026-12-18 · met 2 times'],
 /* 여행자·대화 */
 ['🐰 함께 3명 · 나도 보이는 중','🐰 3 here · you are visible too'],
 ['🐰 민지님에게 인사','🐰 Say hi to 민지'],
 ['🌙 민지님이 이 별에 도착했어요','🌙 민지 arrived on this star'],
 ['💬 새 메시지 2개','💬 2 new messages'],
 ['35초 전','35s ago'],
 ['이 별에서 숨기기','Hide from this star'],
 /* 별놀이 */
 ['별에서 놀아요','Play on the star'],
 ['🌱 모은 새싹빛 3개 · 별놀이 1/7종','🌱 Sproutlights collected: 3 · Star Play: 1/7 games'],
 ['🌳 초록숨별 · 숲의 새싹을 돌봐요\u3000✓ 2회','🌳 Greenbreath Star · Tend the forest sprouts · ✓ 2×'],
 ['1/6 · 플라스틱 컵','1/6 · Plastic cup'],
 ['♻️ 종이','♻️ Paper'],
 ['참나무 · 물주기','Oak · water'],
 ['1/3일 · 필요한 전력 5 · 현재 공급 5 · 적정 범위 5~6','Day 1/3 · Need 5 · Supply 5 · Sweet spot 5–6'],
 ['태양광 +3','Solar +3'],
 ['1/3 · 🪑 다리가 흔들리는 의자 · 오래 쓸 수 있도록 어떤 방법이 좋을까요?','1/3 · 🪑 A wobbly chair · What is the best way to make it last?'],
 ['🔦 건전지가 다 된 손전등','🔦 A flashlight with dead batteries'],
 /* 쓰레기 줍기 */
 ['별에서 쓰레기 줍기','Trash picking on the star'],
 ['초록숨별에서 주운 쓰레기 3개 / 한 바퀴 10개 · 지금까지 모두 12개','Greenbreath Star · trash picked up 3 / round 10 · 12 in total'],
 ['🥤 콜라 캔을 주웠어요 · 3/10','🥤 Cola can picked up · 3/10'],
 ['🎉 초록숨별의 쓰레기 10개를 다 주웠어요!','🎉 Picked up all 10 pieces of trash on Greenbreath Star!'],
 ['이번 바퀴에 2개 주웠어요','Picked up 2 this round'],
 /* 카메라 권한 안내(로그인 상태 확인에서 조각 번역이던 문장) */
 ['🔒 권한 허용','🔒 Allow permission'],
 ['① 주소창 왼쪽 자물쇠 아이콘을 눌러요','① Tap the lock icon on the left of the address bar'],
 ['② 카메라를 허용으로 바꾸고 새로고침해요','② Change Camera to Allow, then refresh the page'],
 ['📱 아이폰 (사파리)','📱 iPhone (Safari)'],
 ['① 주소창 왼쪽 aA → 웹사이트 설정 → 카메라 허용','① Tap aA at the left of the address bar → Website Settings → Camera → Allow'],
 ['② 또는 설정 앱 → Safari → 카메라 → 허용','② Or go to Settings app → Safari → Camera → Allow'],
 ['💡 매번 묻지 않게 하려면','💡 To stop being asked every time'],
 ['사파리 공유(□↑) → 홈 화면에 추가 후 그 아이콘으로 열면 권한이 유지돼요.','In Safari, tap Share (□↑) → Add to Home Screen, then open the site from that icon and the permission stays.'],
  ['인증을 마무리하지 못했어요. 인증 실패','Could not finish the verification. Verification failed'],
 ['보내지 못했어요: 로그인이 필요해요','Could not send: Please log in.'],
/* 안내·계정 */
 ['✦ 우주: 마우스 드래그로 둘러보고 휠로 확대·축소해요. 급하게 이동할 필요 없어요.','✦ Space: drag to look around and scroll to zoom. No need to rush.'],
 ['계정과 기록','Account & records'],
 ['이 별에서 남긴 실천 1,234회 · 추정 12.50kg CO₂','Actions on this star: 1,234 · est. 12.50kg CO₂'],
 /* 모르는 문장은 한국어 그대로(깨진 값 금지) */
 ['아직 번역하지 않은 알 수 없는 문장','아직 번역하지 않은 알 수 없는 문장'],
];

test('주요 화면 문구 40여 개가 자연스러운 영어로 바뀐다', () => {
  for(const [ko,en] of CASES){
    assert.equal(english(ko),en,ko);
  }
});

test('영어 번역에 빈 값·한국어 잔존·깨진 값이 없다', () => {
  const src=fs.readFileSync(new URL('../game/i18n.js',import.meta.url),'utf8');
  assert(src.includes("const NAMES="),'고유명사 표가 있어야 합니다');
  assert(src.includes("initI18n()"),'main.js 배선은 별도 확인');
  const main=fs.readFileSync(new URL('../game/main.js',import.meta.url),'utf8');
  assert(/from '\.\/i18n\.js\?v=\d+'/.test(main),'main.js가 i18n.js를 불러야 합니다');
  assert(/from '\.\/camera\.js\?v=\d+'/.test(main),'main.js가 camera.js를 버전 쿼리와 함께 불러야 합니다');
  const html=fs.readFileSync(new URL('../game/index.html',import.meta.url),'utf8');
  assert(html.includes('id="langBtn"'),'상단 언어 버튼이 있어야 합니다');
  for(const [ko,en] of CASES){
    if(ko.startsWith('아직 번역하지 않은'))continue;
    if(en.includes('민지'))continue; /* 이용자 이름은 번역하지 않습니다 */
    assert(en.trim().length>0,'빈 번역: '+ko);
    assert(!/[\uac00-\ud7a3]/.test(en),'한국어가 남음: '+ko+' => '+en);
    assert(!/undefined|NaN/.test(en),'깨진 값: '+ko+' => '+en);
  }
});

test('카메라 권한 안내는 <b> 조각이 아니라 한 줄 문장 그대로 번역된다', () => {
  const cam=fs.readFileSync(new URL('../game/camera.js',import.meta.url),'utf8');
  assert(cam.includes('<div>① 주소창 왼쪽 aA → 웹사이트 설정 → 카메라 허용</div>'),'iOS 안내 한 줄');
  assert(cam.includes('<div>① 주소창 왼쪽 자물쇠 아이콘을 눌러요</div>'),'안드로이드 안내 한 줄');
  assert(!cam.includes('주소창 왼쪽 <b>'),'문장 안에 <b>로 쪼갠 조각이 없어야 합니다');
  assert.equal(english('① 주소창 왼쪽 aA → 웹사이트 설정 → 카메라 허용'),'① Tap aA at the left of the address bar → Website Settings → Camera → Allow');
});

test('브랜드 이름은 한국어 뽀송별, 영어 Puffstar', () => {
  assert.equal(english('뽀송별'),'Puffstar');
  const ko=english('뽀송별');
  assert.notEqual(ko,'뽀송별');
});
