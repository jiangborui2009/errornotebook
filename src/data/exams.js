import { SUBJECTS, activeSubjectsFor } from './taxonomy.js';

export const EXAM_TYPES = [
  { id: 'important', name: '大考', color: '#b24a33', soft: '#f6e5df' },
  { id: 'mock', name: '模拟考', color: '#2e5e7e', soft: '#e2edf3' },
  { id: 'weekly', name: '周测/月考', color: '#7a6a3a', soft: '#f1ecdf' },
  { id: 'other', name: '其他', color: '#6b7280', soft: '#eceef1' },
];

const EXAM_TYPE_MAP = Object.fromEntries(EXAM_TYPES.map((type) => [type.id, type]));

export function examType(id) {
  return EXAM_TYPE_MAP[id] || EXAM_TYPE_MAP.other;
}

export const DEFAULT_FULL_MARKS = {
  chinese: 150,
  math: 150,
  english: 150,
  physics: 100,
  chemistry: 100,
  biology: 100,
  history: 100,
  geography: 100,
  politics: 100,
};

// 语数英 450 + 三门选科 300
export const DEFAULT_TOTAL_FULL = 750;

export const EXAM_SUBJECTS = SUBJECTS.map((subject) => ({
  ...subject,
  full: DEFAULT_FULL_MARKS[subject.id] || 100,
}));

// 按当前选科生成成绩录入科目（语数英 + 所选三门）
export function examSubjectsFor(input) {
  return activeSubjectsFor(input).map((subject) => ({
    ...subject,
    full: DEFAULT_FULL_MARKS[subject.id] || 100,
  }));
}

