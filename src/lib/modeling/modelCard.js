// 模型卡（Model Card）：把模型版本、数据截止日、权重、种子与回测结论汇总为可复现的一页
import { evaluateSimulatorBacktest, buildCalibrationReport, collectReviewLog } from './backtest.js';
import { MODELING_VERSION, N1_SEED, normalizeModelingSettings } from './config.js';
import { buildDiagnosisSnapshot } from './diagnosis.js';
import { hashSeed } from './rng.js';
import { CRITERIA } from './weights.js';

export const MODEL_LIMITATIONS = [
  '诊断与模拟只反映本机错题与复盘记录，不代表高考分数，也不构成提分承诺。',
  'TOPSIS 贴近度 C 只在同一快照内有相对意义，不是掌握率，不能跨周直接比较。',
  '熵权反映样本分布的差异而非实际重要性；有诊断证据的知识点少于 8 个时不启用。',
  '模拟器的 θ 来自复盘结果的后验，不是考试能力；未通过历史回测门槛前只作未校准情景，不进入主推荐顺序。',
  '复盘预测 p_good 只使用预测时点之前的数据；样本少时以分层 Beta 平滑为主，累计 ≥30 条复盘后改用岭正则逻辑回归。',
  'N1 实验为 n=1 自身实验，外部效度有限，主结论只针对本实验条件下 7 天延迟保持效应。',
];

function latestTime(questions, simulatorLogs, n1) {
  let max = 0;
  const visit = (value) => {
    const t = Date.parse(value || '');
    if (Number.isFinite(t) && t > max) max = t;
  };
  (questions || []).forEach((q) => {
    visit(q.createdAt);
    visit(q.updatedAt);
    (q.reviewRecords || []).forEach((r) => {
      visit(r.at);
      visit(r.predictedAt);
    });
  });
  (simulatorLogs || []).forEach((log) => {
    visit(log.at);
    visit(log.createdAt);
  });
  (n1?.pairs || []).forEach((pair) => {
    visit(pair.updatedAt);
    visit(pair.createdAt);
  });
  return max;
}

export function buildModelCard({ questions = [], settings = {}, simulatorLogs = [], n1 = null, now = new Date() } = {}) {
  const nowDate = now instanceof Date ? now : new Date(now);
  const generatedAt = nowDate.toISOString();
  const modeling = normalizeModelingSettings(settings.modeling);
  const snapshot = buildDiagnosisSnapshot({ questions, modeling, now: nowDate });
  const calibration = buildCalibrationReport(questions, { now: nowDate });
  const gate = evaluateSimulatorBacktest(simulatorLogs);
  const log = collectReviewLog(questions);
  const cutoffMs = latestTime(questions, simulatorLogs, n1);
  const dataCutoff = cutoffMs ? new Date(cutoffMs).toISOString() : generatedAt;
  const n1Pairs = Array.isArray(n1?.pairs) ? n1.pairs : [];
  const n1Complete = n1Pairs.filter((pair) => (pair.y1 === 0 || pair.y1 === 1) && (pair.y2 === 0 || pair.y2 === 1)).length;

  const configForHash = {
    version: MODELING_VERSION,
    indicators: CRITERIA.map((item) => ({ id: item.id, direction: item.direction })),
    ahpWeights: snapshot.ahp?.byId || null,
    ahpCR: snapshot.ahp?.CR ?? null,
    alpha: modeling.alpha,
    entropyMinPoints: modeling.entropyMinPoints,
    entropyEnabled: Boolean(snapshot.entropy?.enabled),
    exposureWindowDays: modeling.exposureWindowDays,
    simulatorSeed: modeling.simulator.seed,
    n1Seed: n1?.seed ?? N1_SEED,
  };

  return {
    modelVersion: MODELING_VERSION,
    generatedAt,
    dataCutoff,
    configHash: hashSeed(configForHash).toString(16).padStart(8, '0'),
    data: {
      questions: (questions || []).length,
      reviews: log.length,
      predictions: calibration.n || 0,
      calibrationReady: Boolean(calibration.ready),
      simulatorLogs: (simulatorLogs || []).length,
      simulatorBacktests: gate.n,
      n1Pairs: n1Pairs.length,
      n1Complete,
    },
    evidence: {
      minQuestions: 3,
      minReviews: 2,
      rule: '错题 < 3 且复盘 < 2 → 证据不足，不参与排名',
      eligiblePoints: snapshot.nCandidates,
      insufficientPoints: snapshot.insufficient.length,
    },
    indicators: CRITERIA,
    ahp: snapshot.ahp
      ? {
          matrix: snapshot.ahp.matrix,
          weights: snapshot.ahp.byId,
          lambdaMax: snapshot.ahp.lambdaMax,
          CI: snapshot.ahp.CI,
          CR: snapshot.ahp.CR,
          consistent: snapshot.ahp.consistent,
        }
      : null,
    entropy: snapshot.entropy
      ? { enabled: snapshot.entropy.enabled, reason: snapshot.entropy.reason, weights: snapshot.entropy.byId }
      : null,
    alpha: modeling.alpha,
    combinedWeights: snapshot.combined
      ? Object.fromEntries(CRITERIA.map((item, index) => [item.id, snapshot.combined.weights[index]]))
      : null,
    calibration: calibration.ready
      ? {
          n: calibration.n,
          brier: calibration.overall.model.brier,
          logloss: calibration.overall.model.logloss,
          ece: calibration.overall.model.ece,
          baselineGlobalBrier: calibration.overall.baselines.global.brier,
          baselineLastResultBrier: calibration.overall.baselines.lastResult.brier,
          brierSkill: calibration.bss,
          verdict: calibration.verdict.label,
          beatsGlobal: calibration.verdict.beatsGlobal,
          beatsLast: calibration.verdict.beatsLast,
        }
      : null,
    simulator: {
      status: gate.status,
      label: gate.label,
      passed: gate.passed,
      reasons: gate.reasons,
      seed: modeling.simulator.seed,
      n: modeling.simulator.n,
      targetScore: modeling.simulator.targetScore,
    },
    n1: { seed: n1?.seed ?? N1_SEED, pairs: n1Pairs.length, complete: n1Complete },
    seeds: { simulator: modeling.simulator.seed, n1: n1?.seed ?? N1_SEED },
    limitations: MODEL_LIMITATIONS,
    configForHash,
  };
}

function fmt(value, digits = 3) {
  return value == null || !Number.isFinite(Number(value)) ? '—' : Number(value).toFixed(digits);
}

function pct(value, digits = 1) {
  return value == null || !Number.isFinite(Number(value)) ? '—' : `${(Number(value) * 100).toFixed(digits)}%`;
}

export function modelCardToMarkdown(card) {
  if (!card) return '';
  const lines = [];
  lines.push(`# 拾遗错题本 · 模型卡（${card.modelVersion}）`);
  lines.push('');
  lines.push(`- 生成时间：${card.generatedAt}`);
  lines.push(`- 数据截止：${card.dataCutoff}`);
  lines.push(`- 配置哈希：\`${card.configHash}\``);
  lines.push('');
  lines.push('## 1. 数据快照');
  lines.push(`- 错题 ${card.data.questions} 道 · 复盘 ${card.data.reviews} 次 · 带预测复盘 ${card.data.predictions} 次`);
  lines.push(`- 有诊断证据的知识点 ${card.evidence.eligiblePoints} 个 · 证据不足 ${card.evidence.insufficientPoints} 个`);
  lines.push(`- 模拟器回测样本 ${card.data.simulatorBacktests} 次 · N1 配对 ${card.data.n1Pairs} 对（完整 ${card.data.n1Complete} 对）`);
  lines.push('');
  lines.push('## 2. 证据门槛');
  lines.push(`- ${card.evidence.rule}`);
  lines.push('');
  lines.push('## 3. 六项指标');
  lines.push('| 指标 | 方向 | 口径 |');
  lines.push('| --- | --- | --- |');
  card.indicators.forEach((item) => {
    lines.push(`| ${item.name} | ${item.direction === 'cost' ? '越小越好' : '越大越好'} | ${item.desc} |`);
  });
  lines.push('');
  lines.push('## 4. 组合赋权（AHP + 熵权）');
  if (card.ahp) {
    lines.push(`- λmax = ${fmt(card.ahp.lambdaMax, 4)} · CI = ${fmt(card.ahp.CI, 4)} · CR = ${fmt(card.ahp.CR, 4)}（${card.ahp.consistent ? 'CR < 0.10，通过一致性检验' : 'CR ≥ 0.10，未通过一致性检验'}）`);
    lines.push(`- AHP 权重：${Object.entries(card.ahp.weights).map(([id, w]) => `${id}=${fmt(w)}`).join('，')}`);
  }
  if (card.entropy) {
    lines.push(`- 熵权：${card.entropy.enabled ? `已启用（${Object.entries(card.entropy.weights).map(([id, w]) => `${id}=${fmt(w)}`).join('，')}）` : `未启用（${card.entropy.reason}）`}`);
  }
  lines.push(`- 组合 α = ${fmt(card.alpha, 2)}${card.combinedWeights ? `；组合权重：${Object.entries(card.combinedWeights).map(([id, w]) => `${id}=${fmt(w)}`).join('，')}` : ''}`);
  lines.push('');
  lines.push('## 5. 复盘预测校准（样本外）');
  if (card.calibration) {
    lines.push(`- n = ${card.calibration.n} · Brier = ${fmt(card.calibration.brier)} · 对数损失 = ${fmt(card.calibration.logloss)} · ECE = ${fmt(card.calibration.ece)}`);
    lines.push(`- 基线（全局通过率）Brier = ${fmt(card.calibration.baselineGlobalBrier)} · 基线（上次结果）Brier = ${fmt(card.calibration.baselineLastResultBrier)}`);
    lines.push(`- BSS = ${fmt(card.calibration.brierSkill)} · 结论：${card.calibration.verdict}`);
  } else {
    lines.push('- 暂无带预测的复盘记录，校准报告尚未生成。');
  }
  lines.push('');
  lines.push('## 6. 提分模拟器');
  lines.push(`- 状态：${card.simulator.label}${card.simulator.reasons?.length ? `（${card.simulator.reasons.join('；')}）` : ''}`);
  lines.push(`- 参数：N = ${card.simulator.n} · seed = ${card.simulator.seed} · 目标线 = ${card.simulator.targetScore === '' ? '未设置' : card.simulator.targetScore}`);
  lines.push('');
  lines.push('## 7. N1 单被试随机交叉实验');
  lines.push(`- 预注册随机种子：${card.n1.seed} · 配对 ${card.n1.pairs} 对 · 完整结局 ${card.n1.complete} 对`);
  lines.push('');
  lines.push('## 8. 已知局限');
  card.limitations.forEach((item) => lines.push(`- ${item}`));
  lines.push('');
  return lines.join('\n');
}

export { pct };
