/* 뽀송별 1.3.0 💡 정보 — 돈 되는 환경 혜택 10선 & 헷갈리는 분리배출 20선 (2027-01-01 기준)
   ────────────────────────────────────────────────────────────────────────
   · 원문: work/pposong-130-fun-knowledge-info/eco-life-tips-30.json (2027-01-01 KST 공개 자료 확인).
   · 금액·기간은 해마다 바뀝니다. 카드마다 '2027-01-01 기준'을 붙이고, 확인되지 않은 항목은
     verification 이 '공식 확인'으로 시작하지 않거나 괄호에 '미확인·변동·종료'가 있으면 노란 '확인 필요' 배지로 솔직하게 표시합니다.
   · 분리배출은 지자체 조례·수거 여건에 따라 달라요 → '우리 동네 기준이 우선' 안내를 화면에 함께 둡니다.
   · 줄깅(trash.js) 7종 중 paper_cup · snack_bag · glass_bottle 은 아래 TRASH_TIP_LINKS 로 팁 03·12·19 와 이어 줍니다.
   · 각 항목은 한국어 원문 + English(en) 번역을 함께 가집니다(화면 언어에 따라 고릅니다). */
export const TIPS_AS_OF = '2027-01-01';
export const TIPS_LABEL_AS_OF = '2027-01-01 기준';
export const MONEY_BENEFITS = Object.freeze([
 {
  "id": "benefit-01",
  "rank": 1,
  "name": "탄소중립포인트 녹색생활실천",
  "headline": "일상 속 친환경 실천 17가지 → 1인 연 최대 7만 원",
  "howMuch": "1포인트 = 1원, 1인 연 70,000원 상한. 2026년 단가: 전자영수증 10원/건 · 텀블러·다회용컵 300원/개 · 일회용컵 반환 100원/개 · 리필스테이션 500원/회 · 다회용기 500원/회 · 개인용기 식품 포장 500원/회 · 친환경제품 구매 500원/건 · 고품질 재활용품 배출 300원/kg · 폐휴대폰 반납 1,000원/개 · 공유자전거 100원/km · 장바구니 50원/회 · 무공해차 대여 100원/km · 잔반제로 100원/회 · 나무심기 3,000원/회 · 가정용 베란다 태양광 설치 10,000원/회 · 재생원료 사용제품 구매 100원/건 · (어린이·청소년) 미래세대 실천행동",
  "howTo": "탄소중립포인트 녹색생활실천 누리집(cpoint.or.kr/netzero) 회원가입(모바일은 '카본페이' 앱). 실천 항목마다 참여기업이 다르니 이용 전 참여기업 목록을 확인하고, 현금·카드포인트·간편결제 포인트·기부 중 받을 방법을 고릅니다.",
  "period": "2026년 1월 1일 단가 개정 기준(전자영수증 100원→10원, 일회용컵 반환 200원→100원, 리필·다회용기 2,000원→500원, 고품질 재활용품 100원→300원, 공유자전거 50원→100원, 신규 5개 항목). 2027년 단가는 2027-01-01 기준 바뀐다는 공지가 없습니다.",
  "caveats": "참여기업에서 한 실천만 적립돼요. 실천한 달의 다음 달 말일부터 지급되고, 연 7만 원 상한이 있어 초과분은 지급되지 않아요. 실적·예산에 따라 단가가 바뀌거나 조기 마감될 수 있어요.",
  "verification": "공식 확인",
  "sourceUrl": "https://www.cpoint.or.kr/netzero/site/cntnts/CNTNTS_002.do",
  "sourceNote": "탄소중립포인트 녹색생활실천 '인센티브 안내' · '2026년 제도 주요 변경사항' 공지(2025-12-18)",
  "en": {
   "name": "Carbon-neutral points — Green Living practices",
   "headline": "17 everyday green actions → up to 70,000 won a year per person",
   "howMuch": "1 point = 1 won, capped at 70,000 won per person per year. 2026 rates: e-receipt 10 won each · tumbler/reusable cup 300 won each · returning a disposable cup 100 won each · refill station 500 won per use · reusable container 500 won per use · packing food in your own container 500 won per use · eco-friendly product purchase 500 won per item · high-quality recyclables 300 won per kg · old mobile phone 1,000 won each · shared bicycle 100 won per km · reusable shopping bag 50 won per use · zero-emission car rental 100 won per km · clean plate (no leftovers) 100 won per meal · planting a tree 3,000 won per tree · home balcony solar 10,000 won per install · recycled-material product 100 won per item · (children and teens) next-generation actions.",
   "howTo": "Sign up at the Green Living site (cpoint.or.kr/netzero; the 'Carbon Pay' app on mobile). Each action has different partner companies, so check the partner list and pick how you want to be paid: cash, card points, simple-payment points or donation.",
   "period": "Rates revised 1 January 2026 (e-receipt 100→10 won, cup return 200→100 won, refill/reusable container 2,000→500 won, high-quality recyclables 100→300 won, shared bicycle 50→100 won, 5 new items). As of 2027-01-01 no notice of a 2027 rate change.",
   "caveats": "Points accrue for only one practice per partner. Paid from the last day of the month after the practice month, and capped at 70,000 won a year. Rates may change or close early depending on performance and budget."
  }
 },
 {
  "id": "benefit-02",
  "rank": 2,
  "name": "탄소중립포인트 에너지 (2027년부터 단계적 종료)",
  "headline": "전기·수도·가스 절감 포인트, 2027년 1월 1일부터 신규 가입 중단",
  "howMuch": "지자체마다 단가·한도가 달라요. 고시상 1포인트 최대 2원, 지자체에 따라 개인 연 최대 10만 원 안팎(예: 광주시 안내 개인 연 최대 10만 원, 제주도는 연 최대 10만 포인트=20만 원 상당 보도).",
  "howTo": "2026-12-31에 새 가입은 끝났어요(2027-01-01부터 온·오프라인 신규 가입 전면 중단). 이미 가입한 분은 계좌번호·주소를 지급일 전까지 cpoint.or.kr에서 정비해 두세요. 서울시는 국가 제도 대신 서울시 에코마일리지를 따로 운영해요.",
  "period": "2027-01-01 신규 가입 중단 + 전기 항목 실적 인정 중단 · 2027-06-30 2026년 하반기분 지급 · 2027-07-01 수도·도시가스 실적 인정 중단 · 2027-12-31 2027년 상반기분 지급 후 운영 종료.",
  "caveats": "2027년에는 이 분야로 새로 돈을 받기 어려워요. 대신 녹색생활실천(연 7만 원)과 자동차 분야는 계속 운영돼요.",
  "verification": "공식 확인",
  "sourceUrl": "https://www.chungju.go.kr/mayor/selectBbsNttView.do?bbsNo=6&key=4060&nttNo=328824",
  "sourceNote": "충주시 보도자료 '탄소중립포인트제 에너지 분야 단계적 종료 안내'(2026-12-22), 탄소중립포인트 에너지 '인센티브 지급' 안내",
  "en": {
   "name": "Carbon-neutral points — Energy (phasing out from 2027)",
   "headline": "Points for saving electricity, water and gas — new sign-ups stop 1 January 2027",
   "howMuch": "Rates and caps differ by local government. By notice up to 2 won per point, and in some districts around 100,000 won a year per person (e.g. Gwangju guides 100,000 won per person a year; Jeju reported up to 100,000 points = 200,000 won a year).",
   "howTo": "New sign-ups closed 31 December 2026 (online and offline sign-ups fully stopped from 2027-01-01). If you are already enrolled, tidy up your bank account and address on cpoint.or.kr before the payout date. Seoul runs its own Eco Mileage instead of the national scheme.",
   "period": "2027-01-01 new sign-ups stop and electricity records end · 2027-06-30 payout for 2026 second half · 2027-07-01 water and city gas records end · 2027-12-31 payout for 2027 first half, then the scheme ends.",
   "caveats": "It is hard to earn new money in this field in 2027. Green Living (70,000 won a year) and the car field continue."
  }
 },
 {
  "id": "benefit-03",
  "rank": 3,
  "name": "한전 주택용 에너지캐시백",
  "headline": "직전 2년 같은 달보다 3% 이상 아끼면 다음 달 전기요금에서 차감",
  "howMuch": "2027년 1월 검침분부터 기본 기준: 절감률 3~5% 미만 1kWh당 30원 · 5~10% 미만 60원 · 10~20% 미만 80원 · 20~30% 이하 100원. 절감률 30%까지 인정. 예: 직전 2년 같은 달 평균 400kWh이던 집이 388kWh(3% 절감)를 쓰면 12kWh×30원=360원을 차감해요.",
  "howTo": "한전:ON 앱·에너지마켓플레이스(en-ter.co.kr) 또는 한전 사업소 방문(신분증 지참), 고객센터 123. 신청일이 속한 검침 월분부터 적용되고 지난 기간은 소급되지 않아요. 매월 자동 계산되어 다음 달 전기요금 청구서에서 차감돼요.",
  "period": "2026년 7~12월 검침분 한시 확대(1% 이상·1kWh당 최대 120원)는 2026년 12월 검침분으로 끝났어요. 2027-01-01 확인 기준 2027년 연장 공고는 없고 기본 기준으로 복귀.",
  "caveats": "'12월 검침분'은 달력의 12월이 아니라 우리 집 검침일이 기준이에요. 전기요금을 관리비에 내는 아파트 중 세대별 사용량이 한전에 제출되지 않는 세대, 직전 1년 같은 달 사용량 자료가 없는 신규 세대는 제외돼요. 이사하면 새 주소지로 다시 신청해야 해요. 온라인 신청이 2026년 11월 말부터 일시 중단됐다는 안내가 있어 방문·123 확인이 안전해요.",
  "verification": "보도·시행세칙 기준(온라인 신청 일시중단은 미확인)",
  "sourceUrl": "https://www.diarypoint.com/news/articleView.html?idxno=8970",
  "sourceNote": "다이어리포인트 '한전 에너지캐시백 1% 기준 종료…2027년 1월부턴 3% 절감해야 차감'(2026-12-30) — 한국전력 기본공급약관 시행세칙 제48조의6",
  "en": {
   "name": "KEPCO residential energy cashback",
   "headline": "Save 3% or more vs. the same month of the past two years → deducted from next month's bill",
   "howMuch": "From the January 2027 meter reading, basic rates: saving 3–5% 30 won per kWh · 5–10% 60 won · 10–20% 80 won · 20–30% 100 won. Saving up to 30% counts. Example: a home averaging 400 kWh in the same month of the previous two years uses 388 kWh (3% saved) → 12 kWh × 30 won = 360 won deducted.",
   "howTo": "KEPCO:ON app or Energy Marketplace (en-ter.co.kr), or visit a KEPCO office with ID; call 123. Applies from the meter-reading month that includes the sign-up date, not retroactive. Calculated monthly and deducted from next month's electricity bill.",
   "period": "The temporary 2026 July–December expansion (1% or more, up to 120 won per kWh) ended with the December 2026 reading. As of 2027-01-01 no 2027 extension was announced, so it returned to the basic rates.",
   "caveats": "'December reading' means your home's meter reading date, not the calendar month. Apartments that pay electricity within maintenance fees and do not report per-household usage to KEPCO, and new households without same-month data for the past year, are excluded. If you move, you must apply again at the new address. There was a notice that online applications were suspended from late November 2026, so visiting an office or calling 123 is safest."
  }
 },
 {
  "id": "benefit-04",
  "rank": 4,
  "name": "서울시 개인컵 할인제",
  "headline": "개인컵으로 주문하면 한 잔당 최소 500원 할인",
  "howMuch": "매장 자체 할인(100원 이상) + 서울시 지원 400원 = 한 잔당 최소 500원 할인 또는 서울페이 포인트. 매장이 월 1회 자율 운영하는 '텀블러데이'에는 한 잔당 2,500원 할인(매장당 하루 50잔 한도).",
  "howTo": "서울시 소재 참여 카페·제과점에서 텀블러 등 개인컵을 내고 주문해요. 참여 매장은 스마트서울맵에서 '개인컵 할인'으로 찾을 수 있어요. 서울페이 가맹점은 서울페이 앱 결제 시 포인트로 적립돼요.",
  "period": "2026년 5월~12월 사업(예산 소진 시까지). 2027-01-01 기준 2027년 연장 공고는 확인되지 않았어요. 방문 전 매장의 표지·스마트서울맵에서 2027년 적용 여부를 확인하세요.",
  "caveats": "서울시 소재 매장·개인컵 지참 고객 한정. 서울페이 비가맹점은 포인트 대신 현장 할인 중심이에요.",
  "verification": "공식 확인(기간 종료·2027년 연장 미확인)",
  "sourceUrl": "https://news.seoul.go.kr/env/archives/569505",
  "sourceNote": "서울시 '개인 컵 쓰면 최소 500원 할인 받는 서울시의 개인컵 할인제!'(2026-06-01) · 2026년 참여매장 모집 공고(2026-05-06)",
  "en": {
   "name": "Seoul personal-cup discount",
   "headline": "Order with your own cup — at least 500 won off per drink",
   "howMuch": "Shop discount (100 won or more) + 400 won from Seoul = at least 500 won off per drink, or Seoul Pay points. On the voluntary once-a-month 'Tumbler Day', 2,500 won off per drink (up to 50 cups a day per shop).",
   "howTo": "Order with a tumbler or other personal cup at participating cafes and bakeries in Seoul. Find shops on Smart Seoul Map by searching 'personal cup discount'. At Seoul Pay merchants it is saved as points when you pay with the Seoul Pay app.",
   "period": "May–December 2026 programme (until the budget runs out). As of 2027-01-01 no 2027 extension has been confirmed. Check the shop sign or Smart Seoul Map for 2027 before you visit.",
   "caveats": "Seoul shops and customers bringing their own cups only. At non-Seoul Pay shops it is mainly an on-the-spot discount instead of points."
  }
 },
 {
  "id": "benefit-05",
  "rank": 5,
  "name": "카페 개인컵 할인 + 탄소중립포인트 300원 (전국)",
  "headline": "개인컵 가져가면 매장 할인에 탄소중립포인트 300원까지, 최대 800원",
  "howMuch": "개인컵을 가져온 고객에게 음료값 할인 + 탄소중립포인트 300원/개. 매장에 따라 최대 800원 혜택. 탈플라스틱 협약 참여 매장 2만 2천여 곳(2026-07-13 기준 23개 프랜차이즈 + 개인 카페 150여 곳).",
  "howTo": "협약 참여 매장에 붙은 '개인컵 할인 매장' 표지를 보고, 탄소중립포인트(cpoint.or.kr/netzero)에 가입한 뒤 참여 매장에서 개인컵을 쓰면 실적이 넘어와 적립돼요.",
  "period": "2026-07-13 협약 기준. 업체마다 도입 시기가 달랐고, 일부 업체는 2027년부터 탄소중립포인트 참여를 중단한다고 밝혔어요(더벤티, 2026-12-15 보도).",
  "caveats": "브랜드·매장별로 할인 금액과 포인트 참여 여부가 달라요. 매장 표지와 탄소중립포인트 참여기업 목록을 같이 확인하세요.",
  "verification": "보도 기준(브랜드별 변동 있음)",
  "sourceUrl": "https://www.yna.co.kr/view/AKR20260713102800530",
  "sourceNote": "연합뉴스 '23개 프랜차이즈·150개 개인 카페, 다회용컵 할인 약속'(2026-07-13) · 이데일리(2026-07-13)",
  "en": {
   "name": "Cafe personal-cup discount + 300 carbon-neutral points (nationwide)",
   "headline": "Bring your own cup: shop discount plus 300 points — up to 800 won",
   "howMuch": "A drink discount plus 300 carbon-neutral points per cup for customers bringing a personal cup. Up to 800 won at some shops. About 22,000 shops in the plastic-free agreement (as of 2026-07-13: 23 franchises plus about 150 independent cafes).",
   "howTo": "Look for the 'personal cup discount shop' sign, sign up for carbon-neutral points (cpoint.or.kr/netzero), then use your cup at a partner shop and the record comes through.",
   "period": "Agreement as of 2026-07-13. Start dates differed by company, and some (The Venti, reported 2026-12-15) said they will stop participating in carbon-neutral points from 2027.",
   "caveats": "Discount amounts and point participation differ by brand and shop. Check both the shop sign and the partner list."
  }
 },
 {
  "id": "benefit-06",
  "rank": 6,
  "name": "일회용컵 보증금 300원 (제주·세종)",
  "headline": "컵 돌려주면 300원, 탄소중립포인트 100원은 덤",
  "howMuch": "일회용컵에 담긴 음료를 살 때 컵당 300원 보증금을 내고, 컵을 반납하면 300원을 돌려받아요. 탄소중립포인트 '일회용컵 반환' 100원/개도 쌓여요.",
  "howTo": "보증금 대상 매장이나 무인회수기에 내용물을 비우고 뚜껑 등 부속품을 분리해 헹군 뒤 반납해요.",
  "period": "제주·세종에서만 시행 중(2027-01-01 기준). 전국 확대 시행은 미뤄지고 있어요.",
  "caveats": "제주·세종 밖에서는 보증금을 받지 않아요. 전국 시행 계획은 아직 확정되지 않았어요.",
  "verification": "보도 기준",
  "sourceUrl": "https://www.yna.co.kr/view/AKR20261230088400004",
  "sourceNote": "연합뉴스 '환경단체, 일회용컵 보증금제 전국확대 지연…환경부장관 고발'(2026-12-30)",
  "en": {
   "name": "Disposable cup deposit 300 won (Jeju · Sejong)",
   "headline": "Return the cup for 300 won, plus 100 carbon-neutral points",
   "howMuch": "Pay a 300 won deposit per disposable cup drink and get 300 won back when you return the cup. You also earn 100 won per cup under the 'disposable cup return' carbon-neutral item.",
   "howTo": "At a deposit shop or unmanned return machine, empty the drink, remove the lid and other parts, rinse and return.",
   "period": "In force only in Jeju and Sejong (as of 2027-01-01). Nationwide rollout is delayed.",
   "caveats": "Outside Jeju and Sejong no deposit is charged. The nationwide plan is not yet fixed."
  }
 },
 {
  "id": "benefit-07",
  "rank": 7,
  "name": "모두의 카드(구 K-패스)·기후동행카드 플러스",
  "headline": "대중교통비 월 15회 이상 쓰면 최대 53.3%까지 돌려받아요",
  "howMuch": "정률형: 일반 20% · 청년·2자녀·어르신 30% · 3자녀 이상 50% · 저소득 53.3%. 정액형(수도권): 일반형 62,000원·청년 55,000원·3자녀 이상·저소득 45,000원 초과분 전액, 플러스형(광역버스·GTX 등) 일반 100,000원. 두 방식 중 유리한 쪽이 자동 적용. 출퇴근 시차시간에 타면 정률형 환급률이 30%p 올라요(일반 50%).",
  "howTo": "모두의 카드 앱·누리집(korea-pass.kr) 회원가입 후 카드 등록, 월 15회 이상 이용(가입 첫 달은 예외). 기존 K-패스 카드는 그대로 쓰면 돼요. 서울시민은 '기후동행카드 플러스'로 서울시 혜택(따릉이·서울 문화시설 할인 등)도 받아요.",
  "period": "2026년 10월 1일 기후동행카드 30일권 운영 종료 → 모두의 카드(K-패스)와 합친 기후동행카드 플러스로 전환. 2027-01-01부터 출퇴근 시차시간 인센티브 아침 시간대가 오전 4~7시로 넓어진다고 보도됐어요(청소년 환급률도 30%로 인상).",
  "caveats": "정액형·정률형 중 어느 쪽이 유리한지는 시스템이 자동으로 골라요. 청년 해당 나이 기준은 제도·지자체마다 달라 앱에서 확인하세요. 고속·시외·공항버스, KTX·SRT는 환급 대상이 아니에요.",
  "verification": "공식 확인(2027년 시차시간 확대는 보도 기준)",
  "sourceUrl": "https://molit.go.kr/mtc/USR/WPGE0201/m_37187/DTL.jsp",
  "sourceNote": "국토교통부 대도시권광역교통위원회 '모두의카드 안내문' · 서울시 기후동행카드 플러스 보도자료(2026-06-17) · bnt뉴스(2026-12-31)",
  "en": {
   "name": "All Card (formerly K-Pass) · Climate Companion Card Plus",
   "headline": "Use public transport 15+ times a month — get back up to 53.3%",
   "howMuch": "Percentage type: general 20% · youth/two children/senior 30% · three or more children 50% · low income 53.3%. Fixed type (capital area): general 62,000 won, youth 55,000 won, 3+ children/low income 45,000 won — the excess is refunded in full; Plus type (express buses, GTX etc.) general 100,000 won. The better of the two is applied automatically. Riding in off-peak commuting hours adds 30 percentage points (general 50%).",
   "howTo": "Sign up on the All Card app or site (korea-pass.kr), register a card, use it 15+ times a month (the first month is exempt). Existing K-Pass cards work as they are. Seoul residents get Seoul benefits (Ttareungi, Seoul cultural venue discounts etc.) with 'Climate Companion Card Plus'.",
   "period": "1 October 2026: the Climate Companion Card 30-day pass ended and moved to Climate Companion Card Plus merged with the All Card (K-Pass). From 2027-01-01 the morning off-peak window is reported to widen to 4–7 a.m. (youth refund rate up to 30%).",
   "caveats": "The system picks whichever of fixed or percentage is better. The youth age range differs by scheme and district — check in the app. Express, intercity and airport buses, KTX and SRT are not covered."
  }
 },
 {
  "id": "benefit-08",
  "rank": 8,
  "name": "다회용기·리필스테이션·개인용기 포장",
  "headline": "빈 용기 가져가면 회당 500원씩 쌓여요",
  "howMuch": "탄소중립포인트: 다회용기 이용 500원/회(배달 공용 다회용기 반납) · 리필스테이션 500원/회 · 개인용기 식품 포장 500원/회. 모두 2026년 단가예요.",
  "howTo": "탄소중립포인트 누리집에서 참여기업·매장을 확인하고, 회원가입 후 해당 배달 플랫폼·리필 매장·식품 매장을 이용하면 실적이 적립돼요.",
  "period": "2026년 단가 기준. 다회용기·리필스테이션은 2025년 2,000원에서 500원으로 내려갔고, 개인용기 식품 포장은 2026년 신설 항목이에요.",
  "caveats": "다회용기 배달은 참여 지역·매장이 아직 한정적이에요. 연 7만 원 상한에 포함돼요.",
  "verification": "공식 확인",
  "sourceUrl": "https://www.cpoint.or.kr/netzero/site/cntnts/CNTNTS_002.do",
  "sourceNote": "탄소중립포인트 녹색생활실천 '인센티브 안내' · '2026년 제도 주요 변경사항' 공지",
  "en": {
   "name": "Reusable containers · refill stations · own-container packing",
   "headline": "Bring an empty container — 500 won per use",
   "howMuch": "Carbon-neutral points: reusable container 500 won per use (returning shared delivery containers) · refill station 500 won per use · packing food in your own container 500 won per use. All 2026 rates.",
   "howTo": "Check partner companies and shops on the carbon-neutral site, sign up, then use the delivery platform, refill shop or food shop and the record is saved.",
   "period": "2026 rates. Reusable containers and refill stations dropped from 2,000 won in 2025 to 500 won; own-container packing is a new 2026 item.",
   "caveats": "Reusable-container delivery is still limited in regions and shops. Counts toward the 70,000 won yearly cap."
  }
 },
 {
  "id": "benefit-09",
  "rank": 9,
  "name": "고품질 재활용품 배출·폐휴대폰 반납",
  "headline": "잘 버리면 kg당 300원, 안 쓰는 폰은 개당 1,000원",
  "howMuch": "고품질 재활용품 배출 300원/kg · 폐휴대폰 반납 1,000원/개. 고품질 재활용품은 2025년 100원에서 2026년 300원으로 올랐어요.",
  "howTo": "지자체가 지정한 수거점(재활용 동네마당 등)에 품목별로 올바르게 분리해 배출하거나, 탄소중립포인트 참여기업에 폐휴대폰을 반납해요.",
  "period": "2026년 단가 기준(2027-01-01 변경 공지 없음).",
  "caveats": "폐휴대폰은 기부·자원재활용 목적 반납만 인정돼요. 재판매 보상금을 따로 받은 경우는 제외예요. 지자체별 수거 장소·대상 품목은 달라요.",
  "verification": "공식 확인",
  "sourceUrl": "https://www.cpoint.or.kr/netzero/notice/nv_noticeView.do?currentPageNo=1&firstIndex=&noticeId=236",
  "sourceNote": "탄소중립포인트 '2026년 제도 주요 변경사항' 공지(2025-12-18) · 인센티브 안내",
  "en": {
   "name": "High-quality recyclables · old mobile phones",
   "headline": "Sort it right: 300 won per kg; an unused phone: 1,000 won each",
   "howMuch": "High-quality recyclables 300 won per kg · old mobile phone 1,000 won each. High-quality recyclables rose from 100 won in 2025 to 300 won in 2026.",
   "howTo": "Sort properly by item at a local collection point (such as a neighbourhood recycling yard) or hand in old phones to a carbon-neutral partner company.",
   "period": "2026 rates (no change notice as of 2027-01-01).",
   "caveats": "Phones count only when handed in for donation or resource recycling. Excluded if you already got a resale price. Collection points and accepted items differ by district."
  }
 },
 {
  "id": "benefit-10",
  "rank": 10,
  "name": "탄소중립포인트 자동차",
  "headline": "차를 덜 몰면 연 최대 10만 원 현금",
  "howMuch": "감축률·감축량에 따라 2만·4만·6만·8만·10만 원, 연 최대 10만 원.",
  "howTo": "car.cpoint.or.kr에서 신청(보통 매년 2~3월 모집). 주행거리 감축 실적을 제출해요.",
  "period": "2027년에도 계속 운영돼요.",
  "caveats": "12인승 이하 비사업용 승용·승합차만 해당돼요. 법인·단체 소유 차량, 사업용 차량, 전기·수소·하이브리드 등 환경친화적 자동차는 제외예요. 서울시 등록 차량은 국가 자동차 분야에서 빠지고, 서울시는 자체 '에코마일리지'를 운영해요. 2027년 모집 시기는 누리집에서 확인하세요.",
  "verification": "공식 확인",
  "sourceUrl": "https://car.cpoint.or.kr/guide/carCoPoint.do",
  "sourceNote": "탄소중립포인트 자동차 누리집 '탄소중립포인트 자동차란?' · 충주시 종료 안내(자동차 분야 계속 운영)",
  "en": {
   "name": "Carbon-neutral points — Car",
   "headline": "Drive less — up to 100,000 won in cash a year",
   "howMuch": "20,000 · 40,000 · 60,000 · 80,000 · 100,000 won depending on reduction rate and amount, up to 100,000 won a year.",
   "howTo": "Apply at car.cpoint.or.kr (usually recruiting February–March each year). Submit your reduced mileage record.",
   "period": "Continues in 2027.",
   "caveats": "Non-business passenger vehicles of 12 seats or fewer only. Corporate or group-owned cars, business vehicles, and eco-friendly cars (electric, hydrogen, hybrid etc.) are excluded. Cars registered in Seoul are excluded from the national car field; Seoul runs its own Eco Mileage. Check the 2027 recruitment period on the site."
  }
 }
]);

export const RECYCLING_TIPS = Object.freeze([
 {
  "id": "tip-01",
  "item": "영수증(감열지)",
  "verdict": "종량제 봉투",
  "answer": "찢지 말고 그대로 종량제 봉투에 버려요.",
  "commonMistake": "깨끗한 종이니까 종이류 수거함에 넣는다.",
  "detail": "영수증은 감열지라 염료·약품을 입혀 종이로 재활용되지 않아요. 택배 전표·사진용지·종이호일도 같은 비해당 품목이에요.",
  "sourceUrl": "https://www.korea.kr/multi/visualNewsView.do?newsId=148918297",
  "sourceNote": "환경부 카드뉴스 '분리배출 - 종이 편' · 서울시 분리배출 기준",
  "en": {
   "item": "Receipts (thermal paper)",
   "verdict": "Pay-as-you-throw bag",
   "answer": "Do not tear it up — put it in the pay-as-you-throw bag as it is.",
   "commonMistake": "It's clean paper, so it goes in the paper bin.",
   "detail": "Receipts are thermal paper treated with dyes and chemicals, so they are not recycled as paper. Delivery slips, photo paper and parchment paper are the same non-recyclable items."
  }
 },
 {
  "id": "tip-02",
  "item": "아이스컵(테이크아웃 플라스틱 컵)",
  "verdict": "플라스틱류",
  "answer": "남은 음료·얼음을 비우고 헹궈 뚜껑과 함께 플라스틱류로 내요. 빨대는 대개 종량제 봉투, 종이 컵홀더는 종이류로 분리해요(지자체 안내에 따라).",
  "commonMistake": "빨대를 꽂은 채로, 또는 종이컵과 섞어서 버린다.",
  "detail": "투명 용기·트레이류는 내용물을 비우고 물로 헹궈 이물질을 제거한 뒤 배출해요. 컵에 인쇄된 로고는 떼지 않아도 돼요.",
  "sourceUrl": "https://canithrow.com/items/plastic-cup/",
  "sourceNote": "서울특별시 관악구 '재활용품 분리배출 요령'(환경부 지침 참고, 2026-09-23 검토)을 정리한 민간 안내. 공식 지침: 환경부 '재활용가능자원의 분리수거 등에 관한 지침' 별표 1(합성수지 용기·트레이류)",
  "appLink": "trash:paper_cup 인접 — 줍깅에서 종이컵을 주웠을 때 '종이컵은 헹궈 압착해 종이류로' 안내",
  "en": {
   "item": "Iced cup (takeout plastic cup)",
   "verdict": "Plastics",
   "answer": "Empty the drink and ice, rinse, and put it in plastics with the lid. Straws usually go in the pay-as-you-throw bag and paper cup holders in paper (follow your district's guide).",
   "commonMistake": "Throwing it away with the straw still in, or mixed with paper cups.",
   "detail": "Clear containers and trays should be emptied, rinsed with water to remove residue, then put out. Printed logos on the cup do not need to be removed."
  }
 },
 {
  "id": "tip-03",
  "item": "종이컵",
  "verdict": "종이류 (양면 코팅 종이컵은 종량제 봉투)",
  "answer": "내용물을 비우고 물로 헹군 뒤 포개어 압착해 종이류로 내요.",
  "commonMistake": "씻지 않고 종이류에 넣거나, 종이컵이라며 다 종이류로 본다.",
  "detail": "양면이 코팅된 종이컵은 재활용이 안 돼 종량제 봉투로 가요. 소량이거나 오염된 컵도 종량제 봉투가 안전해요.",
  "sourceUrl": "https://news.seoul.go.kr/env/archives/564022",
  "sourceNote": "서울시 '헷갈리는 분리배출 기준'(2025-07-18) · 환경부 지침 별표 1(종이컵 배출요령)",
  "appLink": "trash:paper_cup — 줍깅에서 종이컵을 주웠을 때 이 팁을 띄우기 좋아요",
  "en": {
   "item": "Paper cup",
   "verdict": "Paper (double-coated cups: pay-as-you-throw bag)",
   "answer": "Empty it, rinse with water, stack and flatten, then put it in paper.",
   "commonMistake": "Putting it in paper without washing, or assuming every paper cup is paper.",
   "detail": "Paper cups coated on both sides cannot be recycled and go in the pay-as-you-throw bag. A small amount or a soiled cup is also safer in the pay-as-you-throw bag."
  }
 },
 {
  "id": "tip-04",
  "item": "우유팩·두유팩(종이팩)",
  "verdict": "종이팩 전용 수거함",
  "answer": "내용물을 비우고 물로 헹궈 말린 뒤 빨대·비닐을 떼고 종이팩 전용 수거함에 넣어요. 전용함이 없으면 끈으로 묶어 종이류와 구분해요.",
  "commonMistake": "종이니까 일반 폐지 수거함에 넣는다.",
  "detail": "우유팩은 비닐 코팅 재질이라 일반 폐지와 섞이면 재활용이 어려워요. 살균팩(일반팩)과 멸균팩은 구분해 배출해요.",
  "sourceUrl": "https://www.korea.kr/multi/visualNewsView.do?newsId=148918297",
  "sourceNote": "환경부 카드뉴스 '분리배출 - 종이 편' · 환경부 지침 별표 1(종이팩)",
  "en": {
   "item": "Milk · soy milk cartons (cartons)",
   "verdict": "Carton-only bin",
   "answer": "Empty, rinse and dry, remove the straw and plastic, then put it in a carton-only bin. If there is none, tie it separately from paper.",
   "commonMistake": "It's paper, so it goes in the general waste paper bin.",
   "detail": "Milk cartons are plastic-coated, so they are hard to recycle mixed with ordinary waste paper. Keep standard cartons and aseptic cartons separate."
  }
 },
 {
  "id": "tip-05",
  "item": "치킨·피자 박스",
  "verdict": "오염 없으면 종이류 / 기름·양념 묻으면 종량제 봉투",
  "answer": "테이프를 떼고 펼쳐서 종이류로 내되, 기름이나 양념이 밴 부분은 잘라 종량제 봉투에 넣어요.",
  "commonMistake": "박스는 무조건 종이류라고 생각한다.",
  "detail": "내용물을 비우고 이물질이 묻지 않았으면 분리배출이 가능해요. 이물질이 묻으면 종량제 봉투로 가요.",
  "sourceUrl": "https://www.korea.kr/multi/visualNewsView.do?newsId=148918297",
  "sourceNote": "환경부 카드뉴스 '분리배출 - 종이 편'",
  "en": {
   "item": "Chicken · pizza box",
   "verdict": "Paper if clean / pay-as-you-throw bag if greasy or saucy",
   "answer": "Remove tape and open it flat into paper, but cut off greasy or saucy parts and put them in the pay-as-you-throw bag.",
   "commonMistake": "Thinking boxes are always paper.",
   "detail": "If emptied and not soiled, it can be recycled. If soiled, it goes in the pay-as-you-throw bag."
  }
 },
 {
  "id": "tip-06",
  "item": "택배 보냉 상자(알루미늄·비닐 안감)",
  "verdict": "종량제 봉투",
  "answer": "보냉재가 붙어 종이와 분리되지 않는 상자는 종량제 봉투에 버려요.",
  "commonMistake": "택배 상자는 전부 종이류.",
  "detail": "일반 골판지 상자는 테이프·송장을 떼고 접어 종이류로 내면 되지만, 안쪽에 알루미늄박·비닐이 붙은 보냉 상자는 재활용되지 않아요.",
  "sourceUrl": "https://news.seoul.go.kr/env/archives/564022",
  "sourceNote": "서울시 '헷갈리는 분리배출 기준' — 골판지류 비해당 품목",
  "en": {
   "item": "Insulated delivery box (aluminium or plastic lining)",
   "verdict": "Pay-as-you-throw bag",
   "answer": "Boxes with insulation bonded to the cardboard, so they cannot be separated, go in the pay-as-you-throw bag.",
   "commonMistake": "All delivery boxes are paper.",
   "detail": "Plain corrugated boxes can go in paper after removing tape and labels and folding flat, but insulated boxes lined with aluminium foil or plastic are not recycled."
  }
 },
 {
  "id": "tip-07",
  "item": "택배 아이스팩",
  "verdict": "물 아이스팩 → 비닐류 / 젤 아이스팩 → 전용 수거함, 없으면 종량제 봉투",
  "answer": "겉면에 '물 100%'라고 적혀 있으면 가위로 잘라 물은 버리고 포장재를 비닐류로 내요. 젤(고흡수성 수지) 아이스팩은 뜯지 말고 전용 수거함에, 수거함이 없으면 종량제 봉투에 넣어요.",
  "commonMistake": "젤 아이스팩을 뜯어 하수구·변기에 버린다.",
  "detail": "젤 내용물은 배수관을 막을 수 있고 미세플라스틱이 될 수 있어요. 젤 아이스팩은 가능하면 지자체 수거함이나 재사용으로 돌려요.",
  "sourceUrl": "https://www.korea.kr/multi/visualNewsView.do?newsId=148920698",
  "sourceNote": "환경부 카드뉴스 '분리배출 - 포장재 편'(2023-09-25)",
  "en": {
   "item": "Delivery ice packs",
   "verdict": "Water ice pack → vinyl / gel ice pack → dedicated bin, or pay-as-you-throw bag",
   "answer": "If it says '100% water', cut it open, pour the water away and put the wrapper in vinyl. Do not open gel (superabsorbent polymer) ice packs — put them in a dedicated bin, or in the pay-as-you-throw bag if there is none.",
   "commonMistake": "Opening a gel ice pack and pouring it down the drain or toilet.",
   "detail": "Gel contents can clog drains and may become microplastics. Return gel ice packs to a local collection bin or reuse them where possible."
  }
 },
 {
  "id": "tip-08",
  "item": "과일 포장망(스티로폼 그물망)",
  "verdict": "종량제 봉투",
  "answer": "재활용하지 말고 종량제 봉투에 버려요.",
  "commonMistake": "하얗고 스티로폼처럼 생겨 스티로폼으로 분리배출한다.",
  "detail": "서울시 기준에서 과일망은 발포합성수지 비해당 품목이에요. 깨끗한 스티로폼 상자와 섞이면 오히려 재활용을 방해해요.",
  "sourceUrl": "https://news.seoul.go.kr/env/archives/564022",
  "sourceNote": "서울시 '헷갈리는 분리배출 기준' — 발포합성수지 비해당 품목(과일망)",
  "en": {
   "item": "Fruit foam net (styrofoam mesh)",
   "verdict": "Pay-as-you-throw bag",
   "answer": "Do not recycle it — put it in the pay-as-you-throw bag.",
   "commonMistake": "It's white and looks like styrofoam, so it goes with styrofoam.",
   "detail": "Under Seoul's rules fruit nets are a non-recyclable expanded-plastic item. Mixed with clean styrofoam boxes they actually get in the way of recycling."
  }
 },
 {
  "id": "tip-09",
  "item": "스티로폼 상자",
  "verdict": "분리배출 (깨끗할 때만)",
  "answer": "라벨·테이프를 떼고 깨끗한 상자만 스티로폼으로 내요. 음식물이 묻거나 이물질 제거가 어려우면 종량제 봉투에 넣어요.",
  "commonMistake": "음식물이 밴 스티로폼도 그대로 스티로폼 수거함에 넣는다.",
  "detail": "전자제품 완충재는 가급적 구입처로 반납하고, 건축용 스티로폼은 대형폐기물이에요.",
  "sourceUrl": "https://news.seoul.go.kr/env/archives/564022",
  "sourceNote": "서울시 '헷갈리는 분리배출 기준' — 발포 합성수지(스티로폼)",
  "en": {
   "item": "Styrofoam box",
   "verdict": "Recycle (only when clean)",
   "answer": "Remove labels and tape and put out only clean boxes as styrofoam. If food is on it or residue is hard to remove, put it in the pay-as-you-throw bag.",
   "commonMistake": "Putting food-stained styrofoam straight into the styrofoam bin.",
   "detail": "Return electronics packaging foam to the shop where possible; construction styrofoam is bulky waste."
  }
 },
 {
  "id": "tip-10",
  "item": "알루미늄 호일(은박지)",
  "verdict": "종량제 봉투",
  "answer": "구겨서 종량제 봉투에 버려요.",
  "commonMistake": "금속이니까 금속캔·고철에 넣는다.",
  "detail": "얇고 구겨진 호일은 선별이 어려워 재활용 대상이 아니에요. 내용물이 남은 캔·부탄가스와도 다르게 봐요.",
  "sourceUrl": "https://news.seoul.go.kr/env/archives/564022",
  "sourceNote": "서울시 '헷갈리는 분리배출 기준' — 금속캔 비해당 품목(알루미늄 호일)",
  "en": {
   "item": "Aluminium foil",
   "verdict": "Pay-as-you-throw bag",
   "answer": "Crumple it and put it in the pay-as-you-throw bag.",
   "commonMistake": "It's metal, so it goes with metal cans or scrap metal.",
   "detail": "Thin, crumpled foil is hard to sort and is not recyclable. It is treated differently from cans with contents or butane gas cans."
  }
 },
 {
  "id": "tip-11",
  "item": "랩필름(음식 포장용 랩)",
  "verdict": "종량제 봉투",
  "answer": "음식물을 털어내고 종량제 봉투에 버려요.",
  "commonMistake": "투명한 비닐이니까 비닐류로 버린다.",
  "detail": "서울시 기준에서 랩·식탁보·고무장갑·고무호스·현수막은 재활용이 어려워 종량제 봉투예요. 작은 비닐 조각·페트병 라벨은 비닐류로 내도 돼요.",
  "sourceUrl": "https://news.seoul.go.kr/env/archives/564022",
  "sourceNote": "서울시 '헷갈리는 분리배출 기준' — 합성수지 비닐류",
  "en": {
   "item": "Cling film (food wrap)",
   "verdict": "Pay-as-you-throw bag",
   "answer": "Shake off food and put it in the pay-as-you-throw bag.",
   "commonMistake": "It's clear plastic, so it goes in vinyl.",
   "detail": "Under Seoul's rules wrap, tablecloths, rubber gloves, rubber hoses and banners are hard to recycle and go in the pay-as-you-throw bag. Small plastic scraps and PET bottle labels may go in vinyl."
  }
 },
 {
  "id": "tip-12",
  "item": "에어캡(뽁뽁이)·과자 봉지·양파망",
  "verdict": "비닐류",
  "answer": "내용물을 털어내고 투명 봉투에 모아 비닐류로 내요. 테이프가 붙은 뽁뽁이는 테이프를 뗄 수 있으면 떼고 넣어요.",
  "commonMistake": "작거나 기름기가 조금 묻었다고 종량제 봉투에 버린다.",
  "detail": "과자·커피 봉지는 스티커·알루미늄 코팅이 있어도 비닐류로 분리배출할 수 있어요. 고형물이 묻으면 물로 한 번 헹궈요.",
  "sourceUrl": "https://news.seoul.go.kr/env/archives/564022",
  "sourceNote": "서울시 '헷갈리는 분리배출 기준' — 비닐류(뽁뽁이·과자 봉지 등)",
  "appLink": "trash:snack_bag — 줍깅에서 과자 봉지를 주웠을 때 '비닐류로' 안내",
  "en": {
   "item": "Bubble wrap · snack bags · onion nets",
   "verdict": "Vinyl / plastic film",
   "answer": "Shake out the contents and gather them in a clear bag as vinyl. For taped bubble wrap, peel off the tape if you can.",
   "commonMistake": "Throwing it in the pay-as-you-throw bag just because it is small or slightly greasy.",
   "detail": "Snack and coffee bags can be recycled as vinyl even with stickers or aluminium coating. Rinse once if solid food is on them."
  }
 },
 {
  "id": "tip-13",
  "item": "칫솔",
  "verdict": "종량제 봉투",
  "answer": "종량제 봉투에 버려요.",
  "commonMistake": "플라스틱이니까 플라스틱류로 버린다.",
  "detail": "손잡이·모·고무 등 여러 재질이 섞여 있어 재활용 대상이 아니에요. 옷걸이·CD·DVD·알약 포장재도 같은 비해당 품목이에요.",
  "sourceUrl": "https://news.seoul.go.kr/env/archives/564022",
  "sourceNote": "서울시 '헷갈리는 분리배출 기준' — 합성수지 용기·트레이류 비해당 품목(칫솔)",
  "en": {
   "item": "Toothbrush",
   "verdict": "Pay-as-you-throw bag",
   "answer": "Put it in the pay-as-you-throw bag.",
   "commonMistake": "It's plastic, so it goes in plastics.",
   "detail": "Handle, bristles and rubber are mixed, so it is not recyclable. Hangers, CDs, DVDs and pill packs are the same non-recyclable items."
  }
 },
 {
  "id": "tip-14",
  "item": "고무장갑",
  "verdict": "종량제 봉투",
  "answer": "종량제 봉투에 버려요.",
  "commonMistake": "비닐처럼 생겨 비닐류로 버린다.",
  "detail": "고무장갑·고무호스·식탁보·현수막·노끈은 이물질 제거가 안 되면 재활용되지 않아요.",
  "sourceUrl": "https://news.seoul.go.kr/env/archives/564022",
  "sourceNote": "서울시 '헷갈리는 분리배출 기준' — 합성수지 비닐류 비해당 품목",
  "en": {
   "item": "Rubber gloves",
   "verdict": "Pay-as-you-throw bag",
   "answer": "Put them in the pay-as-you-throw bag.",
   "commonMistake": "They look like plastic, so they go in vinyl.",
   "detail": "Rubber gloves, rubber hoses, tablecloths, banners and twine are not recycled when residue cannot be removed."
  }
 },
 {
  "id": "tip-15",
  "item": "폐식용유",
  "verdict": "전용 수거함·주민센터 (소량은 흡수 후 종량제 봉투)",
  "answer": "이물질이 섞이지 않게 모아 아파트 단지·주민센터의 폐식용유 전용 수거함에 배출해요. 소량이면 키친타월·신문지에 흡수시켜 종량제 봉투에 넣어요.",
  "commonMistake": "하수구에 부어 버린다.",
  "detail": "폐식용유는 2025년 순환자원으로 지정돼 바이오디젤·지속가능항공유 같은 친환경 연료의 원료로 다시 쓰여요. 하수구에 부으면 수질오염과 배관 막힘을 일으켜요.",
  "sourceUrl": "https://www.korea.kr/news/reporterView.do?newsId=148952182",
  "sourceNote": "대한민국 정책브리핑 '폐식용유, 이제는 분리수거함으로 직행!'(2025-10-23)",
  "en": {
   "item": "Used cooking oil",
   "verdict": "Dedicated bin · district office (small amounts: absorb and put in the pay-as-you-throw bag)",
   "answer": "Collect it without mixing in residue and take it to a used-cooking-oil bin at an apartment complex or district office. For small amounts, absorb it in a paper towel or newspaper and put it in the pay-as-you-throw bag.",
   "commonMistake": "Pouring it down the drain.",
   "detail": "Used cooking oil was designated a circular resource in 2025 and is reused as feedstock for eco-friendly fuels such as biodiesel and sustainable aviation fuel. Pouring it down the drain pollutes water and blocks pipes."
  }
 },
 {
  "id": "tip-16",
  "item": "폐건전지·보조배터리(리튬 배터리)",
  "verdict": "전용 수거함",
  "answer": "방전한 뒤 주민센터·아파트 폐건전지 수거함이나 중소형 폐가전 수거함에 넣어요.",
  "commonMistake": "종량제 봉투에 그대로 넣는다.",
  "detail": "리튬 배터리는 수거차 안에서 압력이 가해져 화재가 날 수 있어요. 건전지는 '전지류'로 따로 배출해요.",
  "sourceUrl": "https://love.seoul.go.kr/articles/10588",
  "sourceNote": "서울사랑 '이거 어디다 버려요? 쓰레기 분리배출 완전 정복'(2026.06)",
  "en": {
   "item": "Used batteries · power banks (lithium batteries)",
   "verdict": "Dedicated bin",
   "answer": "Discharge them first, then put them in a used-battery bin at the district office or apartment, or a small appliance recycling bin.",
   "commonMistake": "Throwing them straight into the pay-as-you-throw bag.",
   "detail": "Lithium batteries can catch fire if crushed in the collection truck. Put batteries out separately as 'batteries'."
  }
 },
 {
  "id": "tip-17",
  "item": "폐의약품",
  "verdict": "약국·보건소 폐의약품 수거함",
  "answer": "알약·캡슐은 포장·밀봉 상태 그대로 폐의약품 수거함이나 우체통에, 물약·시럽·연고는 마개를 닫은 채 수거함에 넣어요(우체통은 불가).",
  "commonMistake": "변기나 싱크대에 버리거나 종량제 봉투에 넣는다.",
  "detail": "비타민·오메가3·유산균 같은 건강기능식품은 폐의약품이 아니라 일반쓰레기예요. 가까운 수거함은 스마트서울맵에서 '폐의약품'으로 검색해요.",
  "sourceUrl": "https://love.seoul.go.kr/articles/10588",
  "sourceNote": "서울사랑 '쓰레기 분리배출 완전 정복'(2026.06)",
  "en": {
   "item": "Unused medicine",
   "verdict": "Pharmacy · public health centre medicine bin",
   "answer": "Pills and capsules go in their packaging, sealed, to an unused-medicine bin or a postbox; liquids, syrups and ointments go in the bin with the cap closed (not a postbox).",
   "commonMistake": "Flushing them down the toilet or sink, or putting them in the pay-as-you-throw bag.",
   "detail": "Vitamins, omega-3 and probiotics are health supplements, not medicine — they are ordinary waste. Find nearby bins by searching 'unused medicine' on Smart Seoul Map."
  }
 },
 {
  "id": "tip-18",
  "item": "형광등·LED조명",
  "verdict": "전용 수거함 (깨진 것은 신문지 싸서 종량제 봉투)",
  "answer": "깨지지 않은 형광등은 형광등 전용 수거함에 넣어요. 깨진 형광등·LED조명은 신문지에 싸서 소량은 종량제 봉투, 다량은 특수규격마대에 담아요.",
  "commonMistake": "깨진 형광등을 그대로 종량제 봉투에 넣거나 재활용 수거함에 넣는다.",
  "detail": "작업자가 다치지 않도록 신문지에 싸서 배출하는 게 원칙이에요.",
  "sourceUrl": "https://news.seoul.go.kr/env/archives/564022",
  "sourceNote": "서울시 '헷갈리는 분리배출 기준' — 형광등 및 LED조명",
  "en": {
   "item": "Fluorescent · LED lamps",
   "verdict": "Dedicated bin (broken: wrap in newspaper, pay-as-you-throw bag)",
   "answer": "Unbroken fluorescent lamps go in a lamp-only bin. Broken lamps and LED lights: wrap in newspaper; small amounts in the pay-as-you-throw bag, large amounts in a special standard bag.",
   "commonMistake": "Putting broken lamps straight into the pay-as-you-throw bag or a recycling bin.",
   "detail": "Wrapping in newspaper so collectors are not hurt is the rule."
  }
 },
 {
  "id": "tip-19",
  "item": "깨진 유리·내열유리·도자기",
  "verdict": "깨진 유리 → 신문지 싸서 종량제 봉투 / 내열유리·도자기 → 특수규격마대·대형폐기물",
  "answer": "깨진 유리병은 신문지에 싸서 소량은 종량제 봉투, 다량은 특수규격마대에 담아요. 내열유리·크리스탈·판유리·사기·도자기는 유리병 재활용이 안 돼 특수규격마대나 대형폐기물로 배출해요.",
  "commonMistake": "깨진 유리도 유리병 수거함에 넣는다.",
  "detail": "유리병 수거함에는 내용물을 비운 음료수병·기타병류(깨지지 않은 것)만 넣어요.",
  "sourceUrl": "https://news.seoul.go.kr/env/archives/564022",
  "sourceNote": "서울시 '헷갈리는 분리배출 기준' — 유리병 비해당 품목 · 서울시 재활용품 비해당 품목 배출요령",
  "appLink": "trash:glass_bottle — 줍깅에서 유리병을 주웠을 때 '깨지지 않게 유리병류로' 안내",
  "en": {
   "item": "Broken glass · heat-resistant glass · ceramics",
   "verdict": "Broken glass → newspaper, pay-as-you-throw bag / heat-resistant glass · ceramics → special standard bag · bulky waste",
   "answer": "Wrap broken bottles in newspaper: small amounts in the pay-as-you-throw bag, large amounts in a special standard bag. Heat-resistant glass, crystal, sheet glass, china and ceramics are not recyclable as bottles — use a special standard bag or bulky waste.",
   "commonMistake": "Putting broken glass in the bottle bin.",
   "detail": "Only emptied drink bottles and other unbroken bottles go in the bottle bin."
  }
 },
 {
  "id": "tip-20",
  "item": "커피 캡슐",
  "verdict": "소량·혼합재질은 종량제 봉투 (제조사 회수 프로그램은 재활용)",
  "answer": "커피 찌꺼기를 비우고 캡슐을 재질별로 나눠 한꺼번에 모을 수 있으면 재활용하고, 소량이거나 재질이 섞여 있으면 종량제 봉투에 버려요. 제조사 회수 프로그램이나 우체통 캡슐 회수(알루미늄)를 이용해도 좋아요.",
  "commonMistake": "알루미늄이니 금속캔 수거함에 넣는다.",
  "detail": "캡슐은 내용물 용량이 30g 이하라 분리배출 표시 대상에서 빠져 있어, 선별장에서 일반쓰레기로 갈 가능성이 높아요. 우체통 회수는 캡슐 커피 박(찌꺼기)을 분리한 알루미늄 캡슐만 해당해요.",
  "sourceUrl": "https://www.kca.go.kr/webzine/board/view?div=kca_2109&linkId=340&menuId=MENU00307",
  "sourceNote": "한국소비자원 '간편한 캡슐커피, 재활용 어려워 환경오염 우려'(2021) · 경향신문 '캡슐커피 재활용 여전히 높은 벽'(2025-03-09)",
  "en": {
   "item": "Coffee capsules",
   "verdict": "Small amounts / mixed materials: pay-as-you-throw bag (maker take-back = recycle)",
   "answer": "Empty the coffee grounds and, if you can collect capsules by material together, recycle them; if small or mixed materials, put them in the pay-as-you-throw bag. You can also use a maker's take-back programme or postbox capsule collection (aluminium).",
   "commonMistake": "It's aluminium, so it goes in the metal can bin.",
   "detail": "Capsules hold 30g or less, so they are exempt from recycling labels and often end up as general waste at sorting plants. Postbox collection accepts only aluminium capsules with the coffee grounds removed."
  }
 }
]);

/* 줍깅 쓰레기 종류(trash.js TRASH_TYPES id) → 분리배출 팁 id */
export const TRASH_TIP_LINKS = Object.freeze({ paper_cup: 'tip-03', snack_bag: 'tip-12', glass_bottle: 'tip-19' });

/* 필터 갈래 — 화면 칩 */
export const TIP_FILTERS = Object.freeze([
  { id: 'all', label: '전체', labelEn: 'All' },
  { id: 'money', label: '💰 돈 되는 혜택', labelEn: '💰 Money benefits' },
  { id: 'bag', label: '♻️ 종량제 봉투', labelEn: '♻️ Waste bag' },
  { id: 'recycle', label: '♻️ 재활용', labelEn: '♻️ Recycle' },
  { id: 'dedicated', label: '♻️ 전용 수거함', labelEn: '♻️ Dedicated bin' },
  { id: 'mixed', label: '🔀 경우에 따라', labelEn: '🔀 Depends' },
]);
export const BIN_LABELS = Object.freeze({
  bag: { label: '종량제 봉투', labelEn: 'Waste bag' },
  recycle: { label: '재활용', labelEn: 'Recycle' },
  dedicated: { label: '전용 수거함', labelEn: 'Dedicated bin' },
  mixed: { label: '경우에 따라', labelEn: 'Depends' },
});

const B_BY_ID = new Map(MONEY_BENEFITS.map(b => [b.id, b]));
const T_BY_ID = new Map(RECYCLING_TIPS.map(t => [t.id, t]));
export function benefitById(id) { return B_BY_ID.get(String(id || '')) || null; }
export function tipById(id) { return T_BY_ID.get(String(id || '')) || null; }
export function tipForTrash(trashTypeId) { return tipById(TRASH_TIP_LINKS[String(trashTypeId || '')]); }

/* '공식 확인'으로 시작하지 않거나, 괄호 안에 확인 안 된 부분이 있으면 확인 필요 */
export function checkNote(verification) {
  const v = String(verification || '');
  const m = v.match(/\(([^)]+)\)/);
  if (m) return m[1];
  if (!v.startsWith('공식 확인')) return v || '확인 필요';
  return '';
}
export function isOfficial(verification) { return String(verification || '').startsWith('공식 확인'); }

/* 분리배출 결과 갈래 — 괄호 안 조건은 빼고 판단 */
export function binOf(tip) {
  const v = String(tip && tip.verdict || '').replace(/\([^)]*\)/g, '').trim();
  if (/→|\s\/\s/.test(v) || v.includes('오염 없으면')) return 'mixed';
  if (v.includes('전용') || v.includes('수거함') || v.includes('약국') || v.includes('주민센터')) return 'dedicated';
  if (v.includes('종량제')) return 'bag';
  return 'recycle';
}

/* 화면 언어에 맞는 혜택 필드 */
export function benefitText(b, lang = 'ko') {
  if (!b) return null;
  const en = b.en || {};
  const pick = (k) => (lang === 'en' && en[k]) ? en[k] : b[k];
  return { name: pick('name'), headline: pick('headline'), howMuch: pick('howMuch'), howTo: pick('howTo'), period: pick('period'), caveats: pick('caveats'), verification: b.verification, sourceUrl: b.sourceUrl, sourceNote: b.sourceNote };
}
export function tipText(t, lang = 'ko') {
  if (!t) return null;
  const en = t.en || {};
  const pick = (k) => (lang === 'en' && en[k]) ? en[k] : t[k];
  return { item: pick('item'), verdict: pick('verdict'), answer: pick('answer'), commonMistake: pick('commonMistake'), detail: pick('detail'), sourceUrl: t.sourceUrl, sourceNote: t.sourceNote };
}

/* 검색어·갈래로 거르기 — benefits(10) · tips(20) 를 돌려줍니다 */
export function filterTips({ query = '', filter = 'all' } = {}) {
  const q = String(query || '').trim().toLowerCase();
  const has = (...parts) => !q || parts.join(' ').toLowerCase().includes(q);
  const f = String(filter || 'all');
  const benefits = (f === 'all' || f === 'money') ? MONEY_BENEFITS.filter(b => has(b.name, b.headline, b.howMuch, b.howTo, b.period, b.caveats, b.en ? Object.values(b.en).join(' ') : '')) : [];
  const tips = (f === 'money') ? [] : RECYCLING_TIPS.filter(t => (f === 'all' || binOf(t) === f) && has(t.item, t.verdict, t.answer, t.commonMistake, t.detail, t.en ? Object.values(t.en).join(' ') : ''));
  return { benefits, tips };
}
