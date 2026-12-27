/* 뽀송별 지갑 집계 — 관리 화면(api/admin-wallet.js)과 공개 집계(api/pposong-community.js)가 함께 쓰는 순수 함수 (2026-12-27)
   DB를 직접 읽지 않습니다. 숫자를 다듬고, 정렬하고, 공개용·관리용 모양으로 바꾸는 일만 합니다.

   코드에서 확인한 Firestore 필드만 씁니다:
     users/{uid}         nickname · point · co2 · missionCount · streak · createdAt · lastAt · lastAdRewardAt · shopOwned
     missionLogs/{id}    co2 · point · createdAt
     pointLedgers/{id}   amount · createdAt   (1.0.4 광고·부스트·상점 기록. 아직 문서가 없을 수 있음)
   전자영수증 내역은 이 Firebase 프로젝트에 저장하는 컬렉션이 없어서 다루지 않습니다.

   공개용 함수(buildPublicSummary · withMe)는 닉네임·포인트·추정 CO₂만 새 객체로 담습니다.
   이메일·uid·마지막 활동 시각·가입일·위치는 절대 담지 않습니다. */

export const ADMIN_EMAIL = '808glocal@gmail.com';
export const NO_NAME = '이름 없는 여행자';
export const TOP_N = 20;
export const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export function isAdminEmail(email) {
  return String(email ?? '').trim().toLowerCase() === ADMIN_EMAIL;
}

/* Firestore Timestamp · Date · 밀리초 숫자 · ISO 문자열을 모두 밀리초로 맞춥니다. 없으면 0. */
export function toMillis(v) {
  if (!v) return 0;
  if (typeof v.toMillis === 'function') return v.toMillis();
  if (typeof v.getTime === 'function') { const t = v.getTime(); return Number.isFinite(t) ? t : 0; }
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  if (typeof v.seconds === 'number') return v.seconds * 1000 + Math.floor(Number(v.nanoseconds || 0) / 1e6);
  const t = Date.parse(String(v));
  return Number.isFinite(t) ? t : 0;
}

export function cleanNickname(v) {
  return String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20);
}

const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const round2 = (n) => Math.round(num(n) * 100) / 100;
const round3 = (n) => Math.round(num(n) * 1000) / 1000;

/* Firebase Auth 계정의 가입 방식 — google · email(비밀번호) · anonymous · other */
export function signInKind(authUser) {
  if (!authUser) return 'none';
  const ids = Array.isArray(authUser.providerIds) ? authUser.providerIds : [];
  if (authUser.anonymous === true) return 'anonymous';
  if (ids.includes('google.com')) return 'google';
  if (ids.includes('password')) return 'email';
  if (ids.length) return 'other';
  return 'anonymous';
}

/* 관리 화면 한 줄 — users/{uid} 문서(지갑)와 Firebase Auth 계정을 uid 로 합칩니다.
   지갑 문서가 없는 계정(익명 방문자 등)도 hasWallet:false 로 한 줄을 만듭니다. */
export function rowFrom(uid, data, authUser) {
  const hasWallet = !!data;
  const d = data || {};
  const authName = authUser ? cleanNickname(authUser.displayName || '') : '';
  const nickname = cleanNickname(d.nickname || '') || authName;
  const createdAt = toMillis(d.createdAt) || (authUser ? toMillis(authUser.creationTime) : 0) || null;
  const lastAt = toMillis(d.lastAt) || null;
  const lastRewardAt = toMillis(d.lastAdRewardAt) || null;
  const lastActivityAt = Math.max(lastAt || 0, lastRewardAt || 0) || null;
  return {
    uid: String(uid),
    hasWallet,
    nickname,                    // 비어 있으면 화면에서 '이름 없는 여행자' 로 보여 줍니다
    signIn: signInKind(authUser),
    point: hasWallet ? num(d.point) : null,
    co2Kg: hasWallet ? round3(d.co2) : null,
    missionCount: hasWallet ? num(d.missionCount) : null,
    streak: hasWallet ? num(d.streak) : null,
    shopItemCount: hasWallet && Array.isArray(d.shopOwned) ? d.shopOwned.length : 0,
    createdAt,
    lastAt,
    lastRewardAt,
    lastActivityAt,
    lastSignInAt: authUser ? (toMillis(authUser.lastSignInTime) || null) : null,
  };
}

export function buildRows({ members, authAccounts }) {
  const byUid = new Map();
  for (const a of authAccounts || []) if (a && a.uid) byUid.set(String(a.uid), a);
  const seen = new Set();
  const rows = [];
  for (const m of members || []) {
    if (!m || !m.uid) continue;
    const uid = String(m.uid);
    if (seen.has(uid)) continue;
    seen.add(uid);
    rows.push(rowFrom(uid, m.data || {}, byUid.get(uid) || null));
  }
  for (const a of authAccounts || []) {
    if (!a || !a.uid) continue;
    const uid = String(a.uid);
    if (seen.has(uid)) continue;
    seen.add(uid);
    rows.push(rowFrom(uid, null, a));
  }
  return rows;
}

/* 관리 화면 맨 위 합계 + 최근 7일 증가량 */
export function buildAdminSummary({ rows, activity7, globalDoc, now = Date.now() }) {
  const wallets = (rows || []).filter((r) => r && r.hasWallet);
  const cutoff = now - WEEK_MS;
  let totalPoint = 0, totalCo2 = 0, totalMission = 0, activeMembers = 0, newMembers7d = 0;
  for (const r of wallets) {
    totalPoint += num(r.point);
    totalCo2 += num(r.co2Kg);
    totalMission += num(r.missionCount);
    if (num(r.missionCount) > 0 || num(r.point) > 0) activeMembers++;
    if (r.createdAt && r.createdAt >= cutoff) newMembers7d++;
  }
  const a7 = activity7 || {};
  const missionPoint7d = round2(a7.missionPoint);
  const ledgerNet7d = round2(a7.ledgerNet);
  return {
    generatedAt: now,
    totals: {
      memberCount: wallets.length,
      authCount: (rows || []).length,
      anonymousCount: (rows || []).filter((r) => r && r.signIn === 'anonymous').length,
      noWalletCount: (rows || []).filter((r) => r && !r.hasWallet).length,
      activeMemberCount: activeMembers,
      totalPoint: round2(totalPoint),
      totalCo2Kg: round3(totalCo2),
      totalMissionCount: totalMission,
      newMembers7d,
      missions7d: num(a7.missionCount),
      co2Last7dKg: round3(a7.missionCo2),
      pointGain7d: round2(missionPoint7d + ledgerNet7d),
      missionPoint7d,
      ledgerNet7d,
      ledgerDocCount7d: num(a7.ledgerDocCount),
      sevenDayCutoff: cutoff,
      activityTruncated: !!a7.truncated,
    },
    globalDoc: globalDoc || null,
  };
}

/* 포인트·CO₂·실천이 하나라도 쌓인 지갑만 랭킹에 올립니다. 동점은 같은 순위(1, 2, 2, 4). */
export function rankWallets(rows) {
  const ranked = (rows || [])
    .filter((r) => r && r.hasWallet && (num(r.point) > 0 || num(r.co2Kg) > 0))
    .map((r) => ({
      uid: String(r.uid || ''),
      nickname: cleanNickname(r.nickname) || NO_NAME,
      point: num(r.point),
      co2Raw: num(r.co2Kg),
    }));
  ranked.sort((a, b) => b.point - a.point || b.co2Raw - a.co2Raw || a.nickname.localeCompare(b.nickname, 'ko'));
  let prevPoint = null, prevRank = 0;
  return ranked.map((x, i) => {
    const rank = prevPoint !== null && x.point === prevPoint ? prevRank : i + 1;
    prevPoint = x.point;
    prevRank = rank;
    return { uid: x.uid, rank, nickname: x.nickname, point: x.point, co2Kg: round2(x.co2Raw) };
  });
}

/* 공개 집계 — 닉네임·포인트·추정 CO₂만 새 객체로 담습니다. uid·이메일·시각은 넣지 않습니다. */
export function buildPublicSummary(rows, { now = Date.now(), topN = TOP_N } = {}) {
  const wallets = (rows || []).filter((r) => r && r.hasWallet);
  let totalPoint = 0, totalCo2 = 0, totalMission = 0, active = 0;
  for (const r of wallets) {
    totalPoint += num(r.point);
    totalCo2 += num(r.co2Kg);
    totalMission += num(r.missionCount);
    if (num(r.point) > 0 || num(r.co2Kg) > 0 || num(r.missionCount) > 0) active++;
  }
  const ranking = rankWallets(rows)
    .slice(0, topN)
    .map((e) => ({ rank: e.rank, nickname: e.nickname, point: e.point, co2Kg: e.co2Kg }));
  return {
    ok: true,
    generatedAt: now,
    totals: {
      participants: wallets.length,
      activeParticipants: active,
      totalPoint: round2(totalPoint),
      totalCo2Kg: round2(totalCo2),
      totalMissionCount: totalMission,
    },
    ranking,
  };
}

/* 로그인한 사람의 순위·누적을 붙입니다(uid 는 응답에 넣지 않고 isMe 표시만 붙임).
   토큰이 없거나 지갑이 없으면 me:null. */
export function withMe(view, rows, uid) {
  const out = { ...view, ranking: (view.ranking || []).map((e) => ({ ...e })) };
  const id = String(uid || '');
  if (!id) return out;
  const mine = (rows || []).find((r) => r && String(r.uid) === id);
  if (!mine || !mine.hasWallet) {
    out.me = null;
    out.meState = 'no-wallet';
    return out;
  }
  const ranked = rankWallets(rows);
  const myIdx = ranked.findIndex((e) => e.uid === id);
  out.me = {
    rank: myIdx >= 0 ? ranked[myIdx].rank : null,
    totalRanked: ranked.length,
    nickname: cleanNickname(mine.nickname) || NO_NAME,
    point: num(mine.point),
    co2Kg: round2(mine.co2Kg),
    missionCount: num(mine.missionCount),
  };
  out.meState = myIdx >= 0 ? 'ranked' : 'unranked';
  for (let i = 0; i < out.ranking.length && i < ranked.length; i++) {
    if (ranked[i].uid === id) out.ranking[i].isMe = true;
  }
  return out;
}
