/* 뽀송별(Puffstar) — 한국어 / English 화면 번역층  (game/i18n.js)
   ─────────────────────────────────────────────────────────────────────────
   · 게임 규칙·저장값·서버 데이터는 그대로 두고, 화면(DOM)에 그려진 글자만 번역합니다.
   · 언어: 기기에 저장된 선택(localStorage) → 주소의 ?lang=ko|en → 브라우저/기기 언어
     (기본 언어가 ko면 한국어, 그 외는 영어).
   · 사전 찾기 순서: ① 문장 전체(EXACT) ② 숫자·이름이 끼는 문장(PATTERNS)
     ③ 고유명사 조각(NAMES: 별 이름·미션 이름·요정 이름·아이템 이름…) 바꿔 끼우기.
     끝까지 못 찾은 말은 한국어 그대로 둡니다(깨진 글자 금지 · undefined 금지).
   · 동적으로 다시 그려지는 화면은 MutationObserver로 따라가며 번역합니다.
   · 새 문구를 추가할 때: EXACT에 "한국어":"English" 한 줄을 넣으면 됩니다.
   · 언어 바꾸기: 상단 오른쪽 🌐 버튼(#langBtn) 또는 안내 패널의 '한국어 / English'.
   ───────────────────────────────────────────────────────────────────────── */
const LANG_KEY='pposong.lang.v1';
const HANGUL=/[\u1100-\u11ff\u3130-\u318f\uac00-\ud7a3]/;

/* ── 고유명사(조각 번역용): 긴 것부터 먼저 바꿔 끼웁니다 ───────────────────── */
const WORLD_NAMES={
 '초록숨별':'Greenbreath Star',
 '물결퐁별':'Wavepop Star',
 '바람솜별':'Windfluff Star',
 '반짝집별':'Twinklehome Star',
 '소풍식탁별':'Picnic Star',
 '나눔마을별':'Sharing Village Star',
 '별빛산책별':'Starlight Walk Star',
};
const MISSION_NAMES={
 '텀블러 사용하기':'Use a tumbler',
 '대중교통 이용하기':'Take public transit',
 '채식 메뉴 선택하기':'Choose a vegetarian meal',
 '불필요한 전등 끄기':'Switch off unused lights',
 '분리수거 완벽하게':'Sort recyclables properly',
 '장바구니 사용하기':'Use a reusable shopping bag',
 '샤워 5분 이내로':'Shower in under 5 minutes',
 '자전거/도보 이동':'Walk or bike instead',
 '식물 물 주기':'Water the plants',
 '전자기기 절전 모드':'Turn on power-saving mode',
 '줍깅 (쓰레기 줍기)':'Plogging (pick up litter)',
 '배달앱 일회용품 안 받기':'Skip single-use items on delivery',
 '용기내 챌린지':'Bring-your-own-container challenge',
 '멀티탭 전원 끄기':'Switch off the power strip',
 '음식 남김 없이 먹기':'Finish everything on your plate',
 '리필스테이션 이용':'Use a refill station',
 '비건/채식 식당 방문':'Visit a vegan or vegetarian restaurant',
 '빨대 없이 음료 마시기':'Drink without a straw',
 '베란다 텃밭/식물 근황':'Check on your balcony garden',
 '전자영수증 발급받기':'Get an e-receipt',
 '일회용컵 반환하기':'Return a disposable cup',
 '무공해차 대여하기':'Rent a zero-emission car',
 '친환경제품 구매하기':'Buy eco-friendly products',
 '고품질 재활용품 배출':'Recycle clean, high-quality materials',
 '폐휴대폰 반납하기':'Recycle an old mobile phone',
 '미래세대 실천행동':'Take action with the next generation',
 '나무 심기':'Plant a tree',
 '베란다 태양광 설치':'Install balcony solar panels',
 '재생원료 제품 구매':'Buy products made from recycled materials',
 '개인용기 식품포장':'Pack food in your own container',
 '자연물에 감사하기':'Be grateful for nature',
 '자연 속 산책':'Take a walk in nature',
 '냉난방 온도 지키기':'Keep heating and cooling at the right setting',
 '음식물 쓰레기 제로':'Zero food waste',
 '지역 농산물 구매':'Buy local produce',
 '빗물/재사용수 활용':'Reuse rainwater',
 '중고/나눔 이용하기':'Buy secondhand or share',
 '환경 지식 공유':'Share environmental tips',
 '몸 건강 챙기기':'Take care of your health',
 '이웃 나눔 실천':'Give to your neighbors',
};
const FAERIE_NAMES={
 '걸음걸음 요정':'Stepper Faerie',
 '불끄미 요정':'Lights-Out Faerie',
 '되살이 요정':'Revival Faerie',
 '장바구니 요정':'Basket Faerie',
 '그릇비움 요정':'Clean-Plate Faerie',
 '텀불러 요정':'Tumbler Faerie',
 '새참 요정':'Veggie Bite Faerie',
 '물방울 요정':'Droplet Faerie',
 '새싹 요정':'Sprout Faerie',
 '조개 요정':'Shell Faerie',
 '반짝이 요정':'Sparkle Faerie',
 '나눔 요정':'Sharing Faerie',
 '쓰담 요정':'Sweep Faerie',
 '별빛 요정':'Starlight Faerie',
 '주머니 요정':'Pocket Faerie',
 '햇살 요정':'Sunbeam Faerie',
};
const ITEM_NAMES={
 '초록숨 잎사귀':'Greenbreath leaf',
 '물결퐁 조개':'Wavepop shell',
 '바람솜 깃털':'Windfluff feather',
 '반짝집 리본':'Twinklehome ribbon',
 '소풍식탁 사과':'Picnic apple',
 '나눔마을 꽃':'Sharing Village flower',
 '별빛 조각':'Starlight shard',
 '이슬방울':'Dewdrop',
};
const DECOR_NAMES={
 '꽃무늬 돗자리':'Floral picnic mat',
 '바다빛 화분':'Sea-colored pot',
 '나무 의자':'Wooden chair',
 '밤하늘 조명':'Night-sky lamp',
 '실천의 새싹 화분':'Sprout of action pot',
 '맑은별 등불':'Clear-star lantern',
 /* 1.7.0 별 상점 가구 21종 */
 '몬스테라 화분':'Monstera pot','이끼 테라리움':'Moss terrarium','원목 책장':'Wooden bookshelf',
 '조개 전등':'Shell lamp','산호 수조':'Coral tank','파도 러그':'Wave rug',
 '구름 쿠션':'Cloud cushion','풍경 종':'Wind chime','하늘 커튼':'Sky curtain',
 '티테이블':'Tea table','벽 선반':'Wall shelf','패브릭 소파':'Fabric sofa',
 '피크닉 바구니':'Picnic basket','찻잔 세트':'Teacup set','과일 바구니':'Fruit basket',
 '꽃병':'Flower vase','아치 램프':'Arch lamp','우체통 장식':'Postbox decor',
 '별빛 모빌':'Starlight mobile','별자리 액자':'Constellation frame','초승달 무드등':'Crescent mood lamp',
};
const SHOP_NAMES={
 '별빛 돗자리':'Starlight mat',
 '달빛 조명':'Moonlight lamp',
 '구름 의자':'Cloud chair',
 /* 1.6.2 레어·한정 기능성 5종 */
 '자석 배낭':'Magnet backpack',
 '황금 에코백':'Golden eco bag',
 '구름 날개':'Cloud wings',
 '번개 망토':'Lightning cape',
 '별빛 왕관':'Starlight crown',
};
const TRASH_NAMES={
 '콜라 캔':'Cola can',
 '종이컵':'Paper cup',
 '페트병':'Plastic bottle',
 '비닐봉투':'Plastic bag',
 '신문·전단지':'Newspaper · flyer',
 '과자 봉지':'Snack bag',
 '유리병':'Glass bottle',
};
const PLAY_NAMES={
 '숲의 새싹을 돌봐요':'Tend the forest sprouts',
 '파도에 떠밀려 온 것들':'Washed in by the waves',
 '바람과 햇살의 하루':'A day of wind and sunlight',
 '포근한 집의 절전 놀이':'Cozy home power-saving game',
 '소풍 뒤의 정리 시간':'Cleanup after the picnic',
 '버리지 말고 고쳐요':"Fix it, don't toss it",
 '밤의 작은 정원':'Little garden at night',
};
const PLAY_WORDS={
 '참나무':'Oak','고사리':'Fern','야자나무':'Palm tree','억새':'Silver grass','밤꽃':'Night flower',
 '태양광':'Solar','풍력':'Wind','소수력':'Small hydro','저장 전력':'Stored power',
 '종이':'Paper','플라스틱':'Plastic','일반쓰레기':'General waste','음식물':'Food scraps','유리':'Glass',
 '플라스틱 컵':'Plastic cup','젖지 않은 신문':'Dry newspaper','오염된 빨대':'Used straw','빈 유리병':'Empty glass bottle',
 '빈 플라스틱 용기':'Empty plastic container','사용한 휴지':'Used tissue','사과 껍질':'Apple peel',
 '깨끗한 종이상자':'Clean cardboard box','빈 플라스틱 컵':'Empty plastic cup','먹다 남은 빵':'Leftover bread',
 '다리가 흔들리는 의자':'A wobbly chair','단추가 떨어진 외투':'A coat missing a button','건전지가 다 된 손전등':'A flashlight with dead batteries',
 '새 의자 사기':'Buy a new chair','나사 조이기':'Tighten the screws','그냥 버리기':'Just throw it away',
 '단추 다시 달기':'Sew the button back on','새 외투 사기':'Buy a new coat','태워 없애기':'Burn it',
 '쓰레기통에 버리기':'Throw it in the trash','손전등 버리기':'Toss the flashlight','충전지 확인·교체':'Check or replace the batteries',
 '물결퐁별':'Wavepop Star',
};
const MISSION_KEYWORDS={
 '텀블러, 다회용컵, 보온병, 머그컵':'tumbler, reusable cup, thermos, mug',
 '버스, 지하철, 기차':'bus, subway, train',
 '채식, 샐러드, 야채 요리':'vegetarian food, salad, vegetable dish',
 '꺼진 전등, 절전':'light switched off, saving power',
 '분리수거통, 재활용':'recycling bin, recycling',
 '장바구니, 에코백':'shopping basket, reusable bag',
 '샤워, 타이머, 욕실':'shower, timer, bathroom',
 '자전거, 도보, 헬멧':'bicycle, walking, helmet',
 '화분, 식물, 새싹, 물뿌리개, 분무기, 물 주기':'flowerpot, plant, sprout, watering can, spray bottle, watering',
 '절전 모드, 배터리':'power-saving mode, battery',
 '쓰레기봉투, 집게, 줍깅, 플로깅':'trash bag, litter picker, plogging',
 '배달앱 주문화면, 일회용품 제외, 수저 안 받기':'delivery app order screen, no disposable items, no cutlery',
 '개인 용기, 다회용기, 포장 용기':'own container, reusable container, takeout box',
 '멀티탭, 전원 off, 대기전력':'power strip, power off, standby power',
 '빈 그릇, 음식 다 먹기, 클린 플레이트':'empty plate, clean plate, no leftovers',
 '리필스테이션, 리필 용기, 세제 리필':'refill station, refill container, detergent refill',
 '채식 식당, 비건 식당, 메뉴판':'vegetarian restaurant, vegan restaurant, menu',
 '빨대 없는 컵, 노 스트로우, 음료':'strawless cup, no straw, drink',
 '베란다 텃밭, 식물, 화분, 새싹':'balcony garden, plant, flowerpot, sprout',
 '전자영수증, 앱 영수증, 카카오 영수증':'e-receipt, app receipt, digital receipt',
 '일회용컵 반환, 보증금 반환기':'cup return, deposit return machine',
 '전기차, 수소차, 무공해차 대여앱':'electric car, hydrogen car, zero-emission rental app',
 '친환경 인증, 에코 제품, 환경마크':'eco certificate, eco product, eco label',
 '재활용 수거함, 고품질 분리배출':'recycling bin, cleanly sorted recyclables',
 '폐휴대폰 수거함, 중고폰 반납':'old phone collection bin, used phone return',
 '어린이 환경교육, 가족 환경실천':"kids' eco education, family eco action",
 '나무 심기, 식목일, 묘목':'tree planting, sapling',
 '베란다 태양광, 미니 태양광 패널':'balcony solar, mini solar panel',
 '재생원료, 재활용 소재 제품':'recycled material, recycled-content product',
 '개인 용기, 다회용기 포장':'own container, reusable container',
 '자연 풍경, 하늘, 나무, 꽃':'natural scenery, sky, tree, flower',
 '공원, 숲, 산책로, 자연':'park, forest, trail, nature',
 '온도계, 에어컨, 보일러':'thermometer, air conditioner, boiler',
 '음식물, 퇴비, 빈 용기':'food scraps, compost, empty container',
 '전통시장, 로컬푸드, 직거래':'local market, local food, direct trade',
 '물 받기, 화분, 양동이':'collecting water, flowerpot, bucket',
 '중고, 당근마켓, 나눔':'secondhand, secondhand market, sharing',
 '환경 책, 기사, SNS':'eco book, article, social media',
 '만보기, 운동, 건강한 식사':'pedometer, exercise, healthy meal',
 '기부, 봉사, 이웃 나눔':'donation, volunteering, neighborly giving',
};
const NAMES={...WORLD_NAMES,...MISSION_NAMES,...FAERIE_NAMES,...ITEM_NAMES,...DECOR_NAMES,...SHOP_NAMES,...TRASH_NAMES,...PLAY_NAMES,...PLAY_WORDS};

/* ── 문장 전체 사전 ─────────────────────────────────────────────────────── */
const EXACT={
 /* 1.6.2: 뒤로가기 두 번 종료 안내 */
 '한 번 더 누르면 종료돼요':'Press back once more to exit',
 /* 상단·브랜드·첫 화면 */
 '뽀송별':'Puffstar',
 '뽀송별 ☁️ — 작은 하루가 포근해지는 별':'Puffstar ☁️ — a star that makes your day cozier',
 '포근한 별을 천천히 여행해요. 걸어도 좋고, 쉬어도 좋아요.':'Wander cozy stars at your own pace. Walk, or just rest.',
 '뽀송별 3D 우주 게임':'Puffstar 3D space game',
 '3D 별 여행 공간':'3D star-travel space',
 '말없이 떠다니는 우주':'Drifting quietly through space',
 '로그인':'Log in',
 '서두르지 않아도 괜찮아':'No need to hurry',
 '별을 만나러 천천히 떠나볼까요?':'Shall we set off slowly to meet the stars?',
 '조용한 우주 여행 시작':'Start the quiet space journey',
 '미션을 하지 않아도 언제든 쉬어갈 수 있어요.':'You can rest anytime, even without doing missions.',
 '조금 더 가까이':'A little closer',
 '이 별에 착륙하기':'Land on this star',
 '다른 별 둘러보기':'Look around other stars',
 '마우스 드래그 · 우주 둘러보기':'Drag to look around space',
 '휠 · 확대/축소\u3000행성 클릭 · 접근':'Scroll to zoom · Click a planet to approach',
 '마우스 드래그 · 우주 둘러보기  |  휠 · 확대/축소  |  행성 클릭 · 접근':'Drag to look around space  |  Scroll to zoom  |  Click a planet to approach',
 '🪐 우주로':'🪐 To space',
 '🪑 앉기':'🪑 Sit',
 '🌱 일어나기':'🌱 Stand up',
 '📷 미션 장소':'📷 Mission spot',
 '🐰 인사':'🐰 Say hi',
 '🐰 여행자':'🐰 Travelers',
 '♫ 음악 켜기':'♫ Music on',
 '♫ 음악 끄기':'♫ Music off',
 '미션':'Missions',
 '별놀이':'Play',
 '가방':'Bag',
 '꾸미기':'Decor',
 '기록':'Records',
 '상점':'Shop',
 '친구':'Friends',
 '안내':'Guide',
 '전체 미션':'All missions',
 '별에서 하는 환경 게임':'Eco games on the star',
 '내 가방':'My bag',
 '쉼터 꾸미기':'Decorate your corner',
 '내 기록':'My records',
 '지갑':'Wallet',
 '함께 쌓은 것':'Together',
 '별상점':'Star shop',
 '여행자':'Travelers',
 '도움말':'Help',
 '이동 버튼':'Move buttons',
 '별에 착륙하고 있어요…':'Landing on the star…',
 '게임 메뉴':'Game menu',
 '메뉴':'Menu',
 '닫기':'Close',
 '쉼터':'corner',
 '이 별':'this star',
 '작은 실천':'Small action',
 '쓰레기':'Trash',

 /* 쓰레기 줍기 */
 '별에서 쓰레기 줍기':'Trash picking on the star',
 '걸어가서 밟거나, 눌러서 주워요':'Walk over it or tap it to pick it up',
 '한 바퀴를 다 주웠어요. 곧 새 쓰레기가 흩어져요.':'You have picked up the whole round. Fresh trash will scatter soon.',
 '별을 천천히 걸으면 바닥에 떨어진 쓰레기가 보여요. 밟으면 주워지고, 조금 멀리 있는 쓰레기는 눌러 두면 그 자리로 걸어가 주워요.':"Walk slowly and you'll spot trash on the ground. Step on it to pick it up, or tap a farther piece and the bunny will walk over to get it.",
 '이번 바퀴에는 아직 못 주웠어요':'None yet this round',
 '이 놀이는 이 기기에만 기록되고 포인트·CO₂·요정 도감은 바뀌지 않아요.':"This game is saved on this device only and doesn't change your points, CO₂, or faerie dex.",
 '산책 계속하기':'Keep walking',
 '🌿 새 쓰레기가 조금씩 흩어졌어요. 다시 주워 볼까요?':'🌿 Fresh trash has scattered around. Pick up some more?',
 '✨ 줍기':'✨ Pick up',
 '🎮 환경놀이 시작':'🎮 Start eco game',
 '📷 여기서 사진 인증':'📷 Verify here with a photo',
 '📷 장소 살펴보기':'📷 Look around',
 '🎮 이곳에서 환경놀이를 할 수 있어요.':'🎮 You can play an eco game here.',
 '✨ 반짝이는 물건이에요. 가까이서 살펴보세요.':'✨ Something sparkly! Take a closer look.',
 '작은 장소에 도착했어요.':'You arrived at a little spot.',

 /* 미션 목록·상세 */
 '작은 실천들':'Small actions',
 '40개의 작은 실천':'40 small actions',
 '원할 때만 해도 괜찮아요. 미션에 성공하면 기록과 추정 CO₂ 수치가 쌓여요.':'It is fine to do them only when you feel like it. Each completed mission adds a record and an estimated CO₂ figure.',
 '전체 40개':'All 40',
 '🐰 토끼가 카메라 장소로 걸어가는 중이에요. 도착하기 전에도 사진을 찍어 인증할 수 있어요.':'🐰 The bunny is walking to the camera spot. You can take a photo and verify even before arriving.',
 '🚶 카메라 장소로 산책하기':'🚶 Walk to the camera spot',
 '토끼가 카메라 장소로 걸어가요. 도착하면 인증 화면이 열려요.':'The bunny is walking to the camera spot. The verification screen opens when it arrives.',
 '착륙한 뒤 이 별의 카메라를 찾아가요.':"After landing, find this star's camera spot.",
 '미션 목록에서 미션을 누르면 장소에 도착하기 전에도 카메라가 바로 열려요.':'Tap a mission in the list and the camera opens right away, even before you reach the spot.',
 '기록을 저장하려면 기존 계정으로 로그인해 주세요.':'Log in with your existing account to save records.',
 '📷 여기서 AI 사진 인증하기':'📷 Verify with AI photo here',
 '🔐 로그인 후 인증하기':'🔐 Log in to verify',
 '사진 검증에 성공한 기록만 서버에서 저장하며, 클라이언트는 포인트를 직접 바꾸지 않아요.':'Only records that pass photo verification are stored on the server; points are never changed on the client.',
 '사진을 살펴보고 있어요':'Looking at your photo',
 '조용한 인증 시간':'A quiet moment of verification',
 '사진에 실천 내용이 보이는지 AI가 확인하는 중이에요.':'AI is checking whether your photo shows the action.',
 '🌿 오늘의 실천이 차곡차곡 기록됐어요.':'🌿 Today’s action has been recorded, layer by layer.',
 '✦ 요정을 만났어요':'✦ You met a faerie',
 '기록을 마쳤어요':'Record complete',
 'AI 판독 · 판독하기 어려워요':'AI reading · could not read it',
 'AI 판독 · 판독하기 어려워요. 기록은 기본 계산식으로 저장했어요.':'AI reading · could not read it. The record was saved with the default estimate.',
 '✧ 내 별자리 보기':'✧ View my constellation',
 '초록지구별에 작은 빛이 더해졌어요.':'A little light was added to the Green Earth Star.',
 '🔐 로그인하기':'🔐 Log in',
 '다시 미션 보기':'View mission again',
 '인증 결과를 확인해 주세요.':'Please check the verification result.',
 '가까이 가고 싶은 행성을 눌러 보세요':'Tap a planet you would like to visit',
 '도착했어요. 천천히 둘러봐요.':'You have arrived. Take a slow look around.',

 /* 가방·쉼터 */
 '나의 작은 가방':'My little bag',
 '산책하며 발견한 것들':'Things you find on your walks',
 '✨ 반짝이는 물건 가까이에 가서 ‘줍기’를 눌러보세요. 별마다 다른 수집품이 있어요.':'✨ Go close to something sparkly and tap ‘Pick up’. Each star has its own collectible.',
 '🏡 내 쉼터 꾸미러 가기':'🏡 Go decorate your corner',
 '가방은 이 브라우저에 저장되는 장식용 데이터입니다. 다른 기기와 자동 동기화되지 않고, 기존 포인트와 무관해요.':'The bag is decorative data saved in this browser. It does not sync to other devices and is not tied to your points.',
 '나만의 작은 쉼터':'My own little corner',
 '원할 때 천천히 꾸며요':'Decorate slowly, whenever you like',
 '별에 착륙하면 시작 지점 근처에 내 꾸미기 소품이 3D로 나타나요. 최대 12개까지 놓을 수 있어요.':'When you land on a star, your decor appears in 3D near the starting point. You can place up to 12 items.',
 '환경미션 AI 인증 성공으로 얻는 아이템':'An item earned by passing eco-mission AI verification',
 '↩️ 쉼터에서 치우기':'↩️ Put away',
 '🏡 쉼터에 놓기':'🏡 Place in your corner',
 '쉼터에는 열두 개까지만 놓을 수 있어요.':'You can place up to twelve items in your corner.',
 '✨ 재료로 만들기':'✨ Craft from materials',
 '🔒 실천 인증을 통해 발견할 수 있어요.':'🔒 Unlock it by verifying an action.',
 '실제 환경 포인트 차감 없음 · 장식 아이템은 이 기기에서만 보관':'No real eco points deducted · Decor is stored on this device only',

 /* 기록·도감·별자리 */
 '내 별빛 기록':'My starlight records',
 '작은 실천이 쌓이는 곳':'Where small actions add up',
 '📜 실천 기록':'📜 Action log',
 '✧ 내 별자리':'✧ My constellation',
 '실천 기록은 로그인하면 볼 수 있어요. 요정 도감과 내 별자리는 이 기기에 저장된 것을 그대로 보여드려요.':'Log in to see your action history. Your faerie dex and constellation are shown as saved on this device.',
 'Google로 로그인':'Continue with Google',
 '아래는 최근 미션 기록이에요. 기존 인증 내역을 새로운 데이터로 초기화하지 않습니다.':'Here are your recent mission records. Existing verifications are never reset with new data.',
 '기록을 불러오는 중…':'Loading records…',
 '아직 기록이 없어요.':'No records yet.',
 '· · · 아직 못 만난 요정':'· · · Faerie not met yet',
 '마지막으로 만난 사진':'Last photo taken',
 '미션 장소로 걸어가 사진을 한 장 남기면 그 자리의 요정을 만날 수 있어요.':'Walk to a mission spot and snap one photo to meet the faerie there.',
 '도감은 이 기기에 저장되고, 같은 계정의 서버 인증 기록에서도 다시 채워요.':"The dex is saved on this device and also rebuilt from your account's server records.",
 '사진을 남긴 자리가 별로 하나씩 켜져요. 한 별에서 두 곳이 이어지면 그 사이로 별자리 선이 그어져요.':'Each place you photographed lights up as a star. When two places on one star connect, a constellation line is drawn between them.',
 '내 별자리 지도':'My constellation map',
 '켜진 별을 누르면 그날의 판독이 보여요.':'Tap a lit star to see that day’s reading.',
 '아직 켜진 별이 없어요. 미션 장소에서 사진을 한 장 남겨 보세요.':'No stars lit yet. Take a photo at a mission spot.',

 /* 상점 */
 '작은 별상점':'Little star shop',
 '기존 포인트를 보관하는 곳':'Where your existing points live',
 '기존에 가지고 있던 포인트와 주문 기록은 그대로 유지돼요. 새 게임에서는 미션 성공 보상을 별도로 주지 않아요.':'Your existing points and order history stay as they are. The new game does not give extra rewards for missions.',
 '로그인 필요':'Log in required',
 '⚠️ 구매·결제·배송 기능은 아직 게임 안으로 옮기는 중이어서 이 화면에서는 결제가 실행되지 않아요. 잘못된 주문이나 포인트 차감을 막기 위한 조치예요.':'⚠️ Buying, payment, and delivery are still being moved into the game, so checkout does not run on this screen. This prevents mistaken orders or point deductions.',

 /* 내 정보·로그인 */
 '내 정보':'My info',
 '계정과 기록':'Account & records',
 '로그아웃하지 못했어요.':'Could not log out.',
 '로그아웃을 마무리하지 못했어요. 잠시 뒤 다시 눌러 주세요.':'Could not finish logging out. Try again in a moment.',
 '로그아웃했어요. 다음에 다시 로그인하면 기록이 그대로 보여요.':'Logged out. Your records will be right here next time you log in.',
 '구글 계정으로 로그인했어요':'Signed in with Google',
 '알 수 없는 오류':'Unknown error',
 '로그아웃은 이 기기에서만 해요. 서버에 쌓인 실천 기록과 이 기기의 가방·꾸미기는 그대로 남아요.':'Logging out only affects this device. Your action records on the server and this device’s bag and decor stay as they are.',
 '로그아웃':'Log out',
 '로그아웃할까요? 다시 로그인하면 기록이 그대로 보여요.':'Log out? When you log back in, your records will be right here.',
 '그만두기':'Cancel',
 '로그아웃하기':'Log out',
 '로그아웃하는 중…':'Logging out…',
 '지금은 로그인하지 않은 채로 별을 여행하고 있어요. 구글 계정으로 로그인하면 실천 기록이 서버에 쌓여 다른 기기에서도 이어서 볼 수 있어요.':'You are traveling the stars without signing in. Log in with a Google account to save your actions on the server and continue on other devices.',
 '가방과 꾸미기는 로그인하지 않아도 이 기기에 저장돼요.':'Your bag and decor are saved on this device even without logging in.',
 '📖 내 기록 보기':'📖 View my records',

 /* 앱 안 로그인(이메일·비밀번호, 2026-12-19) */
 '이메일로 로그인':'Log in with email',
 '이메일로 새 계정 만들기':'Create an account with email',
 '앱 안에서 로그인':'Log in inside the app',
 '회원가입':'Sign up',
 '이메일':'Email',
 '비밀번호':'Password',
 '비밀번호 확인':'Confirm password',
 '닉네임':'Nickname',
 '예) name@example.com':'e.g. name@example.com',
 '비밀번호 (6자 이상)':'Password (6+ characters)',
 '별에서 쓸 닉네임 (2~12글자)':'Nickname on the star (2–12 characters)',
 '앱 안에서 이메일과 비밀번호로 로그인해요.':'Log in with your email and password inside the app.',
 '이메일과 비밀번호로 뽀송별 계정을 만들어요. 가입하면 실천 기록이 서버에 쌓여요.':'Create a Puffstar account with your email and password. Your action records will be saved on the server.',
 '가입하고 시작하기':'Sign up and start',
 '로그인하는 중…':'Logging in…',
 '가입하는 중…':'Signing up…',
 '비밀번호를 잊었어요':'Forgot password?',
 '메일 보내는 중…':'Sending email…',
 '메일을 다시 보내기':'Resend email',
 '로그인 없이 둘러보기':'Look around without logging in',
 '로그인하지 않고 둘러볼게요.':'Looking around without logging in.',
 '가입을 마쳤어요. 어서 오세요!':'Welcome! Your account is ready.',
 '로그인했어요.':'Logged in.',
 '지금은 로그인하지 않은 채로 별을 여행하고 있어요. 이메일로 로그인하면 실천 기록이 서버에 쌓여 다른 기기에서도 이어서 볼 수 있어요.':'You are traveling the stars without signing in. Log in with your email to save your actions on the server and continue on other devices.',
 '이메일을 입력해 주세요.':'Please enter your email.',
 '이메일 주소를 다시 확인해 주세요.':'Please check your email address.',
 '비밀번호를 입력해 주세요.':'Please enter your password.',
 '비밀번호 확인을 입력해 주세요.':'Please confirm your password.',
 '비밀번호는 6자 이상으로 정해 주세요.':'Please set a password of 6 characters or more.',
 '비밀번호가 서로 같지 않아요. 다시 한 번 확인해 주세요.':'The passwords do not match. Please check again.',
 '닉네임은 2~12글자로 정해 주세요.':'Please choose a nickname of 2–12 characters.',
 '이미 쓰는 닉네임이에요.':'That nickname is already taken.',
 '이미 쓰는 닉네임이에요. 다른 닉네임을 정해 주세요.':'That nickname is already taken. Please choose another one.',
 '사용할 수 있는 닉네임이에요.':'This nickname is available.',
 '가입한 이메일을 먼저 입력해 주세요.':'Please enter your email first.',
 '입력한 이메일로 비밀번호 재설정 메일을 보냈어요. 메일함을 확인해 주세요. 메일의 링크는 웹브라우저에서 열려요.':'We sent a password reset email to that address. Please check your inbox. The link in the email opens in your web browser.',
 '예전에 구글로 가입한 이메일은 ‘비밀번호를 잊었어요’로 새 비밀번호를 정한 뒤 이 화면에서 로그인할 수 있어요. 웹사이트에서는 지금처럼 구글로도 로그인해요.':'If you signed up with Google before, tap “Forgot password?” to set a new password, then log in here. On the website you can still log in with Google as before.',
 '이미 가입된 이메일이에요. 로그인으로 들어와 보시고, 비밀번호를 모르면 비밀번호 재설정을 눌러 주세요.':'This email is already registered. Try logging in, or use “Forgot password?” if you do not know the password.',
 '이메일이나 비밀번호가 맞지 않아요. 처음이라면 회원가입을 눌러 주세요.':'The email or password is not correct. If you are new, tap Sign up.',
 '이 계정은 지금 로그인할 수 없어요. info@eco-quest.kr로 알려 주세요.':'This account cannot log in right now. Please let us know at info@eco-quest.kr.',
 '잠시 뒤에 다시 시도해 주세요.':'Please try again in a moment.',
 '잠시만 기다려 주세요.':'Please wait a moment.',
 '인터넷 연결을 확인해 주세요.':'Please check your internet connection.',
 '지금은 이메일 로그인을 쓸 수 없어요. 웹사이트에서 구글로 로그인해 주세요.':'Email login is not available right now. Please log in with Google on the website.',
 '로그인하지 못했어요. 잠시 뒤 다시 시도해 주세요.':'Could not log in. Please try again in a moment.',
 '로그인 연결을 만들지 못했어요. 인터넷 연결을 확인해 주세요.':'Could not set up the login connection. Please check your internet connection.',
 '가입은 됐는데 회원 정보를 저장하지 못했어요. 잠시 뒤 로그인해 보세요.':'Your account was created, but we could not save your member info. Please try logging in again in a moment.',

 /* 여행자·대화 */
 '🐰 별에 착륙하면 여행자를 만나요':'🐰 Land on a star to meet travelers',
 '🐰 여행자 연결에 문제가 있어요':'🐰 There is a problem with the traveler connection',
 '🐰 이 별에서 숨겨져 있어요':'🐰 You are hidden on this star',
 '🐰 나 혼자 · 나도 보이는 중':'🐰 Just you · you are visible',
 '대화를 열 권한이 없어요. 관리자가 보안 규칙을 확인해야 해요.':'No permission to open the chat. An admin needs to check the security rules.',
 '대화를 열지 못했어요. 잠시 뒤 다시 시도해 주세요.':'Could not open the chat. Try again in a moment.',
 '여행자 접속 저장이 거부됐어요. 관리자가 보안 규칙을 확인해야 해요.':'Saving your traveler presence was refused. An admin needs to check the security rules.',
 '인터넷 연결이 잠시 끊겨 여행자 목록을 받지 못했어요.':'The internet connection dropped for a moment, so the traveler list could not load.',
 '로그인이 풀렸어요. 다시 로그인해 주세요.':'You were signed out. Please log in again.',
 '여행자 연결에 실패했어요. 잠시 뒤 다시 착륙해 보세요.':'Could not connect to travelers. Try landing again in a moment.',
 '로그인 연결을 만들지 못했어요.':'Could not create the sign-in connection.',
 '함께 머무는 별':'Star you are sharing',
 '여행자 만나기':'Meet travelers',
 '한 별에 착륙하면 만날 수 있어요':'Land on a star to meet them',
 '먼저 한 별에 착륙해 주세요.':'Land on a star first.',
 '이 별의 여행자에게 다시 보여요.':'You are visible to this star’s travelers again.',
 '이 별에서는 보이지 않아요. 착륙할 때마다 숨김으로 시작해요.':'You are hidden on this star. You will start hidden each time you land.',
 '실천 횟수와 추정 CO₂도 함께 보여요.':'Your action count and estimated CO₂ are shown too.',
 '실천 기록은 공개하지 않아요.':'Your action history stays private.',
 '새 메시지 알림 소리를 켰어요.':'New message sound is on.',
 '새 메시지 알림 소리를 껐어요. 배지는 그대로 보여요.':'New message sound is off. Badges still show.',
 '소개는 이 기기에 저장했어요. 별에 머물면 함께 보여요.':'Intro saved on this device. It will show while you stay on the star.',
 '한 줄 소개를 저장했어요.':'Saved your one-line intro.',
 '접속 시각을 알 수 없어요':'Last seen: unknown',
 '지금 이 별에 있어요':'Here on this star now',
 '지금 이 별에 없어요':'Not on this star now',
 '지금 이 별에 없어서 보내지 못했어요. 이 별로 돌아오면 이어서 이야기할 수 있어요.':'They are not on this star right now, so it was not sent. You can continue when they return.',
 '대화 보내기가 아직 열리지 않았어요. 관리자 설정이 필요합니다.':'Chat sending is not enabled yet. An admin needs to check the settings.',
 '지금 이 별에 없어요. 이 사람이 이 별로 돌아오면 이어서 이야기할 수 있어요. 대화는 그대로 남아 있어요.':'They are not on this star now. When they come back you can continue — the conversation is kept.',
 '아직 주고받은 말이 없어요. 짧게 인사를 건네 보세요.':'No messages yet. Say a quick hello.',
 '지금은 다른 여행자를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.':'Could not load other travelers right now. Please try again in a moment.',
 '같은 별에 있는 여행자끼리 자동으로 서로 보여요. 숨기고 싶을 때만 아래 버튼을 누르세요.':'Travelers on the same star automatically see each other. Press the button below only if you want to hide.',
 '먼저 한 별에 착륙하면 그 별의 여행자와 자동으로 서로 보여요.':'Land on a star first, and you will automatically see travelers on that star.',
 '여행자를 만나려면 먼저 로그인해 주세요. 보이는 것은 닉네임·한 줄 소개·머무는 별뿐이에요.':'Log in to meet travelers. Only your nickname, one-line intro, and current star are shown.',
 '착륙하면 이 별의 여행자에게 자동으로 보여요.':'When you land, travelers on this star will see you automatically.',
 '지금 이 별의 여행자에게 보이고 있어요.':'You are visible to travelers on this star.',
 '지금 이 별에서 숨겨져 있어요.':'You are hidden on this star.',
 '이 별의 여행자':'Travelers on this star',
 '받은 인사':'Greetings received',
 '← 목록':'← List',
 '보내기':'Send',
 '✕ 닫기':'✕ Close',
 '👋 다시 인사':'👋 Greet again',
 '👋 인사하기':'👋 Say hi',
 '💬 대화':'💬 Chat',
 '인사말을 한 글자라도 적어 주세요.':'Write at least one character.',
 '인사함이 아직 열리지 않았어요. 관리자 설정이 필요합니다.':'The greeting inbox is not enabled yet. An admin needs to check the settings.',
 '가벼운 인사 한 줄이면 충분해요.':'A light one-line hello is enough.',
 '로그인하면 이 별에 있는 여행자를 볼 수 있어요.':'Log in to see travelers on this star.',
 '착륙한 별에서 여행자를 만날 수 있어요.':'You can meet travelers on the star you land on.',
 '이 별에서 숨기기로 했어요. 위의 ‘다시 보이기’를 누르면 이 별의 여행자가 나타나요.':'You chose to hide on this star. Press ‘Show again’ above to see its travelers.',
 '여행자 목록을 받지 못했어요. 잠시 뒤 다시 열어 보세요.':'Could not load the traveler list. Try again in a moment.',
 '지금은 이 별에 나 혼자예요. 조금 기다리면 다른 여행자가 나타날지도 몰라요.':'It is just you on this star right now. Wait a little — another traveler may show up.',
 '아직 소개를 남기지 않았어요':'No intro yet',
 '로그인하면 받은 인사를 볼 수 있어요.':'Log in to see greetings you received.',
 '아직 받은 인사가 없어요.':'No greetings yet.',
 '예: 오늘은 초록숨별에서 천천히 걷는 중':'e.g. Taking a slow walk on Greenbreath Star today',
 '짧은 메시지를 적어 보세요':'Write a short message',
 '짧은 인사를 적어 보세요':'Write a short hello',
 '소개 저장':'Save intro',
 '나':'Me',
 '이 별에서 숨기기':'Hide from this star',
 '다시 보이기':'Show again',
 '내 실천 횟수·추정 CO₂도 함께 공개':'Also show my action count and estimated CO₂',
 '새 메시지 알림 소리':'New message sound',
 '👋 안녕하세요!':'👋 Hello there!',
 '🌿 같이 걸어요':"🌿 Let's walk together",
 '✨ 반가워요':'✨ Nice to meet you',
 '🐰 조용히 산책 중이에요':'🐰 Just taking a quiet walk',
 '대화를 열지 못했어요.':'Could not open the chat.',
 '내 소개 · 공개 설정':'My intro · Sharing settings',
 '🤝 친구':'🤝 Friend',
 /* 2026-12-25: ☰ 메뉴 안 '함께 머무는 별' 별도 화면들 */
 '🐰 함께 머무는 별':'🐰 Star you are sharing',
 '여행자 목록':'Travelers',
 '내 소개':'My intro',
 '공개 설정':'Sharing settings',
 '알림 소리':'Notification sound',
 '자신 숨기기':'Hide myself',
 '내 정보':'My info',
 '🔐 로그인':'🔐 Log in',
 '✏️ 내 소개':'✏️ My intro',
 '👁️ 공개 설정':'👁️ Sharing settings',
 '🔔 알림 소리':'🔔 Notification sound',
 '🙈 자신 숨기기':'🙈 Hide myself',
 '🐰 여행자 목록':'🐰 Travelers',
 '← 메뉴로':'← Menu',
 '대화 닫기':'Close chat',
 '지금 이 별에 없는 여행자예요.':'That traveler is not on this star right now.',
 '이 별의 여행자에게 한 줄로 보여요':'Shown as one line to travelers on this star',
 '로그인하면 한 줄 소개를 남길 수 있어요.':'Log in to leave a one-line intro.',
 '같은 별에 있는 여행자에게 닉네임과 함께 보여요. 비워 두면 소개가 없는 상태로 보여요.':'Shown with your nickname to travelers on the same star. If left empty, it shows as no intro.',
 '실천 기록을 함께 보여 줄지 정해요':'Choose whether to share your action count',
 '로그인하면 실천 기록 공개 여부를 정할 수 있어요.':'Log in to choose whether your action count is shared.',
 '닉네임과 한 줄 소개는 같은 별의 여행자에게 기본으로 보여요. 실천 횟수와 추정 CO₂는 이 설정을 켰을 때만 함께 보여요.':'Your nickname and one-line intro are shown to travelers on the same star by default. Your action count and estimated CO₂ are shown only when this is on.',
 '이 선택은 이 기기에도 저장되어 다음에 착륙할 때 그대로 적용돼요.':'This choice is saved on this device and applies again the next time you land.',
 '이 별의 여행자에게 보일지 정해요':'Choose whether travelers on this star can see you',
 '여행자에게 보이려면 먼저 로그인해 주세요.':'Log in first to be seen by travelers.',
 '🙈 이 별에서 숨기기':'🙈 Hide from this star',
 '👀 다시 보이기':'👀 Show again',
 '숨기면 이 별의 여행자 목록에서 내 토끼와 이름표가 보이지 않아요. 착륙할 때마다 이 기기에 저장한 선택대로 시작해요.':'When hidden, your bunny and name tag disappear from this star’s traveler list. Each landing starts with the choice saved on this device.',
 '한 별에 착륙하면 여기서 보이기·숨기기를 바꿀 수 있어요.':'Land on a star to change whether you are visible or hidden here.',
 '새 메시지가 왔을 때 알려 줘요':'Let you know when a new message arrives',
 '꺼도 새 메시지 배지와 토끼 위 말풍선은 그대로 보여요.':'Even when off, new-message badges and the bubble above the bunny still show.',
 '이 별에서 숨기기로 했어요. 다시 보이기를 켜면 여행자에게 보여요.':'You chose to hide on this star. Turn visibility back on to be seen by travelers.',
  '별에 있는 다른 여행자 토끼를 누르면 그 자리 위에 👋 인사하기·💬 대화 아이콘이 떠요. 인사하기를 누르면 토끼가 손을 흔들고 머리 위 말풍선으로 짧은 인사를 보내요. 대화는 화면 맨 아래 얇은 대화 바에서 이어지고, 말은 토끼 머리 위 말풍선으로도 보여요. 별에 착륙하면 같은 별의 여행자끼리 닉네임·한 줄 소개가 자동으로 서로 보여요.':'Tap another traveler’s bunny on the star and 👋 Say hi · 💬 Chat icons appear above it. Tap Say hi and the bunny waves its hand and sends a short greeting in a speech bubble above its head. Chat continues in the thin chat bar at the very bottom of the screen, and messages also show as bubbles above the bunnies. When you land, travelers on the same star automatically see each other’s nickname and one-line intro.',
  '새 메시지가 오면 화면 아래 대화 바와 토끼 머리 위 말풍선으로 알려 주고, 대화 바를 열지 않았을 때는 짧은 알림과 소리로도 알려 줘요.':'When a new message arrives, it shows in the chat bar at the bottom and in a speech bubble above the bunny’s head. If the chat bar is closed, you also get a short notification and a sound.',

 /* 안내 */
 '쉬어 가는 방법':'How to wander here',
 '게임 안내':'Game guide',
 '우주: 마우스 드래그로 둘러보고 휠로 확대·축소해요. 급하게 이동할 필요 없어요.':'Space: drag to look around and scroll to zoom. No need to rush.',
 '행성을 클릭하면 가까이 다가간 뒤, 착륙 버튼을 누를 수 있어요.':'Click a planet to approach, then press the landing button.',
 '지상: WASD 또는 방향키로 걸어요. 바닥 클릭으로도 이동할 수 있어요.':'On the ground: walk with WASD or the arrow keys. You can also click the ground to move.',
 '별마다 다른 풍경이 있어요. 걸어가면 새로운 지형이 이어져요. Shift 키를 누르면 조금 빨리 걸을 수 있어요.':'Each star has its own scenery, and new terrain continues as you walk. Hold Shift to walk a little faster.',
 '벤치 근처에서 앉기 버튼을 누르거나 그냥 가만히 있어도 돼요.':'Press Sit near a bench, or just stay still.',
 '미션 40개는 각 행성의 카메라 장소에 있어요. 미션 목록에서 미션을 누르면 카메라가 바로 열리고, 토끼는 그 카메라 장소로 걸어가요. 도착하기 전에도 사진을 찍어 인증할 수 있어요. 미션 화면의 산책하기를 누르면 토끼가 찾아가고, 도착하면 인증 화면이 열려요.':'The 40 missions live at camera spots on each planet. Tap a mission in the list to open the camera right away while the bunny walks there. You can photograph and verify even before arriving. Press Walk in the mission screen and the bunny heads over; the verification screen opens on arrival.',
 '사진 인증을 누르면 앱 안에서 카메라가 켜져요. 처음 한 번은 카메라 허용을 눌러 주세요. 지금 이 자리에서 찍은 사진만 인증에 쓰여요.':'Press photo verification and the in-app camera opens. Allow camera access the first time. Only a photo taken right here counts.',
 '사진 인증은 서버 검증을 통과한 경우에만 기록돼요. 확인 전에는 회원 기록을 변경하지 않아요.':'Photo verifications are recorded only after passing server checks. Member records are never changed before confirmation.',
 '반짝이는 수집품을 주워 가방에 모으고, 모은 재료로 내 쉼터를 꾸며보세요.':'Pick up sparkly collectibles into your bag, and use the materials to decorate your corner.',
 '별놀이 🎮에서는 사진 없이 별 안에서 직접 환경 게임을 할 수 있어요. 게임 기록은 이 기기에만 저장되며 실제 CO₂와 포인트는 바꾸지 않아요.':'In Star Play 🎮 you can play eco games right on the star, without a photo. Game results are saved on this device only and do not change your real CO₂ or points.',
 '별에 있는 다른 여행자를 만나려면 화면 아래 🐰 여행자 만나기 버튼을 눌러요. 별에 착륙하면 같은 별의 여행자끼리 닉네임·한 줄 소개가 자동으로 서로 보여요. 숨기고 싶으면 패널의 ‘이 별에서 숨기기’를 누르세요. 가까이 있는 여행자에게는 짧은 인사를 남길 수 있어요.':'To meet other travelers on a star, press the 🐰 traveler button at the bottom. When you land, travelers on the same star automatically see each other’s nickname and one-line intro. To hide, press ‘Hide from this star’ in the panel. You can leave a short greeting for a traveler nearby.',
 '아이템은 이 기기에만 저장되는 별도 꾸미기 기록입니다.':'Items are separate decor data saved on this device only.',
 '새 메시지가 오면 여행자 버튼(🐰)에 숫자 배지가 뜨고, 대화창을 열지 않았을 때는 짧은 알림과 소리로도 알려 줘요. 알림 소리는 여행자 패널에서 끌 수 있어요(배지는 그대로 보입니다).':'When a new message arrives, a number badge appears on the traveler button (🐰), and if the chat is not open you also get a short notification and sound. You can turn the sound off in the traveler panel (badges stay).',
 '위쪽에 보이는 내 닉네임(로그인하기 전에는 로그인 단추)을 누르면 내 정보 화면이 열려요. 로그아웃도 거기서 할 수 있어요.':'Press your nickname at the top (the login button before you log in) to open My Info. You can log out there too.',
 '회사 소개':'About us',
 '개인정보처리방침':'Privacy Policy',
 '이용약관':'Terms of Service',
 '계정 및 데이터 삭제':'Delete account & data',
 '에코퀘스트코리아 유한회사 · 대표 오현지 · 사업자등록번호 773-87-03988':'EcoQuest Korea Co., Ltd. · CEO Hyunji Oh · Business Registration No. 773-87-03988',
 '👤 내 정보 · 로그아웃':'👤 My info · Log out',
 '언어 / Language':'Language',
 '이 브라우저는 음악 재생을 지원하지 않아요':'This browser does not support music playback.',
 '사진을 읽지 못했어요. 다시 찍어 주세요':'Could not read the photo. Please take it again.',
 '사진 파일만 사용할 수 있어요':'Only image files can be used.',
 '12MB 이하의 사진을 선택해 주세요':'Please choose a photo under 12MB.',
 '새로 만난 요정이에요!':'A faerie you just met!',

 /* 엔진 상태 */
 '이 기기는 WebGL을 사용할 수 없어 단순 화면으로 보여요':'This device cannot use WebGL, so a simple view is shown.',
 '행성을 누르면 가까이 다가갈 수 있어요':'Tap a planet to move closer.',
 '쓰레기를 주우러 걸어갈게요':'Walking over to pick up the trash.',
 '천천히 걸어가는 중…':'Walking slowly…',
 '잠시 쉬어 가요.':'Taking a short rest.',
 '다시 산책해요.':'Walking again.',
 '가볍게 걷다가 마음에 드는 장소에 머물러 보세요':'Stroll lightly and pause wherever you like.',

 /* 데이터 오류(화면에 뜰 수 있는 것) */
 '로그인이 필요해요':'Please log in.',
 '서버 응답을 읽을 수 없어요':'Could not read the server response.',
 '인증 실패':'Verification failed',
 '자기 자신에게는 인사를 보낼 수 없어요':'You cannot send a greeting to yourself.',
 '인사말을 한 글자라도 적어 주세요.':'Write at least one character.',
 '인사말을 한 글자라도 적어 주세요':'Write at least one character.',
 '받은 인사를 읽지 못했어요':'Could not load your greetings.',
 '자기 자신에게는 보낼 수 없어요':'You cannot send a message to yourself.',
 '메시지를 한 글자라도 적어 주세요':'Write at least one character.',
 '대화 상대를 확인하지 못했어요':'Could not identify the chat partner.',
 '익명 세션을 만들지 못했어요':'Could not create a guest session.',
 '구글 로그인 결과를 받지 못했습니다':'Did not receive the Google sign-in result.',
 '로그인 모듈 연결에 실패했습니다':'Could not connect the sign-in module.',
 '로그인 요청을 확인하지 못했어요. 앱에서 다시 시도해 주세요':'Could not confirm the sign-in request. Please try again in the app.',
 '로그인 결과를 확인하지 못했어요. 다시 시도해 주세요':'Could not confirm the sign-in result. Please try again.',

 /* 카메라 */
 '사진 인증 촬영':'Photo verification camera',
 '📷 지금 이 자리를 찍어 주세요':'📷 Take a photo right here',
 '촬영 닫기':'Close camera',
 '카메라를 켜는 중이에요…':'Turning on the camera…',
 '화면을 한 번 눌러 주세요':'Tap the screen once',
 '화면이 까맣게 보이면 한 번 눌러 주세요.':'If the screen looks black, tap once.',
 '카메라가 이어서 켜져요.':'The camera will start right after.',
 '지금 이 자리에서 찍은 사진만 인증에 쓰여요':'Only a photo taken right here is used for verification.',
 '카메라 앞뒤 바꾸기':'Switch front/back camera',
 '사진 찍기':'Take photo',
 '카메라 안내':'Camera help',
 '카메라 허용이 필요해요':'Camera permission needed',
 '카메라를 열지 못했어요':'Could not open the camera',
 '지금 이 자리에서 찍은 사진으로만 인증할 수 있어요.':'Only a photo taken right here can be verified.',
 '아래 방법으로 카메라를 켜 주세요.':'Turn on the camera using the steps below.',
 '기본 카메라로 열기':'Open with default camera',
 '권한 허용':'Allow permission',
 '매번 묻지 않게 하려면':'To stop being asked every time',
 '아이폰 (사파리)':'iPhone (Safari)',
 /* 카메라 권한 안내: 문장을 <b> 조각으로 쪼개지 않고 한 줄씩 통째로 번역합니다. */
 '📱 아이폰 (사파리)':'📱 iPhone (Safari)',
 '① 주소창 왼쪽 aA → 웹사이트 설정 → 카메라 허용':'① Tap aA at the left of the address bar → Website Settings → Camera → Allow',
 '② 또는 설정 앱 → Safari → 카메라 → 허용':'② Or go to Settings app → Safari → Camera → Allow',
 '💡 매번 묻지 않게 하려면':'💡 To stop being asked every time',
 '사파리 공유(□↑) → 홈 화면에 추가 후 그 아이콘으로 열면 권한이 유지돼요.':'In Safari, tap Share (□↑) → Add to Home Screen, then open the site from that icon and the permission stays.',
 '🔒 권한 허용':'🔒 Allow permission',
 '① 주소창 왼쪽 자물쇠 아이콘을 눌러요':'① Tap the lock icon on the left of the address bar',
 '② 카메라를 허용으로 바꾸고 새로고침해요':'② Change Camera to Allow, then refresh the page',
 '주소창 왼쪽':'left of the address bar',
 '웹사이트 설정':'Website Settings',
 '허용':'Allow',
 '또는':'or',
 '설정 앱 → Safari → 카메라 → 허용':'Settings app → Safari → Camera → Allow',
 '자물쇠':'lock',
 '아이콘을 눌러요':'tap the icon',
 '카메라를':'camera',
 '으로 바꾸고 새로고침해요':'and refresh the page',
 '사파리':'Safari',
 '공유(□↑)':'Share (□↑)',
 '홈 화면에 추가':'Add to Home Screen',
 '후 그 아이콘으로 열면 권한이 유지돼요.':'then open it from that icon and the permission stays.',

 /* 별놀이(play.js) */
 '별에서 놀아요':'Play on the star',
 '사진 인증 없이 하는 환경 놀이':'Eco games without photo verification',
 '토끼가 별에서 직접 환경을 가꾸는 작은 게임들이에요. 실패해도 괜찮고 언제든 그만둘 수 있어요.':'Little games where the bunny tends the environment on the star. Failing is fine, and you can stop anytime.',
 '다른 행성의 놀이 구경하기':'See games on other planets',
 '새싹빛은 게임 속 기념 기록이에요. 실제 포인트·CO₂·AI 인증에는 영향을 주지 않아요.':'Sproutlights are just a game keepsake. They do not affect points, CO₂, or AI verification.',
 '별에서 직접 하는 작은 환경미션':'A little eco mission you play right on the star',
 '이 게임은 가상의 환경 실천을 다루며 실제 환경 절감량이나 기존 포인트에는 반영되지 않아요.':'This game is a pretend eco activity; it does not count toward real savings or points.',
 '← 다른 놀이 보기':'← Other games',
 '작은 별이 한결 포근해졌어요!':'The little star feels a bit cozier!',
 '한 번 더 돌보기':'Play again',
 '🌱 별에 작은 변화가 생겼어요. 새싹빛 +1':'🌱 A little change came to the star. Sproutlight +1',
 '이 별의 기후에 어울리는 토종 식물을 선택한 다음 빈 땅을 눌러 심어 주세요. 자란 식물을 눌러 물을 줘요.':'Pick a native plant that suits this star’s climate, then tap an empty plot to plant it. Tap a sprout to water it.',
 '어떤 식물을 심어볼까요?':'Which plant shall we try?',
 '먼저 이 별에 맞는 식물을 선택해 주세요.':'Choose a plant that fits this star first.',
 '새싹이 올라왔어요! 한 번 더 눌러 물을 주세요.':'A sprout came up! Tap again to water it.',
 '다시 생각해 볼까요? 어떤 재질인지 살펴보세요.':'Think again? Look closer at what it is made of.',
 '매번 다른 전력이 필요해요. 전력 공급이 필요한 양 이상이면서 과하게 넘치지 않도록 공급원을 켜보세요.':'Each day needs a different amount of power. Turn on sources so the supply meets the need without going over the limit.',
 '🌟 오늘의 전력 공급하기':'🌟 Supply today’s power',
 '필요량보다 부족해요. 조합을 다시 골라보세요.':'That is short of the need. Try another mix.',
 '필요량보다 많아요. 조합을 다시 골라보세요.':'That is more than the need. Try another mix.',
 '꼭 필요한 냉장고·물 끓이기·선풍기는 유지하면서 필요 없는 전기만 꺼보세요.':'Keep the essentials — fridge, boiling water, fan — running, and turn off only the power you do not need.',
 '빈방 조명':'Light in an empty room',
 '아무도 안 보는 TV':'TV nobody is watching',
 '냉장고':'Fridge',
 '필요한 물 끓이기':'Boiling needed water',
 '대기전력 멀티탭':'Standby power strip',
 '선풍기':'Fan',
 '🌱 오늘의 절전 완료':'🌱 Done saving power today',
 '아직 사용량이 많아요. 사용하지 않는 전기부터 꺼봐요.':'Usage is still high. Try turning off what you do not use first.',
 '절약도 중요하지만 필요한 생활 기능은 유지해 주세요.':'Saving matters, but keep the essentials running.',
 '다시 생각해 볼까요? 가능한 한 버리지 않고 고치는 방법을 골라보세요.':'Think again? Choose the way that fixes it instead of tossing it.',
 '🪑 다리가 흔들리는 의자':'🪑 A wobbly chair',
 '🧥 단추가 떨어진 외투':'🧥 A coat missing a button',
 '🔦 건전지가 다 된 손전등':'🔦 A flashlight with dead batteries',
 '새 의자 사기':'Buy a new chair',
 '나사 조이기':'Tighten the screws',
 '그냥 버리기':'Just throw it away',
 '단추 다시 달기':'Sew the button back on',
 '새 외투 사기':'Buy a new coat',
 '태워 없애기':'Burn it',
 '쓰레기통에 버리기':'Throw it in the trash',
 '손전등 버리기':'Toss the flashlight',
 '충전지 확인·교체':'Check or replace the batteries',

 /* 별·아이템 설명 */
 '이끼 숲, 고사리 길, 깊은 나무 그늘':'Mossy forest, fern paths, deep tree shade',
 '분홍 산호와 조개 해변, 잔잔한 푸른 물결':'Pink coral and shell beaches, calm blue water',
 '구름 언덕과 작은 풍차, 끝없는 풀바람':'Cloudy hills, little windmills, endless breeze through the grass',
 '노을빛 집들이 모인 조용한 골목':'Quiet lanes of sunset-lit houses',
 '곡식밭과 과수원, 넓은 피크닉 들판':'Grain fields and orchards, wide picnic meadows',
 '빛나는 광장과 꽃가게, 이웃의 골목':'A glowing square, a flower shop, and neighborly lanes',
 '별무리, 반짝이는 결정과 자정의 호숫길':'Star clusters, sparkling crystals, and a midnight lakeside path',
 '숲을 걷다가 발견한 잎사귀':'A leaf found while walking the forest',
 '물가에서 주운 작은 조개':'A little shell picked up by the water',
 '언덕에 내려앉은 깃털':'A feather that settled on the hill',
 '골목의 작은 선물':'A little gift from the lane',
 '과수원에서 발견한 사과':'An apple found in the orchard',
 '마을길의 꽃':'A flower from the village path',
 '밤길에서 반짝인 조각':'A shard that glinted on the night path',
 '나만의 쉼터에 포근한 돗자리':'A soft mat for your own cozy corner',
 '물결을 닮은 작은 화분':'A little pot that looks like waves',
 '가만히 앉아 있어도 좋은 의자':'A chair that is lovely even just to sit in',
 '별빛이 있는 작은 조명':'A little lamp with starlight',
 'AI 환경 인증을 성공하면 받는 장식':'A decoration for passing AI eco verification',
 '환경 인증을 성공하면 받는 장식':'A decoration for passing eco verification',
 '한 걸음이 바람을 맑게 해요.':'Every step makes the wind a little clearer.',
 '스위치 하나로 별이 잘 보여요.':'One switch off and the stars shine brighter.',
 '버린 것이 다시 태어나는 걸 좋아해요.':'She loves to see discarded things born again.',
 '가방 속에 바다를 담아 왔어요.':'She brought the sea in her bag.',
 '남긴 음식이 없으면 쓰레기도 없어요.':'No leftovers, no waste.',
 '컵 하나가 숲을 조금 더 초록하게 해요.':'One cup makes the forest a little greener.',
 '초록 한 입이 땅을 가볍게 해요.':'A green bite lightens the earth.',
 '아껴 쓴 물은 다시 별로 돌아가요.':'Water saved returns to the stars.',
 '천천히 자라는 걸 기다려 줄래요?':'Will you wait for things to grow slowly?',
 '빨대 없이 마시면 파도가 웃어요.':'When you skip the straw, the waves smile.',
 '좋은 물건은 오래 함께해요.':'Good things stay with us a long time.',
 '나눌수록 마음이 가벼워져요.':'The more you share, the lighter your heart.',
 '오늘 별이 조금 더 반짝여요.':'The star twinkles a little more today.',
 '고맙다고 말하면 별이 대답해요.':'Say thank you, and the stars answer.',
 '안 쓰는 전자도 다시 반짝여요.':'Even unused gadgets shine again.',
 '햇빛과 바람으로 달려요.':'She runs on sunlight and wind.',
 '숲의 새싹을 돌봐요':'Tend the forest sprouts',
 '파도에 떠밀려 온 것들':'Washed in by the waves',
 '바람과 햇살의 하루':'A day of wind and sunlight',
 '포근한 집의 절전 놀이':'Cozy home power-saving game',
 '소풍 뒤의 정리 시간':'Cleanup after the picnic',
 '버리지 말고 고쳐요':'Fix it, don’t toss it',
 '밤의 작은 정원':'Little garden at night',
 '토종 식물을 심고 빗물을 나누어 주세요.':'Plant native species and share the rainwater.',
 '해변에서 주운 물건을 올바른 수거함에 넣어요.':'Sort what the beach washed up into the right bins.',
 '발전량을 조절해 별의 작은 등대에 빛을 공급해요.':'Adjust the power output to light the star’s little lighthouse.',
 '꼭 필요한 생활은 지키면서 전력 사용을 줄여요.':'Cut power use while keeping the essentials running.',
 '남은 음식과 포장재를 올바르게 정리해요.':'Sort leftovers and packaging the right way.',
 '오래된 물건을 차근차근 수리해요.':'Repair old things one step at a time.',
 '밤의 정원에 토종 식물을 심고 물을 주어요.':'Plant native species in the night garden and water them.',
 /* 1.0.4 · 내 지갑(전자영수증 예시) */
 '내 지갑':'My wallet',
 '카드로 결제하면 영수증이 저절로 쌓여요':'Pay by card and your receipts add up on their own',
 '예시 화면':'Demo screen',
 '이번 달 모은 전자영수증':'E-receipts collected this month',
 '탄소중립포인트':'Carbon Neutral Points',
 '탄소 감축(예시)':'Carbon saved (demo)',
 '🔥 3일 연속 영수증':'🔥 3-day receipt streak',
 '☕ 이번 주 커피 3잔':'☕ 3 coffees this week',
 '🌍 지구가 웃어요':'🌍 Earth is smiling',
 '🧾 전자영수증 내역':'🧾 E-receipt history',
 '🧾 전자영수증 받기':'🧾 Get an e-receipt',
 '카드로 결제하면 저절로':'Pay by card and it’s added automatically',
 '○○카페 삼성점':'○○ Café Samsung',
 '○○생협 강남점':'○○ Co-op Gangnam',
 '○○카페 역삼점':'○○ Café Yeoksam',
 '○○베이커리 논현점':'○○ Bakery Nonhyeon',
 '○○카페 대치점':'○○ Café Daechi',
 '지금은 화면 예시예요. 참여 매장에서 카드로 결제하면 승인내역을 받아 전자영수증이 저절로 발급되고 탄소중립포인트 10원이 붙어요.':'This is a demo screen for now. Pay by card at a participating store and the approval comes through, so an e-receipt is issued automatically with ₩10 of Carbon Neutral Points added.',
 '탄소 감축량은 예시예요 — 전자영수증 1건당 0.59gCO2e(한국환경공단 공개 기준)로 계산했고, 공식 기준은 확인 중이에요.':'The carbon savings shown are a demo — worked out at 0.59gCO2e per e-receipt (Korea Environment Corporation public figure). The official standard is still being confirmed.',
 /* 1.0.4 · 오늘의 추천 미션·자동 산책 */
 '🌱 오늘의 추천 미션':'🌱 Today’s pick',
 '바로 하기':'Do it now',
 '함께':'Together',
 '전체 별':'All stars',
 '🐰 자동 산책':'🐰 Auto walk',
 '🐰 오토':'🐰 Auto',
 '⏳ 자동 수확':'⏳ Auto harvest',
 '⏳ 자동 수확 켜짐':'⏳ Auto harvest on',
 '⏳ 자동 수확 시작':'⏳ Auto harvest started',
 '⏳ 자동 수확 중':'⏳ Auto harvest on',
 '자동 수확 켜기':'Turn auto harvest on',
 '자동 수확 끄기':'Turn auto harvest off',
 '⏳ 자동 수확을 켰어요. 토끼가 쓰레기를 주우러 다녀요.':'⏳ Auto harvest is on. The bunny will go around picking up trash for you.',
 '⏳ 자동 수확을 켰어요. 쓰레기가 토끼 가방으로 자석처럼 빨려와요.':'⏳ Auto harvest is on. Trash gets pulled right into the bunny’s bag like a magnet.',
 '켜 두면 주변 쓰레기가 토끼 가방으로 자석처럼 빨려와요. 광고 부스트는 지갑의 자동 수확 카드에서 켜요.':'While on, nearby trash gets pulled into the bunny’s bag like a magnet. Turn on the ad boost from the auto harvest card in your wallet.',
 '자동 수확을 껐어요.':'Auto harvest is off.',
 '🛑 자동 산책 끄기':'🛑 Auto walk off',
 '🐰 자동 산책 켜기':'🐰 Auto walk on',
 '🐰 자동 산책 켜짐':'🐰 Auto walk on',
 '자동 산책 꺼짐':'Auto walk off',
 '🐰 토끼 자동 산책':'🐰 Bunny auto walk',
 '🐰 토끼 자동 산책 켜기':'🐰 Start bunny auto walk',
 '🛑 토끼 자동 산책 끄기':'🛑 Stop bunny auto walk',
 '🐰 토끼 자동 산책을 켰어요. 토끼가 쓰레기를 주우러 다녀요.':'🐰 Bunny auto walk is on. The bunny will go around picking up trash for you.',
 '토끼 자동 산책을 껐어요.':'Bunny auto walk is off.',
 '토끼 자동 산책도 함께 켰어요.':'Bunny auto walk was turned on too.',
 '🪑 벤치에 앉기':'🪑 Sit on the bench',
 '💧 나무에 물 주기':'💧 Water the tree',
 '🚪 문 두드리기':'🚪 Knock on the door',
 '🪑 벤치가 있어요. 앉아서 잠시 쉬어 갈까요?':'🪑 There is a bench. Shall we sit and rest a while?',
 '🌳 나무가 목말라 보여요. 물을 줘 볼까요?':'🌳 The tree looks thirsty. Shall we give it some water?',
 '🚪 아늑한 집이에요. 문을 두드려 볼까요?':'🚪 A cozy house. Shall we knock on the door?',
 '🪑 벤치에 앉아 잠시 쉬어 가요.':'🪑 Sitting on the bench for a little rest.',
 '💧 이 나무는 이미 물을 줬어요. 촉촉해요.':'💧 This tree has already been watered. It is nice and damp.',
 '💧 나무에 물을 줬어요. 잎이 한결 싱그러워졌어요.':'💧 You watered the tree. Its leaves look fresher already.',
 '🚪 문이 또 톡톡. 안에서 작은 그림자가 인사해요.':'🚪 Knock knock again. A little shadow waves from inside.',
 '🚪 문을 톡톡 두드렸어요. 따뜻한 불빛과 작은 토끼가 얼굴을 내밀어요.':'🚪 You knocked on the door. Warm light and a little bunny peek out.',
 '💧 나무가 이슬방울을 선물했어요! 가방에 넣었어요.':'💧 The tree gifted you a dewdrop! It is in your bag now.',
 '잠시 뒤 다시 누르면 사진을 찍을 수 있어요.':'Tap again in a moment to take the photo.',
 '🔄 다시 준비하기':'🔄 Set up again',
 /* 1.0.4 · 작은 별상점 */
 '포인트로 받는 앱 안 아이템':'In-app items you get with points',
 '미션·광고·자동 수확으로 모은 포인트로 꾸미기 아이템을 받아요. 실제 돈은 나가지 않는 앱 안 디지털 아이템이에요.':'Use points gathered from missions, ads, and auto harvest to get decor items. These are in-app digital items — no real money is charged.',
 '기록을 준비하고 있어요…':'Getting your records ready…',
 '기록 불러오기':'Load my records',
 '실천 기록을 불러오고 있어요. 잠시 뒤 다시 열어 보세요.':'Loading your action records. Please open this again in a moment.',
 '💚 내 쉼터에 놓여 있어요':'💚 Placed in your corner',
 '✅ 보유 중 — 가방 > 내 쉼터에서 놓을 수 있어요':'✅ Owned — place it in Bag > My corner',
 '내 쉼터에 놓았어요':'Placed in your corner',
 '포인트로 받지 못했어요. 잠시 뒤 다시 시도해 주세요.':'Could not get it with points. Please try again in a moment.',
 '포인트는 현금으로 바꿀 수 없고 앱 안 디지털 아이템에만 써요. 쿠폰·실물 교환은 준비 중이에요.':'Points cannot be exchanged for cash and are only used for in-app digital items. Coupons and physical rewards are coming later.',
 '별빛이 반짝이는 돗자리 — 내 쉼터에 놓을 수 있어요':'A mat that sparkles with starlight — you can place it in your corner',
 '은은한 달빛으로 쉼터를 밝혀 주는 조명':'A lamp that lights your corner with soft moonlight',
 '폭신한 구름처럼 생긴 의자':'A chair shaped like a fluffy cloud',
 '작은 별상점에서 포인트로 받는 돗자리':'A mat from the Little star shop, received with points',
 '작은 별상점에서 포인트로 받는 조명':'A lamp from the Little star shop, received with points',
 '작은 별상점에서 포인트로 받는 의자':'A chair from the Little star shop, received with points',
 '목마른 나무에 물을 주고 받은 고마운 이슬':'A thankful drop of dew from watering a thirsty tree',
 /* 1.0.4 · 미션 보상 카드(광고·자동 수확) */
 '📺 광고 보고 포인트 받기':'📺 Watch an ad for points',
 '잠시 뒤 모은 포인트와 추정 CO₂ 감축량이 함께 보여요.':'Your points and estimated CO₂ saved will show here in a moment.',
 '광고를 끝까지 보지 않고 닫으면 포인트는 들어가지 않아요. 포인트는 앱 안 상점 아이템에만 쓸 수 있어요. (포인트 환산 CO₂는 추정치예요)':'If you close the ad before the end, no points are added. Points can only be used for in-app shop items. (The CO₂ equivalent is an estimate.)',
 '잠시만 기다려 주세요…':'Please wait a moment…',
 '잠시 뒤 다시 시도해 주세요.':'Please try again in a moment.',
 '광고를 불러오고 있어요…':'Loading the ad…',
 '오늘은 다 받았어요 — 내일 다시 만나요':'That’s all for today — see you tomorrow',
 '⏳ 자동 수확 부스트':'⏳ Auto-harvest boost',
 '지금은 꺼져 있어요. 켜 두면 앱을 다시 열 때마다 그동안 쌓인 별빛 포인트가 들어와요.':'It is off right now. Leave it on and, each time you reopen the app, the starlight points saved up in the meantime will arrive.',
 '켜져 있어요':'On',
 '광고 보상':'Ad reward',
 '포인트 적립에 실패했어요':'Could not add your points.',
 '광고 모듈을 찾지 못했어요':'Could not find the ad module.',
 '광고 동의가 필요해요':'Ad consent is needed.',
 '광고 보상은 뽀송별 앱(안드로이드·아이폰)에서 볼 수 있어요.':'Ad rewards are available in the Puffstar app (Android · iPhone).',
 '광고를 끝까지 보면 포인트를 받을 수 있어요.':'Watch the ad to the end to get your points.',
 '광고를 볼 수 없어요.':'Ads are not available right now.',
 '지금은 광고를 불러올 수 없어요. 잠시 뒤 다시 시도해 주세요.':'Could not load an ad right now. Please try again in a moment.',
 '광고는 봤어요. 포인트 적립이 잠시 밀려서 다음에 다시 확인할게요.':'You watched the ad. Adding your points is delayed, so we’ll check again next time.',
 '📱 앱(안드로이드·아이폰)에서 광고를 보면 자동 수확 부스트를 켤 수 있어요.':'📱 In the app (Android · iPhone), watch an ad to turn on auto-harvest boost.',
 '지금은 기록을 준비하지 못했어요. 잠시 뒤 다시 시도해 주세요.':'Could not get your records ready right now. Please try again in a moment.',
 /* 1.0.4 · 이메일 연결·기록·인증(추가) */
 '이메일 연결 (선택)':'Link email (optional)',
 '기록 지키기':'Keep my records',
 '지금 이 기기에 저장된 기록을 이메일 계정에 그대로 연결해요. 폰을 바꾸거나 다시 깔아도 기록이 남아요.':'Link the records saved on this device to your email account. They will stay even if you change phones or reinstall the app.',
 '이메일 연결하기':'Link email',
 /* 2026-12-29 · 간편 소셜 로그인(구글·카카오·Apple) */
 'Google로 계속하기':'Continue with Google',
 '카카오로 계속하기':'Continue with Kakao',
 'Apple로 계속하기':'Continue with Apple',
 '또는 이메일로':'Or with email',
 '간편 로그인 · 이메일':'Quick sign-in · Email',
 'Google은 지금 기록에 그대로 연결돼요. 카카오는 카카오 계정으로 로그인돼요(지금 기록은 아래 이메일 연결로 지킬 수 있어요).':'Google links to your records right here. Kakao signs in to your Kakao account (use email link below to keep these records).',
 /* 2026-12-30 · deel. 스타일 로그인 첫 화면 */
 'Google은 지금 기록에 그대로 연결돼요.':'Google links to your records right here.',
 '이메일로 시작하기':'Start with email',
 'Google로 이동하는 중…':'Opening Google…',
 'Apple로 이동하는 중…':'Opening Apple…',
 '지금 이 기기의 기록에 그대로 연결돼요. 폰을 바꿔도 기록이 남아요.':'Links to the records on this device right here. They stay even if you change phones.',
 '로그인에 문제가 있나요?':'Trouble logging in?',
 '문의하기':'Contact us',
 '← 다른 방법으로':'← Other ways',
 '작은 하루가 포근해지는 별':'A star that makes your day cozier',
 '카카오 계정으로 로그인했어요':'Signed in with Kakao',
 'Apple 계정으로 로그인했어요':'Signed in with Apple',
 '애플 로그인은 준비 중이에요.':'Apple sign-in is not ready yet.',
 '지금은 이 로그인을 쓸 수 없어요. info@eco-quest.kr로 알려 주세요.':'This sign-in is not available right now. Please let us know at info@eco-quest.kr.',
 '로그인 주소가 아직 허용되지 않았어요. info@eco-quest.kr로 알려 주세요.':'This sign-in address is not allowed yet. Please let us know at info@eco-quest.kr.',
 '같은 이메일로 다른 방법으로 가입된 계정이 있어요. 그 방법으로 로그인해 주세요.':'An account with this email already exists with another sign-in method. Please sign in that way.',
 '이미 다른 계정에 연결된 계정이에요. 기존 계정으로 로그인했어요.':'This account is already linked elsewhere. Signed in with the existing account.',
 '로그인 정보를 확인하지 못했어요. 다시 시도해 주세요.':'Could not verify the sign-in details. Please try again.',
 '간편 로그인을 마치지 못했어요. 잠시 뒤 다시 시도해 주세요.':'Could not finish the quick sign-in. Please try again in a moment.',
 '연결하는 중…':'Linking…',
 '기존 계정으로 로그인하기':'Log in with an existing account',
 '기존 계정으로 로그인하면 이 기기의 익명 기록은 옮겨지지 않아요.':'Logging in with an existing account will not move the anonymous records on this device.',
 '이 기기에만 저장 중 · 이메일 연결하면 기기를 바꿔도 남아요.':'Saved on this device only · Link an email to keep it when you switch phones.',
 '이메일을 연결했어요. 이제 기기를 바꿔도 기록이 남아요.':'Email linked. Your records will stay even if you change devices.',
 '👤 내 정보':'👤 My info',
 '기록을 준비하지 못했어요. 잠시 뒤 다시 시도해 주세요.':'Could not get your records ready. Please try again in a moment.',
 '기록을 이 화면에 담아 두고 있어요. 조금 뒤 다시 저장할게요.':'Keeping your progress on this screen for now. I’ll try saving again shortly.',
 '기록 연결이 끊겼어요. 잠시 뒤 다시 착륙해 보세요.':'The record connection dropped. Please try landing again in a moment.',
 '잠시만요, 기록을 준비하고 있어요…':'Just a moment, getting your records ready…',
 '준비하기':'Set up',
 '응답이 오지 않아요. 잠시 뒤 다시 시도해 주세요.':'No response. Please try again in a moment.',
 '로그인 준비가 오래 걸려요. 인터넷 연결을 확인하고 다시 시도해 주세요.':'Sign-in is taking a long time to get ready. Please check your internet connection and try again.',
 '로그인 응답이 오지 않아요. 인터넷 연결을 확인하고 다시 시도해 주세요.':'Sign-in is not responding. Please check your internet connection and try again.',
 '회원가입 준비가 오래 걸려요. 인터넷 연결을 확인하고 다시 시도해 주세요.':'Sign-up is taking a long time to get ready. Please check your internet connection and try again.',
 '가입 응답이 오지 않아요. 인터넷 연결을 확인하고 다시 시도해 주세요.':'Sign-up is not responding. Please check your internet connection and try again.',
 '지금은 기록을 저장할 수 없어요. 잠시 뒤 다시 시도해 주세요.':'Records cannot be saved right now. Please try again in a moment.',
 '기록을 준비하는 데 오래 걸려요. 인터넷 연결을 확인하고 다시 시도해 주세요.':'Getting your records ready is taking a long time. Please check your internet connection and try again.',
 '연결 준비가 오래 걸려요. 인터넷 연결을 확인하고 다시 시도해 주세요.':'Linking is taking a long time to get ready. Please check your internet connection and try again.',
 '이미 이메일이 연결돼 있어요.':'An email is already linked.',
 '연결 응답이 오지 않아요. 인터넷 연결을 확인하고 다시 시도해 주세요.':'Linking is not responding. Please check your internet connection and try again.',
 '이미 쓰는 이메일이에요. 기존 계정으로 로그인할 수 있지만, 이 기기의 익명 기록은 옮겨지지 않아요.':'That email is already in use. You can log in with the existing account, but the anonymous records on this device will not move over.',
 '로그인 결과 주소를 읽지 못했어요':'Could not read the sign-in result address.',
 '🌳':'🌳',
 /* 2026-12-29 · 걷기·운동 적립 '걸음 별빛' */
 '오늘':'Today',
 '걸음':'Steps',
 '오늘 걸음':'Today’s steps',
 '걸음 적립':'Step rewards',
 '걸어서 모으는 별빛 포인트':'Starlight points from your steps',
 '🚶 걸음 적립':'🚶 Step rewards',
 '쓰레기 5개':'5 pieces of trash',
 '한 바퀴':'a full round',
 '달성 · 2배까지 받았어요':'Reached · double received',
 '📱 걸음 세기':'📱 Count steps',
 '이 화면을 켜 둔 동안만 휴대폰 움직임으로 걸음을 근사로 세어요. 정확한 걸음 수는 휴대폰 건강 앱에서 직접 넣어 주세요.':'While this screen is open, steps are estimated from your phone’s motion. For exact counts, enter them from your phone’s health app.',
 '걸음 세기 시작':'Start counting steps',
 '걸음 세기 그만두기':'Stop counting steps',
 '이 기기에서는 움직임 센서로 걸음을 셀 수 없어요. 아래에 오늘 걸음 수를 직접 넣어 주세요.':'This device cannot count steps with the motion sensor. Enter today’s step count below.',
 '✍️ 오늘 걸음 수 직접 넣기':'✍️ Enter today’s steps',
 '오늘 걸음 수':'Today’s steps',
 '예: 6200':'e.g. 6200',
 '저장하고 적립':'Save & claim',
 '휴대폰 건강 앱(애플 건강·삼성 헬스 등)에 보이는 오늘 걸음 수를 넣어 주세요. 하루 30,000걸음까지 반영돼요.':'Enter today’s step count shown in your phone’s health app (Apple Health, Samsung Health, etc.). Up to 30,000 steps a day are counted.',
 '보상은 하루 한 번, 5,000걸음 +1P · 10,000걸음 +2P예요. 앱에서 광고를 보면 각각 2배로 받을 수 있어요. 포인트는 현금으로 바꿀 수 없고 앱 안 아이템에만 써요. 걸음 수는 기기가 신고한 값으로 적립돼요.':'Rewards are once a day: 5,000 steps +1P · 10,000 steps +2P. In the app, watch an ad to double each one. Points cannot be exchanged for cash and are only used for in-app items. Rewards are based on the step count reported by your device.',
 '걸음 수를 숫자로 넣어 주세요.':'Please enter the number of steps.',
 '걸음 세기를 시작해요. 휴대폰을 들고 걸어 보세요.':'Step counting started. Hold your phone and walk.',
 '걸음 세기를 멈췄어요.':'Step counting stopped.',
 '걸음 센서 권한을 허용해야 걸음을 셀 수 있어요.':'Allow motion access to count your steps.',
 '이 기기에서는 걸음 센서를 쓸 수 없어요. 직접 입력으로 넣어 주세요.':'The step sensor is not available on this device. Please enter your steps manually.',
 '걸음을 기록하지 못했어요. 잠시 뒤 다시 시도해 주세요.':'Could not save your steps. Please try again in a moment.',
 '인증 상태를 확인해 주세요. 잠시 뒤 다시 시도해 주세요.':'Please check your sign-in. Try again in a moment.',
 '광고는 봤어요. 2배 보상 적립이 잠시 밀려서 다음에 다시 확인할게요.':'You watched the ad. Adding the double reward is delayed, so we’ll check again next time.',
 '걸음 적립: 미션 목록의 ‘🚶 걸음 적립’에서 오늘 걸음 수를 직접 넣거나 화면을 켜 둔 동안 센 걸음으로 5,000걸음 +1P·10,000걸음 +2P를 받아요. 앱에서 광고를 보면 2배가 돼요.':'Step rewards: open ‘🚶 Step rewards’ in the mission list, enter today’s steps or count them while the screen is on, and get 5,000 steps +1P · 10,000 steps +2P. In the app, watch an ad to double it.',
 /* 2027-01-01 · 팀 걷기(1.2.0) */
 '👥 팀 걷기':'👥 Team walk',
 '최대 50명이 오늘 걸음을 합쳐 10k·20k·30k·40k·50k 구간마다 +1P를 받아요.':'Up to 50 people add their steps together and earn +1P at each 10k · 20k · 30k · 40k · 50k team tier.',
 '모임 이름':'Team name',
 '예: 서울 산책 모임':'e.g. Seoul walking club',
 '이름 수정':'Edit name',
 '저장':'Save',
 '모임 이름은 2~20자로 지어 주세요.':'Team names must be 2–20 characters.',
 '모임 이름은 2~20자로 지어 주세요':'Team names must be 2–20 characters.',
 '방장만 모임 이름을 바꿀 수 있어요':'Only the team owner can change the name.',
 '모임 이름을 바꿨어요.':'Team name changed.',
 '모임 이름을 바꾸지 못했어요. 잠시 뒤 다시 시도해 주세요.':'Could not change the team name. Please try again in a moment.',
 '팀 코드 6자리':'6-character team code',
 '합류':'Join',
 '팀 만들기':'Create a team',
 '팀을 만들면 초대 링크를 복사해 친구에게 보낼 수 있어요. 링크로 들어오면 바로 합류돼요.':'Once you create a team, copy the invite link and send it to friends. Opening the link joins them right away.',
 '오늘 함께 걸은 걸음 수':'Steps we walked together today',
 '팀 보상':'Team rewards',
 '하루 최대 +5P':'Up to +5P a day',
 '내 팀':'My team',
 '팀원 걸음 수가 내 보상에 더해져요':'Your teammates’ steps add to your rewards',
 '🔗 초대 링크 복사':'🔗 Copy invite link',
 '📤 공유':'📤 Share',
 '팀 나가기':'Leave team',
 '한 번 더 누르면 나가요':'Tap again to leave',
 '오늘 함께 걸음을 모으고 있어요. 팀원이 걸으면 여기에 바로 보여요.':'Gathering today’s team steps. When a teammate walks, it shows up here right away.',
 '🎁 오늘 +1P 받기':'🎁 Claim +1P today',
 '지금은 기록을 준비하지 못했어요. 잠시 뒤 다시 시도해 주세요.':'Could not get your records ready. Please try again in a moment.',
 '👥 팀을 만들었어요! 초대 링크를 복사해 친구에게 보내 보세요.':'👥 Team created! Copy the invite link and send it to friends.',
 '팀 코드를 확인해 주세요.':'Please check the team code.',
 '이미 이 팀에 들어 있어요.':'You are already in this team.',
 '이미 다른 팀에 속해 있어요. 먼저 팀을 나간 뒤 초대 링크를 다시 열어 주세요.':'You are already in another team. Leave it first, then open the invite link again.',
 '팀에서 나왔어요. 오늘 받은 보상은 그대로 남아 있어요.':'You left the team. Rewards you already claimed today stay with you.',
 '광고를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.':'Could not load the ad. Please try again in a moment.',
 '광고를 끝까지 보면 +1P를 더 받을 수 있어요.':'Watch the ad to the end to get +1P more.',
 '이미 받은 2배 보상이에요.':'You already received this double reward.',
 '+1P! 📺 팀 보상 2배':'+1P! 📺 Team reward doubled',
 '광고를 봤어요! 팀 보상 +1P를 더 받았어요.':'Ad watched! You got +1P more team reward.',
 '팀 초대 링크를 복사했어요! 친구에게 붙여넣어 보내 주세요.':'Team invite link copied! Paste it and send it to a friend.',
 '링크를 복사하지 못했어요. 길게 눌러 직접 복사해 주세요.':'Could not copy the link. Press and hold to copy it yourself.',
 '뽀송별 팀 걷기':'Puffstar team walk',
 '팀을 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.':'Could not create the team. Please try again in a moment.',
 '팀에 합류하지 못했어요. 잠시 뒤 다시 시도해 주세요.':'Could not join the team. Please try again in a moment.',
 '팀을 나가지 못했어요. 잠시 뒤 다시 시도해 주세요.':'Could not leave the team. Please try again in a moment.',
 '박수를 보내지 못했어요. 잠시 뒤 다시 시도해 주세요.':'Could not send the clap. Please try again in a moment.',
 '팀 보상을 받지 못했어요. 잠시 뒤 다시 시도해 주세요.':'Could not claim the team reward. Please try again in a moment.',
 '팀원':'teammate',
 /* 2027-01-01 · 건강 앱 자동 연동(1.2.0) */
 '⌚ 건강 앱 자동 연동':'⌚ Health app auto-sync',
 '건강 앱 연동하기':'Connect health app',
 '지금 불러오기':'Load now',
 '지금은 웹이에요. 앱(아이폰·안드로이드)에서는 애플 건강·Health Connect의 오늘 걸음을 자동으로 불러와요.':'You are on the web now. In the app (iPhone · Android), today’s steps are loaded automatically from Apple Health or Health Connect.',
 '이 앱 버전에서는 건강 앱 연동을 아직 준비 중이에요. 아래에 오늘 걸음 수를 직접 넣어 주세요.':'Health app sync is not ready in this app version yet. Please enter today’s steps below.',
 '애플 건강·Health Connect 와 연결하면 오늘 걸음을 자동으로 불러와요.':'Connect Apple Health or Health Connect to load today’s steps automatically.',
 '연결됨 · 오늘 걸음을 불러오고 있어요':'Connected · loading today’s steps',
 '오늘 아직 걸음 기록이 없어요. 휴대폰을 들고 걸어 보세요.':'No step records for today yet. Pick up your phone and take a walk.',
 '건강 앱에 오늘 걸음 기록이 아직 없어요.':'Your health app has no steps recorded for today yet.',
 '건강 앱에서 걸음을 불러오지 못했어요. 권한을 허용했는지 확인해 주세요.':'Could not load steps from the health app. Please check that access is allowed.',
 '이 앱 버전에서는 건강 앱 연동을 아직 준비 중이에요.':'Health app sync is not ready in this app version yet.',
 '건강 앱 권한을 허용해야 걸음을 불러올 수 있어요. 휴대폰 설정에서 뽀송별의 건강 접근을 켜 주세요.':'Allow health access to load your steps. Turn on Puffstar’s health access in your phone settings.',
 /* 2027-01-01 · 쓰레기 줍깅 한 바퀴 보상 · 연결 끊김 안내(1.2.0) */
 '🗑️ 한 바퀴 다 주웠어요! 오늘 줍깅 광고 보상은 다 받았어요. 내일 다시 받아요.':'🗑️ Round complete! You have received all of today’s plogging ad rewards. Come back tomorrow.',
 '연결이 잠시 끊겼어요. 다시 불러와 주세요.':'The connection dropped for a moment. Please try again.',
 '응답이 오지 않아요. 잠시 뒤 다시 시도해 주세요.':'No response. Please try again in a moment.',
 '오늘은 쓰레기 줍깅 보상을 다 받았어요. 내일 다시 만나요.':'You have received all of today’s plogging rewards. See you tomorrow.',
 /* 2026-12-29 · 포인트 기프티콘 교환(aicon) */
 '🎁 포인트로 기프티콘 교환':'🎁 Trade points for gift cards',
 '모은 포인트로 기프티콘을 받을 수 있어요':'Use your points for gift cards',
 '🎁 기프티콘 교환하기':'🎁 Exchange for a gift card',
 '기프티콘 교환':'Gift card exchange',
 '모은 포인트로 받는 기프티콘':'Gift cards you can get with your points',
 '테스트 모드로 동작 중이에요 — 지금 받는 번호는 실제 매장에서 쓸 수 없는 시험용 번호예요.':'Running in test mode — codes issued now are test codes that cannot be used in stores.',
 '지금은 기프티콘 교환을 준비하고 있어요. 조금 뒤 다시 열어 주세요.':'Gift card exchange is being prepared. Please open this again in a moment.',
 '기프티콘 목록을 불러오고 있어요…':'Loading gift cards…',
 '기프티콘 목록을 불러오지 못했어요.':'Could not load gift cards.',
 '다시 불러오기':'Try again',
 '교환':'Exchange',
 '교환하고 있어요…':'Exchanging…',
 '네, 교환할게요':'Yes, exchange',
 '취소':'Cancel',
 '교환한 뒤에는 취소하거나 포인트로 되돌릴 수 없어요.':'Once exchanged, it cannot be cancelled or returned to points.',
 '준비 중':'Coming soon',
 '기록 필요':'Sign in first',
 '오늘 한도 초과':'Daily limit reached',
 '이 달 한도 초과':'Monthly limit reached',
 '포인트 부족':'Not enough points',
 '복사':'Copy',
 '사용 안내 보기':'View usage details',
 '기프티콘을 받았어요!':'You got your gift card!',
 '기프티콘 번호를 복사했어요':'Gift card number copied',
 '🎁 기프티콘을 받았어요! 번호를 확인해 주세요.':'🎁 You got a gift card! Check the number.',
 '내 교환 내역':'My exchanges',
 '아직 교환한 기프티콘이 없어요.':'You have not exchanged any gift card yet.',
 '확인 중':'Checking',
 '발급 실패 · 포인트를 돌려드렸어요':'Issue failed · points refunded',
 '발급 결과를 확인하고 있어요. 잠시 뒤 교환 내역에서 다시 확인해 주세요.':'We are checking the issue result. Please look again in My exchanges in a moment.',
 '인터넷 연결을 확인해 주세요. 교환이 됐는지는 잠시 뒤 내역에서 다시 확인해 주세요.':'Please check your internet connection. Check My exchanges in a moment to see if the exchange went through.',
 '교환하지 못했어요. 잠시 뒤 다시 시도해 주세요.':'Could not exchange. Please try again in a moment.',
 '포인트는 현금으로 환불되지 않아요. 교환이 끝난 기프티콘은 취소·환불·재발급이 안 돼요(발급 실패 시 포인트는 자동으로 돌려드려요).':'Points cannot be refunded for cash. Exchanged gift cards cannot be cancelled, refunded, or reissued (points are returned automatically if issuing fails).',
 '유효기간 안에 사용해야 해요.':'Use it within its validity period.',
 '🛍️ 다이소 모바일금액권 1천원 · 1,000P':'🛍️ Daiso Mobile Gift Card ₩1,000 · 1,000P',
 '🛍️ 다이소 모바일금액권 3천원 · 3,000P':'🛍️ Daiso Mobile Gift Card ₩3,000 · 3,000P',
 '💄 올리브영 모바일 금액권 3천원 · 3,000P':'💄 Olive Young Mobile Gift Card ₩3,000 · 3,000P',
 '🏪 CU 모바일상품권 3,000원 · 3,000P':'🏪 CU Mobile Gift Card ₩3,000 · 3,000P',
 '☕ 투썸플레이스 5천원권 · 5,000P':'☕ Twosome Place ₩5,000 Gift Card · 5,000P',
 '⚡ GS차지비 모바일 충전권 5,000원권 · 5,000P':'⚡ GS ChargEV Mobile Charging Voucher ₩5,000 · 5,000P',
 '🥗 샐러디 5천원권 · 5,000P':'🥗 Salady ₩5,000 Gift Card · 5,000P',
 '💄 올리브영 1만원권 · 10,000P':'💄 Olive Young ₩10,000 Gift Card · 10,000P',
 '🛍️ 다이소 모바일금액권 1만원 · 10,000P':'🛍️ Daiso Mobile Gift Card ₩10,000 · 10,000P',
 '☕ 투썸플레이스 1만원권 · 10,000P':'☕ Twosome Place ₩10,000 Gift Card · 10,000P',
 /* 2026-12-31 · 친구 초대 링크(지갑 화면 안) */
 '📋 링크 복사':'📋 Copy link',
 '📤 공유하기':'📤 Share',
 '초대 링크를 준비하고 있어요…':'Preparing your invite link…',
 '초대 링크를 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.':'Could not create your invite link. Please try again in a moment.',
 '다시 시도':'Try again',
 '초대 링크를 복사했어요! 친구에게 붙여넣어 보내 주세요.':'Invite link copied! Paste it and send it to a friend.',
 '링크를 복사하지 못했어요. 길게 눌러 직접 복사해 주세요.':'Could not copy the link. Press and hold to copy it yourself.',
 '공유 창을 열 수 없어 링크를 복사했어요. 친구에게 붙여넣어 보내 주세요.':'The share sheet is not available, so the link was copied. Paste it and send it to a friend.',
 '초대한 사람과 초대받은 친구 모두 첫 미션 1회에 한 번만 받을 수 있고, 자기 자신은 초대할 수 없어요.':'Both of you can get it only once, on the first mission, and you cannot invite yourself.',
 '초대 링크를 확인했어요. 초대 보상은 첫 미션을 하는 새 친구에게만 드려요.':'Invite link checked. The invite reward is only for new friends on their first mission.',
 '내 초대 링크로는 보상을 받을 수 없어요.':'You cannot get a reward from your own invite link.',
 '초대 코드를 찾을 수 없어요.':'Could not find that invite code.',
 /* 1.6.0(2027-01-02) · 🏡 내 집(아늑한 토끼집) */
 '🏡 내 집':'🏡 My Cozy House',
 '🏡 내 집에 놀러 가기':'🏡 Visit my cozy house',
 '🏡 내 집 들어가기':'🏡 Enter my cozy house',
 '🏡 우리 집 지붕이 보여요. 문을 열어 볼까요?':'I can see our little roof. Shall we open the door?',
 '🛠️ 꾸미기':'🛠️ Decorate',
 '🛠️ 내 집 꾸미기':'🛠️ Decorate my house',
 '✕ 닫기':'✕ Close',
 '🍚 포만감':'🍚 Fullness',
 '💛 기분':'💛 Mood',
 '물 한 잔':'Glass of water',
 '쑥 허브티':'Mugwort tea',
 '고구마 라떼':'Sweet potato latte',
 '당근 도시락':'Carrot lunchbox',
 '별사탕 경단':'Starcandy dango',
 '특식 도시락':'Special lunchbox',
 '무료':'Free',
 '광고 보고 받기':'Watch ad',
 '오늘 완료 · 내일 다시':'Done today · back tomorrow',
 '오늘은 여기까지! 내일 또 먹자.':"That's all for today! Let's eat again tomorrow.",
 '📱 앱에서 광고를 보면 특식 도시락을 받을 수 있어요.':'📱 In the app, watch an ad to get the special lunchbox.',
 /* 1.6.0 · 별빛 전용 재화 + 친구 초대 500 별빛 */
 '🔐 Google / Apple 로그인하고 친구 초대하기':'🔐 Sign in with Google / Apple to invite friends',
 /* 1.6.0 · 게스트 → Google / Apple 로그인 유도 */
 '포인트를 받으려면 Google / Apple 로그인을 해 주세요. 게스트로 쌓은 포인트는 기기를 바꾸면 사라져요.':'Please sign in with Google or Apple to earn points. Points earned as a guest disappear if you change devices.',
 '출석체크는 Google / Apple 로그인 후 받을 수 있어요. 게스트 포인트는 기기를 바꾸면 사라져요.':'Check-in rewards need a Google or Apple sign-in. Guest points disappear if you change devices.',
 '기프티콘 교환은 Google / Apple 로그인 후 할 수 있어요. 게스트 포인트로는 교환할 수 없어요.':'Gift card exchange needs a Google or Apple sign-in. Guest points cannot be exchanged.',
 '광고 보상을 받으려면 Google / Apple 로그인을 해 주세요. 게스트로 받은 포인트는 기기를 바꾸면 사라져요.':'Please sign in with Google or Apple to get ad rewards. Points earned as a guest disappear if you change devices.',
 /* 1.6.0 · 간단해진 내 지갑(토스 스타일) */
 '내 포인트':'My points',
 '🧾 전자영수증 · 준비 중':'🧾 E-receipt · coming soon',
 /* 1.6.1 · 별빛 전용 재화 제거 → 내 포인트(P) 하나로 통합 · 친구 초대 +500P · 최대 5명 */
 '내 포인트(P) · 1P = 1원':'My points (P) · 1P = ₩1',
 '내 포인트(P)':'My points (P)',
 '1P = 1원 · 기프티콘 교환과 내 집 음식·꾸미기에 써요':'1P = ₩1 · use it for gift cards, cozy house food and decor',
 '친구 초대는 Google / Apple 로그인 후 할 수 있어요. 초대 보상 +500P도 로그인한 계정에 쌓여요.':'Friend invites need a Google or Apple sign-in. The +500P reward is saved to your signed-in account.',
 '포인트가 부족해요. 친구를 초대하면 +500P를 받을 수 있어요.':'Not enough points. Invite a friend to earn +500P.',
 'Google / Apple 로그인 후 포인트로 먹을 수 있어요.':'Sign in with Google or Apple to feed with points.',
 '포인트로 먹지 못했어요. 잠시 뒤 다시 시도해 주세요.':'Could not feed with points. Please try again in a moment.',
 '내 포인트 — 토끼집 음식·꾸미기에 쓰는 포인트(1P=1원 · 기프티콘 교환 가능)':'Points — for cozy house food and decor (1P = ₩1, also good for gift cards)',
 '🪙 포인트(1P=1원)는 미션·광고·출석·친구 초대(+500P, 최대 5명)로 모아요. 기프티콘 교환과 내 집 음식·꾸미기, 펫·옷장에 쓸 수 있어요.':'🪙 Points (1P = ₩1) come from missions, ads, check-ins and friend invites (+500P, up to 5 friends). Use them for gift cards, cozy house food and decor, pets and wardrobe.',
 '끝까지 보지 않고 닫으면 포인트가 들어오지 않아요.':'If you close the ad early, no points are given.',
 '추정 CO₂ 감축량은 참고값이에요.':'Estimated CO₂ reduction is for reference only.',
 '오늘 광고 보상을 모두 받았어요. 내일 다시 만나요!':'You have received all ad rewards for today. See you tomorrow!',
 '광고는 연속으로 보지 말고 잠시 뒤 다시 시도해 주세요.':'Please wait a moment before watching another ad.',
 /* 1.7.0 별 상점 · 쓰레기 재고 · 가구/재료 교환 */
 '쓰레기로 가구와 재료를 바꾸는 별 상점':'A star shop where trash becomes furniture and crafting materials',
 '보유 쓰레기':'Trash in stock',
 '한 바퀴를 다 주워도 쓰레기는 0으로 사라지지 않아요. 별을 걸으며 모은 쓰레기가 계속 쌓여요.':'Trash never resets to 0 when you finish a round. Everything you pick up on the stars keeps piling up.',
 '🛋️ 가구 교환':'🛋️ Trade furniture',
 '♻️ 재료 교환':'♻️ Trade materials',
 '전체 가구':'All furniture',
 '마음에 드는 가구를 고르면 쓰레기가 차감되고, 고른 가구는 바로 내 집에 놓여요. 내 집 꾸미기에서 언제든 자리를 옮기거나 치울 수 있어요.':'Pick a piece you like, spend trash, and it goes straight into your cozy house. You can move or put it away anytime from Decorate.',
 '쓰레기 2~3개를 바꾸면 기존 제작 재료 1개가 돼요. 바꾼 재료는 🏡 내 집 > 🛠️ 꾸미기에서 꽃무늬 돗자리·바다빛 화분·나무 의자·밤하늘 조명을 만드는 데 써요.':'Trade 2–3 pieces of trash for 1 crafting material. Use the materials in 🏡 My Cozy House > 🛠️ Decorate to craft the floral mat, sea-colored pot, wooden chair and night-sky lamp.',
 '바꾼 재료는 내 집 꾸미기 목록에 바로 보여요. 재료가 모이면 ✨ 재료로 만들기 버튼이 켜져요.':'Your new materials show up right away in the cozy house decor list. Once you have enough, the ✨ Craft from materials button turns on.',
 '🏡 내 집에서 꾸미기':'🏡 Decorate my cozy house',
 '🏡 바로 내 집에 놓기':'🏡 Place in my cozy house',
 '🏡 내 집에 놓임 · 치우기':'🏡 In your house · put away',
 '🛍️ 상점 들어가기':'🛍️ Enter the shop',
 '🛍️ 큰 상점이에요. 쓰레기로 가구와 재료를 바꿔 볼까요?':'🛍️ A big shop! Trade your trash for furniture and materials.',
 '🗑️ 보유 쓰레기':'🗑️ Trash in stock',
 '한 바퀴를 완주해도 0으로 사라지지 않고 계속 쌓이는':'keeps piling up even after a round ends, never resetting to 0',
 '내 집 꾸밈 자리가 가득 찼어요. 내 집에서 하나를 치우고 놓아 주세요.':'Your cozy house is full. Put one item away and place this one.',
 '쓰레기가 조금 더 필요해요. 별을 걸으며 모아 보세요.':'You need a little more trash. Keep walking the stars to collect some.',
 /* 2.0 3D 내 집 · 별별 특색 활동 · 점원 NPC 대화 */
 '가구 꾸미기':'Furniture options',
 '↻ 90° 회전':'↻ Rotate 90°',
 '↩️ 치우기':'↩️ Put away',
 '선택 해제':'Deselect',
 '가구를 방에서 치웠어요. 꾸미기에서 다시 놓을 수 있어요.':'Furniture put away. You can place it again from Decorate.',
 '3D 내 집 방 — 가구를 끌어 옮기고 바닥을 눌러 토끼를 걸어 보내요':'3D cozy room — drag furniture and tap the floor to walk the bunny',
 '🛍️ 구경할래요':'🛍️ Let me look around',
 '다음에 올게':'Maybe next time',
 '상점 점원 대화':'Chat with the shopkeeper',
 /* 2.2(2027-01-02): 숲속 친구 NPC 인사 · 내 집 넓히기 */
 '🏠 넓히기':'🏠 Expand',
 '🏠 가장 큰 집':'🏠 Largest',
 '👋 또 인사하기':'👋 Say hi again',
 '같이 걸을게':"Let's walk together",
 '초록숨별 숲속 친구':'Greenbreath Star forest friend',
 '여우':'Fox',
 '부엉이':'Owl',
 '이미 가장 큰 집이에요! 🏡':'This is already the biggest house! 🏡',
 '이미 가장 큰 집이에요':'This is already the biggest house',
 '🚧 준비 중 · 곧 열려요':'🚧 Coming soon',
 '완료하면 🗑️ 쓰레기 재고 +3 · 별방울 +1 을 받아요. 하루에 한 번이에요.':'Finish to get 🗑️ +3 trash in stock · +1 star drop. Once a day.',
 '오늘은 이미 해냈어요! 내일 다시 만나요. 🌙':'Done for today! See you again tomorrow. 🌙',
 '오늘은 이미 해냈어요! 내일 다시 만나요.':'Done for today! See you again tomorrow.',
 /* 2.3(2027-01-02): ♻️ 분리수거 팡! — 환경 3매치·분리수거 퍼즐 미니게임(eco-match.js) */
 '♻️ 분리수거 팡!':'♻️ Recycling Pop!',
 '분리수거 팡!':'Recycling Pop!',
 '접시에 올라온 재활용품을 눌러 5칸 바구니에 3개씩 모아 팡! 터뜨려요':'Tap the recyclables on the plates and match 3 in the 5-slot tray to POP them!',
 '임시 바구니':'Sorting tray',
 '목표 수거함':'Goal bins',
 '되돌리기':'Undo',
 '섞기':'Shuffle',
 '힌트':'Hint',
 '알루미늄 캔':'Aluminium can',
 '종이상자':'Cardboard box',
 '건전지':'Battery',
 '💡 페트병은 라벨을 떼고 찌그러뜨려 배출해요!':'💡 Peel off plastic bottle labels and crush the bottles!',
 '💡 알루미늄 캔은 물로 헹군 뒤 찌그러뜨려요!':'💡 Rinse aluminium cans with water, then crush them!',
 '💡 유리병은 뚜껑을 빼고 색깔별로 모아요!':'💡 Remove caps from glass bottles and sort them by colour!',
 '💡 종이상자는 테이프를 떼고 펼쳐서 접어요!':'💡 Peel off the tape and flatten cardboard boxes!',
 '💡 종이컵은 물로 헹궈 겹쳐서 버려요!':'💡 Rinse paper cups and stack them to recycle!',
 '💡 폐건전지는 일반 쓰레기가 아니라 전용 수거함에 넣어요!':'💡 Used batteries go in a battery bin, not the general trash!',
 '분리수거 완료!':'All sorted!',
 '바구니가 가득 찼어요!':'Your tray is full!',
 '같은 재활용품 3개를 모으면 팡! 하고 비워져요.':'Match 3 of the same item and POP! the tray clears.',
 '다음 레벨 →':'Next level →',
 '다시 하기':'Try again',
 '나가기':'Leave',
 '팡!':'POP!',
 '앱에서 광고를 보면 +1P를 받을 수 있어요':'Watch an ad in the app to get +1P',
 '앱에서 광고를 보면 바구니 1칸을 비울 수 있어요':'Watch an ad in the app to free 1 tray slot',
 '오늘의 재료 보상은 다 받았어요. 내일 또 받아요!':'You got all of today’s material rewards. Come back tomorrow!',
 '오늘 분리수거 광고 보상은 다 받았어요. 내일 다시 받아요!':'You got all of today’s Recycling Pop ad rewards. See you tomorrow!',
 '광고 여는 중…':'Opening ad…',
 '🎉 분리수거 팡 클리어! 오늘의 재료 보상은 다 받았어요':'🎉 Recycling Pop cleared! You got all of today’s material rewards',
 '🧺 바구니가 가득 찼어요! 다시 해볼까요?':'🧺 Your tray is full! Try again?',
 '🧺 바구니 1칸을 비웠어요! 이어서 정리해요':'🧺 Freed 1 tray slot! Keep sorting',
 '분리수거 팡 클리어 보상':'Recycling Pop clear reward',
 '바구니 1칸 비우기':'Free 1 tray slot',
 '내 포인트 · 지갑 열기':'My points · open wallet',
 '별 선택과 해금 현황':'Star select · unlock status',
 '별 선택 · 해금 현황':'Star select · unlock status',
 '지금은 초록숨별만 열려 있어요':'Only Greenbreath Star is open for now',
 '별을 누르면 그 별로 떠나요. 아직 준비 중인 별은 잠겨 있어요.':'Tap a star to travel there. Stars still in preparation are locked.',
 '별에서 할 수 있는 것':'Things you can do on a star',
 '🎁 출석 · 선물 · 보상':'🎁 Check-in · gifts · rewards',
 '매일 챙기는 작은 선물':'A little gift to collect every day',
 '매일 출석하고, 퀴즈·팁·걸음으로 별빛 포인트를 모아요.':'Check in daily and collect star points from quizzes, tips and steps.',
 '📅 출석체크 · 🐾 미니 펫 · 👟 옷장':'📅 Check-in · 🐾 Mini pets · 👟 Wardrobe',
 '🧠 오늘의 퀴즈 · 💡 혜택·분리배출':'🧠 Today’s quiz · 💡 Benefits & recycling',
 '📺 광고 보고 포인트 받기 · 내 지갑':'📺 Watch an ad for points · My wallet',
 '🛍️ 작은 별상점':'🛍️ Tiny star shop',
 '🏠 내 집에 놀러 가기':'🏠 Visit my home',
 '🎒 내 가방':'🎒 My bag',
 '🧭 쉬어 가는 방법 · 안내':'🧭 How to rest · Guide',
 '🌍 함께 쌓은 것 보기':'🌍 See what we built together',
 '🐰 이 별의 여행자 보기':'🐰 See travelers on this star',
 '✧ 내 별빛 기록':'✧ My starlight records',
 '📍 통행 기록 (dMRV)':'📍 Trip records (dMRV)',
 '📜 내 탄소 인증서':'📜 My carbon certificate',
 '지금 이 별':'You are here',
 '✓ 보유 가구':'✓ Owned furniture',
 '기간 만료':'Expired',
 '✓ 보유':'✓ Owned',
 '+1':'+1',
 /* 2.5(2027-01-03): 😈 쓰레기 버리는 빌런 '휙휙' · 숲속 친구 같이 산책 · 내 집 가구 탭 이동 */
 '😈 휙휙':'😈 Swoosh',
 '휙휙':'Swoosh',
 '너구리':'Raccoon',
 '헤헤~ 몰래 휙!':'Hehe~ sneak-swoosh!',
 '앗! 딱 걸렸어! 다시는 안 버릴게!':"Ah! You caught me! I won't litter again!",
 '히히~ 또 잡을 순 없지! 😜':"Hehe~ you can't catch me twice in a row! 😜",
 '🛑 그만 걷기':'🛑 Stop walking',
 '같이 걷자! 깡충깡충~':"Let's walk together! Hop, hop~",
 '발맞춰 숲길 산책 중이야 🌿':'Walking the forest path in step 🌿',
 '토끼 뒤를 쫄랑쫄랑 따라가는 중~':'Toddling right behind the bunny~',
 '부엉! 같이 천천히 걸어 보자.':"Ooh-hoo! Let's walk together, slowly.",
 '부엉부엉! 발맞춰 걷는 중이야.':"Hoo-hoo! We're walking in step.",
 '내 자리로 돌아가기 전까지는 같이 있을게!':"I'll stay with you until I go back to my spot!",
 '🐾 지금 같이 산책 중! 그만 걷으려면 아래 그만 걷기를 눌러요.':'🐾 Walking together now! Tap Stop walking below to end the walk.',
 '좋아! 같이 걸을게~ 🐾':"Okay! Let's walk together~ 🐾",
 '앗, 그만 걷는 거야? 내 자리로 돌아갈게~':"Oh, stopping the walk? I'll head back to my spot~",
 '✓ 선택됨 · 바닥 탭 → 이동':'✓ Selected · tap floor to move',
 '가구를 골랐어요! 바닥의 다른 곳을 한 번 탭하면 그 자리로 옮겨져요.':'Furniture selected! Tap another spot on the floor once to move it there.',
 ...MISSION_KEYWORDS,
 ...NAMES,
};

/* ── 숫자·이름이 끼는 문장 (정규식 → 바꿀 말). {1} 원문 그대로 · {1:t} 번역해서 끼움 ── */
const PATTERNS=[
 /* 상단 숫자 */
 ['^🌱 (—|[\\d,.]+)회$', (g)=>g==='—'?'🌱 — actions':`🌱 ${g} actions`],
 ['^약 (—|[\\d.]+)kg CO₂$', '~{1}kg CO₂'],
 ['^약 ([\\d.]+)kg CO₂$', '~{1}kg CO₂'],
 ['^🌍 함께 ([\\d.]+)t CO₂$', '🌍 All together {1}t CO₂'],
 ['^🌍 함께 ([\\d.]+)kg CO₂$', '🌍 All together {1}kg CO₂'],

 /* 1.0.4 · 닉네임·지갑·보상·자동 산책 (2026-12-27) */
 ['^별님(\\d+)$', 'Starry{1}'],
 ['^([\\d,]+)건$', '{1}'],
 ['^\\+([\\d,]+)원$', '+₩{1}'],
 ['^([\\d,]+)원$', '₩{1}'],
 ['^전자영수증 ([\\d,]+)원 모았어요!$', 'You earned ₩{1} from an e-receipt!'],
 ['^(\\d{2}\\.\\d{2} \\d{2}:\\d{2}) · 승인 (\\d+)$', '{1} · Approved {2}'],
 ['^슈류륙! (.+?)에 착륙하고 있어요…$', (a)=>`Whoosh! Landing on ${tr(a)}…`],
 ['^슈류륙! 착륙하고 있어요…$', 'Whoosh! Landing…'],
 ['^🚀 슈류륙! (.+?)에 착륙했어요\\. 다른 별은 🪐 우주로 버튼으로 가요\\.$', (a)=>`🚀 Whoosh! Landed on ${tr(a)}. Use the 🪐 To space button to visit other stars.`],
 ['^🪐 랜덤 별 (.+?)\\(으\\)로 슈류륙 착륙해요!$', (a)=>`🪐 Whoosh! Landing on a random star, ${tr(a)}!`],
 ['^🪐 (.+?)\\(으\\)로 슈류륙 착륙해요!$', (a)=>`🪐 Whoosh! Landing on ${tr(a)}!`],
 ['^🚀 슈류륙! (.+?)에 착륙했어요\\.$', (a)=>`🚀 Whoosh! Landed on ${tr(a)}.`],
 ['^🔒 포인트가 모이면 다른 미션 (\\d+)개가 하나씩 열려요\\.$', '🔒 As you collect points, {1} more missions will unlock one by one.'],
 ['^원할 때만 해도 괜찮아요\\. 미션에 성공하면 기본 (\\d+)P와 활동별 추정 CO₂ 감축량이 함께 쌓여요\\.$', 'It is fine to do them only when you feel like it. Each completed mission adds {1}P and an estimated CO₂ reduction for that action.'],
 ['^성공하면 기본 (\\d+)P · 추정 ([\\d.]+)kg CO₂ 감축이 함께 기록돼요\\. \\(광고를 보면 2배 \\+(\\d+)P 더\\)$', 'On success, a base {1}P and an estimated {2}kg CO₂ reduction are recorded. (Watch an ad to double it, +{3}P more.)'],
 ['^✨ \\+(\\d+)P 적립 · 추정 ([\\d.]+)kg CO₂ 감축$', '✨ +{1}P earned · est. {2}kg CO₂ reduced'],
 ['^약 ([\\d.]+)kg CO₂ 절감 \\(추정\\)$', '~{1}kg CO₂ saved (est.)'],
 ['^내 포인트 ([\\d,]+)P · 추정 ([\\d.]+)kg CO₂ 절감$', 'My points {1}P · est. {2}kg CO₂ saved'],
 ['^내 포인트 ([\\d,]+)P$', 'My points {1}P'],
 ['^미션 기본 (\\d+)P · 광고 1회 (\\d+)P\\(하루 (\\d+)번\\) · 자동 수확 부스트 (\\d+)시간\\. CO₂는 활동별 추정치예요\\.$', 'Mission base {1}P · ad {2}P each (up to {3} a day) · auto-harvest boost {4}h. CO₂ is estimated per activity.'],
 ['^(?!지금 )(.+?) · 약 ([\\d.]+)kg CO₂(?: · \\+(\\d+)P)?$', (a,b,c)=>`${a?tr(a)+' · ':''}~${b}kg CO₂${c?` · +${c}P`:''}`],
 ['^(.+?)에서 주운 쓰레기 (\\d+)/(\\d+)$', '{1:t} · trash picked up {2}/{3}'],
 ['^인사를 보내지 못했어요: (.+)$', 'Could not send the greeting: {1:t}'],
 ['^비밀번호는 (\\d+)자 이상으로 정해 주세요\\.$', 'Please set a password of {1} characters or more.'],
 ['^🚀 빠른 산책 (\\d+)분 남음$', '🚀 Fast walk · {1} min left'],
 ['^📺 광고 보고 (\\d+)분 더 빠르게$', '📺 Watch ad · {1} more fast min'],
 ['^📺 광고 보고 (\\d+)분 빠르게$', '📺 Watch ad · {1} fast min'],
 ['^\\+(\\d+)P! 🐰 빠른 산책$', '+{1}P! 🐰 Fast walk'],
 ['^(\\d+)분 동안 산책 속도 ([\\d.]+)배$', 'Walk speed ×{2} for {1} min'],
 ['^토끼가 (\\d+)분 동안 빠르게 걸어요!$', 'The bunny walks faster for {1} minutes!'],
 ['^켜 두면 토끼가 이 별의 쓰레기를 알아서 찾아가 주워요\\. 광고를 보면 (\\d+)분 동안 산책 속도가 ([\\d.]+)배 빨라져요\\.$', 'When on, the bunny finds trash on this star and picks it up on its own. Watch an ad and its walk speed becomes {2}× for {1} minutes.'],
 ['^📱 앱\\(안드로이드·아이폰\\)에서 광고를 보면 (\\d+)분 동안 산책 속도가 빨라져요\\.$', '📱 In the app (Android · iPhone), watch an ad to walk faster for {1} minutes.'],
 ['^광고 한 편을 끝까지 보면 (\\d+)P를 받아요\\. 하루 (\\d+)번까지\\(최대 (\\d+)P\\) 받을 수 있어요\\.$', 'Watch one ad to the end to get {1}P. You can get this up to {2} times a day (up to {3}P).'],
 ['^함께 줄인 추정 CO₂ ([\\d.]+)kg · 내 포인트는 미션·광고·오토로 쌓여요$', 'Est. CO₂ cut together {1}kg · Points build up from missions, ads, and auto harvest'],
 ['^광고 보고 (\\d+)P 받기$', 'Watch ad for {1}P'],
 ['^광고 한 번이면 (\\d+)시간 동안 (\\d+)시간마다 별빛 포인트 \\+(\\d+)P가 저절로 쌓여요\\.$', (h,e,p)=>`Watch one ad and, for ${h} hours, +${p}P of starlight points is added on its own every ${e==='1'?'hour':e+' hours'}.`],
 ['^켜 두면 토끼가 이 별의 쓰레기를 알아서 찾아가 주워요\\. 앱에서 광고를 보면 (\\d+)시간 동안 (\\d+)시간마다 별빛 포인트 \\+(\\d+)P가 저절로 쌓여요\\(광고 한 번에 최대 (\\d+)P\\)\\.$', (h,e,p,cap)=>`When on, the bunny finds trash on this star and picks it up on its own. In the app, watch an ad and for ${h} hours +${p}P of starlight points builds up every ${e==='1'?'hour':e+' hours'} (up to ${cap}P per ad).`],
 ['^켜 두면 토끼가 이 별의 쓰레기를 알아서 찾아가고, 가까이 가면 쓰레기가 토끼 가방으로 자석처럼 빨려와요\\. 앱에서 광고를 보면 (\\d+)시간 동안 (\\d+)시간마다 별빛 포인트 \\+(\\d+)P가 저절로 쌓여요\\(광고 한 번에 최대 (\\d+)P\\)\\.$', (h,e,p,cap)=>`When on, the bunny finds trash on this star, and nearby trash gets pulled into its bag like a magnet. In the app, watch an ad and for ${h} hours +${p}P of starlight points builds up every ${e==='1'?'hour':e+' hours'} (up to ${cap}P per ad).`],
 ['^📱 앱\\(안드로이드·아이폰\\)에서 광고를 보면 (\\d+)시간 동안 자동 수확 포인트가 저절로 쌓여요\\.$', '📱 In the app (Android · iPhone), watch an ad and auto-harvest points build up for {1} hours.'],
 ['^광고 보고 (\\d+)시간 부스트 켜기$', 'Watch ad to start {1}h boost'],
 ['^📺 광고 보고 (\\d+)시간 부스트 켜기$', '📺 Watch ad to start {1}h boost'],
 ['^📺 광고 보고 (\\d+)시간 연장하기$', '📺 Watch ad to extend {1}h'],
 ['^자동 수확 (켜짐|꺼짐)$', (v)=>'Auto harvest '+(v==='켜짐'?'on':'off')],
 ['^자동 수확 (켜짐|꺼짐) · 부스트 (.+?) 남음 · 지금까지 \\+(\\d+)P$', (v,rem,t)=>`Auto harvest ${v==='켜짐'?'on':'off'} · boost ${tr(rem)} left · +${t}P so far`],
 ['^광고 보고 (\\d+)시간 더 연장$', 'Watch ad to extend {1}h more'],
 ['^켜져 있어요 · 남은 (.+?) · 지금까지 \\+(\\d+)P 자동 적립(?: · 다음 \\+(\\d+)P까지 (.+))?$', (rem,ticks,nextP,nextIn)=>`On · ${tr(rem)} left · +${ticks}P auto-added so far${nextP?` · next +${nextP}P in ${tr(nextIn)}`:''}`],
 ['^남은 (.+)$', '{1:t} left'],
 ['^지금까지 \\+(\\d+)P 자동 적립$', '+{1}P auto-added so far'],
 ['^다음 \\+(\\d+)P까지 (.+)$', 'next +{1}P in {2:t}'],
 ['^(\\d+)시간 (\\d+)분$', (h,m)=>`${h}h ${m}m`],
 ['^(\\d+)시간$', '{1}h'],
 ['^(\\d+)분$', '{1} min'],
 ['^오늘 (\\d+)/(\\d+)번 받았어요$', '{1}/{2} claimed today'],
 ['^추정 약 (.+) 절감$', 'est. ~{1} saved'],
 ['^추정 (.+) 절감$', 'est. {1} saved'],
 ['^내 포인트 ([\\d,]+)P · 오늘 (\\d+)/(\\d+)번 받았어요 · 추정 (.+) 절감$', 'My points {1}P · {2}/{3} claimed today · est. {4} saved'],
 ['^오늘은 광고 포인트를 (\\d+)번까지 다 받았어요\\. 내일 다시 만나요\\.$', 'You have claimed all {1} ad rewards for today. See you tomorrow.'],
 ['^광고를 봤어요! (\\d+)P를 받았어요\\. \\(오늘 (\\d+)/(\\d+)\\)$', 'Ad watched! You got {1}P. (Today {2}/{3})'],
 ['^지난번 광고 보상 · 추정 약 (.+) 절감$', 'Last ad reward · est. ~{1} saved'],
 ['^광고 보상 · 추정 (.+) 절감$', 'Ad reward · est. {1} saved'],
 ['^\\+(\\d+)P 💫 자동 수확$', '+{1}P 💫 Auto harvest'],
 ['^\\+(\\d+)P! ⏳ 자동 수확 시작$', '+{1}P! ⏳ Auto harvest started'],
 ['^(\\d+)시간 동안 (\\d+)시간마다 \\+(\\d+)P$', (h,e,p)=>`For ${h} hours: +${p}P every ${e==='1'?'hour':e+' hours'}`],
 ['^자동 수확 부스트를 켰어요! (\\d+)시간 동안 별빛 포인트가 저절로 쌓여요\\.$', 'Auto-harvest boost is on! Starlight points will build up on their own for {1} hours.'],
 ['^추정 CO₂ 감축량은 활동별 추정치예요\\. 포인트 환산값\\(1P ≈ ([\\d.]+)g CO₂e\\)은 전자영수증 1건 기준\\(한국환경공단 공개 기준\\)을 참고한 값이며 공식 기준이 아니에요\\.$', 'Estimated CO₂ savings are per-activity estimates. The point conversion (1P ≈ {1}g CO₂e) is based on one e-receipt (Korea Environment Corporation public figure) and is not an official standard.'],
 ['^📱 앱에서 광고를 보면 이 미션 보상을 2배\\(총 (\\d+)P\\)로 받을 수 있어요\\. 지금은 기본 (\\d+)P만 쌓였어요\\.$', '📱 In the app, watch an ad to double this mission reward (total {1}P). For now only the base {2}P was added.'],
 ['^📺 광고 보고 2배 받기 \\(\\+(\\d+)P · 총 (\\d+)P\\)$', '📺 Watch ad to double (+{1}P · total {2}P)'],
 ['^2배 보상 완료! \\+(\\d+)P · 총 (\\d+)P$', 'Double reward done! +{1}P · total {2}P'],
 ['^\\+(\\d+)P! 🌟 2배 보상$', '+{1}P! 🌟 Double reward'],
 ['^미션 보상 합계 (\\d+)P · 추정 (.+) 절감$', 'Mission reward total {1}P · est. {2} saved'],
 ['^광고를 봤어요! 2배 보상 \\+(\\d+)P를 받았어요\\.$', 'Ad watched! Double reward +{1}P received.'],
 ['^✨ (\\d+)P로 받기$', '✨ Get for {1}P'],
 ['^작은 별상점 · (\\d+)P$', 'Little star shop · {1}P'],
 ['^🌟 작은 별상점에서 포인트 (\\d+)P로 받을 수 있어요\\.$', '🌟 You can get this in the Little star shop for {1}P.'],
 ['^(.+) 받는 중…$', 'Getting {1:t}…'],
 ['^(.+)을\\(를\\) 받았어요! 내 쉼터에 놓아 둘게요\\.$', (a)=>`${tr(a)} received! I’ll place it in your corner.`],
 ['^(.+) 받았어요!$', (a)=>`${tr(a)} received!`],
 ['^전체 (\\d+)개 보기$', 'Show all {1}'],
 ['^(\\d+)개$', '{1}'],

 /* 쓰레기 줍기 */
 ['^(.+?)에서 주운 쓰레기 (\\d+)개 · 한 바퀴 (\\d+)개$', (a,b,c)=>`${tr(a)} · ${b} trash picked up · ${c} per round`],
 ['^(.+?)에서 쓰레기 (\\d+)개를 주웠어요\\. 눌러서 자세히 보기$', (a,b)=>`${tr(a)} · ${b} pieces of trash picked up. Tap for details.`],
 ['^쓰레기를 주웠어요 · (\\d+)/(\\d+)$', 'Picked up trash · {1}/{2}'],
 ['^(\\S+) (.+?)[을를] 주웠어요 · (\\d+)/(\\d+)$', (e,n,c,t)=>`${e} ${tr(n)} picked up · ${c}/${t}`],
 ['^🎉 (.+?)의 쓰레기 (\\d+)개를 다 주웠어요!$', (a,b)=>`🎉 Picked up all ${b} pieces of trash on ${tr(a)}!`],
 ['^(.+?)에서 주운 쓰레기 (\\d+)개 / 한 바퀴 (\\d+)개 · 지금까지 모두 (\\d+)개$', (a,b,c,d)=>`${tr(a)} · trash picked up ${b} / round ${c} · ${d} in total`],
 ['^이번 바퀴에 (\\d+)개 주웠어요$', 'Picked up {1} this round'],
 ['^🗑️ (.+) 주웠어요! 앱에서 광고를 보면 \\+(\\d+)P 보너스를 받을 수 있어요\\.$', '🗑️ Picked up {1:t}! Watch an ad in the app for a +{2}P bonus.'],
 ['^🗑️ (.+)$', (a)=>`🗑️ ${tr(a)}`],

 /* 장소 도착·미션 */
 ['^📷 (.+?) 장소에 도착했어요\\.(?: (.*))?$', (a,b)=>`📷 You arrived at the ${tr(a)} spot.${b?' '+tr(b):''}`],
 ['^(\\S+) (.+?)이 기다리고 있어요\\.$', (s,n)=>`${s} ${tr(n)} is waiting for you.`],
 ['^이 미션은 (.+?)의 작은 카메라 장소에서 진행할 수 있어요\\. 마음이 내킬 때 천천히 찾아가요\\.$', (a)=>`This mission happens at a little camera spot on ${tr(a)}. Take your time heading there whenever you feel like it.`],
 ['^📸 사진에서 보일 내용: (.+)$', '📸 What the photo should show: {1:t}'],
 ['^🪐 (.+?)로 여행하기$', (a)=>`🪐 Travel to ${tr(a)}`],
 ['^(.+) (.+)을\\(를\\) 가방에 넣었어요!$', (e,n)=>`${e} ${tr(n)} added to your bag!`],
 ['^(.+) 완성!$', (a)=>`${tr(a)} ready!`],

 /* 별·위치·계정 */
 ['^(.+) · 접근 중$', (a)=>`${tr(a)} · approaching`],
 ['^(.+) · 어디까지든 천천히 걸어가요\\.\\nWASD·방향키 산책 · 바닥 클릭 이동 · 드래그 회전$', (a)=>`${tr(a)} · Walk as far as you like, slowly.\nWASD / arrow keys to walk · click the ground to move · drag to turn`],
 ['^이 별에서 남긴 실천 ([\\d,]+)회 · 추정 ([\\d.]+)kg CO₂$', 'Actions on this star: {1} · est. {2}kg CO₂'],
 ['^(.+) · 추정 ([\\d.]+)kg CO₂$', (a,b)=>`${tr(a)} · est. ${b}kg CO₂`],
 ['^(.+) · 지금 이 별에 있는 사람$', (a)=>`${tr(a)} · Here on this star now`],
 ['^(.+) · 내 정보와 로그아웃$', (a)=>`${tr(a)} · My info & log out`],
 ['^(.+)으로 머무는 중$', (a)=>`Staying as ${tr(a)}`],

 /* 여행자·대화 */
 ['^🐰 (.+)님에게 인사$', (a)=>`🐰 Say hi to ${tr(a)}`],
 ['^🐰 함께 (\\d+)명 · 나도 보이는 중$', '🐰 {1} here · you are visible too'],
 ['^🌙 (.+)님이 이 별에 도착했어요$', (a)=>`🌙 ${tr(a)} arrived on this star`],
 ['^💌 (.+)님이 인사를 남겼어요$', (a)=>`💌 ${tr(a)} left you a greeting`],
 ['^👋 (.+)님에게 인사를 보냈어요$', (a)=>`👋 Said hi to ${tr(a)}`],
 ['^(.+)님에게 인사를 남겼어요\\.$', (a)=>`Greeting left for ${tr(a)}.`],
 ['^이 별의 여행자 (\\d+)명\\(나 포함\\)$', 'Travelers on this star: {1} (including me)'],
 ['^공개한 실천 ([\\d,]+)회$', 'Shared actions: {1}'],
 ['^💬 새 메시지 (\\d+)개 이상$', '💬 {1}+ new messages'],
 ['^💬 새 메시지 (\\d+)개$', (n)=>n==='1'?'💬 1 new message':`💬 ${n} new messages`],
 ['^💬 (.+?): (.+)$', (a,b)=>`💬 ${tr(a)}: ${b}`],
 ['^(\\d+)초 전$', '{1}s ago'],
 ['^(\\d+)분 전$', '{1} min ago'],
 ['^보내지 못했어요: (.+)$', 'Could not send: {1:t}'],
 ['^대화를 불러오지 못했어요: (.+)$', 'Could not load the chat: {1:t}'],

 /* 기록·도감·별자리 */
 ['^✦ 요정 도감 (\\d+)/(\\d+)$', '✦ Faerie dex {1}/{2}'],
 ['^지금까지 ([\\d,]+)번의 실천을 기록했어요\\.$', 'You have recorded {1} actions so far.'],
 ['^기존 포인트 잔액 ([\\d,]+)P \\(게임 내 추가 보상 없음\\)$', 'Existing point balance: {1}P (no extra rewards in the game)'],
 ['^(.*) · 약 ([\\d.]+)kg$', (a,b)=>`${a?tr(a)+' · ':''}~${b}kg`],
 ['^기록을 읽지 못했어요: (.+)$', 'Could not load records: {1:t}'],
 ['^사진 인증을 마치면 그 자리에 살던 요정이 도감에 쌓여요\\. 지금 (\\d+)/(\\d+)종을 만났어요\\.$', 'Finish a photo verification and the faerie living there joins your dex. So far you have met {1}/{2} kinds.'],
 ['^처음 만난 날 (.+?) · (\\d+)번 만났어요$', 'First met {1} · met {2} times'],
 ['^지금 (\\d+)/(\\d+)곳이 켜졌어요 · 약 ([\\d.]+)kg CO₂$', 'Lit places: {1}/{2} · ~{3}kg CO₂'],
 ['^(.+?) · 처음 켜진 날 (.+?) · (\\d+)번$', (n,d,c)=>`${tr(n)} · first lit ${d} · ${c}×`],
 ['^AI 판독 · “(.+)”$', 'AI reading · “{1}”'],
 ['^(\\S+) (.+?)이 함께했어요$', (s,n)=>`${s} ${tr(n)} was with you`],

 /* 가방·쉼터·인증 */
 ['^꾸미기 아이템 (\\d+)개 · 내 쉼터에 설치 (\\d+)개$', 'Decor items: {1} · placed in your corner: {2}'],
 ['^재료: (.+)$', 'Materials: {1}'],
 ['^이 요정과 (\\d+)번째 만남이에요$', 'Meeting #{1} with this faerie'],
 ['^이 장소에 살아요\\. (.+)$', (a)=>`Lives here. ${tr(a)}`],
 ['^예상 CO₂ 회피량 약 ([\\d.]+)kg · 별 지도에 이 자리가 켜졌어요$', 'Estimated CO₂ avoided ~{1}kg · this spot lit up on your star map'],
 ['^(.+) 새 꾸미기 아이템: (.+) \\(기기 내 가방에 저장\\)$', (e,n)=>`${e} New decor item: ${tr(n)} (saved in this device’s bag)`],
 ['^(\\S+) (.+?)을\\(를\\) 만났어요!$', (s,n)=>`${s} You met ${tr(n)}!`],
 ['^인증을 마무리하지 못했어요\\. (.+)$', 'Could not finish the verification. {1:t}'],
 ['^로그인 실패: (.+)$', 'Sign-in failed: {1:t}'],
 ['^3D 시작 오류: (.+)$', '3D failed to start: {1:t}'],
 ['^로그아웃하지 못했어요: (.+)$', 'Could not log out: {1:t}'],

 /* 별놀이 */
 ['^🌱 모은 새싹빛 (\\d+)개 · 별놀이 (\\d+)/7종$', '🌱 Sproutlights collected: {1} · Star Play: {2}/7 games'],
 ['^(.+?) · (\\d+)전력 (ON|OFF)$', (n,v,s)=>`${tr(n)} · ${v} power ${s}`],
 ['^빈 땅 (\\d+)$', 'Empty plot {1}'],
 ['^(.+) · 물주기$', (a)=>`${tr(a)} · water`],
 ['^(.+) · 자람$', (a)=>`${tr(a)} · growing`],
 ['^(.+) 씨앗을 골랐어요\\. 빈 땅을 눌러 보세요\\.$', (a)=>`${tr(a)} seeds picked. Tap an empty plot.`],
 ['^(.+)는 이곳의 토종 식물이 아니에요\\. 다른 식물을 골라보세요\\.$', (a)=>`${tr(a)} is not native here. Try another plant.`],
 ['^(\\d+)/4그루를 잘 돌봤어요\\.$', '{1}/4 plants cared for.'],
 ['^새싹빛 \\+1 · 지금까지 (\\d+)개를 모았어요\\.$', 'Sproutlight +1 · {1} collected so far.'],
 ['^♻️ (.+)$', (a)=>`♻️ ${tr(a)}`],
 ['^(\\d+)/3일 · 필요한 전력 (\\d+) · 현재 공급 (\\d+) · 적정 범위 (\\d+)~(\\d+)$', 'Day {1}/3 · Need {2} · Supply {3} · Sweet spot {4}–{5}'],
 ['^현재 전력 (\\d+) / 목표 7 이하 · 필수 기능 (\\d+)/3 유지$', 'Power now {1} / target ≤ 7 · essentials kept {2}/3'],
 ['^(\\d+)/3 · (.+?) · 오래 쓸 수 있도록 어떤 방법이 좋을까요\\?$', (i,t)=>`${i}/3 · ${tr(t)} · What is the best way to make it last?`],
 ['^잘 정리했어요! (\\d+)/(\\d+)$', 'Nicely sorted! {1}/{2}'],
 ['^(\\d+)/(\\d+) · (.+)$', (a,b,c)=>`${a}/${b} · ${tr(c)}`],
 /* 2026-12-29 · 걷기·운동 적립 '걸음 별빛' */
 ['^목표 ([\\d,]+)걸음까지 ([\\d,]+)걸음 남았어요$', 'Goal {1} steps · {2} to go'],
 ['^([\\d,]+)걸음 목표 달성$', '{1}-step goal reached'],
 ['^🚶 ([\\d,]+)걸음 · \\+(\\d+)P$', '🚶 {1} steps · +{2}P'],
 ['^([\\d,]+)걸음 남았어요$', '{1} steps to go'],
 ['^달성 · \\+(\\d+)P 받았어요$', 'Reached · +{1}P received'],
 ['^([\\d,]+)걸음 달성$', '{1} steps reached'],
 ['^📺 광고 보고 2배 \\(\\+(\\d+)P\\)$', '📺 Watch ad to double (+{1}P)'],
 ['^📱 앱\\(안드로이드·아이폰\\)에서 광고를 보면 2배\\(\\+(\\d+)P\\)로 받을 수 있어요\\.$', '📱 In the app (Android · iPhone), watch an ad to double it (+{1}P).'],
 ['^세는 중 · 이 화면에서 ([\\d,]+)걸음 셈$', 'Counting · {1} steps counted here'],
 ['^세기 멈춤 · 이번에 ([\\d,]+)걸음 셈$', 'Stopped · {1} steps counted'],
 ['^오늘 ([\\d,]+)걸음은 이미 기록돼 있어요\\.$', 'Your {1} steps for today are already recorded.'],
 ['^걸음 ([\\d,]+)걸음 · \\+([\\d,]+)P 적립!$', 'Steps {1} · +{2}P added!'],
 ['^광고를 봤어요! ([\\d,]+)걸음 보상을 2배로 받았어요\\.$', 'Ad watched! {1}-step reward doubled.'],
 ['^\\+([\\d,]+)P! 🚶 걸음 달성$', '+{1}P! 🚶 Step goal reached'],
 ['^([\\d,]+)걸음 달성 · 추정 (.+) 절감$', '{1} steps reached · est. {2} saved'],
 ['^([\\d,]+)걸음 · 추정 (.+) 절감$', '{1} steps · est. {2} saved'],
 ['^\\+([\\d,]+)P! 📺 2배 보상$', '+{1}P! 📺 Double reward'],
 ['^걸어서 \\+(\\d+)P·\\+(\\d+)P · 광고 보면 2배$', 'Walk for +{1}P · +{2}P · double with an ad'],
 ['^📺 광고 보고 \\+(\\d+)P 받기$', '📺 Watch ad for +{1}P'],
 /* 2026-12-29 · 포인트 기프티콘 교환(aicon) */
 ['^1P = ([\\d.]+)원 상당으로 계산해요\\. 예: 다이소 1,000원권 = ([\\d,]+)P$', '1P counts as ₩{1}. Example: Daiso ₩1,000 = {2}P'],
 ['^1P = ([\\d.]+)원 상당으로 계산해요\\. 하루 (\\d+)건, 한 달 (\\d+)건, 한 달 ([\\d,]+)P까지 받을 수 있어요\\.$', '1P counts as ₩{1}. Up to {2} a day, {3} a month, and {4}P a month.'],
 ['^정가 ([\\d,]+)원 · 1P = ([\\d.]+)원 상당$', 'Regular price ₩{1} · 1P = ₩{2}'],
 ['^오늘 (\\d+)/(\\d+)건, 이번 달 (\\d+)/(\\d+)건, 이번 달 ([\\d,]+)/([\\d,]+)P$', 'Today {1}/{2} · this month {3}/{4} · {5}/{6}P this month'],
 ['^유효기간 (\\d+)일 · 정가 ([\\d,]+)원$', 'Valid for {1} days · regular price ₩{2}'],
 ['^지금 ([\\d,]+)P$', 'Now {1}P'],
 ['^유효기간 (.+?) ~ (.+)$', 'Valid {1} ~ {2}'],
 ['^주문번호 ([\\dA-Za-z-]+)$', 'Order No. {1}'],
 ['^(\\S+) (\\S+) · (.+?)(?:\\u3000✓ (\\d+)회)?$', (e,w,n,c)=>`${e} ${tr(w)} · ${tr(n)}${c?` · ✓ ${c}×`:''}`],
 ['^✓ (\\d+)회$', '{1}×'],
 /* 2026-12-31 · 친구 초대 */
 ['^💌 친구 초대하고 \\+(\\d+)P 받기$', '💌 Invite a friend and get +{1}P'],
 ['^친구가 내 링크로 들어와 첫 미션을 완료하면 나도 \\+(\\d+)P, 친구도 \\+(\\d+)P · 하루 (\\d+)명까지$', 'When a friend joins with your link and completes a first mission, you get +{1}P and they get +{2}P · up to {3} a day'],
 ['^광고는 연속으로 보지 말고 (\\d+)초 뒤에 다시 시도해 주세요\\.$', 'Please wait {1} seconds before watching another ad.'],
 ['^켜 두면 가까운 쓰레기를 자동으로 주워요\\. 앱에서 광고를 보면 (\\d+)시간 동안 (\\d+)시간마다 \\+(\\d+)P\\.$', 'When on, nearby trash is picked up automatically. Watch an ad in the app for +{3}P every {2} hour(s) for {1} hours.'],
 ['^📱 앱에서 광고를 보면 (\\d+)시간 부스트가 켜져요\\.$', '📱 Watch an ad in the app to turn on a {1}-hour boost.'],
 ['^(.+) · 아늑한 토끼집$', (a) => `${tr(a)} · a cozy rabbit house`],
 ['^오늘 완료 · 내일 다시$', 'Done today · back tomorrow'],
 ['^🎉 친구 초대 링크로 들어왔어요! 첫 미션을 완료하면 \\+(\\d+)P를 받아요\\.$', '🎉 You came in through a friend’s invite link! Complete your first mission to get +{1}P.'],
 ['^💌 친구 초대 보너스 \\+(\\d+)P! 초대한 친구에게도 \\+(\\d+)P를 드렸어요\\.$', '💌 Invite bonus +{1}P! The friend who invited you also got +{2}P.'],
 /* 1.6.1 · 친구 초대 +500P(포인트 통합) · 최대 5명 · 내 집 먹이 P */
 ['^나 \\+(\\d+)P, 친구 \\+(\\d+)P · 최대 (\\d+)명 · 로그인 후 첫 미션 완료 시 지급$', 'You +{1}P, friend +{2}P · up to {3} friends · awarded after your first mission once signed in'],
 ['^초대한 사람과 초대받은 친구 모두 Google·Apple 로그인 후 첫 미션 1회에 한 번만 \\+(\\d+)P를 받고, 자기 자신은 초대할 수 없어요\\. 초대한 사람은 평생 최대 (\\d+)명까지 보상을 받아요\\.$', 'Both of you get +{1}P once, on your first mission after signing in with Google or Apple. You cannot invite yourself. Each inviter can earn rewards for up to {2} friends in total.'],
 ['^🎉 친구 초대 링크로 들어왔어요! Google·Apple 로그인 후 첫 미션을 완료하면 \\+(\\d+)P를 받아요\\.$', '🎉 You came in through a friend’s invite link! Sign in with Google or Apple, then complete your first mission to get +{1}P.'],
 /* 2027-01-01 · 팀 걷기(1.2.0) · 건강 앱 자동 연동 */
 ['^내가 방금 ([\\d,]+)걸음 추가했어요$', 'You just added {1} steps'],
 ['^(.+)님이 방금 ([\\d,]+)걸음 추가했어요$', '{1} just added {2} steps'],
 ['^🎁 오늘 \\+(\\d+)P 받기$', '🎁 Claim +{1}P today'],
 ['^오늘 (\\d+)P 받았어요$', '{1}P claimed today'],
 ['^팀 목표 ([\\d,]+)걸음까지 ([\\d,]+)걸음 남았어요$', '{2} steps to the {1}-step team goal'],
 ['^팀 코드 ([A-Z0-9]+)$', 'Team code {1}'],
 ['^(.+) · (\\d+)/(\\d+)명$', '{1} · {2}/{3} members'],
 ['^팀 정원\\((\\d+)명\\)이 가득 찼어요$', 'The team is full (up to {1} members).'],
 ['^([\\d,]+)걸음$', '{1} steps'],
 ['^👥 팀에 합류했어요! 오늘 함께 ([\\d,]+)걸음 걸었어요\\.$', '👥 Joined the team! {1} steps together today.'],
 ['^👥 초대 링크로 팀에 합류했어요! 오늘 함께 ([\\d,]+)걸음 걸었어요\\.$', '👥 Joined the team via invite link! {1} steps together today.'],
 ['^👏 (.+)님에게 박수를 보냈어요!$', '👏 Clapped for {1}!'],
 ['^\\+([\\d,]+)P! 👥 팀 보상$', '+{1}P! 👥 Team reward'],
 ['^함께 걸은 ([\\d,]+)걸음 · (.+)걸음 구간$', '{1} steps together · {2} step tiers'],
 ['^팀 보상 \\+([\\d,]+)P를 받았어요!$', 'Team reward +{1}P claimed!'],
 ['^([\\d,]+)걸음 구간 · 광고를 봤어요$', '{1}-step tier · ad watched'],
 ['^연결됨 · 오늘 ([\\d,]+)걸음 불러옴$', 'Connected · imported {1} steps today'],
 ['^건강 앱에서 오늘 ([\\d,]+)걸음을 불러왔어요\\.$', 'Imported {1} steps for today from your health app.'],
 /* 2027-01-01 · 쓰레기 줍깅 한 바퀴(+2P) 보상 */
 ['^\\+(\\d+)P 받았어요! 한 바퀴 줍깅 완주 보상$', '+{1}P received! Round-complete plogging reward'],
 ['^\\+(\\d+)P! 🗑️ 줍깅 완주$', '+{1}P! 🗑️ Plogging round complete'],
 ['^한 바퀴 10개 완주 · 추정 (.+) 절감$', '10/10 round complete · est. {1} saved'],
 /* 1.7.0 쓰레기 재고·별 상점 동적 문구 */
 ['^([\\d,]+)개$', '{1}'],
 ['^🎉 (.+?)의 쓰레기 (\\d+)개를 다 주웠어요! 보유 쓰레기 (\\d+)개는 그대로 쌓여 있어요\\.$', (a,b,c)=>`🎉 Picked up all ${b} pieces of trash on ${tr(a)}! Your ${c} pieces in stock stay right where they are.`],
 ['^✨ (.+?) 전용$', (a)=>`✨ ${tr(a)} only`],
 ['^🛍️ (.+?) 큰 상점$', (a)=>`🛍️ ${tr(a)} Big Shop`],
 ['^🛍️ (.+?) 큰 상점에서 바꾸기$', (a)=>`🛍️ Trade at the ${tr(a)} Big Shop`],
 ['^🗑️ 한 바퀴 다 주웠어요! 앱에서 광고를 보면 \\+(\\d+)P 보너스를 받을 수 있어요\\.$', '🗑️ Round complete! In the app, watch an ad to get a +{1}P bonus.'],
 /* 2.0(2027-01-02): 별별 특색 활동 · 점원 NPC · 준비 중 별 */
 ['^🚧 (.+?)은 준비 중이에요 · 곧 열려요$', (a)=>`🚧 ${tr(a)} is coming soon`],
 ['^1탭! (.+)$', (a)=>`One tap! ${tr(a)}`],
 ['^(.+?) 점원$', (a)=>`${tr(a)} the shopkeeper`],
 ['^(.+?) 상점 · (.+?) 점원$', (a,b)=>`${tr(a)} shop · ${tr(b)} shopkeeper`],
 ['^🏠 넓히기 (\\d+)P$', (a)=>`🏠 Expand ${a}P`],
 ['^초록숨별 숲속 친구 · (.+)$', (a)=>`Greenbreath Star forest friend · ${tr(a)}`],
 ['^(.+?): 좋아! 숲에서 또 만나자!$', (a)=>`${a}: Sure! See you in the forest again!`],
 ['^(.+?) 특색 활동$', (a)=>`${tr(a)} special activity`],
 ['^(.+?)에만 있는 특색 활동이에요!$', (a)=>`A special activity only on ${tr(a)}!`],
 ['^오늘의 1탭 활동 · (.+)$', (a)=>`Today's one-tap activity · ${tr(a)}`],
 ['^(.+?)이 기다리고 있어요\\. 1탭 활동을 해 볼까요\\?$', (a)=>`${tr(a)} is waiting. Try the one-tap activity?`],
 ['^(.+?): 다음에 또 오세요!$', (a)=>`${a}: See you next time!`],
 ['^🚧 (.+?) · 준비 중$', (a)=>`🚧 ${tr(a)} · coming soon`],
 /* 2.3(2027-01-02): ♻️ 분리수거 팡! 동적 문구 */
 ['^레벨 (\\d+)$', 'Level {1}'],
 ['^레벨 (\\d+) 클리어$', 'Level {1} cleared'],
 ['^최고 콤보 ×(\\d+)$', 'Best combo ×{1}'],
 ['^콤보 ×(\\d+)$', 'Combo ×{1}'],
 ['^♻️ 재활용 재료 \\+(\\d+)개$', '♻️ Recycled material +{1}'],
 ['^보유 쓰레기 (\\d+)개$', 'Trash in stock: {1}'],
 ['^오늘 (\\d+)/(\\d+)회 받았어요$', 'Claimed {1}/{2} today'],
 ['^📺 광고 보고 \\+(\\d+)P 받기$', '📺 Watch ad · +{1}P'],
 ['^📺 광고 보고 (\\d+)칸 비우기$', '📺 Watch ad · free {1} slot'],
 ['^(\\d+)개 접시$', '{1} items'],
 ['^빈 접시$', 'Empty plate'],
 ['^🎉 분리수거 팡 클리어! ♻️ 재활용 재료 \\+(\\d+)개$', '🎉 Recycling Pop cleared! ♻️ Recycled material +{1}'],
 /* 안내 문단처럼 앞에 '✦ '이 붙은 글 */
 ['^✦ (.+)$', (a)=>`✦ ${tr(a)}`],
 /* 2.5(2027-01-03): 빌런 휙휙 · 같이 산책 알림 문구 */
 ['^😈 (.+?)를 잡았어요! 보유 쓰레기 \\+1 \\((\\d+)개\\) · 20초 뒤에 또 잡을 수 있어요$', (a,b)=>`Caught ${tr(a)}! Trash in stock +1 (${b}) · You can catch it again in 20s`],
 ['^😈 (.+?): (.+)$', (a,b)=>`😈 ${tr(a)}: ${tr(b)}`],
 ['^(.+?): 좋아! 같이 걸을게~ 토끼 뒤를 쫄랑쫄랑 따라갈게 🐾$', (a)=>`${a}: Okay! Let's walk together~ I'll toddle right behind you 🐾`],
 ['^(.+?): 같이 걸어줘서 고마워! 이제 내 자리로 돌아갈게~$', (a)=>`${a}: Thanks for walking with me! I'll head back to my spot now~`],
 ['^(.+?): 지금은 같이 못 걸어가…$', (a)=>`${a}: Can't walk together right now…`],
];

/* ── 실행부 ─────────────────────────────────────────────────────────────── */
let lang='ko';
let exactMap=null;
let patterns=null;
let nameRe=null;
let observer=null;
let started=false;
let origMeta=null;
const textState=new WeakMap();   // Text -> {src, out}
const attrState=new WeakMap();   // Element -> {attr: {src, out}}
const langRows=new Set();
const SKIP_TAGS={SCRIPT:1,STYLE:1,NOSCRIPT:1,TEXTAREA:1,TEMPLATE:1};
const SKIP_SELECTOR='[data-i18n-skip], .chat-bubble';

function escapeRe(s){return s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}
function initTables(){
 if(exactMap)return;
 exactMap=new Map(Object.entries(EXACT));
 patterns=PATTERNS.map(([src,rep])=>[new RegExp(src),rep]);
 const keys=Object.keys(NAMES).sort((a,b)=>b.length-a.length);
 nameRe=new RegExp(keys.map(escapeRe).join('|'),'g');
}
/* 한국어 한 덩어리를 영어로. 못 찾으면 그대로 돌려줍니다. */
function translateCore(core){
 if(!core||!HANGUL.test(core))return core;
 if(exactMap.has(core))return exactMap.get(core);
 for(const [re,rep] of patterns){
  const m=re.exec(core);
  if(!m)continue;
  if(typeof rep==='function'){
   try{const out=rep(...m.slice(1));if(typeof out==='string')return out}catch(e){return core}
  }else{
   return rep.replace(/\{(\d+)(:t)?\}/g,(_,i,trFlag)=>{
    const g=m[Number(i)]||'';
    return trFlag?translateCore(g):g;
   });
  }
 }
 /* ' · '로 이어 붙인 문장: 조각마다 번역되는지 보고 이어 붙입니다 (예: '초록숨별 · 이끼 숲, …') */
 if(core.includes(' · ')){
  const parts=core.split(' · ');
  if(parts.length>1&&parts.length<=5){
   const out=parts.map(p=>translateCore(p));
   if(out.some((p,i)=>p!==parts[i]))return out.join(' · ');
  }
 }
 /* 고유명사 조각 바꿔 끼우기 (별·미션·요정·아이템 이름 등) */
 const mixed=core.replace(nameRe,s=>NAMES[s]);
 if(mixed!==core)return mixed;
 return core;
}
export function t(text){return lang==='en'?translateCore(String(text??'')):String(text??'')}
/* 문장 조각 번역(패턴 치환 함수 안에서 씀) */
const tr=(s)=>translateCore(String(s??''));
/* 사전 점검용(화면 상태와 무관하게 영어 번역 결과만 돌려줍니다) */
export function english(text){initTables();return translateCore(String(text??''))}

function translateText(text){
 if(lang!=='en'||!text||!HANGUL.test(text))return text;
 const m=/^(\s*)([\s\S]*?)(\s*)$/.exec(text);
 if(!m||!m[2])return text;
 const out=translateCore(m[2]);
 return out===m[2]?text:m[1]+out+m[3];
}

function skipped(node){
 const el=node.nodeType===1?node:node.parentElement;
 if(!el||!el.closest)return false;
 if(el.closest(SKIP_SELECTOR))return true;
 return false;
}
function tagSkipped(node){
 const el=node.nodeType===1?node:node.parentElement;
 return !!(el&&SKIP_TAGS[el.tagName]);
}

/* 텍스트 노드 하나를 현재 언어에 맞춥니다. lang==='ko'면 원문으로 되돌립니다. */
function applyText(node){
 if(!node||node.nodeType!==3)return;
 if(tagSkipped(node)||skipped(node))return;
 const cur=node.nodeValue;
 let rec=textState.get(node);
 if(lang==='en'){
  /* 앱이 방금 새로 쓴 값이면(우리가 만든 영어가 아니면) 그것이 새 원문입니다. */
  const src=(rec&&cur===rec.out)?rec.src:cur;
  const out=translateText(src);
  textState.set(node,{src,out});
  if(out!==cur)node.nodeValue=out;
 }else{
  /* 한국어로 되돌리기: 우리가 바꿔 둔 값이면 원문 복원 */
  if(rec&&cur===rec.out){if(rec.src!==cur)node.nodeValue=rec.src;textState.set(node,{src:rec.src,out:rec.src});}
  else textState.set(node,{src:cur,out:cur});
 }
}

const ATTRS=['placeholder','title','aria-label','alt'];
function applyAttr(el,name){
 if(!el||el.nodeType!==1||!ATTRS.includes(name))return;
 if(el.closest&&el.closest(SKIP_SELECTOR))return;
 if(SKIP_TAGS[el.tagName])return;
 const cur=el.getAttribute(name);
 if(cur==null)return;
 let bag=attrState.get(el);
 if(!bag){bag={};attrState.set(el,bag)}
 const rec=bag[name];
 if(lang==='en'){
  const src=(rec&&cur===rec.out)?rec.src:cur;
  const out=translateText(src);
  bag[name]={src,out};
  if(out!==cur)el.setAttribute(name,out);
 }else{
  if(rec&&cur===rec.out){if(rec.src!==cur)el.setAttribute(name,rec.src);bag[name]={src:rec.src,out:rec.src};}
  else bag[name]={src:cur,out:cur};
 }
}

function walk(root){
 if(!root)return;
 try{
  if(root.nodeType===3){applyText(root);return}
  if(root.nodeType!==1&&root.nodeType!==9&&root.nodeType!==11)return;
  if(root.nodeType===1){
   if(SKIP_TAGS[root.tagName])return;
   if(root.id!=='langBtn'&&root.closest&&root.closest(SKIP_SELECTOR))return;
   for(const a of ATTRS)if(root.hasAttribute&&root.hasAttribute(a))applyAttr(root,a);
  }
  const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT);
  let n=w.currentNode;
  while(n){
   if(n.nodeType===3)applyText(n);
   else if(n.nodeType===1&&n.hasAttribute){
    for(const a of ATTRS)if(n.hasAttribute(a))applyAttr(n,a);
   }
   n=w.nextNode();
  }
 }catch(e){console.warn('[i18n] 화면 번역 중 오류',e)}
}

function syncMeta(){
 try{
  const m=document.querySelector('meta[name="description"]');
  if(!m)return;
  if(origMeta==null)origMeta=m.getAttribute('content')||'';
  m.setAttribute('content',lang==='en'?'Wander cozy stars at your own pace. Walk, or just rest.':origMeta);
 }catch(e){}
}

function syncLangRows(){
 for(const row of langRows){
  if(!row.isConnected){langRows.delete(row);continue}
  row.querySelectorAll('[data-lang]').forEach(b=>{
   const on=b.getAttribute('data-lang')===lang;
   b.classList.toggle('on',on);
   b.setAttribute('aria-pressed',on?'true':'false');
  });
 }
}

function updateLangBtn(){
 try{
  const b=document.getElementById('langBtn');
  if(!b)return;
  /* 1.6.3(2027-01-02): 상단 원형 언어 버튼 — 좁은 원 안에 깔끔하게 EN / 한 */
  b.textContent=lang==='ko'?'EN':'한';
  b.setAttribute('aria-label',lang==='ko'?'Switch language to English':'언어를 한국어로 바꾸기');
  b.setAttribute('title',lang==='ko'?'English':'한국어');
 }catch(e){}
}

function applyLanguage(){
 initTables();
 try{document.documentElement.setAttribute('lang',lang==='en'?'en':'ko')}catch(e){}
 walk(document);
 syncMeta();
 syncLangRows();
 updateLangBtn();
}

function handleMutations(records){
 if(lang!=='en')return;
 for(const r of records){
  try{
   if(r.type==='characterData'){applyText(r.target)}
   else if(r.type==='attributes'){applyAttr(r.target,r.attributeName)}
   else if(r.type==='childList'){
    for(const n of r.addedNodes){if(n.nodeType===3)applyText(n);else if(n.nodeType===1)walk(n)}
   }
  }catch(e){}
 }
}

function detectInitial(){
 try{
  const q=new URLSearchParams(location.search).get('lang');
  if(q==='ko'||q==='en')return {lang:q,persist:false};
 }catch(e){}
 try{
  const saved=localStorage.getItem(LANG_KEY);
  if(saved==='ko'||saved==='en')return {lang:saved,persist:false};
 }catch(e){}
 let primary='';
 try{primary=(navigator.languages&&navigator.languages[0])||navigator.language||'ko'}catch(e){primary='ko'}
 return {lang:String(primary).toLowerCase().startsWith('ko')?'ko':'en',persist:false};
}

export function getLang(){return lang}
export function setLang(next,{persist=true}={}){
 if(next!=='ko'&&next!=='en')return lang;
 lang=next;
 if(persist){try{localStorage.setItem(LANG_KEY,lang)}catch(e){}}
 applyLanguage();
 return lang;
}
/* 안내 패널 안의 '한국어 / English' 선택 줄 */
export function langRow(){
 const row=document.createElement('div');
 row.className='row lang-row';
 row.setAttribute('data-i18n-skip','');
 [['ko','한국어'],['en','English']].forEach(([code,label])=>{
  const b=document.createElement('button');
  b.type='button';b.className='pill lang-opt';b.textContent=label;b.setAttribute('data-lang',code);
  b.addEventListener('click',()=>setLang(code));
  row.append(b);
 });
 langRows.add(row);
 syncLangRows();
 return row;
}
export function initI18n(){
 if(started)return lang;
 started=true;
 initTables();
 const init=detectInitial();
 lang=init.lang;
 if(init.persist){try{localStorage.setItem(LANG_KEY,lang)}catch(e){}}
 try{
  const btn=document.getElementById('langBtn');
  if(btn){btn.setAttribute('type','button');btn.addEventListener('click',()=>setLang(lang==='ko'?'en':'ko'))}
 }catch(e){}
 applyLanguage();
 try{
  observer=new MutationObserver(handleMutations);
  observer.observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:ATTRS});
 }catch(e){console.warn('[i18n] 변경 감시를 시작하지 못했어요',e)}
 return lang;
}
