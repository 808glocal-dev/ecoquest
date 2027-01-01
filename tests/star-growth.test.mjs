/* 뽀송별 1.3.0 🎮 내 별 성장 5단계 '별방울' 점검 (2027-01-01) */
import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyStar, ensureStar, addSteps, recordSteps, addTrashRound, addQuizCorrect, addMissionDrop, addTeamRainbow, stageOf, stageIndex, syncStage, mergeMissionRecords, STAR_STAGES, STAR_DROPS } from '../game/star-growth.js';

test('걸음: 1,000걸음마다 +1 · 1,000 미만 나머지는 stepsCarry 에 남아 다음 걸음과 합산(반올림 누수 0)', () => {
  let s = emptyStar();
  s = addSteps(s, 999);
  assert.equal(s.drops, 0);
  assert.equal(s.stepsCarry, 999);
  assert.equal(s.walked, 999);
  s = addSteps(s, 1);
  assert.equal(s.drops, 1);
  assert.equal(s.stepsCarry, 0);
  s = addSteps(s, 1500);
  assert.equal(s.drops, 2);
  assert.equal(s.stepsCarry, 500);
  assert.equal(s.walked, 2500);
  /* 999걸음 열 번 = 9,990걸음 → 9방울 + 990 남음 (반올림으로 새지 않는다) */
  let t = emptyStar();
  for (let i = 0; i < 10; i++) t = addSteps(t, 999);
  assert.equal(t.drops, 9);
  assert.equal(t.stepsCarry, 990);
  assert.equal(t.walked, 9990);
  /* 입력이 기존 star 를 바꾸지 않는다(순수 함수) */
  const base = emptyStar();
  addSteps(base, 5000);
  assert.equal(base.drops, 0);
});

test('하루 걸음 신고값(recordSteps): 같은 걸음을 두 번 세지 않고, 날이 바뀌면 새로 센다', () => {
  let s = emptyStar();
  let r = recordSteps(s, 1200, '2027-01-01');
  assert.equal(r.star.drops, 1);
  assert.equal(r.delta, 1200);
  r = recordSteps(r.star, 1200, '2027-01-01');
  assert.equal(r.delta, 0);
  assert.equal(r.star.drops, 1, '같은 신고값 다시 와도 두 번 세지 않음');
  r = recordSteps(r.star, 2500, '2027-01-01');
  assert.equal(r.delta, 1300);
  assert.equal(r.star.drops, 2);
  assert.equal(r.star.stepsCarry, 500);
  r = recordSteps(r.star, 800, '2027-01-02');
  assert.equal(r.delta, 800, '새 날은 그날 걸음으로 새로 셈');
  assert.equal(r.star.drops, 3, '나머지 500 + 800 = 1300 → +1방울');
  assert.equal(r.star.stepsCarry, 300, '300 남음');
  assert.equal(r.star.walked, 2500 + 800);
});

test('줍깅 완주 +3 · 퀴즈 정답 +1 · 미션 인증 +1 · 팀 50k 무지개 하루 1회 +10', () => {
  let s = emptyStar();
  s = addTrashRound(s);
  assert.equal(s.drops, 3); assert.equal(s.trashRounds, 1);
  s = addQuizCorrect(s);
  assert.equal(s.drops, 4); assert.equal(s.quizCorrect, 1);
  s = addMissionDrop(s);
  assert.equal(s.drops, 5); assert.equal(s.missions, 1);
  s = addTeamRainbow(s, '2027-01-01');
  assert.equal(s.drops, 15); assert.equal(s.teamRainbow, 1); assert.equal(s.lastRainbowDay, '2027-01-01');
  const again = addTeamRainbow(s, '2027-01-01');
  assert.equal(again.drops, 15, '같은 날 두 번째는 0');
  assert.equal(again.teamRainbow, 1);
  const next = addTeamRainbow(again, '2027-01-02');
  assert.equal(next.drops, 25, '다음 날 또 50k 를 넘기면 그날의 무지개 1회');
  assert.equal(next.teamRainbow, 2);
});

test('단계 경계: 19→20 새싹 · 59→60 꽃밭 · 149→150 숲 · 299→300 무지개 문', () => {
  const at = (drops, teamRainbow = 0) => stageIndex({ drops, teamRainbow });
  assert.equal(at(0), 0); assert.equal(at(19), 0);
  assert.equal(at(20), 1); assert.equal(at(59), 1);
  assert.equal(at(60), 2); assert.equal(at(149), 2);
  assert.equal(at(150), 3); assert.equal(at(299), 3);
  assert.equal(at(300, 1), 4, '300 + 팀 무지개 → 무지개 별');
  assert.equal(at(300, 0), 3, '팀 무지개 없이 300 이상이면 숲(3) 유지');
  const gate = stageOf({ drops: 300, teamRainbow: 0 });
  assert.equal(gate.stage, 3);
  assert.equal(gate.rainbowGateOpen, true);
  const done = stageOf({ drops: 320, teamRainbow: 1 });
  assert.equal(done.stage, 4);
  assert.equal(done.next, null, '무지개 별이 마지막 단계');
  assert.equal(done.remaining, 0);
  assert.equal(STAR_STAGES.length, 5);
  assert.deepEqual(STAR_STAGES.map(s => s.at), [0, 20, 60, 150, 300]);
  assert.deepEqual(STAR_STAGES.map(s => s.name), ['씨앗', '새싹', '꽃밭', '숲', '무지개 별']);
});

test('stageOf: 다음 단계까지 남은 방울·진행률 · 4단계면 남은 방울 0', () => {
  const a = stageOf({ drops: 47, teamRainbow: 0 });
  assert.equal(a.stage, 1, '47방울은 새싹(20~59)');
  assert.equal(a.name, '새싹');
  assert.equal(a.next.name, '꽃밭');
  assert.equal(a.remaining, 13, '꽃밭까지 13방울');
  assert.ok(a.progress > 0.6 && a.progress < 0.8);
  const b = stageOf({ drops: 10 });
  assert.equal(b.stage, 0); assert.equal(b.remaining, 10); assert.equal(b.nextAt, 20);
  const c = stageOf({ drops: 300, teamRainbow: 0 });
  assert.equal(c.rainbowGateOpen, true);
  assert.equal(c.remaining, 0, '무지개 문이 열린 숲 단계에서는 남은 방울 0');
  const d = stageOf({ drops: 9999, teamRainbow: 2 });
  assert.equal(d.stage, 4); assert.equal(d.progress, 1);
});

test('단계는 내려가지 않는다 · 단계가 오른 날만 lastStageUp 기록 · stageUp', () => {
  const r1 = syncStage({ drops: 20 }, '2027-01-01');
  assert.equal(r1.stageUp, true);
  assert.equal(r1.star.stage, 1);
  assert.equal(r1.star.lastStageUp, '2027-01-01');
  const r2 = syncStage(r1.star, '2027-01-02');
  assert.equal(r2.stageUp, false);
  assert.equal(r2.star.lastStageUp, '2027-01-01', '오르지 않은 날엔 그대로');
  /* 저장된 단계가 계산보다 높으면(기록 지워짐 등) 내리지 않고 유지 */
  const kept = syncStage({ stage: 3, drops: 5, teamRainbow: 0 }, '2027-01-03');
  assert.equal(kept.stageUp, false);
  assert.equal(kept.star.stage, 3);
  assert.equal(stageOf(kept.star).stage, 3, '보여 주는 단계도 유지');
  /* 300 을 채우고도 팀 무지개가 없으면 숲에서 머문다 — 팀 무지개가 생기면 오른다 */
  const s0 = syncStage({ drops: 300, teamRainbow: 0 }, '2027-01-04');
  assert.equal(s0.star.stage, 3);
  const s1 = syncStage(addTeamRainbow(s0.star, '2027-01-04'), '2027-01-04');
  assert.equal(s1.star.stage, 4);
  assert.equal(s1.stageUp, true);
});

test('ensureStar: 예전·깨진 저장값을 안전한 모양으로 · mergeMissionRecords 는 더 많을 때만 차이만큼', () => {
  const s = ensureStar(null);
  assert.deepEqual(s, emptyStar());
  const weird = ensureStar({ drops: -5, stepsCarry: 5000, stage: 99, teamRainbow: 'x', firstMeet: null });
  assert.equal(weird.drops, 0);
  assert.equal(weird.stepsCarry, STAR_DROPS.perSteps - 1);
  assert.equal(weird.stage, 4);
  assert.equal(weird.teamRainbow, 0);
  assert.deepEqual(weird.firstMeet, {});
  /* 이미 센 것보다 많은 서버 기록이면 차이만큼 +1씩 */
  let m = addMissionDrop(emptyStar());
  assert.equal(m.missions, 1); assert.equal(m.drops, 1);
  m = mergeMissionRecords(m, [{ missionId: 'm1' }, { missionId: 'm2' }, { missionId: 'm3' }]);
  assert.equal(m.missions, 3); assert.equal(m.drops, 3, '3건 중 이미 센 1건은 빼고 2방울만');
  const again = mergeMissionRecords(m, [{ missionId: 'm1' }]);
  assert.equal(again.drops, 3, '적으면 변화 없음');
});

test('배선: main.js 가 걸음·줍깅 완주·퀴즈 정답·미션 인증·팀 50k 무지개·팀 박수에 별방울·대사를 잇는다', async () => {
  const fs = await import('node:fs');
  const main = fs.readFileSync(new URL('../game/main.js', import.meta.url), 'utf8');
  assert.ok(main.includes('onStepsState(starFromSteps)'), '걸음 → 별방울');
  assert.ok(main.includes("addTrashRound(ensureStar(bag.star))"), '줍깅 완주 → +3');
  assert.ok(main.includes('addQuizCorrect(ensureStar(bag.star))'), '퀴즈 정답 → +1');
  assert.ok(main.includes('addMissionDrop(ensureStar(bag.star))'), '미션 인증 → +1');
  assert.ok(main.includes('addTeamRainbow(before,s.day)'), '팀 50k 무지개 → +10');
  assert.ok(main.includes('getTeamState()') && main.includes('s.team.steps') && main.includes('50000'), '팀 합산 50,000 확인');
  assert.ok(main.includes('teamHooks.clap='), '박수 → 나눔 요정 대사');
  assert.ok(main.includes('mountMyStarCard(slot'), '가방 맨 위 내 별 카드');
});
