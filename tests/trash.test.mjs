/* 별에서 쓰레기 줍기(2026-12-12) — 순수 로직 + 엔진 연결 점검
   네트워크·Firebase·브라우저 없이 node --test 로 돕니다. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
 TRASH_TYPES,TRASH_TARGET,TRASH_CHUNK,TRASH_STORE_KEY,TRASH_SPAWN,
 trashForChunk,trashType,trashLabel,withEul,
 emptyHunt,pickFromHunt,nextHunt,huntStore,loadStore,saveStore,huntOf,withHunt,
 trashRewardHooks,fireTrashHook,
} from '../game/trash.js';
import {WorldEngine,WORLDS,landscapeHeight} from '../game/engine.js';

const SHAPES=new Set(['sphere','box','cone','cylinder','cup']);

/* ── 종류 목록 ─────────────────────────────────────────────────────────── */
test('쓰레기 종류는 실제 생활 물건이고, 도형·색으로 서로 구분된다', () => {
 assert(TRASH_TYPES.length>=7,'종류가 7가지 이상');
 assert.equal(new Set(TRASH_TYPES.map(t=>t.id)).size,TRASH_TYPES.length,'id 중복 없음');
 const names=TRASH_TYPES.map(t=>t.name);
 for(const want of ['콜라 캔','종이컵','페트병','비닐봉투','신문·전단지','과자 봉지','유리병']){
  assert(names.includes(want),`${want} 종류가 있어야 합니다`);
 }
 for(const t of TRASH_TYPES){
  assert(/[가-힣]/.test(t.name),'이름은 한국어 '+t.id);
  assert(t.emoji,'이모지 '+t.id);
  assert(Array.isArray(t.parts)&&t.parts.length>=2,'도형 부품 2개 이상 '+t.id);
  let colors=new Set();
  for(const part of t.parts){
   assert.equal(part.length,8,'[도형,x,y,z,가로,세로,깊이,색] '+t.id);
   const [shape,dx,dy,dz,sx,sy,sz,color]=part;
   assert(SHAPES.has(shape),'그릴 수 있는 도형 '+t.id+' '+shape);
   for(const n of [dx,dy,dz,sx,sy,sz])assert(Number.isFinite(n),'숫자 '+t.id);
   assert(dy>=0,'땅 위에 놓임 '+t.id);
   assert(Number.isInteger(color)&&color>=0&&color<=0xffffff,'색 '+t.id);
   colors.add(color);
  }
  assert(colors.size>=2,'한 종류 안에서도 색이 둘 이상 '+t.id);
  /* 종류끼리 몸통 색이 겹치지 않아 화면에서 구분됩니다. */
 }
 const bodies=TRASH_TYPES.map(t=>t.parts[0][7]);
 assert.equal(new Set(bodies).size,bodies.length,'종류마다 몸통 색이 다름');
 /* 새 종류 추가가 '배열 한 줄'로 끝나도록 데이터만 있어야 합니다. */
 for(const t of TRASH_TYPES){
  assert.deepEqual(JSON.parse(JSON.stringify(t)),t,'데이터만으로 정의되어야 함 '+t.id);
 }
 assert.equal(trashType('cola_can').name,'콜라 캔');
 assert.equal(trashType('없는종류'),null);
 assert.equal(trashLabel('paper_cup'),'🥛 종이컵');
 /* 주웠다는 알림 문구가 받침에 맞게 읽힙니다. */
 assert.equal(withEul('콜라 캔'),'콜라 캔을');
 assert.equal(withEul('종이컵'),'종이컵을');
 assert.equal(withEul('페트병'),'페트병을');
 assert.equal(withEul('비닐봉투'),'비닐봉투를');
 assert.equal(withEul('신문·전단지'),'신문·전단지를');
 assert.equal(withEul('과자 봉지'),'과자 봉지를');
 assert.equal(withEul('유리병'),'유리병을');
 assert.equal(withEul(''),'');
});

/* ── 별에 놓이는 자리 ──────────────────────────────────────────────────── */
test('같은 별·구역·바퀴면 쓰레기 자리와 종류가 늘 같다', () => {
 const a=trashForChunk('forest',0,0,{near:true}),b=trashForChunk('forest',0,0,{near:true});
 assert.deepEqual(a,b,'같은 입력이면 같은 결과');
 assert.equal(a.length,TRASH_SPAWN.near,'가까운 구역은 두 개(2.1 축소: 1.6.0은 여섯)');
 assert.equal(TRASH_SPAWN.near,2,'2.1(2027-01-02) 가까운 구역 6 → 2개');
 assert.equal(TRASH_SPAWN.far,2,'2.1(2027-01-02) 먼 구역 3 → 2개');
 assert.equal(trashForChunk('forest',5,3,{near:false}).length,TRASH_SPAWN.far,'먼 구역은 두 개');
 for(const t of a){
  assert.equal(t.chunkKey,'0,0');
  assert(t.x>=0&&t.x<TRASH_CHUNK,'x는 구역 안');
  assert(t.z>=0&&t.z<TRASH_CHUNK,'z는 구역 안');
  assert(trashType(t.typeId),'알 수 있는 종류 '+t.typeId);
 }
 const far=trashForChunk('forest',-2,3,{near:true});
 for(const t of far){
  assert(t.x>=-2*TRASH_CHUNK&&t.x<-1*TRASH_CHUNK,'음수 구역 x');
  assert(t.z>=3*TRASH_CHUNK&&t.z<4*TRASH_CHUNK,'음수 구역 z');
 }
 assert.notEqual(far[0].key,a[0].key,'구역이 다르면 다른 열쇠');
 assert.equal(TRASH_CHUNK,48,'engine.js 지형 구역과 같은 크기');
 assert.equal(new Set([...a,...far].map(t=>t.key)).size,TRASH_SPAWN.near*2,'열쇠 중복 없음');
});

test('2.1 쓰레기 축소: 가운데 3×3 구역 18개 · 5×5 구역 50개(1.6.0은 54·102개) — 목표 10·20개와 균형', () => {
 let nearZone=0,total=0;const keys=new Set();
 for(let cx=-2;cx<=2;cx++)for(let cz=-2;cz<=2;cz++){
  const near=Math.abs(cx)<=1&&Math.abs(cz)<=1;
  const list=trashForChunk('forest',cx,cz,{round:0,near});
  total+=list.length;if(near)nearZone+=list.length;
  for(const t of list){assert(!keys.has(t.key),'열쇠 중복 없음 '+t.key);keys.add(t.key)}
 }
 assert.equal(nearZone,18,'가운데 3×3 구역 9×2=18 (1.6.0은 9×6=54)');
 assert.equal(total,50,'5×5 전체 18+16×2=50 (1.6.0은 54+16×3=102)');
 assert(TRASH_TARGET===10,'한 바퀴 10/10 완주 보상 루프는 그대로');
});

test('가운데 5×5 구역 안에 실제 쓰레기 일곱 가지가 모두 나온다', () => {
 const seen=new Set();
 for(let cx=-2;cx<=2;cx++)for(let cz=-2;cz<=2;cz++)for(const t of trashForChunk('forest',cx,cz,{near:true}))seen.add(t.typeId);
 assert.deepEqual([...seen].sort(),TRASH_TYPES.map(t=>t.id).sort(),'모든 종류가 한 번씩은 보임');
 const far=new Set();
 for(let cx=-7;cx<=7;cx++)for(let cz=-7;cz<=7;cz++)for(const t of trashForChunk('quiet',cx,cz,{round:3}))far.add(t.typeId);
 assert.equal(far.size,TRASH_TYPES.length,'다른 별·바퀴에서도 모두 나옴');
});

/* ── 진행 기록 ─────────────────────────────────────────────────────────── */
test('주운 개수는 한 바퀴 10개에서 완료되고, 같은 쓰레기는 두 번 세지 않는다', () => {
 assert.equal(TRASH_TARGET,10);
 let hunt=emptyHunt();
 assert.equal(hunt.count,0);
 const item={key:'t:forest:0:0:0:0',typeId:'cola_can',x:10,z:12};
 const first=pickFromHunt(hunt,item);
 assert.equal(first.added,true);
 assert.equal(first.completed,false);
 assert.equal(first.hunt.count,1);
 assert.equal(first.hunt.byType.cola_can,1);
 assert.equal(first.hunt.total,1);
 assert.equal(first.type.name,'콜라 캔');
 const again=pickFromHunt(first.hunt,item);
 assert.equal(again.added,false,'같은 쓰레기를 다시 세지 않음');
 assert.equal(again.hunt.count,1);
 /* 열 개를 모으면 완료 */
 let h=first.hunt,completed=false;
 for(let i=1;i<TRASH_TARGET;i++){
  const r=pickFromHunt(h,{key:`t:forest:0:${i}:0:0`,typeId:TRASH_TYPES[i%TRASH_TYPES.length].id});
  h=r.hunt;completed=r.completed;
 }
 assert.equal(h.count,TRASH_TARGET);
 assert.equal(completed,true,'10개에서 완료');
 assert.equal(h.total,TRASH_TARGET);
 const over=pickFromHunt(h,{key:'t:forest:9:9:9:9',typeId:'glass_bottle'});
 assert.equal(over.completed,true,'완료 뒤에도 상태가 망가지지 않음');
 assert(over.hunt.count<=TRASH_TARGET,'개수는 한 바퀴를 넘지 않음');
 /* 잘못된 입력은 그대로 둔다 */
 assert.equal(pickFromHunt(h,null).added,false);
 assert.equal(pickFromHunt(h,{key:'x',typeId:'없는종류'}).added,false);
});

test('다음 바퀴는 자리를 비우고 총 개수·완료 횟수는 남긴다', () => {
 let h=emptyHunt();
 for(let i=0;i<TRASH_TARGET;i++)h=pickFromHunt(h,{key:`t:forest:0:${i}:0:0`,typeId:'paper_cup'}).hunt;
 const next=nextHunt(h);
 assert.equal(next.round,1);
 assert.equal(next.count,0);
 assert.deepEqual(next.picked,[]);
 assert.equal(next.done,1);
 assert.equal(next.total,TRASH_TARGET,'총 개수는 유지');
 assert.deepEqual(next.byType,{},'바퀴마다 종류별 기록은 새로');
 assert.equal(trashForChunk('forest',0,0,{round:1})[0].key.includes(':1:'),true,'새 바퀴는 새 열쇠');
});

test('기기 저장은 망가진 값이 와도 안전하게 읽고 쓴다', () => {
 assert.equal(TRASH_STORE_KEY,'pposong_trash_v1');
 const store=huntStore(null);
 assert.deepEqual(store,{v:1,worlds:{}});
 const withOne=withHunt(store,'forest',{round:2,count:3,picked:['t:forest:2:0:0:0'],total:13,byType:{cola_can:2,bogus:9}});
 assert.equal(huntOf(withOne,'forest').count,3);
 assert.equal(huntOf(withOne,'forest').byType.cola_can,2);
 assert.equal(huntOf(withOne,'forest').byType.bogus,undefined,'모르는 종류는 버림');
 assert.deepEqual(huntOf(withOne,'ocean'),emptyHunt(),'다른 별은 따로');
 /* localStorage 대신 단순 저장소로 확인 */
 const mem={data:{},getItem(k){return this.data[k]??null},setItem(k,v){this.data[k]=String(v)}};
 assert.equal(saveStore(withOne,mem),true);
 assert.equal(huntOf(loadStore(mem),'forest').total,13);
 mem.setItem(TRASH_STORE_KEY,'{깨진 값');
 assert.deepEqual(loadStore(mem),{v:1,worlds:{}},'깨진 저장은 빈 기록으로');
 assert.doesNotThrow(()=>loadStore(undefined));
});

test('기존 보상 체계로 넘기는 훅은 비어 있고, 넣으면 불린다', () => {
 assert.equal(trashRewardHooks.onPickup,null);
 assert.equal(trashRewardHooks.onRoundComplete,null);
 assert.equal(fireTrashHook('onRoundComplete',{worldId:'forest'}),null,'기본은 아무 일도 없음');
 const got=[];
 trashRewardHooks.onRoundComplete=(r)=>got.push(r);
 fireTrashHook('onRoundComplete',{worldId:'forest',count:10});
 assert.deepEqual(got,[{worldId:'forest',count:10}]);
 trashRewardHooks.onRoundComplete=()=>{throw Error('일부러')};
 assert.equal(fireTrashHook('onRoundComplete',{}),null,'훅이 터져도 놀이는 멈추지 않음');
 trashRewardHooks.onRoundComplete=null;
});

/* ── 엔진 연결 ─────────────────────────────────────────────────────────── */
function landed(worldId='forest'){
 const o=Object.create(WorldEngine.prototype);
 Object.assign(o,{cb:{},gl:null,objects:[],chunks:new Map(),chunkCenter:'',stations:[],planets:[],inputs:new Set(),mode:'orbit',selected:0,heal:5});
 o.land(WORLDS.findIndex(w=>w.id===worldId));
 return o;
}

test('별에 착륙하면 쓰레기가 2D 빌보드 스프라이트로 놓인다(진짜 일러스트 패러디 로고)', () => {
 const eng=landed('forest');
 assert(eng.trash.length>=10,'한 화면 근처에 여러 개: '+eng.trash.length);
 const parts=eng.objects.filter(x=>x.trashKey);
 assert.equal(parts.length,eng.trash.length,'쓰레기 하나에 빌보드 스프라이트 하나');
 assert(parts.every(p=>p.shape==='trashSprite'&&p.sprite===p.trashType),'모두 2D 빌보드 스프라이트');
 const types=new Set(eng.trash.map(t=>t.typeId));
 assert(types.size>=5,'여러 종류가 섞여 있음: '+[...types].join(','));
 for(const t of eng.trash){
  const type=trashType(t.typeId);
  assert(type,'알 수 있는 종류');
  assert.equal(Math.abs(eng.ground(t.x,t.z)-landscapeHeight(t.x,t.z,'forest'))<1e-9,true,'땅 높이에 놓임');
  assert(Math.hypot(t.x,t.z)>=10,'착륙 지점 바로 옆은 비어 있음');
  assert(parts.some(p=>p.trashKey===t.key&&p.trashType===t.typeId));
 }
 assert(eng.objects.length<800,'오브젝트 수가 감당 가능한 범위');
});

/* 화면에 동시에 존재하는 오브젝트 수 상한.
   쓰레기를 구역당 3개(가까운 곳)/2개(먼 곳)로 늘린 뒤(2026-12-12) 실측 최대값은
   가장 풍성한 별(food) 806개, 나머지 별 548∼763개입니다. 이전 상한 800은 여유를
   두고 잡은 값이라 실측에 맞춰 850으로 올렸습니다(여유 약 5%). 이 수를 넘으면
   휴대폰에서 그리는 양이 급격히 늘어나므로 쓰레기 밀도나 구역 그리기 방식을 줄여야 합니다. */
test('어느 별에 착륙해도 오브젝트 수가 상한 안에 있다', () => {
 const budget=850;
 for(const w of WORLDS){
  const eng=landed(w.id);
  assert(eng.objects.length<=budget,`${w.name||w.id} 오브젝트 ${eng.objects.length}개 (상한 ${budget})`);
  assert(eng.trash.length>=10,`${w.name||w.id} 쓰레기 ${eng.trash.length}개 — 가득 차지 않게 여러 개`);
 }
});

test('밟으면 주워지고, 주운 자리는 다시 나타나지 않는다', () => {
 let picked=null;
 const eng=landed('ocean');
 eng.cb.onTrashPicked=(item)=>{picked=item};
 const target=eng.trash[0];
 const before=eng.objects.filter(o=>o.trashKey===target.key).length;
 assert(before>0);
 eng.avatar.x=target.x;eng.avatar.z=target.z;
 eng.update(0.016);
 assert.deepEqual(picked,{key:target.key,typeId:target.typeId,x:target.x,z:target.z,chunkKey:target.chunkKey},'밟으면 콜백');
 assert.equal(eng.trash.some(t=>t.key===target.key),false,'목록에서 사라짐');
 assert.equal(eng.objects.filter(o=>o.trashKey===target.key).length,0,'화면에서 사라짐');
 assert(eng.trashPicked.has(target.key),'주운 기록');
 /* 구역을 다시 만들어도 주운 쓰레기는 놓이지 않음 */
 eng.streamChunks(true);
 assert.equal(eng.trash.some(t=>t.key===target.key),false,'재방문해도 그대로 사라짐');
});

test('가까이서 누르면 바로, 멀리서 누르면 걸어가서 줍는다', () => {
 const eng=landed('forest');
 let picked=null;
 eng.cb.onTrashPicked=(item)=>{picked=item};
 eng.w=800;eng.h=600;           /* 화면 크기 기준(캔버스 없이 계산만) */
 const target=eng.trash[0];
 /* 멀리 있을 때: 그 자리로 걸어가도록 목적지만 잡힘 */
 eng.avatar.x=target.x+30;eng.avatar.z=target.z+30;
 const far=eng.project([target.x,eng.ground(target.x,target.z)+.3,target.z]);
 assert(far,'화면 좌표를 구할 수 있음');
 const hit=eng.trashAtScreen(far.x,far.y);
 assert(hit&&hit.key===target.key,'눌렀을 때 그 쓰레기를 찾음');
 eng.chooseAt(far.x,far.y);
 assert.equal(picked,null,'멀면 아직 줍지 않음');
 assert.deepEqual(eng.destination,{x:target.x,z:target.z},'그 자리로 걸어감');
 /* 가까이 있을 때: 바로 주움 */
 eng.avatar.x=target.x+.5;eng.avatar.z=target.z+.5;
 const near=eng.project([target.x,eng.ground(target.x,target.z)+.3,target.z]);
 eng.chooseAt(near.x,near.y);
 assert(picked&&picked.key===target.key,'가까우면 즉시 주움');
});

test('기록을 넘겨받으면 그 진행대로 다시 놓고, 새 바퀴면 새로 놓는다', () => {
 const eng=landed('food');
 const first=eng.trash[0],second=eng.trash[1];
 eng.setTrashHunt({round:0,picked:[first.key,second.key]});
 assert.equal(eng.trash.some(t=>t.key===first.key),false);
 assert.equal(eng.trash.some(t=>t.key===second.key),false);
 assert.equal(eng.objects.filter(o=>o.trashKey===first.key).length,0);
 const beforeRound=eng.trash.map(t=>t.key).join('|');
 eng.setTrashHunt({round:1,picked:[]});
 assert.notEqual(eng.trash.map(t=>t.key).join('|'),beforeRound,'바퀴가 바뀌면 새 자리');
 assert(eng.trash.length>=10,'새 바퀴에도 충분히 놓임');
});

test('우주로 돌아가면 별의 쓰레기를 모두 정리한다', () => {
 const eng=landed('wind');
 assert(eng.trash.length>0);
 eng.setOrbit();
 assert.equal(eng.objects.filter(o=>o.trashKey).length,0,'우주 화면에 쓰레기가 남지 않음');
});

test('1.6.5 회귀: 자석 배낭·황금 에코백(한 바퀴 20개)이면 10개에서 멈추지 않고 11 → 20/20 까지 센다 (#87751/#87768)', () => {
 let store=huntStore(null);
 const keys=Array.from({length:20},(_,i)=>`t:forest:0:${i}:0:0`);
 for(let i=0;i<10;i++)store=withHunt(store,'forest',pickFromHunt(huntOf(store,'forest'),{key:keys[i],typeId:'paper_cup'},20).hunt);
 assert.equal(huntOf(store,'forest').count,10,'10개까지');
 const r11=pickFromHunt(huntOf(store,'forest'),{key:keys[10],typeId:'paper_cup'},20);
 assert.equal(r11.added,true); assert.equal(r11.hunt.count,11,'11번째도 셈');
 store=withHunt(store,'forest',r11.hunt);
 assert.equal(huntOf(store,'forest').count,11,'저장 뒤 다시 읽어도 10으로 잘리지 않음(huntOf 기본 한도 20)');
 for(let i=11;i<20;i++){
  const r=pickFromHunt(huntOf(store,'forest'),{key:keys[i],typeId:'paper_cup'},20);
  store=withHunt(store,'forest',r.hunt);
  if(i===19)assert.equal(r.completed,true,'20/20 완주');
 }
 assert.equal(huntOf(store,'forest').count,20,'20/20');
 assert.equal(huntOf(store,'forest').picked.length,20);
});
