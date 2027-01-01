#!/usr/bin/env bash
# 拾遗控制台 · Android（10+）打包脚本
# 独立产品线：只打包 console/web 静态界面 + 极简 WebView 壳；产物进入 release/console/<版本>/
set -euo pipefail

CONSOLE_DIR="$(cd "$(dirname "$0")/.." && pwd)"
ROOT="$(cd "$CONSOLE_DIR/.." && pwd)"

NODE_BIN="${NODE_BIN:-$(command -v node || true)}"
if [ -z "$NODE_BIN" ] && [ -x "$ROOT/.runtime/node" ]; then
  NODE_BIN="$ROOT/.runtime/node"
fi
if [ -z "$NODE_BIN" ]; then
  echo "需要 Node.js 20+；未找到 node，也未找到 .runtime/node。" >&2
  exit 1
fi
export PATH="$(dirname "$NODE_BIN"):$PATH"

VERSION="${VERSION:-$("$NODE_BIN" -p "require('$CONSOLE_DIR/package.json').version")}"
VERSION_CODE="${VERSION_CODE:-1}"
APP_NAME="拾遗控制台"
OUT_DIR="$ROOT/release/console/$VERSION"

SDK_ROOT="${ANDROID_SDK_ROOT:-${ANDROID_HOME:-/tmp/android-setup/sdk}}"
BUILD_TOOLS="$SDK_ROOT/build-tools/34.0.0"
ANDROID_JAR="$SDK_ROOT/platforms/android-34/android.jar"

if [ -z "${JAVA_HOME:-}" ]; then
  for candidate in /tmp/android-setup/jdk17/*/Contents/Home /tmp/android-setup/jdk/*/Contents/Home; do
    if [ -x "$candidate/bin/javac" ]; then
      export JAVA_HOME="$candidate"
      break
    fi
  done
fi
if [ -z "${JAVA_HOME:-}" ] || [ ! -x "$JAVA_HOME/bin/javac" ]; then
  echo "找不到 JDK 17。请设置 JAVA_HOME（例如 /tmp/android-setup/jdk17/.../Contents/Home）。" >&2
  exit 1
fi
export PATH="$JAVA_HOME/bin:$PATH"

if [ ! -x "$BUILD_TOOLS/aapt2" ] || [ ! -f "$ANDROID_JAR" ]; then
  echo "找不到 Android SDK 34。请设置 ANDROID_SDK_ROOT，或放到 /tmp/android-setup/sdk。" >&2
  exit 1
fi

STAGE="$(mktemp -d "${TMPDIR:-/tmp}/shiyi-console-android.XXXXXX")"
cleanup() {
  if [ "${CONSOLE_KEEP_STAGE:-0}" = "1" ]; then
    echo "保留临时目录：$STAGE"
  else
    rm -rf "$STAGE"
  fi
}
trap cleanup EXIT

echo "打包版本：${VERSION}（${APP_NAME} · Android，versionCode ${VERSION_CODE}）"

echo "[1/5] 同步 Web 资源"
mkdir -p "$STAGE/assets" "$STAGE/build/classes" "$STAGE/build/dex"
cp -R "$CONSOLE_DIR/web/." "$STAGE/assets/"
find "$STAGE/assets" -name ".DS_Store" -delete

echo "[2/5] 编译资源与清单"
"$BUILD_TOOLS/aapt2" compile --dir "$CONSOLE_DIR/android/res" -o "$STAGE/build/res.zip"
"$BUILD_TOOLS/aapt2" link \
  -o "$STAGE/build/app-unsigned.apk" \
  -I "$ANDROID_JAR" \
  --manifest "$CONSOLE_DIR/android/AndroidManifest.xml" \
  -A "$STAGE/assets" \
  --min-sdk-version 29 \
  --target-sdk-version 34 \
  --version-code "$VERSION_CODE" \
  --version-name "$VERSION" \
  "$STAGE/build/res.zip"

echo "[3/5] 编译 Java 并生成 dex"
javac -source 8 -target 8 -Xlint:-options \
  -bootclasspath "$ANDROID_JAR:$BUILD_TOOLS/core-lambda-stubs.jar" \
  -d "$STAGE/build/classes" "$CONSOLE_DIR"/android/src/com/shiyi/console/*.java
"$BUILD_TOOLS/d8" --lib "$ANDROID_JAR" --min-api 29 --output "$STAGE/build/dex" \
  "$STAGE"/build/classes/com/shiyi/console/*.class
(cd "$STAGE/build" && zip -q -j app-unsigned.apk dex/classes.dex)
"$BUILD_TOOLS/zipalign" -f -p 4 "$STAGE/build/app-unsigned.apk" "$STAGE/build/app-aligned.apk"

echo "[4/5] 签名 APK"
mkdir -p "$CONSOLE_DIR/android/keys" "$OUT_DIR"
KEYSTORE="$CONSOLE_DIR/android/keys/console-release.jks"
KEY_ALIAS=shiyi-console
KEY_PASS=shiyi123456
if [ ! -f "$KEYSTORE" ]; then
  keytool -genkeypair -v -keystore "$KEYSTORE" -alias "$KEY_ALIAS" \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass "$KEY_PASS" -keypass "$KEY_PASS" \
    -dname "CN=ShiyiConsole, OU=Shiyi, O=Shiyi, L=Beijing, ST=Beijing, C=CN" >/dev/null 2>&1
fi
APK_OUT="$OUT_DIR/${APP_NAME}-${VERSION}-android.apk"
"$BUILD_TOOLS/apksigner" sign \
  --ks "$KEYSTORE" \
  --ks-pass "pass:$KEY_PASS" \
  --key-pass "pass:$KEY_PASS" \
  --v1-signing-enabled true \
  --v2-signing-enabled true \
  --v3-signing-enabled true \
  --v4-signing-enabled false \
  --out "$APK_OUT" \
  "$STAGE/build/app-aligned.apk"

echo "[5/5] 校验 APK"
"$BUILD_TOOLS/apksigner" verify --verbose "$APK_OUT" | head -8
"$BUILD_TOOLS/aapt2" dump badging "$APK_OUT" | head -6
echo "完成：$APK_OUT"
