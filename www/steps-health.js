/* 뽀송별 건강 앱 자동 연동 브리지 (2027-01-01 · 1.2.0, feat/team-steps-120) — 웹 game/ 과 앱 www/ 에 같은 파일입니다.
   ─────────────────────────────────────────────────────────────────────────────
   · iOS Apple HealthKit / Android Health Connect 에서 '오늘 걸음 수'를 읽어 steps-reward.js 화면·서버 신고에 넘깁니다.
   · 이 파일은 플러그인 패키지를 직접 부르지 않습니다(번들러 없는 구조). 앱에 플러그인을 넣고 다시 빌드하면
     window.Capacitor.Plugins.Health 가 자동으로 잡히고, 없으면(웹·구버전 앱) 조용히 기존 웹/수동 입력으로 폴백합니다.
     권장 플러그인·네이티브 설정·스토어 선언은 work/pposong-120-team-steps/NATIVE-SETUP.md 참고
       · @capgo/capacitor-health v9  (Capacitor 9 대응 · JS 이름 Health)
       · capacitor-health 8.x       (mley · JS 이름 CapacitorHealth · 대체 후보)
   · 오늘 경계는 한국 시간(KST) 자정. 읽기만 합니다(쓰기 권한 없음).
   ───────────────────────────────────────────────────────────────────────────── */

export const HEALTH = Object.freeze({
  storageKey: 'pposong.health.v1',
  dataType: 'steps',
  read: Object.freeze(['steps']),
  write: Object.freeze([]),
  kstOffsetMs: 9 * 60 * 60 * 1000,
});

/* ── 순수 도우미 ─────────────────────────────────────────────────────────── */
/* KST 오늘 0시 ~ 지금의 ISO 구간 */
export function healthTodayRange(nowMs = Date.now()) {
  const now = Number.isFinite(Number(nowMs)) ? Number(nowMs) : Date.now();
  const start = Math.floor((now + HEALTH.kstOffsetMs) / 86400000) * 86400000 - HEALTH.kstOffsetMs;
  return { startDate: new Date(start).toISOString(), endDate: new Date(now).toISOString() };
}

/* 플러그인 응답에서 오늘 걸음 합계를 꺼냅니다.
   - @capgo/capacitor-health: queryAggregated → { samples: [{ value | values: { sum } }] } / readSamples → { samples }
   - capacitor-health(mley): queryAggregated → { aggregatedData: [{ value }] } / queryRecords → { records } */
export function sumStepsResult(result) {
  if (!result) return 0;
  let list = [];
  if (Array.isArray(result)) list = result;
  else if (Array.isArray(result.samples)) list = result.samples;
  else if (Array.isArray(result.aggregatedData)) list = result.aggregatedData;
  else if (Array.isArray(result.records)) list = result.records;
  let sum = 0;
  for (const s of list) {
    if (!s || typeof s !== 'object') continue;
    let v = Number(s.value);
    if (!Number.isFinite(v) && s.values && typeof s.values === 'object') v = Number(s.values.sum);
    if (Number.isFinite(v) && v > 0) sum += v;
  }
  return Math.max(0, Math.round(sum));
}

/* 네이티브 앱이고 건강 플러그인이 실려 있을 때만 어댑터를 돌려줍니다. cap 은 테스트에서 끼워 넣는 자리입니다. */
export function resolveHealthPlugin(cap) {
  let c = cap;
  if (c === undefined) { try { c = (typeof window !== 'undefined' && window.Capacitor) || null; } catch (e) { c = null; } }
  if (!c) return null;
  let native = false;
  try { native = typeof c.isNativePlatform === 'function' ? !!c.isNativePlatform() : (c.platform === 'ios' || c.platform === 'android'); } catch (e) { native = false; }
  if (!native) return null;
  const P = c.Plugins || {};
  const capgo = P.Health;
  if (capgo && (typeof capgo.queryAggregated === 'function' || typeof capgo.readSamples === 'function')) return { kind: 'capgo', name: 'Health', plugin: capgo };
  const mley = P.CapacitorHealth;
  if (mley && (typeof mley.queryAggregated === 'function' || typeof mley.queryRecords === 'function')) return { kind: 'mley', name: 'CapacitorHealth', plugin: mley };
  try {
    if (typeof c.isPluginAvailable === 'function' && typeof c.registerPlugin === 'function' && c.isPluginAvailable('Health')) {
      return { kind: 'capgo', name: 'Health', plugin: c.registerPlugin('Health') };
    }
  } catch (e) { /* 아래 null */ }
  return null;
}

export function healthPlatform(cap) {
  let c = cap;
  if (c === undefined) { try { c = (typeof window !== 'undefined' && window.Capacitor) || null; } catch (e) { c = null; } }
  if (!c) return 'web';
  try {
    if (typeof c.getPlatform === 'function') return String(c.getPlatform() || 'web');
    return String(c.platform || 'web');
  } catch (e) { return 'web'; }
}

/* 이 기기에서 건강 연동이 어떤 상태인지: web(플러그인 없음) · native without plugin(구버전 앱) · ready · connected */
export function healthBridgeInfo(cap) {
  const platform = healthPlatform(cap);
  const native = platform === 'ios' || platform === 'android';
  const adapter = resolveHealthPlugin(cap);
  return { platform, native, plugin: !!adapter, kind: adapter ? adapter.kind : '', connected: native && !!adapter && healthConnected() };
}
export function healthConnected() {
  try {
    const v = JSON.parse(localStorage.getItem(HEALTH.storageKey) || '{}');
    return !!(v && v.connected);
  } catch (e) { return false; }
}
export function setHealthConnected(on) {
  try {
    const v = JSON.parse(localStorage.getItem(HEALTH.storageKey) || '{}') || {};
    v.connected = !!on;
    v.updatedAt = Date.now();
    if (!on) delete v.lastSteps;
    localStorage.setItem(HEALTH.storageKey, JSON.stringify(v));
  } catch (e) { /* 저장 못 해도 화면은 계속 */ }
}
export function rememberHealthSteps(steps) {
  try {
    const v = JSON.parse(localStorage.getItem(HEALTH.storageKey) || '{}') || {};
    v.lastSteps = Math.max(0, Math.floor(Number(steps) || 0));
    v.lastAt = Date.now();
    localStorage.setItem(HEALTH.storageKey, JSON.stringify(v));
  } catch (e) { /* 무시 */ }
}
export function lastHealthSteps() {
  try { const v = JSON.parse(localStorage.getItem(HEALTH.storageKey) || '{}'); return Math.max(0, Math.floor(Number(v && v.lastSteps) || 0)); } catch (e) { return 0; }
}

/* 권한 요청 → 오늘 걸음 읽기 */
export async function requestHealthPermission({ cap } = {}) {
  const adapter = resolveHealthPlugin(cap);
  if (!adapter) return { ok: false, reason: 'no_plugin' };
  const p = adapter.plugin;
  try {
    if (adapter.kind === 'capgo') {
      if (typeof p.isAvailable === 'function') {
        const av = await p.isAvailable();
        if (av && av.available === false) return { ok: false, reason: String((av && av.reason) || 'unavailable') };
      }
      const st = await p.requestAuthorization({ read: [...HEALTH.read], write: [...HEALTH.write] });
      const list = st && Array.isArray(st.readAuthorized) ? st.readAuthorized : [];
      const ok = list.includes('steps');
      return { ok, reason: ok ? '' : 'denied', status: st };
    }
    /* mley: capacitor-health — 권한 이름은 READ_STEPS */
    await p.requestHealthPermissions({ permissions: ['READ_STEPS'] });
    if (typeof p.checkHealthPermissions === 'function') {
      const chk = await p.checkHealthPermissions({ permissions: ['READ_STEPS'] });
      const arr = chk && (chk.permissions || chk.healthPermissions);
      if (Array.isArray(arr)) {
        const row = arr.find(x => x && String(x.name || x.permission || '').toUpperCase().includes('STEPS'));
        if (row) return { ok: !!row.granted, reason: row.granted ? '' : 'denied', status: chk };
      }
    }
    return { ok: true, reason: '', status: null };
  } catch (e) {
    return { ok: false, reason: 'request_failed', message: e && e.message };
  }
}

/* 오늘 걸음 수 읽기(권한이 이미 있으면 팝업 없이 읽습니다) */
export async function healthTodaySteps({ nowMs = Date.now(), cap } = {}) {
  const adapter = resolveHealthPlugin(cap);
  if (!adapter) return { ok: false, reason: 'no_plugin', steps: 0 };
  const p = adapter.plugin;
  const { startDate, endDate } = healthTodayRange(nowMs);
  try {
    if (typeof p.queryAggregated === 'function') {
      /* Health Connect 는 bucket 'day' 만, HealthKit 은 hour/day 모두 — 오늘 0시~지금 구간이라 day 한 칸으로 충분 */
      const r = await p.queryAggregated({ dataType: HEALTH.dataType, startDate, endDate, bucket: 'day', aggregation: 'sum' });
      return { ok: true, steps: sumStepsResult(r), source: adapter.kind };
    }
    if (adapter.kind === 'mley' && typeof p.queryRecords === 'function') {
      const r = await p.queryRecords({ dataType: 'steps', startDate, endDate });
      return { ok: true, steps: sumStepsResult(r), source: adapter.kind };
    }
    if (typeof p.readSamples === 'function') {
      const r = await p.readSamples({ dataType: HEALTH.dataType, startDate, endDate, limit: 1000 });
      return { ok: true, steps: sumStepsResult(r), source: adapter.kind };
    }
  } catch (e) {
    return { ok: false, reason: 'query_failed', message: e && e.message, steps: 0 };
  }
  return { ok: false, reason: 'unsupported', steps: 0 };
}

/* 웹·구버전 앱에서 보여 줄 한 줄 안내(화면 공용) */
export function healthStatusText(info, { lastSteps = 0 } = {}) {
  if (!info || !info.native) return '지금은 웹이에요. 앱(아이폰·안드로이드)에서는 애플 건강·Health Connect의 오늘 걸음을 자동으로 불러와요.';
  if (!info.plugin) return '이 앱 버전에서는 건강 앱 연동을 아직 준비 중이에요. 아래에 오늘 걸음 수를 직접 넣어 주세요.';
  if (!info.connected) return '애플 건강·Health Connect 와 연결하면 오늘 걸음을 자동으로 불러와요.';
  return lastSteps > 0 ? `연결됨 · 오늘 ${Number(lastSteps).toLocaleString('ko-KR')}걸음 불러옴` : '연결됨 · 오늘 걸음을 불러오고 있어요';
}
