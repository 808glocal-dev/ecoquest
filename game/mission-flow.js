/* =====================================================
   뽀송별 – mission-flow.js  (미션 선택 즉시 촬영 흐름)
   ─────────────────────────────────────────────────────
   2026-12-16: 미션 목록에서 미션을 누르는 순간 카메라 화면이 바로 열리고,
   토끼는 같은 별의 카메라 장소로 그동안 계속 걸어갑니다.
   (예전에는 토끼가 도착해야만 인증 화면이 열렸습니다.)
   이 파일은 화면·엔진과 분리된 순수 판단만 담아 node --test 로 점검합니다.
   ===================================================== */

/* 미션을 누른 순간 무엇을 할지 정합니다.
   - cameraNow: 누르는 즉시 카메라를 연다(도착을 기다리지 않음). 항상 true.
   - walk: 같은 별에 착륙해 있고, 그 미션의 카메라 장소가 있으며, 아직 그 자리에 없을 때만 true.
   - destination: 걸을 목적지. 예전 '카메라 장소로 산책하기'와 같은 자리(장소에서
     1.7만큼 떨어진, 도착 판정 반경 2.2 안쪽)를 씁니다. */
export function planMissionTap(mission,{mode='orbit',worldId='',station=null,nearMissionId='',avatar=null}={}){
  const onPlanet=mode==='land'&&!!station&&engineWorldMatches(mission,worldId);
  const atPlace=onPlanet&&nearMissionId===mission.id;
  const walk=onPlanet&&!atPlace&&!!avatar;
  let destination=null;
  if(walk){
    const dx=(avatar.x-station.x)||0,dz=(avatar.z-station.z)||1,d=Math.hypot(dx,dz)||1;
    destination={x:station.x+dx/d*1.7,z:station.z+dz/d*1.7};
  }
  return {cameraNow:true,onPlanet,atPlace,walk,destination};
}

function engineWorldMatches(mission,worldId){
  /* worldId를 넘기지 않는 점검 호출도 허용하되, 값이 있으면 미션의 별과 같아야 합니다. */
  return !worldId||mission.planet===worldId;
}

/* 미션 장소에 도착했을 때, 열려 있는 미션 패널을 새 상태로 다시 그릴지 판단합니다.
   - 패널이 닫혀 있으면: 예전처럼 도착한 미션 패널을 열어 줍니다(산책하기 버튼 경로).
   - 같은 미션 패널이 열려 있으면: '걸어가는 중' → '여기서 인증' 으로 갱신합니다.
   - 다른 패널(검증 중·다른 미션 등)이면 건드리지 않습니다. */
export function shouldRefreshPanelOnArrival(panelKind,activeMissionId,missionId){
  if(!panelKind)return true;
  return panelKind==='mission'&&activeMissionId===missionId;
}
