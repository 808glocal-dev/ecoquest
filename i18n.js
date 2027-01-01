/* 에코퀘스트코리아 홈페이지 — 한국어 / English 화면 번역층  (i18n.js)
   ─────────────────────────────────────────────────────────────────────────
   · 회사 홈페이지(index·company·talent·privacy·terms·account-delete)의 화면 글자만 번역합니다.
     서버 데이터·링크·사업자 정보·주소·전화·이메일 같은 사실 정보는 그대로 둡니다.
   · 언어: 주소의 ?lang=ko|en → 기기에 저장된 선택(localStorage) → 브라우저/기기 언어
     (기본 언어가 ko면 한국어, 그 외는 영어).
     저장 키는 사이트 전용 'ecoquest.site.lang.v1' (게임 키 pposong.lang.v1 과 따로).
   · 사전 두 벌:
       KO_EN — 한국어 페이지의 한국어 문장 → English
       EN_KO — talent.html(영어 원문 페이지)의 English 문장 → 한국어
     못 찾은 문장은 원문 그대로 둡니다(깨진 글자·undefined 금지).
   · 새 문구를 추가할 때: 아래 KO_EN 또는 EN_KO에 "원문": "번역" 한 줄을 넣으면 됩니다.
   · 언어 바꾸기: 상단 헤더의 🌐 버튼(#langBtn).
   · 법적 문서(개인정보처리방침·이용약관·계정 삭제): 영어판은 참고 번역이며 한국어판이 정본이라는
     안내를 영어 화면 맨 위에 붙입니다.
   ───────────────────────────────────────────────────────────────────────── */
(function () {
'use strict';
var LANG_KEY = 'ecoquest.site.lang.v1';
var HANGUL = /[\u1100-\u11ff\u3130-\u318f\uac00-\ud7a3]/;

/* ── 문장 전체 사전 ─────────────────────────────────────────────────────── */
var KO_EN = {
  "본문으로 바로 가기": "Skip to main content",
  "에코퀘스트코리아": "EcoQuest Korea",
  "회사 소개": "About us",
  "하는 일": "What we do",
  "뽀송별": "Puffstar",
  "채용": "Careers",
  "문의": "Contact",
  "뽀송별 받기": "Get Puffstar",
  "에코퀘스트코리아 유한회사 · Eco Quest Korea LC.": "EcoQuest Korea Co., Ltd. · Eco Quest Korea LC.",
  "시민의 환경 행동을": "Turning citizens' environmental actions",
  "기록하고 데이터로 바꿉니다": "into records and data",
  "에코퀘스트": "EcoQuest",
  "웹에서 바로 하기": "Play in your browser",
  "— 별을 여행하며 환경 미션을 하나씩": "— travel the stars and take on environmental missions one by one",
  "기록": "Record",
  "작은 실천을 남깁니다": "Capture small actions",
  "검증": "Verify",
  "AI가 신뢰도를 판단합니다": "AI rates confidence",
  "데이터": "Data",
  "탄소 감축으로 환산합니다": "Turn it into carbon reduction",
  "숫자로 보는 회사": "The company in numbers",
  "지금까지 쌓인 것": "What we have built so far",
  "설립": "Founded",
  "서울 강남구에 법인 설립": "Incorporated in Gangnam-gu, Seoul",
  "7개·40개": "7 · 40",
  "뽀송별의 별과 미션": "Puffstar stars and missions",
  "별 7개, 환경 미션 40개": "7 stars, 40 environmental missions",
  "1건": "1 filed",
  "특허 출원": "Patent application",
  "AI 신뢰도 기반 인증·배출량 산정": "AI-confidence-based verification and emissions calculation",
  "서울형 예비사회적기업": "Seoul preliminary social enterprise",
  "서울시 지정": "Designated by the Seoul Metropolitan Government",
  "기록되지 않던 실천을 남깁니다": "Recording the actions that used to go unrecorded",
  "환경 실천은 대부분 기록되지 않습니다. 텀블러를 챙기고, 걷고, 자전거를 타고, 안 쓰는 물건을 나누는 일은 매일 일어나지만 어디에도 남지 않습니다. 에코퀘스트코리아는 그 행동을 남기고, 확인하고, 쌓이는 데이터로 보여 주는 일을 합니다.": "Most environmental actions go unrecorded. Bringing a tumbler, walking, riding a bike, passing on things you no longer use—these happen every day, yet leave no trace. EcoQuest Korea records those actions, verifies them, and shows them as cumulative data.",
  "에코퀘스트코리아 유한회사는 2026년 4월 서울 강남구에 설립한 법인입니다. 기술과 사람을 함께 다루는 작은 회사로, 만든 서비스를 끝까지 책임지고 운영합니다.": "EcoQuest Korea Co., Ltd. is a company founded in April 2026 in Gangnam-gu, Seoul. We are a small company that works with both technology and people, and we take full responsibility for the services we build, from creation to operation.",
  "에코퀘스트코리아 유한회사는 2020년부터 개인사업자로 사업을 이어 오다 2026년 4월 서울 강남구에 법인으로 전환한 회사입니다. 기술과 사람을 함께 다루는 작은 회사로, 만든 서비스를 끝까지 책임지고 운영합니다.": "EcoQuest Korea Co., Ltd. has carried on its business as a sole proprietorship since 2020 and became a corporation in Gangnam-gu, Seoul in April 2026. We are a small company that works with both technology and people, and we take full responsibility for the services we build, from creation to operation.",
  "AI 신뢰도 기반 인증 및 배출량 산정 방식 — 특허 출원": "AI-confidence-based verification and emissions calculation method — patent application filed",
  "서울형 예비사회적기업 지정 (2026년 7월)": "Seoul preliminary social enterprise (July 2026)",
  "나라장터(국가종합전자조달시스템) 등록 기업": "Registered on Korea's public procurement system (Nara Jangteo)",
  "우리가 보는 것": "What we value",
  "기록하고, 검증하고, 데이터로 남깁니다": "Record it, verify it, make it data",
  "환경을 생각하는 마음은 자주 말로만 남습니다. 에코퀘스트코리아는 그 마음이 남는 방식, 다시 확인할 수 있는 방식, 숫자로 보이는 방식을 먼저 생각합니다.": "Caring about the environment often stays just talk. EcoQuest Korea starts with how that care can be recorded, re-checked, and made visible in numbers.",
  "남겨야 바뀝니다": "Only what is recorded can change",
  "텀블러를 챙긴 일, 한 정거장 더 걸은 일은 남기지 않으면 사라집니다. 사진 한 장으로 남기는 데서 모든 일이 시작됩니다.": "Bringing a tumbler or walking one extra stop disappears unless it is recorded. Everything begins with capturing it in a single photo.",
  "확인해야 데이터가 됩니다": "Only verified actions become data",
  "기록은 확인을 거쳐야 쓸 수 있는 데이터가 됩니다. AI가 사진을 보고 신뢰도를 판단하고, 판단이 어려우면 그 사실을 그대로 알려 줍니다.": "A record becomes usable data once it is checked. AI looks at the photo and rates its confidence, and when a judgment is hard, it says so plainly.",
  "쌓이면 쓸 수 있게 됩니다": "Accumulated, it becomes useful",
  "모인 기록은 탄소 감축량으로 환산됩니다. 개인에게는 하루의 기록이, 기업과 단체에는 정기 리포트가 됩니다.": "Collected records are converted into carbon reduction. For individuals they are a daily record; for companies and organizations, regular reports.",
  "대표 인사말": "CEO's message",
  "기록이 쌓이면 선택이 바뀝니다": "As records pile up, choices change",
  "에코퀘스트코리아는 기록되지 않던 작은 실천을 남기는 일을 합니다. 텀블러를 챙기고 한 걸음 더 걷는 일이 사진과 숫자로 남으면, 그 기록은 다음 선택을 바꾸는 힘이 됩니다. 저는 AI가 판단하는 일도, 사람과 일하는 일도 같은 기준으로 보고 끝까지 책임지려 합니다. 앱과 게임은 맡기지 않고 직접 만들고 운영하며, 현장에서 들은 목소리를 다음 버전에 바로 넣습니다.": "EcoQuest Korea records small actions that used to go unrecorded. When bringing a tumbler and walking one step more remain as photos and numbers, those records become a force that changes the next choice. I hold both the work of AI judgment and the work of working with people to the same standard, and I take responsibility through to the end. We do not outsource our app and game—we build and run them ourselves, and voices we hear in the field go straight into the next version.",
  "에코퀘스트코리아 유한회사 대표": "CEO, EcoQuest Korea Co., Ltd.",
  "오현지": "Hyunji Oh",
  "연혁": "History",
  "걸어온 길": "Our journey",
  "2026년 4월": "April 2026",
  "서울 강남구에 에코퀘스트코리아 유한회사 설립": "Founded EcoQuest Korea Co., Ltd. in Gangnam-gu, Seoul",
  "2020년": "2020",
  "개인사업자로 사업 시작": "Started the business as a sole proprietor",
  "서울 강남구에 에코퀘스트코리아 유한회사 법인 전환 (업력 6년)": "Incorporated as EcoQuest Korea Co., Ltd. in Gangnam-gu, Seoul (6 years in business)",
  "2026년 4월 법인 전환 (2020년부터 개인사업자로 사업 · 업력 6년)": "Incorporated in April 2026 (sole proprietor since 2020 · 6 years in business)",
  "2026년 7월": "July 2026",
  "서울형 예비사회적기업 지정": "Designated a Seoul preliminary social enterprise",
  "2026년": "2026",
  "나라장터(국가종합전자조달시스템) 등록": "Registered on Korea's public procurement system (Nara Jangteo)",
  "AI 신뢰도 기반 인증·배출량 산정 방식 특허 출원": "Filed a patent for AI-confidence-based verification and emissions calculation",
  "2026년 12월": "December 2026",
  "환경행동 플랫폼": "Environmental action platform",
  "3D 환경 미션 게임": "3D environmental mission game",
  "탄소 감축사업": "Carbon reduction projects",
  "프로그램": "Programs",
  "기업과 학교를 위한 프로그램": "Programs for companies and schools",
  "에코퀘스트코리아가 기업과 학교, 기관에 제공하는 프로그램입니다. 규모와 기간에 따라 견적을 내며, 가격은 메일로 문의해 주시면 안내해 드립니다.": "Programs EcoQuest Korea offers to companies, schools, and organizations. Quotes depend on scale and duration; email us for pricing.",
  "1. 기업 환경 행동 캠페인": "1. Corporate environmental action campaign",
  "임직원이 일상에서 하는 환경 실천을 앱에서 사진으로 인증하면 AI 비전 모델이 신뢰도를 판단해 검증하고, 그 기록을 모아 기업용 리포트로 전달합니다.": "Employees verify their everyday environmental actions with photos in the app; an AI vision model rates confidence and verifies them, and the records are compiled into a corporate report.",
  "이런 곳에 쓸 수 있습니다": "When this helps",
  "ESG·지속가능경영 보고서에 남을 임직원 참여 실적이 필요할 때": "When you need employee participation results that will stand in an ESG or sustainability report",
  "사내 환경 캠페인을 행사 한 번으로 끝내지 않고 기록으로 남기고 싶을 때": "When you want an internal environmental campaign to leave a record rather than end with a single event",
  "탄소 절감 활동을 수치로 보여 주어야 할 때": "When you need to show carbon reduction activities in numbers",
  "구성": "What it includes",
  "캠페인 설계": "Campaign design",
  "— 목표·기간·미션 구성, 참여자 안내문": "— goals, period and mission set, participant guide",
  "운영": "Operation",
  "— 참여자 초대, 인증 검증, 진행 상황 관리": "— participant invitations, verification, progress management",
  "결과": "Results",
  "— 참여율·인증 건수·절감량 취합, 정기 리포트": "— participation rate, verification count and savings compiled into regular reports",
  "진행 방식": "How it runs",
  "메일로 참여 인원과 기간, 하고 싶은 캠페인을 알려 주시면 설계안과 견적을 드립니다. 운영하는 동안에는 진행 상황을 함께 보고, 캠페인이 끝나면 결과를 정리해 드립니다.": "Email us the number of participants, the period, and the kind of campaign you want, and we will send a design and a quote. We report progress together during the campaign and summarize the results when it ends.",
  "받는 것": "What you receive",
  "참여율·인증 건수·탄소 절감량을 정리한 결과 리포트(ESG 보고용)와 캠페인 결과 요약": "A results report (for ESG reporting) summarizing participation rate, verification count, and carbon savings, plus a campaign summary",
  "이 프로그램을 PDF로 보기": "View this program as a PDF",
  "2. 학교·기관용 뽀송별 운영": "2. Puffstar for schools and organizations",
  "별을 여행하며 환경 미션을 하나씩 해 보는 3D 웹 게임입니다. 7개의 별과 40개의 미션이 있고, 미션을 하지 않아도 언제든 쉬어 갈 수 있게 만들었습니다. 수업과 기관 프로그램에 그대로 쓸 수 있습니다.": "A 3D web game in which you travel among stars and take on environmental missions one by one. There are 7 stars and 40 missions, built so you can rest anytime even without doing a mission. It can be used as-is in classes and organization programs.",
  "환경 교육 주간·창의적 체험활동 수업": "Environmental education weeks and creative activity classes",
  "도서관·청소년센터·복지관의 환경 프로그램": "Environmental programs at libraries, youth centers, and community welfare centers",
  "기업·지자체가 주최하는 시민 참여 캠페인": "Citizen participation campaigns hosted by companies or local governments",
  "학급·기관 단위 참여 링크와 진행 안내": "Participation links by class or organization, with guides",
  "교사·진행자용 운영 가이드": "Operator guide for teachers and facilitators",
  "참여 기록 확인(미션 수행 현황)": "Participation records (mission progress)",
  "수업이나 프로그램 일정에 맞춰 참여 링크를 만들고, 진행하시는 분께 운영 가이드를 드립니다. 학생은 각자 기기로 접속해 미션을 고릅니다.": "We create a participation link to fit your class or program schedule and give the facilitator an operator guide. Students join from their own devices and choose missions.",
  "학급·기관별 참여 기록과 미션 수행 현황": "Participation records and mission progress by class or organization",
  "3. 교실 환경 보드게임": "3. Classroom environmental board game",
  "수업에서 바로 쓰는 환경 보드게임입니다. 게임 한 판으로 자원 순환과 탄소 배출의 기본 개념을 익히고, 이어서 뽀송별이나 에코퀘스트 미션으로 활동을 넓힐 수 있습니다.": "An environmental board game you can use right in class. One round teaches the basics of resource circulation and carbon emissions, and the activity can then expand into Puffstar or EcoQuest missions.",
  "보드게임(대여·구매)": "Board game (rental or purchase)",
  "교사용 지도안과 활동지": "Teacher's guide and worksheets",
  "수업 뒤에 이어 가는 온라인 미션 안내": "Online mission guide to continue after class",
  "메일로 인원과 일정, 장소를 알려 주시면 프로그램을 설계하고 견적을 안내합니다. 운영과 진행, 결과 리포트까지 이어집니다.": "Email us the number of people, schedule, and location, and we will design the program and send a quote. We follow through with operation, facilitation, and a results report.",
  "대여 또는 구매한 보드게임, 교사용 지도안과 활동지, 수업 뒤에 이어 가는 온라인 미션 안내": "The board game (rented or purchased), teacher's guide and worksheets, and an online mission guide to continue after class",
  "감축 활동 발굴": "Identifying reduction activities",
  "자료실": "Resources",
  "소개서를 내려받으실 수 있습니다": "Download our brochures",
  "회사와 프로그램을 정리한 안내서입니다. 제안서나 심사 자료에 붙여 쓰셔도 됩니다.": "A guide to the company and its programs. You are welcome to attach it to proposals or review materials.",
  "에코퀘스트코리아 프로그램 안내 · 2026 (PDF, 6쪽)": "EcoQuest Korea Program Guide · 2026 (PDF, 6 pages)",
  "회사 소개 · 기업 환경 행동 캠페인 · 학교·기관용 뽀송별 · 교실 환경 보드게임 · 문의": "Company overview · Corporate environmental action campaign · Puffstar for schools and organizations · Classroom environmental board game · Contact",
  "PDF 내려받기": "Download PDF",
  "보도·소식": "Press & news",
  "밖에서 전해진 소식": "In the news",
  "맘스커리어": "Momscareer",
  "서울특별시 사회적경제지원센터 뉴스레터": "Seoul Social Economy Support Center Newsletter",
  "2026년 10월 8일": "October 8, 2026",
  "2026 예비사회적기업 ‘에코퀘스트코리아’ 대표 인터뷰": "Interview with EcoQuest Korea, a 2026 preliminary social enterprise",
  "서울특별시 사회적경제지원센터 뉴스레터 10월호에 2026 예비사회적기업 에코퀘스트코리아 대표 인터뷰가 실렸습니다.": "The October issue of the Seoul Social Economy Support Center newsletter features an interview with EcoQuest Korea, a 2026 preliminary social enterprise.",
  "인터뷰 보기": "Read the interview",
  "2026년 10월 2일": "October 2, 2026",
  "강남구 사회적경제마켓 개최…25개 기업 제품·체험 한자리에": "Gangnam-gu Social Economy Market opens… 25 companies in one place",
  "2026 강남구 사회적경제마켓에서 오현지 대표가 출판 사업 수익을 환경 분야에 쓰는 일과 AI 기반 환경 실천 챌린지 앱을 소개했습니다.": "At the 2026 Gangnam-gu Social Economy Market, CEO Hyunji Oh introduced how publishing revenue is put to environmental use and the AI-based environmental action challenge app.",
  "신아일보": "Shinailbo",
  "2026년 7월 24일": "July 24, 2026",
  "서울시 지역형 예비사회적기업 지정 소식과 함께 에코퀘스트 서비스가 소개됐습니다.": "Along with news of the Seoul regional preliminary social enterprise designation, the EcoQuest service was introduced.",
  "서울 기후테크 컨퍼런스 2026": "Seoul Climate Tech Conference 2026",
  "참여기업 사업설명회에 참여했습니다": "We took part in the participating-company briefing",
  "2026 서울 기후테크 컨퍼런스 참여기업 사업설명회에서 에코퀘스트를 소개했습니다.": "We introduced EcoQuest at the 2026 Seoul Climate Tech Conference participating-company business briefing.",
  "공지": "Notices",
  "일하는 방식": "How we work",
  "작은 팀이 일하는 방식": "How a small team works",
  "에코퀘스트코리아는 작은 팀입니다. 일은 대개 한 사람이 처음부터 끝까지 맡습니다. 그래서 회의를 길게 하기보다 결과물을 먼저 봅니다. 무엇을 하려는지, 어디까지 했는지, 무엇이 막혔는지는 글로 남기고, 막히면 혼자 오래 붙들지 않고 바로 묻습니다. 새로 만든 기능은 실제로 써 본 다음에 이야기합니다.": "EcoQuest Korea is a small team. Each piece of work is usually owned by one person from start to finish. That is why we look at the output before holding long meetings. What we intend to do, how far we got, and what is blocked are written down, and when stuck we ask right away instead of holding on alone for long. New features are discussed after they have actually been used.",
  "앱과 게임을 직접 만들고 운영하기 때문에, 고칠 것이 생기면 오래 미루지 않습니다.": "Because we build and run the app and the game ourselves, we do not leave fixes sitting for long.",
  "함께할 사람을 찾습니다": "We are looking for people to build with us",
  "사진 한 장으로 환경 실천을 확인하는 서비스를 함께 만듭니다. 기획, 개발, 운영 가운데 어느 쪽이든 좋습니다.": "We build a service together that verifies environmental actions with a single photo. Planning, development, or operations—any is welcome.",
  "별을 여행하는 3D 게임을 만들고 운영합니다. 게임 기획, 3D 그래픽, 프런트엔드 개발을 함께할 사람을 찾습니다.": "We build and run a 3D game in which you travel among stars. We are looking for people to join us in game design, 3D graphics, and front-end development.",
  "이런 태도를 봅니다": "What we look for",
  "직접 만들고 끝까지 확인하는 사람": "Someone who builds things directly and checks them through to the end",
  "기록과 근거를 남기는 사람": "Someone who leaves records and evidence",
  "작은 팀에서 스스로 순서를 정해 일하는 사람": "Someone who sets their own order of work in a small team",
  "지원은": "To apply, email ",
  "로 메일을 주세요. 하고 싶은 일과 지금까지 한 일을 간단히 적어 주시면 됩니다.": ". Tell us briefly what you want to do and what you have done so far.",
  "브랜드": "Brand",
  "이름과 로고": "Name and logo",
  "에코퀘스트코리아 유한회사": "EcoQuest Korea Co., Ltd.",
  "법인 정식 명칭은 '에코퀘스트코리아 유한회사'이고, 영문 표기는 'EcoQuest Korea'입니다. 서류에 쓰는 영문 법인명은 'Eco Quest Korea LC.'입니다.": "The legal name is '에코퀘스트코리아 유한회사' (EcoQuest Korea Co., Ltd.) and the English brand name is 'EcoQuest Korea'. The English legal name used on documents is 'Eco Quest Korea LC.'.",
  "주 색상": "Main colors",
  "에코 그린 #1f5c44": "Eco Green #1f5c44",
  "크림 #f6f7f3": "Cream #f6f7f3",
  "로고 사용": "Using the logo",
  "로고 둘레에는 로고 높이의 1/4 이상 여백을 둡니다.": "Leave clear space around the logo of at least one quarter of its height.",
  "밝은 바탕에는 원래 색으로, 어두운 바탕에는 흰 바탕을 깔고 올려 사용합니다.": "Use the original colors on light backgrounds; on dark backgrounds, place it on a white background.",
  "로고의 비율과 색을 임의로 바꾸지 않습니다.": "Do not alter the proportions or colors of the logo.",
  "오시는 길": "Visit us",
  "사무실 주소와 연락처": "Office address and contact",
  "대표전화": "Main phone",
  "메일": "Email",
  "방문을 원하시면 미리 전화나 메일로 예약해 주세요. 예약한 시간에 맞춰 안내해 드립니다.": "To visit, please make an appointment by phone or email in advance. We will meet you at the reserved time.",
  "네이버 지도에서 보기": "View on Naver Map",
  "구글 지도에서 보기": "View on Google Maps",
  "함께 이야기해요": "Let's talk",
  "환경 미션 캠페인, 기업 대상 리포트, 그 밖에 함께할 일 — 무엇이든 아래 메일로 보내 주세요.": "Environmental mission campaigns, corporate reports, or anything else you would like to work on together—send it to the email below.",
  "자주 묻는 질문": "FAQ",
  "먼저 궁금해하시는 것들": "Questions you may have first",
  "기업이 환경 미션 캠페인을 함께 하려면 어떻게 하나요?": "How can a company run an environmental mission campaign with you?",
  "info@eco-quest.kr로 메일을 주시면 됩니다. 어떤 실천을 캠페인으로 묶을지, 기간과 인원은 어떻게 할지 함께 정합니다. 캠페인이 끝나면 참여율과 탄소 절감량을 정리한 리포트를 드립니다.": "Email info@eco-quest.kr. Together we decide which actions to group into the campaign, and the period and headcount. When the campaign ends, we give you a report summarizing participation rate and carbon savings.",
  "뽀송별은 앱으로 언제 나오나요?": "When will Puffstar be available as an app?",
  "자료실의 소개서를 외부에 보내도 되나요?": "May I share the brochure from Resources with others?",
  "네. 프로그램 소개서는 제안이나 심사 자료로 자유롭게 보내셔도 됩니다. 내용을 고쳐서 쓰실 때는 출처를 에코퀘스트코리아로 밝혀 주세요.": "Yes. The program brochure may be shared freely as proposal or review material. If you adapt the content, please credit EcoQuest Korea as the source.",
  "개인정보와 데이터는 어떻게 다루나요?": "How do you handle personal information and data?",
  "서비스에서 받는 정보의 종류와 쓰는 목적, 보관 기간은": "The types of information we receive, the purposes we use them for, and how long we keep them are set out in our ",
  "개인정보처리방침": "Privacy Policy",
  "에 적어 두었습니다. 계정과 기록의 삭제는": ". To delete an account and its records, please follow the ",
  "계정 및 데이터 삭제": "Account & Data Deletion",
  "안내를 따라 주세요.": " guide.",
  "에코퀘스트코리아 유한회사 (Eco Quest Korea LC.)": "EcoQuest Korea Co., Ltd. (Eco Quest Korea LC.)",
  "대표 오현지 · 사업자등록번호 773-87-03988": "CEO Hyunji Oh · Business Registration No. 773-87-03988",
  "· 문의": "· Contact",
  "이용약관": "Terms of Service",
  "뽀송별 게임 화면 — 별들이 떠 있는 우주": "Puffstar game screen — stars floating in space",
  "뽀송별 게임 화면 — 별에 착륙한 토끼 여행자": "Puffstar game screen — a rabbit traveler landed on a star",
  "에코퀘스트코리아 로고": "EcoQuest Korea logo",
  "뽀송별 앱 받기": "Get the Puffstar app",
  "에코퀘스트코리아가 중요하게 보는 것": "What EcoQuest Korea values",
  "주요 메뉴": "Main menu",
  "에코퀘스트코리아 — 뽀송별, 작은 하루가 포근해지는 별": "EcoQuest Korea — Puffstar, a star that makes your day cozier",
  "뽀송별 게임": "Puffstar game",
  "사업자 정보": "Company information",
  "상호": "Company name",
  "대표": "CEO",
  "사업자등록번호": "Business registration no.",
  "주소": "Address",
  "이메일": "Email",
  "회사 소개 | 에코퀘스트코리아 유한회사": "About Us | EcoQuest Korea Co., Ltd.",
  "기업 인재 파트너": "Korean Talent Partner",
  "개인정보처리방침 · Privacy Policy": "Privacy Policy",
  "에코퀘스트코리아 유한회사(이하 “회사”)는 「개인정보 보호법」 등 관계 법령을 준수하며, 이용자의 개인정보를 다음과 같이 처리합니다. 이 방침은 회사가 운영하는 환경행동 플랫폼": "EcoQuest Korea Co., Ltd. (the “Company”) complies with the Personal Information Protection Act and other applicable laws and processes users’ personal information as follows. This policy applies to the environmental action platform ",
  "와 3D 환경 미션 게임": " and the 3D environmental mission game ",
  "(웹사이트 eco-quest.kr 및 모바일 앱 포함, 이하 “서비스”)에 적용됩니다.": " (including the website eco-quest.kr and mobile apps; hereinafter the “Service”) operated by the Company.",
  "시행일 2026년 12월 10일 · 버전 v1.0": "Effective December 10, 2026 · Version v1.0",
  "1. 수집하는 개인정보 항목 및 수집 방법": "1. Personal information collected and how it is collected",
  "구분": "Category",
  "수집 항목": "Items collected",
  "수집 시점·방법": "When and how collected",
  "계정": "Account",
  "(필수)": "(required)",
  "Google 로그인: 계정 고유 식별자, 이메일 주소, 이름, 프로필 사진": "Google sign-in: account unique identifier, email address, name, profile photo",
  "카카오 로그인: 카카오 회원번호, 닉네임, 프로필 사진": "Kakao sign-in: Kakao member number, nickname, profile photo",
  "이용자가 Google 또는 카카오 계정으로 로그인할 때": "When the user signs in with a Google or Kakao account",
  "프로필": "Profile",
  "(이용자 입력)": "(user-entered)",
  "닉네임, 성별, 나이대, 지역, 직업, 자동차 보유 여부, 가구 형태, 환경 관심 정도, 관심 환경 분야": "Nickname, gender, age group, region, occupation, car ownership, household type, level of interest in the environment, environmental areas of interest",
  "가입 후 맞춤 미션 추천을 위해 이용자가 직접 선택·입력할 때 (각 항목은 선택 입력, 닉네임·나이대·지역은 서비스 이용에 필요)": "When the user selects or enters them after signing up for personalized mission recommendations (each item is optional except nickname, age group, and region, which are needed to use the Service)",
  "미션 활동": "Mission activity",
  "미션 인증 사진(촬영 또는 선택한 이미지), 미션명·수행 일시·인증 결과, 추정 CO₂ 절감량, 포인트·뱃지·보유 아이템, 쉼터 꾸미기 설정": "Mission verification photos (taken or selected images), mission name, date and time performed, verification result, estimated CO₂ savings, points, badges, items owned, resting-corner decoration settings",
  "미션을 인증하거나 게임 기능을 이용할 때 자동 생성": "Created automatically when a mission is verified or game features are used",
  "뽀송별 여행자 만남": "Puffstar traveler meetups",
  "(별에 착륙하면 자동)": "(automatic when landing on a star)",
  "공개 닉네임, 한 줄 소개, 머무는 별, 게임 속 좌표, 최근 접속 시각, 주고받은 짧은 인사": "Public nickname, one-line intro, star currently on, in-game coordinates, last connection time, short greetings exchanged",
  "별에 착륙하면 같은 별에 있는 이용자에게 자동으로 표시됩니다. 로그인하지 않은 이용자도 착륙하면 이메일·이름 없는 익명 계정으로 접속 정보가 만들어집니다. 다른 이용자에게는 위 항목만 보이고 이메일·전화번호는 보이지 않습니다. ‘이 별에서 숨기기’를 누르거나 별을 떠나면 접속 정보는 즉시 사라집니다. 실천 횟수·추정 CO₂는 이용자가 따로 켠 경우에만 함께 표시됩니다.": "When you land on a star, these are shown automatically to users on the same star. Users who are not signed in also get connection information created as an anonymous account without email or name. Other users see only the items above; email and phone number are not shown. Connection information disappears immediately when you press ‘Hide from this star’ or leave the star. Action counts and estimated CO₂ are shown only if the user has turned that on separately.",
  "커뮤니티": "Community",
  "공개로 설정한 인증 게시물(사진·한 줄평), 댓글, 신고 기록": "Verification posts set to public (photo and one-line review), comments, report records",
  "이용자가 게시물·댓글을 올리거나 신고할 때": "When the user posts a post or comment, or files a report",
  "출퇴근 챌린지": "Commute challenge",
  "출발지·도착지 주소(이용자 입력), 이동수단, 계산된 거리·탄소 배출량": "Origin and destination addresses (entered by the user), mode of transport, calculated distance and carbon emissions",
  "기업 소속 이용자의 출근 체크인 시 위치정보(위도·경도)와 회사와의 거리": "For users affiliated with a company, location information (latitude and longitude) and distance to the company when checking in at work",
  "거리 계산을 요청할 때, 소속 기업 반경 확인이 필요한 체크인을 할 때 기기의 위치 기능으로 1회 확인": "Checked once via the device location feature when a distance calculation is requested or when checking in requires confirming the company radius",
  "고지서 판독": "Utility bill reading",
  "전기·도시가스·관리비 고지서 사진, 판독된 사용량": "Photos of electricity, city gas, and maintenance-fee bills; the usage read from them",
  "이용자가 고지서 사진을 올려 사용량을 판독할 때 (사진은 판독을 위해 전송되며 회사 데이터베이스에는 저장하지 않습니다)": "When the user uploads a bill photo to read usage (the photo is sent for reading and is not stored in the Company’s database)",
  "소속 정보": "Affiliation information",
  "소속 기업명·기업 식별자, 기업 관리자 여부": "Company name and company identifier, whether the user is a company administrator",
  "기업·단체 코드로 소속을 연결할 때": "When linking an affiliation with a company or organization code",
  "주문": "Orders",
  "주문한 도서명, 사용 포인트, 주문 상태, 계정 이름·이메일": "Book title ordered, points used, order status, account name and email",
  "포인트로 도서를 신청할 때": "When ordering a book with points",
  "자동 수집": "Automatically collected",
  "접속 일시, 접속 IP, 브라우저·기기 정보, 서비스 이용 기록, 오류 로그": "Access date and time, access IP, browser and device information, Service usage records, error logs",
  "서비스 이용 과정에서 자동 생성·수집": "Generated and collected automatically while the Service is used",
  "기기 내 저장": "Stored on the device",
  "로그인 상태, 화면·게임 설정": "Sign-in state, screen and game settings",
  "브라우저 또는 앱의 로컬 저장소(localStorage)": "Local storage (localStorage) of the browser or app",
  "문의 내용, 회신받을 이메일 주소": "Contents of the inquiry, email address for reply",
  "이용자가 이메일 등으로 문의할 때": "When the user makes an inquiry by email or other means",
  "회사는 주민등록번호, 여권·운전면허번호, 계좌번호, 신용카드 정보, 연락처, 통화·문자 기록, 건강정보, 생체정보를 수집하지 않습니다. 현재 서비스에는 이용자가 대금을 지급하는 유료 결제 기능이 없습니다.": "The Company does not collect resident registration numbers, passport or driver’s license numbers, bank account numbers, credit card information, contact lists, call or text records, health information, or biometric information. The Service currently has no paid payment feature through which users pay money.",
  "2. 개인정보의 처리 목적": "2. Purposes of processing personal information",
  "회원 식별, 로그인 유지 및 기기 변경 시 기록 복원": "Member identification, keeping users signed in, and restoring records when they change devices",
  "미션 인증(사진 확인)과 탄소 감축 기록 산출, 개인별 활동 기록 제공": "Verifying missions (checking photos), calculating carbon reduction records, and providing individual activity records",
  "지역을 기준으로 한 대기질 정보와 맞춤 미션 추천": "Region-based air quality information and personalized mission recommendations",
  "게임 기능(아이템·쉼터 꾸미기·랭킹·여행자 표시) 제공": "Providing game features (items, resting-corner decoration, rankings, traveler display)",
  "커뮤니티 게시물·댓글의 게시와 운영, 신고 처리": "Publishing and moderating community posts and comments, handling reports",
  "기업·단체에 참여 현황을 비식별 집계 형태로 제공": "Providing participation status to companies and organizations as de-identified aggregate data",
  "문의 응대, 공지사항 전달, 서비스 개선을 위한 통계 분석": "Responding to inquiries, sending notices, and statistical analysis for service improvement",
  "부정한 인증·이용 방지와 서비스 안정성 확보": "Preventing fraudulent verification and use and securing service stability",
  "3. 개인정보의 보유 및 이용 기간": "3. Retention and use periods of personal information",
  "항목": "Item",
  "보유 기간": "Retention period",
  "계정·프로필 정보": "Account and profile information",
  "회원 탈퇴 시까지": "Until the member withdraws",
  "미션 인증 사진·게시물·댓글": "Mission verification photos, posts, comments",
  "이용자가 해당 게시물을 삭제하거나 회원 탈퇴할 때까지": "Until the user deletes the post or withdraws membership",
  "활동 기록(포인트·CO₂·뱃지·아이템)": "Activity records (points, CO₂, badges, items)",
  "출퇴근 챌린지 기록·위치정보": "Commute challenge records and location information",
  "해당 챌린지 운영 기간 또는 회원 탈퇴 시까지": "Until the end of the relevant challenge or until the member withdraws",
  "주문 기록": "Order records",
  "주문 처리 완료 후 1년 또는 회원 탈퇴 시까지": "One year after order processing is complete, or until the member withdraws",
  "접속 기록": "Access logs",
  "최대 3개월": "Up to 3 months",
  "고지서 사진": "Bill photos",
  "판독 직후 파기(회사 데이터베이스에 저장하지 않음)": "Destroyed immediately after reading (not stored in the Company’s database)",
  "관계 법령에 따라 보존이 필요한 경우에는 해당 법령이 정한 기간 동안 보관한 뒤 파기합니다. 비식별 처리된 통계 자료는 개인을 알아볼 수 없는 형태로 계속 보관될 수 있습니다.": "Where preservation is required by applicable law, information is kept for the period that law sets and then destroyed. De-identified statistical data may continue to be kept in a form that cannot identify individuals.",
  "4. 개인정보의 파기 절차 및 방법": "4. Procedures and methods for destroying personal information",
  "보유 기간이 지나거나 처리 목적이 달성되면 지체 없이 파기합니다.": "When the retention period ends or the purpose of processing is achieved, personal information is destroyed without delay.",
  "전자적 파일은 복구할 수 없는 방법으로 삭제하고, 종이 문서는 분쇄 또는 소각합니다.": "Electronic files are deleted by a method that cannot be recovered; paper documents are shredded or burned.",
  "회원 탈퇴 시 계정과 연결된 기록을 삭제하며, 다른 이용자에게 공개되어 있던 여행자 정보(닉네임·한 줄 소개·머무는 별·게임 속 좌표)는 접속이 종료되면 즉시 사라집니다.": "When a member withdraws, records linked to the account are deleted, and traveler information that had been visible to other users (nickname, one-line intro, star currently on, in-game coordinates) disappears immediately when the connection ends.",
  "5. 정보주체의 권리·의무 및 행사 방법": "5. Rights of data subjects and how to exercise them",
  "이용자는 언제든지 자신의 개인정보에 대해 열람, 정정, 삭제, 처리정지를 요구할 수 있습니다.": "Users may at any time request access to, correction of, deletion of, or suspension of processing of their personal information.",
  "앱의 프로필 화면에서 닉네임·지역 등 입력 정보를 직접 수정할 수 있습니다.": "Users can edit information they entered, such as nickname and region, directly on the profile screen of the app.",
  "계정 및 데이터 삭제는": "Account and data deletion can be requested by following the ",
  "계정 및 데이터 삭제 요청": "Account & Data Deletion Request",
  "안내에 따라 요청할 수 있습니다.": " guide.",
  "그 밖의 요청은 info@eco-quest.kr 로 접수하며, 회사는 본인 확인 후 지체 없이 처리하고 결과를 알려 드립니다.": "Other requests may be sent to info@eco-quest.kr; the Company will verify the requester’s identity, handle the request without delay, and inform the requester of the result.",
  "법정대리인이나 위임을 받은 대리인을 통해서도 권리를 행사할 수 있습니다.": "Rights may also be exercised through a legal representative or an authorized agent.",
  "6. 만 14세 미만 아동의 개인정보": "6. Personal information of children under 14",
  "서비스는 만 14세 이상인 이용자를 대상으로 하며, 회사는 만 14세 미만 아동의 개인정보를 수집하지 않습니다. 만 14세 미만임이 확인되는 경우 해당 계정과 정보를 지체 없이 파기합니다.": "The Service is intended for users aged 14 or older, and the Company does not collect personal information of children under 14. If a user is found to be under 14, the account and its information are destroyed without delay.",
  "7. 개인정보의 제3자 제공": "7. Providing personal information to third parties",
  "회사는 이용자의 개인정보를 제3자에게 판매하거나 제공하지 않습니다. 다만 다음의 경우에는 예외로 합니다.": "The Company does not sell or provide users’ personal information to third parties, except in the following cases.",
  "이용자가 사전에 동의한 경우": "Where the user has consented in advance",
  "기업·단체 등 서비스 이용 기관에 제공하는 경우: 개인을 알아볼 수 없도록 집계·비식별 처리한 통계만 제공하며, 개별 이용자의 정보는 제공하지 않습니다.": "Where information is provided to a company, organization, or other institution using the Service: only statistics aggregated and de-identified so that individuals cannot be identified are provided; no individual user’s information is provided.",
  "법령에 따라 수사기관 등이 적법한 절차로 요구하는 경우": "Where investigative authorities or others request it through lawful procedures under applicable law",
  "8. 개인정보 처리의 위탁 및 국외 이전": "8. Entrustment of processing and cross-border transfer of personal information",
  "회사는 원활한 서비스 제공을 위해 아래와 같이 개인정보 처리 업무를 위탁하고 있으며, 위탁 계약 시 개인정보 보호 관련 법령 준수를 명시하고 관리·감독합니다.": "To provide the Service smoothly, the Company entrusts personal information processing as set out below, and in entrustment contracts specifies compliance with personal information protection laws and supervises the processors.",
  "수탁자": "Processor",
  "위탁 업무": "Tasks entrusted",
  "이전되는 정보": "Information transferred",
  "이전 국가·시기·방법": "Destination country · timing · method",
  "로그인 인증, 데이터 저장·관리": "Sign-in authentication, data storage and management",
  "계정 식별자, 이메일, 프로필, 미션·활동 기록, 게시물": "Account identifier, email, profile, mission and activity records, posts",
  "미국 등 Google 데이터센터 소재국 / 서비스 이용 시점 / 정보통신망을 통한 전송": "United States and other countries where Google data centers are located / when the Service is used / transmitted over information and communications networks",
  "미션 인증 사진·고지서 사진의 이미지 판독": "Image reading of mission verification photos and bill photos",
  "이용자가 올린 사진 이미지": "Photo images uploaded by the user",
  "미국 등 / 판독 요청 시점 / 정보통신망을 통한 전송": "United States and others / when reading is requested / transmitted over information and communications networks",
  "웹사이트·API 호스팅, 접속 기록 처리": "Website and API hosting, processing of access logs",
  "접속 IP, 접속 기록, 사진 판독 요청 데이터": "Access IP, access logs, photo reading request data",
  "미국 등 / 서비스 이용 시점 / 정보통신망을 통한 전송": "United States and others / when the Service is used / transmitted over information and communications networks",
  "(카카오 로그인, 카카오맵·로컬 API)": "(Kakao Login, Kakao Map and Local API)",
  "카카오 계정 로그인, 주소를 좌표로 변환하고 경로 거리 계산": "Kakao account sign-in, converting addresses to coordinates and calculating route distances",
  "카카오 계정 정보, 이용자가 입력한 출발지·도착지 주소": "Kakao account information, origin and destination addresses entered by the user",
  "대한민국 / 해당 기능 이용 시점 / 정보통신망을 통한 전송": "Republic of Korea / when the relevant feature is used / transmitted over information and communications networks",
  "이용자는 국외 이전을 거부할 수 있습니다. 다만 로그인과 미션 인증 등 서비스의 핵심 기능이 위탁 업무를 통해 제공되므로, 거부하는 경우 서비스 이용이 제한될 수 있습니다. 거부 의사는 info@eco-quest.kr 로 알릴 수 있습니다.": "Users may refuse cross-border transfer. However, because core Service features such as sign-in and mission verification are provided through entrusted processing, refusing may restrict use of the Service. Users may state their refusal by emailing info@eco-quest.kr.",
  "회사는 현재 이용자가 대금을 지급하는 결제 기능을 운영하지 않습니다. 향후 유료 결제 기능을 도입하는 경우 결제대행사를 통하여 결제가 이루어지며, 회사는 결제 승인 정보(결제 식별번호, 금액, 상태)만 확인하고 카드번호 등 결제수단 정보는 저장하지 않습니다. 이 경우 위탁 내용을 이 방침에 미리 반영합니다.": "The Company currently does not operate a payment feature through which users pay money. If a paid payment feature is introduced, payments will be processed through a payment service provider; the Company will check only payment approval information (payment identifier, amount, status) and will not store payment method information such as card numbers. In that case, the entrustment details will be reflected in this policy in advance.",
  "9. 자동 수집 장치의 운영(쿠키·로컬 저장소)": "9. Use of automatic collection devices (cookies, local storage)",
  "서비스는 로그인 상태 유지와 화면·게임 설정 저장을 위해 브라우저·앱의 로컬 저장소(localStorage)를 사용합니다.": "The Service uses the local storage (localStorage) of the browser or app to keep users signed in and to save screen and game settings.",
  "뽀송별 앱은 보상형 광고를 Google AdMob으로 제공하며, 만 14세 미만 이용자를 고려해 아동 대상·비개인화 광고만 요청합니다. 맞춤 광고와 광고 식별자(IDFA·광고 ID) 기반 추적(앱 추적 투명성 ATT 요청 포함)은 사용하지 않습니다. 웹사이트에서는 광고나 행태정보 수집을 목적으로 하는 쿠키를 사용하지 않습니다.": "The Puffstar app shows rewarded ads through Google AdMob, and requests only child-directed, non-personalized ads out of consideration for users under 14. It does not use personalized ads or tracking based on advertising identifiers (IDFA / advertising ID), including App Tracking Transparency (ATT) requests. The website does not use cookies for advertising or for collecting behavioral information.",
  "(Google AdMob 보상형 광고)": "(Google AdMob rewarded ads)",
  "뽀송별 앱의 보상형 광고 제공": "Providing rewarded ads in the Puffstar app",
  "광고 요청 정보(기기·앱 정보, IP 주소), 비개인화 광고 요청 신호": "Ad request data (device and app information, IP address), non-personalized ad request signal",
  "미국 등 / 이용자가 광고를 볼 때 / 정보통신망을 통한 전송": "United States and others / when the user views an ad / transmitted over information and communications networks",

  "이용자는 기기 설정에서 저장된 정보를 삭제할 수 있으며, 이 경우 로그인 상태와 설정이 초기화됩니다.": "Users can delete stored information in their device settings; this will reset the sign-in state and settings.",
  "10. 개인정보의 안전성 확보 조치": "10. Measures to ensure the security of personal information",
  "전송 구간 암호화(HTTPS)를 적용합니다.": "We apply encryption in transit (HTTPS).",
  "개인정보에 접근할 수 있는 인원을 최소한으로 제한하고, 관리자 기능은 권한을 가진 계정만 사용할 수 있도록 통제합니다.": "We limit the personnel who can access personal information to the minimum, and restrict administrative functions to authorized accounts.",
  "미션 인증과 점수 산정은 서버에서 검증하여 이용자가 임의로 기록을 만들 수 없도록 처리합니다.": "Mission verification and score calculation are validated on the server so that users cannot create records at will.",
  "개인정보 처리 시스템의 접속 기록을 보관하고 위·변조를 방지하기 위해 노력합니다.": "We keep access logs of personal information processing systems and make efforts to prevent falsification or alteration.",
  "11. 개인정보 보호책임자": "11. Privacy officer",
  "개인정보 보호책임자": "Privacy Officer",
  "오현지 (대표)": "Hyunji Oh (CEO)",
  "· 전화": "· Phone",
  "주소 서울특별시 강남구 영동대로 602, 미켈란 107 6층": "Address: 서울특별시 강남구 영동대로 602, 미켈란 107 6층",
  "개인정보 처리와 관련한 문의, 불만 처리, 피해 구제 요청은 위 연락처로 접수해 주세요. 회사는 접수된 사항을 확인하고 지체 없이 답변·처리합니다.": "Please send inquiries, complaints, and requests for remedies related to personal information processing to the contact above. The Company will review the matter and respond without delay.",
  "12. 권익침해 구제 방법": "12. Remedies for infringement of rights",
  "개인정보 침해에 대한 신고나 상담이 필요할 때 아래 기관에 문의할 수 있습니다.": "If you need to report or consult about a personal information infringement, you may contact the organizations below.",
  "개인정보분쟁조정위원회: 1833-6972 / www.kopico.go.kr": "Personal Information Dispute Mediation Committee: 1833-6972 / www.kopico.go.kr",
  "개인정보침해신고센터: 118 / privacy.kisa.or.kr": "Personal Information Infringement Report Center: 118 / privacy.kisa.or.kr",
  "대검찰청: 1301 / www.spo.go.kr · 경찰청: 182 / ecrm.police.go.kr": "Supreme Prosecutors’ Office: 1301 / www.spo.go.kr · Korean National Police Agency: 182 / ecrm.police.go.kr",
  "13. 고지의 의무": "13. Duty to notify",
  "이 방침의 내용이 추가·삭제·수정되는 경우 시행 7일 전부터 서비스 화면에 공지합니다. 다만 이용자에게 불리한 중요한 변경은 30일 전부터 공지합니다.": "If this policy is added to, deleted from, or amended, it will be posted on the Service screen from 7 days before it takes effect. However, important changes unfavorable to users will be announced from 30 days before.",
  "공고일: 2026년 12월 10일": "Announced: December 10, 2026",
  "시행일: 2026년 12월 10일": "Effective: December 10, 2026",
  "버전: v1.0": "Version: v1.0",
  "개인정보처리방침 | 에코퀘스트코리아 유한회사": "Privacy Policy | EcoQuest Korea Co., Ltd.",
  "에코퀘스트코리아 유한회사가 운영하는 에코퀘스트·뽀송별 서비스의 개인정보처리방침입니다. 수집 항목, 처리 목적, 보유 기간, 처리위탁 및 국외 이전, 정보주체의 권리를 안내합니다.": "Privacy Policy for the EcoQuest and Puffstar services operated by EcoQuest Korea Co., Ltd. It covers what we collect, why we process it, how long we keep it, entrusted processing and cross-border transfer, and your rights.",
  "이용약관 · Terms of Service": "Terms of Service",
  "서비스 이용약관": "Terms of Service",
  "이 약관은 에코퀘스트코리아 유한회사(이하 “회사”)가 운영하는 환경행동 플랫폼": "These Terms set out the conditions and procedures for using the environmental action platform ",
  "(웹사이트 eco-quest.kr 및 모바일 앱 포함, 이하 “서비스”)의 이용 조건과 절차, 회사와 이용자의 권리·의무 및 책임 사항을 정합니다.": " (including the website eco-quest.kr and mobile apps; hereinafter the “Service”), operated by EcoQuest Korea Co., Ltd. (the “Company”), and the rights, obligations, and responsibilities of the Company and users.",
  "제1조 (목적)": "Article 1 (Purpose)",
  "이 약관은 회사가 제공하는 서비스의 이용과 관련하여 회사와 이용자 사이의 권리, 의무 및 책임 사항, 기타 필요한 사항을 규정함을 목적으로 합니다.": "The purpose of these Terms is to set out the rights, obligations, responsibilities, and other necessary matters between the Company and users regarding the use of the services provided by the Company.",
  "제2조 (정의)": "Article 2 (Definitions)",
  "“서비스”란 회사가 제공하는 환경 미션 기록 플랫폼 에코퀘스트와 3D 환경 미션 게임 뽀송별 및 이에 부수하는 일체의 기능을 말합니다.": "“Service” means the environmental mission record platform EcoQuest and the 3D environmental mission game Puffstar provided by the Company, together with all related functions.",
  "“이용자”란 이 약관에 따라 서비스를 이용하는 자를 말하며, 계정을 만들어 이용하는 자를 “회원”이라 합니다.": "“User” means a person who uses the Service under these Terms; a user who uses it with an account is called a “Member.”",
  "“계정”이란 Google 또는 카카오 계정으로 로그인하여 생성되는 서비스 이용 단위를 말합니다.": "“Account” means the unit of Service use created by signing in with a Google or Kakao account.",
  "“게시물”이란 이용자가 서비스에 올린 사진, 글, 댓글 등 일체의 정보를 말합니다.": "“Post” means all information a user uploads to the Service, such as photos, text, and comments.",
  "“포인트”란 서비스 안에서 미션 수행 등으로 쌓이는 서비스 전용 수치를 말하며, 현금이나 그에 준하는 재산적 가치를 가지지 않습니다.": "“Points” means the Service-only value accumulated by completing missions and the like within the Service; they do not have monetary value or comparable property value.",
  "제3조 (약관의 효력과 변경)": "Article 3 (Effect and amendment of the Terms)",
  "이 약관은 서비스 화면에 게시하여 공지함으로써 효력이 발생합니다.": "These Terms take effect when posted and announced on the Service screen.",
  "회사는 필요한 경우 관계 법령을 위반하지 않는 범위에서 약관을 변경할 수 있습니다.": "The Company may amend these Terms where necessary, within a scope that does not violate applicable laws.",
  "약관을 변경할 때에는 적용일자와 변경 사유를 명시하여 시행 7일 전부터 공지합니다. 이용자에게 불리한 중요한 변경은 30일 전부터 공지합니다.": "When the Terms are amended, the effective date and reason for the change will be stated and announced from 7 days before they take effect. Important changes unfavorable to users will be announced from 30 days before.",
  "변경된 약관의 시행일 이후에도 서비스를 계속 이용하는 경우 변경 내용에 동의한 것으로 봅니다. 동의하지 않는 이용자는 서비스 이용을 중단하고 회원 탈퇴를 요청할 수 있습니다.": "Continued use of the Service after the effective date of the amended Terms is deemed agreement to the changes. A user who does not agree may stop using the Service and request withdrawal of membership.",
  "제4조 (회원가입과 계정)": "Article 4 (Sign-up and accounts)",
  "회원가입은 이용자가 Google 또는 카카오 계정으로 로그인하고, 서비스가 정한 필수 항목을 입력함으로써 완료됩니다.": "Sign-up is completed when the user signs in with a Google or Kakao account and enters the required items set by the Service.",
  "만 14세 미만의 아동은 서비스를 이용할 수 없습니다.": "Children under 14 may not use the Service.",
  "계정은 이용자 본인이 관리하며, 계정으로 이루어진 활동은 이용자의 활동으로 봅니다. 계정을 다른 사람에게 양도하거나 빌려줄 수 없습니다.": "The user manages their own account, and activities made through the account are deemed the user’s activities. An account may not be transferred or lent to another person.",
  "이용자가 입력한 정보가 사실과 다르거나 타인의 정보를 사용한 경우, 회사는 서비스 이용을 제한하거나 계정을 삭제할 수 있습니다.": "If information entered by a user is untrue or the user uses another person’s information, the Company may restrict use of the Service or delete the account.",
  "이용자는 언제든지": "Users may at any time request withdrawal by following the ",
  "안내에 따라 탈퇴를 요청할 수 있습니다.": " guide.",
  "제5조 (서비스의 제공)": "Article 5 (Provision of the Service)",
  "회사는 다음의 기능을 제공합니다.": "The Company provides the following features.",
  "일상 환경 미션의 안내와 사진 인증(인공지능 이미지 판독, 서버 검증)": "Guidance on everyday environmental missions and photo verification (AI image reading and server validation)",
  "탄소 배출 감축량의 추정과 활동 기록의 제공": "Estimation of carbon emission reduction and provision of activity records",
  "지역 기반 정보(대기질, 자전거 대여소 등)와 맞춤 미션 추천": "Region-based information (air quality, bike-sharing stations, etc.) and personalized mission recommendations",
  "3D 환경 미션 게임(별 여행, 미션, 아이템, 쉼터 꾸미기, 여행자 표시)": "A 3D environmental mission game (star travel, missions, items, resting-corner decoration, traveler display)",
  "인증 게시물·댓글 등 커뮤니티 기능과 신고 처리": "Community features such as verification posts and comments, and handling of reports",
  "소속 기업·단체의 참여 현황을 비식별 집계로 제공하는 기능": "A feature providing participation status of affiliated companies and organizations as de-identified aggregates",
  "출퇴근 챌린지 등 별도 챌린지와 거리·배출량 계산 기능": "Separate challenges such as the commute challenge, and distance and emissions calculation features",
  "기타 회사가 정하는 기능": "Other features determined by the Company",
  "서비스의 상당 부분은 미션을 하지 않아도 둘러볼 수 있도록 만들어져 있습니다. 다만 기록 저장, 게시물 작성, 포인트 등 일부 기능은 로그인이 필요합니다.": "Much of the Service is built so that you can look around without doing missions. However, some features such as saving records, writing posts, and points require sign-in.",
  "제6조 (서비스의 변경·중단)": "Article 6 (Changes to and interruption of the Service)",
  "회사는 서비스의 내용을 개선하거나 변경할 수 있으며, 중요한 변경은 사전에 공지합니다.": "The Company may improve or change the content of the Service, and will announce important changes in advance.",
  "다음의 경우 서비스 제공이 일시적으로 중단될 수 있습니다: 시스템 점검·교체, 통신 장애, 천재지변, 외부 서비스(호스팅·인증·인공지능 판독 등)의 장애나 정책 변경.": "The Service may be temporarily interrupted in the following cases: system maintenance or replacement, communication failures, natural disasters, or failures or policy changes of external services (hosting, authentication, AI image reading, etc.).",
  "회사는 서비스를 종료하려는 경우 30일 전에 공지하고, 이용자가 보유한 포인트의 처리 방법을 함께 안내합니다.": "If the Company intends to end the Service, it will give 30 days’ notice and inform users how any points they hold will be handled.",
  "제7조 (이용자의 의무)": "Article 7 (Obligations of users)",
  "이용자는 다음 행위를 하여서는 안 됩니다.": "Users must not engage in any of the following acts.",
  "미션과 무관한 사진, 다른 사람의 사진, 합성·편집한 사진으로 인증하는 등 부정한 방법으로 기록이나 포인트를 얻는 행위": "Obtaining records or points by fraudulent means, such as verifying with photos unrelated to the mission, another person’s photos, or composite or edited photos",
  "타인의 계정을 사용하거나 개인정보를 침해하는 행위": "Using another person’s account or infringing personal information",
  "타인을 비방·모욕하거나 혐오·차별을 조장하는 내용을 게시하는 행위": "Posting content that defames or insults others, or promotes hatred or discrimination",
  "상업적 광고, 스팸, 불법 정보를 게시하거나 서비스 운영을 방해하는 행위": "Posting commercial advertising, spam, or illegal information, or interfering with the operation of the Service",
  "서비스의 소스 코드나 데이터를 무단으로 복제·변조·배포하거나 자동화된 수단으로 서버에 과도한 부하를 주는 행위": "Unlawfully copying, altering, or distributing the Service’s source code or data, or placing excessive load on servers by automated means",
  "관계 법령이나 공서양속에 반하는 행위": "Acts contrary to applicable laws or public order and morals",
  "제8조 (게시물의 관리)": "Article 8 (Management of posts)",
  "게시물의 저작권은 이를 작성한 이용자에게 있습니다. 회사는 서비스 운영·홍보에 필요한 범위에서 게시물을 화면에 노출하고, 서비스 개선을 위해 비식별 집계에 활용할 수 있습니다.": "Copyright in a post belongs to the user who wrote it. The Company may display posts on screen to the extent necessary for operating and promoting the Service, and use them in de-identified aggregates to improve the Service.",
  "이용자는 게시물의 공개 여부를 선택할 수 있으며, 공개로 설정한 게시물은 다른 이용자에게 보입니다.": "Users may choose whether a post is public; posts set to public are visible to other users.",
  "게시물이 이 약관이나 관계 법령을 위반하거나 타인의 권리를 침해하는 경우, 회사는 사전 통지 없이 게시를 제한하거나 삭제할 수 있습니다.": "If a post violates these Terms or applicable law, or infringes another person’s rights, the Company may restrict or delete it without prior notice.",
  "이용자는 자신의 게시물을 언제든지 삭제할 수 있으며, 삭제한 게시물은 복구되지 않습니다.": "Users may delete their own posts at any time, and deleted posts cannot be restored.",
  "제9조 (포인트와 아이템)": "Article 9 (Points and items)",
  "포인트는 서비스 안에서 미션 수행 등으로 적립되는 서비스 전용 수치이며, 현금으로 환전하거나 다른 사람에게 양도할 수 없습니다.": "Points are Service-only value accumulated by completing missions and the like within the Service, and cannot be exchanged for cash or transferred to another person.",
  "포인트는 서비스 안의 도서 신청, 아이템 등 회사가 정한 용도로만 사용할 수 있습니다.": "Points may be used only for purposes set by the Company, such as ordering books within the Service and items.",
  "부정한 방법으로 적립한 포인트는 회수되며, 이로 인해 얻은 기록과 혜택도 취소될 수 있습니다.": "Points accumulated by fraudulent means are recovered, and records and benefits obtained through them may also be cancelled.",
  "회원 탈퇴 시 보유 포인트와 아이템은 소멸하며, 회사는 서비스 종료 시 포인트 처리 방법을 사전에 안내합니다.": "On withdrawal of membership, points and items held are forfeited; the Company will inform users in advance how points will be handled when the Service ends.",
  "제10조 (지식재산권)": "Article 10 (Intellectual property)",
  "서비스와 서비스에 포함된 디자인, 캐릭터, 이미지, 문구, 소프트웨어, 데이터베이스 등에 대한 지식재산권은 회사 또는 정당한 권리자에게 있습니다. 이용자는 회사의 사전 허락 없이 이를 복제·배포·판매하거나 2차적으로 이용할 수 없습니다.": "Intellectual property rights in the Service and in the designs, characters, images, text, software, databases, and other elements included in it belong to the Company or the rightful owner. Users may not copy, distribute, sell, or otherwise make secondary use of them without the Company’s prior permission.",
  "제11조 (개인정보의 보호)": "Article 11 (Protection of personal information)",
  "회사는 관계 법령과 회사의": "The Company protects users’ personal information in accordance with applicable laws and its ",
  "에 따라 이용자의 개인정보를 보호합니다. 개인정보의 수집·이용·보유·파기에 관한 자세한 내용은 개인정보처리방침에서 확인할 수 있습니다.": ". Details on the collection, use, retention, and destruction of personal information can be found in the Privacy Policy.",
  "제12조 (책임의 제한)": "Article 12 (Limitation of liability)",
  "회사는 천재지변, 통신 장애, 외부 서비스의 장애 등 회사의 합리적인 통제를 벗어난 사유로 서비스를 제공하지 못한 경우 책임을 지지 않습니다.": "The Company is not liable where it cannot provide the Service for reasons beyond its reasonable control, such as natural disasters, communication failures, or failures of external services.",
  "서비스가 표시하는 탄소 감축량은 활동 내용을 바탕으로 한 추정치이며, 인증·감축 실적을 법적으로 보증하는 자료가 아닙니다.": "Carbon reduction amounts shown in the Service are estimates based on activity details and are not a legally binding guarantee of verification or reduction results.",
  "인공지능 이미지 판독 결과에는 오류가 있을 수 있으며, 회사는 이의 제기 창구를 운영하고 이용자의 요청이 있는 경우 재검토합니다.": "AI image reading results may contain errors; the Company operates a channel for objections and will review the matter at the user’s request.",
  "이용자가 게시한 정보나 이용자 상호 간의 분쟁으로 발생한 손해에 대하여 회사는 고의 또는 중대한 과실이 없는 한 책임을 지지 않습니다.": "The Company is not liable for damages arising from information posted by users or from disputes between users, unless caused by its intent or gross negligence.",
  "제13조 (손해배상)": "Article 13 (Damages)",
  "회사 또는 이용자가 이 약관을 위반하여 상대방에게 손해를 입힌 경우 그 손해를 배상할 책임이 있습니다. 다만 회사의 배상 책임은 관계 법령이 정한 범위를 넘지 않습니다.": "If the Company or a user breaches these Terms and causes damage to the other party, it is liable to compensate for that damage. However, the Company’s liability does not exceed the scope set by applicable law.",
  "제14조 (분쟁의 해결)": "Article 14 (Dispute resolution)",
  "이 약관은 대한민국 법률에 따라 규율되고 해석됩니다.": "These Terms are governed by and construed in accordance with the laws of the Republic of Korea.",
  "회사와 이용자 사이에 분쟁이 발생한 경우 상호 협의하여 해결하며, 협의가 이루어지지 않는 경우 민사소송법에 따른 관할 법원에 제소합니다.": "If a dispute arises between the Company and a user, they will resolve it through mutual consultation; if consultation fails, they will file suit in the court with jurisdiction under the Civil Procedure Act.",
  "부칙": "Addenda",
  "이 약관은 2026년 12월 10일부터 시행합니다.": "These Terms take effect on December 10, 2026.",
  "버전 v1.0 (2026년 12월 10일 제정)": "Version v1.0 (enacted December 10, 2026)",
  "· 이메일": "· Email",
  "서비스 이용약관 | 에코퀘스트코리아 유한회사": "Terms of Service | EcoQuest Korea Co., Ltd.",
  "에코퀘스트코리아 유한회사의 에코퀘스트·뽀송별 서비스 이용약관입니다. 회원가입, 서비스 제공, 이용자의 의무, 포인트와 아이템, 게시물 관리, 책임의 범위를 정합니다.": "Terms of Service for the EcoQuest and Puffstar services of EcoQuest Korea Co., Ltd. They cover sign-up, provision of the Service, user obligations, points and items, management of posts, and the scope of liability.",
  "계정 삭제": "Delete account",
  "계정 및 데이터 삭제 · Account & Data Deletion": "Account & Data Deletion",
  "에코퀘스트코리아 유한회사가 제공하는": "This page explains how to delete the account and data of the ",
  "뽀송별(에코퀘스트)": "Puffstar (EcoQuest)",
  "앱과 웹사이트의 계정과 데이터를 삭제하는 방법을 안내합니다. 아래 방법으로 요청하시면 확인 후 처리하고 결과를 알려 드립니다.": " app and website provided by EcoQuest Korea Co., Ltd. If you request deletion using one of the methods below, we will verify it, process it, and let you know the result.",
  "앱 이름: 뽀송별 (EcoQuest) · Android 패키지 kr.ecoquest.app · 시행일 2026년 12월 10일": "App name: Puffstar (EcoQuest) · Android package kr.ecoquest.app · Effective December 10, 2026",
  "1. 요청 방법": "1. How to request",
  "아래 두 가지 방법 중 하나로 요청할 수 있습니다.": "You can request using either of the two methods below.",
  "이메일로 요청하기(가장 빠릅니다)": "Request by email (fastest)",
  "받는 사람": "To",
  "· 제목 “계정 삭제 요청”": "· Subject: “Account deletion request”",
  "본문에": "In the body, please include ",
  "로그인에 사용한 계정(Google 이메일 또는 카카오)": "the account you sign in with (Google email or Kakao)",
  "과": " and ",
  "닉네임": "your nickname",
  "을 적어 주세요. 아래 버튼을 누르면 양식이 채워진 메일이 열립니다.": ". Pressing the button below opens an email with the form filled in.",
  "메일로 삭제 요청하기": "Request deletion by email",
  "앱에서 로그인한 상태로 메일 앱을 열어 요청하기": "While signed in to the app, open your mail app and send the request",
  "같은 계정으로 메일을 보내 주시면 본인 확인이 더 빠릅니다. 앱의": "Sending from the same account makes verification faster. You can also reach us at the company contact on the app’s ",
  "마이 > 법적 고지": "My > Legal notices",
  "화면에 있는 회사 연락처로도 문의할 수 있습니다.": " screen.",
  "요청 시 본인 확인을 위해 계정 이메일 확인을 한 번 요청드릴 수 있습니다. 그 밖의 개인정보는 요구하지 않습니다.": "To verify your identity, we may ask once for confirmation of the account email. We do not ask for any other personal information.",
  "2. 처리 기간": "2. Processing time",
  "요청을 받은 날로부터": "We complete processing within ",
  "영업일 기준 3일 이내": "3 business days",
  "에 처리를 완료하고, 결과를 요청에 사용한 이메일로 회신합니다.": " of receiving the request and reply with the result to the email used for the request.",
  "본인 확인이 어렵거나 추가 확인이 필요한 경우에는 그 사유와 함께": "If verification is difficult or further confirmation is needed, we will tell you the reason and respond again within ",
  "최대 7일 이내": "up to 7 days",
  "에 다시 안내드립니다.": ".",
  "삭제 처리가 완료되면 계정으로 다시 로그인할 수 없습니다.": "Once deletion is complete, you can no longer sign in with the account.",
  "3. 삭제되는 데이터": "3. Data that is deleted",
  "삭제되는 내용": "What is deleted",
  "로그인 계정 식별자, 이메일 주소, 이름, 프로필 사진, 카카오 계정 연결 정보": "Login account identifier, email address, name, profile photo, Kakao account link information",
  "활동 기록": "Activity records",
  "미션 인증 사진과 인증 기록, 미션별 CO₂ 감축량, 포인트·뱃지·보유 아이템, 쉼터 꾸미기 설정": "Mission verification photos and verification records, CO₂ reduction per mission, points, badges, items owned, resting-corner decoration settings",
  "공개 게시물(사진·한 줄평), 댓글, 신고 기록": "Public posts (photo and one-line review), comments, report records",
  "여행자 만남": "Traveler meetups",
  "공개 닉네임·한 줄 소개·머무는 별·게임 속 좌표·최근 접속 시각, 주고받은 짧은 인사": "Public nickname, one-line intro, star currently on, in-game coordinates, last connection time, short greetings exchanged",
  "챌린지": "Challenges",
  "출퇴근 챌린지 기록(입력한 주소, 이동수단, 거리·배출량), 출근 체크인 시 확인된 위치정보(위도·경도)": "Commute challenge records (entered addresses, mode of transport, distance and emissions), location information (latitude and longitude) confirmed at work check-in",
  "소속": "Affiliation",
  "소속 기업 연결 정보, 기업 관리자 권한": "Affiliated company link information, company administrator permissions",
  "도서 주문 내역(주문한 도서명, 사용 포인트, 주문 상태)": "Book order history (book title ordered, points used, order status)",
  "삭제는 되돌릴 수 없습니다. 공개로 올린 게시물은 다른 이용자의 화면에서도 사라지며, 삭제된 기록과 포인트는 복구되지 않습니다.": "Deletion cannot be undone. Posts you made public also disappear from other users’ screens, and deleted records and points cannot be restored.",
  "6. 문의": "6. Contact",
  "4. 보관되는 데이터": "4. Data that is retained",
  "관계 법령에 따라 보존이 필요한 정보가 있는 경우에는 해당 법령이 정한 기간 동안 보관한 뒤 파기합니다. 현재 서비스에는 이용자가 대금을 지급하는 결제 기능이 없어 법령상 보존 대상 정보가 없습니다.": "Where information must be preserved under applicable law, it is kept for the period set by that law and then destroyed. The Service currently has no payment feature through which users pay money, so no information is subject to legal retention.",
  "이용자를 알아볼 수 없도록 비식별 처리된 통계(예: 서비스 전체의 미션 수행 건수, 지역별 참여 비율)는 개인정보가 아니므로 삭제 요청의 대상이 아니며 계속 활용될 수 있습니다.": "Statistics de-identified so that users cannot be identified (for example, total mission completions across the Service or participation rates by region) are not personal information and are therefore not subject to deletion requests; they may continue to be used.",
  "접속 기록 등 자동 수집 정보는 보유 기간(최대 3개월)이 지나면 파기됩니다.": "Automatically collected information such as access logs is destroyed after the retention period (up to 3 months).",
  "5. 일부 데이터만 삭제하고 싶은 경우": "5. If you want to delete only some data",
  "게시물·댓글은 서비스 화면에서 직접 삭제할 수 있습니다.": "Posts and comments can be deleted directly on the Service screen.",
  "프로필 항목(닉네임·지역 등)은 앱의 프로필 화면에서 직접 수정할 수 있습니다.": "Profile items (nickname, region, etc.) can be edited directly on the app’s profile screen.",
  "계정은 유지하면서 특정 기록만 삭제하기를 원하는 경우에도 위 이메일로 요청할 수 있으며, 처리 가능 범위를 안내해 드립니다.": "If you want to keep your account but delete only certain records, you may also request it at the email above and we will tell you what can be done.",
  "개인정보 처리에 관한 자세한 내용은": "For details on personal information processing, see the ",
  ", 서비스 이용 조건은": "; for the terms of Service use, see the ",
  "에서 확인할 수 있습니다.": ".",
  "계정 및 데이터 삭제 요청 | 뽀송별 (에코퀘스트)": "Account & Data Deletion Request | Puffstar (EcoQuest)",
  "뽀송별(에코퀘스트) 계정과 데이터를 삭제하는 방법 안내입니다. 요청 창구, 처리 기간, 삭제되는 데이터와 보관되는 데이터를 정리했습니다.": "How to delete your Puffstar (EcoQuest) account and data. It covers where to request, processing time, what is deleted, and what is retained.",
  "한국": "Korea",
  "에코퀘스트코리아 유한회사(Eco Quest Korea LC.)는 서울에 있는 한국 인재 파트너입니다. 해외 기업에 한국 인재를 소싱·사전 검증해 소개합니다.": "EcoQuest Korea Co., Ltd. (Eco Quest Korea LC.) is a Korean talent partner based in Seoul. We source, pre-screen, and introduce Korean talent to companies overseas.",
  "대표 오현지 · 사업자등록번호 773-87-03988 · 서울특별시 강남구 영동대로 602, 미켈란 107 6층": "CEO Hyunji Oh · Business Registration No. 773-87-03988 · 서울특별시 강남구 영동대로 602, 미켈란 107 6층",
  "회사 소개 (Korean)": "About EcoQuest Korea",
  "뽀송별 (EcoQuest 3D game)": "Puffstar (EcoQuest 3D game)",
  "개인정보처리방침 Privacy Policy": "Privacy Policy",
  "이용약관 Terms": "Terms of Service",
  "계정 및 데이터 삭제 Delete account": "Delete account",
  "에코퀘스트코리아 (EcoQuest Korea) — Korean Talent Partner": "EcoQuest Korea — Korean Talent Partner",
  "에코퀘스트코리아(EcoQuest Korea)가 해외 기업에 한국 인재를 소싱·검증해 소개합니다. AI 데이터, 컨택센터, 전문가 네트워크, 미디어, 게임, 이커머스, 엔지니어링. 서울 소재, 첫 후보 리스트 무료.": "EcoQuest Korea sources and pre-screens Korean talent for companies worldwide. AI data, contact centers, expert networks, media, games, e-commerce, engineering. Based in Seoul; first shortlist free.",
  "에코퀘스트코리아(EcoQuest Korea)가 해외 기업에 한국 인재를 소싱·사전 검증해 소개합니다. Pre-screened Korean talent for your team — bilingual coordination, first shortlist free.": "EcoQuest Korea sources and pre-screens Korean talent for companies worldwide. Pre-screened Korean talent for your team — bilingual coordination, first shortlist free.",
  "자세히 보기": "Learn more",
  "배출권거래제 외부사업": "Emissions trading external projects",
  "사업장 밖에서 이루어지는 감축 활동을 온실가스 배출권거래제 외부사업으로 사업화합니다. 방법론 선정과 사업계획서 작성부터 모니터링, 제3자 검증 대응, 감축실적(KOC) 발행 신청까지 함께합니다.": "We turn reduction activities outside your sites into external projects under the greenhouse gas emissions trading scheme. From methodology selection and the project plan through monitoring, third-party verification support, and the KOC issuance application, we work alongside you.",
  "태양광 발전사업": "Solar power business",
  "온실가스 배출권거래제 외부사업": "Greenhouse gas emissions trading external projects",
  "설비를 바꾸고 에너지를 아낀 성과를 배출권으로 연결합니다. 사업장 밖에서 이루어지는 감축 활동을 외부사업으로 기획하고, 방법론 선정부터 사업계획서 작성, 모니터링, 제3자 검증 대응, 감축실적(KOC) 발행 신청까지 함께합니다.": "We connect the results of replacing equipment and saving energy to emissions credits. We plan reduction activities outside your sites as external projects and work with you from methodology selection and the project plan through monitoring, third-party verification support, and the KOC issuance application.",
  "이런 기업에 필요합니다": "This is for companies like these",
  "감축설비를 도입했거나 도입할 예정인 기업": "Companies that have installed, or plan to install, reduction equipment",
  "전기 건설기계, 고효율 조명처럼 설비를 바꾸는 과정에서 줄어든 배출량을 외부사업으로 연결할 수 있습니다.": "Emissions reduced while switching equipment — such as electric construction machinery or high-efficiency lighting — can be turned into an external project.",
  "외부사업을 처음 추진하는 사업자": "Businesses pursuing an external project for the first time",
  "방법론 선정부터 등록, 모니터링, 검증, 발행까지의 절차를 처음부터 함께 정리합니다.": "We walk through the steps together from the start: methodology selection, registration, monitoring, verification, and issuance.",
  "건설·건축 현장의 시공사와 건물주": "Contractors and building owners at construction and building sites",
  "현장의 전력 건설기계 전환, 건물의 고효율 조명 교체 같은 감축 활동을 외부사업으로 검토합니다.": "We review reduction activities such as switching site construction machinery to electric power or replacing building lighting with high-efficiency fixtures as external projects.",
  "할당·목표관리로 배출권이 필요한 기업": "Companies that need credits for allocation or target management",
  "자체 감축만으로 목표를 채우기 어려울 때 외부사업 감축실적으로 보완할 수 있습니다.": "When your own reductions are not enough to meet targets, external project credits can help fill the gap.",
  "사업장 밖에서 이루어지고 있는 감축 활동을 찾아 외부사업으로 사업화할 수 있는지 검토합니다.": "We look for reduction activities outside your sites and review whether they can become an external project.",
  "방법론 선정과 사업 경계 검토": "Methodology selection and project boundary review",
  "감축 활동에 맞는 방법론을 고르고, 사업의 경계와 기준 배출량을 정합니다.": "We choose the methodology that fits the reduction activity and define the project boundary and baseline emissions.",
  "사업계획서·모니터링 계획 작성": "Project plan and monitoring plan",
  "외부사업 사업계획서와 모니터링 계획을 작성합니다.": "We write the external project plan and the monitoring plan.",
  "모니터링": "Monitoring",
  "계측기 연속 기록 등 방법론이 요구하는 모니터링 자료가 빠짐없이 쌓이도록 챙깁니다.": "We make sure the monitoring data the methodology requires — continuous meter records and more — is collected without gaps.",
  "제3자 검증 대응": "Third-party verification support",
  "제3자 검증기관의 확인에 필요한 자료를 준비하고 대응합니다.": "We prepare the materials a third-party verifier needs and respond on your behalf.",
  "감축실적(KOC) 발행 신청·판매 연결": "KOC issuance application and sales connection",
  "감축실적(KOC) 발행 신청을 준비하고, 판매가 필요하면 거래와 연결합니다.": "We prepare the KOC issuance application and, if you want to sell, connect you with trading.",
  "감축실적 판매 수익은 고객사에 돌아가고, 당사는 성과가 난 뒤에만 대행 수수료를 받습니다.": "Proceeds from the sale of reduction credits go to the client company; we charge an agency fee only after results are achieved.",
  "주요 결과물": "Key deliverables",
  "적용 방법론과 사업 경계 검토 결과": "Review of the applicable methodology and project boundary",
  "외부사업 사업계획서와 모니터링 계획": "External project plan and monitoring plan",
  "모니터링 기록과 제3자 검증 대응 자료": "Monitoring records and third-party verification materials",
  "감축실적(KOC) 발행 신청서": "KOC issuance application",
  "진행 순서": "How it works",
  "방법론 선정": "Select a methodology",
  "감축 활동에 맞는 방법론과 사업 경계를 정합니다.": "We choose the methodology and project boundary that fit the reduction activity.",
  "사업계획서 작성": "Write the project plan",
  "사업 내용과 감축량 산정 방법을 정리한 사업계획서를 씁니다.": "We write a project plan covering the activity and how the reduction is calculated.",
  "타당성 평가": "Validity assessment",
  "외부사업 타당성 평가를 거칩니다.": "The external project goes through a validity assessment.",
  "승인·등록": "Approval and registration",
  "외부사업으로 승인·등록합니다.": "The project is approved and registered as an external project.",
  "계측기 연속 기록으로 모니터링 자료를 쌓습니다.": "We build the monitoring data through continuous meter records.",
  "제3자 검증": "Third-party verification",
  "제3자 검증기관의 확인을 받습니다.": "A third-party verification body reviews the project.",
  "KOC 발행·판매": "KOC issuance and sale",
  "감축실적(KOC)을 발행하고 판매를 연결합니다.": "Reduction credits (KOC) are issued and connected to a sale.",
  "미리 준비하면 좋은 자료": "Useful materials to prepare",
  "설비 도입 시점과 사양 (제원표·사양서)": "When the equipment was installed and its specifications (data sheets, spec sheets)",
  "에너지 사용량과 운전 기록 (전력 고지서, 가동시간)": "Energy use and operating records (electricity bills, operating hours)",
  "기존 사업 등록·신청 자료 (있으면)": "Existing project registration or application documents (if any)",
  "설비를 도입하면 모두 배출권이 되나요?": "Does installing equipment automatically turn into emissions credits?",
  "자동으로 발행되지는 않습니다. 적용 방법론, 사업 경계, 추가성, 데이터 확보 가능성을 먼저 확인해야 합니다.": "They are not issued automatically. We first check the applicable methodology, the project boundary, additionality, and whether the data can be collected.",
  "어떤 감축 활동을 먼저 검토하나요?": "Which reduction activities do you review first?",
  "첫 후보로 전력 건설기계 전환(굴착기·지게차·덤프트럭, 방법론 06A-002)과 건물 고효율 조명 교체(지하주차장·사무실·상가, 방법론 03A-005)를 두고 있습니다.": "Our first candidates are switching construction machinery to electric power (excavators, forklifts, dump trucks; methodology 06A-002) and replacing building lighting with high-efficiency fixtures (underground parking lots, offices, shops; methodology 03A-005).",
  "그 밖에 고효율 설비(펌프·변압기·냉난방), 에너지효율관리시스템(BEMS), 신축 건물 등도 방법론을 함께 검토합니다.": "We also review methodologies for high-efficiency equipment (pumps, transformers, heating and cooling), energy efficiency management systems (BEMS), new buildings, and more.",
  "지금 바로 사업을 진행할 수 있나요?": "Can a project start right away?",
  "상담과 비용은 어떻게 되나요?": "How does consultation and cost work?",
  "최초 상담은 메일로 받습니다. 감축실적 판매 수익은 고객사에 돌아가고, 당사는 성과가 난 뒤에만 대행 수수료를 받습니다. 업무 범위와 일정은 사업장과 보유 자료를 확인한 뒤 안내해 드립니다.": "We take first consultations by email. Proceeds from the sale of reduction credits go to the client company, and we charge an agency fee only after results are achieved. Scope and schedule are quoted after reviewing your sites and materials.",
  "배출권 외부사업, 함께 검토해 보세요": "Let's review your external emissions project together",
  "사업장과 감축 활동, 보유 자료를 메일로 보내 주시면 외부사업으로 추진할 수 있는지 검토해 안내해 드립니다.": "Email us your sites, reduction activities, and available materials, and we will review whether they can proceed as an external project and let you know.",
  "메일로 문의하기": "Email us",
  "이런 기업·기관에 필요합니다": "This is for companies and organizations like these",
  "태양광 발전사업을 검토하는 기업·기관": "Companies and organizations considering a solar power project",
  "사업장 지붕·주차장·유휴부지에 태양광 설비를 두고 전기를 생산하려 할 때 도움이 됩니다.": "Useful when you want to generate electricity by installing solar panels on your roof, parking lot, or unused land.",
  "전력을 직접 쓰거나 계통에 보내려는 사업자": "Businesses that want to use the power themselves or send it to the grid",
  "태양광으로 생산한 전력을 자가 소비하거나 계통연계로 판매하려 할 때 함께 검토합니다.": "We review it together when you want to consume solar power on site or sell it through grid connection.",
  "감축실적을 함께 찾는 기업": "Companies looking for reduction credits",
  "태양광 설비·부지·발전사업 자체가 외부사업(방법론 01B-011)으로 감축실적(KOC)을 만들 수 있습니다.": "A solar installation, site, or generation project itself can create reduction credits (KOC) as an external project (methodology 01B-011).",
  "사업 추진": "Project development",
  "설비와 시공": "Equipment and construction",
  "태양광 설비와 시공사를 정하고, 설비가 제대로 설치되고 운영되도록 관리합니다.": "We select the solar equipment and contractor, and manage installation and operation.",
  "발전과 공급": "Generation and supply",
  "햇빛으로 전기를 생산해 한국전력 계통에 연결하고, 인근 건물과 지역에 전기가 공급되도록 합니다.": "We generate electricity from sunlight, connect it to the KEPCO grid, and supply power to nearby buildings and the local area.",
  "외부사업 연계": "Link to external projects",
  "태양광 발전으로 생산한 전력은 배출권거래제 외부사업(방법론 01B-011)으로 감축실적(KOC)을 인정받을 수 있습니다. 다른 설비·현장의 감축 활동과 함께 검토합니다.": "Electricity generated by solar power can earn reduction credits (KOC) as an external project under the emissions trading scheme (methodology 01B-011). We also review it alongside reduction activities at other equipment and sites.",
  "태양광 설비로도 감축실적을 받을 수 있나요?": "Can solar equipment also earn reduction credits?",
  "태양광 설비로 생산한 전력을 계통에 연결하거나 자가 소비하는 사업은 배출권거래제 외부사업 방법론 01B-011로 감축실적(KOC)을 인정받을 수 있습니다. 설비 용량과 계통연계 여부, 데이터 확보 가능성을 먼저 확인해야 합니다.": "A project that connects solar electricity to the grid or consumes it on site can earn reduction credits (KOC) under emissions trading external project methodology 01B-011. We first check capacity, grid connection, and whether data can be collected.",
  "우리 회사 부지에도 태양광을 검토할 수 있나요?": "Can we review solar power for our own site?",
  "네. 사업장 지붕·주차장·유휴부지를 태양광으로 검토하시는 기업·기관과 상담합니다. 부지 현황과 전기 사용량을 알려 주시면 방법론 01B-011 적용 가능성과 절차를 함께 검토합니다.": "Yes. We advise companies and organizations considering solar on their roof, parking lot, or unused land. Tell us about your site and electricity use, and we will review applicability under methodology 01B-011 and the steps involved.",
  "태양광 사업은 어떻게 문의하나요?": "How do I ask about the solar business?",
  "info@eco-quest.kr로 메일을 주시면 됩니다. 아래 버튼에서 문의 메일을 바로 보내실 수도 있습니다.": "Email info@eco-quest.kr. You can also send us a message directly with the button below.",
  "태양광 발전사업에 관한 문의는 메일로 받습니다. 사업장 부지나 함께 검토할 태양광 설비가 있다면 알려 주세요.": "We take questions about the solar power business by email. Let us know if you have a site or solar equipment you would like to review with us.",
  "배출권 외부사업": "External emissions projects",
  "App Store에서 받기": "Download on the App Store",
  "▶ Google Play에서 받기": "▶ Get it on Google Play",
  "아이폰은 App Store, 안드로이드는 Google Play에서 무료로 받으실 수 있어요. 설치 없이 웹에서도 바로 할 수 있습니다.": "Free on the App Store for iPhone and Google Play for Android. You can also play right in your browser with no install.",
  "뽀송별, iOS 앱스토어·안드로이드 구글 플레이 출시": "Puffstar released on the App Store and Google Play",
  "무료 · 아이폰 iOS 16.0 이상, 안드로이드 7.0 이상.": "Free · iPhone iOS 16.0 or later, Android 7.0 or later.",
  "기사 읽기": "Read article",
  "지구·사람 살리는 ‘서울 예비사회적기업’…뉴올코퍼레이션 등 19개 지정": "19 'Seoul preliminary social enterprises' that help people and the planet, including New All Corporation",
  "사이트 보기": "Visit site",
  "지금은 고용24에 채용 공고가 올라와 있습니다. 함께 만들 사람은 늘 찾고 있고, 새 자리가 열리면 이 페이지에 먼저 올립니다.": "Job postings are currently up on Work24. We are always looking for people to build with us, and new openings go up on this page first.",
  "지원하실 수 있는 곳": "Where to apply",
  "진행 중": "Open",
  "연구소 업무 전담 · 업무 지원": "Research institute operations · administrative support",
  "서울 강남 · 신입 · 연봉 3,000만~3,900만 원 · 채용 시까지": "Gangnam, Seoul · Entry level · KRW 30–39 million per year · Until filled",
  "고용24에서 보기 →": "View on Work24 →",
  "기업정보": "Company profile",
  "사람인에서 회사 살펴보기": "See our company on Saramin",
  "채용 공고와 기업 정보를 사람인에서도 확인하실 수 있습니다.": "You can also find our job postings and company information on Saramin.",
  "사람인에서 보기 →": "View on Saramin →",
  "구직자 안내": "For job seekers",
  "국민취업지원제도": "National Employment Support Program",
  "구직활동과 함께 취업지원 서비스와 생계비 지원을 받을 수 있는 제도입니다.": "A government program that supports job seekers with employment services and living-cost assistance.",
  "제도 알아보기 →": "Learn about the program →",
  "공고는 상황에 따라 조기 마감될 수 있습니다.": "Postings may close early depending on circumstances.",
  "뽀송별은 iOS 앱스토어와 안드로이드 구글 플레이에서 모두 받으실 수 있습니다. 설치 없이 웹에서도 바로 할 수 있습니다.": "Puffstar is available on both the App Store for iOS and Google Play for Android. You can also play right in your browser with no install.",
  "회사소개": "About us",
  "사업분야": "Business areas",
  "공지사항": "News",
  "문의하기": "Contact us",
  "에코퀘스트코리아 | 뽀송별, 배출권 외부사업, 태양광 발전사업": "EcoQuest Korea | Puffstar, Emissions Trading Projects, and Solar Power",
  "에코퀘스트코리아 유한회사는 뽀송별을 만들고, 배출권 외부사업을 하고, 태양광 발전사업을 합니다. 일상의 작은 환경 실천이 기록되고 데이터로 남는 방식을 만듭니다.": "EcoQuest Korea Co., Ltd. makes Puffstar, runs emissions trading external projects, and operates a solar power business. We build ways for small everyday environmental actions to be recorded and kept as data.",
  "에코퀘스트코리아는 뽀송별을 만들고, 배출권 외부사업을 하고, 태양광 발전사업을 합니다. 일상의 작은 환경 실천이 기록되고 데이터로 남는 방식을 만듭니다.": "EcoQuest Korea makes Puffstar, runs emissions trading external projects, and operates a solar power business. We build ways for small everyday environmental actions to be recorded and kept as data.",
  "사업분야 보기": "Explore our business",
  "세 가지 사업을 합니다": "Three lines of business",
  "뽀송별을 만들고, 배출권 외부사업을 하고, 태양광 발전사업을 합니다.": "We make Puffstar, run emissions trading external projects, and operate a solar power business.",
  "텀블러·줍깅·대중교통 같은 환경 미션을 사진으로 인증하면 AI가 신뢰도를 판단해 검증하고, 별을 여행하며 미션을 하나씩 해 보는 3D 환경 미션 게임으로 이어 갑니다. 게임에서의 실천은 그대로 기록으로 남습니다.": "When you verify an environmental mission such as using a tumbler, plogging, or taking public transit with a photo, AI rates the confidence and verifies it, and the action carries into a 3D environmental mission game where you travel the stars and take on missions one by one. Your actions in the game stay on the record.",
  "태양광 설비로 햇빛에서 전기를 생산하고, 생산한 전기를 한국전력 계통에 연결해 인근 건물과 지역에 공급하는 사업입니다.": "We generate electricity from sunlight with solar installations, connect it to the KEPCO grid, and supply it to nearby buildings and the local area.",
  "소식": "News",
  "최근 소식": "Latest news",
  "공지사항과 보도 소식 더 보기": "See more notices and press",
  "오시는 길과 문의 안내 보기": "Directions and contact",
  "에코퀘스트코리아 유한회사는 뽀송별을 만들고, 배출권 외부사업을 하고, 태양광 발전사업을 합니다. 대표 인사말, 가치, 연혁, 브랜드를 소개합니다.": "EcoQuest Korea Co., Ltd. makes Puffstar, runs emissions trading external projects, and operates a solar power business. This page covers our CEO's message, values, history, and brand.",
  "에코퀘스트코리아는 뽀송별을 만들고, 배출권 외부사업을 하고, 태양광 발전사업을 합니다. 일상의 작은 환경 실천이 기록되고, 확인되고, 데이터로 남는 방식을 만듭니다.": "EcoQuest Korea makes Puffstar, runs emissions trading external projects, and operates a solar power business. We build ways for small everyday environmental actions to be recorded, verified, and kept as data.",
  "사업분야 자세히 보기": "Learn more about our business",
  "우리는 이런 회사입니다": "This is who we are",
  "더 알아보기": "Learn more",
  "사업과 프로그램": "Business and programs",
  "사업분야와 기업·학교 프로그램, 내려받을 수 있는 소개서를 탭별 페이지에 정리했습니다.": "Our business areas, programs for companies and schools, and downloadable brochure are organized into separate tab pages.",
  "프로그램 보기": "See programs",
  "자료실 가기": "Go to resources",
  "사업분야 | 뽀송별·배출권 외부사업·태양광 발전사업 | 에코퀘스트코리아": "Business areas | Puffstar, Emissions Trading Projects, and Solar Power | EcoQuest Korea",
  "에코퀘스트코리아는 뽀송별을 만들고, 배출권 외부사업을 하고, 태양광 발전사업을 합니다. 환경행동 플랫폼 뽀송별, 온실가스 배출권거래제 외부사업, 태양광 발전사업을 소개합니다.": "EcoQuest Korea makes Puffstar, runs emissions trading external projects, and operates a solar power business. This page introduces the environmental action platform Puffstar, greenhouse gas emissions trading external projects, and our solar power business.",
  "뽀송별, 배출권 외부사업, 태양광 발전사업": "Puffstar, Emissions Trading External Projects, and Solar Power",
  "에코퀘스트코리아는 뽀송별을 만들고, 배출권 외부사업을 하고, 태양광 발전사업을 합니다. 일상의 작은 환경 실천을 기록하고, 기업의 감축 활동을 배출권으로 연결하고, 햇빛으로 전기를 생산합니다.": "EcoQuest Korea makes Puffstar, runs emissions trading external projects, and operates a solar power business. We record small everyday environmental actions, connect companies' reduction activities to emissions credits, and generate electricity from sunlight.",
  "환경행동 플랫폼 · 3D 환경 미션 게임": "Environmental action platform · 3D environmental mission game",
  "서두르지 않아도 괜찮아, 별을 만나러 천천히 떠나볼까요?": "No need to hurry — shall we drift off slowly to meet the stars?",
  "텀블러·줍깅·대중교통 같은 환경 미션을 사진으로 인증하면 AI 비전 모델이 신뢰도를 판단해 검증하고, 그 실천을 별을 여행하며 하나씩 해 보는 3D 환경 미션 게임으로 이어 갑니다.": "When you verify an environmental mission such as using a tumbler, plogging, or taking public transit with a photo, an AI vision model rates the confidence and verifies it, and the action carries into a 3D environmental mission game where you travel the stars and take on missions one by one.",
  "7개의 별과 40개의 미션이 있고, 미션을 하지 않아도 언제든 쉬어 갈 수 있게 만들었습니다. 게임에서의 실천은 그대로 기록으로 남습니다.": "There are 7 stars and 40 missions, and you can rest at any time without doing a mission. Your actions in the game stay on the record.",
  "뽀송별에서 하는 일": "What Puffstar does",
  "사진 한 장으로 남기고, 게임으로 이어 갑니다": "Recorded in one photo, carried into play",
  "사진 인증": "Photo verification",
  "환경 미션 인증": "Environmental mission verification",
  "텀블러·줍깅·대중교통처럼 일상에서 하는 환경 실천을 사진으로 남깁니다.": "Everyday environmental actions such as using a tumbler, plogging, or taking public transit are captured in a photo.",
  "AI 검증": "AI verification",
  "신뢰도 판단": "Confidence rating",
  "AI 비전 모델이 사진을 보고 신뢰도를 판단해 검증하고, 판단이 어려우면 그 사실을 그대로 알려 줍니다.": "An AI vision model looks at the photo, rates its confidence, and verifies it; when a judgment is hard, it says so plainly.",
  "탄소 감축": "Carbon reduction",
  "기록과 리포트": "Records and reports",
  "쌓인 기록은 탄소 감축량으로 환산됩니다. 개인에게는 하루의 기록이, 기업과 단체에는 정기 리포트가 됩니다.": "Accumulated records are converted into carbon reduction. For individuals they are a daily record; for companies and organizations, regular reports.",
  "기업·학교 프로그램 보기": "See corporate and school programs",
  "사업장과 감축 활동을 알려 주시면 외부사업으로 추진할 수 있는지 함께 검토합니다.": "Tell us about your sites and reduction activities, and we will review together whether they can proceed as an external project.",
  "사업장과 감축 활동, 보유 자료를 알려 주시면 외부사업으로 추진할 수 있는지 함께 검토하고 필요한 절차를 안내해 드립니다.": "Tell us about your sites, reduction activities, and materials you hold, and we will review together whether the project can proceed and explain the steps needed.",
  "에코퀘스트코리아는 태양광 발전사업을 합니다. 태양광 설비로 햇빛에서 전기를 생산하고, 생산한 전기를 한국전력 계통에 연결해 인근 건물과 지역에 공급합니다.": "EcoQuest Korea operates a solar power business. We generate electricity from sunlight with solar installations and connect it to the KEPCO grid to supply nearby buildings and the local area.",
  "태양광을 함께 추진할 분": "Those who want to pursue solar power together",
  "부지 소유자, 지역 기업, 시공사와 함께 사업을 이어 갑니다.": "We move forward with land owners, local companies, and contractors.",
  "태양광 발전사업을 직접 추진합니다. 부지와 사업성을 검토하고, 발전사업허가와 계통연계, 농지전용·개발행위 허가 등 인허가 절차를 진행합니다.": "We develop the solar power business ourselves. We review the site and feasibility and carry out the permits, including the power generation business permit, grid connection, farmland conversion, and development permits.",
  "태양광 발전사업, 함께 이야기해요": "Let's talk about solar power",
  "프로그램 | 기업·학교 환경 프로그램 | 에코퀘스트코리아": "Programs | Environmental Programs for Companies and Schools | EcoQuest Korea",
  "에코퀘스트코리아가 기업과 학교, 기관에 제공하는 환경 프로그램입니다. 기업 환경 행동 캠페인, 학교·기관용 뽀송별 운영, 교실 환경 보드게임을 안내합니다.": "Environmental programs from EcoQuest Korea for companies, schools, and organizations. This page covers corporate environmental action campaigns, Puffstar for schools and organizations, and a classroom environmental board game.",
  "프로그램 안내서 내려받기": "Download the program guide",
  "자료실 | 에코퀘스트코리아 소개서·프로그램 안내": "Resources | EcoQuest Korea Brochure and Program Guide",
  "에코퀘스트코리아의 회사 소개와 프로그램을 정리한 안내서를 내려받는 자료실입니다. 제안서나 심사 자료에 붙여 쓰셔도 됩니다.": "Resources for downloading our brochure covering the company and its programs. You may attach it to proposals or review materials.",
  "공지사항 | 보도·소식 | 에코퀘스트코리아": "Notices | Press and News | EcoQuest Korea",
  "에코퀘스트코리아의 보도 소식과 공지입니다. 강남구 사회적경제마켓, 서울형 예비사회적기업 지정, 서울 기후테크 컨퍼런스 소식과 뽀송별 출시 소식을 전합니다.": "Notices and press coverage of EcoQuest Korea: the Gangnam Social Economy Market, the Seoul preliminary social enterprise designation, the Seoul Climate Tech Conference, and the Puffstar release.",
  "공지사항과 보도·소식": "Notices and press",
  "밖에서 전해진 소식과 회사 공지를 모아 두었습니다.": "Press coverage and company notices, gathered in one place.",
  "채용 | 함께할 사람을 찾습니다 | 에코퀘스트코리아": "Careers | We Are Looking for People to Build With Us | EcoQuest Korea",
  "에코퀘스트코리아 채용 안내입니다. 환경행동 플랫폼과 3D 환경 미션 게임 뽀송별을 함께 만들 사람을 찾습니다. 고용24 채용 공고와 지원 방법을 안내합니다.": "Careers at EcoQuest Korea. We are looking for people to build the environmental action platform and the 3D environmental mission game Puffstar with us. Find our Work24 job posting and how to apply.",
  "문의하기 | 오시는 길·사업자 정보 | 에코퀘스트코리아": "Contact | Directions and Company Information | EcoQuest Korea",
  "에코퀘스트코리아에 문의하는 방법을 안내합니다. 이메일 info@eco-quest.kr, 대표전화, 사무실 주소와 사업자 정보를 확인하실 수 있습니다.": "How to contact EcoQuest Korea: email info@eco-quest.kr, our main phone number, office address, and company information.",
  "회사 정보": "Company information",  /* 2026-12-31 펫멍 Go! (반려생활 서비스) */
  "에코퀘스트코리아 | 뽀송별, 펫멍 Go!, 배출권 외부사업, 태양광 발전사업": "EcoQuest Korea | Puffstar, Petmeong Go!, Emissions Trading Projects, and Solar Power",
  "에코퀘스트코리아 | 뽀송별, 펫멍 Go!, 탄소감축 전자영수증, 배출권 외부사업, 태양광 발전사업": "EcoQuest Korea | Puffstar, Petmeong Go!, Carbon-reduction E-receipts, Emissions Trading Projects, and Solar Power",
  "에코퀘스트코리아 유한회사는 뽀송별을 만들고, 매장의 탄소감축 전자영수증을 준비하고, 배출권 외부사업과 태양광 발전사업을 합니다. 일상의 작은 환경 실천이 기록되고 데이터로 남는 방식을 만듭니다. 반려견과 함께 갈 장소를 살펴보는 펫멍 Go!도 준비하고 있습니다.": "EcoQuest Korea Co., Ltd. makes Puffstar, prepares carbon-reduction e-receipts for stores, and runs emissions trading external projects and a solar power business. We build ways for small everyday environmental actions to be recorded and kept as data. We are also preparing Petmeong Go!, a service for looking up places to go with your dog.",
  "뽀송별, 펫멍 Go!, 탄소감축 전자영수증, 배출권 외부사업, 태양광 발전을 합니다.": "We make Puffstar and Petmeong Go!, prepare carbon-reduction e-receipts for stores, and run emissions trading external projects and solar power.",
  "뽀송별은 아이폰 App Store, 안드로이드 Google Play, 웹 모두 무료입니다. 펫멍 Go!는 안드로이드 Google Play에 올라와 있습니다. 앱 받는 곳은 위 버튼과 아래 카드에 있습니다.": "Puffstar is free on the iPhone App Store, Google Play for Android, and the web. Petmeong Go! is available on Google Play for Android. Download links are in the buttons above and the cards below.",
  "다섯 가지 사업을 합니다": "Five lines of business",
  "반려생활 서비스": "Pet life service",
  "서비스 개방 준비 중": "Service preparing to open",
  "펫멍 Go!": "Petmeong Go!",
  "반려견과 함께 갈 카페·음식점·산책 장소를 살펴보고, 동반 조건과 정보 출처를 확인하는 서비스입니다.": "A service for browsing cafés, restaurants, and walking spots to visit with your dog, and for checking each place's dog policy and where the information comes from.",
  "서비스 살펴보기": "Explore the service",
  "펫멍 Go!, 안드로이드 구글 플레이 등록": "Petmeong Go! listed on Google Play for Android",
  "사업분야 | 뽀송별·펫멍 Go!·탄소감축 전자영수증·배출권 외부사업·태양광 발전사업 | 에코퀘스트코리아": "Business areas | Puffstar, Petmeong Go!, Carbon-reduction E-receipts, Emissions Trading Projects, and Solar Power | EcoQuest Korea",
  "에코퀘스트코리아는 뽀송별을 만들고, 매장의 탄소감축 전자영수증을 준비하고, 배출권 외부사업과 태양광 발전사업을 합니다. 환경행동 플랫폼 뽀송별, 반려생활 서비스 펫멍 Go!, 탄소감축 전자영수증, 온실가스 배출권거래제 외부사업, 태양광 발전사업을 소개합니다.": "EcoQuest Korea makes Puffstar, prepares carbon-reduction e-receipts for stores, and runs emissions trading external projects and a solar power business. This page introduces the environmental action platform Puffstar, the pet life service Petmeong Go!, carbon-reduction e-receipts, greenhouse gas emissions trading external projects, and our solar power business.",
  "뽀송별, 펫멍 Go!, 탄소감축 전자영수증, 배출권 외부사업, 태양광 발전사업": "Puffstar, Petmeong Go!, Carbon-reduction E-receipts, Emissions Trading External Projects, and Solar Power",
  "에코퀘스트코리아는 뽀송별을 만들고, 매장의 탄소감축 전자영수증을 준비하고, 배출권 외부사업과 태양광 발전사업을 합니다. 일상의 작은 환경 실천을 기록하고, 매장의 결제를 탄소 감축으로 잇고, 기업의 감축 활동을 배출권으로 연결합니다. 반려견과 함께 갈 장소를 살펴보는 펫멍 Go! 앱도 Google Play에 올려 서비스를 준비하고 있습니다.": "EcoQuest Korea makes Puffstar, prepares carbon-reduction e-receipts for stores, and runs emissions trading external projects and a solar power business. We record small everyday environmental actions, connect store payments to carbon reduction, and link companies' reduction activities to emissions credits. We have also listed the Petmeong Go! app, a service for looking up places to go with your dog, on Google Play and are preparing to open the service.",
  "어디 갈지 고민하는 시간은 짧게, 함께하는 시간은 길게.": "Less time wondering where to go, more time spent together.",
  "반려견과 함께 갈 카페·음식점·산책 장소를 한곳에서 살펴보는 서비스입니다. 장소별 동반 조건과 정보 출처를 함께 보여 주어, 외출 전에 확인할 내용을 찾기 쉽게 정리합니다.": "A service for browsing cafés, restaurants, and walking spots to visit with your dog in one place. It shows each place's dog policy alongside the source of the information, so what you need to check before heading out is easy to find.",
  "펫멍 Go! 앱 소개 화면": "Petmeong Go! app introduction screen",
  "앱 소개 화면 · 서비스 개방 준비 중": "App introduction screen · Service preparing to open",
  "화면 속 인물·반려견은 AI 생성 일러스트": "The people and dog in the image are AI-generated illustrations",
  "이런 분께 필요합니다": "Who this is for",
  "반려견과 함께 갈 수 있는 장소를 여러 곳에서 따로 찾고 있는 보호자": "Guardians who search several different places for spots they can visit with their dog",
  "체중 제한이나 목줄·이동가방 등 동반 조건을 먼저 확인하고 싶은 보호자": "Guardians who want to check dog policies first, such as weight limits, leash rules, or carrier requirements",
  "익숙한 곳을 벗어나 새로운 카페와 산책 장소를 발견하고 싶은 보호자": "Guardians who want to get out of the usual routine and discover new cafés and walking spots",
  "이렇게 이용합니다": "How to use it",
  "01 발견": "01 Discover",
  "02 확인": "02 Check",
  "03 외출": "03 Head out",
  "함께 갈 곳 찾기": "Find places to go together",
  "동반 조건 살펴보기": "Review dog policies",
  "지도에서 이어 보기": "Continue on the map",
  "펫멍픽에서 카페·음식점·산책 및 활동 장소를 살펴봅니다. 공개 등록된 장소를 안내하며, 지역별 등록 수는 다릅니다.": "Browse cafés, restaurants, and walking and activity spots in Petmeong Pick. We list publicly registered places, and the number of listings varies by region.",
  "장소별로 확인된 반려견 동반 안내와 정보 출처·확인일을 함께 봅니다. 확인되지 않은 항목도 구분해 안내합니다.": "See the confirmed dog policy for each place together with where the information came from and when it was checked. Items that have not been confirmed are marked as such.",
  "장소에 제공된 외부 지도 링크에서 위치와 길찾기를 확인합니다. 방문 전 최신 운영시간과 동반 조건을 확인해 주세요.": "Use the external map link provided for each place to check its location and directions. Please confirm the latest opening hours and dog policy before you visit.",
  "이용 안내": "Usage information",
  "Android 앱이 Google Play에 등록되어 있으며, 서비스 개방을 준비하고 있습니다. 현재는 등록 장소 탐색과 기존 회원의 저장 정보 조회를 먼저 제공합니다. 신규 가입·새 저장·현재 위치 기반 검색은 아직 개방 전이며, 개방 일정은 확정 후 안내합니다.": "The Android app is registered on Google Play, and we are preparing to open the service. For now, browsing registered places and viewing the saved information of existing members are available first. New sign-ups, new saves, and current-location search are not open yet; we will announce the opening schedule once it is set.",
  "Google Play 앱 안내 보기": "See the Google Play listing",
  "반려견 동반 조건과 운영시간은 바뀔 수 있습니다. 미확인 항목은 제한이 없다는 뜻이 아니며, 방문 전 원문이나 매장에 확인해 주세요.": "Dog policies and opening hours can change. An unconfirmed item does not mean there is no restriction; please check the original source or call the venue before you visit.",
  /* 2026-12-31 펫멍 Go! 다운로드 버튼 (헤더 · 히어로) */
  "펫멍 받기": "Get Petmeong",
  "펫멍": "Petmeong",
  "펫멍 Go! 앱 받기": "Get Petmeong Go!",
  /* 2027-01-02 탄소감축·dMRV 섹션 + 조명 교체 배출권 예상금액 계산기 (index.html) */
  "탄소감축 사업개발 · dMRV · 선도매매 매칭 연계": "Carbon reduction project development · dMRV · forward-sale matching",
  "Scope 1·2·3 탄소감축 사업개발과 dMRV": "Scope 1·2·3 carbon reduction project development and dMRV",
  "에코퀘스트코리아는 기업·기관의 감축 활동을 탄소감축 사업으로 기획하고, 활동 자료를 디지털로 기록·검증하는 dMRV(디지털 측정·보고·검증)로 감축실적(KOC) 발행까지 연결합니다. 설비·차량을 바꿔 줄어든 실물 감축(Scope 1·2)과 시민·소상공인의 행동·소비 데이터(Scope 3)를 함께 다룹니다.": "EcoQuest Korea designs corporate and institutional reduction activities as carbon reduction projects and connects them all the way to the issuance of certified emission reductions (KOC) through dMRV—digital measurement, reporting and verification. We cover both physical reductions from equipment and vehicles (Scope 1·2) and behaviour and consumption data from citizens and small businesses (Scope 3).",
  "무엇을 다루나요": "What we cover",
  "설비·차량의 실물 감축": "Physical reductions from equipment and vehicles",
  "고효율 조명 교체, 전력 건설기계 전환, 고효율 설비·창호, 태양광 같은 설비와 차량의 감축 활동을 온실가스 배출권거래제 외부사업으로 기획합니다. 방법론 선정부터 사업계획서 작성, 모니터링, 제3자 검증 대응까지 맡습니다.": "We develop reduction activities from equipment and vehicles—high-efficiency lighting retrofits, switching construction machinery to electric power, high-efficiency equipment and windows, and solar power—as offset projects under the Emission Trading Scheme. We handle everything from methodology selection to the project plan, monitoring and the third-party verification response.",
  "행동·소비 데이터": "Behaviour and consumption data",
  "뽀송별 앱에 쌓이는 환경 실천 기록과 탄소감축 전자영수증을 활동 자료로 정리해 시민과 소상공인의 감축 데이터를 만듭니다. 전자영수증은 매장 결제 한 건을 소상공인의 Scope 3 활동자료 한 건으로 잇는 방식이며, 연동을 준비하고 있습니다.": "We organise the environmental action records accumulated in the Puffstar app and carbon-reducing digital receipts into activity data, building reduction data for citizens and small businesses. A digital receipt links one store payment to one piece of Scope 3 activity data for a small business; the integration is being prepared.",
  "이렇게 진행합니다": "How we work",
  "신청비 0원 · 수익 발생 시만 수수료": "No application fee · fee only when revenue is generated",
  "사업 발굴과 사업계획서 작성, 등록·검증 대행까지 참여자가 먼저 비용을 내지 않습니다. 감축실적이 팔려 수익이 발생할 때만 수수료를 받습니다.": "Participants pay nothing up front for project development, the project plan, or registration and verification support. We charge a fee only when certified reductions are sold and revenue is generated.",
  "미래배출권 선도매매 매칭 연계 (준비 중)": "Forward-sale matching for future credits (in preparation)",
  "사업계획 승인 뒤 예상 감축량을 미리 사고파는 미래배출권 선도매매에 참여할 수 있도록 매칭을 검토하고 있습니다. 아직 체결된 계약이나 제휴는 없습니다.": "We are reviewing matching so that participants can join forward sales of estimated reductions after project approval. No contracts or partnerships have been signed yet.",
  "신청 · 승인 · 인증을 구분해 표기": "Application, approval and certification are labelled separately",
  "외부사업은 신청, 정부 승인, 제3자 검증을 거친 감축실적 인증(발행)이 서로 다른 단계입니다. 승인된 물량을 발행 실적처럼 세지 않습니다.": "For an offset project, application, government approval and certification (issuance) of verified reductions after third-party verification are different stages. We do not count approved volume as issued.",
  "에코퀘스트코리아의 차별화": "What sets EcoQuest Korea apart",
  "뽀송별 자동 dMRV": "Puffstar automatic dMRV",
  "앱에서 바로 쌓이는 실천 기록": "Action records that build up right in the app",
  "미션 사진 인증, 걸음, 통행 기록을 앱에서 모으고 해시로 묶어 위조하기 어렵게 남깁니다. 시민의 하루가 그대로 활동자료가 됩니다.": "Mission photo verifications, steps and trip records are collected in the app and bound with a hash so they are hard to forge. A citizen's day becomes activity data as it is.",
  "전자영수증 Scope 3": "Digital receipts for Scope 3",
  "소상공인의 소비 데이터": "Consumption data from small businesses",
  "매장 결제를 탄소감축 전자영수증으로 바꿔 소상공인의 Scope 3 활동자료로 쌓습니다. 전자영수증 연동은 준비 중입니다.": "Store payments are turned into carbon-reducing digital receipts and accumulated as Scope 3 activity data for small businesses. Digital receipt integration is in preparation.",
  "해외 VCM · PoA": "Overseas VCM · PoA",
  "해외 시장으로 확장": "Expanding to overseas markets",
  "국내 배출권거래제(K-ETS)를 넘어 해외 자발적 탄소시장(VCM)과 프로그램 감축사업(PoA)으로의 확장을 검토하고 있습니다. 해외 등록은 지원사업 확보 등 조건이 갖춰질 때 추진합니다.": "Beyond Korea's Emission Trading Scheme (K-ETS), we are reviewing expansion into the overseas voluntary carbon market (VCM) and programme-based reduction projects (PoA). Overseas registration will be pursued when conditions such as securing a support programme are met.",
  "숫자로 보는 에코퀘스트": "EcoQuest in numbers",
  "0건": "0",
  "외부사업 등록·발행 실적": "Offset project registrations and issuances",
  "신청·승인·인증을 모두 포함해 0건": "0 including applications, approvals and certifications",
  "약 2 tCO₂e": "approx. 2 tCO₂e",
  "자체 앱 추정 감축량": "Estimated app reductions (own estimate)",
  "뽀송별 누적 실천 기준 자체 추정치 · 제3자 검증기관(VVB) 미검증": "Own estimate based on cumulative Puffstar actions · not verified by a third-party verification body (VVB)",
  "22곳": "22",
  "지자체·기관 제안 파이프라인": "Proposals in the pipeline with local governments and institutions",
  "제안·협의 단계로 계약·승인 전": "At proposal and discussion stage; before any contract or approval",
  "※ 2027년 1월 2일 기준입니다. 신청, 정부 승인, 인증(발행)은 서로 다른 단계이며 승인을 발행으로 세지 않습니다. 앱 추정 감축량 약 2 tCO₂e는 자체 추정치로 제3자 검증기관(VVB)의 검증을 받지 않았고, 현재 외부사업 등록·발행 실적은 0건입니다.": "As of 2 January 2027. Application, government approval and certification (issuance) are different stages, and we do not count approvals as issuances. The estimated app reduction of about 2 tCO₂e is our own estimate and has not been verified by a third-party verification body (VVB). Offset project registrations and issuances currently stand at zero.",
  "조명 교체 계산기": "Lighting retrofit calculator",
  "조명 교체 배출권 예상금액 계산하기": "Estimate the carbon credit value of a lighting retrofit",
  "배출권 외부사업 자세히 보기": "More on offset projects",
  "무료 계산기": "Free calculator",
  "조명 교체 배출권 예상금액 계산기": "Lighting retrofit carbon credit estimate calculator",
  "조명을 고효율 LED로 바꿨을 때 한 해 동안 아끼는 전력량과 예상 감축량, 배출권 예상금액을 계산해 봅니다. 가입이나 연락처 입력 없이 바로 쓸 수 있고, 입력한 값은 어디에도 저장되지 않습니다.": "Estimate the electricity saved over a year, the expected reductions and the estimated credit value when you switch lighting to high-efficiency LED. No sign-up or contact details are needed, and what you enter is not stored anywhere.",
  "교체 등기구 수량 (등)": "Number of fixtures to replace",
  "기존·교체 조명 소비전력 차이 (W)": "Power difference between existing and new lighting (W)",
  "예: 50W 형광등을 20W LED로 바꾸면 30": "e.g. 50W fluorescent to 20W LED = 30",
  "하루 평균 점등시간 (h)": "Average lighting hours per day (h)",
  "사무실 기준 연 약 4,055시간(하루 11시간)을 기본값으로 두었습니다": "Default is about 4,055 hours a year (11 hours a day) for an office",
  "배출권 참고 단가 (원/톤)": "Reference credit price (KRW per tonne)",
  "기본값 12,000원 · 직접 바꿔 볼 수 있습니다": "Default 12,000 KRW · you can change it",
  "연간 절감 전력량": "Electricity saved per year",
  "예상 연간 감축량": "Estimated annual reductions",
  "전력 1MWh = 0.433 tCO₂eq 적용": "Using 0.433 tCO₂eq per MWh of electricity",
  "예상 연간 크레딧 금액": "Estimated annual credit value",
  "원": "KRW",
  "참고 추정치이며 실제 등록·검증·단가에 따라 달라집니다.": "This is a reference estimate and will vary with actual registration, verification and prices.",
  "실제 발행량과 시세를 보장하지 않으며, 공시·인증용 산정을 대신하지 않습니다. 계산식은 수량 × 소비전력 차이(W) × 하루 점등시간(h) × 365 ÷ 1,000이고, 계수는 온실가스종합정보센터 「2025년 승인 국가 온실가스 배출·흡수계수」의 전력 배출계수(2021~2023년 평균 0.433 tCO₂eq/MWh)를 참고값으로 쓴 것입니다. 실제 사업에서는 방법론(예: 03A-005 고효율 조명 교체)과 최신 계수로 다시 산정합니다.": "We do not guarantee actual issuance volumes or market prices, and this does not replace the calculation used for disclosure or certification. The formula is: number of fixtures × power difference (W) × lighting hours per day (h) × 365 ÷ 1,000. The factor is the electricity emission factor from the Greenhouse Gas Inventory and Research Center's 2025 approved national emission factors (2021–2023 average, 0.433 tCO₂eq/MWh), used as a reference. Actual projects are recalculated with the methodology (e.g. 03A-005 high-efficiency lighting replacement) and the latest factors.",
  "무료로 검토해 드립니다": "We will review it for free",
  "등기구 수량과 대략의 소비전력만 알려 주셔도 외부사업으로 진행할 수 있는지 검토해 드립니다. 신청비는 0원이고, 수익이 발생할 때만 수수료를 받습니다.": "Even if you only tell us roughly how many fixtures you have and their power, we will check whether it can proceed as an offset project. The application fee is 0 KRW, and we charge a fee only when revenue is generated.",
  "info@eco-quest.kr로 무료 검토 문의": "Request a free review at info@eco-quest.kr",
  "계산은 이 브라우저 안에서만 이루어지며 입력한 값은 서버로 전송되거나 저장되지 않습니다. 전화 문의": "The calculation runs only in this browser; what you enter is not sent to a server or stored. Phone inquiries:",
};

var EN_KO = {
  "EcoQuest Korea": "에코퀘스트코리아",
  "Korean Talent Partner": "한국 인재 파트너",
  "EcoQuest Korea — Korean Talent Partner": "에코퀘스트코리아 — 한국 인재 파트너",
  "EcoQuest Korea | Environmental Action Platform and Puffstar": "에코퀘스트코리아 | 환경행동 플랫폼과 뽀송별",
  "Talent": "인재",
  "Projects": "프로젝트",
  "How it works": "진행 방식",
  "Why us": "강점",
  "FAQ": "자주 묻는 질문",
  "Contact": "문의",
  "Korean talent partner · Seoul": "한국 인재 파트너 · 서울",
  "Korea's top talent, pre-screened for your team.": "한국 최고의 인재를, 팀에 맞게 사전 검증해 소개합니다.",
  "EcoQuest Korea sources, screens and introduces Korean professionals to companies worldwide, for project, contract and full-time roles: from AI data and contact centers to expert networks, media, games and companies entering Korea.": "에코퀘스트코리아는 전 세계 기업에 한국 전문 인력을 소싱·검증해 소개합니다. 프로젝트, 계약, 정규직 모두 가능하며 AI 데이터와 컨택센터부터 전문가 네트워크, 미디어, 게임, 한국 진출 기업까지 폭넓게 다룹니다.",
  "Request a free shortlist": "무료 후보자 리스트 받기",
  "See talent we source": "소싱하는 인재 보기",
  "Seoul-designated pre-social enterprise": "서울시 지정 예비사회적기업",
  "Patent filed: AI-based verification system": "특허 출원: AI 기반 인증 시스템",
  "Registered on Korea's public procurement system": "나라장터(국가종합전자조달시스템) 등록 기업",
  "We find": "찾습니다",
  "Developers, designers, engineers, CS agents, industry experts, marketers, writers and linguists across Korea.": "전국의 개발자, 디자이너, 엔지니어, CS 상담원, 업계 전문가, 마케터, 작가, 언어 전문가를 찾습니다.",
  "No language barrier": "언어 장벽이 없습니다",
  "We handle English communication on both sides, so you can reach top Korean talent, not only those fluent in English.": "양쪽의 영어 소통을 저희가 맡기 때문에, 영어가 유창하지 않은 한국의 우수한 인재에게도 닿을 수 있습니다.",
  "We screen first, you test second": "1차 검증은 저희가, 최종 테스트는 고객사가",
  "Only candidates who pass our first-round test go on to your qualification test.": "저희의 1차 테스트를 통과한 후보자만 고객사의 자격 테스트로 이어집니다.",
  "Who we help": "이런 곳을 돕습니다",
  "Korean talent for every kind of team": "어떤 팀이든 필요한 한국 인재를",
  "Project, contract or full-time: tell us the role and we find the right people in Korea.": "프로젝트·계약·정규직 어떤 형태든, 직무를 알려 주시면 한국에서 맞는 사람을 찾습니다.",
  "AI & data companies": "AI·데이터 기업",
  "Developers, STEM experts, AI evaluators, annotators, designers and Korean speech, text and image contributors.": "개발자, 이공계 전문가, AI 평가자, 데이터 주석자, 디자이너, 한국어 음성·텍스트·이미지 기여자.",
  "Contact centers & BPO": "컨택센터·BPO",
  "Korean-speaking CS agents, team leads and QA specialists for chat, voice and email support.": "채팅·음성·이메일 응대를 위한 한국어 CS 상담원, 팀장, QA 전문가.",
  "Expert networks & research": "전문가 네트워크·리서치",
  "Korean industry experts in semiconductors, batteries, retail, games and finance for consultations, interviews and surveys.": "상담·인터뷰·설문을 위한 반도체, 배터리, 유통, 게임, 금융 분야 한국 산업 전문가.",
  "Media & subtitling": "미디어·자막",
  "Subtitle translators, dubbing script adapters and QC reviewers for Korean film, TV and streaming content.": "한국 영화·TV·스트리밍 콘텐츠를 위한 자막 번역가, 더빙 대본 각색가, QC 검수자.",
  "Companies entering Korea": "한국 진출 기업",
  "Country managers, sales & BD, marketing and customer support hires through direct-hire search.": "직접 채용 서치를 통한 지사장, 영업·사업개발, 마케팅, 고객지원 채용.",
  "Games": "게임",
  "Localization, LQA testers, community managers and live-ops staff for the Korean market.": "한국 시장을 위한 현지화, LQA 테스터, 커뮤니티 매니저, 라이브옵스 인력.",
  "E-commerce & K-beauty / K-food": "이커머스·K-뷰티/K-푸드",
  "Korean marketers, marketplace managers, content creators and customer support for cross-border brands.": "크로스보더 브랜드를 위한 한국어 마케터, 마켓플레이스 매니저, 콘텐츠 크리에이터, 고객지원.",
  "Engineering & manufacturing": "엔지니어링·제조",
  "Engineers and technicians in semiconductors, displays, batteries and automotive.": "반도체, 디스플레이, 배터리, 자동차 분야 엔지니어·기술자.",
  "Linguists & specialists": "언어 전문가·전문직",
  "Translators, MTPE linguists, writers, plus legal, medical, finance and education professionals on request.": "번역가, MTPE 언어 전문가, 작가와 함께 요청 시 법률·의료·금융·교육 전문가.",
  "Projects & track record": "프로젝트와 실적",
  "Experience across our team and partner network": "팀과 파트너 네트워크의 경험",
  "Our people come from AI product development, e-commerce customer experience, media, publishing, manufacturing and education. That hands-on background is how we know what good talent looks like for each kind of project.": "저희 팀은 AI 제품 개발, 이커머스 고객 경험, 미디어, 출판, 제조, 교육 분야에서 일했습니다. 그 현장 경험이 각 프로젝트에 맞는 좋은 인재가 어떤 사람인지 알게 해 줍니다.",
  "In-house AI project": "사내 AI 프로젝트",
  "EcoQuest: AI photo verification platform": "에코퀘스트: AI 사진 인증 플랫폼",
  "We designed, built and operate EcoQuest, a platform where citizens complete environmental missions and an AI vision model verifies each photo submission.": "시민이 환경 미션을 수행하면 AI 비전 모델이 제출된 사진을 인증하는 플랫폼 에코퀘스트를 설계하고 직접 만들어 운영합니다.",
  "Vision-model image verification with confidence-based grading": "신뢰도 등급 기반 비전 모델 이미지 인증",
  "Prompt design, edge-case review and human QA of AI judgments": "프롬프트 설계, 예외 사례 검토, AI 판단에 대한 사람의 QA",
  "Carbon-reduction data pipeline and monthly reporting for corporate clients": "탄소 감축 데이터 파이프라인과 기업 고객 월간 리포트",
  "Corporate employee-challenge pilot run with a Korean impact investment firm": "한국 임팩트 투자사의 임직원 챌린지 파일럿 운영",
  "AI evaluation": "AI 평가",
  "We review AI outputs every day, the same work our evaluators do for you.": "매일 AI 출력을 검토합니다 — 평가자가 고객사를 위해 하는 바로 그 일입니다.",
  "Patent filed": "특허 출원",
  "AI-confidence-based verification and emissions calculation method": "AI 신뢰도 기반 인증·배출량 산정 방식",
  "B2B reporting": "B2B 리포트",
  "Recurring data reports (DOCX/CSV) for a corporate partner": "기업 파트너를 위한 정기 데이터 리포트(DOCX/CSV)",
  "Full stack": "풀스택",
  "JavaScript, Firebase, Vercel and vision-model APIs": "JavaScript, Firebase, Vercel, 비전 모델 API",
  "Customer experience": "고객 경험",
  "E-commerce chat support & CS quality": "이커머스 채팅 상담·CS 품질",
  "Live chat customer support for a major Korean e-commerce platform (messenger channel + ticketing system)": "국내 대형 이커머스 플랫폼 실시간 채팅 고객지원(메신저 채널+티켓 시스템)",
  "Installation eligibility and technical support conversations": "설치 자격 확인·기술 지원 상담",
  "Prototype of an AI assistant app to support chat agents": "상담원을 돕는 AI 어시스턴트 앱 프로토타입",
  "What this means for you:": "고객사에란:",
  "realistic Korean CS dialogue data, conversational AI evaluation and contact-center talent.": "실제와 같은 한국어 CS 대화 데이터, 대화형 AI 평가, 컨택센터 인재.",
  "Media & editorial": "미디어·편집",
  "News reporting, PR & editorial review": "취재, PR, 편집 검토",
  "Culture desk reporting at a Korean news media group, covering government and defense beats": "국내 언론사 문화부 기자로 정부·국방 분야 취재",
  "Corporate PR and press materials for a lighting technology company": "조명 기술 기업의 기업 PR·보도자료 작성",
  "Editorial internship at a Korean book publisher": "국내 출판사 편집 인턴",
  "editor-level Korean QA, fact-checking and writing-quality evaluation.": "편집자 수준의 한국어 QA, 팩트체크, 글 품질 평가.",
  "Publishing & literature": "출판·문학",
  "Book publishing, translation & screenwriting": "도서 출판, 번역, 시나리오",
  "Independent book publishing, from editing to bookstore distribution": "편집부터 서점 유통까지 직접 하는 1인 출판",
  "Student reporter for a national literature translation institute": "국립 문학 번역 기관의 학생 기자",
  "Feature screenplays and long-form creative writing; M.A. in Creative Writing": "장편 시나리오와 장편 창작, 문예창작 석사",
  "creative and long-form Korean writers, literary translators and style reviewers.": "창의적이고 긴 호흡의 한국어 작가, 문학 번역가, 문체 검토자.",
  "Manufacturing & engineering": "제조·엔지니어링",
  "Display panel production": "디스플레이 패널 생산",
  "TFT panel repair on a display manufacturing line at a global electronics group": "글로벌 전자 그룹 디스플레이 생산 라인에서 TFT 패널 수리",
  "Hands-on knowledge of production processes, defect inspection and repair workflows": "생산 공정, 결함 검사, 수리 흐름에 대한 실무 지식",
  "engineers and technicians for manufacturing, hardware and industrial AI data.": "제조·하드웨어·산업 AI 데이터를 위한 엔지니어와 기술자.",
  "Education": "교육",
  "Writing instruction & environmental education": "글쓰기 지도·환경 교육",
  "Essay and critical writing instruction": "논술·비평 글쓰기 지도",
  "Elementary school teacher serving as environmental education advisor": "초등학교 교사, 환경 교육 자문",
  "Classroom board game and curriculum development": "교실 환경 보드게임과 교육과정 개발",
  "teachers and education experts for tutoring AI, curriculum data and age-appropriate content review.": "AI 튜터링, 교육과정 데이터, 연령에 맞는 콘텐츠 검토를 위한 교사·교육 전문가.",
  "Content & broadcasting": "콘텐츠·방송",
  "Content planning & business development": "콘텐츠 기획·사업 개발",
  "Content planning and BD by a former broadcast writer": "전직 방송작가의 콘텐츠 기획·BD",
  "Social media and video channel operation": "소셜 미디어·영상 채널 운영",
  "scriptwriters, content creators and multimedia reviewers.": "시나리오 작가, 콘텐츠 크리에이터, 멀티미디어 검토자.",
  "Industries we cover": "다루는 산업",
  "AI & software": "AI·소프트웨어",
  "E-commerce & retail": "이커머스·리테일",
  "Customer service": "고객 서비스",
  "Media & publishing": "미디어·출판",
  "Manufacturing & electronics": "제조·전자",
  "Finance": "금융",
  "Legal": "법률",
  "Healthcare": "헬스케어",
  "Climate & ESG": "기후·ESG",
  "Design & creative": "디자인·크리에이티브",
  "Four simple steps": "네 단계로 간단합니다",
  "Share your needs": "요구사항 공유",
  "Role, headcount, skills, timeline and your qualification criteria.": "직무, 인원, 역량, 일정, 자격 기준을 알려 주세요.",
  "We source & pre-screen": "소싱·1차 검증",
  "Our first-round test checks skills, domain knowledge and guideline accuracy.": "1차 테스트에서 역량, 도메인 지식, 가이드라인 정확도를 확인합니다.",
  "Your qualification test": "고객사 자격 테스트",
  "Shortlisted candidates take your own test and onboarding.": "후보자가 고객사 자체 테스트와 온보딩을 거칩니다.",
  "Ongoing support": "지속 지원",
  "Bilingual coordination in KST, replacements and scaling.": "KST 기준 이중언어 조율, 인력 교체, 확대.",
  "Direct hire (search)": "직접 채용(서치)",
  "We find full-time hires; a one-time placement fee is due only when a candidate joins.": "정규직 인재를 찾아 드리며, 후보자가 입사할 때 한 번의 수수료가 발생합니다.",
  "Referral": "의뢰",
  "We introduce pre-screened contractors or freelancers; you contract them directly.": "사전 검증된 계약직·프리랜서를 소개해 드리고 고객사가 직접 계약합니다.",
  "Managed team": "운영 위탁 팀",
  "We contract and coordinate the team and invoice you in USD.": "팀을 계약·조율하고 USD로 청구합니다.",
  "Pilot first": "파일럿 먼저",
  "Start with a few candidates or a small batch before scaling.": "확대하기 전에 소수 후보자나 소규모 배치로 시작합니다.",
  "What a pilot looks like": "파일럿 진행 예시",
  "DAY 1–3": "1~3일 차",
  "Kick-off call, NDA and your guidelines. We design a first-round test for your role.": "킥오프 통화, NDA, 가이드라인 공유. 해당 직무에 맞는 1차 테스트를 설계합니다.",
  "WEEK 1–2": "1~2주 차",
  "We source and pre-screen. You receive a free shortlist with test results.": "소싱과 1차 검증을 진행합니다. 테스트 결과와 함께 무료 후보자 리스트를 받으십니다.",
  "WEEK 2–3": "2~3주 차",
  "Candidates take your qualification test. Our bilingual PM handles questions in Korean.": "후보자가 고객사 자격 테스트를 치릅니다. 이중언어 PM이 한국어로 질문을 처리합니다.",
  "WEEK 3+": "3주 차 이후",
  "Work starts. We track quality, replace drop-outs and scale the team.": "업무 시작. 품질을 추적하고 이탈자를 교체하며 팀을 확대합니다.",
  "Why partner with us": "함께해야 하는 이유",
  "Easy to start, low risk": "시작은 쉽게, 부담은 적게",
  "Flexible, negotiable pricing": "유연하고 협의 가능한 가격",
  "Per hour, per task or per placement, adjusted to your budget and volume.": "시간당, 건당, 채용 건당 등 예산과 물량에 맞춰 조정합니다.",
  "First shortlist free": "첫 후보자 리스트 무료",
  "Your first batch of pre-screened candidates comes at no cost.": "사전 검증된 첫 후보자 배치는 무료로 드립니다.",
  "Pay for results": "결과에 따라 지불",
  "For referrals, you pay only when a candidate passes your test and starts work.": "의뢰의 경우 후보자가 테스트를 통과해 업무를 시작할 때만 비용이 발생합니다.",
  "Free replacement": "무료 교체",
  "If someone drops out in the first 30 days, we replace them at no extra cost.": "첫 30일 안에 이탈하면 추가 비용 없이 교체해 드립니다.",
  "Volume discounts": "물량 할인",
  "Better rates as your Korean team grows.": "한국 팀이 커질수록 더 나은 단가를 드립니다.",
  "Ready to onboard": "온보딩 준비 완료",
  "Registered Korean company: NDAs, supplier registration and USD invoicing. A first shortlist typically within one to two weeks.": "한국에 등록된 법인으로 NDA, 공급업체 등록, USD 청구가 가능합니다. 첫 후보자 리스트는 보통 1~2주 안에 드립니다.",
  "Common questions": "자주 묻는 질문",
  "How do you price your services?": "서비스 가격은 어떻게 되나요?",
  "Pricing is flexible and negotiable: per hour, per task, per word, or a one-time placement fee for full-time hires (due only when the candidate joins). We adjust to your budget and offer volume discounts as your Korean team grows.": "시간당, 건당, 단어당 또는 정규직 채용 시 한 번의 수수료(후보자 입사 시에만 발생) 등 유연하게 협의합니다. 예산에 맞춰 조정하고, 한국 팀이 커지면 물량 할인을 드립니다.",
  "Do candidates need to speak English?": "후보자가 영어를 해야 하나요?",
  "Not necessarily. We translate guidelines, answer questions and handle daily communication, so you can work with top Korean experts who aren't fluent in English. For roles that need English, we screen for it.": "꼭 그렇지는 않습니다. 가이드라인을 번역하고 질문에 답하며 일상 소통을 대신 처리하므로 영어가 유창하지 않은 한국의 우수한 전문가와 일하실 수 있습니다. 영어가 필요한 직무는 영어를 기준으로 검증합니다.",
  "How does your first-round test work?": "1차 테스트는 어떻게 진행되나요?",
  "We build a short test around your requirements: skills, domain knowledge, Korean writing quality and guideline accuracy. Only candidates who pass are introduced to you.": "요구사항에 맞춰 역량, 도메인 지식, 한국어 작성 품질, 가이드라인 정확도를 확인하는 짧은 테스트를 만듭니다. 통과한 후보자만 고객사에 소개합니다.",
  "Can you sign our NDA and work with our vendor portal?": "저희 NDA에 서명하고 공급업체 포털을 이용할 수 있나요?",
  "Yes. We are a registered Korean company and can sign NDAs, complete supplier registration and invoice in USD.": "네. 저희는 한국에 등록된 법인으로 NDA 체결, 공급업체 등록, USD 청구가 가능합니다.",
  "What if a candidate drops out?": "후보자가 중도에 그만두면 어떻게 하나요?",
  "If someone leaves within the first 30 days, we replace them at no extra cost.": "첫 30일 안에 그만두면 추가 비용 없이 교체해 드립니다.",
  "What time zone do you work in?": "어떤 시간대에 일하나요?",
  "Seoul (KST, UTC+9). We cover Asia-Pacific business hours and overlap with Europe and US evenings for calls.": "서울(KST, UTC+9) 기준입니다. 아시아·태평양 업무 시간을 커버하고, 유럽과 미국 저녁 시간대 통화도 맞출 수 있습니다.",
  "Looking for Korean talent?": "한국 인재를 찾고 계신가요?",
  "Tell us what you need. We usually reply within one business day (KST).": "필요한 내용을 알려 주세요. 보통 영업일 기준 하루 안에(KST) 회신합니다.",
  "· Seoul, Korea": "· 서울, 대한민국",
  "Main": "주요 메뉴",
  "About us": "회사 소개",
  "What we do": "하는 일",
  "Careers": "채용",
  "Programs": "프로그램",
  "Puffstar game": "뽀송별 게임",
  "Resources": "자료실",
  "Privacy Policy": "개인정보처리방침",
  "Terms of Service": "이용약관",
  "Account & Data Deletion": "계정 및 데이터 삭제",
  "About EcoQuest Korea": "회사 소개"
};

/* ── 언어에 따라 달라지는 것 ────────────────────────────────────────────── */
var META_MAP = {
  'og:locale': { ko: 'ko_KR', en: 'en_US' },
  'og:site_name': { ko: '에코퀘스트코리아', en: 'EcoQuest Korea' }
};

var LEGAL_PAGE = /^\/(privacy|terms|account-delete)(\.html)?\/?$/.test(location.pathname)
  || /\/(privacy|terms|account-delete)\.html$/.test(location.pathname);
var LEGAL_NOTICE = {
  en: 'This English page is a courtesy translation for reference only. The Korean version is the authoritative text.',
  ko: 'This English page is a courtesy translation for reference only. The Korean version is the authoritative text.'
};

/* 페이지별로 같은 한국어가 다른 뜻일 때만 쓰는 덮어쓰기 (예: 개인정보처리방침 표의 '문의'=Inquiries) */
var PAGE_EN = {
  '/privacy': { '문의': 'Inquiries' }
};

/* ── 실행부 ─────────────────────────────────────────────────────────────── */
var pageKey = (function () {
  var p = location.pathname.replace(/\.html$/, '').replace(/\/+$/, '');
  return p || '/';
})();
var pageOverrides = PAGE_EN[pageKey] || {};
var lang = 'ko';
var started = false;
var ko2en = null;
var en2ko = null;
var textState = new WeakMap();  /* Text -> {src, out} */
var attrState = new WeakMap();  /* Element -> {attr: {src, out}} */
var SKIP_TAGS = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEXTAREA: 1, TEMPLATE: 1 };
var SKIP_SELECTOR = '[data-i18n-skip], #langBtn';
var ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
var META_ATTRS = ['content'];

function initTables() {
  if (ko2en) return;
  ko2en = new Map();
  en2ko = new Map();
  Object.keys(KO_EN).forEach(function (k) { ko2en.set(k, KO_EN[k]); });
  Object.keys(EN_KO).forEach(function (k) { en2ko.set(k, EN_KO[k]); });
}

/* 원문 한 덩어리를 대상 언어로 옮깁니다. 못 찾으면 원문 그대로 돌려줍니다. */
function translateText(text, target) {
  if (!text) return text;
  if (target === 'en') {
    if (!HANGUL.test(text)) return text;
    if (Object.prototype.hasOwnProperty.call(pageOverrides, text)) return pageOverrides[text];
    var en = ko2en.get(text);
    return en == null ? text : en;
  }
  /* target === 'ko' */
  var ko = en2ko.get(text);
  if (ko != null) return ko;
  if (HANGUL.test(text)) return text;
  return text;
}

function translateWithSpace(raw, target) {
  if (!raw) return raw;
  var m = /^(\s*)([\s\S]*?)(\s*)$/.exec(raw);
  if (!m || !m[2]) return raw;
  var out = translateText(m[2], target);
  return out === m[2] ? raw : m[1] + out + m[3];
}

function skipped(node) {
  var el = node.nodeType === 1 ? node : node.parentElement;
  if (!el || !el.closest) return false;
  if (el.closest(SKIP_SELECTOR)) return true;
  return false;
}
function tagSkipped(node) {
  var el = node.nodeType === 1 ? node : node.parentElement;
  return !!(el && SKIP_TAGS[el.tagName]);
}

/* 텍스트 노드 하나를 현재 언어에 맞춥니다. 처음 만난 값이 원문입니다. */
function applyText(node) {
  if (!node || node.nodeType !== 3) return;
  if (tagSkipped(node) || skipped(node)) return;
  var cur = node.nodeValue;
  var rec = textState.get(node);
  var src = rec ? rec.src : cur;
  var out = translateWithSpace(src, lang);
  textState.set(node, { src: src, out: out });
  if (out !== cur) node.nodeValue = out;
}

function applyAttr(el, name) {
  if (!el || el.nodeType !== 1) return;
  if (ATTRS.indexOf(name) < 0 && META_ATTRS.indexOf(name) < 0) return;
  if (el.closest && el.closest(SKIP_SELECTOR)) return;
  if (SKIP_TAGS[el.tagName]) return;
  var cur = el.getAttribute(name);
  if (cur == null) return;
  var bag = attrState.get(el);
  if (!bag) { bag = {}; attrState.set(el, bag); }
  var rec = bag[name];
  var src = rec ? rec.src : cur;
  var out;
  var prop = (el.tagName === 'META') ? (el.getAttribute('property') || el.getAttribute('name') || '') : '';
  if (name === 'content' && META_MAP[prop]) {
    /* og:locale·og:site_name 처럼 언어권 값이 정해진 메타 */
    out = META_MAP[prop][lang] || src;
  } else {
    out = translateWithSpace(src, lang);
  }
  bag[name] = { src: src, out: out };
  if (out !== cur) el.setAttribute(name, out);
}

function isMeta(el) {
  if (!el || el.nodeType !== 1 || el.tagName !== 'META') return false;
  var key = el.getAttribute('name') || el.getAttribute('property') || '';
  return key === 'description' || key.indexOf('og:') === 0 || key.indexOf('twitter:') === 0;
}

function walk(root) {
  if (!root) return;
  try {
    if (root.nodeType === 3) { applyText(root); return; }
    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
    if (root.nodeType === 1) {
      if (SKIP_TAGS[root.tagName]) return;
      if (root.closest && root.closest(SKIP_SELECTOR)) return;
      for (var i = 0; i < ATTRS.length; i++) if (root.hasAttribute && root.hasAttribute(ATTRS[i])) applyAttr(root, ATTRS[i]);
      if (isMeta(root)) applyAttr(root, 'content');
    }
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    var n = w.currentNode;
    while (n) {
      if (n.nodeType === 3) applyText(n);
      else if (n.nodeType === 1 && n.hasAttribute) {
        if (SKIP_TAGS[n.tagName]) { /* 안쪽 글자는 건너뜀 */ }
        else {
          for (var j = 0; j < ATTRS.length; j++) if (n.hasAttribute(ATTRS[j])) applyAttr(n, ATTRS[j]);
          if (isMeta(n)) applyAttr(n, 'content');
        }
      }
      n = w.nextNode();
    }
  } catch (e) { console.warn('[i18n] 화면 번역 중 오류', e); }
}

/* ── 언어 버튼 ──────────────────────────────────────────────────────────── */
function injectStyle() {
  if (document.getElementById('i18n-style')) return;
  var st = document.createElement('style');
  st.id = 'i18n-style';
  st.textContent = [
    '#langBtn{flex:none;display:inline-flex;align-items:center;justify-content:center;gap:4px;min-height:38px;padding:0 10px;',
    'border:1px solid #c9d6cd;border-radius:999px;background:#fff;color:#1f5c44;font:inherit;font-size:13.5px;font-weight:600;',
    'line-height:1;white-space:nowrap;cursor:pointer;text-decoration:none}',
    '#langBtn:hover{background:#eef2ea}',
    '#langBtn:focus-visible{outline:3px solid #2f7d5f;outline-offset:2px}',
    '@media(max-width:400px){#langBtn{padding:0 10px;font-size:12.5px;min-height:36px}}',
    '@media(max-width:540px){#langBtn .lang-txt{display:none}}',
    '@media(max-width:1000px){header .nav{gap:10px}header .nav nav{gap:10px}}',
    '.i18n-notice{background:#fff8e6;border-bottom:1px solid #ecd9a6;color:#5c4a12;font-size:13.5px;line-height:1.6}',
    '.i18n-notice p{max-width:1000px;margin:0 auto;padding:10px 20px}'
  ].join('');
  (document.head || document.documentElement).appendChild(st);
}

function ensureLangBtn() {
  if (document.getElementById('langBtn')) return;
  var nav = document.querySelector('header .nav') || document.querySelector('header');
  if (!nav) return;
  var b = document.createElement('button');
  b.id = 'langBtn';
  b.type = 'button';
  b.setAttribute('data-i18n-skip', '');
  b.addEventListener('click', function () { setLang(lang === 'ko' ? 'en' : 'ko'); });
  var cta = nav.querySelector('.nav-cta');
  if (cta && cta.parentNode === nav) nav.insertBefore(b, cta); else nav.appendChild(b);
}

function updateLangBtn() {
  var b = document.getElementById('langBtn');
  if (!b) return;
  b.innerHTML = '<span class="lang-ico" aria-hidden="true">🌐</span> <span class="lang-txt">' + (lang === 'ko' ? 'English' : '한국어') + '</span>';
  b.setAttribute('aria-label', lang === 'ko' ? 'Switch language to English' : 'Switch language to Korean');
  b.setAttribute('title', lang === 'ko' ? 'English' : '한국어');
}

/* 법적 문서 위의 참고 번역 안내 */
function syncLegalNotice() {
  if (!LEGAL_PAGE) return;
  var el = document.getElementById('i18n-notice');
  if (lang === 'en') {
    if (!el) {
      el = document.createElement('div');
      el.id = 'i18n-notice';
      el.className = 'i18n-notice';
      el.setAttribute('role', 'note');
      el.setAttribute('data-i18n-skip', '');
      var p = document.createElement('p');
      p.textContent = LEGAL_NOTICE.en;
      el.appendChild(p);
      var header = document.querySelector('header');
      if (header && header.parentNode) header.parentNode.insertBefore(el, header.nextSibling);
      else document.body.insertBefore(el, document.body.firstChild);
    }
  } else if (el && el.parentNode) {
    el.parentNode.removeChild(el);
  }
}

function syncTitleMeta() {
  /* <title>·meta 는 textState/attrState 가 원문을 기억하므로 따로 할 일이 없습니다. */
}

function applyLanguage() {
  initTables();
  try { document.documentElement.setAttribute('lang', lang === 'en' ? 'en' : 'ko'); } catch (e) {}
  ensureLangBtn();
  walk(document);
  syncLegalNotice();
  updateLangBtn();
}

function detectInitial() {
  try {
    var q = new URLSearchParams(location.search).get('lang');
    if (q === 'ko' || q === 'en') return { lang: q, persist: true };
  } catch (e) {}
  try {
    var saved = localStorage.getItem(LANG_KEY);
    if (saved === 'ko' || saved === 'en') return { lang: saved, persist: false };
  } catch (e) {}
  var primary = '';
  try { primary = (navigator.languages && navigator.languages[0]) || navigator.language || 'ko'; } catch (e) { primary = 'ko'; }
  return { lang: String(primary).toLowerCase().indexOf('ko') === 0 ? 'ko' : 'en', persist: false };
}

function getLang() { return lang; }
function setLang(next, opts) {
  if (next !== 'ko' && next !== 'en') return lang;
  lang = next;
  if (!opts || opts.persist !== false) { try { localStorage.setItem(LANG_KEY, lang); } catch (e) {} }
  applyLanguage();
  return lang;
}

function init() {
  if (started) return lang;
  started = true;
  initTables();
  injectStyle();
  var initLang = detectInitial();
  lang = initLang.lang;
  if (initLang.persist) { try { localStorage.setItem(LANG_KEY, lang); } catch (e) {} }
  applyLanguage();
  return lang;
}

/* 바깥에서 쓸 수 있게 (다른 스크립트·점검용) */
window.EcoSiteI18n = {
  init: init,
  getLang: getLang,
  setLang: setLang,
  translate: function (text, target) { initTables(); return translateText(text, target || lang); },
  ko2en: KO_EN,
  en2ko: EN_KO,
  LANG_KEY: LANG_KEY
};

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
