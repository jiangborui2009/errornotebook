// 1.11 数学建模框架：默认配置与版本常量（纯数据，无依赖）

export const MODELING_VERSION = 'shiyi-modeling-v1.11';
export const REVIEW_MODEL_VERSION = 'review-predict-v1';
export const N1_SEED = 20260101;
export const SIMULATOR_DEFAULT_SEED = 20260101;

export const EVIDENCE_MIN_QUESTIONS = 3;
export const EVIDENCE_MIN_REVIEWS = 2;
export const ENTROPY_MIN_POINTS = 8;

export const DEFAULT_MODELING = {
  // 组合赋权 α：w = α·w_AHP + (1−α)·w_熵权
  alpha: 0.5,
  alphaRange: [0.3, 0.7],
  // 熵权只在「有诊断证据的知识点 ≥ 8 个」时启用
  entropyMinPoints: ENTROPY_MIN_POINTS,
  // 错题暴露度统计窗口（天）
  exposureWindowDays: 60,
  // null 表示使用默认 AHP 判断矩阵（由默认优先级生成）
  ahpMatrix: null,
  simulator: {
    subject: 'math',
    examName: '',
    totalQuestions: 20,
    fullScore: 150,
    targetScore: '',
    improveDelta: 0.15,
    sigma: 3,
    n: 10000,
    seed: SIMULATOR_DEFAULT_SEED,
    budgetMinutesPerDay: 60,
    minutesPerPoint: 30,
  },
};

export function normalizeModelingSettings(stored = {}) {
  const raw = stored && typeof stored === 'object' ? stored : {};
  const simulator = { ...DEFAULT_MODELING.simulator, ...(raw.simulator || {}) };
  const alphaNum = Number(raw.alpha);
  return {
    ...DEFAULT_MODELING,
    ...raw,
    alpha: Number.isFinite(alphaNum) ? Math.min(1, Math.max(0, alphaNum)) : DEFAULT_MODELING.alpha,
    entropyMinPoints: Number(raw.entropyMinPoints) > 0 ? Math.round(Number(raw.entropyMinPoints)) : DEFAULT_MODELING.entropyMinPoints,
    exposureWindowDays: Number(raw.exposureWindowDays) > 0 ? Math.round(Number(raw.exposureWindowDays)) : DEFAULT_MODELING.exposureWindowDays,
    ahpMatrix: Array.isArray(raw.ahpMatrix) ? raw.ahpMatrix : null,
    simulator: {
      ...simulator,
      totalQuestions: Math.max(1, Math.round(Number(simulator.totalQuestions) || DEFAULT_MODELING.simulator.totalQuestions)),
      fullScore: Number(simulator.fullScore) > 0 ? Number(simulator.fullScore) : DEFAULT_MODELING.simulator.fullScore,
      n: Math.max(100, Math.round(Number(simulator.n) || DEFAULT_MODELING.simulator.n)),
      seed: Number.isFinite(Number(simulator.seed)) ? Math.trunc(Number(simulator.seed)) : SIMULATOR_DEFAULT_SEED,
      improveDelta: Number.isFinite(Number(simulator.improveDelta)) ? Number(simulator.improveDelta) : DEFAULT_MODELING.simulator.improveDelta,
      sigma: Number.isFinite(Number(simulator.sigma)) ? Math.max(0, Number(simulator.sigma)) : DEFAULT_MODELING.simulator.sigma,
      budgetMinutesPerDay: Math.max(10, Number(simulator.budgetMinutesPerDay) || DEFAULT_MODELING.simulator.budgetMinutesPerDay),
      minutesPerPoint: Math.max(5, Number(simulator.minutesPerPoint) || DEFAULT_MODELING.simulator.minutesPerPoint),
    },
  };
}
