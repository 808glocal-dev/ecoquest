/* 뽀송별 친구 초대 링크·보상 점검 (2026-12-31 → 2027-01-02 1.6.1: 별빛 제거·포인트 통합 +500P · 초대한 사람 평생 최대 5명)
   - 초대 코드·링크·?ref= 읽기 같은 순수 함수
   - 클라이언트(game/invite.js)와 서버(api/pposong-verify.js)의 숫자가 같다
   - 초대 보상 규칙: 첫 미션 1회 · 양쪽 +500P(point) · 초대한 사람 평생 최대 5명(6번째 차단) · 자기 자신 초대 불가 · 계정당 1회
   - 화면 배선(지갑 화면 친구 초대 칸·복사·공유·첫 미션 보너스 안내)과 한/영 번역 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {INVITE, normalizeInviteCode, generateInviteCode, inviteLink, readInviteRef, inviteShareMessage} from '../game/invite.js';
import {evaluateInviteReward} from '../api/pposong-verify.js';
import {english} from '../game/i18n.js';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');

test('초대 코드: 대문자·숫자 4~16자만 받고, 8자리 코드는 헷갈리는 0·O·1·I 를 쓰지 않는다', () => {
  assert.equal(normalizeInviteCode(' abcd2345 '), 'ABCD2345');
  assert.equal(normalizeInviteCode('AB-12'), '');
  assert.equal(normalizeInviteCode('abc'), '', '4자 미만은 코드가 아니다');
  assert.equal(normalizeInviteCode(''), '');
  assert.equal(normalizeInviteCode(null), '');
  for (let i = 0; i < 50; i++) {
    const code = generateInviteCode();
    assert.match(code, /^[A-Z0-9]{8}$/);
    assert.equal(/[0O1I]/.test(code), false, '헷갈리는 글자는 쓰지 않는다: ' + code);
    assert.equal(normalizeInviteCode(code), code);
  }
  /* rand 를 바꿔 끼우면 같은 코드가 나온다(테스트 가능) */
  let seq = [0, 0.5, 0.99, 0.1, 0.2, 0.3, 0.4, 0.6];
  assert.equal(generateInviteCode(() => seq.shift()), 'AS9DGKNV');
});

test('초대 링크는 https://eco-quest.kr/game/?ref=코드 꼴이고, ?ref= 에서 코드를 읽는다', () => {
  assert.equal(inviteLink('abcd2345'), 'https://eco-quest.kr/game/?ref=ABCD2345');
  assert.equal(inviteLink('bad!'), '');
  assert.equal(readInviteRef('?ref=abcd2345&lang=ko'), 'ABCD2345');
  assert.equal(readInviteRef('?lang=en'), '');
  assert.equal(readInviteRef('?ref=##'), '');
  assert.equal(readInviteRef(''), '');
});

test('공유 문구는 한/영 모두 있고 초대 보상(+500P)을 알린다', () => {
  /* 2027-01-02 1.6.1 사용자 확정 "따로 두지마 합쳐" · "한 아이디에 5명초대가능": 별빛 제거 → 내 포인트(P) 하나로 통합 */
  assert(INVITE.points === 500 && INVITE.maxPerInviter === 5 && INVITE.codeLength === 8);
  assert(INVITE.starlight === undefined && INVITE.dailyCap === undefined, '별빛 전용 재화·하루 1명 제한 제거');
  const ko = inviteShareMessage('ko'), en = inviteShareMessage('en');
  assert(ko.includes('뽀송별') && ko.includes('+500P') && ko.includes('Google·Apple 로그인'));
  assert(en.includes('Puffstar') && en.includes('+500P'));
  assert(!/[\uac00-\ud7a3]/.test(en), '영어 공유 문구에 한국어가 남으면 안 됩니다');
  const src = read('../game/invite.js');
  assert(!/starlight|별빛/.test(src.replace(/\/\*[\s\S]*?\*\//g, '')), 'invite.js 코드에 별빛 재화가 남지 않는다(제거 이력 주석 제외)');
  assert(src.includes('평생 최대 ${INVITE.maxPerInviter}명'), '평생 최대 5명 안내');
});

test('클라이언트와 서버의 초대 숫자가 같고, 서버는 기존 엔드포인트(pposong-verify) 안에서 처리한다', () => {
  const api = read('../api/pposong-verify.js');
  assert(api.includes('INVITE_POINT=500'), '서버 초대 보상 500P (1.6.1 포인트 통합)');
  assert(api.includes('INVITE_MAX_PER_INVITER=5'), '초대한 사람 평생 최대 5명');
  assert(api.includes('evaluateInviteReward'), '초대 보상 판단 함수');
  assert(api.includes("collection('users').where('inviteCode','==',code)"), '초대 코드로 초대한 사람을 찾는다');
  assert(!api.includes('inviteDays'), '하루 1명 제한(inviteDays) 제거 — 평생 5명 상한으로 대체');
  assert(!api.includes('starlightLedgers') && !/INVITE_STARLIGHT/.test(api), '별빛 전용 원장·재화 제거');
  assert(!/starlight/i.test(api.replace(/\/\*[\s\S]*?\*\//g, '')), '서버 코드에 starlight 재화 없음(주석 제외)');
  assert(api.includes("source:'invite_bonus'") && api.includes("source:'invite_referrer_bonus'"), '양쪽 포인트 원장 기록');
  assert(api.includes("collection('pointLedgers')"), '초대 보상도 포인트 원장(pointLedgers)에 기록');
  assert(api.includes('point:F.increment(MISSION_POINT+invitePoints)'), '초대받은 친구: 미션 2P + 초대 500P 를 point 로 적립');
  assert(api.includes('tx.update(inviterRef,{point:F.increment(INVITE_POINT)'), '초대한 사람: +500P 를 point 로 적립');
  assert(api.includes('amount:INVITE_POINT') && api.includes("currency:'point'"), '포인트 적립액 500 · 통화 point');
  assert(api.includes("sign_in_provider!=='anonymous'"), 'Google/Apple 등 정식 로그인(비익명)만 초대 보상');
  assert(api.includes('referralRewarded=true') && api.includes('referralRewardedAt'), '계정당 1회 귀속 표시');
  assert(api.includes('userUpdate.referredBy=inviterRef.id'), '누가 초대했는지 기록');
  assert(api.includes("referralCurrency='point'"), '보상 통화가 포인트임을 기록');
  assert(api.includes('inviteRewardCount:F.increment(1)'), '초대한 사람의 평생 초대 보상 수를 센다');
  assert(api.includes('inviteBonus:invitePoints'), '응답에 초대 보너스(P)를 실어 보낸다');
  /* 새 서버리스 함수를 만들지 않는다 — api/ 12개 상한 */
  const files = fs.readdirSync(new URL('../api', import.meta.url)).filter((f) => /\.(?:js|mjs|ts)$/.test(f));
  assert.equal(files.length, 12, 'api/ 서버리스 함수는 12개 그대로: ' + files.length);
});

test('초대 보상 규칙: 첫 미션 1회만, 자기 자신 불가, Google/Apple 로그인 필수, 코드가 맞아야 지급 — 양쪽 +500P', () => {
  const base = {missionCount: 0, referralRewarded: false, refCode: 'ABCD2345', uid: 'me', inviter: {uid: 'friend', inviteCode: 'ABCD2345'}, inviteCode: 'ABCD2345', inviteeSignedIn: true, inviterSignedIn: true};
  assert.deepEqual(evaluateInviteReward(base), {ok: true, points: 500});
  assert.equal(evaluateInviteReward({...base, missionCount: 1}).reason, 'not_first_mission');
  assert.equal(evaluateInviteReward({...base, referralRewarded: true}).reason, 'already_rewarded');
  assert.equal(evaluateInviteReward({...base, inviter: {uid: 'me', inviteCode: 'ABCD2345'}}).reason, 'self_invite');
  assert.equal(evaluateInviteReward({...base, inviteeSignedIn: false}).reason, 'not_signed_in', '초대받은 친구가 게스트(익명)면 지급하지 않는다');
  assert.equal(evaluateInviteReward({...base, inviterSignedIn: false}).reason, 'not_signed_in', '초대한 사람이 게스트(익명)면 지급하지 않는다');
  assert.equal(evaluateInviteReward({...base, inviter: {uid: 'friend', inviteCode: 'OTHER999'}}).reason, 'inviter_code_mismatch');
  assert.equal(evaluateInviteReward({...base, refCode: ''}).reason, 'code_mismatch');
  assert.equal(evaluateInviteReward({...base, inviter: null}).reason, 'no_inviter');
});

test('한 아이디에 5명까지 초대 가능 — 초대한 사람이 5명을 채우면 6번째 초대부터는 지급하지 않는다(평생 상한)', () => {
  const base = {missionCount: 0, referralRewarded: false, refCode: 'ABCD2345', uid: 'newbie', inviter: {uid: 'friend', inviteCode: 'ABCD2345'}, inviteCode: 'ABCD2345', inviteeSignedIn: true, inviterSignedIn: true};
  /* 1~5번째 초대: 모두 지급 (하루에 몰아서 5명을 초대해도 된다 — 하루 제한 없음) */
  for (const used of [0, 1, 2, 3, 4]) {
    assert.deepEqual(evaluateInviteReward({...base, inviterRewardCount: used}), {ok: true, points: 500}, `누적 ${used}명 뒤 다음 초대`);
    assert.deepEqual(evaluateInviteReward({...base, inviter: {...base.inviter, inviteRewardCount: used}}), {ok: true, points: 500}, '초대한 사람 문서의 inviteRewardCount 로도 센다');
  }
  /* 5명을 채운 뒤 6번째는 차단 */
  assert.equal(evaluateInviteReward({...base, inviterRewardCount: 5}).reason, 'inviter_cap', '5명 채운 뒤 6번째 초대는 차단');
  assert.equal(evaluateInviteReward({...base, inviter: {...base.inviter, inviteRewardCount: 5}}).reason, 'inviter_cap');
  assert.equal(evaluateInviteReward({...base, inviterRewardCount: 9}).reason, 'inviter_cap');
  /* 다른 조건이 먼저 걸리면 그 이유를 그대로 준다 */
  assert.equal(evaluateInviteReward({...base, inviterRewardCount: 5, missionCount: 1}).reason, 'not_first_mission');
  assert.equal(evaluateInviteReward({...base, inviterRewardCount: 5, inviteeSignedIn: false}).reason, 'not_signed_in');
});

test('화면 배선: 지갑 화면에 친구 초대 칸(복사·공유), 첫 미션 인증 때 초대 보너스(+500P) 안내, 게스트면 로그인 유도', () => {
  const main = read('../game/main.js');
  const data = read('../game/data.js');
  const invite = read('../game/invite.js');
  assert(main.includes("from './invite.js?v=4'"), 'main.js 가 invite.js v3 를 불러야 합니다');
  assert(main.includes('mountInviteBox(invite,'), '지갑 화면의 친구 초대 칸');
  assert(main.includes('function renderWallet()'), '지갑 화면');
  assert(main.includes('applyPendingInviteRef'), '세션이 준비되면 ?ref= 코드를 회원 문서에 남깁니다');
  assert(main.includes('inviteBonus'), '첫 미션 인증 결과의 초대 보너스(P) 안내');
  assert(!/inviteStarlight/.test(main), '초대 별빛 안내 제거');
  assert(main.includes("requireSignIn('invite')"), '게스트가 친구 초대를 누르면 Google/Apple 로그인 유도');
  assert(main.includes('💌 친구 초대하고 +${INVITE.points}P 받기'), '지갑 초대 칸 제목이 +500P 보상');
  assert(main.includes('나 +${INVITE.points}P, 친구 +${INVITE.points}P · 최대 ${INVITE.maxPerInviter}명 · 로그인 후 첫 미션 완료 시 지급'), '지갑 초대 칸 한 줄 안내(최대 5명)');
  assert(data.includes('captureInviteRefFromLocation();'), '?ref= 코드를 이 기기에 저장');
  assert(data.includes('export async function ensureInviteCode()'), '내 초대 코드 만들기');
  assert(data.includes('export async function applyPendingInviteRef()'), '초대 코드 귀속');
  assert(data.includes("F.where('inviteCode','==',code)"), '초대 코드로 초대한 사람 찾기');
  assert(data.includes("F.updateDoc(F.doc(db,'users',user.uid),{refCode:code})"), '내 회원 문서에 추천인 코드 기록');
  assert(invite.includes('navigator.share'), '공유 버튼');
  assert(invite.includes('copyText(link)'), '복사 버튼');
  assert(invite.includes('📋 링크 복사') && invite.includes('📤 공유하기'));
});

test('영어 화면: 친구 초대 문구가 영어로 바뀌고 한국어가 남지 않는다', () => {
  const cases = [
    ['💌 친구 초대하고 +500P 받기', '💌 Invite a friend and get +500P'],
    ['나 +500P, 친구 +500P · 최대 5명 · 로그인 후 첫 미션 완료 시 지급', 'You +500P, friend +500P · up to 5 friends · awarded after your first mission once signed in'],
    ['초대한 사람과 초대받은 친구 모두 Google·Apple 로그인 후 첫 미션 1회에 한 번만 +500P를 받고, 자기 자신은 초대할 수 없어요. 초대한 사람은 평생 최대 5명까지 보상을 받아요.', 'Both of you get +500P once, on your first mission after signing in with Google or Apple. You cannot invite yourself. Each inviter can earn rewards for up to 5 friends in total.'],
    ['🎉 친구 초대 링크로 들어왔어요! Google·Apple 로그인 후 첫 미션을 완료하면 +500P를 받아요.', '🎉 You came in through a friend’s invite link! Sign in with Google or Apple, then complete your first mission to get +500P.'],
    ['💌 친구 초대 보너스 +500P! 초대한 친구에게도 +500P를 드렸어요.', '💌 Invite bonus +500P! The friend who invited you also got +500P.'],
    ['친구 초대는 Google / Apple 로그인 후 할 수 있어요. 초대 보상 +500P도 로그인한 계정에 쌓여요.', 'Friend invites need a Google or Apple sign-in. The +500P reward is saved to your signed-in account.'],
    ['📋 링크 복사', '📋 Copy link'],
    ['📤 공유하기', '📤 Share'],
    ['초대 링크를 준비하고 있어요…', 'Preparing your invite link…'],
    ['다시 시도', 'Try again'],
    ['초대 링크를 복사했어요! 친구에게 붙여넣어 보내 주세요.', 'Invite link copied! Paste it and send it to a friend.'],
  ];
  for (const [ko, en] of cases) {
    assert.equal(english(ko), en, ko);
    assert(!/[\uac00-\ud7a3]/.test(english(ko)));
  }
});

test('오늘의 추천 미션 배너는 #actions 바로 위에 오고, 여행자 칩과 겹치지 않게 높이를 잰다', () => {
  const css = read('../game/style.css');
  const main = read('../game/main.js');
  const rule = css.match(/\.today-banner\{[^}]*\}/)[0];
  assert(rule.includes('bottom:calc(66px + var(--actions-h, 40px) + 10px + env(safe-area-inset-bottom))'), '배너는 #actions(66px) 위 + #actions 높이 + 10px');
  const z = Number((rule.match(/z-index:(\d+)/) || [])[1]);
  assert(z > 16, '배너 z-index 는 #actions(16)보다 위');
  assert(!rule.includes('bottom:calc(86px'), '옛 bottom 86px 규칙이 남아 있지 않아야 합니다');
  assert(main.includes("world.style.setProperty('--actions-h',actionsH+'px')"), '#actions 실제 높이를 --actions-h 로 넣습니다');
  assert(main.includes('new ResizeObserver(syncBottomLayout)'), '버튼이 켜지고 꺼질 때도 배너 자리를 다시 맞춥니다');
  /* 기존 패널 열림 규칙은 그대로 */
  assert(css.includes('#world.panel-open #landBar,#world.panel-open #actions,#world.panel-open #quick,#world.panel-open #todayBanner,#world.panel-open .visitor-menu{display:none!important}'));
});
