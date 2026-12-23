import assert from 'node:assert/strict';
import { createInitialDB, DEMO_QUESTIONS } from '../src/data/seed.js';
import { parseOCRText } from '../src/lib/ocr.js';
import {
  autoWeakSummary,
  buildAIContext,
  filteredQuestions,
  knowledgeStats,
  masteryScore,
  subjectStats,
  weeklyTrend,
} from '../src/lib/stats.js';
import { classifyQuestion, activeSubjectsFor, normalizeElectives, DEFAULT_ELECTIVES, SUBJECTS } from '../src/data/taxonomy.js';
import { examSubjectsFor } from '../src/data/exams.js';
import fs from 'node:fs';
import {
  AI_PROVIDERS,
  activeOcrEngine,
  aiVisionConfig,
  buildThinkingPayload,
  fillTestAIKeys,
  isGlmOcrReady,
  isTestApiKey,
  isTestVisionKey,
  isVisionReady,
  LEGACY_TEST_API_KEYS,
  TEST_AI_KEYS,
  builtinTestApiKeys,
  maxTokensFor,
  migrateThinkingLevel,
  normalizeThinkingLevel,
} from '../src/lib/ai.js';
import {
  GLMOCR_DEFAULT_TOKEN,
  GLMOCR_DEFAULT_URL,
  GLMOCR_VERSION_HEADER,
  cleanGlmOcrMarkdown,
  extractTables,
  glmOcrRequestHeaders,
  isBuiltinGlmOcrToken,
  builtinGlmOcrTokens,
} from '../src/lib/glmocr.js';
import { parseExamTablesFromMarkdown } from '../src/lib/examOCR.js';
import {
  APP_VERSION,
  RELEASES_PAGE,
  UPDATE_CHECK_INTERVAL,
  UPDATE_FEED_URLS,
  UPDATE_FOCUS_GAP,
  compareVersions,
  filterActiveNotices,
  isNewerVersion,
  loadUpdateMemory,
  parseUpdateFeed,
  saveUpdateMemory,
} from '../src/lib/updates.js';
import {
  aiCacheStats,
  clearAICache,
  makeCacheKey,
  readAICache,
  removeAICache,
  writeAICache,
} from '../src/lib/aiCache.js';
import {
  detectUpdateEnvironment,
  selectInstallUrl,
  updateActionHint,
  updateActionLabel,
} from '../src/lib/updater.js';
import { latexToText } from '../src/lib/latex.js';
import { mergeSnapshots } from '../src/lib/sync.js';
import { validateImport } from '../src/lib/storage.js';
import { checkinStats, monthCalendar } from '../src/lib/checkins.js';
import { buildEssayHtml, countEssayChars, essayTitle } from '../src/lib/essay.js';

assert.equal(
  maxTokensFor({ provider: 'zhipu', baseUrl: 'https://open.bigmodel.cn/api/paas/v4' }, 3200),
  1024,
  '智谱 max_tokens 应限制在 1024',
);
assert.equal(
  maxTokensFor({ provider: 'deepseek', baseUrl: 'https://api.deepseek.com/v1' }, 1400),
  1400,
  'DeepSeek 不应受智谱上限影响',
);
assert.equal(
  maxTokensFor({ provider: 'zhipu', baseUrl: 'https://open.bigmodel.cn/api/paas/v4' }, 20),
  20,
  '小请求不应被放大',
);

const splitAi = {
  enabled: true,
  provider: 'deepseek',
  baseUrl: 'https://api.deepseek.com/v1',
  apiKey: 'deepseek-key',
  model: 'deepseek-chat',
  visionProvider: 'zhipu',
  visionBaseUrl: 'https://open.bigmodel.cn/api/paas/v4',
  visionApiKey: 'zhipu-key',
  visionModel: 'glm-4v-flash',
};
const splitVision = aiVisionConfig(splitAi);
assert.equal(splitVision.baseUrl, 'https://open.bigmodel.cn/api/paas/v4', '识图应使用独立 Base URL');
assert.equal(splitVision.apiKey, 'zhipu-key', '识图应使用独立 Key');
assert.equal(splitVision.model, 'glm-4v-flash', '识图应使用独立模型');
assert.equal(isVisionReady(splitAi), true, '独立识图配置应就绪');

const sharedAi = {
  enabled: true,
  provider: 'openai',
  baseUrl: 'https://api.openai.com/v1',
  apiKey: 'openai-key',
  model: 'gpt-4o-mini',
  visionProvider: '',
  visionBaseUrl: '',
  visionApiKey: '',
  visionModel: 'gpt-4o-mini',
};
const sharedVision = aiVisionConfig(sharedAi);
assert.equal(sharedVision.baseUrl, sharedAi.baseUrl, '识图留空时应复用主模型地址');
assert.equal(sharedVision.apiKey, sharedAi.apiKey, '识图留空时应复用主模型 Key');
assert.equal(isVisionReady(sharedAi), true, '复用主模型时应就绪');

const missingVisionKey = {
  ...splitAi,
  visionApiKey: '',
  apiKey: 'deepseek-key',
};
assert.equal(aiVisionConfig(missingVisionKey).apiKey, '', '不同服务商时不应误用主模型 Key');
assert.equal(isVisionReady(missingVisionKey), false, '不同服务商缺少识图 Key 时不应就绪');

const db = createInitialDB();
assert.ok(Array.isArray(db.exams) && db.exams.length === 0, '初始数据库应包含空的成绩数组');
assert.ok(Array.isArray(db.examPlan) && db.examPlan.length === 0, '初始数据库应包含空的考试安排数组');
assert.ok(Array.isArray(db.essays) && db.essays.length === 0, '初始数据库应包含空的作文数组');
assert.equal(db.questions.length, 0, '初始数据库不再预置示例错题');
const questions = DEMO_QUESTIONS;
assert.equal(questions.length, 24, '测试用示例错题数量应为 24');
assert.equal(SUBJECTS.length, 9, '科目库应包含语数英 + 物化生史地政九科');
assert.deepEqual(activeSubjectsFor(['history', 'geography', 'politics']).map((s) => s.id), ['chinese', 'math', 'english', 'history', 'geography', 'politics'], '生效科目应为语数英 + 所选三门');
assert.deepEqual(normalizeElectives(['history', 'history']), DEFAULT_ELECTIVES, '不足或重复的选科应回退到默认物化生');
assert.deepEqual(normalizeElectives(['physics', 'chemistry', 'biology', 'history']), DEFAULT_ELECTIVES, '超过三门的选科应回退到默认物化生');
const examSubjects = examSubjectsFor(['history', 'geography', 'politics']);
assert.equal(examSubjects.length, 6, '成绩录入科目应为六科');
assert.equal(examSubjects.reduce((sum, s) => sum + s.full, 0), 750, '语数英 450 + 三门选科 300 = 750');
assert.equal(classifyQuestion('鸦片战争后中国近代化探索的历程').subject, 'history', '本地归类应识别历史题');
const defaultSix = subjectStats(questions, activeSubjectsFor(DEFAULT_ELECTIVES));
assert.equal(defaultSix.filter((s) => s.count > 0).length, 6, '六科均应有示例数据');
assert.ok(defaultSix.every((s) => s.score > 0 && s.score < 100), '掌握度应落在有效区间');

const weak = knowledgeStats(questions);
assert.equal(weak[0].weak, Math.max(...weak.map((w) => w.weak)), '薄弱知识排序应从最弱开始');
assert.ok(weak[0].score < weak[weak.length - 1].score, '知识点掌握度应有区分度');

const filtered = filteredQuestions(questions, { subject: 'math', difficulty: '4' });
assert.ok(filtered.length > 0, '多条件筛选应返回结果');
assert.ok(filtered.every((q) => q.subject === 'math' && Number(q.difficulty) === 4));

const byKnowledge = filteredQuestions(questions, { query: '导数' });
assert.ok(byKnowledge.some((q) => q.knowledge === 'math-function'), '知识点全文检索应可用');

const parsed = parseOCRText(
  '已知函数 f(x)=x²，求 f(2)。\n答案：4\n我的答案：2\n解析：代入 x=2。\nA: 把平方算成了两倍，导致错误。',
);
assert.equal(parsed.answer, '4');
assert.equal(parsed.myAnswer, '2');
assert.equal(parsed.analysis, '代入 x=2。');
assert.ok(parsed.wrongReason.includes('平方'), 'OCR 错因误识别应有兜底');

const parsedAI = parseOCRText(
  '**题目**\n已知函数 f(x)=x²，求 f(2) 的值。\n**答案：** 4\n**我的答案：** 2\n**解析：** 代入 x=2。\n**错因：** 粗心。',
);
assert.equal(parsedAI.stem, '已知函数 f(x)=x²，求 f(2) 的值。', '应识别 Markdown 题目标题');
assert.equal(parsedAI.answer, '4', '应识别 Markdown 答案标题');
assert.equal(parsedAI.myAnswer, '2', '应识别 Markdown 我的答案');
assert.equal(parsedAI.analysis, '代入 x=2。', '应识别 Markdown 解析');
assert.equal(parsedAI.wrongReason, '粗心。', '应识别 Markdown 错因');

const parsedBracket = parseOCRText('题目：已知 a=1。\n【答案】2\n【解析】因为 a=1，所以结果为 2。');
assert.equal(parsedBracket.stem, '已知 a=1。', '应识别【】题目标题');
assert.equal(parsedBracket.answer, '2', '应识别【】答案');
assert.equal(parsedBracket.analysis, '因为 a=1，所以结果为 2。', '应识别【】解析');

const latexCases = [
  ['$\\frac{1}{2}$', '1/2'],
  ['$\\frac{a+b}{c}$', '(a+b)/c'],
  ['$x^2 + x^{2n+1} + 10^{-3}$', 'x² + x²ⁿ⁺¹ + 10⁻³'],
  ['$H_2O$', 'H₂O'],
  ['$\\sqrt{x+1} + \\sqrt[3]{8} + \\sqrt{\\frac{1}{2}}$', '√(x+1) + ∛8 + √(1/2)'],
  ['$\\alpha \\le \\beta \\ge \\gamma \\neq \\delta \\approx \\pi$', 'α ≤ β ≥ γ ≠ δ ≈ π'],
  ['$\\angle ABC = 90^\\circ$', '∠ ABC = 90°'],
  ['$\\ce{2H2 + O2 -> 2H2O}$', '2H₂ + O₂ → 2H₂O'],
  ['$\\ce{SO4^{2-}}$', 'SO₄²⁻'],
  ['$\\mathbb{R}$', 'ℝ'],
  ['$a_{n+1}$', 'aₙ₊₁'],
  ['请填空 ______ 和 $x^2$', '请填空 ______ 和 x²'],
  ['$\\text{速度 } v=\\frac{s}{t}$', '速度 v=s/t'],
  ['普通文本，没有公式。', '普通文本，没有公式。'],
];
for (const [input, expected] of latexCases) {
  assert.equal(latexToText(input), expected, `LaTeX 转换失败: ${input}`);
}
const latexCasesText = latexToText('$\\begin{cases} x>0 \\\\ x<1 \\end{cases}$');
assert.ok(latexCasesText.startsWith('{') && latexCasesText.includes('x>0') && latexCasesText.includes('x<1'), 'cases 环境应转成多行');

const parsedNoHeading = parseOCRText('只有题干，没有答案标题。');
assert.equal(parsedNoHeading.stem, '只有题干，没有答案标题。', '无标题时应保留全文到题干');

const classifier = classifyQuestion('椭圆 x²/4 + y² = 1 的焦点坐标，离心率怎么求？');
assert.equal(classifier.subject, 'math');
assert.equal(classifier.knowledge, 'math-analytic');

const summary = autoWeakSummary(questions);
assert.ok(summary.text.includes('高频错因'), '自动薄弱总结应包含错因');
const context = buildAIContext(questions, db.settings);
assert.equal(context.weakKnowledge.length, 6, 'AI 上下文应包含前 6 个薄弱知识');
assert.equal(context.recentQuestions.length, 4, 'AI 上下文最近错题最多 4 条');
assert.equal(context.trend.length, 6, 'AI 上下文应包含 6 个月趋势');
assert.deepEqual(context.examHistory, [], '没有成绩时上下文应为空');
assert.deepEqual(context.upcomingExams, [], '没有考试安排时上下文应为空');

const examFixture = {
  id: 'e_test',
  name: '高三期末',
  date: '2026-01-01',
  type: 'important',
  totalScore: 600,
  totalFull: 750,
  rank: '年级 100 / 800',
  subjects: { chinese: { score: 110, full: 150 }, math: { score: 120, full: 150 } },
  notes: '数学导数失分',
  updatedAt: '2026-01-01T00:00:00.000Z',
};
const planFixture = {
  id: 'p_test',
  name: '一模',
  date: '2099-01-01',
  type: 'important',
  notes: '重点数学和物理',
  updatedAt: '2026-01-01T00:00:00.000Z',
};
const examContext = buildAIContext(questions, db.settings, [examFixture], [planFixture]);
assert.equal(examContext.examHistory.length, 1, 'AI 上下文应包含考试成绩');
assert.equal(examContext.examHistory[0].scoreRate, 80, '总分得分率应计算正确');
assert.equal(examContext.examHistory[0].subjects['数学'].score, 120, '单科成绩应进入上下文');
assert.equal(examContext.upcomingExams.length, 1, 'AI 上下文应包含未来考试安排');
const manyExams = Array.from({ length: 8 }, (_, i) => ({ ...examFixture, id: `e_many_${i}`, date: `2026-02-0${i + 1}` }));
const trimmedExamContext = buildAIContext(questions, db.settings, manyExams, []);
assert.equal(trimmedExamContext.examHistory.length, 5, 'AI 上下文最多带入 5 次考试成绩');
assert.equal(trimmedExamContext.examHistory[0].subjects['数学'].score, 120);
assert.ok(examContext.upcomingExams[0].daysUntil > 0, '未来考试应计算剩余天数');

const syncMerged = mergeSnapshots(
  { questions: [], paperIds: [], exams: [examFixture], examPlan: [planFixture] },
  {
    questions: [],
    paperIds: [],
    exams: [{ ...examFixture, id: 'e_remote', name: '二模', updatedAt: '2026-01-02T00:00:00.000Z' }],
    examPlan: [{ ...planFixture, id: 'p_remote', name: '二模安排', updatedAt: '2026-01-02T00:00:00.000Z' }],
  },
);
assert.equal(syncMerged.exams.length, 2, '同步应合并考试成绩');
assert.equal(syncMerged.examPlan.length, 2, '同步应合并考试安排');

const imported = validateImport(JSON.stringify({
  questions: [],
  exams: [examFixture],
  examPlan: [planFixture],
}));
assert.equal(imported.exams.length, 1, '导入应保留考试成绩');
assert.equal(imported.examPlan.length, 1, '导入应保留考试安排');
assert.equal(weeklyTrend(questions).length, 8, '趋势应为 8 周');

assert.ok(masteryScore([], 0) === null, '空知识点不应伪造掌握度');
assert.ok(masteryScore([questions[0]], 0) >= 24, '掌握度应有合理下限');

const checkinNow = new Date(2026, 10, 12, 12, 0, 0);
const checkinFixture = [10, 11, 12].map((day) => ({
  id: `q_checkin_${day}`,
  subject: 'math',
  stem: `签到测试 ${day}`,
  createdAt: new Date(2026, 10, day, 9, 0, 0).toISOString(),
}));
const checkin = checkinStats(checkinFixture, checkinNow);
assert.equal(checkin.currentStreak, 3, '连续签到应为 3 天');
assert.equal(checkin.longestStreak, 3, '最长连续应为 3 天');
assert.equal(checkin.todayChecked, true, '今天有录题应已签到');
assert.equal(checkin.todayCount, 1, '今日录题数应正确');
assert.equal(checkin.totalDays, 3, '累计签到天数应正确');
assert.equal(checkin.weekCount, 3, '本周签到天数应正确');
const checkinCalendar = monthCalendar(checkin.days, 2026, 10, checkinNow);
assert.ok(checkinCalendar.weeks.flat().some((cell) => cell?.checked), '月历应标出已签到日期');
const yesterdayOnly = checkinStats(checkinFixture, new Date(2026, 10, 13, 12, 0, 0));
assert.equal(yesterdayOnly.currentStreak, 3, '今天未录题时连续天数应保留到昨天');
assert.equal(yesterdayOnly.todayChecked, false, '今天未录题不应显示已签到');

assert.equal(countEssayChars('你好，世界\nOK'), 7, '作文自动字数应按非空白字符统计');
const essayFixture = {
  id: 'e_test_1',
  title: '坚持与选择',
  source: '2027 届高三上 · 期中考试',
  body: '第一段写坚持。\n第二段写选择，OK!',
  date: '2026-11-12',
  durationMin: 45,
  wordCount: countEssayChars('第一段写坚持。\n第二段写选择，OK!'),
  promptImage: '',
  bodyImage: '',
  optimized: '## 诊断\n- 结构可以更清楚\n\n## 升格稿\n完整升格内容。',
  optimizedAt: '2026-11-12T12:00:00.000Z',
  createdAt: '2026-11-12T11:00:00.000Z',
  updatedAt: '2026-11-12T12:00:00.000Z',
};
assert.equal(essayTitle(essayFixture), '坚持与选择');
const essayHtml = buildEssayHtml([essayFixture], { title: '坚持与选择' });
assert.ok(essayHtml.includes('坚持与选择'), '作文导出应包含题目');
assert.ok(essayHtml.includes('2027 届高三上 · 期中考试'), '作文导出应包含题目来源');
assert.ok(essayHtml.includes('45 分钟'), '作文导出应包含写作时长');
assert.ok(essayHtml.includes(`${essayFixture.wordCount} 字`), '作文导出应包含自动字数');
assert.ok(essayHtml.includes('2026.11.12'), '作文导出应包含写作日期');
assert.ok(essayHtml.includes('第二段写选择'), '作文导出应包含正文');
assert.ok(essayHtml.includes('结构可以更清楚'), '作文导出应包含 AI 优化结果');
const unsafeHtml = buildEssayHtml([{ ...essayFixture, title: '<script>alert(1)</script>' }]);
assert.ok(!unsafeHtml.includes('<script>alert(1)</script>'), '作文导出应转义用户内容');
const essayImported = validateImport(JSON.stringify({ questions: [], essays: [essayFixture] }));
assert.equal(essayImported.essays.length, 1, '导入应保留作文');
assert.equal(essayImported.essays[0].wordCount, essayFixture.wordCount, '导入应保留自动字数');
const essaySyncMerged = mergeSnapshots(
  { questions: [], paperIds: [], essays: [essayFixture] },
  { questions: [], paperIds: [], essays: [{ ...essayFixture, id: 'e_remote', title: '远程作文', updatedAt: '2026-11-13T00:00:00.000Z' }] },
);
assert.equal(essaySyncMerged.essays.length, 2, '同步应合并作文');


// ===== 1.0.5：GLM-OCR、思考强度、更新推送 =====
assert.equal(AI_PROVIDERS.find((p) => p.id === 'deepseek').model, 'deepseek-flash', 'DeepSeek 默认模型应升级为 deepseek-flash');
assert.deepEqual(
  buildThinkingPayload({ provider: 'deepseek', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-flash' }, 'low'),
  { thinking: { type: 'enabled' }, reasoning_effort: 'low' },
  'DeepSeek 低思考应显式传 thinking + reasoning_effort=low',
);
assert.deepEqual(
  buildThinkingPayload({ provider: 'deepseek', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-flash' }, 'off'),
  { thinking: { type: 'disabled' } },
  'DeepSeek 关闭思考应传 thinking disabled',
);
assert.deepEqual(
  buildThinkingPayload({ provider: 'zhipu', baseUrl: 'https://open.bigmodel.cn/api/paas/v4', model: 'glm-4-flash' }, 'low'),
  {},
  '非 DeepSeek 服务商不应额外传思考字段',
);
assert.equal(buildThinkingPayload({ provider: 'openai', baseUrl: 'https://api.openai.com/v1', model: 'gpt-5-mini' }, 'off').reasoning_effort, 'minimal', 'gpt-5 关闭思考映射 minimal');

const filled = fillTestAIKeys({});
assert.equal(filled.enabled, true);
assert.equal(filled.model, 'deepseek-flash', '测试 Key 主模型应为 deepseek-flash');
assert.equal(filled.ocrProvider, 'glmocr', '测试 Key 应默认走 GLM-OCR');
assert.equal(filled.glmocrUrl, GLMOCR_DEFAULT_URL);
assert.equal(filled.thinkingLevel, 'off', '1.0.7 测试 Key 默认关闭思考');
const ocrAi = { enabled: true, provider: 'deepseek', baseUrl: 'https://api.deepseek.com/v1', apiKey: 'k', model: 'deepseek-flash', ocrProvider: 'glmocr', glmocrUrl: GLMOCR_DEFAULT_URL, glmocrToken: 't' };
assert.equal(isGlmOcrReady(ocrAi), true, 'GLM-OCR 配置齐全应就绪');
assert.equal(activeOcrEngine(ocrAi), 'glmocr', '默认识图引擎应为 GLM-OCR');
assert.equal(activeOcrEngine({ ...ocrAi, ocrProvider: 'vision', visionProvider: 'zhipu', visionBaseUrl: 'https://open.bigmodel.cn/api/paas/v4', visionApiKey: 'k', visionModel: 'glm-4v-flash' }), 'vision', '切到 AI 视觉模型应生效');
assert.equal(activeOcrEngine({ ...ocrAi, enabled: false }), '', 'AI 关闭时识图不可用');
assert.equal(db.settings.ai.ocrProvider, 'glmocr', '新用户默认识图引擎应为 GLM-OCR');
assert.equal(db.settings.ai.thinkingLevel, 'off', '1.0.7 新用户默认思考强度为关闭');
assert.equal(db.settings.ai.thinkingLevelExplicit, false, '新用户默认未主动设置思考强度');
assert.equal(db.settings.updates.autoCheck, true, '新用户默认开启自动检查更新');

const cleaned = cleanGlmOcrMarkdown('## 题目\n**已知** x^2 &amp; y\n<table border="1"><tr><td>A</td><td>B</td></tr><tr><td>1</td><td>2</td></tr></table>');
assert.ok(cleaned.includes('题目'), '应去掉 Markdown 标题井号');
assert.ok(cleaned.includes('已知 x^2 & y'), '应去掉加粗并解码 HTML 实体');
assert.ok(cleaned.includes('A | B') && cleaned.includes('1 | 2'), 'HTML 表格应转成可读的行');

const examMarkdown = `# 2027届高三上学期期中考试

姓名：测试同学

考试日期：2026-11-18

我的成绩

<table border="1"><tr><td>科目</td><td>分数</td><td>区位次</td><td>校位次</td><td>班位次</td><td>教学班位次</td><td>一本分差</td><td>本科分差</td></tr><tr><td>语文</td><td>112.5</td><td>1200</td><td>356</td><td>45</td><td>12</td><td>8</td><td>52</td></tr><tr><td>数学</td><td>128</td><td>800</td><td>210</td><td>28</td><td>8</td><td>23</td><td>68</td></tr><tr><td>总分</td><td>240.5</td><td>700</td><td>180</td><td>20</td><td>5</td><td>73</td><td>312</td></tr></table>

班级信息

<table border="1"><tr><td>科目</td><td>行政班平均分</td><td>行政班最高分</td><td>教学班平均分</td><td>教学班最高分</td></tr><tr><td>语文</td><td>98.5</td><td>128</td><td>105.2</td><td>130</td></tr><tr><td>数学</td><td>102.3</td><td>140</td><td>110.6</td><td>142</td></tr></table>`;
assert.equal(extractTables(examMarkdown).length, 2, '应提取出成绩单的两张表');
const examParsed = parseExamTablesFromMarkdown(examMarkdown);
assert.ok(examParsed.main, '应解析出主成绩表');
assert.equal(examParsed.main.name, '2027届高三上学期期中考试', '应解析考试名称');
assert.equal(examParsed.main.date, '2026-11-18', '应解析考试日期');
assert.equal(examParsed.main.total.score, '240.5', '应解析总分');
assert.equal(examParsed.main.total.school, '180', '应解析总分校位次');
assert.equal(examParsed.main.total.firstLineDiff, '73', '应解析总分一本分差');
assert.equal(examParsed.main.subjects.length, 2, '总分不应混入单科行');
assert.equal(examParsed.main.subjects[0].name, '语文');
assert.equal(examParsed.main.subjects[0].score, '112.5');
assert.equal(examParsed.main.subjects[0].teaching, '12');
assert.equal(examParsed.extra.subjects.length, 2, '应解析班级信息表');
assert.equal(examParsed.extra.subjects[0].classAverage, '98.5');
assert.equal(examParsed.extra.subjects[0].teachingHighest, '130');

const gradedMarkdown = `# 2026年12月月考
| 科目 | 分数 | 区位次 | 校位次 | 班位次 | 教学班位次 | 一本分差 | 本科分差 | 等级分 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 化学 | 78 | 1100 | 310 | 40 | 11 | 5 | 40 | 86 |
| 总分 | 78 | 1100 | 310 | 40 | 11 | 5 | 40 | - |`;
const gradedParsed = parseExamTablesFromMarkdown(gradedMarkdown);
assert.ok(gradedParsed.main, '应支持 Markdown 管道表格');
assert.equal(gradedParsed.main.subjects[0].gradedScore, '86', '应解析等级分');
assert.equal(gradedParsed.main.total.undergradLineDiff, '40');
assert.equal(parseExamTablesFromMarkdown('纯文字，没有表格').main, null, '没有表格时返回 null');

assert.equal(compareVersions('1.0.5', '1.0.4'), 1);
assert.equal(compareVersions('1.0.10', '1.0.9'), 1, '版本号应按数字比较');
assert.equal(compareVersions('v1.0.5', '1.0.5'), 0);
assert.equal(isNewerVersion('1.0.6', '1.0.5'), true);
assert.equal(isNewerVersion('1.0.5', '1.0.5'), false);

const feedRaw = JSON.parse(fs.readFileSync(new URL('../updates.json', import.meta.url), 'utf8'));
const feed = parseUpdateFeed(feedRaw);
assert.equal(feed.latest, APP_VERSION, 'updates.json 的 latest 应与 APP_VERSION 一致');
assert.equal(feed.latest, '1.0.10');
assert.ok(feed.notes.length >= 3, '更新说明应至少 3 条');
assert.ok(feed.downloads.macos && feed.downloads.macosZip && feed.downloads.windows && feed.downloads.android, '应包含三端下载地址');
assert.deepEqual(UPDATE_FEED_URLS, ['http://221.204.237.61/updates.json'], '更新源应只使用自建服务器');
assert.equal(UPDATE_CHECK_INTERVAL, 30 * 60 * 1000, '前台每 30 分钟检查一次更新');
assert.equal(UPDATE_FOCUS_GAP, 5 * 60 * 1000, '切回前台超过 5 分钟重新检查');
assert.equal(RELEASES_PAGE, 'http://221.204.237.61/releases/latest/');
for (const key of ['macos', 'macosZip', 'windows', 'android']) {
  assert.ok(feed.downloads[key].startsWith('http://221.204.237.61/releases/latest/'), `${key} 下载地址应指向自建服务器`);
  assert.ok(feed.downloads[key].includes('1.0.10'), `${key} 下载地址应包含版本号`);
}

// 1.0.6 应用内更新：平台选择与按钮文案
const envDesktopMac = { platform: 'macos', desktop: true, android: false, auto: true };
const envWebMac = { platform: 'macos', desktop: false, android: false, auto: false };
const envAndroid = { platform: 'android', desktop: false, android: true, auto: true };
const envWin = { platform: 'windows', desktop: true, android: false, auto: true };
assert.equal(selectInstallUrl(feed, envDesktopMac), feed.downloads.macosZip, 'macOS 桌面端自动更新应选 ZIP 包');
assert.equal(selectInstallUrl(feed, envWebMac), feed.downloads.macos, 'macOS 网页端应下载 DMG 包');
assert.equal(selectInstallUrl(feed, envWin), feed.downloads.windows);
assert.equal(selectInstallUrl(feed, envAndroid), feed.downloads.android);
assert.equal(selectInstallUrl(feed, { platform: 'web' }), '', '未知平台没有自动下载地址');
assert.equal(updateActionLabel(envDesktopMac), '立即更新并重启');
assert.equal(updateActionLabel(envAndroid), '立即下载并安装');
assert.equal(updateActionLabel(envWebMac), '下载 macOS 安装包');
assert.ok(updateActionHint(envDesktopMac).includes('重启'));
assert.ok(updateActionHint(envAndroid).includes('系统安装界面'));
assert.ok(updateActionHint(envWebMac).includes('手动'));
const envNode = detectUpdateEnvironment(null);
assert.equal(envNode.desktop, false, '无桌面桥接时不能自动更新');
assert.equal(envNode.android, false, '无 Android 桥接时不能自动更新');

const notices = filterActiveNotices(feed.notices, { seen: [], version: '1.0.10', now: Date.parse('2026-12-20T00:00:00Z') });
assert.equal(notices.length, 1, '1.0.10 用户应看到一次升级公告');
assert.equal(notices[0].id, 'v1.0.10-upgrade', '1.0.10 公告应为更新公告');
assert.equal(filterActiveNotices(feed.notices, { seen: ['v1.0.10-upgrade'], version: '1.0.10', now: Date.parse('2026-12-20T00:00:00Z') }).length, 0, '读过的公告不应重复推送');
assert.equal(filterActiveNotices(feed.notices, { seen: [], version: '1.0.10', now: Date.parse('2027-07-01T00:00:00Z') }).length, 0, '过期公告不应推送');
assert.equal(filterActiveNotices(feed.notices, { seen: [], version: '1.0.9', now: Date.parse('2026-12-20T00:00:00Z') }).length, 0, '低于 minVersion 不推送');
assert.equal(filterActiveNotices(feed.notices, { seen: [], version: '1.0.8', now: Date.parse('2026-12-20T00:00:00Z') }).length, 0, '低于 minVersion 不推送');

// ===== 1.0.7：降本改造（默认关闭思考、缓存复用、通知去重） =====
assert.equal(normalizeThinkingLevel(undefined), 'off', '未设置时思考强度应回落为关闭');
assert.equal(normalizeThinkingLevel('weird'), 'off', '非法思考强度应回落为关闭');
assert.equal(migrateThinkingLevel({ thinkingLevel: 'low' }), 'off', '旧版默认 low 未主动设置应迁移为 off');
assert.equal(migrateThinkingLevel({ thinkingLevel: 'low', thinkingLevelExplicit: true }), 'low', '用户主动选的 low 应保留');
assert.equal(migrateThinkingLevel({ thinkingLevel: 'high' }), 'high', '旧版 high 应保留');
assert.equal(migrateThinkingLevel({}), 'off', '没有设置应默认 off');
assert.deepEqual(
  buildThinkingPayload({ provider: 'deepseek', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-flash', thinkingLevel: 'off' }),
  { thinking: { type: 'disabled' } },
  '默认配置应发送关闭思考',
);
assert.ok(feed.notes[0].includes('体验 Key'), '1.0.10 更新说明首条应说明体验 Key 判定修复');
assert.ok(feed.notes.some((note) => note.includes('识图')), '更新说明应说明旧版本识图停用');
assert.ok(feed.notes.some((note) => note.includes('缓存')), '更新说明应保留 AI 结果缓存说明');

// ===== 1.0.10：体验 Key 按「文本框与内置 Key 完全一致」判定（含历史 Key）+ 识图服务版本门槛 =====
assert.equal(APP_VERSION, '1.0.10', 'APP_VERSION 应为 1.0.10');
assert.equal(isTestApiKey(TEST_AI_KEYS.main.apiKey), true, '内置 DeepSeek 体验 Key 应被识别为体验 Key');
assert.equal(isTestApiKey('sk-user-own-key'), false, '用户自己的 Key 不是体验 Key');
assert.equal(isTestApiKey(''), false, '空 Key 不是体验 Key');
assert.ok(LEGACY_TEST_API_KEYS.length >= 1, '应登记历史内置体验 Key');
assert.equal(isTestApiKey(LEGACY_TEST_API_KEYS[0]), true, '升级后保留的旧版内置体验 Key 也必须锁定（不能被当成自己的 Key 显示）');
assert.equal(builtinTestApiKeys().includes(LEGACY_TEST_API_KEYS[0]), true, '历史内置 Key 应在对比清单内');
assert.equal(isTestApiKey(`  ${TEST_AI_KEYS.main.apiKey}\n`), true, '带首尾空白的体验 Key 也应按完全一致处理并锁定');
assert.equal(isTestApiKey(`${TEST_AI_KEYS.main.apiKey}x`), false, '与体验 Key 不完全一致的用户 Key 仍可查看');
assert.equal(isTestApiKey(`${LEGACY_TEST_API_KEYS[0]}x`), false, '与历史体验 Key 不完全一致的用户 Key 仍可查看');
assert.equal(isTestVisionKey(TEST_AI_KEYS.vision.visionApiKey), true, '内置智谱备用识图 Key 应被识别为体验 Key');
assert.equal(isTestVisionKey('own-vision-key'), false, '用户自己的识图 Key 不是体验 Key');
const filledTest = fillTestAIKeys({});
assert.equal(isTestApiKey(filledTest.apiKey), true, '一键填入测试 Key 后应识别为体验 Key（界面不可显示）');
assert.equal(isTestVisionKey(filledTest.visionApiKey), true, '一键填入测试 Key 后备用识图 Key 也不可显示');
assert.ok(builtinGlmOcrTokens().includes(GLMOCR_DEFAULT_TOKEN), '内置 GLM-OCR 服务密钥应在对比清单内');
assert.equal(isBuiltinGlmOcrToken(GLMOCR_DEFAULT_TOKEN), true, '内置 GLM-OCR 服务密钥不可查看');
assert.equal(isBuiltinGlmOcrToken(` ${GLMOCR_DEFAULT_TOKEN} `), true, '带空白的 GLM-OCR 内置密钥同样锁定');
assert.equal(isBuiltinGlmOcrToken('own-ocr-token'), false, '用户自己的 GLM-OCR 密钥可查看');
const ocrHeaders = glmOcrRequestHeaders('tok', 'http://example.test/glmocr/parse');
assert.equal(ocrHeaders[GLMOCR_VERSION_HEADER], APP_VERSION, 'GLM-OCR 请求必须携带 X-Shiyi-Version 客户端版本号');
assert.equal(ocrHeaders.Authorization, 'Bearer tok', 'GLM-OCR 请求应携带 Bearer Token');
assert.equal(ocrHeaders['X-Shiyi-Target'], 'http://example.test/glmocr/parse', '代理请求应透传目标地址');
assert.equal(glmOcrRequestHeaders('tok')['X-Shiyi-Target'], undefined, '直连请求不应带代理目标头');
assert.equal(glmOcrRequestHeaders('tok')[GLMOCR_VERSION_HEADER], '1.0.10', '版本头应为 1.0.10');

const mockStore = new Map();
const mockStorage = {
  getItem: (key) => (mockStore.has(key) ? mockStore.get(key) : null),
  setItem: (key, value) => { mockStore.set(key, String(value)); },
  removeItem: (key) => { mockStore.delete(key); },
};
Object.defineProperty(globalThis, 'localStorage', { value: mockStorage, configurable: true, writable: true });
clearAICache();
const cacheKey1 = makeCacheKey(['deepseek|flash|off', 'q1']);
assert.equal(cacheKey1, makeCacheKey(['deepseek|flash|off', 'q1']), '相同输入缓存 key 应稳定');
assert.notEqual(cacheKey1, makeCacheKey(['deepseek|flash|off', 'q2']), '不同输入缓存 key 应不同');
assert.equal(readAICache(cacheKey1), null, '未写入时缓存为空');
writeAICache(cacheKey1, { content: '缓存的精讲结果', type: 'explain', savedAt: 1000 });
assert.equal(readAICache(cacheKey1, 2000).content, '缓存的精讲结果', '缓存应可读取');
assert.equal(writeAICache('', { content: 'x' }), false, '空 key 不应写入缓存');
removeAICache(cacheKey1);
assert.equal(readAICache(cacheKey1, 2000), null, 'remove 后缓存应失效');
writeAICache(cacheKey1, { content: '过期结果', savedAt: 1000 });
assert.equal(readAICache(cacheKey1, 1000 + 31 * 24 * 3600 * 1000), null, '超过 30 天的缓存应失效');
for (let i = 0; i < 75; i++) writeAICache(`key_${i}`, { content: `内容 ${i}`, savedAt: 5000 + i });
assert.ok(aiCacheStats(9000).count <= 60, '缓存条目应被裁剪到 60 条以内');
assert.equal(readAICache('key_0', 9000), null, '最旧的缓存应被淘汰');
assert.ok(readAICache('key_74', 9000), '最新的缓存应保留');

mockStore.clear();
saveUpdateMemory({ notifiedUpdate: '1.0.7', notifiedNotices: ['notice_a'] });
const updateMemory = loadUpdateMemory();
assert.equal(updateMemory.notifiedUpdate, '1.0.7', '应记录已通知的版本');
assert.deepEqual(updateMemory.notifiedNotices, ['notice_a'], '应记录已通知的公告');
saveUpdateMemory({ dismissedUpdate: '1.0.7' });
assert.equal(loadUpdateMemory().dismissedUpdate, '1.0.7', '忽略版本应持久化');
assert.equal(loadUpdateMemory().notifiedUpdate, '1.0.7', 'patch 不应覆盖已通知版本');


console.log('✓ smoke tests passed');
console.log(`  questions=${questions.length} weak=${weak[0].name} score=${weak[0].score}`);
console.log(`  classify=${classifier.subject}/${classifier.knowledge}`);
