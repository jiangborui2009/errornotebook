// 诊断 2.0 快照：证据门槛 → 六指标 → AHP/熵权组合赋权 → TOPSIS → 稳定性与新旧对照
import { normalizeModelingSettings } from './config.js';
import { buildKnowledgeIndicators } from './indicators.js';
import { spearmanCorrelation } from './metrics.js';
import { priorityMatrix, topsis } from './topsis.js';
import {
  CRITERIA,
  CRITERIA_IDS,
  ahpWeights,
  buildDefaultAhpMatrix,
  combineWeights,
  entropyWeights,
} from './weights.js';

export const ALPHA_GRID = [0.3, 0.4, 0.5, 0.6, 0.7];

function uniqueSorted(values) {
  return [...new Set(values.map((v) => Number(v.toFixed(4))))].sort((a, b) => a - b);
}

function rankOrder(ordered) {
  const rankMap = {};
  ordered.forEach((item, index) => {
    rankMap[item.id] = index + 1;
  });
  return rankMap;
}

function scoreAtAlpha(rows, matrix, ahp, entropy, alpha) {
  const combined = combineWeights(ahp.weights, entropy, alpha);
  const scored = topsis(matrix, combined.weights);
  const ordered = rows
    .map((row, index) => ({
      id: row.key,
      row,
      c: scored[index].c,
      dPlus: scored[index].dPlus,
      dMinus: scored[index].dMinus,
    }))
    .sort((a, b) => b.c - a.c || a.id.localeCompare(b.id));
  return { alpha, combined, ordered, rankMap: rankOrder(ordered) };
}

function emptySnapshot(base) {
  return {
    ...base,
    rows: base.rows || [],
    candidates: [],
    insufficient: base.rows || [],
    nCandidates: 0,
    ahp: base.ahp || null,
    entropy: base.entropy || null,
    combined: null,
    alphaSnapshots: [],
    topGap: null,
    closeTop: false,
    comparison: { spearman: null, topOverlap: 0, topN: 0, oldTop: [], newTop: [], rows: [] },
  };
}

/**
 * 构建当前快照的诊断结果。所有排序只在「当前有证据的知识点集合」内相对有效。
 */
export function buildDiagnosisSnapshot({ questions = [], modeling = {}, subject = 'all', now = new Date() } = {}) {
  const cfg = normalizeModelingSettings(modeling);
  const filtered = subject && subject !== 'all' ? questions.filter((q) => q.subject === subject) : questions;
  const rows = buildKnowledgeIndicators(filtered, { now, windowDays: cfg.exposureWindowDays });

  // AHP：默认使用由默认优先级生成的公开矩阵；设置里有矩阵时用设置值
  let matrix = Array.isArray(cfg.ahpMatrix) ? cfg.ahpMatrix : buildDefaultAhpMatrix();
  let ahp;
  let ahpError = '';
  try {
    ahp = ahpWeights(matrix);
  } catch (error) {
    ahpError = error?.message || 'AHP 矩阵无效，已回退默认矩阵';
    matrix = buildDefaultAhpMatrix();
    ahp = ahpWeights(matrix);
  }
  const ahpInfo = {
    matrix,
    weights: ahp.weights,
    byId: ahp.byId,
    lambdaMax: ahp.lambdaMax,
    CI: ahp.CI,
    CR: ahp.CR,
    consistent: ahp.consistent,
    error: ahpError,
  };

  const eligible = rows.filter((row) => row.evidence.ok);
  const insufficient = rows.filter((row) => !row.evidence.ok);
  if (!eligible.length) {
    return emptySnapshot({
      subject,
      generatedAt: new Date().toISOString(),
      config: cfg,
      rows,
      insufficient,
      ahp: ahpInfo,
      alpha: cfg.alpha,
    });
  }

  const matrixNorm = priorityMatrix(eligible);
  const entropy = entropyWeights(matrixNorm, { minAlternatives: cfg.entropyMinPoints });
  const alphas = uniqueSorted(entropy.enabled ? [...ALPHA_GRID, cfg.alpha] : [cfg.alpha]);
  const snapshots = alphas.map((alpha) => scoreAtAlpha(eligible, matrixNorm, ahp, entropy, alpha));
  const current = snapshots.find((s) => Math.abs(s.alpha - cfg.alpha) < 1e-9) || snapshots[snapshots.length - 1];

  const normalizedById = {};
  eligible.forEach((row, index) => {
    normalizedById[row.key] = matrixNorm[index];
  });

  const ranked = current.ordered.map((item, index) => {
    const row = item.row;
    const ranks = snapshots.map((s) => s.rankMap[item.id]).filter((v) => v != null);
    const minRank = Math.min(...ranks);
    const maxRank = Math.max(...ranks);
    return {
      ...row,
      c: item.c,
      dPlus: item.dPlus,
      dMinus: item.dMinus,
      rank: index + 1,
      normalized: normalizedById[item.id] || [],
      stability: {
        minRank,
        maxRank,
        across: entropy.enabled ? `α∈[${alphas[0]}, ${alphas[alphas.length - 1]}]` : '熵权未启用',
        sensitive: entropy.enabled && maxRank - minRank > 1,
      },
    };
  });

  const topGap = ranked.length >= 2 ? ranked[0].c - ranked[1].c : null;
  const closeTop = ranked.length >= 2 && topGap < 0.02;

  // 新旧对照：旧公式得分越高越好，新模型 C 越高越该优先
  const oldSorted = [...eligible].sort(
    (a, b) => (100 - (a.oldScore ?? 0)) - (100 - (b.oldScore ?? 0)) || a.key.localeCompare(b.key),
  );
  const oldRankMap = {};
  oldSorted.forEach((row, index) => {
    oldRankMap[row.key] = index + 1;
  });
  const oldPriority = ranked.map((row) => 100 - (row.oldScore ?? 0));
  const newPriority = ranked.map((row) => row.c * 100);
  const spearman = ranked.length >= 2 ? spearmanCorrelation(oldPriority, newPriority) : null;
  const topN = Math.min(5, ranked.length);
  const oldTop = oldSorted.slice(0, topN).map((row) => row.key);
  const newTop = ranked.slice(0, topN).map((row) => row.key);
  const topOverlap = newTop.filter((key) => oldTop.includes(key)).length;
  const comparison = {
    spearman,
    topOverlap,
    topN,
    oldTop,
    newTop,
    rows: ranked.map((row) => ({
      id: row.key,
      subject: row.subject,
      name: row.name,
      oldScore: row.oldScore,
      oldRank: oldRankMap[row.key],
      newRank: row.rank,
      c: row.c,
      change: oldRankMap[row.key] - row.rank,
    })),
  };

  return {
    subject,
    generatedAt: new Date().toISOString(),
    config: cfg,
    rows,
    candidates: ranked,
    insufficient,
    nCandidates: ranked.length,
    ahp: ahpInfo,
    entropy,
    alpha: cfg.alpha,
    combined: current.combined,
    alphaSnapshots: snapshots.map((s) => ({
      alpha: s.alpha,
      weights: s.combined.weights,
      rankMap: s.rankMap,
      closeTop: s.ordered.length >= 2 && s.ordered[0].c - s.ordered[1].c < 0.02,
    })),
    topGap,
    closeTop,
    comparison,
    matrixNorm,
  };
}

export function describeCriteria() {
  return CRITERIA.map((item, index) => ({ ...item, index }));
}

export { CRITERIA, CRITERIA_IDS };
