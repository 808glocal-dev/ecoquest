/* 뽀송별 1.3.0 🎮 재미 — 내 별 성장 5단계 '별방울' (2027-01-01)
   ────────────────────────────────────────────────────────────────────────
   · 내 별은 누적 실천으로 모은 별방울(💧) 수로 자랍니다: 씨앗 → 새싹 → 꽃밭 → 숲 → 무지개 별.
   · 별방울은 화면 성장 전용 숫자예요. 현금·아이템 교환은 없고, 포인트(1P=1원)는 지금처럼 서버가 따로 쌓습니다.
     서버 API 함수는 새로 만들지 않습니다(정적 계산 + 기기 로컬 bag.star).
   · 쌓이는 곳: 걸음 1,000걸음마다 +1 (1,000 미만 나머지는 stepsCarry에 남겨 다음 걸음과 합산) ·
     줍깅 한 바퀴(10개) 완주 +3 · 오늘의 퀴즈 정답 +1 · 팀 걷기 50,000걸음 '무지개' 하루 1회 +10 · 미션 사진 인증 +1.
   · 무지개 별(4단계)은 별방울 300을 채워도 팀 50k 무지개를 한 번 넘긴 적이 없으면 문만 열린 채 숲(3단계)에 머뭅니다.
   · 단계는 내려가지 않습니다(누적값으로만 계산, star.stage 는 최댓값 유지).
   · 모든 함수는 순수 함수 — 기존 star 를 바꾸지 않고 새 객체를 돌려줍니다. */
export const STAR_AS_OF = '2027-01-01';
export const STAR_DROPS = Object.freeze({ perSteps: 1000, trashRound: 3, quiz: 1, mission: 1, teamRainbow: 10 });
export const STAR_STAGES = Object.freeze([
  { stage: 0, id: 'seed', name: '씨앗', nameEn: 'Seed', at: 0, color: '#9aa7bd' },
  { stage: 1, id: 'sprout', name: '새싹', nameEn: 'Sprout', at: 20, color: '#7fc48c' },
  { stage: 2, id: 'garden', name: '꽃밭', nameEn: 'Flower garden', at: 60, color: '#e99bbd' },
  { stage: 3, id: 'forest', name: '숲', nameEn: 'Forest', at: 150, color: '#3f8f6b' },
  { stage: 4, id: 'rainbow', name: '무지개 별', nameEn: 'Rainbow star', at: 300, color: '#c9a2e0', needsRainbow: true },
]);
export const STAGE_LINE = Object.freeze({
  0: '밤하늘 한가운데 작은 씨앗 하나가 천천히 깜빡여요.',
  1: '씨앗에서 두 잎 새싹이 올라오고, 별 표면이 연한 이끼빛이에요.',
  2: '꽃 다섯 송이와 나비 한 마리가 내 별 위에 머물러요.',
  3: '작은 나무 세 그루와 요정의 집이 생겼어요. 반딧불이 천천히 떠다녀요.',
  4: '별을 두른 무지개 고리와 반짝이는 별 테두리 — 함께 걸어 준 발자국이 빛나요.',
});
export const STAGE_LINE_EN = Object.freeze({
  0: 'A little seed blinks slowly in the middle of the night sky.',
  1: 'Two leaves rise from the seed and the star surface turns soft moss green.',
  2: 'Five flowers and a butterfly settle on your star.',
  3: 'Three little trees and a faerie house appear. Fireflies drift slowly.',
  4: 'A rainbow ring wraps the star — the steps you took together shine.',
});

const int = (v) => { const n = Math.floor(Number(v) || 0); return n > 0 ? n : 0; };
export function emptyStar() {
  return { drops: 0, walked: 0, stepsCarry: 0, trashRounds: 0, quizCorrect: 0, missions: 0, teamRainbow: 0, lastRainbowDay: '', stage: 0, lastStageUp: '', firstMeet: {}, stepsDay: '', stepsDayCount: 0 };
}
/* 저장값 정리 — 예전·깨진 값이 와도 안전한 모양으로 */
export function ensureStar(raw) {
  const base = emptyStar();
  if (!raw || typeof raw !== 'object') return base;
  const out = { ...base, ...raw };
  for (const k of ['drops', 'walked', 'stepsCarry', 'trashRounds', 'quizCorrect', 'missions', 'teamRainbow', 'stage', 'stepsDayCount']) out[k] = int(out[k]);
  out.stepsCarry = Math.min(STAR_DROPS.perSteps - 1, out.stepsCarry);
  out.stage = Math.min(STAR_STAGES.length - 1, out.stage);
  out.lastRainbowDay = typeof out.lastRainbowDay === 'string' ? out.lastRainbowDay : '';
  out.lastStageUp = typeof out.lastStageUp === 'string' ? out.lastStageUp : '';
  out.stepsDay = typeof out.stepsDay === 'string' ? out.stepsDay : '';
  out.firstMeet = out.firstMeet && typeof out.firstMeet === 'object' ? out.firstMeet : {};
  return out;
}

/* 걸음 — 1,000 미만 나머지는 stepsCarry 에 남겨 다음 걸음과 합산(반올림 누수 없음) */
export function addSteps(raw, steps) {
  const s = ensureStar(raw);
  const n = int(steps);
  if (!n) return s;
  s.walked += n;
  s.stepsCarry += n;
  const gain = Math.floor(s.stepsCarry / STAR_DROPS.perSteps);
  s.stepsCarry %= STAR_DROPS.perSteps;
  s.drops += gain;
  return s;
}
/* 하루 걸음 신고값(오늘 누적 steps)에서 새로 늘어난 걸음만 별방울에 넣습니다(같은 걸음 두 번 세지 않음). */
export function recordSteps(raw, steps, day) {
  const s = ensureStar(raw);
  const today = int(steps);
  const d = typeof day === 'string' && day ? day : '';
  const prev = s.stepsDay === d ? s.stepsDayCount : 0;
  const delta = Math.max(0, today - prev);
  if (d) { s.stepsDay = d; s.stepsDayCount = Math.max(prev, today); }
  const before = s.drops;
  const next = delta > 0 ? addSteps(s, delta) : s;
  return { star: next, delta, drops: next.drops - before };
}
/* 줍깅 한 바퀴(10개) 완주 +3 */
export function addTrashRound(raw) {
  const s = ensureStar(raw);
  s.trashRounds += 1; s.drops += STAR_DROPS.trashRound;
  return s;
}
/* 오늘의 퀴즈 정답 +1 */
export function addQuizCorrect(raw) {
  const s = ensureStar(raw);
  s.quizCorrect += 1; s.drops += STAR_DROPS.quiz;
  return s;
}
/* 미션 사진 인증 +1 */
export function addMissionDrop(raw) {
  const s = ensureStar(raw);
  s.missions += 1; s.drops += STAR_DROPS.mission;
  return s;
}
/* 팀 걷기 50,000걸음 '무지개' — 하루 한 팀에 한 번 +10 (KST 날짜 기준) */
export function addTeamRainbow(raw, day) {
  const s = ensureStar(raw);
  const d = typeof day === 'string' && day ? day : '';
  if (d && s.lastRainbowDay === d) return s;
  s.teamRainbow += 1; s.drops += STAR_DROPS.teamRainbow;
  if (d) s.lastRainbowDay = d;
  return s;
}

/* 지금 별방울·무지개로 보이는 단계 (0~4). 무지개 없이 300 이상이면 숲(3)에서 머뭅니다. */
export function stageIndex(raw) {
  const s = ensureStar(raw);
  if (s.drops >= STAR_STAGES[4].at && s.teamRainbow >= 1) return 4;
  let stage = 0;
  for (let i = 0; i <= 3; i++) if (s.drops >= STAR_STAGES[i].at) stage = i;
  return stage;
}
/* 단계 정보: {stage, name, nameEn, at, next, nextAt, remaining, progress, rainbowGateOpen, drops} */
export function stageOf(raw) {
  const s = ensureStar(raw);
  const stage = Math.max(stageIndex(s), s.stage);
  const cur = STAR_STAGES[stage];
  const next = stage < 4 ? STAR_STAGES[stage + 1] : null;
  const rainbowGateOpen = stage === 3 && s.drops >= STAR_STAGES[4].at && s.teamRainbow < 1;
  const nextAt = next ? next.at : null;
  const remaining = next ? Math.max(0, next.at - s.drops) : 0;
  const spanFrom = cur.at, spanTo = next ? next.at : cur.at;
  const progress = next ? Math.max(0, Math.min(1, (s.drops - spanFrom) / Math.max(1, spanTo - spanFrom))) : 1;
  return { stage, id: cur.id, name: cur.name, nameEn: cur.nameEn, at: cur.at, color: cur.color, next, nextAt, remaining, progress, rainbowGateOpen, drops: s.drops, teamRainbow: s.teamRainbow };
}
/* 단계 올림 — 내려가지 않음. 오른 날에만 lastStageUp 기록 + stageUp:true */
export function syncStage(raw, day) {
  const s = ensureStar(raw);
  const eff = stageIndex(s);
  const before = s.stage;
  if (eff > s.stage) { s.stage = eff; if (day) s.lastStageUp = day; }
  else s.stage = Math.max(s.stage, eff);
  return { star: s, stageUp: s.stage > before, from: before, to: s.stage };
}
/* 서버 인증 기록(missionLogs)으로 미션 몫을 다시 채웁니다 — 이미 센 것보다 많을 때만 차이만큼 더합니다 */
export function mergeMissionRecords(raw, records) {
  const s = ensureStar(raw);
  const count = Array.isArray(records) ? records.length : 0;
  if (count > s.missions) { s.drops += (count - s.missions) * STAR_DROPS.mission; s.missions = count; }
  return s;
}
