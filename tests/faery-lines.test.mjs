/* 뽀송별 1.3.0 🎮 요정 감성 대사 20개 점검 (2027-01-01) */
import test from 'node:test';
import assert from 'node:assert/strict';
import { FAERIES } from '../game/faeries.js';
import { FAERY_LINES, FAERIE_LINE_BY_FAERIE, lineById, faerieOfLine, lineForEvent, readFaeryLines, noteFaeryLine, noteFaeryEvent, todayFaeryLine, lineText } from '../game/faery-lines.js';

test('대사 20개의 faeryId 가 실제 요정 16종(FAERIES)의 id 에 모두 존재 · 한 줄·영문 번역·중복 없음', () => {
  assert.equal(FAERY_LINES.length, 20);
  assert.equal(new Set(FAERY_LINES.map(l => l.id)).size, 20);
  assert.equal(new Set(FAERY_LINES.map(l => l.text)).size, 20);
  const ids = new Set(FAERIES.map(f => f.id));
  for (const l of FAERY_LINES) {
    assert.ok(ids.has(l.faeryId), l.id + ' 지어낸 요정 없음: ' + l.faeryId);
    assert.ok(l.when && l.when.length > 2, l.id + ' 언제');
    assert.ok(l.text.length > 5, l.id + ' 대사');
    assert.ok(l.en && l.en.length > 5 && !/[가-힣]/.test(l.en), l.id + ' en');
    assert.ok(faerieOfLine(l), l.id + ' 요정 연결');
  }
  /* 16종 중 대사가 붙은 요정은 모두 실제 도감의 요정 */
  for (const f of Object.keys(FAERIE_LINE_BY_FAERIE)) assert.ok(ids.has(f), f);
  assert.equal(lineById('L11').faeryId, 'sprout', '새싹 요정 첫 만남 대사');
  assert.equal(lineById('nope'), null);
});

test('하루 한 번 규칙: 같은 대사는 하루에 한 번, 날이 바뀌면 다시 · 오늘 마지막 대사가 카드에 보인다', () => {
  const bag = {};
  const a = noteFaeryLine(bag, 'L15', '2027-01-01');
  assert.equal(a.id, 'L15');
  assert.equal(bag.faeryLines.day, '2027-01-01');
  assert.deepEqual(bag.faeryLines.shown, ['L15']);
  assert.equal(noteFaeryLine(bag, 'L15', '2027-01-01'), null, '같은 날 두 번째는 null');
  assert.deepEqual(bag.faeryLines.shown, ['L15'], '중복 기록 없음');
  const b = noteFaeryLine(bag, 'L17', '2027-01-01');
  assert.equal(b.id, 'L17');
  assert.equal(todayFaeryLine(bag, '2027-01-01').id, 'L17', '오늘 마지막으로 띄운 대사');
  assert.equal(todayFaeryLine(bag, '2027-01-02'), null, '다른 날에는 안 보임');
  /* 날이 바뀌면 다시 띄울 수 있고, 그날의 shown 은 새로 시작 */
  const c = noteFaeryLine(bag, 'L15', '2027-01-02');
  assert.equal(c.id, 'L15');
  assert.deepEqual(readFaeryLines(bag).shown, ['L15']);
  assert.equal(noteFaeryLine(bag, 'L99', '2027-01-02'), null, '없는 대사는 무시');
  assert.equal(lineText(a, 'ko'), a.text);
  assert.equal(lineText(a, 'en'), a.en);
});

test('순간별 대사 배정: 걸음·밤·팁 해봤어요·퀴즈·미션(요정별)·첫 만남·세 번째 만남·줍깅 완주·무지개·단계 상승·박수', () => {
  assert.equal(lineForEvent('steps:1000'), 'L01');
  assert.equal(lineForEvent('steps:5000'), 'L02');
  assert.equal(lineForEvent('steps:noon'), 'L20');
  assert.equal(lineForEvent('night:evening'), 'L03');
  assert.equal(lineForEvent('night:late'), 'L04');
  assert.equal(lineForEvent('tip:done'), 'L05');
  assert.equal(lineForEvent('clap'), 'L14');
  assert.equal(lineForEvent('trash:round'), 'L15');
  assert.equal(lineForEvent('team:rainbow'), 'L16');
  assert.equal(lineForEvent('stage:up'), 'L18');
  assert.equal(lineForEvent('quiz', { firstCorrect: true, question: '아무거나' }), 'L17', '첫 정답은 별빛 요정');
  assert.equal(lineForEvent('quiz', { firstCorrect: false, question: '텀블러를 가져가면?' }), 'L06', '장바구니·개인컵 퀴즈는 장바구니 요정');
  assert.equal(lineForEvent('quiz', { firstCorrect: false, question: '온실가스가 아닌 것은?' }), null, '맞는 대사가 없으면 비운다');
  assert.equal(lineForEvent('mission', { faeryId: 'tumbler', isNew: false, count: 1 }), 'L08');
  assert.equal(lineForEvent('mission', { faeryId: 'greenbite', count: 1 }), 'L09');
  assert.equal(lineForEvent('mission', { faeryId: 'sprout', isNew: true, count: 1 }), 'L11', '새싹 요정 첫 만남');
  assert.equal(lineForEvent('mission', { faeryId: 'sprout', isNew: false, count: 2 }), null);
  assert.equal(lineForEvent('mission', { faeryId: 'tumbler', isNew: false, count: 3 }), 'L13', '같은 요정 3번째 만남');
  assert.equal(lineForEvent('mission', { faeryId: 'step', count: 1 }), null, '대사가 없는 요정은 지어내지 않음');
  /* 이벤트로 기록 */
  const bag = {};
  const line = noteFaeryEvent(bag, 'trash:round', null, '2027-01-01');
  assert.equal(line.id, 'L15');
  assert.equal(todayFaeryLine(bag, '2027-01-01').id, 'L15');
});
