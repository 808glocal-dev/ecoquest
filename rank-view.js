/* 뽀송별 ‘함께 쌓은 별빛’ 화면(rank.html)의 HTML 조각 (2026-12-27)
   서버(api/pposong-community.js)가 준 공개 집계만 그립니다: 닉네임 · 포인트 · 추정 CO₂ · 순위 · 내 누적.
   DOM을 직접 만지지 않는 순수 함수라 node:test 로 문장과 숫자를 그대로 확인할 수 있습니다. */
import { esc, fmtInt, fmtPoint, fmtCo2, fmtCo2Num, fmtDateTime } from './lib/display-format.js';

export const MEDALS = ['🥇', '🥈', '🥉'];

export function rankBadge(rank) {
  return rank >= 1 && rank <= 3 ? MEDALS[rank - 1] : String(rank);
}

/* 맨 위 “지금까지 다 같이 쌓은 것” 카드 네 장 */
export function totalsHtml(totals = {}) {
  const participants = Number(totals.participants) || 0;
  const active = Number(totals.activeParticipants) || 0;
  const sub = participants === 0
    ? '첫 번째 여행자가 되어 보세요'
    : (active > 0 ? `그중 ${fmtInt(active)}명이 실천을 남겼어요` : '아직 실천을 남긴 여행자가 없어요');
  return `
    <div class="stat-grid">
      <article class="stat">
        <h3>함께한 여행자</h3>
        <p class="stat-num">${fmtInt(participants)}<span class="unit">명</span></p>
        <p class="stat-sub">${esc(sub)}</p>
      </article>
      <article class="stat">
        <h3>함께 모은 포인트</h3>
        <p class="stat-num">${fmtInt(totals.totalPoint)}<span class="unit"> P</span></p>
        <p class="stat-sub">뽀송별 안 아이템에 써요</p>
      </article>
      <article class="stat">
        <h3>함께 줄인 추정 CO₂</h3>
        <p class="stat-num">${fmtCo2Num(totals.totalCo2Kg)}<span class="unit"> kg</span></p>
        <p class="stat-sub">CO₂는 활동별 추정치예요</p>
      </article>
      <article class="stat">
        <h3>함께한 작은 실천</h3>
        <p class="stat-num">${fmtInt(totals.totalMissionCount)}<span class="unit">번</span></p>
        <p class="stat-sub">하나씩 모여 여기까지 왔어요</p>
      </article>
    </div>`;
}

/* “함께 쌓은 순” 랭킹 목록 — 1·2·3위 메달, 내 줄 강조 */
export function rankingHtml(ranking = []) {
  if (!ranking.length) {
    return `<div class="empty">
      <p class="empty-emoji" aria-hidden="true">✨</p>
      <p class="empty-title">아직 아무도 별빛을 쌓지 않았어요.</p>
      <p class="empty-sub">뽀송별에서 첫 실천을 남기면 여기에 첫 번째 이름이 올라요.</p>
      <a class="btn primary" href="/game/">뽀송별에서 첫 실천 남기기</a>
    </div>`;
  }
  const items = ranking.map((r) => {
    const top = r.rank >= 1 && r.rank <= 3 ? ` top top-${r.rank}` : '';
    const me = r.isMe ? ' me' : '';
    return `<li class="rank-row${top}${me}">
      <span class="rank-no" aria-label="${esc(r.rank)}위">${rankBadge(r.rank)}</span>
      <span class="rank-name">${esc(r.nickname || '이름 없는 여행자')}${r.isMe ? '<span class="me-tag">나</span>' : ''}</span>
      <span class="rank-nums">
        <strong>${fmtPoint(r.point)}</strong>
        <small>${fmtCo2(r.co2Kg)} CO₂</small>
      </span>
    </li>`;
  }).join('');
  return `<ol class="rank-list">${items}</ol>`;
}

/* 내 별빛 카드 — phase: loading(로그인 확인 중) · logged-out · signed-in · error */
export function meCardHtml(data, phase = 'loading') {
  if (phase === 'loading') return '<p class="me-line">로그인 정보를 확인하는 중이에요…</p>';
  if (phase === 'error') return '<p class="me-line">내 순위는 지금 불러오지 못했어요. 잠시 뒤 새로고침을 눌러 보세요.</p>';
  if (phase === 'logged-out') {
    return `<p class="me-line">로그인하면 내 순위와 쌓은 별빛을 볼 수 있어요.</p>
      <a class="btn ghost" href="/game/">뽀송별에서 로그인하기</a>`;
  }
  const me = data && data.me;
  const state = (data && data.meState) || '';
  if (me && state === 'ranked' && me.rank) {
    return `<p class="me-rank"><strong>${fmtInt(me.rank)}위</strong><span>${fmtInt(me.totalRanked)}명 중</span></p>
      <p class="me-name">${esc(me.nickname || '이름 없는 여행자')}</p>
      <p class="me-nums">${fmtPoint(me.point)} · ${fmtCo2(me.co2Kg)} CO₂ · 실천 ${fmtInt(me.missionCount)}회</p>
      <p class="me-note">위 목록에 내 줄이 있으면 노란 테두리로 표시돼요.</p>`;
  }
  if (state === 'unranked' && me) {
    return `<p class="me-line">아직 쌓인 별빛이 없어요. 뽀송별에서 첫 실천을 남겨 보세요.</p>
      <a class="btn ghost" href="/game/">뽀송별 가기</a>`;
  }
  return `<p class="me-line">아직 별빛 지갑이 없어요. 뽀송별에서 로그인하고 첫 실천을 남겨 보세요.</p>
    <a class="btn ghost" href="/game/">뽀송별 가기</a>`;
}

export function loadedAtText(ms) {
  return ms ? `불러온 시각 ${fmtDateTime(ms)} (한국 시간)` : '';
}
