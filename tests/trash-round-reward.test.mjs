/* 뽀송별 쓰레기 줍깅 한 바퀴 보상 점검 (2027-01-01 · 1.2.0 · feat/team-steps-120)
   사용자 확정: "쓰레기 줍깅 10번하면 광고 한번 보고 포인트 줘"
   - 10/10 완주 → '광고 보고 +2P 받기' 버튼 → 광고 시청·종료 뒤에만 서버(kind:'trash')가 +2P 적립
   - 하루 3회 한도(일반 광고 5회 한도와 따로) · claimId 중복 제거 · 광고 1회 2P(흑자 단가)
   - 기존 api/pposong-ad-reward.js 한 함수 안에서 처리(Vercel 12함수 유지) */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createAdRewardHandler } from '../api/pposong-ad-reward.js';
import { AD_REWARD } from '../game/ad-reward.js';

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
const NOW = Date.parse('2027-01-01T05:00:00Z');   /* KST 2027-01-01 14:00 */
const ledgers = (db) => [...db.store.entries()].filter(([k]) => k.startsWith('pointLedgers/')).map(([, v]) => v);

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

test('광고 1회 시청(kind trash): +2P 적립 · 원장 trash_round · 하루 3회 한도 · claimId 중복 방지', async () => {
  const { db, call } = setup();
  const r1 = await call('u1', { kind: 'trash', claimId: 't-1' });
  assert.equal(r1.code, 200);
  assert.equal(r1.body.granted, 2, '+2P');
  assert.equal(r1.body.kind, 'trash');
  assert.equal(r1.body.balance, 2);
  assert.equal(db.store.get('users/u1').point, 2);
  assert.deepEqual(r1.body.trashRound, { points: 2, dailyMax: 3, todayCount: 1, remaining: 2 });
  const l = ledgers(db);
  assert.equal(l.length, 1);
  assert.equal(l[0].source, 'trash_round');
  assert.equal(l[0].amount, 2);
  assert.equal(l[0].claimId, 't-1');
  assert.equal(l[0].day, '2027-01-01');

  /* 같은 claimId 다시 보내도 두 번 적립하지 않는다 */
  const dup = await call('u1', { kind: 'trash', claimId: 't-1' });
  assert.equal(dup.code, 200);
  assert.equal(dup.body.duplicate, true);
  assert.equal(dup.body.granted, 0);
  assert.equal(db.store.get('users/u1').point, 2);

  /* peek 에도 오늘 줍깅 보상 현황이 보인다 */
  const peek = await call('u1', { peek: true });
  assert.equal(peek.code, 200);
  assert.deepEqual(peek.body.trashRound, { points: 2, dailyMax: 3, todayCount: 1, remaining: 2 });

  /* 2·3번째 → +6P, 4번째는 한도 초과 409 */
  await call('u1', { kind: 'trash', claimId: 't-2' });
  const r3 = await call('u1', { kind: 'trash', claimId: 't-3' });
  assert.equal(r3.body.granted, 2);
  assert.equal(r3.body.balance, 6);
  assert.equal(r3.body.trashRound.todayCount, 3);
  assert.equal(r3.body.trashRound.remaining, 0);
  const r4 = await call('u1', { kind: 'trash', claimId: 't-4' });
  assert.equal(r4.code, 409);
  assert.match(r4.body.error, /쓰레기 줍깅 보상/);
  assert.equal(db.store.get('users/u1').point, 6, '한도 초과는 적립하지 않는다');
});

test('줍깅 보상(하루 3회)은 일반 광고(하루 20회) 한도와 따로 센다', async () => {
  const { db, call } = setup();
  for (let i = 0; i < 3; i++) {
    const r = await call('u1', { kind: 'trash', claimId: 'tr-' + i });
    assert.equal(r.code, 200);
  }
  const daily = db.store.get('users/u1/adClaims/2027-01-01');
  assert.equal(daily.trashCount, 3);
  assert.equal(daily.count, 0, '줍깅 보상은 일반 광고 횟수를 먹지 않는다');

  /* 1.6.0: 일반 광고는 하루 20회까지 가능 → +40P */
  for (let i = 0; i < 20; i++) {
    const r = await call('u1', { kind: 'ad', claimId: 'ad-' + i });
    assert.equal(r.code, 200, 'ad ' + i);
    assert.equal(r.body.granted, 2);
  }
  assert.equal(db.store.get('users/u1').point, 6 + 40);
  const over = await call('u1', { kind: 'ad', claimId: 'ad-20' });
  assert.equal(over.code, 409, '일반 광고 21회째는 한도 초과');
  assert.match(over.body.error, /광고 포인트를 다 받았어요/);
  /* 광고로 하루 받는 최대치: 일반 20회×2P + 줍깅 3회×2P = 46P (광고 1회 지급은 2P ≤ 5P 상한) */
  const rows = ledgers(db);
  assert.equal(rows.filter(r => r.source === 'trash_round').length, 3);
  assert.equal(rows.filter(r => r.source === 'ad_reward').length, 20);
});

test('KST 자정이 지나면 줍깅 보상 한도가 다시 3회로 찬다', async () => {
  const { clock, call } = setup();
  for (let i = 0; i < 3; i++) await call('u1', { kind: 'trash', claimId: 'd1-' + i });
  assert.equal((await call('u1', { kind: 'trash', claimId: 'd1-3' })).code, 409);
  clock.day = '2027-01-02';
  const next = await call('u1', { kind: 'trash', claimId: 'd2-0' });
  assert.equal(next.code, 200);
  assert.equal(next.body.granted, 2);
  assert.equal(next.body.trashRound.todayCount, 1);
});

test('숫자·문구 배선: 클라이언트·서버 단가가 같고, 10/10 완주 때만 +2P 광고 버튼이 뜬다', () => {
  assert.deepEqual({ ...AD_REWARD.trashRoundReward }, { points: 2, dailyMax: 3 });
  const api = read('../api/pposong-ad-reward.js');
  assert(api.includes('trashRoundPoints: 2'), '서버 +2P');
  assert(api.includes('trashRoundDailyMax: 3'), '서버 하루 3회');
  assert(api.includes("['ad', 'autowalk', 'boost', 'mission_double', 'trash', 'quiz', 'checkin', 'eco_match']"), 'kind trash·quiz 허용(1.3.0에서 quiz 추가)');
  assert(api.includes("source: 'trash_round'") || api.includes("'trash_round'"), '원장 source');

  const main = read('../game/main.js');
  assert(!main.includes('trashAdBonus'), '옛 5개 시점 광고 자리(trashAdBonus) 제거');
  assert(!main.includes('offerTrashAd('), '옛 offerTrashAd 제거');
  const finish = main.slice(main.indexOf('function finishTrashRound('), main.indexOf('function finishTrashRound(') + 900);
  assert(finish.includes('offerTrashRoundReward();'), '한 바퀴 완주 때 보상 버튼');
  const offer = main.slice(main.indexOf('function offerTrashRoundReward('), main.indexOf('function offerTrashRoundReward(') + 1200);
  assert(offer.includes('`📺 광고 보고 +${pts}P 받기`'), "버튼 문구 '광고 보고 +2P 받기'");
  assert(offer.includes('trashRoundRemaining()<=0'), '하루 3회 소진이면 버튼을 잠그고 안내');
  assert(offer.includes('showAdOffer(AD_DONE_TEXT,90000,true)'), '1.6.0: 소진이면 오늘 완료 · 내일 다시로 잠금');
  assert(main.includes("if(el('adOfferBtn'))el('adOfferBtn').onclick=runTrashRoundReward;"), '버튼을 누르면 광고 보고 적립');
  const run = main.slice(main.indexOf('async function runTrashRoundReward('), main.indexOf('async function runTrashRoundReward(') + 900);
  assert(run.includes("watchAdAndClaim('trash',rewardDeps)"), '광고 시청·종료 뒤 서버 kind trash 적립');
  assert(run.includes('if(trashRoundRemaining()<=0){notify(AD_LIMIT_TEXT);return}'), '1.6.0: 소진 상태면 광고를 부르지 않는다');
  assert(run.includes('notify(`+${got}P 받았어요! 한 바퀴 줍깅 완주 보상`);'), "토스트 '+2P 받았어요!'");
  const afterAd = run.slice(run.indexOf("watchAdAndClaim('trash',rewardDeps)"));
  assert(afterAd.includes('popReward(') && afterAd.includes('notify('), '광고가 끝난 뒤에만 보상 표시');
  /* 5개 시점에는 광고 버튼이 없다 */
  const picked = main.slice(main.indexOf('function handleTrashPicked('), main.indexOf('function handleTrashPicked(') + 900);
  assert(!picked.includes('offerTrash'), '주울 때마다 광고 권하지 않는다 — 완주 때만');
  assert(picked.includes('if(completed){finishTrashRound(hunt);return}'), '10/10 완주에서만 보상 흐름');

  const trashTop = read('../game/trash.js').split('*/')[0];
  assert(trashTop.includes('한 바퀴(10/10)'), 'trash.js 상단 주석: 10/10 완주');
  assert(trashTop.includes('광고 보고 +2P 받기'), 'trash.js 상단 주석: 광고 보고 +2P');
  assert(trashTop.includes("kind:'trash'"), 'trash.js 상단 주석: 서버 kind trash');
  assert(trashTop.includes('하루 3회'), 'trash.js 상단 주석: 하루 3회 한도');
});
