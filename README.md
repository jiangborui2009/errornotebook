# 拾遗 · 高三全科错题本

面向高三语数英 + 物化生史地政六选三的纯应试错题本。当前交付 **Web / PWA / macOS（Intel）/ Windows（x64）/ Android** 版本，移动端优先。

本次更新重点（1.14beta）：**界面改版**（墨色 + 单一靛蓝、克制毛玻璃与微动效、流畅度与方向修正、新图标）+ 新增 **「讲题台」** 教师工具（试用版）+ **匿名使用统计**（可关闭）+ **更新渠道**（LTS / Beta 双轨，1.13.1 长期支持版 / 1.14beta 测试版可随时切换）+ 新增独立产品线 **「拾遗控制台」**（macOS + Android，只看 OCR 使用次数）。

当前状态：`main` 分支为 **1.14beta** 测试版，可一键回到 **1.13.1 LTS**；LTS 维护版 **1.13.1** 在 `lts/1.13` 分支继续维护（只含更新渠道，界面与功能同 1.13，1.13 可通过应用内更新升级到它）。

> 完整功能说明（1.0.2 基线）：[docs/功能说明-1.0.2.md](docs/功能说明-1.0.2.md)；1.0.3–1.14beta 新增内容见下方「1.14beta 更新重点」「1.13 更新重点」「1.12 更新重点」「1.11 更新重点」「1.0.10 更新重点」「1.0.9 更新重点」「1.0.8 更新重点」「1.0.7 更新重点」「1.0.6 更新重点」「1.0.5 更新重点」「首次使用引导与选科」「菜单结构」和「验证记录」。

## 1.14beta 更新重点

### 1. 界面改版与交互 / 流畅度优化

- **新版视觉**：墨色（近黑）为主 + 单一靛蓝强调色，语义色降低饱和度；侧栏与卡片用半透明渐变 + 高光描边模拟玻璃，只有弹窗 / 抽屉 / 移动端顶栏底栏等悬浮层保留 14px 毛玻璃；全站小字统一放大到 11–13px。样式集中在 `src/styles-1.14.css`（在 `src/main.jsx` 中后于 `styles.css` 引入），旧样式仅做必要最小调整。
- **动效方向与流畅度修正**：去掉环境光 110px 高斯模糊与内容卡片逐张 `backdrop-filter`、去掉 `filter: blur()` 入场与列表逐行延迟入场，阴影过渡改为位移 / 边框过渡；**悬停扫光只在移入时触发**，移出不再反向扫；修复侧栏导航项移出时闪出黑色块、所有图标被一律旋转 90° 等问题；触屏设备关闭 hover 位移；保留并遵循 `prefers-reduced-motion`。
- **应用图标重设计**：墨色玻璃底 + 靛蓝「拾」字印章 + 「错题本」；`public/icons/{icon.svg,icon-192,icon-512}`、`android/res/mipmap-*/ic_launcher.png`、macOS `.icns`、Windows `.ico` 与 PWA manifest 全部同步；原生壳启动底色、状态栏与 theme-color 统一为 `#EEF0F4`，Electron UA 更新为 `ShiyiDesktop/1.14beta` / `ShiyiUpdater/1.14beta`。
- 图表配色改为单色体系（雷达、趋势、环形图）；功能、数据结构、打印版式与 1.13 兼容，覆盖安装不丢数据。

### 2. 讲题台（教师工具 · 试用版）

新增 `src/views/TeachPlan.jsx`、`src/components/teach/*`、`src/lib/teach.js`、`teachAI.js`、`teachImage.js`、`src/styles-teach.css`、`src/data/teachDemo.js`，数据存于 `db.teach`（备份 / 导入 / 同步结构兼容，旧数据自动补空结构）。

- **录入**：试卷（名称、日期、参与总人数）与错题（题号、答错人数、原题文本 / 图片、正确答案、考点标签、答错学生名单）。答错学生名单支持换行 / 逗号 / 顿号分隔，自动去重；题号支持 `3`、`3.`、`第3题` 等归一化。
- **讲题优先级建议**：按「答错人数 × 0.7 + 最近权重 × 0.3」排序（`WEIGHT_WRONG=0.7`、`WEIGHT_RECENT=0.3`），提高最近试卷题目的权重；排序只是建议，教师可拖动 / 上下移动、设必讲、选入讲稿、暂时移除并恢复。未录入参与总人数时不估算错误率，只显示答错人数。
- **讲解草稿**：每题可填「讲解步骤 / 常见错误 / 追问变式 / 建议答案」；配置 API Key 后可让 AI 生成草稿，结果一律标注「AI 草稿，需教师核对」，答案不确定时不编造、留空待教师补充；教师核对后才变为已核对。
- **讲稿与导出**：左侧题目勾选后汇总为讲稿预览，支持打印 / 导出（`TeachScriptDocument`，复用 A4 打印隔离流程）；演示数据全部虚构并标记 `isDemo`，界面与导出稿显示「虚构演示数据」，可一键移除。
- **明确不做**：知识点自动推断、跨试卷题号归并、学生个人能力诊断、缺少总人数时的错误率估算。

### 3. 匿名使用统计与统计页升级

- **客户端**（`src/lib/deviceId.js`）：首次启动生成随机 UUID v4 安装标识存 localStorage（`shiyi_install_id_v1`，非硬件标识）；OCR 请求带 `X-Shiyi-Platform` / `X-Shiyi-Device`，检查更新给 `updates.json` 拼 `?v=&p=&d=`；Electron / Android 本地代理透传；**设置 → 本地数据与备份 → 匿名使用统计** 默认开启，可随时关闭（关闭后不再发送设备号与平台；`X-Shiyi-Version` 因服务端版本门槛保留）。
- **不采集**：账号（无账号体系）、题目、图片、成绩、作文、复习记录、AI Key、设备硬件标识；`X-Shiyi-Version`、`X-Shiyi-Platform` 与匿名安装标识只用于统计使用量。
- **服务端**：nginx `/etc/nginx/conf.d/glmocr.conf` 的 `log_format shiyi_ext` 在 combined 后追加版本 / 平台 / 匿名设备三个字段；`ocr_stats.py` 升级 v2（`shiyi-ocr-stats.service`），页面 <http://221.204.237.61/glmocr/stats> 与 `/glmocr/stats.json` 在原有 OCR 次数之外新增：按版本 / 平台分布、匿名活跃设备（今日 / 7 天 / 30 天 / 累计 / 今日新增 / 次日留存 / 7 日留存 / 近 14 天序列）、启动检查次数（`/updates.json`）。设备号只落 SHA-256 前 12 位，维度明细保留 60 天；旧字段完全兼容。详见 [docs/1.14beta-匿名统计说明.md](docs/1.14beta-匿名统计说明.md)。
- 实测（发布前）：带 1.14beta 版本头 + 平台 + 设备头发起真实 OCR，统计 `total 18 → 19`、`byVersion` 出现 `1.14beta`、`byPlatform` 增加 `macos`、`devices.total/activeToday/newToday = 1`；浏览器发出的更新检查带 `?v=1.14beta&p=macos&d=<uuid>` 并正确入账。

### 4. 更新渠道：LTS 1.13.1 长期保留 + Beta 测试版

- **双渠道**：`updates.json` 顶层 `latest` / `downloads` 对应当前 LTS，新增 `channels.lts`（1.13.1）与 `channels.beta`（1.14beta，下载指向 `/releases/beta/1.14beta/`）；「设置 → 版本与更新 → 更新渠道」可在「稳定版 LTS（1.13.1）」与「Beta 测试版（1.14beta）」间切换。默认渠道：版本号含 `beta` → Beta，否则 LTS。
- **1.13 也能应用内更新**：旧 1.13 不识别 `channels`，因此在 `lts/1.13` 分支 backport 渠道功能并发布 **1.13.1 LTS 维护版**（只新增渠道选择与更新器适配，界面 / 功能 / 数据同 1.13，无讲题台 / 新 UI / 匿名统计）。`updates.json` 顶层 `latest=1.13.1` → 1.13 收到原有更新弹窗 → 应用内一键升级到 1.13.1；升级后默认留在 LTS，不会收到测试版推送。
- **1.13.1 → Beta**：在设置里切到 Beta → 检查更新发现 `1.14beta` → 一键升级（数据保留）；**1.14beta → LTS**：不再收到测试更新，设置页提示当前测试版高于 LTS，并给出 1.13.1 安装包下载链接（降级前请先导出备份，1.13.1 不认识讲题台等 1.14 数据）。
- **服务端**：`/releases/latest/` 放 1.13.1 四包（旧 1.13 四包归档在 `/releases/1.13/`）；Beta 在 `/releases/beta/1.14beta/`；nginx OCR 放行正则 `^(1\.13(\.[0-9]+)?|[0-9]+\.[0-9]+beta)$`（1.13 系列 LTS + 任意 `x.ybeta`，以后发新 beta / 1.13.x 无需改 nginx），1.12 及更早、`1.13-beta`、非 beta 正式版仍返回 426。
- **Android versionCode 顺序**：1.13=15 → 1.13.1=17 → 1.14beta=18（保证一路覆盖安装）。详见 [docs/1.14beta-更新渠道说明.md](docs/1.14beta-更新渠道说明.md)，1.13.1 的源码改动另存于 [docs/1.13.1-LTS.patch](docs/1.13.1-LTS.patch)。

### 5. 独立产品线「拾遗控制台」

- 新增 `console/` 目录（独立于错题本，与主应用不共享数据）：只看真实 OCR 使用次数，**只做 macOS 与 Android**。
- 界面：今日 / 昨日 / 近 7 天 / 近 30 天 / 累计、近 14 天柱状图、30 秒自动刷新、手动刷新、断网缓存与失败提示，适配 390px 手机宽度；数据直连 `/glmocr/stats.json`（macOS 走 Electron IPC，Android 走 Java Bridge），不采集题目、用户或 Key。
- 产物在 `release/console/1.0.0/`（DMG / ZIP / APK，独立签名 `console/android/keys/console-release.jks` 已 gitignore）；说明见 [console/README.md](console/README.md)。

### 6. 版本与构建

- 版本：`package.json` / `APP_VERSION` = **1.14beta**；Electron UA `ShiyiDesktop/1.14beta`、`ShiyiUpdater/1.14beta`；Android `versionName 1.14beta / versionCode 18`；macOS / Windows 应用包元数据 1.14。
- 构建脚本改为从 `package.json` 读取 `VERSION`（可用 `VERSION=...` 覆盖），产物目录 `release/v${VERSION}/`；1.13.1 LTS 用 `VERSION_CODE=17` 在 `lts/1.13` 分支构建。
- 本地产物：`release/v1.14beta/`、`release/v1.13.1/`、`release/console/1.0.0/`（均不进 Git）；标签 `v1.14beta`、`v1.13.1`。

## 1.13 更新重点

### 1. 暂时关闭内置公共 API 体验通道，删除内置体验 Key

- 线上 `updates.json` 已发布公告 `public-api-channel-suspended-2026-12-27`（无版本门槛，1.0.x–1.13 均可见），正文按原文分 6 行：
  > 各位同学：
  > 本次更新将暂时关闭内置统一公共 API 体验通道。
  > 公测期间监测到异常激增的调用，算力成本快速超出个人可承受范围。依靠个人预算承载公共体验，本身是难以长期稳定运行的脆弱方案。
  > 项目初衷依旧是创新为人，成果为众。本次关停不是停止开发，而是更换可持续的运行模式：
  > 现在你可以填入自己的 API Key 继续使用全部功能；我后续会继续探索本地轻量化模型、调用限流、科创资助等方案，争取未来以稳定可控的方式重新开放公共体验。
  > 感谢大家的试用与反馈，我们继续打磨
- **删除体验 Key**：`src/lib/ai.js` 移除了 `TEST_AI_KEYS`（DeepSeek 主模型体验 Key、智谱备用识图 Key）、历史 Key 列表与 `fillTestAIKeys` / `isTestApiKey` / `isTestVisionKey` 等全部逻辑；客户端代码与安装包中不再包含任何可用 Key。首次引导与设置页的「使用测试 Key」入口及体验 Key 锁定逻辑一并移除。
- **老用户自动迁移**：新增 `src/lib/retiredKeys.js`，用 64 位 FNV-1a 不可逆指纹识别旧版本保存过的内置体验 Key；加载数据或导入备份时自动清空对应的 `apiKey` / `visionApiKey`，用户自己的 Key 原样保留（`storage.js` 的 `mergeSettings` 调用）。
- **关闭后仍可用**：手动录入错题、组卷打印、复盘、成绩档案、作文本、模型中心等核心功能不受影响；AI 分析、错题精讲、7 天计划与识图需填入自己的 API Key 并启用 AI（识图默认继续使用自建 GLM-OCR，不需要另外申请识图 Key）。
- **重要提醒**：旧版本安装包（1.0.4–1.12）与公开 Git 历史中仍带有旧内置 Key 明文；客户端删除只是让新版本不再内置，**必须在 DeepSeek / 智谱后台吊销旧 Key** 才能彻底失效。自建 GLM-OCR 的默认服务令牌仍内置于客户端（`GLMOCR_DEFAULT_TOKEN`，1.13 未改动），如仓库保持公开建议后续轮换或加限流。

### 2. 完善「获取 API Key」教学

- 新增 `src/lib/apiKeyGuide.js` + `src/components/ApiKeyTutorial.jsx`，首次引导第 2 步与「设置 → AI 大模型接入」共用同一套教程：
  - 覆盖 **DeepSeek（推荐）/ 智谱 GLM / 通义千问 / Moonshot·Kimi / OpenAI / 自定义·本地模型** 六个服务商；
  - 每个服务商给出官方链接与分步操作：注册登录 → 创建 API Key → 立即复制保存（通常只显示一次）→ 确认余额 / 额度 → 粘贴并点「测试连接」；
  - 附计费与安全提示：DeepSeek 按量计费需确认余额、Key 等同账号密码不要外发或提交 GitHub、401 / 余额不足排查、本地 Ollama 可用占位 Key 等。
- 首次引导与设置页加入「内置公共 API 体验通道已暂时关闭」提示卡片；首次引导标题改为「配置自己的 API Key（可选）」，不填也能正常使用错题本、组卷打印、复盘与成绩档案。

### 3. 组卷打印「从错题库选题」优化

- **默认按最新录入排序**：排序下拉可选最新录入 / 最早录入 / 重要度优先 / 难度优先 / 待复盘优先。
- **快捷筛选**：录入时间（全部 / 近 7 天 / 近 30 天 / 近 90 天）与状态（未复盘 / 今日到期 / 已收藏）可叠加；点「筛选」展开知识点、难度、错误类型、星级，已选条件变成可移除 chips，支持清除全部 / 重置全部筛选。
- **列表信息更全**：行内显示录入时间（今天 HH:mm / 昨天 / 日期）、「未复盘 / 已掌握 / 待巩固」徽章、来源与标签；右侧「>」直接打开题目详情抽屉，关闭后仍停留在组卷页与原筛选状态。
- **批量与排序**：「全选当前（N）」按当前筛选命中数量全选 / 取消；已选超过 1 道时侧栏出现「按录入时间排」，从新到旧重排试卷题目顺序；搜索覆盖题干、答案、错因、知识点、来源、标签。

### 4. 版本与更新门槛

- 版本号升级为 **1.13**（两段式）：`package.json`、`APP_VERSION`、Electron UA、Android `versionName 1.13 / versionCode 15`、三端构建脚本、`updates.json` 全部同步；本机正式产物在 `release/v1.13/`。
- 服务器 nginx 版本门槛升级为 `1.13`（旧配置备份 `glmocr.conf.bak-1.13-beta`）：1.12 及更早版本调用 `/glmocr/parse` 返回 **426 + 中文更新提示**，1.13 客户端收到后弹出不可关闭的强制更新窗口。`updates.json` 新增 `v1.13-upgrade` 公告（`minVersion: 1.13`）并保留关停公告；旧 `v1.12-upgrade` 公告增加 `maxVersion: 1.12`。
- 测试渠道 `/releases/beta/1.13-beta/` 已清理；1.13-beta 的功能与验证已并入本版本。

## 1.12 更新重点

### 1. 分条录入改为「勾选 → 逐题核对修改 → 保存下一题」

1.11 的分条录入在勾选后会直接批量入库（难度、星级、错因类型等都还是默认值），没法先改。1.12 改成逐题核对流程：

- 勾选面板底部按钮改为「**核对并录入所选（N）**」：点击后只按题裁剪原图并建立草稿队列，**此时不保存任何错题**；随后整道题（含题干、答案、解析、错因、难度、星级、错误类型、标签、原图）载入完整的步骤 01–04 表单。
- 弹窗顶部出现吸顶的「分条录入」核对条：显示「正在核对/已保存 · 第 X / N 题（原第 n 题）· 已保存 k / N 题」，并列出可点击的题号气泡（已保存的显示勾），随时跳题。
- 底部操作变为「返回勾选 / 退出分条」「上一题」「保存，下一题 / 保存修改 / 保存并完成」；一题保存后自动载入下一道未保存题并滚回顶部，已改字段、裁剪原图和答案原图都保存在草稿里。
- **回改不重复**：点回已保存的题号可继续修改，再点「保存修改」会更新同一条错题（用稳定的草稿 id upsert），不会新增重复条目；全部保存完成后提示「已分条录入 N 道题，可继续录入下一张」。
- 一题都没保存时点「返回勾选」会回到勾选面板并恢复原始整图与识别文本，不会丢失选择。
- 附带修复：常规编辑时移除图片后保存现在会真正清空图片（以当前预览为准，而不是保留旧图）。

### 2. 修复 GLM-OCR 版面块 LaTeX 未转换

- 之前只有 `markdown_result` 走了 `latexToText()`；自动分题优先用 GLM-OCR 的 `json_result` 版面块（带 bbox），这条路径漏了转换，导致题干里残留 `$…$`、`\(…\)`、`\frac{x^2-1}{x+1}` 等源码。
- 现在 `src/lib/splitter.js` 对版面块内容先 `cleanGlmOcrMarkdown()` 再 `latexToText()`（纯文本兜底路径同样转换）：例如 `f(x)=\frac{x^2-1}{x+1}` → `f(x)=(x²-1)/(x+1)`，`a_{n+1}=2a_n+1` → `aₙ₊₁=2aₙ+1`，`\sqrt{a^2+b^2}` → `√(a²+b²)`，`\sum_{i=1}^{n} a_i` → `∑ᵢ₌₁ⁿ aᵢ`。勾选面板预览与逐题核对表单里都不再出现 LaTeX 源码。

### 3. 版本与更新门槛

- 版本号升级为 **1.12**（仍为两段式）：`package.json`、`APP_VERSION`、Electron UA、Android `versionName 1.12 / versionCode 13`、构建脚本、`updates.json` 全部同步。
- 服务器 nginx 门槛升级为 `1.12`（旧配置备份 `glmocr.conf.bak-1.11`）：1.11 及更早版本识图返回 **426 + 中文更新提示**，1.12 客户端弹出强制更新窗口。

## 1.11 更新重点

### 1. 自动分题：同一张照片多道题 → 勾选 → 分条录入

- **识别边界**：新增 `src/lib/splitter.js`（纯函数）。从 OCR 文本 / GLM-OCR 版面块中找「顶层题号」行，支持 `1. 已知…`、`1．`、`1、`、`1)`、`第 3 题 …`；只接受**题号严格递增（相邻差 ≤ 5）且至少 2 道**的最长链，避免把 `1.5 倍`、`8:30`、`（1）` 小问误判成新题。`(1)(2)` 小问留在同一道题内；照片从第 12 题开始也能正确识别。
- **按题裁剪原图**：GLM-OCR 的 `json_result` 自带版面块 `bbox_2d`（0–1000 归一化坐标）。`splitMultiQuestion()` 把同一题的版面块取并集交给 `cropImageRegion()` 裁剪，每题保存独立原图；AI 识图 / 本地 OCR 没有版面信息时退回纯文本分题，并把整张图挂到每道题上。
- **勾选界面**：`EntryModal` 识别到多题后不直接填表，而是展示「识别到 N 道题」面板：每道题有复选框、题号、自动匹配的学科与知识点（**以步骤 01 所选学科为准**，只在该学科内匹配知识点）、答案/解析预览与裁剪缩略图，支持全选 / 全不选；「合并为一道题」保留旧行为。（注：1.11 当时是勾选后直接批量保存；1.12 已改为逐题核对修改，见上方 1.12 更新重点。）
- **数据**：每条分题错题写入 `splitFrom: { groupId, index, total, number }` 元数据；批量保存时逐条静默写入，完成后统一提示「已分条录入 N 道题」，弹窗自动清空可继续录入下一张。

### 2. 模型中心提前接入（1.11 数据收集版）

原计划随 v2.0 发布的数学建模框架提前进 1.11，数据 schema 升级到 **v2**（自动迁移旧数据），入口在「更多 → 模型中心」，含五个页签：**校准闭环、诊断 2.0、提分模拟器、N1 实验、模型卡**。详见 [docs/1.11-建模框架.md](docs/1.11-建模框架.md)。

- **数据怎么收集（不需要额外操作）**：
  - 今日复盘：题目展示后、结果出现前，`predictReviewProbability()` 先生成 `p_good` 并写入复盘记录（`predictedP / predictedModel / predictedAt`），预测结果显示前**不展示给用户**，避免锚定。
  - 自评概率：题目下方滑块**只有主动拖动才记录** `confidenceP`（不拖动不记录，避免默认值污染自评对照数据）。
  - 复盘结果 `good / fuzzy / bad` 写入 `reviewRecords` 后，校准报告以滚动样本外方式计算 Brier、对数损失、ECE、BSS，并对照「全局通过率」「上次结果」两个基线。
  - 模拟器回测：记录情景预测后考后补实际得分（`simulatorLogs`）；N1 配对实验写入 `n1.pairs`。
  - 全部数据存在本机 IndexedDB / localStorage，**不上传**；`stats.js` 同时给知识点与学科补上 Wilson 95% 区间与「证据不足」标记。
- **引导**：校准闭环页顶部新增 `CollectionGuide` 数据收集面板，显示四类样本进度（复盘预测 n/30、自评对照 n/30、模拟器回测 n/3、N1 配对 P/40），每项带「还差什么 / 解锁什么」说明和跳转按钮；老用户一进来就知道数据从哪来、自己攒了多少。
- **导出（给自己的研究用）**：`src/lib/modeling/exportData.js` 提供「校准数据 CSV」（每条复盘一行：预测、自评、结果、Brier 与两个基线）和「完整建模 JSON」（校准摘要+日志、N1 配对与分析、模拟器日志与回测、当前权重配置），文件名带版本与日期戳，便于归档。
- **复核入口**：复盘完成页显示校准卡片与本轮正确率 Wilson 区间；总览 / 薄弱分析展示样本数与区间、「证据不足」徽章。
- 说明：这是**数据收集版**，样本少时校准报告会明确标注小样本，不把预测写进主推荐顺序；样本 ≥ 30 条后预测模型自动从分层 Beta 平滑切换为岭正则逻辑回归。

### 3. 版本号两段化与识图版本门槛

- 版本号简化为两段：`package.json`、`APP_VERSION`、Electron UA、Android `versionName 1.11 / versionCode 12`、三端脚本、`updates.json` 全部统一为 **1.11**；`compareVersions` 仍按数字段比较（1.11 > 1.0.10）。
- 服务器 nginx 的 `X-Shiyi-Version` 门槛同步升级为 `1.11`（旧配置备份 `glmocr.conf.bak-1.0.10`）：1.0.10 及更早版本调用 `/glmocr/parse` 返回 **426 + 中文更新提示**，1.11 客户端收到后弹出不可关闭的强制更新窗口。

## 1.0.10 更新重点

### 1. 体验 Key 判定修复：按「文本框内容 == 内置 Key」锁定（含历史 Key）

- **问题**：1.0.9 只把文本框内容与**当前** `TEST_AI_KEYS` 对比。更新会保留用户本机已保存的 Key：1.0.4–1.0.7 用户升级后，`settings.ai.apiKey` 可能仍保留旧版内置 DeepSeek Key（`sk-d6f7…`）；它不等于 1.0.8+ 的新内置 Key，于是被误判为「自己的 Key」而允许点「显示」查看。
- **修复**：`src/lib/ai.js` 新增 `LEGACY_TEST_API_KEYS`（已登记 1.0.4–1.0.7 旧 DeepSeek 体验 Key）与 `LEGACY_TEST_VISION_KEYS`；`isTestApiKey(value)` / `isTestVisionKey(value)` 改为：文本框内容 trim 后与「当前内置 Key + 历史内置 Key」任一完全一致 → 判定为体验 Key，界面强制密码态并禁用眼睛按钮（盾牌锁定图标）。
- 同时 `src/lib/glmocr.js` 新增 `LEGACY_GLMOCR_TOKENS` 与 `isBuiltinGlmOcrToken()`：GLM-OCR 服务密钥等于内置默认 Token 时同样锁定不可查看；用户自己填写的 Key 不受影响。
- 首次引导页改为复用同一 `isTestApiKey()` 判断，避免两处判定不一致。
- **以后更换内置 Key 时**：把被替换的旧 Key 追加进 `LEGACY_TEST_API_KEYS` / `LEGACY_TEST_VISION_KEYS` / `LEGACY_GLMOCR_TOKENS`，即可保证升级后保留旧 Key 的老用户仍被正确锁定。

### 2. 在线识图版本门槛升级到 1.0.10

- 服务器 `glmocr.conf` 的 `X-Shiyi-Version` 校验与 `updates.json.latest` 同步升级为 **1.0.10**；1.0.9 及更早版本（含未带版本头的 1.0.8 及以前）调用 `/glmocr/parse` 返回 **426 + 中文更新提示**。
- 已安装 1.0.9 的客户端在识图时会收到 426 → 弹出不可关闭的强制更新窗口并自动检查更新到 1.0.10；更新说明、公告（`v1.0.10-upgrade`）、三端安装包与 Android `versionCode 11 / versionName 1.0.10` 全部同步。

## 1.0.9 更新重点

### 1. 体验 Key 不可查看（自己的 Key 不受影响）

- `src/lib/ai.js` 新增 `isTestApiKey()` / `isTestVisionKey()`：当 API Key（或备用识图 Key）等于内置 `TEST_AI_KEYS` 中的体验 Key 时，认为正在使用体验 Key。
- 设置页「API Key」与「识图 API Key」、首次引导页 Key 输入框：使用体验 Key 时输入框强制为密码态，眼睛按钮禁用并换成锁定盾牌图标（提示“内置体验 Key 不可查看；更换为自己的 Key 后即可显示”）；点「使用测试 Key」或手动粘贴体验 Key 时立即收起已显示的明文。
- 用户自己填写的 Key 仍可正常点击显示/隐藏。

### 2. 不更新到最新版不再提供在线识图（服务端门槛）

- **服务端（`221.204.237.61` nginx `/etc/nginx/conf.d/glmocr.conf`）**：`/glmocr/parse` 在 Bearer Token 鉴权之后校验请求头 `X-Shiyi-Version`；不等于当前最新版本 `1.0.9`（包括 1.0.8 及更早不带该头的旧版本）直接返回 **HTTP 426**：
  `{"code":"version_required","minVersion":"1.0.9","error":"拾遗错题本 1.0.9 已发布：旧版本已停止识图服务，请立即更新到最新版后使用。","message":"……"}`
  OPTIONS 预检的 `Access-Control-Allow-Headers` 同步允许 `X-Shiyi-Version`；旧版本客户端（1.0.5–1.0.8）会把这段中文提示直接显示在识图报错里。
- **客户端**：`src/lib/glmocr.js` 的请求头携带 `X-Shiyi-Version: 1.0.9`（`glmOcrRequestHeaders`）；桌面 Electron 代理（`electron/main.cjs`）与 Android 代理（`AssetServer.java`）透传该头；收到 426 / `version_required` 时抛出明确错误并派发 `shiyi:version-required` 事件。
- **强制更新引导**：`App.jsx` 监听该事件弹出不可关闭的更新窗口并自动检查更新；更新检查发现 `latest > 当前版本` 时也会弹出不可关闭的「必须更新到 vX」窗口（`UpdateNotice.jsx` + `ui.jsx` Modal 支持 `dismissible=false`），同时保留顶部横幅与系统通知。
- **后续发版注意**：以后发布 1.1.0 等新版本时，需要同步把服务器 `glmocr.conf` 中的 `1.0.9` 改成新的最新版本号（`nginx -t && systemctl reload nginx`），否则新版本也会被拦；`updates.json` 的 `latest` 与 nginx 版本号保持一致。
- 版本号：`package.json`、`APP_VERSION`、Electron UA/版本、Android `versionName 1.0.9 / versionCode 10`、三端打包脚本与 `updates.json` 已统一到 1.0.9；三端产物在 `release/v1.0.9/`，服务器只保留 1.0.9 安装包。

## 1.0.8 更新重点

- **更换内置体验 Key**：`src/lib/ai.js` 的 `TEST_AI_KEYS.main.apiKey` 已替换为新的 DeepSeek Key；旧 Key 即将停用，继续使用旧版（1.0.4–1.0.7）的测试 Key 会收到 401（Key 无效）。
- **为什么版本号升到 1.0.8 而不是沿用 1.0.7**：已安装 1.0.7 的用户只会在 `updates.json.latest > 当前版本` 时看到更新；沿用 1.0.7 会导致这批用户完全收不到提醒，只能手动重装。应用名称「拾遗错题本」没有改。
- **升级无痛**：错题、设置、AI 结果缓存（`shiyi_wrongbook_ai_cache_v1`）、GLM-OCR 识图、更新源 `http://221.204.237.61/updates.json` 都不变；1.0.6 / 1.0.7 用户打开应用（1.0.7 还会在回到前台时自动检查）会看到 1.0.8 横幅和一次系统通知，点「立即更新」即可升级；1.0.4 / 1.0.5 仍需手动下载一次。
- 新版本发布后旧 Key 可停用；提醒内测用户及时更新，否则其 AI 请求会报 Key 无效（更新模块本身不依赖 DeepSeek Key，仍可正常检测并升级 1.0.8）。

## 1.0.7 更新重点

### 1. AI 降本增效（不改体验、不换 Key）

- **默认关闭思考**：`thinkingLevel` 默认由 `low` 改为 `off`；对 1.0.5/1.0.6 老用户做一次性迁移——旧默认 `low` 且没有在设置里主动改过（`thinkingLevelExplicit !== true`）的自动变为 `off`，主动选过 `low` / `high` 的保留。设置页「思考强度」仍可手动切回「低 / 高」，切回后会记录为主动选择。
- **AI 结果本机缓存复用**（新增 `src/lib/aiCache.js`，localStorage key `shiyi_wrongbook_ai_cache_v1`，最多 60 条、30 天过期）：
  - 「错题精讲 / 同类题」按题目内容 + 模型配置缓存；「薄弱点分析 / 7 天计划」按错题和成绩数据上下文（排除 `generatedAt`）+ 模型配置缓存。
  - `AIModal` 打开时先查缓存，命中后直接展示并标注「已复用本机结果，本次未调用 DeepSeek、不消耗 token」，不再自动请求；底部新增「重新生成」按钮，只有点它才重新调用并覆盖缓存。即使用户中途关闭弹窗，已经返回的完整结果也会写入缓存，避免下次重复扣费。
  - 缓存 key 包含服务商、Base URL、模型、思考强度；换模型或改题目/数据后会自动失效重算。
- **上下文压缩**（`buildAIContext`）：最近错题 6→4 条、题干摘要 100→80 字、成绩历史 10→5 次、未来考试 8→5 场；单科成绩对象去掉空字段和全空位次。用 24 道示例错题实测，上下文 JSON 从 4329 字符降到 2565 字符（约 −41%）。
- **输出预算进一步下调**：错题精讲 2000→1500、同类题 1800→1100、薄弱点分析 2400→1800、7 天计划 2000→1500、作文升格 3000→2400；Prompt 增加「全文不超过 N 字 / 不整段复述 JSON」等约束，减少输出 token。
- **减少无效重试**：正文为空时不再自动重发一次完整请求（输入 token 会重复计费）；只有「思考把 token 用光（finish_reason=length）」且思考开启时，才自动关闭思考补一次。
- **体验 Key 原样保留**：`TEST_AI_KEYS` 的 DeepSeek / 智谱 Key 未改动，已领取测试 Key 的用户不受影响、无需重新配置；GLM-OCR 默认识图继续走自建服务器，不调用 DeepSeek。
- 实测参考：同一「薄弱点分析」提示词（24 道示例错题），`deepseek-flash` 低思考输出 2395 tokens（思考 767）→ 关闭思考 1799 tokens（约 −25%）；叠加缓存复用与上下文压缩后，重复打开同一分析为 0 token，首次生成成本也明显下降。以上为单次调用实测，实际花费以 DeepSeek 账单为准。

### 2. 主动更新推送

- `App.jsx` 中自动检查从「启动后 1.2 秒检查一次」升级为：启动检查一次 + **前台每 30 分钟**定时检查（`UPDATE_CHECK_INTERVAL`）+ **窗口重新获得焦点 / 页面回到前台**且距上次检查超过 5 分钟（`UPDATE_FOCUS_GAP`）时检查。
- 系统通知去重：`loadUpdateMemory` 新增 `notifiedUpdate`、`notifiedNotices`，同一版本 / 同一条公告只发一次系统通知，忽略版本后不再重复提醒；公告横幅仍按原逻辑展示。
- 1.0.6 及更早版本在下次启动时即可看到 1.0.7 横幅并用「立即更新并重启 / 立即下载并安装」升级；1.0.7 起应用一直开着也能在前台收到新版本提醒（Android 回到前台同样触发）。

## 1.0.6 更新重点

### 1. 应用内一键更新

- 顶部横幅与更新弹窗都提供「**立即更新并重启**」（macOS / Windows）或「**立即下载并安装**」（Android）按钮，点击后不再跳转浏览器或 GitHub，全程在应用内完成；弹窗实时显示下载进度（百分比 + MB）、解压 / 校验阶段与错误原因，失败可直接重试。
- **macOS（Electron）**：`electron/main.cjs` 下载 `macosZip` → 校验 ZIP 头 → 用 `ditto` 解压并核对 `CFBundleShortVersionString` → 生成后台 `apply.sh` 等待主进程退出后把新 `.app` 替换到原位置、移除 quarantine、重新 `open` 并清理临时目录；应用随后自动退出，由脚本拉起新版。
- **Windows（Electron）**：下载 Windows ZIP → PowerShell `Expand-Archive` 解压 → 生成 UTF-16LE 编码的隐藏 PowerShell 更新脚本（`-EncodedCommand`，避免中文路径批处理编码问题）→ 等待主进程退出后原子重命名旧目录、移动新目录、启动新 exe、失败自动回滚旧版；主进程 800ms 后自动退出。
- **Android**：`MainActivity.Bridge.installUpdate(url, version)` 由原生线程下载 APK 到应用缓存并回传进度（`window.__shiyiUpdateEvent`），校验 `PK` 头后通过自定义 `ApkProvider`（`content://com.shiyi.wrongbook.apkprovider/...`）拉起系统安装界面；首次会在系统设置里引导开启「允许安装未知应用」。
- **Web / 浏览器**：无法自动安装，点击后直接触发对应平台安装包下载，并提示手动覆盖安装。
- 下载由主进程 / 原生层完成，带 60 秒超时、重定向跟随与 Content-Length 完整性校验；桌面端若应用所在目录不可写会提前报错并提示手动下载。

### 2. 更新源与安装包托管（只保留最新版本）

- 更新清单只从自建服务器读取：`http://221.204.237.61/updates.json`（`src/lib/updates.js` 中的 `UPDATE_FEED_URLS` 仅此一项），不再请求 jsDelivr / GitHub。
- 安装包托管在 `http://221.204.237.61/releases/latest/`，对应服务器目录 `/var/www/glm-ocr/releases/latest/`；nginx 新增 `location /releases/`，开启目录列表（`autoindex`）、CORS、Range 断点续传与正确 MIME（apk / zip / dmg）。
- 服务器只保留**最新版本**的 4 个安装包（`Shiyi-<版本>-macOS-x64.dmg`、`-macOS-x64.zip`、`-Windows-x64.zip`、`-android.apk`），发布新版本时整目录替换，旧版本包不在服务器保留（本机 `release/v1.0.x/` 仍保留归档）。
- 发布流程：三端打包 → 上传到服务器暂存目录并核对 SHA-256 → 替换 `/var/www/glm-ocr/releases/latest/` → 更新 `/var/www/glm-ocr/updates.json`（`latest` / `notes` / `downloads` / `notices` 均指向新版本）→ 清理暂存。
- 更新清单 `notices` 继续支持公告推送（`id` 去重、`minVersion` / `maxVersion` / `expiresAt`）；`updates.json` 的 `downloads.releasePage` 指向服务器安装包列表页，弹窗底部保留「手动下载」链接作为兜底。

## 1.0.5 更新重点

### 1. 识图默认换成 GLM-OCR（自建服务）

- 题目、答案 / 解析、作文题目 / 正文、成绩单截图识图，默认全部走自建 **GLM-OCR**（0.9B 参数；版面分析 PP-DocLayoutV3 + 文字识别 glm-ocr）。
- 服务部署在自建服务器 `221.204.237.61`：Ollama（Vulkan GPU）加载 `glm-ocr:latest`，`glmocr.server` 只监听 `127.0.0.1:5002`，由 nginx 在 80 端口以 `POST /glmocr/parse` + Bearer Token 暴露；应用在「设置 → AI 大模型接入 → 识图模型」里可查看 / 修改服务地址与密钥。
- 服务端返回的 Markdown / HTML 表格会先清洗再回填：题目与作文去掉 Markdown 标记，成绩单由 `src/lib/examOCR.js` 解析「我的成绩 + 班级信息」两张表，自动填分数、位次、分差、等级分与班级均分 / 最高分（支持 HTML 表格与 Markdown 管道表格；解析不到标准表格且配置了备用视觉模型时自动回退）。
- 仍可在「识图引擎」里切回旧的 **AI 视觉模型（OpenAI 兼容）**（智谱 GLM-4V-Flash / 通义 / Kimi / OpenAI 等），测试 Key 里的智谱 Key 保留作备用；离线 OCR（Tesseract）继续作为第二按钮保留。
- macOS / Windows / Android 打包版通过本地代理转发识图请求（代理解除 CORS 限制，超时提高到 240 秒），Web 版直连（nginx 已返回 CORS 头）。

### 2. 联网获取更新推送

- 应用启动后自动读取更新清单 `updates.json`（`latest` / `notes` / `downloads` / `notices`），发现新版本时在页面顶部显示横幅，点「查看更新」弹出更新说明与三端下载按钮；桌面版同时发系统通知。
- 清单里的 `notices` 支持推送公告（按 `id` 去重，可设 `minVersion` / `maxVersion` / `expiresAt`），已读状态存在本机 `localStorage`。
- 设置页新增「版本与更新」：显示当前版本、自动检查开关、「检查更新」按钮、发布页入口和更新说明预览。
- 更新源（1.0.5 行为，已被 1.0.6 替代）：1.0.5 先读 jsDelivr（GitHub 仓库）再回退自建服务器；**1.0.6 起只读自建服务器 `http://221.204.237.61/updates.json`**，安装包也由服务器托管，详见「1.0.6 更新重点」。

### 3. 主模型调用省流（默认 DeepSeek）

- DeepSeek 默认模型由 `deepseek-chat` 升级为 **`deepseek-flash`**（DeepSeek-V4.1-Flash，当前官方更便宜、支持图像输入；测试 Key 同步更新）。
- 新增「**思考强度**」设置（只对 DeepSeek / OpenAI 推理模型生效）：
  - **关闭（最省 token）**：请求带 `thinking: { type: "disabled" }`，不产生思考 token；
  - **低（默认）**：`thinking: { type: "enabled" }` + `reasoning_effort: "low"`，比 DeepSeek 默认的 `high` 明显省 token；
  - **高**：接近默认档位。
- 实测同一句「回复：好」：默认 `deepseek-flash` 会先消耗思考 token（`max_tokens` 设小还会导致正文为空）；关闭思考后 completion 仅 16 token，「低」档 reasoning 约 88 token。错题本里绝大多数任务是结构化总结 / 讲解，低档或关闭足够用。
- 输出预算整体下调：错题精讲 3000→2000、薄弱点分析 4096→2400、7 天计划 3000→2000、同类题 3000→1800、作文升格 4096→3000；如果思考过程把输出预算用尽导致正文为空，会自动关闭思考再重试一次。
- AI 上下文瘦身：最近错题 8→6 条、题干摘要 120→100 字、成绩历史 24→10 次，降低输入 token。

![总览](docs/screenshots/dashboard.png)

## 已打包产物

服务器按渠道托管：**LTS 稳定版** 在 [/releases/latest/](http://221.204.237.61/releases/latest/)（当前 1.13.1），**Beta 测试版** 在 [/releases/beta/1.14beta/](http://221.204.237.61/releases/beta/1.14beta/)；旧 1.13 四包归档在 [/releases/1.13/](http://221.204.237.61/releases/1.13/)。本机产物（不进 Git）：`release/v1.14beta/`、`release/v1.13.1/`、`release/console/1.0.0/`。

**LTS 稳定版 1.13.1（1.13 长期支持线，界面 / 功能同 1.13 + 更新渠道）**

| 平台 | 文件（服务器 /releases/latest/） | 说明 |
| --- | --- | --- |
| macOS（Intel） | [Shiyi-1.13.1-macOS-x64.dmg](http://221.204.237.61/releases/latest/Shiyi-1.13.1-macOS-x64.dmg)（[.zip 自动更新用](http://221.204.237.61/releases/latest/Shiyi-1.13.1-macOS-x64.zip)） | 拖入 Applications 即可；1.13 可在 App 内一键更新 |
| Windows（x64） | [Shiyi-1.13.1-Windows-x64.zip](http://221.204.237.61/releases/latest/Shiyi-1.13.1-Windows-x64.zip) | 解压后双击 `拾遗错题本-1.13.1.exe`，免安装 |
| Android 10+ | [Shiyi-1.13.1-android.apk](http://221.204.237.61/releases/latest/Shiyi-1.13.1-android.apk) | versionCode 17，与 1.13 同签名，可覆盖安装 |

**Beta 测试版 1.14beta（界面改版 / 讲题台 / 匿名统计 / 更新渠道）**

| 平台 | 文件（服务器 /releases/beta/1.14beta/） | 说明 |
| --- | --- | --- |
| macOS（Intel） | [Shiyi-1.14beta-macOS-x64.dmg](http://221.204.237.61/releases/beta/1.14beta/Shiyi-1.14beta-macOS-x64.dmg)（[.zip 自动更新用](http://221.204.237.61/releases/beta/1.14beta/Shiyi-1.14beta-macOS-x64.zip)） | 覆盖安装，数据保留 |
| Windows（x64） | [Shiyi-1.14beta-Windows-x64.zip](http://221.204.237.61/releases/beta/1.14beta/Shiyi-1.14beta-Windows-x64.zip) | 解压后双击 `拾遗错题本-1.14beta.exe` |
| Android 10+ | [Shiyi-1.14beta-android.apk](http://221.204.237.61/releases/beta/1.14beta/Shiyi-1.14beta-android.apk) | versionCode 18，与 1.13 / 1.13.1 同签名，可覆盖安装 |

**独立控制台 1.0.0（只看 OCR 次数）**：`release/console/1.0.0/拾遗控制台-1.0.0-{macOS-x64.dmg,macOS-x64.zip,android.apk}`，独立签名，不随错题本渠道更新。

> 各平台的数据相互独立。换端时在「设置 → 导出备份」导出 JSON，再在新端导入即可。API Key 不写入备份。
> **1.13 用户**：打开应用会收到更新提示，一键应用内升级到 **1.13.1 LTS**（强制的弹窗来自旧 1.13 代码；升级后仍是 LTS，不会被推测试版）。**1.13.1 用户**：设置 → 版本与更新 → 更新渠道，默认「稳定版 LTS（1.13.1）」；想尝鲜可切「Beta 测试版（1.14beta）」→ 检查更新 → 一键升级；随时可切回 LTS。
> **1.14beta 用户**：可保留 Beta 接收后续测试版，也可切回 LTS 并下载 1.13.1 安装包覆盖（降级前请先导出备份，1.13.1 不认识讲题台等 1.14 新增数据）。
> **1.12 及更早**：识图会被服务端停用并提示更新（HTTP 426），请先手动安装 1.13.1 LTS 或 1.14beta。数据、设置与 AI 缓存都会保留；1.0.4–1.12 保存过的内置体验 Key 会自动清空，请按教程填入自己的 API Key。
> Windows 版请解压完整 ZIP 后运行文件夹里的 exe，不要只单独拷贝 exe（需要同目录的 dll、pak、locales、resources）。

## 立即运行

```bash
./start.sh
# 打开 http://127.0.0.1:4173
```

首次启动是**空错题本**，会先显示首次使用引导：选择语数英 + 物化生史地政六选三的选科组合，并按步骤配置 AI Key（可跳过）；之后可在「设置 → 备考信息」里随时修改选科。从录入第一道题开始。

其他方式：

```bash
pnpm install
pnpm dev       # 开发模式
pnpm build     # 生产构建
pnpm preview   # 预览 dist
pnpm test      # 数据/OCR/筛选/统计冒烟测试
```

## 首次使用引导与选科

首次打开空错题本时会弹出两步引导（已有错题的老用户不会被打断，默认沿用物化生，可在设置里调整）：

- 开篇显示品牌口号：`made by JBR`，随后 J / B / R 三个字母依次展开成 **`Just- Better- Review`**。
1. **选科组合（六选三）**：语文、数学、英语为必考；从物理、化学、生物、历史、地理、政治中选 3 门，支持「暂用默认：物化生」。
2. **配置自己的 API Key（可跳过）**：按 DeepSeek / 智谱 GLM / 通义千问 / Moonshot / OpenAI 给出分步说明与官方获取链接，可粘贴 Key、测试连接、完成并启用 AI；Key 仅保存在本机，不写入备份。
   - 自 1.13 起关闭内置公共 API 体验通道并删除体验 Key，引导页与设置页提供完整的「如何获取 API Key」教程（官方入口、分步操作、计费与安全提示）；不填 Key 也能正常使用错题本、组卷打印、复盘与成绩档案等核心功能。
   - 填入 API Key 并启用 AI 后，识图默认继续使用自建 **GLM-OCR**，无需另外申请识图 Key；也可以在设置里切换为智谱 GLM-4V-Flash 等 AI 视觉模型并填对应服务商的 Key。

选科结果保存在 `settings.profile.electives`，影响所有后续界面：错题录入的学科与知识点、错题筛选与组卷筛选、总览 / 薄弱分析的科目雷达与明细、成绩档案的录入科目与默认总分（语数英 450 + 三门选科 300 = 750）。之后可在「设置 → 备考信息 → 选科组合」修改，选满 3 门才能保存；切换选科不会删除已有数据，编辑旧考试时未选科目的成绩也会保留。

## 菜单结构（1.0.4 精简，1.0.5 沿用）

- **桌面侧栏**：总览 / 错题库 / 今日复盘 / 作文本 / 组卷打印 5 个主入口；「更多」可折叠展开，收纳薄弱分析、成绩档案、学习签到；**「教师工具」分组的「讲题台」**（1.14beta 新增，试用版）；设置固定在底部。当处于「更多」里的页面或从总览跳转过去时，菜单会自动展开并高亮当前页。
- **移动端底栏**：总览 / 错题 / 复盘 / 作文 + 更多（共 5 项）；点「更多」弹出面板，包含组卷打印、薄弱分析、成绩档案、学习签到、**讲题台**、设置，并保留对应角标 / 红点提示。
- 所有旧路由 hash（如 `#/analysis`、`#/exams`、`#/checkin`）保持可用，总览卡片、AI 弹窗等入口不受影响。

## 已实现功能

### 1. 错题录入

- **识图（默认 GLM-OCR，推荐）**：在录入窗口把题目图交给自建 GLM-OCR 识别，公式、分式和复杂排版更准，也不再消耗视觉大模型 token。仍可在设置里切换为旧版 AI 视觉模型（智谱 `glm-4v-flash` / 通义 `qwen-vl-plus` / Kimi / OpenAI 等）。答案/解析区域也有独立的原图上传和识图，只填答案与解析，不动题干。
- **离线 OCR**：Tesseract.js 本地模型；中文科目自动用 `chi_sim`，英语科目用 `eng`，不把图片上传到服务器。
- 支持相册导入 / 手机拍照 / `Ctrl/⌘+V` 粘贴截图；原图自动压缩后随错题保存，详情、打印和复盘里都能查看。答案页可以单独贴一张原图，和题目原图分开保存。
- 自动按「答案 / 解析 / 错因 / 我的答案」标题切分 OCR 文本，识别不到标题时全部作为题干，避免丢字。
- OCR 结果填入空白字段，可二次编辑；支持重新识别、覆盖、查看 OCR 原文。
- 题干、答案/解析都有 **「GLM-OCR 识图 / 手动输入」** 两种模式：识图只填空白字段，手动模式直接填写，随时可切换或混合使用。
- 手动录入完整兜底：题干、正确答案、我的错误答案、解析、个人错因、来源。
- 九科考纲知识点库（语数英 + 物化生史地政）；本地关键词归类器会在题干变化时给出「学科 · 知识点 · 错因」建议，可一键应用。
- 标签体系：学科、知识点、难度 1–5、错因六类、1–5 星、自定义标签。
- 保存并继续，适合考后连续录题。

### 2. 薄弱点分析

- 所选科目掌握度雷达图（语数英 + 三门选科），实时根据错题难度、星级、错因与复盘状态计算。
- 全科 / 单科筛选；自动高亮最弱 TOP 3 知识模块。
- 各科错题数、错题占比、掌握度、待复盘数、复盘正确率。
- 高频错因结构（环形图）与针对性建议。
- 近 8 周复盘正确率 + 新增错题趋势。
- 自动生成可读的薄弱总结；完整结构化数据已作为 AI 上下文准备好。
- 数据公式可解释：`100 − 平均错题权重 − 题量风险 + 复盘增益`。

### 3. 复盘

- 按星级和上次复盘时间自动生成今日队列，默认每轮 10 题。
- 先重做、再显示答案；展示上次错因、错误答案、正确答案与关键思路。
- 三档结果：未掌握 / 仍模糊 / 已掌握；自动影响掌握度和下次复习间隔。
- 支持复盘备注、跳过、整轮完成统计、下一轮队列。
- 每道错题保留完整复盘时间线。

### 4. 筛选、组卷、打印

- 按学科、知识点、难度、错误类型、星级、录入时间、复盘状态筛选。
- 全文检索覆盖题干、答案、错误答案、解析、错因、来源、标签、学科与知识点。
- 收藏、星级优先排序、批量勾选加入组卷篮。
- 组卷篮支持排序、移除、清空。
- 三种 A4 版式：
  - **只出题**：只保留题干与答题空间，不含答案；
  - **题目 + 解析**：题目在前，答案与解析另起一页；
  - **只错因复盘**：题目 + 我的错误答案 + 个人错因 + 正确思路。
- 打印样式完全隐藏界面，只输出试卷；A4 自动分页、题目不跨页。
- 「打印 / 导出 PDF」会调起浏览器打印，纸张选 A4，目标选「另存为 PDF」即可导出 PDF。

### 5. AI 预埋

设置页独立配置，**不在代码中内置任何 API Key**（1.13 起关闭内置公共 API 体验通道并删除体验 Key，需填入自己的 Key）：

- 服务商：DeepSeek / OpenAI / Moonshot(Kimi) / 智谱 GLM / 通义千问 / 任意 OpenAI 兼容接口。
- **获取 API Key 教程**：设置页与首次引导共用，覆盖 DeepSeek（推荐）/ 智谱 GLM / 通义千问 / Moonshot / OpenAI / 自定义·本地模型六个服务商，含官方入口、分步操作与计费/安全提示。
- 自定义 Base URL、模型名、API Key（本机保存、可显示/隐藏）。
- 测试连接、能力开关。
- **主模型和识图模型分开配置**：主模型默认 DeepSeek `deepseek-flash`，负责薄弱分析 / 错题精讲 / 7 天计划；识图默认自建 GLM-OCR（服务地址 + 访问密钥），也可切换为旧版 AI 视觉模型（独立服务商、Base URL、API Key 和模型）。
- **思考强度可调**：默认「低」（`reasoning_effort: low`），可一键改为「关闭（最省 token）」或「高」；AI 识图 / 成绩单抽取等确定性任务自动关闭思考。
- 分析请求遇到空返回会自动重试；思考过程把输出预算用尽时会自动关闭思考再试一次；reasoner 模型会自动省略 temperature；**只展示最终回答，不展示 reasoning_content 推理过程**。输出上限在 1.0.5 中整体下调以节省 token（见「1.0.5 更新重点」）。
- 已接通：
  - GLM-OCR 识图（题目 / 答案 / 作文 / 成绩单图片 → 文字，可切换 AI 视觉模型）；
  - AI 薄弱点分析；
  - AI 错题精讲；
  - AI 7 天复盘计划；
  - AI 同类题变式；
  - AI 成绩诊断（结合历次考试，自动进入薄弱点分析与 7 天计划）；
  - AI 作文自动优化（诊断、完整升格稿、可迁移修改点）；
  - AI 结果可保存回错题/作文。
- 预留接口：AI 智能组卷、阶段学习报告、外部同类题推荐。

> Web 版由浏览器直连模型接口，部分服务商可能限制 CORS。macOS / Windows / Android 打包版内置本地代理，模型请求由原生层转发，不受浏览器 CORS 限制；Key 仍只保存在本机。

### 6. 数据

- 默认写入浏览器 **IndexedDB**，自动保存，容量按浏览器配额（远大于 `localStorage` 的约 5MB）；支持通过自建同步服务在 Mac / Windows / Android / 网页之间合并错题、成绩档案、考试安排和作文。旧版 `localStorage` 数据会在首次启动时自动迁移到 IndexedDB。
- 图片压缩后存入本机 IndexedDB，单张通常 100–400 KB；不再受 5MB 限制，但浏览器仍会按磁盘配额管理。
- 备份导出为 JSON（含错题、成绩、考试安排、作文与复盘）；**导出文件不包含 AI Key 和同步密钥**。作文还可以在「作文本」里独立导出 HTML。
- 支持导入恢复、清空数据。
- 数据结构带 `schemaVersion`、`updatedAt`；自建同步的 `push/pull` 已实现，成绩档案和作文也走同一套合并逻辑。
- 生成 JSON 示例：

```json
{
  "id": "q_xxx",
  "subject": "math",
  "knowledge": "math-function",
  "stem": "已知 f(x)=x³−3x²+2，求闭区间最值。",
  "answer": "最大值 2，最小值 −2。",
  "myAnswer": "只比较了端点。",
  "analysis": "比较极值点与端点。",
  "wrongReason": "漏掉 f(0)。",
  "mistakeType": "计算失误",
  "difficulty": 3,
  "stars": 4,
  "tags": ["导数"],
  "mastery": "shaky",
  "reviewRecords": [{ "result": "fuzzy", "note": "端点与极值一起比较" }]
}
```

### 7. 成绩档案与考试安排

- **格式不统一也能录**：总分/满分、原始分/等级分、区/校/班/教学班位次、一本/本科分差、班级平均/最高、备注都可以只填一部分；不同考试满分不同也没关系。
- **近期考试安排**：把 4 次重要考试和模拟考排进来，7 天计划会优先服务最近一场；考前 1-2 天自动偏向整卷和错题回看。
- **截图自动填表 / 手动输入**：录入窗口顶部可切换「GLM-OCR 识图 / 手动输入」。识图模式把成绩单截图拖进去，点「GLM-OCR 识别并填入」，自建服务会识别两张表格并解析出主表（分数/位次/分差/等级分）和班级信息自动回填；切回 AI 视觉模型时走原有的 JSON 抽取流程。手动模式直接填各栏，两种模式可以随时切换，识别完也能继续手动改。
- **AI 结合分析**：成绩趋势、科目波动、位次变化、一本/本科差距、班级对比，由大模型按数据完整度分析；缺失会明确标注，不硬套统计模型。
- **全链路覆盖**：成绩档案进入 AI 薄弱点分析与 7 天复盘计划，也进入备份、导入和跨端同步。
- 支持大考成绩单常见的“我的成绩 + 班级信息”两张表：总分行、单科行、等级分、四类位次、一本/本科分差、行政班/教学班平均与最高。

![成绩档案](docs/screenshots/exams.png)

### 8. 学习签到

![学习签到](docs/screenshots/checkin.png)

- **录题即签到**：每天录入至少 1 道错题自动点亮当天，不需要额外点按钮；同一天录多道只记 1 天，但会累计题目数。
- 当前连续、最长连续、累计签到、本月签到、本周进度一眼可见；连续中断后从下一次录题重新开始。
- 本月签到日历、本周目标（默认 5 天/周）、3/7/14/30/60/100 天里程碑；首页有一条签到提醒。
- 签到只统计错题录入；作文不参与连续签到，避免把两套目标混在一起。

### 9. 作文本与 AI 升格

- **题目 / 材料识图**：上传、拍照或 `Ctrl/⌘+V` 粘贴题目图，GLM-OCR（或旧版 AI 视觉模型）或本地 OCR 填入题目；手动模式只保存原图，不识别。
- **作文正文 OCR**：手写作文拍照识别，保留段落和标点；也可以直接手打/粘贴。长作文建议分段识别，或使用输出上限更高的视觉模型。
- **自动字数**：按非空白字符实时统计（含标点），保存时写入 `wordCount`；列表和导出都会带上。
- 每篇作文记录：题目 / 材料、题目来源、写作时长（分钟）、字数、写作日期、作文正文、题目原图、作文原图。
- **AI 自动优化**：调用主模型生成「诊断 → 完整升格稿 → 可迁移修改点」，保留学生原观点和素材，不覆盖原文；结果随作文保存。
- **独立导出**：每篇可单独导出，也可一次导出全部；导出为自包含 HTML，包含上述所有字段、题目原图、作文原图、原文、AI 升格稿与修改建议，打开即可阅读或打印。作文同时进入完整 JSON 备份和跨端同步。

![作文本](docs/screenshots/essays.png)

### 10. 讲题台（1.14beta，教师工具 · 试用版）

见上方「1.14beta 更新重点 · 2. 讲题台」。要点：沿用本机优先的 IndexedDB 数据结构（`db.teach`），不进 AI 也能手动完成录入、排序、草稿与打印；AI 草稿需配置 API Key，生成结果始终标注「AI 草稿，需教师核对」，答案不确定时留空不编造；演示班级全部为虚构数据并显式标记，可一键移除。

### 11. 匿名使用统计、更新渠道与控制台（1.14beta）

- **匿名使用统计**：设置 → 本地数据与备份 → 匿名使用统计（默认开）可关闭；只上报随机安装标识、版本与平台，不采集题目 / 图片 / 成绩 / API Key。服务端统计页 <http://221.204.237.61/glmocr/stats> 可查看 OCR 次数、版本 / 平台分布、匿名活跃设备与留存。
- **更新渠道**：设置 → 版本与更新 → 更新渠道；LTS 1.13.1 长期保留，Beta 1.14beta 独立分发；切换后立即按对应渠道检查更新。
- **拾遗控制台**：独立 macOS / Android 应用，只读 `/glmocr/stats.json` 展示 OCR 使用次数，详见 `console/README.md`。

## 目录结构

```text
.
├── index.html
├── src
│   ├── App.jsx                 # 壳、路由、状态与全局动作
│   ├── styles.css              # 1.13 视觉系统、响应式、打印样式
│   ├── styles-1.14.css         # 1.14beta 墨色 + 靛蓝玻璃改版（后于 styles.css 引入）
│   ├── styles-teach.css        # 讲题台样式
│   ├── components              # 图表、抽屉、弹窗、首次引导、录题、打印文档、更新横幅/弹窗
│   │   └── teach/              # 讲题台录入弹窗、表单字段、讲稿打印文档
│   ├── data
│   │   ├── taxonomy.js         # 九科知识点、选科逻辑、错因、难度、离线归类器
│   │   ├── exams.js            # 考试类型、默认满分、成绩学科
│   │   ├── teachDemo.js        # 讲题台虚构演示班级（isDemo 标记）
│   │   └── seed.js             # 默认设置与测试用示例数据（不预置到初始库）
│   ├── lib
│   │   ├── stats.js            # 掌握度/薄弱分析/趋势/筛选
│   │   ├── checkins.js         # 录题签到、连续天数、周目标与月历
│   │   ├── essay.js            # 作文自动字数、独立 HTML 导出
│   │   ├── ocr.js              # Tesseract 初始化、图片压缩、文本分区
│   │   ├── glmocr.js           # 自建 GLM-OCR 客户端、Markdown 清洗与表格提取
│   │   ├── examOCR.js          # 成绩单两张表的 Markdown/HTML 解析
│   │   ├── deviceId.js         # 1.14beta：匿名安装标识、平台识别、统计开关
│   │   ├── teach.js            # 讲题台纯逻辑：优先级、名单去重、讲稿 HTML、演示合并
│   │   ├── teachAI.js          # 讲题台 AI 草稿（需 Key，标注需教师核对）
│   │   ├── teachImage.js       # 讲题台题目图片压缩
│   │   ├── aiCache.js         # AI 结果本机缓存（命中复用、30 天过期、最多 60 条）
│   │   ├── updates.js          # 版本比较、更新清单解析、LTS/Beta 渠道与公告过滤（更新源：自建服务器）
│   │   ├── updater.js          # 应用内更新：平台选择、桌面/Android 桥接与 Web 下载兜底
│   │   ├── ai.js               # OpenAI 兼容 API 封装、思考强度与 Prompt
│   │   ├── sync.js             # 自建同步的合并与 push/pull
│   │   └── storage.js          # 本地存储、导入导出
│   └── views                   # 总览/错题库/作文/组卷/分析/成绩/复盘/签到/讲题台/设置
├── updates.json                # 联网更新清单（顶层=LTS 1.13.1；channels.lts / channels.beta；公告）
├── public
│   ├── ocr                     # 离线 OCR worker、WASM、chi_sim/eng 模型
│   ├── icons                   # PWA 图标
│   ├── manifest.webmanifest
│   └── sw.js
├── electron                    # macOS / Windows 桌面壳、静态服务、AI 代理（透传版本/匿名统计头）
├── android                     # Android WebView 壳、本地服务、打印/相机/代理、APK 更新下载与安装
├── console                     # 独立产品线「拾遗控制台」（只读 OCR 次数；macOS Electron + Android 壳）
├── scripts                     # 冒烟测试、make-ico、macOS / Windows / Android 打包脚本（从 package.json 读版本）
├── sync-server                 # 自建跨端同步服务（Python 标准库）
├── release                     # 打包产物（不进仓库）
│   ├── v1.14beta               # 当前 Beta 全平台成品：DMG / ZIP / Windows ZIP / APK / 安装说明
│   ├── v1.13.1                 # LTS 维护版全平台成品（与 1.13 同界面 + 更新渠道）
│   ├── console/1.0.0           # 拾遗控制台 macOS / Android 成品
│   └── archive                 # 旧版本归档（v1.0.x 等）
└── docs                        # 功能说明、更新渠道 / 匿名统计说明、项目说明海报、GIT上传说明与 screenshots/
```

## OCR 与 AI 识图

- **GLM-OCR（默认，优先推荐）**：题目、答案、作文与成绩单统一走自建 GLM-OCR。服务端 `221.204.237.61` 用 Ollama（Vulkan GPU）跑 `glm-ocr:latest` + `glmocr.server` 做版面分析与文字识别，nginx 80 端口以 `POST /glmocr/parse` + Bearer Token 暴露；应用在设置页配置服务地址与密钥。桌面 / Android 经本地代理转发，Web 直连（已开 CORS）。服务端启动脚本在服务器 `/home/songze/glm-ocr/start_ocr_service.sh`。
- **版本门槛（1.14beta 起双渠道）**：nginx 只放行 `X-Shiyi-Version` 为 1.13 系列 LTS（1.13 / 1.13.1 / 1.13.x）或任意 `x.ybeta`（如 1.14beta）的请求；1.12 及更早、`1.13-beta`、非 beta 正式版仍返回 **426 + 中文更新提示**。1.14beta 客户端识图时还会附带 `X-Shiyi-Platform` / `X-Shiyi-Device`（可在设置关闭），仅用于匿名统计。
- **AI 视觉模型（备用）**：可在「识图引擎」切回，支持智谱 / 通义 / Kimi / OpenAI；智谱 `glm-4v-flash` 目前免费。
- **离线 OCR**：模型/核心在 `public/ocr/`，约 10 MB；中文科目用 `chi_sim`，英语科目用 `eng`；首次加载语言包后离线可用。
- 数学/物理公式仍建议人工核对；GLM-OCR 与 AI 识图通常比离线 OCR 准，但不能保证 100%。
- 识别结果会自动把 LaTeX 转成可读符号：`\frac{1}{2}` → `1/2`、`x^2` → `x²`、`\sqrt{x}` → `√x`、`\ce{H2O}` → `H₂O`；`cases`、矩阵、希腊字母、上下标也会处理。AI 识图和离线 OCR 都生效。
- 识别文本按常见标题切分，兼容 Markdown 加粗、`【答案】` 等格式；「错因」误识别为 `A:` 时有上下文兜底。

![AI 识图](docs/screenshots/ai-ocr.png)

## 打包与构建

### macOS（Intel）

产物：`release/v${VERSION}/拾遗错题本-${VERSION}-macOS-x64.dmg`、`.zip`（当前 `VERSION=1.14beta`，1.13.1 LTS 在 `lts/1.13` 分支以 `VERSION=1.13.1` 构建）。

```bash
./scripts/build-macos.sh
VERSION=1.13.1 ./scripts/build-macos.sh   # 可选：覆盖版本号
```

脚本从 `package.json` 读取版本（`BUNDLE_VERSION` 去掉 beta 等后缀用于应用包元数据），重新构建 Web 产物、生成图标、用 Electron 打包 `.app`、ad-hoc 签名，并输出 DMG / ZIP，完成后自动清理 `release/` 下的中间目录。前置：Node 20+（项目内 `.runtime/node` 已替换为 x64）、已执行 `pnpm install`。

### Windows（x64）

产物：`release/v${VERSION}/拾遗错题本-${VERSION}-Windows-x64.zip`（解压后双击 `拾遗错题本-${VERSION}.exe`，免安装）。

```bash
./scripts/build-windows.sh
```

脚本从 `package.json` 读取版本（exe 版本资源用纯数字 `BUNDLE_VERSION`），重新构建 Web 产物、用 `scripts/make-ico.mjs` 生成多尺寸 `.ico`，再用 Electron Packager 打出 Windows x64 免安装目录并压缩为 ZIP，完成后自动清理 `release/` 下的中间目录。在 macOS 上即可交叉打包，首次运行会从 `ELECTRON_MIRROR`（默认 npmmirror）下载 Windows 版 Electron。前置：Node 20+、macOS 的 `sips`（生成各尺寸图标）、Python 3（生成带 UTF-8 文件名标记的 ZIP）。Windows 包未做代码签名，首次运行可能触发 SmartScreen 提示。

### Android（10+）

产物：`release/v${VERSION}/拾遗错题本-${VERSION}-android.apk`（当前 1.14beta：versionCode 18，versionName 1.14beta；1.13.1 LTS：versionCode 17；minSdk 29，targetSdk 34；签名用 `android/keys/shiyi-release.jks`，与 1.13 相同）。

```bash
ANDROID_SDK_ROOT=/path/to/android-sdk JAVA_HOME=/path/to/jdk17 ./scripts/build-android.sh
VERSION_CODE=17 ./scripts/build-android.sh   # 可选：覆盖 versionCode（默认 18，顺序 15→17→18）
```

前置：JDK 17、Android SDK Platform 34、Build-Tools 34.0.0。脚本直接调用 `aapt2 / javac / d8 / zipalign / apksigner`，不依赖 Gradle 和 Android Studio。若未设置环境变量，脚本默认读取 `/tmp/android-setup/sdk` 与 `/tmp/android-setup/jdk/Contents/Home`。

原生壳自带：本地 HTTP 服务（`127.0.0.1:47822`）承载 Web 资源、相机/相册选择、系统打印桥接、备份文件保存到「下载/拾遗」、AI 请求本地代理，以及 1.0.6 新增的 APK 更新下载与系统安装器拉起（`ApkProvider`）。APK 用项目内 `android/keys/shiyi-release.jks` 签名，更新时请保留该文件。

打印走系统打印服务；Android 端在打印对话框里选「另存为 PDF」。

## 跨端同步

当前采用自建同步服务，不依赖云厂商，数据留在自己手里：

1. 在 Mac 上双击 `sync-server/启动同步服务.command`，记下窗口里的**局域网地址**和**同步密钥**。
2. 各端打开「设置 → 跨端同步」，填入地址和密钥并保存：
   - Mac 可用 `http://127.0.0.1:47830`；
   - Windows / 手机必须用 Mac 的局域网地址，例如 `http://192.168.1.10:47830`。
3. 先点「测试连接」，再点「立即同步（合并）」。可打开「打开 App 时自动合并」。
4. 手机和电脑需在同一 Wi-Fi。跨网络可以装 Tailscale，或把 `sync-server` 部署到 VPS（务必只开 HTTPS 并使用强密钥）。

同步内容：错题、题目图片、组卷篮、成绩档案、考试安排、作文（含原图与 AI 优化）。不同步：AI Key、同步密钥、各端自己的设置。
冲突规则：同一道题按 `updatedAt` 较新的胜出；删除不会自动传播，删除后用「上传本机覆盖远端」。
数据量：本机改用 IndexedDB 后不再受 5MB 限制；同步服务单次请求上限已提高到约 200MB，图片特别多时仍建议分批同步或先导出备份。

> 同步服务只监听 `0.0.0.0:47830`，用密钥保护；不要在公网直接暴露 HTTP。`sync-server/data/` 是数据和密钥，首次运行自动生成。

## 验证记录

- `node scripts/smoke.mjs` 通过（测试用示例数据、九科与六选三选科逻辑、掌握度、筛选、OCR 分区、Markdown/【】标题解析、AI 上下文）。
- `vite build` 通过。
- Chromium 桌面 / 390×844 移动端全页面无 console error。
- 离线 OCR 在浏览器与 Electron 打包版实测可用（中文科目改用 `chi_sim` 后，题干分类与文字识别明显更稳）。
- 用本地 mock 视觉接口 + 无 CORS 响应验证了 AI 识图、图片上传、Authorization 传递、字段回填和本地代理。
- 用两个独立 mock 验证了主模型/识图模型分离：AI 识图走智谱 Base URL + 智谱 Key，主模型测试走 DeepSeek Base URL + DeepSeek Key，互不串用。
- AI 分析空返回：验证了空 content 自动重试、`max_tokens` 4096、reasoner 模型省略 temperature；只返回 reasoning_content 时直接报错，不展示推理过程。
- 打包版 AI 代理：验证了 `Accept-Encoding: identity` 与 gzip 响应转发，避免代理把压缩响应当成空文本；macOS、Windows、Android 桌面/原生壳共用同一套代理逻辑。
- 修复智谱 GLM-4V-Flash 的 `max_tokens` 上限：识图请求自动限制到 1024；DeepSeek 等主模型仍使用原有长度。
- 跨端同步：验证了合并、更新、pull、覆盖、错误密钥、409 冲突重试；UI 实测「测试连接」和「立即同步」可用；成绩档案与考试安排也参与合并。
- 成绩档案：AI 上下文包含成绩/考试安排（实测 prompt 含考试名称与天数）；UI 实测成绩页、AI 成绩诊断、录入保存；同步合并与导入保留成绩。
- 成绩单识图：用模拟视觉接口验证了“我的成绩 + 班级信息”两遍识别、JSON 解析、总分行/单科位次/等级分/班级均分回填和保存；真实模型需要你用自己的 Key 试一张图。
- 答案/解析识图：验证了答案原图上传、AI 识图只填答案/解析/错因、保存后题目原图与答案原图都能在详情里查看。
- LaTeX 转符号：分式、根号、上下标、希腊字母、cases、矩阵、`\ce` 化学式、`\text` 等测试通过；UI 实测 AI 识图结果不再出现 `$` / `\frac`。
- Android 本地静态服务的资源路径已修正（APK assets 根目录不再重复加 `assets/` 前缀），用 JVM harness 验证首页、JS、OCR 资源均返回 200。
- Android 的本地静态服务与 AI 代理用 JVM harness 验证了资源路径、MIME、OCR 资源、404 与代理转发。
- DMG 通过 `codesign --verify`；APK 通过 `apksigner verify`（v3）。
- 通过 Chrome `printToPDF` 验证 A4 输出：自动分页、无界面元素、题目不跨页。
- 验证了空数据状态、旧示例错题清理、设置保存、复盘写入和刷新持久化。
- 1.0.1：验证了 localStorage→IndexedDB 自动迁移、刷新/重启后数据保留、题干/答案/成绩单三种录入的 AI 识图与手动模式切换；1.0.1 包 CFBundleVersion / APK versionCode 2 & versionName 1.0.1 校验通过。
- 1.0.2：验证了签到连续天数、周目标、月历、里程碑；作文题目/正文 AI 识图与手动模式、字数自动计算、AI 优化结果保存、单篇/全部 HTML 导出含全部字段；作文参与备份、导入和同步合并；1.0.2 包版本与签名校验通过。
- 1.0.3：首次使用引导（六选三选科 + API Key 导引）与选科动态生效链路实测通过；macOS（CFBundleShortVersionString 1.0.3、ad-hoc 签名校验通过）、Windows（PE32+ x64、内置版本 1.0.3、ZIP UTF-8 文件名）、Android（versionCode 4 / versionName 1.0.3、v3 签名）三端 1.0.3 包校验通过。
- 1.0.4：开篇口号动效、测试 Key 一键填入 DeepSeek 主模型 + 智谱 GLM-4V-Flash 识图并保存到设置、精简后的桌面侧栏 / 移动端「更多」面板实测通过；macOS（1.0.4、ad-hoc 签名通过）、Windows（PE32+ x64、`拾遗错题本-1.0.4.exe`、内置 1.0.4）、Android（versionCode 5 / versionName 1.0.4、v3 签名）全平台产物汇总至 `release/v1.0.4/` 并校验通过。
- 1.0.5：自建 GLM-OCR 网关（nginx `/glmocr/parse` + Bearer Token + CORS）实测健康检查、401 鉴权、OPTIONS 预检与公网识别；成绩单测试图 8.3 秒返回两张完整表格；`parseExamTablesFromMarkdown` 解析分数/位次/分差/等级分/班级均分通过；浏览器实测设置页「测试识图」返回 `TEST 123`、DeepSeek `deepseek-flash` + 关闭思考「测试连接」返回正常；联网更新公告横幅与弹窗在浏览器实测显示、已读后不再重复；`node scripts/smoke.mjs` 新增 DeepSeek 思考强度参数、GLM-OCR Markdown/表格、成绩单解析、版本比较与公告过滤测试通过；`vite build` 通过。
- 1.0.6：更新源改为自建服务器（`updates.json` 与 `/releases/latest/` 实测 200、CORS、Range 206、文件大小与 SHA-256 和本地一致）；服务器安装包目录只保留 1.0.6 四个包；`node scripts/smoke.mjs` 新增平台选包、更新按钮文案、桥接检测与 1.0.6 公告过滤测试通过；`vite build` 通过；macOS 更新替换脚本用临时假 `.app` 验证「旧目录 → 备份、新应用替换、打开新版本、清理临时目录」通过；Android APK 构建通过（versionCode 7 / versionName 1.0.6、v3 签名、含 `REQUEST_INSTALL_PACKAGES` 与 `ApkProvider`）；Windows ZIP 与 macOS DMG/ZIP 已生成。Windows 更新脚本与 Android 真机安装流程未在对应设备上实机验证。
- 1.0.7：`node scripts/smoke.mjs` 新增默认关闭思考 / 旧默认 low→off 迁移 / 主动设置保留、AI 缓存写入读取删除过期与 60 条裁剪、上下文条数裁剪、通知已读去重字段、更新检查间隔与 1.0.7 公告过滤测试通过；`vite build` 通过；24 道示例错题上下文 JSON 由 4329 字符降到 2565 字符（约 −41%）；同一分析提示词实测低思考 2395 completion tokens（思考 767）→ 关闭思考 1799 tokens。
- 1.0.8：内置体验 Key 替换为新 Key（`/models` 校验通过）；`node scripts/smoke.mjs` 与 `vite build` 通过；三端重新打包到 `release/v1.0.8/`（Android versionCode 9 / versionName 1.0.8）；服务器 `/releases/latest/` 已替换为 1.0.8 四个包、`updates.json` 指向 1.0.8。
- 1.11：`node scripts/smoke.mjs` 新增自动分题（题号链、括号小问不误拆、小数/时间排除、从第 12 题开始、GLM-OCR 版面 bbox 并集与像素坐标换算）与建模导出（CSV 列/BOM/Brier、JSON 结构）断言并全部通过；Electron 预览端到端实测（模拟 GLM-OCR 响应 + 画布上传多题照片）：勾选 3 题→取消第 2 题→分条录入 2 道，错题库 24→26 条，两条均带 `splitFrom`、数学知识点与按题裁剪的 JPEG 原图；复盘实测不拖自评滑块只写 `predictedP`、拖动到 85% 后写入 `confidenceP=0.85`；模型中心显示数据收集进度（预测/自评/回测/N1）与导出按钮，校准报告正常。三端 1.11 包生成并校验（macOS CFBundle 1.11、Windows asar 内置 `ShiyiDesktop/1.11` 与 1.11 前端、Android versionCode 12 / versionName 1.11 / 同签名 v3 证书一致）；服务器 `/releases/latest/` 为 1.11 四包（SHA-256 与本地一致），nginx 门槛 1.11：无头与 1.0.10 头返回 426 中文提示，1.11 头可穿透；线上 `updates.json.latest = 1.11`。
- 1.12：`node scripts/smoke.mjs` 新增版面块/纯文本 LaTeX 转换断言（`f(x)=(x²-1)/(x+1)`、`aₙ₊₁=2aₙ+1`、`∑ᵢ₌₁ⁿ aᵢ` 等）并通过；Electron 预览端到端实测逐题核对流程：勾选 3 题点「核对并录入所选」后题库仍为 24 条（未直接入库），逐题修改题干/答案/我的答案/解析/错因/来源/D4/错误类型/标签后保存 → 第 1 题生效且自动进入第 2 题，测「返回勾选」后原图恢复且无保存，Q2 保存后 26 条，点回第 1 题改答案并「保存修改」仍为 26 条（不重复）且答案更新，Q3「保存并完成」后 27 条、3 条均带 splitFrom 与裁剪 JPEG 图；勾选面板、核对条与表单里公式均已转为可读符号。
- 1.13：`node scripts/smoke.mjs` 通过（新增 1.13 feed / 公告分流：1.12 仍见旧公告+关停公告、1.13 见关停公告+1.13 公告、关停公告 6 行正文、旧内置 Key 指纹迁移清空与自己的 Key 保留、六服务商教程数据断言）；Electron 实测：1.12 种子设置（旧 DeepSeek / 智谱内置 Key）升级后两输入框自动清空且可正常显示/隐藏，设置页与首次引导第 2 步显示「公共 API 体验通道已暂时关闭」提示与 DeepSeek 5 步获取教程（3 条计费/安全提示、官方链接），全程无「使用测试 Key」入口；三端 1.13 包校验（macOS CFBundle 1.13；Windows `拾遗错题本-1.13.exe`；Android versionCode 15 / versionName 1.13、与 1.12 同签名 v3 证书；三端包内均无旧 DeepSeek/智谱 Key 与 `TEST_AI_KEYS`，含公告与教程文案）；服务器 `/releases/latest/` 为 1.13 四包（SHA-256 与本地一致）、旧 1.12 与 beta 渠道 404；nginx 门槛 1.13：1.12 / 1.13-beta / 1.11 / 无版本头均返回 426 中文提示，1.13 头可穿透；线上 `updates.json.latest = 1.13`，1.12 用户 `hasUpdate=true`、1.13 `hasUpdate=false`。
- 1.13.1 LTS（`lts/1.13` 分支）：`node scripts/smoke.mjs` 通过（含渠道解析、1.13→1.13.1 可升级、1.13.1+LTS 不提示、1.13.1+Beta 可升级 1.14beta、1.14 尝鲜公告等断言）；无头浏览器实测 1.13.1 设置页显示「更新渠道」按钮、默认 LTS、状态「已是最新 LTS 版本 v1.13.1」，切 Beta 后弹出「必须更新到 v1.14beta」且内容为 1.14beta 更新说明，无 console 报错；三端 1.13.1 包校验（macOS CFBundle 1.13.1、Windows `拾遗错题本-1.13.1.exe`、Android versionCode 17 / versionName 1.13.1 / 同签名 `61b907c7…`；包的 JS 含「更新渠道」与 1.13.1、不含「讲题台」；DMG 校验通过）；服务器 `/releases/latest/` 为 1.13.1 四包（SHA-256 与本地一致），旧 1.13 归档到 `/releases/1.13/`；线上实测：旧 1.13 + LTS → `latest 1.13.1 / hasUpdate=true`；1.13.1 + LTS → 无更新；1.13.1 + Beta → `hasUpdate=true`（1.14beta）；1.14beta + LTS → `isDowngrade=true` 且下载链接指向 1.13.1；1.14beta + Beta → 无更新。
- 1.14beta：`node scripts/smoke.mjs` 通过（含讲题台排序 / 名单去重 / 讲稿导出 / AI 草稿解析、匿名安装标识与开关、更新请求参数、双渠道解析与公告分流断言）；`vite build` 通过；无头浏览器实测首次引导→总览/错题库/组卷/薄弱分析/模型中心/设置，以及讲题台载入虚构演示班级（3 卷 15 题）、1440 与 390 宽均无横向溢出、无 console 报错；三端 1.14beta 包校验（macOS CFBundle 1.14、Windows `拾遗错题本-1.14beta.exe`、Android versionCode 18 / versionName 1.14beta / 同签名；包内 JS/CSS 含「讲题台」「匿名使用统计」「更新渠道」「稳定版 LTS」「isDowngrade」；DMG 校验通过）；服务器 `/releases/beta/1.14beta/` 四包 206 可达且 SHA-256 与本地一致，`/releases/latest/` 保持 1.13.1；nginx 门槛：1.13 / 1.13.1 / 1.14beta / 2.0beta → 400 穿透，1.12 / 1.13-beta / 1.14 → 426；匿名统计实测：带 `X-Shiyi-Version: 1.14beta / X-Shiyi-Platform: macos / X-Shiyi-Device` 的真实 OCR 200 后 `total 18→19`、`byVersion` 出现 `1.14beta`、`byPlatform` 增加 `macos`、`devices.total/activeToday/newToday=1`；浏览器更新检查带 `?v=1.14beta&p=macos&d=<uuid>` 正常入账；`/glmocr/stats` 页面显示新卡片。
- 拾遗控制台 1.0.0：用真实接口验证控制台页面显示今日 / 累计 OCR 次数、近 14 天柱状图与断网缓存，无控制台报错；macOS ZIP 校验 bundle id `com.shiyi.console`、版本 1.0.0、窗口高度 920；Android APK 校验 versionCode 1 / versionName 1.0.0 / 独立签名 / 资源完整；DMG `hdiutil verify` 通过。控制台 Android 包未在真机安装验证；macOS 包未实际弹窗启动（界面用浏览器实测）。

## 已知边界

- 纯前端 PDF 导出使用浏览器打印（保存为 PDF），不是服务端生成 PDF 文件；这是为了保持零后端、中文排版与 A4 分页稳定。
- 本机数据存于 IndexedDB，容量按浏览器/系统磁盘配额，不再有固定的 5MB 上限；大量图片时仍请定期导出备份。
- macOS 包为 Intel x64；Apple Silicon 需要 Rosetta，或按 arm64 重新打包。Windows 包为 x64 免安装版，未做代码签名，SmartScreen 可能提示“仍要运行”。
- Android APK 最低 Android 10；未在真机 / 模拟器上完整走查 UI。若页面打不开，先确认 47822 端口未被其他应用占用。
- 离线 OCR 对公式仍不稳定；GLM-OCR 识图需要自建服务（`221.204.237.61`）在线，当前走 HTTP + Bearer Token（未上 HTTPS），请勿用该通道传输敏感图片；服务不可用时自动提示，可在设置里切回 AI 视觉模型（需要自己的 Key 和网络）。
- 联网更新与一键更新依赖自建服务器 `221.204.237.61` 的 `updates.json` 与 `/releases/latest/` 可达（HTTP，未上 HTTPS）；完全离线或更新源被拦截时自动检查静默失败，不影响使用。
- 应用内一键更新：桌面端要求应用目录可写（放在只读目录 / 无权限位置会提示改用手动下载）；macOS 自动更新使用 ZIP 包（DMG 仅用于首次安装）；Android 首次需在系统设置中“允许安装未知应用”，之后会拉起系统安装界面由用户确认；Web 浏览器版只能下载安装包，无法自动安装。
- 服务器采用 HTTP 明文提供更新清单与安装包，且未做安装包签名校验（macOS 为 ad-hoc 签名、Windows 未签名、Android 为自签名）；请仅在可信网络下使用，并避免在服务器上存放其他敏感内容。
- 1.13 起不再内置任何公共 API 体验 Key（DeepSeek / 智谱均已在客户端删除），AI 能力需填入自己的 API Key。旧版本（1.0.4–1.12）安装包与公开 Git 历史中仍带有已下线的内置 Key 明文，必须在 DeepSeek / 智谱后台**吊销旧 Key** 后才真正失效；旧的「使用测试 Key」入口在 1.13 中已移除。
- 自建 GLM-OCR 的默认服务令牌 `GLMOCR_DEFAULT_TOKEN` 仍内置于客户端中（1.13 未改动，用于默认识图）；仓库保持公开时建议后续轮换该令牌或在服务器侧加限流。
- 作文 OCR 对手写长文可能因视觉模型输出上限截断；建议分段识别或换用长输出模型。AI 升格只提供文本建议，不替代老师的最终判断。
- 各平台数据独立存储；换端可用「设置 → 导出备份」JSON，或启用自建跨端同步。
- 跨端同步需要一台在线的同步服务（通常就是你的 Mac）；同步不含删除操作，删除后用覆盖同步。
- Web 版 AI 直连可能受 CORS 限制；macOS / Windows / Android 打包版已用本地代理解决。
- 成绩分析由大模型完成，不提供传统统计模型；数据缺失或满分不一致时，只做得分率/位次/分差层面的比较，并明确标注“数据不足”。
- 成绩单识图依赖 GLM-OCR 或视觉模型，表格文字模糊、跨页或表头缺失时可能识别不全；GLM-OCR 只支持标准表格结构，特殊版式会提示切换 AI 视觉模型。填报前请核对，识别结果可以手动修改。
- DeepSeek 思考强度只对 `deepseek-*` / OpenAI 推理模型生效；其他 OpenAI 兼容服务商不传相关字段。自建 GLM-OCR 服务与服务器需保持开机，服务器重启后要运行 `/home/songze/glm-ocr/start_ocr_service.sh`。
- 1.14beta 为测试版，可能不稳定；1.13.1 才是不含 1.14 新功能的长期支持版（LTS）。1.13 用户升级到 1.13.1 的一步是强制弹窗（旧 1.13 代码无法提供可选分支），但 1.13.1 默认 LTS，不会被推测试版。
- 1.14beta → 1.13.1 降级不会自动迁移数据：1.13.1 不认识 `db.teach` 等 1.14 新字段，降级前请先导出备份；错题 / 成绩 / 作文等原有数据可继续使用。
- 讲题台为教师试用工具，不自动推断知识点 / 不合并跨卷题号 / 不诊断学生；AI 草稿仅在已配置 API Key 时可用，必须由教师核对后使用，答案不确定时留空。演示班级全部为虚构数据，导入后有明显标记，可一键移除。
- 匿名使用统计默认开启，可在设置关闭；它只上报随机 UUID 安装标识、版本与平台，不采集题目、图片、成绩、API Key 或硬件标识；清除应用数据 / 重装会生成新的安装标识，多端会分别计数。服务端统计页为公开只读聚合数据，若需限制访问请自行在 nginx 加鉴权。
- 更新渠道：`/releases/latest/` 只保留 LTS 当前版本（1.13.1），旧 1.13 在 `/releases/1.13/`，Beta 在 `/releases/beta/<version>/`；以后发新 beta 需要同步更新 `updates.json.channels.beta` 与上传 beta 目录，并递增 Android versionCode（保证大于 LTS）。1.13.1 源码在 `lts/1.13` 分支（`docs/1.13.1-LTS.patch` 为相对 v1.13 的补丁）。
- 拾遗控制台为独立产品线，只有 macOS 与 Android，数据源为 `/glmocr/stats.json`；修改统计服务字段时注意保持旧字段兼容，否则控制台需要同步更新。控制台 Android 包未经真机完整走查，macOS 包未在实体机点开安装校验。

## 许可

第三方组件与许可见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
