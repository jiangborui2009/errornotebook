#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

APP_NAME="拾遗错题本"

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

# 版本号默认取 package.json（可用 VERSION=1.14beta ./scripts/build-windows.sh 覆盖）；
# BUNDLE_VERSION 去掉 beta 等后缀，供 exe 版本资源使用（resedit 需要纯数字版本）。
VERSION="${VERSION:-$("$NODE_BIN" -p "require('./package.json').version")}"
BUNDLE_VERSION="$(printf '%s' "$VERSION" | sed -E 's/[^0-9.].*$//')"
EXE_NAME="${APP_NAME}-${VERSION}"
echo "打包版本：${VERSION}（exe 版本资源 ${BUNDLE_VERSION}）"

echo "[1/6] 运行冒烟测试"
"$NODE_BIN" scripts/smoke.mjs

echo "[2/6] 构建 Web 产物"
"$NODE_BIN" node_modules/vite/bin/vite.js build

echo "[3/6] 生成 Windows 图标（.ico）"
rm -rf build/win-icons
mkdir -p build/win-icons
SRC=public/icons/icon-512.png
for size in 16 24 32 48 64 128 256; do
  sips -z "$size" "$size" "$SRC" --out "build/win-icons/icon-${size}.png" >/dev/null
done
"$NODE_BIN" scripts/make-ico.mjs build/icon.ico \
  build/win-icons/icon-16.png build/win-icons/icon-24.png build/win-icons/icon-32.png \
  build/win-icons/icon-48.png build/win-icons/icon-64.png build/win-icons/icon-128.png \
  build/win-icons/icon-256.png

echo "[4/6] 组装 Electron 应用目录"
rm -rf release/win release/windows
mkdir -p release/win/electron
cp electron/main.cjs release/win/electron/main.cjs
cp electron/preload.cjs release/win/electron/preload.cjs
cp -R dist release/win/dist
find release/win -name ".DS_Store" -delete
cat > release/win/package.json <<EOF
{
  "name": "shiyi-wrongbook",
  "productName": "${APP_NAME}",
  "version": "${BUNDLE_VERSION}",
  "description": "拾遗 · 高三全科错题本",
  "main": "electron/main.cjs",
  "author": "拾遗",
  "license": "MIT"
}
EOF

echo "[5/6] 用 Electron Packager 打包 Windows x64 应用（版本号读取 package.json，两段版本号不要走 CLI --app-version，会被当数字解析）"
"$NODE_BIN" node_modules/@electron/packager/bin/electron-packager.js release/win "$APP_NAME" \
  --platform=win32 --arch=x64 --electron-version=33.4.11 \
  --out=release/windows --overwrite \
  --icon=build/icon.ico \
  --executable-name="$EXE_NAME" \
  --win32metadata.CompanyName="拾遗" \
  --win32metadata.ProductName="$APP_NAME" \
  --win32metadata.FileDescription="拾遗 · 高三全科错题本" \
  --win32metadata.InternalName="shiyi-wrongbook" \
  --win32metadata.OriginalFilename="${EXE_NAME}.exe" \
  --asar

APP_DIR="release/windows/${APP_NAME}-win32-x64"
if [ ! -f "$APP_DIR/${EXE_NAME}.exe" ]; then
  echo "打包失败：找不到 $APP_DIR/${EXE_NAME}.exe"
  exit 1
fi

cat > "$APP_DIR/使用说明.txt" <<EOF
拾遗 · 高三全科错题本 ${VERSION}（Windows x64 免安装版）

1. 把整个文件夹解压到有写入权限的位置（不要在压缩包里直接双击），双击「${EXE_NAME}.exe」即可运行，无需安装。
2. 如果已经装过旧版：打开旧版 App，顶部横幅会出现「发现新版本」，点「立即更新并重启」即可自动下载、替换并重启；也可以手动覆盖解压到旧版目录。
3. 如果 Windows 弹出「已保护你的电脑」，点击「更多信息」→「仍要运行」。
4. 数据保存在本机应用数据目录，卸载/删除前请在「设置 → 导出备份」里导出 JSON。
5. 内置公共 API 体验通道已暂时关闭：请在首次引导或「设置 → AI 大模型接入」填入自己的 API Key（DeepSeek 等，页面附获取教程）；填写并启用 AI 后，识图默认使用自建 GLM-OCR，无需另外申请识图 Key。同一道题 / 同一份数据的 AI 结果会自动缓存复用。
6. 本版本是界面改版测试版：简约配色（墨色 + 单一强调色）搭配大面积毛玻璃，并加入克制的微动效；功能、数据结构与打印版式和正式版一致，升级不会丢数据。
7. 跨端同步：在 Mac 上双击项目里的 sync-server/启动同步服务.command，把地址和密钥填到「设置 → 跨端同步」。
EOF

echo "[6/6] 生成 Windows ZIP"
mkdir -p "release/v${VERSION}"
rm -f "release/v${VERSION}/拾遗错题本-${VERSION}-Windows-x64.zip"
ZIP_OUT="release/v${VERSION}/拾遗错题本-${VERSION}-Windows-x64.zip"
PYTHON_BIN="${PYTHON_BIN:-$(command -v python3 || true)}"
if [ -n "$PYTHON_BIN" ]; then
  # 用 Python zipfile 写入 UTF-8 文件名标记，避免 Windows 解压后中文文件名乱码
  "$PYTHON_BIN" - "$APP_DIR" "$ZIP_OUT" <<'PY'
import os, sys, zipfile
src, out = sys.argv[1], sys.argv[2]
base = os.path.dirname(src)
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
    for root, dirs, files in os.walk(src):
        dirs.sort()
        files.sort()
        for name in files:
            if name == '.DS_Store':
                continue
            full = os.path.join(root, name)
            zf.write(full, os.path.relpath(full, base))
PY
else
  ( cd release/windows && zip -r -q "../v${VERSION}/拾遗错题本-${VERSION}-Windows-x64.zip" "${APP_NAME}-win32-x64" -x "*.DS_Store" )
fi

# 清理打包中间目录，release/ 只保留成品与旧版归档
rm -rf release/win release/windows

echo "完成："
echo "  release/v${VERSION}/拾遗错题本-${VERSION}-Windows-x64.zip"
