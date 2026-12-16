# 뽀송별 앱 껍데기 (EcoQuest / eco-quest.kr)

Capacitor 9 기반 하이브리드 앱입니다. **https://eco-quest.kr/game/** 을 WebView로 띄우고, 스토어 제출에 필요한 껍데기(아이콘·스플래시·권한·뒤로가기·오프라인 안내)를 갖췄습니다.

- 앱 이름: **뽀송별**
- 패키지 / 번들 ID: **`kr.ecoquest.app`** ← 최초 배포 후에는 변경 불가
- 버전: 1.0.0 (versionCode 1)
- 빌드 결과물: `dist/ecoquest-pposong-1.0-debug.apk` (5.5MB, 디버그) / **`release/ecoquest-pposong-1.0-release.aab` (2.0MB, 업로드 키 서명 완료)**

```
apps/ecoquest-app/
├─ capacitor.config.json      앱 설정(주소·플러그인·플랫폼별 옵션)
├─ assets/                    아이콘·스플래시 원본(사이트 /icons/icon-512.png 기반)
├─ www/                       로컬 폴백(오프라인 error.html)
├─ scripts/customize-native.py  플랫폼 재생성 후 네이티브 설정 재적용
├─ android/                   안드로이드 프로젝트 (빌드 검증 완료)
├─ ios/                       iOS 프로젝트 (Xcode 필요, 미빌드)
└─ dist/                      빌드 산출물
```

---

## 1. 설정 요약 (`capacitor.config.json`)

> 2026-12-16: 사이트 첫 화면이 회사 홈페이지가 되면서 앱이 여는 주소를 `https://eco-quest.kr/game/` 으로 옮겼습니다.
> 앱은 홈페이지를 거치지 않고 게임으로 시작합니다. 설정을 바꾼 뒤에는 `npx cap sync` 로 네이티브 사본을 다시 만들어 주세요.

```json
{
  "appId": "kr.ecoquest.app",
  "appName": "뽀송별",
  "webDir": "www",
  "server": {
    "url": "https://eco-quest.kr/game/",  // 앱은 게임 화면으로 바로 시작 (2026-12-16 홈페이지는 / 로 분리)
    "androidScheme": "https",
    "cleartext": false,
    "errorPath": "error.html",          // 오프라인 시 로컬 안내 화면
    "allowNavigation": ["eco-quest.kr", "accounts.google.com", "*.googleapis.com",
                        "ecoquest-c6380.firebaseapp.com", "*.firebaseapp.com", "..."]
  },
  "android": { "allowMixedContent": false, "captureInput": true }
}
```

**`server.url` 방식의 의미**: 사이트를 고치면 앱도 즉시 최신이 됩니다(스토어 재심사 불필요). 대신 첫 실행에 네트워크가 필요하고, 오프라인일 때는 `www/error.html`이 뜹니다. 번들에 웹앱을 넣는 방식(`webDir`에 실제 사이트 복사)으로 바꾸면 오프라인 실행은 되지만, 업데이트마다 앱 심사를 다시 받아야 합니다.

---

## 2. 3D(WebGL) 대응 — 네이티브 설정

| 항목 | 설정 | 이유 |
|---|---|---|
| 하드웨어 가속 | `android:hardwareAccelerated="true"` + `setLayerType(LAYER_TYPE_HARDWARE)` | WebGL 캔버스는 하드웨어 가속이 꺼지면 소프트웨어 렌더링으로 떨어져 매우 느려짐 |
| 화면 방향 | `android:screenOrientation="portrait"` | 사이트가 세로 기준(`manifest.orientation: portrait`) |
| 확대/축소 | `setSupportZoom(false)`, `setBuiltInZoomControls(false)`, `setUseWideViewPort(false)` | 핀치 확대가 게임 드래그 조작과 충돌 |
| 자동재생 | `setMediaPlaybackRequiresUserGesture(true)` | '음악 켜기' 버튼을 누른 뒤에만 재생(스토어 정책·사용자 기대) |
| 로컬 저장 | `setDomStorageEnabled(true)` | 가방·꾸미기 설정이 localStorage에 저장됨 |
| 위치 | `setGeolocationEnabled(false)` | 서비스가 위치를 쓰지 않음 → 권한·개인정보 부담 제거 |
| 파일 접근 | `setAllowFileAccess(false)`, `setAllowContentAccess(false)` | 공격면 축소 |
| 뒤로가기 | `onBackPressed()` → 웹 히스토리 back, 없으면 `moveTaskToBack` | 게임 안에서 뒤로가기가 앱을 바로 닫지 않도록 |
| 평문통신 | `usesCleartextTraffic="false"` | HTTPS만 허용 |

**고해상도 기기 주의(권장 사항)**: 사이트 엔진은 `devicePixelRatio`를 그대로 사용합니다. 3~4배 화면에서 발열이 크면, 사이트에서 캔버스 해상도를 `Math.min(devicePixelRatio, 2)`로 제한하는 한 줄 수정이 효과적입니다. (사이트 수정은 이 작업 범위 밖)

---

## 3. 구글 로그인 — 커스텀 탭 + 딥링크 브리지 (구현 완료, 2026-12-11)

구글은 앱 안의 **임베디드 웹뷰에서 OAuth를 `disallowed_useragent`로 차단**합니다. 그래서 앱(웹뷰)에서는 로그인을 웹뷰 안에서 하지 않고, **크롬 커스텀 탭**에서 처리한 뒤 결과를 딥링크로 앱에 돌려줍니다. OAuth 클라이언트 ID가 없어도 동작합니다(웹 Firebase 설정 그대로 사용).

### 동작 순서
1. 사이트의 로그인 버튼 → `game/data.js`의 `login()` 이 앱 껍데기인지 확인(`window.Capacitor` / UA의 `PposongApp/1.0`).
2. 앱이면 `@capacitor/browser` 플러그인으로 `https://eco-quest.kr/app-auth.html?app=1&state=<난수>` 를 **커스텀 탭**으로 엽니다(웹뷰는 벗어나지 않음 → 게임 화면 상태 유지).
3. `app-auth.html`(크롬에서 실행) → Firebase `signInWithRedirect` → 구글이 정상 허용.
4. 인증이 끝나면 그 페이지가 `kr.ecoquest.app://auth?id_token=...&state=...` 로 앱을 다시 부릅니다. (자동 이동이 막히면 "뽀송별 앱으로 돌아가기" 버튼이 뜬다.)
5. `MainActivity.onNewIntent` 가 딥링크를 받아 웹뷰에 값을 넣고(`window.__pposongAuthQueue` / `__pposongAuthHandle`), `game/data.js`의 `completeAppLogin()` 이 `signInWithCredential(GoogleAuthProvider.credential(idToken))` 로 **웹뷰의 Firebase 세션**을 만듭니다. 세션은 앱을 다시 켜도 유지됩니다.

- 상태값(`state`)은 로그인을 시작할 때 앱이 만들고 돌아온 값과 비교합니다 → 다른 앱이 딥링크로 남의 계정을 넣는 것을 막습니다.
- 같은 토큰이 여러 번 전달돼도 한 번만 처리합니다.
- 웹브라우저 사용자는 기존 `signInWithPopup` 그대로입니다.

### 서버/콘솔 설정 — 추가로 할 일 없음
- Firebase 승인된 도메인에 `eco-quest.kr` 이 이미 있어서 콘솔 작업이 필요 없습니다.
- 구글 로그인용 Android OAuth 클라이언트(패키지 + SHA-1)는 **이 방식에서는 필요하지 않습니다**. (나중에 네이티브 Google Sign-In 으로 바꿀 때만 필요)

### 딥링크 확인 방법(개발용)
```bash
# 앱이 깔린 기기에서 로그인 복귀를 흉내낼 때
adb shell am start -a android.intent.action.VIEW \
  -d "kr.ecoquest.app://auth?id_token=테스트토큰&state=테스트"
```

### 대안(참고): 네이티브 Google Sign-In
앱 전체가 원격 웹페이지라 네이티브로 로그인해도 결국 웹뷰 세션에 토큰을 넘기는 같은 브리지가 필요합니다. 그 경우 `@capacitor-firebase/authentication` + Firebase `google-services.json` + OAuth 클라이언트 ID가 추가로 필요합니다.

> SHA-1 얻기(디버그): `cd android && ./gradlew signingReport` — 릴리스 키의 SHA-1도 함께 등록해야 스토어 배포본에서 로그인이 됩니다. 지금 방식은 SHA-1 등록 없이도 동작합니다.

### (C) 서버 리다이렉트 — 웹만 수정
`signInWithRedirect` + `getRedirectResult`만 쓰고 앱에서는 **시스템 브라우저**(Safari/Chrome)로 로그인 후 세션 이전. 구현이 번거롭고 세션 이전이 불안정해 권장하지 않음.

---

## 4. 빌드 방법

### 안드로이드 (검증 완료)

이 작업 환경에서 JDK 21 + Android SDK(platform 37, build-tools 36/37) + Gradle 9.8.2로 **디버그 APK 빌드 성공**.

```bash
cd apps/ecoquest-app
export JAVA_HOME=<JDK 21 경로>
export ANDROID_HOME=<Android SDK 경로>
echo "sdk.dir=$ANDROID_HOME" > android/local.properties
cd android && ./gradlew assembleDebug
# 결과: android/app/build/outputs/apk/debug/app-debug.apk
```

일반 PC에서의 최소 요구사항: **JDK 21**, **Android Studio**(SDK Platform 37, Build-Tools 36+), Node 22+.

### iOS (Mac 필요)

```bash
cd apps/ecoquest-app
npm install          # capacitor/ios 포함
npx cap sync ios
npx cap open ios     # Xcode 열림
# Xcode: Signing & Capabilities → Team 선택 → 실기기 또는 시뮬레이터 실행
# 배포: Product > Archive > Distribute App > App Store Connect
```
- Xcode 26 이상, iOS 15+ 배포 타깃
- 첫 실행 시 SPM 패키지(`Package.swift`) 해석에 네트워크가 필요합니다

---

## 5. 스토어 업로드용 서명 (대표님 계정 필요)

### Android — 업로드 키 만들기 (한 번만)
```bash
keytool -genkeypair -v -keystore ecoquest-upload.jks -alias ecoquest \
        -keyalg RSA -keysize 2048 -validity 10000
# 비밀번호·별칭은 vault에 보관 권장 (분실 시 앱 업데이트 불가)
```
- Play Console은 **AAB**를 받습니다: `./gradlew bundleRelease`
- `android/keystore.properties`(git 제외)에 비밀번호를 두고 `app/build.gradle`에서 읽도록 설정
- Play Console → 앱 → 설정 → **앱 무결성 → 앱 서명**에서 업로드 키 등록

### iOS
- Apple Developer 계정의 배포 인증서/프로비저닝은 Xcode가 자동 관리(`Automatically manage signing`)
- App Store Connect에 앱 레코드 생성 후 업로드

---

## 6. 재생성 절차 (플랫폼을 지웠다 다시 만들 때)

```bash
npx cap add android && npx cap add ios
python3 scripts/customize-native.py        # MainActivity·Manifest·세로고정 재적용
npx capacitor-assets generate --android --ios   # 아이콘·스플래시 재생성
npx cap copy android
```

---

## 7. 아직 안 된 것 (사이트 소스/계정 필요)

- [x] 구글 로그인 웹뷰 대응 (3번) — 커스텀 탭 + 딥링크 브리지 구현 (2026-12-11)
- [ ] Apple로 로그인 추가 (4.8)
- [ ] 앱 내 계정 삭제 메뉴 (5.1.1(v))
- [ ] 푸시 알림(선택) — FCM 프로젝트 설정 + `google-services.json`
- [ ] 사이트 `index.html`에 manifest 링크·서비스워커 등록(있으면 오프라인 캐시도 개선됨)
- [x] 릴리스 서명키 생성·AAB 빌드 (2026-12-11, `release/릴리스-빌드-안내.md` 참고)
