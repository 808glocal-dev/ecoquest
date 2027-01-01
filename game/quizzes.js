/* 뽀송별 1.3.0 🧠 지식 — 오늘의 1줄 환경 퀴즈 30문제 (2027-01-01 기준 · work/pposong-130-fun-knowledge-info/quizzes-30.json)
   ────────────────────────────────────────────────────────────────────────
   · 하루 1문제: dayIndex = ((KST 연중 일수 - 1) % 30) + 1 → 30일 주기로 돌아옵니다.
   · 정답이면 +1P(하루 1회) — 포인트 적립은 클라이언트가 아니라 서버(api/pposong-ad-reward.js kind:'quiz')만 합니다.
     서버도 KST 오늘의 문제인지 스스로 계산하고, 정답도 서버의 QUIZ_ANSWER 로만 채점합니다.
   · 틀리면 '광고 보고 힌트·재도전' — 광고는 기존 kind:'ad'(2P · 하루 5회 한도)를 그대로 쓰고, 여기서 포인트를 더 주지 않습니다.
   · 문구는 2027-01-01 공개 자료 기준입니다. 해가 바뀌면 금액·기간을 다시 확인하세요.
   · 모든 문제는 한국어 원문 + English(en) 번역을 함께 가집니다(화면 언어에 따라 고릅니다). */
export const QUIZ_AS_OF = '2027-01-01';
export const QUIZ_REWARD = Object.freeze({ points: 1, dailyMax: 1 });
export const QUIZ_CATEGORIES = Object.freeze(['분리배출', '생활탄소', '전자영수증', '에너지', '기후상식']);
export const QUIZ_CATEGORY_EN = Object.freeze({ '분리배출': 'Recycling', '생활탄소': 'Daily carbon', '전자영수증': 'E-receipts', '에너지': 'Energy', '기후상식': 'Climate basics' });
export const QUIZZES = Object.freeze([
 {
  "id": "q01",
  "dayIndex": 1,
  "category": "분리배출",
  "question": "카페에서 받은 종이 영수증, 다 쓴 뒤 어디로 가야 할까요?",
  "choices": [
   "종이류 수거함",
   "종량제 봉투",
   "비닐류 수거함"
  ],
  "answerIndex": 1,
  "explainShort": "영수증은 감열지라 종이에 약품을 입혀 만든 거예요. 재활용을 방해하니 그대로 종량제 봉투에.",
  "sourceUrl": "https://www.korea.kr/multi/visualNewsView.do?newsId=148918297",
  "sourceNote": "환경부 카드뉴스 '지구를 구하는 일상 속 분리배출 - 종이 편'(2023-07-31)",
  "rewardPoint": 1,
  "retryWithAd": true,
  "en": {
   "question": "You got a paper receipt at a cafe. Where should it go once you're done?",
   "choices": [
    "Paper recycling bin",
    "Pay-as-you-throw bag",
    "Vinyl/plastic film bin"
   ],
   "explainShort": "Receipts are thermal paper treated with chemicals. They get in the way of paper recycling, so put them in the pay-as-you-throw bag."
  }
 },
 {
  "id": "q02",
  "dayIndex": 2,
  "category": "분리배출",
  "question": "반짝이는 알루미늄 호일, 다 쓰고 나면 어디로 보내야 할까요?",
  "choices": [
   "금속캔과 함께",
   "종량제 봉투",
   "비닐류 수거함"
  ],
  "answerIndex": 1,
  "explainShort": "얇고 구겨진 호일은 선별 과정에서 걸러지지 않아요. 금속이어도 캔이 아니라 종량제 봉투로 보내요.",
  "sourceUrl": "https://news.seoul.go.kr/env/archives/564022",
  "sourceNote": "서울시 '헷갈리는 분리배출 기준'(2025-07-18·2025-08-06 수정) — 재활용 비해당 품목 표",
  "rewardPoint": 1,
  "retryWithAd": true,
  "en": {
   "question": "Shiny aluminium foil — where should it go after you use it?",
   "choices": [
    "With metal cans",
    "Pay-as-you-throw bag",
    "Vinyl/plastic film bin"
   ],
   "explainShort": "Thin, crumpled foil is not caught in sorting. Even though it is metal, it is not a can — put it in the pay-as-you-throw bag."
  }
 },
 {
  "id": "q03",
  "dayIndex": 3,
  "category": "분리배출",
  "question": "다 마신 종이컵, 어떻게 버리는 게 맞을까요?",
  "choices": [
   "내용물을 비우고 헹궈 압착해 종이류로",
   "플라스틱류로",
   "씻지 말고 종량제 봉투로"
  ],
  "answerIndex": 0,
  "explainShort": "내용물을 비우고 물로 헹군 뒤 포개어 종이류로 내요. 다만 양면이 코팅된 종이컵은 종량제 봉투예요.",
  "sourceUrl": "https://news.seoul.go.kr/env/archives/564022",
  "sourceNote": "서울시 분리배출 기준 + 환경부 '재활용가능자원의 분리수거 등에 관한 지침' 별표 1(종이컵 배출요령)",
  "rewardPoint": 1,
  "retryWithAd": true,
  "en": {
   "question": "What is the right way to throw away a used paper cup?",
   "choices": [
    "Empty, rinse and flatten it into paper",
    "Into plastics",
    "Unwashed, into the pay-as-you-throw bag"
   ],
   "explainShort": "Empty it, rinse with water, stack and flatten into paper recycling. Paper cups coated on both sides, however, go in the pay-as-you-throw bag."
  }
 },
 {
  "id": "q04",
  "dayIndex": 4,
  "category": "분리배출",
  "question": "우유팩을 헹궈서 종이류 수거함에 넣으면 될까요?",
  "choices": [
   "네, 종이니까요",
   "아니요, 종이팩 전용 수거함에",
   "아니요, 종량제 봉투에"
  ],
  "answerIndex": 1,
  "explainShort": "우유팩은 비닐이 코팅돼 일반 폐지와 섞이면 재활용이 어려워요. 헹궈 말린 뒤 종이팩 전용 수거함에, 없으면 끈으로 묶어 종이류와 구분해요.",
  "sourceUrl": "https://www.korea.kr/multi/visualNewsView.do?newsId=148918297",
  "sourceNote": "환경부 카드뉴스 '분리배출 - 종이 편' (우유팩은 일반팩·멸균팩으로 구분)",
  "rewardPoint": 1,
  "retryWithAd": true,
  "en": {
   "question": "Can a rinsed milk carton go in the paper recycling bin?",
   "choices": [
    "Yes, it is paper",
    "No, into a carton-only bin",
    "No, into the pay-as-you-throw bag"
   ],
   "explainShort": "Milk cartons are coated with plastic, so they are hard to recycle if mixed with ordinary waste paper. Rinse, dry and put them in a carton-only bin; if there is none, tie them separately from paper."
  }
 },
 {
  "id": "q05",
  "dayIndex": 5,
  "category": "분리배출",
  "question": "택배에서 온 아이스팩, 겉면에 '물 100%'라고 적혀 있다면?",
  "choices": [
   "가위로 잘라 물은 버리고, 포장재는 비닐류로",
   "뜯지 말고 종량제 봉투에 통째로",
   "주민센터 전용 수거함에 그대로"
  ],
  "answerIndex": 0,
  "explainShort": "물 아이스팩은 물을 버리고 포장재를 비닐류로 내요. 물 대신 젤(고흡수성 수지)이 든 아이스팩은 전용 수거함, 없으면 종량제 봉투예요.",
  "sourceUrl": "https://www.korea.kr/multi/visualNewsView.do?newsId=148920698",
  "sourceNote": "환경부 카드뉴스 '지구를 구하는 일상 속 분리배출 - 포장재 편'(2023-09-25)",
  "rewardPoint": 1,
  "retryWithAd": true,
  "en": {
   "question": "An ice pack from a delivery says '100% water' on the outside. What do you do?",
   "choices": [
    "Cut it open, pour out the water, and put the wrapper in vinyl",
    "Throw it away whole, unopened, in the pay-as-you-throw bag",
    "Drop it as is in the district office's dedicated bin"
   ],
   "explainShort": "For water ice packs, pour out the water and put the wrapper in vinyl. Gel ice packs (superabsorbent polymer) go in a dedicated bin, or in the pay-as-you-throw bag if there is none."
  }
 },
 {
  "id": "q06",
  "dayIndex": 6,
  "category": "분리배출",
  "question": "사과를 감싸던 하얀 그물망, 스티로폼이니까 분리배출하면 될까요?",
  "choices": [
   "네, 스티로폼이라 분리배출",
   "아니요, 과일 포장망은 종량제 봉투",
   "비닐류 수거함에"
  ],
  "answerIndex": 1,
  "explainShort": "스티로폼처럼 보여도 재질이 달라 재활용이 안 돼요. 서울시 기준은 종량제 봉투예요.",
  "sourceUrl": "https://news.seoul.go.kr/env/archives/564022",
  "sourceNote": "서울시 '헷갈리는 분리배출 기준' — 발포합성수지 비해당 품목(과일망)",
  "rewardPoint": 1,
  "retryWithAd": true,
  "en": {
   "question": "The white foam net around an apple — since it is styrofoam, can it be recycled?",
   "choices": [
    "Yes, it is styrofoam so recycle it",
    "No, fruit foam nets go in the pay-as-you-throw bag",
    "Into the vinyl bin"
   ],
   "explainShort": "It looks like styrofoam but is a different material and cannot be recycled. Seoul's rule puts it in the pay-as-you-throw bag."
  }
 },
 {
  "id": "q07",
  "dayIndex": 7,
  "category": "분리배출",
  "question": "다 쓴 칫솔, 플라스틱이니까 플라스틱류로 버리면 될까요?",
  "choices": [
   "네, 플라스틱류",
   "아니요, 종량제 봉투",
   "칫솔은 의류 수거함에"
  ],
  "answerIndex": 1,
  "explainShort": "칫솔은 손잡이·모·고무가 뒤섞여 재활용이 어려워요. 서울시 기준은 종량제 봉투예요.",
  "sourceUrl": "https://news.seoul.go.kr/env/archives/564022",
  "sourceNote": "서울시 '헷갈리는 분리배출 기준' — 합성수지 용기·트레이류 비해당 품목(칫솔)",
  "rewardPoint": 1,
  "retryWithAd": true,
  "en": {
   "question": "A used toothbrush is plastic — can it go in with plastics?",
   "choices": [
    "Yes, into plastics",
    "No, into the pay-as-you-throw bag",
    "Toothbrushes go in clothing bins"
   ],
   "explainShort": "Toothbrushes mix handle, bristles and rubber, so they are hard to recycle. Seoul's rule puts them in the pay-as-you-throw bag."
  }
 },
 {
  "id": "q08",
  "dayIndex": 8,
  "category": "분리배출",
  "question": "음식을 튀기고 남은 기름, 이제는 어떻게 버리는 게 좋을까요?",
  "choices": [
   "하수구에 흘려보내면 돼요",
   "전용 수거함이나 주민센터로 가져가요",
   "화분 흙에 부어요"
  ],
  "answerIndex": 1,
  "explainShort": "폐식용유는 2025년 순환자원으로 지정돼 전용 수거함이나 주민센터로 모아요. 소량이면 키친타월에 흡수시켜 종량제 봉투에 넣어요.",
  "sourceUrl": "https://www.korea.kr/news/reporterView.do?newsId=148952182",
  "sourceNote": "대한민국 정책브리핑 '폐식용유, 이제는 분리수거함으로 직행!'(2025-10-23)",
  "rewardPoint": 1,
  "retryWithAd": true,
  "en": {
   "question": "What is the best way to get rid of oil left over from frying?",
   "choices": [
    "Pour it down the drain",
    "Take it to a dedicated bin or the district office",
    "Pour it into plant soil"
   ],
   "explainShort": "Waste cooking oil was designated a circular resource in 2025, so collect it at a dedicated bin or the district office. Small amounts can be absorbed in a paper towel and put in the pay-as-you-throw bag."
  }
 },
 {
  "id": "q09",
  "dayIndex": 9,
  "category": "생활탄소",
  "question": "텀블러를 가져가 탄소중립포인트를 받으면 개당 얼마가 쌓일까요? (2026년 기준)",
  "choices": [
   "100원",
   "300원",
   "1,000원"
  ],
  "answerIndex": 1,
  "explainShort": "텀블러·다회용컵 이용은 개당 300원. 연 7만 원까지 차곡차곡 모여요.",
  "sourceUrl": "https://www.cpoint.or.kr/netzero/site/cntnts/CNTNTS_002.do",
  "sourceNote": "탄소중립포인트 녹색생활실천 누리집 '인센티브 안내'",
  "rewardPoint": 1,
  "retryWithAd": true,
  "en": {
   "question": "How much carbon-neutral point do you earn per tumbler use? (2026 rates)",
   "choices": [
    "100 won",
    "300 won",
    "1,000 won"
   ],
   "explainShort": "A tumbler or reusable cup earns 300 won each. It adds up to 70,000 won a year."
  }
 },
 {
  "id": "q10",
  "dayIndex": 10,
  "category": "생활탄소",
  "question": "탄소중립포인트 녹색생활실천, 1년에 최대 얼마까지 받을 수 있을까요?",
  "choices": [
   "7만 원",
   "10만 원",
   "20만 원"
  ],
  "answerIndex": 0,
  "explainShort": "모든 항목을 합쳐 1인 연 70,000원까지. 1포인트가 1원이에요.",
  "sourceUrl": "https://www.cpoint.or.kr/netzero/site/cntnts/CNTNTS_001.do",
  "sourceNote": "탄소중립포인트 녹색생활실천 '제도소개' — 1인당 최대 7만원 지원",
  "rewardPoint": 1,
  "retryWithAd": true,
  "en": {
   "question": "What is the most you can receive in a year under the carbon-neutral Green Living points?",
   "choices": [
    "70,000 won",
    "100,000 won",
    "200,000 won"
   ],
   "explainShort": "All items together cap at 70,000 won per person per year. One point is one won."
  }
 },
 {
  "id": "q11",
  "dayIndex": 11,
  "category": "생활탄소",
  "question": "카페에서 개인컵을 내밀었더니 500원을 깎아 줬다. 2026년 서울시 '개인컵 할인제' 기준으로 맞는 설명은?",
  "choices": [
   "매장 할인 100원 이상 + 서울시 지원 400원",
   "서울시가 500원을 전액 부담",
   "개인컵을 쓰면 무조건 2,500원 할인"
  ],
  "answerIndex": 0,
  "explainShort": "매장 자체 할인(100원 이상)에 서울시 지원금 400원을 더해 한 잔당 최소 500원. 월 1회 '텀블러데이'에는 한 잔당 2,500원까지 할인돼요.",
  "sourceUrl": "https://news.seoul.go.kr/env/archives/569505",
  "sourceNote": "서울시 '개인 컵 쓰면 최소 500원 할인 받는 서울시의 개인컵 할인제'(2026-06-01)",
  "rewardPoint": 1,
  "retryWithAd": true,
  "en": {
   "question": "A cafe took 500 won off when you handed over your own cup. Which matches Seoul's 2026 personal-cup discount?",
   "choices": [
    "100 won or more shop discount + 400 won Seoul support",
    "Seoul pays the whole 500 won",
    "Any personal cup gets a 2,500 won discount"
   ],
   "explainShort": "A shop discount of 100 won or more plus 400 won from Seoul makes at least 500 won off per drink. On the once-a-month 'Tumbler Day' the discount reaches 2,500 won per drink."
  }
 },
 {
  "id": "q12",
  "dayIndex": 12,
  "category": "생활탄소",
  "question": "음료를 일회용컵에 담아 사면 보증금 300원을 냈다가 컵을 돌려주면 돌려받는 제도, 지금은 어디까지 시행 중일까요?",
  "choices": [
   "전국 모든 카페",
   "제주·세종만",
   "서울만"
  ],
  "answerIndex": 1,
  "explainShort": "1회용컵 보증금제는 전국 시행이 미뤄져 지금은 제주와 세종에서만 시행돼요.",
  "sourceUrl": "https://www.yna.co.kr/view/AKR20261230088400004",
  "sourceNote": "연합뉴스 '환경단체, 일회용컵 보증금제 전국확대 지연…환경부장관 고발'(2026-12-30)",
  "rewardPoint": 1,
  "retryWithAd": true,
  "en": {
   "question": "The disposable cup deposit of 300 won — where is it in force now?",
   "choices": [
    "All cafes nationwide",
    "Only Jeju and Sejong",
    "Only Seoul"
   ],
   "explainShort": "Nationwide rollout was delayed, so the disposable cup deposit is in force only in Jeju and Sejong for now."
  }
 },
 {
  "id": "q13",
  "dayIndex": 13,
  "category": "생활탄소",
  "question": "장바구니를 챙겨 가면 탄소중립포인트가 얼마나 쌓일까요?",
  "choices": [
   "1회 50원",
   "1회 300원",
   "포인트는 없어요"
  ],
  "answerIndex": 0,
  "explainShort": "2026년 새로 생긴 항목이에요. 다회용 장바구니로 포장하면 회당 50원, 개인용기 식품 포장은 회당 500원이에요.",
  "sourceUrl": "https://www.cpoint.or.kr/netzero/site/cntnts/CNTNTS_002.do",
  "sourceNote": "탄소중립포인트 녹색생활실천 '인센티브 안내' (2026년 신설 항목)",
  "rewardPoint": 1,
  "retryWithAd": true,
  "en": {
   "question": "How much carbon-neutral point do you earn for bringing a reusable shopping bag?",
   "choices": [
    "50 won per use",
    "300 won per use",
    "No points"
   ],
   "explainShort": "This item was added in 2026. A reusable shopping bag earns 50 won per use, and packing food in your own container earns 500 won per use."
  }
 },
 {
  "id": "q14",
  "dayIndex": 14,
  "category": "생활탄소",
  "question": "서울시 기후동행카드 30일권은 2026년 10월 1일부터 어떻게 됐을까요?",
  "choices": [
   "더 저렴해졌다",
   "정부 모두의 카드와 합쳐진 '기후동행카드 플러스'로 바뀌었다",
   "요금이 두 배로 올랐다"
  ],
  "answerIndex": 1,
  "explainShort": "기후동행카드 30일권은 2026년 9월 29일까지 쓰고, 정부 모두의 카드(K-패스)와 합쳐진 '기후동행카드 플러스'로 바뀌었어요.",
  "sourceUrl": "https://www.seoul.go.kr/news/news_report.do?nttNo=459855",
  "sourceNote": "서울시 '(석간) 서울發 기후동행카드, 정부 모두의카드와 통합…기후동행카드 플러스 출시'(2026-06-17)",
  "rewardPoint": 1,
  "retryWithAd": true,
  "en": {
   "question": "What happened to Seoul's Climate Companion Card 30-day pass from 1 October 2026?",
   "choices": [
    "It got cheaper",
    "It became 'Climate Companion Card Plus', merged with the national All Card",
    "The fare doubled"
   ],
   "explainShort": "The 30-day Climate Companion Card was sold until 29 September 2026 and replaced by 'Climate Companion Card Plus', merged with the national K-Pass (All Card)."
  }
 },
 {
  "id": "q15",
  "dayIndex": 15,
  "category": "전자영수증",
  "question": "전자영수증 한 장을 받으면 온실가스가 얼마나 줄어들까요? (한국환경공단 산정 기준)",
  "choices": [
   "약 0.59g",
   "약 59g",
   "약 590g"
  ],
  "answerIndex": 0,
  "explainShort": "전자영수증 1건당 약 0.59g CO₂e 감축. 뽀송별의 '1P ≈ 0.59g' 환산값도 이 기준을 참고했어요.",
  "sourceUrl": "https://www.pedien.com/html/view.php?idx=1258679",
  "sourceNote": "피디언뉴스 '광명시, 전자영수증 발급하면 탄소저금통 300포인트 지급'(2026-12-01) — 한국환경공단 산정 기준 약 0.59g 인용",
  "rewardPoint": 1,
  "retryWithAd": true,
  "en": {
   "question": "How much greenhouse gas does one e-receipt save? (Korea Environment Corporation estimate)",
   "choices": [
    "About 0.59g",
    "About 59g",
    "About 590g"
   ],
   "explainShort": "About 0.59g CO2e saved per e-receipt. Puffstar's '1P ≈ 0.59g' estimate is based on this figure."
  }
 },
 {
  "id": "q16",
  "dayIndex": 16,
  "category": "전자영수증",
  "question": "KISA 연구에서 공인전자영수증 1장당 탄소 절감 효과를 얼마로 봤을까요?",
  "choices": [
   "약 1.58g",
   "약 15.8g",
   "약 158g"
  ],
  "answerIndex": 0,
  "explainShort": "KISA는 종이영수증 대비 1장당 약 1.58g CO₂e를 줄인다고 봤어요. 조사 기관마다 숫자는 조금씩 달라요.",
  "sourceUrl": "https://www.kisa.or.kr/402/form?postSeq=2490",
  "sourceNote": "KISA 'KISA, 서울시와 전자영수증 확산으로 탄소저감 실천 앞장'(2025-04-07)",
  "rewardPoint": 1,
  "retryWithAd": true,
  "en": {
   "question": "In the KISA study, how much carbon does one certified e-receipt save?",
   "choices": [
    "About 1.58g",
    "About 15.8g",
    "About 158g"
   ],
   "explainShort": "KISA estimates about 1.58g CO2e less than a paper receipt per receipt. Numbers vary slightly by institution."
  }
 },
 {
  "id": "q17",
  "dayIndex": 17,
  "category": "전자영수증",
  "question": "2018년 한 해 우리나라에서 찍힌 종이영수증은 몇 건이었을까요?",
  "choices": [
   "약 1,290만 건",
   "약 129억 건",
   "약 129억 톤"
  ],
  "answerIndex": 1,
  "explainShort": "129억 건이에요. 이걸 만들려고 20년생 나무 약 12만 그루가 베였다고 해요.",
  "sourceUrl": "https://news.kbs.co.kr/news/view.do?ncd=5437467",
  "sourceNote": "KBS [환경K] '영수증은 안 주셔도 됩니다'(2022-04-11) — 환경공단 인터뷰 인용",
  "rewardPoint": 1,
  "retryWithAd": true,
  "en": {
   "question": "How many paper receipts were printed in Korea in 2018?",
   "choices": [
    "About 12.9 million",
    "About 12.9 billion",
    "About 12.9 billion tonnes"
   ],
   "explainShort": "12.9 billion. About 120,000 twenty-year-old trees were cut to make them."
  }
 },
 {
  "id": "q18",
  "dayIndex": 18,
  "category": "전자영수증",
  "question": "2026년부터 전자영수증을 한 건 받으면 탄소중립포인트는 얼마가 쌓일까요?",
  "choices": [
   "10원",
   "100원",
   "500원"
  ],
  "answerIndex": 0,
  "explainShort": "2026년 1월부터 100원에서 10원으로 내려갔어요. 대신 나무심기(3,000원)·가정용 베란다 태양광(10,000원)이 새로 생겼어요.",
  "sourceUrl": "https://www.cpoint.or.kr/netzero/notice/nv_noticeView.do?currentPageNo=1&firstIndex=&noticeId=236",
  "sourceNote": "탄소중립포인트 공지 '2026년 탄소중립포인트 제도 주요 변경사항 안내'(2025-12-18)",
  "rewardPoint": 1,
  "retryWithAd": true,
  "en": {
   "question": "From 2026, how much carbon-neutral point does one e-receipt earn?",
   "choices": [
    "10 won",
    "100 won",
    "500 won"
   ],
   "explainShort": "From January 2026 it dropped from 100 won to 10 won. In exchange, tree planting (3,000 won) and balcony solar (10,000 won) were added."
  }
 },
 {
  "id": "q19",
  "dayIndex": 19,
  "category": "에너지",
  "question": "2027년 1월 검침분부터 주택용 에너지캐시백, 직전 2년 같은 달보다 얼마나 아껴야 받을 수 있을까요?",
  "choices": [
   "1% 이상",
   "3% 이상",
   "10% 이상"
  ],
  "answerIndex": 1,
  "explainShort": "2026년 하반기에는 한시적으로 1%까지 낮췄다가, 2027년 1월 검침분부터 3% 이상·1kWh당 30~100원 기본 기준으로 돌아왔어요.",
  "sourceUrl": "https://www.diarypoint.com/news/articleView.html?idxno=8970",
  "sourceNote": "다이어리포인트 '한전 에너지캐시백 1% 기준 종료…2027년 1월부턴 3% 절감해야 차감'(2026-12-30) — 한전 기본공급약관 시행세칙 제48조의6 기준",
  "rewardPoint": 1,
  "retryWithAd": true,
  "en": {
   "question": "For residential energy cashback from the January 2027 meter reading, how much must you save against the same month of the previous two years?",
   "choices": [
    "1% or more",
    "3% or more",
    "10% or more"
   ],
   "explainShort": "It was temporarily lowered to 1% in late 2026, and from the January 2027 reading it returns to 3% or more, 30–100 won per kWh."
  }
 },
 {
  "id": "q20",
  "dayIndex": 20,
  "category": "에너지",
  "question": "주택용 에너지캐시백은 어떻게 돌려받나요?",
  "choices": [
   "다음 달 전기요금에서 차감",
   "계좌로 현금 입금",
   "상품권으로 우편 발송"
  ],
  "answerIndex": 0,
  "explainShort": "현금이 아니라 다음 달 전기요금 청구서에서 차감돼요. 기준은 달력이 아니라 우리 집 검침일이에요.",
  "sourceUrl": "https://www.diarypoint.com/news/articleView.html?idxno=8970",
  "sourceNote": "다이어리포인트(2026-12-30) — 익월 전기요금 청구서 차감·검침일 기준 안내",
  "rewardPoint": 1,
  "retryWithAd": true,
  "en": {
   "question": "How do you get residential energy cashback back?",
   "choices": [
    "Deducted from next month's electricity bill",
    "Paid in cash to your bank account",
    "Mailed as a gift voucher"
   ],
   "explainShort": "No cash — it is deducted from next month's electricity bill. The reference is your home's meter reading date, not the calendar month."
  }
 },
 {
  "id": "q21",
  "dayIndex": 21,
  "category": "에너지",
  "question": "2027년 기본 기준, 전기를 20% 이상~30% 이하 아꼈을 때 1kWh당 캐시백은?",
  "choices": [
   "30원",
   "60원",
   "100원"
  ],
  "answerIndex": 2,
  "explainShort": "20~30% 이하는 1kWh당 100원이에요. 10~20%는 80원, 5~10%는 60원, 3~5%는 30원이고 절감률 30%까지만 인정돼요.",
  "sourceUrl": "https://www.diarypoint.com/news/articleView.html?idxno=8970",
  "sourceNote": "다이어리포인트(2026-12-30) — 2027년 기본 기준 구간별 단가표",
  "rewardPoint": 1,
  "retryWithAd": true,
  "en": {
   "question": "Under the 2027 basic rates, what is the cashback per kWh when you save 20% to 30% of electricity?",
   "choices": [
    "30 won",
    "60 won",
    "100 won"
   ],
   "explainShort": "20–30% gives 100 won per kWh. 10–20% is 80 won, 5–10% is 60 won, 3–5% is 30 won, and saving is recognised up to 30%."
  }
 },
 {
  "id": "q22",
  "dayIndex": 22,
  "category": "에너지",
  "question": "여름철 실내 적정 냉방온도, 한국에너지공단이 권하는 숫자는?",
  "choices": [
   "18℃",
   "22℃",
   "26℃"
  ],
  "answerIndex": 2,
  "explainShort": "여름 26℃, 겨울 20℃가 '온도주의' 캠페인의 적정 온도예요.",
  "sourceUrl": "https://www.energy.or.kr/front/board/View3.do?boardMngNo=3&boardNo=10024905",
  "sourceNote": "한국에너지공단 보도자료 'ThinQ 26℃ 챌린지 시즌2'(2025-07-21) — 온도주의(여름 26℃·겨울 20℃)",
  "rewardPoint": 1,
  "retryWithAd": true,
  "en": {
   "question": "What summer indoor cooling temperature does the Korea Energy Agency recommend?",
   "choices": [
    "18℃",
    "22℃",
    "26℃"
   ],
   "explainShort": "26℃ in summer and 20℃ in winter are the 'right temperature' campaign settings."
  }
 },
 {
  "id": "q23",
  "dayIndex": 23,
  "category": "에너지",
  "question": "겨울에 난방 온도를 1℃ 낮추면 에너지는 얼마나 아낄까요?",
  "choices": [
   "약 0.7%",
   "약 7%",
   "약 70%"
  ],
  "answerIndex": 1,
  "explainShort": "1℃ 낮추면 에너지 소비를 약 7% 줄일 수 있어요. 겨울 적정 실내온도는 20℃ 안팎이에요.",
  "sourceUrl": "https://min24.energy.or.kr/consult/info/view4.do",
  "sourceNote": "한국에너지공단 냉난방 효율개선 지원안내센터 '난방비 절약 실천요령' — 1℃ 낮추면 7% 절감",
  "rewardPoint": 1,
  "retryWithAd": true,
  "en": {
   "question": "Lowering the heating temperature by 1℃ in winter saves about how much energy?",
   "choices": [
    "About 0.7%",
    "About 7%",
    "About 70%"
   ],
   "explainShort": "Lowering it by 1℃ cuts energy use by about 7%. The recommended winter indoor temperature is around 20℃."
  }
 },
 {
  "id": "q24",
  "dayIndex": 24,
  "category": "에너지",
  "question": "2027년 1월 1일부터 탄소중립포인트 '에너지' 분야는 어떻게 될까요?",
  "choices": [
   "계속 신규 가입을 받는다",
   "신규 가입이 멈추고 전기 실적 인정이 끝난다",
   "자동차 분야까지 함께 없어진다"
  ],
  "answerIndex": 1,
  "explainShort": "에너지 분야는 2027년부터 단계적으로 종료돼요. 전기 실적은 1월 1일부터, 수도·가스는 7월 1일부터 인정되지 않고요. 녹색생활실천(연 7만 원)과 자동차 분야는 계속 운영돼요.",
  "sourceUrl": "https://www.chungju.go.kr/mayor/selectBbsNttView.do?bbsNo=6&key=4060&nttNo=328824",
  "sourceNote": "충주시 보도자료 '탄소중립포인트제 에너지 분야 단계적 종료 안내'(2026-12-22) — 기후에너지환경부 방침",
  "rewardPoint": 1,
  "retryWithAd": true,
  "en": {
   "question": "What happens to the 'energy' field of carbon-neutral points from 1 January 2027?",
   "choices": [
    "It keeps taking new sign-ups",
    "New sign-ups stop and electricity records are no longer accepted",
    "The car field ends too"
   ],
   "explainShort": "The energy field winds down from 2027. Electricity records stop from 1 January, water and gas from 1 July. Green Living (70,000 won a year) and the car field continue."
  }
 },
 {
  "id": "q25",
  "dayIndex": 25,
  "category": "기후상식",
  "question": "우리나라가 약속한 2050년의 목표는 무엇일까요?",
  "choices": [
   "탄소중립 — 온실가스 순배출 0",
   "석탄 발전 100%",
   "온실가스 40% 늘리기"
  ],
  "answerIndex": 0,
  "explainShort": "2050년에는 온실가스 순배출을 0으로 만드는 '2050 탄소중립'이 목표예요.",
  "sourceUrl": "https://www.korea.kr/news/policyNewsView.do?newsId=148894861",
  "sourceNote": "대한민국 정책브리핑 ''2050 탄소중립 시나리오', '2030 40% 감축안' 국무회의 의결'(2021-10-27)",
  "rewardPoint": 1,
  "retryWithAd": true,
  "en": {
   "question": "What is Korea's goal for 2050?",
   "choices": [
    "Carbon neutrality — net zero greenhouse gas emissions",
    "100% coal power",
    "Increase greenhouse gases by 40%"
   ],
   "explainShort": "The goal is '2050 carbon neutrality' — bringing net greenhouse gas emissions to zero by 2050."
  }
 },
 {
  "id": "q26",
  "dayIndex": 26,
  "category": "기후상식",
  "question": "2030년 국가 온실가스 감축목표(NDC): 2018년 대비 얼마나 줄이기로 했을까요?",
  "choices": [
   "20%",
   "40%",
   "70%"
  ],
  "answerIndex": 1,
  "explainShort": "2018년 7억 2,760만 톤에서 40% 줄여, 2030년에는 4억 3,660만 톤이 목표예요.",
  "sourceUrl": "https://www.opm.go.kr/opm/info/NDC-new-version.do",
  "sourceNote": "국무조정실 '국가온실가스감축 목표(NDC)' — 2018년 대비 40% 감축",
  "rewardPoint": 1,
  "retryWithAd": true,
  "en": {
   "question": "Korea's 2030 NDC: how much is it to be cut against 2018?",
   "choices": [
    "20%",
    "40%",
    "70%"
   ],
   "explainShort": "A 40% cut from 727.6 million tonnes in 2018, aiming for 436.6 million tonnes in 2030."
  }
 },
 {
  "id": "q27",
  "dayIndex": 27,
  "category": "기후상식",
  "question": "2018년 우리나라 온실가스 총배출량은 얼마였을까요?",
  "choices": [
   "약 1억 2,760만 톤",
   "약 7억 2,760만 톤",
   "약 72억 톤"
  ],
  "answerIndex": 1,
  "explainShort": "2018년 총배출량은 약 7억 2,760만 톤이에요. 이 해를 기준으로 2030 감축목표를 세웠어요.",
  "sourceUrl": "https://www.opm.go.kr/opm/info/NDC-new-version.do",
  "sourceNote": "국무조정실 '국가온실가스감축 목표(NDC)' — 기준연도('18) 배출량 727.6백만톤",
  "rewardPoint": 1,
  "retryWithAd": true,
  "en": {
   "question": "How much greenhouse gas did Korea emit in total in 2018?",
   "choices": [
    "About 12.76 million tonnes",
    "About 727.6 million tonnes",
    "About 7.2 billion tonnes"
   ],
   "explainShort": "Total emissions in 2018 were about 727.6 million tonnes. That year is the base for the 2030 target."
  }
 },
 {
  "id": "q28",
  "dayIndex": 28,
  "category": "기후상식",
  "question": "파리협정에서 세계가 함께 노력하기로 한 지구 평균기온 상승 한도는?",
  "choices": [
   "산업화 이전 대비 1.5℃",
   "산업화 이전 대비 5℃",
   "2015년 대비 1.5℃"
  ],
  "answerIndex": 0,
  "explainShort": "2℃보다 충분히 낮게, 가능하면 1.5℃ 안으로 묶자는 약속이에요.",
  "sourceUrl": "https://unfccc.int/sites/default/files/NDC/2022-06/211223%5FThe%20Republic%20of%20Korea%27s%20Enhanced%20Update%20of%20its%20First%20Nationally%20Determined%20Contribution%5F211227%5Feditorial%20change.pdf",
  "sourceNote": "UNFCCC 제출 대한민국 NDC 상향안(2021-12-23) — 파리협정 제2조 1.5℃ 목표 인용",
  "rewardPoint": 1,
  "retryWithAd": true,
  "en": {
   "question": "What limit on global average temperature rise did the Paris Agreement set?",
   "choices": [
    "1.5℃ above pre-industrial levels",
    "5℃ above pre-industrial levels",
    "1.5℃ above 2015"
   ],
   "explainShort": "The pledge is to keep the rise well below 2℃ and pursue efforts to limit it to 1.5℃."
  }
 },
 {
  "id": "q29",
  "dayIndex": 29,
  "category": "기후상식",
  "question": "탄소중립포인트에는 에너지·녹색생활실천 말고 또 하나, 어떤 분야가 있을까요?",
  "choices": [
   "자동차 주행거리",
   "가계부 정리",
   "물가 관리"
  ],
  "answerIndex": 0,
  "explainShort": "자동차 분야는 12인승 이하 비사업용 승용·승합차의 주행거리를 줄이면 보상해 줘요. 서울시 등록 차량 등은 제외예요.",
  "sourceUrl": "https://car.cpoint.or.kr/guide/carCoPoint.do",
  "sourceNote": "탄소중립포인트 자동차 누리집 '탄소중립포인트 자동차란?'",
  "rewardPoint": 1,
  "retryWithAd": true,
  "en": {
   "question": "Besides energy and Green Living, what other field does carbon-neutral point have?",
   "choices": [
    "Car mileage",
    "Household budgeting",
    "Price management"
   ],
   "explainShort": "The car field rewards cutting driving distance of non-business passenger vehicles of 12 seats or fewer. Vehicles registered in Seoul, etc. are excluded."
  }
 },
 {
  "id": "q30",
  "dayIndex": 30,
  "category": "기후상식",
  "question": "다음 중 온실가스가 아닌 것은?",
  "choices": [
   "이산화탄소",
   "메탄",
   "산소"
  ],
  "answerIndex": 2,
  "explainShort": "산소는 온실가스가 아니에요. 이산화탄소·메탄·아산화질소 등이 열을 가둬 지구를 데워요.",
  "sourceUrl": "https://www.pcccr.go.kr/base/board/read?boardManagementNo=7&boardNo=6899&menuLevel=2&menuNo=98&page=1&searchCategory=&searchType=&searchWord=",
  "sourceNote": "대통령직속 국가기후위기대응위원회 카드뉴스 '기후변화 일으키는 7대 온실가스'(2025-09-24)",
  "rewardPoint": 1,
  "retryWithAd": true,
  "en": {
   "question": "Which of these is NOT a greenhouse gas?",
   "choices": [
    "Carbon dioxide",
    "Methane",
    "Oxygen"
   ],
   "explainShort": "Oxygen is not a greenhouse gas. Carbon dioxide, methane and nitrous oxide trap heat and warm the planet."
  }
 }
]);

const BY_ID = new Map(QUIZZES.map(q => [q.id, q]));
export function quizById(id) { return BY_ID.get(String(id || '')) || null; }

/* 한국 시간(KST) 날짜 문자열 YYYY-MM-DD — 서버 kstDay() 와 같은 기준 */
export function kstDayString(d = new Date()) {
  try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d); }
  catch (e) { return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); }
}
/* KST 연중 일수(1월 1일 = 1) */
export function dayOfYearKst(d = new Date()) {
  const [y, m, day] = kstDayString(d).split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, day) - Date.UTC(y, 0, 0)) / 86400000);
}
/* 오늘의 문제 번호(1~30) */
export function dayQuizIndex(d = new Date()) { return ((dayOfYearKst(d) - 1) % QUIZZES.length) + 1; }
export function getTodayQuiz(d = new Date()) {
  const idx = dayQuizIndex(d);
  return QUIZZES.find(q => q.dayIndex === idx) || QUIZZES[0];
}
/* 화면 언어에 맞는 문구 — question · choices · explainShort 를 언어별로 고릅니다 */
export function quizText(q, lang = 'ko') {
  if (!q) return null;
  const en = q.en || {};
  if (lang === 'en') return { question: en.question || q.question, choices: Array.isArray(en.choices) && en.choices.length === q.choices.length ? en.choices : q.choices, explainShort: en.explainShort || q.explainShort };
  return { question: q.question, choices: q.choices, explainShort: q.explainShort };
}
