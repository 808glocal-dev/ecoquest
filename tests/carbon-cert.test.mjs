/* 뽀송별 1.5.0 📜 내 디지털 탄소 인증서 — 비매매 · 증명 전용 · 스키마 v2 + 미래 RWA 앵커 빈 슬롯 점검 (2027-01-02)
   - 누적 실천(미션·걸음·줍깅·퀴즈) 기록 + 수동 통행 요약(tripSummary) → payload → SHA-256(Web Crypto crypto.subtle.digest) 지문
   - 스키마 v2: payload.schema = 'eq-carbon-cert-v2' · payload.tripSummary(통행 건수·총 거리 km·추정 절감 kg CO₂e·해시 목록·baselineVersion·consentAt)
   - 기존 v1('pposong-carbon-cert') 인증서도 verifyCarbonCert 로 그대로 검증(호환 유지)
   - 거래·지갑·토큰 전송·민팅 기능 0개 (비매매 · 증명 전용) · 외부 RWA 는 빈 슬롯(planned)과 registerExternalRwaAdapter 훅만
   - 인증서 ID·예상 감축량(kg CO₂e)·SHA-256 앞 16자리 · 지갑/내 별 카드 연결 · 새 api 없음(12개) */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import {
  CARBON_CERT, CERT_SCHEMAS, certSchemaOf, RWA_CAPABILITIES, emptyRwaAnchor, canonicalJson, buildCarbonCertPayload, signCarbonCertHash,
  shortHash, certIdFrom, createCarbonCert, verifyCarbonCert, registerExternalRwaAdapter, hasExternalRwaAdapter, anchorCarbonCert,
  kstDayString, mountCarbonCertCard, mountCarbonCertPanel,
} from '../game/carbon-cert.js';
import { buildTripSummary, summarizeTrips, TRIP_FACTOR_VERSION } from '../game/trip-dmrv.js';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const trim3 = (v) => Math.round((Number(v) || 0) * 1000) / 1000;
const sample = () => ({
  uid: 'u1', nickname: '현지', day: '2027-01-02',
  profile: { missionCount: 3, co2: 0.83, point: 120 },
  star: { walked: 12500, trashRounds: 2, quizCorrect: 4, missions: 3 },
});

test('인증서 상수: 스키마 v2 · 비매매 · 증명 전용 · 거래/지갑/토큰 전송/민팅 기능 0개', () => {
  assert.equal(CARBON_CERT.schema, 'eq-carbon-cert-v2');
  assert.equal(CARBON_CERT.legacySchema, 'pposong-carbon-cert');
  assert.equal(CARBON_CERT.version, 2);
  assert.deepEqual({ ...CERT_SCHEMAS }, { v1: 'pposong-carbon-cert', v2: 'eq-carbon-cert-v2' });
  assert.equal(CARBON_CERT.tradable, false);
  assert.equal(CARBON_CERT.transferable, false);
  assert.equal(CARBON_CERT.cashValue, 0);
  assert.equal(CARBON_CERT.proofOnly, true);
  assert.equal(CARBON_CERT.badge, '비매매 · 증명 전용');
  assert.equal(CARBON_CERT.stepsCo2Per1000, 0.16);
  assert.deepEqual({ ...RWA_CAPABILITIES }, { walletConnect: false, trading: false, tokenTransfer: false, minting: false, cashRedemption: false });
  assert.deepEqual(emptyRwaAnchor(), { status: 'planned', chain: null, txHash: null, tokenId: null });
  assert.equal(typeof mountCarbonCertCard, 'function');
  assert.equal(typeof mountCarbonCertPanel, 'function');
});

test('buildCarbonCertPayload: 실제 누적 기록(미션·걸음·줍깅·퀴즈) → 예상 감축량(kg CO₂e) · tripSummary · RWA 빈 슬롯 · 결정적 JSON', () => {
  const input = sample();
  const p = buildCarbonCertPayload(input);
  assert.equal(p.schema, 'eq-carbon-cert-v2');
  assert.equal(p.version, 2);
  assert.equal(certSchemaOf(p), 2);
  assert.equal(p.kind, 'non-tradable-proof');
  assert.equal(p.tradable, false);
  assert.equal(p.transferable, false);
  assert.equal(p.cashValue, 0);
  assert.equal(p.proofOnly, true);
  assert.deepEqual(p.subject, { uid: 'u1', nickname: '현지' });
  assert.equal(p.issuedDay, '2027-01-02');
  assert.deepEqual(p.activity, { missions: 3, steps: 12500, ploggingRounds: 2, quizCorrect: 4 });
  /* 예상 감축량 = 미션 인증 0.83kg + 걸음 12.5 × 0.16kg = 2.83kg */
  assert.equal(p.estimateBasis.missionCo2Kg, 0.83);
  assert.equal(p.estimateBasis.stepsCo2Kg, 2);
  assert.equal(p.estimatedReductionKgCo2e, 2.83);
  assert.deepEqual(p.rwaAnchor, { status: 'planned', chain: null, txHash: null, tokenId: null });
  /* 스키마 v2: 통행 기록이 없어도 tripSummary 는 항상 있고 기본값은 0 */
  assert.equal(p.tripSummary.tripCount, 0);
  assert.equal(p.tripSummary.flaggedCount, 0);
  assert.equal(p.tripSummary.totalDistanceKm, 0);
  assert.equal(p.tripSummary.estimatedSavedKgCo2e, 0);
  assert.deepEqual(p.tripSummary.tripHashes, []);
  assert.equal(p.tripSummary.baselineVersion, TRIP_FACTOR_VERSION);
  assert.equal(p.tripSummary.baselineVersion, 'kr-baseline-v0.1');
  assert.equal(p.tripSummary.consentAt, null);
  assert.ok(p.tripSummary.disclaimer.includes('VVB 검증 전'), '참고/dMRV 준비용 추정치 · VVB 검증 전 명시');
  assert.equal(p.estimatedReductionKgCo2e, 2.83, '통행 절감 추정은 위 예상 감축량에 합산하지 않는다');

  /* 같은 기록이면 언제 계산해도 같은 payload (키 순서 고정) */
  assert.equal(canonicalJson(p), canonicalJson(buildCarbonCertPayload(sample())));
  assert.notEqual(canonicalJson(p), canonicalJson(buildCarbonCertPayload({ ...sample(), star: { ...sample().star, walked: 13000 } })));

  /* 기록이 비어 있거나 이상해도 안전한 0 값 */
  const zero = buildCarbonCertPayload({});
  assert.equal(zero.issuedDay, kstDayString());
  assert.deepEqual(zero.activity, { missions: 0, steps: 0, ploggingRounds: 0, quizCorrect: 0 });
  assert.equal(zero.estimatedReductionKgCo2e, 0);
  assert.equal(zero.subject.uid, 'guest');
  const weird = buildCarbonCertPayload({ uid: 'u2', profile: { missionCount: -5, co2: 'NaN' }, star: { walked: -100, trashRounds: 'x' } });
  assert.equal(weird.estimatedReductionKgCo2e, 0);
  /* 서버 미션 수가 로컬 별방울 쪽보다 크면 더 큰 쪽을 쓴다 */
  assert.equal(buildCarbonCertPayload({ profile: { missionCount: 7 }, star: { missions: 3 } }).activity.missions, 7);
});

test('signCarbonCertHash: Web Crypto SHA-256 64자리 16진수 · 표준 SHA-256 과 같은 값 · 기록이 바뀌면 지문도 바뀐다', async () => {
  const p = buildCarbonCertPayload(sample());
  const hash = await signCarbonCertHash(p);
  assert.match(hash, /^[0-9a-f]{64}$/);
  const expected = createHash('sha256').update(Buffer.from(canonicalJson(p), 'utf8')).digest('hex');
  assert.equal(hash, expected, 'crypto.subtle.digest("SHA-256") 결과가 표준 SHA-256 과 같다');
  assert.equal(await signCarbonCertHash(p), hash, '같은 payload → 같은 지문');
  const other = await signCarbonCertHash(buildCarbonCertPayload({ ...sample(), star: { ...sample().star, walked: 13000 } }));
  assert.notEqual(other, hash, '걸음이 바뀌면 지문도 바뀐다');
  const cert2 = await signCarbonCertHash(buildCarbonCertPayload({ ...sample(), day: '2027-01-03' }));
  assert.notEqual(cert2, hash, '발급일이 바뀌면 지문도 바뀐다');
});

test('createCarbonCert: 인증 ID(PPC-YYYYMMDD-XXXXXXXX) · SHA-256 앞 16자리 · 검증 · 변조 감지', async () => {
  const cert = await createCarbonCert(sample());
  assert.match(cert.hash, /^[0-9a-f]{64}$/);
  assert.equal(cert.hash16, cert.hash.slice(0, 16));
  assert.equal(shortHash(cert.hash), cert.hash.slice(0, 16));
  assert.equal(cert.hash16.length, 16);
  assert.match(cert.certId, /^PPC-20270102-[0-9A-F]{8}$/);
  assert.equal(cert.certId, certIdFrom('2027-01-02', cert.hash));
  assert.equal(cert.certId, 'PPC-20270102-' + cert.hash.slice(0, 8).toUpperCase());
  assert.equal(cert.issuedDay, '2027-01-02');
  assert.equal(cert.estimatedReductionKgCo2e, 2.83);
  assert.equal(cert.tradable, false);
  assert.equal(cert.proofOnly, true);
  assert.deepEqual(cert.rwaAnchor, { status: 'planned', chain: null, txHash: null, tokenId: null });
  assert.equal(await verifyCarbonCert(cert.payload, cert.hash), true);
  /* 기록을 바꿔치면 검증 실패(지문 불일치) */
  cert.payload.activity.steps = 999999;
  assert.equal(await verifyCarbonCert(cert.payload, cert.hash), false);
});

test('스키마 v2 tripSummary: 통행 요약(건수·거리·절감·해시 목록·기준 버전·동의 시각)이 인증서 payload 와 해시에 묶인다', async () => {
  const mk = async (pts, startedAt, endedAt, mode = 'walk') => buildTripSummary({
    mode, startedAt, endedAt, points: pts, tripId: 't-' + startedAt,
  });
  const t1 = await mk([
    { lat: 37.5665, lon: 126.9780, t: 0 }, { lat: 37.5675, lon: 126.9780, t: 400000 }, { lat: 37.5685, lon: 126.9780, t: 800000 },
  ], '2027-01-02T01:00:00+09:00', '2027-01-02T01:13:20+09:00', 'walk');
  const t2 = await mk([
    { lat: 37.5000, lon: 127.0300, t: 0 }, { lat: 37.5050, lon: 127.0300, t: 300000 },
  ], '2027-01-02T02:00:00+09:00', '2027-01-02T02:05:00+09:00', 'transit');
  const flagged = { ...t2, tripId: 't-flagged', startAt: '2027-01-02T03:00:00+09:00', endAt: '2027-01-02T03:05:00+09:00', flagged: true, reason: '도보 평균 80.0 km/h — 기준 15 km/h 초과', mode: 'walk' };
  const consent = { granted: true, consentAt: '2027-01-02T00:59:00+09:00' };
  const input = { ...sample(), trips: [t1, t2, flagged], tripConsent: consent };
  const p = buildCarbonCertPayload(input);
  assert.equal(p.tripSummary.tripCount, 3);
  assert.equal(p.tripSummary.flaggedCount, 1, '의심 통행 1건은 제외');
  assert.equal(p.tripSummary.totalDistanceKm, trim3((t1.distanceMeters + t2.distanceMeters) / 1000));
  assert.equal(p.tripSummary.estimatedSavedKgCo2e, trim3(t1.savedKgCo2e + t2.savedKgCo2e));
  assert.deepEqual(p.tripSummary.tripHashes, [t1.trackHash, t2.trackHash], '유효 통행의 궤적 해시만 순서대로');
  assert.equal(p.tripSummary.baselineVersion, 'kr-baseline-v0.1');
  assert.equal(p.tripSummary.consentAt, '2027-01-02T00:59:00+09:00');
  assert.equal(p.tripSummary.tripHashes[0].length, 64);

  const cert = await createCarbonCert(input);
  const expected = createHash('sha256').update(Buffer.from(canonicalJson(cert.payload), 'utf8')).digest('hex');
  assert.equal(cert.hash, expected, 'v2 해시도 표준 SHA-256 과 같다');
  assert.equal(await verifyCarbonCert(cert.payload, cert.hash), true);
  /* 통행 해시를 바꿔치면 검증 실패(변조 감지) */
  cert.payload.tripSummary.tripHashes[0] = 'f'.repeat(64);
  assert.equal(await verifyCarbonCert(cert.payload, cert.hash), false);
  /* 통행이 바뀌면 지문도 바뀐다 */
  const cert2 = await createCarbonCert({ ...input, trips: [t2] });
  assert.notEqual(cert2.hash, (await createCarbonCert(input)).hash);
});

test('기존 v1 인증서 호환: pposong-carbon-cert payload 도 그대로 검증·판별된다', async () => {
  const v1 = {
    schema: 'pposong-carbon-cert', version: 1, kind: 'non-tradable-proof',
    tradable: false, transferable: false, cashValue: 0, proofOnly: true,
    subject: { uid: 'u1', nickname: '현지' }, issuedDay: '2027-01-02',
    activity: { missions: 3, steps: 12500, ploggingRounds: 2, quizCorrect: 4 },
    estimatedReductionKgCo2e: 2.83,
    estimateBasis: { missionCo2Kg: 0.83, stepsCo2Kg: 2, stepsCo2Per1000Kg: 0.16, note: '자가 기록 기반 추정 · 공식 인증 아님' },
    rwaAnchor: { status: 'planned', chain: null, txHash: null, tokenId: null },
  };
  assert.equal(certSchemaOf(v1), 1);
  const hash = await signCarbonCertHash(v1);
  assert.equal(hash, createHash('sha256').update(Buffer.from(canonicalJson(v1), 'utf8')).digest('hex'));
  assert.equal(await verifyCarbonCert(v1, hash), true, 'v1 payload 그대로 검증');
  v1.activity.steps = 1;
  assert.equal(await verifyCarbonCert(v1, hash), false, 'v1 변조 감지');
  assert.equal(certSchemaOf({}), 0);
});

test('RWA 앵커 빈 슬롯: 어댑터가 없으면 planned · 네트워크 요청 0회 · registerExternalRwaAdapter 로만 끼운다', async () => {
  registerExternalRwaAdapter(null);
  assert.equal(hasExternalRwaAdapter(), false);
  const cert = await createCarbonCert(sample());
  let calls = 0;
  const realFetch = globalThis.fetch;
  globalThis.fetch = () => { calls++; throw new Error('인증서 모듈은 네트워크 요청을 하지 않습니다'); };
  try {
    assert.deepEqual(await anchorCarbonCert(cert), { anchored: false, status: 'planned', chain: null, txHash: null, tokenId: null });
    assert.equal(calls, 0, '네트워크 요청 0회');
    assert.equal(registerExternalRwaAdapter({}), false, 'anchor 함수가 없으면 거절');
    assert.equal(registerExternalRwaAdapter('nope'), false);
    assert.equal(hasExternalRwaAdapter(), false);
    let seen = null;
    assert.equal(registerExternalRwaAdapter({ anchor: async (c) => { seen = c; return { chain: 'test-chain', txHash: '0xabc', tokenId: 't-1' }; } }), true);
    const r = await anchorCarbonCert(cert);
    assert.equal(r.anchored, true);
    assert.equal(r.status, 'anchored');
    assert.equal(r.chain, 'test-chain');
    assert.equal(r.txHash, '0xabc');
    assert.equal(r.tokenId, 't-1');
    assert.equal(seen.certId, cert.certId, '어댑터는 인증서를 그대로 받는다');
    /* 어댑터가 실패해도 예외를 밖으로 던지지 않고 planned 로 남는다 */
    registerExternalRwaAdapter({ anchor: async () => { throw new Error('boom'); } });
    assert.deepEqual(await anchorCarbonCert(cert), { anchored: false, status: 'planned', chain: null, txHash: null, tokenId: null });
    registerExternalRwaAdapter(null);
    assert.equal(hasExternalRwaAdapter(), false);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('배선: 비매매 · 증명 전용 문구 · 거래/지갑/토큰 기능 0개 · 지갑 카드와 인증서 화면 연결 · 새 api 없음(12개)', () => {
  const src = read('../game/carbon-cert.js');
  assert.ok(src.includes("crypto.subtle.digest('SHA-256'"), 'Web Crypto SHA-256 사용');
  assert.ok(src.includes('비매매 · 증명 전용'), '비매매 · 증명 전용 명시');
  assert.ok(src.includes("status: 'planned'"), 'RWA 빈 슬롯 planned');
  assert.ok(src.includes('registerExternalRwaAdapter'), '미래 RWA 어댑터 훅');
  assert.ok(src.includes('rwaAnchor'), 'rwaAnchor 슬롯');
  /* 거래·지갑·토큰 전송·민팅·네트워크 코드가 하나도 없다 */
  for (const banned of ['fetch(', 'XMLHttpRequest', 'WebSocket', 'sendTransaction', 'transfer(', 'eth_', 'window.ethereum', 'walletConnect: true', 'mint(']) {
    assert.ok(!src.includes(banned), '거래/지갑/네트워크 코드 없음: ' + banned);
  }
  assert.ok(/walletConnect:\s*false/.test(src) && /trading:\s*false/.test(src) && /tokenTransfer:\s*false/.test(src), 'RWA_CAPABILITIES 모두 false');
  /* 화면 문구: 인증 ID · 예상 감축량(kg CO₂e) · SHA-256 앞 16자리 */
  assert.ok(src.includes('인증 ID') && src.includes('예상 감축량') && src.includes('kg CO₂e') && src.includes('SHA-256'), '화면 항목');

  const main = read('../game/main.js');
  assert.ok(main.includes("from './carbon-cert.js?v=2'"), 'main.js 가 carbon-cert.js v2 를 부른다');
  assert.ok(main.includes('mountCarbonCertCard') && main.includes('mountCarbonCertPanel'), '카드·인증서 화면 마운트');
  assert.ok(main.includes('📜 내 탄소 인증서 보기'), '지갑 카드 제목');
  assert.ok(main.includes("showPanel('cert','내 탄소 인증서','비매매 · 증명 전용')"), '인증서 패널');
  assert.ok(main.includes("from './trip-dmrv.js?v=1'") && main.includes('mountTripEntryCard') && main.includes('mountTripPanel'), 'main.js 가 통행 기록(trip-dmrv)을 부른다');
  assert.ok(main.includes('📍 통행 기록 (dMRV)') && main.includes("showPanel('trip','통행 기록 (dMRV)'"), '지갑 → 통행 기록 진입·패널');
  const srcText = read('../game/carbon-cert.js');
  assert.ok(srcText.includes('tripSummary') && srcText.includes('eq-carbon-cert-v2') && srcText.includes('legacySchema'), 'v2 스키마·v1 호환');
  assert.ok(srcText.includes('통행 기록 요약 (dMRV)') && srcText.includes('통행 궤적 해시 (SHA-256)'), '인증서 화면에 통행 요약·해시 표시');
  const css = read('../game/style.css');
  assert.ok(css.includes('.cert-entry') && css.includes('.cert-sheet') && css.includes('.cert-mono'), '인증서 스타일');
  assert.ok(css.includes('.trip-wrap') && css.includes('.trip-consent-card') && css.includes('.trip-rec-card'), '통행 기록 스타일');

  const apiFiles = fs.readdirSync(new URL('../api/', import.meta.url)).filter(f => f.endsWith('.js'));
  assert.equal(apiFiles.length, 12, 'Vercel 서버리스 함수 12개 유지 — 새 api 파일 금지');
});

/* ── 화면 문구 정리 (2027-01-02 대표 지시: "쓸데없는 말은 빼") ──────────────────
   - 빈 RWA 앵커 슬롯(예정·chain — · tx —)은 화면에서 빼고, 실제 txHash 가 있을 때만 보여 줍니다.
   - '비매매 · 증명 전용' 배지 아래 부연 줄 제거, 인증서 하단 설명은 한 줄로. */
let JSDOM = null;
try { ({ JSDOM } = await import('jsdom')); } catch (e) { /* 없으면 건너뜀 */ }
const certDeps = (lang) => ({
  getSession: () => ({ user: { uid: 'u1' }, profile: { nickname: '현지', missionCount: 3, co2: 0.83, point: 120 } }),
  bag: { star: { walked: 12500, trashRounds: 2, quizCorrect: 4, missions: 3 } },
  trips: [], tripConsent: null, day: '2027-01-02', lang,
});

test('인증서 화면: 빈 RWA 앵커 슬롯·부연 줄 제거, 하단 설명은 한 줄 (한/영)', JSDOM ? {} : { skip: 'jsdom 없음' }, async () => {
  const dom = new JSDOM('<div id="root"></div>');
  const prevDoc = globalThis.document;
  globalThis.document = dom.window.document;
  try {
    const root = dom.window.document.getElementById('root');
    mountCarbonCertPanel(root, certDeps('ko'));
    await new Promise((r) => setTimeout(r, 80));
    const ko = root.textContent;
    assert.ok(ko.includes('비매매 · 증명 전용'), '비매매 배지 유지');
    assert.ok(ko.includes('활동 기록을 SHA-256으로 묶은 디지털 증명서예요. (비매매)'), '하단 한 줄 설명');
    assert.ok(!ko.includes('RWA 앵커') && !ko.includes('빈 슬롯') && !ko.includes('나중에 연결할'), '빈 RWA 슬롯은 화면에서 뺀다');
    assert.ok(!ko.includes('외부 지갑 연결'), '배지 아래 부연 줄 제거');
    assert.ok(!ko.includes('포인트(1P'), '포인트 부연 설명 제거');
    assert.ok(ko.includes('eq-carbon-cert-v2'), '스키마 표시는 유지');

    const rootEn = dom.window.document.createElement('div');
    dom.window.document.body.append(rootEn);
    mountCarbonCertPanel(rootEn, certDeps('en'));
    await new Promise((r) => setTimeout(r, 80));
    const en = rootEn.textContent;
    assert.ok(en.includes('A digital certificate of your activity records, sealed with SHA-256. (Non-tradable)'), '영어 하단 한 줄');
    assert.ok(!en.includes('RWA anchor') && !en.includes('empty slot'), '영어 화면에도 빈 RWA 슬롯 없음');
    assert.ok(!en.includes('No wallet connection'), '영어 부연 줄 제거');
  } finally {
    globalThis.document = prevDoc;
  }
});
