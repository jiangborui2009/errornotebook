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
  isGlmOcrReady,
  isVisionReady,
  maxTokensFor,
  migrateThinkingLevel,
  normalizeThinkingLevel,
} from '../src/lib/ai.js';
import { keyFingerprint, isRetiredBuiltinAiKey, sanitizeRetiredAiKeys } from '../src/lib/retiredKeys.js';
import { API_KEY_GUIDES, apiKeyGuideFor } from '../src/lib/apiKeyGuide.js';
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
  resolveChannelFeed,
  defaultChannelFor,
  normalizeChannel,
  getUpdateChannel,
  setUpdateChannel,
  UPDATE_CHANNELS,
  saveUpdateMemory,
} from '../src/lib/updates.js';
import {
  DEVICE_HEADER,
  INSTALL_ID_KEY,
  PLATFORM_HEADER,
  TELEMETRY_KEY,
  appendTelemetryParams,
  detectClientPlatform,
  getInstallId,
  isTelemetryEnabled,
  setTelemetryEnabled,
  telemetryHeaders,
} from '../src/lib/deviceId.js';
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
import {
  RECENT_WEIGHTS,
  WEIGHT_RECENT,
  WEIGHT_WRONG,
  addPaper,
  buildScriptHtml,
  buildSelectionDiff,
  computeRows,
  createEmptyDraft,
  createEmptyTeach,
  displayRows,
  mergeDemoTeach,
  moveInOrder,
  normalizeNumber,
  normalizeStudentKey,
  normalizeTeach,
  numberDistribution,
  parseRoster,
  removePaper,
  scriptSections,
  selectedRows,
  stripDemoTeach,
  updateItem,
  upsertItem,
  validateItemInput,
} from '../src/lib/teach.js';
import { canGenerateDraft, parseDraftResponse } from '../src/lib/teachAI.js';
import { DEMO_CLASS_NAME, demoTeachSnapshot } from '../src/data/teachDemo.js';
import { buildEssayHtml, countEssayChars, essayTitle } from '../src/lib/essay.js';
import {
  CRITERIA_IDS,
  ahpWeights,
  buildDefaultAhpMatrix,
  combineWeights,
  entropyWeights,
  normalizeAhpMatrix,
  validateAhpMatrix,
} from '../src/lib/modeling/weights.js';
import {
  betaPosterior,
  brierScore,
  brierSkillScore,
  calibrationBuckets,
  expectedCalibrationError,
  logLoss,
  quantile,
  spearmanCorrelation,
  wilsonInterval,
  wilsonPercent,
} from '../src/lib/modeling/metrics.js';
import { buildKnowledgeIndicators } from '../src/lib/modeling/indicators.js';
import { priorityMatrix, topsis } from '../src/lib/modeling/topsis.js';
import { buildDiagnosisSnapshot } from '../src/lib/modeling/diagnosis.js';
import {
  collectTrainingRows,
  fitLogistic,
  predictReviewProbability,
  sigmoid,
} from '../src/lib/modeling/predict.js';
import { mulberry32, sampleBeta } from '../src/lib/modeling/rng.js';
import {
  buildSevenDayPlan,
  buildSimulatorPoints,
  marginalValues,
  simulateExam,
  thetaPosterior,
} from '../src/lib/modeling/montecarlo.js';
import {
  buildCalibrationReport,
  collectReviewLog,
  evaluateSimulatorBacktest,
} from '../src/lib/modeling/backtest.js';
import {
  analyzePairedExperiment,
  cohensKappa,
  exactMcNemarP,
  minimumDetectableEffect,
  normalizeN1,
  pairAllocation,
  pairedBootstrapCI,
  randomizationTable,
  validatePairInput,
} from '../src/lib/modeling/n1.js';
import { buildModelCard, modelCardToMarkdown } from '../src/lib/modeling/modelCard.js';
import {
  splitBlockPreview,
  splitMultiQuestion,
  matchQuestionMarker,
  normalizeLayoutBlocks,
  pickQuestionChain,
} from '../src/lib/splitter.js';
import { buildCalibrationCsv, buildModelingExport, exportStamp } from '../src/lib/modeling/exportData.js';
import {
  DEFAULT_MODELING,
  N1_SEED,
  normalizeModelingSettings,
} from '../src/lib/modeling/config.js';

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

assert.equal(db.settings.ai.apiKey, '', '新用户默认不内置任何 API Key');
assert.equal(db.settings.ai.visionApiKey, '', '新用户默认不内置任何识图 Key');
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
assert.equal(compareVersions('1.11', '1.0.10'), 1, '两段版本号 1.11 应大于 1.0.10');
assert.equal(compareVersions('1.11', '1.11.0'), 0, '1.11 与 1.11.0 等价');
assert.equal(compareVersions('1.12', '1.11'), 1, '1.12 应大于 1.11');
assert.equal(compareVersions('1.13', '1.12'), 1, '1.13 应大于 1.12');
assert.equal(compareVersions('1.13-beta', '1.12'), 1, '测试版 1.13-beta 应大于 1.12');
assert.equal(compareVersions('1.12', '1.13-beta'), -1, '1.12 不应大于测试版 1.13-beta');
assert.equal(compareVersions('v1.0.5', '1.0.5'), 0);
assert.equal(isNewerVersion('1.0.6', '1.0.5'), true);
assert.equal(isNewerVersion('1.0.5', '1.0.5'), false);

const PKG_VERSION = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;
const feedRaw = JSON.parse(fs.readFileSync(new URL('../updates.json', import.meta.url), 'utf8'));
const feed = parseUpdateFeed(feedRaw);
assert.equal(APP_VERSION, PKG_VERSION, 'APP_VERSION 应与 package.json 版本一致');
if (String(APP_VERSION).includes('-') || /beta/i.test(String(APP_VERSION))) {
  assert.ok(isNewerVersion(APP_VERSION, feed.latest), '测试版应比线上正式版新，但不写入 updates.json');
  assert.equal(isNewerVersion(feed.latest, APP_VERSION), false, '线上正式版不应被测试版判定为有更新');
} else {
  assert.equal(feed.latest, APP_VERSION, '正式版 updates.json 的 latest 应与 APP_VERSION 一致');
}
assert.equal(feed.latest, '1.13.1', 'updates.json 顶层 latest 应为 LTS 维护版 1.13.1');
assert.equal(isNewerVersion(feed.latest, '1.13'), true, '1.13 LTS 应能通过应用内更新升级到 1.13.1');
assert.equal(isNewerVersion(feed.latest, '1.13.1'), false, '1.13.1 不应被重复提示更新');
assert.ok(feed.notes.length >= 3, '更新说明应至少 3 条');
assert.ok(feed.downloads.macos && feed.downloads.macosZip && feed.downloads.windows && feed.downloads.android, '应包含三端下载地址');
assert.deepEqual(UPDATE_FEED_URLS, ['http://221.204.237.61/updates.json'], '更新源应只使用自建服务器');
assert.equal(UPDATE_CHECK_INTERVAL, 30 * 60 * 1000, '前台每 30 分钟检查一次更新');
assert.equal(UPDATE_FOCUS_GAP, 5 * 60 * 1000, '切回前台超过 5 分钟重新检查');
assert.equal(RELEASES_PAGE, 'http://221.204.237.61/releases/latest/');
for (const key of ['macos', 'macosZip', 'windows', 'android']) {
  assert.ok(feed.downloads[key].startsWith('http://221.204.237.61/releases/latest/'), `${key} 下载地址应指向自建服务器`);
  assert.ok(feed.downloads[key].includes('1.13'), `${key} 下载地址应包含版本号`);
}
// ===== 1.14beta：更新渠道 LTS（1.13 长期保留）+ Beta 测试版 =====
assert.deepEqual(UPDATE_CHANNELS, ['lts', 'beta']);
assert.equal(feed.channels.lts && feed.channels.lts.version, '1.13.1', 'LTS 渠道应为 1.13.1');
assert.equal(feed.channels.beta.version, '1.14beta', 'Beta 渠道应为 1.14beta');
for (const key of ['macos', 'macosZip', 'windows', 'android']) {
  assert.ok(
    feed.channels.beta.downloads[key].startsWith('http://221.204.237.61/releases/beta/1.14beta/'),
    `Beta 渠道 ${key} 应指向 beta 目录`,
  );
  assert.ok(feed.channels.beta.downloads[key].includes('1.14beta'), `Beta 渠道 ${key} 应包含 1.14beta`);
}
assert.ok(feed.channels.beta.notes.length >= 3, 'Beta 渠道应包含更新说明');
const ltsFeed = resolveChannelFeed(feed, 'lts');
assert.equal(ltsFeed.latest, '1.13.1', 'LTS 渠道应解析到 1.13.1');
const betaFeed = resolveChannelFeed(feed, 'beta');
assert.equal(betaFeed.latest, '1.14beta', 'Beta 渠道应解析到 1.14beta');
assert.equal(betaFeed.channel, 'beta');
assert.equal(isNewerVersion(betaFeed.latest, '1.13'), true, '1.13 用户选择 Beta 后可升级 1.14beta');
assert.equal(isNewerVersion(ltsFeed.latest, '1.14beta'), false, 'Beta 用户切回 LTS 不应被提示升级');
assert.equal(isNewerVersion(betaFeed.latest, '1.13.1'), true, '1.13.1 LTS 用户切到 Beta 后可升级 1.14beta');
assert.equal(isNewerVersion('1.14beta', ltsFeed.latest), true, 'Beta 版本高于 LTS，可用于提示可回退');
assert.equal(defaultChannelFor('1.13'), 'lts', '正式版默认 LTS 渠道');
assert.equal(defaultChannelFor('1.14beta'), 'beta', '测试版默认 Beta 渠道');
assert.equal(defaultChannelFor('1.15beta'), 'beta');
assert.equal(normalizeChannel('lts'), 'lts');
assert.equal(normalizeChannel('beta'), 'beta');
assert.equal(normalizeChannel('other'), '', '非法渠道应被忽略');
// 尝鲜公告只应发给 1.13 LTS 用户
const noticeDay = Date.parse('2027-01-01T12:00:00+08:00');
assert.ok(
  filterActiveNotices(feed.notices, { version: '1.13', now: noticeDay }).some((n) => n.id === 'v1.14beta-optin-2027-01-01'),
  '1.13 应看到 beta 尝鲜公告',
);
assert.ok(
  !filterActiveNotices(feed.notices, { version: '1.14beta', now: noticeDay }).some((n) => n.id === 'v1.14beta-optin-2027-01-01'),
  '1.14beta 不应看到仅针对 1.13 的公告',
);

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

const notices12 = filterActiveNotices(feed.notices, { seen: [], version: '1.12', now: Date.parse('2026-12-25T00:00:00Z') });
assert.equal(notices12.length, 2, '1.12 用户应看到 1.12 公告与关停公共 API 通道公告');
assert.deepEqual(notices12.map((n) => n.id), ['v1.12-upgrade', 'public-api-channel-suspended-2026-12-27'], '1.12 用户不应看到 1.13 更新公告');
const publicApiNotice = notices12.find((n) => n.id === 'public-api-channel-suspended-2026-12-27');
assert.ok(publicApiNotice, '应包含关闭内置公共 API 体验通道的公告');
assert.equal(publicApiNotice.body.split('\n').length, 6, '关停公告应保留 6 行分段');
assert.ok(publicApiNotice.body.startsWith('各位同学：') && publicApiNotice.body.endsWith('感谢大家的试用与反馈，我们继续打磨'), '关停公告文案应完整');
const notices13 = filterActiveNotices(feed.notices, { seen: [], version: '1.13', now: Date.parse('2026-12-27T00:00:00Z') });
assert.deepEqual(notices13.map((n) => n.id), ['public-api-channel-suspended-2026-12-27', 'v1.13-upgrade', 'v1.14beta-optin-2027-01-01'], '1.13 用户应看到关停公告、1.13 更新公告与 1.14 测试版尝鲜公告，不再看到 1.12 旧公告');
const notice113 = notices13.find((n) => n.id === 'v1.13-upgrade');
assert.ok(notice113 && notice113.body.includes('API Key') && notice113.body.includes('组卷打印'), '1.13 公告应说明改用个人 Key 与选题优化');
assert.equal(filterActiveNotices(feed.notices, { seen: ['v1.12-upgrade'], version: '1.12', now: Date.parse('2026-12-25T00:00:00Z') }).length, 1, '看过 1.12 公告后仍应看到关停公告');
assert.equal(filterActiveNotices(feed.notices, { seen: ['v1.12-upgrade', 'public-api-channel-suspended-2026-12-27'], version: '1.12', now: Date.parse('2026-12-25T00:00:00Z') }).length, 0, '读过的公告不应重复推送');
const expiredNotices = filterActiveNotices(feed.notices, { seen: [], version: '1.13', now: Date.parse('2027-07-01T00:00:00Z') });
assert.equal(expiredNotices.length, 2, '过期公告不应推送；关停公告与 beta 尝鲜公告仍在有效期');
assert.deepEqual(expiredNotices.map((n) => n.id), ['public-api-channel-suspended-2026-12-27', 'v1.14beta-optin-2027-01-01']);
const legacyNotices = filterActiveNotices(feed.notices, { seen: [], version: '1.11', now: Date.parse('2026-12-25T00:00:00Z') });
assert.equal(legacyNotices.length, 1, '低于 minVersion 的版本只应看到无版本门槛的关停公告');
assert.equal(legacyNotices[0].id, 'public-api-channel-suspended-2026-12-27');
const lowNotices = filterActiveNotices(feed.notices, { seen: [], version: '1.0.10', now: Date.parse('2026-12-25T00:00:00Z') });
assert.equal(lowNotices.length, 1, '旧版本也应看到关停公告');
assert.equal(lowNotices[0].id, 'public-api-channel-suspended-2026-12-27');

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
assert.ok(feed.notes[0].includes('更新渠道'), '1.13.1 更新说明首条应说明更新渠道');
assert.ok(feed.notes.some((note) => note.includes('LTS')), '更新说明应说明 LTS 长期支持');
assert.ok(feed.notes.some((note) => note.includes('1.14beta')), '更新说明应说明可切 Beta 升级到 1.14beta');
assert.ok(feed.notes.some((note) => note.includes('识图')), '更新说明应说明识图版本门槛');

// ===== 1.13：内置体验 Key 已删除；旧设置里的内置 Key 用指纹迁移清理；自己的 Key 保留 =====
assert.equal(APP_VERSION, '1.14beta', 'APP_VERSION 应为 1.14beta');
assert.equal(APP_VERSION, PKG_VERSION, 'APP_VERSION 应与 package.json 一致');
assert.equal(keyFingerprint('abc'), keyFingerprint(' abc '), 'Key 指纹应忽略首尾空白');
assert.equal(keyFingerprint(''), '', '空值指纹应为空');
assert.ok(keyFingerprint('sk-user-own-key').length === 16, 'Key 指纹应为 16 位十六进制');
assert.equal(isRetiredBuiltinAiKey('sk-user-own-key'), false, '用户自己的 Key 不会被当作旧内置 Key');
assert.equal(isRetiredBuiltinAiKey(''), false, '空 Key 不会被当作旧内置 Key');
const SYNTHETIC_RETIRED = new Set([keyFingerprint('old-builtin-test-key')]);
assert.equal(isRetiredBuiltinAiKey('old-builtin-test-key', SYNTHETIC_RETIRED), true, '指纹命中应识别为旧内置 Key');
assert.equal(isRetiredBuiltinAiKey('old-builtin-test-key-2', SYNTHETIC_RETIRED), false, '指纹不同不应误判');
assert.deepEqual(
  sanitizeRetiredAiKeys({ apiKey: 'old-builtin-test-key', visionApiKey: 'own-vision-key' }, SYNTHETIC_RETIRED),
  { apiKey: '', visionApiKey: 'own-vision-key' },
  '迁移应清空旧内置主模型 Key 并保留用户自己的识图 Key',
);
assert.deepEqual(
  sanitizeRetiredAiKeys({ apiKey: 'own-main-key', visionApiKey: 'old-builtin-test-key' }, SYNTHETIC_RETIRED),
  { apiKey: 'own-main-key', visionApiKey: '' },
  '迁移应清空旧内置识图 Key 并保留用户自己的主模型 Key',
);
const OWN_KEY_IMPORT = validateImport(JSON.stringify({
  schemaVersion: 2,
  questions: [],
  settings: { ai: { enabled: true, apiKey: 'sk-user-own-key', visionApiKey: 'own-vision-key' } },
}));
assert.equal(OWN_KEY_IMPORT.settings.ai.apiKey, 'sk-user-own-key', '导入备份应保留用户自己的 API Key');
assert.equal(OWN_KEY_IMPORT.settings.ai.visionApiKey, 'own-vision-key', '导入备份应保留用户自己的识图 Key');

// 获取 API Key 教学：覆盖所有服务商，步骤完整
assert.deepEqual(Object.keys(API_KEY_GUIDES).sort(), ['custom', 'deepseek', 'moonshot', 'openai', 'qwen', 'zhipu'], '教程应覆盖六个服务商');
for (const [id, guide] of Object.entries(API_KEY_GUIDES)) {
  assert.ok(guide.url.startsWith('https://'), `${id} 教程应提供官方 https 链接`);
  assert.ok(guide.steps.length >= 4, `${id} 教程步骤应不少于 4 步`);
  assert.ok(guide.tips.length >= 2, `${id} 教程应包含安全/计费提示`);
}
assert.equal(apiKeyGuideFor('deepseek').recommended, true, 'DeepSeek 应标记为推荐');
assert.ok(apiKeyGuideFor('deepseek').steps.some((step) => step.includes('API keys')), 'DeepSeek 教程应说明 API keys 页面');
assert.ok(apiKeyGuideFor('deepseek').tips.some((tip) => tip.includes('GitHub')), '教程应提醒不要公开 Key');
assert.equal(apiKeyGuideFor('unknown-provider').id, 'deepseek', '未知服务商应回退到 DeepSeek 教程');
assert.ok(builtinGlmOcrTokens().includes(GLMOCR_DEFAULT_TOKEN), '内置 GLM-OCR 服务密钥应在对比清单内');
assert.equal(isBuiltinGlmOcrToken(GLMOCR_DEFAULT_TOKEN), true, '内置 GLM-OCR 服务密钥不可查看');
assert.equal(isBuiltinGlmOcrToken(` ${GLMOCR_DEFAULT_TOKEN} `), true, '带空白的 GLM-OCR 内置密钥同样锁定');
assert.equal(isBuiltinGlmOcrToken('own-ocr-token'), false, '用户自己的 GLM-OCR 密钥可查看');
const ocrHeaders = glmOcrRequestHeaders('tok', 'http://example.test/glmocr/parse');
assert.equal(ocrHeaders[GLMOCR_VERSION_HEADER], APP_VERSION, 'GLM-OCR 请求必须携带 X-Shiyi-Version 客户端版本号');
assert.equal(ocrHeaders.Authorization, 'Bearer tok', 'GLM-OCR 请求应携带 Bearer Token');
assert.equal(ocrHeaders['X-Shiyi-Target'], 'http://example.test/glmocr/parse', '代理请求应透传目标地址');
assert.equal(glmOcrRequestHeaders('tok')['X-Shiyi-Target'], undefined, '直连请求不应带代理目标头');
assert.equal(glmOcrRequestHeaders('tok')[GLMOCR_VERSION_HEADER], APP_VERSION, '版本头应与当前应用版本一致');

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
// ===== 1.14beta：匿名安装标识、使用统计开关与上报字段 =====
const installIdA = getInstallId();
assert.ok(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(installIdA), '匿名安装标识应为随机 UUID v4');
assert.equal(getInstallId(), installIdA, '安装标识应持久化且稳定');
assert.equal(mockStore.get(INSTALL_ID_KEY), installIdA, '安装标识应写入 localStorage');
assert.equal(isTelemetryEnabled(), true, '默认开启匿名使用统计');
const th = telemetryHeaders();
assert.equal(th[DEVICE_HEADER], installIdA, '请求头应带匿名安装标识');
assert.ok(['android', 'macos', 'windows', 'web'].includes(th[PLATFORM_HEADER]), '请求头应带平台');
assert.ok(['android', 'macos', 'windows', 'web'].includes(detectClientPlatform()), '平台识别结果应合法');
const ocrWithTelemetry = glmOcrRequestHeaders('tok');
assert.equal(ocrWithTelemetry[DEVICE_HEADER], installIdA, 'OCR 请求应带匿名安装标识');
assert.equal(ocrWithTelemetry[PLATFORM_HEADER], detectClientPlatform(), 'OCR 请求应带平台');
const updUrl = appendTelemetryParams('http://221.204.237.61/updates.json', APP_VERSION);
assert.ok(updUrl.includes(`v=${APP_VERSION}`), '更新检查应带版本参数');
assert.ok(updUrl.includes('p='), '更新检查应带平台参数');
assert.ok(updUrl.includes(`d=${installIdA}`), '更新检查应带匿名安装标识');
setTelemetryEnabled(false);
assert.equal(isTelemetryEnabled(), false, '关闭后应记住开关状态');
assert.equal(mockStore.get(TELEMETRY_KEY), 'off');
assert.deepEqual(telemetryHeaders(), {}, '关闭后 OCR 不再发匿名标识头');
assert.equal(glmOcrRequestHeaders('tok')[DEVICE_HEADER], undefined, '关闭后 OCR 请求头不含安装标识');
assert.ok(!appendTelemetryParams('http://221.204.237.61/updates.json', APP_VERSION).includes('d='), '关闭后更新检查不带安装标识');
setTelemetryEnabled(true);
assert.equal(isTelemetryEnabled(), true, '可重新开启');
mockStore.clear();
setUpdateChannel('lts');
assert.equal(getUpdateChannel(), 'lts', 'LTS 渠道选择应持久化');
setUpdateChannel('beta');
assert.equal(getUpdateChannel(), 'beta', 'Beta 渠道选择应持久化');
setUpdateChannel('bogus');
assert.equal(getUpdateChannel(), 'beta', '非法渠道不应破坏已保存渠道');
mockStore.clear();
saveUpdateMemory({ notifiedUpdate: '1.0.7', notifiedNotices: ['notice_a'] });
const updateMemory = loadUpdateMemory();
assert.equal(updateMemory.notifiedUpdate, '1.0.7', '应记录已通知的版本');
assert.deepEqual(updateMemory.notifiedNotices, ['notice_a'], '应记录已通知的公告');
saveUpdateMemory({ dismissedUpdate: '1.0.7' });
assert.equal(loadUpdateMemory().dismissedUpdate, '1.0.7', '忽略版本应持久化');
assert.equal(loadUpdateMemory().notifiedUpdate, '1.0.7', 'patch 不应覆盖已通知版本');



// ===== 1.11 数学建模框架：指标、赋权、TOPSIS、预测、蒙特卡洛、回测、N1、模型卡 =====
const WILSON = wilsonInterval(7, 10);
assert.ok(Math.abs(WILSON.rate - 0.7) < 1e-12, 'Wilson 比例应为 0.7');
assert.ok(WILSON.low > 0.39 && WILSON.low < 0.41 && WILSON.high > 0.88 && WILSON.high < 0.90, 'Wilson 95% 区间应约 0.397–0.892');
assert.equal(wilsonInterval(0, 0), null, 'n=0 时 Wilson 区间应为 null');
assert.deepEqual(
  [wilsonPercent(3, 5).rate, wilsonPercent(3, 5).low, wilsonPercent(3, 5).high],
  [60, 23, 88],
  '3/5 的 Wilson 展示应为 60%（23%–88%）',
);
assert.equal(betaPosterior(0, 0).mean, 0.5, 'Beta(1,1) 先验均值应为 0.5');
assert.ok(Math.abs(betaPosterior(2, 1).mean - 0.6) < 1e-12, 'Beta(3,2) 后验均值应为 0.6');

const BRIER_PAIRS = [{ p: 0.8, y: 1 }, { p: 0.3, y: 0 }];
assert.ok(Math.abs(brierScore(BRIER_PAIRS) - 0.065) < 1e-12, 'Brier 分数应正确');
assert.ok(logLoss([{ p: 0, y: 1 }]) > 4, '对数损失应把 p 截断到 [0.01, 0.99]');
const BUCKETS = calibrationBuckets([{ p: 0.85, y: 1 }, { p: 0.15, y: 0 }, { p: 0.95, y: 1 }]);
assert.equal(BUCKETS.length, 5, '校准应分为 5 个等宽桶');
assert.equal(BUCKETS[4].n, 2, '0.85 与 0.95 应落入 80–100% 桶');
assert.equal(BUCKETS[0].n, 1, '0.15 应落入 0–20% 桶');
assert.ok(Math.abs(BUCKETS[4].gap - 0.1) < 1e-12, '80–100% 桶平均预测 0.9、实际 1.0，偏差应为 0.1');
assert.equal(expectedCalibrationError([]), null, '空样本 ECE 应为 null');
assert.ok(Math.abs(brierSkillScore(0.18, 0.2) - 0.1) < 1e-12, 'BSS = 1 − BS/BS_ref');
assert.equal(quantile([1, 2, 3, 4], 0.5), 2.5, '分位数应线性插值');
assert.equal(spearmanCorrelation([1, 2, 3, 4], [10, 20, 30, 40]), 1, '单调同序 Spearman 应为 1');
assert.equal(spearmanCorrelation([1, 2, 3, 4], [40, 30, 20, 10]), -1, '单调反序 Spearman 应为 −1');

const AHP_DEFAULT = buildDefaultAhpMatrix();
const AHP = ahpWeights(AHP_DEFAULT);
assert.equal(validateAhpMatrix(AHP_DEFAULT).ok, true, '默认判断矩阵应通过互反校验');
assert.ok(Math.abs(AHP.byId.retention - 0.3) < 1e-3, '默认 AHP 保持率权重应约 0.30');
assert.ok(Math.abs(AHP.byId.exposure - 0.22) < 1e-3, '默认 AHP 暴露度权重应约 0.22');
assert.ok(AHP.CR < 0.01 && AHP.consistent, '默认矩阵 CR 应接近 0');
assert.equal(CRITERIA_IDS.length, 6, '应为六项指标');
const BAD_MATRIX = CRITERIA_IDS.map((_, i) => CRITERIA_IDS.map((__, j) => (i === j ? 1 : i < j ? 9 : 1 / 9)));
const AHP_BAD = ahpWeights(BAD_MATRIX);
assert.ok(AHP_BAD.CR > 0.1 && !AHP_BAD.consistent, '极端不一致矩阵 CR 应 ≥ 0.10');
assert.throws(() => ahpWeights(CRITERIA_IDS.map(() => [1, 0, 0, 0, 0, 0])), '非正矩阵应报错');
assert.equal(validateAhpMatrix(normalizeAhpMatrix(BAD_MATRIX)).ok, true, '归一化后的矩阵应互反');
const ENTROPY_SMALL = entropyWeights([[0.1, 0.2], [0.3, 0.4]], { minAlternatives: 8 });
assert.equal(ENTROPY_SMALL.enabled, false, '少于 8 个有证据知识点时熵权不应启用');
const ENTROPY_MATRIX = Array.from({ length: 8 }, (_, i) => [i / 7, 0.5, (7 - i) / 7]);
const ENTROPY = entropyWeights(ENTROPY_MATRIX, { criteriaIds: ['a', 'b', 'c'], minAlternatives: 8 });
assert.equal(ENTROPY.enabled, true, '8 个知识点时熵权应启用');
assert.ok(Math.abs(ENTROPY.weights.reduce((s, v) => s + v, 0) - 1) < 1e-9, '熵权之和应为 1');
assert.equal(ENTROPY.weights[1], 0, '零方差列应被剔除且权重记 0');
assert.ok(ENTROPY.excluded.some((item) => item.id === 'b'), '零方差列应记录在 excluded');
assert.equal(entropyWeights(Array.from({ length: 8 }, () => [0, 0]), { criteriaIds: ['a', 'b'], minAlternatives: 8 }).enabled, false, '全零矩阵熵权不可用');
const COMBINED = combineWeights(AHP.weights, ENTROPY, 0.5);
assert.ok(Math.abs(COMBINED.weights.reduce((s, v) => s + v, 0) - 1) < 1e-9, '组合权重之和应为 1');
assert.equal(combineWeights(AHP.weights, ENTROPY_SMALL, 0.5).usedEntropy, false, '熵权未启用时应退化为 AHP');

const TOPSIS_SIMPLE = topsis([[1, 1], [0, 0]], [0.5, 0.5]);
assert.ok(TOPSIS_SIMPLE[0].c > 0.99 && TOPSIS_SIMPLE[1].c < 0.01, 'TOPSIS 理想解应得 C≈1、最劣解 C≈0');
const PRIORITY = priorityMatrix([
  { indicators: { exposure: 1, difficulty: 2, retention: 0.8, stability: 0.9, severity: 0.2, urgency: 0.5 } },
  { indicators: { exposure: 3, difficulty: 4, retention: 0.2, stability: 0.3, severity: 0.2, urgency: 0.5 } },
]);
assert.equal(PRIORITY[0][0], 0, '暴露度低者优先级应为 0');
assert.equal(PRIORITY[1][0], 1, '暴露度高者优先级应为 1');
assert.equal(PRIORITY[0][2], 0, '保持率高者优先级应反向为 0');
assert.equal(PRIORITY[1][2], 1, '保持率低者优先级应反向为 1');
assert.equal(PRIORITY[0][4], 0, '零方差列应记为 0');

const INDICATOR_ROWS = buildKnowledgeIndicators(questions, { now: new Date() });
assert.equal(INDICATOR_ROWS.length, 24, '示例数据应有 24 个知识点行');
const FN_ROW = INDICATOR_ROWS.find((row) => row.key === 'math|math-function');
assert.equal(FN_ROW.evidence.ok, true, '数学·函数与导数有 2 次复盘，应达到证据门槛');
assert.ok(Math.abs(FN_ROW.indicators.retention - 0.5) < 1e-12, '保持率应为 (1+1)/(2+2)=0.5');
assert.ok(Math.abs(FN_ROW.indicators.stability - 0.8333) < 1e-3, '稳定性应按最近 3 次加权');
assert.ok(FN_ROW.interval && FN_ROW.interval.low <= FN_ROW.interval.high, '应有 Wilson 区间');
const SEQ_ROW = INDICATOR_ROWS.find((row) => row.key === 'math|math-sequence');
assert.equal(SEQ_ROW.evidence.ok, false, '1 题 0 复盘应判为证据不足');
assert.equal(SEQ_ROW.indicators.urgency, 1, '从未复盘紧迫度应记 1');

const DEMO_SNAPSHOT = buildDiagnosisSnapshot({ questions, subject: 'all', modeling: DEFAULT_MODELING, now: new Date() });
assert.equal(DEMO_SNAPSHOT.nCandidates, 2, '示例数据应有 2 个有证据知识点');
assert.equal(DEMO_SNAPSHOT.insufficient.length, 22, '其余 22 个应列为证据不足');
assert.equal(DEMO_SNAPSHOT.entropy.enabled, false, '2 个知识点时熵权应关闭');
assert.equal(DEMO_SNAPSHOT.candidates[0].rank, 1, '排名应从 1 开始');
assert.ok(DEMO_SNAPSHOT.candidates[0].c >= DEMO_SNAPSHOT.candidates[1].c, '应按 C 降序');
assert.equal(DEMO_SNAPSHOT.comparison.topN, 2, '新旧对照 topN 应为 min(5,2)');
assert.ok(DEMO_SNAPSHOT.comparison.spearman >= -1 && DEMO_SNAPSHOT.comparison.spearman <= 1, 'Spearman 应在 [−1,1]');

const SYN_ROWS = [];
const SYN_NOW = new Date(2026, 11, 23, 12, 0, 0);
const SYN_MISTAKES = ['粗心', '计算失误', '审题错误', '概念不清', '方法不会', '知识盲区'];
['math-set', 'math-function', 'math-trig', 'math-sequence', 'math-solid', 'math-analytic', 'math-probability', 'math-vector', 'math-inequality'].forEach((knowledge, i) => {
  for (let j = 0; j < 3; j += 1) {
    const outcome = ['good', 'fuzzy', 'bad'][(i + j) % 3];
    const at = new Date(SYN_NOW.getTime() - (i * 2 + j + 1) * 86400000).toISOString();
    SYN_ROWS.push({
      id: `syn_${i}_${j}`,
      subject: 'math',
      knowledge,
      difficulty: 2 + ((i + j) % 4),
      stars: 1 + ((i + j) % 5),
      mistakeType: SYN_MISTAKES[i % 6],
      createdAt: new Date(SYN_NOW.getTime() - (i * 10 + j * 25) * 86400000).toISOString(),
      lastReviewedAt: at,
      mastery: outcome === 'good' ? 'mastered' : 'shaky',
      reviewCount: 1,
      reviewRecords: [{ id: `sr_${i}_${j}`, at, result: outcome }],
    });
  }
});
const SYN_SNAPSHOT = buildDiagnosisSnapshot({ questions: SYN_ROWS, subject: 'math', modeling: DEFAULT_MODELING, now: SYN_NOW });
assert.equal(SYN_SNAPSHOT.nCandidates, 9, '构造数据应有 9 个有证据知识点');
assert.equal(SYN_SNAPSHOT.entropy.enabled, true, '9 个有证据知识点应启用熵权');
assert.equal(SYN_SNAPSHOT.alphaSnapshots.length, 5, 'α 网格应为 0.3–0.7 共 5 个点');
assert.ok(Math.abs(SYN_SNAPSHOT.combined.weights.reduce((s, v) => s + v, 0) - 1) < 1e-9, '组合权重应为 1');
assert.ok(SYN_SNAPSHOT.candidates.every((row) => row.c >= 0 && row.c <= 1), 'C 应在 [0,1]');
assert.ok(SYN_SNAPSHOT.candidates.every((row) => row.stability.minRank >= 1 && row.stability.maxRank <= 9), 'α 敏感性名次应有效');
const SYN_ALPHA_LOW = buildDiagnosisSnapshot({ questions: SYN_ROWS, subject: 'math', now: SYN_NOW, modeling: { ...DEFAULT_MODELING, alpha: 0.3 } });
const SYN_ALPHA_HIGH = buildDiagnosisSnapshot({ questions: SYN_ROWS, subject: 'math', now: SYN_NOW, modeling: { ...DEFAULT_MODELING, alpha: 0.7 } });
assert.equal(SYN_ALPHA_LOW.combined.alpha, 0.3, 'α=0.3 应生效');
assert.equal(SYN_ALPHA_HIGH.combined.alpha, 0.7, 'α=0.7 应生效');

const PRED_BETA = predictReviewProbability(questions[0], questions, new Date());
assert.equal(PRED_BETA.basis, 'beta', '样本少于 30 条时应使用 Beta 平滑');
assert.ok(PRED_BETA.p >= 0.02 && PRED_BETA.p <= 0.98, '预测概率应截断到 [0.02, 0.98]');
assert.equal(sigmoid(0), 0.5, 'sigmoid(0) 应为 0.5');
const PRED_NOW = new Date(2026, 11, 20, 12, 0, 0);
const BASE_Q = {
  id: 'q_leak',
  subject: 'math',
  knowledge: 'math-function',
  difficulty: 4,
  stars: 4,
  mistakeType: '方法不会',
  reviewRecords: [
    { id: 'r1', at: new Date(2026, 11, 10, 12, 0, 0).toISOString(), result: 'good' },
    { id: 'r2', at: new Date(2026, 11, 18, 12, 0, 0).toISOString(), result: 'bad' },
  ],
};
const TRUNC_Q = { ...BASE_Q, reviewRecords: BASE_Q.reviewRecords.slice(0, 1) };
const FUTURE_Q = { ...BASE_Q, reviewRecords: [...BASE_Q.reviewRecords, { id: 'r_future', at: new Date(2026, 11, 25, 12, 0, 0).toISOString(), result: 'good' }] };
const P_ACTUAL = predictReviewProbability(BASE_Q, [BASE_Q], PRED_NOW).p;
const P_TRUNC = predictReviewProbability(TRUNC_Q, [TRUNC_Q], PRED_NOW).p;
const P_FUTURE = predictReviewProbability(FUTURE_Q, [FUTURE_Q], PRED_NOW).p;
assert.equal(P_ACTUAL, P_FUTURE, '预测不能使用预测时点之后的结果（无泄漏）');
assert.notEqual(P_ACTUAL, P_TRUNC, '预测应使用预测时点前的历史');
const LOGIT_TRAIN = [];
for (let i = 0; i < 40; i += 1) {
  LOGIT_TRAIN.push({ x: [0.5, 0.5, 0.5, i % 2 ? 1 : -1, 0.5, 0.2], y: i % 2 ? 1 : 0 });
}
const LOGIT = fitLogistic(LOGIT_TRAIN);
assert.ok(LOGIT && LOGIT.coefficients.length === 6, '逻辑回归应输出 6 个特征系数');
const PRED_LOGIT_Q = {
  id: 'q_logit', subject: 'math', knowledge: 'math-function', difficulty: 3, stars: 3, mistakeType: '粗心',
  reviewRecords: Array.from({ length: 40 }, (_, i) => ({
    id: `lr_${i}`,
    at: new Date(2026, 0, 1 + i, 12, 0, 0).toISOString(),
    result: i % 2 ? 'good' : 'fuzzy',
  })),
};
const PRED_LOGIT = predictReviewProbability(PRED_LOGIT_Q, [PRED_LOGIT_Q], new Date(2026, 3, 1, 12, 0, 0));
assert.equal(PRED_LOGIT.basis, 'logistic', '累计 ≥30 条复盘后应改用逻辑回归');
assert.ok(PRED_LOGIT.p > 0 && PRED_LOGIT.p < 1, '逻辑回归预测应在 (0,1)');
assert.ok(collectTrainingRows([PRED_LOGIT_Q], new Date(2026, 3, 1).getTime()).length === 40, '训练行应重建 40 条历史复盘');

const RNG_A = mulberry32(42);
const RNG_B = mulberry32(42);
assert.equal(RNG_A(), RNG_B(), '相同 seed 的 RNG 应可复现');
assert.notEqual(mulberry32(43)(), mulberry32(42)(), '不同 seed 应产生不同随机数');
const BETA_RNG = mulberry32(7);
let betaSum = 0;
for (let i = 0; i < 4000; i += 1) betaSum += sampleBeta(BETA_RNG, 2, 5);
assert.ok(Math.abs(betaSum / 4000 - 2 / 7) < 0.02, 'Beta(2,5) 采样均值应约 2/7');
assert.ok(Math.abs(thetaPosterior(4, 0, { subjectPriorRate: 0.5 }).mean - 0.7) < 1e-12, 'θ 后验均值应为 (1+4+2)/(2+4+4)=0.7');
assert.equal(thetaPosterior(0, 0, { subjectPriorRate: 0.5 }).mean, 0.5, '无数据时应缩到学科均值');

const SIM_POINTS = buildSimulatorPoints(SYN_SNAPSHOT.candidates);
assert.equal(SIM_POINTS.length, 9, '模拟器应纳入 9 个有证据知识点');
const SIM_OPTS = { totalQuestions: 20, fullScore: 150, targetScore: 90, sigma: 3, n: 2000, seed: 20260101 };
const SIM_A = simulateExam(SIM_POINTS, SIM_OPTS);
const SIM_B = simulateExam(SIM_POINTS, SIM_OPTS);
assert.equal(SIM_A.mean, SIM_B.mean, '相同 seed 的模拟结果应完全可复现');
assert.equal(SIM_A.p10, SIM_B.p10, '相同 seed 的分位数应一致');
assert.ok(SIM_A.p10 <= SIM_A.p50 && SIM_A.p50 <= SIM_A.p90, '分位数应单调');
assert.ok(SIM_A.mean >= 0 && SIM_A.mean <= 150, '分数应在 [0,150]');
assert.equal(SIM_A.histogram.reduce((s, bin) => s + bin.count, 0), 2000, '直方图计数之和应等于 N');
assert.ok(SIM_A.probTarget >= 0 && SIM_A.probTarget <= 1, '达标概率应在 [0,1]');
assert.equal(SIM_A.scores, undefined, '默认不返回全部 scores 数组');
const MV = marginalValues(SIM_POINTS, { ...SIM_OPTS, improveDelta: 0.15, marginalN: 600 });
assert.equal(MV.values.length, 9, '每个知识点应有边际价值');
assert.ok(MV.values.every((v, i, arr) => i === 0 || arr[i - 1].perHour >= v.perHour), '边际价值应按每小时期望提分降序');
assert.ok(MV.values.every((v) => v.deltaMean > 0 && v.perHour > 0), 'θ 提升应带来正期望提分');
const PLAN7 = buildSevenDayPlan(MV.values, { days: 7, budgetMinutesPerDay: 60, minutesPerPoint: 30 });
assert.equal(PLAN7.days.length, 7, '7 天计划应有 7 天');
assert.equal(PLAN7.slotsPerDay, 2, '每日 60 分钟、每点 30 分钟应有 2 个时段');
assert.ok(PLAN7.scheduled <= 9, '每个知识点最多排一次');
assert.ok(PLAN7.days[0].items[0].perHour >= PLAN7.days[0].items[1].perHour, '第一天应先排每小时收益最高者');

const NO_PRED_REPORT = buildCalibrationReport(questions, { now: new Date() });
assert.equal(NO_PRED_REPORT.ready, false, '无预测记录时校准报告未就绪');
const CAL_Q = [
  {
    id: 'qc1', subject: 'math', knowledge: 'math-function', knowledgeName: '函数与导数',
    reviewRecords: [
      { id: 'c1', at: '2026-12-01T10:00:00.000Z', result: 'good', predictedP: 0.8, predictedModel: 'test', confidenceP: 0.9 },
      { id: 'c2', at: '2026-12-03T10:00:00.000Z', result: 'bad', predictedP: 0.4, predictedModel: 'test', confidenceP: 0.3 },
      { id: 'c3', at: '2026-12-05T10:00:00.000Z', result: 'good', predictedP: 0.7, predictedModel: 'test' },
      { id: 'c4', at: '2026-12-08T10:00:00.000Z', result: 'fuzzy' },
    ],
  },
];
const CAL_LOG = collectReviewLog(CAL_Q);
assert.equal(CAL_LOG.length, 4, '复盘日志应含 4 条');
assert.equal(CAL_LOG[0].prevResult, null, '首条复盘无上次结果');
assert.equal(CAL_LOG[2].prevResult, 'bad', '上次结果应为前一条 outcome');
const CAL_REPORT = buildCalibrationReport(CAL_Q, { now: new Date('2026-12-20T00:00:00.000Z') });
assert.equal(CAL_REPORT.ready, true, '有预测记录时校准报告应就绪');
assert.equal(CAL_REPORT.n, 3, '只统计带 predictedP 的 3 条复盘');
assert.ok(Math.abs(CAL_REPORT.overall.model.brier - ((0.8 - 1) ** 2 + (0.4 - 0) ** 2 + (0.7 - 1) ** 2) / 3) < 1e-12, '模型 Brier 应可手算复核');
assert.equal(CAL_REPORT.rows[0].baselineGlobal, 0.5, '第一条预测的全局基线应为 (0+1)/(0+2)=0.5');
assert.equal(CAL_REPORT.rows[1].baselineGlobal, (1 + 1) / (1 + 2), '第二条预测的全局基线只用之前结果');
assert.ok(CAL_REPORT.overall.baselines.lastResult.brier >= 0 && CAL_REPORT.overall.baselines.lastResult.brier <= 1, '上次结果基线 Brier 应在 [0,1]');
assert.ok(CAL_REPORT.bss != null, '应计算 Brier 技巧分');
assert.equal(CAL_REPORT.overall.model.buckets.length, 5, '应有 5 个校准桶');
assert.ok(['outperforms', 'partial', 'underperforms'].includes(CAL_REPORT.verdict.status), '结论状态应有效');
assert.equal(CAL_REPORT.human.n, 2, '自评概率应单独统计');
const CAL_CUT = buildCalibrationReport(CAL_Q, { now: new Date('2026-12-04T00:00:00.000Z') });
assert.equal(CAL_CUT.n, 2, '时间截断后只应统计截断前带预测的复盘');

const GATE_EMPTY = evaluateSimulatorBacktest([]);
assert.equal(GATE_EMPTY.status, 'insufficient', '无回测日志应为样本不足');
assert.equal(GATE_EMPTY.passed, false, '样本不足不能通过门槛');
const GOOD_LOGS = [
  { id: 's1', date: '2026-09-01', examName: '月考一', actualScore: 100, p10: 90, p50: 100, p90: 110, targetScore: 105, probTarget: 0.4 },
  { id: 's2', date: '2026-10-01', examName: '月考二', actualScore: 110, p10: 100, p50: 109, p90: 118, targetScore: 105, probTarget: 0.9 },
  { id: 's3', date: '2026-11-01', examName: '月考三', actualScore: 120, p10: 110, p50: 121, p90: 130, targetScore: 105, probTarget: 0.95 },
];
const GATE_OK = evaluateSimulatorBacktest(GOOD_LOGS);
assert.equal(GATE_OK.status, 'calibrated', '跑赢两个基线且覆盖达标应通过门槛');
assert.equal(GATE_OK.enabled, true, '通过门槛后 enabled 应为 true');
assert.equal(GATE_OK.metrics.maeModel, 1, '模型 MAE 应为 1');
assert.equal(GATE_OK.coverage, 1, '80% 区间覆盖率应为 1');
assert.ok(GATE_OK.metrics.maeModel < GATE_OK.metrics.maeLast && GATE_OK.metrics.maeModel < GATE_OK.metrics.maeMean, '模型 MAE 应低于两个基线');
const BAD_LOGS = GOOD_LOGS.map((log, i) => ({
  ...log,
  p50: log.actualScore + (i === 1 ? 40 : i === 2 ? -40 : 0),
  p10: log.actualScore - 5,
  p90: log.actualScore + 5,
}));
const GATE_BAD = evaluateSimulatorBacktest(BAD_LOGS);
assert.equal(GATE_BAD.status, 'uncalibrated', '未跑赢基线应判为未校准情景');
assert.equal(GATE_BAD.passed, false, '未跑赢基线不能通过门槛');

assert.equal(pairAllocation(N1_SEED, 3).z1 + pairAllocation(N1_SEED, 3).z2, 1, '每对分配应为 (1,0) 或 (0,1)');
assert.deepEqual(pairAllocation(N1_SEED, 5), pairAllocation(N1_SEED, 5), '固定种子与序号的分配应可复现');
const ALLOC_TABLE = randomizationTable(N1_SEED, 200);
const Z1_COUNT = ALLOC_TABLE.filter((row) => row.z1 === 1).length;
assert.ok(Z1_COUNT > 70 && Z1_COUNT < 130, '200 对分配应大致平衡');
assert.equal(randomizationTable(N1_SEED, 3).length, 3, '预注册分配表行数应正确');
assert.equal(validatePairInput({ knowledge1: '导数', knowledge2: '导数', difficulty1: 3, difficulty2: 3 }).ok, false, '同一对同子知识点应被拒绝');
assert.equal(validatePairInput({ knowledge1: '导数', knowledge2: '数列', difficulty1: 3, difficulty2: 5 }).ok, false, '难度差 >1 应被拒绝');
assert.equal(validatePairInput({ knowledge1: '导数', knowledge2: '数列', difficulty1: 3, difficulty2: 4 }).ok, true, '不同子知识点且难度差 ≤1 应通过');
assert.equal(exactMcNemarP(0, 0), 1, '无不一致对时 p 应为 1');
assert.equal(exactMcNemarP(2, 0), 0.5, 'b=2,c=0 时精确 p 应为 0.5');
assert.equal(exactMcNemarP(5, 0), 0.0625, 'b=5,c=0 时精确 p 应为 2/32');
const N1_PAIRS = [
  { id: 'a', z1: 1, y1: 1, y2: 0 },
  { id: 'b', z1: 0, y1: 0, y2: 1 },
  { id: 'c', z1: 1, y1: 0, y2: 1 },
  { id: 'd', z1: 1, y1: 1, y2: 1 },
  { id: 'e', z1: 0, y1: 1, y2: null },
];
const N1_RESULT = analyzePairedExperiment(N1_PAIRS, { B: 300 });
assert.equal(N1_RESULT.P, 4, '完整配对 P 应为 4');
assert.equal(N1_RESULT.missing, 1, '缺失配对应为 1');
assert.deepEqual([N1_RESULT.b, N1_RESULT.c, N1_RESULT.both1, N1_RESULT.both0], [2, 1, 1, 0], '四格表计数应正确');
assert.ok(Math.abs(N1_RESULT.rd - 0.25) < 1e-12, 'RD 应为 (2−1)/4=0.25');
assert.equal(N1_RESULT.pExact, 1, 'b=2,c=1 的精确 p 应为 1');
assert.ok(N1_RESULT.ci.low <= N1_RESULT.rd && N1_RESULT.rd <= N1_RESULT.ci.high, 'bootstrap CI 应覆盖点估计');
assert.deepEqual(analyzePairedExperiment(N1_PAIRS, { B: 300 }).ci, N1_RESULT.ci, 'bootstrap 应可复现');
assert.ok(Math.abs(N1_RESULT.oddsRatio - 2) < 1e-12 && N1_RESULT.smoothedOr === false, 'OR = b/c = 2');
assert.equal(analyzePairedExperiment([{ id: 'z', z1: 1, y1: 1, y2: 0 }], { B: 100 }).oddsRatio, 2, 'c=0 时 OR 应按 (b+1)/(c+1) 平滑');
const MDE40 = minimumDetectableEffect({ pA: 0.7, pB: 0.5, pairs: 40 });
assert.ok(Math.abs(MDE40.mdePct - 30.1) < 0.3, 'P=40 的 MDE 应约 30 个百分点');
assert.ok(minimumDetectableEffect({ pairs: 80 }).mdePct < MDE40.mdePct, 'MDE 应随配对增加而下降');
assert.equal(cohensKappa([1, 1, 0, 0], [1, 1, 0, 0]), 1, '完全一致时 κ 应为 1');
assert.equal(cohensKappa([1, 1, 0, 0], [0, 0, 1, 1]), -1, '完全相反时 κ 应为 −1');
assert.equal(normalizeN1(null).seed, N1_SEED, '缺失 N1 数据应回退默认种子');
assert.deepEqual(normalizeN1({ pairs: [{ z1: 1, y1: 1, y2: 0 }] }).pairs[0].q1.difficulty, 3, 'N1 配对字段应有默认值');

const MODEL_CARD = buildModelCard({ questions, settings: db.settings, simulatorLogs: [], n1: null, now: new Date('2026-12-23T00:00:00.000Z') });
assert.equal(MODEL_CARD.modelVersion, 'shiyi-modeling-v1.11', '模型卡版本应正确');
assert.equal(MODEL_CARD.configHash.length, 8, '配置哈希应为 8 位十六进制');
assert.equal(MODEL_CARD.simulator.label, '样本不足', '无回测日志时模拟器应为样本不足');
assert.ok(modelCardToMarkdown(MODEL_CARD).includes('已知局限'), '模型卡 Markdown 应包含已知局限');
const MODEL_CARD_ALPHA = buildModelCard({ questions, settings: { ...db.settings, modeling: { ...db.settings.modeling, alpha: 0.3 } }, now: new Date('2026-12-23T00:00:00.000Z') });
assert.notEqual(MODEL_CARD.configHash, MODEL_CARD_ALPHA.configHash, 'α 不同时配置哈希应不同');

assert.equal(db.schemaVersion, 2, '初始数据 schemaVersion 应为 2');
assert.equal(db.n1.seed, N1_SEED, '初始数据应包含 N1 实验种子');
assert.ok(Array.isArray(db.simulatorLogs), '初始数据应包含 simulatorLogs 数组');
assert.equal(db.settings.modeling.alpha, 0.5, '默认 α 应为 0.5');
const MIGRATED = validateImport(JSON.stringify({ schemaVersion: 1, questions: [], settings: { modeling: { alpha: 0.7, simulator: { n: 5000 } } } }));
assert.equal(MIGRATED.schemaVersion, 2, '导入 schema v1 备份应迁移到 v2');
assert.equal(MIGRATED.settings.modeling.alpha, 0.7, '导入应保留用户 α');
assert.equal(MIGRATED.settings.modeling.simulator.n, 5000, '导入应保留模拟器设置');
assert.equal(MIGRATED.settings.modeling.simulator.fullScore, 150, '导入应补齐缺失默认设置');
assert.equal(MIGRATED.n1.seed, N1_SEED, '旧备份导入应补齐 n1 默认结构');
assert.equal(normalizeModelingSettings({ alpha: 'bad' }).alpha, 0.5, '非法 α 应回退 0.5');
assert.equal(normalizeModelingSettings({ alpha: 2 }).alpha, 1, 'α 应被限制在 [0,1]');


// ===== 1.11 自动分题：题号边界、版面 bbox、分条/不误拆 =====
assert.deepEqual(matchQuestionMarker('1. 已知函数 f(x)=x^2'), { number: 1, rest: '已知函数 f(x)=x^2', style: 'dot' });
assert.equal(matchQuestionMarker('12、设数列 {a_n} 满足').number, 12, '应支持顿号题号且不限制从 1 开始');
assert.equal(matchQuestionMarker('第 7 题 在△ABC中').number, 7, '应支持「第 n 题」格式');
assert.equal(matchQuestionMarker('（1）求 f(x) 的单调区间'), null, '括号小问不能被当成新题');
assert.equal(matchQuestionMarker('(2) 求前 n 项和'), null, '半角括号小问不能被当成新题');
assert.equal(matchQuestionMarker('1.5 倍是原长的多少'), null, '小数不能被当成题号');
assert.equal(matchQuestionMarker('8:30 开始考试'), null, '时间不能被当成题号');
assert.equal(matchQuestionMarker('A. -1  B. 0  C. 1'), null, '选项行不是题号');
assert.equal(matchQuestionMarker('### 3. **已知** 条件').rest, '已知 条件', '应清理 Markdown 标记');
assert.equal(pickQuestionChain([{ number: 1 }, { number: 2 }, { number: 2 }, { number: 4 }]).length, 3, '题号链应严格递增');
assert.equal(pickQuestionChain([{ number: 3 }]).length, 0, '只有 1 个题号不算多题');

const SPLIT_TEXT = [
  '# 2026 届高三数学周测',
  '## 一、选择题',
  '1. 已知函数 f(x)=x^2-2x，求 f(x) 的最小值。',
  'A. -1  B. 0  C. 1  D. 2',
  '2. 设数列 {a_n} 满足 a_1=1，a_{n+1}=2a_n+1，求 a_5。',
  '3. 在 △ABC 中，角 A、B、C 的对边分别为 a、b、c，若 a=3，b=4，C=60°，求 c。',
].join('\n');
const SPLIT = splitMultiQuestion({ text: SPLIT_TEXT, subjects: [{ id: 'math' }] });
assert.equal(SPLIT.multi, true, '3 道题应判定为多题');
assert.equal(SPLIT.blocks.length, 3, '应拆成 3 个题目块');
assert.deepEqual(SPLIT.blocks.map((block) => block.number), [1, 2, 3], '题号应依次为 1/2/3');
assert.equal(SPLIT.preamble.includes('周测'), true, '卷头/大题标题应归入 preamble');
assert.ok(SPLIT.blocks[0].stem.startsWith('已知函数'), '题干不应保留题号前缀');
assert.ok(SPLIT.blocks[1].stem.includes('aₙ₊₁=2aₙ+1'), '题干应保留后续行，并把 LaTeX 下标转为可读符号');
assert.ok(SPLIT.blocks[0].stem.includes('A. -1'), '选项行应留在同一题内');
assert.ok(SPLIT.blocks.every((block) => block.subject === 'math' || block.subject === ''), '应限定在当前所选学科内匹配，不能自动跳到其他学科');
assert.ok(SPLIT.blocks.some((block) => block.subject === 'math' && block.knowledge), '匹配到数学学科时应同时给出知识点');
assert.equal(splitBlockPreview({ stem: '一'.repeat(120) }, 20).length, 21, '预览应按上限截断并加省略号');

const SPLIT_SUB_TEXT = [
  '1. 已知函数 f(x)=x^3-3x。',
  '(1) 求 f(x) 的单调区间；',
  '(2) 若 f(x) 在 [0,1] 上的最大值为 2，求 a。',
  '2. 设数列 {a_n} 的前 n 项和为 S_n。',
  '（1）求通项公式；',
  '（2）求前 n 项和。',
].join('\n');
const SPLIT_SUB = splitMultiQuestion({ text: SPLIT_SUB_TEXT });
assert.equal(SPLIT_SUB.blocks.length, 2, '(1)(2) 小问应留在同一道题里');
assert.ok(SPLIT_SUB.blocks[0].stem.includes('(2) 若'), '小问内容不能丢失');

const SPLIT_START12 = splitMultiQuestion({ text: ['12. 题目十二', '13. 题目十三', '14. 题目十四'].join('\n') });
assert.deepEqual(SPLIT_START12.blocks.map((block) => block.number), [12, 13, 14], '照片从第 12 题开始也应识别');
assert.equal(splitMultiQuestion({ text: '1. 只有一道题。' }).multi, false, '只有一道题不触发分题');
assert.equal(splitMultiQuestion({ text: '' }).multi, false, '空文本不触发分题');

const SPLIT_LAYOUT = [[
  { index: 0, content: '2026 月考', bbox_2d: [10, 10, 900, 60] },
  { index: 1, content: '1. 第一题题干', bbox_2d: [20, 100, 900, 200] },
  { index: 2, content: 'A. 1 B. 2', bbox_2d: [20, 210, 900, 240] },
  { index: 3, content: '2. 设数列 {a_n} 满足 a_1=1，求 a_5。', bbox_2d: [20, 300, 900, 420] },
  { index: 4, content: '答案：B', bbox_2d: [20, 430, 900, 480] },
  { index: 5, content: '解析：由题意得 B。', bbox_2d: [20, 490, 900, 540] },
]];
const SPLIT_LAYOUT_RESULT = splitMultiQuestion({ text: '', layout: SPLIT_LAYOUT, subjects: [{ id: 'math' }] });
assert.equal(SPLIT_LAYOUT_RESULT.source, 'layout', '有版面块时应标记 source=layout');
assert.deepEqual(SPLIT_LAYOUT_RESULT.blocks[0].bbox, [20, 100, 900, 240], '同一题的版面块 bbox 应取并集（含选项行）');
assert.deepEqual(SPLIT_LAYOUT_RESULT.blocks[1].bbox, [20, 300, 900, 540], '第二题应包含答案/解析版面块');
assert.equal(SPLIT_LAYOUT_RESULT.blocks[1].answer, 'B', '答案标题应解析到 answer');
assert.ok(SPLIT_LAYOUT_RESULT.blocks[1].analysis.includes('由题意得'), '解析标题应解析到 analysis');
assert.equal(SPLIT_LAYOUT_RESULT.blocks[1].knowledge, 'math-sequence', '第二题应自动匹配到数列知识点');
assert.equal(normalizeLayoutBlocks([[{ index: 1, content: 'x', bbox_2d: [0, 0, 500, 500] }, { index: 0, content: 'y', bbox_2d: [0, 0, 100, 100] }]])[0].content, 'y', '版面块应按 index 排序');
assert.equal(normalizeLayoutBlocks([{ content: 'flat', bbox_2d: [0, 0, 100, 100] }]).length, 1, '支持扁平版面块数组');
const SPLIT_LATEX_LAYOUT = [[
  { index: 0, content: '1. 已知 $f(x)=\\frac{x^2-1}{x+1}$，求 $f\'(x)$。', bbox_2d: [20, 100, 900, 200] },
  { index: 1, content: '2. 解方程 \\(x^2-3x+2=0\\)，并求 $\\sum_{i=1}^{n} a_i$。', bbox_2d: [20, 300, 900, 400] },
]];
const SPLIT_LATEX = splitMultiQuestion({ text: '', layout: SPLIT_LATEX_LAYOUT });
assert.ok(SPLIT_LATEX.blocks[0].stem.includes('f(x)=(x²-1)/(x+1)'), '版面块里的分式 LaTeX 应转为可读符号');
assert.ok(SPLIT_LATEX.blocks[0].stem.includes("f'(x)") && !SPLIT_LATEX.blocks[0].stem.includes('$'), '版面块里的行内公式不应残留 $');
assert.ok(SPLIT_LATEX.blocks[1].stem.includes('x²-3x+2=0') && SPLIT_LATEX.blocks[1].stem.includes('∑ᵢ₌₁ⁿ aᵢ'), '版面块里的 \\(…\\) 与求和公式应转换');
const SPLIT_TEXT_LATEX = splitMultiQuestion({ text: '1. 求 $\\sqrt{a^2+b^2}$ 的值。\n2. 解 $x^2-1=0$。' });
assert.ok(SPLIT_TEXT_LATEX.blocks[0].stem.includes('√(a²+b²)'), '纯文本路径也应转换 LaTeX');
const PIXEL_LAYOUT = [[{ index: 0, content: '1. 题目一', bbox_2d: [400, 800, 3200, 1600] }, { index: 1, content: '2. 题目二', bbox_2d: [400, 2000, 3200, 3600] }]];
const PIXEL_SPLIT = splitMultiQuestion({ text: '', layout: PIXEL_LAYOUT, imageSize: { width: 4000, height: 4000 } });
assert.deepEqual(PIXEL_SPLIT.blocks[0].bbox, [100, 200, 800, 400], '像素坐标应换算成 0–1000 归一化坐标');

// ===== 1.11 建模数据导出：CSV / JSON =====
assert.equal(exportStamp(new Date(2026, 11, 25)), '20261225', '导出日期戳应为 YYYYMMDD');
const EXPORT_CSV = buildCalibrationCsv(CAL_Q);
const EXPORT_CSV_LINES = EXPORT_CSV.replace(/^\ufeff/, '').trim().split('\r\n');
assert.equal(EXPORT_CSV.charCodeAt(0), 0xfeff, 'CSV 应以 BOM 开头便于 Excel 打开中文');
assert.equal(EXPORT_CSV_LINES.length, 5, 'CSV 应为表头 + 4 条复盘记录');
assert.ok(EXPORT_CSV_LINES[0].startsWith('review_id,question_id,at,subject,knowledge,knowledge_name,result,y,prev_result,predicted_p'), 'CSV 表头应包含预测与基线列');
const EXPORT_CSV_ROW = EXPORT_CSV_LINES.find((line) => line.includes(',good,') && line.includes('0.8'));
assert.ok(EXPORT_CSV_ROW, '带预测的记录应写入 CSV');
assert.equal(EXPORT_CSV_ROW.split(',')[9], '0.8', 'predicted_p 列应为 0.8');
assert.equal(EXPORT_CSV_ROW.split(',')[12], '0.9', 'confidence_p 列应为 0.9');
assert.ok(EXPORT_CSV_ROW.split(',')[13].startsWith('0.04'), 'brier_model 列应为 (0.8−1)^2=0.04');
assert.equal(EXPORT_CSV_LINES[4].split(',')[9], '', '没有预测的旧记录 predicted_p 应为空');
const EXPORT_JSON = buildModelingExport({
  questions: CAL_Q,
  settings: db.settings,
  n1: { seed: N1_SEED, pairs: N1_PAIRS },
  simulatorLogs: GOOD_LOGS,
  appVersion: APP_VERSION,
  now: new Date('2026-12-25T00:00:00.000Z'),
});
assert.equal(EXPORT_JSON.appVersion, APP_VERSION, '导出 JSON 应带应用版本');
assert.equal(EXPORT_JSON.modelingVersion, 'shiyi-modeling-v1.11', '导出 JSON 应带模型版本');
assert.equal(EXPORT_JSON.calibration.summary.n, 3, '导出 JSON 校准摘要应含 3 条带预测样本');
assert.equal(EXPORT_JSON.calibration.reviewLog.length, 4, '导出 JSON 应包含完整复盘日志');
assert.equal(EXPORT_JSON.n1.pairs.length, 5, '导出 JSON 应包含 N1 配对');
assert.equal(EXPORT_JSON.n1.analysis.P, 4, '导出 JSON 应包含 N1 完整配对分析');
assert.equal(EXPORT_JSON.simulatorBacktest.status, 'calibrated', '导出 JSON 应包含模拟器回测结论');
assert.equal(EXPORT_JSON.config.alpha, 0.5, '导出 JSON 应包含当前 α 配置');

// ===== 1.14 beta 讲题台：数据入口 / 优先级 / 教师调整 / 草稿与导出 =====
const TEACH_DEMO = demoTeachSnapshot();
assert.ok(TEACH_DEMO.papers.every((p) => p.isDemo), '演示试卷必须全部标记为虚构演示数据');
assert.ok(TEACH_DEMO.papers.every((p) => p.name.includes('演示')), '演示试卷名称必须带演示标识');
assert.equal(DEMO_CLASS_NAME, '演示班级（虚构数据）', '演示班级名称必须明确标注虚构');

const TEACH_ROSTER = parseRoster('张三，李四，张三\n王五');
assert.equal(TEACH_ROSTER.names.length, 3, '同一学生重复出现只算一次');
assert.equal(TEACH_ROSTER.duplicateCount, 1, '应统计被忽略的重复名单条数');
assert.equal(TEACH_ROSTER.duplicates[0], '张三', '应记录被去重的学生');
assert.equal(normalizeStudentKey(' 张三 '), normalizeStudentKey('张三'), '名单去重应忽略首尾空格');

const TEACH_V_ROSTER = validateItemInput({ number: '１２', wrongCount: 9, rosterText: '张三，李四，张三' });
assert.equal(TEACH_V_ROSTER.ok, true, '名单与题号齐全时应通过校验');
assert.equal(TEACH_V_ROSTER.number, '12', '全角题号应归一化为半角');
assert.equal(TEACH_V_ROSTER.wrongCount, 2, '有名单时答错人数以去重后的名单人数为准');
assert.equal(TEACH_V_ROSTER.roster.duplicateCount, 1);

assert.equal(validateItemInput({ number: '3', wrongCount: 50, totalStudents: 42 }).ok, false, '答错人数超过参与总人数应被拦截');
assert.equal(validateItemInput({ number: ' ', wrongCount: 3 }).ok, false, '缺少题号应被拦截');
assert.equal(validateItemInput({ number: '3', wrongCount: '' }).ok, false, '缺少答错人数应被拦截');

// 重复录入同一份试卷的同一题号：覆盖更新，不累加
let TEACH_T = createEmptyTeach();
TEACH_T = addPaper(TEACH_T, { id: 'tp1', name: '周测一', date: '2026-12-01', totalStudents: 40 });
TEACH_T = addPaper(TEACH_T, { id: 'tp2', name: '周测二', date: '2026-12-08' });
const TEACH_FIRST = upsertItem(TEACH_T, { paperId: 'tp1', number: '7', wrongCount: 5, stem: '题目 A', answer: '答案 A' });
TEACH_T = TEACH_FIRST.teach;
assert.equal(TEACH_FIRST.action, 'created', '首次录入应新建记录');
const TEACH_AGAIN = upsertItem(TEACH_T, { paperId: 'tp1', number: '７', wrongCount: 5, stem: '题目 A（修订）' });
TEACH_T = TEACH_AGAIN.teach;
assert.equal(TEACH_AGAIN.action, 'updated', '同一试卷同题号重复录入应覆盖更新');
assert.equal(TEACH_T.items.length, 1, '重复录入不得新增记录');
assert.equal(TEACH_T.items[0].wrongCount, 5, '重复录入不得虚增答错人数');
assert.equal(TEACH_T.items[0].stem, '题目 A（修订）', '覆盖更新应写入最新内容');
assert.equal(TEACH_T.items[0].answer, '答案 A', '未提供的字段不应被清空');
const TEACH_WITH_ROSTER = upsertItem(TEACH_T, { paperId: 'tp1', number: '7', wrongCount: 2, roster: ['张三', '李四'] });
TEACH_T = TEACH_WITH_ROSTER.teach;
assert.equal(TEACH_T.items[0].roster.length, 2, '提供名单时应保存名单');
const TEACH_COUNT_ONLY = upsertItem(TEACH_T, { paperId: 'tp1', number: '7', wrongCount: 9 });
TEACH_T = TEACH_COUNT_ONLY.teach;
assert.equal(TEACH_T.items[0].wrongCount, 9, '重新录入人数应覆盖');
assert.equal(TEACH_T.items[0].roster.length, 0, '只改人数时旧名单应清空，避免人数与名单对不上');
assert.equal(normalizeNumber(' 7 '), '7', '题号应去空白');

// 优先级与排序理由
const TEACH_DEMO_T = mergeDemoTeach(createEmptyTeach(), TEACH_DEMO);
const TEACH_COMPUTED = computeRows(TEACH_DEMO_T);
const TEACH_ROWS = TEACH_COMPUTED.rows;
assert.deepEqual(TEACH_COMPUTED.papers.map((p) => p.id), ['demo_p3', 'demo_p2', 'demo_p1'], '试卷应按日期从新到旧排序');
assert.equal(RECENT_WEIGHTS.join(','), '3,2,1', '近期权重应为 3/2/1');

const TEACH_P3 = TEACH_ROWS.filter((r) => r.paperId === 'demo_p3');
assert.ok(TEACH_P3.length > 0);
assert.ok(TEACH_P3.every((r) => r.rate === null), '没有参与总人数时不得计算错误率');
assert.ok(TEACH_P3.every((r) => r.reason.some((line) => line.includes('不计算错误率'))), '缺少总人数时理由必须说明不计算错误率');
assert.ok(TEACH_P3.every((r) => r.recentWeight === 3), '最近一份试卷权重为 3');
assert.ok(TEACH_ROWS.filter((r) => r.paperId === 'demo_p2').every((r) => r.recentWeight === 2), '前一份试卷权重为 2');
assert.ok(TEACH_ROWS.filter((r) => r.paperId === 'demo_p1').every((r) => r.recentWeight === 1), '再前一份试卷权重为 1');

const TEACH_P2_ROW = TEACH_ROWS.find((r) => r.paperId === 'demo_p2' && r.number === '6');
assert.equal(TEACH_P2_ROW.totalStudents, 42, '总人数应沿用试卷');
assert.ok(Math.abs(TEACH_P2_ROW.rate - 12 / 42) < 1e-9, '有总人数时应计算错误率');

for (const row of TEACH_ROWS) {
  const expected = WEIGHT_WRONG * (row.wrongCount / Math.max(1, row.maxWrong)) + WEIGHT_RECENT * (row.recentWeight / 3);
  assert.ok(Math.abs(row.score - expected) < 1e-9, '优先级应等于 70%×标准化得分 + 30%×近期权重');
  assert.ok(row.reason.length >= 3, '每道题都必须有排序理由');
  const formula = row.reason[row.reason.length - 1];
  assert.ok(formula.includes(`= ${row.score.toFixed(3)}`), '理由中的结果必须与计算结果一致');
  assert.ok(formula.includes(`答错 ${row.wrongCount}`) && formula.includes(`最高 ${row.maxWrong}`), '理由必须引用参与计算的数值');
  assert.ok(formula.includes(`权重 ${row.recentWeight} ÷ 3`), '理由必须引用近期权重');
}

const TEACH_OVER_T = updateItem(TEACH_DEMO_T, TEACH_P2_ROW.id, { wrongCount: 50 });
const TEACH_OVER_ROW = computeRows(TEACH_OVER_T).rows.find((r) => r.id === TEACH_P2_ROW.id);
assert.equal(TEACH_OVER_ROW.rate, null, '答错人数超过总人数时不计算错误率');
assert.ok(TEACH_OVER_ROW.reason.some((line) => line.includes('需核对')), '数据矛盾时理由必须提示核对');

// 范围：日期与试卷勾选
assert.deepEqual(
  computeRows({ ...TEACH_DEMO_T, dateFrom: '2026-12-10' }).papers.map((p) => p.id),
  ['demo_p3', 'demo_p2'],
  '日期范围应过滤试卷',
);
const TEACH_SCOPED = computeRows({ ...TEACH_DEMO_T, scopePaperIds: ['demo_p1'] });
assert.equal(TEACH_SCOPED.papers.length, 1, '试卷勾选应过滤范围');
assert.ok(TEACH_SCOPED.rows.every((r) => r.recentWeight === 3), '范围内只有一份试卷时权重为 3');
assert.equal(computeRows({ ...TEACH_DEMO_T, scopePaperIds: [] }).rows.length, 0, '未勾选任何试卷时不产生题目');

// 教师调整：顺序、必讲、移除、恢复、差异
const TEACH_DISP = displayRows(TEACH_ROWS, TEACH_DEMO_T);
assert.equal(TEACH_DISP.isCustomOrder, false, '未调整时顺序应为系统推荐');
const TEACH_TOP_ID = TEACH_DISP.active[0].id;
const TEACH_MOVED = moveInOrder(TEACH_DISP.active.map((r) => r.id), TEACH_TOP_ID, 1);
assert.equal(TEACH_MOVED[1], TEACH_TOP_ID, '下移应与相邻项交换');
const TEACH_CUSTOM = displayRows(TEACH_ROWS, { ...TEACH_DEMO_T, order: TEACH_MOVED });
assert.equal(TEACH_CUSTOM.isCustomOrder, true, '手动调整后应标记为自定义顺序');
assert.equal(TEACH_CUSTOM.active[1].id, TEACH_TOP_ID);
const TEACH_RESTORED = displayRows(TEACH_ROWS, { ...TEACH_DEMO_T, order: [] });
assert.equal(TEACH_RESTORED.isCustomOrder, false, '恢复系统推荐顺序后应回到系统顺序');
assert.deepEqual(TEACH_RESTORED.active.map((r) => r.id), TEACH_DISP.active.map((r) => r.id));
assert.equal(moveInOrder(['a', 'b'], 'a', -1).join(','), 'a,b', '首项上移应保持不变');

const TEACH_BASE = TEACH_DISP.active;
const TEACH_T3 = updateItem(
  updateItem(updateItem(TEACH_DEMO_T, TEACH_BASE[0].id, { mustTeach: true }), TEACH_BASE[1].id, { inScript: true }),
  TEACH_BASE[2].id,
  { removed: true },
);
const TEACH_D3 = displayRows(computeRows(TEACH_T3).rows, TEACH_T3);
assert.equal(TEACH_D3.active.length, TEACH_BASE.length - 1, '移除的题不应出现在主列表');
assert.equal(TEACH_D3.removed.length, 1, '移除的题应可恢复');
const TEACH_SEL = selectedRows(TEACH_D3.active);
assert.deepEqual(TEACH_SEL.map((r) => r.id), [TEACH_BASE[0].id, TEACH_BASE[1].id], '必讲与勾选的题进入讲稿');
const TEACH_DIFF = buildSelectionDiff({ system: TEACH_D3.system, active: TEACH_D3.active, selected: TEACH_SEL });
assert.equal(TEACH_DIFF.summary.selectedCount, 2);
assert.equal(TEACH_DIFF.summary.removedCount, 1);
assert.equal(TEACH_DIFF.summary.addedCount, 0, '与系统推荐一致时不应有新增差异');

const TEACH_LOW = TEACH_D3.active[TEACH_D3.active.length - 1];
const TEACH_T4 = updateItem(TEACH_T3, TEACH_LOW.id, { inScript: true });
const TEACH_D4 = displayRows(computeRows(TEACH_T4).rows, TEACH_T4);
const TEACH_DIFF4 = buildSelectionDiff({ system: TEACH_D4.system, active: TEACH_D4.active, selected: selectedRows(TEACH_D4.active) });
assert.equal(TEACH_DIFF4.summary.addedCount, 1, '教师新增的题应被识别为与系统推荐的差异');
assert.equal(TEACH_DIFF4.added[0].id, TEACH_LOW.id);
assert.equal(TEACH_DIFF4.summary.droppedCount, 1, '系统推荐但未选的题应被列出');

const TEACH_AFTER_DELETE = removePaper(TEACH_T4, 'demo_p1');
assert.equal(TEACH_AFTER_DELETE.papers.length, 2, '删除试卷应同时移除其题目');
assert.ok(TEACH_AFTER_DELETE.items.every((it) => it.paperId !== 'demo_p1'));

// 草稿与导出：缺答案不编造、AI 需核对、演示需标注
const TEACH_NO_ANSWER = TEACH_ROWS.find((r) => !r.answer);
const TEACH_SECTIONS = scriptSections(TEACH_NO_ANSWER);
assert.equal(TEACH_SECTIONS.fields[0].pending, true, '缺少答案时必须标记待教师补充');
assert.equal(TEACH_SECTIONS.fields[0].text, '', '缺少答案时不得编造内容');
assert.ok(TEACH_SECTIONS.pendingLabels.includes('正确答案'));
assert.ok(TEACH_SECTIONS.pendingLabels.includes('分步讲解'), '没有草稿内容时也应标记待补充');

const TEACH_PARSED = parseDraftResponse('\u0060\u0060\u0060json\n{"answerSuggestion":"","steps":"1. 先求导","mistakes":"漏掉端点","followups":"变式：求最小值","extra":1}\n\u0060\u0060\u0060');
assert.equal(TEACH_PARSED.answerSuggestion, '', 'AI 未给出答案时不得填充');
assert.equal(TEACH_PARSED.steps, '1. 先求导');
assert.equal(TEACH_PARSED.mistakes, '漏掉端点');
assert.equal(TEACH_PARSED.followups, '变式：求最小值');
assert.throws(() => parseDraftResponse('这里没有 JSON'), /草稿/, '无法解析时应报错而不是猜测内容');
assert.equal(canGenerateDraft({ enabled: false }), false, '没有密钥时不可生成 AI 草稿');
assert.equal(canGenerateDraft({ enabled: true, apiKey: 'k', baseUrl: 'https://example.com/v1', model: 'm' }), true);

const TEACH_DRAFT_T = updateItem(TEACH_DEMO_T, TEACH_NO_ANSWER.id, {
  draft: { ...createEmptyDraft(), steps: '1. 步骤', aiGenerated: true, teacherChecked: false },
});
const TEACH_SCRIPT_ROWS = computeRows(TEACH_DRAFT_T).rows.filter((r) => r.id === TEACH_NO_ANSWER.id);
const TEACH_HTML = buildScriptHtml({ title: '讲稿', note: '备注', rows: TEACH_SCRIPT_ROWS, generatedAt: '2026-12-20 10:00' });
assert.ok(TEACH_HTML.includes('待教师补充'), '导出稿必须保留待教师补充标记');
assert.ok(TEACH_HTML.includes('AI 草稿，需教师核对'), '未核对的 AI 内容必须带标识');
assert.ok(TEACH_HTML.includes('虚构演示数据'), '演示数据必须在导出稿中标注');
assert.ok(!TEACH_HTML.includes('<script'), '导出稿不应包含脚本');
const TEACH_XSS = buildScriptHtml({ title: '<b>x</b>', rows: [{ ...TEACH_SCRIPT_ROWS[0], stem: '<script>alert(1)</script>' }] });
assert.ok(!TEACH_XSS.includes('<script>alert'), '导出稿必须转义 HTML');

const TEACH_CHECKED_T = updateItem(TEACH_DRAFT_T, TEACH_NO_ANSWER.id, {
  draft: { ...createEmptyDraft(), steps: '1. 步骤', aiGenerated: true, teacherChecked: true },
});
const TEACH_CHECKED_ROW = computeRows(TEACH_CHECKED_T).rows.find((r) => r.id === TEACH_NO_ANSWER.id);
assert.equal(scriptSections(TEACH_CHECKED_ROW).aiUnchecked, false, '教师核对后不再显示待核对标识');

// 演示数据合并与移除
const TEACH_STRIPPED = stripDemoTeach(TEACH_DEMO_T);
assert.equal(TEACH_STRIPPED.papers.length, 0, '移除演示数据应清空演示试卷');
assert.equal(TEACH_STRIPPED.items.length, 0, '移除演示数据应清空演示题目');
const TEACH_MIXED = mergeDemoTeach(
  addPaper(createEmptyTeach(), { id: 'real', name: '真实周测', date: '2026-12-20', totalStudents: 30 }),
  TEACH_DEMO,
);
assert.equal(TEACH_MIXED.papers.length, 4, '演示数据应与真实试卷并存');
assert.equal(TEACH_MIXED.papers.filter((p) => p.isDemo).length, 3);
assert.equal(TEACH_MIXED.scopePaperIds, null, '载入演示后范围应为全部试卷');
const TEACH_MIXED_TWICE = mergeDemoTeach(TEACH_MIXED, TEACH_DEMO);
assert.equal(TEACH_MIXED_TWICE.papers.length, 4, '重复载入演示数据不应重复堆叠');

// 数据健壮性
const TEACH_NORM = normalizeTeach({
  papers: [{ id: 'a', name: 'x', date: '2026-12-01' }],
  items: [{ paperId: 'a', number: ' 7 ', wrongCount: '3' }, { paperId: 'zzz', number: '1' }],
  order: ['nope'],
});
assert.equal(TEACH_NORM.items.length, 1, '引用不存在试卷的题目应被丢弃');
assert.equal(TEACH_NORM.items[0].wrongCount, 3);
assert.equal(TEACH_NORM.items[0].number, '7');
assert.equal(TEACH_NORM.order.length, 0, '失效的顺序记录应被丢弃');

const TEACH_DIST = numberDistribution(TEACH_ROWS, 'demo_p1');
assert.deepEqual(TEACH_DIST.map((d) => d.number), ['3', '7', '12', '15', '18'], '题号分布应按题号排序');

console.log('✓ smoke tests passed');
console.log(`  questions=${questions.length} weak=${weak[0].name} score=${weak[0].score}`);
console.log(`  classify=${classifier.subject}/${classifier.knowledge}`);
