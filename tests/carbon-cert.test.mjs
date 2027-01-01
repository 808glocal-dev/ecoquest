/* 뽀송별 1.4.0 📜 내 디지털 탄소 인증서 — 비매매 · 증명 전용 Phase 1 + 미래 RWA 앵커 빈 슬롯 점검 (2027-01-02)
   - 누적 실천(미션·걸음·줍깅·퀴즈) 기록 → payload → SHA-256(Web Crypto crypto.subtle.digest) 지문
   - 거래·지갑·토큰 전송·민팅 기능 0개 (비매매 · 증명 전용) · 외부 RWA 는 빈 슬롯(planned)과 registerExternalRwaAdapter 훅만
   - 인증서 ID·예상 감축량(kg CO₂e)·SHA-256 앞 16자리 · 지갑/내 별 카드 연결 · 새 api 없음(12개) */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import {
  CARBON_CERT, RWA_CAPABILITIES, emptyRwaAnchor, canonicalJson, buildCarbonCertPayload, signCarbonCertHash,
  shortHash, certIdFrom, createCarbonCert, verifyCarbonCert, registerExternalRwaAdapter, hasExternalRwaAdapter, anchorCarbonCert,
  kstDayString, mountCarbonCertCard, mountCarbonCertPanel,
} from '../game/carbon-cert.js';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const sample = () => ({
  uid: 'u1', nickname: '현지', day: '2027-01-02',
  profile: { missionCount: 3, co2: 0.83, point: 120 },
  star: { walked: 12500, trashRounds: 2, quizCorrect: 4, missions: 3 },
});

test('인증서 상수: 비매매 · 증명 전용 · 거래/지갑/토큰 전송/민팅 기능 0개', () => {
  assert.equal(CARBON_CERT.schema, 'pposong-carbon-cert');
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

test('buildCarbonCertPayload: 실제 누적 기록(미션·걸음·줍깅·퀴즈) → 예상 감축량(kg CO₂e) · RWA 빈 슬롯 · 결정적 JSON', () => {
  const input = sample();
  const p = buildCarbonCertPayload(input);
  assert.equal(p.schema, 'pposong-carbon-cert');
  assert.equal(p.version, 1);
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
  assert.ok(main.includes("from './carbon-cert.js?v=1'"), 'main.js 가 carbon-cert.js 를 부른다');
  assert.ok(main.includes('mountCarbonCertCard') && main.includes('mountCarbonCertPanel'), '카드·인증서 화면 마운트');
  assert.ok(main.includes('📜 내 탄소 인증서 보기'), '지갑 카드 제목');
  assert.ok(main.includes("showPanel('cert','내 탄소 인증서','비매매 · 증명 전용')"), '인증서 패널');
  const css = read('../game/style.css');
  assert.ok(css.includes('.cert-entry') && css.includes('.cert-sheet') && css.includes('.cert-mono'), '인증서 스타일');

  const apiFiles = fs.readdirSync(new URL('../api/', import.meta.url)).filter(f => f.endsWith('.js'));
  assert.equal(apiFiles.length, 12, 'Vercel 서버리스 함수 12개 유지 — 새 api 파일 금지');
});
