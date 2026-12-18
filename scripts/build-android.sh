#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

NODE_BIN="${NODE_BIN:-$(command -v node || true)}"
if [ -z "$NODE_BIN" ] && [ -x "$PWD/.runtime/node" ]; then
  NODE_BIN="$PWD/.runtime/node"
fi
if [ -z "$NODE_BIN" ]; then
  echo "需要 Node.js 20+；未找到 node，也未找到 .runtime/node。"
  exit 1
fi
export PATH="$(dirname "$NODE_BIN"):$PATH"

SDK_ROOT="${ANDROID_SDK_ROOT:-${ANDROID_HOME:-/tmp/android-setup/sdk}}"
JAVA_HOME="${JAVA_HOME:-/tmp/android-setup/jdk/Contents/Home}"
BUILD_TOOLS="$SDK_ROOT/build-tools/34.0.0"
ANDROID_JAR="$SDK_ROOT/platforms/android-34/android.jar"
export JAVA_HOME
export PATH="$JAVA_HOME/bin:$PATH"

if [ ! -x "$BUILD_TOOLS/aapt2" ] || [ ! -f "$ANDROID_JAR" ]; then
  echo "找不到 Android SDK 34。请安装后设置 ANDROID_SDK_ROOT，或放到 /tmp/android-setup/sdk。"
  echo "需要的组件：platforms;android-34  build-tools;34.0.0"
  exit 1
fi

echo "[1/6] 运行冒烟测试并构建 Web 产物"
"$NODE_BIN" scripts/smoke.mjs
"$NODE_BIN" node_modules/vite/bin/vite.js build

echo "[2/6] 同步 Web 资源到 Android assets"
rm -rf android/assets
mkdir -p android/assets
cp -R dist/. android/assets/
find android/assets -name ".DS_Store" -delete

echo "[3/6] 编译资源与清单"
rm -rf android/build
mkdir -p android/build/classes android/build/dex
"$BUILD_TOOLS/aapt2" compile --dir android/res -o android/build/res.zip
"$BUILD_TOOLS/aapt2" link \
  -o android/build/app-unsigned.apk \
  -I "$ANDROID_JAR" \
  --manifest android/AndroidManifest.xml \
  -A android/assets \
  --min-sdk-version 29 \
  --target-sdk-version 34 \
  --version-code 5 \
  --version-name 1.0.4 \
  android/build/res.zip

echo "[4/6] 编译 Java 并生成 dex"
javac -source 8 -target 8 -Xlint:-options \
  -bootclasspath "$ANDROID_JAR:$BUILD_TOOLS/core-lambda-stubs.jar" \
  -d android/build/classes android/src/com/shiyi/wrongbook/*.java
"$BUILD_TOOLS/d8" --lib "$ANDROID_JAR" --min-api 29 --output android/build/dex \
  android/build/classes/com/shiyi/wrongbook/*.class
(cd android/build && zip -q -j app-unsigned.apk dex/classes.dex)
"$BUILD_TOOLS/zipalign" -f -p 4 android/build/app-unsigned.apk android/build/app-aligned.apk

echo "[5/6] 签名 APK"
mkdir -p android/keys release
KEYSTORE=android/keys/shiyi-release.jks
if [ ! -f "$KEYSTORE" ]; then
  keytool -genkeypair -v -keystore "$KEYSTORE" -alias shiyi \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass shiyi123456 -keypass shiyi123456 \
    -dname "CN=Shiyi, OU=Shiyi, O=Shiyi, L=Beijing, ST=Beijing, C=CN" >/dev/null 2>&1
fi
"$BUILD_TOOLS/apksigner" sign \
  --ks "$KEYSTORE" \
  --ks-pass pass:shiyi123456 \
  --key-pass pass:shiyi123456 \
  --v1-signing-enabled true \
  --v2-signing-enabled true \
  --v3-signing-enabled true \
  --out "release/拾遗错题本-1.0.4-android.apk" \
  android/build/app-aligned.apk

echo "[6/6] 校验 APK"
"$BUILD_TOOLS/apksigner" verify --verbose "release/拾遗错题本-1.0.4-android.apk"
"$BUILD_TOOLS/aapt2" dump badging "release/拾遗错题本-1.0.4-android.apk" | head -6
mkdir -p v1.0.4
cp "release/拾遗错题本-1.0.4-android.apk" v1.0.4/
echo "完成：release/拾遗错题本-1.0.4-android.apk"
echo "      v1.0.4/拾遗错题本-1.0.4-android.apk"
