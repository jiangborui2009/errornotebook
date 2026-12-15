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
import { aiVisionConfig, isVisionReady, maxTokensFor } from '../src/lib/ai.js';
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

console.log('✓ smoke tests passed');
console.log(`  questions=${questions.length} weak=${weak[0].name} score=${weak[0].score}`);
console.log(`  classify=${classifier.subject}/${classifier.knowledge}`);
