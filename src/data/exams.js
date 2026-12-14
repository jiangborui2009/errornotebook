import { SUBJECTS } from './taxonomy.js';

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
};

export const DEFAULT_TOTAL_FULL = Object.values(DEFAULT_FULL_MARKS).reduce((sum, value) => sum + value, 0);

export const EXAM_SUBJECTS = SUBJECTS.map((subject) => ({
  ...subject,
  full: DEFAULT_FULL_MARKS[subject.id] || 100,
}));
