// 复盘结果预测 p_good：只用「预测时点之前」的数据，严格不泄漏未来结果
// 数据少时用分层 Beta 平滑（先验 Beta(1,1)）；累计 ≥30 条复盘后改用岭正则逻辑回归。
import { DAY } from '../format.js';
import { REVIEW_MODEL_VERSION } from './config.js';
import { SEVERITY_SCORE } from './indicators.js';
import { clamp01 } from './metrics.js';

export const PREDICT_FEATURES = ['difficulty', 'stars', 'daysSinceReview', 'lastResult', 'reviewCount', 'mistakeSeverity'];
export const MIN_LOGISTIC_ROWS = 30;
const L2_LAMBDA = 1.0;

export function sigmoid(z) {
  const x = Math.max(-30, Math.min(30, Number(z) || 0));
  return 1 / (1 + Math.exp(-x));
}

function timeOf(value) {
  const t = Date.parse(value || '');
  return Number.isFinite(t) ? t : 0;
}

function numeric(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function priorRecordsOf(question, nowMs) {
  return (question?.reviewRecords || [])
    .filter((record) => record && timeOf(record.at) < nowMs)
    .sort((a, b) => timeOf(a.at) - timeOf(b.at));
}

/**
 * 预测前的特征（全部来自预测时点之前的信息）：
 * - difficulty / stars 归一化到 [−1, 1]
 * - daysSinceReview = min(1, 距上次复盘天数 / 30)，从未复盘记 14 天
 * - lastResult：good=1 / fuzzy=0 / bad=−1 / 从未复盘=0
 * - reviewCount = min(1, ln(1+复盘次数) / 3)
 * - mistakeSeverity = 错因严重度 − 0.5
 */
export function questionFeatures(question, priorRecords = [], atMs = Date.now()) {
  const records = (priorRecords || [])
    .filter((record) => record && timeOf(record.at) < atMs)
    .sort((a, b) => timeOf(a.at) - timeOf(b.at));
  const last = records[records.length - 1];
  const days = last ? Math.max(0, (atMs - timeOf(last.at)) / DAY) : 14;
  const lastValue = last ? (last.result === 'good' ? 1 : last.result === 'fuzzy' ? 0 : -1) : 0;
  const severity = (SEVERITY_SCORE[question?.mistakeType] ?? 0.5) - 0.5;
  return [
    (numeric(question?.difficulty, 3) - 3) / 2,
    (numeric(question?.stars, 3) - 3) / 2,
    Math.min(1, days / 30),
    lastValue,
    Math.min(1, Math.log1p(records.length) / 3),
    severity,
  ];
}

/** 收集所有「预测时点之前」的历史复盘，重建每次复盘前的特征与结果 */
export function collectTrainingRows(questions = [], beforeMs = Date.now()) {
  const rows = [];
  (questions || []).forEach((question) => {
    const records = (question?.reviewRecords || [])
      .filter((record) => record && timeOf(record.at) < beforeMs)
      .sort((a, b) => timeOf(a.at) - timeOf(b.at));
    records.forEach((record, index) => {
      const at = timeOf(record.at);
      rows.push({
        x: questionFeatures(question, records.slice(0, index), at),
        y: record.result === 'good' ? 1 : 0,
        at,
        qid: question.id,
      });
    });
  });
  rows.sort((a, b) => a.at - b.at);
  return rows;
}

function solveLinear(matrix, vector) {
  const n = vector.length;
  const a = matrix.map((row, i) => [...row, vector[i]]);
  for (let col = 0; col < n; col += 1) {
    let pivot = col;
    for (let row = col + 1; row < n; row += 1) {
      if (Math.abs(a[row][col]) > Math.abs(a[pivot][col])) pivot = row;
    }
    if (Math.abs(a[pivot][col]) < 1e-12) continue;
    if (pivot !== col) [a[pivot], a[col]] = [a[col], a[pivot]];
    const div = a[col][col];
    for (let j = col; j <= n; j += 1) a[col][j] /= div;
    for (let row = 0; row < n; row += 1) {
      if (row === col) continue;
      const factor = a[row][col];
      if (!factor) continue;
      for (let j = col; j <= n; j += 1) a[row][j] -= factor * a[col][j];
    }
  }
  return a.map((row) => row[n] || 0);
}

/**
 * 岭正则逻辑回归（牛顿–拉夫逊 / IRLS，纯 JS 实现，确定性）
 * 模型：logit p = b0 + Σ b_j x_j；截距不正则，其余系数 L2 惩罚。
 */
export function fitLogistic(rows = [], { l2 = L2_LAMBDA, maxIter = 25, tol = 1e-8 } = {}) {
  if (!rows.length) return null;
  const d = rows[0].x.length;
  const p = d + 1;
  let beta = new Array(p).fill(0);
  const positives = rows.reduce((sum, row) => sum + row.y, 0);
  beta[0] = Math.log((positives + 0.5) / (rows.length - positives + 0.5));
  let iterations = 0;
  for (let iter = 0; iter < maxIter; iter += 1) {
    iterations = iter + 1;
    const grad = new Array(p).fill(0);
    const hess = Array.from({ length: p }, () => new Array(p).fill(0));
    rows.forEach((row) => {
      let eta = beta[0];
      for (let j = 0; j < d; j += 1) eta += beta[j + 1] * row.x[j];
      const prob = sigmoid(eta);
      const diff = prob - row.y;
      const weight = Math.max(1e-9, prob * (1 - prob));
      grad[0] += diff;
      for (let j = 0; j < d; j += 1) grad[j + 1] += diff * row.x[j];
      hess[0][0] += weight;
      for (let j = 0; j < d; j += 1) {
        const wj = weight * row.x[j];
        hess[0][j + 1] += wj;
        hess[j + 1][0] += wj;
        for (let k = 0; k < d; k += 1) hess[j + 1][k + 1] += wj * row.x[k];
      }
    });
    for (let j = 1; j < p; j += 1) {
      grad[j] += l2 * beta[j];
      hess[j][j] += l2;
    }
    for (let j = 0; j < p; j += 1) hess[j][j] += 1e-8;
    const delta = solveLinear(hess, grad);
    const step = Math.max(...delta.map((v) => Math.abs(v)));
    beta = beta.map((v, j) => v - delta[j]);
    if (!Number.isFinite(step)) break;
    if (step < tol) break;
  }
  return { intercept: beta[0], coefficients: beta.slice(1), beta, features: PREDICT_FEATURES, n: rows.length, iterations };
}

function betaFallback(question, questions, nowMs) {
  const priorOwn = priorRecordsOf(question, nowMs);
  const ownGood = priorOwn.filter((record) => record.result === 'good').length;
  const ownN = priorOwn.length;

  let globalGood = 0;
  let globalN = 0;
  let knowGood = 0;
  let knowN = 0;
  (questions || []).forEach((q) => {
    const isSameKnowledge = q.subject === question.subject && q.knowledge === question.knowledge;
    (q.reviewRecords || []).forEach((record) => {
      if (!record || timeOf(record.at) >= nowMs) return;
      const good = record.result === 'good' ? 1 : 0;
      globalN += 1;
      globalGood += good;
      if (isSameKnowledge) {
        knowN += 1;
        knowGood += good;
      }
    });
  });
  const pGlobal = (globalGood + 1) / (globalN + 2);
  const pKnowledge = (knowGood + 4 * pGlobal) / (knowN + 4);
  const pOwn = (ownGood + 2 * pKnowledge) / (ownN + 2);
  return { p: pOwn, pGlobal, pKnowledge, ownGood, ownN };
}

/**
 * 预测某题下一次复盘达到「已掌握（good）」的概率。
 * @returns {{ p:number, model:string, basis:'beta'|'logistic', predictedAt:string }}
 */
export function predictReviewProbability(question, questions = [], now = new Date()) {
  const nowMs = now instanceof Date ? now.getTime() : Number(now) || Date.now();
  const rows = collectTrainingRows(questions, nowMs);
  const positives = rows.reduce((sum, row) => sum + row.y, 0);
  if (rows.length >= MIN_LOGISTIC_ROWS && positives > 0 && positives < rows.length) {
    const model = fitLogistic(rows);
    if (model) {
      const x = questionFeatures(question, priorRecordsOf(question, nowMs), nowMs);
      let eta = model.intercept;
      for (let j = 0; j < x.length; j += 1) eta += model.coefficients[j] * x[j];
      return {
        p: Math.min(0.98, Math.max(0.02, sigmoid(eta))),
        model: `${REVIEW_MODEL_VERSION}:logistic`,
        basis: 'logistic',
        predictedAt: new Date(nowMs).toISOString(),
        features: x,
      };
    }
  }
  const fallback = betaFallback(question, questions, nowMs);
  return {
    p: Math.min(0.98, Math.max(0.02, clamp01(fallback.p))),
    model: `${REVIEW_MODEL_VERSION}:beta`,
    basis: 'beta',
    predictedAt: new Date(nowMs).toISOString(),
    features: questionFeatures(question, priorRecordsOf(question, nowMs), nowMs),
  };
}

/** 为一批题目批量生成预测（用于今日复盘队列） */
export function predictQueue(questions, queue = [], now = new Date()) {
  const map = {};
  const nowMs = now instanceof Date ? now.getTime() : Number(now) || Date.now();
  queue.forEach((q) => {
    map[q.id] = predictReviewProbability(q, questions, nowMs);
  });
  return map;
}
