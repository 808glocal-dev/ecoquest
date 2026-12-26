# 뽀송별 보상형 광고(AdMob) 붙이기 준비 — 2026-12-26 초안 · 2026-12-27 실제 ID·app-ads.txt 반영

> **2026-12-27 1.0.4 로컬 반영 완료(커밋·푸시·배포·스토어 제출은 안 함)**
> - 플러그인 설치: `@capacitor-community/admob@9.1.2`, `@capacitor/preferences@9.0.3` → `npx cap sync` 완료.
> - `www/ad-reward.js`(= `ecoquest/game/ad-reward.js` 같은 파일) — `enabled:true`, **`testMode:true`**(검증용 Google 테스트 광고)로 켬. 스토어 제출 전에 `testMode:false` 한 줄만 바꾸면 라이브 광고.
> - Android: `AndroidManifest.xml` 에 `com.google.android.gms.ads.APPLICATION_ID` meta-data, `strings.xml` `admob_app_id=ca-app-pub-5642056067207123~6638263092`.
> - iOS: `Info.plist` 에 `GADApplicationIdentifier=ca-app-pub-5642056067207123~9671620545`, `GADIsAdManagerApp=true`, `SKAdNetworkItems`(Google iOS 가이드 50개). **`NSUserTrackingUsageDescription` 없음(ATT 미사용)**.
> - 서버: `ecoquest/api/pposong-ad-reward.js` 로컬 추가(아직 배포 안 됨 — 배포해야 앱에서 적립·부스트가 동작), `pposong-verify.js` 에 미션 기본 5P · `gemini-2.5-flash-lite` 반영.
> - 버전: Android `versionCode 4 / 1.0.4`, iOS `MARKETING_VERSION 1.0.4`, `codemagic.yaml` 1.0.4. 로컬 서명 AAB: `release/ecoquest-pposong-1.0.4-release.aab`.
> - 1.0.4 추가: 자동 수확 부스트(광고 1회 → 4시간, 1시간마다 +1P) · 토끼 자동 산책(광고 → 10분 속도 1.75배) · 미션 2배(+5P) · 추정 CO₂ 동시 표시 · 오늘의 추천 미션 원클릭 배너 · 랜덤 별 자동 착륙 · 로그인 유지(browserLocalPersistence+Preferences 미러, 타임아웃) · 앱 안 디지털 상점(30/50/80P).
> - **남은 일**: ① 서버 함수 배포(`ecoquest/api/pposong-ad-reward.js`) ② 실기기 테스트 광고 확인 ③ `testMode:false` ④ 커밋·푸시 ⑤ iOS Codemagic 빌드·스토어 제출.

> **2026-12-27 갱신** — 실제 AdMob 앱 ID 2개·보상형 광고 단위 ID 2개를 `www/ad-reward.js` 에 채웠고, `app-ads.txt` 는 `ecoquest` 저장소 루트에 배포했습니다(커밋 `db2d649`, `https://eco-quest.kr/app-ads.txt` HTTP 200 확인). 앱 쪽(`apps/ecoquest-app`)은 여전히 **로컬 초안**입니다 — 커밋·푸시·빌드·스토어 제출은 하지 않았고, `enabled:false`·`testMode:true` 라서 지금 앱 화면·동작은 하나도 바뀌지 않습니다.

## 0. 확정 사항 (2026-12-26 23:47 전화 · 2026-12-27 00:05 추가)

- **포인트를 주는 곳은 두 군데뿐** — ① 미션 사진 인증 완료 ② 보상형 광고 시청.
- **포인트 양(2026-12-27 확정)** — 미션 기본 **5P**, 광고 시청 2배 시 **총 10P**(광고 1회 기본 5P, 하루 **5회** 한도 → 하루 최대 25P).
- **만 14세 미만 이용 앱** — 아동 대상 광고 설정 `tagForChildDirectedTreatment: true` 필수, **맞춤 광고·IDFA/ATT 추적 미사용**(비개인화·아동 적합 광고만). `AD_REWARD` 의 `tagForChildDirectedTreatment`·`nonPersonalizedAds` 를 `initialize()`·`prepareRewardVideoAd({ npa })` 에 전달합니다.
- **포인트 화면에 추정 CO₂ 감축량 함께 표시**.
- **전자영수증에는 우리 포인트를 얹지 않습니다.** 전자영수증 포인트는 한국환경산업기술원이 손님에게 건당 10원 주는 탄소중립포인트 제도라 그대로 둡니다. 전자영수증(내 지갑) 화면과 매장 화면(store.html)에는 우리 포인트 문구를 넣지 않습니다.
- 포인트는 **현금 환급 없음 · 앱 안 상점 아이템 전용** 전제입니다. **2단계 포인트 교환은 기프티쇼 비즈 오픈 API**로 하되 적자 방지 안전장치를 둡니다(§9).
- **1.0.4 반영 대상 오토(방치형) 기능 3종**: 자동 수확 부스트, 토끼 자동 산책, 미션 보상 2배(§8).

## 1. AdMob 계정 — 지금 상태 (2026-12-27 기준)

| 항목 | 값 |
|---|---|
| 가입 | 2026-12-26 23:52 완료, `info@eco-quest.kr` |
| 게시자 ID | `pub-5642056067207123` |
| 애드센스 고객 ID | `491-681-2020` |
| `app-ads.txt` 줄 | `google.com, pub-5642056067207123, DIRECT, f08c47fec0942fa0` |
| `app-ads.txt` 배포 | **완료** — `ecoquest/app-ads.txt` (커밋 `db2d649`, 2026-12-27 00:03). `https://eco-quest.kr/app-ads.txt` HTTP 200 · `text/plain` · 59바이트(한 줄+줄바꿈) 확인 |
| 앱 등록 — Android | `kr.ecoquest.app` · `뽀송별 Puffstar — 작은 환경 실천` · 앱 ID `ca-app-pub-5642056067207123~6638263092` |
| 앱 등록 — iOS | `6848208844` · `Puffstar 뽀송별` · 앱 ID `ca-app-pub-5642056067207123~9671620545` |
| 보상형 광고 단위 — Android | `Puffstar_Android_Rewarded_Point` · `ca-app-pub-5642056067207123/1217223488` |
| 보상형 광고 단위 — iOS | `Puffstar_iOS_Rewarded_Point` · `ca-app-pub-5642056067207123/6604960731` |
| 결제(지급) 프로필 | 아직 전 단계 — 사용자 할 일 |

## 2. 초안 파일

| 파일 | 하는 일 |
|---|---|
| `apps/ecoquest-app/www/ad-reward.js` | **설정 한 곳(`AD_REWARD`)** + '광고 보고 포인트 받기' 카드 + 시청·적립 흐름. `enabled:false` 동안 아무것도 안 함 |
| `apps/ecoquest-app/www/main.js` | 미션 목록 패널 맨 위에 카드 한 줄 붙이는 import·호출 (2곳, 기존 로직 변화 없음) |
| `apps/ecoquest-app/www/index.html` | `main.js?v=54` → `v=55` (캐시 갱신용 한 글자) |
| `apps/ecoquest-app/admob-prep/app-ads.txt` | 홈페이지 루트 한 줄(초안 보관). **배포 완료** → `ecoquest/app-ads.txt` |
| `apps/ecoquest-app/admob-prep/api/pposong-ad-reward.js` | 서버 적립 API 초안. **아직 `ecoquest/api/` 로 복사·배포하지 않음** (플러그인·1.0.4 작업 때 배포) |
| `apps/ecoquest-app/admob-prep/README.md` | 이 문서 |

## 3. 설계안 (최소 1안)

| 항목 | 값 | 비고 |
|---|---|---|
| 자리 | **미션 목록 패널 맨 위** 카드 — `📺 광고 보고 포인트 받기` | 메뉴 4개(미션·가방·지갑·안내)를 5개로 늘리지 않음. 지갑(전자영수증)은 건드리지 않음 |
| 버튼 | `광고 보고 5P 받기` (로그인 전 `🔐 로그인하고 광고 보기`) | 로그인 계정(`users/{uid}.point`)에만 쌓음. 게스트(익명) 불가 |
| 1회 보상 | **5P 확정** — 미션 기본 5P · 광고 시청 2배 시 총 10P | 추정: eCPM 8~12달러(한국 모바일게임 보상형 동영상, 2024 Q4 Appodeal) → 1회 약 12~17원. 5P(5원 상당)는 그 절반 이하 |
| 하루 한도 | **5회 = 최대 25P 확정** | 하루 경계는 한국 시간 자정. 서버가 최종 판정 |
| 받는 조건 | `showRewardVideoAd()` 가 **보상으로 끝났을 때만** | 닫기만 하면(`REWARDED_AD_CANCELLED`) 적립 없음 → "광고를 끝까지 보면 포인트를 받을 수 있어요." |
| 적립 | 서버 `/api/pposong-ad-reward` 트랜잭션 | 클라이언트는 포인트를 직접 쓰지 않음(미션 인증과 같은 원칙). `claimId` 로 같은 시청 두 번 적립 방지 |
| 광고 없음/오류 | "지금은 광고를 불러올 수 없어요. 잠시 뒤 다시 시도해 주세요." | 실패해도 앱은 그대로, 버튼만 복구 |
| 광고는 봤는데 적립 응답 실패 | 기기에 `pending` 기록 → 다음에 카드 열 때/누를 때 자동 재요청 | 서버 `claimId` 중복 제거로 이중 적립 없음 |
| 아동 대상·동의 | `initialize({ tagForChildDirectedTreatment:true })` · `prepareRewardVideoAd({ npa:true })` · 필요 시 UMP `requestConsentInfo` → `showConsentForm` | 만 14세 미만 이용 앱 → 아동 대상(TFCD TRUE)·비개인화 광고만. **ATT/IDFA 요청 없음** |
| 추정 CO₂ 표시 | 포인트 화면(내 포인트·광고 카드)에 `추정 ○○g CO₂e` 병기 | 환산 계수는 확정 전 — 기존 미션 `estimatedCo2`·0.59gCO₂e/건(한국환경공단 공개 기준, 참고)처럼 근거를 밝히고 '추정' 라벨 |
| 오늘 횟수 표시 | 카드에 `내 포인트 1,230P · 오늘 2/5번 받았어요` | 서버 `peek` 로 맞추고, 서버 없으면 기기 기록만 표시 |

숫자는 모두 `www/ad-reward.js` 의 `AD_REWARD` 한 객체에 있고, 서버 초안은 맨 위 `REWARD` 를 같은 값으로 맞춥니다.

**미션 인증 포인트(①)** 는 이번 초안에 넣지 않았습니다. 2026-12-27 **미션 기본 5P**로 확정됐고(광고 시청 2배 시 총 10P), 서버 `ecoquest/api/pposong-verify.js` 트랜잭션에서 `point: F.increment(5)` 한 줄과 `missionLogs.point=5` 를 바꾸는 작업은 1.0.4 때 플러그인·서버 배포와 함께 합니다. 그 전까지는 인증 성공 시 포인트 0.

## 4. 남은 사용자 할 일 (AdMob·스토어)

> 2026-12-27 기준 — 앱 2개 등록·보상형 단위 2개 생성·`app-ads.txt` 배포는 끝났습니다. 아래만 남았습니다.

1. **결제(지급) 프로필** — AdMob > 결제: 사업자(에코퀘스트코리아) 정보·주소·세금·AdSense 연결. (이미 만든 `491-681-2020` 고객 ID에 연결)
2. **AdMob app-ads.txt 확인** — AdMob > 앱 > app-ads.txt 에서 '확인됨'이 되는지 지켜봅니다(며칠 걸릴 수 있음). Play Console·App Store Connect 의 개발자 웹사이트가 `eco-quest.kr` 인지 확인합니다.
3. **iOS ATT 문구 — 없음**: 만 14세 미만 이용 앱으로 아동 대상·비개인화 광고만 쓰므로 ATT 팝업을 띄우지 않습니다. `NSUserTrackingUsageDescription` 을 넣지 않습니다(넣어도 ATT 요청을 하지 않음).
4. **정책 확인 — 확정**: 아동 대상 — `tagForChildDirectedTreatment:true`, `npa:true`, 맞춤 광고·IDFA/ATT 미사용(아래 §6).
5. **AdMob 콘솔 타깃 설정** — 앱 > 타깃 설정에서 아동 대상(TFCD)을 콘솔에서도 맞춥니다. (앱 코드의 `initialize({tagForChildDirectedTreatment:true})` 와 함께 적용)

## 5. 붙이는 순서 (사용자 승인 뒤 개발)

```bash
cd apps/ecoquest-app
npm install --save-exact @capacitor-community/admob@9.1.2   # Capacitor 9 대응. iOS 16+, Android API 26+ (현재 앱과 맞음)
npx cap sync
```

1. **Android** — `android/app/src/main/AndroidManifest.xml` 의 `<application>` 안에
   ```xml
   <meta-data android:name="com.google.android.gms.ads.APPLICATION_ID" android:value="@string/admob_app_id" />
   ```
   `android/app/src/main/res/values/strings.xml` 에 (실제 Android 앱 ID)
   ```xml
   <string name="admob_app_id">ca-app-pub-5642056067207123~6638263092</string>
   ```
   SDK(`play-services-ads`)를 따로 추가하지 않습니다(플러그인이 포함, Next-Gen SDK). `variables.gradle` 덮어쓰기도 필요 없음.
2. **iOS** — `ios/App/App/Info.plist` 최상위 `<dict>` 안에 (실제 iOS 앱 ID)
   ```xml
   <key>GADIsAdManagerApp</key><true/>
   <key>GADApplicationIdentifier</key><string>ca-app-pub-5642056067207123~9671620545</string>
   <key>SKAdNetworkItems</key>
   <array><dict><key>SKAdNetworkIdentifier</key><string>cstr6suwn9.skadnetwork</string></dict></array>
   ```
   **`NSUserTrackingUsageDescription` 은 넣지 않습니다** — 아동 대상·비개인화 광고만 쓰고 ATT 팝업(`requestTrackingAuthorization`)을 띄우지 않습니다. SKAdNetwork ID 나머지는 Google iOS 시작 가이드 목록에서 더 넣습니다. 이 프로젝트는 Swift Package Manager 라서 Podfile 수정은 필요 없습니다(`npx cap sync` 가 `Package.swift` 에 플러그인을 넣음).
3. **`www/ad-reward.js`** — **이미 반영**: `appId.android/ios`, `adUnitId.android/ios`, `tagForChildDirectedTreatment:true`, `nonPersonalizedAds:true`. 남은 것은 `enabled:true` 로 바꿔 `testMode:true` 인 실제 기기에서 Google 테스트 광고로 확인(지금은 `enabled:false`, `testMode:true` 유지).
4. **서버** — `admob-prep/api/pposong-ad-reward.js` → `ecoquest/api/pposong-ad-reward.js` 복사·배포. `FIREBASE_SERVICE_ACCOUNT_JSON` 은 기존 함수와 같은 값을 씁니다. 배포 후 `peek` 이 200을 돌려주는지 확인.
5. **확인되면** `testMode:false`, 앱 버전 올려 빌드 — Android `./gradlew bundleRelease`(AAB), iOS Codemagic `ios-appstore` 워크플로(`MARKETING_VERSION` 을 1.0.4로). **광고 SDK가 들어가므로 스토어 업데이트 심사가 새로 필요합니다.**
6. **정식 출시 전 권장** — AdMob 광고 단위 > 서버 사이드 검증(SSV) URL 에 `https://eco-quest.kr/api/pposong-ad-ssv` 등록, Google 서명이 확인된 콜백만 적립하고 클라이언트 신고 경로는 끄기. (SSV 콜백은 실제 광고에서만 오고 테스트 광고는 오지 않습니다.)

## 6. 정책·주의

- **만 14세 미만/아동 — 확정(2026-12-27)**: 뽀송별은 만 14세 미만도 쓰는 앱입니다. Google Play 가족 정책·AdMob 아동 대상 정책에 따라 **`tagForChildDirectedTreatment: true`** 를 `AdMob.initialize()` 로 SDK에 넣고(TFCD TRUE), 모든 광고 요청에 **비개인화 광고(`npa:true`)** 만 씁니다. 맞춤 광고·광고 ID 기반 타깃팅·IDFA/ATT 추적은 쓰지 않습니다. AdMob 콘솔의 타깃 설정도 아동 대상으로 맞춥니다.
- **iOS ATT — 미사용**: ATT 팝업을 띄우지 않으므로 `NSUserTrackingUsageDescription`·`requestTrackingAuthorization()` 을 넣지 않습니다. App Store 개인정보 영양표에는 '사용자 추적'이 아니라 '광고 데이터'로 신고합니다. `www/ad-reward.js` 는 `initialize({ tagForChildDirectedTreatment:true })` 와 `prepareRewardVideoAd({ npa:true })` 만 호출합니다.
- **개인정보처리방침**: `privacy.html` 에 AdMob(Google) 광고 데이터 수집·제3자 제공·국외 이전, 광고 개인정보 설정(`showPrivacyOptionsForm`) 진입점을 추가합니다.
- **Play Console 데이터 보안**: '광고 ID' 항목은 아동 대상·비개인화 설정과 실제 SDK 동작(광고 ID 수집 여부)을 확인한 뒤 신고합니다.
- **광고 정책**: 보상은 사용자가 자발적으로 광고를 끝까지 본 경우에만. 강제·강요 문구, '광고를 안 보면 불이익' 표현 금지. 보상형 광고는 광고임을 알 수 있게('광고 보고' 문구) 표시합니다.
- **포인트 표시**: 포인트 화면에 추정 CO₂ 감축량을 함께 표시합니다 — 환산 계수는 확정 전이므로 '추정·참고' 라벨과 근거(예: 0.59gCO₂e/건, 한국환경공단 공개 기준)를 밝히고, 공식 기준이 아님을 표시합니다.

## 7. 다음 단계와 예상 작업량

| 순서 | 할 일 | 누가 | 상태 |
|---|---|---|---|
| 1 | AdMob 앱 2개 등록 · 보상형 단위 2개 만들기 | 사용자 | ✅ 완료(2026-12-27) |
| 2 | 앱 ID·광고 단위 ID 4개를 `ad-reward.js` 에 반영 · `app-ads.txt` 배포 | 개발(AI) | ✅ 완료(2026-12-27) — 앱은 로컬 초안 |
| 3 | AdMob 결제(지급) 프로필 · 콘솔 타깃 설정(아동 대상) | 사용자 | 남음(§4) |
| 4 | 플러그인 설치·native 설정(앱 ID 2개, ATT 없음)·서버 함수 배포·미션 5P 반영 | 개발(AI) | 승인 뒤 — 40~60분 |
| 5 | 테스트 광고로 실기기 확인(Android·iOS) → `testMode:false` | 개발 + 사용자 확인 | 30~60분 |
| 6 | 1.0.4 빌드·스토어 제출(Android AAB·iOS Codemagic) — 오토 3종·CO₂ 표시 포함 | 개발 준비 → 사용자 제출 | 반나절 |
| 별도 | 2단계 포인트 교환 — 기프티쇼 비즈 오픈 API 연동·예산 상한(§9) | 개발(AI) | 설계 확정, 개발 전 |

## 8. 1.0.4 반영 대상 메모 — 오토(방치형) 3종 · 추정 CO₂ 표시

2026-12-27 사용자 확정. 이번 초안(`www/ad-reward.js`)에는 넣지 않았고 1.0.4 빌드 때 함께 작업합니다.

| 항목 | 내용 | 메모 |
|---|---|---|
| 자동 수확 부스트 | 별(밭) 수확을 일정 시간 자동으로 — 부스트 아이템/포인트로 켜기 | 포인트가 쓰이는 곳(앱 안 상점 아이템 전용) |
| 토끼 자동 산책 | 토끼가 알아서 산책하는 방치형 기능 | 켜 둔 시간·보상·포인트 소모 여부는 1.0.4 설계 때 확정 |
| 미션 보상 2배 | 미션 기본 5P → 광고 시청 2배 시 총 10P | `www/ad-reward.js` 의 `pointsPerAd:5`(광고 1회 추가 5P)·`dailyLimit:5` 와 같은 값. 서버 `REWARD` 도 동일 |
| 추정 CO₂ 감축량 표시 | 포인트 화면·광고 카드에 `추정 ○○g CO₂e` 함께 표시 | 환산 계수 확정 전 — '추정·참고' 라벨, 근거(0.59gCO₂e/건, 한국환경공단 공개 기준) 표기 |

## 9. 2단계 — 포인트 교환(기프티쇼 비즈 오픈 API) 적자 방지 안전장치 (2026-12-27 확정)

포인트는 1단계(앱 안 상점 아이템)에 이어 2단계에서 **기프티쇼 비즈 오픈 API**로 기프티콘 교환을 붙입니다. 아래는 사용자 확정 원칙이고, 숫자 기준(기본값)은 운영하며 조정합니다.

| 항목 | 확정 내용 | 서버 구현 메모 |
|---|---|---|
| 충전 방식 | **비즈머니 선충전 차감** — 미리 충전해 둔 비즈머니에서 교환 때마다 차감 | 충전 잔액·차감 내역을 서버 장부(`exchangeLedger`)에 기록, 잔액 부족 시 발급 중단 |
| 쿠폰 유효기간 | **API 쿠폰 유효기간 30일 고정 — 연장·환불 불가** | 교환 전 '30일 안에 사용 · 연장/환불 불가' 안내 고지. 만료돼도 비즈머니는 이미 차감된 것으로 예산에 반영 |
| 예산 한도 | **광고 실측 수익으로 쌓인 예산 한도 안에서만** 교환 버튼이 열리고 발급 | 서버가 **일 상한·월 상한**을 확인: 한도 = 누적 실측 광고 수익(AdMob 보고서) − 이미 차감한 비즈머니. 한도에 닿으면 교환 버튼을 닫고 '오늘/이번 달 교환이 마감됐어요' 안내. 클라이언트가 아니라 서버(/api)가 최종 판정 |
| 실측 단가 연동 | 실측 광고 단가가 내려가면 **포인트 지급량(기본 5P / 2배 10P)을 즉시 낮춤** | AdMob 보고서의 실측 수익(7일 이동평균, 1회 시청당 원화 환산)을 주 1회 확인. 아래 조정 기준에 닿으면 `AD_REWARD.pointsPerAd` 와 서버 `REWARD.pointsPerAd` 를 같은 값으로 바로 내림(이미 쌓인 포인트는 소급 차감하지 않고 이후 지급분부터 적용) |

### 실측 단가 조정 기준 (기본값 — 운영하며 조정)

| 1회 시청 실측 수익(7일 평균) | 조치 |
|---|---|
| 지급 포인트 상당액(5P=5원)의 **2배 이상**(≥10원) | 기본 유지 — 미션 5P · 광고 2배 10P, 하루 5회 |
| **5원 이상 ~ 10원 미만** | 지급 하향 — 광고 보상 5P → 3P(미션 5P → 총 8P)로 즉시 내림. 교환 상한도 실측 수익 비례 |
| **5원 미만** | 지급 중지 — 광고 보상 0P(카드 숨김) 또는 1P. 교환 버튼 닫음 |
| 실측 데이터 없음(신규) | 보수적으로 낮은 기본값(광고 2P)으로 시작, 데이터 쌓이면 올림 |

원칙: **적자 방지가 먼저** — 지급 포인트의 원화 가치(5P=5원 상당 기준) + 교환 수수료·운영비가 실측 광고 수익을 넘지 않는 범위에서만 지급·교환을 엽니다.
