/* 뽀송별 1.3.0 💡 정보 — 돈 되는 혜택 10선 · 헷갈리는 분리배출 20선 점검 (2027-01-01) */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MONEY_BENEFITS, RECYCLING_TIPS, TIPS_AS_OF, TIPS_LABEL_AS_OF, TIP_FILTERS, BIN_LABELS, TRASH_TIP_LINKS, benefitText, tipText, tipForTrash, binOf, checkNote, isOfficial, filterTips } from '../game/eco-tips.js';

test('혜택 10 · 분리배출 20: id 유일 · 필수 필드 · 출처 https · 2027-01-01 기준', () => {
  assert.equal(MONEY_BENEFITS.length, 10);
  assert.equal(RECYCLING_TIPS.length, 20);
  assert.equal(TIPS_AS_OF, '2027-01-01');
  assert.equal(TIPS_LABEL_AS_OF, '2027-01-01 기준');
  assert.equal(new Set(MONEY_BENEFITS.map(b => b.id)).size, 10);
  assert.equal(new Set(RECYCLING_TIPS.map(t => t.id)).size, 20);
  assert.deepEqual(MONEY_BENEFITS.map(b => b.rank).sort((a, b) => a - b), Array.from({ length: 10 }, (_, i) => i + 1));
  assert.deepEqual(RECYCLING_TIPS.map(t => t.id), Array.from({ length: 20 }, (_, i) => 'tip-' + String(i + 1).padStart(2, '0')));

  for (const b of MONEY_BENEFITS) {
    for (const k of ['name', 'headline', 'howMuch', 'howTo', 'period', 'caveats', 'verification', 'sourceUrl', 'sourceNote']) assert.ok(b[k] && String(b[k]).length > 1, b.id + ' ' + k);
    assert.ok(b.sourceUrl.startsWith('https://'), b.id + ' 출처 https');
    assert.ok(/^(공식 확인|보도)/.test(b.verification), b.id + ' verification 허용값');
    /* English 번역 6개 필드 모두 */
    for (const k of ['name', 'headline', 'howMuch', 'howTo', 'period', 'caveats']) assert.ok(b.en && b.en[k], b.id + ' en.' + k);
  }
  for (const t of RECYCLING_TIPS) {
    for (const k of ['item', 'verdict', 'answer', 'commonMistake', 'detail', 'sourceUrl', 'sourceNote']) assert.ok(t[k] && String(t[k]).length > 1, t.id + ' ' + k);
    assert.ok(t.sourceUrl.startsWith('https://'), t.id + ' 출처 https');
    for (const k of ['item', 'verdict', 'answer', 'commonMistake', 'detail']) assert.ok(t.en && t.en[k], t.id + ' en.' + k);
  }
});

test('확인 안 된 부분은 솔직하게 확인 필요로 표시한다(2027-01-01 기준)', () => {
  const flagged = MONEY_BENEFITS.filter(b => !isOfficial(b.verification) || !!checkNote(b.verification));
  assert.equal(flagged.length, 5, '확인 필요 배지 5건(공식 확인이 아니거나 괄호에 조건)');
  assert.deepEqual(flagged.map(b => b.id), ['benefit-03', 'benefit-04', 'benefit-05', 'benefit-06', 'benefit-07']);
  const byId = (id) => MONEY_BENEFITS.find(b => b.id === id);
  assert.match(checkNote(byId('benefit-04').verification), /미확인/);
  assert.match(checkNote(byId('benefit-03').verification), /미확인/);
  assert.ok(checkNote(byId('benefit-05').verification).includes('변동'));
  assert.ok(checkNote(byId('benefit-07').verification).includes('보도 기준'));
  for (const id of ['benefit-01', 'benefit-02', 'benefit-08', 'benefit-09', 'benefit-10']) {
    assert.equal(isOfficial(byId(id).verification), true, id);
    assert.equal(checkNote(byId(id).verification), '', id + ' 확인 필요 없음');
  }
  /* README §7 의 미확인 4가지가 데이터 안에 솔직한 문구로 남아 있다 */
  const all = MONEY_BENEFITS.map(b => JSON.stringify(b)).join(' ');
  assert.ok(all.includes('2027년 연장') && all.includes('미확인'), '서울시 개인컵 2027 연장 미확인');
  assert.ok(all.includes('온라인 신청'), '에너지캐시백 온라인 신청 재개 미확인');
  assert.ok(all.includes('2027년 단가는 2027-01-01 기준 바뀐다는 공지가 없'), '탄소중립포인트 2027 단가');
  assert.ok(all.includes('청년'), '모두의 카드 청년 기준 나이 앱 확인');
  /* 탄소중립포인트 에너지 2027 종료 · 1회용컵 보증금 제주·세종만 — 2027 기준 문구가 데이터에 있다 */
  assert.ok(byId('benefit-02').period.includes('2027-01-01'));
  assert.ok(byId('benefit-06').name.includes('제주') && byId('benefit-06').name.includes('세종'));
  assert.ok(byId('benefit-03').period.includes('2027'));
});

test('분리배출 갈래(글자 배지)와 줍깅 연결(paper_cup·snack_bag·glass_bottle → 팁 03·12·19)', () => {
  assert.deepEqual({ ...TRASH_TIP_LINKS }, { paper_cup: 'tip-03', snack_bag: 'tip-12', glass_bottle: 'tip-19' });
  assert.equal(tipForTrash('paper_cup').id, 'tip-03');
  assert.equal(tipForTrash('snack_bag').id, 'tip-12');
  assert.equal(tipForTrash('glass_bottle').id, 'tip-19');
  assert.equal(tipForTrash('cola_can'), null);
  const bins = RECYCLING_TIPS.map(t => binOf(t));
  assert.ok(bins.every(b => b && BIN_LABELS[b]), '모든 팁에 갈래 배지');
  const byId = (id) => RECYCLING_TIPS.find(t => t.id === id);
  assert.equal(binOf(byId('tip-01')), 'bag', '영수증 → 종량제');
  assert.equal(binOf(byId('tip-03')), 'recycle', '종이컵 → 종이류(괄호 조건은 빼고)');
  assert.equal(binOf(byId('tip-04')), 'dedicated', '우유팩 → 종이팩 전용 수거함');
  assert.equal(binOf(byId('tip-13')), 'bag', '칫솔 → 종량제');
  assert.equal(binOf(byId('tip-16')), 'dedicated', '폐건전지 → 전용 수거함');
  assert.equal(binOf(byId('tip-19')), 'mixed', '깨진 유리 → 경우에 따라');
  /* 배지는 색이 아니라 글자를 함께 적는다 */
  for (const [k, v] of Object.entries(BIN_LABELS)) { assert.ok(v.label.length > 1, k + ' label'); assert.ok(v.labelEn && !/[가-힣]/.test(v.labelEn), k + ' labelEn'); }
  assert.ok(TIP_FILTERS.every(f => f.id && f.label && f.labelEn));
});

test('검색·갈래 필터: filterTips 가 혜택/분리배출을 거른다', () => {
  assert.equal(filterTips({}).benefits.length, 10);
  assert.equal(filterTips({}).tips.length, 20);
  assert.equal(filterTips({ filter: 'money' }).tips.length, 0);
  assert.equal(filterTips({ filter: 'money' }).benefits.length, 10);
  assert.equal(filterTips({ filter: 'bag' }).benefits.length, 0);
  assert.ok(filterTips({ filter: 'bag' }).tips.every(t => binOf(t) === 'bag'));
  const search = filterTips({ query: '우유팩' });
  assert.ok(search.tips.some(t => t.id === 'tip-04'));
  assert.ok(filterTips({ query: '캐시백' }).benefits.some(b => b.id === 'benefit-03'));
  assert.equal(filterTips({ query: 'zzzz-no-such-thing' }).tips.length, 0);
  /* 영어 검색도 된다 */
  assert.ok(filterTips({ query: 'toothbrush' }).tips.some(t => t.id === 'tip-13'));
});

test('화면 문구: 언어에 맞는 필드를 돌려준다', () => {
  const b = MONEY_BENEFITS[0];
  assert.equal(benefitText(b, 'ko').name, b.name);
  assert.equal(benefitText(b, 'en').name, b.en.name);
  assert.equal(benefitText(b, 'en').howMuch, b.en.howMuch);
  const t = RECYCLING_TIPS[0];
  assert.equal(tipText(t, 'ko').item, t.item);
  assert.equal(tipText(t, 'en').item, t.en.item);
  const ui = fs.readFileSync(new URL('../game/tips-panel.js', import.meta.url), 'utf8');
  assert.ok(ui.includes('2027-01-01 기준') || ui.includes('TIPS_LABEL_AS_OF'), '카드마다 기준일');
  assert.ok(ui.includes('확인 필요'), '확인 필요 배지');
  assert.ok(ui.includes('tips-search') && ui.includes('tips-filters'), '검색·갈래 필터 UI');
  assert.ok(ui.includes("onDidIt(tip)"), '해봤어요 → 요정 대사');
});
