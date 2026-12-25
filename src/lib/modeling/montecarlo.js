// 考前「提分模拟器」：可注入 seed 的单人版蒙特卡洛（浏览器内毫秒级，纯函数）
import { SIMULATOR_DEFAULT_SEED } from './config.js';
import { clamp01, mean, quantile } from './metrics.js';
import { mulberry32, randomNormal, sampleBeta, sampleBinomial } from './rng.js';

/** 知识点答对概率 θ 的 Beta 后验：Beta(1+good, 1+非good)，n 小时向学科均值收缩 */
export function thetaPosterior(good = 0, nonGood = 0, options = {}) {
  const { subjectPriorRate = 0.5, strength = 4, priorAlpha = 1, priorBeta = 1 } = options;
  const mu = clamp01(subjectPriorRate);
  const g = Math.max(0, Number(good) || 0);
  const b = Math.max(0, Number(nonGood) || 0);
  const alpha = priorAlpha + g + strength * mu;
  const beta = priorBeta + b + strength * (1 - mu);
  return { alpha, beta, mean: alpha / (alpha + beta), good: g, nonGood: b, reviews: g + b };
}

/**
 * 把诊断行转换为模拟器的知识点列表（默认只纳入达到证据门槛的知识点；q_k 平均分配）。
 * 每个知识点带权重 weight、后验 alpha/beta 与后验均值 theta。
 */
export function buildSimulatorPoints(rows = [], { includeInsufficient = false, hoursPerPoint = 1 } = {}) {
  const list = (rows || []).filter((row) => includeInsufficient || row.evidence?.ok !== false);
  if (!list.length) return [];
  const totalGood = list.reduce((sum, row) => sum + (Number(row.good) || 0), 0);
  const totalReviews = list.reduce((sum, row) => sum + (Number(row.reviews) || 0), 0);
  const subjectPriorRate = (totalGood + 1) / (totalReviews + 2);
  const weight = 1 / list.length;
  return list.map((row) => {
    const reviews = Number(row.reviews) || 0;
    const good = Number(row.good) || 0;
    const posterior = thetaPosterior(good, Math.max(0, reviews - good), { subjectPriorRate });
    return {
      id: row.key || row.id,
      name: row.name,
      subject: row.subject,
      weight,
      alpha: posterior.alpha,
      beta: posterior.beta,
      theta: posterior.mean,
      good,
      reviews,
      severity: row.indicators?.severity ?? 0.5,
      urgency: row.indicators?.urgency ?? 1,
      hours: Number(row.hours) > 0 ? Number(row.hours) : hoursPerPoint,
    };
  });
}

function normalizePointWeights(points) {
  const raw = points.map((point) => Math.max(0, Number(point.weight ?? 1)));
  const sum = raw.reduce((total, value) => total + value, 0);
  return points.map((point, index) => ({
    ...point,
    weight: sum > 0 ? raw[index] / sum : 1 / points.length,
  }));
}

function sortedQuantile(sorted, q) {
  if (!sorted.length) return null;
  const pos = Math.min(1, Math.max(0, q)) * (sorted.length - 1);
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

function numberOrNull(value) {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/**
 * 模拟一场考试：
 * 1) 按 q_k 多项分布抽各知识点题量 m_k（总题量固定）；
 * 2) 对每个知识点抽 θ_k ~ Beta(a_k, b_k)，再抽 正确数 ~ Binomial(m_k, θ_k)；
 * 3) 按每题等分值累加得到分数（可选叠加粗心/时间等效噪声 σ）；
 * 4) 重复 N 次（固定 seed 可复现）。
 */
export function simulateExam(points = [], options = {}) {
  if (!Array.isArray(points) || !points.length) throw new Error('模拟需要至少 1 个知识点');
  const normalized = normalizePointWeights(points);
  const totalQuestions = Math.max(1, Math.round(Number(options.totalQuestions) || 20));
  const fullScore = Number(options.fullScore) > 0 ? Number(options.fullScore) : 150;
  const n = Math.max(1, Math.round(Number(options.n) || 10000));
  const seed = Number.isFinite(Number(options.seed)) ? Math.trunc(Number(options.seed)) : SIMULATOR_DEFAULT_SEED;
  const sigma = Math.max(0, Number(options.sigma) || 0);
  const targetScore = numberOrNull(options.targetScore);
  const rng = mulberry32(seed);
  const k = normalized.length;
  const weights = normalized.map((point) => point.weight);
  const alphas = normalized.map((point) => Math.max(1e-6, Number(point.alpha) || 1));
  const betas = normalized.map((point) => Math.max(1e-6, Number(point.beta) || 1));
  const scores = new Array(n);

  for (let sim = 0; sim < n; sim += 1) {
    let remaining = totalQuestions;
    let remainingProb = 1;
    let correct = 0;
    for (let j = 0; j < k; j += 1) {
      if (remaining <= 0) break;
      let m;
      if (j === k - 1) {
        m = remaining;
      } else {
        const prob = remainingProb > 1e-12 ? Math.min(1, Math.max(0, weights[j] / remainingProb)) : 0;
        m = sampleBinomial(rng, remaining, prob);
        remainingProb = Math.max(1e-12, remainingProb - weights[j]);
        remaining -= m;
      }
      if (m > 0) {
        const theta = sampleBeta(rng, alphas[j], betas[j]);
        correct += sampleBinomial(rng, m, theta);
      }
    }
    let score = (fullScore * correct) / totalQuestions;
    if (sigma > 0) score += randomNormal(rng) * sigma;
    scores[sim] = Math.min(fullScore, Math.max(0, score));
  }

  const sorted = [...scores].sort((a, b) => a - b);
  const avg = scores.reduce((sum, value) => sum + value, 0) / n;
  const variance = n > 1 ? scores.reduce((sum, value) => sum + (value - avg) ** 2, 0) / (n - 1) : 0;
  const bins = Math.max(4, Math.round(Number(options.histogramBins) || 10));
  const binWidth = fullScore / bins;
  const histogram = Array.from({ length: bins }, (_, index) => ({
    index,
    lo: index * binWidth,
    hi: (index + 1) * binWidth,
    count: 0,
  }));
  scores.forEach((score) => {
    const idx = Math.min(bins - 1, Math.max(0, Math.floor(score / binWidth)));
    histogram[idx].count += 1;
  });
  const probTarget =
    targetScore != null && n > 0 ? sorted.filter((score) => score >= targetScore).length / n : null;

  const result = {
    n,
    seed,
    mean: avg,
    sd: Math.sqrt(variance),
    min: sorted[0],
    max: sorted[n - 1],
    p10: sortedQuantile(sorted, 0.1),
    p25: sortedQuantile(sorted, 0.25),
    p50: sortedQuantile(sorted, 0.5),
    p75: sortedQuantile(sorted, 0.75),
    p90: sortedQuantile(sorted, 0.9),
    targetScore,
    probTarget,
    histogram,
    totalQuestions,
    fullScore,
    pointsCount: k,
  };
  if (options.returnScores) result.scores = scores;
  return result;
}

/**
 * 边际价值：对每个知识点，把 θ 提升一档（默认 +0.15，上限 0.98）后，
 * 用相同随机种子（共同随机数）重算分数差 → E[提分]、区间与「每小时期望提分」。
 */
export function marginalValues(points = [], options = {}) {
  if (!Array.isArray(points) || !points.length) return { baseline: null, values: [] };
  const normalized = normalizePointWeights(points);
  const fullN = Math.max(1, Math.round(Number(options.n) || 10000));
  const n = Math.max(200, Math.min(fullN, Math.round(Number(options.marginalN) || 4000)));
  const delta = Number.isFinite(Number(options.improveDelta)) ? Number(options.improveDelta) : 0.15;
  const hoursDefault = Number(options.hoursPerPoint) > 0 ? Number(options.hoursPerPoint) : 1;
  const baseOptions = { ...options, n, returnScores: true };
  const baseline = simulateExam(normalized, baseOptions);
  const values = normalized.map((point, index) => {
    const alpha = Math.max(1e-6, Number(point.alpha) || 1);
    const beta = Math.max(1e-6, Number(point.beta) || 1);
    const concentration = alpha + beta;
    const currentTheta = alpha / concentration;
    const improvedTheta = Math.min(0.98, currentTheta + delta);
    const improved = normalized.map((item, idx) =>
      idx === index
        ? { ...item, alpha: improvedTheta * concentration, beta: (1 - improvedTheta) * concentration }
        : item,
    );
    const sim = simulateExam(improved, baseOptions);
    const diffs = sim.scores.map((score, i) => score - baseline.scores[i]);
    const deltaMean = mean(diffs) ?? 0;
    const hours = Number(point.hours) > 0 ? Number(point.hours) : hoursDefault;
    return {
      id: point.id,
      name: point.name,
      currentTheta,
      improvedTheta,
      deltaMean,
      ciLow: quantile(diffs, 0.05),
      ciHigh: quantile(diffs, 0.95),
      hours,
      perHour: deltaMean / Math.max(0.01, hours),
      weight: point.weight,
    };
  });
  values.sort((a, b) => b.perHour - a.perHour || String(a.name).localeCompare(String(b.name)));
  const { scores, ...baselineSummary } = baseline;
  return { baseline: baselineSummary, values, delta, marginalN: n, hoursPerPoint: hoursDefault };
}

/** 在时间预算约束下的贪心 7 天计划（仅当模拟器通过回测门槛后才作为主推荐依据） */
export function buildSevenDayPlan(values = [], options = {}) {
  const days = Math.max(1, Math.round(Number(options.days) || 7));
  const budgetMinutesPerDay = Math.max(10, Number(options.budgetMinutesPerDay) || 60);
  const minutesPerPoint = Math.max(5, Number(options.minutesPerPoint) || 30);
  const slotsPerDay = Math.max(1, Math.floor(budgetMinutesPerDay / minutesPerPoint));
  const queue = [...values].sort((a, b) => b.perHour - a.perHour || String(a.name).localeCompare(String(b.name)));
  const plan = [];
  let cursor = 0;
  for (let day = 1; day <= days; day += 1) {
    const items = [];
    while (items.length < slotsPerDay && cursor < queue.length) {
      items.push(queue[cursor]);
      cursor += 1;
    }
    plan.push({ day, items });
  }
  return {
    days: plan,
    slotsPerDay,
    scheduled: cursor,
    totalExpectedGain: plan.flatMap((d) => d.items).reduce((sum, item) => sum + item.deltaMean, 0),
    budgetMinutesPerDay,
    minutesPerPoint,
  };
}
