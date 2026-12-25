// 不确定性、预测校准与排序相关的基础统计量（全部纯函数）

export function clamp01(x) {
  const n = Number(x);
  if (!Number.isFinite(n)) return 0;
  return Math.min(1, Math.max(0, n));
}

/**
 * Wilson 二项比例置信区间（默认 95%，z=1.96）。
 * n=0 时返回 null，不伪造比例。
 */
export function wilsonInterval(k, n, z = 1.96) {
  const successes = Math.max(0, Math.round(Number(k) || 0));
  const total = Math.max(0, Math.round(Number(n) || 0));
  if (total <= 0) return null;
  const safeK = Math.min(successes, total);
  const p = safeK / total;
  const z2 = z * z;
  const denom = 1 + z2 / total;
  const center = (p + z2 / (2 * total)) / denom;
  const margin = (z * Math.sqrt((p * (1 - p)) / total + z2 / (4 * total * total))) / denom;
  return {
    k: safeK,
    n: total,
    rate: p,
    low: clamp01(center - margin),
    high: clamp01(center + margin),
    center,
    margin,
  };
}

/** 百分比展示用：{ rate, low, high, n, k }（均为 0–100 的整数） */
export function wilsonPercent(k, n, z = 1.96) {
  const w = wilsonInterval(k, n, z);
  if (!w) return null;
  return {
    k: w.k,
    n: w.n,
    rate: Math.round(w.rate * 100),
    low: Math.round(w.low * 100),
    high: Math.round(w.high * 100),
  };
}

/** Beta 后验：Beta(priorAlpha + good, priorBeta + bad) */
export function betaPosterior(good = 0, bad = 0, priorAlpha = 1, priorBeta = 1) {
  const g = Math.max(0, Number(good) || 0);
  const b = Math.max(0, Number(bad) || 0);
  const alpha = Math.max(1e-9, Number(priorAlpha) + g);
  const beta = Math.max(1e-9, Number(priorBeta) + b);
  const total = alpha + beta;
  return {
    alpha,
    beta,
    mean: alpha / total,
    variance: (alpha * beta) / (total * total * (total + 1)),
    sd: Math.sqrt((alpha * beta) / (total * total * (total + 1))),
    good: g,
    bad: b,
  };
}

/** 把 {p, y} 列表清洗为 0–1 数值（y 以 0.5 为界二值化） */
export function normalizePairs(pairs) {
  return (Array.isArray(pairs) ? pairs : [])
    .map((item) => {
      if (!item) return null;
      const p = Number(item.p);
      const y = Number(item.y);
      if (!Number.isFinite(p) || !Number.isFinite(y)) return null;
      return { p: clamp01(p), y: y >= 0.5 ? 1 : 0 };
    })
    .filter(Boolean);
}

export function mean(values) {
  const list = (Array.isArray(values) ? values : []).map(Number).filter(Number.isFinite);
  if (!list.length) return null;
  return list.reduce((sum, v) => sum + v, 0) / list.length;
}

export function variance(values) {
  const list = (Array.isArray(values) ? values : []).map(Number).filter(Number.isFinite);
  if (list.length < 2) return null;
  const m = mean(list);
  return list.reduce((sum, v) => sum + (v - m) ** 2, 0) / (list.length - 1);
}

/** Brier 分数：mean((p − y)²)，越低越好 */
export function brierScore(pairs) {
  const rows = normalizePairs(pairs);
  if (!rows.length) return null;
  return rows.reduce((sum, row) => sum + (row.p - row.y) ** 2, 0) / rows.length;
}

/** 对数损失：−mean[y·ln p̃ + (1−y)·ln(1−p̃)]，p̃ 截断到 [eps, 1−eps]（预注册 eps=0.01） */
export function logLoss(pairs, eps = 0.01) {
  const rows = normalizePairs(pairs);
  if (!rows.length) return null;
  const clipped = rows.map((row) => ({ p: Math.min(1 - eps, Math.max(eps, row.p)), y: row.y }));
  return -clipped.reduce((sum, row) => sum + (row.y * Math.log(row.p) + (1 - row.y) * Math.log(1 - row.p)), 0) / clipped.length;
}

export const DEFAULT_BUCKET_EDGES = [0, 0.2, 0.4, 0.6, 0.8, 1];

/** 等宽校准分桶：[0,0.2), … , [0.8,1] */
export function calibrationBuckets(pairs, edges = DEFAULT_BUCKET_EDGES) {
  const rows = normalizePairs(pairs);
  const bounds = Array.isArray(edges) && edges.length >= 2 ? edges : DEFAULT_BUCKET_EDGES;
  const buckets = [];
  for (let i = 0; i < bounds.length - 1; i += 1) {
    buckets.push({
      index: i,
      lo: bounds[i],
      hi: bounds[i + 1],
      n: 0,
      good: 0,
      sumP: 0,
      meanP: null,
      rate: null,
      gap: null,
    });
  }
  rows.forEach((row) => {
    let idx = buckets.length - 1;
    for (let i = 0; i < buckets.length - 1; i += 1) {
      if (row.p < bounds[i + 1]) {
        idx = i;
        break;
      }
    }
    const bucket = buckets[idx];
    bucket.n += 1;
    bucket.good += row.y;
    bucket.sumP += row.p;
  });
  buckets.forEach((bucket) => {
    bucket.meanP = bucket.n ? bucket.sumP / bucket.n : null;
    bucket.rate = bucket.n ? bucket.good / bucket.n : null;
    bucket.gap = bucket.n ? Math.abs(bucket.rate - bucket.meanP) : null;
  });
  return buckets;
}

/** 期望校准误差 ECE = Σ (n_b/n)·|Ȳ_b − p̄_b| */
export function expectedCalibrationError(pairs, edges = DEFAULT_BUCKET_EDGES) {
  const rows = normalizePairs(pairs);
  const total = rows.length;
  if (!total) return null;
  const buckets = calibrationBuckets(rows, edges);
  return buckets.reduce((sum, bucket) => sum + (bucket.n / total) * (bucket.gap || 0), 0);
}

/** Brier 技巧分数 BSS = 1 − BS / BS_ref（>0 表示优于参考基线） */
export function brierSkillScore(bs, reference) {
  if (!Number.isFinite(bs) || !Number.isFinite(reference) || reference <= 0) return null;
  return 1 - bs / reference;
}

/** 线性插值分位数（q ∈ [0,1]） */
export function quantile(values, q) {
  const list = (Array.isArray(values) ? values : []).map(Number).filter(Number.isFinite).sort((a, b) => a - b);
  if (!list.length) return null;
  const pos = Math.min(1, Math.max(0, q)) * (list.length - 1);
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return list[lo];
  return list[lo] + (list[hi] - list[lo]) * (pos - lo);
}

/** 平均秩（并列取平均），用于 Spearman 相关 */
export function averageRanks(values) {
  const list = values.map((v, index) => ({ value: Number(v), index }));
  const sorted = [...list].sort((a, b) => a.value - b.value);
  const ranks = new Array(list.length).fill(0);
  let i = 0;
  while (i < sorted.length) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1].value === sorted[i].value) j += 1;
    const avg = (i + j) / 2 + 1;
    for (let k = i; k <= j; k += 1) ranks[sorted[k].index] = avg;
    i = j + 1;
  }
  return ranks;
}

export function pearsonCorrelation(a, b) {
  const n = Math.min(a.length, b.length);
  if (n < 2) return null;
  const ma = mean(a.slice(0, n));
  const mb = mean(b.slice(0, n));
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < n; i += 1) {
    const xa = a[i] - ma;
    const xb = b[i] - mb;
    num += xa * xb;
    da += xa * xa;
    db += xb * xb;
  }
  if (da <= 0 || db <= 0) return null;
  return num / Math.sqrt(da * db);
}

export function spearmanCorrelation(a, b) {
  const n = Math.min(a.length, b.length);
  if (n < 2) return null;
  return pearsonCorrelation(averageRanks(a.slice(0, n)), averageRanks(b.slice(0, n)));
}

export function formatPercent(value, digits = 0) {
  if (value == null || !Number.isFinite(Number(value))) return '—';
  return `${(Number(value) * 100).toFixed(digits)}%`;
}

export function formatNumber(value, digits = 3) {
  if (value == null || !Number.isFinite(Number(value))) return '—';
  return Number(value).toFixed(digits);
}
