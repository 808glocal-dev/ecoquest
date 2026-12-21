import {WorldEngine,WORLDS,landscapeHeight,terrainChunkKey} from '../game/engine.js';
import {MISSIONS} from '../game/missions.js';
import {FAERIES,MISSION_FAERIE,HABITATS,FAERIE_MISSIONS,faerieForMission,recordCatch,mergeRecords,dexSummary,starSummary,cleanAction,kstDate} from '../game/faeries.js';
import assert from 'node:assert/strict';
assert.equal(WORLDS.length,7);
assert.equal(MISSIONS.length,40);
assert.equal(new Set(MISSIONS.map(m=>m.id)).size,40);
assert.equal(new Set(WORLDS.map(w=>w.id)).size,7);
for(const w of WORLDS){
  for(const [x,z] of [[0,0],[-30,65],[800,800],[-1950,120],[48-1e-6,-60]]){
   const h=landscapeHeight(x,z,w.id);assert(Number.isFinite(h));
   assert(Math.abs(h-landscapeHeight(x+.0001,z,w.id))<.02,'height continuity');
  }
  const o=Object.create(WorldEngine.prototype);
  Object.assign(o,{cb:{},gl:null,objects:[],chunks:new Map(),chunkCenter:'',stations:[],planets:[],inputs:new Set(),mode:'orbit',selected:0,heal:5});
  o.land(WORLDS.indexOf(w));
  assert.equal(o.mode,'land');
  assert.equal(o.chunks.size,25);
  assert.equal(o.stations.filter(s=>s.kind==='mission').length,MISSIONS.filter(m=>m.planet===w.id).length);
  assert.equal(new Set(o.stations.filter(s=>s.missionId).map(s=>s.missionId)).size,MISSIONS.filter(m=>m.planet===w.id).length);
  // 미션 장소마다 요정이 붙어 있는지(몸통·날개2·반짝임 = 4개)
  const faerieParts=o.objects.filter(x=>x.faerie);
  assert.equal(faerieParts.length,MISSIONS.filter(m=>m.planet===w.id).length*4,'faerie parts '+w.id);
  for(const s of o.stations.filter(s=>s.missionId))assert(faerieParts.some(p=>p.faerieMission===s.missionId),'faerie at station '+s.missionId);
  assert(o.objects.some(x=>x.shape==='terrain'));
  const old=new Set(o.chunks.keys());o.avatar.x=163;o.avatar.z=-111;o.streamChunks();
  assert.equal(o.chunks.size,25);assert(![...old].every(k=>o.chunks.has(k)));
  assert(Math.abs(o.ground(163,-111)-landscapeHeight(163,-111,w.id))<1e-9);
  /* 오브젝트 수 상한(2026-12-12 쓰레기 밀도 상향 후 실측 최대 820 — 가장 풍성한 별 food).
     휴대폰 한 화면에서 감당하는 선을 850으로 두고, 넘으면 쓰레기 밀도나 그리기 방식을 줄입니다. */
  assert(o.objects.length<=850,'object count bounded '+w.id);
  o.move(1,0);assert(o.avatar.x>163);
  o.avatar.x=1800;o.avatar.z=1800;o.streamChunks();assert.equal(o.chunks.size,25);
  const key=terrainChunkKey(o.avatar.x,o.avatar.z);assert(o.chunks.has(key));
  console.log(w.name,'mission stations',o.stations.filter(s=>s.missionId).length,'objects at 1km',o.objects.length);
}

/* ── 요정 16종 카탈로그 ── */
assert.equal(FAERIES.length,16);
assert.equal(new Set(FAERIES.map(f=>f.id)).size,16);
assert.equal(Object.keys(MISSION_FAERIE).length,40);
for(const f of FAERIES){
  assert(f.name&&f.symbol&&f.line,'요정 정보'+f.id);
  assert(f.rarity>=1&&f.rarity<=3,'희귀도 1~3 '+f.id);
  assert(HABITATS[f.id].length>=1,'사는 행성 '+f.id);
  assert(FAERIE_MISSIONS[f.id].length>=1,'맡은 장소 '+f.id);
  assert(HABITATS[f.id].every(p=>WORLDS.some(w=>w.id===p)),'행성 이름 '+f.id);
}
for(const m of MISSIONS){
  const f=faerieForMission(m.id);
  assert(f,'요정 없는 미션 '+m.id);
  assert(FAERIES.includes(f),'알 수 없는 요정 '+m.id);
}
assert.deepEqual([...new Set(Object.values(MISSION_FAERIE))].sort(),FAERIES.map(f=>f.id).sort(),'16종 모두 쓰임');
console.log('요정 16종 / 미션 40곳 연결 확인');

/* ── 도감·별지도 기록 ── */
assert.equal(cleanAction('  텀블러를\n챙겼어요  '),'텀블러를 챙겼어요');
assert.equal(cleanAction(''),null);
assert.equal(cleanAction(undefined),null);
assert.equal(cleanAction('ㄱ'.repeat(80)).length,40);
assert(/^\d{4}-\d{2}-\d{2}$/.test(kstDate()),'KST 날짜 형식');

const bag={};
const a=recordCatch(bag,{missionId:'m1',date:'2026-12-10',action:'텀블러를 챙겼어요',co2:0.332,thumb:'t'.repeat(80)});
assert.equal(a.faerie.id,'tumbler');assert.equal(a.isNew,true);assert.equal(a.count,1);
assert.equal(bag.dex.tumbler.first,'2026-12-10');
assert.equal(bag.stars.m1.co2,0.332);
/* 다른 장소에서 같은 요정을 다시 만나면 '만난 횟수'만 쌓인다 */
const b=recordCatch(bag,{missionId:'m13',date:'2026-12-11',action:'용기를 냈어요',co2:0.25});
assert.equal(b.faerie.id,'tumbler');assert.equal(b.isNew,false);assert.equal(b.count,2);
assert.equal(bag.dex.tumbler.first,'2026-12-10','처음 만난 날은 유지');
assert.equal(bag.dex.tumbler.lastThumb.length>64,true);
assert.equal(bag.stars.m13.action,'용기를 냈어요');
/* AI 판독이 비면 '판독하기 어려워요' 상태(null)로 남고 CO₂는 기본값 */
const c=recordCatch(bag,{missionId:'m4',date:'2026-12-12',action:null,co2:0.13});
assert.equal(c.star.action,null);
assert.equal(c.star.co2,0.13);
/* 판독 문구가 없으면 0으로 덮어쓰지 않고 이전 값 유지 */
const d=recordCatch(bag,{missionId:'m1',date:'2026-12-13',action:null});
assert.equal(d.star.co2,0.332);
assert.equal(d.star.count,2);
assert.equal(dexSummary(bag).met,2);
assert.equal(starSummary(bag).lit,3);
assert.equal(starSummary(bag).total,40);

/* 기기 변경: 서버 인증 기록에서 다시 채우기(중복으로 더하지 않음) */
const fresh={};
mergeRecords(fresh,[{missionId:'m1',date:'2026-12-01',co2:0.332},{missionId:'m30',date:'2026-12-03',co2:0.25}]);
assert.equal(fresh.dex.tumbler.count,2);
assert.equal(fresh.dex.tumbler.first,'2026-12-01');
assert.equal(fresh.stars.m1.co2,0.332);
assert.equal(fresh.stars.m1.action,null,'서버 기록에는 판독 문구가 없음');
mergeRecords(bag,[{missionId:'m1',date:'2026-12-01',co2:0.332},{missionId:'m13',date:'2026-12-11',co2:0.25}]);
assert.equal(bag.dex.tumbler.count,3,'로컬 3회·서버 2건 → 3회(합산 아님)');
assert.equal(bag.dex.tumbler.first,'2026-12-01','더 이른 날짜 유지');
assert.equal(bag.stars.m13.action,'용기를 냈어요','로컬 판독 문구 보존');
console.log('PASS: seven worlds, 40 missions, deterministic height, chunks, travel, station mappings, 16 faeries, dex & star map');

/* ── 여행자 색·이름표(2026-12-11) ── */
{
  const eng=Object.create(WorldEngine.prototype);
  Object.assign(eng,{cb:{},gl:null,objects:[],chunks:new Map(),chunkCenter:'',stations:[],planets:[],inputs:new Set(),mode:'orbit',selected:0,heal:5});
  eng.land(0);
  eng.setVisitors([{uid:'u2',name:'가을',color:0xf6c6d2,x:1,z:1},{uid:'u3',name:'봄',color:0xbcd6f2,x:2,z:2}]);
  assert.equal(eng.visitorAnchors.length,2);
  assert.equal(eng.visitorAnchors[0].uid,'u2');
  assert.equal(eng.visitorAnchors[0].name,'가을');
  assert(Number.isFinite(eng.visitorAnchors[0].y));
  const bodies=eng.objects.filter(o=>o.visitor);
  assert.equal(bodies.length,2*21,'여행자 한 명당 토끼 부품 21개');
  assert.equal(bodies[0].color,0xf6c6d2,'여행자 몸통은 그 사람의 색');
  assert.equal(bodies[21].color,0xbcd6f2,'두 번째 여행자는 다른 색');
  eng.setVisitors([]);
  assert.equal(eng.objects.filter(o=>o.visitor).length,0);
  assert.equal(eng.visitorAnchors.length,0);
  eng.setMyColor(0xcfe6b4);
  assert.equal(eng.rabbit[0].color,0xcfe6b4,'내 토끼도 내 색으로');
  assert.notEqual(eng.rabbit[0].color,0xf4eadf);
  assert.notEqual(eng.rabbit[4].color,eng.rabbit[0].color,'귀 안쪽은 그대로 분홍');
  console.log('여행자 색·이름표 확인');
}
