# 뽀송별 간편 소셜 로그인(구글·카카오·Apple) — 2026-12-29 작업 정리

오현지 대표 지시(2026-12-29 05:05 KST): "카카오랑 구글로 이렇게 바로 회원가입/로그인되게 해 달라. 이메일도 안 되고, 광고도 안 된다."

## 1. 이번에 바꾼 것

### 웹 (`ecoquest/game`, 배포 `eco-quest.kr`)
- 내 정보 화면(익명으로 바로 시작한 상태)과 로그인 패널 맨 위에 **`Google로 계속하기` · `카카오로 계속하기`** 버튼.
- 카카오 웹 로그인: `게임 → https://eco-quest.kr/api/kakao-login?start=1&state=web_… → 카카오 → https://www.eco-quest.kr/?code=… (308 → eco-quest.kr) → 루트 index.html 이 /kakao-auth.html 로 넘김 → 서버가 Firebase 맞춤 토큰 발급 → kakao-auth.html 이 signInWithCustomToken → /game/`.
- 로그인 패널: `로그인 | 회원가입 | 기록 지키기` 세 탭을 **어느 화면에서도** 보이게 하고, `기록 지키기(이메일 연결)` 화면에도 `비밀번호를 잊었어요`를 추가(막혔던 이메일 로그인의 빠져나갈 길).
- ☰ 메뉴의 `🚶 걸음` 타일 제거(지시). 미션 목록 안 `🚶 걸음 적립` 타일은 그대로.

### 앱 (`apps/ecoquest-app/www`, 다음 빌드 1.0.7)
- 로그인 패널·내 정보에 같은 간편 로그인 버튼. 앱은 웹뷰 OAuth 가 막혀 있어 바깥 로그인 창으로 진행:
  - **구글**: `app-auth.html?provider=google` → 구글 → `kr.ecoquest.app://auth?provider=google&id_token=…` → `signInWithCredential`. `기록 지키기`에서 누르면 지금 익명 계정에 `linkWithCredential` 로 연결(기록 유지). 이미 다른 계정에 쓰인 구글이면 기존 계정으로 로그인.
  - **카카오**: `api/kakao-login?start=1&state=app_…` → 카카오 → `www.eco-quest.kr?code` → `eco-quest.kr` → `kakao-auth.html` → `kr.ecoquest.app://auth?provider=kakao&custom_token=…` → `signInWithCustomToken`. 서버가 2024년 홈페이지가 만든 옛 계정(`kakao_<id>@ecoquest.kakao`)이 있으면 같은 uid 를 이어 쓰고, 그 계정의 옛 공개 비밀번호(`kko_…`)는 임의값으로 잠금. 없으면 uid `kakao_<id>` 새 계정.
  - **Apple**(iOS, App Store 4.8): `app-auth.html?provider=apple` → Firebase `OAuthProvider('apple.com')` → `id_token`+`access_token` → `signInWithCredential`. 코드는 들어갔고 버튼은 `game/data.js` 의 `APPLE_LOGIN_ENABLED=false` 로 꺼 둠 — 아래 콘솔 설정을 마친 뒤 `true` 로 바꿔 빌드.
- iOS: 기존 `AppAuthSession`(ASWebAuthenticationSession) 네이티브 플러그인 그대로 사용. Android: 기존 `MainActivity.onNewIntent` 복귀 처리를 `provider/id_token/access_token/custom_token/state/nickname` 모두 받게 확장.
- 앱 버전: `versionName 1.0.7 / versionCode 8`, iOS `MARKETING_VERSION 1.0.7`, `codemagic.yaml` 1.0.7 (빌드·제출은 하지 않음).

### 서버 (Vercel)
- 새 함수 `api/kakao-login.js` + `lib/kakao-login.js`.
  - `GET ?start=1&state=app_…|web_…` → 카카오 인가 화면으로 302 (`KAKAO_REST_API_KEY` 는 서버 환경변수에만).
  - `POST { code }` → 카카오 토큰 교환 → `/v2/user/me` 확인 → Firebase `createCustomToken`.
  - 카카오 Redirect URI 는 기존에 등록돼 있는 `https://www.eco-quest.kr` 그대로 사용(새 등록 불필요).
- 새 페이지 `kakao-auth.html`(앱 딥링크 / 웹 signInWithCustomToken), 루트 `index.html` 에 `?code=&state=app_|web_` 를 넘기는 한 줄 스크립트.
- `app-auth.html`: `provider=google|apple` 지원.

### 검증
- `npm test` — 새 `tests/social-login.test.mjs` 포함 통과(기존부터 실패하던 page-wiring 2건·site-i18n 1건은 이번 변경과 무관).
- 배포 뒤: `GET https://eco-quest.kr/api/kakao-login?start=1&state=web_abcdefgh1234` 가 302로 `kauth.kakao.com/oauth/authorize` 로 가는지 확인.

## 2. 대표님이 콘솔에서 하실 일

### 카카오 (필수 아님 — 이미 돼 있을 가능성이 큼, 확인만)
1. https://developers.kakao.com → 내 애플리케이션 → 에코퀘스트 앱 → **카카오 로그인** 활성화 상태.
2. **제품 설정 > 카카오 로그인 > Redirect URI** 에 `https://www.eco-quest.kr` 가 있는지(2024년 홈페이지 로그인 때 등록됨. api 가 그 주소로 이미 토큰 교환에 성공하는 것을 확인).
3. (선택) **동의 항목**: 닉네임·프로필 사진은 없어도 로그인됩니다. 있으면 닉네임이 자동 설정.
4. Vercel 환경변수 `KAKAO_REST_API_KEY` 는 이미 있습니다(확인됨). 새로 넣을 값은 없습니다.

### 구글 (할 일 없음)
- Firebase `ecoquest-c6380` 에 구글 제공자가 이미 켜져 있고, 승인 도메인에 `eco-quest.kr`·`www.eco-quest.kr` 가 있습니다. 웹과 같은 OAuth 클라이언트를 쓰므로 새 클라이언트 ID·SHA-1 등록이 필요 없습니다.

### Apple 로그인 — iOS 다음 빌드(1.0.7) 올리기 전에 꼭 필요 (App Store 심사 4.8)
1. **Apple Developer** https://developer.apple.com/account (팀 `HHRL6XLZ85`):
   - Certificates, Identifiers & Profiles → **Identifiers** → `kr.ecoquest.app` → **Sign In with Apple** 켜기 → Save.
   - **Identifiers → +** → Services IDs → 예: `kr.ecoquest.app.signin` (설명 "Puffstar Sign in with Apple") → Configure: Primary App ID `kr.ecoquest.app`, Domains: `eco-quest.kr`, Return URLs: `https://eco-quest.kr/__/auth/handler` → Save.
   - **Keys → +** → "Sign in with Apple" 체크 → 위 Primary App ID 선택 → Register → **Key ID 메모, `.p8` 파일 한 번만 내려받기**.
2. **Firebase Console** https://console.firebase.google.com/project/ecoquest-c6380/authentication/providers :
   - **Sign-in method → Apple → 사용 설정** → Service ID(`kr.ecoquest.app.signin`), Apple Team ID(`HHRL6XLZ85`), Key ID, Private key(`.p8` 내용) → 저장.
3. 그다음 `ecoquest/game/data.js` 의 `export const APPLE_LOGIN_ENABLED=false;` 를 `true` 로 바꾸고 `apps/ecoquest-app/www/data.js` 에도 복사한 뒤 빌드합니다. (아이폰 앱에서만 Apple 버튼이 보입니다.)

## 3. 다음 빌드·제출 때 할 일
1. Google Play: **1.0.6 「변경사항 1개 게시」**를 먼저 눌러 공개(관리형 게시 대기 중). 그 경로가 확인되면 1.0.7(versionCode 8)을 새로 올립니다.
2. `cd apps/ecoquest-app && npx cap sync` 후 기존 Codemagic/로컬 빌드 절차로 iOS·Android **1.0.7** 빌드·제출(승인 후).
3. 1.0.7 에는 이번 간편 로그인 + 12/29 걷기 적립(`걸음 별빛`) + 미션 인증 완화가 함께 들어갑니다.

## 4. 아직 안 되는 것 / 진단
- **아이폰 보상형 광고**: AdMob 콘솔의 iOS 앱 인증이 `확인 안됨` 이라 Google 이 아이폰 광고 송출을 막고 있습니다. 코드 문제가 아니라 콘솔 대기(1/3 재시도 예약). 그래서 아이폰에서는 광고를 봐야 하는 `빠른 산책`·`자동 수확`·`미션 2배`·`광고 보고 +5P` 가 모두 "지금은 광고를 불러올 수 없어요"로 끝납니다.
- **자동 산책 켜기**: 토글 자체는 광고 없이도 동작해야 합니다(찾아가 목적지 설정). 다만 `worldMode==='land'`(별에 착륙)일 때만 보이고 동작합니다. 빠르게(1.75배)는 광고 보상이라 위 광고 문제에 걸립니다.
- **이메일 로그인**: 12/27 1.0.4 수정 이후에도 `기록 지키기(이메일 연결)` 화면에는 회원가입/로그인 탭·비밀번호 찾기가 없어, 이미 있는 이메일(예: 구글 가입 이메일)로 연결을 시도했다가 막히면 빠져나갈 길이 없었습니다. 이번에 세 탭과 비밀번호 찾기를 모든 화면에 넣었습니다. (1.0.7 부터 반영)
- 설치된 앱(1.0.4~1.0.6)에는 새 간편 로그인이 아직 없습니다. 1.0.7 빌드·게시 후에 동작합니다.
