# Git 上传说明（拾遗错题本 v1.0.10）

本目录已经初始化好 Git 仓库并完成首次提交，分支为 `main`。  
远程仓库地址：`https://github.com/jiangborui2009/errornotebook.git`

## 一、推送（在项目目录执行）

```bash
cd "/Users/jiangborui/Documents/Default Project/cuotiben/错题本"
git remote add origin https://github.com/jiangborui2009/errornotebook.git   # 已绑定则跳过
git push -u origin main
git push origin v1.0.10
```

> 如果远程仓库已有初始化提交导致被拒，先执行 `git pull --rebase origin main`，再 `git push -u origin main`。

## 二、发布安装包（自建服务器，只保留最新版本）

1.0.6 起，应用更新清单和安装包都走自建服务器 `221.204.237.61`，不再依赖 GitHub Releases；GitHub 仅用于代码备份，可打 tag 但不影响更新。

```bash
# 1) 打包（三端产物在 release/v1.0.10/）
./scripts/build-macos.sh
./scripts/build-windows.sh
ANDROID_SDK_ROOT=/tmp/android-setup/sdk JAVA_HOME=/tmp/jdk17-full/jdk-17.0.21.1+2/Contents/Home ./scripts/build-android.sh

# 2) 上传到服务器暂存目录（改名为 ASCII 文件名）
ssh songze@221.204.237.61 'rm -rf ~/shiyi-release-stage && mkdir -p ~/shiyi-release-stage'
scp "release/v1.0.10/拾遗错题本-1.0.10-macOS-x64.dmg" songze@221.204.237.61:~/shiyi-release-stage/
scp "release/v1.0.10/拾遗错题本-1.0.10-macOS-x64.zip" songze@221.204.237.61:~/shiyi-release-stage/
scp "release/v1.0.10/拾遗错题本-1.0.10-Windows-x64.zip" songze@221.204.237.61:~/shiyi-release-stage/
scp "release/v1.0.10/拾遗错题本-1.0.10-android.apk" songze@221.204.237.61:~/shiyi-release-stage/
# 在服务器上重命名并核对 sha256（应与本地 shasum -a 256 一致）
# 3) 整目录替换 /var/www/glm-ocr/releases/latest/（旧版本安装包不保留在服务器）
# 4) 把新的 updates.json 上传覆盖 /var/www/glm-ocr/updates.json
# 5) 清理暂存目录 ~/shiyi-release-stage
```

服务器上只保留最新版本的四个安装包：

- `Shiyi-<版本>-macOS-x64.dmg`
- `Shiyi-<版本>-macOS-x64.zip`
- `Shiyi-<版本>-Windows-x64.zip`
- `Shiyi-<版本>-android.apk`

`updates.json` 中的 `downloads` 指向 `http://221.204.237.61/releases/latest/` 下的对应文件；发新版时更新 `latest`、`notes`、`downloads`、`notices`（建议换新的公告 `id`）。

> **1.0.10 起的强制更新门槛**：`/glmocr/parse` 的 nginx 配置（`/etc/nginx/conf.d/glmocr.conf`）会校验请求头 `X-Shiyi-Version` 必须等于当前最新版本（1.0.10），否则返回 426 并提示更新。以后发布 1.1.0 等新版本时，务必同步把 `glmocr.conf` 中的 `1.0.10` 改成新版本号并执行 `nginx -t && systemctl reload nginx`，保持与 `updates.json.latest` 一致。

## 三、以后更新

```bash
git add .
git commit -m "说明本次改动"
git push
```

## 已忽略、不会上传的内容

`.gitignore` 已排除以下内容，无需手动处理：

- 依赖与缓存：`node_modules/`、`.pnpm-store/`、`.runtime/`
- 构建与发布产物：`dist/`、`release/`（含 `v1.0.10/` 等各版本成品与 `archive/` 旧版）、`build/`、`android/build/`、`android/assets/`
- 系统/日志：`.DS_Store`、`*.log`
- 签名密钥：`android/keys/`（含 `shiyi-release.jks`，**切勿上传**）
- 本地数据：`sync-server/data/`

## 仓库里会有什么

- 源码：`src/`、`public/`、`electron/`、`android/`（源码与资源）、`scripts/`、`sync-server/`
- 文档与配置：`README.md`、`docs/`、`index.html`、`package.json`、`pnpm-lock.yaml`、`vite.config.js`、`start.sh`、`THIRD_PARTY_NOTICES.md`、`.gitignore`、本说明
