/* 뽀송별 1.3.0 🧠 오늘의 1줄 환경 퀴즈 데이터 점검 (2027-01-01 · feat/fun-130) */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { QUIZZES, QUIZ_CATEGORIES, QUIZ_REWARD, QUIZ_AS_OF, QUIZ_CATEGORY_EN, getTodayQuiz, dayQuizIndex, dayOfYearKst, kstDayString, quizById, quizText } from '../game/quizzes.js';

test('퀴즈 30문제: dayIndex 1~30 연속 · id 유일 · 보기·정답 범위 · 카테고리 5종 · 출처 https · 보상 1P · 광고 재도전', () => {
  assert.equal(QUIZZES.length, 30);
  assert.equal(QUIZ_CATEGORIES.length, 5);
  assert.equal(new Set(QUIZZES.map(q => q.id)).size, 30);
  assert.deepEqual(QUIZZES.map(q => q.dayIndex).sort((a, b) => a - b), Array.from({ length: 30 }, (_, i) => i + 1));
  assert.equal(QUIZ_AS_OF, '2027-01-01');
  assert.deepEqual({ ...QUIZ_REWARD }, { points: 1, dailyMax: 1 });
  for (const q of QUIZZES) {
    assert.equal(q.id, 'q' + String(q.dayIndex).padStart(2, '0'), q.id);
    assert.ok(q.question.length > 5, q.id + ' 문제');
    assert.ok(Array.isArray(q.choices) && q.choices.length >= 2 && q.choices.length <= 3, q.id + ' 보기 2~3개');
    assert.ok(Number.isInteger(q.answerIndex) && q.answerIndex >= 0 && q.answerIndex < q.choices.length, q.id + ' 정답 범위');
    assert.ok(q.explainShort.length > 5, q.id + ' 해설');
    assert.ok(q.sourceUrl.startsWith('https://'), q.id + ' 출처 https');
    assert.ok(q.sourceNote, q.id + ' 출처 메모');
    assert.ok(QUIZ_CATEGORIES.includes(q.category), q.id + ' 카테고리');
    assert.equal(q.rewardPoint, 1, q.id + ' 보상 1P');
    assert.equal(q.retryWithAd, true, q.id + ' 광고 재도전');
    /* English 번역도 빠진 곳 없이 */
    assert.ok(q.en && q.en.question && q.en.explainShort, q.id + ' en');
    assert.equal(q.en.choices.length, q.choices.length, q.id + ' en 보기 수');
    assert.ok(QUIZ_CATEGORY_EN[q.category], q.id + ' 카테고리 en');
  }
});

test('하루 1문제: KST 연중 일수 → ((doy-1)%30)+1 · 30일 주기로 돌아온다', () => {
  assert.equal(kstDayString(new Date('2027-01-01T12:00:00+09:00')), '2027-01-01');
  assert.equal(dayOfYearKst(new Date('2027-01-01T00:00:00+09:00')), 1);
  assert.equal(dayOfYearKst(new Date('2027-01-31T23:00:00+09:00')), 31);
  assert.equal(dayQuizIndex(new Date('2027-01-01T12:00:00+09:00')), 1);
  assert.equal(dayQuizIndex(new Date('2027-01-30T12:00:00+09:00')), 30);
  assert.equal(dayQuizIndex(new Date('2027-01-31T12:00:00+09:00')), 1, '31일째는 다시 1번');
  const ids = [];
  for (let d = 1; d <= 30; d++) {
    const day = String(d).padStart(2, '0');
    const q = getTodayQuiz(new Date(`2027-01-${day}T12:00:00+09:00`));
    ids.push(q.id);
  }
  assert.deepEqual(ids, QUIZZES.map(q => q.id), '30일 동안 30문제를 한 번씩');
  /* 한국 시간 기준 — UTC로는 전날이어도 KST가 다음 날이면 다음 날 문제 */
  assert.equal(getTodayQuiz(new Date('2027-01-01T15:30:00Z')).id, 'q02', 'UTC 15:30 = KST 00:30 (1/2) → q02');
  assert.equal(quizById('q05').dayIndex, 5);
  assert.equal(quizById('nope'), null);
});

test('화면 문구: 한국어/영어를 언어에 맞게 고른다', () => {
  const q = QUIZZES[0];
  const ko = quizText(q, 'ko');
  const en = quizText(q, 'en');
  assert.equal(ko.question, q.question);
  assert.equal(en.question, q.en.question);
  assert.deepEqual(en.choices, q.en.choices);
  assert.equal(en.explainShort, q.en.explainShort);
  assert.deepEqual(quizText(q), ko, '기본은 한국어');
});

test('배선: 퀴즈 UI·허브가 quizzes.js 를 쓰고, 광고 재도전은 기존 kind:ad 를 쓴다 — 새 api 파일 없음', () => {
  const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
  const quiz = read('../game/quiz.js');
  const hub = read('../game/eco-hub.js');
  const main = read('../game/main.js');
  assert.ok(quiz.includes("from './quizzes.js?v=1'"), 'quiz.js 가 quizzes.js 를 부른다');
  assert.ok(quiz.includes('claimQuizAnswer') && quiz.includes('getTodayQuiz'), '오늘의 문제 + 서버 채점');
  assert.ok(quiz.includes("watchAdAndClaim('ad'"), '틀렸을 때 광고는 기존 kind:ad 재사용');
  assert.ok(quiz.includes('adRewardAvailable()'), '웹에서는 안내만');
  assert.ok(hub.includes('mountQuizPanel') && hub.includes('mountTipsPanel') && hub.includes('mountMyStarPanel'), '허브 3탭');
  assert.ok(main.includes("mountEcoHub(el('panelBody')"), 'main.js 허브 마운트');
  assert.ok(main.includes('📚 오늘의 퀴즈 · 팁'), '미션 맨 위 진입 카드');
  assert.ok(!main.includes('data-panel="hub"'), '하단 탭바는 5개 유지(허브는 진입 카드로)');
  const apiFiles = fs.readdirSync(new URL('../api/', import.meta.url)).filter(f => f.endsWith('.js'));
  assert.equal(apiFiles.length, 12, 'Vercel 서버리스 함수 12개 유지 — 새 api 파일 금지');
});
