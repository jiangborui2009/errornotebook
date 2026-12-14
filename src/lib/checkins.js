import { DAY, formatDate, startOfDay } from './format.js';

export const WEEKDAY_SHORT = ['一', '二', '三', '四', '五', '六', '日'];
export const CHECKIN_MILESTONES = [3, 7, 14, 30, 60, 100, 180, 365];
export const WEEKLY_GOAL = 5;

export function dayKey(input) {
  return formatDate(input, 'YYYY-MM-DD');
}

export function buildCheckinMap(questions = []) {
  const map = new Map();
  (Array.isArray(questions) ? questions : []).forEach((question) => {
    const key = dayKey(question?.createdAt);
    if (!key) return;
    const entry = map.get(key) || { key, count: 0, questions: [] };
    entry.count += 1;
    entry.questions.push(question);
    map.set(key, entry);
  });
  return map;
}

export function checkinStats(questions = [], now = new Date()) {
  const map = buildCheckinMap(questions);
  const keys = [...map.keys()].sort();
  const today = startOfDay(now);
  const todayKey = dayKey(today);
  const yesterday = new Date(today.getTime() - DAY);
  const yesterdayKey = dayKey(yesterday);
  const todayEntry = map.get(todayKey);

  let cursor = map.has(todayKey) ? new Date(today) : map.has(yesterdayKey) ? yesterday : null;
  let currentStreak = 0;
  while (cursor && map.has(dayKey(cursor))) {
    currentStreak += 1;
    cursor = new Date(cursor.getTime() - DAY);
  }

  let longestStreak = 0;
  let run = 0;
  let prevTime = null;
  keys.forEach((key) => {
    const time = startOfDay(new Date(`${key}T00:00:00`)).getTime();
    if (prevTime != null && Math.round((time - prevTime) / DAY) === 1) run += 1;
    else run = 1;
    longestStreak = Math.max(longestStreak, run);
    prevTime = time;
  });

  const monday = new Date(today);
  const offset = (monday.getDay() + 6) % 7;
  monday.setDate(monday.getDate() - offset);
  const week = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + index);
    const key = dayKey(date);
    const entry = map.get(key);
    return {
      key,
      day: date.getDate(),
      label: WEEKDAY_SHORT[index],
      count: entry?.count || 0,
      checked: Boolean(entry),
      isToday: key === todayKey,
      isFuture: date.getTime() > today.getTime(),
    };
  });
  const weekCount = week.filter((item) => item.checked).length;

  const monthPrefix = formatDate(today, 'YYYY-MM');
  const monthKeys = keys.filter((key) => key.startsWith(monthPrefix));
  const monthDays = monthKeys.length;

  const milestones = CHECKIN_MILESTONES.map((days) => ({
    days,
    achieved: longestStreak >= days,
  }));
  const nextMilestone = CHECKIN_MILESTONES.find((days) => days > longestStreak) || null;

  const todayCount = todayEntry?.count || 0;
  const todayChecked = Boolean(todayEntry);
  const message = todayChecked
    ? `今天已录 ${todayCount} 道题，连续签到 ${currentStreak} 天。保持这个节奏。`
    : currentStreak > 0
      ? `今天还没录题；再录 1 道，就能把连续 ${currentStreak} 天接上。`
      : '今天还没录题；录 1 道错题，点亮今天的签到。';

  return {
    map,
    days: map,
    keys,
    todayKey,
    todayCount,
    todayChecked,
    currentStreak,
    longestStreak,
    week,
    weekCount,
    weekGoal: WEEKLY_GOAL,
    monthDays,
    monthQuestions: monthKeys.reduce((sum, key) => sum + (map.get(key)?.count || 0), 0),
    totalDays: map.size,
    totalQuestions: Array.isArray(questions) ? questions.length : 0,
    milestones,
    nextMilestone,
    message,
  };
}

export function monthCalendar(map, year, month, now = new Date()) {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayKey = dayKey(now);
  const cells = [];
  for (let i = 0; i < offset; i += 1) cells.push(null);
  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = new Date(year, month, day);
    const key = dayKey(date);
    const entry = map.get(key);
    cells.push({
      day,
      key,
      count: entry?.count || 0,
      checked: Boolean(entry),
      isToday: key === todayKey,
    });
  }
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return {
    year,
    month,
    label: `${year} 年 ${month + 1} 月`,
    weeks,
  };
}
