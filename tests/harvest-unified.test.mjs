/* 뽀송별 1.1.0 A안 — '자동 수확' 하나로 합친 자동 컨트롤 점검 (2027-01-01)
   - 예전에는 '🐰 오토'(토끼 자동 산책)와 '⏳ 자동 수확'(광고 부스트) 두 버튼이 따로 있었고,
     자동 수확 버튼은 켤 때도 끌 때도 광고(hudBoost)를 불러 대표가 "온 해도 광고, 오프 해도 광고"라고 지적했습니다.
   - 이제 화면의 자동 컨트롤은 '⏳ 자동 수확' 하나뿐이고, 토글(켜기/끄기)은 광고를 절대 부르지 않습니다.
   - 광고는 '📺 광고 보고 3시간 부스트 켜기/연장' 처럼 사용자가 명시적으로 누른 버튼에서만 불러옵니다.
   이 테스트는 실제 핸들러(toggleAutoWalk)를 꺼내 스파이와 함께 실행해, OFF 클릭·ON 클릭 모두에서
   광고 함수 호출이 0회임을 확인합니다. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const main = read('../game/main.js');
const html = read('../game/index.html');
const ad = read('../game/ad-reward.js');

/* main.js 의 function 이름(...){ ... } 본문을 중괄호 짝을 세어 꺼냅니다. */
function fnSource(src, name) {
  const start = src.indexOf('function ' + name + '(');
  assert(start >= 0, name + ' 함수를 찾지 못했습니다');
  let i = src.indexOf('{', start), depth = 0;
  for (let j = i; j < src.length; j++) {
    if (src[j] === '{') depth++;
    else if (src[j] === '}') { depth--; if (depth === 0) return src.slice(start, j + 1); }
  }
  throw new Error(name + ' 함수의 끝을 찾지 못했습니다');
}

test('자동 컨트롤은 #landBar 의 ⏳ 자동 수확(#boostBtn) 하나뿐이다 — 1.6.4 아이콘만 · 이름은 aria-label/title', () => {
  const bar = html.slice(html.indexOf('<div id="landBar"'), html.indexOf('</div>', html.indexOf('<div id="landBar"')));
  assert(bar.includes('id="boostBtn"'), '#boostBtn 이 #landBar 안에 있어야 합니다');
  assert(!bar.includes('autoWalkBtn'), '따로 떠 있던 🐰 오토(#autoWalkBtn) 버튼은 없앴습니다');
  assert.equal((bar.match(/<button/g) || []).length, 3, '#landBar 에는 🪐 우주로·🏡 내 집(1.6.0)·⏳ 자동 수확 세 버튼');
  assert(bar.includes('id="cozyBtn"') && bar.includes('aria-label="🏡 내 집"'), '1.6.0: 🏡 내 집 버튼(착륙 중에만 보임) · 이름은 aria-label 로 유지');
  assert(bar.includes('id="orbitBtn"') && bar.includes('aria-label="🪐 우주로"'), '🪐 우주로 버튼은 그대로 · 이름은 aria-label 로 유지');
  /* 1.6.4(#87717 "위 메뉴 아이콘만 냄겨 이름 없애고"): 보이는 글자는 아이콘만 */
  const icons = [...bar.matchAll(/<button[^>]*>([^<]*)<\/button>/g)].map(m => m[1]);
  assert.deepEqual(icons, ['🪐', '🏡', '⏳'], '#landBar 표시 글자는 아이콘만');
  assert(/id="boostBtn"[^>]*aria-label="⏳ 자동 수확"/.test(bar) && /id="boostBtn"[^>]*title="⏳ 자동 수확"/.test(bar), '#boostBtn 이름은 aria-label·title 로');
  /* 메인 스크립트도 하나의 버튼만 다룹니다 */
  assert(!main.includes('autoWalkBtn'), 'main.js 에 옛 #autoWalkBtn 배선이 남지 않았습니다');
  assert(main.includes("if(el('boostBtn'))el('boostBtn').onclick=toggleAutoWalk;"), '자동 수확 버튼은 토글(광고 없음)에 연결');
  assert(!main.includes('hudBoost'), '켤 때도 끌 때도 광고를 부르던 hudBoost 는 없앴습니다');
  assert(!/el\('boostBtn'\)[^\n]*watchAdAndClaim|watchAdAndClaim\([^\n]*boostBtn/.test(main), '자동 수확 버튼에 광고 호출이 직접 물려 있지 않습니다');
});

test('OFF 클릭(그리고 ON 클릭)은 광고 함수를 0회 부른다 — 핸들러를 실제로 실행', () => {
  const src = fnSource(main, 'toggleAutoWalk');
  for (const bad of ['watchAdAndClaim', 'showRewardedAd', 'runHarvestBoost', 'hudAd', 'prepareRewardVideoAd', 'showRewardVideoAd', 'claimAfterAd']) {
    assert(!src.includes(bad), 'toggleAutoWalk 안에 광고 호출(' + bad + ')이 있으면 안 됩니다');
  }
  let adCalls = 0;
  const notes = [];
  const state = { on: true, fastUntil: 0 };
  let ticks = 0, renders = 0, saved = 0;
  const spies = {
    watchAdAndClaim() { adCalls++; return { ok: true }; },
    showRewardedAd() { adCalls++; return { ok: true }; },
    runHarvestBoost() { adCalls++; },
    hudAd() { adCalls++; },
  };
  /* 2027-01-01(1.2.0): 켜면 엔진이 반경 안 쓰레기를 자석처럼 빨아들이도록 engine.setAutoHarvest(켜짐/꺼짐)를 부릅니다. */
  const engine = { calls: [], setAutoHarvest(v) { this.calls.push(v); } };
  const run = new Function(
    'autoWalkState', 'writeAutoWalk', 'notify', 'renderAutoWalkUI', 'autoWalkTick', 'engine',
    'watchAdAndClaim', 'showRewardedAd', 'runHarvestBoost', 'hudAd',
    src + '\ntoggleAutoWalk();'
  );
  const callToggle = () => run(state, () => { saved++; }, (m) => notes.push(m), () => { renders++; }, () => { ticks++; }, engine, spies.watchAdAndClaim, spies.showRewardedAd, spies.runHarvestBoost, spies.hudAd);

  /* ① 켜짐 → 끄기(대표가 지적한 'OFF 해도 광고' 경우) */
  callToggle();
  assert.equal(state.on, false, '한 번 누르면 꺼져야 합니다');
  assert.equal(adCalls, 0, '끌 때 광고 호출 0회');
  assert.equal(saved, 1, '꺼진 상태를 기기에 저장');
  assert.equal(notes[0], '자동 수확을 껐어요.', '조용히 꺼졌다고만 알려 줍니다');
  assert.deepEqual(engine.calls, [false], '끄면 엔진의 자석 흡입도 꺼집니다');
  assert.equal(ticks, 1, '자동 산책 타이머를 한 번 확인');
  assert.equal(renders, 1, '버튼·카드 표시를 다시 그림');

  /* ② 꺼짐 → 켜기 (이것도 광고 없음) */
  callToggle();
  assert.equal(state.on, true, '다시 누르면 켜져야 합니다');
  assert.equal(adCalls, 0, '켤 때도 광고 호출 0회');
  assert.equal(notes[1], '⏳ 자동 수확을 켰어요. 쓰레기가 토끼 가방으로 자석처럼 빨려와요.');
  assert.deepEqual(engine.calls, [false, true], '켜면 엔진의 자석 흡입이 켜집니다');
});

test('광고는 사용자가 명시적으로 누른 버튼에서만 불러온다 — 지갑의 자동 수확 카드 하나', () => {
  /* 자동 수확 부스트 광고 호출은 runHarvestBoost 한 곳뿐이고, 그 버튼은 '📺 광고 보고 … 부스트 켜기' 라벨입니다 */
  const calls = main.match(/watchAdAndClaim\('boost'/g) || [];
  assert.equal(calls.length, 1, "watchAdAndClaim('boost') 는 runHarvestBoost 한 곳에서만");
  const boost = fnSource(main, 'runHarvestBoost');
  assert(boost.includes("watchAdAndClaim('boost'"), 'runHarvestBoost 가 광고를 부릅니다');
  assert(/makeButton\(`📺 광고 보고 \$\{AD_REWARD\.boost\.hours\}시간 부스트 켜기`,\(\)=>runHarvestBoost\(\),\{className:'item'\}\)/.test(main), '자동 수확 카드의 📺 광고 버튼(명시적)');
  assert(main.includes("const toggle=makeButton('자동 수확 켜기',toggleAutoWalk,{className:'primary'});"), '같은 카드 안의 토글 버튼은 광고 없는 toggleAutoWalk');
  const card = fnSource(main, 'mountAutoWalkCard');
  assert(card.includes('⏳ 자동 수확'), '지갑 카드 이름은 ⏳ 자동 수확');
  assert(!card.includes('토끼 자동 산책'), '옛 토끼 자동 산책 카드 문구를 따로 두지 않습니다');
  assert(main.includes('mountAutoWalkCard(b);'), '지갑 화면(renderWallet)에서 자동 수확 카드를 붙입니다');
  /* ad-reward 의 지갑 보상 패널은 '광고 보고 포인트 받기' 카드만 그리고, 옛 자동 수확 부스트 카드는 없앴습니다 */
  assert(!ad.includes("card.append(mk('strong', '', '⏳ 자동 수확 부스트'))"), '옛 자동 수확 부스트 카드는 제거');
  assert(ad.includes("card.append(mk('strong', '', '📺 광고 보고 포인트 받기'))"), '광고 보고 포인트 받기 카드(+2P)는 유지');
});
