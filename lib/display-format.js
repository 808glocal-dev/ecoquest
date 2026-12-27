/* 화면 숫자·날짜 표기 (2026-12-27) — 랭킹 화면(rank-view.js)과 관리 화면(admin/wallet-view.js)이 같이 씁니다.
   숫자는 자릿수를 줄이거나 반올림해 뭉개지 않습니다.
     포인트  : 203,694 P
     추정 CO₂: 2,781.22 kg  (소수 둘째자리)
     시각    : 한국 시간 2026-12-27 09:30 */

export function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const toNum = (n) => {
  const x = Number(n);
  return Number.isFinite(x) ? x : 0;
};

export function fmtInt(n) {
  return Math.round(toNum(n)).toLocaleString('ko-KR');
}

export function fmtPoint(n) {
  return `${fmtInt(n)} P`;
}

export function fmtCo2Num(kg) {
  return toNum(kg).toLocaleString('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function fmtCo2(kg) {
  return `${fmtCo2Num(kg)} kg`;
}

const KST_FMT = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

export function kstParts(ms) {
  const out = {};
  for (const part of KST_FMT.formatToParts(new Date(ms))) out[part.type] = part.value;
  return out;
}

export function fmtDate(ms) {
  if (!ms) return '—';
  const p = kstParts(ms);
  return `${p.year}-${p.month}-${p.day}`;
}

export function fmtDateTime(ms) {
  if (!ms) return '—';
  const p = kstParts(ms);
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
}
