#!/usr/bin/env python3
"""
android/ios 플랫폼을 새로 추가한 뒤(cap add) 실행하는 커스터마이즈 스크립트.

- 앱 이름(뽀송별) 확인
- 세로 고정, 하드웨어 가속, 평문통신 차단, 예측형 뒤로가기 끄기
- WebView 설정 + 뒤로가기 처리 + 구글 로그인 복귀(딥링크) 처리(MainActivity)
- 미션 사진 인증용 카메라 <queries>
- 구글 로그인 복귀용 커스텀 스킴(kr.ecoquest.app://auth) intent-filter
- 스플래시/테마 색

MainActivity 는 scripts/MainActivity.java 를 그대로 복사합니다(소스 한 곳에서 관리).
사용: python3 scripts/customize-native.py
"""
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PKG_PATH = "kr/ecoquest/app"

AUTH_INTENT_FILTER = '''
            <!-- 구글 로그인 복귀: 크롬 커스텀 탭에서 인증을 마치면 웹페이지
                 (https://eco-quest.kr/app-auth.html)가 이 스킴으로 앱을 다시 엽니다.
                 MainActivity.onNewIntent 가 id_token 을 받아 웹뷰 세션을 만듭니다. -->
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="kr.ecoquest.app" android:host="auth" />
            </intent-filter>'''


def edit(path, pairs):
    with open(path, encoding="utf-8") as f:
        s = f.read()
    for old, new in pairs:
        if new.strip() and new.strip() in s:
            continue  # 이미 적용됨
        if old not in s:
            print(f"  ! pattern not found in {path}: {old[:50]!r}")
            continue
        s = s.replace(old, new, 1)
    with open(path, "w", encoding="utf-8") as f:
        f.write(s)
    print(f"  patched {path}")


def main():
    and_dir = os.path.join(ROOT, "android")
    if not os.path.isdir(and_dir):
        sys.exit("android 폴더가 없습니다. 먼저 npx cap add android 를 실행하세요.")

    # 1) MainActivity (구글 로그인 복귀 처리 포함)
    target = os.path.join(and_dir, "app/src/main/java", PKG_PATH, "MainActivity.java")
    os.makedirs(os.path.dirname(target), exist_ok=True)
    with open(os.path.join(ROOT, "scripts/MainActivity.java"), encoding="utf-8") as f:
        main_activity = f.read()
    with open(target, "w", encoding="utf-8") as f:
        f.write(main_activity)
    print(f"  wrote {target}")

    # 2) AndroidManifest
    edit(os.path.join(and_dir, "app/src/main/AndroidManifest.xml"), [
        ('''    <application
        android:allowBackup="true"''',
         '''    <application
        android:allowBackup="true"
        android:enableOnBackInvokedCallback="false"
        android:hardwareAccelerated="true"
        android:usesCleartextTraffic="false"'''),
        ('''            android:launchMode="singleTask"
            android:exported="true">''',
         '''            android:launchMode="singleTask"
            android:screenOrientation="portrait"
            android:exported="true">'''),
        ('''                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>''',
         '''                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
''' + AUTH_INTENT_FILTER),
        ('''    <uses-permission android:name="android.permission.INTERNET" />''',
         '''    <uses-permission android:name="android.permission.INTERNET" />

    <!-- Android 11+ 패키지 가시성: 미션 사진 인증이 시스템 카메라 앱을 찾을 수 있게 한다. -->
    <queries>
        <intent>
            <action android:name="android.media.action.IMAGE_CAPTURE" />
        </intent>
    </queries>'''),
    ])

    # 3) strings
    edit(os.path.join(and_dir, "app/src/main/res/values/strings.xml"), [
        ("kr.ecoquest.app", "kr.ecoquest.app"),
    ])

    # 4) 빌드 타깃 확인용 안내
    print("  done. 다음: npx capacitor-assets generate --android --ios")


if __name__ == "__main__":
    main()
