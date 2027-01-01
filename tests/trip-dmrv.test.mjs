/* 뽀송별 1.5.0 📍 통행 기록 (dMRV) + 📜 탄소 인증서 스키마 v2 점검 (2027-01-02 · feat/trip-dmrv-150)
   - 명시적 위치 동의(tripConsent) 게이트 · 동의 시각 ISO KST · 철회 가능
   - 수동 시작/종료(watchPosition → clearWatch) · Haversine 거리 · 속도 구간 · SHA-256 궤적 해시
   - 원본 GPS 좌표 미보관(메모리 요약 후 즉시 폐기 · 저장소에 좌표 없음 · 네트워크 요청 0회)
   - 수단별 속도 이상치 플래그(도보 >15 km/h 등) · 시간대 겹침/tripId 중복 차단
   - carbon-cert v2: tripSummary · SHA-256 일치/변조 감지 · v1 호환 · 새 api 없음(12개) */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import {
  TRIP_MODES, TRIP_BASELINE, TRIP_FACTOR_VERSION, TRIP_DISCLAIMER, TRIP_SPEED_BANDS,
  kstIsoString, haversineMeters, trackSequenceText, hashTrackPoints, newTripId,
  readTripConsent, tripConsent, hasTripConsent, grantTripConsent, revokeTripConsent,
  loadTrips, saveTrips, addTrip, findOverlapTrip,
  validateTrip, buildTripSummary, summarizeTrips, createTripTracker,
  mountTripEntryCard, mountTripPanel,
} from '../game/trip-dmrv.js';
import {
  CARBON_CERT, CERT_SCHEMAS, certSchemaOf, buildCarbonCertPayload, signCarbonCertHash,
  createCarbonCert, verifyCarbonCert, canonicalJson,
} from '../game/carbon-cert.js';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const T0 = Date.parse('2027-01-02T01:00:00+09:00');
const CONSENT_AT = '2027-01-02T00:59:00+09:00';
const trim3 = (v) => Math.round((Number(v) || 0) * 1000) / 1000;

function memStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
    dump: () => [...m.entries()],
  };
}
function fakeGeo() {
  const g = {
    calls: [], cleared: [], opts: null, ok: null, err: null,
    watchPosition(ok, err, opts) { g.ok = ok; g.err = err; g.opts = opts; g.calls.push(opts); return 42; },
    clearWatch(id) { g.cleared.push(id); },
  };
  return g;
}
function pos(lat, lon, t, accuracy = 5) { return { coords: { latitude: lat, longitude: lon, accuracy }, timestamp: t }; }

const TRACK3 = [
  { lat: 37.5665, lon: 126.9780, t: T0 },
  { lat: 37.5675, lon: 126.9780, t: T0 + 200000 },
  { lat: 37.5685, lon: 126.9780, t: T0 + 400000 },
];

test('상수: 기준 계수 kr-baseline-v0.1(승용차 210 g/km) · 수단 3가지 · 참고/dMRV 준비용 추정치 · VVB 검증 전 명시', () => {
  assert.equal(TRIP_FACTOR_VERSION, 'kr-baseline-v0.1');
  assert.deepEqual(TRIP_MODES.map(m => m.id), ['walk', 'bike', 'transit']);
  assert.equal(TRIP_MODES.find(m => m.id === 'walk').maxSpeedKmh, 15);
  assert.equal(TRIP_BASELINE.carGPerKm, 210);
  assert.deepEqual({ ...TRIP_BASELINE.modeGPerKm }, { walk: 0, bike: 0, transit: 27.7 });
  assert.equal(TRIP_BASELINE.version, 'kr-baseline-v0.1');
  assert.ok(TRIP_DISCLAIMER.includes('참고') && TRIP_DISCLAIMER.includes('dMRV 준비용 추정치') && TRIP_DISCLAIMER.includes('VVB 검증 전'), '면책 문구');
  assert.deepEqual(TRIP_SPEED_BANDS.map(b => b.id), ['stop', 'slow', 'cruise', 'fast']);
  assert.equal(typeof mountTripEntryCard, 'function');
  assert.equal(typeof mountTripPanel, 'function');
});

test('위치 동의(tripConsent): 동의 전에는 거절 · 동의 시각 ISO KST · 철회 가능', () => {
  const st = memStorage();
  assert.equal(hasTripConsent(st), false);
  assert.deepEqual(readTripConsent(st), { granted: false, consentAt: null, revokedAt: null, version: 'trip-consent-v1' });

  /* kstIsoString: UTC 16:30 → KST 다음 날 01:30 (+09:00) */
  assert.equal(kstIsoString(Date.UTC(2027, 0, 1, 16, 30, 0)), '2027-01-02T01:30:00+09:00');
  assert.equal(kstIsoString(Date.parse(CONSENT_AT)), CONSENT_AT);

  const g = grantTripConsent(new Date(CONSENT_AT), st);
  assert.equal(g.granted, true);
  assert.equal(g.persisted, true);
  assert.equal(g.consentAt, CONSENT_AT);
  assert.match(g.consentAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+09:00$/);
  assert.equal(hasTripConsent(st), true);
  assert.equal(readTripConsent(st).granted, true);
  assert.deepEqual(tripConsent(st), { granted: true, consentAt: CONSENT_AT, revokedAt: null, version: 'trip-consent-v1' }, 'tripConsent 조회');

  /* 철회: granted false · 이전 동의 시각은 남고 철회 시각이 붙는다 */
  const r = revokeTripConsent(new Date('2027-01-02T02:00:00+09:00'), st);
  assert.equal(r.granted, false);
  assert.equal(r.consentAt, CONSENT_AT);
  assert.equal(r.revokedAt, '2027-01-02T02:00:00+09:00');
  assert.equal(hasTripConsent(st), false);
  assert.equal(readTripConsent(st).consentAt, CONSENT_AT, '철회해도 동의 시각 기록은 남는다');
});

test('동의 게이트: 동의 없이는 기록을 시작할 수 없고 위치도 읽지 않는다(consent-required)', () => {
  const st = memStorage();
  const geo = fakeGeo();
  const tracker = createTripTracker({ uid: 'u1', storage: st, geolocation: geo, now: () => T0, newTripId: () => 'trip-x' });
  const r = tracker.start('walk');
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'consent-required');
  assert.equal(tracker.status, 'idle');
  assert.equal(geo.calls.length, 0, '동의 전에는 watchPosition 을 부르지 않는다');
  assert.equal(geo.ok, null);

  /* 동의 후 시작 → 동의 철회 → 다시 거절 */
  grantTripConsent(new Date(CONSENT_AT), st);
  assert.equal(tracker.start('walk').ok, true);
  assert.equal(geo.calls.length, 1);
  tracker.cancel();
  revokeTripConsent(new Date('2027-01-02T02:00:00+09:00'), st);
  assert.equal(tracker.start('walk').reason, 'consent-required');
  assert.equal(geo.calls.length, 1, '철회 뒤에는 다시 watchPosition 을 부르지 않는다');
});

test('Haversine 거리 계산: 위도 0.001° ≈ 111.19 m · 같은 점 0 · 적도 경도 1° ≈ 111.19 km · 잘못된 입력은 0', () => {
  const d1 = haversineMeters({ lat: 37.5665, lon: 126.9780 }, { lat: 37.5675, lon: 126.9780 });
  assert.ok(Math.abs(d1 - 111.1949) < 0.05, `위도 0.001° = ${d1}`);
  assert.equal(haversineMeters({ lat: 37.5665, lon: 126.9780 }, { lat: 37.5665, lon: 126.9780 }), 0);
  const eq = haversineMeters({ lat: 0, lon: 0 }, { lat: 0, lon: 1 });
  assert.ok(Math.abs(eq - 111194.9) < 5, `적도 경도 1° = ${eq}`);
  assert.equal(haversineMeters({ lat: NaN, lon: 0 }, { lat: 0, lon: 0 }), 0);
});

test('buildTripSummary: 거리(m)·평균 속도·속도 구간·SHA-256 궤적 해시·기준선/절감 추정 — 원본 좌표는 남기지 않는다', async () => {
  const s = await buildTripSummary({ mode: 'walk', startedAt: T0, endedAt: T0 + 400000, points: TRACK3, tripId: 'trip-1' });
  assert.equal(s.tripId, 'trip-1');
  assert.equal(s.mode, 'walk');
  assert.equal(s.startAt, '2027-01-02T01:00:00+09:00');
  assert.equal(s.endAt, '2027-01-02T01:06:40+09:00');
  assert.equal(s.durationSec, 400);
  assert.ok(Math.abs(s.distanceMeters - 222) <= 1, `거리 ${s.distanceMeters} m`);
  assert.equal(s.pointCount, 3);
  assert.equal(s.avgSpeedKmh, 2.0);
  assert.equal(s.factorVersion, 'kr-baseline-v0.1');
  /* 승용차 기준선 210 g/km · 도보는 직접배출 0 → 절감 = 기준선 */
  const km = s.distanceMeters / 1000;
  assert.ok(Math.abs(s.baselineKgCo2e - trim3(km * 0.21)) < 0.0011, `기준선 ${s.baselineKgCo2e}`);
  assert.equal(s.savedKgCo2e, s.baselineKgCo2e);
  assert.ok(Math.abs(s.savedKgCo2e - 0.047) <= 0.001);
  assert.equal(s.flagged, false);
  assert.equal(s.reason, '');
  assert.equal(s.disclaimer, TRIP_DISCLAIMER);

  /* 속도 구간 — 두 구간(200초씩) 모두 천천히(1~6 km/h) */
  const bands = Object.fromEntries(s.speedBands.map(b => [b.id, b.seconds]));
  assert.equal(bands.slow, 400);
  assert.equal(bands.stop, 0);
  assert.deepEqual(s.speedBands.map(b => b.id), ['stop', 'slow', 'cruise', 'fast']);

  /* 궤적 해시 = 좌표 시퀀스(소수점 6자리)의 표준 SHA-256 — 시각은 해시에 넣지 않는다 */
  const text = trackSequenceText(TRACK3);
  assert.equal(text, '37.566500,126.978000|37.567500,126.978000|37.568500,126.978000');
  const expected = createHash('sha256').update(Buffer.from(text, 'utf8')).digest('hex');
  assert.match(s.trackHash, /^[0-9a-f]{64}$/);
  assert.equal(s.trackHash, expected);
  assert.equal(await hashTrackPoints(TRACK3), expected);
  /* 같은 좌표 시퀀스면 시각이 달라도 같은 해시 */
  const s2 = await buildTripSummary({ mode: 'walk', startedAt: T0 + 999999, endedAt: T0 + 1200000, points: TRACK3.map(p => ({ ...p, t: p.t + 999999 })), tripId: 'trip-1b' });
  assert.equal(s2.trackHash, s.trackHash);
  /* 다른 좌표면 다른 해시 */
  const s3 = await buildTripSummary({ mode: 'walk', startedAt: T0, endedAt: T0 + 400000, points: TRACK3.map((p, i) => i === 2 ? { ...p, lat: p.lat + 0.00001 } : p), tripId: 'trip-1c' });
  assert.notEqual(s3.trackHash, s.trackHash);

  /* 원본 좌표 미보관 — 요약 객체에 좌표·포인트 배열이 없고 JSON 어디에도 좌표 값이 없다 */
  const json = JSON.stringify(s);
  for (const banned of ['"points"', '"coords"', '"lat"', '"lon"', '37.5665', '37.5675', '126.978']) {
    assert.ok(!json.includes(banned), '요약에 원본 좌표 없음: ' + banned);
  }
  assert.equal(s.points, undefined);
  assert.equal(s.coords, undefined);
  assert.equal(s.lat, undefined);
  assert.equal(s.lon, undefined);
  assert.equal((json.match(/[0-9a-f]{64}/g) || []).length, 1, '해시 하나만 남는다');
});

test('대중교통 절감 추정: 승용차 210 − 버스 27.7 g/km · 잘못된 좌표는 걸러낸다', async () => {
  const s = await buildTripSummary({ mode: 'transit', startedAt: T0, endedAt: T0 + 400000, points: TRACK3, tripId: 'trip-tr' });
  const km = s.distanceMeters / 1000;
  assert.ok(Math.abs(s.savedKgCo2e - trim3(km * (210 - 27.7) / 1000)) <= 0.0011, `대중교통 절감 ${s.savedKgCo2e}`);
  assert.ok(s.savedKgCo2e > 0 && s.savedKgCo2e < s.baselineKgCo2e);
  /* 위경도 범위를 벗어난 점·빈 값은 거리 계산에서 빠진다 */
  const dirty = await buildTripSummary({ mode: 'walk', startedAt: T0, endedAt: T0 + 100000, points: [
    { lat: 37.5665, lon: 126.9780, t: T0 }, { lat: 999, lon: 126.9780, t: T0 + 1000 }, { lat: 37.5675, lon: 126.9780, t: T0 + 100000 },
  ], tripId: 'trip-dirty' });
  assert.equal(dirty.pointCount, 2);
  assert.ok(Math.abs(dirty.distanceMeters - 111) <= 1);
});

test('이상치·어뷰징 기초 검증: 도보 >15 km/h 등 수단별 평균 속도 초과 시 flagged + reason', async () => {
  /* 도보: 위도 0.001°(111.19 m)를 10초에 → 40.0 km/h > 15 */
  const fastWalk = await buildTripSummary({ mode: 'walk', startedAt: T0, endedAt: T0 + 10000, points: [
    { lat: 37.5665, lon: 126.9780, t: T0 }, { lat: 37.5675, lon: 126.9780, t: T0 + 10000 },
  ], tripId: 'trip-fast' });
  assert.equal(fastWalk.flagged, true);
  assert.match(fastWalk.reason, /도보/);
  assert.match(fastWalk.reason, /15 km\/h/);
  assert.ok(fastWalk.avgSpeedKmh > 15);

  /* 자전거 40 km/h 초과 / 대중교통 120 km/h 초과 */
  const fastBike = await buildTripSummary({ mode: 'bike', startedAt: T0, endedAt: T0 + 5000, points: [
    { lat: 37.5665, lon: 126.9780, t: T0 }, { lat: 37.5675, lon: 126.9780, t: T0 + 5000 },
  ], tripId: 'trip-bike' });
  assert.equal(fastBike.flagged, true);
  assert.match(fastBike.reason, /자전거/);
  const fastTransit = await buildTripSummary({ mode: 'transit', startedAt: T0, endedAt: T0 + 20000, points: [
    { lat: 37.5665, lon: 126.9780, t: T0 }, { lat: 37.5765, lon: 126.9780, t: T0 + 20000 },
  ], tripId: 'trip-transit' });
  assert.equal(fastTransit.flagged, true);
  assert.match(fastTransit.reason, /대중교통/);

  /* 정상 통행은 플래그 없음(대중교통 80 km/h 는 정상) */
  const okTransit = validateTrip({ mode: 'transit', pointCount: 3, durationSec: 60, avgSpeedKmh: 80 });
  assert.equal(okTransit.flagged, false);
  assert.equal(okTransit.reason, '');
  /* 경계값: 기준과 같으면 통과, 넘으면 플래그 */
  assert.equal(validateTrip({ mode: 'walk', pointCount: 2, durationSec: 10, avgSpeedKmh: 15 }).flagged, false);
  assert.equal(validateTrip({ mode: 'walk', pointCount: 2, durationSec: 10, avgSpeedKmh: 15.1 }).flagged, true);
  assert.equal(validateTrip({ mode: 'bike', pointCount: 2, durationSec: 10, avgSpeedKmh: 40 }).flagged, false);
  assert.equal(validateTrip({ mode: 'bike', pointCount: 2, durationSec: 10, avgSpeedKmh: 40.1 }).flagged, true);
  assert.equal(validateTrip({ mode: 'transit', pointCount: 2, durationSec: 10, avgSpeedKmh: 120 }).flagged, false);
  assert.equal(validateTrip({ mode: 'transit', pointCount: 2, durationSec: 10, avgSpeedKmh: 120.1 }).flagged, true);

  /* 포인트 부족·시간 없음도 플래그 */
  const few = validateTrip({ mode: 'walk', pointCount: 1, durationSec: 10, avgSpeedKmh: 1 });
  assert.equal(few.flagged, true);
  assert.match(few.reason, /포인트/);
  const zeroTime = validateTrip({ mode: 'walk', pointCount: 3, durationSec: 0, avgSpeedKmh: 0 });
  assert.equal(zeroTime.flagged, true);
  assert.match(zeroTime.reason, /시간/);
});

test('중복 방지: 시간대 겹침 차단 · tripId 중복 차단 · 맞닿은 통행은 허용', async () => {
  const st = memStorage();
  const a = await buildTripSummary({ mode: 'walk', startedAt: T0, endedAt: T0 + 400000, points: TRACK3, tripId: 'trip-a' });
  const first = addTrip('u1', a, st);
  assert.equal(first.ok, true);
  assert.equal(loadTrips('u1', st).length, 1);

  /* 같은 tripId → duplicate-id */
  const dup = addTrip('u1', { ...a, startAt: '2027-01-02T05:00:00+09:00', endAt: '2027-01-02T05:10:00+09:00' }, st);
  assert.equal(dup.ok, false);
  assert.equal(dup.reason, 'duplicate-id');

  /* 시간대 겹침 → overlap (기존 통행 id 를 알려 줌) */
  const overlap = await buildTripSummary({ mode: 'walk', startedAt: T0 + 200000, endedAt: T0 + 600000, points: TRACK3, tripId: 'trip-b' });
  const ov = addTrip('u1', overlap, st);
  assert.equal(ov.ok, false);
  assert.equal(ov.reason, 'overlap');
  assert.equal(ov.overlapTripId, 'trip-a');
  assert.match(ov.message, /겹쳐/);
  assert.equal(loadTrips('u1', st).length, 1, '겹친 통행은 저장되지 않는다');

  /* 완전히 포함되는 통행도 겹침 */
  const inner = await buildTripSummary({ mode: 'walk', startedAt: T0 + 100000, endedAt: T0 + 200000, points: TRACK3, tripId: 'trip-inner' });
  assert.equal(addTrip('u1', inner, st).reason, 'overlap');

  /* 맞닿은(앞 통행 종료 = 다음 통행 시작) 통행은 겹침 아님 */
  const next = await buildTripSummary({ mode: 'walk', startedAt: T0 + 400000, endedAt: T0 + 500000, points: TRACK3, tripId: 'trip-next' });
  const ok = addTrip('u1', next, st);
  assert.equal(ok.ok, true, '맞닿은 시간은 허용');
  assert.equal(loadTrips('u1', st).length, 2);
  assert.equal(findOverlapTrip(loadTrips('u1', st), { startAt: T0 + 900000, endAt: T0 + 950000 }), null);
});

test('로컬 저장소: 요약만 저장하고 좌표 필드는 화이트리스트로 잘라낸다(원본 좌표 미보관)', async () => {
  const st = memStorage();
  const s = await buildTripSummary({ mode: 'walk', startedAt: T0, endedAt: T0 + 400000, points: TRACK3, tripId: 'trip-s' });
  /* 일부러 좌표·포인트 배열을 섞어 저장해도 남지 않는다 */
  addTrip('u1', { ...s, points: TRACK3, coords: [[37.5665, 126.978]], lat: 37.5665, lon: 126.978 }, st);
  const raw = st.getItem('pposong-trips-v1:u1');
  for (const banned of ['"points"', '"coords"', '"lat"', '"lon"', '37.5665', '126.978']) {
    assert.ok(!raw.includes(banned), '저장소에 원본 좌표 없음: ' + banned);
  }
  const loaded = loadTrips('u1', st);
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].trackHash, s.trackHash);
  assert.equal(loaded[0].tripId, 'trip-s');
  assert.equal(loaded[0].disclaimer, TRIP_DISCLAIMER);
  /* 다른 사용자(uid)의 통행과 섞이지 않는다 */
  assert.deepEqual(loadTrips('u2', st), []);
  assert.equal(saveTrips('u2', [s], st), true);
  assert.equal(loadTrips('u2', st).length, 1);
});

test('createTripTracker: 수동 시작/종료 · watchPosition 은 시작할 때만 · 종료하면 clearWatch 와 함께 좌표 버퍼를 즉시 비운다', async () => {
  const st = memStorage();
  grantTripConsent(new Date(CONSENT_AT), st);
  const geo = fakeGeo();
  let now = T0;
  let idSeq = 0;
  const events = [];
  const tracker = createTripTracker({
    uid: 'u1', storage: st, geolocation: geo, now: () => now,
    newTripId: () => 'trip-live-' + (++idSeq), onUpdate: (s) => events.push(s), onFinish: (r) => events.push({ finish: r.saved }),
  });
  assert.equal(tracker.status, 'idle');
  assert.equal(geo.calls.length, 0, '마운트만으로는 위치를 읽지 않는다');

  const r = tracker.start('walk');
  assert.equal(r.ok, true);
  assert.equal(tracker.status, 'recording');
  assert.equal(geo.calls.length, 1);
  assert.equal(geo.opts.enableHighAccuracy, true);
  assert.equal(geo.opts.maximumAge, 1000, '오래된 위치를 재사용하지 않는다');

  /* 기록 중 위치 수신 — 정확도 나쁜 포인트는 버리고, 좋은 포인트만 메모리에 쌓는다 */
  geo.ok(pos(37.5665, 126.9780, T0, 5));
  geo.ok(pos(37.5669, 126.9780, T0 + 1000, 400));   // 정확도 400 m → 버림
  now = T0 + 200000;
  geo.ok(pos(37.5675, 126.9780, now, 5));
  now = T0 + 400000;
  geo.ok(pos(37.5685, 126.9780, now, 5));
  assert.equal(tracker.pointBufferSize, 3, '메모리에는 유효한 3개만');
  const live = tracker.snapshot();
  assert.equal(live.status, 'recording');
  assert.equal(live.pointCount, 3);
  assert.equal(live.ignoredPoints, 1);
  assert.equal(live.elapsedSec, 400);
  assert.ok(Math.abs(live.distanceMeters - 222) <= 1, `실시간 거리 ${live.distanceMeters}`);

  const res = await tracker.stop();
  assert.equal(res.ok, true);
  assert.equal(res.saved, true);
  assert.equal(res.trip.tripId, 'trip-live-1');
  assert.equal(res.trip.mode, 'walk');
  assert.equal(res.trip.startAt, '2027-01-02T01:00:00+09:00');
  assert.equal(res.trip.endAt, '2027-01-02T01:06:40+09:00');
  assert.ok(Math.abs(res.trip.distanceMeters - 222) <= 1);
  assert.equal(res.trip.pointCount, 3);
  assert.equal(res.trip.flagged, false);
  assert.equal(res.trip.trackHash, createHash('sha256').update(trackSequenceText(TRACK3.map(p => ({ lat: p.lat, lon: p.lon }))), 'utf8').digest('hex'));
  assert.deepEqual(geo.cleared, [42], '종료하면 watchPosition 을 해제한다');
  assert.equal(tracker.status, 'idle');
  assert.equal(tracker.pointBufferSize, 0, '종료 직후 메모리의 원본 좌표 버퍼가 비워진다');
  assert.ok(!JSON.stringify(res).includes('37.5665'), '결과에도 원본 좌표 없음');
  assert.equal(loadTrips('u1', st).length, 1);
  assert.ok(!st.getItem('pposong-trips-v1:u1').includes('37.5665'));
  assert.notEqual(events.length, 0);

  /* 겹치는 시간대의 두 번째 통행은 요약은 되지만 저장이 차단된다 */
  now = T0 + 200000;
  assert.equal(tracker.start('bike').ok, true);
  geo.ok(pos(37.5665, 126.9780, now, 5));
  now = T0 + 600000;
  geo.ok(pos(37.5675, 126.9780, now, 5));
  const ov = await tracker.stop();
  assert.equal(ov.ok, true);
  assert.equal(ov.saved, false);
  assert.equal(ov.saveReason, 'overlap');
  assert.match(ov.saveMessage, /겹쳐/);
  assert.equal(loadTrips('u1', st).length, 1, '겹친 통행은 저장되지 않는다');
  assert.equal(tracker.pointBufferSize, 0);

  /* 맞닿은 다음 통행은 저장된다 */
  assert.equal(tracker.start('walk').ok, true);
  geo.ok(pos(37.5685, 126.9780, now, 5));
  now = T0 + 700000;
  geo.ok(pos(37.5695, 126.9780, now, 5));
  const nx = await tracker.stop();
  assert.equal(nx.saved, true);
  assert.equal(loadTrips('u1', st).length, 2);
});

test('지오로케이션 오류는 폴백 시뮬레이션 없이 정직한 안내로 멈춘다(권한 거부 · 위치 꺼짐/오프라인 · 미지원)', async () => {
  const st = memStorage();
  grantTripConsent(new Date(CONSENT_AT), st);
  /* 1) 권한 거부(code 1) */
  {
    const geo = fakeGeo();
    const tracker = createTripTracker({ uid: 'u1', storage: st, geolocation: geo, now: () => T0, newTripId: () => 'trip-err1' });
    tracker.start('walk');
    geo.ok(pos(37.5665, 126.9780, T0));
    assert.equal(tracker.pointBufferSize, 1);
    geo.err({ code: 1, message: 'User denied Geolocation' });
    const s = tracker.snapshot();
    assert.equal(s.status, 'error');
    assert.equal(s.error.code, 'permission-denied');
    assert.match(s.error.message, /권한이 거부/);
    assert.equal(tracker.pointBufferSize, 0, '중단하면 메모리 좌표도 즉시 버린다');
    assert.deepEqual(geo.cleared, [42]);
    const stop = await tracker.stop();
    assert.equal(stop.ok, false);
    assert.equal(stop.reason, 'not-recording');
    assert.equal(loadTrips('u1', st).length, 0, '오류가 난 통행은 저장되지 않는다');
  }
  /* 2) 위치 꺼짐·오프라인(code 2) */
  {
    const geo = fakeGeo();
    const tracker = createTripTracker({ uid: 'u1', storage: st, geolocation: geo, now: () => T0, newTripId: () => 'trip-err2' });
    tracker.start('bike');
    geo.err({ code: 2 });
    const s = tracker.snapshot();
    assert.equal(s.status, 'error');
    assert.equal(s.error.code, 'position-unavailable');
    assert.match(s.error.message, /위치 꺼짐·오프라인/);
  }
  /* 3) 타임아웃(code 3)은 안내만 하고 계속 듣는다 */
  {
    const geo = fakeGeo();
    const tracker = createTripTracker({ uid: 'u1', storage: st, geolocation: geo, now: () => T0, newTripId: () => 'trip-err3' });
    tracker.start('walk');
    geo.err({ code: 3 });
    const s = tracker.snapshot();
    assert.equal(s.status, 'recording', '타임아웃은 기록을 유지');
    assert.equal(s.error.code, 'timeout');
    assert.match(s.error.message, /오래 걸려요/);
    tracker.cancel();
  }
  /* 4) 위치 기능이 없는 기기(데스크톱 등) — 시뮬레이션 폴백 없음 */
  {
    const tracker = createTripTracker({ uid: 'u1', storage: st, geolocation: null, now: () => T0, newTripId: () => 'trip-err4' });
    const r = tracker.start('walk');
    assert.equal(r.ok, false);
    assert.equal(r.reason, 'geolocation-unavailable');
    assert.match(r.message, /위치 기능을 쓸 수 없어요/);
    assert.equal(tracker.pointBufferSize, 0);
  }
});

test('summarizeTrips → carbon-cert v2: tripSummary · SHA-256 일치/변조 감지 · v1 호환', async () => {
  const st = memStorage();
  const consent = grantTripConsent(new Date(CONSENT_AT), st);
  const geo = fakeGeo();
  let now = T0;
  const tracker = createTripTracker({ uid: 'u1', storage: st, geolocation: geo, now: () => now, newTripId: () => 'trip-cert-1' });
  tracker.start('walk');
  geo.ok(pos(37.5665, 126.9780, T0));
  now = T0 + 200000; geo.ok(pos(37.5675, 126.9780, now));
  now = T0 + 400000; geo.ok(pos(37.5685, 126.9780, now));
  const res = await tracker.stop();

  /* 의심 통행 1건을 저장소에 직접 넣어 제외되는지 확인 */
  const flagged = { ...res.trip, tripId: 'trip-cert-flagged', startAt: '2027-01-02T03:00:00+09:00', endAt: '2027-01-02T03:05:00+09:00', flagged: true, reason: '도보 평균 60.0 km/h — 기준 15 km/h 초과' };
  assert.equal(addTrip('u1', flagged, st).ok, true);

  const trips = loadTrips('u1', st);
  assert.equal(trips.length, 2);
  const sum = summarizeTrips(trips, readTripConsent(st));
  assert.equal(sum.tripCount, 2);
  assert.equal(sum.flaggedCount, 1);
  assert.equal(sum.totalDistanceKm, trim3(res.trip.distanceMeters / 1000));
  assert.equal(sum.estimatedSavedKgCo2e, res.trip.savedKgCo2e);
  assert.deepEqual(sum.tripHashes, [res.trip.trackHash]);
  assert.equal(sum.baselineVersion, 'kr-baseline-v0.1');
  assert.equal(sum.consentAt, CONSENT_AT);
  assert.ok(sum.disclaimer.includes('VVB 검증 전'));

  /* 인증서 v2 payload */
  const input = {
    uid: 'u1', nickname: '현지', day: '2027-01-02',
    profile: { missionCount: 3, co2: 0.83, point: 120 },
    star: { walked: 12500, trashRounds: 2, quizCorrect: 4, missions: 3 },
    trips, tripConsent: readTripConsent(st),
  };
  const cert = await createCarbonCert(input);
  assert.equal(cert.payload.schema, 'eq-carbon-cert-v2');
  assert.equal(cert.payload.schema, CERT_SCHEMAS.v2);
  assert.equal(cert.payload.version, 2);
  assert.equal(certSchemaOf(cert.payload), 2);
  assert.equal(cert.payload.tripSummary.tripCount, 2);
  assert.equal(cert.payload.tripSummary.flaggedCount, 1);
  assert.deepEqual(cert.payload.tripSummary.tripHashes, [res.trip.trackHash]);
  assert.equal(cert.payload.tripSummary.consentAt, CONSENT_AT);
  assert.equal(cert.payload.tripSummary.baselineVersion, TRIP_FACTOR_VERSION);
  assert.equal(cert.payload.rwaAnchor.status, 'planned');
  assert.equal(cert.payload.tradable, false);
  assert.equal(cert.payload.proofOnly, true);
  assert.equal(CARBON_CERT.tradable, false);

  /* SHA-256 이 표준 해시와 일치하고 검증을 통과한다 */
  const expected = createHash('sha256').update(Buffer.from(canonicalJson(cert.payload), 'utf8')).digest('hex');
  assert.equal(cert.hash, expected);
  assert.equal(cert.hash, await signCarbonCertHash(cert.payload));
  assert.equal(await verifyCarbonCert(cert.payload, cert.hash), true);

  /* 변조 감지: tripSummary 를 한 글자라도 바꾸면 검증 실패 */
  const tampered = JSON.parse(JSON.stringify(cert.payload));
  tampered.tripSummary.estimatedSavedKgCo2e = trim3(tampered.tripSummary.estimatedSavedKgCo2e + 1);
  assert.equal(await verifyCarbonCert(tampered, cert.hash), false, 'tripSummary 변조 감지');
  const tampered2 = JSON.parse(JSON.stringify(cert.payload));
  tampered2.tripSummary.tripHashes[0] = '0'.repeat(64);
  assert.equal(await verifyCarbonCert(tampered2, cert.hash), false, '통행 해시 변조 감지');
  const tampered3 = JSON.parse(JSON.stringify(cert.payload));
  tampered3.tripSummary.consentAt = '2027-01-01T00:00:00+09:00';
  assert.equal(await verifyCarbonCert(tampered3, cert.hash), false, '동의 시각 변조 감지');

  /* 통행이 바뀌면 지문이 바뀐다 */
  const certNoTrips = await createCarbonCert({ ...input, trips: [] });
  assert.notEqual(certNoTrips.hash, cert.hash);
  assert.equal(certNoTrips.payload.tripSummary.tripCount, 0);
  assert.deepEqual(certNoTrips.payload.tripSummary.tripHashes, []);

  /* 기존 v1 인증서(payload.schema 'pposong-carbon-cert')는 그대로 검증된다 — v1 호환 */
  const v1 = {
    schema: 'pposong-carbon-cert', version: 1, kind: 'non-tradable-proof', tradable: false, transferable: false, cashValue: 0, proofOnly: true,
    subject: { uid: 'u1', nickname: '현지' }, issuedDay: '2027-01-02',
    activity: { missions: 3, steps: 12500, ploggingRounds: 2, quizCorrect: 4 }, estimatedReductionKgCo2e: 2.83,
    estimateBasis: { missionCo2Kg: 0.83, stepsCo2Kg: 2, stepsCo2Per1000Kg: 0.16, note: '자가 기록 기반 추정 · 공식 인증 아님' },
    rwaAnchor: { status: 'planned', chain: null, txHash: null, tokenId: null },
  };
  const v1hash = createHash('sha256').update(Buffer.from(canonicalJson(v1), 'utf8')).digest('hex');
  assert.equal(certSchemaOf(v1), 1);
  assert.equal(await verifyCarbonCert(v1, v1hash), true);
  assert.equal(await verifyCarbonCert(cert.payload, cert.hash), true);
});

test('newTripId: UUID 형식(또는 난수 폴백)이고 매번 다르다', () => {
  const ids = new Set(Array.from({ length: 20 }, () => newTripId()));
  assert.equal(ids.size, 20);
  for (const id of ids) assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$|^trip-/);
});

test('배선: 수동 시작/종료만 · 백그라운드 추적 없음 · 네트워크 0회 · 하단 탭 5개 유지 · 새 api 없음(12개)', () => {
  const src = read('../game/trip-dmrv.js');
  /* 위치는 start() 안에서 watchPosition 한 곳으로만 받고, 만료·중지 때 clearWatch 로 해제한다 */
  assert.ok(src.includes('watchPosition') && src.includes('clearWatch'));
  assert.equal((src.match(/\.watchPosition\(/g) || []).length, 1, 'watchPosition 호출은 start() 한 곳뿐');
  assert.ok(!src.includes('getCurrentPosition'), '별도 위치 조회 없음');
  assert.ok(src.includes("subtle.digest('SHA-256'"), 'Web Crypto SHA-256');
  assert.ok(src.includes('haversineMeters') && src.includes('trackHash') && src.includes('speedBands'));
  assert.ok(src.includes('tripConsent') && src.includes('consentAt') && src.includes('revokeTripConsent'), '명시적 동의·철회');
  assert.ok(src.includes('kr-baseline-v0.1'));
  assert.ok(src.includes('참고 · dMRV 준비용 추정치 · VVB 검증 전'));
  assert.ok(src.includes('원본 GPS 좌표') && src.includes('백그라운드 상시 추적'));
  assert.ok(src.includes('consent-required') && src.includes('permission-denied') && src.includes('position-unavailable'));
  /* 시뮬레이션/데모 폴백이 없다 */
  for (const banned of ['시뮬레이션', '데모 좌표', 'fakePosition', 'mockPosition']) assert.ok(!src.includes(banned), '폴백 없음: ' + banned);
  /* 네트워크·외부 전송 코드가 하나도 없다 */
  for (const banned of ['fetch(', 'XMLHttpRequest', 'WebSocket', 'sendBeacon']) {
    assert.ok(!src.includes(banned), '네트워크/외부 전송 코드 없음: ' + banned);
  }

  /* main.js: 지갑 → 내 탄소 인증서 위에 📍 통행 기록 (dMRV) 진입 카드 */
  const main = read('../game/main.js');
  assert.ok(main.includes("from './trip-dmrv.js?v=1'") && main.includes("from './carbon-cert.js?v=2'"));
  assert.ok(main.includes('mountTripEntryCard') && main.includes('mountTripPanel'));
  assert.ok(main.includes('📍 통행 기록 (dMRV)'));
  assert.ok(main.includes("showPanel('trip','통행 기록 (dMRV)','수동 시작·종료 GPS · 원본 좌표 미저장')"));
  const wallet = main.slice(main.indexOf('function renderWallet()'), main.indexOf('function renderWallet()') + 6000);
  assert.ok(wallet.includes('mountTripEntryCard') && wallet.includes('mountCarbonCertCard'));
  assert.ok(wallet.indexOf('mountTripEntryCard') < wallet.indexOf('mountCarbonCertCard'), '통행 기록 카드가 탄소 인증서 위');
  /* 하단 탭바 5개 유지 — trip 은 독(dock)에 없다 */
  const html = read('../game/index.html');
  const docks = (html.match(/class="dock"/g) || []).length;
  assert.equal(docks, 5, '하단 탭 5개 유지');
  assert.ok(!html.includes('data-panel="trip"'), '통행 기록은 하단 탭이 아니라 지갑 안 진입 카드');
  assert.ok(html.includes('style.css?v=39') && html.includes('main.js?v=80'), '버전 쿼리 갱신');
  const sw = read('../service-worker.js');
  assert.ok(/pposong-live-v82-\d{8}/.test(sw), 'CACHE v82');
  const css = read('../game/style.css');
  assert.ok(css.includes('.trip-wrap') && css.includes('.trip-consent-card') && css.includes('.trip-entry'), '통행 기록 스타일');

  /* 새 API 없음 — Vercel Hobby 12함수 상한 유지 */
  const apiFiles = fs.readdirSync(new URL('../api/', import.meta.url)).filter(f => f.endsWith('.js'));
  assert.equal(apiFiles.length, 12, 'Vercel 서버리스 함수 12개 유지 — 새 api 파일 금지');
  assert.ok(!src.includes('/api/'), 'trip-dmrv 는 서버 API 를 부르지 않는다');
});
