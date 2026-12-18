# 拾遗 · 高三全科错题本

面向高三语数英 + 物化生史地政六选三的纯应试错题本。当前交付 **Web / PWA / macOS（Intel）/ Windows（x64）/ Android** 版本，移动端优先。

本次更新重点（1.0.4）：**开篇品牌口号 `made by JBR → Just- Better-Review`** + **首次引导「使用测试 Key」一键填入 DeepSeek 主模型 Key 与智谱 GLM-4V-Flash 识图 Key** + **精简菜单（桌面 5 个主入口 + 可折叠「更多」，移动端 4 个主入口 + 「更多」面板）** + 首次使用引导（六选三选科 + API Key 配置教学）+ 历史/地理/政治科目与动态选科 + 学习签到系统（录题即签到、连续天数、周目标、里程碑）+ 作文本（题目识图、正文 OCR、自动字数、AI 自动优化、独立 HTML 导出）+ 所有录入区 AI 识图 / 手动输入双模式 + IndexedDB 本机存储 + 历次考试成绩分析 + 跨端同步 + macOS / Windows / Android 打包。当前版本 **1.0.4**。可以主模型用 DeepSeek 做分析，识图单独用智谱 GLM-4V-Flash。macOS、Windows 与 Android 版内置本地 AI 代理，避开浏览器直连模型接口的 CORS 问题。

> 完整功能说明（1.0.2 基线）：[docs/功能说明-1.0.2.md](docs/功能说明-1.0.2.md)；1.0.3–1.0.4 新增内容见下方「首次使用引导与选科」「菜单结构」和「验证记录」。

![总览](docs/screenshots/dashboard.png)

## 已打包产物

安装包见 [GitHub Releases v1.0.4](https://github.com/jiangborui2009/errornotebook/releases/tag/v1.0.4)；全平台 1.0.4 产物也会汇总在项目根目录的 `v1.0.4/`（不进 Git）。

| 平台 | 文件 | 说明 |
| --- | --- | --- |
| macOS（Intel） | [拾遗错题本-1.0.4-macOS-x64.dmg](https://github.com/jiangborui2009/errornotebook/releases/download/v1.0.4/%E6%8B%BE%E9%81%97%E9%94%99%E9%A2%98%E6%9C%AC-1.0.4-macOS-x64.dmg)（[.zip 免安装版](https://github.com/jiangborui2009/errornotebook/releases/download/v1.0.4/%E6%8B%BE%E9%81%97%E9%94%99%E9%A2%98%E6%9C%AC-1.0.4-macOS-x64.zip)） | 拖入 Applications 即可 |
| Windows（x64） | [拾遗错题本-1.0.4-Windows-x64.zip](https://github.com/jiangborui2009/errornotebook/releases/download/v1.0.4/%E6%8B%BE%E9%81%97%E9%94%99%E9%A2%98%E6%9C%AC-1.0.4-Windows-x64.zip) | 解压后双击 `拾遗错题本-1.0.4.exe`，免安装 |
| Android 10+ | [拾遗错题本-1.0.4-android.apk](https://github.com/jiangborui2009/errornotebook/releases/download/v1.0.4/%E6%8B%BE%E9%81%97%E9%94%99%E9%A2%98%E6%9C%AC-1.0.4-android.apk) | 传到手机，允许安装未知应用后直接安装 |

> 各平台的数据相互独立。换端时在「设置 → 导出备份」导出 JSON，再在新端导入即可。API Key 不写入备份。
> 如果已经装过旧版：macOS 先完全退出旧版 App 再覆盖安装；Windows 覆盖解压到旧版目录即可；Android 用同一签名的新 APK 直接覆盖安装即可，数据会保留。
> Windows 版请解压完整 ZIP 后运行文件夹里的 `拾遗错题本-1.0.4.exe`，不要只单独拷贝 exe（需要同目录的 dll、pak、locales、resources）。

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
2. **配置 AI Key（可跳过）**：按 DeepSeek / 智谱 GLM / 通义千问 / Moonshot / OpenAI 给出分步说明与获取链接，可粘贴 Key、测试连接、一键完成并启用 AI；Key 仅保存在本机，不写入备份。
   - 引导页提供醒目的「**使用测试 Key**」按钮：点击自动填入内置的 **DeepSeek 主模型 Key**（`deepseek-chat`）和 **智谱 GLM-4V-Flash 识图 Key**（Base URL / 模型 / Key 一次填好），并显示识图模型已就绪提示；可直接「测试连接」或「完成并启用 AI」。
   - 测试 Key 为公用体验额度，可能限流或失效，长期使用建议换成自己的 Key。设置页「AI 大模型接入」也提供同样的「使用测试 Key」入口，方便老用户一键填入。

选科结果保存在 `settings.profile.electives`，影响所有后续界面：错题录入的学科与知识点、错题筛选与组卷筛选、总览 / 薄弱分析的科目雷达与明细、成绩档案的录入科目与默认总分（语数英 450 + 三门选科 300 = 750）。之后可在「设置 → 备考信息 → 选科组合」修改，选满 3 门才能保存；切换选科不会删除已有数据，编辑旧考试时未选科目的成绩也会保留。

## 菜单结构（1.0.4 精简）

- **桌面侧栏**：总览 / 错题库 / 今日复盘 / 作文本 / 组卷打印 5 个主入口；「更多」可折叠展开，收纳薄弱分析、成绩档案、学习签到；设置固定在底部。当处于「更多」里的页面或从总览跳转过去时，菜单会自动展开并高亮当前页。
- **移动端底栏**：总览 / 错题 / 复盘 / 作文 + 更多（共 5 项）；点「更多」弹出面板，包含组卷打印、薄弱分析、成绩档案、学习签到、设置，并保留对应角标 / 红点提示。
- 所有旧路由 hash（如 `#/analysis`、`#/exams`、`#/checkin`）保持可用，总览卡片、AI 弹窗等入口不受影响。

## 已实现功能

### 1. 错题录入

- **AI 识图（推荐）**：在录入窗口把题目图交给视觉模型识别，公式、分式和复杂排版更准。推荐智谱 `glm-4v-flash`（免费），也支持通义 `qwen-vl-plus`、Kimi、OpenAI 与任意 OpenAI 兼容接口。答案/解析区域也有独立的原图上传和 AI 识图，只填答案与解析，不动题干。
- **离线 OCR**：Tesseract.js 本地模型；中文科目自动用 `chi_sim`，英语科目用 `eng`，不把图片上传到服务器。
- 支持相册导入 / 手机拍照 / `Ctrl/⌘+V` 粘贴截图；原图自动压缩后随错题保存，详情、打印和复盘里都能查看。答案页可以单独贴一张原图，和题目原图分开保存。
- 自动按「答案 / 解析 / 错因 / 我的答案」标题切分 OCR 文本，识别不到标题时全部作为题干，避免丢字。
- OCR 结果填入空白字段，可二次编辑；支持重新识别、覆盖、查看 OCR 原文。
- 题干、答案/解析都有 **「AI 识图 / 手动输入」** 两种模式：AI 识图只填空白字段，手动模式直接填写，随时可切换或混合使用。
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

设置页独立配置，不在代码中写死正式 Key（仅内置一组可选的公用测试 Key，可随时在设置里替换为自己的 Key）：

- 服务商：DeepSeek / OpenAI / Moonshot(Kimi) / 智谱 GLM / 通义千问 / 任意 OpenAI 兼容接口。
- **使用测试 Key**：设置页和首次引导都能一键填入内置的 DeepSeek 主模型 Key + 智谱 GLM-4V-Flash 识图 Key；测试 Key 为公用额度，可能限流或失效。
- 自定义 Base URL、模型名、API Key（本机保存、可显示/隐藏）。
- 测试连接、能力开关。
- **主模型和识图模型分开配置**：例如主模型用 DeepSeek 做薄弱分析/错题精讲/7 天计划，识图单独用智谱 `glm-4v-flash`。识图有独立的服务商、Base URL、API Key 和模型，选择服务商后自动填入地址与模型。
- 分析请求遇到空返回会自动重试；分析输出预算提高到 4096，reasoner 模型会自动省略 temperature；**只展示最终回答，不展示 reasoning_content 推理过程**。如果模型只有推理没有正文，会提示重试或换模型。
- 已接通：
  - AI 识图（题目图片 → 文字）；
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
- **截图自动填表 / 手动输入**：录入窗口顶部可切换「AI 识图 / 手动输入」。AI 模式把成绩单截图拖进去，点「AI 识别并填入」，主表（分数/位次/分差/等级分）和班级信息会由识图模型提取；手动模式直接填各栏。两种模式可以随时切换，AI 填完也能继续手动改。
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

- **题目 / 材料识图**：上传、拍照或 `Ctrl/⌘+V` 粘贴题目图，AI 识图或本地 OCR 填入题目；手动模式只保存原图，不识别。
- **作文正文 OCR**：手写作文拍照识别，保留段落和标点；也可以直接手打/粘贴。长作文建议分段识别，或使用输出上限更高的视觉模型。
- **自动字数**：按非空白字符实时统计（含标点），保存时写入 `wordCount`；列表和导出都会带上。
- 每篇作文记录：题目 / 材料、题目来源、写作时长（分钟）、字数、写作日期、作文正文、题目原图、作文原图。
- **AI 自动优化**：调用主模型生成「诊断 → 完整升格稿 → 可迁移修改点」，保留学生原观点和素材，不覆盖原文；结果随作文保存。
- **独立导出**：每篇可单独导出，也可一次导出全部；导出为自包含 HTML，包含上述所有字段、题目原图、作文原图、原文、AI 升格稿与修改建议，打开即可阅读或打印。作文同时进入完整 JSON 备份和跨端同步。

![作文本](docs/screenshots/essays.png)

## 目录结构

```text
.
├── index.html
├── src
│   ├── App.jsx                 # 壳、路由、状态与全局动作
│   ├── styles.css              # 视觉系统、响应式、打印样式
│   ├── components              # 图表、抽屉、弹窗、首次引导、录题、打印文档
│   ├── data
│   │   ├── taxonomy.js         # 九科知识点、选科逻辑、错因、难度、离线归类器
│   │   ├── exams.js            # 考试类型、默认满分、成绩学科
│   │   └── seed.js             # 默认设置与测试用示例数据（不预置到初始库）
│   ├── lib
│   │   ├── stats.js            # 掌握度/薄弱分析/趋势/筛选
│   │   ├── checkins.js         # 录题签到、连续天数、周目标与月历
│   │   ├── essay.js            # 作文自动字数、独立 HTML 导出
│   │   ├── ocr.js              # Tesseract 初始化、图片压缩、文本分区
│   │   ├── ai.js               # OpenAI 兼容 API 封装与 Prompt
│   │   ├── sync.js             # 自建同步的合并与 push/pull
│   │   └── storage.js          # 本地存储、导入导出
│   └── views                   # 总览/错题库/作文/组卷/分析/成绩/复盘/签到/设置
├── public
│   ├── ocr                     # 离线 OCR worker、WASM、chi_sim/eng 模型
│   ├── icons                   # PWA 图标
│   ├── manifest.webmanifest
│   └── sw.js
├── electron                    # macOS / Windows 桌面壳、静态服务、AI 代理
├── android                     # Android WebView 壳、本地服务、打印/相机/代理
├── scripts                     # 冒烟测试、make-ico、macOS / Windows / Android 打包脚本
├── sync-server                 # 自建跨端同步服务（Python 标准库）
├── release                     # 已打包的 DMG / ZIP / APK / Windows ZIP（不进仓库）
├── v1.0.4                      # 1.0.4 全平台产物汇总：DMG / ZIP / Windows ZIP / APK / 安装说明（不进仓库）
└── docs/screenshots
```

## OCR 与 AI 识图

- **AI 识图（优先推荐）**：识图服务可以单独选智谱/通义/Kimi/OpenAI，并单独填写识图 Key；主模型仍可用 DeepSeek。智谱 `glm-4v-flash` 目前免费。macOS / Windows / Android 版通过本地代理转发请求，Web 版需要服务商允许 CORS。
- **离线 OCR**：模型/核心在 `public/ocr/`，约 10 MB；中文科目用 `chi_sim`，英语科目用 `eng`；首次加载语言包后离线可用。录入图片改为保留 PNG 或高质量 JPEG，中文识别比之前稳定。
- 数学/物理公式仍建议人工核对；AI 识图通常比离线 OCR 准，但不能保证 100%。
- 识别结果会自动把 LaTeX 转成可读符号：`\frac{1}{2}` → `1/2`、`x^2` → `x²`、`\sqrt{x}` → `√x`、`\ce{H2O}` → `H₂O`；`cases`、矩阵、希腊字母、上下标也会处理。AI 识图和离线 OCR 都生效。
- 识别文本按常见标题切分，兼容 Markdown 加粗、`【答案】` 等格式；「错因」误识别为 `A:` 时有上下文兜底。

![AI 识图](docs/screenshots/ai-ocr.png)

## 打包与构建

### macOS（Intel）

产物：`release/拾遗错题本-1.0.4-macOS-x64.dmg`、`.zip`，并自动复制到 `v1.0.4/`。

```bash
./scripts/build-macos.sh
```

脚本会重新构建 Web 产物、生成图标、用 Electron 打包 `.app`、ad-hoc 签名，并输出 DMG / ZIP。前置：Node 20+（项目内 `.runtime/node` 已替换为 x64）、已执行 `pnpm install`。

### Windows（x64）

产物：`release/拾遗错题本-1.0.4-Windows-x64.zip`（解压后双击 `拾遗错题本-1.0.4.exe`，免安装），并自动复制到 `v1.0.4/`。

```bash
./scripts/build-windows.sh
```

脚本会重新构建 Web 产物、用 `scripts/make-ico.mjs` 生成多尺寸 `.ico`，再用 Electron Packager 打出 Windows x64 免安装目录并压缩为 ZIP。在 macOS 上即可交叉打包，首次运行会从 `ELECTRON_MIRROR`（默认 npmmirror）下载 Windows 版 Electron。前置：Node 20+、macOS 的 `sips`（生成各尺寸图标）、Python 3（生成带 UTF-8 文件名标记的 ZIP）。Windows 包未做代码签名，首次运行可能触发 SmartScreen 提示。

### Android（10+）

产物：`release/拾遗错题本-1.0.4-android.apk`（versionCode 5，versionName 1.0.4，minSdk 29，targetSdk 34），并自动复制到 `v1.0.4/`。

```bash
ANDROID_SDK_ROOT=/path/to/android-sdk JAVA_HOME=/path/to/jdk17 ./scripts/build-android.sh
```

前置：JDK 17、Android SDK Platform 34、Build-Tools 34.0.0。脚本直接调用 `aapt2 / javac / d8 / zipalign / apksigner`，不依赖 Gradle 和 Android Studio。若未设置环境变量，脚本默认读取 `/tmp/android-setup/sdk` 与 `/tmp/android-setup/jdk/Contents/Home`。

原生壳自带：本地 HTTP 服务（`127.0.0.1:47822`）承载 Web 资源、相机/相册选择、系统打印桥接、备份文件保存到「下载/拾遗」、AI 请求本地代理。APK 用项目内 `android/keys/shiyi-release.jks` 签名，更新时请保留该文件。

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
- 1.0.4：开篇口号动效、测试 Key 一键填入 DeepSeek 主模型 + 智谱 GLM-4V-Flash 识图并保存到设置、精简后的桌面侧栏 / 移动端「更多」面板实测通过；macOS（1.0.4、ad-hoc 签名通过）、Windows（PE32+ x64、`拾遗错题本-1.0.4.exe`、内置 1.0.4）、Android（versionCode 5 / versionName 1.0.4、v3 签名）全平台产物汇总至 `v1.0.4/` 并校验通过。

## 已知边界

- 纯前端 PDF 导出使用浏览器打印（保存为 PDF），不是服务端生成 PDF 文件；这是为了保持零后端、中文排版与 A4 分页稳定。
- 本机数据存于 IndexedDB，容量按浏览器/系统磁盘配额，不再有固定的 5MB 上限；大量图片时仍请定期导出备份。
- macOS 包为 Intel x64；Apple Silicon 需要 Rosetta，或按 arm64 重新打包。Windows 包为 x64 免安装版，未做代码签名，SmartScreen 可能提示“仍要运行”。
- Android APK 最低 Android 10；未在真机 / 模拟器上完整走查 UI。若页面打不开，先确认 47822 端口未被其他应用占用。
- 离线 OCR 对公式仍不稳定；AI 识图需要自己的 Key 和网络，推荐先用一张清晰的题目图试效果。
- 作文 OCR 对手写长文可能因视觉模型输出上限截断；建议分段识别或换用长输出模型。AI 升格只提供文本建议，不替代老师的最终判断。
- 各平台数据独立存储；换端可用「设置 → 导出备份」JSON，或启用自建跨端同步。
- 跨端同步需要一台在线的同步服务（通常就是你的 Mac）；同步不含删除操作，删除后用覆盖同步。
- Web 版 AI 直连可能受 CORS 限制；macOS / Windows / Android 打包版已用本地代理解决。
- 成绩分析由大模型完成，不提供传统统计模型；数据缺失或满分不一致时，只做得分率/位次/分差层面的比较，并明确标注“数据不足”。
- 成绩单识图依赖视觉模型，表格文字模糊、跨页或表头缺失时可能识别不全；填报前请核对，识别结果可以手动修改。

## 许可

第三方组件与许可见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
