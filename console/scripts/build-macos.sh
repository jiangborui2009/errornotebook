#!/usr/bin/env bash
# 拾遗控制台 · macOS（Intel x64）打包脚本
# 独立产品线：只打包 Electron 壳 + console/web 静态界面；产物进入 release/console/<版本>/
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
export ELECTRON_MIRROR="${ELECTRON_MIRROR:-https://npmmirror.com/mirrors/electron/}"

VERSION="${VERSION:-$("$NODE_BIN" -p "require('$CONSOLE_DIR/package.json').version")}"
APP_NAME="拾遗控制台"
OUT_DIR="$ROOT/release/console/$VERSION"
PACKAGER="$ROOT/node_modules/@electron/packager/bin/electron-packager.js"
if [ ! -f "$PACKAGER" ]; then
  echo "找不到 electron-packager，请先在项目根目录执行 npm install。" >&2
  exit 1
fi

STAGE="$(mktemp -d "${TMPDIR:-/tmp}/shiyi-console-mac.XXXXXX")"
cleanup() {
  if [ "${CONSOLE_KEEP_STAGE:-0}" = "1" ]; then
    echo "保留临时目录：$STAGE"
  else
    rm -rf "$STAGE"
  fi
}
trap cleanup EXIT

echo "打包版本：${VERSION}（${APP_NAME} · macOS x64）"

echo "[1/5] 生成 macOS 图标"
mkdir -p "$STAGE/icon.iconset"
SRC="$CONSOLE_DIR/assets/icon-1024.png"
for spec in "16 icon_16x16.png" "32 icon_16x16@2x.png" "32 icon_32x32.png" "64 icon_32x32@2x.png" "128 icon_128x128.png" "256 icon_128x128@2x.png" "256 icon_256x256.png" "512 icon_256x256@2x.png" "512 icon_512x512.png" "1024 icon_512x512@2x.png"; do
  size="${spec%% *}"
  name="${spec#* }"
  sips -z "$size" "$size" "$SRC" --out "$STAGE/icon.iconset/$name" >/dev/null
done
iconutil -c icns "$STAGE/icon.iconset" -o "$STAGE/icon.icns"

echo "[2/5] 准备应用目录"
mkdir -p "$STAGE/app/electron" "$STAGE/app/web"
cp "$CONSOLE_DIR/electron/main.cjs" "$STAGE/app/electron/main.cjs"
cp "$CONSOLE_DIR/electron/preload.cjs" "$STAGE/app/electron/preload.cjs"
cp "$CONSOLE_DIR"/web/. "$STAGE/app/web/" -R
find "$STAGE/app" -name ".DS_Store" -delete
cat > "$STAGE/app/package.json" <<EOF
{
  "name": "shiyi-console",
  "productName": "${APP_NAME}",
  "version": "${VERSION}",
  "description": "拾遗控制台 · 仅查看 OCR 使用次数",
  "main": "electron/main.cjs",
  "author": "拾遗",
  "license": "MIT"
}
EOF

echo "[3/5] 打包 Electron 应用"
"$NODE_BIN" "$PACKAGER" "$STAGE/app" "$APP_NAME" \
  --platform=darwin --arch=x64 --electron-version=33.4.11 \
  --out="$STAGE/out" --overwrite \
  --icon="$STAGE/icon.icns" \
  --app-bundle-id=com.shiyi.console \
  --app-version="$VERSION" --build-version="$VERSION" \
  --app-category-type=public.app-category.utilities \
  --asar

APP="$STAGE/out/${APP_NAME}-darwin-x64/${APP_NAME}.app"
if [ ! -d "$APP" ]; then
  echo "打包失败：找不到 $APP" >&2
  exit 1
fi
codesign --force --deep --sign - "$APP"
codesign --verify --deep --strict "$APP"

echo "[4/5] 生成 DMG"
mkdir -p "$OUT_DIR" "$STAGE/dmg"
ditto "$APP" "$STAGE/dmg/${APP_NAME}.app"
ln -s /Applications "$STAGE/dmg/Applications"
cat > "$STAGE/dmg/使用说明.txt" <<EOF
拾遗控制台 ${VERSION}（macOS 版）

独立产品线：只用于查看 OCR 在线识图的真实使用次数（数据来自服务器 nginx 访问日志聚合）。
与「拾遗错题本」互不依赖，安装包与数据均独立。

1. 打开 DMG，把「拾遗控制台.app」拖入 Applications。
2. 首次打开若提示“无法验证开发者”，请在 Finder 里右键 App → 打开 → 再点“打开”。
3. 界面每 30 秒自动刷新；右上角「刷新」可手动获取最新数据。
4. 数据源：http://221.204.237.61/glmocr/stats.json
5. 统计口径：POST /glmocr/parse 且 HTTP 200 的成功调用，按北京时间自然日汇总；不记录题目内容、用户身份或 Key。
EOF
hdiutil create -volname "$APP_NAME" -srcfolder "$STAGE/dmg" -ov -format UDZO \
  "$OUT_DIR/${APP_NAME}-${VERSION}-macOS-x64.dmg" >/dev/null

echo "[5/5] 生成 ZIP"
ditto -c -k --sequesterRsrc --keepParent "$APP" "$OUT_DIR/${APP_NAME}-${VERSION}-macOS-x64.zip"

echo "完成："
echo "  $OUT_DIR/${APP_NAME}-${VERSION}-macOS-x64.dmg"
echo "  $OUT_DIR/${APP_NAME}-${VERSION}-macOS-x64.zip"
