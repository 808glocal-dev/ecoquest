/* 뽀송별 1.3.0 🧠 오늘의 1줄 환경 퀴즈 — 서버 적립(kind:'quiz') 점검 (2027-01-01 · feat/fun-130)
   - 정답이면 +1P (하루 1회, 광고 없음) · 오답 409 · 오늘 문제가 아니면 409 · 두 번째 정답 409
   - claimId 멱등 · 일반 광고 횟수(count)를 소모하지 않음 · 자정이 지나면 다시 1회
   - 정답·오늘 문제는 서버가 직접 계산(클라이언트 신고를 믿지 않음) · api 함수는 기존 12개 그대로 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createAdRewardHandler } from '../api/pposong-ad-reward.js';
import { AD_REWARD } from '../game/ad-reward.js';
import { QUIZZES, QUIZ_REWARD } from '../game/quizzes.js';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');

function createFakeDb(seed = {}) {
  const store = new Map(Object.entries(seed).map(([k, v]) => [k, { ...v }]));
  let seq = 0;
  const mergeData = (prev, patch, merge) => {
    const out = merge ? { ...(prev || {}) } : {};
    for (const [k, val] of Object.entries(patch || {})) {
      if (val && typeof val === 'object' && '__inc' in val) out[k] = (Number(out[k]) || 0) + val.__inc;
      else if (val && typeof val === 'object' && '__ts' in val) out[k] = 'SERVER_TS';
      else if (val && typeof val === 'object' && '__delete' in val) delete out[k];
      else out[k] = val;
    }
    return out;
  };
  const snapshot = (path) => {
    const has = store.has(path);
    const d = has ? store.get(path) : null;
    return { exists: has, id: path.split('/').pop(), get: (k) => (d ? d[k] : undefined), data: () => (d ? { ...d } : undefined) };
  };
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
const NOW = Date.parse('2027-01-01T05:00:00Z');   /* KST 2027-01-01 14:00 → q01 */
const ledgers = (db) => [...db.store.entries()].filter(([k]) => k.startsWith('pointLedgers/')).map(([, v]) => v);
const ANSWER = (id) => QUIZZES.find(q => q.id === id).answerIndex;
const WRONG = (id) => (ANSWER(id) + 1) % QUIZZES.find(q => q.id === id).choices.length;

function setup() {
  const db = createFakeDb({ 'users/u1': { point: 0 } });
  const clock = { day: '2027-01-01', now: NOW };
  const handler = createAdRewardHandler({
    verifyToken: async (token) => ({ uid: token }),
    getDb: () => db,
    FieldValue: { increment: (n) => ({ __inc: n }), serverTimestamp: () => ({ __ts: true }), delete: () => ({ __delete: true }) },
    now: () => clock.now,
    kstDay: () => clock.day,
    configReady: () => true,
  });
  const AD_KINDS = ['ad', 'boost', 'autowalk', 'mission_double', 'trash'];
  const call = async (uid, body) => {
    const res = mockRes();
    await handler({ method: 'POST', headers: { authorization: 'Bearer ' + uid }, body }, res);
    /* 1.6.0: 광고 보상은 연속 시청 쿨타임 20초 — 다음 광고가 바로 되도록 시계를 20초 뒤로 넘깁니다 */
    if (res.code === 200 && AD_KINDS.includes(body.kind)) clock.now += 20000;
    return res;
  };
  return { db, clock, call };
}

test("퀴즈 정답(kind 'quiz'): +1P 적립 · 원장 source 'quiz' · 하루 1회 · 일반 광고 횟수(count)를 먹지 않는다", async () => {
  const { db, call } = setup();
  const r1 = await call('u1', { kind: 'quiz', claimId: 'quiz-1', quizId: 'q01', choiceIndex: ANSWER('q01') });
  assert.equal(r1.code, 200);
  assert.equal(r1.body.granted, 1, '+1P');
  assert.equal(r1.body.kind, 'quiz');
  assert.equal(r1.body.balance, 1);
  assert.equal(db.store.get('users/u1').point, 1);
  assert.equal(r1.body.quiz.todayCount, 1);
  assert.equal(r1.body.quiz.solved, true);
  assert.equal(r1.body.quiz.quizSolved, 'q01');
  const l = ledgers(db);
  assert.equal(l.length, 1);
  assert.equal(l[0].source, 'quiz');
  assert.equal(l[0].amount, 1);
  assert.equal(l[0].day, '2027-01-01');
  const daily = db.store.get('users/u1/adClaims/2027-01-01');
  assert.equal(daily.quizCount, 1);
  assert.equal(daily.quizSolved, 'q01');
  assert.equal(daily.count, 0, '일반 광고 횟수는 그대로 0');

  /* peek 에도 오늘의 퀴즈 현황(푼 문제·완료)이 보인다 */
  const peek = await call('u1', { peek: true });
  assert.equal(peek.code, 200);
  assert.deepEqual({ todayCount: peek.body.quiz.todayCount, solved: peek.body.quiz.solved, quizSolved: peek.body.quiz.quizSolved, remaining: peek.body.quiz.remaining }, { todayCount: 1, solved: true, quizSolved: 'q01', remaining: 0 });
  assert.equal(peek.body.quiz.points, 1);

  /* 같은 claimId 다시 보내도 두 번 적립하지 않는다 */
  const dup = await call('u1', { kind: 'quiz', claimId: 'quiz-1', quizId: 'q01', choiceIndex: ANSWER('q01') });
  assert.equal(dup.code, 200);
  assert.equal(dup.body.duplicate, true);
  assert.equal(dup.body.granted, 0);
  assert.equal(db.store.get('users/u1').point, 1);

  /* 다른 claimId 로 다시 정답이어도 하루 1회 → 409 */
  const again = await call('u1', { kind: 'quiz', claimId: 'quiz-2', quizId: 'q01', choiceIndex: ANSWER('q01') });
  assert.equal(again.code, 409);
  assert.match(again.body.error, /이미 받았어요/);
  assert.equal(db.store.get('users/u1').point, 1, '두 번째는 적립하지 않는다');

  /* 1.6.0: 일반 광고는 하루 20회(최대 40P) · 일반 광고 한도(20회)에 퀴즈가 끼지 않는다 */
  for (let i = 0; i < 20; i++) {
    const r = await call('u1', { kind: 'ad', claimId: 'ad-' + i });
    assert.equal(r.code, 200, 'ad ' + i);
    assert.equal(r.body.granted, 2);
  }
  assert.equal(db.store.get('users/u1').point, 1 + 40);
  const over = await call('u1', { kind: 'ad', claimId: 'ad-20' });
  assert.equal(over.code, 409, '일반 광고 21회째는 한도 초과');
});

test('오답은 409(적립 없음) · 오늘 문제가 아니면 409 · quizId 없으면 400 · 다시 정답을 보내면 그때 +1P', async () => {
  const { db, call } = setup();
  const wrong = await call('u1', { kind: 'quiz', claimId: 'w-1', quizId: 'q01', choiceIndex: WRONG('q01') });
  assert.equal(wrong.code, 409);
  assert.match(wrong.body.error, /아직 정답이 아니에요/);
  assert.equal(db.store.get('users/u1').point, 0, '오답은 적립하지 않는다');
  assert.equal(db.store.get('users/u1/adClaims/2027-01-01'), undefined, '오답은 하루 기록을 만들지 않는다');

  /* 어제·내일 문제(q02)는 오늘 문제가 아니므로 정답이어도 거절 */
  const notToday = await call('u1', { kind: 'quiz', claimId: 'w-2', quizId: 'q02', choiceIndex: ANSWER('q02') });
  assert.equal(notToday.code, 409);
  assert.match(notToday.body.error, /오늘의 퀴즈가 아니에요/);
  assert.equal(db.store.get('users/u1').point, 0);

  const missing = await call('u1', { kind: 'quiz', claimId: 'w-3' });
  assert.equal(missing.code, 400);

  /* 오답 뒤 정답 → 그때 +1P */
  const ok = await call('u1', { kind: 'quiz', claimId: 'w-4', quizId: 'q01', choiceIndex: ANSWER('q01') });
  assert.equal(ok.code, 200);
  assert.equal(ok.body.granted, 1);
  assert.equal(db.store.get('users/u1').point, 1);
});

test('KST 자정이 지나면 다음 문제(q02)로 다시 하루 1회', async () => {
  const { clock, call } = setup();
  assert.equal((await call('u1', { kind: 'quiz', claimId: 'd1', quizId: 'q01', choiceIndex: ANSWER('q01') })).code, 200);
  assert.equal((await call('u1', { kind: 'quiz', claimId: 'd1b', quizId: 'q01', choiceIndex: ANSWER('q01') })).code, 409);
  clock.day = '2027-01-02';
  /* 날이 바뀌면 어제 문제(q01)는 거절 */
  assert.equal((await call('u1', { kind: 'quiz', claimId: 'd2x', quizId: 'q01', choiceIndex: ANSWER('q01') })).code, 409);
  const next = await call('u1', { kind: 'quiz', claimId: 'd2', quizId: 'q02', choiceIndex: ANSWER('q02') });
  assert.equal(next.code, 200);
  assert.equal(next.body.granted, 1);
  assert.equal(next.body.quiz.quizSolved, 'q02');
  assert.equal(next.body.balance, 2);
});

test("단가·정답 배선: 클라이언트와 서버가 같은 값 · 서버 QUIZ_ANSWER 가 quizzes.js 정답과 30개 모두 같다 · 흑자 상한(1P≤5P)", () => {
  assert.deepEqual({ ...AD_REWARD.quiz }, { points: 1, dailyMax: 1 });
  assert.deepEqual({ ...QUIZ_REWARD }, { points: 1, dailyMax: 1 });
  const api = read('../api/pposong-ad-reward.js');
  assert(api.includes('quizPoints: 1'), '서버 +1P');
  assert(api.includes('quizDailyMax: 1'), '서버 하루 1회');
  assert(api.includes("['ad', 'autowalk', 'boost', 'mission_double', 'trash', 'quiz', 'checkin', 'eco_match']"), "kind 'quiz' 허용");
  assert(api.includes("'quiz'"), '원장 source quiz');
  assert(api.includes('QUIZ_ANSWER'), '서버가 정답을 안다');
  /* 서버 QUIZ_ANSWER 표를 읽어 30문제 정답이 quizzes.js 와 모두 같은지 */
  const block = api.slice(api.indexOf('const QUIZ_ANSWER = {'), api.indexOf('};', api.indexOf('const QUIZ_ANSWER = {')));
  const pairs = [...block.matchAll(/q(\d{2}):\s*(\d)/g)].map(m => [Number(m[1]), Number(m[2])]);
  assert.equal(pairs.length, 30, '정답 30개');
  for (const q of QUIZZES) {
    const found = pairs.find(([n]) => n === q.dayIndex);
    assert.ok(found, q.id + ' 서버 정답');
    assert.equal(found[1], q.answerIndex, q.id + ' 정답 일치');
  }
  /* 퀴즈 1P 는 광고 1회 지급 상한(5P) 안 — basePoints 계산에 quiz 가 포함 */
  assert.ok(QUIZ_REWARD.points <= 5, '1P ≤ 5P');
  assert(api.includes("kind === 'quiz' ? REWARD.quizPoints"), '상한 검사에 퀴즈 단가 포함');
  /* 서버 api 함수는 12개 그대로 */
  assert.equal(fs.readdirSync(new URL('../api/', import.meta.url)).filter(f => f.endsWith('.js')).length, 12);
});
