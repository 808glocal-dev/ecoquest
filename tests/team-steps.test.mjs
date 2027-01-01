/* 뽀송별 팀 걷기(1.2.0) 점검 (2027-01-01)
   - api/pposong-steps.js 한 함수 안 action(team_create·team_join·team_leave·team_status·team_clap·team_claim)을
     가짜 Firestore 로 실제 트랜잭션처럼 돌려 본다: 정원 5명 · 1일 1회 박수 · 중복 수령 방지 · KST 일자 · 광고 2배.
   - 클라이언트 game/team-steps.js 의 TEAM_REWARD 숫자와 서버 TEAM 이 같다.
   - Vercel Hobby 함수 상한(12개): api/ 아래 파일이 12개를 넘지 않는다. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createStepsHandler, TEAM, normalizeTeamCode, generateTeamCode } from '../api/pposong-steps.js';
import { TEAM_REWARD, normalizeTeamCode as clientNormalize, teamInviteLink, readTeamCode, sumTeamProgress } from '../game/team-steps.js';

/* ── 가짜 Firestore(문서 경로 Map · increment/serverTimestamp · merge) ─────── */
function createFakeDb(seed = {}) {
  const store = new Map(Object.entries(seed).map(([k, v]) => [k, { ...v }]));
  let seq = 0;
  const resolve = (v) => {
    if (v && typeof v === 'object' && '__inc' in v) return v;      /* mergeData 에서 처리 */
    if (v && typeof v === 'object' && '__ts' in v) return 'SERVER_TS';
    return v;
  };
  const mergeData = (prev, patch, merge) => {
    const out = merge ? { ...(prev || {}) } : {};
    for (const [k, val] of Object.entries(patch || {})) {
      if (val && typeof val === 'object' && '__inc' in val) out[k] = (Number(out[k]) || 0) + val.__inc;
      else out[k] = resolve(val);
    }
    return out;
  };
  const snapshot = (path) => {
    const has = store.has(path);
    const d = has ? store.get(path) : null;
    return { exists: has, id: path.split('/').pop(), get: (k) => (d ? d[k] : undefined), data: () => (d ? { ...d } : undefined) };
  };
  const docRef = (path) => ({
    path, id: path.split('/').pop(),
    collection: (sub) => collection(`${path}/${sub}`),
    get: async () => snapshot(path),
  });
  const collection = (cpath) => ({
    path: cpath,
    doc: (id) => docRef(id ? `${cpath}/${id}` : `${cpath}/auto_${++seq}`),
    add: async (data) => { const r = docRef(`${cpath}/auto_${++seq}`); store.set(r.path, mergeData(null, data, false)); return r; },
  });
  const tx = {
    get: async (ref) => snapshot(ref.path),
    set: (ref, data, opts = {}) => { store.set(ref.path, mergeData(store.get(ref.path), data, !!opts.merge)); },
    update: (ref, data) => { if (!store.has(ref.path)) throw Object.assign(Error('NOT_FOUND ' + ref.path), { code: 'not-found' }); store.set(ref.path, mergeData(store.get(ref.path), data, true)); },
    delete: (ref) => { store.delete(ref.path); },
  };
  return { store, collection, runTransaction: async (fn) => fn(tx) };
}

function mockRes() {
  return {
    code: 0, body: null, headers: {}, ended: false,
    status(c) { this.code = c; return this; },
    json(b) { this.body = b; return this; },
    end() { this.ended = true; return this; },
    setHeader(k, v) { this.headers[String(k).toLowerCase()] = v; },
  };
}
const req = (token, body) => ({ method: 'POST', headers: token ? { authorization: 'Bearer ' + token } : {}, body });

const NOW0 = Date.parse('2027-01-01T05:00:00Z');   /* KST 2027-01-01 14:00 */
const ledgers = (db) => [...db.store.entries()].filter(([k]) => k.startsWith('pointLedgers/')).map(([, v]) => v);
const user = (db, uid) => db.store.get(`users/${uid}`);

function setup() {
  const db = createFakeDb({
    'users/u1': { nickname: '현지', point: 0 },
    'users/u2': { nickname: '하루만보', point: 0 },
    'users/u3': { nickname: '서아맘', point: 0 },
    'users/u4': { nickname: '콩이언니', point: 0 },
    'users/u5': { nickname: '준혁', point: 0 },
    'users/u6': { nickname: '여섯째', point: 0 },
  });
  const clock = { now: NOW0, day: '2027-01-01' };
  const handler = createStepsHandler({
    verifyToken: async (token) => ({ uid: token }),
    getDb: () => db,
    FieldValue: { increment: (n) => ({ __inc: n }), serverTimestamp: () => ({ __ts: true }) },
    now: () => clock.now,
    kstDay: () => clock.day,
    configReady: () => true,
    rand: (() => { let i = 0; return () => ((i += 37) % 100) / 100; })(),
  });
  const call = async (uid, body) => {
    const res = mockRes();
    await handler(req(uid, body), res);
    return res;
  };
  return { db, clock, handler, call };
}

test('팀 만들기: 6자리 코드가 생기고 내 회원 문서에 teamId 가 남는다', async () => {
  const { db, call } = setup();
  const noTeam = await call('u1', { action: 'team_status' });
  assert.equal(noTeam.code, 200);
  assert.equal(noTeam.body.team, null);

  const res = await call('u1', { action: 'team_create' });
  assert.equal(res.code, 200);
  assert.ok(res.body.team);
  assert.match(res.body.team.code, /^[A-Z0-9]{6}$/);
  assert.equal(res.body.team.members, 1);
  assert.equal(res.body.team.maxMembers, 5);
  assert.equal(res.body.members[0].isMe, true);
  assert.equal(res.body.team.milestones.length, 5);
  assert.deepEqual(res.body.team.milestones.map(m => m.steps), [10000, 20000, 30000, 40000, 50000]);
  assert.equal(user(db, 'u1').teamId, res.body.team.id);
  assert.equal(db.store.get(`teamCodes/${res.body.team.code}`).teamId, res.body.team.id);

  /* 이미 팀이 있으면 또 만들 수 없다 */
  const again = await call('u1', { action: 'team_create' });
  assert.equal(again.code, 409);
});

test('팀 합류: 코드로 합류, 정원은 5명, 잘못된 코드·다른 팀은 거절', async () => {
  const { db, call } = setup();
  const created = await call('u1', { action: 'team_create' });
  const code = created.body.team.code;

  const bad = await call('u2', { action: 'team_join', code: 'ZZZZZZ' });
  assert.equal(bad.code, 404);

  /* 소문자·공백이 섞여도 코드만 읽는다 */
  for (const uid of ['u2', 'u3', 'u4', 'u5']) {
    const r = await call(uid, { action: 'team_join', code: ` ${code.toLowerCase()} ` });
    assert.equal(r.code, 200, uid);
  }
  const full = await call('u6', { action: 'team_join', code });
  assert.equal(full.code, 409);
  assert.match(full.body.error, /정원/);

  const status = await call('u1', { action: 'team_status' });
  assert.equal(status.body.members.length, 5);
  assert.equal(status.body.team.members, 5);
  assert.equal(status.body.members.find(m => m.uid === 'u2').name, '하루만보');

  /* 이미 팀이 있는 사람은 다른 코드로 합류할 수 없다 */
  const other = await call('u3', { action: 'team_create' });
  assert.equal(other.code, 409);
  assert.equal(user(db, 'u3').teamId, created.body.team.id);
});

test('팀 합산 걸음·보상: 10k/20k/30k/40k/50k 5구간 각 +1P, 광고 1회당 +1P 더, 중복 수령 방지', async () => {
  const { db, clock, call } = setup();
  const created = await call('u1', { action: 'team_create' });
  const code = created.body.team.code;
  await call('u2', { action: 'team_join', code });

  /* u1 30,000 + u2 25,000 = 55,000 → 5구간 모두 닿음 */
  clock.now += 10 * 60000;
  const s1 = await call('u1', { action: 'sync', steps: 30000 });
  assert.equal(s1.body.steps, 30000);
  clock.now += 60000;
  await call('u2', { action: 'sync', steps: 25000 });

  const st = await call('u2', { action: 'team_status' });
  assert.equal(st.body.team.steps, 55000);
  assert.ok(st.body.team.milestones.every(m => m.reached && !m.claimed));
  assert.equal(st.body.recent.name, '하루만보', '가장 최근에 걸음을 더한 팀원');
  assert.equal(st.body.recent.delta, 25000);

  /* 광고 2배를 기본보다 먼저 받을 수 없다 */
  const adEarly = await call('u1', { action: 'team_claim', milestone: 10000, claimId: 'ad-1' });
  assert.equal(adEarly.code, 409);

  /* 한 번에 닿은 5구간 기본 보상 받기 → +5P */
  const claim = await call('u1', { action: 'team_claim' });
  assert.equal(claim.code, 200);
  assert.equal(claim.body.granted, 5);
  assert.deepEqual(claim.body.grantedMilestones, [10000, 20000, 30000, 40000, 50000]);
  assert.equal(claim.body.balance, 8, '개인 걸음 목표 +1P·+2P(3P) + 팀 보상 5P');
  assert.equal(user(db, 'u1').point, 8);
  assert.ok(claim.body.team.milestones.every(m => m.claimed));

  /* 다시 받을 수 없다 */
  const twice = await call('u1', { action: 'team_claim' });
  assert.equal(twice.code, 409);

  /* 팀원 u2 도 자기 몫을 따로 받는다 */
  const claim2 = await call('u2', { action: 'team_claim' });
  assert.equal(claim2.body.granted, 5);
  assert.equal(user(db, 'u2').point, 8, 'u2 개인 +3P + 팀 5P');

  /* 광고 2배: 구간마다 +1P, 같은 claimId 는 한 번만 */
  const ad = await call('u1', { action: 'team_claim', milestone: 30000, claimId: 'ad-1' });
  assert.equal(ad.code, 200);
  assert.equal(ad.body.granted, 1);
  assert.equal(ad.body.duplicate, false);
  assert.equal(user(db, 'u1').point, 9);
  const dup = await call('u1', { action: 'team_claim', milestone: 30000, claimId: 'ad-1' });
  assert.equal(dup.code, 200);
  assert.equal(dup.body.duplicate, true);
  assert.equal(dup.body.granted, 0);
  assert.equal(user(db, 'u1').point, 9);
  const again = await call('u1', { action: 'team_claim', milestone: 30000, claimId: 'ad-2' });
  assert.equal(again.code, 409);

  /* 광고 2배는 목표(구간)를 반드시 지정해야 한다 */
  const noGoal = await call('u1', { action: 'team_claim', claimId: 'ad-3' });
  assert.equal(noGoal.code, 400);
  const badGoal = await call('u1', { action: 'team_claim', milestone: 15000 });
  assert.equal(badGoal.code, 400);

  /* 포인트 원장: 기본 5 + 기본 5 + 광고 1 */
  const rows = ledgers(db);
  assert.equal(rows.filter(r => r.source === 'team_steps_goal').length, 10);
  assert.equal(rows.filter(r => r.source === 'team_steps_ad').length, 1);
  assert.equal(rows.filter(r => r.source === 'team_steps_ad')[0].amount, 1);
  assert.equal(rows.filter(r => r.source === 'team_steps_ad')[0].claimId, 'ad-1');
});

test('팀 보상: 아직 닿지 않은 구간은 받을 수 없다 (합산 12,000 → 10k 만)', async () => {
  const { call } = setup();
  const created = await call('u1', { action: 'team_create' });
  await call('u2', { action: 'team_join', code: created.body.team.code });
  await call('u1', { action: 'sync', steps: 7000 });
  await call('u2', { action: 'sync', steps: 5000 });
  const tooHigh = await call('u1', { action: 'team_claim', milestone: 20000 });
  assert.equal(tooHigh.code, 409);
  const ok = await call('u1', { action: 'team_claim' });
  assert.equal(ok.body.granted, 1);
  assert.deepEqual(ok.body.grantedMilestones, [10000]);
  const extra = await call('u1', { action: 'team_claim', milestone: 10000 });
  assert.equal(extra.code, 409);
});

test('박수: 같은 팀원에게 하루 1번만, 자기 자신·남은 팀원은 거절, 받은 횟수가 보인다', async () => {
  const { db, call } = setup();
  const created = await call('u1', { action: 'team_create' });
  await call('u2', { action: 'team_join', code: created.body.team.code });
  await call('u3', { action: 'team_join', code: created.body.team.code });

  const self = await call('u1', { action: 'team_clap', targetUid: 'u1' });
  assert.equal(self.code, 400);
  const outsider = await call('u1', { action: 'team_clap', targetUid: 'u6' });
  assert.equal(outsider.code, 404);

  const one = await call('u1', { action: 'team_clap', targetUid: 'u2' });
  assert.equal(one.code, 200);
  assert.equal(one.body.members.find(m => m.uid === 'u2').clapsReceived, 1);
  assert.equal(one.body.members.find(m => m.uid === 'u2').clapped, true, 'u1 이 u2 에게 박수를 보냈다');
  assert.equal(one.body.members.find(m => m.uid === 'u1').clapped, false, '나 자신은 박수 대상이 아니다');
  assert.equal(one.body.members.find(m => m.uid === 'u3').clapped, false);

  const twice = await call('u1', { action: 'team_clap', targetUid: 'u2' });
  assert.equal(twice.code, 409);
  const fromAnother = await call('u3', { action: 'team_clap', targetUid: 'u2' });
  assert.equal(fromAnother.code, 200);
  assert.equal(fromAnother.body.members.find(m => m.uid === 'u2').clapsReceived, 2);
  /* 박수는 포인트를 만들지 않는다 */
  assert.equal(ledgers(db).length, 0);
  assert.equal(user(db, 'u2').point, 0);
});

test('팀 나가기: 팀장이 나가면 다음 팀원이 팀장, 마지막 팀원이 나가면 팀·코드 삭제', async () => {
  const { db, call } = setup();
  const created = await call('u1', { action: 'team_create' });
  const code = created.body.team.code;
  const teamId = created.body.team.id;
  await call('u2', { action: 'team_join', code });
  await call('u3', { action: 'team_join', code });

  const left = await call('u1', { action: 'team_leave' });
  assert.equal(left.code, 200);
  assert.equal(left.body.left, true);
  assert.equal(left.body.remaining, 2);
  assert.equal(user(db, 'u1').teamId, '');
  assert.deepEqual(db.store.get(`teams/${teamId}`).memberUids, ['u2', 'u3']);
  assert.equal(db.store.get(`teams/${teamId}`).ownerUid, 'u2');

  await call('u2', { action: 'team_leave' });
  await call('u3', { action: 'team_leave' });
  assert.equal(db.store.has(`teams/${teamId}`), false);
  assert.equal(db.store.has(`teamCodes/${code}`), false);

  /* 나간 사람은 다시 새 팀을 만들거나 다른 코드로 들어갈 수 있다 */
  const t2 = await call('u4', { action: 'team_create' });
  const code2 = t2.body.team.code;
  const rejoined = await call('u1', { action: 'team_join', code: code2 });
  assert.equal(rejoined.code, 200);
  assert.equal(rejoined.body.team.code, code2);
});

test('KST 자정이 지나면 팀 보상·박수를 오늘 기준으로 다시 받고, 어제 걸음은 빼고 센다', async () => {
  const { db, clock, call } = setup();
  const created = await call('u1', { action: 'team_create' });
  await call('u2', { action: 'team_join', code: created.body.team.code });
  await call('u1', { action: 'sync', steps: 30000 });
  await call('u2', { action: 'sync', steps: 30000 });
  const day1 = await call('u1', { action: 'team_claim' });
  assert.equal(day1.body.granted, 5);
  assert.equal(user(db, 'u1').point, 8, '어제: 개인 3P + 팀 5P');
  await call('u1', { action: 'team_clap', targetUid: 'u2' });

  /* 다음 날(KST 2027-01-02) */
  clock.day = '2027-01-02';
  clock.now += 24 * 3600 * 1000;
  const st = await call('u1', { action: 'team_status' });
  assert.equal(st.body.day, '2027-01-02');
  assert.equal(st.body.team.steps, 0, '어제 걸음은 오늘 합산에 들어가지 않는다');
  assert.ok(st.body.team.milestones.every(m => !m.reached && !m.claimed));

  const clapAgain = await call('u1', { action: 'team_clap', targetUid: 'u2' });
  assert.equal(clapAgain.code, 200, '박수는 날이 바뀌면 다시 보낼 수 있다');

  await call('u1', { action: 'sync', steps: 20000 });
  await call('u2', { action: 'sync', steps: 20000 });
  const day2 = await call('u1', { action: 'team_claim' });
  assert.equal(day2.body.granted, 4, '40,000걸음 → 10k·20k·30k·40k 4구간');
  assert.equal(user(db, 'u1').point, 15, '어제 8P + 오늘 개인 3P + 팀 4P');
});

test('인증: 토큰 없으면 401, 없는 회원은 403, 팀 없이 박수·보상은 409', async () => {
  const { handler, call } = setup();
  const r1 = mockRes();
  await handler(req(null, { action: 'team_status' }), r1);
  assert.equal(r1.code, 401);
  const r2 = await call('ghost', { action: 'team_status' });
  assert.equal(r2.code, 403);
  const r3 = await call('u1', { action: 'team_clap', targetUid: 'u2' });
  assert.equal(r3.code, 409);
  const r4 = await call('u1', { action: 'team_claim' });
  assert.equal(r4.code, 409);
  const r5 = await call('u1', { action: 'nope' });
  assert.equal(r5.code, 400);
});

test('초대 코드 만들기·정규화: 헷갈리는 0·O·1·I 를 쓰지 않는다', () => {
  assert.match(generateTeamCode(), /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/);
  assert.equal(normalizeTeamCode(' ab-c12 '), 'ABC12');
  assert.equal(normalizeTeamCode(''), '');
  assert.equal(normalizeTeamCode('!!'), '');
  for (let i = 0; i < 30; i++) {
    const c = generateTeamCode();
    assert.ok(!/[01OI]/.test(c), c);
  }
});

test('클라이언트 TEAM_REWARD 가 서버 TEAM 숫자와 같다', () => {
  assert.equal(TEAM_REWARD.maxMembers, TEAM.maxMembers);
  assert.equal(TEAM_REWARD.maxMembers, 5);
  assert.equal(TEAM_REWARD.codeLength, TEAM.codeLength);
  assert.equal(TEAM_REWARD.adBonus, TEAM.adBonus);
  assert.equal(TEAM_REWARD.adBonus, 1);
  assert.deepEqual(TEAM_REWARD.milestones.map(m => [m.steps, m.points]), TEAM.milestones.map(m => [m.steps, m.points]));
  assert.deepEqual(TEAM_REWARD.milestones.map(m => [m.steps, m.points]), [[10000, 1], [20000, 1], [30000, 1], [40000, 1], [50000, 1]]);
  assert.equal(TEAM_REWARD.dailyCap, 30000);
  assert.equal(clientNormalize(' ab-c12 '), 'ABC12');
  assert.equal(teamInviteLink('abc123'), 'https://eco-quest.kr/game/?team=ABC123');
  assert.equal(readTeamCode('?team=abc123&ref=XYZ'), 'ABC123');
  assert.equal(readTeamCode('?ref=XYZ'), '');
});

test('클라이언트 합산 진행 계산: 5구간 도달·수령·광고 2배 상태', () => {
  const p = sumTeamProgress(55000, { claimed: [10000, 20000], doubled: [10000] });
  assert.equal(p.total, 55000);
  assert.equal(p.reachedCount, 5);
  assert.deepEqual(p.unclaimed, [30000, 40000, 50000]);
  assert.equal(p.claimablePoints, 3);
  assert.deepEqual(p.adAvailable, [20000], '기본을 받고 아직 2배를 안 받은 구간');
  assert.equal(p.adCount, 1);
  assert.equal(p.earnedPoints, 3, '기본 10k·20k + 10k 2배 1 = 3P');
  assert.equal(p.next, null);
  const q = sumTeamProgress(9000, { claimed: [], doubled: [] });
  assert.equal(q.reachedCount, 0);
  assert.deepEqual(q.unclaimed, []);
  assert.deepEqual(q.next, { steps: 10000, left: 1000 });
  assert.equal(q.earnedPoints, 0);
});

test('서버 소스에 팀 action·원장·Vercel 함수 12개 유지가 들어 있다', () => {
  const api = fs.readFileSync(new URL('../api/pposong-steps.js', import.meta.url), 'utf8');
  for (const action of ['team_status', 'team_create', 'team_join', 'team_leave', 'team_clap', 'team_claim']) {
    assert(api.includes(`action === '${action}'`), '서버 action ' + action);
  }
  assert(api.includes("source: claimId ? 'team_steps_ad' : 'team_steps_goal'"), '팀 보상 원장');
  assert(api.includes("collection('teams')") && api.includes("collection('teamCodes')"), '팀·코드 문서');
  assert(api.includes('maxMembers: 5'), '정원 5명');
  const apiDir = new URL('../api/', import.meta.url);
  const files = fs.readdirSync(apiDir).filter(f => f.endsWith('.js'));
  assert.ok(files.length <= 12, `Vercel Hobby 함수 상한 12개 이하 (현재 ${files.length}개: ${files.join(', ')})`);
});
