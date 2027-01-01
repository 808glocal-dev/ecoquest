/* 뽀송별 1.5.0 📍 통행 기록 (dMRV) — 수동 시작·종료형 GPS 통행 단위 요약 (2027-01-02)
   ────────────────────────────────────────────────────────────────────────
   · 백그라운드 상시 위치 추적은 하지 않습니다. 명시적 위치 동의(tripConsent)가 있고,
     사용자가 '시작'을 누른 뒤 '종료'를 누를 때까지만 navigator.geolocation.watchPosition 으로 위치를 받습니다.
   · 원본 GPS 좌표 배열은 기기 메모리에서만 잠시 쓰고, 거리(m)·속도 구간·SHA-256 궤적 해시로 요약한 뒤
     즉시 폐기합니다. 좌표 자체는 저장(localStorage)하거나 밖으로 보내지 않습니다(네트워크 요청 0회).
   · 저장되는 것은 통행 요약뿐입니다: tripId · mode · startAt · endAt · distanceMeters · avgSpeedKmh ·
     pointCount · trackHash · factorVersion · baselineKgCo2e · savedKgCo2e · flagged · reason.
   · savedKgCo2e 는 '참고 · dMRV 준비용 추정치 · VVB 검증 전' — 공식 인증·거래 단위가 아닙니다.
     baseline(승용차 210 g CO₂e/km)은 기존 ECOQUEST_EF.car.g 와 같은 값, 대중교통 27.7 g 은 버스 공개 인용값(보수적).
   · 새 API 없음(Vercel 서버리스 12함수 유지). 이 모듈은 순수 클라이언트 모듈입니다. */
import { getLang } from './i18n.js?v=57';

export const TRIP_FACTOR_VERSION = 'kr-baseline-v0.1';
/* 기준선·수단별 배출계수 — 단위 g CO₂e / km (1인 기준)
   · car 210 g : 기존 emission_factors_patch.js 의 승용차·택시 기준선과 같은 값
   · walk / bike 0 : 운행 직접배출 없음
   · transit 27.7 g : 기존 버스 공개 인용값(보수적 상한 — 지하철 20.79 g 보다 큼) */
export const TRIP_BASELINE = Object.freeze({
  version: TRIP_FACTOR_VERSION,
  carGPerKm: 210,
  modeGPerKm: Object.freeze({ walk: 0, bike: 0, transit: 27.7 }),
  note: '참고 · dMRV 준비용 추정치 · VVB 검증 전',
});
export const TRIP_DISCLAIMER = '참고 · dMRV 준비용 추정치 · VVB 검증 전';
export const TRIP_CONSENT_VERSION = 'trip-consent-v1';
export const TRIP_CONSENT_TEXT = '통행 기록을 시작한 뒤 종료를 누를 때까지만 위치를 확인하고, 원본 GPS 좌표는 거리·속도 구간·SHA-256 궤적 해시로 요약한 뒤 바로 버려요. 좌표 자체는 저장하거나 밖으로 보내지 않아요.';
export const TRIP_STORAGE_KEY = 'pposong-trips-v1';
export const TRIP_CONSENT_KEY = 'pposong-trip-consent-v1';
export const TRIP_MAX_STORED = 50;
export const TRIP_MAX_ACCURACY_M = 150;   // 정확도가 이보다 나쁜 위치 포인트는 버립니다

/* 수단 3가지 — 평균 속도가 수단별 기준을 넘으면 의심 통행으로 플래그합니다. */
export const TRIP_MODES = Object.freeze([
  { id: 'walk', emoji: '🚶', label: '🚶 도보', labelEn: '🚶 Walk', short: '도보', shortEn: 'Walk', maxSpeedKmh: 15 },
  { id: 'bike', emoji: '🚲', label: '🚲 자전거', labelEn: '🚲 Bike', short: '자전거', shortEn: 'Bike', maxSpeedKmh: 40 },
  { id: 'transit', emoji: '🚌', label: '🚌 대중교통', labelEn: '🚌 Transit', short: '대중교통', shortEn: 'Transit', maxSpeedKmh: 120 },
]);
/* 속도 구간 — 기록 중 좌표 사이 구간 속도를 네 구간에 초 단위로 나눠 담습니다(원본 좌표 없이 남는 요약). */
export const TRIP_SPEED_BANDS = Object.freeze([
  { id: 'stop', label: '정지', labelEn: 'Stopped', maxKmh: 1 },
  { id: 'slow', label: '천천히', labelEn: 'Slow', maxKmh: 6 },
  { id: 'cruise', label: '보통', labelEn: 'Steady', maxKmh: 15 },
  { id: 'fast', label: '빠름', labelEn: 'Fast', maxKmh: Infinity },
]);

const round1 = (v) => Math.round((Number(v) || 0) * 10) / 10;
const round3 = (v) => Math.round((Number(v) || 0) * 1000) / 1000;
const fmtKm = (n) => (Number(n) || 0).toFixed(2);
const fmtKg = (kg) => { const n = Number(kg) || 0; return n > 0 && n < 0.01 ? n.toFixed(3) : n.toFixed(2); };
const fmtNum = (n) => (Number(n) || 0).toLocaleString('ko-KR');

function toMs(value) {
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'number') return value;
  if (typeof value === 'string' && value) { const t = Date.parse(value); return Number.isFinite(t) ? t : NaN; }
  return NaN;
}

/* 한국 시간(+09:00) ISO 문자열 — 예: 2027-01-02T01:30:00+09:00 */
export function kstIsoString(date = new Date()) {
  const ms = toMs(date);
  const d = new Date((Number.isFinite(ms) ? ms : Date.now()) + 9 * 3600 * 1000);
  return d.toISOString().slice(0, 19) + '+09:00';
}

/* 두 지점 사이 거리(m) — Haversine (지구 반지름 6,371 km) */
export function haversineMeters(a, b) {
  const lat1 = (Number(a && a.lat) || 0) * Math.PI / 180;
  const lat2 = (Number(b && b.lat) || 0) * Math.PI / 180;
  const dLat = lat2 - lat1;
  const dLon = ((Number(b && b.lon) || 0) - (Number(a && a.lon) || 0)) * Math.PI / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

function normalizePoint(p) {
  if (!p || typeof p !== 'object') return null;
  const lat = Number(p.lat ?? p.latitude);
  const lon = Number(p.lon ?? p.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  const tRaw = Number(p.t ?? p.timestamp ?? p.time);
  return { lat, lon, t: Number.isFinite(tRaw) ? tRaw : 0 };
}

/* SHA-256 에 넣을 좌표 시퀀스 문자열 — 소수점 6자리(약 0.1 m)로 고정해 같은 궤적은 같은 해시가 나옵니다. */
export function trackSequenceText(points = []) {
  return (Array.isArray(points) ? points : []).map(normalizePoint).filter(Boolean)
    .map(p => `${p.lat.toFixed(6)},${p.lon.toFixed(6)}`).join('|');
}

/* 좌표 시퀀스의 SHA-256 궤적 해시(64자리 16진수) — Web Crypto crypto.subtle.digest 사용.
   원본 좌표는 반환하지 않습니다. */
export async function hashTrackPoints(points = []) {
  const webCrypto = (typeof globalThis !== 'undefined' && globalThis.crypto) || null;
  if (!webCrypto || !webCrypto.subtle || typeof webCrypto.subtle.digest !== 'function') {
    throw Object.assign(new Error('이 환경에서는 Web Crypto(SHA-256)를 쓸 수 없어요'), { code: 'no-subtle-crypto' });
  }
  const buf = await webCrypto.subtle.digest('SHA-256', new TextEncoder().encode(trackSequenceText(points)));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

/* 통행 ID — UUID v4 (crypto.randomUUID, 없으면 getRandomValues/난수 폴백) */
export function newTripId() {
  const c = (typeof globalThis !== 'undefined' && globalThis.crypto) || null;
  try { if (c && typeof c.randomUUID === 'function') return c.randomUUID(); } catch (e) { /* 폴백 */ }
  try {
    if (c && typeof c.getRandomValues === 'function') {
      const b = new Uint8Array(16); c.getRandomValues(b);
      b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
      const h = [...b].map(x => x.toString(16).padStart(2, '0')).join('');
      return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
    }
  } catch (e) { /* 폴백 */ }
  return 'trip-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

/* ── 명시적 위치 동의 (tripConsent) — 동의 여부 · 동의 시각(ISO KST) · 철회 가능 ──────────── */
function defStorage() {
  try { return (typeof localStorage !== 'undefined' && localStorage) ? localStorage : null; } catch (e) { return null; }
}
export function readTripConsent(storage) {
  const st = storage || defStorage();
  let raw = null;
  try { raw = st ? JSON.parse(st.getItem(TRIP_CONSENT_KEY) || 'null') : null; } catch (e) { raw = null; }
  const r = raw && typeof raw === 'object' ? raw : {};
  const consentAt = typeof r.consentAt === 'string' && r.consentAt ? r.consentAt : null;
  return {
    granted: r.granted === true && !!consentAt,
    consentAt,
    revokedAt: typeof r.revokedAt === 'string' && r.revokedAt ? r.revokedAt : null,
    version: typeof r.version === 'string' ? r.version : TRIP_CONSENT_VERSION,
  };
}
export function hasTripConsent(storage) { return readTripConsent(storage).granted === true; }
/* 이름 그대로의 조회 함수 — tripConsent (동의 여부·동의 시각 ISO KST·철회 시각) */
export function tripConsent(storage) { return readTripConsent(storage); }
export function grantTripConsent(now = new Date(), storage) {
  const st = storage || defStorage();
  const next = { granted: true, consentAt: kstIsoString(now), revokedAt: null, version: TRIP_CONSENT_VERSION };
  let persisted = false;
  try { if (st) { st.setItem(TRIP_CONSENT_KEY, JSON.stringify(next)); persisted = true; } } catch (e) { persisted = false; }
  return { ...next, persisted };
}
export function revokeTripConsent(now = new Date(), storage) {
  const st = storage || defStorage();
  const prev = readTripConsent(st);
  const next = { granted: false, consentAt: prev.consentAt, revokedAt: kstIsoString(now), version: TRIP_CONSENT_VERSION };
  try { if (st) st.setItem(TRIP_CONSENT_KEY, JSON.stringify(next)); } catch (e) { /* 무시 */ }
  return next;
}

/* ── 통행 요약 저장소 (원본 좌표 없음 — 허용한 요약 필드만 보관) ─────────────────────── */
function tripKey(uid) { return `${TRIP_STORAGE_KEY}:${String(uid || 'guest').slice(0, 64) || 'guest'}`; }

function normalizeSpeedBands(bands) {
  const src = Array.isArray(bands) ? bands : [];
  return TRIP_SPEED_BANDS.map(b => {
    const hit = src.find(x => x && x.id === b.id);
    return { id: b.id, seconds: Math.max(0, round1(hit && hit.seconds)) };
  });
}

/* 요약 필드만 통과시키는 화이트리스트 정규화 — 좌표(lat/lon/points) 같은 필드는 어떤 경우에도 남기지 않습니다. */
function normalizeTrip(t) {
  if (!t || typeof t !== 'object') return null;
  const id = typeof t.tripId === 'string' && t.tripId ? t.tripId.slice(0, 64) : '';
  if (!id) return null;
  const mode = TRIP_MODES.some(m => m.id === t.mode) ? t.mode : 'walk';
  const hash = typeof t.trackHash === 'string' && /^[0-9a-f]{64}$/.test(t.trackHash) ? t.trackHash : '';
  return {
    tripId: id,
    mode,
    startAt: typeof t.startAt === 'string' ? t.startAt : '',
    endAt: typeof t.endAt === 'string' ? t.endAt : '',
    durationSec: Math.max(0, Math.round(Number(t.durationSec) || 0)),
    distanceMeters: Math.max(0, Math.round(Number(t.distanceMeters) || 0)),
    avgSpeedKmh: Math.max(0, round1(t.avgSpeedKmh)),
    maxSpeedKmh: Math.max(0, round1(t.maxSpeedKmh)),
    pointCount: Math.max(0, Math.floor(Number(t.pointCount) || 0)),
    speedBands: normalizeSpeedBands(t.speedBands),
    trackHash: hash,
    factorVersion: typeof t.factorVersion === 'string' && t.factorVersion ? t.factorVersion : TRIP_FACTOR_VERSION,
    baselineKgCo2e: Math.max(0, round3(t.baselineKgCo2e)),
    savedKgCo2e: Math.max(0, round3(t.savedKgCo2e)),
    flagged: t.flagged === true,
    reason: typeof t.reason === 'string' ? t.reason.slice(0, 160) : '',
    disclaimer: TRIP_DISCLAIMER,
  };
}

export function loadTrips(uid, storage) {
  const st = storage || defStorage();
  let raw = [];
  try { raw = st ? JSON.parse(st.getItem(tripKey(uid)) || '[]') : []; } catch (e) { raw = []; }
  return (Array.isArray(raw) ? raw : []).map(normalizeTrip).filter(Boolean);
}

export function saveTrips(uid, trips, storage) {
  const st = storage || defStorage();
  if (!st) return false;
  const clean = (Array.isArray(trips) ? trips : []).map(normalizeTrip).filter(Boolean).slice(0, TRIP_MAX_STORED);
  try { st.setItem(tripKey(uid), JSON.stringify(clean)); return true; } catch (e) { return false; }
}

/* 시간대 겹침 감지 — 새 통행 [startAt, endAt] 이 기존 통행과 겹치면 그 통행을 돌려줍니다. */
export function findOverlapTrip(trips = [], candidate = {}) {
  const cS = toMs(candidate.startAt), cE = toMs(candidate.endAt);
  if (!Number.isFinite(cS) || !Number.isFinite(cE)) return null;
  for (const t of Array.isArray(trips) ? trips : []) {
    if (!t) continue;
    const s = toMs(t.startAt), e = toMs(t.endAt);
    if (!Number.isFinite(s) || !Number.isFinite(e)) continue;
    if (cS < e && s < cE) return t;
  }
  return null;
}

/* 통행 추가 — tripId 중복과 시간대 겹침을 차단한 뒤에만 저장합니다. */
export function addTrip(uid, trip, storage) {
  const clean = normalizeTrip(trip);
  if (!clean) return { ok: false, reason: 'invalid', message: '통행 요약이 올바르지 않아 저장하지 않았어요.' };
  const trips = loadTrips(uid, storage);
  if (trips.some(t => t.tripId === clean.tripId)) {
    return { ok: false, reason: 'duplicate-id', message: '이미 저장된 통행이에요(같은 통행 ID).' };
  }
  const overlap = findOverlapTrip(trips, clean);
  if (overlap) {
    return { ok: false, reason: 'overlap', overlapTripId: overlap.tripId, message: '이미 기록된 통행과 시간이 겹쳐 저장하지 않았어요.' };
  }
  const next = [clean, ...trips].slice(0, TRIP_MAX_STORED);
  if (!saveTrips(uid, next, storage)) return { ok: false, reason: 'storage-unavailable', message: '이 기기에 통행을 저장하지 못했어요.' };
  return { ok: true, trip: clean, trips: next };
}

/* ── 수단별 이상치·어뷰징 기초 검증 ────────────────────────────────────────────────
   평균 속도가 수단 기준을 넘거나, 포인트/시간이 모자라면 flagged: true + reason. */
export function validateTrip(trip = {}) {
  const mode = TRIP_MODES.find(m => m.id === trip.mode) || TRIP_MODES[0];
  const reasons = [];
  const points = Math.floor(Number(trip.pointCount) || 0);
  if (points < 2) reasons.push('위치 포인트 부족(2개 미만)');
  const dur = Number(trip.durationSec) || 0;
  if (!(dur > 0)) reasons.push('통행 시간 없음');
  const avg = Number(trip.avgSpeedKmh) || 0;
  if (avg > mode.maxSpeedKmh) reasons.push(`${mode.short} 평균 ${avg.toFixed(1)} km/h — 기준 ${mode.maxSpeedKmh} km/h 초과`);
  return { flagged: reasons.length > 0, reason: reasons.join(' · ') };
}

function computeSpeedBands(points) {
  const secs = Object.fromEntries(TRIP_SPEED_BANDS.map(b => [b.id, 0]));
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const dt = (b.t - a.t) / 1000;
    if (!(dt > 0) || dt > 3600) continue;
    const kmh = (haversineMeters(a, b) / 1000) / (dt / 3600);
    const band = TRIP_SPEED_BANDS.find(x => kmh <= x.maxKmh) || TRIP_SPEED_BANDS[TRIP_SPEED_BANDS.length - 1];
    secs[band.id] += dt;
  }
  return TRIP_SPEED_BANDS.map(b => ({ id: b.id, seconds: round1(secs[b.id]) }));
}
function computeMaxSpeedKmh(points) {
  let max = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const dt = (b.t - a.t) / 1000;
    if (!(dt > 0)) continue;
    const kmh = (haversineMeters(a, b) / 1000) / (dt / 3600);
    if (kmh > max) max = kmh;
  }
  return round1(max);
}

/* 통행 요약 만들기(순수 함수, 비동기 — SHA-256).
   input: { mode, startedAt, endedAt, points:[{lat,lon,t}], tripId?, factorVersion? }
   반환값에는 좌표가 하나도 없습니다 — 거리·속도 구간·궤적 해시만 남습니다. */
export async function buildTripSummary(input = {}) {
  const mode = TRIP_MODES.find(m => m.id === (input && input.mode)) || TRIP_MODES[0];
  const valid = (Array.isArray(input && input.points) ? input.points : []).map(normalizePoint).filter(Boolean)
    .map(p => ({ lat: p.lat, lon: p.lon, t: p.t }));
  let distanceMeters = 0;
  for (let i = 1; i < valid.length; i++) distanceMeters += haversineMeters(valid[i - 1], valid[i]);
  const startMs = toMs(input && input.startedAt);
  const endMs = toMs(input && input.endedAt);
  const sMs = Number.isFinite(startMs) ? startMs : Date.now();
  const eMs = Number.isFinite(endMs) ? endMs : sMs;
  const durationSec = Math.max(0, Math.round((eMs - sMs) / 1000));
  const distanceKm = distanceMeters / 1000;
  const avgSpeedKmh = durationSec > 0 ? round1(distanceKm / (durationSec / 3600)) : 0;
  const trackHash = await hashTrackPoints(valid);
  const carG = TRIP_BASELINE.carGPerKm;
  const modeG = TRIP_BASELINE.modeGPerKm[mode.id] ?? 0;
  const factorVersion = (input && input.factorVersion) || TRIP_FACTOR_VERSION;
  const summary = {
    tripId: (input && input.tripId) || newTripId(),
    mode: mode.id,
    startAt: kstIsoString(sMs),
    endAt: kstIsoString(eMs),
    durationSec,
    distanceMeters: Math.round(distanceMeters),
    avgSpeedKmh,
    maxSpeedKmh: computeMaxSpeedKmh(valid),
    pointCount: valid.length,
    speedBands: computeSpeedBands(valid),
    trackHash,
    factorVersion,
    baselineKgCo2e: round3(distanceKm * carG / 1000),
    savedKgCo2e: round3(distanceKm * Math.max(0, carG - modeG) / 1000),
    flagged: false,
    reason: '',
    disclaimer: TRIP_DISCLAIMER,
  };
  const v = validateTrip(summary);
  summary.flagged = v.flagged;
  summary.reason = v.reason;
  return summary;
}

/* 인증서 tripSummary — 저장된 통행 요약을 인증서 v2 의 통행 요약으로 묶습니다.
   tripCount=전체 기록 건수 · flaggedCount=의심 통행(제외) · 거리/절감/해시 목록은 유효(비플래그) 통행만 합산. */
export function summarizeTrips(trips = [], consent = null) {
  const list = (Array.isArray(trips) ? trips : []).map(normalizeTrip).filter(Boolean);
  const valid = list.filter(t => !t.flagged && t.trackHash);
  const totalMeters = valid.reduce((a, t) => a + (Number(t.distanceMeters) || 0), 0);
  const saved = valid.reduce((a, t) => a + (Number(t.savedKgCo2e) || 0), 0);
  const c = consent && typeof consent === 'object' ? consent : null;
  const consentAt = c && typeof c.consentAt === 'string' && c.consentAt ? c.consentAt : null;
  return {
    tripCount: list.length,
    flaggedCount: list.length - valid.length,
    totalDistanceKm: round3(totalMeters / 1000),
    estimatedSavedKgCo2e: round3(saved),
    tripHashes: valid.map(t => t.trackHash),
    baselineVersion: TRIP_FACTOR_VERSION,
    consentAt,
    disclaimer: TRIP_DISCLAIMER,
  };
}

/* ── 수동 시작/종료 기록기 ──────────────────────────────────────────────────────────
   deps: { uid, storage, geolocation, now, newTripId, onUpdate, onFinish }
   · start() 는 위치 동의(hasTripConsent) 없이는 거절합니다(consent-required).
   · watchPosition 오류(권한 거부·위치 꺼짐·오프라인)는 대체 좌표 폴백 없이 정직한 안내로 알리고 기록을 멈춥니다.
   · stop() 은 메모리의 좌표로 요약·해시를 만든 직후 좌표 버퍼를 비웁니다(원본 좌표 미보관). */
export function createTripTracker(deps = {}) {
  const d = deps || {};
  const storage = d.storage;
  const nowMs = () => {
    if (typeof d.now === 'function') { const v = d.now(); return v instanceof Date ? v.getTime() : Number(v); }
    if (d.now instanceof Date) return d.now.getTime();
    if (typeof d.now === 'number') return d.now;
    return Date.now();
  };
  const geoOf = () => d.geolocation || (typeof navigator !== 'undefined' && navigator && navigator.geolocation ? navigator.geolocation : null);

  let status = 'idle';        // idle | recording | error
  let mode = 'walk';
  let startedAtMs = 0;
  let points = [];            // 메모리 전용 — stop()/cancel() 즉시 비웁니다(저장 안 함)
  let liveLastPoint = null;
  let liveDistance = 0;
  let ignoredPoints = 0;
  let watchId = null;
  let error = null;

  function snapshot() {
    return {
      status, mode,
      startedAt: startedAtMs ? kstIsoString(startedAtMs) : null,
      elapsedSec: status === 'recording' && startedAtMs ? Math.max(0, Math.floor((nowMs() - startedAtMs) / 1000)) : 0,
      distanceMeters: Math.round(liveDistance),
      pointCount: points.length,
      ignoredPoints,
      error: error ? { ...error } : null,
    };
  }
  function emit() { if (typeof d.onUpdate === 'function') { try { d.onUpdate(snapshot()); } catch (e) { /* 무시 */ } } }
  function stopWatch() {
    if (watchId == null) return;
    const geo = geoOf();
    try { if (geo && typeof geo.clearWatch === 'function') geo.clearWatch(watchId); } catch (e) { /* 무시 */ }
    watchId = null;
  }
  function resetBuffer() {
    points = []; liveLastPoint = null; liveDistance = 0; ignoredPoints = 0;
  }
  function fail(code, message) {
    stopWatch();
    resetBuffer();
    status = 'error';
    error = { code, message };
    emit();
  }

  function onPosition(pos) {
    if (status !== 'recording') return;
    const c = pos && pos.coords ? pos.coords : {};
    const lat = Number(c.latitude), lon = Number(c.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return;
    const acc = Number(c.accuracy);
    if (Number.isFinite(acc) && acc > TRIP_MAX_ACCURACY_M) { ignoredPoints++; return; }
    const tRaw = Number(pos && pos.timestamp);
    const pt = { lat, lon, t: Number.isFinite(tRaw) ? tRaw : nowMs() };
    if (liveLastPoint) liveDistance += haversineMeters(liveLastPoint, pt);
    points.push(pt);
    liveLastPoint = pt;
    emit();
  }

  function onGeoError(err) {
    if (status !== 'recording') return;
    const code = err && Number(err.code);
    if (code === 3) { /* TIMEOUT — 계속 듣습니다 */
      error = { code: 'timeout', message: '위치 확인이 오래 걸려요. 하늘이 잘 보이는 곳에서 잠시 기다려 주세요.' };
      emit();
      return;
    }
    if (code === 1) { fail('permission-denied', '위치 권한이 거부돼 통행을 기록할 수 없어요. 기기·브라우저 설정에서 위치 권한을 허용한 뒤 다시 시작해 주세요.'); return; }
    if (code === 2) { fail('position-unavailable', '지금 위치를 확인할 수 없어요(위치 꺼짐·오프라인). 위치가 켜져 있는지 확인한 뒤 다시 시작해 주세요.'); return; }
    fail('geolocation-error', '위치를 확인하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
  }

  function start(modeId = 'walk') {
    if (status === 'recording') return { ok: false, reason: 'already-recording', message: '이미 통행을 기록하는 중이에요.' };
    const m = TRIP_MODES.find(x => x.id === modeId) || TRIP_MODES[0];
    if (!hasTripConsent(storage)) return { ok: false, reason: 'consent-required', message: '위치 정보 사용에 먼저 동의해 주세요.' };
    const geo = geoOf();
    if (!geo || typeof geo.watchPosition !== 'function') {
      status = 'idle';
      error = { code: 'geolocation-unavailable', message: '이 기기·브라우저에서는 위치 기능을 쓸 수 없어요. 위치를 지원하는 기기에서 다시 시도해 주세요.' };
      emit();
      return { ok: false, reason: 'geolocation-unavailable', message: error.message };
    }
    status = 'recording'; mode = m.id; startedAtMs = nowMs(); error = null;
    resetBuffer();
    try {
      watchId = geo.watchPosition(onPosition, onGeoError, { enableHighAccuracy: true, maximumAge: 1000, timeout: 15000 });
    } catch (e) {
      fail('watch-failed', '위치 확인을 시작하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
      return { ok: false, reason: 'watch-failed', message: error.message };
    }
    emit();
    return { ok: true, status, mode };
  }

  async function stop() {
    if (status !== 'recording') return { ok: false, reason: 'not-recording', message: '기록 중인 통행이 없어요.' };
    const endedAtMs = nowMs();
    stopWatch();
    status = 'idle';
    error = null;
    const pts = points;           // 세션 버퍼를 떼어 내고
    points = []; liveLastPoint = null;
    const startedAt = startedAtMs; startedAtMs = 0;
    let summary;
    try {
      summary = await buildTripSummary({ mode, startedAt, endedAt: endedAtMs, points: pts, tripId: typeof d.newTripId === 'function' ? d.newTripId() : undefined });
    } catch (e) {
      return { ok: false, reason: (e && e.code) || 'hash-failed', message: (e && e.message) || '통행을 요약하지 못했어요.' };
    } finally {
      pts.length = 0;             // 원본 좌표 즉시 폐기 — 어디에도 남기지 않습니다
      liveDistance = 0;
    }
    const uid = d.uid != null ? d.uid : 'guest';
    const added = addTrip(uid, summary, storage);
    const result = {
      ok: true, saved: added.ok,
      saveReason: added.ok ? null : added.reason,
      saveMessage: added.ok ? null : added.message,
      trip: summary,
    };
    emit();
    if (typeof d.onFinish === 'function') { try { d.onFinish(result); } catch (e) { /* 무시 */ } }
    return result;
  }

  function cancel() {
    if (status !== 'recording') return { ok: false, reason: 'not-recording' };
    stopWatch();
    resetBuffer();
    status = 'idle'; error = null; startedAtMs = 0;
    emit();
    return { ok: true };
  }

  return {
    start, stop, cancel, snapshot,
    get status() { return status; },
    get mode() { return mode; },
    get pointBufferSize() { return points.length; },
  };
}

/* ── 화면 (A안 Forest·토스 미니멀) ─────────────────────────────────────────────── */
function uidOf(d = {}) {
  try {
    const s = d.getSession ? (d.getSession() || {}) : {};
    if (s && s.user && s.user.uid) return String(s.user.uid);
  } catch (e) { /* 무시 */ }
  return d.uid != null ? String(d.uid) : 'guest';
}
function dateTimeLabel(iso) {
  const s = String(iso || '');
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  return m ? `${Number(m[2])}.${Number(m[3])} ${m[4]}:${m[5]}` : s;
}
function fmtElapsed(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const mm = String(Math.floor(s / 60)).padStart(2, '0'), ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}
function modeOf(id) { return TRIP_MODES.find(m => m.id === id) || TRIP_MODES[0]; }

/* 지갑의 '📍 통행 기록 (dMRV)' 진입 카드 — 최근 통행 요약 한 줄 + 열기 버튼 */
export function mountTripEntryCard(container, deps = {}) {
  if (!container) return null;
  const d = deps || {};
  const lang = d.lang || (typeof d.getLang === 'function' ? d.getLang() : getLang());
  const T = (ko, en) => (lang === 'en' ? en : ko);
  const uid = uidOf(d);
  const trips = loadTrips(uid, d.storage);
  const sum = summarizeTrips(trips, readTripConsent(d.storage));
  const card = document.createElement('div');
  card.className = 'group trip-entry';
  const head = document.createElement('div');
  head.className = 'trip-entry-head';
  const title = document.createElement('strong');
  title.textContent = T('📍 통행 기록 (dMRV)', '📍 Trip log (dMRV)');
  const badge = document.createElement('span');
  badge.className = 'trip-badge';
  badge.textContent = T('수동 시작·종료', 'Manual start·stop');
  head.append(title, badge);
  const line1 = document.createElement('small');
  line1.textContent = T('수동 시작·종료 GPS · 원본 좌표 미저장 · 백그라운드 추적 없음', 'Manual start/stop GPS · no raw coordinates saved · no background tracking');
  const line2 = document.createElement('small');
  line2.className = 'trip-entry-sum';
  line2.textContent = sum.tripCount > 0
    ? T(`최근 통행 ${sum.tripCount}건 · ${sum.totalDistanceKm} km · 절감 추정 ${fmtKg(sum.estimatedSavedKgCo2e)} kg CO₂e · ${TRIP_DISCLAIMER}`,
      `Recent trips ${sum.tripCount} · ${sum.totalDistanceKm} km · est. saved ${fmtKg(sum.estimatedSavedKgCo2e)} kg CO₂e · ${TRIP_DISCLAIMER}`)
    : T('아직 기록한 통행이 없어요 · 도보·자전거·대중교통 통행을 직접 시작/종료해 기록해요',
      'No trips yet · start and stop to log a walk, bike or transit trip');
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'primary wide trip-open';
  btn.textContent = T('📍 통행 기록 열기', '📍 Open trip log');
  btn.addEventListener('click', () => { if (typeof d.onOpen === 'function') d.onOpen(); });
  card.append(head, line1, line2, btn);
  container.append(card);
  return card;
}

/* 통행 기록 패널 — 위치 동의 → 수단 선택 → 시작/종료 → 최근 통행 요약 */
export function mountTripPanel(container, deps = {}) {
  if (!container) return null;
  const d = deps || {};
  const lang = d.lang || (typeof d.getLang === 'function' ? d.getLang() : getLang());
  const T = (ko, en) => (lang === 'en' ? en : ko);
  const uid = uidOf(d);
  const storage = d.storage;
  const state = { mode: 'walk', busy: false, message: '' };
  let lastResult = null;
  let liveEls = null;
  let ticker = null;

  const wrap = document.createElement('div');
  wrap.className = 'trip-wrap';

  const tracker = createTripTracker({
    uid, storage, geolocation: d.geolocation, now: d.now, newTripId: d.newTripId,
    onUpdate: (snap) => {
      if (!container.isConnected) return;
      if (snap.status === 'recording') updateLive(snap);
      else if (wrap.querySelector('.trip-rec-card') || snap.error) render();
    },
    onFinish: () => { /* stop() 결과로 render() */ },
  });

  function stopTicker() { if (ticker) { clearInterval(ticker); ticker = null; } }
  function startTicker() {
    stopTicker();
    ticker = setInterval(() => {
      if (!container.isConnected || tracker.status !== 'recording') { stopTicker(); return; }
      updateLive(tracker.snapshot());
    }, 1000);
  }

  function updateLive(snap) {
    if (!liveEls) { render(); return; }
    liveEls.elapsed.textContent = fmtElapsed(snap.elapsedSec);
    liveEls.dist.textContent = `${fmtNum(snap.distanceMeters)} m`;
    liveEls.pts.textContent = `${fmtNum(snap.pointCount)}개`;
    liveEls.avg.textContent = snap.elapsedSec > 0 ? `${((snap.distanceMeters / 1000) / (snap.elapsedSec / 3600)).toFixed(1)} km/h` : '0.0 km/h';
  }

  function render() {
    if (!container.isConnected) return;
    liveEls = null;
    wrap.replaceChildren();
    const consent = readTripConsent(storage);
    const snap = tracker.snapshot();
    const trips = loadTrips(uid, storage);
    const recording = snap.status === 'recording';

    /* 1) 명시적 위치 동의 카드 — 동의 전에는 시작할 수 없습니다 */
    if (!consent.granted && !recording) {
      const card = document.createElement('div');
      card.className = 'trip-consent-card';
      const top = document.createElement('div');
      top.className = 'trip-consent-head';
      const title = document.createElement('strong');
      title.textContent = T('📍 위치 정보 사용 동의', '📍 Location consent');
      const badge = document.createElement('span');
      badge.className = 'trip-badge';
      badge.textContent = T('수동 시작·종료 · 상시 추적 없음', 'Manual · no background tracking');
      top.append(title, badge);
      card.append(top);

      const list = document.createElement('ul');
      list.className = 'trip-consent-list';
      const bullets = [
        T('통행 기록을 시작한 뒤 종료를 누를 때까지만 위치를 확인해요. 앱을 닫거나 기록을 멈추면 위치를 받지 않아요 — 백그라운드 상시 추적은 하지 않아요.',
          'Location is read only from Start until you press Stop. Closing the app or stopping ends it — no background tracking.'),
        T('원본 GPS 좌표는 이 기기 메모리에서만 잠시 쓰고, 거리(m)·속도 구간·SHA-256 궤적 해시로 요약한 뒤 바로 버려요. 좌표 자체는 저장하거나 밖으로 보내지 않아요.',
          'Raw GPS coordinates stay in device memory only, are summarized into distance, speed bands and a SHA-256 track hash, then discarded. Coordinates are never stored or sent.'),
        T('요약(거리·평균 속도·해시·추정 절감량)은 이 기기에만 저장되고, 내 탄소 인증서 v2의 통행 요약에 참고용으로 들어가요.',
          'Only the summary is stored on this device and appears as the trip summary in your Carbon Certificate v2.'),
        T('절감량은 승용차 기준선(210 g CO₂e/km) 대비 참고 · dMRV 준비용 추정치이며 VVB 검증 전이에요.',
          'Savings are a reference dMRV-prep estimate vs. a 210 g CO₂e/km car baseline, before VVB verification.'),
      ];
      bullets.forEach(txt => { const li = document.createElement('li'); li.textContent = txt; list.append(li); });
      card.append(list);

      const grant = document.createElement('button');
      grant.type = 'button';
      grant.className = 'primary wide trip-consent-grant';
      grant.textContent = T('✅ 위치 정보 사용에 동의하고 시작하기', '✅ Agree and continue');
      grant.addEventListener('click', () => {
        const r = grantTripConsent(d.now instanceof Date ? d.now : (typeof d.now === 'number' ? new Date(d.now) : new Date()), storage);
        if (!r.persisted) { state.message = T('이 브라우저에서는 동의를 저장할 수 없어요(저장 공간이 막혀 있어요).', 'Could not save your consent in this browser.'); }
        else state.message = '';
        render();
      });
      card.append(grant);
      const deny = document.createElement('button');
      deny.type = 'button';
      deny.className = 'quiet wide trip-consent-deny';
      deny.textContent = T('동의하지 않음', 'Not now');
      deny.addEventListener('click', () => { state.message = T('위치 동의 없이는 통행을 기록할 수 없어요.', 'Trips cannot be recorded without location consent.'); render(); });
      card.append(deny);
      wrap.append(card);
      if (state.message) wrap.append(msgEl(state.message));
      wrap.append(footNotes());
      return;
    }

    /* 2) 동의 상태 띠 + 철회 */
    const strip = document.createElement('div');
    strip.className = 'trip-consent-strip';
    const sTxt = document.createElement('small');
    sTxt.textContent = T(`✅ 위치 동의됨 · ${consent.consentAt || '—'}`, `✅ Location consent · ${consent.consentAt || '—'}`);
    const revoke = document.createElement('button');
    revoke.type = 'button';
    revoke.className = 'quiet trip-revoke';
    revoke.textContent = T('동의 철회', 'Revoke');
    revoke.addEventListener('click', doRevoke);
    strip.append(sTxt, revoke);
    wrap.append(strip);

    /* 3) 기록 중이면 기록 카드, 아니면 수단 선택 + 시작 */
    if (recording) {
      const rec = document.createElement('div');
      rec.className = 'trip-rec-card';
      const head = document.createElement('div');
      head.className = 'trip-rec-head';
      const live = document.createElement('strong');
      live.className = 'trip-rec-live';
      live.textContent = T('● 기록 중', '● Recording');
      const mLabel = document.createElement('span');
      mLabel.className = 'trip-rec-mode';
      mLabel.textContent = lang === 'en' ? modeOf(snap.mode).labelEn : modeOf(snap.mode).label;
      head.append(live, mLabel);
      rec.append(head);

      const elapsed = document.createElement('div');
      elapsed.className = 'trip-elapsed';
      elapsed.textContent = fmtElapsed(snap.elapsedSec);
      rec.append(elapsed);

      const stats = document.createElement('div');
      stats.className = 'trip-live-stats';
      const cell = (label, value) => {
        const c = document.createElement('div'); c.className = 'trip-live-cell';
        const k = document.createElement('small'); k.textContent = label;
        const v = document.createElement('strong'); v.textContent = value;
        c.append(k, v); return { c, v };
      };
      const e1 = cell(T('이동 거리', 'Distance'), `${fmtNum(snap.distanceMeters)} m`);
      const e2 = cell(T('위치 포인트', 'Points'), `${fmtNum(snap.pointCount)}개`);
      const e3 = cell(T('평균 속도', 'Avg speed'), '0.0 km/h');
      stats.append(e1.c, e2.c, e3.c);
      rec.append(stats);
      liveEls = { elapsed, dist: e1.v, pts: e2.v, avg: e3.v };
      updateLive(snap);

      const stopBtn = document.createElement('button');
      stopBtn.type = 'button';
      stopBtn.className = 'primary wide trip-stop';
      stopBtn.disabled = state.busy;
      stopBtn.textContent = state.busy ? T('요약하는 중…', 'Summarizing…') : T('■ 통행 종료하고 요약하기', '■ Stop and summarize');
      stopBtn.addEventListener('click', doStop);
      rec.append(stopBtn);
      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'quiet wide trip-cancel';
      cancelBtn.textContent = T('기록 취소(저장 안 함)', 'Cancel (not saved)');
      cancelBtn.addEventListener('click', () => { tracker.cancel(); state.message = ''; render(); });
      rec.append(cancelBtn);
      wrap.append(rec);
      if (snap.error) wrap.append(msgEl(snap.error.message));
      wrap.append(footNotes());
      return;
    }

    /* 4) 수단 선택 + 시작 */
    if (snap.error) wrap.append(msgEl(snap.error.message));
    if (state.message) wrap.append(msgEl(state.message));

    const pick = document.createElement('div');
    pick.className = 'trip-pick-card';
    const pickHead = document.createElement('div');
    pickHead.className = 'trip-pick-head';
    const pt = document.createElement('strong'); pt.textContent = T('어떤 통행인가요?', 'What kind of trip?');
    const ps = document.createElement('small'); ps.textContent = T('수단을 고르고 시작을 누르면 위치를 받기 시작해요', 'Pick a mode and press start to begin reading location');
    pickHead.append(pt, ps);
    pick.append(pickHead);
    const modes = document.createElement('div');
    modes.className = 'trip-modes';
    modes.setAttribute('role', 'radiogroup');
    TRIP_MODES.forEach(m => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pill trip-mode' + (state.mode === m.id ? ' on' : '');
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', state.mode === m.id ? 'true' : 'false');
      b.textContent = lang === 'en' ? m.labelEn : m.label;
      b.addEventListener('click', () => { state.mode = m.id; render(); });
      modes.append(b);
    });
    pick.append(modes);
    const startBtn = document.createElement('button');
    startBtn.type = 'button';
    startBtn.className = 'primary wide trip-start';
    startBtn.textContent = T(`▶ ${modeOf(state.mode).label} 통행 시작`, `▶ Start ${modeOf(state.mode).labelEn}`);
    startBtn.addEventListener('click', doStart);
    pick.append(startBtn);
    const rule = document.createElement('small');
    rule.className = 'trip-rule';
    rule.textContent = T('도보 15 km/h · 자전거 40 km/h · 대중교통 120 km/h 를 넘는 평균 속도는 의심 통행으로 표시돼요.',
      'Average speed above 15 (walk) · 40 (bike) · 120 km/h (transit) is flagged as suspicious.');
    pick.append(rule);
    wrap.append(pick);

    /* 5) 방금 종료한 통행 결과 */
    if (lastResult && lastResult.ok && lastResult.trip) {
      wrap.append(resultCard(lastResult));
    }

    /* 6) 최근 통행 요약 */
    const recent = document.createElement('div');
    recent.className = 'trip-recent';
    const rh = document.createElement('div');
    rh.className = 'trip-recent-head';
    const rt = document.createElement('strong'); rt.textContent = T('최근 통행 요약', 'Recent trips');
    const rs = document.createElement('small'); rs.textContent = T(`이 기기에만 저장 · 원본 좌표 미저장`, 'Saved on this device only · no raw coordinates');
    rh.append(rt, rs);
    recent.append(rh);
    if (!trips.length) {
      const empty = document.createElement('p');
      empty.className = 'trip-empty';
      empty.textContent = T('아직 기록한 통행이 없어요. 위에서 수단을 고르고 시작해 보세요.', 'No trips yet. Pick a mode above and start.');
      recent.append(empty);
    } else {
      const ul = document.createElement('div');
      ul.className = 'trip-list';
      trips.slice(0, 8).forEach(t => ul.append(tripRow(t)));
      recent.append(ul);
    }
    wrap.append(recent);
    wrap.append(footNotes());
  }

  function msgEl(text) {
    const p = document.createElement('p');
    p.className = 'trip-msg';
    p.textContent = text;
    return p;
  }

  function resultCard(res) {
    const t = res.trip;
    const card = document.createElement('div');
    card.className = 'trip-result' + (t.flagged ? ' flagged' : '');
    const head = document.createElement('div');
    head.className = 'trip-result-head';
    const strong = document.createElement('strong');
    strong.textContent = res.saved ? T('✅ 통행을 저장했어요', '✅ Trip saved') : T('⚠️ 통행을 저장하지 못했어요', '⚠️ Trip not saved');
    const badge = document.createElement('span');
    badge.className = 'trip-flag' + (t.flagged ? ' on' : '');
    badge.textContent = t.flagged ? T('의심 통행', 'Flagged') : T('정상', 'OK');
    head.append(strong, badge);
    card.append(head);
    card.append(resultRow(T('수단', 'Mode'), lang === 'en' ? modeOf(t.mode).labelEn : modeOf(t.mode).label));
    card.append(resultRow(T('거리', 'Distance'), `${fmtKm((Number(t.distanceMeters) || 0) / 1000)} km (${fmtNum(t.distanceMeters)} m)`));
    card.append(resultRow(T('평균 속도', 'Avg speed'), `${(Number(t.avgSpeedKmh) || 0).toFixed(1)} km/h`));
    card.append(resultRow(T('절감 추정', 'Est. saved'), `${fmtKg(t.savedKgCo2e)} kg CO₂e · ${TRIP_DISCLAIMER}`));
    card.append(resultRow('SHA-256', `${String(t.trackHash || '').slice(0, 16)}…`, true));
    if (t.flagged) { const p = document.createElement('p'); p.className = 'trip-flag-reason'; p.textContent = `⚠️ ${t.reason}`; card.append(p); }
    if (!res.saved && res.saveMessage) { const p = document.createElement('p'); p.className = 'trip-flag-reason'; p.textContent = res.saveMessage; card.append(p); }
    return card;
  }
  function resultRow(label, value, mono) {
    const row = document.createElement('div'); row.className = 'trip-result-row';
    const k = document.createElement('small'); k.textContent = label;
    const v = document.createElement('strong'); if (mono) v.className = 'cert-mono'; v.textContent = value;
    row.append(k, v); return row;
  }

  function tripRow(t) {
    const m = modeOf(t.mode);
    const row = document.createElement('div');
    row.className = 'trip-item' + (t.flagged ? ' flagged' : '');
    const emoji = document.createElement('span'); emoji.className = 'trip-item-ic'; emoji.textContent = m.emoji;
    const body = document.createElement('div'); body.className = 'trip-item-body';
    const l1 = document.createElement('strong');
    l1.textContent = `${dateTimeLabel(t.startAt)} · ${lang === 'en' ? m.labelEn : m.label} · ${fmtKm((Number(t.distanceMeters) || 0) / 1000)} km`;
    const l2 = document.createElement('small');
    l2.textContent = `${(Number(t.avgSpeedKmh) || 0).toFixed(1)} km/h · 절감 추정 ${fmtKg(t.savedKgCo2e)} kg CO₂e · SHA ${String(t.trackHash || '').slice(0, 10)}…`;
    body.append(l1, l2);
    const flag = document.createElement('span');
    flag.className = 'trip-flag' + (t.flagged ? ' on' : '');
    flag.textContent = t.flagged ? T('의심', 'Flag') : T('정상', 'OK');
    if (t.flagged && t.reason) flag.title = t.reason;
    row.append(emoji, body, flag);
    return row;
  }

  function footNotes() {
    const box = document.createElement('div');
    box.className = 'trip-footnotes';
    const p1 = document.createElement('p');
    p1.className = 'note trip-note';
    p1.textContent = T('원본 GPS 좌표는 저장하지 않아요 — 거리(m)·속도 구간·SHA-256 궤적 해시만 남고, 요약은 이 기기에만 저장돼요. 새 서버 API 없이 기존 탄소 인증서(v2)에 참고로 들어가요.',
      'Raw GPS coordinates are not stored — only distance, speed bands and a SHA-256 track hash remain on this device and feed Carbon Certificate v2 as a reference.');
    const p2 = document.createElement('p');
    p2.className = 'note trip-note';
    p2.textContent = T(`절감량은 승용차 210 g CO₂e/km 기준선 대비 ${TRIP_DISCLAIMER} · 기준 계수 ${TRIP_FACTOR_VERSION}`,
      `Savings vs. a 210 g CO₂e/km car baseline — ${TRIP_DISCLAIMER} · factor ${TRIP_FACTOR_VERSION}`);
    box.append(p1, p2);
    return box;
  }

  function doStart() {
    state.message = '';
    lastResult = null;
    const r = tracker.start(state.mode);
    if (!r.ok) { state.message = r.message || ''; render(); return; }
    render();
    startTicker();
  }

  async function doStop() {
    if (state.busy) return;
    state.busy = true;
    render();
    const res = await tracker.stop();
    state.busy = false;
    stopTicker();
    lastResult = res && res.ok ? res : null;
    if (res && res.ok) {
      if (res.saved && typeof d.notify === 'function') {
        d.notify(T(`통행을 기록했어요: ${fmtKm((Number(res.trip.distanceMeters) || 0) / 1000)} km · 절감 추정 ${fmtKg(res.trip.savedKgCo2e)} kg CO₂e (${TRIP_DISCLAIMER})`,
          `Trip logged: ${fmtKm((Number(res.trip.distanceMeters) || 0) / 1000)} km · est. saved ${fmtKg(res.trip.savedKgCo2e)} kg CO₂e`));
      } else if (!res.saved && res.saveMessage) {
        state.message = res.saveMessage;
        if (typeof d.notify === 'function') d.notify(res.saveMessage);
      }
    } else if (res) {
      state.message = res.message || '';
    }
    render();
  }

  function doRevoke() {
    if (tracker.status === 'recording') tracker.cancel();
    stopTicker();
    revokeTripConsent(d.now instanceof Date ? d.now : (typeof d.now === 'number' ? new Date(d.now) : new Date()), storage);
    lastResult = null; state.message = '';
    render();
  }

  container.append(wrap);
  render();
  return { wrap, render, tracker, get lastResult() { return lastResult; }, get mode() { return state.mode; } };
}
