// 建模数据导出（1.11）：把「校准复盘日志 / N1 配对 / 模拟器回测日志」导出为 CSV / JSON。
// 主要给数据收集者（自己）做 N1 实验与论文分析用；纯函数，可单测。
import { buildCalibrationReport, collectReviewLog, evaluateSimulatorBacktest } from './backtest.js';
import { analyzePairedExperiment } from './n1.js';
import { MODELING_VERSION, normalizeModelingSettings } from './config.js';
import { KNOWLEDGE } from '../../data/taxonomy.js';

function round(value, digits = 6) {
  if (value == null || value === '' || !Number.isFinite(Number(value))) return '';
  return Number(Number(value).toFixed(digits));
}

function csvCell(value) {
  if (value == null) return '';
  let text = typeof value === 'number' ? String(value) : String(value);
  if (/[",\n\r]/.test(text)) text = `"${text.replace(/"/g, '""')}"`;
  return text;
}

/** 文件名日期戳：YYYYMMDD */
export function exportStamp(now = new Date()) {
  const date = now instanceof Date ? now : new Date(now);
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
}

function knowledgeLabel(subject, knowledge, fallback = '') {
  const list = KNOWLEDGE[subject] || [];
  const matched = list.find((item) => item.id === knowledge);
  return matched?.name || fallback || '';
}

/**
 * 校准数据 CSV：每条复盘一行（含无预测的旧记录），带预测的行附带模型 / 两个基线的 Brier 分量。
 * 列：review_id, question_id, at, subject, knowledge, knowledge_name, result, y, prev_result,
 *     predicted_p, predicted_model, predicted_at, confidence_p,
 *     brier_model, baseline_global_p, baseline_last_p
 */
export function buildCalibrationCsv(questions = []) {
  const report = buildCalibrationReport(questions);
  const reviewLog = collectReviewLog(questions);
  const baselineByKey = new Map();
  (report.rows || []).forEach((row) => {
    baselineByKey.set(`${row.qid}|${row.id}`, row);
  });
  const header = [
    'review_id',
    'question_id',
    'at',
    'subject',
    'knowledge',
    'knowledge_name',
    'result',
    'y',
    'prev_result',
    'predicted_p',
    'predicted_model',
    'predicted_at',
    'confidence_p',
    'brier_model',
    'baseline_global_p',
    'baseline_last_p',
  ];
  const lines = [header.join(',')];
  reviewLog.forEach((row) => {
    const extra = baselineByKey.get(`${row.qid}|${row.id}`);
    lines.push(
      [
        row.id,
        row.qid,
        row.at,
        row.subject,
        row.knowledge,
        knowledgeLabel(row.subject, row.knowledge, row.knowledgeName),
        row.result,
        row.y,
        row.prevResult ?? '',
        row.predictedP == null ? '' : round(row.predictedP),
        row.predictedModel || '',
        row.predictedAt || '',
        row.confidenceP == null ? '' : round(row.confidenceP),
        row.predictedP == null ? '' : round((row.predictedP - row.y) ** 2),
        extra ? round(extra.baselineGlobal) : '',
        extra ? round(extra.baselineLast) : '',
      ]
        .map(csvCell)
        .join(','),
    );
  });
  // 带 BOM 便于 Excel 直接打开中文
  return `\ufeff${lines.join('\r\n')}\r\n`;
}

/**
 * 完整建模数据 JSON：校准报告 + 复盘日志 + N1 配对与分析 + 模拟器回测日志/结论 + 当前配置。
 * 主要用于个人研究留存（数据只在本机，导出由用户主动触发）。
 */
export function buildModelingExport({
  questions = [],
  settings = {},
  n1 = null,
  simulatorLogs = [],
  appVersion = '',
  now = new Date(),
} = {}) {
  const exportedAt = (now instanceof Date ? now : new Date(now)).toISOString();
  const modeling = normalizeModelingSettings(settings?.modeling);
  const calibration = buildCalibrationReport(questions, { now });
  const reviewLog = collectReviewLog(questions);
  const pairs = Array.isArray(n1?.pairs) ? n1.pairs : [];
  const logs = Array.isArray(simulatorLogs) ? simulatorLogs : [];
  const n1Analysis = analyzePairedExperiment(pairs, { B: 400 });
  const simulatorBacktest = evaluateSimulatorBacktest(logs);
  return {
    exportedAt,
    appVersion: appVersion || '',
    modelingVersion: MODELING_VERSION,
    dataSchemaVersion: 2,
    config: {
      alpha: modeling.alpha,
      entropyMinPoints: modeling.entropyMinPoints,
      exposureWindowDays: modeling.exposureWindowDays,
      simulator: modeling.simulator,
    },
    calibration: {
      summary: calibration.ready
        ? {
            ready: true,
            n: calibration.n,
            bss: calibration.bss,
            verdict: calibration.verdict,
            human: calibration.human,
            overall: calibration.overall,
          }
        : { ready: false, n: 0, human: calibration.human || null },
      rows: calibration.rows || [],
      reviewLog,
    },
    n1: {
      seed: n1?.seed ?? null,
      pairs,
      analysis: n1Analysis,
    },
    simulatorLogs: logs,
    simulatorBacktest,
  };
}
