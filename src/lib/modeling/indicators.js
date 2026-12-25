// 六指标薄弱点诊断：从错题与复盘记录计算「证据门槛 + 六项指标」
import { KNOWLEDGE } from '../../data/taxonomy.js';
import { DAY, startOfDay } from '../format.js';
import { masteryScore, reviewInterval } from '../stats.js';
import { EVIDENCE_MIN_QUESTIONS, EVIDENCE_MIN_REVIEWS } from './config.js';
import { wilsonInterval, wilsonPercent } from './metrics.js';

export const SEVERITY_SCORE = {
  知识盲区: 1.0,
  方法不会: 0.8,
  概念不清: 0.7,
  审题错误: 0.5,
  计算失误: 0.25,
  粗心: 0.15,
};

export const STABILITY_SCORE = { good: 1, fuzzy: 0.5, bad: 0 };
export const STABILITY_WINDOW = 3;

const KNOWLEDGE_NAME = (() => {
  const map = {};
  Object.entries(KNOWLEDGE).forEach(([subject, items]) => {
    items.forEach((item) => {
      map[`${subject}|${item.id}`] = item.name;
    });
  });
  return map;
})();

export function knowledgeLabel(subject, knowledge, fallback = '') {
  return KNOWLEDGE_NAME[`${subject}|${knowledge}`] || fallback || knowledge || '未分类';
}

function toTime(value) {
  const t = Date.parse(value || '');
  return Number.isFinite(t) ? t : NaN;
}

function urgencyOfQuestion(q, nowMs) {
  if (!q.lastReviewedAt) return 1;
  const last = toTime(q.lastReviewedAt);
  if (!Number.isFinite(last)) return 1;
  const days = Math.max(0, (startOfDay(new Date(nowMs)) - startOfDay(new Date(last))) / DAY);
  const interval = Math.max(1, Number(reviewInterval(q)) || 7);
  return Math.min(2, days / interval);
}

function stabilityOfRecords(records) {
  const recent = records.slice(-STABILITY_WINDOW);
  if (!recent.length) return 0;
  let num = 0;
  let den = 0;
  recent.forEach((record, index) => {
    const weight = index + 1; // 越近权重越高
    const value = STABILITY_SCORE[record.result] ?? 0;
    num += weight * value;
    den += weight;
  });
  return den ? num / den : 0;
}

/**
 * 计算所有知识点的六项指标与证据等级。
 * 证据门槛：错题 < 3 且复盘 < 2 → 证据不足（不参与 TOPSIS 排名）。
 */
export function buildKnowledgeIndicators(questions = [], options = {}) {
  const {
    now = new Date(),
    windowDays = 60,
    minQuestions = EVIDENCE_MIN_QUESTIONS,
    minReviews = EVIDENCE_MIN_REVIEWS,
  } = options;
  const nowMs = now instanceof Date ? now.getTime() : Number(now) || Date.now();
  const cutoff = nowMs - Math.max(1, Number(windowDays) || 60) * DAY;
  const groups = new Map();

  (questions || []).forEach((q) => {
    if (!q || !q.subject || !q.knowledge) return;
    const key = `${q.subject}|${q.knowledge}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(q);
  });

  const rows = [];
  groups.forEach((list, key) => {
    const [subject, knowledge] = key.split('|');
    const name = knowledgeLabel(subject, knowledge, list[0]?.knowledgeName || '');
    const count = list.length;
    const records = list
      .flatMap((q) =>
        (q.reviewRecords || [])
          .filter(Boolean)
          .map((record) => ({ ...record, questionId: q.id })),
      )
      .sort((a, b) => (toTime(a.at) || 0) - (toTime(b.at) || 0));
    const reviews = records.length;
    const good = records.filter((record) => record.result === 'good').length;
    const bad = reviews - good;

    // 1. 错题暴露度：近 60 天新增错题数
    const exposure = list.filter((q) => {
      const t = toTime(q.createdAt);
      return Number.isFinite(t) ? t >= cutoff : true;
    }).length;

    // 2. 难度负荷：平均 difficulty × stars
    const difficultyLoad =
      list.reduce((sum, q) => sum + (Number(q.difficulty) || 3) * (Number(q.stars) || 1), 0) / count;

    // 3. 复盘保持率：(good + 1) / (reviews + 2)
    const retention = (good + 1) / (reviews + 2);

    // 4. 复盘稳定性：最近 3 次加权
    const stability = stabilityOfRecords(records);

    // 5. 错因严重度：平均严重度
    const severity =
      list.reduce((sum, q) => sum + (SEVERITY_SCORE[q.mistakeType] ?? 0.5), 0) / count;

    // 6. 复习紧迫度：min(2, 距上次复盘天数 / 间隔)，从未复盘记 1
    const urgency = list.reduce((sum, q) => sum + urgencyOfQuestion(q, nowMs), 0) / count;

    const wilson = wilsonInterval(good, reviews);
    const evidenceOk = count >= minQuestions || reviews >= minReviews;
    const oldScore = masteryScore(list, good);
    rows.push({
      id: knowledge,
      key,
      subject,
      name,
      count,
      reviews,
      good,
      bad,
      interval: wilsonPercent(good, reviews),
      wilson,
      evidence: {
        ok: evidenceOk,
        label: evidenceOk ? (count >= minQuestions && reviews >= minReviews ? '证据达标' : '达到门槛') : '证据不足',
        note: evidenceOk
          ? `${count} 道错题 · ${reviews} 次复盘`
          : `错题 ${count} 道（<${minQuestions}）且复盘 ${reviews} 次（<${minReviews}），不参与排名`,
        minQuestions,
        minReviews,
      },
      indicators: {
        exposure,
        difficulty: difficultyLoad,
        retention,
        stability,
        severity,
        urgency,
      },
      oldScore,
      oldWeak: oldScore == null ? null : 100 - oldScore,
      mastered: list.filter((q) => q.mastery === 'mastered').length,
      errorTypes: [...new Set(list.map((q) => q.mistakeType).filter(Boolean))],
      questions: list,
    });
  });

  rows.sort((a, b) => (b.oldWeak || 0) - (a.oldWeak || 0) || a.key.localeCompare(b.key));
  return rows;
}
