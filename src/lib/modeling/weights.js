// 组合赋权：AHP（公开判断矩阵 + 一致性检验）与熵权（样本门槛）以及 α 组合
import { ENTROPY_MIN_POINTS } from './config.js';

export const CRITERIA = [
  {
    id: 'exposure',
    name: '错题暴露度',
    short: '暴露度',
    direction: 'cost',
    desc: '近 60 天该知识点错题数（越小越好）',
  },
  {
    id: 'difficulty',
    name: '难度负荷',
    short: '难度负荷',
    direction: 'cost',
    desc: '该知识点错题的平均 difficulty × stars（越小越好）',
  },
  {
    id: 'retention',
    name: '复盘保持率',
    short: '保持率',
    direction: 'benefit',
    desc: '平滑正确率 (good + 1) / (复盘次数 + 2)（越大越好）',
  },
  {
    id: 'stability',
    name: '复盘稳定性',
    short: '稳定性',
    direction: 'benefit',
    desc: '最近 3 次复盘加权：good=1、fuzzy=0.5、bad=0，越近权重越高（越大越好）',
  },
  {
    id: 'severity',
    name: '错因严重度',
    short: '错因',
    direction: 'cost',
    desc: '高严重度错因（知识盲区/方法不会/概念不清等）的平均严重度（越小越好）',
  },
  {
    id: 'urgency',
    name: '复习紧迫度',
    short: '紧迫度',
    direction: 'cost',
    desc: 'min(2, 距上次复盘天数 / 当前复习间隔)，从未复盘记 1（越小越好）',
  },
];

export const CRITERIA_IDS = CRITERIA.map((item) => item.id);

// 默认优先级（示例口径来自升级建议：保持率 0.30、暴露度 0.22、紧迫度 0.18、稳定性 0.15、难度 0.08、错因 0.07）
export const AHP_BASE_PRIORITIES = {
  exposure: 0.22,
  difficulty: 0.08,
  retention: 0.3,
  stability: 0.15,
  severity: 0.07,
  urgency: 0.18,
};

// Saaty 随机一致性指标 RI
export const RI_TABLE = [0, 0, 0, 0.58, 0.9, 1.12, 1.24, 1.32, 1.41, 1.45, 1.49];

/** 由目标优先级构造完全一致的 6×6 判断矩阵：a_ij = w_i / w_j（CR = 0） */
export function buildDefaultAhpMatrix(priorities = AHP_BASE_PRIORITIES) {
  const ids = CRITERIA_IDS;
  const base = ids.map((id) => Number(priorities[id]) || 0);
  return base.map((wi, i) => base.map((wj, j) => (i === j ? 1 : Number((wi / wj).toFixed(4)))));
}

export function validateAhpMatrix(matrix) {
  if (!Array.isArray(matrix) || matrix.length !== CRITERIA_IDS.length) {
    return { ok: false, error: `判断矩阵应为 ${CRITERIA_IDS.length}×${CRITERIA_IDS.length}` };
  }
  const n = matrix.length;
  for (let i = 0; i < n; i += 1) {
    const row = matrix[i];
    if (!Array.isArray(row) || row.length !== n) {
      return { ok: false, error: '判断矩阵行列数不一致' };
    }
    for (let j = 0; j < n; j += 1) {
      const value = Number(row[j]);
      if (!Number.isFinite(value) || value <= 0) {
        return { ok: false, error: `第 ${i + 1} 行第 ${j + 1} 列必须为正数` };
      }
    }
    if (Math.abs(Number(row[i]) - 1) > 1e-6) {
      return { ok: false, error: `对角线 a_${i + 1}${i + 1} 必须为 1` };
    }
  }
  for (let i = 0; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) {
      const a = Number(matrix[i][j]);
      const b = Number(matrix[j][i]);
      if (Math.abs(a * b - 1) > 1e-3 * Math.max(1, a * b)) {
        return { ok: false, error: `第 ${i + 1} 行第 ${j + 1} 列与对称位置应互为倒数` };
      }
    }
  }
  return { ok: true };
}

/** 对判断矩阵做归一化并强制互反（用于编辑后的清理） */
export function normalizeAhpMatrix(matrix) {
  const n = CRITERIA_IDS.length;
  if (!Array.isArray(matrix) || matrix.length !== n) return buildDefaultAhpMatrix();
  const clean = [];
  for (let i = 0; i < n; i += 1) {
    const row = [];
    for (let j = 0; j < n; j += 1) {
      if (i === j) {
        row.push(1);
      } else if (j > i) {
        const value = Number(matrix[i]?.[j]);
        row.push(Number.isFinite(value) && value > 0 ? Math.min(99, Math.max(0.01, value)) : 1);
      } else {
        row.push(Number((1 / clean[j][i]).toFixed(6)));
      }
    }
    clean.push(row);
  }
  return clean;
}

/**
 * AHP 特征向量法（幂迭代）：
 * 返回权重、λmax、CI、CR；CR < 0.10 才视为可接受。
 */
export function ahpWeights(matrix, { maxIter = 500, tol = 1e-12 } = {}) {
  const validation = validateAhpMatrix(matrix);
  if (!validation.ok) throw new Error(validation.error);
  const n = matrix.length;
  const A = matrix.map((row) => row.map(Number));
  let w = new Array(n).fill(1 / n);
  let lambdaMax = n;
  let iterations = 0;
  for (let iter = 0; iter < maxIter; iter += 1) {
    iterations = iter + 1;
    const next = new Array(n).fill(0);
    for (let i = 0; i < n; i += 1) {
      for (let j = 0; j < n; j += 1) next[i] += A[i][j] * w[j];
    }
    const sum = next.reduce((s, v) => s + v, 0) || 1;
    const normalized = next.map((v) => v / sum);
    const diff = Math.max(...normalized.map((v, i) => Math.abs(v - w[i])));
    w = normalized;
    if (diff < tol) break;
  }
  const Aw = new Array(n).fill(0);
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) Aw[i] += A[i][j] * w[j];
  }
  lambdaMax = Aw.reduce((sum, value, i) => sum + value / w[i], 0) / n;
  const CI = n > 1 ? (lambdaMax - n) / (n - 1) : 0;
  const RI = RI_TABLE[n] ?? null;
  const CR = RI && RI > 0 ? Math.max(0, CI / RI) : null;
  const byId = {};
  CRITERIA_IDS.forEach((id, i) => {
    byId[id] = w[i];
  });
  return {
    n,
    weights: w,
    byId,
    lambdaMax,
    CI,
    CR,
    RI,
    consistent: CR != null && CR < 0.1,
    iterations,
  };
}

/**
 * 熵权法：
 * - 输入为 m×n 的「优先级方向」归一化矩阵（越大越该优先复习）；
 * - 仅当有证据知识点数 m ≥ minAlternatives（默认 8）时启用；
 * - 零方差列剔除后重算权重；全部零方差则不可用。
 */
export function entropyWeights(matrix, options = {}) {
  const { minAlternatives = ENTROPY_MIN_POINTS, criteriaIds = CRITERIA_IDS } = options;
  const rows = Array.isArray(matrix) ? matrix.filter((row) => Array.isArray(row) && row.length) : [];
  const m = rows.length;
  const n = rows[0]?.length || 0;
  if (m < minAlternatives) {
    return {
      enabled: false,
      reason: `有诊断证据的知识点 ${m} 个，少于门槛 ${minAlternatives} 个，熵权未启用（仅用 AHP 权重）`,
      weights: null,
      byId: null,
      entropy: null,
      excluded: [],
      m,
    };
  }
  if (n === 0) {
    return { enabled: false, reason: '没有可用的指标列', weights: null, byId: null, entropy: null, excluded: [], m };
  }
  const k = 1 / Math.log(m);
  const entropy = new Array(n).fill(0);
  const divergence = new Array(n).fill(0);
  const excluded = [];
  for (let j = 0; j < n; j += 1) {
    const col = rows.map((row) => Number(row[j]) || 0);
    const min = Math.min(...col);
    const max = Math.max(...col);
    const sum = col.reduce((s, v) => s + v, 0);
    if (max - min < 1e-12 || sum <= 0) {
      excluded.push({ index: j, id: criteriaIds[j] || `c${j}`, reason: 'zero-variance' });
      continue;
    }
    let e = 0;
    for (let i = 0; i < m; i += 1) {
      const p = col[i] / sum;
      if (p > 0) e += p * Math.log(p);
    }
    e = -k * e;
    entropy[j] = e;
    divergence[j] = Math.max(0, 1 - e);
  }
  const total = divergence.reduce((s, v) => s + v, 0);
  if (total <= 1e-12) {
    return {
      enabled: false,
      reason: '所有指标列均无差异（零方差），熵权不可用，改用 AHP 权重',
      weights: null,
      byId: null,
      entropy: null,
      excluded,
      m,
    };
  }
  const weights = divergence.map((d, j) => (excluded.some((item) => item.index === j) ? 0 : d / total));
  const byId = {};
  criteriaIds.forEach((id, i) => {
    byId[id] = weights[i] ?? 0;
  });
  return {
    enabled: true,
    reason: `有诊断证据的知识点 ${m} 个 ≥ ${minAlternatives}，熵权已启用`,
    weights,
    byId,
    entropy,
    excluded,
    m,
  };
}

/** 组合权重：w = α·w_AHP + (1−α)·w_entropy；熵权未启用时退化为 AHP */
export function combineWeights(ahp, entropy, alpha = 0.5) {
  const a = Math.min(1, Math.max(0, Number.isFinite(Number(alpha)) ? Number(alpha) : 0.5));
  const base = Array.isArray(ahp) ? ahp : ahp?.weights;
  if (!Array.isArray(base) || !base.length) throw new Error('缺少 AHP 权重');
  if (!entropy?.enabled || !Array.isArray(entropy.weights)) {
    const sum = base.reduce((s, v) => s + v, 0) || 1;
    return { weights: base.map((v) => v / sum), usedEntropy: false, alpha: 1 };
  }
  const mixed = base.map((v, i) => a * v + (1 - a) * (entropy.weights[i] || 0));
  const sum = mixed.reduce((s, v) => s + v, 0) || 1;
  return { weights: mixed.map((v) => v / sum), usedEntropy: true, alpha: a };
}
