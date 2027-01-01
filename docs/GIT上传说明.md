# Git 上传说明（拾遗错题本 1.14beta + 1.13.1 LTS 双渠道）

本目录已初始化 Git 仓库，主分支为 `main`（当前 **1.14beta** 测试版），另有一条长期支持分支 `lts/1.13`（当前 **1.13.1** LTS 维护版）。
远程仓库地址：`https://github.com/jiangborui2009/errornotebook.git`

## 一、推送（在项目目录执行）

```bash
cd "/Users/jiangborui/Documents/Default Project/cuotiben/错题本"
git remote add origin https://github.com/jiangborui2009/errornotebook.git   # 已绑定则跳过
git push origin main lts/1.13 refs/tags/v1.14beta refs/tags/v1.13.1
```

> 如果远程仓库已有初始化提交导致被拒，先执行 `git pull --rebase origin main`，再 `git push -u origin main`。

## 二、双渠道发布（自建服务器）

1.0.6 起，应用更新清单和安装包都走自建服务器 `221.204.237.61`，不再依赖 GitHub Releases；GitHub 仅用于代码备份，可打 tag 但不影响更新。

1.14beta 起更新分成两条渠道（详见 `docs/1.14beta-更新渠道说明.md`）：

| 渠道 | updates.json 字段 | 服务器目录 | 文件名 |
| --- | --- | --- | --- |
| 稳定版 LTS（当前 1.13.1） | 顶层 `latest` / `downloads`；`channels.lts` | `/var/www/glm-ocr/releases/latest/`（ASCII 名 `Shiyi-1.13.1-*`） | `Shiyi-<版本>-{macOS-x64.dmg,macOS-x64.zip,Windows-x64.zip,android.apk}` |
| Beta 测试版（当前 1.14beta） | `channels.beta` | `/var/www/glm-ocr/releases/beta/1.14beta/` | 同上（`Shiyi-1.14beta-*`） |

旧的 1.13 四包归档在 `/releases/1.13/`；`/releases/latest/` 只保留当前 LTS 版本（1.13.1）。`updates.json` 顶层 `latest` / `downloads` 永远对应当前 LTS，老客户端只读顶层；`channels.lts` / `channels.beta` 供带渠道选择的客户端使用。

### 发新 Beta 的步骤

```bash
# 1) 改 package.json 版本（如 1.15beta）、src/lib/updates.js APP_VERSION、Android VERSION_CODE 递增（现有 1.13=15 / 1.13.1=17 / 1.14beta=18，新 beta 用 19）
./scripts/build-macos.sh            # 产物 release/v1.15beta/
./scripts/build-windows.sh
VERSION_CODE=19 ./scripts/build-android.sh
# 2) 上传到服务器 /releases/beta/1.15beta/（ASCII 名 Shiyi-1.15beta-*），核对 sha256
# 3) 更新 updates.json 的 channels.beta：version / releasedAt / notes / downloads 全部换新；顶层 latest 与 channels.lts（LTS 1.13.1）保持不动
# 4) nginx 放行正则无需改动（已包含任意 x.ybeta）
```

### 发新的 1.13.x LTS 维护版（`lts/1.13` 分支）

```bash
git checkout lts/1.13
# 改 package.json version=1.13.2（例如），更新 updates.json 顶层 latest/downloads 与 channels.lts
VERSION=1.13.2 ./scripts/build-macos.sh
VERSION=1.13.2 ./scripts/build-windows.sh
VERSION_CODE=19 VERSION=1.13.2 ./scripts/build-android.sh
# 上传 Shiyi-1.13.2-* 到 /releases/latest/，旧版移入 /releases/1.13/
```

### nginx 版本门槛

`/etc/nginx/conf.d/glmocr.conf` 放行正则：

```
if ($http_x_shiyi_version !~ ^(1\.13(\.[0-9]+)?|[0-9]+\.[0-9]+beta)$) { return 426 ...; }
```

即 **1.13 系列 LTS（1.13 / 1.13.1 / 1.13.x…）+ 任意 `x.ybeta`（1.14beta、1.15beta、2.0beta…）**；1.12 及更早、`1.13-beta`、非 beta 正式版仍返回 426。以后发新 beta 或 1.13.x 不需要再改 nginx；若发布 2.0 之后的非 beta 正式版，再评估是否收录正式版并保留 1.13 LTS。修改后执行 `nginx -t && systemctl reload nginx`。

## 三、以后更新

```bash
git add .
git commit -m "说明本次改动"
git push origin main
```

## 已忽略、不会上传的内容

`.gitignore` 已排除以下内容，无需手动处理：

- 依赖与缓存：`node_modules/`、`.pnpm-store/`、`.runtime/`、`.workbuddy/`
- 构建与发布产物：`dist/`、`release/`（含 `v1.14beta/`、`v1.13.1/`、`console/` 成品等）、`build/`、`android/build/`、`android/assets/`
- 系统/日志：`.DS_Store`、`*.log`
- 签名密钥：`android/keys/`（主应用 `shiyi-release.jks`）、`console/android/keys/`（控制台独立密钥），**切勿上传**
- 本地数据：`sync-server/data/`

## 仓库里会有什么

- 源码：`src/`、`public/`、`electron/`、`android/`（源码与资源）、`console/`（独立控制台产品线）、`scripts/`、`sync-server/`
- 文档与配置：`README.md`、`docs/`（含匿名统计、更新渠道说明与 1.13.1 补丁）、`index.html`、`package.json`、`pnpm-lock.yaml`、`vite.config.js`、`start.sh`、`THIRD_PARTY_NOTICES.md`、`.gitignore`、本说明
