# 拾遗控制台（Shiyi Console）

独立产品线：**只看 OCR 在线识图的真实使用次数**。与「拾遗错题本」互不依赖，只提供 macOS（Intel）与 Android 10+ 两个版本。

## 数据来源

- 接口：`http://221.204.237.61/glmocr/stats.json`（服务器 `shiyi-ocr-stats.service` 提供，只读聚合计数）。
- 口径：nginx 访问日志中 `POST /glmocr/parse` 且 HTTP `200` 的成功调用，按北京时间自然日计数；不含 401 / 426 / 400 / 500、OPTIONS 预检，也不分版本。
- 展示：今日、昨日、近 7 天、近 30 天、累计、近 14 天柱状图、首次记录日、最近调用日；每 30 秒自动刷新，可手动刷新；断网时优先显示上次缓存并提示连接失败。
- 隐私：只统计次数，不采集题目内容、用户身份与 API Key。
- 控制台自身没有登录/鉴权，因为它只展示这组聚合计数；服务端设置了 `noindex` 与 `no-store`。若以后需要加访问口令，可在服务器统计服务前加一层鉴权，并让 console 客户端附带请求头。

## 目录结构

```text
console/
├── web/                   # 控制台前端（纯静态 HTML/CSS/JS，无外部依赖）
│   ├── index.html
│   ├── style.css
│   ├── app.js
│   └── icon.svg
├── electron/              # macOS Electron 壳（main.cjs / preload.cjs，通过 IPC 拉取数据）
├── android/               # Android WebView 壳（极简 MainActivity + JS Bridge）
├── assets/                # 控制台图标源文件（SVG / 1024 / 512 / 192）
├── scripts/               # build-macos.sh / build-android.sh
└── package.json           # 版本号（当前 1.0.0）
```

前端运行方式：优先调用宿主注入的 `window.ShiyiConsole.fetchStats()`（macOS 走 Electron IPC，Android 走 Java Bridge，返回 JSON 字符串）；在普通浏览器里则直接 `fetch(STATS_URL)`（服务端已开 CORS `*`）。

## 构建

前置：在项目根目录已执行 `npm install`；macOS 使用仓库内 `electron-packager` + Electron 33.4.11；Android 使用 JDK 17 + Android SDK 34（默认读取 `/tmp/android-setup/sdk`，JDK 自动探测 `/tmp/android-setup/jdk17/*/Contents/Home`）。

```bash
# macOS（Intel x64）：生成 DMG + ZIP -> release/console/1.0.0/
./console/scripts/build-macos.sh

# Android（10+）：生成签名 APK -> release/console/1.0.0/
./console/scripts/build-android.sh

# 临时环境变量
#   VERSION=1.0.1         覆盖版本号
#   VERSION_CODE=2        Android versionCode（新版本必须递增，否则无法覆盖安装）
#   CONSOLE_KEEP_STAGE=1  保留 /tmp 下的打包临时目录（调试用）
```

产物：

- `release/console/<版本>/拾遗控制台-<版本>-macOS-x64.dmg`（首次安装）
- `release/console/<版本>/拾遗控制台-<版本>-macOS-x64.zip`
- `release/console/<版本>/拾遗控制台-<版本>-android.apk`

## 说明

- Android APK 使用独立签名密钥 `console/android/keys/console-release.jks`（已加入 `.gitignore`）。**以后发新版必须保留该密钥**，否则无法覆盖安装；当前 `versionCode = 1`。
- macOS 应用 bundle id 为 `com.shiyi.console`，ad-hoc 签名；Android 包名 `com.shiyi.console`。
- 当前接口为 HTTP 明文（与主产品一致，未上 HTTPS）；不要在该通道传输敏感信息。
- 服务器统计服务（`ocr_stats.py`）与 nginx 路由由服务器端维护，变更记录见服务器 `/home/songze/glm-ocr/README.md`。
