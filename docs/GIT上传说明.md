# Git 上传说明（拾遗错题本 v1.0.5）

本目录已经初始化好 Git 仓库并完成首次提交，分支为 `main`。  
远程仓库地址：`https://github.com/jiangborui2009/errornotebook.git`

## 一、推送（在项目目录执行）

```bash
cd "/Users/jiangborui/Documents/Default Project/cuotiben/错题本"
git remote add origin https://github.com/jiangborui2009/errornotebook.git   # 已绑定则跳过
git push -u origin main
git push origin v1.0.5
```

> 如果远程仓库已有初始化提交导致被拒，先执行 `git pull --rebase origin main`，再 `git push -u origin main`。

## 二、发布安装包（Release）

在 GitHub 仓库的 **Releases → Draft a new release** 选择 tag `v1.0.5`，把 `release/v1.0.5/` 下的文件拖进附件区上传（`release/` 不进仓库）：

- `拾遗错题本-1.0.5-macOS-x64.dmg`
- `拾遗错题本-1.0.5-macOS-x64.zip`
- `拾遗错题本-1.0.5-Windows-x64.zip`
- `拾遗错题本-1.0.5-android.apk`
- `安装说明.txt`

## 三、以后更新

```bash
git add .
git commit -m "说明本次改动"
git push
```

## 已忽略、不会上传的内容

`.gitignore` 已排除以下内容，无需手动处理：

- 依赖与缓存：`node_modules/`、`.pnpm-store/`、`.runtime/`
- 构建与发布产物：`dist/`、`release/`（含 `v1.0.5/` 成品与 `archive/` 旧版）、`build/`、`android/build/`、`android/assets/`
- 系统/日志：`.DS_Store`、`*.log`
- 签名密钥：`android/keys/`（含 `shiyi-release.jks`，**切勿上传**）
- 本地数据：`sync-server/data/`

## 仓库里会有什么

- 源码：`src/`、`public/`、`electron/`、`android/`（源码与资源）、`scripts/`、`sync-server/`
- 文档与配置：`README.md`、`docs/`、`index.html`、`package.json`、`pnpm-lock.yaml`、`vite.config.js`、`start.sh`、`THIRD_PARTY_NOTICES.md`、`.gitignore`、本说明
