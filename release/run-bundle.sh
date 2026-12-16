#!/bin/sh
cd /workspace/apps/ecoquest-app/android
export JAVA_HOME=/workspace/work/tools/jdk-21.0.13.1+2
export ANDROID_HOME=/workspace/work/tools/android-sdk
export ANDROID_SDK_ROOT=/workspace/work/tools/android-sdk
export GRADLE_USER_HOME=/workspace/work/tools/gradle-home
D=/workspace/work/tools/gradle-home/wrapper/dists/gradle-9.8.2-all/5xecsnx1v1ypz0za8yyzm2yym/gradle-9.8.2
exec sh "$D/bin/gradle" bundleRelease --offline --console=plain --max-workers=3 \
  -Dorg.gradle.jvmargs="-Xmx1300m -XX:MaxMetaspaceSize=512m -XX:ReservedCodeCacheSize=160m" \
  -Dorg.gradle.internal.instrumentation.agent=false -x lintVitalRelease
