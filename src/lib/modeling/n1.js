// N1 单被试随机交叉实验（配对二分类）：随机化、精确检验、配对 bootstrap、MDE
// 与 N1实验方案（预注册版本 v1.0）对齐：种子 20260101、同一对来自不同子知识点、7 天延迟变式。
import { N1_SEED } from './config.js';
import { quantile } from './metrics.js';
import { mulberry32 } from './rng.js';

export function emptyN1() {
  return { seed: N1_SEED, pairs: [] };
}

export function normalizeN1(raw) {
  const seed = Number.isFinite(Number(raw?.seed)) ? Math.trunc(Number(raw.seed)) : N1_SEED;
  const pairs = Array.isArray(raw?.pairs)
    ? raw.pairs
        .filter((pair) => pair && typeof pair === 'object')
        .map((pair, index) => ({
          id: pair.id || `n1_${Date.now()}_${index}`,
          index: Number.isFinite(Number(pair.index)) ? Number(pair.index) : index,
          week: Number.isFinite(Number(pair.week)) ? Number(pair.week) : 1,
          q1: {
            code: String(pair.q1?.code || ''),
            knowledge: String(pair.q1?.knowledge || ''),
            difficulty: Number.isFinite(Number(pair.q1?.difficulty)) ? Number(pair.q1.difficulty) : 3,
            type: String(pair.q1?.type || ''),
          },
          q2: {
            code: String(pair.q2?.code || ''),
            knowledge: String(pair.q2?.knowledge || ''),
            difficulty: Number.isFinite(Number(pair.q2?.difficulty)) ? Number(pair.q2.difficulty) : 3,
            type: String(pair.q2?.type || ''),
          },
          z1: Number(pair.z1) === 1 ? 1 : 0,
          randomU: Number.isFinite(Number(pair.randomU)) ? Number(pair.randomU) : null,
          y1: pair.y1 === 0 || pair.y1 === 1 ? pair.y1 : null,
          y2: pair.y2 === 0 || pair.y2 === 1 ? pair.y2 : null,
          note: String(pair.note || ''),
          createdAt: pair.createdAt || new Date().toISOString(),
          updatedAt: pair.updatedAt || pair.createdAt || new Date().toISOString(),
        }))
    : [];
  return { seed, pairs };
}

/**
 * 每一对的分配：用固定种子与配对序号生成确定性的随机数 U，
 * U < 0.5 → (z1, z2) = (1, 0)，否则 (0, 1)。z=1 表示分到 A（主动改错）。
 */
export function pairAllocation(seed = N1_SEED, index = 0) {
  const mixed = (Number(seed) ^ Math.imul((Number(index) + 1) | 0, 0x9e3779b1)) >>> 0;
  const rng = mulberry32(mixed);
  const randomU = rng();
  const z1 = randomU < 0.5 ? 1 : 0;
  return { randomU, z1, z2: 1 - z1 };
}

/** 生成预注册随机化分配表（index = 1..count） */
export function randomizationTable(seed = N1_SEED, count = 40) {
  const rows = [];
  for (let i = 0; i < count; i += 1) {
    rows.push({ index: i, ...pairAllocation(seed, i) });
  }
  return rows;
}

/** 配对合法性检查：不同子知识点；难度差 ≤ 1 */
export function validatePairInput({ knowledge1 = '', knowledge2 = '', difficulty1 = 3, difficulty2 = 3 } = {}) {
  const issues = [];
  if (knowledge1.trim() && knowledge2.trim() && knowledge1.trim() === knowledge2.trim()) {
    issues.push('同一对的两道题必须来自不同子知识点（避免 SUTVA 违背）');
  }
  if (Math.abs(Number(difficulty1) - Number(difficulty2)) > 1) {
    issues.push('同一对两道题的难度差应在 ±1 以内');
  }
  return { ok: issues.length === 0, issues };
}

function pairsToDifferences(pairs = []) {
  const rows = [];
  let missing = 0;
  (pairs || []).forEach((pair) => {
    const y1 = pair?.y1;
    const y2 = pair?.y2;
    if (y1 !== 0 && y1 !== 1) {
      missing += 1;
      return;
    }
    if (y2 !== 0 && y2 !== 1) {
      missing += 1;
      return;
    }
    const z1 = Number(pair.z1) === 1 ? 1 : 0;
    const outcomeA = z1 ? y1 : y2;
    const outcomeB = z1 ? y2 : y1;
    rows.push({ id: pair.id, d: outcomeA - outcomeB, outcomeA, outcomeB });
  });
  return { rows, missing };
}

/** 配对二分类的双侧精确 McNemar 检验 p 值（等价于精确随机化检验） */
export function exactMcNemarP(b, c) {
  const dis = b + c;
  if (dis === 0) return 1;
  const tail = Math.min(b, c);
  let sum = 0;
  let comb = 1;
  for (let j = 0; j <= tail; j += 1) {
    if (j > 0) comb = (comb * (dis - j + 1)) / j;
    sum += comb;
  }
  return Math.min(1, (2 * sum) / 2 ** dis);
}

/** 配对 bootstrap 95% 置信区间（每对作为整体有放回重抽样） */
export function pairedBootstrapCI(differences = [], { B = 10000, seed = N1_SEED, level = 0.95 } = {}) {
  const n = differences.length;
  if (!n) return null;
  const rng = mulberry32((Number(seed) ^ 0x85ebca6b) >>> 0);
  const estimates = new Array(B);
  for (let i = 0; i < B; i += 1) {
    let sum = 0;
    for (let j = 0; j < n; j += 1) {
      sum += differences[Math.floor(rng() * n)];
    }
    estimates[i] = sum / n;
  }
  const alpha = (1 - level) / 2;
  return {
    low: quantile(estimates, alpha),
    high: quantile(estimates, 1 - alpha),
    level,
    B,
    seed,
  };
}

/** 配对二分类设计的近似最小可检测效应 MDE ≈ (z_0.975 + z_0.80)·σ_d / √P */
export function minimumDetectableEffect({ pA = 0.7, pB = 0.5, pairs = 48 } = {}) {
  const qPlus = pA * (1 - pB);
  const qMinus = (1 - pA) * pB;
  const varianceD = Math.max(0, qPlus + qMinus - (qPlus - qMinus) ** 2);
  const sigmaD = Math.sqrt(varianceD);
  const P = Math.max(1, Number(pairs) || 1);
  const mde = ((1.959964 + 0.841621) * sigmaD) / Math.sqrt(P);
  return { qPlus, qMinus, sigmaD, mde, mdePct: mde * 100 };
}

export function mdeTable({ pA = 0.7, pB = 0.5, pairCounts = [40, 48, 60, 80] } = {}) {
  return pairCounts.map((pairs) => ({ pairs, ...minimumDetectableEffect({ pA, pB, pairs }) }));
}

/** Cohen's κ（评分信度）：两位评分者 0/1 或有序档位的一致性 */
export function cohensKappa(rater1 = [], rater2 = []) {
  const n = Math.min(rater1.length, rater2.length);
  if (!n) return null;
  const labels = [...new Set([...rater1.slice(0, n), ...rater2.slice(0, n)])];
  const matrix = labels.map(() => labels.map(() => 0));
  let agree = 0;
  for (let i = 0; i < n; i += 1) {
    const a = labels.indexOf(rater1[i]);
    const b = labels.indexOf(rater2[i]);
    matrix[a][b] += 1;
    if (a === b) agree += 1;
  }
  const po = agree / n;
  const rowSums = matrix.map((row) => row.reduce((s, v) => s + v, 0));
  const colSums = labels.map((_, j) => matrix.reduce((s, row) => s + row[j], 0));
  const pe = rowSums.reduce((sum, rowSum, i) => sum + (rowSum * colSums[i]) / n, 0) / n;
  if (Math.abs(1 - pe) < 1e-12) return null;
  return (po - pe) / (1 - pe);
}

/**
 * 主分析：配对二分类精确随机化检验（McNemar）、风险差 RD、配对 bootstrap CI、
 * 条件优势比 OR 与四格表计数。缺失配对不进入主分析（完整病例分析），单独报告数量。
 */
export function analyzePairedExperiment(pairs = [], options = {}) {
  const { B = 10000, seed = N1_SEED, level = 0.95 } = options;
  const total = Array.isArray(pairs) ? pairs.length : 0;
  const { rows, missing } = pairsToDifferences(pairs);
  const P = rows.length;
  let b = 0;
  let c = 0;
  let both1 = 0;
  let both0 = 0;
  rows.forEach((row) => {
    if (row.outcomeA === 1 && row.outcomeB === 0) b += 1;
    else if (row.outcomeA === 0 && row.outcomeB === 1) c += 1;
    else if (row.outcomeA === 1 && row.outcomeB === 1) both1 += 1;
    else both0 += 1;
  });
  const rd = P ? (b - c) / P : null;
  const rdVariance = P ? Math.max(0, (b + c - (b - c) ** 2 / P) / (P * P)) : null;
  const se = rdVariance != null ? Math.sqrt(rdVariance) : null;
  const pExact = P ? exactMcNemarP(b, c) : null;
  const ci = pairedBootstrapCI(rows.map((row) => row.d), { B, seed, level });
  const oddsRatio = c > 0 ? b / c : (b + 1) / (c + 1);
  return {
    total,
    P,
    missing,
    b,
    c,
    both1,
    both0,
    inconsistent: b + c,
    rd,
    rdPct: rd != null ? rd * 100 : null,
    rdVariance,
    se,
    pExact,
    ci,
    oddsRatio,
    smoothedOr: c === 0,
    rows,
    seed,
    B,
  };
}
