/* 뽀송별 관리 화면(admin/index.html)의 HTML 조각 (2026-12-27)
   api/admin-wallet.js 가 준 지갑 목록·합계를 표로 그립니다. DOM을 직접 만지지 않는 순수 함수라
   node:test 로 숫자 표기·검색·정렬을 그대로 확인할 수 있습니다. */
import { esc, fmtInt, fmtPoint, fmtCo2, fmtCo2Num, fmtDate, fmtDateTime } from '../lib/display-format.js';

export const SIGN_IN_LABEL = { google: 'Google', email: '이메일', anonymous: '익명', other: '기타', none: '계정' };
export const NO_NAME = '이름 없는 여행자';

/* 맨 위 합계 카드 + 최근 7일 */
export function summaryCardsHtml(totals = {}) {
  const t = totals || {};
  const active = Number(t.activeMemberCount) || 0;
  const members = Number(t.memberCount) || 0;
  const noWallet = Number(t.noWalletCount) || 0;
  const truncated = t.activityTruncated
    ? '<p class="warn">최근 7일 기록이 2,000건을 넘어 앞의 2,000건만 셌어요.</p>' : '';
  return `
    <div class="cards">
      <article class="card">
        <span class="card-label">지갑 있는 사람</span>
        <strong class="card-num">${fmtInt(members)}<small>명</small></strong>
        <span class="card-sub">${members === 0 ? '아직 지갑 문서가 없어요' : `그중 ${fmtInt(active)}명이 실천을 남겼어요`}</span>
      </article>
      <article class="card">
        <span class="card-label">총 포인트</span>
        <strong class="card-num">${fmtInt(t.totalPoint)}<small> P</small></strong>
        <span class="card-sub">users 문서 point 합계</span>
      </article>
      <article class="card">
        <span class="card-label">총 추정 CO₂</span>
        <strong class="card-num">${fmtCo2Num(t.totalCo2Kg)}<small> kg</small></strong>
        <span class="card-sub">users 문서 co2 합계</span>
      </article>
      <article class="card">
        <span class="card-label">총 실천 횟수</span>
        <strong class="card-num">${fmtInt(t.totalMissionCount)}<small>회</small></strong>
        <span class="card-sub">missionCount 합계</span>
      </article>
      <article class="card">
        <span class="card-label">인증 계정</span>
        <strong class="card-num">${fmtInt(t.authCount)}<small>개</small></strong>
        <span class="card-sub">익명 ${fmtInt(t.anonymousCount)}개 · 지갑 없는 계정 ${fmtInt(noWallet)}개</span>
      </article>
    </div>
    <div class="seven">
      <h3>최근 7일</h3>
      <div class="mini-grid">
        <div class="mini"><span>새 가입</span><strong>${fmtInt(t.newMembers7d)}명</strong></div>
        <div class="mini"><span>쌓인 포인트</span><strong>${fmtPoint(t.pointGain7d)}</strong></div>
        <div class="mini"><span>미션</span><strong>${fmtInt(t.missions7d)}회</strong></div>
        <div class="mini"><span>추정 CO₂</span><strong>${fmtCo2(t.co2Last7dKg)}</strong></div>
      </div>
      <p class="card-sub">쌓인 포인트 = 미션 기록 ${fmtPoint(t.missionPoint7d)} + 광고·부스트·상점 원장 ${fmtPoint(t.ledgerNet7d)}${Number(t.ledgerDocCount7d) === 0 ? ' (이 기간 pointLedgers 기록은 아직 없어요)' : ` (원장 ${fmtInt(t.ledgerDocCount7d)}건)`}</p>
      ${truncated}
    </div>`;
}

/* 참고용 — 사이트 통계 문서(stats/global)에 적힌 숫자 */
export function globalDocText(g) {
  if (!g || typeof g.totalUsers !== 'number') return '';
  const parts = [`누적 회원 ${fmtInt(g.totalUsers)}명`];
  if (typeof g.totalCo2 === 'number') parts.push(`누적 CO₂ ${fmtCo2(g.totalCo2)}`);
  if (typeof g.totalParticipants === 'number') parts.push(`실천 참여자 ${fmtInt(g.totalParticipants)}명`);
  if (typeof g.todayUsers === 'number') parts.push(`${g.todayDate || '오늘'} 새 회원 ${fmtInt(g.todayUsers)}명`);
  return `참고 · 사이트 통계 문서(stats/global): ${parts.join(' · ')}`;
}

/* 닉네임 찾기 · 지갑 없는 익명 방문자 보기 */
export function filterRows(rows, { query = '', includeNoWallet = false } = {}) {
  const q = String(query || '').trim().toLowerCase();
  return (rows || []).filter((r) => {
    if (!r) return false;
    if (!includeNoWallet && !r.hasWallet) return false;
    if (!q) return true;
    const name = String(r.nickname || NO_NAME).toLowerCase();
    return name.includes(q);
  });
}

/* 정렬 — 값이 없는 줄(지갑 없는 계정의 포인트 등)은 항상 뒤로 */
export function sortRows(rows, sort = 'point') {
  const numOf = (r, k) => (r[k] == null ? null : Number(r[k]));
  const desc = (k) => (a, b) => {
    const x = numOf(a, k), y = numOf(b, k);
    if (x == null && y == null) return 0;
    if (x == null) return 1;
    if (y == null) return -1;
    return y - x;
  };
  const ascTime = (k) => (a, b) => (b[k] || 0) - (a[k] || 0);
  const byName = (a, b) => String(a.nickname || '').localeCompare(String(b.nickname || ''), 'ko');
  const out = [...(rows || [])];
  switch (sort) {
    case 'co2': out.sort((a, b) => desc('co2Kg')(a, b) || desc('point')(a, b) || byName(a, b)); break;
    case 'mission': out.sort((a, b) => desc('missionCount')(a, b) || desc('point')(a, b) || byName(a, b)); break;
    case 'recent': out.sort((a, b) => ascTime('lastActivityAt')(a, b) || desc('point')(a, b) || byName(a, b)); break;
    case 'created': out.sort((a, b) => ascTime('createdAt')(a, b) || byName(a, b)); break;
    case 'name': out.sort((a, b) => byName(a, b) || desc('point')(a, b)); break;
    case 'point':
    default: out.sort((a, b) => desc('point')(a, b) || ascTime('lastActivityAt')(a, b) || byName(a, b));
  }
  return out;
}

export function rowHtml(r, index) {
  const name = esc(r.nickname || NO_NAME);
  const kind = esc(r.signIn || 'none');
  const noWallet = !r.hasWallet;
  const badges = `<span class="badge b-${kind}">${esc(SIGN_IN_LABEL[r.signIn] || '계정')}</span>${noWallet ? '<span class="badge b-nowallet">지갑 없음</span>' : ''}`;
  return `<tr class="${noWallet ? 'no-wallet' : ''}">
    <td data-label="#" class="num">${index + 1}</td>
    <td data-label="닉네임" class="name"><span class="nm">${name}</span>${badges}</td>
    <td data-label="포인트" class="num">${noWallet ? '—' : fmtPoint(r.point)}</td>
    <td data-label="추정 CO₂" class="num">${noWallet ? '—' : fmtCo2(r.co2Kg)}</td>
    <td data-label="실천" class="num">${noWallet ? '—' : `${fmtInt(r.missionCount)}회`}</td>
    <td data-label="마지막 활동" class="date">${noWallet ? '—' : fmtDateTime(r.lastActivityAt)}</td>
    <td data-label="가입일" class="date">${fmtDate(r.createdAt)}</td>
  </tr>`;
}

export function rowsHtml(rows) {
  if (!rows || !rows.length) return '<tr><td colspan="7" class="empty-row">조건에 맞는 사람이 없어요.</td></tr>';
  return rows.map((r, i) => rowHtml(r, i)).join('');
}

export function countText(shown, totals = {}) {
  const t = totals || {};
  return `${fmtInt(shown)}명 표시 · 지갑 있는 사람 ${fmtInt(t.memberCount)}명 · 인증 계정 ${fmtInt(t.authCount)}개(익명 ${fmtInt(t.anonymousCount)}개)`;
}

export function loadedAtText(ms) {
  return ms ? `불러온 시각 ${fmtDateTime(ms)} (한국 시간)` : '';
}
