/* 뽀송별 1.4.0 → 1.5.0 📜 내 디지털 탄소 인증서 — 비매매 · 증명 전용 (2027-01-02)
   ────────────────────────────────────────────────────────────────────────
   · 사용자의 실제 누적 기록(미션 사진 인증 · 걸음 · 줍깅 · 퀴즈)과 수동 통행 기록(trip-dmrv)으로
     인증서 payload 를 만들고, Web Crypto 의 crypto.subtle.digest('SHA-256', ...) 로 지문(해시)을 계산합니다.
     순수 클라이언트 모듈 — 새 API 없음.
   · 1.5.0 스키마 v2: payload.schema = 'eq-carbon-cert-v2' · payload.tripSummary 추가
     (통행 건수 · 총 거리 km · 추정 절감 kg CO₂e · 통행 궤적 해시 목록 · baselineVersion · consentAt).
     기존 v1('pposong-carbon-cert') 인증서의 검증(verifyCarbonCert)은 그대로 됩니다 — 해시는 payload 모양과 무관합니다.
   · 비매매 · 증명 전용: 외부 지갑 연결 · 코인 매매 · 토큰 전송 · 민팅 · 현금 교환 기능은 하나도 없습니다(0개).
     포인트(1P = 1원)는 지금처럼 서버가 따로 쌓고, 이 인증서는 그 기록을 증명하지 않습니다 — 활동 기록의 지문입니다.
   · 미래 RWA(실물자산 토큰화) 연동은 빈 어댑터 슬롯만 두었습니다:
       payload.rwaAnchor = { status: 'planned', chain: null, txHash: null, tokenId: null }
       registerExternalRwaAdapter(adapter) 로 나중에 외부 어댑터를 끼우기 전까지는 아무 네트워크 요청도 하지 않습니다.
   · 예상 감축량은 자가 기록 기반 추정치(kg CO₂e)예요. 공식 인증·거래 단위가 아닙니다.
       미션 인증 CO₂(서버 기록) + 걸음 추정(1,000걸음 ≈ 0.16kg CO₂e, 도보 전환 추정). 줍깅·퀴즈는 활동 횟수만 증명합니다.
       통행 절감량(tripSummary.estimatedSavedKgCo2e)은 '참고 · dMRV 준비용 추정치 · VVB 검증 전' 이며 위 감축량에 합산하지 않습니다(걸음과 중복될 수 있어 따로 표시). */
import { summarizeTrips, loadTrips, readTripConsent, TRIP_FACTOR_VERSION, TRIP_DISCLAIMER } from './trip-dmrv.js?v=1';

export const CERT_SCHEMAS = Object.freeze({ v1: 'pposong-carbon-cert', v2: 'eq-carbon-cert-v2' });
export const CARBON_CERT = Object.freeze({
  schema: CERT_SCHEMAS.v2,
  legacySchema: CERT_SCHEMAS.v1,
  version: 2,
  title: '뽀송별 디지털 탄소 인증서',
  titleEn: 'Puffstar Digital Carbon Certificate',
  badge: '비매매 · 증명 전용',
  badgeEn: 'Non-tradable · Proof only',
  issuer: '에코퀘스트코리아 뽀송별',
  issuerEn: 'EcoQuest Korea · Puffstar',
  tradable: false,
  transferable: false,
  cashValue: 0,
  proofOnly: true,
  stepsCo2Per1000: 0.16,   // 1,000걸음 ≈ 0.16kg CO₂e (도보 전환 추정 · 공식 계수 아님)
  asOf: '2027-01-02',
  disclaimer: '자가 기록 기반 예상 감축량(추정) — 공식 인증·거래·현금 교환 아님. 비매매 · 증명 전용.',
});
/* 이 모듈이 하지 않는 일 — 외부 지갑 연결·거래·토큰 전송·민팅 (모두 false, 기능 0개) */
export const RWA_CAPABILITIES = Object.freeze({
  walletConnect: false, trading: false, tokenTransfer: false, minting: false, cashRedemption: false,
});

const int = (v) => { const n = Math.floor(Number(v) || 0); return n > 0 ? n : 0; };
const round3 = (v) => Math.round((Number(v) || 0) * 1000) / 1000;

export function kstDayString(date = new Date()) {
  try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date); }
  catch (e) { return new Date().toISOString().slice(0, 10); }
}

/* 키 순서를 고정한 JSON — 같은 기록이면 언제 계산해도 같은 SHA-256 이 나오게 합니다. */
export function canonicalJson(value) {
  if (Array.isArray(value)) return '[' + value.map(canonicalJson).join(',') + ']';
  if (value && typeof value === 'object') {
    return '{' + Object.keys(value).sort().filter(k => value[k] !== undefined).map(k => JSON.stringify(k) + ':' + canonicalJson(value[k])).join(',') + '}';
  }
  return JSON.stringify(value === undefined ? null : value);
}

/* 미래 RWA 앵커 슬롯 — 지금은 비어 있고(planned), 아직 어떤 체인에도 올리지 않습니다. */
export function emptyRwaAnchor() {
  return { status: 'planned', chain: null, txHash: null, tokenId: null };
}

/* 인증서 본문 만들기(순수 함수) — 스키마 v2(eq-carbon-cert-v2).
   input: { uid, nickname, day, profile: { missionCount, co2, point }, star: { walked, trashRounds, quizCorrect, missions },
            trips: [통행 요약...], tripConsent: { consentAt, ... } } */
export function buildCarbonCertPayload(input = {}) {
  const profile = input && input.profile && typeof input.profile === 'object' ? input.profile : {};
  const star = input && input.star && typeof input.star === 'object' ? input.star : {};
  const tripConsent = input && input.tripConsent && typeof input.tripConsent === 'object' ? input.tripConsent : null;
  const tripSummary = summarizeTrips(Array.isArray(input && input.trips) ? input.trips : [], tripConsent);
  const day = typeof (input && input.day) === 'string' && input.day ? input.day : kstDayString();
  const uid = String((input && input.uid) || 'guest').slice(0, 64) || 'guest';
  const nickname = String((input && input.nickname) || '여행자').slice(0, 20);
  const missions = Math.max(int(profile.missionCount), int(star.missions));
  const steps = int(star.walked);
  const ploggingRounds = int(star.trashRounds);
  const quizCorrect = int(star.quizCorrect);
  const missionCo2Kg = round3(Math.max(0, Number(profile.co2) || 0));
  const stepsCo2Kg = round3((steps / 1000) * CARBON_CERT.stepsCo2Per1000);
  const estimatedReductionKgCo2e = round3(missionCo2Kg + stepsCo2Kg);
  return {
    schema: CARBON_CERT.schema,
    version: CARBON_CERT.version,
    kind: 'non-tradable-proof',
    tradable: CARBON_CERT.tradable,
    transferable: CARBON_CERT.transferable,
    cashValue: CARBON_CERT.cashValue,
    proofOnly: CARBON_CERT.proofOnly,
    subject: { uid, nickname },
    issuedDay: day,
    activity: { missions, steps, ploggingRounds, quizCorrect },
    estimatedReductionKgCo2e,
    estimateBasis: {
      missionCo2Kg,
      stepsCo2Kg,
      stepsCo2Per1000Kg: CARBON_CERT.stepsCo2Per1000,
      note: '자가 기록 기반 추정 · 공식 인증 아님',
    },
    /* 1.5.0 스키마 v2: 수동 통행 기록 요약(원본 좌표 없음 — 거리·속도 구간·SHA-256 해시만) */
    tripSummary: {
      ...tripSummary,
      baselineVersion: tripSummary.baselineVersion || TRIP_FACTOR_VERSION,
      disclaimer: TRIP_DISCLAIMER,
      note: '통행 절감 추정은 참고 · dMRV 준비용 추정치 · VVB 검증 전 — 위 예상 감축량에 합산하지 않음',
    },
    rwaAnchor: emptyRwaAnchor(),
  };
}

/* 인증서 스키마 판별 — v1('pposong-carbon-cert') 인증서도 그대로 읽을 수 있습니다(기존 v1 호환). */
export function certSchemaOf(payload) {
  const s = payload && typeof payload === 'object' ? payload.schema : '';
  if (s === CERT_SCHEMAS.v2) return 2;
  if (s === CERT_SCHEMAS.v1) return 1;
  return 0;
}

/* SHA-256 지문(64자리 16진수) — Web Crypto crypto.subtle.digest 사용 */
export async function signCarbonCertHash(payload) {
  const webCrypto = (typeof globalThis !== 'undefined' && globalThis.crypto) || null;
  if (!webCrypto || !webCrypto.subtle || typeof webCrypto.subtle.digest !== 'function') {
    throw Object.assign(new Error('이 환경에서는 Web Crypto(SHA-256)를 쓸 수 없어요'), { code: 'no-subtle-crypto' });
  }
  const text = typeof payload === 'string' ? payload : canonicalJson(payload);
  const buf = await webCrypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export function shortHash(hash, n = 16) {
  return String(hash || '').replace(/[^0-9a-f]/gi, '').toLowerCase().slice(0, Math.max(0, Math.min(64, Number(n) || 16)));
}
/* 인증 ID: PPC-YYYYMMDD-<해시 앞 8자리 대문자> */
export function certIdFrom(day, hash) {
  const d = String(day || '').replace(/[^0-9]/g, '').slice(0, 8) || '00000000';
  return `PPC-${d}-${String(hash || '').slice(0, 8).toUpperCase() || '00000000'}`;
}

/* 인증서 만들기(비동기) — payload + SHA-256 + 표시용 값 */
export async function createCarbonCert(input = {}) {
  const payload = buildCarbonCertPayload(input);
  const hash = await signCarbonCertHash(payload);
  return {
    payload, hash,
    hash16: shortHash(hash, 16),
    certId: certIdFrom(payload.issuedDay, hash),
    issuedDay: payload.issuedDay,
    estimatedReductionKgCo2e: payload.estimatedReductionKgCo2e,
    tradable: false, proofOnly: true,
    rwaAnchor: { ...payload.rwaAnchor },
  };
}
/* 지문 검증 — 저장해 둔 해시가 이 payload 와 같은지 다시 계산해 봅니다. */
export async function verifyCarbonCert(payload, hash) {
  const again = await signCarbonCertHash(payload);
  return again === String(hash || '').toLowerCase();
}

/* ── 미래 RWA 연동용 빈 어댑터 슬롯 ──────────────────────────────────────────
   지금은 어댑터가 없어서 anchorCarbonCert 는 항상 planned 를 돌려주고 네트워크 요청을 하지 않습니다.
   나중에 외부 어댑터(예: 체인 앵커 서비스)를 붙일 때 anchor(cert) => { chain, txHash, tokenId } 를 넘기면 됩니다. */
let externalRwaAdapter = null;
export function registerExternalRwaAdapter(adapter) {
  if (adapter == null) { externalRwaAdapter = null; return true; }
  if (typeof adapter !== 'object' || typeof adapter.anchor !== 'function') return false;
  externalRwaAdapter = adapter;
  return true;
}
export function hasExternalRwaAdapter() { return !!externalRwaAdapter; }
export async function anchorCarbonCert(cert) {
  if (!externalRwaAdapter) return { anchored: false, ...emptyRwaAnchor() };
  try {
    const r = await externalRwaAdapter.anchor(cert);
    const txHash = r && typeof r.txHash === 'string' && r.txHash ? r.txHash : null;
    return {
      anchored: !!txHash, status: txHash ? 'anchored' : 'planned',
      chain: (r && typeof r.chain === 'string' && r.chain) || null,
      txHash, tokenId: (r && r.tokenId) || null,
    };
  } catch (e) {
    return { anchored: false, ...emptyRwaAnchor() };
  }
}

/* ── 화면 ─────────────────────────────────────────────────────────────────── */
function inputFromDeps(d = {}) {
  const s = d.getSession ? (d.getSession() || {}) : {};
  const p = s.profile || {}, u = s.user || {};
  const uid = String(u.uid || '');
  let trips = Array.isArray(d.trips) ? d.trips : null;
  let tripConsent = d.tripConsent || null;
  if (!trips || !tripConsent) {
    try {
      if (!trips) trips = loadTrips(uid || 'guest');
      if (!tripConsent) tripConsent = readTripConsent();
    } catch (e) { /* 저장소를 못 읽어도 인증서는 그대로 만듭니다 */ }
  }
  return {
    uid, nickname: p.nickname || u.displayName || '', day: d.day || kstDayString(),
    profile: p, star: (d.bag && d.bag.star) || {},
    trips: trips || [], tripConsent,
  };
}
function fmtKg(kg) {
  const n = Number(kg) || 0;
  return n > 0 && n < 0.01 ? n.toFixed(3) : n.toFixed(2);
}
function numFmt(n) { return (Number(n) || 0).toLocaleString('ko-KR'); }

/* 지갑 화면의 '📜 내 탄소 인증서 보기' 카드 — 인증 ID · 예상 감축량 · SHA-256 앞 16자리 · 비매매 · 증명 전용 */
export function mountCarbonCertCard(container, deps = {}) {
  if (!container) return null;
  const d = deps || {};
  const lang = d.lang || 'ko';
  const T = (ko, en) => (lang === 'en' ? en : ko);
  const card = document.createElement('div');
  card.className = 'group cert-entry';
  const head = document.createElement('div');
  head.className = 'cert-entry-head';
  const title = document.createElement('strong');
  title.textContent = T('📜 내 탄소 인증서 보기', '📜 View my carbon certificate');
  const badge = document.createElement('span');
  badge.className = 'cert-badge';
  badge.textContent = T(CARBON_CERT.badge, CARBON_CERT.badgeEn);
  head.append(title, badge);
  card.append(head);
  const summary = document.createElement('div');
  summary.className = 'cert-entry-body';
  summary.textContent = T('인증서를 계산하고 있어요…', 'Calculating your certificate…');
  card.append(summary);
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'primary wide cert-open';
  btn.textContent = T('📜 인증서 보기', '📜 Open certificate');
  btn.addEventListener('click', () => { if (typeof d.onOpen === 'function') d.onOpen(); });
  card.append(btn);
  container.append(card);
  createCarbonCert(inputFromDeps(d)).then(cert => {
    summary.replaceChildren();
    const row = (label, value, mono) => {
      const line = document.createElement('div');
      line.className = 'cert-line';
      const k = document.createElement('small'); k.textContent = label;
      const v = document.createElement('strong'); if (mono) v.className = 'cert-mono'; v.textContent = value;
      line.append(k, v);
      return line;
    };
    const ts = (cert.payload && cert.payload.tripSummary) || {};
    const lines = [
      row(T('예상 감축량', 'Estimated reduction'), `${fmtKg(cert.estimatedReductionKgCo2e)} kg CO₂e`),
      row(T('인증 ID', 'Certificate ID'), cert.certId),
      row('SHA-256', cert.hash16, true),
    ];
    if (ts.tripCount > 0) {
      lines.push(row(T('통행 기록', 'Trips'), T(
        `통행 ${ts.tripCount}건 · ${ts.totalDistanceKm} km · 절감 추정 ${fmtKg(ts.estimatedSavedKgCo2e)} kg CO₂e`,
        `${ts.tripCount} trips · ${ts.totalDistanceKm} km · est. saved ${fmtKg(ts.estimatedSavedKgCo2e)} kg CO₂e`
      )));
    }
    summary.append(...lines);
  }).catch(() => {
    summary.textContent = T('이 브라우저에서는 암호화 해시(Web Crypto)를 쓸 수 없어 인증서를 계산하지 못해요.', 'Web Crypto (SHA-256) is unavailable here, so the certificate cannot be computed.');
  });
  return card;
}

/* 인증서 전체 화면 — A안 숲녹색 증명서 */
export function mountCarbonCertPanel(container, deps = {}) {
  if (!container) return null;
  const d = deps || {};
  const lang = d.lang || 'ko';
  const T = (ko, en) => (lang === 'en' ? en : ko);
  const wrap = document.createElement('div');
  wrap.className = 'cert-wrap';

  function draw(cert, error) {
    wrap.replaceChildren();
    const sheet = document.createElement('div');
    sheet.className = 'cert-sheet';
    const top = document.createElement('div');
    top.className = 'cert-top';
    const emblem = document.createElement('span');
    emblem.className = 'cert-emblem';
    emblem.textContent = '🌿';
    const titles = document.createElement('div');
    titles.className = 'cert-titles';
    const t1 = document.createElement('strong'); t1.textContent = T(CARBON_CERT.title, CARBON_CERT.titleEn);
    const t2 = document.createElement('small'); t2.textContent = T(CARBON_CERT.issuer, CARBON_CERT.issuerEn);
    titles.append(t1, t2);
    const badge = document.createElement('span');
    badge.className = 'cert-badge';
    badge.textContent = T(CARBON_CERT.badge, CARBON_CERT.badgeEn);
    top.append(emblem, titles, badge);
    sheet.append(top);

    if (error || !cert) {
      const err = document.createElement('p');
      err.className = 'cert-error';
      err.textContent = T('이 브라우저에서는 암호화 해시(Web Crypto)를 쓸 수 없어 인증서를 계산하지 못했어요.', 'Web Crypto (SHA-256) is unavailable here, so the certificate could not be computed.');
      sheet.append(err);
      wrap.append(sheet);
      return;
    }

    const payload = cert.payload;
    const subj = document.createElement('div');
    subj.className = 'cert-subject';
    const who = document.createElement('strong'); who.textContent = payload.subject.nickname || T('여행자', 'Traveler');
    const issued = document.createElement('small'); issued.textContent = T(`발급일 ${payload.issuedDay} · v${payload.version || CARBON_CERT.version}`, `Issued ${payload.issuedDay} · v${payload.version || CARBON_CERT.version}`);
    subj.append(who, issued);
    sheet.append(subj);

    const red = document.createElement('div');
    red.className = 'cert-reduction';
    const rl = document.createElement('small'); rl.textContent = T('예상 감축량', 'Estimated reduction');
    const rv = document.createElement('strong');
    rv.append(document.createTextNode(fmtKg(cert.estimatedReductionKgCo2e) + ' '));
    const unit = document.createElement('em'); unit.textContent = 'kg CO₂e';
    rv.append(unit);
    const rn = document.createElement('small'); rn.textContent = T('자가 기록 기반 추정 — 공식 인증·거래 단위 아님', 'Self-reported estimate — not an official credit or tradable unit');
    red.append(rl, rv, rn);
    sheet.append(red);

    const rows = document.createElement('div');
    rows.className = 'cert-rows';
    const addRow = (label, value, mono) => {
      const row = document.createElement('div'); row.className = 'cert-row';
      const k = document.createElement('small'); k.textContent = label;
      const v = document.createElement('strong'); if (mono) v.className = 'cert-mono'; v.textContent = value;
      row.append(k, v); rows.append(row);
    };
    addRow(T('인증 ID', 'Certificate ID'), cert.certId);
    addRow(T('SHA-256 (앞 16자리)', 'SHA-256 (first 16)'), cert.hash16, true);
    addRow(T('활동 기록', 'Activity'), T(
      `미션 ${numFmt(payload.activity.missions)}회 · 걸음 ${numFmt(payload.activity.steps)} · 줍깅 ${numFmt(payload.activity.ploggingRounds)}바퀴 · 퀴즈 ${numFmt(payload.activity.quizCorrect)}문제`,
      `Missions ${numFmt(payload.activity.missions)} · Steps ${numFmt(payload.activity.steps)} · Plogging ${numFmt(payload.activity.ploggingRounds)} rounds · Quiz ${numFmt(payload.activity.quizCorrect)}`
    ));
    /* 1.5.0 스키마 v2 — 수동 통행 기록(trip-dmrv) 요약. 원본 좌표 없이 거리·속도 구간·SHA-256 해시 목록만 */
    const ts = payload.tripSummary || summarizeTrips([], null);
    addRow(T('통행 기록 요약 (dMRV)', 'Trip summary (dMRV)'), T(
      `통행 ${numFmt(ts.tripCount)}건${ts.flaggedCount ? ` (의심 ${numFmt(ts.flaggedCount)}건 제외)` : ''} · 총 ${ts.totalDistanceKm} km · 절감 추정 ${fmtKg(ts.estimatedSavedKgCo2e)} kg CO₂e`,
      `Trips ${numFmt(ts.tripCount)}${ts.flaggedCount ? ` (${numFmt(ts.flaggedCount)} flagged excluded)` : ''} · ${ts.totalDistanceKm} km · est. saved ${fmtKg(ts.estimatedSavedKgCo2e)} kg CO₂e`
    ));
    addRow(T('통행 궤적 해시 (SHA-256)', 'Trip track hashes (SHA-256)'), ts.tripHashes && ts.tripHashes.length
      ? ts.tripHashes.slice(0, 3).map(h => shortHash(h, 12)).join(' · ') + (ts.tripHashes.length > 3 ? ` +${ts.tripHashes.length - 3}` : '')
      : T('아직 기록한 통행 없음', 'No trips yet'), true);
    addRow(T('통행 기준 계수 · 위치 동의', 'Trip factors · consent'), T(
      `${ts.baselineVersion} · 승용차 210 g CO₂e/km 기준 · ${ts.disclaimer || TRIP_DISCLAIMER}${ts.consentAt ? ` · 동의 ${ts.consentAt}` : ''}`,
      `${ts.baselineVersion} · 210 g CO₂e/km car baseline · ${ts.disclaimer || TRIP_DISCLAIMER}${ts.consentAt ? ` · consent ${ts.consentAt}` : ''}`
    ));
    addRow(T('RWA 앵커', 'RWA anchor'), T(
      `예정(planned) · chain — · tx — — 나중에 연결할 빈 슬롯이에요`,
      `Planned · chain — · tx — (empty slot for a future anchor)`
    ));
    sheet.append(rows);

    const seal = document.createElement('div');
    seal.className = 'cert-seal';
    const s1 = document.createElement('strong'); s1.textContent = T('🔒 비매매 · 증명 전용', '🔒 Non-tradable · Proof only');
    const s2 = document.createElement('small'); s2.textContent = T('외부 지갑 연결 · 코인 매매 · 토큰 전송 기능 없음', 'No wallet connection, trading or token transfer');
    const s3 = document.createElement('small'); s3.className = 'cert-mono'; s3.textContent = `${payload.schema} · v1(${CARBON_CERT.legacySchema}) 호환`;
    seal.append(s1, s2, s3);
    sheet.append(seal);
    wrap.append(sheet);

    const note = document.createElement('p');
    note.className = 'note cert-note';
    note.textContent = T(
      '이 인증서는 내 뽀송별 활동 기록(미션·걸음·줍깅·퀴즈)과 수동 통행 요약을 SHA-256 지문으로 묶은 증명이에요. 돈으로 바꾸거나 팔 수 없고, 같은 기록이면 같은 지문이 나와요. 통행 절감량은 참고 · dMRV 준비용 추정치 · VVB 검증 전이에요. 포인트(1P = 1원)는 지금처럼 서버가 따로 기록해요.',
      'This certificate is a SHA-256 fingerprint of your Puffstar activity (missions, steps, plogging, quiz) and manual trip summaries. It has no cash value and cannot be sold. Trip savings are reference dMRV-prep estimates before VVB verification. Points (1P = 1 won) remain a separate server-side record.'
    );
    wrap.append(note);
    const again = document.createElement('button');
    again.type = 'button';
    again.className = 'quiet wide cert-refresh';
    again.textContent = T('🔄 기록으로 다시 계산하기', '🔄 Recalculate from my records');
    again.addEventListener('click', () => load());
    wrap.append(again);
  }

  function load() {
    wrap.replaceChildren();
    const loading = document.createElement('p');
    loading.className = 'cert-loading';
    loading.textContent = T('인증서를 계산하고 있어요…', 'Calculating your certificate…');
    wrap.append(loading);
    createCarbonCert(inputFromDeps(d)).then(cert => { if (container.isConnected) draw(cert, false); }).catch(() => { if (container.isConnected) draw(null, true); });
  }

  load();
  container.append(wrap);
  return { wrap, reload: load };
}
