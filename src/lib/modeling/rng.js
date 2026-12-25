// 可复现随机数：固定 seed 的 RNG 与 Beta / 二项 / 正态采样（全部纯函数）

/** mulberry32：32 位种子的确定性伪随机数发生器 */
export function mulberry32(seed) {
  let a = (Number(seed) >>> 0) || 1;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a 32 位哈希：把任意字符串/对象映射为确定性种子 */
export function hashSeed(input) {
  const text = typeof input === 'string' ? input : JSON.stringify(input);
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function randomNormal(rng) {
  const u1 = Math.max(rng(), 1e-12);
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

/** Marsaglia–Tsang 方法采样 Gamma(shape, scale)，shape 可为任意正数 */
export function sampleGamma(rng, shape, scale = 1) {
  const a = Number(shape);
  if (!(a > 0)) return 0;
  if (a < 1) {
    const u = Math.max(rng(), 1e-12);
    return sampleGamma(rng, a + 1, scale) * Math.pow(u, 1 / a);
  }
  const d = a - 1 / 3;
  const c = 1 / Math.sqrt(9 * d);
  for (let attempt = 0; attempt < 1000; attempt += 1) {
    let x;
    let v;
    do {
      x = randomNormal(rng);
      v = 1 + c * x;
    } while (v <= 0);
    v = v * v * v;
    const u = rng();
    if (u < 1 - 0.0331 * x * x * x * x) return d * v * scale;
    if (Math.log(Math.max(u, 1e-12)) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v * scale;
  }
  return d * scale;
}

/** Beta(alpha, beta) 采样（alpha、beta > 0） */
export function sampleBeta(rng, alpha, beta) {
  const a = Math.max(1e-6, Number(alpha) || 1);
  const b = Math.max(1e-6, Number(beta) || 1);
  const x = sampleGamma(rng, a);
  const y = sampleGamma(rng, b);
  const sum = x + y;
  if (!(sum > 0)) return a / (a + b);
  return x / sum;
}

/** 二项分布采样（逐次伯努利；本题量下足够快） */
export function sampleBinomial(rng, n, p) {
  const count = Math.max(0, Math.round(Number(n) || 0));
  const prob = Math.min(1, Math.max(0, Number(p) || 0));
  if (count <= 0 || prob <= 0) return 0;
  if (prob >= 1) return count;
  let success = 0;
  for (let i = 0; i < count; i += 1) {
    if (rng() < prob) success += 1;
  }
  return success;
}
