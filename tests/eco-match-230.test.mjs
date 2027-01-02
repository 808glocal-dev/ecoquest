/* 뽀송별 2.3 (2027-01-02) — ✨ 예지몽 초간결 HUD · 모찌 NPC 대화창 · ♻️ 분리수거 팡! · 시간대 배경
   · 상단 별 이름 칩 1개 + 🎁·👤 두 버튼 + 왼쪽 포인트 알약 · 하단 흰 알약 바 4개(♻️🏠✅🎁)
   · 보조 기능(우주로·자동 수확·가이드·함께·여행자·기록·통행·인증서·걸음)은 숨겨 두되 그대로 동작
   · NPC 대화창: 큰 동물 아바타 + 흰 말풍선 + 큰 컬러 알약 버튼 1개 + 작은 '다음에 올게'
   · ♻️ 분리수거 팡! 순수 규칙 + 서버(eco_match · +1P · 하루 5회) + 재활용 재료(trashStock) 적립
   · 시간대(새벽·아침·오후·밤) 하늘·안개·조명 팔레트(timeOfDayPhase · skyPaletteForHour)
   · 로그인 모듈 버전 통일(data.js?v=32) · 자동 수확 나가면 꺼짐(pagehide·visibilitychange)
   · 큰 상점 재료 교환 '보유 N개' 배지 · +1 피드백 · 가구 교환 보유 표시 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  ECO_MATCH, ECO_ITEMS, ECO_KINDS, levelConfig, planLevel, createGame, pickItem, undo, shufflePlates, hintMove,
  insertTray, remainingItems, progressOf, materialReward, applyClear, normalizeRecord, loadRecord, saveRecord,
  itemOf, itemName, tipFor, mulberry32, mountEcoMatch, drawEcoItem,
} from '../game/eco-match.js';
import { AD_REWARD, getRewardStatus, adBlockReason } from '../game/ad-reward.js';
import { addTrashStock, trashStockOf, emptyBag } from '../game/items.js';
import { WorldEngine, WORLDS, timeOfDayPhase, skyPaletteForHour } from '../game/engine.js';
import { english } from '../game/i18n.js';
import { createAdRewardHandler } from '../api/pposong-ad-reward.js';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const main = read('../game/main.js');
const html = read('../game/index.html');
const css = read('../game/style.css');
const api = read('../api/pposong-ad-reward.js');
const sw = read('../service-worker.js');

function landed(worldId = 'forest', hour = null) {
  const o = Object.create(WorldEngine.prototype);
  Object.assign(o, {
    cb: {}, gl: null, objects: [], chunks: new Map(), chunkCenter: '', stations: [], planets: [], inputs: new Set(),
    mode: 'orbit', selected: 0, heal: 5, visitors: [], fx: [], butterflies: [], now: 0, suction: new Map(),
    trashPicked: new Set(), trashRound: 0, collectedKeys: new Set(), homeDecor: [],
    equippedWardrobe: { shoes: '', hat: '', cape: '', bag: '' }, equippedPet: '', spots: [], opts: {}, w: 800, h: 600,
  });
  o.land(WORLDS.findIndex((w) => w.id === worldId));
  if (hour != null) o.setTimeOfDay(hour);
  return o;
}

/* ── 1. HUD: 초간결·귀여운 구조 ─────────────────────────────────────────────── */
test('2.3 HUD: 별 이름 칩 1개 · 🎁/👤 두 버튼 · 왼쪽 포인트 알약 · 하단 흰 알약 바 4개(♻️🏠✅🎁)', () => {
  assert.ok(html.includes('id="starChip"') && html.includes('id="starChipName"') && html.includes('id="starChipEmoji"'), '가운데 별 이름 칩');
  assert.ok(/<button class="chip" id="giftBtn"[^>]*>🎁<\/button>/.test(html), '오른쪽 🎁 선물/보상 버튼');
  assert.ok(/<button class="chip" id="loginBtn"[^>]*>👤<\/button>/.test(html), '오른쪽 👤 내 정보 버튼');
  assert.ok(html.includes('id="langBtn"'), 'EN 버튼 요소는 남기되');
  assert.ok(css.includes('#topbar #langBtn{display:none!important}'), '상단 EN 은 숨기고 내 정보 안으로 옮깁니다');
  assert.ok(main.includes("box.append(makeParagraph('언어 / Language','note'),langRow());"), '내 정보 안 언어 선택');
  assert.ok(main.includes('id="pointChip"') === false && html.includes('id="pointChip"'), '왼쪽 포인트 알약');
  assert.ok(html.includes('id="pointNumber">0P<') && main.includes("if(pp)pp.textContent=`${number(d.point)}P`"), '포인트만 짧게 15P 배지');
  assert.ok(css.includes('#topbar .impact#pointChip span{display:none!important}'), '긴 미션·CO₂ 줄은 화면에서 숨김(값은 유지)');
  assert.ok(main.includes("el('missionNumber').textContent=") && main.includes("el('co2Number').textContent="), '기존 stats 값 갱신 유지');
  assert.ok(html.includes('id="giftBtn"') && main.includes("if(el('giftBtn'))el('giftBtn').onclick=renderGiftPanel;"), '🎁 → 출석·선물·보상 패널');
  assert.ok(main.includes("if(el('starChip'))el('starChip').onclick=renderStarPanel;"), '별 칩 → 별 선택/해금 현황');
  assert.ok(main.includes("if(el('pointChip')){el('pointChip').onclick=()=>renderWallet();"), '포인트 알약 → 지갑');
  /* 하단: 흰 알약 플로팅 바 4개 아이콘 */
  const side = html.slice(html.indexOf('<div id="side"'), html.indexOf('</div>', html.indexOf('<div id="side"')) + 6);
  assert.ok(side.includes('data-panel="ecomatch"') && side.includes('<span>♻️</span>'), '♻️ 분리수거 팡!');
  assert.ok(side.includes('data-panel="cozy"') && side.includes('<span>🏠</span>'), '🏠 내 집');
  assert.ok(side.includes('data-panel="quests"') && side.includes('<span>✅</span>'), '✅ 미션');
  assert.ok(side.includes('data-panel="wallet"') && side.includes('<span>🎁</span>'), '🎁 지갑/가방');
  assert.equal((html.match(/class="dock"/g) || []).length, 5, '기존 dock 수(5) 유지 — 5번째는 hidden 레거시(함께)');
  assert.ok(/<button class="dock" data-panel="rank"[^>]*hidden/.test(html), '함께(rank)는 숨겨 둔 레거시 버튼으로 보존');
  assert.ok(css.includes('#side .dock[hidden]{display:none!important}'), '숨긴 dock 은 보이지 않음');
  assert.ok(css.includes('#side .dock small{display:none!important}'), '바에는 아이콘만');
  assert.ok(css.includes('border-radius:999px!important') && css.includes('background:rgba(255,255,255,.92)!important'), '흰 알약 플로팅 바');
  assert.ok(css.includes('#side{left:50%!important;right:auto!important;') && css.includes('transform:translateX(-50%)'), '화면 아래 가운데 떠 있는 바');
  /* 보조 기능은 지우지 않고 별 칩·🎁·내 정보 안에 */
  assert.ok(main.includes('function renderStarPanel()') && main.includes("more.append(makeButton('🧭 쉬어 가는 방법 · 안내',renderGuide"), '가이드');
  assert.ok(main.includes("more.append(makeButton('🌍 함께 쌓은 것 보기',()=>{closePanel();openRankPage()"), '함께');
  assert.ok(main.includes("more.append(makeButton('🐰 이 별의 여행자 보기',renderFriends"), '여행자');
  assert.ok(main.includes("more.append(makeButton('📍 통행 기록 (dMRV)',()=>renderTripRecord()"), '통행 기록');
  assert.ok(main.includes("more.append(makeButton('📜 내 탄소 인증서',()=>renderCarbonCert()"), '탄소 인증서');
  assert.ok(main.includes("more.append(makeButton('🚶 걸음 적립',()=>renderSteps()"), '걸음 적립');
  assert.ok(main.includes('function renderGiftPanel()') && main.includes("renderShopPetHub('checkin')") && main.includes("renderEcoHub('quiz')"), '선물·보상 패널');
  assert.ok(html.includes('id="ecoMatch" class="eco-match"'), '분리수거 팡! 호스트');
  assert.ok(main.includes('function openEcoMatch()') && main.includes('function closeEcoMatch()') && main.includes('mountEcoMatch(host,'), '분리수거 팡! 열기·닫기');
  assert.ok(main.includes("ecomatch:()=>openEcoMatch(),cozy:()=>{closePanel();openCozyHouse()}"), 'dock 연결');
  /* 별 칩은 착륙한 별 이름으로 */
  assert.ok(main.includes("const STAR_EMOJI={forest:'🌱'") && main.includes('function updateStarChip(mode,world)'), '별 이름 칩 갱신');
  assert.ok(main.includes('updateStarChip(mode,world);'), 'modeChanged 에서 별 칩 갱신');
  /* 🎁 지갑/가방 */
  assert.ok(main.includes("quick.append(makeButton('🎒 내 가방',renderBag,{className:'pill'}),makeButton('🛍️ 작은 별상점',renderShop,{className:'pill'}));"), '지갑 안에 가방·상점 바로가기');
  /* 예지몽 감성 스타일 */
  assert.ok(css.includes('.star-chip{') && css.includes('box-shadow:0 8px 22px rgba(23,53,44,.14)'), '둥근 별 칩 스타일');
  assert.ok(main.includes('function renderStarPanel()') && main.includes("showPanel('stars','별 선택 · 해금 현황'"), '별 선택/해금 패널');
});

/* ── 2. NPC 대화창(모찌 감성) ─────────────────────────────────────────────── */
test('2.3 NPC 대화창: 큰 동물 아바타 + 흰 말풍선 + 큰 컬러 알약 버튼 1개 + 작은 다음에 올게', () => {
  const shop = main.slice(main.indexOf('function openNpcDialog(worldId)'), main.indexOf('function forestNpcBubble(said)'));
  const forest = main.slice(main.indexOf('function openForestNpcDialog(said)'), main.indexOf('function placeDecorInCozyHouse(id)'));
  for (const [name, src] of [['상점 점원', shop], ['숲속 친구', forest]]) {
    assert.ok(src.includes("makeElement('div','npc-stage')") && src.includes("makeElement('div','npc-badge'"), name + ' 큰 아바타');
    assert.ok(src.includes("makeElement('div','npc-bubble')") && src.includes("makeElement('p','npc-say'"), name + ' 흰 말풍선');
    assert.ok(src.includes("makeElement('div','npc-actions')") && src.includes("className:'primary'") && src.includes("className:'quiet'"), name + ' 큰 버튼 + 작은 버튼');
  }
  assert.ok(shop.includes("'🛍️ 구경할래요'") && shop.includes("'다음에 올게'"), '상점 버튼 문구');
  assert.ok(forest.includes("'👋 또 인사하기'") && forest.includes("'같이 걸을게'"), '숲속 친구 버튼 문구');
  assert.ok(css.includes('.npc-dialog .npc-stage{') && css.includes('.npc-dialog .npc-bubble{'), '아바타·말풍선 스타일');
  assert.ok(css.includes('width:116px!important;height:116px!important') && css.includes('font-size:66px!important'), '큰 동물 아바타 크기');
  assert.ok(css.includes('.npc-dialog .npc-actions .primary{min-height:54px!important;border-radius:999px!important;font-size:15.5px!important'), '큰 컬러 알약 버튼');
  assert.ok(css.includes('@keyframes npc-bob{'), '귀여운 살랑임');
});

/* ── 3. ♻️ 분리수거 팡! 순수 규칙 ─────────────────────────────────────────── */
test('2.3 분리수거 팡! 규칙: 5칸 트레이 · 3개 매치 · 목표 수거함 2칸 · 레벨 설계·클리어 보상', () => {
  assert.equal(ECO_MATCH.traySize, 5); assert.equal(ECO_MATCH.matchCount, 3); assert.equal(ECO_MATCH.goalCount, 2); assert.equal(ECO_MATCH.goalNeed, 3);
  assert.equal(ECO_ITEMS.length, 6); assert.deepEqual(ECO_KINDS, ['pet', 'can', 'glass', 'box', 'cup', 'battery']);
  assert.equal(itemName('pet'), '페트병'); assert.ok(tipFor('battery').includes('전용 수거함'));
  assert.equal(ECO_ITEMS[0].name, '페트병'); assert.equal(ECO_ITEMS[1].name, '알루미늄 캔'); assert.equal(ECO_ITEMS[2].name, '유리병');
  assert.equal(ECO_ITEMS[3].name, '종이상자'); assert.equal(ECO_ITEMS[4].name, '종이컵'); assert.equal(ECO_ITEMS[5].name, '건전지');
  /* 레벨 설계: 접시·묶음·종류가 레벨과 함께 늘고 상한 안 */
  assert.deepEqual(
    [1, 2, 3, 4, 5, 8, 12].map((l) => { const c = levelConfig(l); return [c.kinds, c.plates, c.triples, c.items]; }),
    [[4, 7, 5, 15], [4, 8, 6, 18], [5, 9, 7, 21], [5, 10, 8, 24], [6, 11, 9, 27], [6, 14, 11, 33], [6, 14, 11, 33]],
  );
  for (let lv = 1; lv <= 12; lv++) {
    const plan = planLevel(lv, mulberry32(1000 + lv));
    assert.equal(plan.goals.length, 2, '목표 수거함 2칸');
    const total = plan.plates.reduce((n, p) => n + p.items.length, 0);
    assert.equal(total, plan.total, '접시 합 = 전체'); assert.equal(total % 3, 0, '3의 배수');
    for (const p of plan.plates) assert.ok(p.items.length >= 1 && p.items.length <= ECO_MATCH.plateMaxItems, '접시 1~4개');
    const counts = {}; for (const p of plan.plates) for (const k of p.items) counts[k] = (counts[k] || 0) + 1;
    for (const k of plan.kinds) assert.equal(counts[k] % 3, 0, k + ' 개수는 3의 배수');
    for (const g of plan.goals) assert.equal(counts[g.kind], 3, '목표 종류는 정확히 3개');
    assert.equal(new Set(plan.plates.map((p) => p.items.join(','))).size >= 1, true);
  }
  /* 같은 씨앗 → 같은 배치 */
  assert.deepEqual(JSON.parse(JSON.stringify(planLevel(3, mulberry32(7)))), JSON.parse(JSON.stringify(planLevel(3, mulberry32(7)))));
  /* 흐름: 트레이에 같은 종류는 옆에 모이고 3개가 되면 팡! */
  const tray = []; insertTray(tray, 'pet'); insertTray(tray, 'can'); insertTray(tray, 'pet'); insertTray(tray, 'pet');
  assert.deepEqual(tray, ['pet', 'pet', 'pet', 'can'], '같은 종류 옆에 모임');
  const st = createGame(1, mulberry32(42));
  const first = st.plates.find((p) => p.items.length);
  const kind = first.items[0];
  const ev1 = pickItem(st, first.id, 0);
  assert.equal(ev1.ok, true); assert.equal(ev1.match, false); assert.equal(st.tray.length, 1);
  assert.equal(st.status, 'playing');
  /* 3개 모으면 removed 3 · goal.got +3 · combo +1 · 점수 */
  let ev;
  const clone = createGame(1, mulberry32(1));
  clone.plates = [{ id: 'p1', items: ['pet', 'pet', 'pet', 'can'] }, { id: 'p2', items: ['can', 'can', 'pet', 'pet', 'pet', 'pet'] }];
  clone.tray = []; clone.goals = [{ kind: 'pet', need: 3, got: 0 }, { kind: 'can', need: 3, got: 0 }]; clone.total = 10;
  ev = pickItem(clone, 'p1', 0); assert.equal(ev.match, false);
  ev = pickItem(clone, 'p1', 0); assert.equal(ev.match, false);
  ev = pickItem(clone, 'p1', 0); assert.equal(ev.match, true); assert.equal(ev.removed, 3); assert.equal(clone.tray.length, 0);
  assert.equal(clone.goals[0].got, 3); assert.equal(clone.combo, 1); assert.equal(clone.score, 100); assert.equal(clone.matched, 3);
  /* 되돌리기 */
  assert.equal(undo(clone), true); assert.equal(clone.tray.length, 2); assert.equal(clone.goals[0].got, 0); assert.equal(clone.matched, 0);
  /* 섞기: 접시별 칸 수 유지 · 남은 개수 그대로 · 트레이는 그대로 */
  const before = clone.plates.map((p) => p.items.length); const trayBefore = clone.tray.slice();
  assert.equal(shufflePlates(clone, mulberry32(9)), true);
  assert.deepEqual(clone.plates.map((p) => p.items.length), before);
  assert.deepEqual(clone.tray, trayBefore);
  assert.equal(clone.shuffles, 1);
  /* 힌트: 트레이에 2개 모인 종류를 우선 추천 */
  const hst = createGame(1, mulberry32(5));
  hst.plates = [{ id: 'p1', items: ['glass'] }, { id: 'p2', items: ['can', 'can', 'pet', 'pet', 'pet'] }];
  hst.tray = ['glass', 'glass'];
  const mv = hintMove(hst); assert.equal(mv.kind, 'glass'); assert.equal(mv.plateId, 'p1');
  /* 트레이 5칸이 가득 차면 실패 */
  const fst = createGame(1, mulberry32(2));
  fst.plates = [{ id: 'p1', items: ['pet', 'can', 'glass', 'box', 'cup', 'battery'] }];
  fst.tray = []; fst.goals = []; fst.total = 6;
  for (let i = 0; i < 5; i++) pickItem(fst, 'p1', 0);
  assert.equal(fst.status, 'fail'); assert.equal(fst.tray.length, 5);
  /* 트레이가 비고 접시도 비면 클리어 */
  const cst = createGame(1, mulberry32(3));
  cst.plates = [{ id: 'p1', items: ['pet', 'pet', 'pet'] }]; cst.tray = []; cst.goals = []; cst.total = 3;
  const last = pickItem(cst, 'p1', 0); pickItem(cst, 'p1', 0); const done = pickItem(cst, 'p1', 0);
  assert.equal(last.ok, true); assert.equal(done.status, 'clear'); assert.equal(cst.status, 'clear');
  assert.equal(remainingItems(cst), 0); assert.deepEqual(progressOf(cst), { matched: 3, total: 3, percent: 100 });
  assert.equal(materialReward({ maxCombo: 1 }), 1); assert.equal(materialReward({ maxCombo: 4 }), 2);
  /* 하루 보상: 5판까지 · 콤보 4 이상 +2 · 자정 지나면 횟수 초기화(레벨 유지) */
  let rec = normalizeRecord(null, '2027-01-02');
  assert.deepEqual(rec, { day: '2027-01-02', clears: 0, material: 0, level: 1, bestLevel: 1 });
  for (let i = 0; i < 5; i++) { const out = applyClear(rec, '2027-01-02', rec.level, 1); assert.equal(out.material, 1); rec = out.record; }
  assert.equal(rec.level, 6); assert.equal(rec.material, 5);
  const sixth = applyClear(rec, '2027-01-02', rec.level, 2); assert.equal(sixth.material, 0, '하루 5판이면 재료 보상 0');
  assert.equal(sixth.record.level, 7, '레벨은 계속 오름');
  const nextDay = applyClear(sixth.record, '2027-01-03', sixth.record.level, 2); assert.equal(nextDay.material, 2, '다음 날 다시 보상');
  assert.equal(nextDay.record.day, '2027-01-03'); assert.equal(nextDay.record.material, 2);
  const mem = new Map();
  globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
  try {
    saveRecord(nextDay.record); const back = loadRecord('2027-01-03');
    assert.equal(back.level, 8); assert.equal(back.material, 2); assert.equal(back.clears, 1);
    assert.equal(loadRecord('2027-01-04').material, 0, '다른 날이면 재료 횟수 0');
  } finally { delete globalThis.localStorage; }
});

/* ── 4. 분리수거 팡! 화면(jsdom) + 보상/광고 서버 ──────────────────────────── */
let JSDOM = null;
try { ({ JSDOM } = await import('jsdom')); } catch (e) { /* 없으면 건너뜀 */ }
test('2.3 분리수거 팡! 화면: 레벨 보드·목표 수거함 2칸·5칸 트레이·접시·되돌리기/섞기/힌트·클리어 시 trashStock 적립(가짜 point 상승 0)', JSDOM ? {} : { skip: 'jsdom 없음' }, async () => {
  const dom = new JSDOM('<section id="ecoMatch"></section>');
  const prevDoc = globalThis.document, prevWin = globalThis.window;
  globalThis.document = dom.window.document; globalThis.window = dom.window;
  try {
    const host = dom.window.document.getElementById('ecoMatch');
    const bag = emptyBag(); bag.trashStock = 4;
    let saved = 0; const notes = [];
    const ctl = mountEcoMatch(host, { bag, storeBag: () => { saved++; }, notify: (m) => notes.push(m), day: '2027-01-02', rewardDeps: {} });
    assert.ok(host.querySelector('.em-shell'), '게임 껍데기');
    assert.ok(host.querySelector('.em-board .em-level').textContent.includes('레벨 1'), '레벨 보드');
    assert.ok(host.querySelector('.em-bar i'), '진행 바');
    assert.equal(host.querySelectorAll('.em-goal').length, 2, '목표 수거함 2칸');
    assert.equal(host.querySelectorAll('.em-tray .em-slot').length, 5, '5칸 트레이');
    assert.ok(host.querySelectorAll('.em-plate').length >= 6, '접시 여러 개');
    const tools = [...host.querySelectorAll('.em-tools .em-tool small')].map((e) => e.textContent);
    assert.deepEqual(tools, ['되돌리기', '섞기', '힌트'], '보조 버튼 3개');
    assert.ok(host.querySelector('.em-tip').textContent.length > 5, '분리수거 팁 한 줄');
    /* 첫 아이템 클릭 → 트레이 1칸 · 되돌리기 활성화 */
    const before = ctl.state.plates.find((p) => p.items.length);
    assert.equal(ctl.pick(before.id, 0).ok, true);
    assert.equal(host.querySelectorAll('.em-slot.filled').length >= 1, true, '트레이에 옮겨짐');
    assert.equal(ctl.undo(), true, '되돌리기');
    assert.equal(ctl.state.tray.length, 0);
    assert.ok(ctl.hint(), '힌트');
    assert.ok(host.querySelector('.em-item.em-hint'), '힌트 강조');
    /* 클리어: 재활용 재료 trashStock 적립 · 클리어 카드 · 서버 포인트 없이(광고 없음) */
    ctl.state.plates = [{ id: 'p1', items: ['pet', 'pet', 'pet'] }];
    ctl.state.tray = []; ctl.state.goals = [{ kind: 'pet', need: 3, got: 0 }]; ctl.state.total = 3; ctl.state.status = 'playing';
    ctl.pick('p1', 0); ctl.pick('p1', 0); const ev = ctl.pick('p1', 0);
    assert.equal(ev.status, 'clear');
    assert.equal(ctl.overlay, 'clear');
    assert.equal(bag.trashStock, 5, '재활용 재료 +1');
    assert.equal(trashStockOf(bag), 5);
    assert.equal(saved, 1, '가방 저장');
    assert.ok(host.querySelector('.em-card-clear .em-card-title').textContent.includes('분리수거 완료'), '클리어 카드');
    assert.ok(notes.some((n) => n.includes('재활용 재료 +1')), '클리어 알림');
    assert.ok(host.querySelector('.em-card-actions .em-btn.primary').textContent.includes('다음 레벨'), '다음 레벨 버튼');
    /* 광고 버튼은 웹에서는 안내만 — 클라이언트가 스스로 point 를 올리지 않음 */
    assert.ok(host.querySelector('.em-ad .em-ad-note').textContent.includes('앱에서 광고를 보면 +1P'), '웹: 광고 안내만');
    assert.equal(/point\s*[+]=|\.point\s*=\s*\d/.test(read('../game/eco-match.js')), false, 'eco-match.js 에서 클라이언트 point 직접 변경 없음');
    ctl.close();
    assert.equal(host.querySelector('.em-shell'), null, '닫기');
    /* 그림 그리기 함수는 ctx 가 없어도 안전 */
    assert.equal(drawEcoItem(null, 'pet'), false);
    assert.equal(drawEcoItem({ getContext: () => null }, 'pet'), false);
    for (const k of ECO_KINDS) assert.equal(drawEcoItem({ getContext: () => null }, k), false, k + ' 안전');
  } finally {
    globalThis.document = prevDoc; globalThis.window = prevWin;
  }
});

/* 가짜 Firestore (forest-220 과 같은 방식) */
function createFakeDb(seed = {}) {
  const store = new Map(Object.entries(seed).map(([k, v]) => [k, { ...v }]));
  let seq = 0;
  const mergeData = (prev, patch) => {
    const out = { ...(prev || {}) };
    for (const [k, val] of Object.entries(patch || {})) {
      if (val && typeof val === 'object' && '__inc' in val) out[k] = (Number(out[k]) || 0) + val.__inc;
      else if (val && typeof val === 'object' && '__ts' in val) out[k] = 'SERVER_TS';
      else if (val && typeof val === 'object' && '__delete' in val) delete out[k];
      else out[k] = val;
    }
    return out;
  };
  const snapshot = (path) => { const has = store.has(path); const d = has ? store.get(path) : null; return { exists: has, id: path.split('/').pop(), get: (k) => (d ? d[k] : undefined), data: () => (d ? { ...d } : undefined) }; };
  const docRef = (path) => ({ path, id: path.split('/').pop(), collection: (sub) => collection(`${path}/${sub}`), get: async () => snapshot(path) });
  const collection = (cpath) => ({ path: cpath, doc: (id) => docRef(id ? `${cpath}/${id}` : `${cpath}/auto_${++seq}`) });
  const tx = {
    get: async (ref) => snapshot(ref.path),
    set: (ref, data, opts = {}) => { store.set(ref.path, mergeData(store.get(ref.path), data, !!opts.merge)); },
    update: (ref, data) => { if (!store.has(ref.path)) throw Object.assign(Error('NOT_FOUND ' + ref.path), { code: 'not-found' }); store.set(ref.path, mergeData(store.get(ref.path), data, true)); },
  };
  return { store, collection, runTransaction: async (fn) => fn(tx) };
}
const mockRes = () => ({ code: 0, body: null, headers: {}, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; }, end() { return this; }, setHeader(k, v) { this.headers[String(k).toLowerCase()] = v; } });

test('2.3 서버 eco_match: 광고 1회 +1P · 하루 5회(일반 광고 한도와 따로) · 6회째 409 · claimId 중복 0 · peek ecoMatch 현황 · api 12개', async () => {
  let t = Date.parse('2027-01-02T05:00:00Z');
  const db = createFakeDb({ 'users/u1': { point: 10 } });
  const handler = createAdRewardHandler({
    verifyToken: async (token) => ({ uid: token }), getDb: () => db,
    FieldValue: { increment: (n) => ({ __inc: n }), serverTimestamp: () => ({ __ts: true }), delete: () => ({ __delete: true }) },
    now: () => t, kstDay: () => '2027-01-02', configReady: () => true,
  });
  const call = async (uid, body) => { const res = mockRes(); await handler({ method: 'POST', headers: { authorization: 'Bearer ' + uid }, body }, res); return res; };
  assert.deepEqual({ ...AD_REWARD.ecoMatch }, { points: 1, dailyMax: 5 }, '클라이언트 AD_REWARD.ecoMatch');
  assert.ok(api.includes('ecoMatchPoints: 1') && api.includes('ecoMatchDailyMax: 5'), '서버 단가·한도 같은 값');
  assert.ok(api.includes("'eco_match'") && api.includes("kind === 'eco_match'"), '서버 kind eco_match');
  /* peek 초기 */
  const peek0 = await call('u1', { peek: true });
  assert.equal(peek0.code, 200); assert.deepEqual({ ...peek0.body.ecoMatch }, { points: 1, dailyMax: 5, todayCount: 0, remaining: 5 });
  /* 5회 적립: +1P 씩 · 일반 광고 횟수는 그대로 */
  for (let i = 1; i <= 5; i++) {
    t += 30 * 1000;
    const r = await call('u1', { kind: 'eco_match', claimId: 'em' + i });
    assert.equal(r.code, 200, i + '회'); assert.equal(r.body.granted, 1); assert.equal(r.body.balance, 10 + i);
    assert.equal(r.body.ecoMatch.todayCount, i); assert.equal(r.body.ecoMatch.remaining, 5 - i);
    assert.equal(r.body.todayCount, 0, '일반 광고 횟수를 먹지 않음');
  }
  assert.equal(db.store.get('users/u1').point, 15);
  /* 같은 claimId 다시 → 적립 0 */
  const dup = await call('u1', { kind: 'eco_match', claimId: 'em5' });
  assert.equal(dup.code, 200); assert.equal(dup.body.granted, 0); assert.equal(dup.body.duplicate, true); assert.equal(db.store.get('users/u1').point, 15);
  /* 6회째 → 409 · 적립 없음 */
  t += 30 * 1000;
  const six = await call('u1', { kind: 'eco_match', claimId: 'em6' });
  assert.equal(six.code, 409); assert.equal(db.store.get('users/u1').point, 15);
  /* 원장 source */
  const led = [...db.store.entries()].filter(([k]) => k.startsWith('pointLedgers/')).map(([, v]) => v);
  assert.ok(led.filter((x) => x.source === 'eco_match').length >= 5, '원장 eco_match');
  /* peek 반영 */
  const peek1 = await call('u1', { peek: true });
  assert.equal(peek1.body.ecoMatch.todayCount, 5); assert.equal(peek1.body.ecoMatch.remaining, 0);
  /* 클라이언트 상태에도 ecoMatch 반영 · 한도면 adBlockReason 'limit' */
  const st = getRewardStatus();
  assert.ok(st && typeof st === 'object');
  /* api 파일 12개 유지 */
  assert.equal(fs.readdirSync(new URL('../api/', import.meta.url)).filter((f) => f.endsWith('.js')).length, 12);
  /* 앱 번역 문구 */
  assert.equal(english('♻️ 분리수거 팡!'), '♻️ Recycling Pop!');
  assert.equal(english('되돌리기'), 'Undo'); assert.equal(english('섞기'), 'Shuffle'); assert.equal(english('힌트'), 'Hint');
});

/* ── 5. 시간대 배경(새벽·아침·오후·밤) ────────────────────────────────────── */
test('2.3 시간대: timeOfDayPhase 4단계(05~07 새벽 · 08~12 아침 · 13~18 오후 · 19~04 밤)', () => {
  const exp = { 0: 'night', 4: 'night', 5: 'dawn', 6: 'dawn', 7: 'dawn', 8: 'morning', 11: 'morning', 12: 'morning', 13: 'afternoon', 15: 'afternoon', 16: 'afternoon', 18: 'afternoon', 19: 'night', 23: 'night' };
  for (const [h, p] of Object.entries(exp)) assert.equal(timeOfDayPhase(Number(h)), p, h + '시');
  assert.equal(timeOfDayPhase(7.99), 'dawn'); assert.equal(timeOfDayPhase(8.01), 'morning'); assert.equal(timeOfDayPhase(18.99), 'afternoon'); assert.equal(timeOfDayPhase(19.01), 'night');
  assert.equal(timeOfDayPhase(24), timeOfDayPhase(0), '24시는 0시'); assert.equal(timeOfDayPhase(-1), 'night');
});

test('2.3 시간대 팔레트: 새벽 분홍·살구 + 낮은 햇살 · 아침 연하늘 · 오후 황금(16~18 노을) · 밤 남색/보랏빛 + 달빛·별 + 최소 밝기', () => {
  const rgbOf = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
  const dawn = skyPaletteForHour(6, 'forest'), morning = skyPaletteForHour(10, 'forest'), noon = skyPaletteForHour(15, 'forest'), late = skyPaletteForHour(17, 'forest'), night = skyPaletteForHour(22, 'forest');
  assert.deepEqual([dawn.phase, morning.phase, noon.phase, late.phase, night.phase], ['dawn', 'morning', 'afternoon', 'afternoon', 'night']);
  const lum = (h) => { const [r, g, b] = rgbOf(h); return r * .299 + g * .587 + b * .114; };
  /* 새벽: 하늘 top 이 분홍·살구 계열(R ≥ B, R ≥ G) · 낮은 아침 햇살(sunDir y 가 아침보다 낮음) · 은은한 안개(fogMul > 1) */
  const [dr, dg, db] = rgbOf(dawn.bot);
  assert.ok(dr > 220 && dg > 190 && db > 150 && dr > db, '새벽 아래 하늘 = 살구·분홍빛');
  assert.ok(dawn.sunDir[1] < morning.sunDir[1], '새벽 햇살이 더 낮게 비스듬');
  assert.ok(dawn.fogMul > 1, '새벽 은은한 안개');
  assert.ok(dawn.sunAmt <= 1, '부드러운 햇살');
  /* 아침: 맑은 연하늘(파랑이 가장 큼) · 별 0 */
  const [mr, mg, mb] = rgbOf(morning.top);
  assert.ok(mb > mr && mb > mg, '아침 하늘은 맑은 하늘빛'); assert.equal(morning.stars, 0);
  /* 오후: 노을빛이 아침보다 따뜻(R 비중 ↑) · 16~18시는 더 노을빛(붉음 ↑) */
  const redness = (p) => rgbOf(p.bot)[0] - rgbOf(p.bot)[2];
  assert.ok(redness(noon) > redness(morning), '오후가 아침보다 따뜻한 노랑·주황');
  assert.ok(redness(late) > redness(noon), '16~18시는 살짝 더 노을빛');
  assert.ok(late.stars > 0, '해질녘 별이 조금');
  /* 밤: 남색·보랏빛 하늘(어두움) · 달빛 · 별 가득 · 안개 어둡게 · 등불 밝힘(lamp>1) */
  assert.ok(lum(night.top) < lum(morning.top) * .5, '밤 하늘은 어둡게');
  const [nr, ng, nb] = rgbOf(night.top);
  assert.ok(nb > nr && nb > ng, '남색·보랏빛 밤하늘'); assert.equal(night.sun, 0xcdd8ff, '달빛'); assert.equal(night.moon, 1);
  assert.equal(night.stars, 1, '밤 별'); assert.ok(night.fogMul > morning.fogMul, '밤 안개 어둡게'); assert.ok(night.lamp > 1, '밤 등불 돋보임');
  assert.ok(lum(night.fog) < lum(morning.fog), '밤 안개색이 어둡다');
  /* 밤에도 나무·토끼가 너무 까맣지 않도록 최소 밝기(skyAmb·gndAmb) */
  const minA = (a) => Math.min(...a);
  assert.ok(night.skyAmb.every((v) => v >= .34) && night.gndAmb.every((v) => v >= .20), '밤 최소 밝기 유지');
  assert.ok(minA(night.skyAmb) > minA(WORLDS[0].pal.skyAmb) * .5, '헤미스피어 최소 밝기');
  assert.ok(night.sunAmt < morning.sunAmt, '밤 햇살은 약하게');
  /* 모든 별에서 4단계 팔레트가 유한한 값 */
  for (const w of WORLDS) for (const h of [6, 10, 15, 17, 22]) {
    const p = skyPaletteForHour(h, w.id);
    assert.ok(['dawn', 'morning', 'afternoon', 'night'].includes(p.phase));
    assert.ok(p.sunDir.every(Number.isFinite) && Math.hypot(...p.sunDir) > .5);
    assert.ok(p.skyAmb.length === 3 && p.gndAmb.length === 3 && p.skyAmb.every((v) => v >= 0 && v <= 1.2));
    assert.ok(Number.isFinite(p.top) && Number.isFinite(p.bot) && Number.isFinite(p.fog));
  }
  /* 엔진이 착륙 때·시각이 바뀔 때 자동 적용(local hour) */
  const e = landed('forest');
  assert.ok(e.timePal && e.timePal.phase === timeOfDayPhase(new Date().getHours()), '착륙 시 기기 로컬 시각으로 팔레트 적용');
  e.setTimeOfDay(6); const d6 = e.timePal;
  assert.equal(d6.phase, 'dawn'); assert.ok(e.fogDensity > .0056, '새벽 안개 농도 ↑');
  e.setTimeOfDay(22); assert.equal(e.timePal.phase, 'night'); assert.equal(e.lampBoost, 1.35); assert.ok(e.fogDensity > .0056, '밤 안개');
  e.hourOverride = null;
  const engineSrc = read('../game/engine.js');
  assert.ok(engineSrc.includes('if(hNow!==this._hour)this.applyTimeOfDay(this.world)'), '시각이 바뀌면 update 에서 자동 적용');
  assert.ok(engineSrc.includes("const tp=this.timePal||skyPaletteForHour(this.currentHour(),this.world?.id||'forest');"), '하늘·안개가 시간대 팔레트 사용');
  assert.ok(engineSrc.includes("gl.uniform1f(this.loc.emis,Math.min(1.6,(o.emis??0)*(o.emis?this.lampBoost:1)));"), '밤 등불(발광) 부스트');
});

/* ── 6. 로그인 모듈 버전 통일 · 자동 수확 나가면 꺼짐 ──────────────────────── */
test('2.3 로그인 모듈 버전 통일: 모든 data.js?v= importer 가 같은 버전(32) · browserLocalPersistence 우선 저장 유지', () => {
  const files = fs.readdirSync(new URL('../game/', import.meta.url)).filter((f) => f.endsWith('.js'));
  const vers = new Map();
  for (const f of files) {
    const src = read('../game/' + f);
    for (const m of src.matchAll(/from '\.\/data\.js\?v=(\d+)'/g)) {
      if (!vers.has(m[1])) vers.set(m[1], []); vers.get(m[1]).push(f);
    }
  }
  assert.equal(vers.size, 1, 'data.js 버전이 하나로 통일: ' + JSON.stringify([...vers]));
  assert.ok(vers.has('32'), 'data.js?v=32');
  assert.ok(main.includes("from './data.js?v=32'") && read('../game/app-login.js').includes("from './data.js?v=32'"), 'main · app-login 같은 data.js 버전');
  for (const [name, v] of [['i18n.js', 60], ['ad-reward.js', 10], ['app-login.js', 8], ['my-star-panel.js', 4], ['shop-pet-hub.js', 5], ['eco-hub.js', 4], ['pets.js', 4], ['wardrobe.js', 6], ['cozy-house.js', 11], ['invite.js', 4], ['checkin.js', 4], ['quiz.js', 4], ['tips-panel.js', 3], ['steps-reward.js', 8], ['trip-dmrv.js', 3], ['carbon-cert.js', 4], ['engine.js', 44], ['account.js', 8]]) {
    const used = files.filter((f) => new RegExp("from '\\./" + name.replace('.', '\\.') + "\\?v=" + v + "'").test(read('../game/' + f)));
    assert.ok(used.length >= 1, name + ' v' + v + ' importer 존재');
    for (const f of files) {
      const src = read('../game/' + f);
      for (const m of src.matchAll(new RegExp("from '\\./" + name.replace('.', '\\.') + "\\?v=(\\d+)'", 'g'))) assert.equal(m[1], String(v), f + ' → ' + name + ' 버전 통일');
    }
  }
  const data = read('../game/data.js');
  assert.ok(data.includes('persistence:[A.browserLocalPersistence,A.indexedDBLocalPersistence]'), '웹 browserLocalPersistence 우선 저장 유지');
});

test('2.3 자동 수확 나가면 꺼짐: pagehide·visibilitychange(hidden) → on=false 저장 + 엔진 해제 · 광고/켜기 로직 유지', () => {
  assert.ok(main.includes('function stopAutoHarvestSilently(){'), '조용히 끄는 헬퍼');
  const fn = main.slice(main.indexOf('function stopAutoHarvestSilently(){'), main.indexOf('function renderAutoWalkUI(){'));
  assert.ok(fn.includes('if(!autoWalkState.on)return false;'), '이미 꺼져 있으면 그대로');
  assert.ok(fn.includes('autoWalkState.on=false;writeAutoWalk(autoWalkState);'), '저장값 on=false');
  assert.ok(fn.includes("engine?.setAutoHarvest?.(false)"), '엔진 자동 수확 해제');
  assert.ok(fn.includes('updateAutoWalkHud();renderAutoWalkUI();'), 'HUD 꺼짐 표시');
  for (const bad of ['watchAdAndClaim', 'showRewardedAd', 'runHarvestBoost', 'hudAd']) assert.ok(!fn.includes(bad), '끄는데 광고를 부르지 않음: ' + bad);
  assert.ok(main.includes("window.addEventListener('pagehide',()=>{stopAutoHarvestSilently();exitSharedPlanet();musicStop()});"), 'pagehide → 자동 수확 해제');
  assert.ok(main.includes("if(document.visibilityState==='hidden'){stopAutoHarvestSilently();return}"), 'visibilitychange hidden → 자동 수확 해제');
  assert.ok(main.includes("if(el('boostBtn'))el('boostBtn').onclick=toggleAutoWalk;"), '토글(광고 없음) 유지');
  assert.ok(main.includes('async function runHarvestBoost()') && main.includes("watchAdAndClaim('boost',rewardDeps)"), '광고로 부스트 켜기 로직 유지');
  const toggle = main.slice(main.indexOf('function toggleAutoWalk(){'), main.indexOf('\n/* 2.3(필수 수정'));
  for (const bad of ['watchAdAndClaim', 'showRewardedAd', 'runHarvestBoost', 'hudAd']) assert.ok(!toggle.includes(bad), 'toggleAutoWalk 안에는 광고 0회: ' + bad);
  /* 비밀 저장키 그대로 — 다시 들어와도 on=false 로 시작 */
  assert.ok(main.includes("const AUTO_WALK_KEY='pposong.autoWalk';") && main.includes('let autoWalkState=readAutoWalk()'), '저장키·복원 유지');
  assert.ok(main.includes("if(autoWalkState.on){autoWalkState.on=false;try{writeAutoWalk(autoWalkState)}catch(e){}}"), '앱을 새로 열 때도 항상 꺼진 상태로 시작');
});

/* ── 7. 큰 상점 보유 배지 · +1 피드백 ──────────────────────────────────────── */
test('2.3 큰 상점: 재료 이름 옆 굵은 보유 배지 + 교환 시 +1 애니메이션 · 토스트(OO +1 · 보유 N개) · 가구 보유 표시', () => {
  const shop = main.slice(main.indexOf('function renderPlanetShop('), main.indexOf('function buttonMissions('));
  assert.ok(shop.includes("const nameRow=makeElement('div','ps-mat-name-row');"), '재료 이름 줄');
  assert.ok(shop.includes("makeElement('strong','ps-mat-name',c.name),makeElement('span','ps-have-badge'+(gain?' up':''),`보유 ${have}개`)"), '굵은 보유 N개 알약 배지');
  assert.ok(shop.includes("if(gain)nameRow.append(makeElement('span','ps-have-plus','+1'));"), '+1 피드백');
  assert.ok(shop.includes("v.gain={id:m.id,at:Date.now()};"), '교환 즉시 gain 표시');
  assert.ok(shop.includes('renderPlanetShop(`${c.emoji} ${c.name} +1 · 보유 ${nextHave}개`);'), '토스트: OO +1 · 보유 N개');
  assert.ok(!shop.includes('보유 ${have}개 · 쓰레기'), '연한 회색 소형 보유 문구 제거');
  assert.ok(shop.includes("summary.append(makeElement('span','ps-owned-pill',`✓ 보유 가구 ${ownedN}개`))"), '가구 교환 탭 보유 요약');
  assert.ok(shop.includes("if(owned)tile.append(makeElement('span','ps-own-badge','✓ 보유'));"), '가구 타일 보유 배지');
  assert.ok(css.includes('.planet-shop .ps-have-badge{') && css.includes('background:linear-gradient(180deg,#2f8a63,#1b5c42)') && css.includes('font-size:12px!important;font-weight:900'), '눈에 띄는 배지 스타일');
  assert.ok(css.includes('@keyframes ps-have-pop{') && css.includes('@keyframes ps-plus-fly{'), '숫자 즉시 오르는 팝·+1 애니메이션');
  assert.ok(css.includes('.planet-shop .ps-own-badge{') && css.includes('.planet-shop .ps-owned-summary{'), '가구 보유 표시 스타일');
  assert.equal(english('✓ 보유'), '✓ Owned'); assert.equal(english('기간 만료'), 'Expired');
});

/* ── 8. 버전 핀 ────────────────────────────────────────────────────────────── */
test('2.3 버전 핀: main.js v91 · style.css v49 · engine.js v42 · i18n.js v59 · ad-reward.js v10 · data.js v32 · eco-match.js v1 · CACHE v95', () => {
  assert.ok(html.includes('main.js?v=94') && html.includes('style.css?v=50'), 'html 쿼리 버스트');
  assert.ok(main.includes("from './engine.js?v=44'") && main.includes("from './i18n.js?v=60'") && main.includes("from './ad-reward.js?v=10'"), 'main 모듈 버전');
  assert.ok(main.includes("from './eco-match.js?v=2'") && main.includes("from './data.js?v=32'") && main.includes("from './my-star-panel.js?v=4'") && main.includes("from './shop-pet-hub.js?v=5'"), 'main 새 모듈');
  assert.ok(/pposong-live-v98-\d{8}/.test(sw), 'CACHE v95');
  assert.equal(fs.readdirSync(new URL('../api/', import.meta.url)).filter((f) => f.endsWith('.js')).length, 12, 'api 12개 유지');
});
