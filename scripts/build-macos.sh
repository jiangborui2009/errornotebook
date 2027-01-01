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
export ELECTRON_MIRROR="${ELECTRON_MIRROR:-https://npmmirror.com/mirrors/electron/}"

# 版本号默认取 package.json（可用 VERSION=1.14beta ./scripts/build-macos.sh 覆盖）；
# BUNDLE_VERSION 去掉 beta 等后缀，供 Electron 应用包元数据使用。
VERSION="${VERSION:-$("$NODE_BIN" -p "require('./package.json').version")}"
BUNDLE_VERSION="$(printf '%s' "$VERSION" | sed -E 's/[^0-9.].*$//')"
echo "打包版本：${VERSION}（应用包元数据 ${BUNDLE_VERSION}）"

echo "[1/6] 运行冒烟测试"
"$NODE_BIN" scripts/smoke.mjs

echo "[2/6] 构建 Web 产物"
"$NODE_BIN" node_modules/vite/bin/vite.js build

echo "[3/6] 生成 macOS 图标"
mkdir -p build/icon.iconset
SRC=public/icons/icon-512.png
sips -z 16 16 "$SRC" --out build/icon.iconset/icon_16x16.png >/dev/null
sips -z 32 32 "$SRC" --out build/icon.iconset/icon_16x16@2x.png >/dev/null
sips -z 32 32 "$SRC" --out build/icon.iconset/icon_32x32.png >/dev/null
sips -z 64 64 "$SRC" --out build/icon.iconset/icon_32x32@2x.png >/dev/null
sips -z 128 128 "$SRC" --out build/icon.iconset/icon_128x128.png >/dev/null
sips -z 256 256 "$SRC" --out build/icon.iconset/icon_128x128@2x.png >/dev/null
sips -z 256 256 "$SRC" --out build/icon.iconset/icon_256x256.png >/dev/null
sips -z 512 512 "$SRC" --out build/icon.iconset/icon_256x256@2x.png >/dev/null
sips -z 512 512 "$SRC" --out build/icon.iconset/icon_512x512.png >/dev/null
sips -z 1024 1024 "$SRC" --out build/icon.iconset/icon_512x512@2x.png >/dev/null
iconutil -c icns build/icon.iconset -o build/icon.icns

echo "[4/6] 打包 Electron 应用"
rm -rf release/mac release/macos
mkdir -p release/mac/electron
cp electron/main.cjs release/mac/electron/main.cjs
cp electron/preload.cjs release/mac/electron/preload.cjs
cp -R dist release/mac/dist
find release/mac -name ".DS_Store" -delete
cat > release/mac/package.json <<EOF
{
  "name": "shiyi-wrongbook",
  "productName": "拾遗错题本",
  "version": "${BUNDLE_VERSION}",
  "description": "拾遗 · 高三全科错题本",
  "main": "electron/main.cjs",
  "author": "拾遗",
  "license": "MIT"
}
EOF
"$NODE_BIN" node_modules/@electron/packager/bin/electron-packager.js release/mac "拾遗错题本" \
  --platform=darwin --arch=x64 --electron-version=33.4.11 \
  --out=release/macos --overwrite \
  --icon=build/icon.icns \
  --app-bundle-id=com.shiyi.wrongbook \
  --app-version="$BUNDLE_VERSION" --build-version="$BUNDLE_VERSION" \
  --app-category-type=public.app-category.education \
  --asar

APP="release/macos/拾遗错题本-darwin-x64/拾遗错题本.app"
if [ ! -d "$APP" ]; then
  echo "打包失败：找不到 $APP"
  exit 1
fi
codesign --force --deep --sign - "$APP"
codesign --verify --deep --strict "$APP"

echo "[5/6] 生成 DMG"
rm -rf release/dmg
mkdir -p release/dmg "release/v${VERSION}"
ditto "$APP" "release/dmg/拾遗错题本.app"
ln -s /Applications release/dmg/Applications
cat > "release/dmg/使用说明.txt" <<EOF
拾遗 · 高三全科错题本 ${VERSION}（macOS 版）

1. 如果已经装过旧版：先完全退出旧版 App，再把「拾遗错题本.app」拖到左边的 Applications 文件夹覆盖安装。数据都会保留。
2. 第一次打开如果提示“无法验证开发者”，请在 Finder 里右键 App → 打开 → 再点“打开”。
3. 数据保存在本机 IndexedDB，卸载 App 不会自动删除数据；重要数据请在「设置 → 导出备份」里定期备份。
4. 本版本是界面改版测试版：简约配色（墨色 + 单一强调色）搭配大面积毛玻璃，并加入克制的微动效；功能、数据结构与打印版式和正式版一致，升级不会丢数据。
5. 内置公共 API 体验通道已暂时关闭：请在首次引导或「设置 → AI 大模型接入」填入自己的 API Key（DeepSeek 等，页面附获取教程）；填写并启用 AI 后，识图默认使用自建 GLM-OCR，无需另外申请识图 Key。
6. 本版本适用于 Intel Mac（x64）。离线 OCR 已内置，首次识别需加载语言包。
7. 跨端同步：在 Mac 上双击项目里的 sync-server/启动同步服务.command，把地址和密钥填到「设置 → 跨端同步」。

打印：在「组卷打印」里选好题目 → 打印 / 导出 PDF → 在系统打印窗口选择“存储为 PDF”。
EOF
hdiutil create -volname "拾遗错题本" -srcfolder release/dmg -ov -format UDZO "release/v${VERSION}/拾遗错题本-${VERSION}-macOS-x64.dmg" >/dev/null

echo "[6/6] 生成 ZIP"
ditto -c -k --sequesterRsrc --keepParent "$APP" "release/v${VERSION}/拾遗错题本-${VERSION}-macOS-x64.zip"

# 清理打包中间目录，release/ 只保留成品与旧版归档
rm -rf release/mac release/macos release/dmg

echo "完成："
echo "  release/v${VERSION}/拾遗错题本-${VERSION}-macOS-x64.dmg"
echo "  release/v${VERSION}/拾遗错题本-${VERSION}-macOS-x64.zip"
