import { DIFFICULTY, ERROR_TYPES, MASTERY, STAR_LABELS, SUBJECTS, SUBJECT_MAP, knowledgeName } from '../data/taxonomy.js';

export { knowledgeName };

export const DAY = 24 * 60 * 60 * 1000;

export const pad = (n) => String(n).padStart(2, '0');

export function formatDate(input, pattern = 'YYYY.MM.DD') {
  if (!input) return '';
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return '';
  const parts = {
    YYYY: d.getFullYear(),
    MM: pad(d.getMonth() + 1),
    DD: pad(d.getDate()),
    HH: pad(d.getHours()),
    mm: pad(d.getMinutes()),
  };
  return pattern.replace(/YYYY|MM|DD|HH|mm/g, (m) => parts[m]);
}

export function relativeDay(input) {
  if (!input) return '未复盘';
  const d = new Date(input);
  const diff = Math.floor((startOfDay(new Date()) - startOfDay(d)) / DAY);
  if (diff <= 0) return '今天';
  if (diff === 1) return '昨天';
  if (diff < 7) return `${diff} 天前`;
  if (diff < 30) return `${Math.floor(diff / 7)} 周前`;
  return formatDate(d, 'MM.DD');
}

export function startOfDay(input = new Date()) {
  const d = new Date(input);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function endOfDay(input = new Date()) {
  const d = new Date(input);
  d.setHours(23, 59, 59, 999);
  return d;
}

export function daysBetween(a, b) {
  return Math.round((startOfDay(b) - startOfDay(a)) / DAY);
}

export function daysToExam(examDate) {
  if (!examDate) return null;
  const exam = new Date(`${examDate}T00:00:00`);
  if (Number.isNaN(exam.getTime())) return null;
  return Math.ceil((exam - startOfDay(new Date())) / DAY);
}

export function examDateLabel(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getMonth() + 1} 月 ${d.getDate()} 日`;
}

export function difficultyName(level) {
  return DIFFICULTY[level]?.name || '中等';
}

export function difficultyTone(level) {
  if (level >= 5) return 'high';
  if (level >= 4) return 'mid-high';
  if (level >= 3) return 'mid';
  return 'low';
}

export function masteryInfo(value) {
  return MASTERY[value] || MASTERY.new;
}

export function starLabel(stars) {
  return STAR_LABELS[stars] || '';
}

export function subjectInfo(id) {
  return SUBJECT_MAP[id] || SUBJECTS[0];
}

export function errorTypeName(id) {
  return ERROR_TYPES.find((e) => e.id === id)?.name || id || '未标记';
}

export function truncate(text = '', length = 90) {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > length ? `${clean.slice(0, length)}…` : clean;
}

export function pluralCount(n, unit) {
  return `${n} ${unit}`;
}

export function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

export function isSameDay(a, b) {
  if (!a || !b) return false;
  return startOfDay(new Date(a)).getTime() === startOfDay(new Date(b)).getTime();
}

export function weekLabel(date) {
  return `${date.getMonth() + 1}.${date.getDate()}`;
}

export function uid(prefix = 'q') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function highlight(text, query) {
  if (!query || !text) return text;
  const pattern = new RegExp(`(${escapeRegExp(query)})`, 'gi');
  return text.split(pattern).map((part, i) =>
    pattern.test(part) ? { highlight: true, text: part, key: i } : part,
  );
}
