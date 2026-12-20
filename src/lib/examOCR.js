// 把 GLM-OCR 识别出的成绩单 Markdown（HTML 表格）解析成成绩档案需要的结构。
// 纯函数，无浏览器依赖，方便在 Node 冒烟测试中验证。
import { extractTables } from './glmocr.js';

const EMPTY_VALUES = new Set(['', '-', '—', '–', '－', '/', '／', '无', '暂无', 'n/a', 'null', 'none']);

function cleanValue(value) {
  const text = String(value ?? '')
    .replace(/\u00a0/g, ' ')
    .trim();
  if (!text || EMPTY_VALUES.has(text.toLowerCase())) return null;
  const compact = text.replace(/[,，\s]+/g, '').replace(/分$/, '');
  return compact || null;
}

function normalizeHeader(value) {
  return String(value || '')
    .replace(/[（(][^）)]*[）)]/g, '')
    .replace(/[\s\u00a0]+/g, '')
    .replace(/[：:]/g, '')
    .trim();
}

const MAIN_ALIASES = {
  subject: ['科目', '学科', '科目名称', '学科名称'],
  score: ['分数', '成绩', '得分', '原始分', '卷面分'],
  gradedScore: ['等级分', '赋分', '等级成绩', '等级分成绩'],
  district: ['区位次', '区排名', '区名次', '区排'],
  school: ['校位次', '校排名', '校名次', '校排', '年级位次', '年级排名'],
  class: ['班位次', '班级位次', '班排名', '班名次', '班排', '行政班位次'],
  teaching: ['教学班位次', '教学班排名', '教学班名次', '教学位次', '教学班排'],
  firstLineDiff: ['一本分差', '一本线差', '特控线差', '一本线差值', '一本差'],
  undergradLineDiff: ['本科分差', '本科线差', '本科线差值', '本科差'],
  totalFull: ['满分', '总分满分', '满分值'],
};

const CLASS_ALIASES = {
  subject: ['科目', '学科', '科目名称', '学科名称'],
  classAverage: ['行政班平均分', '班级平均分', '班平均分', '平均分', '行政班均分', '班级均分'],
  classHighest: ['行政班最高分', '班级最高分', '班最高分', '最高分', '行政班最高', '班级最高'],
  teachingAverage: ['教学班平均分', '教学班均分', '教学平均分'],
  teachingHighest: ['教学班最高分', '教学班最高', '教学最高分'],
};

function findColumn(headers, aliases) {
  for (const alias of aliases) {
    const index = headers.indexOf(alias);
    if (index !== -1) return index;
  }
  for (const alias of aliases) {
    if (alias.length < 2) continue;
    const index = headers.findIndex((h) => h.includes(alias));
    if (index !== -1) return index;
  }
  return -1;
}

function mapColumns(headers, aliases) {
  const cols = {};
  Object.keys(aliases).forEach((key) => {
    cols[key] = findColumn(headers, aliases[key]);
  });
  return cols;
}

function cell(row, index) {
  if (index == null || index < 0) return null;
  return cleanValue(row[index]);
}

function parseMainTable(rows) {
  const headers = rows[0].map(normalizeHeader);
  const cols = mapColumns(headers, MAIN_ALIASES);
  if (cols.subject < 0) return null;
  if (cols.score < 0 && cols.district < 0 && cols.school < 0 && cols.class < 0 && cols.teaching < 0) return null;
  const total = {};
  const subjects = [];
  rows.slice(1).forEach((row) => {
    const name = String(row[cols.subject] ?? '').replace(/\s+/g, '').trim();
    if (!name) return;
    const record = {
      name,
      score: cell(row, cols.score),
      district: cell(row, cols.district),
      school: cell(row, cols.school),
      class: cell(row, cols.class),
      teaching: cell(row, cols.teaching),
      firstLineDiff: cell(row, cols.firstLineDiff),
      undergradLineDiff: cell(row, cols.undergradLineDiff),
      gradedScore: cell(row, cols.gradedScore),
    };
    if (/^(总分|总计|合计|总成绩|总计分)$/.test(name)) {
      total.score = record.score;
      total.district = record.district;
      total.school = record.school;
      total.class = record.class;
      total.teaching = record.teaching;
      total.firstLineDiff = record.firstLineDiff;
      total.undergradLineDiff = record.undergradLineDiff;
      total.totalFull = cell(row, cols.totalFull);
      return;
    }
    subjects.push(record);
  });
  const hasTotal = Object.keys(total).some((key) => total[key] != null);
  return { total: hasTotal ? total : null, subjects };
}

function parseClassTable(rows) {
  const headers = rows[0].map(normalizeHeader);
  const cols = mapColumns(headers, CLASS_ALIASES);
  if (cols.subject < 0) return [];
  const list = [];
  rows.slice(1).forEach((row) => {
    const name = String(row[cols.subject] ?? '').replace(/\s+/g, '').trim();
    if (!name) return;
    const record = {
      name,
      classAverage: cell(row, cols.classAverage),
      classHighest: cell(row, cols.classHighest),
      teachingAverage: cell(row, cols.teachingAverage),
      teachingHighest: cell(row, cols.teachingHighest),
    };
    if (Object.keys(record).some((key) => key !== 'name' && record[key] != null)) list.push(record);
  });
  return list;
}

function formatDateParts(year, month, day) {
  const y = Number(year);
  const m = Number(month);
  const d = Number(day);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return '';
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return '';
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function extractExamMeta(markdown) {
  const lines = String(markdown || '')
    .replace(/\r/g, '')
    .split('\n')
    .map((line) => line.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  let date = '';
  const dateRe = /(20\d{2})\s*[年./-]\s*(\d{1,2})\s*[月./-]\s*(\d{1,2})\s*日?/;
  for (const line of lines) {
    const match = line.match(dateRe);
    if (match) {
      const formatted = formatDateParts(match[1], match[2], match[3]);
      if (formatted) {
        date = formatted;
        break;
      }
    }
  }
  let name = '';
  for (const raw of lines) {
    if (raw.length > 36 || raw.includes('|')) continue;
    const line = raw.replace(/^#{1,6}\s*/, '').replace(/\*\*/g, '').trim();
    if (!line || line.length > 36) continue;
    if (/^(我的成绩|成绩单|成绩|姓名|考试日期|班级信息|科目)/.test(line)) continue;
    if (/姓名|学号|考号/.test(line)) continue;
    if (/(考试|模拟|联考|月考|期中|期末|调研|测试|质检|一模|二模|三模|诊断|统考)/.test(line)) {
      name = line;
      break;
    }
  }
  return { name, date };
}

/**
 * 解析 GLM-OCR 识别出的成绩单 Markdown。
 * 返回 { main: {name,date,total,subjects}|null, extra: {subjects}|null, tablesFound }
 * main.total / main.subjects 的字段与 Exams.jsx 的 normalizeTotal / normalizeSubjectRows 对齐。
 */
export function parseExamTablesFromMarkdown(markdown) {
  const tables = extractTables(markdown);
  let main = null;
  const classRows = [];
  tables.forEach((rows) => {
    if (!Array.isArray(rows) || rows.length < 2) return;
    const headerText = rows[0].map(normalizeHeader).join('|');
    const looksClass = /平均|最高/.test(headerText) && !/位次|排名|分差|等级分/.test(headerText);
    if (looksClass) {
      classRows.push(...parseClassTable(rows));
      return;
    }
    const parsed = parseMainTable(rows);
    if (!parsed) return;
    if (!parsed.subjects.length && !parsed.total) return;
    if (!main) main = parsed;
    else {
      main.subjects.push(...parsed.subjects);
      if (!main.total && parsed.total) main.total = parsed.total;
    }
  });
  const meta = extractExamMeta(markdown);
  const resultMain = main ? { name: meta.name, date: meta.date, total: main.total, subjects: main.subjects } : null;
  const extra = classRows.length ? { subjects: classRows } : null;
  return { main: resultMain, extra, tablesFound: tables.length };
}
