import { KNOWLEDGE, SUBJECTS } from '../data/taxonomy.js';
import { DEFAULT_FULL_MARKS, examType } from '../data/exams.js';
import { DAY, clamp, formatDate, startOfDay, weekLabel } from './format.js';
import { wilsonPercent } from './modeling/metrics.js';

const MASTERY_FACTOR = { new: 1, shaky: 0.82, mastered: 0.32 };
const ERROR_WEIGHT = {
  计算失误: 0.2,
  概念不清: 1.1,
  审题错误: 0.7,
  方法不会: 1.2,
  粗心: 0.2,
  知识盲区: 1.6,
};

export function questionWeight(q) {
  const factor = MASTERY_FACTOR[q.mastery] ?? 1;
  const base =
    3 + Number(q.difficulty || 3) * 1.7 + Number(q.stars || 1) * 1.4 + (ERROR_WEIGHT[q.mistakeType] || 0.5);
  return base * factor;
}

export function masteryScore(questions, goodReviews = 0) {
  if (!questions.length) return null;
  const penalty = questions.reduce((sum, q) => sum + questionWeight(q), 0);
  const averagePenalty = penalty / questions.length;
  // 题目越多，样本风险越高；用平均错误权重避免“题多就一定更差”。
  const volumeRisk = Math.min(12, Math.max(0, questions.length - 1) * 2);
  const reviewBoost = Math.min(10, goodReviews * 1.6);
  return Math.round(clamp(100 - averagePenalty * 2.15 - volumeRisk + reviewBoost, 24, 98));
}

export function masteryTone(score) {
  if (score == null) return 'unknown';
  if (score >= 85) return 'good';
  if (score >= 70) return 'fair';
  if (score >= 55) return 'weak';
  return 'danger';
}

export function masteryLabel(score) {
  if (score == null) return '未诊断';
  if (score >= 85) return '稳固';
  if (score >= 70) return '基本掌握';
  if (score >= 55) return '待加强';
  return '薄弱';
}

export function reviewInterval(q) {
  const base = [14, 10, 7, 4, 2][clamp(Number(q.stars || 3), 1, 5) - 1] || 7;
  if (q.mastery === 'mastered') return Math.round(base * 1.8);
  if (q.mastery === 'shaky') return Math.round(base * 0.8);
  return base;
}

export function nextReviewDate(q) {
  if (!q.lastReviewedAt) return null;
  return new Date(new Date(q.lastReviewedAt).getTime() + reviewInterval(q) * DAY);
}

export function isDue(q, now = new Date()) {
  if (!q.lastReviewedAt) return true;
  return nextReviewDate(q) <= now;
}

export function daysOverdue(q, now = new Date()) {
  if (!q.lastReviewedAt) return 999;
  return Math.floor((startOfDay(now) - startOfDay(nextReviewDate(q))) / DAY);
}

export function dueQuestions(questions) {
  return questions
    .filter((q) => isDue(q))
    .sort((a, b) => {
      if (b.stars !== a.stars) return b.stars - a.stars;
      if (b.difficulty !== a.difficulty) return b.difficulty - a.difficulty;
      if (!a.lastReviewedAt && !b.lastReviewedAt) {
        return new Date(a.createdAt) - new Date(b.createdAt);
      }
      return (a.lastReviewedAt ? new Date(a.lastReviewedAt) : 0) - (b.lastReviewedAt ? new Date(b.lastReviewedAt) : 0);
    });
}

export function upcomingQuestions(questions, limit = 12) {
  const now = new Date();
  return questions
    .filter((q) => q.lastReviewedAt && !isDue(q, now))
    .map((q) => ({ ...q, nextAt: nextReviewDate(q) }))
    .sort((a, b) => a.nextAt - b.nextAt)
    .slice(0, limit);
}

export function knowledgeStats(questions) {
  const rows = [];
  Object.entries(KNOWLEDGE).forEach(([subject, items]) => {
    items.forEach((item) => {
      const list = questions.filter((q) => q.subject === subject && q.knowledge === item.id);
      if (!list.length) return;
      const reviews = list.flatMap((q) => q.reviewRecords || []);
      const good = reviews.filter((r) => r.result === 'good').length;
      const score = masteryScore(list, good);
      const evidenceOk = list.length >= 3 || reviews.length >= 2;
      rows.push({
        subject,
        id: item.id,
        name: item.name,
        count: list.length,
        score,
        weak: 100 - score,
        mastered: list.filter((q) => q.mastery === 'mastered').length,
        reviewed: list.filter((q) => q.reviewCount > 0).length,
        errorTypes: [...new Set(list.map((q) => q.mistakeType))],
        questions: list,
        // 1.11：样本量与不确定性（证据不足不给强结论）
        reviews: reviews.length,
        good,
        accuracy: reviews.length ? good / reviews.length : null,
        accuracyInterval: wilsonPercent(good, reviews.length),
        evidence: {
          ok: evidenceOk,
          label: evidenceOk ? '达到门槛' : '证据不足',
          note: evidenceOk ? `${list.length} 题 · ${reviews.length} 次复盘` : `仅 ${list.length} 题 / ${reviews.length} 次复盘`,
        },
      });
    });
  });
  return rows.sort((a, b) => b.weak - a.weak);
}

export function subjectStats(questions, subjects = SUBJECTS) {
  return subjects.map((subject) => {
    const list = questions.filter((q) => q.subject === subject.id);
    const reviews = list.flatMap((q) => q.reviewRecords || []);
    const good = reviews.filter((r) => r.result === 'good').length;
    const score = masteryScore(list, good);
    return {
      ...subject,
      count: list.length,
      score,
      share: questions.length ? Math.round((list.length / questions.length) * 100) : 0,
      unreviewed: list.filter((q) => !q.reviewCount).length,
      mastered: list.filter((q) => q.mastery === 'mastered').length,
      avgDifficulty: list.length
        ? Math.round((list.reduce((s, q) => s + Number(q.difficulty || 3), 0) / list.length) * 10) / 10
        : 0,
      reviews: reviews.length,
      good,
      accuracyInterval: wilsonPercent(good, reviews.length),
    };
  });
}

export function errorTypeStats(questions) {
  const counts = new Map();
  questions.forEach((q) => counts.set(q.mistakeType, (counts.get(q.mistakeType) || 0) + 1));
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count, share: questions.length ? Math.round((count / questions.length) * 100) : 0 }))
    .sort((a, b) => b.count - a.count);
}

export function overallStats(questions) {
  const reviews = questions.flatMap((q) => q.reviewRecords || []);
  const good = reviews.filter((r) => r.result === 'good').length;
  const weekAgo = Date.now() - 7 * DAY;
  return {
    total: questions.length,
    reviewed: questions.filter((q) => q.reviewCount > 0).length,
    due: dueQuestions(questions).length,
    newThisWeek: questions.filter((q) => new Date(q.createdAt).getTime() >= weekAgo).length,
    reviews: reviews.length,
    good,
    accuracy: reviews.length ? Math.round((good / reviews.length) * 100) : null,
    // 1.11：正确率必须同时给样本数与 Wilson 95% 区间，n=1 的 100% 不再单独放大
    accuracyInterval: wilsonPercent(good, reviews.length),
    mastered: questions.filter((q) => q.mastery === 'mastered').length,
    favorites: questions.filter((q) => q.favorite).length,
    highPriority: questions.filter((q) => q.stars >= 4).length,
  };
}

export function weeklyTrend(questions, weeks = 8) {
  const now = startOfDay(new Date());
  const currentMonday = new Date(now);
  const day = (now.getDay() + 6) % 7;
  currentMonday.setDate(now.getDate() - day);
  const buckets = [];
  for (let i = weeks - 1; i >= 0; i -= 1) {
    const start = new Date(currentMonday);
    start.setDate(currentMonday.getDate() - i * 7);
    const end = new Date(start);
    end.setDate(start.getDate() + 7);
    buckets.push({ start, end, label: weekLabel(start), added: 0, reviews: 0, good: 0, accuracy: null });
  }
  questions.forEach((q) => {
    const created = new Date(q.createdAt);
    const b = buckets.find((x) => created >= x.start && created < x.end);
    if (b) b.added += 1;
    (q.reviewRecords || []).forEach((r) => {
      const d = new Date(r.at);
      const rb = buckets.find((x) => d >= x.start && d < x.end);
      if (rb) {
        rb.reviews += 1;
        if (r.result === 'good') rb.good += 1;
      }
    });
  });
  buckets.forEach((b) => {
    b.accuracy = b.reviews ? Math.round((b.good / b.reviews) * 100) : null;
  });
  return buckets;
}

export function monthlyTrend(questions, months = 6) {
  const now = new Date();
  const rows = [];
  for (let i = months - 1; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const start = new Date(d.getFullYear(), d.getMonth(), 1);
    const end = new Date(d.getFullYear(), d.getMonth() + 1, 1);
    const list = questions.filter((q) => {
      const c = new Date(q.createdAt);
      return c >= start && c < end;
    });
    const reviews = questions.flatMap((q) => q.reviewRecords || []).filter((r) => {
      const t = new Date(r.at);
      return t >= start && t < end;
    });
    const good = reviews.filter((r) => r.result === 'good').length;
    rows.push({
      label: `${d.getMonth() + 1}月`,
      added: list.length,
      reviews: reviews.length,
      accuracy: reviews.length ? Math.round((good / reviews.length) * 100) : null,
    });
  }
  return rows;
}

export function autoWeakSummary(questions) {
  const weak = knowledgeStats(questions).slice(0, 3);
  const errors = errorTypeStats(questions);
  const stats = overallStats(questions);
  if (!questions.length) {
    return {
      headline: '还没有足够的数据',
      text: '录入第一道错题后，系统会自动归纳薄弱知识点与高频错因。',
      weak: [],
      errorTop: null,
    };
  }
  const names = weak.map((w) => `${subjectName(w.subject)}·${w.name}`);
  const headline = stats.accuracy == null
    ? `先复盘，再谈掌握`
    : stats.accuracy >= 70
      ? `复盘质量正在回升`
      : `当前薄弱集中在 ${weak[0]?.name || '待分类'}`;
  const text = `最需要补的 3 个模块是 ${names.join('、') || '暂未识别'}；高频错因是「${errors[0]?.name || '未标记'}」，占全部错题的 ${errors[0]?.share || 0}%。建议先处理 4–5 星错题，再用同类题检验迁移。`;
  return { headline, text, weak, errorTop: errors[0] || null };
}

function subjectName(id) {
  return SUBJECTS.find((s) => s.id === id)?.name || id;
}

export function buildAIContext(questions, settings, exams = [], examPlan = []) {
  const stats = overallStats(questions);
  const subjects = subjectStats(questions).filter((s) => s.count);
  const weak = knowledgeStats(questions).slice(0, 6);
  const errors = errorTypeStats(questions);
  const recent = [...questions]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 4)
    .map((q) => ({
      subject: subjectName(q.subject),
      knowledge: q.knowledgeName || q.knowledge,
      difficulty: q.difficulty,
      stars: q.stars,
      mistakeType: q.mistakeType,
      stem: q.stem.slice(0, 80),
    }));
  const today = startOfDay(new Date()).getTime();
  const numberOrNull = (value) => {
    if (value == null || value === '') return null;
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  };
  const rankObject = (ranks) => ({
    district: numberOrNull(ranks?.district),
    school: numberOrNull(ranks?.school),
    class: numberOrNull(ranks?.class),
    teachingClass: numberOrNull(ranks?.teachingClass),
  });
  const examHistory = [...(exams || [])]
    .sort((a, b) => String(b.date || b.createdAt || '').localeCompare(String(a.date || a.createdAt || '')))
    .slice(0, 5)
    .map((exam) => {
      const subjectScores = {};
      SUBJECTS.forEach((subject) => {
        const cell = exam.subjects?.[subject.id];
        if (!cell) return;
        const score = numberOrNull(cell.score);
        const graded = numberOrNull(cell.gradedScore);
        const hasData =
          score != null ||
          graded != null ||
          cell.ranks ||
          cell.firstLineDiff != null ||
          cell.undergradLineDiff != null ||
          cell.classAverage != null ||
          cell.classHighest != null ||
          cell.teachingAverage != null ||
          cell.teachingHighest != null;
        if (!hasData) return;
        const entry = {
          score,
          gradedScore: graded,
          effectiveScore: graded != null ? graded : score,
          full: cell.full != null && cell.full !== '' ? Number(cell.full) : DEFAULT_FULL_MARKS[subject.id],
          ranks: rankObject(cell.ranks),
          firstLineDiff: numberOrNull(cell.firstLineDiff),
          undergradLineDiff: numberOrNull(cell.undergradLineDiff),
          classAverage: numberOrNull(cell.classAverage),
          classHighest: numberOrNull(cell.classHighest),
          teachingAverage: numberOrNull(cell.teachingAverage),
          teachingHighest: numberOrNull(cell.teachingHighest),
        };
        // 1.0.7：去掉空字段，压缩发给模型的上下文
        const compact = {};
        Object.keys(entry).forEach((key) => {
          const value = entry[key];
          if (value == null || value === '') return;
          if (key === 'ranks' && Object.values(value).every((item) => item == null)) return;
          compact[key] = value;
        });
        subjectScores[subjectName(subject.id)] = compact;
      });
      const totalScore = exam.totalScore != null && exam.totalScore !== '' ? Number(exam.totalScore) : null;
      const totalFull = exam.totalFull != null && exam.totalFull !== '' ? Number(exam.totalFull) : null;
      return {
        name: exam.name,
        date: exam.date,
        type: examType(exam.type).name,
        totalScore,
        totalFull,
        scoreRate: totalScore != null && totalFull ? Math.round((totalScore / totalFull) * 1000) / 10 : null,
        rank: exam.rank || '',
        ranks: rankObject(exam.ranks),
        firstLineDiff: numberOrNull(exam.firstLineDiff),
        undergradLineDiff: numberOrNull(exam.undergradLineDiff),
        subjects: subjectScores,
        notes: String(exam.notes || '').slice(0, 180),
      };
    });
  const upcomingExams = (examPlan || [])
    .filter((plan) => plan && plan.name)
    .map((plan) => {
      const target = plan.date ? new Date(`${plan.date}T00:00:00`).getTime() : null;
      return {
        name: plan.name,
        date: plan.date || '',
        type: examType(plan.type).name,
        daysUntil: target != null && Number.isFinite(target) ? Math.ceil((target - today) / DAY) : null,
        notes: String(plan.notes || '').slice(0, 160),
      };
    })
    .filter((plan) => plan.daysUntil == null || plan.daysUntil >= 0)
    .sort((a, b) => String(a.date || '9999').localeCompare(String(b.date || '9999')))
    .slice(0, 5);

  return {
    generatedAt: new Date().toISOString(),
    examDate: settings?.profile?.examDate,
    stats,
    subjects: subjects.map((s) => ({
      subject: s.name,
      count: s.count,
      mastery: s.score,
      unreviewed: s.unreviewed,
      highPriority: questions.filter((q) => q.subject === s.id && q.stars >= 4).length,
    })),
    weakKnowledge: weak.map((w) => ({
      subject: subjectName(w.subject),
      knowledge: w.name,
      mastery: w.score,
      count: w.count,
      errorTypes: w.errorTypes,
    })),
    errorTypes: errors.map((e) => ({ type: e.name, count: e.count, share: e.share })),
    recentQuestions: recent,
    dueCount: stats.due,
    reviewAccuracy: stats.accuracy,
    trend: monthlyTrend(questions).map((m) => ({
      month: m.label,
      newQuestions: m.added,
      reviews: m.reviews,
      accuracy: m.accuracy,
    })),
    examHistoryCount: (exams || []).length,
    examHistory,
    upcomingExams,
  };
}

export function filteredQuestions(questions, filters) {
  const {
    subject = 'all',
    knowledge = 'all',
    difficulty = 'all',
    mistakeType = 'all',
    stars = 'all',
    time = 'all',
    status = 'all',
    query = '',
    sort = 'priority',
  } = filters || {};
  const now = Date.now();
  let list = questions.filter((q) => {
    if (subject !== 'all' && q.subject !== subject) return false;
    if (knowledge !== 'all' && q.knowledge !== knowledge) return false;
    if (difficulty !== 'all' && Number(q.difficulty) !== Number(difficulty)) return false;
    if (mistakeType !== 'all' && q.mistakeType !== mistakeType) return false;
    if (stars !== 'all' && Number(q.stars) < Number(stars)) return false;
    if (status === 'due' && !isDue(q, new Date(now))) return false;
    if (status === 'new' && q.reviewCount > 0) return false;
    if (status === 'mastered' && q.mastery !== 'mastered') return false;
    if (status === 'favorite' && !q.favorite) return false;
    if (time !== 'all') {
      const days = Number(time);
      if (now - new Date(q.createdAt).getTime() > days * DAY) return false;
    }
    if (query.trim()) {
      const knowledgeLabel = (KNOWLEDGE[q.subject] || []).find((k) => k.id === q.knowledge)?.name || '';
      const subjectLabel = SUBJECTS.find((s) => s.id === q.subject)?.name || '';
      const haystack = [
        q.stem,
        q.answer,
        q.myAnswer,
        q.analysis,
        q.wrongReason,
        q.source,
        knowledgeLabel,
        subjectLabel,
        q.tags?.join(' '),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query.trim().toLowerCase())) return false;
    }
    return true;
  });
  const sorters = {
    priority: (a, b) => b.stars - a.stars || b.difficulty - a.difficulty || new Date(b.createdAt) - new Date(a.createdAt),
    newest: (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
    oldest: (a, b) => new Date(a.createdAt) - new Date(b.createdAt),
    difficulty: (a, b) => b.difficulty - a.difficulty || b.stars - a.stars,
    unreviewed: (a, b) => Number(a.reviewCount > 0) - Number(b.reviewCount > 0) || b.stars - a.stars,
  };
  list = [...list].sort(sorters[sort] || sorters.priority);
  return list;
}

export function knowledgeOptions(questions, subject = 'all') {
  const seen = new Set(questions.map((q) => `${q.subject}|${q.knowledge}`));
  return SUBJECTS.filter((s) => subject === 'all' || s.id === subject).flatMap((s) =>
    (KNOWLEDGE[s.id] || [])
      .filter((k) => seen.has(`${s.id}|${k.id}`))
      .map((k) => ({ ...k, subject: s.id, label: subject === 'all' ? `${s.name} · ${k.name}` : k.name })),
  );
}

export function totalStars(questions) {
  return questions.reduce((n, q) => n + Number(q.stars || 0), 0);
}

export function dateRangeLabel(days) {
  const end = new Date();
  const start = new Date(Date.now() - days * DAY);
  return `${formatDate(start, 'MM.DD')} – ${formatDate(end, 'MM.DD')}`;
}
