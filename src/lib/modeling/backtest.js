// 回测：① 复盘预测的滚动样本外校准报告；② 提分模拟器的历史考试门槛
import {
  brierScore,
  brierSkillScore,
  calibrationBuckets,
  clamp01,
  expectedCalibrationError,
  logLoss,
  mean,
} from './metrics.js';

function toTime(value) {
  const t = Date.parse(value || '');
  return Number.isFinite(t) ? t : 0;
}

function numOrNull(value) {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/** 把所有错题的复盘记录展开为按时间升序的日志（包含上次结果、预测值、自评概率） */
export function collectReviewLog(questions = []) {
  const rows = [];
  (questions || []).forEach((question) => {
    const records = (question?.reviewRecords || [])
      .filter(Boolean)
      .map((record, index) => ({ record, index }))
      .sort((a, b) => toTime(a.record.at) - toTime(b.record.at) || a.index - b.index);
    let prevResult = null;
    records.forEach(({ record, index }) => {
      rows.push({
        id: record.id || `${question.id}_r${index}`,
        qid: question.id,
        subject: question.subject,
        knowledge: question.knowledge,
        knowledgeName: question.knowledgeName || '',
        at: record.at || '',
        atMs: toTime(record.at),
        result: record.result || 'bad',
        y: record.result === 'good' ? 1 : 0,
        prevResult,
        predictedP: numOrNull(record.predictedP),
        predictedModel: record.predictedModel || '',
        predictedAt: record.predictedAt || '',
        confidenceP: numOrNull(record.confidenceP),
      });
      prevResult = record.result || 'bad';
    });
  });
  rows.sort((a, b) => a.atMs - b.atMs || String(a.qid).localeCompare(String(b.qid)) || String(a.id).localeCompare(String(b.id)));
  return rows;
}

function summarizePairs(list) {
  const modelPairs = list.map((row) => ({ p: row.predictedP, y: row.y }));
  const globalPairs = list.map((row) => ({ p: row.baselineGlobal, y: row.y }));
  const lastPairs = list.map((row) => ({ p: row.baselineLast, y: row.y }));
  return {
    n: list.length,
    model: {
      brier: brierScore(modelPairs),
      logloss: logLoss(modelPairs),
      ece: expectedCalibrationError(modelPairs),
      buckets: calibrationBuckets(modelPairs),
    },
    baselines: {
      global: { brier: brierScore(globalPairs), logloss: logLoss(globalPairs) },
      lastResult: { brier: brierScore(lastPairs), logloss: logLoss(lastPairs) },
    },
  };
}

/**
 * 复盘预测—结果闭环报告。
 * 关键约束：两个基线也都只用「该次复盘之前」的数据（滚动在线更新 + 拉普拉斯平滑），
 * 模型预测本身在复盘中、结果出现之前生成，因此整份报告是样本外的。
 */
export function buildCalibrationReport(questions = [], options = {}) {
  const { recentLimit = 30, now = null } = options;
  let rows = collectReviewLog(questions);
  if (now != null) {
    const cut = now instanceof Date ? now.getTime() : Number(now);
    if (Number.isFinite(cut)) rows = rows.filter((row) => row.atMs <= cut);
  }

  const evalRows = [];
  const global = { good: 0, n: 0 };
  const groups = new Map();
  rows.forEach((row) => {
    const groupKey = row.prevResult == null ? 'never' : row.prevResult === 'good' ? 'good' : 'notgood';
    const pGlobal = (global.good + 1) / (global.n + 2);
    const group = groups.get(groupKey) || { good: 0, n: 0 };
    const pLast = (group.good + 1) / (group.n + 2);
    if (row.predictedP != null) {
      evalRows.push({ ...row, baselineGlobal: clamp01(pGlobal), baselineLast: clamp01(pLast) });
    }
    global.n += 1;
    global.good += row.y;
    group.n += 1;
    group.good += row.y;
    groups.set(groupKey, group);
  });

  const humanRows = rows.filter((row) => row.confidenceP != null);
  const human = humanRows.length
    ? {
        n: humanRows.length,
        brier: brierScore(humanRows.map((row) => ({ p: row.confidenceP, y: row.y }))),
        logloss: logLoss(humanRows.map((row) => ({ p: row.confidenceP, y: row.y }))),
      }
    : null;

  if (!evalRows.length) {
    return {
      ready: false,
      n: 0,
      message: '还没有带模型预测的复盘记录。在「今日复盘」完成复盘后，预测与实际结果会自动累计到这里。',
      human,
      rows: [],
    };
  }

  const overall = summarizePairs(evalRows);
  const recentRows = evalRows.slice(-Math.max(1, recentLimit));
  const recent = summarizePairs(recentRows);
  const modelBrier = overall.model.brier;
  const beatsGlobal = modelBrier < overall.baselines.global.brier;
  const beatsLast = modelBrier < overall.baselines.lastResult.brier;
  const status = beatsGlobal && beatsLast ? 'outperforms' : beatsGlobal || beatsLast ? 'partial' : 'underperforms';
  const verdict = {
    beatsGlobal,
    beatsLast,
    status,
    label:
      status === 'outperforms'
        ? '优于两个基线'
        : status === 'partial'
          ? '仅优于一个基线'
          : '暂未优于基线',
    note:
      status === 'outperforms'
        ? '模型 Brier 低于两个基线，校准初步有效；仍需持续滚动检验，预测不等于承诺。'
        : status === 'partial'
          ? '模型只跑赢了一个基线，暂作参考；不将预测写进主推荐顺序。'
          : '模型暂未优于基线，仅作参考；不将预测写进主推荐顺序。',
    smallSample: evalRows.length < 30,
  };

  const enriched = evalRows.map((row) => ({
    ...row,
    brier: (row.predictedP - row.y) ** 2,
    baselineGlobalBrier: (row.baselineGlobal - row.y) ** 2,
    baselineLastBrier: (row.baselineLast - row.y) ** 2,
  }));

  return {
    ready: true,
    n: evalRows.length,
    cutoff: options.now ? new Date(options.now).toISOString() : new Date().toISOString(),
    overall,
    recent: { ...recent, limit: recentLimit },
    human,
    bss: brierSkillScore(modelBrier, overall.baselines.global.brier),
    verdict,
    rows: enriched,
    recentRows: enriched.slice(-12).reverse(),
  };
}

/**
 * 提分模拟器历史回测门槛：
 * 输入带实际成绩的历史预测日志（p10/p50/p90/targetScore/probTarget），
 * 用时间切分（预测只能使用其之前的数据）比较区间覆盖率、MAE 与目标线 Brier，
 * 基线：① 上次考试成绩 ② 历史平均成绩。样本 < minExams 或没跑赢基线 →「未校准情景」。
 */
export function evaluateSimulatorBacktest(logs = [], options = {}) {
  const minExams = Math.max(1, Math.round(Number(options.minExams) || 3));
  const valid = (logs || [])
    .map((log) => ({
      ...log,
      actualScore: numOrNull(log.actualScore),
      p10: numOrNull(log.p10),
      p50: numOrNull(log.p50),
      p90: numOrNull(log.p90),
      probTarget: numOrNull(log.probTarget),
      targetScore: numOrNull(log.targetScore),
      date: log.date || log.examDate || log.at || '',
    }))
    .filter((log) => log.actualScore != null && log.p10 != null && log.p50 != null && log.p90 != null)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.id || '').localeCompare(String(b.id || '')));

  const coverageRows = valid.map((log) => ({
    id: log.id,
    date: log.date,
    name: log.examName || log.name || '',
    actual: log.actualScore,
    p10: log.p10,
    p50: log.p50,
    p90: log.p90,
    covered: log.actualScore >= log.p10 && log.actualScore <= log.p90,
    absError: Math.abs(log.actualScore - log.p50),
    targetScore: log.targetScore,
    probTarget: log.probTarget,
  }));
  const coverage = coverageRows.length ? coverageRows.filter((row) => row.covered).length / coverageRows.length : null;

  // 基线只用「当前考试之前」的成绩：从第 2 场开始评估
  const detailRows = [];
  for (let i = 1; i < valid.length; i += 1) {
    const log = valid[i];
    const priorScores = valid.slice(0, i).map((item) => item.actualScore);
    const lastPred = valid[i - 1].actualScore;
    const meanPred = mean(priorScores);
    const y = log.targetScore != null ? (log.actualScore >= log.targetScore ? 1 : 0) : null;
    const brierModel = y != null && log.probTarget != null ? (log.probTarget - y) ** 2 : null;
    const brierLast = y != null ? ((lastPred >= log.targetScore ? 1 : 0) - y) ** 2 : null;
    const brierMean = y != null ? ((meanPred >= log.targetScore ? 1 : 0) - y) ** 2 : null;
    detailRows.push({
      date: log.date,
      name: log.examName || log.name || '',
      actual: log.actualScore,
      model: log.p50,
      lastBaseline: lastPred,
      meanBaseline: meanPred,
      absModel: Math.abs(log.actualScore - log.p50),
      absLast: Math.abs(log.actualScore - lastPred),
      absMean: Math.abs(log.actualScore - meanPred),
      brierModel,
      brierLast,
      brierMean,
    });
  }

  const agg = (key) => mean(detailRows.map((row) => row[key]).filter((v) => Number.isFinite(v)));
  const maeModel = agg('absModel');
  const maeLast = agg('absLast');
  const maeMean = agg('absMean');
  const brierModel = agg('brierModel');
  const brierLast = agg('brierLast');
  const brierMean = agg('brierMean');
  const brierApplicable =
    detailRows.length > 0 &&
    detailRows.every((row) => Number.isFinite(row.brierModel) && Number.isFinite(row.brierLast) && Number.isFinite(row.brierMean));

  const enoughSample = valid.length >= minExams;
  const beatsMae = detailRows.length > 0 && maeModel < maeLast && maeModel < maeMean;
  const beatsBrier = brierApplicable ? brierModel < brierLast && brierModel < brierMean : null;
  const coverageOk = coverage != null && coverage >= 0.5;
  const passed = enoughSample && beatsMae && coverageOk && beatsBrier !== false;
  const status = !enoughSample ? 'insufficient' : passed ? 'calibrated' : 'uncalibrated';
  const reasons = [];
  if (!enoughSample) reasons.push(`回测样本不足（${valid.length}/${minExams} 次带实际成绩的考试）`);
  if (enoughSample && !beatsMae) reasons.push('MAE 未同时低于「上次成绩」与「历史平均」基线');
  if (enoughSample && !coverageOk) reasons.push('80% 预测区间实际覆盖率低于 50%');
  if (enoughSample && beatsBrier === false) reasons.push('目标线概率 Brier 未同时低于两个基线');
  if (passed) {
    reasons.push('MAE 低于两个基线');
    if (brierApplicable) reasons.push('目标线概率 Brier 不劣于两个基线');
    reasons.push('80% 区间覆盖率 ≥ 50%');
  }

  return {
    n: valid.length,
    required: minExams,
    status,
    passed,
    label: status === 'insufficient' ? '样本不足' : passed ? '已通过历史回测' : '未校准情景',
    reasons,
    coverage,
    metrics: {
      maeModel,
      maeLast,
      maeMean,
      brierModel,
      brierLast,
      brierMean,
      brierApplicable,
    },
    coverageRows,
    detailRows,
    enabled: passed,
  };
}
