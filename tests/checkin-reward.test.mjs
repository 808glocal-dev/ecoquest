/* 뽀송별 1.4.0 📅 매일 출석체크(7일 스트릭) — 서버 적립(kind:'checkin') 점검 (2027-01-02 · feat/shop-pet-checkin-140)
   - 1~6일차 +1P · 7일차 +3P · 하루 1회(KST) · 연속 출석이 끊기면 1일차로 리셋 · 일반 광고 횟수(count)를 소모하지 않음
   - claimId 멱등 · 자정이 지나면 다시 1회 · 서버가 사용자 문서의 checkinLastDay·checkinStreak 로 연속 출석을 직접 셈
   - 광고 2배 보너스는 기존 kind:'ad'(+2P · 하루 5회)를 그대로 씀 · 미니 펫·옷장 가격은 서버 SHOP 표와 같음 · api 함수 12개 그대로 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createAdRewardHandler } from '../api/pposong-ad-reward.js';
import { AD_REWARD } from '../game/ad-reward.js';
import { PETS } from '../game/pets.js';
import { WARDROBE } from '../game/wardrobe.js';
import { CHECKIN_CYCLE, CHECKIN_POINTS, CHECKIN_DAY7_POINTS, CHECKIN_AS_OF, checkinReward, checkinStateFrom, prevDayString, kstDayString } from '../game/checkin.js';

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
const NOW = Date.parse('2027-01-02T05:00:00Z');   /* KST 2027-01-02 14:00 */
const ledgers = (db) => [...db.store.entries()].filter(([k]) => k.startsWith('pointLedgers/')).map(([, v]) => v);

function setup(day = '2027-01-02') {
  const db = createFakeDb({ 'users/u1': { point: 0 } });
  const clock = { day, now: NOW };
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

test("출석 1일차(kind 'checkin'): +1P · 원장 source 'checkin' · 하루 1회 · 일반 광고 횟수(count)를 먹지 않는다", async () => {
  const { db, call } = setup();
  const r1 = await call('u1', { kind: 'checkin', claimId: 'ck-1' });
  assert.equal(r1.code, 200);
  assert.equal(r1.body.granted, 1, '1일차 +1P');
  assert.equal(r1.body.kind, 'checkin');
  assert.equal(r1.body.balance, 1);
  assert.deepEqual(
    { done: r1.body.checkin.done, day: r1.body.checkin.day, streak: r1.body.checkin.streak, reward: r1.body.checkin.reward, nextDay: r1.body.checkin.nextDay, nextReward: r1.body.checkin.nextReward },
    { done: true, day: 1, streak: 1, reward: 1, nextDay: 2, nextReward: 1 }
  );
  assert.equal(r1.body.checkin.pointsPerDay, 1);
  assert.equal(r1.body.checkin.day7Points, 3);
  assert.equal(r1.body.checkin.cycleDays, 7);
  assert.equal(r1.body.todayCount, 0, '일반 광고 횟수는 그대로');
  assert.equal(db.store.get('users/u1').point, 1);
  assert.equal(db.store.get('users/u1').checkinLastDay, '2027-01-02');
  assert.equal(db.store.get('users/u1').checkinStreak, 1);
  const daily = db.store.get('users/u1/adClaims/2027-01-02');
  assert.equal(daily.checkinCount, 1);
  assert.equal(daily.checkinDay, 1);
  assert.equal(daily.count, 0);
  const l = ledgers(db);
  assert.equal(l.length, 1);
  assert.equal(l[0].source, 'checkin');
  assert.equal(l[0].amount, 1);
  assert.equal(l[0].day, '2027-01-02');

  /* peek: 오늘 출석 완료로 보인다 */
  const peek = await call('u1', { peek: true });
  assert.equal(peek.code, 200);
  assert.deepEqual(
    { done: peek.body.checkin.done, day: peek.body.checkin.day, streak: peek.body.checkin.streak, reward: peek.body.checkin.reward },
    { done: true, day: 1, streak: 1, reward: 1 }
  );

  /* 같은 claimId 다시 보내도 두 번 적립하지 않는다 */
  const dup = await call('u1', { kind: 'checkin', claimId: 'ck-1' });
  assert.equal(dup.code, 200);
  assert.equal(dup.body.duplicate, true);
  assert.equal(dup.body.granted, 0);
  assert.equal(db.store.get('users/u1').point, 1);

  /* 다른 claimId 로 다시 보내면 하루 1회 → 409 */
  const again = await call('u1', { kind: 'checkin', claimId: 'ck-2' });
  assert.equal(again.code, 409);
  assert.match(again.body.error, /이미 출석|이미 받았/);
  assert.equal(db.store.get('users/u1').point, 1);

  /* 1.6.0: 일반 광고는 하루 20회(최대 40P) · 일반 광고 한도에 출석이 끼지 않는다 */
  for (let i = 0; i < 20; i++) {
    const r = await call('u1', { kind: 'ad', claimId: 'ad-' + i });
    assert.equal(r.code, 200, 'ad ' + i);
    assert.equal(r.body.granted, 2);
    assert.equal(r.body.dailyLimit, 20, '1.6.0 하루 한도 20회');
  }
  assert.equal(db.store.get('users/u1').point, 1 + 40);
  assert.equal((await call('u1', { kind: 'ad', claimId: 'ad-20' })).code, 409, '일반 광고 21회째는 한도 초과');
});

test('1.6.0 광고 한도 20회 · 연속 시청 쿨타임 20초: 다른 claimId 라도 20초 안이면 409', async () => {
  const db = createFakeDb({ 'users/u1': { point: 0 } });
  const clock = { day: '2027-01-02', now: NOW };
  const handler = createAdRewardHandler({
    verifyToken: async (token) => ({ uid: token }),
    getDb: () => db,
    FieldValue: { increment: (n) => ({ __inc: n }), serverTimestamp: () => ({ __ts: true }), delete: () => ({ __delete: true }) },
    now: () => clock.now,
    kstDay: () => clock.day,
    configReady: () => true,
  });
  const call = async (body) => { const res = mockRes(); await handler({ method: 'POST', headers: { authorization: 'Bearer u1' }, body }, res); return res; };
  const a = await call({ kind: 'ad', claimId: 'c-1' });
  assert.equal(a.code, 200);
  const tooSoon = await call({ kind: 'ad', claimId: 'c-2' });
  assert.equal(tooSoon.code, 409, '19초 뒤 같은 시각 — 쿨타임');
  assert.match(tooSoon.body.error, /광고는 연속으로 보지 말고/);
  assert.equal(db.store.get('users/u1').point, 2, '쿨타임에는 포인트가 늘지 않는다');
  clock.now += 19000;
  assert.equal((await call({ kind: 'ad', claimId: 'c-3' })).code, 409, '19초는 아직 이르다');
  clock.now += 1000;
  const ok = await call({ kind: 'ad', claimId: 'c-4' });
  assert.equal(ok.code, 200, '20초가 지나면 다시 가능');
  assert.equal(db.store.get('users/u1').point, 4);
  /* 퀴즈·출석은 광고가 아니라 쿨타임에 걸리지 않는다 */
  const quiz = await call({ kind: 'quiz', claimId: 'q-1', quizId: 'q02', choiceIndex: 1 });
  assert.equal(quiz.code, 200, '광고 없는 퀴즈는 쿨타임과 무관');
});

test('7일 스트릭: 1~6일차 +1P · 7일차 +3P · 8일째는 1일차로 돌아가고 연속 일수는 이어진다', async () => {
  const { db, clock, call } = setup('2027-01-02');
  const days = ['2027-01-02', '2027-01-03', '2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08'];
  const expect = [
    { granted: 1, day: 1, streak: 1 }, { granted: 1, day: 2, streak: 2 }, { granted: 1, day: 3, streak: 3 },
    { granted: 1, day: 4, streak: 4 }, { granted: 1, day: 5, streak: 5 }, { granted: 1, day: 6, streak: 6 },
    { granted: 3, day: 7, streak: 7 },
  ];
  for (let i = 0; i < days.length; i++) {
    clock.day = days[i];
    const r = await call('u1', { kind: 'checkin', claimId: 'streak-' + i });
    assert.equal(r.code, 200, days[i]);
    assert.equal(r.body.granted, expect[i].granted, days[i] + ' 보상');
    assert.equal(r.body.checkin.day, expect[i].day, days[i] + ' 칸');
    assert.equal(r.body.checkin.streak, expect[i].streak, days[i] + ' 연속');
    assert.equal(r.body.checkin.reward, expect[i].granted, days[i] + ' reward');
    assert.equal(db.store.get('users/u1/adClaims/' + days[i]).checkinDay, expect[i].day);
  }
  assert.equal(db.store.get('users/u1').point, 6 * 1 + 3, '6일 + 7일차 3P = 9P');

  /* 8일째: 새 바퀴 1일차(+1P)이지만 연속 일수는 8일 */
  clock.day = '2027-01-09';
  const before = await call('u1', { peek: true });
  assert.deepEqual(
    { done: before.body.checkin.done, day: before.body.checkin.day, streak: before.body.checkin.streak, reward: before.body.checkin.reward, nextDay: before.body.checkin.nextDay, nextReward: before.body.checkin.nextReward },
    { done: false, day: 1, streak: 7, reward: 1, nextDay: 1, nextReward: 1 }
  );
  const r8 = await call('u1', { kind: 'checkin', claimId: 'streak-7' });
  assert.equal(r8.code, 200);
  assert.equal(r8.body.granted, 1);
  assert.equal(r8.body.checkin.day, 1);
  assert.equal(r8.body.checkin.streak, 8);
  assert.equal(r8.body.checkin.nextDay, 2);
  assert.equal(db.store.get('users/u1').point, 10);
  assert.equal(ledgers(db).filter(x => x.source === 'checkin').length, 8);
});

test('하루를 건너뛰면 1일차로 리셋 · KST 자정이 지나면 다시 1회', async () => {
  const { db, clock, call } = setup('2027-02-01');
  assert.equal((await call('u1', { kind: 'checkin', claimId: 'a1' })).code, 200);
  clock.day = '2027-02-02';
  assert.equal((await call('u1', { kind: 'checkin', claimId: 'a2' })).code, 200);
  assert.equal(db.store.get('users/u1').checkinStreak, 2);

  /* 2/3 을 건너뛰고 2/4 에 열면 peek 부터 1일차로 보인다 */
  clock.day = '2027-02-04';
  const peek = await call('u1', { peek: true });
  assert.deepEqual(
    { done: peek.body.checkin.done, day: peek.body.checkin.day, streak: peek.body.checkin.streak, reward: peek.body.checkin.reward },
    { done: false, day: 1, streak: 0, reward: 1 }
  );
  const r = await call('u1', { kind: 'checkin', claimId: 'a4' });
  assert.equal(r.code, 200);
  assert.equal(r.body.granted, 1);
  assert.equal(r.body.checkin.day, 1);
  assert.equal(r.body.checkin.streak, 1, '건너뛰었으니 1일차로 리셋');
  assert.equal(db.store.get('users/u1').checkinLastDay, '2027-02-04');

  /* 같은 날 다시는 409 */
  assert.equal((await call('u1', { kind: 'checkin', claimId: 'a4b' })).code, 409);
  /* 자정이 지나면 다시 1회 */
  clock.day = '2027-02-05';
  const next = await call('u1', { kind: 'checkin', claimId: 'a5' });
  assert.equal(next.code, 200);
  assert.equal(next.body.checkin.day, 2);
  assert.equal(next.body.checkin.streak, 2);
});

test('화면 계산(로컬 사본)이 서버와 같은 식: 하루 경계·7일 바퀴·건너뛰기 리셋 · 7일 보상 3P', async () => {
  assert.equal(prevDayString('2027-03-01'), '2027-02-28');
  assert.equal(prevDayString('2027-01-01'), '2026-12-31');
  assert.equal(checkinReward(1), 1);
  assert.equal(checkinReward(6), 1);
  assert.equal(checkinReward(7), 3);
  assert.equal(kstDayString(new Date('2027-01-01T15:30:00Z')), '2027-01-02', 'UTC 15:30 = KST 다음 날 00:30');

  /* 서버와 로컬 계산을 같은 날 순서로 나란히 비교 */
  const { clock, call } = setup('2027-01-10');
  const local = { lastDay: '', streak: 0 };
  const days = ['2027-01-10', '2027-01-11', '2027-01-12', '2027-01-13', '2027-01-14', '2027-01-15', '2027-01-16', '2027-01-17', '2027-01-19'];
  let n = 0;
  for (const day of days) {
    clock.day = day;
    const peek = await call('u1', { peek: true });
    const mine = checkinStateFrom(local, day);
    assert.equal(peek.body.checkin.done, mine.done, day + ' done');
    assert.equal(peek.body.checkin.day, mine.day, day + ' day');
    assert.equal(peek.body.checkin.streak, mine.streak, day + ' streak');
    assert.equal(peek.body.checkin.reward, mine.reward, day + ' reward');
    assert.equal(peek.body.checkin.nextDay, mine.nextDay, day + ' nextDay');
    assert.equal(peek.body.checkin.nextReward, mine.nextReward, day + ' nextReward');
    const r = await call('u1', { kind: 'checkin', claimId: 'mirror-' + (n++) });
    assert.equal(r.code, 200, day);
    local.lastDay = day;
    local.streak = r.body.checkin.streak;
    const after = checkinStateFrom(local, day);
    assert.equal(after.done, true);
    assert.equal(after.day, r.body.checkin.day, day + ' 받은 뒤 칸');
    assert.equal(after.reward, r.body.granted, day + ' 받은 보상');
  }
});

test("단가·배선: 클라이언트와 서버가 같은 값 · 광고 2배는 기존 kind:'ad' · api 12개 그대로", () => {
  assert.deepEqual({ ...AD_REWARD.checkin }, { points: 1, day7Points: 3, cycleDays: 7, dailyMax: 1 });
  assert.equal(CHECKIN_CYCLE, 7);
  assert.equal(CHECKIN_POINTS, 1);
  assert.equal(CHECKIN_DAY7_POINTS, 3);
  assert.equal(CHECKIN_AS_OF, '2027-01-02');
  assert.ok(CHECKIN_DAY7_POINTS <= 5, '7일차 3P 도 광고 1회 지급 상한(5P) 안');

  assert.equal(AD_REWARD.dailyLimit, 20, '1.6.0: 광고 하루 한도 5 → 20회');
  assert.equal(AD_REWARD.adCooldownSec, 20, '1.6.0: 연속 시청 쿨타임 20초');
  const api = read('../api/pposong-ad-reward.js');
  assert(api.includes('dailyLimit: 20'), '서버 하루 한도 20회');
  assert(api.includes('adCooldownSec: 20'), '서버 쿨타임 20초');
  assert(api.includes('checkinPoints: 1'), '서버 1일차 +1P');
  assert(api.includes('checkinDay7Points: 3'), '서버 7일차 +3P');
  assert(api.includes('checkinDailyMax: 1'), '서버 하루 1회');
  assert(api.includes("'checkin', 'eco_match']"), "kind 'checkin' 허용(2.3에서 분리수거 팡 eco_match 추가)");
  assert(api.includes("'checkin'"), '원장 source checkin');
  assert(api.includes('checkinLastDay') && api.includes('checkinStreak'), '서버가 연속 출석을 사용자 문서에 기록');
  assert(api.includes('checkinView') && api.includes('prevDayStr'), '서버가 연속 출석·하루 경계를 직접 계산');

  const ui = read('../game/checkin.js');
  assert.ok(ui.includes('claimCheckin'), '출석 적립은 서버 kind:checkin');
  assert.ok(ui.includes("watchAdAndClaim('ad'"), '광고 2배는 기존 kind:ad 재사용');
  assert.ok(ui.includes('adRewardAvailable()'), '웹에서는 안내만');
  assert.ok(ui.includes('CHECKIN_CYCLE = 7') || ui.includes('CHECKIN_CYCLE'), '7일 스트릭');
  const hub = read('../game/shop-pet-hub.js');
  assert.ok(hub.includes('📅 출석체크') && hub.includes('🐾 펫 입양') && hub.includes('👟 신발·옷장'), '허브 3탭');
  const main = read('../game/main.js');
  assert.ok(main.includes('mountShopPetHub'), 'main.js 허브 마운트');
  assert.ok(main.includes('🛍️ 출석 · 펫 · 옷장'), '가방 맨 위 진입 카드');
  assert.ok(!main.includes('data-panel="shoppet"'), '하단 탭바는 5개 유지(허브는 진입 카드로)');
  const index = read('../game/index.html');
  assert.equal((index.match(/class="dock"/g) || []).length, 5, '하단 독 5개 그대로');

  /* 미니 펫·옷장 가격이 서버 SHOP 표와 같다 */
  const block = api.slice(api.indexOf('const SHOP = {'), api.indexOf('};', api.indexOf('const SHOP = {')));
  const shop = new Map([...block.matchAll(/'([a-z-]+)':\s*\{\s*name:\s*'([^']+)',\s*price:\s*(\d+)\s*\}/g)].map(m => [m[1], { name: m[2], price: Number(m[3]) }]));
  assert.equal(PETS.length, 6);
  for (const p of PETS) {
    assert.ok(shop.has(p.id), '서버 SHOP 에 펫 ' + p.id);
    assert.equal(shop.get(p.id).price, p.price, p.id + ' 가격 일치');
    assert.equal(shop.get(p.id).name, p.name, p.id + ' 이름 일치');
  }
  assert.equal(WARDROBE.length, 17);
  for (const w of WARDROBE) {
    assert.ok(shop.has(w.id), '서버 SHOP 에 옷 ' + w.id);
    assert.equal(shop.get(w.id).price, w.price, w.id + ' 가격 일치');
    assert.equal(shop.get(w.id).name, w.name, w.id + ' 이름 일치');
  }
  /* 서버 api 함수는 12개 그대로 */
  assert.equal(fs.readdirSync(new URL('../api/', import.meta.url)).filter(f => f.endsWith('.js')).length, 12);
});
