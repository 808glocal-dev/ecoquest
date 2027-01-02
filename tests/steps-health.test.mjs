/* 뽀송별 건강 앱 자동 연동 브리지(game/steps-health.js) 점검 (2027-01-01 · 1.2.0)
   - KST 오늘 구간(0시~지금) 계산
   - 플러그인 응답 모양(샘플 배열 · aggregatedData · values.sum) 합산
   - 웹(플러그인 없음)·구버전 앱·플러그인 있는 앱을 구별하고, 없으면 웹/수동 폴백 안내를 돌려준다
   - @capgo/capacitor-health(v9) · capacitor-health(mley) 두 어댑터의 권한·조회 호출 모양 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  HEALTH, healthTodayRange, sumStepsResult, resolveHealthPlugin, healthPlatform, healthBridgeInfo,
  requestHealthPermission, healthTodaySteps, healthStatusText,
} from '../game/steps-health.js';

test('KST 오늘 구간: 한국 시간 자정~지금을 ISO 로 준다', () => {
  /* 2027-01-01 14:00 UTC = KST 2027-01-01 23:00 → 시작은 KST 1/1 00:00 = 2026-12-31 15:00 UTC */
  const a = healthTodayRange(Date.parse('2027-01-01T14:00:00Z'));
  assert.equal(a.startDate, '2026-12-31T15:00:00.000Z');
  assert.equal(a.endDate, '2027-01-01T14:00:00.000Z');
  /* 2027-01-01 15:00 UTC = KST 2027-01-02 00:00 → 시작이 그 순간 */
  const b = healthTodayRange(Date.parse('2027-01-01T15:00:00Z'));
  assert.equal(b.startDate, '2027-01-01T15:00:00.000Z');
  /* KST 00:30 은 아직 오늘 0시에서 30분 */
  const c = healthTodayRange(Date.parse('2027-01-01T15:30:00Z'));
  assert.equal(c.startDate, '2027-01-01T15:00:00.000Z');
});

test('플러그인 응답 합산: samples · aggregatedData · values.sum · records', () => {
  assert.equal(sumStepsResult({ samples: [{ value: 1200, unit: 'count' }, { value: 800.4 }] }), 2000);
  assert.equal(sumStepsResult({ samples: [{ values: { sum: 4321 } }] }), 4321);
  assert.equal(sumStepsResult({ aggregatedData: [{ value: 6000 }] }), 6000);
  assert.equal(sumStepsResult({ records: [{ value: 100 }, { value: 250 }] }), 350);
  assert.equal(sumStepsResult([{ value: 5 }]), 5);
  assert.equal(sumStepsResult(null), 0);
  assert.equal(sumStepsResult({ samples: [] }), 0);
  assert.equal(sumStepsResult({ samples: [{ value: -50 }, { value: 'NaN' }, { value: 0 }] }), 0);
});

test('플러그인 찾기: 웹·구버전 앱은 없음, 네이티브에 실리면 잡힌다', () => {
  assert.equal(resolveHealthPlugin(null), null);
  assert.equal(resolveHealthPlugin({ isNativePlatform: () => false, Plugins: { Health: { queryAggregated: () => {} } } }), null);
  assert.equal(resolveHealthPlugin({ isNativePlatform: () => true, Plugins: {} }), null, '구버전 앱: 플러그인 없음');
  const capgo = resolveHealthPlugin({ isNativePlatform: () => true, Plugins: { Health: { queryAggregated: async () => ({ samples: [] }) } } });
  assert.equal(capgo.kind, 'capgo');
  const mley = resolveHealthPlugin({ platform: 'android', Plugins: { CapacitorHealth: { queryAggregated: async () => ({ aggregatedData: [] }) } } });
  assert.equal(mley.kind, 'mley');
  const viaRegister = resolveHealthPlugin({
    isNativePlatform: () => true, Plugins: {},
    isPluginAvailable: (n) => n === 'Health',
    registerPlugin: () => ({ queryAggregated: async () => ({ samples: [] }) }),
  });
  assert.equal(viaRegister.kind, 'capgo');
});

test('웹에서는 안내 문구만, 네이티브 플러그인이 있으면 권한·조회를 부른다(capgo)', async () => {
  const web = { isNativePlatform: () => false, getPlatform: () => 'web', Plugins: {} };
  assert.equal(healthPlatform(web), 'web');
  assert.equal(resolveHealthPlugin(web), null);
  const webInfo = healthBridgeInfo(web);
  assert.deepEqual([webInfo.platform, webInfo.native, webInfo.plugin, webInfo.connected], ['web', false, false, false]);
  assert.match(healthStatusText(webInfo), /웹/);
  assert.equal((await healthTodaySteps({ cap: web })).ok, false);
  assert.equal((await requestHealthPermission({ cap: web })).reason, 'no_plugin');

  let authCalled = null, queryCalled = null;
  const plugin = {
    queryAggregated: async (opts) => { queryCalled = opts; return { samples: [{ value: 7345 }] }; },
    requestAuthorization: async (opts) => { authCalled = opts; return { readAuthorized: ['steps'], readDenied: [], writeAuthorized: [], writeDenied: [] }; },
    isAvailable: async () => ({ available: true, platform: 'android' }),
  };
  const cap = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: { Health: plugin } };
  const perm = await requestHealthPermission({ cap });
  assert.equal(perm.ok, true);
  assert.deepEqual(authCalled, { read: ['steps'], write: [] }, '읽기 권한만 요청(쓰기 없음)');
  const res = await healthTodaySteps({ cap, nowMs: Date.parse('2027-01-01T14:00:00Z') });
  assert.deepEqual(res, { ok: true, steps: 7345, source: 'capgo' });
  assert.deepEqual(queryCalled, {
    dataType: 'steps', startDate: '2026-12-31T15:00:00.000Z', endDate: '2027-01-01T14:00:00.000Z',
    bucket: 'day', aggregation: 'sum',
  });
});

test('권한 거부·기기 미지원은 ok:false 로 알려 준다', async () => {
  const denied = { isNativePlatform: () => true, Plugins: { Health: { requestAuthorization: async () => ({ readAuthorized: [], readDenied: ['steps'] }), queryAggregated: async () => ({ samples: [] }) } } };
  const r1 = await requestHealthPermission({ cap: denied });
  assert.equal(r1.ok, false);
  assert.equal(r1.reason, 'denied');
  const unavailable = { isNativePlatform: () => true, Plugins: { Health: { isAvailable: async () => ({ available: false, reason: 'not installed' }), requestAuthorization: async () => ({ readAuthorized: ['steps'] }), queryAggregated: async () => ({ samples: [] }) } } };
  const r2 = await requestHealthPermission({ cap: unavailable });
  assert.equal(r2.ok, false);
  assert.equal(r2.reason, 'not installed');
});

test('대체 후보(mley capacitor-health): 권한 이름 READ_STEPS · aggregatedData 합산', async () => {
  let asked = null;
  const plugin = {
    requestHealthPermissions: async (opts) => { asked = opts; return { permissions: [{ name: 'READ_STEPS', granted: true }] }; },
    checkHealthPermissions: async () => ({ permissions: [{ name: 'READ_STEPS', granted: true }] }),
    queryAggregated: async () => ({ aggregatedData: [{ value: 9120 }] }),
  };
  const cap = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: { CapacitorHealth: plugin } };
  const perm = await requestHealthPermission({ cap });
  assert.equal(perm.ok, true);
  assert.deepEqual(asked, { permissions: ['READ_STEPS'] });
  const res = await healthTodaySteps({ cap });
  assert.equal(res.ok, true);
  assert.equal(res.steps, 9120);
  assert.equal(res.source, 'mley');
});

test('조회가 실패하면 조용히 실패를 돌려주고(수동 입력으로 폴백) 던지지 않는다', async () => {
  const cap = { isNativePlatform: () => true, Plugins: { Health: { queryAggregated: async () => { throw Error('boom'); } } } };
  const res = await healthTodaySteps({ cap });
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'query_failed');
  assert.equal(res.steps, 0);
});

test('화면 문구: 웹·연결 전·연결됨', () => {
  assert.match(healthStatusText({ native: false }), /웹/);
  assert.match(healthStatusText({ native: true, plugin: false }), /준비 중/);
  assert.match(healthStatusText({ native: true, plugin: true, connected: false }), /연결하면/);
  assert.match(healthStatusText({ native: true, plugin: true, connected: true }, { lastSteps: 1234 }), /1,234걸음/);
  assert.equal(HEALTH.dataType, 'steps');
  assert.deepEqual([...HEALTH.read], ['steps']);
  assert.deepEqual([...HEALTH.write], [], '건강 앱에 쓰지 않는다');
});

test('배선: steps-reward 화면·main 자동 반영·i18n 문구가 들어 있다', () => {
  const steps = fs.readFileSync(new URL('../game/steps-reward.js', import.meta.url), 'utf8');
  const main = fs.readFileSync(new URL('../game/main.js', import.meta.url), 'utf8');
  const team = fs.readFileSync(new URL('../game/team-steps.js', import.meta.url), 'utf8');
  assert(steps.includes("from './steps-health.js?v=1'"), 'steps-reward 가 steps-health 브리지를 불러야 합니다');
  assert(steps.includes("from './team-steps.js?v=3'"), 'steps-reward 가 team-steps 를 불러야 합니다');
  assert(steps.includes('⌚ 건강 앱 자동 연동') && steps.includes('건강 앱 연동하기'), '걸음 화면에 건강 앱 연동 상태·버튼');
  assert(steps.includes('export function initHealthAutoSync'), '앱 진입·복귀 자동 반영');
  assert(main.includes('initHealthAutoSync(rewardDeps)'), 'main.js 가 앱 시작 때 자동 반영을 켭니다');
  assert(team.includes('🪙') === false);
  assert(team.includes('team_claim') && team.includes('team_clap') && team.includes('team_join') && team.includes('team_leave') && team.includes('team_create') && team.includes('team_rename'), '팀 API action 배선');
  assert(team.includes("'?team='"), '초대 링크 ?team=');
  const html = fs.readFileSync(new URL('../game/index.html', import.meta.url), 'utf8');
  assert(html.includes('main.js?v=93') && html.includes('style.css?v=49'), '버전 쿼리 갱신');
});
