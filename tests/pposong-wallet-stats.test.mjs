/* 뽀송별 지갑 집계 순수 함수 점검 (2026-12-27)
   lib/pposong-wallet-stats.js · lib/display-format.js — DB·네트워크 없이 숫자와 공개 범위를 확인합니다. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ADMIN_EMAIL, NO_NAME, isAdminEmail, toMillis, cleanNickname, signInKind, rowFrom,
  buildRows, buildAdminSummary, rankWallets, buildPublicSummary, withMe,
} from '../lib/pposong-wallet-stats.js';
import { esc, fmtInt, fmtPoint, fmtCo2, fmtCo2Num, fmtDate, fmtDateTime } from '../lib/display-format.js';

const NOW = Date.parse('2026-12-27T00:00:00Z');

test('관리자 이메일은 808glocal@gmail.com 하나뿐이다(대소문자·앞뒤 공백 허용)', () => {
  assert.equal(ADMIN_EMAIL, '808glocal@gmail.com');
  assert.equal(isAdminEmail('808glocal@gmail.com'), true);
  assert.equal(isAdminEmail(' 808GLOCAL@gmail.com '), true);
  for (const bad of ['', null, undefined, '808glocal@gmail.com.evil.com', 'x808glocal@gmail.com', 'info@eco-quest.kr', '505glocal@gmail.com']) {
    assert.equal(isAdminEmail(bad), false, String(bad));
  }
});

test('시각 값은 Timestamp·Date·밀리초·ISO 어느 모양이든 밀리초로 맞춘다', () => {
  assert.equal(toMillis({ toMillis: () => 1234 }), 1234);
  assert.equal(toMillis({ seconds: 2 }), 2000);
  assert.equal(toMillis({ seconds: 2, nanoseconds: 500000000 }), 2500);
  assert.equal(toMillis(500), 500);
  assert.equal(toMillis(new Date(700)), 700);
  assert.equal(toMillis('2026-12-27T00:00:00Z'), NOW);
  assert.equal(toMillis(null), 0);
  assert.equal(toMillis(undefined), 0);
  assert.equal(toMillis('not-a-date'), 0);
});

test('닉네임은 제어문자를 지우고 20자까지만 남긴다', () => {
  assert.equal(cleanNickname('  루 크 \n '), '루 크');
  assert.equal(cleanNickname('가'.repeat(30)), '가'.repeat(20));
  assert.equal(cleanNickname(undefined), '');
});

test('가입 방식 — google · email(password) · anonymous · 기타', () => {
  assert.equal(signInKind({ providerIds: ['google.com'] }), 'google');
  assert.equal(signInKind({ providerIds: ['password'] }), 'email');
  assert.equal(signInKind({ providerIds: [], anonymous: true }), 'anonymous');
  assert.equal(signInKind({ providerIds: [] }), 'anonymous');
  assert.equal(signInKind({ providerIds: ['kakao.com'] }), 'other');
  assert.equal(signInKind(null), 'none');
});

test('buildRows: users 문서와 Auth 계정을 uid로 합치고, 닉네임이 없으면 Auth 표시 이름을 쓴다', () => {
  const members = [
    { uid: 'u1', data: { nickname: '루크', point: 100, co2: 1.5, missionCount: 3, streak: 2, createdAt: { toMillis: () => 1000 }, lastAt: { toMillis: () => 5000 }, shopOwned: ['shop-mat', 'shop-lamp'] } },
    { uid: 'u2', data: { point: 0, co2: 0, missionCount: 0, createdAt: { seconds: 2 } } },
    { uid: 'u3', data: { nickname: '', point: 0, co2: 0, missionCount: 0 } },
  ];
  const authAccounts = [
    { uid: 'u1', displayName: 'Auth 이름(무시)', providerIds: ['google.com'], anonymous: false, creationTime: 999, lastSignInTime: 7777 },
    { uid: 'u2', displayName: '학생박민하', providerIds: ['password'], anonymous: false, creationTime: 2222 },
    { uid: 'u9', displayName: '', providerIds: [], anonymous: true, creationTime: 3000 },
  ];
  const rows = buildRows({ members, authAccounts });
  assert.equal(rows.length, 4);
  const byUid = Object.fromEntries(rows.map((r) => [r.uid, r]));

  assert.equal(byUid.u1.nickname, '루크');
  assert.equal(byUid.u1.signIn, 'google');
  assert.equal(byUid.u1.hasWallet, true);
  assert.equal(byUid.u1.point, 100);
  assert.equal(byUid.u1.co2Kg, 1.5);
  assert.equal(byUid.u1.missionCount, 3);
  assert.equal(byUid.u1.shopItemCount, 2);
  assert.equal(byUid.u1.createdAt, 1000);
  assert.equal(byUid.u1.lastAt, 5000);
  assert.equal(byUid.u1.lastActivityAt, 5000);
  assert.equal(byUid.u1.lastSignInAt, 7777);

  assert.equal(byUid.u2.nickname, '학생박민하', 'users 문서에 닉네임이 없으면 Auth 표시 이름');
  assert.equal(byUid.u2.signIn, 'email');
  assert.equal(byUid.u2.createdAt, 2000);
  assert.equal(byUid.u2.lastActivityAt, null);

  assert.equal(byUid.u3.nickname, '');
  assert.equal(byUid.u3.hasWallet, true);

  assert.equal(byUid.u9.hasWallet, false, '지갑 문서가 없는 익명 방문자도 한 줄로');
  assert.equal(byUid.u9.point, null);
  assert.equal(byUid.u9.signIn, 'anonymous');
  assert.equal(byUid.u9.createdAt, 3000);
});

test('마지막 활동은 lastAt 과 lastAdRewardAt 중 더 늦은 쪽이다', () => {
  const row = rowFrom('u1', { point: 5, lastAt: { toMillis: () => 1000 }, lastAdRewardAt: { toMillis: () => 9000 } }, null);
  assert.equal(row.lastActivityAt, 9000);
  assert.equal(row.lastRewardAt, 9000);
});

test('buildAdminSummary: 전체 합계와 최근 7일 증가량', () => {
  const rows = buildRows({
    members: [
      { uid: 'u1', data: { nickname: '루크', point: 100, co2: 1.5, missionCount: 3, createdAt: { toMillis: () => NOW - 40 * 86400000 } } },
      { uid: 'u2', data: { nickname: '연필', point: 50, co2: 0.5, missionCount: 1, createdAt: { toMillis: () => NOW - 86400000 } } },
      { uid: 'u3', data: { nickname: '게스트', point: 0, co2: 0, missionCount: 0, createdAt: { toMillis: () => NOW - 2 * 86400000 } } },
    ],
    authAccounts: [
      { uid: 'u1', providerIds: ['google.com'], anonymous: false, creationTime: 1 },
      { uid: 'u9', providerIds: [], anonymous: true, creationTime: NOW - 1000 },
    ],
  });
  const activity7 = { missionCount: 2, missionCo2: 0.46, missionPoint: 10, ledgerNet: 15, ledgerDocCount: 3, truncated: false };
  const { totals } = buildAdminSummary({ rows, activity7, globalDoc: { totalUsers: 3 }, now: NOW });

  assert.equal(totals.memberCount, 3);
  assert.equal(totals.authCount, 4);
  assert.equal(totals.anonymousCount, 1);
  assert.equal(totals.noWalletCount, 1);
  assert.equal(totals.activeMemberCount, 2);
  assert.equal(totals.totalPoint, 150);
  assert.equal(totals.totalCo2Kg, 2);
  assert.equal(totals.totalMissionCount, 4);
  assert.equal(totals.newMembers7d, 2, '지갑 문서 createdAt 기준 최근 7일 새 가입');
  assert.equal(totals.missions7d, 2);
  assert.equal(totals.co2Last7dKg, 0.46);
  assert.equal(totals.missionPoint7d, 10);
  assert.equal(totals.ledgerNet7d, 15);
  assert.equal(totals.pointGain7d, 25, '미션 기록 + 광고·상점 원장');
  assert.equal(totals.sevenDayCutoff, NOW - 7 * 86400000);
});

test('공개 랭킹: 포인트 순, 동점은 같은 순위(1, 2, 2, 4), 실천 없는 지갑은 빠진다', () => {
  const rows = [
    rowFrom('uA', { nickname: '루크', point: 100, co2: 1.0, missionCount: 3 }, null),
    rowFrom('uB', { nickname: '연필', point: 50, co2: 0.5, missionCount: 2 }, null),
    rowFrom('uC', { nickname: '지구지킴이', point: 50, co2: 0.2, missionCount: 1 }, null),
    rowFrom('uD', { nickname: '게스트', point: 0, co2: 0, missionCount: 0 }, null),
    rowFrom('uE', { nickname: '', point: 10, co2: 0.1, missionCount: 1 }, null),
    rowFrom('uZ', null, { providerIds: [], anonymous: true }),
  ];
  const view = buildPublicSummary(rows, { now: NOW, topN: 20 });
  assert.equal(view.ok, true);
  assert.equal(view.generatedAt, NOW);

  assert.equal(view.totals.participants, 5, '지갑 있는 사람만');
  assert.equal(view.totals.activeParticipants, 4);
  assert.equal(view.totals.totalPoint, 210);
  assert.equal(view.totals.totalCo2Kg, 1.8);
  assert.equal(view.totals.totalMissionCount, 7);

  assert.deepEqual(view.ranking.map((r) => [r.rank, r.nickname, r.point, r.co2Kg]), [
    [1, '루크', 100, 1],
    [2, '연필', 50, 0.5],
    [2, '지구지킴이', 50, 0.2],
    [4, NO_NAME, 10, 0.1],
  ]);
  for (const e of view.ranking) {
    assert.deepEqual(Object.keys(e).sort(), ['co2Kg', 'nickname', 'point', 'rank'], '공개 항목은 순위·닉네임·포인트·CO₂ 뿐');
  }
  const text = JSON.stringify(view);
  assert.ok(!text.includes('"uid"') && !text.includes('uA') && !text.includes('@'), 'uid·이메일이 응답에 없어야 한다');
  assert.ok(!/createdAt|lastAt|lastActivityAt|email|phone/i.test(text));
});

test('공개 집계는 topN(20) 까지만 싣고, 모두 0이면 빈 랭킹이다', () => {
  const many = Array.from({ length: 30 }, (_, i) => rowFrom('u' + i, { nickname: '여행자' + i, point: 100 - i, co2: i / 10, missionCount: 1 }, null));
  const view = buildPublicSummary(many, { now: NOW });
  assert.equal(view.ranking.length, 20);
  assert.equal(view.ranking[0].point, 100);
  assert.equal(view.ranking[19].point, 81);

  const empty = buildPublicSummary([], { now: NOW });
  assert.deepEqual(empty.totals, { participants: 0, activeParticipants: 0, totalPoint: 0, totalCo2Kg: 0, totalMissionCount: 0 });
  assert.deepEqual(empty.ranking, []);
  assert.equal(empty.ok, true);
});

test('withMe: 내 순위·누적을 붙이고 uid 대신 내 줄에만 isMe 를 단다', () => {
  const rows = [
    rowFrom('uA', { nickname: '루크', point: 100, co2: 1.0, missionCount: 3 }, null),
    rowFrom('uB', { nickname: '연필', point: 50, co2: 0.5, missionCount: 2 }, null),
    rowFrom('uC', { nickname: '지구지킴이', point: 50, co2: 0.2, missionCount: 1 }, null),
    rowFrom('uD', { nickname: '게스트', point: 0, co2: 0, missionCount: 0 }, null),
  ];
  const view = buildPublicSummary(rows, { now: NOW });
  const mine = withMe(view, rows, 'uB');
  assert.equal(mine.meState, 'ranked');
  assert.deepEqual(mine.me, { rank: 2, totalRanked: 3, nickname: '연필', point: 50, co2Kg: 0.5, missionCount: 2 });
  assert.deepEqual(mine.ranking.map((e) => !!e.isMe), [false, true, false], '내 줄 하나만 강조');
  assert.ok(!JSON.stringify(mine).includes('uB'), 'uid 는 응답에 없다');

  const unranked = withMe(view, rows, 'uD');
  assert.equal(unranked.meState, 'unranked');
  assert.equal(unranked.me.rank, null);
  assert.equal(unranked.me.point, 0);
  assert.ok(unranked.ranking.every((e) => !e.isMe));

  const guest = withMe(view, rows, 'uZ');
  assert.equal(guest.me, null);
  assert.equal(guest.meState, 'no-wallet');

  const anonymous = withMe(view, rows, '');
  assert.equal(anonymous.me, undefined, '토큰 없이는 me 를 아예 넣지 않는다');
  assert.equal(anonymous.meState, undefined);
});

test('withMe: 닉네임·포인트·CO₂가 똑같은 두 사람이어도 내 uid 자리만 isMe 로 표시한다', () => {
  const rows = [
    rowFrom('uX', { nickname: '지구지킴이', point: 30, co2: 0.5, missionCount: 1 }, null),
    rowFrom('uY', { nickname: '지구지킴이', point: 30, co2: 0.5, missionCount: 1 }, null),
  ];
  const view = buildPublicSummary(rows, { now: NOW });
  assert.equal(view.ranking.length, 2);
  assert.equal(view.ranking[0].rank, 1);
  assert.equal(view.ranking[1].rank, 1, '동점은 같은 순위');
  const mineY = withMe(view, rows, 'uY');
  assert.deepEqual(mineY.ranking.map((e) => !!e.isMe), [false, true]);
  const mineX = withMe(view, rows, 'uX');
  assert.deepEqual(mineX.ranking.map((e) => !!e.isMe), [true, false]);
});

test('rankWallets 는 원본 배열을 건드리지 않는다', () => {
  const rows = [
    rowFrom('uA', { nickname: '가', point: 1, co2: 1, missionCount: 1 }, null),
    rowFrom('uB', { nickname: '나', point: 9, co2: 1, missionCount: 1 }, null),
  ];
  const before = rows.map((r) => r.uid).join(',');
  const ranked = rankWallets(rows);
  assert.equal(ranked[0].uid, 'uB');
  assert.equal(rows.map((r) => r.uid).join(','), before);
});

test('숫자·시각 표기 — 자릿수 그대로, CO₂는 소수 둘째자리, 한국 시간', () => {
  assert.equal(fmtInt(1555400), '1,555,400');
  assert.equal(fmtPoint(1555400), '1,555,400 P');
  assert.equal(fmtPoint(0), '0 P');
  assert.equal(fmtCo2Num(2781.222), '2,781.22');
  assert.equal(fmtCo2(2781.222), '2,781.22 kg');
  assert.equal(fmtCo2(0), '0.00 kg');
  assert.equal(fmtCo2(31.432), '31.43 kg');
  assert.equal(fmtDate(Date.parse('2026-06-24T15:30:00Z')), '2026-06-25', '한국 시간은 UTC보다 9시간 빠르다');
  assert.equal(fmtDateTime(Date.parse('2026-12-26T12:15:00Z')), '2026-12-26 21:15');
  assert.equal(fmtDateTime(0), '—');
  assert.equal(fmtDate(null), '—');
  assert.equal(esc('<img src=x onerror=alert(1)>'), '&lt;img src=x onerror=alert(1)&gt;');
});
