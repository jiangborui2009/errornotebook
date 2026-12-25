// TOPSIS：把六项指标统一成「越该优先复习」方向后，在同一快照内计算贴近度 C
import { CRITERIA, CRITERIA_IDS } from './weights.js';

/**
 * 优先级方向归一化矩阵（min–max）：
 * - cost 指标（暴露度/难度/错因/紧迫度）：原始越大越该优先 → (x−min)/(max−min)
 * - benefit 指标（保持率/稳定性）：原始越大越好 → (max−x)/(max−min)
 * 因此矩阵中每列都是「越大 = 越该优先复习」。零方差列全部记 0。
 */
export function priorityMatrix(rows = []) {
  if (!rows.length) return [];
  const raw = rows.map((row) => CRITERIA_IDS.map((id) => Number(row.indicators?.[id]) || 0));
  const ranges = CRITERIA_IDS.map((id, j) => {
    const col = raw.map((r) => r[j]);
    return { min: Math.min(...col), max: Math.max(...col), direction: CRITERIA[j].direction };
  });
  return raw.map((r) =>
    r.map((value, j) => {
      const { min, max, direction } = ranges[j];
      if (max - min < 1e-12) return 0;
      return direction === 'cost' ? (value - min) / (max - min) : (max - value) / (max - min);
    }),
  );
}

/**
 * TOPSIS 贴近度：
 * @param {number[][]} matrix 优先级方向归一化矩阵（m×n，越大越优先）
 * @param {number[]} weights 组合权重（长度 n）
 * 返回与输入行顺序一致的 [{ dPlus, dMinus, c }]；C = D−/(D+ + D−)，越高越该优先复习。
 */
export function topsis(matrix = [], weights = []) {
  const m = matrix.length;
  if (!m) return [];
  const n = matrix[0]?.length || 0;
  if (m === 1) return [{ dPlus: 0, dMinus: 0, c: 1 }];
  const w = Array.from({ length: n }, (_, j) => Math.max(0, Number(weights?.[j]) || 0));
  // 向量归一化
  const norms = new Array(n).fill(0);
  for (let j = 0; j < n; j += 1) {
    let sum = 0;
    for (let i = 0; i < m; i += 1) sum += (Number(matrix[i]?.[j]) || 0) ** 2;
    norms[j] = Math.sqrt(sum);
  }
  const weighted = matrix.map((row) =>
    row.map((value, j) => (norms[j] > 0 ? (w[j] * (Number(value) || 0)) / norms[j] : 0)),
  );
  const idealBest = new Array(n).fill(-Infinity);
  const idealWorst = new Array(n).fill(Infinity);
  for (let j = 0; j < n; j += 1) {
    for (let i = 0; i < m; i += 1) {
      idealBest[j] = Math.max(idealBest[j], weighted[i][j]);
      idealWorst[j] = Math.min(idealWorst[j], weighted[i][j]);
    }
  }
  return weighted.map((row) => {
    let dPlus = 0;
    let dMinus = 0;
    for (let j = 0; j < n; j += 1) {
      dPlus += (row[j] - idealBest[j]) ** 2;
      dMinus += (row[j] - idealWorst[j]) ** 2;
    }
    dPlus = Math.sqrt(dPlus);
    dMinus = Math.sqrt(dMinus);
    const denom = dPlus + dMinus;
    return { dPlus, dMinus, c: denom > 0 ? dMinus / denom : 0.5 };
  });
}
