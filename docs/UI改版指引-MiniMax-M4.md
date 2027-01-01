# 拾遗 · 高三全科错题本 — UI 改版交接指引

> **交接对象**：MiniMax M4（UI 改版负责人）
> **项目版本**：1.13（长期发行版，`main` @ `f877973`，tag `v1.13`）
> **交接时间**：2026-12-30
> **交接原因**：用户对现有 UI 不满意，希望由你主导改版。你此前对本项目一无所知，请先完整读完本文件，再读 `README.md` 的「1.13 更新重点」「已实现功能」「目录结构」「已知边界」，然后启动项目、浏览页面、再动手。

---

## 0. 可直接复制的开场词

把下面这段和本文件一起发给 MiniMax M4：

```text
你是「拾遗 · 高三全科错题本」UI 改版的负责人。请先完整阅读 docs/UI改版指引-MiniMax-M4.md 和 README.md 的相关章节，再启动项目浏览现有界面。
第一步先不要改代码：请先输出「现状诊断 + 2~3 个改版方向 + 分阶段改动计划 + 风险点 + 最多 4 个需要我确认的问题」，等我确认方向后再动手。
硬约束：不改业务逻辑、数据结构、版本号、updates.json、构建与打包脚本；不引入新依赖和外网资源；必须保留首次引导、API Key 公告与教程、强制更新弹窗、A4 打印隔离，以及桌面端和移动端的全部现有功能。
```

---

## 1. 一句话任务

这是面向中国高三学生的全科错题本，目前版本 **1.13**（2026-12-27 发布，之后较长一段时间作为长期发行版）。用户觉得现在的界面不好看/不好用，想让你改版；**目前还没有给出具体风格方向**，所以你的第一轮交付不是代码，而是「理解 + 方案 + 需要用户确认的问题」。

你是 **UI/UX 设计与前端表现层实现**，不是产品逻辑重构者。允许你把界面做得更现代、更清晰、更好用；不允许把错题本的计算、存储、AI、OCR、更新、打印等业务逻辑改坏。

---

## 2. 项目速览

### 2.1 产品是什么

- **名称**：拾遗 · 高三全科错题本（品牌印章是「拾」字，英文名 SHIYI，作者署名 Just-Better-Review）
- **slogan**：把做错的题，变成下一次的分数。
- **用户**：中国高三学生（语数英必考 + 物理、化学、生物、历史、地理、政治「六选三」）。
- **核心价值**：把错题收集、薄弱分析、间隔复盘、组卷打印、作文升格、成绩档案、学习签到、数学建模沉淀在**同一套本机优先的数据底座**上。
- **使用场景**：考后一次性拍多题录入 → 日常碎片化复盘 → 考前按筛选条件组卷打印错题卷 → 大考后录成绩看趋势。**移动端优先**（拍照/录入/复盘），但桌面端大量用于组卷打印、模型中心、设置和批量整理。

### 2.2 四个交付形态（同一套前端代码）

| 形态 | 说明 |
| --- | --- |
| Web / PWA | 浏览器直接打开；可安装为 PWA；数据存本机 IndexedDB |
| macOS（Intel） | Electron 壳，DMG / ZIP；支持应用内更新 |
| Windows（x64） | Electron 壳，免安装 ZIP，解压运行 exe；支持应用内更新 |
| Android 10+ | 原生壳内嵌 WebView，APK；支持拍照、相册、系统打印、应用内 APK 更新 |

**改 UI 时意味着**：同一套样式要同时在桌面浏览器、手机浏览器、Electron 窗口、Android WebView（可能较旧）里成立；不能依赖任何外网 CDN、在线字体、在线图片或新装依赖。

### 2.3 1.13 必须知道的前提（UI 上不能误导）

1. **内置公共 API 体验通道已暂时关闭**：1.13 起客户端不内置任何 AI Key；AI 功能（薄弱分析、错题精讲、7 天计划、AI 识图、作文升格等）需要用户填入自己的 API Key。
2. 首次引导与设置页内置了 **API Key 获取教程**：DeepSeek（推荐）、智谱 GLM、通义千问、Moonshot、OpenAI、自定义·本地模型（共 6 个，数据在 `src/lib/apiKeyGuide.js`；首次引导的服务商按钮当前为 5 个，自定义入口在设置页）。**不填 Key 也能正常使用**错题、复盘、组卷打印、成绩档案、模型中心等核心功能。
3. 1.12 及更早版本保存过的**内置体验 Key 升级后会自动清空**，用户自己的 Key 保持不变。
4. 在线识图只允许最新版本：1.12 及更早版本会被服务端停用（HTTP 426）→ 客户端弹出**不可关闭的强制更新窗口**；1.13 发现新版本也会提示更新。
5. 旧版本（1.0.4–1.12）安装包与旧文档、`docs/screenshots/` 截图中出现的「使用测试 Key / 体验 Key」入口**已在 1.13 删除，不要恢复**。

### 2.4 品牌资产（改版时尽量保留，可升级但先确认）

- 产品名、印章「拾」、`拾遗` 字标、slogan、`MADE BY 拾遗 · Just-Better-Review`。
- 基调：暖纸感底色、墨蓝文字、珊瑚红强调色、宋体标题 + 无衬线正文、书卷气/克制的工具感；视觉参考见 `docs/项目说明-1.13.png`（1.13 项目说明海报）。
- 用户可以接受换风格，但**是否保留纸感/宋体/配色属于设计方向问题，先问用户**，不要擅自决定。

---

## 3. 硬约束（先看这一节）

### 3.1 红线：没有用户明确同意，不要做

- **不改业务逻辑**：`src/lib/**`、`src/data/**` 一律不改。包括但不限于：统计/掌握度公式、Wilson 区间、复盘排程、建模/校准/TOPSIS/蒙特卡洛/N1 的全部计算、AI 请求与提示词、OCR 与分题/LaTeX 转换、IndexedDB 存储与迁移、JSON 导入校验、同步合并、更新检查与安装、退役 Key 指纹迁移。
- **不改 `src/App.jsx` 中的状态、副作用、事件处理、路由与更新逻辑**。可以调整壳层 JSX 结构与 className，但 handlers / state / useEffect / 路由 / `#print-root` / 组件 props 不要改语义。
- **不改这些文件**：`package.json`、`pnpm-lock.yaml`、`updates.json`、`vite.config.js`、`index.html`、`scripts/**`、`electron/**`、`android/**`、`public/**`、`src/main.jsx`（如新增样式入口可加 import，但不要改挂载逻辑）。
- **不改版本号**：`APP_VERSION`、Electron UA、Android `versionCode`、`updates.json`、发布脚本都由维护者统一处理；不要把 1.13 改成 1.14 或 beta。
- **不新增依赖 / UI 框架 / 图标库 / 字体 CDN**。项目没有 Tailwind、没有组件库、没有路由库、没有图标库；离线可用是硬要求。
- **不恢复内置测试 Key / 默认 Key / 一键体验入口**；不要弱化「公共 API 体验通道已暂时关闭」「需填入自己的 API Key」的提示。
- **不删除或弱化以下流程与提示**：
  - 首次引导的两步流程（选科 + 可选 API Key，可跳过）；
  - 设置页与首次引导里的 `ApiChannelNotice` 公告卡片、`ApiKeyTutorial` 六服务商教程（官方入口、分步操作、计费/安全提示）；
  - 强制更新弹窗（不可关闭、无「稍后」、无关闭按钮、Esc 与遮罩点击不关闭）；
  - 更新公告横幅/弹窗；关停公告的 6 行分段（`white-space: pre-wrap`）；
  - 删除错题、清空数据、导入覆盖、同步覆盖等破坏性操作的二次确认；
  - 「数据只存本机 / 导出备份不含 API Key 与同步密钥」等数据安全说明。
- **不改数据与隐私承诺**：不引入埋点、不引入远程字体/图标/图片、不把任何用户数据或 API Key 发到新的第三方；不请求或保存真实用户的 Key。
- **不整理 Git**：不要 `git add -A`、不要提交/推送、不要 `git clean`/还原无关文件。仓库当前有未跟踪的用户资产（`README.pdf`、`docs/项目介绍-1.0.4.png`、`docs/项目说明-1.13.*`、`搭建错题本v2.0.0框架与N1实验方案.miora` 等），不要删除或移动。
- **不顺手修业务 bug**：如果发现逻辑问题，记录下来告诉用户，不要混进 UI 改版里。

### 3.2 可以改的范围

- `src/styles.css`（或新增一个在 `styles.css` 之后加载的样式文件），以及各 `src/views/*.jsx`、`src/components/*.jsx` 的**展示层 JSX 结构、className、排版、布局、图标、交互动效**。
- 公共原语 `src/components/ui.jsx`（Button / IconButton / Badge / Field / Switch / Segmented / EmptyState / Modal / Drawer / Toast / PageHeader 等）——但它是全站共用的，改一处会全局生效，必须全页面回归。
- `src/components/Icon.jsx`：可以新增图标（加进 `PATHS`），不要删除或重命名已有图标名（很多组件按名引用）。
- `src/components/Charts.jsx`：可以改图表配色、字号、间距、容器样式；**不要改动传入的数据与 SVG 几何计算逻辑**（除非只是视觉坐标微调且不改数据含义）。
- 局部文案可以优化，但产品名、导航名、关键提示语义、合规说明不能变；`updates.json` 与公告正文不要改。

### 3.3 必须保留的 JS / DOM / CSS 钩子

改 className / 改 DOM 结构时，以下钩子如果必须改名，请**同时改对应的 JS** 并回归验证；能不动就不动。

| 钩子 | 位置 | 用途 / 风险 |
| --- | --- | --- |
| `#print-root` + `@media print` | `src/App.jsx` 末尾的 portal；`src/styles.css` 的 `Print — only the paper` 区块（约 1746 行起）及约 2616 行 | 屏幕上 `#print-root { display:none }`；打印时隐藏 `#root`、`.toast`、`.overlay`、`.more-overlay`、`.mobile-nav`、`.mobile-topbar`、`.sidebar`，只显示 `#print-root`。**任何新增的 fixed 层/portal 如果挂在 `#root` 外，打印时必须一并隐藏**，否则会印到试卷上。 |
| `.paper-doc` 及 `.paper-question`、`.paper-answers`、`.paper-review`、`.paper-answer-space--d1..d5`、`.paper-foot`、`.paper-question__image` | `src/components/PaperDocument.jsx` | 打印契约 + 组卷页 A4 预览共用。改这些类的样式会直接影响打印分页、答题空间、答案另起一页、题目不跨页。改完必须看实际打印预览。 |
| `body.paper-settings-open` | `src/views/PaperBuilder.jsx`（第 88–89 行切换）与 `styles.css` 约 1818 行 | 移动端组卷设置全屏浮层时锁定滚动、隐藏顶栏/底栏。 |
| `.entry-modal .modal__body` | `src/components/EntryModal.jsx` 第 528 行 `document.querySelector` | 分条核对切题时滚动回顶部。如果改 Modal 类名或结构，这里要同步改。 |
| `document.getElementById('ai')` | `src/App.jsx` 第 556 行 | 从别处跳转设置页后滚动到「AI 大模型接入」。Settings 里对应 `<section id="ai">`；同页还有 `id="sync"`、`id="updates"` 锚点，一并保留。 |
| Hash 路由 | `src/App.jsx` | `#/dashboard`、`#/bank`、`#/paper`、`#/analysis`、`#/review`、`#/modeling`、`#/exams`、`#/essays`、`#/checkin`、`#/settings`。不要改路由名；旧 hash 必须继续可用。 |
| `.overlay`、`.modal`、`.modal--*`、`.modal__body`、`.drawer`、`.toast` | `src/components/ui.jsx` | Modal / Drawer / Toast 的 DOM 结构与样式约定；`Modal` 支持 `dismissible`（强制更新时传 `false`）。 |
| `--subject` / `--subject-soft` | 各组件内联 style；来源 `src/data/taxonomy.js` | 九个学科的色彩变量（学科色 + 浅色底）。不要覆盖成统一色；若改学科色，改数据层需先征得同意。 |
| `Icon` 的 `PATHS` 名称 | `src/components/Icon.jsx` | 按名引用；已含 home / library / paper / chart / review / settings / plus / search / filter / camera / image / upload / download / printer / close / check / star / bookmark / more / arrow* / chevron* / sparkles / clock / layers / edit / trash / eye / eyeOff / refresh / save / shield / key / cloud / database / checkCircle / alert / info / target / book / calendar / menu / grid / list / brain / scan / scissors / rotate / flip / sun / moon / play / pause / external / copy / file / user / quote / cpu / flame / pen 等。 |
| `window.ShiyiBridge` / `window.print()` | `src/App.jsx`、`src/lib/updater.js` 等 | 原生壳桥接与打印入口，不要动逻辑。 |

### 3.4 必须保留的文案与信息架构

- **导航结构**（可改外观，但不要无故删入口）：
  - 桌面侧栏（`>1024px`）：「学习台」：总览、错题库、今日复盘、作文本、组卷打印；可折叠的「更多」：薄弱分析、模型中心、成绩档案、学习签到；「配置」：设置（带 AI/本地状态小标）。
  - 移动端（`<=1024px`）：顶部栏（品牌、`D-xxx`、设置、快速录入）+ 底部导航（总览、错题、复盘、作文、更多）；「更多」弹出面板含组卷打印、薄弱分析、模型中心、成绩档案、学习签到、设置。
- **页面标题与眉题**目前多为「功能 + 一句话价值」的格式（如总览、错题库「所有错题」、自由组卷、薄弱分析、今日复盘、作文本、成绩档案、学习签到、配置与数据）。可以重新设计标题区，但不要丢失页面主标题和关键操作按钮（如「录入错题」「打印 / 导出 PDF」「保存设置」）。
- **小标题与字段标签**：难度 1–5、星级 1–5、错因六类，以及复盘三档结果「未掌握 / 仍模糊 / 已掌握」不要自造新术语。`src/data/taxonomy.js` 的 `MASTERY` 三档为：`new` 待复盘、`shaky` 仍模糊、`mastered` 已掌握；`tone-good/fair/weak/danger/unknown` 只是语义色类。若要统一改叫法，先全局搜索并同步 README。
- **空态与错误态**：每个页面/列表都有 `EmptyState` 或空态文案（空错题库、无到期复盘、暂无成绩、暂无作文、无分析数据等）。改版必须覆盖空态、有数据态、加载态（`app-boot` 启动页）。
- **旧文档陷阱**：`docs/功能说明-1.0.2.md` 与 `docs/screenshots/*.png` 是早期资料，里面没有 1.11 的自动分题/模型中心、1.12 的逐题核对、1.13 的公告与教程；且**旧截图里的「使用测试 Key」已废弃**。不要照搬旧截图。

---

## 4. 运行、构建与验证

当前机器装有 Node 22、npm 10、`node_modules` 与 `dist`（`pnpm` 不一定全局可用，`npm run ...` 可直接用）。

| 命令 | 作用 | 备注 |
| --- | --- | --- |
| `npm run dev` | Vite 开发服务器（热更新） | `http://127.0.0.1:4173`；`vite.config.js` 固定 4173 端口（strictPort） |
| `npm run build` | 生产构建到 `dist/` | 每次准备交付前必须过 |
| `npm run preview` | 预览 `dist/` | 也是 `127.0.0.1:4173`，与 dev 不能同时占用 4173 |
| `npm test` | `node scripts/smoke.mjs` 逻辑冒烟测试（约 1078 行） | 不测 CSS，但能发现你误改逻辑/数据的问题 |
| `./start.sh` | 启动预览 | **注意：`dist` 已存在时不会重新构建**；改完 UI 后先 `npm run build` 再跑它，否则看到的是旧包 |

### 第一次打开会看到什么

- 空错题本 + 全屏两步引导：
  1. 「先确定你的选科组合」：点 `暂用默认：物化生` → `下一步：配置 API Key`；
  2. 配置 Key（可跳过）：点 `先跳过，稍后在设置里配置` 即可进入主界面。
- 已有错题的老用户不会触发引导。**空态与「有错题/有成绩/有作文」的状态都要检查**；如果只有空态，部分页面（总览、薄弱分析、模型中心、组卷打印、成绩档案等）无法看到完整内容，建议向用户要一份**不含 API Key 的导出备份 JSON** 导入测试，或仅用自己临时构造的数据测试，测试后清掉。
- 数据保存在本机 IndexedDB；不要操作、清空用户的真实浏览器数据。测试可用独立浏览器 profile。

### 必须检查的视口与介质

- 桌面：`1440×900`、`1280×800`（`<=1320` 会收窄侧栏）
- 切换点：`1024×768`（`<=1024` 切到移动端壳：隐藏侧栏、显示顶部栏 + 底部导航）
- 平板/手机：`768×1024`、`390×844`（`<=720` 手机规则、`<=460` 小屏规则）
- 打印：Chrome 打印预览 → A4；三种版式都看一遍（详见 §9）

---

## 5. 技术栈与代码地图

### 5.1 技术栈（不要更换）

- **React 19.3 + Vite 6.3**，函数组件 + Hooks，入口 `src/main.jsx`（只 import `styles.css`）。
- **样式**：纯 CSS，单一巨型文件 `src/styles.css`（约 3,371 行 / 227 KB）。**没有** Tailwind、CSS Modules、Sass、CSS-in-JS、组件库。
- **路由**：手写 hash 路由（`window.location.hash` + `hashchange`），没有 react-router。
- **图标**：自绘内联 SVG（`src/components/Icon.jsx`），**没有** icon font / lucide / heroicons。
- **图表**：手写 SVG 组件（`src/components/Charts.jsx`：`RadarChart`、`TrendChart`、`Donut`、`MiniBars`、`HorizontalBars`），没有 echarts/chart.js。
- **字体**：纯系统字体（正文 `PingFang SC / Hiragino Sans GB / Microsoft YaHei / Noto Sans SC`；标题 `Songti SC / STSong / Noto Serif SC / SimSun`），不使用 webfont。
- **状态与数据**：全部在 `App.jsx` 的 state 中（无 Redux/Zustand/Context 分层）；持久化用 IndexedDB（`src/lib/storage.js`，schemaVersion 2，自动迁移 v1）；设置也在其中。
- **无 UI 自动化测试**（没有 Storybook / Playwright / Vitest）；只有 `scripts/smoke.mjs` 逻辑冒烟测试。

### 5.2 目录地图（UI 视角）

| 路径 | 行数 | 职责 | 改版时可动程度 |
| --- | --- | --- | --- |
| `src/main.jsx` | 20 | 挂载 `<App />`、引入 `./styles.css`、注册 PWA SW | 仅可新增样式 import |
| `src/App.jsx` | 1265 | 全局状态、hash 路由、侧栏/移动顶栏/底栏/更多面板、页面分发、各弹窗挂载、`#print-root`、更新检查与安装触发、引导触发条件 | **只动壳层 JSX 与 className；逻辑/状态/handlers 不动** |
| `src/views/Dashboard.jsx` | 313 | 总览 | 可改 |
| `src/views/QuestionBank.jsx` | 281 | 错题库 | 可改 |
| `src/views/Review.jsx` | 432 | 今日复盘 | 可改 |
| `src/views/PaperBuilder.jsx` | 567 | 自由组卷（选题/设置/预览/打印） | 可改，注意打印与移动浮层 |
| `src/views/Analysis.jsx` | 345 | 薄弱分析 | 可改 |
| `src/views/Modeling.jsx` + `src/components/modeling/*`（7 个文件） | 94 + 1848 | 模型中心 5 页签：校准闭环 / 诊断 2.0 / 提分模拟器 / N1 实验 / 模型卡 | 只改表现 |
| `src/views/Exams.jsx` | 1230 | 成绩档案与考试安排（含录入/安排弹窗、成绩单识图） | 可改，注意表单与表格 |
| `src/views/Essays.jsx` | 152 | 作文本列表 | 可改 |
| `src/views/Checkin.jsx` | 164 | 学习签到 | 可改 |
| `src/views/Settings.jsx` | 1030 | 设置页（AI 接入/教程、选科、备份、同步、更新、OCR/打印、扩展、侧栏卡片） | 可改，注意锚点与保存状态 |
| `src/components/ui.jsx` | 331 | 公共原语：`Button`、`IconButton`、`SubjectMark`、`SubjectDot`、`Badge`、`DifficultyBadge`、`Stars`、`ProgressBar`、`Switch`、`Field`、`Segmented`、`EmptyState`、`Modal`、`Drawer`、`Toast`、`MasteryBadge`、`SubjectTabs`、`Tooltip`、`PageHeader` | 全局影响，谨慎 |
| `src/components/EntryModal.jsx` | 1413 | 录入/编辑错题弹窗：步骤 01–04、图片上传与 OCR、自动分题勾选面板、逐题核对条 | 高复杂度，重点回归 |
| `src/components/Onboarding.jsx` | 388 | 首次引导（选科 + API Key，可跳过，含品牌动效） | 可改外观，流程/文案底线不动 |
| `src/components/UpdateNotice.jsx` | 175 | 更新横幅 / 公告横幅 / 更新弹窗 / 强制更新弹窗 / 下载进度 | 仅外观，不改 `required` 逻辑 |
| `src/components/ApiKeyTutorial.jsx` | 56 | 六服务商教程 + `ApiChannelNotice` 公告卡（Onboarding / Settings 共用） | 可改外观，内容来自 `apiKeyGuide.js` |
| `src/components/PaperDocument.jsx` | 146 | 试卷文档（A4 预览与打印共用，`forPrint` 区分） | 打印契约，谨慎 |
| `src/components/QuestionDrawer.jsx` | 241 | 错题详情抽屉 | 可改 |
| `src/components/AIModal.jsx` | 245 | AI 分析/精讲/计划等弹窗 | 可改 |
| `src/components/EssayModal.jsx` | 532 | 作文编辑与 AI 升格弹窗 | 可改 |
| `src/components/QuestionRow.jsx` | 117 | 错题库列表行 + `CompactQuestion` + `QuestionMeta` | 可改 |
| `src/components/Charts.jsx` | 227 | 手写 SVG 图表 | 可改样式/配色，不改数据逻辑 |
| `src/components/Icon.jsx` | 90 | SVG 图标库 `PATHS` | 可增，不删/不改名 |
| `src/components/Markdown.jsx` | 25 | 轻量 Markdown 渲染 | 可改样式 |
| `src/styles.css` | 3371 | 唯一全局样式表 | 可改，注意层叠 |
| `src/lib/**`（含 `modeling/*`） | 约 6700 | 所有业务逻辑与计算 | **不改** |
| `src/data/**` | 806 | 学科/知识点/错因分类/taxonomy、示例种子 | **不改** |
| `electron/`、`android/`、`scripts/`、`public/`、`updates.json` | — | 原生壳、构建、PWA、OCR 资源、更新源 | **不改** |

### 5.3 `styles.css` 现状与分块（行号仅作定位参考）

- 顶部 `:root` 设计变量：颜色（`--bg`、`--bg-deep`、`--panel`、`--panel-soft`、`--panel-strong`、`--ink`、`--ink-soft`、`--muted`、`--muted-2`、`--line`、`--line-soft`、`--accent`、`--accent-dark`、`--accent-soft`、`--teal`、`--teal-soft`、`--green`、`--green-soft`、`--gold`、`--gold-soft`、`--danger`）、圆角（`--radius-sm 6px`、`--radius 9px`、`--radius-lg 13px`）、阴影（`--shadow-card`、`--shadow-float`）、字体（`--font-body`、`--font-serif`）、布局（`--sidebar-w: 252px`、`--mobile-nav-h: 64px`）。
- 章节（按 `/* ===== ... ===== */` 注释顺序）：Design tokens（1）→ Utilities（78）→ Buttons, badges, form primitives（113）→ Shell / sidebar / mobile（336）→ Dashboard（445）→ Question bank（585）→ Review（666）→ Paper builder（782）→ Paper document（890）→ Analysis（946）→ Settings（1077）→ Modals / drawer / overlay（1199）→ Entry modal（1255）→ Detail drawer（1346）→ Responsive（1452）→ Print — only the paper（1746）→ Exams（1834）→ Check-in & Essays（2010）→ Onboarding（2238/2334）→ 1.0.5 更新推送（2502）→ 1.0.6 一键更新（2620）→ 1.0.7 缓存提示（2696）→ 1.0.9 强制更新（2717）→ v1.11 模型中心（2744）→ 1.11 自动分题（2986）→ 1.11 模型中心收集引导（3070）→ 1.11 逐题核对条（3118）→ 1.13 组卷选题优化（3170）→ 1.13 API Key 公告与教程（3241）。
- **重要**：这是一份**增量叠加多年**的样式表，同一选择器在前后多处出现、后段覆盖前段很常见；修改前先 `grep` 该 class 在 `styles.css` 与 `src/` 中的所有出现位置。`!important` 主要用于打印和少量覆盖，请谨慎添加。
- 现状里有很多 **8.5–11px 的小字号**（辅助标签、meta、徽章等）和硬编码的 `rgba()/hex` 颜色；这也是「信息密度高、字小」观感的来源之一。若做系统改版，建议先定义新的 type scale（例如正文 14–15px、次级 ≥ 12px、最小标签 ≥ 11px）和 token，再逐页替换，不要只改 `:root` 变量导致半新半旧。
- 页面根容器：每个 view 最外层是 `.page`（如 `.page.settings-page`、`.page.paper-page`），适合用页面级作用域写覆盖样式，降低跨页回归风险。
- 全局装饰：`body` 的多层暖色 radial-gradient 背景 + `body::before` 的 SVG 噪声纹理（`position: fixed; z-index: 0`）；打印时 `body::before` 被隐藏、背景强制白色。
- 响应式断点：`max-width: 1320 / 1120 / 1024 / 720 / 460`，另有 `@media print`（两处）与 `prefers-reduced-motion: reduce`。`<=1024px` 是桌面壳与移动壳的切换点。
- 层级：`z-index` 大致有 5 / 8 / 30（侧栏）/ 40（移动底栏）/ 50（移动顶栏）/ 70–80（更多面板、纸质设置浮层）/ 100+（弹窗遮罩）/ 200（Toast）；新增浮层请对齐，不要盖住 Modal 或移动底栏。

---

## 6. 页面与关键界面清单

### 6.1 十个路由页面

| 页面 | 路由 | 核心任务 | 改版提示 |
| --- | --- | --- | --- |
| **总览** Dashboard | `#/dashboard` | 问候与高考倒计时；统计卡；六科掌握雷达；「最该补的漏洞」；今日复盘队列与趋势；最近录入；签到条等 | 产品门面，优先打磨；卡片多、信息层级多，注意首屏重点与窄屏纵排 |
| **错题库** QuestionBank | `#/bank` | 学科 tabs、搜索、筛选面板、排序、收藏；列表行查看/编辑/加组卷篮/勾选；加载更多；打开详情抽屉 | 筛选器密集；列表行 `QuestionRow` 也被复用；批量条（`bulk-bar`）在移动端贴底 |
| **今日复盘** Review | `#/review` | 队列 → 先重做再显示答案 → 三档结果（未掌握 / 仍模糊 / 已掌握）→ 完成统计 + 校准卡片 | 三种状态（空队列/进行中/完成）；自评滑块「只有主动拖动才记录」是业务约定，不要改交互语义；不要弱化三档按钮 |
| **自由组卷** PaperBuilder | `#/paper` | 左侧「从错题库选题」（排序/快捷筛选/更多筛选/列表/详情预览）；右侧「试卷设置」（三种 A4 版式）；已选列表与排序；A4 预览弹窗；打印/PDF | 页面最复杂之一；桌面双栏、移动端设置是全屏浮层（`body.paper-settings-open`）；不要改打印调用链（`onPrint → handlePrint → window.print()`） |
| **薄弱分析** Analysis | `#/analysis` | 掌握雷达、知识点优先级（带 Wilson 区间与「证据不足」徽章）、错因结构环形图、科目明细表、趋势、知识点清单、AI 分析入口 | 图表/表格密集；确保 720px 以下表格可读（可横向滚动或转卡片）；徽章/置信区间信息不要隐藏 |
| **模型中心** Modeling | `#/modeling` | 5 个页签：校准闭环（数据收集进度 + 校准报告 + 导出 CSV/JSON）、诊断 2.0（AHP/熵权/TOPSIS 排序）、提分模拟器（蒙特卡洛、7 天计划）、N1 实验、模型卡 | 技术密度最高：很多表格、滑块、开关、导出按钮；只改视觉与信息分组，不要改任何计算/默认值/权重；窄屏可能比桌面更难排，先看 `components/modeling/*` |
| **成绩档案** Exams | `#/exams` | 历次考试列表/筛选/表单（AI 识图与手动两种模式）、考试安排、成绩趋势与 AI 诊断入口 | 体量最大（1230 行）；弹窗表单非常长，适合分步/分区/折叠优化；表格注意移动端可读性；成绩单识图按钮与手动切换必须保留 |
| **作文本** Essays | `#/essays` | 作文卡片列表；新建/编辑（题目、正文、原图、OCR、AI 升格）；单篇/全部导出 HTML | 列表 + `EssayModal`；图片、OCR、AI 结果、导出按钮分区多，注意移动端长表单 |
| **学习签到** Checkin | `#/checkin` | 签到统计、月历、本周目标、连续里程碑、空态 | 页面最轻，适合作为新视觉方向的第一个试点页 |
| **设置** Settings | `#/settings` | AI 大模型接入（主模型/识图模型、API Key 教程、测试连接）、备考信息（姓名/选科/高考日期）、本地数据与备份（导出/导入/清空）、跨端同步、版本与更新、OCR 与打印、扩展能力、右侧个人卡/快捷入口/关于 | 分区最多（8 个 section + aside）；页面很长，建议加页内导航/折叠/分组；保留 `id="ai" / "sync" / "updates"`；页头「保存设置」按钮与 dirty 状态要保留；API Key 输入框的显示/隐藏、测试连接状态都是交互重点 |

### 6.2 全局/覆盖层

| 界面 | 文件 | 说明与注意 |
| --- | --- | --- |
| **首次引导** Onboarding | `Onboarding.jsx` | portal 全屏；步骤 1 选科（必考 3 门 + 六选三 3 门，`暂用默认：物化生`；带 `made by JBR → Just-Better-Review` 展开动效）；步骤 2 配置 API Key（服务商按钮 5 个 + 教程 + 公告 + 「先跳过，稍后在设置里配置」/「完成并启用 AI」）。触发条件 `settings.onboarding && questions.length === 0`，不要改。保留 `prefers-reduced-motion` 适配。 |
| **录入/编辑错题** EntryModal | `EntryModal.jsx` | 最大弹窗（`className="entry-modal"`）。步骤：01 学科与知识点 / 02 题目内容 / 03 答案、解析与错因 / 04 难度、错因与标签。顶部有识别引擎切换（GLM-OCR / AI 识图 / 离线 OCR / 手动）、图片上传/粘贴/拍照、自动分题勾选面板（多题识别后出现）、以及「分条录入」吸顶核对条（题号气泡、上一题/保存下一题/保存修改/返回勾选/退出分条）。结构很复杂，改版建议只做样式、分组和可读性优化，**不要改状态机与保存逻辑**；保留 `.entry-modal` 与 `.modal__body` 滚动钩子。 |
| **题目详情抽屉** | `QuestionDrawer.jsx` | 查看题干/答案/解析/原图/复盘时间线，编辑、删除、收藏、加入组卷、开始复盘、AI 精讲等入口。 |
| **AI 弹窗** | `AIModal.jsx` | 薄弱分析 / 错题精讲 / 7 天计划 / 同类题变式 / 成绩诊断等结果展示、复制/保存回错题。AI 未配置时引导去设置。 |
| **作文编辑弹窗** | `EssayModal.jsx` | 题目/正文/图片/字数/写作日期/写作时长；OCR；AI 自动优化结果；导出。 |
| **A4 预览弹窗** | PaperBuilder 内 | 展示 `PaperDocument`；打印前可看；移动端有单独的设置浮层。 |
| **更新横幅 / 更新弹窗 / 强制更新弹窗** | `UpdateNotice.jsx` + App | `UpdateBanner` 在 `main` 顶部展示「发现新版本」或未读公告（warning 样式）；`UpdateModal` 展示更新说明/手动下载链接/下载进度；`required` 时不可关闭、无「稍后」、不可 Esc/遮罩关闭。**改版不要弱化强制更新，也不要让公告横幅被遮挡或丢失**。 |
| **移动端「更多」面板** | `App.jsx` + `styles.css` | portal 到 body 的底部/弹层菜单（`more-overlay` / `more-sheet`）；桌面端隐藏（`min-width:1025px` 时 `display:none !important`）。打印时必须隐藏。 |
| **Toast** | `ui.jsx` | 固定在底部/顶部，注意不要被移动底栏遮挡；z-index 200。 |

---

## 7. 视觉与交互现状（客观记录，供你诊断，不是用户原话）

**现有优点（建议保留或继承）**

- 品牌识别度强：暖纸底色 + 墨蓝 + 珊瑚红，宋体标题，很有「错题本/书卷」气质，不是通用后台模板脸。
- 信息完整、功能密集；常用流程（录题、复盘、组卷）都有清晰的动线。
- 已有基础设计变量（`:root` tokens）、基础组件（按钮/输入/开关/分段/徽章/弹窗/抽屉/空态/Toast/PageHeader）。

**可改进的候选方向（需与用户确认后再定为方向）**

- **字号偏小、信息密度过高**：CSS 里有大量 8.5–11px 的小字（sidebar 小标、卡片 meta、列表标签等）；桌面 1440 宽下内容很满，长时间使用易疲劳。
- **样式层层叠加**：单文件 3,371 行，同一选择器多处覆盖，1.11/1.13 的新块以补丁方式追加，视觉一致性难保证；改版是重建清晰 token/组件体系的好机会。
- **页面形态单一**：大量页面都是「PageHeader + 白色圆角卡片 + 细边框」堆叠；总览、薄弱分析、模型中心、成绩档案、设置尤其卡片/表格多，缺乏明显的视觉节奏与主次。
- **超长表单/弹窗**：EntryModal（1413 行）、Exams（1230 行）、Settings（1030 行）；在移动端尤其长，可考虑分步、分区折叠、粘性操作栏、底部抽屉等。
- **小控件与触控目标**：移动底栏字号 8.5px、部分图标按钮 34px；如果改版，触控目标建议 ≥ 40–44px，正文与次级字号提升。
- **弹窗层级与移动适配**：Modal/Drawer 在 390×844 下有些全屏/半屏体验可优化；注意不破坏滚动锁定、Esc、遮罩关闭。
- **双端一致性**：桌面侧栏 vs 移动顶栏/底栏是两套壳；可统一视觉语言（圆角、按钮、图标、间距）但保留各自的导航形态。
- **色彩语义**：主强调色 `#b24a33` 同时用于主操作/选中/警示；`--teal / --green / --gold / --danger` 等语义色要保留区分（如 `tone-good/fair/weak/unknown`、AI 状态、同步状态、版本提示等），不要改到无法区分状态。

---

## 8. 推荐改版工作流（重要）

### Step 0 — 先看，不写代码（必做）

1. `npm run dev` 启动，按 §4 的方式跳过引导进入主界面；**浏览全部 10 个路由 + 至少 4 个弹窗**（首次引导、录入错题、题目详情、设置页、组卷打印预览）。空态页面较多时，向用户要一份**不含 API Key 的备份 JSON** 导入后查看（或临时用测试数据，看完恢复）。
2. 打开 `docs/项目说明-1.13.png` 理解品牌气质；打开 `README.md` 对照功能说明。（`docs/screenshots/` 是 1.0.2 旧图，仅了解页面存在，不要照抄。）
3. 读 `styles.css` 的 `:root`、`Buttons/forms`、`Shell`、`Responsive`、`Print` 以及 `ui.jsx` 的导出签名。

### Step 1 — 只输出方案（不要改代码）

第一轮回复给用户：

1. **现状诊断**：用 5–8 条说你看到的 UI 问题（按页面举例，不空谈）。
2. **2–3 个视觉方向**：每个方向写清楚——关键词、颜色/字体/圆角/阴影/密度、布局变化、适合什么、代价是什么；给出你推荐的一个。可附简短的 token 方案（颜色值、字号阶梯、圆角、间距节奏）。
3. **改动范围与分期**：先公共基座，再 1–2 个样板页，再逐页铺开；列出会涉及的页面与文件。
4. **风险点**：打印、移动端、超长弹窗、全局原语、性能、离线等。
5. **问题清单**（最多 4 个）：最不喜欢哪几页/哪种感觉？期望方向或参考产品？是否允许改布局/导航/文案，还是只换皮？是否保留纸感/宋体/珊瑚红/墨蓝，是否要深色模式？

**拿到用户确认后才进入下一步。**

### Step 2 — 先做基座（Tokens + 公共原语 + 壳层）

- 建立新的 token 方案：颜色语义（surface / text / border / accent / status）、字体尺寸阶梯（建议最小可读字号）、间距、圆角、阴影、动效时长、focus 样式。
- 可以**追加**新样式或新增样式文件（在 `src/main.jsx` 中放在 `styles.css` 之后 import），先不要大删旧规则；用页面作用域 + token 覆盖开始。
- 先改 `Button`、`Field`、`Badge`、`Switch`、`Segmented`、`Modal`、`Drawer`、`Toast`、`PageHeader` 的视觉，但**不要改它们的 props 契约与 DOM 钩子**。
- 壳层（`sidebar` / `mobile-topbar` / `mobile-nav` / `more-sheet`）是全局观感核心，改动后逐路由检查 active 状态、角标、红点、倒计时、用户卡、AI 状态。

### Step 3 — 逐页改（一次 1–2 页，每页自查）

- 建议顺序：`Dashboard` / `QuestionBank`（最常用）→ `Checkin`（轻量试点）→ `PaperBuilder` / `Review` → `EntryModal` / `QuestionDrawer` / `AIModal` → `Analysis` / `Modeling` / `Exams` / `Essays` → `Settings` → `Onboarding` / `UpdateNotice`。
- 每改完一页：`npm run build` 通过；在 1440 / 390 两端检查；如改了公共类，抽查其它页面没被带坏。
- 每轮报告：改了哪些文件、设计意图、截图（或说明哪些需要用户查看）、未解决点。

### 规避策略（重要）

- **不要一次性全量重写 JSX 或替换整个 `styles.css`**；很容易漏掉某个弹窗或打印样式。低风险做法是保留现有 className/结构，通过新样式层 + 逐页小范围 JSX 调整完成改版。
- 需要重命名的类，先 `grep` 全仓（`src/` + `styles.css`）再改；如果某类同时被 JS 查询/打印样式引用，尽量不改名。
- 不要删除「看起来没用」的旧 CSS/旧组件/旧路由；它们可能仍被某个弹窗、移动端、打印或旧数据状态使用。
- 不要为了好看去掉功能性信息（版本号、公告、校验提示、状态徽章、置信区间、证据不足标记、空态说明、错误原因），否则用户会认为「越改越难用」。
- 如果某个页面 JSX 太长不好改，优先改 CSS + 局部包一层容器/分区，而不是重排全部条件渲染逻辑。

---

## 9. 验收清单（Definition of Done）

改版完成后逐项自查，并在回复里说明结果：

### 构建与自动检查

- [ ] `npm test`（`node scripts/smoke.mjs`）全部通过
- [ ] `npm run build` 通过，无报错/无新增警告（chunk 警告阈值 900KB）
- [ ] `git status` 里只有本次 UI 改版相关的源文件改动；未跟踪的用户文件未被删除/移动；没有提交/推送

### 功能回归（10 路由 + 关键流程）

- [ ] 桌面侧栏 + 移动底栏 / 「更多」面板：所有路由可达，active 高亮、角标/红点/倒计时正常
- [ ] 首次引导：首启两步（选科 → 可选 Key），`暂用默认：物化生`、`先跳过，稍后在设置里配置` 可用；已有错题用户不触发；JBR 动效与 `prefers-reduced-motion` 正常
- [ ] 录入错题：手动新增/编辑/保存成功；步骤 01–04 可填；图片上传/粘贴/拍照按钮工作；识别引擎切换可见；多题自动分题 → 勾选 → 逐题核对 → 保存下一题 → 回改不重复（不要求你改逻辑，但要确认 UI 改造没把按钮/流程弄坏）
- [ ] 错题库：学科切换、搜索、筛选、排序、收藏、勾选加入组卷、详情抽屉、分页/加载更多
- [ ] 今日复盘：队列 → 显示答案 → 三档结果 → 完成统计；空队列状态
- [ ] 组卷打印：选题列表（排序/快捷筛选/更多筛选/详情预览）、勾选入卷、已选重排/移除/清空、三种版式切换、A4 预览弹窗；移动端设置浮层可开可关
- [ ] 薄弱分析：雷达/优先级/错因/科目明细/趋势/知识点清单/AI 入口正常渲染，无 JS 报错
- [ ] 模型中心：5 个页签切换正常；表格、滑块、开关、导出按钮可用；无内容溢出
- [ ] 成绩档案：新增/编辑/删除考试与考试安排弹窗可操作；两种录入模式切换可见；表格在 390px 宽可读
- [ ] 作文本：列表、新建/编辑弹窗、导出按钮可见可用
- [ ] 学习签到：日历、周目标、里程碑、空态正常
- [ ] 设置：AI 接入（公告卡、六服务商教程入口、Key 显隐、测试连接状态）、备考信息选科、备份导出/导入、同步、版本与更新、OCR/打印、扩展能力、保存按钮、`#ai`/`#sync`/`#updates` 锚点
- [ ] 破坏性操作（删除错题、清空数据、导入覆盖等）仍有二次确认
- [ ] 更新相关界面：横幅、公告弹窗、更新弹窗与强制更新弹窗样式正常；强制更新仍然不可关闭；关停公告 6 行分段保留

### 响应式与可访问性

- [ ] 在 1440×900、1280×800、1024×768、768×1024、390×844 下无横向滚动条、无内容被裁切、无底栏/顶栏遮挡
- [ ] 1024px 切换点两侧（桌面壳/移动壳）均正常
- [ ] 字体清晰可读；正文与辅助文字对比度足够；触摸目标尽量 ≥ 40–44px
- [ ] 键盘可操作：Tab 焦点可见（`:focus-visible`）、Esc 关闭可关闭的 Modal/Drawer、点击遮罩按预期关闭
- [ ] 动效遵守 `prefers-reduced-motion`
- [ ] 长列表/长设置页/365 天日历在窄屏滚动顺畅，无卡顿

### 打印（必须实测）

- [ ] 组卷页选至少 1 道题 → 「打印 / 导出 PDF」→ Chrome 打印预览（A4）：**只出现试卷，不出现侧栏/顶栏/底栏/Toast/弹窗/任何新加的浮层**
- [ ] 三种版式（只出题 / 题目 + 解析 / 只错因复盘）均正确：题目不跨页、答题空间正常、「题目 + 解析」的答案/解析另起一页（`break-before: page`）
- [ ] `#print-root` 打印样式与 `.paper-doc` 系列类未被破坏；`body::before` 纹理不打印；背景为白色
- [ ] 新增的任何 portal / fixed 层在打印时被隐藏或不在 `#print-root` 中

### 工程与品牌

- [ ] 没有新增 npm 依赖；没有外网字体/图标/图片/CDN 请求；断网或打包进 Electron/Android 后样式仍正常
- [ ] 没有改 `src/lib/**`、`src/data/**`、版本号、`updates.json`、原生壳、打包脚本
- [ ] 没有恢复「使用测试 Key」入口；没有弱化公共 API 通道关闭与自带 Key 的提示
- [ ] 改动文件清单、关键设计决策、已知风险与后续建议写清楚交给用户

---

## 10. 需要先问用户的问题（精简版，最多 4 个）

1. 现在最不满意的是**整体气质**、**信息密度/字号**、**布局动线**，还是某几个具体页面？能举 2–3 个让你最难受的地方吗？
2. 你希望往哪个方向走：更现代极简 / 更像高效学习工具 / 更年轻有活力 / 保留纸感只做精致化？有没有喜欢的参考产品？
3. 允许改到什么程度：只换视觉皮肤，还是可以调整布局、信息层级、导航与文案？桌面和移动端哪个优先？
4. 是否保留「暖纸 + 墨蓝 + 珊瑚红 + 宋体标题 + 拾字印」这套品牌识别？要不要深色模式？

---

## 11. 速查附录

### 11.1 路由表

| 页面 | hash | 组件 |
| --- | --- | --- |
| 总览 | `#/dashboard` | `views/Dashboard.jsx` |
| 错题库 | `#/bank` | `views/QuestionBank.jsx` |
| 今日复盘 | `#/review` | `views/Review.jsx` |
| 作文本 | `#/essays` | `views/Essays.jsx` |
| 组卷打印 | `#/paper` | `views/PaperBuilder.jsx` |
| 薄弱分析 | `#/analysis` | `views/Analysis.jsx` |
| 模型中心 | `#/modeling` | `views/Modeling.jsx` |
| 成绩档案 | `#/exams` | `views/Exams.jsx` |
| 学习签到 | `#/checkin` | `views/Checkin.jsx` |
| 设置 | `#/settings` | `views/Settings.jsx` |

### 11.2 高频 class / 组件速查

- 公共：`.page`、`.page-head`、`.eyebrow`、`.panel`、`.panel__head`、`.btn`、`.btn--primary / --secondary / --ghost / --accent / --sm / --lg`、`.badge`、`.field`、`.switch`、`.segmented`、`.empty`、`.overlay`、`.modal`、`.modal__head/__body/__foot`、`.drawer`、`.toast`
- 壳层：`.app`、`.sidebar`、`.brand`、`.side-nav`、`.mobile-topbar`、`.mobile-nav`、`.more-overlay`、`.more-sheet`、`.main`
- 总览：`.dash-grid`、`.stat-grid`、`.radar-panel`、`.weak-panel`、`.due-panel`、`.exam-card`、`.user-card`
- 错题库：`.bank-tools`、`.search-field`、`.filter-panel`、`.q-row`、`.bulk-bar`
- 复盘：`.review-layout`、`.session-panel`、`.session-row`
- 组卷：`.paper-layout`、`.paper-selector`、`.paper-config`、`.build-steps`、`.paper-doc`、`.paper-question`、`.paper-answer-space`
- 模型中心：`.modeling-*`、`.calib-*`、`.diag-*`、`.sim-*`、`.n1-*`、`.modelcard-*`（以 `components/modeling/*.jsx` 内实际类名为准）
- 录入：`.entry-modal`、`.entry-section`、`.step-no`、`.split-panel`、`.split-review-bar`、`.subject-picks`
- 1.13 新增：`.key-channel-notice`、`.key-tutorial`、`.update-banner`、`.update-modal`、`.update-modal--required`、`.update-progress`

### 11.3 关键文件相对路径

- 设计令牌与全部样式：`src/styles.css`
- 页面：`src/views/{Dashboard,QuestionBank,Review,PaperBuilder,Analysis,Modeling,Exams,Essays,Checkin,Settings}.jsx`
- 公共组件：`src/components/{ui,Icon,Charts,EntryModal,Onboarding,UpdateNotice,ApiKeyTutorial,PaperDocument,QuestionDrawer,AIModal,EssayModal,QuestionRow,Markdown}.jsx` + `src/components/modeling/*.jsx`
- 品牌参考图：`docs/项目说明-1.13.png`（及 `@2x` 版）
- 功能说明：`README.md`（以 1.13 为准）；`docs/1.11-建模框架.md`（模型中心口径与防坑，改模型中心前读一下）；`docs/功能说明-1.0.2.md`（旧基线，含历史交互细节，仅参考）

### 11.4 术语表（避免改错含义）

| 术语 | 含义 |
| --- | --- |
| 六选三 | 语数英必考 + 物理/化学/生物/历史/地理/政治中选 3 门；影响界面科目、统计与组卷 |
| 错题库 / 组卷篮 | 全部错题；准备打印的一组错题（`paperIds`） |
| 自动分题 | 一张照片识别出多道题，按题号链拆分并裁剪原图（1.11） |
| 逐题核对 / 分条录入 | 分题后先勾选，再逐题载入 01–04 表单修改，保存一题自动下一题（1.12） |
| 今日复盘 | 按星级与上次复盘时间排出的到期队列；三档结果影响掌握度与下次间隔 |
| 薄弱分析 | 基于错题难度/星级/错因/复盘状态计算掌握度、最弱 TOP 3、错因结构、趋势；带 Wilson 95% 区间与「证据不足」 |
| 模型中心 | v2.0 数学建模框架：校准闭环、诊断 2.0、提分模拟器、N1 实验、模型卡（1.11 提前接入）；数据只存本机，可导出 CSV/JSON |
| N1 实验 | 单被试配对随机交叉实验（精确 McNemar、bootstrap CI 等） |
| GLM-OCR | 自建 OCR 识图服务（默认，公式/分式更准）；可切换 AI 视觉模型或离线 OCR（Tesseract.js） |
| 公共 API 体验通道 | 1.13 起暂时关闭；不要再在 UI 里暗示「有内置 Key 可以直接用 AI」 |
| 强制更新 | 旧版本调用在线识图被服务端 426 拒绝后弹出的不可关闭更新弹窗；不要弱化或加关闭入口 |

---

**最后提醒**：用户是因为「不喜欢现在的 UI」才找你，不是让你把现有界面原样重写一遍。先理解产品与约束，再给有判断力的方案；保留这个产品已经做得好的东西（完整闭环、本机优先、书卷气品牌、对高三学生的实用价值），把视觉层级、可读性、一致性与使用体验做得更好。祝顺利。
