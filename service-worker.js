// EcoQuest Service Worker
// 버전 올릴 때마다 CACHE 이름의 숫자를 바꾸면 사용자 기기에서 자동 갱신됨
// 2026-12-16: 사이트 첫 화면이 게임에서 회사 홈페이지로 바뀌고 게임은 /game/ 으로 옮겨 가서 v27로 올립니다.
// 2026-12-18: 뽀송별에 한국어/English 언어 전환(i18n.js)을 넣어 v28로 올립니다.
// 2026-12-18: 회사 홈페이지에도 한국어/English 전환(루트 i18n.js)을 넣어 v29로 올립니다.
// 2026-12-18: 영어 앱 이름을 Puffstar로 바꾸며 v30으로 올립니다.
// 2026-12-18: 회사 홈페이지의 뽀송별 스크린샷을 지금 화면으로 교체하며 v31로 올립니다.
// 2026-12-18: 앱 번들 호환(앱 안 API 주소·사이트 링크 브라우저 열기·iOS 로그인)으로 v32로 올립니다.
// 2026-12-18: 벤치·나무 물 주기·문 두드리기·나비, 분홍 백팩·멜빵, 전체 CO₂ 표시, 물 주기 이슬방울 아이템 — main.js v39, engine.js v11, CACHE v34.
// 2026-12-18: 시작 직후 labelLayer 초기화 오류(3D 엔진 생성 전 선언 순서) 수정 — main.js v32, data.js v21, CACHE v33.
// 2026-12-19: 뽀송별 풍경·토끼를 매끈한 3D로 개편(부드러운 셰이더·하늘/원거리 능선·잔디 결 지형·나무/벤치/바위/풍차/집/꽃/구름·토끼) — engine.js v17, main.js v45, style.css v19, CACHE v40.
// 2026-12-19: 앱 안에서 끝나는 이메일·비밀번호 로그인(app-login.js) 추가 — main.js v52, data.js v22, i18n.js v39, style.css v20, CACHE v47.
// 2026-12-21: 회사 홈페이지 '하는 일'에 탄소 감축사업(배출권 외부사업 개발) 축을 추가하며 CACHE v48로 올립니다.
// 2026-12-22: 홈페이지를 탭별 페이지(index·company·business·program·library·notice·careers·contact)로 나누고 공용 site.css를 넣어 CACHE v50으로 올립니다.
// 2026-12-22: 앵커 도착 지점에 scroll-margin을 넣어 site.css를 v2로 올리고 CACHE v51로 올립니다.
// 2026-12-25: 함께 머무는 별 패널 축소·☰ 메뉴 위쪽 이동·토끼 위 인사/대화 아이콘 — style.css v21, main.js v53, engine.js v24, travelers.js v7, i18n.js v40, CACHE v52.
// 2026-12-26: 뽀송별(/game/) 안에 '내 지갑'(전자영수증 예시 화면) 패널 추가 — style.css v23, main.js v55, CACHE v55.
// 2027-01-01: 1.0.9 — 앱 첫 실행 로그인 첫 화면(deel. 스타일: 이메일·Google·Apple·로그인 없이 둘러보기), 기록 지키기 문맥 안내, 기존 계정 로그인 버튼을 오류 바로 아래로, Apple 기록 지키기(linkWithCredential) — main.js v70, data.js v29, i18n.js v49, style.css v32, app-login.js v7, account.js v7, CACHE v72. + 패널 열림 때 자동 수확·자동 산책 버튼이 패널 위를 덮지 않게(#panel z-index 19·panel-open 숨김).
// 2026-12-26: 뽀송별 웹에 '내 지갑' 탭(전자영수증 예시 화면) 추가 — CACHE v54.
// 2026-12-25: 인사·대화를 별 위에서(패널 없이) — 토끼 손 흔들기+머리 위 말풍선, 화면 맨 아래 얇은 대화 바, ☰ 메뉴 안 별도 화면(여행자 목록·내 소개·공개 설정·알림 소리·자신 숨기기·로그인) — style.css v22, main.js v54, engine.js v25, travelers.js v8, i18n.js v41, CACHE v53.
// 2026-12-27: 1.0.4 — 보상형 광고·오토 3종(자동 수확 부스트·토끼 자동 산책·미션 2배)·추정 CO₂ 동시 표시·미션 기본 5P·오늘의 추천 미션 원클릭 배너·랜덤 별 자동 착륙·로그인 유지 수정 — main.js v58, style.css v24, data.js v23, engine.js v26, items.js v9, app-login.js v2, ad-reward.js v1, CACHE v58.
// 2026-12-27: 1.0.4 스토어 제출 — 이메일 없이 익명 계정으로 바로 시작(로그인 창 제거)·기록 지키기(이메일 연결)은 내 정보의 선택 항목·상점/광고 보상 익명 허용·함께 쌓은 것 메뉴 — main.js v59, ad-reward.js v2, data.js v24, app-login.js v3, account.js v3, CACHE v59.
// 2026-12-29: 걷기·운동 적립 '걸음 별빛'(5,000걸음 +5P·10,000걸음 +10P·광고 2배)·걸음 세기/직접 입력·☰ 메뉴 걸음 타일 — main.js v60, style.css v25, steps-reward.js v1, i18n.js, CACHE v60.
// 2026-12-29: 간편 소셜 로그인(구글·카카오·Apple) — 앱·웹 로그인 패널에 간편 버튼, 카카오는 /api/kakao-login → /kakao-auth.html, 계정 화면에 소셜 버튼, ☰ 메뉴 걸음 타일 제거 — main.js v61, data.js v25, app-login.js v4, account.js v4, i18n.js v43, style.css v26, CACHE v61.
// 2026-12-29: 포인트 기프티콘 교환(aicon PIN) — 지갑 화면의 교환 입구·기프티콘 교환 화면(gifticon.js), /shop/ 실제 교환 페이지 — main.js v62, i18n.js v44, style.css v27, gifticon.js v1, CACHE v62.
// 2026-12-29: 기프티콘 교환 비율 1P = 1원 확정(대표) — 정가 1,000원=1,000P·한 달 10,000P 한도, 화면 안내를 catalog의 pointValueKrw·limits로 따라가게 함 — main.js v63, i18n.js v45, gifticon.js v2, CACHE v63.
// 2026-12-29: 우주로·오토·자동 수확을 상단 왼쪽 한 줄로(자동 산책 → '🐰 오토'), ☰ 메뉴 버튼 제거 — main.js v65, style.css v28, i18n.js v46, CACHE v65.
// 2026-12-30: 로그인 화면 deel. 스타일 개편(구글만·계정 선택창 바로) — main.js v66, style.css v29, app-login.js v5, account.js v5, i18n.js v47, CACHE v66.
// 2026-12-31: 회사 홈페이지에 펫멍 Go!(반려생활 서비스) 소개를 넣고 site.css를 v3로 올리며 CACHE v67로 올립니다.
// 2026-12-31: 메인 히어로·공통 헤더에 펫멍 Go! 받기 버튼을 넣어 site.css를 v4로 올리며 CACHE v68로 올립니다.
// 2026-12-31: 앱 시작 시 AdMob SDK 초기화·보상형 미리 불러오기 + 여행자 칩·쓰레기 칩 복구 — main.js v67, ad-reward.js v4, CACHE v69.
// 2026-12-31: 대화 바가 하단 탭바 뒤에 가려지던 문제·연속 40명 넘은 별에서 여행자 안 보이던 문제·패널 위로 뜨던 플로팅 버튼 수정 — main.js v68, data.js v27, style.css v30, CACHE v70.
// 2026-12-31: 오늘의 추천 미션 배너와 여행자 칩이 겹치던 자리 정리(배너를 #actions 위로) + 친구 초대 링크·+50P 보상(지갑 화면) — main.js v69, data.js v28, i18n.js v48, style.css v31, invite.js v1, app-login.js v6, CACHE v71.
// 2027-01-01: English(Puffstar) 기프티콘 교환 화면을 해외 기프트카드(Tremendous 8개국)로 분리 — gifticon.js(같은 주소 ?v=2) 내용 갱신·카탈로그에 8개국 allOffers 추가, 게이트 닫힘이면 교환 버튼 잠금 — CACHE v73.
// 2027-01-01: 뽀송별 1.0.9 — 지갑 맨 위에 '📺 광고 보고 포인트 받기'(mountRewardPanel) 복구(앱에서만) — main.js v71, CACHE v74.
// 2027-01-01: 뽀송별 1.1.0 A안 — Forest·토스 미니멀 UI 리뉴얼(밝은 하늘·프로스티드 화이트 글래스·숲녹색 CTA·플로팅 독·바텀시트) + 흑자 단가(광고 1회 2P·미션 2P·걸음 1/2P·초대 3P) — main.js v72, style.css v33, engine.js v28, ad-reward.js v4(같은 주소), steps-reward.js v1(같은 주소), invite.js v1(같은 주소), CACHE v75.
// 2027-01-01: 뽀송별 1.2.0 — 팀 걷기(최대 5명 합산·10k~50k 구간 +1P·광고 2배·박수) + 건강 앱 자동 연동 브리지(HealthKit·Health Connect, NATIVE-SETUP.md) + 자동 수확 자석 흡입·' +1' 수거 피드백 + 기프티콘 로딩 멈춤 수정(토큰 3.5초 타임아웃·finally) — main.js v74, style.css v34, engine.js v29, trash.js v4, gifticon.js v3, i18n.js v50, steps-reward.js v2, team-steps.js v1, steps-health.js v1, CACHE v76.
// 2027-01-01: 뽀송별 1.2.0 — 팀 걷기 정원 5명 → 50명 + 모임 이름 직접 짓기(만들 때 2~20자·빈 값이면 '우리 걷기 모임')·방장 이름 수정(team_rename) + 팀원 걸음 수 내림차순 정렬·목록 스크롤 — main.js v75, style.css v35, i18n.js v51, steps-reward.js v4, team-steps.js v2, CACHE v77.
// 2027-01-01: 기프티콘 교환 버그 수정 — Chrome 자동 번역 차단(notranslate) + 언어 판정을 앱 언어 우선으로 + gifticon.js?v=4(목록 하드 데드라인·서버 degraded 대응·외부조회 대기 2.5초) — main.js v76, gifticon.js v4, CACHE v78.;
// 2027-01-01: 뽀송별 1.3.0 — 📚 오늘의 퀴즈·팁(오늘의 1줄 환경 퀴즈 +1P 하루 1회·서버 kind:'quiz', 돈 되는 혜택 10선·헷갈리는 분리배출 20선, 내 별 성장 5단계·요정 감성 대사 20개) — main.js v77, style.css v36, items.js v10, ad-reward.js v6, steps-reward.js v5, team-steps.js v3, eco-hub.js·quiz.js·quizzes.js·tips-panel.js·eco-tips.js·my-star-panel.js·star-growth.js·faery-lines.js v1, CACHE v79.
// 2027-01-02: 뽀송별 1.4.0 — 🛍️ 출석 · 펫 · 옷장(7일 스트릭 출석 +1P/+3P·서버 kind:'checkin', 미니 펫 6종, 신발·모자·망토·가방 12종) + 📜 내 탄소 인증서(비매매·증명 전용, SHA-256, RWA 빈 슬롯) — main.js v78, style.css v37, engine.js v30, items.js v11, ad-reward.js v7, steps-reward.js v6, eco-hub.js v2, quiz.js v2, my-star-panel.js v2, shop-pet-hub.js·checkin.js·pets.js·wardrobe.js·carbon-cert.js v1, CACHE v80.
// 2027-01-02: 뽀송별 1.5.0 — 📍 통행 기록 (dMRV)(수동 시작·종료 GPS 통행 단위 요약·명시적 위치 동의·원본 좌표 미저장·SHA-256 궤적 해시·수단별 속도 이상치 플래그) + 📜 탄소 인증서 스키마 v2(eq-carbon-cert-v2·통행 요약, v1 호환) — main.js v79, style.css v38, carbon-cert.js v2, trip-dmrv.js v1, CACHE v81.
// 2027-01-02: 뽀송별 1.6.0 — 🏡 내 집(아늑한 토끼집: 방 배경 room-bg-cozy·꾸밈 슬롯 6곳·DECOR 9종·밥/차/간식 6종(별빛 결제)·랜덤 대사 12개·진입 4곳) + 🪐 모든 별 처음부터 오픈 + 쓰레기 스폰 증량(가운데 3×3 27→54개) + 🔐 게스트 포인트 적립·출석·초대·교환 전 Google/Apple 로그인 유도 + ✨ 친구 초대 = 양쪽 +500 별빛(전용 재화 starlight · 기프티콘 교환 불가 · 하루 1명) + 광고 하루 한도 5→20회(최대 40P)·연속 시청 20초 쿨타임·한도 도달 시 광고 재생 차단 — main.js v80, style.css v39, engine.js v31, items.js v12, trash.js v5, ad-reward.js v8, i18n.js v52, invite.js v2, cozy-house.js v1, CACHE v82.
// 2027-01-02: 1.6.0 보정 — 토끼 걷기 속도 약 1.5배(보통 1.95→2.9 · Shift 3.0→4.5 · 터치 한 걸음 1.05→1.55, 사용자 지시 "빨리빨리 걷게해") — engine.js v32, CACHE v83.
// 2027-01-02: 뽀송별 1.6.1 — 별빛 전용 재화 제거·내 포인트(P) 하나로 통합(지갑 단일 카드 · 토끼집 먹이 3P/4P/5P/6P · 친구 초대 양쪽 +500P·초대한 사람 평생 최대 5명) + 다른 유저 토끼에도 착용 옷(머리핀·모자·신발·망토·가방)·미니 펫 표시(접속 문서 equipped·equippedPet, 착용 변경 즉시 갱신) — main.js v81, style.css v40, engine.js v33, data.js v30, travelers.js v9, invite.js v3, cozy-house.js v2, ad-reward.js v9, i18n.js v53, CACHE v84.
// 2027-01-02: 뽀송별 1.6.2 — 비주얼 리메이크(기본 토끼 가방 제거 · 왕관/망토/신발/모자/미니 펫 입체 조형 · 초록숨별 잔디·들꽃·돌길·꽃가루·따뜻한 햇살) + 레어·한정 기능성 아이템 5종(구름 날개 1.6배 부유 · 자석 배낭 반경 2.5배·바구니 20 · 번개 망토 2.0배·잔상 · 별빛 왕관 아우라 · 황금 에코백 20·황금 이펙트) + 내 집 안의 진짜 3D 토끼(투명 WebGL 미리보기) + 하단 '함께 N명' 알약 제거·머리 위 닉네임 라벨 + 터치 글자 선택 방지 + 뒤로가기로 창부터 닫기(두 번 누르면 종료) — main.js v82, style.css v41, engine.js v34, wardrobe.js v3, cozy-house.js v3, trash.js v6, i18n.js v54, CACHE v85.
// 2027-01-02: 뽀송별 1.6.3 — 구름 날개 비행 높이·날갯짓·솜구름 잔상 상향(서 있기 0.56·이동 0.82 둥둥) + 상단 HUD 정리(1행 브랜드·CO₂·EN·👤 36px 원형 정렬, 2행 우주로·내 집·자동 수확 36px) — main.js v83, style.css v42, engine.js v35, i18n.js v55, CACHE v86.
// 2027-01-02: 뽀송별 1.6.4 — 상단 2행 #landBar 버튼(우주로·내 집·자동 수확)을 글자 없는 36×36 완전 원형 아이콘(🪐·🏡·⏳)으로 축소(aria-label·title 유지, 자동 수확 켜짐은 accent 강조) — main.js v84, style.css v43, CACHE v87.
// 2027-01-02: 뽀송별 1.6.5 — 다른 여행자 구름 날개도 나와 똑같이 둥둥(hoverY)·날갯짓·이동 시 솜구름 잔상(#87741) + 자석 배낭·황금 에코백 20개 한도가 huntOf 기본 10으로 잘리던 버그 수정(#87751/#87768) — main.js v85, engine.js v36, trash.js v7, CACHE v88.
// 2027-01-02: 뽀송별 1.7.0 — 별마다 큰 3D 상점(쓰레기 보유 재고 bag.trashStock · 한 바퀴 완주 후에도 안 사라짐) + 쓰레기로 가구 21종(총 30종)·제작 재료 7종 교환 + 내 집 꾸밈 슬롯 12곳 + 걷기 기본 5.0 m/s·꾹 눌러 손가락 따라 걷기 — main.js v86, style.css v44, engine.js v37, items.js v13, trash.js v8, cozy-house.js v4, i18n.js v56, CACHE v89.
// 2027-01-02: 뽀송별 2.0 — 🏡 3D 내 집(원목 방 10×10·3D 가구 30종·끌어 옮기기·↻ 90° 회전·아담한 토끼 바닥 탭 걷기) + 학교·전통시장·횡단보도 삭제→별별 특색 활동 1개(초록숨별 🪵 장작 줍기) + 별 상점 앞 동물 점원 NPC(도토리 등) 대화창 + 초록숨별만 오픈(나머지 6개 별 🚧 준비 중) + 광장 정비(3갈래 디딤돌 길·나무 이정표·상점 정면 가림 제거) + 걷기 반경 65m·쓰레기 r ≤ 62m — main.js v88, style.css v45, engine.js v39, items.js v15, trash.js v10, cozy-house.js v6, i18n.js v57, CACHE v91.
// 2027-01-02: 뽀송별 2.1 — 쓰레기 밀도 축소(TRASH_SPAWN 6/3 → 2/2: 착륙 직후 26 → 10개) + 기간제 소모품(기능성 5종 7일 · 상점 교환 가구 14일 · 제작 가구 30일, D-N/기간 만료 배지, 만료 시 착용·배치 해제, 재구매·재교환·재제작 시 새 기간) — main.js v89, style.css v46, engine.js v40, items.js v16, trash.js v11, cozy-house.js v7, wardrobe.js v5, ad-reward.js v9, CACHE v92.
// 2027-01-02: 뽀송별 2.3 — 예지몽 초간결·귀여운 HUD(별 이름 칩·🎁/👤·흰 알약 바 4개 ♻️🏠✅🎁) + 모찌 감성 NPC 대화창 + ♻️ 분리수거 팡! 3매치 미니게임(eco-match.js) + 상점 재료 '보유 N개' 배지·+1 피드백 + 시간대(새벽·아침·오후·밤) 하늘 팔레트 + 자동 수확 나가면 꺼짐
// 2027-01-02: 뽀송별 2.4 — 초경량 Web Audio 사운드 팩(외부 파일 0KB · 펜타토닉 힐링 BGM 자동 시작 · 효과음 5종 · 🔊/🔇 음소거 토글 pposong.soundEnabled · hidden/pagehide 시 오디오 suspend) + 배터리·발열 다이어트(devicePixelRatio 1.5 상한 · 모달 열림 동안 배경 3D 일시정지 setRenderPaused · 탭 숨김 시 rAF 정지 · 대기 30fps 절전) — main.js v93, engine.js v43, cozy-house.js v10, eco-match.js v2, shop-pet-hub.js v5, sound.js v1, CACHE v96.
const CACHE = 'pposong-live-v99-20270103-20270103';

// 설치: 앱 셸(핵심 파일)만 미리 캐시
const CORE = [
  '/',
  '/index.html',
  '/site.css?v=4',
  '/i18n.js',
  '/company.html',
  '/business.html',
  '/program.html',
  '/library.html',
  '/notice.html',
  '/careers.html',
  '/contact.html',
  '/game/',
  '/game/index.html',
  '/manifest.json'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    /* 한 파일이 실패해도 나머지는 캐시되도록 하나씩 담습니다. */
    caches.open(CACHE).then((c) => Promise.all(CORE.map((u) => c.add(u).catch(() => {}))))
  );
  self.skipWaiting();
});

// 활성화: 옛 캐시 정리
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  const req = e.request;

  // GET 이외(POST 등)와 Firebase/Firestore/구글 API 요청은 항상 네트워크로 (캐시 금지)
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const bypass = [
    'firestore.googleapis.com',
    'firebase',
    'googleapis.com',
    'gstatic.com',
    'identitytoolkit',
    'securetoken'
  ];
  if (bypass.some((h) => url.hostname.includes(h))) return;

  // HTML 문서(네비게이션): 네트워크 우선, 실패 시 캐시 (오프라인 대비)
  if (req.mode === 'navigate') {
    /* 오프라인일 때 게임 화면(/game/...)은 게임 셸로, 그 밖의 주소는 홈으로 이어 줍니다. */
    const fallback = url.pathname.startsWith('/game') ? '/game/index.html' : '/index.html';
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match(fallback)))
    );
    return;
  }

  // 정적 자원(js/css/img): 캐시 우선, 없으면 네트워크 후 캐시에 저장
  e.respondWith(
    caches.match(req).then(
      (cached) =>
        cached ||
        fetch(req).then((res) => {
          if (res && res.status === 200 && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        }).catch(() => cached)
    )
  );
});
// 2027-01-03: 뽀송별 2.5 — 별의 끝자락 제거(먼 들판 지평선·안개) · 초록숨별 나무 0.55~0.68배 축소+광장 근처 듬성듬성 · 😈 휙휙 빌런 NPC(쓰레기 투기·탭 검거 보유 쓰레기 +1·20초 쿨타임) · 숲속 친구 같이 산책(따라오기·그만 걷기) · 내 집 가구 탭→바닥 탭 이동+선택 링/배지 — engine.js v45, main.js v95, i18n.js v60, cozy-house.js v11, style.css v50, CACHE v99.
