import {showEcoGames,loadEcoProgress} from './play.js?v=7';
import {COLLECT,DECOR,loadBag,saveBag,findDecor,canCraft,craft,collect,awardVerified} from './items.js?v=7';
import {WorldEngine,WORLDS} from './engine.js?v=7';
import {MISSIONS} from './missions.js?v=7';
import {openCameraCapture,cameraSupported} from './camera.js?v=7';
import {FAERIES,faerieForMission,cleanAction,kstDate,readDex,readStars,recordCatch,mergeRecords,dexSummary,starSummary,HABITATS} from './faeries.js?v=7';
import {initializeSession,observeSession,login,logout,fetchProfile,loadMyRecords,getGlobal,submitVerifiedMission,getSession,enterSharedPlanet,exitSharedPlanet,updateSharedPosition} from './data.js?v=8';
const el=id=>document.getElementById(id),safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let bag=loadBag(null),bagUID=null;
function currentBagUid(){return getSession().user?.uid||null}
/* 가방 저장: 이 기기에 쓰지 못하면(용량·시크릿 모드) 화면 기록은 그대로 두고 잠시 뒤 다시 시도합니다. */
let bagRetry=0;
function storeBag(){
 try{saveBag(bagUID,bag);bagRetry=0;return true}
 catch(e){
  console.warn('[bag] 저장하지 못했어요. 잠시 뒤 다시 시도합니다.',e);
  if(!bagRetry)notify('기록을 이 화면에 담아 두고 있어요. 조금 뒤 다시 저장할게요.');
  if(bagRetry<3){bagRetry++;setTimeout(()=>{storeBag()},900*bagRetry)}
  return false;
 }
}
function syncBag(){const uid=currentBagUid();if(uid!==bagUID){bagUID=uid;bag=loadBag(uid)}if(engine){engine.setCollectedKeys(bag.collected);engine.setHomeDecor(bag.placed)}}
let activeMission=null,nearStation=null,pendingWalk=null,share=false,publishStats=false,worldMode='orbit',panelKind='',toastTimer=null,audio=null,recordCache=[],travelers=[];
function notify(msg){const o=el('toast');o.textContent=msg;o.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>o.classList.remove('show'),3300)}
/* 앱(뽀송별)에서 크롬 커스텀 탭으로 로그인한 결과가 돌아올 때 */
window.addEventListener('pposong-auth',()=>{try{notify('구글 계정으로 로그인했어요')}catch(e){}});
window.addEventListener('pposong-auth-error',e=>{try{notify('로그인 실패: '+((e.detail&&e.detail.message)||'알 수 없는 오류'))}catch(err){}});
function status(txt){notify(txt)}
function handleNearby(station){
 const btn=el('nearBtn');
 nearStation=station;
 btn.hidden=!station;
 btn.classList.toggle('accent',station?.kind==='mission');
 btn.textContent=station?.kind==='collect'?'✨ 줍기':station?.kind==='play'?'🎮 환경놀이 시작':station?.kind==='mission'?'📷 여기서 사진 인증':'📷 장소 살펴보기';
 if(!station)return;
 const fairy=station.kind==='mission'?faerieForMission(station.missionId):null;
 notify(station.kind==='play'?'🎮 이곳에서 환경놀이를 할 수 있어요.':station.kind==='collect'?'✨ 반짝이는 물건이에요. 가까이서 살펴보세요.':station.kind==='mission'?`📷 ${station.missionName||'작은 실천'} 장소에 도착했어요.${fairy?` ${fairy.symbol} ${fairy.name}이 기다리고 있어요.`:''}`:'작은 장소에 도착했어요.');
 // 산책하기로 찾아온 장소면, 도착한 순간 인증 화면을 한 번만 열어 줍니다.
 if(station.kind==='mission'&&pendingWalk===station.missionId){
  pendingWalk=null;
  const m=MISSIONS.find(x=>x.id===station.missionId);
  if(m)setTimeout(()=>{if(!panelKind&&engine?.mode==='land'&&nearStation?.missionId===m.id)selectMission(m)},700);
 }
}
function injectPhotoFile(file){
 const input=el('photo');
 try{const dt=new DataTransfer();dt.items.add(file);input.files=dt.files}
 catch(e){console.warn('[camera] DataTransfer 미지원',e);verifyPhoto(file);return}
 input.dispatchEvent(new Event('change',{bubbles:true}));
}
function startPhotoCapture(){
 // 인앱 카메라(getUserMedia)로 지금 이 자리를 찍습니다. 쓸 수 없으면 기본 카메라 입력으로 넘겨요.
 if(cameraSupported()){
  try{return openCameraCapture({onFile:injectPhotoFile,nativeInputId:'photo'})}
  catch(e){console.warn('[camera] 모달을 열지 못했어요',e)}
 }
 el('photo').click();
}
function modeChanged(mode,world){worldMode=mode;el('world').classList.toggle('landed',mode==='land');el('location').textContent=mode==='land'?`${world.name} · ${world.detail}`:mode==='approach'?`${world.name} · 접근 중`:'말없이 떠다니는 우주';el('approach').hidden=mode!=='approach';el('orbitBtn').hidden=mode!=='land';el('sitBtn').hidden=mode!=='land';el('nearBtn').hidden=true;el('touchPad').style.display=mode==='land'?'grid':'none';nearStation=null;pendingWalk=null;el('leftTips').textContent=mode==='land'?`${world.detail} · 어디까지든 천천히 걸어가요.\nWASD·방향키 산책 · 바닥 클릭 이동 · 드래그 회전`: '마우스 드래그 · 우주 둘러보기  |  휠 · 확대/축소  |  행성 클릭 · 접근';if(mode==='approach'){el('planetName').textContent=world.name;el('planetInfo').textContent=world.detail}if(mode==='land'){syncBag();engine?.setVisitors([]);exitSharedPlanet();share=false;if(panelKind==='friends')renderFriends()}else{engine?.setVisitors([]);exitSharedPlanet();share=false}}
let engine;try{engine=new WorldEngine(el('game'),{onMode:modeChanged,onStatus:status,onNearby:handleNearby,onPosition(p){if(share)updateSharedPosition(p.x,p.z)}})}catch(e){console.error(e);notify('3D 시작 오류: '+e.message)}
function showPanel(kind,title,subtitle='뽀송별'){panelKind=kind;el('panel').hidden=false;el('panelTitle').textContent=title;el('panelSubtitle').textContent=subtitle;el('panelBody').replaceChildren();}
function closePanel(){panelKind='';el('panel').hidden=true}
function makeButton(label,cb,{className='item',disabled=false}={}){const b=document.createElement('button');b.type='button';b.className=className;b.textContent=label;b.disabled=disabled;b.addEventListener('click',cb);return b}
function makeParagraph(text,cls='subtext'){const p=document.createElement('p');p.className=cls;p.textContent=text;return p}
function makeElement(tag,cls,txt){const e=document.createElement(tag);e.className=cls||'';e.textContent=txt||'';return e}
function buttonMissions(filterWorld=null){showPanel('quests','작은 실천들',filterWorld?WORLDS.find(x=>x.id===filterWorld).name:'40개의 작은 실천');const box=el('panelBody');box.append(makeParagraph('원할 때만 해도 괜찮아요. 미션에 성공하면 기록과 추정 CO₂ 수치가 쌓여요.'));
const row=makeElement('div','row');row.append(makeButton('전체 40개',()=>buttonMissions(null),{className:'pill'}));WORLDS.forEach(w=>row.append(makeButton(w.name,()=>buttonMissions(w.id),{className:'pill'})));box.append(row);
const list=makeElement('div','group');const items=filterWorld?MISSIONS.filter(m=>m.planet===filterWorld):MISSIONS;items.forEach(m=>{const b=document.createElement('button');b.className='item';const head=makeElement('strong','',`${m.emoji} ${m.name}`),sub=makeElement('small','',`${WORLDS.find(w=>w.id===m.planet).name} · 추정 ${m.estimatedCo2}kg CO₂`);b.append(head,sub);b.addEventListener('click',()=>selectMission(m));list.append(b)});box.append(list);}
function selectMission(m){
 activeMission=m;
 const world=WORLDS.find(w=>w.id===m.planet);
 showPanel('mission',`${m.emoji} ${m.name}`,world.name);
 const box=el('panelBody');
 box.append(makeParagraph('이 미션은 '+world.name+'의 작은 카메라 장소에서 진행할 수 있어요. 마음이 내킬 때 천천히 찾아가요.'));
 box.append(makeParagraph('📸 사진에서 보일 내용: '+m.keywords,'status'));
 const fairy=faerieForMission(m.id);
 if(fairy)box.append(faerieHint(fairy));
 const here=engine?.mode==='land'&&engine.world.id===m.planet;
 const atPlace=here&&nearStation?.missionId===m.id;
 if(!atPlace){
  if(here){
   const station=engine.stations.find(s=>s.missionId===m.id);
   if(station)box.append(makeButton('🚶 카메라 장소로 산책하기',()=>{const dx=(engine.avatar.x-station.x)||0,dz=(engine.avatar.z-station.z)||1,d=Math.hypot(dx,dz)||1;engine.destination={x:station.x+dx/d*1.7,z:station.z+dz/d*1.7};engine.avatar.sit=false;pendingWalk=m.id;closePanel();notify('토끼가 카메라 장소로 걸어가요. 도착하면 인증 화면이 열려요.')},{className:'primary'}));
  }else{
   box.append(makeButton('🪐 '+world.name+'로 여행하기',()=>{closePanel();engine.setOrbit();engine.approach(WORLDS.findIndex(w=>w.id===m.planet));notify('착륙한 뒤 이 별의 카메라를 찾아가요.')},{className:'primary'}));
  }
  box.append(makeParagraph('게임 화면에서 실제 카메라 장소에 도착하기 전에는 인증이 열리지 않아요.','note'));
  return;
 }
 const session=getSession();
 if(!session.user)box.append(makeParagraph('기록을 저장하려면 기존 계정으로 로그인해 주세요.'));
 box.append(makeButton(session.user?'📷 여기서 AI 사진 인증하기':'🔐 로그인 후 인증하기',async()=>{
  if(!getSession().user){try{await login()}catch(e){notify('로그인 실패: '+e.message)}return}
  startPhotoCapture();
 },{className:'primary'}));
 box.append(makeParagraph('사진 검증에 성공한 기록만 서버에서 저장하며, 클라이언트는 포인트를 직접 바꾸지 않아요.','note'));
}

function openStation(){if(!nearStation)return;const {kind}=nearStation;if(kind==='collect'){const st=nearStation;if(engine.collectNearby(st.collectKey)){const gained=collect(bag,st.collectKey,st.collectType);if(gained){storeBag();notify(`${gained.emoji} ${gained.name}을(를) 가방에 넣었어요!`);renderBag();}}return;}if(kind==='play'){openEcoPlay();return;}if(kind==='mission'){const m=MISSIONS.find(m=>m.id===nearStation.missionId);if(m)selectMission(m);else buttonMissions(engine.world.id)}else if(kind==='record')renderRecords();else renderShop()}
function number(n){return (Number(n)||0).toLocaleString('ko-KR')}
function stats(){const d=getSession().profile||{};el('missionNumber').textContent=`🌱 ${number(d.missionCount)}회`;el('co2Number').textContent=`약 ${Number(d.co2||0).toFixed(2)}kg CO₂`;const count=Number(d.missionCount||0);if(engine)engine.setHealing(count);document.documentElement.style.setProperty('--earth-heal',Math.min(1,count/150).toFixed(2));}
function renderBag(){
 syncBag();showPanel('bag','나의 작은 가방','산책하며 발견한 것들');const b=el('panelBody');
 b.append(makeParagraph('✨ 반짝이는 물건 가까이에 가서 ‘줍기’를 눌러보세요. 별마다 다른 수집품이 있어요.'));
 const list=makeElement('div','group');b.append(list);
 for(const item of Object.values(COLLECT)){const row=makeElement('div','item');row.append(makeElement('strong','',`${item.emoji} ${item.name} × ${bag.materials[item.id]||0}`),makeElement('small','',item.description));list.append(row)}
 b.append(makeParagraph(`꾸미기 아이템 ${bag.owned.length}개 · 내 쉼터에 설치 ${bag.placed.length}개`, 'status'));
 b.append(makeButton('🏡 내 쉼터 꾸미러 가기',renderHome,{className:'primary'}));
 b.append(makeParagraph('가방은 이 브라우저에 저장되는 장식용 데이터입니다. 다른 기기와 자동 동기화되지 않고, 기존 포인트와 무관해요.','note'));
}
function renderHome(){
 syncBag();showPanel('home','나만의 작은 쉼터','원할 때 천천히 꾸며요');const b=el('panelBody');
 b.append(makeParagraph('별에 착륙하면 시작 지점 근처에 내 꾸미기 소품이 3D로 나타나요. 최대 6개까지 놓을 수 있어요.'));
 const items=makeElement('div','group');b.append(items);
 for(const d of DECOR){
  const box=makeElement('div','item');box.append(makeElement('strong','',`${d.emoji} ${d.name}`),makeElement('small','',d.desc));
  if(d.kind==='explore')box.append(makeElement('small','',`재료: ${Object.entries(d.cost).map(([k,v])=>`${Object.values(COLLECT).find(i=>i.id===k)?.emoji||'✦'} ${v}`).join(' · ')}`));
  else box.append(makeElement('small','','환경미션 AI 인증 성공으로 얻는 아이템'));
  const owned=bag.owned.includes(d.id),placed=bag.placed.includes(d.id);
  if(owned)box.append(makeButton(placed?'↩️ 쉼터에서 치우기':'🏡 쉼터에 놓기',()=>{
   if(placed)bag.placed=bag.placed.filter(id=>id!==d.id);
   else if(bag.placed.length<6)bag.placed.push(d.id);
   else {notify('쉼터에는 여섯 개까지만 놓을 수 있어요.');return}
   storeBag();engine?.setHomeDecor(bag.placed);renderHome();
  },{className:'pill'}));
  else if(d.kind==='explore')box.append(makeButton('✨ 재료로 만들기',()=>{if(craft(bag,d)){storeBag();notify(d.name+' 완성!');renderHome()}},{className:'pill',disabled:!canCraft(bag,d)}));
  else box.append(makeParagraph('🔒 실천 인증을 통해 발견할 수 있어요.','note'));
  items.append(box);
 }
 b.append(makeParagraph('실제 환경 포인트 차감 없음 · 장식 아이템은 이 기기에서만 보관','note'));
}

function openEcoPlay(worldId=engine?.mode==='land'?engine.world.id:null){
 showEcoGames({worldId,worlds:WORLDS,showPanel,closePanel,el,notify,makeButton,makeParagraph});
}

let mergeState='idle',mergePromise=null;
/* 서버 인증 기록에서 도감·별지도를 다시 채워요(이 기기 저장값이 비었거나 기기를 바꿨을 때). */
function refreshDexFromServer(){
 const s=getSession();if(!s.user)return Promise.resolve(false);
 if(mergeState==='done')return Promise.resolve(false);
 if(mergeState==='running')return mergePromise;
 mergeState='running';
 mergePromise=loadMyRecords().then(records=>{recordCache=records;const before=dexSummary(bag).met;mergeRecords(bag,records);storeBag();mergeState='done';return dexSummary(bag).met>before}).catch(e=>{console.warn('[dex] 서버 기록을 합치지 못했어요',e);mergeState='idle';return false});
 return mergePromise;
}
function renderRecords(tab='logs'){
 showPanel('records','내 별빛 기록','작은 실천이 쌓이는 곳');
 const s=getSession(),b=el('panelBody'),ds=dexSummary(bag);
 const tabs=makeElement('div','tabs');
 [['logs','📜 실천 기록'],['dex',`✦ 요정 도감 ${ds.met}/${ds.total}`],['stars','✧ 내 별자리']].forEach(([k,label])=>tabs.append(makeButton(label,()=>renderRecords(k),{className:'pill'+(k===tab?' on':'')})));
 b.append(tabs);
 const body=makeElement('div','tab-body');b.append(body);
 if(tab==='dex')renderDexBody(body);else if(tab==='stars')renderStarsBody(body);else renderLogsBody(body,s);
 document.querySelector('#side [data-panel="records"]')?.classList.remove('has-new');
 if(tab!=='logs')refreshDexFromServer().then(changed=>{if(changed&&panelKind==='records')renderRecords(tab)});
}
function renderLogsBody(body,s){
 if(!s.user){body.append(makeParagraph('실천 기록은 로그인하면 볼 수 있어요. 요정 도감과 내 별자리는 이 기기에 저장된 것을 그대로 보여드려요.'),makeButton('Google로 로그인',()=>login().catch(e=>notify(e.message)),{className:'primary'}));return}
 const p=s.profile||{};
 body.append(makeParagraph(`지금까지 ${number(p.missionCount)}번의 실천을 기록했어요.`));
 body.append(makeElement('div','metric',`약 ${Number(p.co2||0).toFixed(2)}kg CO₂`));
 body.append(makeParagraph(`기존 포인트 잔액 ${number(p.point)}P (게임 내 추가 보상 없음)`));
 body.append(makeParagraph('아래는 최근 미션 기록이에요. 기존 인증 내역을 새로운 데이터로 초기화하지 않습니다.','note'));
 const list=makeElement('div','group');body.append(list);list.append(makeParagraph('기록을 불러오는 중…'));
 loadMyRecords().then(records=>{
  recordCache=records;mergeRecords(bag,records);storeBag();mergeState='done';
  if(panelKind!=='records')return;
  list.replaceChildren();
  if(!records.length)list.append(makeParagraph('아직 기록이 없어요.'));
  records.slice(0,40).forEach(r=>{const div=makeElement('div','item');div.append(makeElement('strong','',String(r.missionName||r.missionId||'작은 실천')),makeElement('small','',`${r.date||''} · 약 ${Number(r.co2||0).toFixed(2)}kg`));list.append(div)})
 }).catch(e=>list.replaceChildren(makeParagraph('기록을 읽지 못했어요: '+e.message)));
}
/* 16종 도감: 아직 못 만난 요정은 이름을 감추고 사는 곳과 대사만 살짝 보여줘요. */
function renderDexBody(body){
 const dex=readDex(bag),ds=dexSummary(bag);
 body.append(makeParagraph(`사진 인증을 마치면 그 자리에 살던 요정이 도감에 쌓여요. 지금 ${ds.met}/${ds.total}종을 만났어요.`,'subtext'));
 const grid=makeElement('div','dex-grid');
 const order=[...FAERIES].sort((a,b)=>(Number(dex[b.id]?.count)||0)-(Number(dex[a.id]?.count)||0)||a.rarity-b.rarity);
 for(const f of order){
  const e=dex[f.id],met=Number(e?.count)>0;
  const card=makeElement('div','dex-card'+(met?'':' dim'));
  card.style.setProperty('--fc',met?f.color:'#8fa7bd');
  const info=makeElement('div','dex-body');
  info.append(makeElement('strong','',met?f.name:'· · · 아직 못 만난 요정'));
  info.append(makeElement('small','dex-stars','★'.repeat(f.rarity)));
  info.append(makeElement('small','',(HABITATS[f.id]||[]).map(id=>WORLDS.find(w=>w.id===id)?.name||id).join(' · ')));
  if(met)info.append(makeElement('small','',`처음 만난 날 ${e.first||'-'} · ${Number(e.count)||1}번 만났어요`));
  else info.append(makeElement('small','dex-line',f.line));
  card.append(makeElement('div','dex-sym',f.symbol),info);
  if(met&&e.lastThumb){const img=document.createElement('img');img.className='dex-thumb';img.alt='마지막으로 만난 사진';img.src='data:image/jpeg;base64,'+e.lastThumb;card.append(img)}
  grid.append(card);
 }
 body.append(grid);
 if(ds.met===0)body.append(makeParagraph('미션 장소로 걸어가 사진을 한 장 남기면 그 자리의 요정을 만날 수 있어요.','note'));
 body.append(makeParagraph('도감은 이 기기에 저장되고, 같은 계정의 서버 인증 기록에서도 다시 채워요.','note'));
}
const PLANET_AT={forest:[92,74],wind:[248,64],home:[314,172],food:[258,284],sharing:[122,292],quiet:[40,198],ocean:[176,180]};
const hexColor=n=>'#'+Number(n||0).toString(16).padStart(6,'0');
function starPoint(planet,index){const at=PLANET_AT[planet]||[176,180];if(index<=0)return at;const r=12*Math.sqrt(index),a=index*2.39996+(planet==='ocean'?1.1:0);return [at[0]+Math.cos(a)*r,at[1]+Math.sin(a)*r]}
/* 내 별자리: 행성마다 작은 별무리가 있고, 사진을 남긴 자리가 켜지며 이어진 선이 별자리가 돼요. */ function renderStarsBody(body){
 const stars=readStars(bag),ss=starSummary(bag);
 body.append(makeParagraph('사진을 남긴 자리가 별로 하나씩 켜져요. 한 별에서 두 곳이 이어지면 그 사이로 별자리 선이 그어져요.','subtext'));
 const NS='http://www.w3.org/2000/svg',mk=(t,attrs)=>{const e=document.createElementNS(NS,t);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,typeof v==='number'?String(v):v);return e};
 const svg=mk('svg',{viewBox:'0 0 360 360',class:'starmap',role:'img','aria-label':'내 별자리 지도'});
 for(let i=0;i<48;i++){const x=(i*137.5)%352+4,y=(i*89.7)%352+4;svg.append(mk('circle',{cx:x.toFixed(1),cy:y.toFixed(1),r:i%7?0.7:1.1,fill:'#d8ecff',opacity:i%5?0.16:0.32}))}
 const posOf=new Map();
 WORLDS.forEach(w=>{
  const list=MISSIONS.filter(m=>m.planet===w.id),col=hexColor(w.color);
  list.forEach((m,i)=>posOf.set(m.id,starPoint(w.id,i+1)));
  const lit=list.filter(m=>Number(stars[m.id]?.count)>0).sort((a,b)=>String(stars[a.id]?.first||'').localeCompare(String(stars[b.id]?.first||'')));
  for(let i=1;i<lit.length;i++){const p1=posOf.get(lit[i-1].id),p2=posOf.get(lit[i].id);svg.append(mk('line',{x1:p1[0].toFixed(1),y1:p1[1].toFixed(1),x2:p2[0].toFixed(1),y2:p2[1].toFixed(1),stroke:col,'stroke-width':1.1,opacity:0.52,'stroke-linecap':'round'}))}
  const [ax,ay]=PLANET_AT[w.id]||[176,180],ring=list.length>=7?40:32;
  svg.append(mk('circle',{cx:ax,cy:ay,r:ring,fill:'none',stroke:col,'stroke-width':0.6,opacity:0.15}));
  list.forEach((m,i)=>{
   const [x,y]=posOf.get(m.id),st=stars[m.id],on=Number(st?.count)>0,co2=Number(st?.co2)||0,r=on?4.2+Math.min(2.4,Math.sqrt(co2)*1.3):1.9;
   if(!on){svg.append(mk('circle',{cx:x.toFixed(1),cy:y.toFixed(1),r:r.toFixed(1),fill:'#7fa0bb',opacity:0.42}));return}
   svg.append(mk('line',{x1:ax,y1:ay,x2:x.toFixed(1),y2:y.toFixed(1),stroke:col,'stroke-width':0.5,opacity:0.2}));
   svg.append(mk('circle',{cx:x.toFixed(1),cy:y.toFixed(1),r:(r*3).toFixed(1),fill:col,opacity:0.18}));
   const dot=mk('circle',{cx:x.toFixed(1),cy:y.toFixed(1),r:r.toFixed(1),fill:col,stroke:'#ffffff','stroke-width':0.8,class:'star-node'});
   dot.style.cursor='pointer';
   dot.addEventListener('click',()=>showStarDetail(m,st));
   svg.append(dot);
   svg.append(mk('circle',{cx:x.toFixed(1),cy:y.toFixed(1),r:(r*0.34).toFixed(1),fill:'#ffffff',opacity:0.85,style:'pointer-events:none'}));
  });
  const t=mk('text',{x:ax,y:ay-ring-6,'text-anchor':'middle','font-size':8,fill:col,opacity:0.86});
  t.textContent=w.name;svg.append(t);
 });
 body.append(svg);
 const detail=makeElement('div','star-detail','켜진 별을 누르면 그날의 판독이 보여요.');detail.id='starDetail';body.append(detail);
 body.append(makeParagraph(`지금 ${ss.lit}/${ss.total}곳이 켜졌어요 · 약 ${ss.co2.toFixed(2)}kg CO₂`,'status'));
 if(ss.lit===0)body.append(makeParagraph('아직 켜진 별이 없어요. 미션 장소에서 사진을 한 장 남겨 보세요.','note'));
}
function showStarDetail(mission,st){
 const box=document.getElementById('starDetail');if(!box)return;
 const f=faerieForMission(mission.id),w=WORLDS.find(x=>x.id===mission.planet);
 box.replaceChildren();
 box.append(makeElement('strong','',`${mission.emoji} ${mission.name}`));
 box.append(makeElement('small','',`${w?.name||''} · 처음 켜진 날 ${st?.first||'-'} · ${Number(st?.count)||1}번`));
 box.append(makeElement('small','',`약 ${Number(st?.co2||0).toFixed(2)}kg CO₂`));
 box.append(makeElement('small','',st?.action?`AI 판독 · “${st.action}”`:'AI 판독 · 판독하기 어려워요'));
 if(f)box.append(makeElement('small','',`${f.symbol} ${f.name}이 함께했어요`));
}
function renderShop(){showPanel('shop','작은 별상점','기존 포인트를 보관하는 곳');const s=getSession(),b=el('panelBody');b.append(makeParagraph('기존에 가지고 있던 포인트와 주문 기록은 그대로 유지돼요. 새 게임에서는 미션 성공 보상을 별도로 주지 않아요.'));b.append(makeElement('div','metric',s.user?`${number(s.profile?.point)} P`:'로그인 필요'));b.append(makeParagraph('⚠️ 구매·결제·배송 기능은 아직 게임 안으로 옮기는 중이어서 이 화면에서는 결제가 실행되지 않아요. 잘못된 주문이나 포인트 차감을 막기 위한 조치예요.','status'));}
function renderFriends(){showPanel('friends','함께 머무는 별','원할 때만 서로 보여요');const b=el('panelBody');b.append(makeParagraph('같은 별에 온 여행자를 만날 수 있어요. 내가 공개를 켜지 않으면 다른 사람에게 보이지 않아요.'));if(worldMode!=='land'){b.append(makeParagraph('먼저 한 별에 착륙해 주세요.'));return}const s=getSession();if(!s.user){b.append(makeParagraph('실제 친구 만남은 로그인한 회원만 이용해요.'));return}const t=makeElement('label','opt');const chk=document.createElement('input');chk.type='checkbox';chk.checked=share;t.append(chk,document.createTextNode(' 다른 여행자에게 보이기'));b.append(t);const label=makeElement('label','opt');const statsChk=document.createElement('input');statsChk.type='checkbox';statsChk.checked=publishStats;label.append(statsChk,document.createTextNode(' 내 실천 횟수·추정 CO₂도 공개'));b.append(label);const list=makeElement('div','group');b.append(list);const draw=()=>{list.replaceChildren();if(!share){list.append(makeParagraph('공개를 켜야 여행자들을 볼 수 있어요.'));return}if(!travelers.length)list.append(makeParagraph('지금은 조용한 별이에요.'));travelers.forEach(t=>{const item=makeElement('div','item');item.append(makeElement('strong','',`${t.avatar==='bunny'?'🐰':'🌿'} ${String(t.displayName||'여행자').slice(0,20)}`));if(t.missionCount!==null&&t.missionCount!==undefined)item.append(makeElement('small','',`공개한 실천 ${number(t.missionCount)}회`));list.append(item)})};draw();chk.addEventListener('change',async()=>{try{share=chk.checked;if(share){await enterSharedPlanet(engine.world.id,(x,e)=>{travelers=x;engine.setVisitors(x);if(e)notify('친구 연결 설정을 확인해 주세요');if(panelKind==='friends')draw()},{publishStats});notify('이 별에서만 다른 여행자에게 보여요')}else{await exitSharedPlanet();travelers=[]}draw()}catch(e){share=false;chk.checked=false;notify('친구 기능 연결 실패: 권한 규칙을 확인해 주세요')}});statsChk.addEventListener('change',()=>{publishStats=statsChk.checked;if(share){share=false;exitSharedPlanet();notify('공개 설정을 변경했어요. 다시 켜 주세요.');chk.checked=false;draw()}})}
function renderGuide(){showPanel('guide','쉬어 가는 방법','게임 안내');const b=el('panelBody');['우주: 마우스 드래그로 둘러보고 휠로 확대·축소해요. 급하게 이동할 필요 없어요.','행성을 클릭하면 가까이 다가간 뒤, 착륙 버튼을 누를 수 있어요.','지상: WASD 또는 방향키로 걸어요. 바닥 클릭으로도 이동할 수 있어요.','별마다 다른 풍경이 있어요. 걸어가면 새로운 지형이 이어져요. Shift 키를 누르면 조금 빨리 걸을 수 있어요.','벤치 근처에서 앉기 버튼을 누르거나 그냥 가만히 있어도 돼요.','미션 40개는 각 행성의 카메라 장소에 있어요. 미션에서 산책하기를 누르면 토끼가 찾아가고, 도착하면 사진 인증 화면이 열려요.','사진 인증을 누르면 앱 안에서 카메라가 켜져요. 처음 한 번은 카메라 허용을 눌러 주세요. 지금 이 자리에서 찍은 사진만 인증에 쓰여요.','사진 인증은 서버 검증을 통과한 경우에만 기록돼요. 확인 전에는 회원 기록을 변경하지 않아요.','반짝이는 수집품을 주워 가방에 모으고, 모은 재료로 내 쉼터를 꾸며보세요.','별놀이 🎮에서는 사진 없이 별 안에서 직접 환경 게임을 할 수 있어요. 게임 기록은 이 기기에만 저장되며 실제 CO₂와 포인트는 바꾸지 않아요.','아이템은 이 기기에만 저장되는 별도 꾸미기 기록입니다.'].forEach(t=>b.append(makeParagraph('✦ '+t)));const links=makeElement('div','row');[['회사 소개','/company.html'],['개인정보처리방침','/privacy'],['이용약관','/terms'],['계정 및 데이터 삭제','/account-delete']].forEach(([label,href])=>{const a=document.createElement('a');a.className='pill';a.href=href;a.textContent=label;links.append(a)});b.append(makeParagraph('에코퀘스트코리아 유한회사 · 대표 오현지 · 사업자등록번호 773-87-03988','note'));b.append(links);if(getSession().user)b.append(makeButton('로그아웃',()=>logout().then(()=>notify('로그아웃 했어요')).catch(e=>notify(e.message)),{className:'quiet'}));}
let ac=null;function musicToggle(){if(audio){audio.close();audio=null;el('musicBtn').textContent='♫ 음악 켜기';return}try{const ctx=new AudioContext(),master=ctx.createGain();master.gain.value=.026;master.connect(ctx.destination);for(const hz of [174.61,220,261.63,349.23]){const o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.value=hz;g.gain.value=.16;o.connect(g);g.connect(master);o.start()}const slow=ctx.createOscillator(),l=ctx.createGain();slow.frequency.value=.08;l.gain.value=.012;slow.connect(l);l.connect(master.gain);slow.start();audio=ctx;el('musicBtn').textContent='♫ 음악 끄기'}catch(e){notify('이 브라우저는 음악 재생을 지원하지 않아요')}}
async function decodeImage(file){if(window.createImageBitmap){try{return await createImageBitmap(file)}catch(e){}}return await new Promise((res,rej)=>{const url=URL.createObjectURL(file),img=new Image();img.onload=()=>{URL.revokeObjectURL(url);res(img)};img.onerror=()=>{URL.revokeObjectURL(url);rej(Error('사진을 읽지 못했어요. 다시 찍어 주세요'))};img.src=url})}
async function preparePhoto(file){if(!file)return null;if(!file.type.startsWith('image/'))throw Error('사진 파일만 사용할 수 있어요');if(file.size>12e6)throw Error('12MB 이하의 사진을 선택해 주세요');const src=await decodeImage(file),sw=src.width||src.naturalWidth,sh=src.height||src.naturalHeight,max=800,scale=Math.min(1,max/Math.max(sw,sh));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(sw*scale));canvas.height=Math.max(1,Math.round(sh*scale));canvas.getContext('2d').drawImage(src,0,0,canvas.width,canvas.height);src.close?.();return canvas.toDataURL('image/jpeg',.77).split(',')[1]}
/* 화면 자동 점검용 통로: 서버 검증을 대신하지 않고, 점검에서만 응답을 흉내 낼 때 씁니다. */
const testHook=()=>(typeof window!=='undefined'&&window.__pposongTest)||{};
/* 도감 카드에 넣을 작은 사진(긴 변 200px) */
async function prepareThumb(file){try{const src=await decodeImage(file),sw=src.width||src.naturalWidth,sh=src.height||src.naturalHeight,scale=Math.min(1,200/Math.max(sw,sh)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(sw*scale));c.height=Math.max(1,Math.round(sh*scale));c.getContext('2d').drawImage(src,0,0,c.width,c.height);src.close?.();return c.toDataURL('image/jpeg',.55).split(',')[1]}catch(e){console.warn('[thumb] 도감 사진을 만들지 못했어요',e);return null}}
function faerieCard(faerie,{count=0,isNew=false,line=true}={}){const card=makeElement('div','faerie-card');card.style.setProperty('--fc',faerie.color);const info=makeElement('div','faerie-info');info.append(makeElement('strong','',`${faerie.name} ${'★'.repeat(faerie.rarity)}`));info.append(makeElement('small','',isNew?'새로 만난 요정이에요!':`이 요정과 ${count}번째 만남이에요`));if(line)info.append(makeElement('small','faerie-line',faerie.line));card.append(makeElement('div','faerie-sym',faerie.symbol),info);return card}
function faerieHint(faerie){const card=makeElement('div','faerie-card');card.style.setProperty('--fc',faerie.color);const info=makeElement('div','faerie-info');info.append(makeElement('strong','',`${faerie.name} ${'★'.repeat(faerie.rarity)}`));info.append(makeElement('small','',`이 장소에 살아요. ${faerie.line}`));card.append(makeElement('div','faerie-sym',faerie.symbol),info);return card}
/* 포획 연출: 요정이 화면 위에서 빛나며 도감 카드로 날아들어요. 1.5초, 조작을 막지 않습니다. */
function showCatchFX(faerie,target){
 const layer=el('catchFX');if(!layer||!faerie)return;
 const r=target?.getBoundingClientRect();
 const cx=r?r.left+r.width/2:window.innerWidth/2,cy=r?r.top+r.height/2:window.innerHeight*.34;
 const node=makeElement('div','catch-fly',faerie.symbol);
 node.style.setProperty('--fc',faerie.color);
 node.style.setProperty('--tx',Math.round(cx-window.innerWidth/2)+'px');
 node.style.setProperty('--ty',Math.round(cy-window.innerHeight*.34)+'px');
 layer.replaceChildren(node);layer.classList.add('show');
 clearTimeout(showCatchFX.timer);
 showCatchFX.timer=setTimeout(()=>{layer.classList.remove('show');layer.replaceChildren()},1750);
 if(target){target.classList.add('caught-pop');setTimeout(()=>target.classList.remove('caught-pop'),1700)}
}
async function verifyPhoto(file){
 if(!file||!activeMission)return;
 const mid=activeMission.id,mission=activeMission;
 showPanel('verifying','사진을 살펴보고 있어요','조용한 인증 시간');
 const box=el('panelBody');
 box.append(makeParagraph('사진에 실천 내용이 보이는지 AI가 확인하는 중이에요.'));
 try{
  const imageBase64=await preparePhoto(file);
  const thumb=await prepareThumb(file);
  const response=testHook().verifyOverride?await testHook().verifyOverride(mid,imageBase64):await submitVerifiedMission(mid,imageBase64);
  // AI 판독 한 줄이 없으면 '판독하기 어려워요'로 두고, CO₂는 기존 계산식 기본값을 씁니다.
  const action=cleanAction(response?.action);
  const co2=Number(response?.estimatedCo2)||Number(mission.estimatedCo2)||0;
  const caught=recordCatch(bag,{missionId:mid,date:kstDate(),action,co2,thumb});
  const gift=awardVerified(bag,mid);
  storeBag();
  engine?.cheerFaerie?.(mid);
  document.querySelector('#side [data-panel="records"]')?.classList.add('has-new');
  box.replaceChildren(makeParagraph('🌿 오늘의 실천이 차곡차곡 기록됐어요.'));
  el('panelTitle').textContent=caught.faerie?'✦ 요정을 만났어요':'기록을 마쳤어요';
  let card=null;
  if(caught.faerie){card=faerieCard(caught.faerie,{count:caught.count,isNew:caught.isNew});box.append(card)}
  box.append(makeParagraph(action?`AI 판독 · “${action}”`:'AI 판독 · 판독하기 어려워요. 기록은 기본 계산식으로 저장했어요.','note'));
  box.append(makeParagraph(`예상 CO₂ 회피량 약 ${co2.toFixed(2)}kg · 별 지도에 이 자리가 켜졌어요`));
  if(gift)box.append(makeParagraph(`${gift.emoji} 새 꾸미기 아이템: ${gift.name} (기기 내 가방에 저장)`));
  box.append(makeButton('✧ 내 별자리 보기',()=>renderRecords('stars'),{className:'quiet'}));
  box.append(makeButton('산책 계속하기',closePanel,{className:'primary'}));
  showCatchFX(caught.faerie,card);
  stats();
  notify(caught.faerie?`${caught.faerie.symbol} ${caught.faerie.name}을(를) 만났어요!`:'초록지구별에 작은 빛이 더해졌어요.');
 }catch(err){
  box.replaceChildren(makeParagraph('인증을 마무리하지 못했어요. '+err.message),makeButton('다시 미션 보기',()=>selectMission(MISSIONS.find(m=>m.id===mid)),{className:'primary'}));
  notify('인증 결과를 확인해 주세요.');
 }
}
el('photo').addEventListener('change',e=>{const file=e.target.files?.[0];e.target.value='';verifyPhoto(file)});
el('start').onclick=()=>{el('welcome').hidden=true;el('game').focus();notify('가까이 가고 싶은 행성을 눌러 보세요')};el('landBtn').onclick=()=>{el('landBtn').disabled=true;el('landingFX').classList.add('show');setTimeout(()=>{engine.land();closePanel();el('landingFX').classList.remove('show');el('landBtn').disabled=false;notify('도착했어요. 천천히 둘러봐요.')},680)};el('backOrbit').onclick=()=>engine.setOrbit();el('orbitBtn').onclick=()=>{engine.setOrbit();closePanel()};el('sitBtn').onclick=()=>{engine.sit();el('sitBtn').textContent=engine.avatar.sit?'🌱 일어나기':'🪑 앉기'};el('nearBtn').onclick=openStation;el('musicBtn').onclick=musicToggle;el('panelClose').onclick=closePanel;el('loginBtn').onclick=()=>getSession().user?renderRecords():login().catch(e=>notify('로그인 실패: '+e.message));
document.querySelectorAll('[data-panel]').forEach(b=>b.onclick=()=>({play:()=>openEcoPlay(),quests:()=>buttonMissions(worldMode==='land'?engine.world.id:null),bag:renderBag,home:renderHome,records:renderRecords,shop:renderShop,friends:renderFriends,guide:renderGuide}[b.dataset.panel]||renderGuide)());
document.querySelectorAll('[data-dir]').forEach(b=>{let step;const k=b.dataset.dir;const advance=()=>{if(engine.mode!=='land')return;const v=k==='w'?[0,-1]:k==='s'?[0,1]:k==='a'?[-1,0]:[1,0];engine.move(...v)};b.addEventListener('pointerdown',e=>{e.preventDefault();advance();step=setInterval(advance,90)});['pointerup','pointercancel','pointerleave'].forEach(t=>b.addEventListener(t,()=>clearInterval(step)))});
observeSession(({user,profile,ready})=>{syncBag();el('loginBtn').textContent=user?(profile?.nickname||user.displayName||'내 기록'):'로그인';stats();if(user&&panelKind==='mission'&&activeMission)selectMission(activeMission)});
initializeSession().then(()=>{if(getSession().ready)stats()});
window.addEventListener('pagehide',()=>{exitSharedPlanet();if(audio)audio.close()});
