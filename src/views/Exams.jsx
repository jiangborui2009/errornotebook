import React, { useEffect, useMemo, useRef, useState } from 'react';
import Icon from '../components/Icon.jsx';
import { Badge, Button, Field, IconButton, Modal, PageHeader } from '../components/ui.jsx';
import { SUBJECTS } from '../data/taxonomy.js';
import {
  DEFAULT_FULL_MARKS,
  DEFAULT_TOTAL_FULL,
  EXAM_TYPES,
  examSubjectsFor,
  examType,
} from '../data/exams.js';
import { daysToExam, formatDate, uid } from '../lib/format.js';
import { fileToImage } from '../lib/ocr.js';
import { activeOcrEngine, extractExamTable, isVisionReady, recognizeWithGlmOcr } from '../lib/ai.js';
import { parseExamTablesFromMarkdown } from '../lib/examOCR.js';

const TOTAL_RANK_FIELDS = [
  { key: 'district', label: '区位次' },
  { key: 'school', label: '校位次' },
  { key: 'class', label: '班位次' },
  { key: 'teaching', label: '教学班位次' },
];

const SUBJECT_RANK_FIELDS = [
  { key: 'district', label: '区' },
  { key: 'school', label: '校' },
  { key: 'class', label: '班' },
  { key: 'teaching', label: '教学班' },
];

function todayStr() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function examDateText(value) {
  if (!value) return '未填日期';
  const date = new Date(`${value}T00:00:00`);
  return formatDate(date, 'YYYY.MM.DD');
}

function scoreText(value) {
  if (value == null || value === '') return '—';
  const number = Number(value);
  if (!Number.isFinite(number)) return '—';
  return Number.isInteger(number) ? String(number) : number.toFixed(1);
}

function signedText(value) {
  if (value == null || value === '') return '';
  const number = Number(value);
  if (!Number.isFinite(number)) return '';
  return (number > 0 ? '+' : '') + scoreText(number);
}

function rateText(score, full) {
  if (score == null || !full) return null;
  const percent = Math.round((score / full) * 1000) / 10;
  return (Number.isInteger(percent) ? String(percent) : percent.toFixed(1)) + '%';
}

function daysText(value) {
  if (!value) return '未定';
  const days = daysToExam(value);
  if (days == null) return '未定';
  if (days === 0) return '今天';
  if (days > 0) return `D-${days}`;
  return `已过 ${Math.abs(days)} 天`;
}

function numOrNull(value) {
  if (value == null || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function valueText(value) {
  return value == null || value === '' ? '' : String(value);
}

function rankOf(item) {
  const ranks = item?.ranks || {};
  return {
    district: ranks.district ?? '',
    school: ranks.school ?? '',
    class: ranks.class ?? '',
    teaching: ranks.teachingClass ?? '',
  };
}

function rankSummary(ranks) {
  const parts = [];
  if (ranks?.district != null && ranks.district !== '') parts.push(`区 ${scoreText(ranks.district)}`);
  if (ranks?.school != null && ranks.school !== '') parts.push(`校 ${scoreText(ranks.school)}`);
  if (ranks?.class != null && ranks.class !== '') parts.push(`班 ${scoreText(ranks.class)}`);
  if (ranks?.teaching != null && ranks.teaching !== '') parts.push(`教 ${scoreText(ranks.teaching)}`);
  return parts.join(' · ');
}

function emptySubject(full) {
  return {
    score: '',
    full: String(full),
    gradedScore: '',
    district: '',
    school: '',
    class: '',
    teaching: '',
    firstLineDiff: '',
    undergradLineDiff: '',
    classAverage: '',
    classHighest: '',
    teachingAverage: '',
    teachingHighest: '',
  };
}

function examTotalFull(subjects = []) {
  const sum = subjects.reduce((total, subject) => total + (Number(subject.full) || 0), 0);
  return sum || DEFAULT_TOTAL_FULL;
}

function makeEmptyExam(subjects = []) {
  const cells = {};
  subjects.forEach((subject) => {
    cells[subject.id] = emptySubject(subject.full);
  });
  return {
    name: '',
    date: todayStr(),
    type: 'important',
    totalScore: '',
    totalFull: String(examTotalFull(subjects)),
    district: '',
    school: '',
    class: '',
    teaching: '',
    firstLineDiff: '',
    undergradLineDiff: '',
    legacyRank: '',
    notes: '',
    subjects: cells,
  };
}

function examToForm(exam, subjects = []) {
  const base = makeEmptyExam(subjects);
  if (!exam) return base;
  const ranks = rankOf(exam);
  const cells = {};
  subjects.forEach((subject) => {
    const cell = exam.subjects?.[subject.id] || {};
    const cellRanks = rankOf(cell);
    cells[subject.id] = {
      score: valueText(cell.score),
      full: valueText(cell.full == null || cell.full === '' ? subject.full : cell.full),
      gradedScore: valueText(cell.gradedScore),
      district: valueText(cellRanks.district),
      school: valueText(cellRanks.school),
      class: valueText(cellRanks.class),
      teaching: valueText(cellRanks.teaching),
      firstLineDiff: valueText(cell.firstLineDiff),
      undergradLineDiff: valueText(cell.undergradLineDiff),
      classAverage: valueText(cell.classAverage),
      classHighest: valueText(cell.classHighest),
      teachingAverage: valueText(cell.teachingAverage),
      teachingHighest: valueText(cell.teachingHighest),
    };
  });
  return {
    name: exam.name || '',
    date: exam.date || todayStr(),
    type: exam.type || 'mock',
    totalScore: valueText(exam.totalScore),
    totalFull: valueText(exam.totalFull == null || exam.totalFull === '' ? examTotalFull(subjects) : exam.totalFull),
    district: valueText(ranks.district),
    school: valueText(ranks.school),
    class: valueText(ranks.class),
    teaching: valueText(ranks.teaching),
    firstLineDiff: valueText(exam.firstLineDiff),
    undergradLineDiff: valueText(exam.undergradLineDiff),
    legacyRank: exam.rank || '',
    notes: exam.notes || '',
    subjects: cells,
  };
}

function subjectHasData(cell) {
  if (!cell) return false;
  return [
    'score', 'gradedScore', 'district', 'school', 'class', 'teaching',
    'firstLineDiff', 'undergradLineDiff', 'classAverage', 'classHighest',
    'teachingAverage', 'teachingHighest',
  ].some((key) => cell[key] !== '' && cell[key] != null);
}

function formToExam(form, initial, subjects = []) {
  const cells = {};
  const activeIds = new Set(subjects.map((subject) => subject.id));
  // 保留当前选科之外的历史科目成绩，切换选科后再编辑旧考试不会丢数据
  Object.entries(initial?.subjects || {}).forEach(([id, cell]) => {
    if (!activeIds.has(id)) cells[id] = cell;
  });
  subjects.forEach((subject) => {
    const cell = form.subjects[subject.id];
    if (!subjectHasData(cell)) return;
    cells[subject.id] = {
      score: numOrNull(cell.score),
      gradedScore: numOrNull(cell.gradedScore),
      full: cell.full === '' ? subject.full : Number(cell.full),
      ranks: {
        district: numOrNull(cell.district),
        school: numOrNull(cell.school),
        class: numOrNull(cell.class),
        teachingClass: numOrNull(cell.teaching),
      },
      firstLineDiff: numOrNull(cell.firstLineDiff),
      undergradLineDiff: numOrNull(cell.undergradLineDiff),
      classAverage: numOrNull(cell.classAverage),
      classHighest: numOrNull(cell.classHighest),
      teachingAverage: numOrNull(cell.teachingAverage),
      teachingHighest: numOrNull(cell.teachingHighest),
    };
  });
  return {
    id: initial?.id || uid('e'),
    name: form.name.trim(),
    date: form.date || '',
    type: form.type,
    totalScore: numOrNull(form.totalScore),
    totalFull: numOrNull(form.totalFull),
    ranks: {
      district: numOrNull(form.district),
      school: numOrNull(form.school),
      class: numOrNull(form.class),
      teachingClass: numOrNull(form.teaching),
    },
    firstLineDiff: numOrNull(form.firstLineDiff),
    undergradLineDiff: numOrNull(form.undergradLineDiff),
    rank: initial?.rank || form.legacyRank || '',
    notes: form.notes.trim(),
    subjects: cells,
    createdAt: initial?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

function subjectRows(exam, subjects = SUBJECTS) {
  return subjects.map((subject) => {
    const cell = exam.subjects?.[subject.id];
    if (!cell) return null;
    const raw = numOrNull(cell.score);
    const graded = numOrNull(cell.gradedScore);
    const effective = graded != null ? graded : raw;
    const full = cell.full != null && cell.full !== '' ? Number(cell.full) : DEFAULT_FULL_MARKS[subject.id];
    const ranks = rankOf(cell);
    const hasData =
      raw != null ||
      graded != null ||
      ranks.district !== '' ||
      ranks.school !== '' ||
      ranks.class !== '' ||
      ranks.teaching !== '' ||
      cell.firstLineDiff != null ||
      cell.undergradLineDiff != null ||
      cell.classAverage != null ||
      cell.classHighest != null ||
      cell.teachingAverage != null ||
      cell.teachingHighest != null;
    if (!hasData) return null;
    return {
      subject,
      raw,
      graded,
      effective,
      full,
      rate: effective != null && full ? Math.round((effective / full) * 1000) / 10 : null,
      ranks,
      firstLineDiff: numOrNull(cell.firstLineDiff),
      undergradLineDiff: numOrNull(cell.undergradLineDiff),
      classAverage: numOrNull(cell.classAverage),
      classHighest: numOrNull(cell.classHighest),
      teachingAverage: numOrNull(cell.teachingAverage),
      teachingHighest: numOrNull(cell.teachingHighest),
    };
  }).filter(Boolean);
}

function examSummary(exam, subjects = SUBJECTS) {
  const rows = subjectRows(exam, subjects);
  const ranks = rankOf(exam);
  if (exam.totalScore != null && exam.totalScore !== '') {
    const score = Number(exam.totalScore);
    const full = exam.totalFull != null && exam.totalFull !== '' ? Number(exam.totalFull) : null;
    return {
      score,
      full,
      rate: rateText(score, full),
      label: '总分',
      ranks,
      firstLineDiff: numOrNull(exam.firstLineDiff),
      undergradLineDiff: numOrNull(exam.undergradLineDiff),
      subjects: rows,
    };
  }
  if (rows.length) {
    const score = rows.reduce((sum, item) => sum + (item.effective || 0), 0);
    const full = rows.reduce((sum, item) => sum + (item.full || 0), 0) || null;
    return {
      score,
      full,
      rate: rateText(score, full),
      label: '单科合计',
      ranks,
      firstLineDiff: numOrNull(exam.firstLineDiff),
      undergradLineDiff: numOrNull(exam.undergradLineDiff),
      subjects: rows,
    };
  }
  return {
    score: null,
    full: null,
    rate: null,
    label: '',
    ranks,
    firstLineDiff: numOrNull(exam.firstLineDiff),
    undergradLineDiff: numOrNull(exam.undergradLineDiff),
    subjects: [],
  };
}

function subjectIdByName(name) {
  const text = String(name || '').trim();
  if (!text) return null;
  const match = SUBJECTS.find((subject) => text === subject.name || text === subject.short || text.includes(subject.name));
  return match ? match.id : null;
}

function normalizeTotal(raw) {
  if (!raw) return null;
  if (Array.isArray(raw)) {
    return {
      score: raw[0],
      district: raw[1],
      school: raw[2],
      class: raw[3],
      teaching: raw[4],
      firstLineDiff: raw[5],
      undergradLineDiff: raw[6],
      totalFull: raw[7],
    };
  }
  if (typeof raw === 'object') {
    return {
      score: raw.score ?? raw.totalScore,
      district: raw.district,
      school: raw.school,
      class: raw.class,
      teaching: raw.teachingClass ?? raw.teaching,
      firstLineDiff: raw.firstLineDiff ?? raw.firstDiff,
      undergradLineDiff: raw.undergradLineDiff ?? raw.undergradDiff,
      totalFull: raw.totalFull ?? raw.full,
    };
  }
  return null;
}

function normalizeSubjectRows(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.map((row) => {
      if (Array.isArray(row)) {
        return {
          name: row[0],
          score: row[1],
          district: row[2],
          school: row[3],
          class: row[4],
          teaching: row[5],
          firstLineDiff: row[6],
          undergradLineDiff: row[7],
          gradedScore: row[8],
        };
      }
      if (row && typeof row === 'object') {
        return {
          name: row.name ?? row.subject,
          score: row.score,
          district: row.district,
          school: row.school,
          class: row.class,
          teaching: row.teachingClass ?? row.teaching,
          firstLineDiff: row.firstLineDiff ?? row.firstDiff,
          undergradLineDiff: row.undergradLineDiff ?? row.undergradDiff,
          gradedScore: row.gradedScore ?? row.graded,
        };
      }
      return null;
    }).filter(Boolean);
  }
  if (typeof raw === 'object') {
    return Object.keys(raw).map((name) => {
      const row = raw[name] || {};
      return {
        name,
        score: row.score,
        district: row.district,
        school: row.school,
        class: row.class,
        teaching: row.teachingClass ?? row.teaching,
        firstLineDiff: row.firstLineDiff ?? row.firstDiff,
        undergradLineDiff: row.undergradLineDiff ?? row.undergradDiff,
        gradedScore: row.gradedScore ?? row.graded,
      };
    });
  }
  return [];
}

function normalizeClassRows(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.map((row) => {
      if (Array.isArray(row)) {
        return { name: row[0], average: row[1], highest: row[2], teachingAverage: row[3], teachingHighest: row[4] };
      }
      if (row && typeof row === 'object') {
        return {
          name: row.name ?? row.subject,
          average: row.classAverage ?? row.average ?? row.avg,
          highest: row.classHighest ?? row.highest ?? row.max,
          teachingAverage: row.teachingAverage ?? row.teacherAverage ?? row.teachingAvg,
          teachingHighest: row.teachingHighest ?? row.teacherHighest ?? row.teachingMax,
        };
      }
      return null;
    }).filter(Boolean);
  }
  if (typeof raw === 'object') {
    return Object.keys(raw).map((name) => {
      const row = raw[name] || {};
      return {
        name,
        average: row.classAverage ?? row.average ?? row.avg,
        highest: row.classHighest ?? row.highest ?? row.max,
        teachingAverage: row.teachingAverage ?? row.avgTeaching,
        teachingHighest: row.teachingHighest ?? row.maxTeaching,
      };
    });
  }
  return [];
}

function ExamModal({ open, initial, ai, onClose, onSave, subjects = [] }) {
  const [form, setForm] = useState(() => makeEmptyExam(subjects));
  const [error, setError] = useState('');
  const [image, setImage] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiStatus, setAiStatus] = useState('');
  const [examMode, setExamMode] = useState('ai');
  const fileRef = useRef(null);
  const ocrEngine = activeOcrEngine(ai);
  const visionReady = Boolean(ocrEngine);
  const isGlmOcr = ocrEngine === 'glmocr';
  const ocrLabel = isGlmOcr ? 'GLM-OCR' : 'AI';

  useEffect(() => {
    if (!open) return;
    setForm(initial ? examToForm(initial, subjects) : makeEmptyExam(subjects));
    setError('');
    setImage('');
    setAiBusy(false);
    setAiStatus('');
    setExamMode('ai');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial]);

  useEffect(() => {
    if (!open) return undefined;
    const onPaste = (event) => {
      const items = event.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type?.startsWith('image/')) {
          const file = items[i].getAsFile();
          if (file) {
            event.preventDefault();
            handleFile(file);
            return;
          }
        }
      }
    };
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, [open]);

  function setField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setError('');
  }

  function setSubject(id, key, value) {
    setForm((prev) => ({
      ...prev,
      subjects: {
        ...prev.subjects,
        [id]: { ...prev.subjects[id], [key]: value },
      },
    }));
    setError('');
  }

  function fillDefaults() {
    setForm((prev) => {
      const cells = {};
      subjects.forEach((subject) => {
        cells[subject.id] = { ...prev.subjects[subject.id], full: String(subject.full) };
      });
      return { ...prev, totalFull: String(examTotalFull(subjects)), subjects: cells };
    });
  }

  async function handleFile(file) {
    if (!file || !file.type?.startsWith('image/')) return;
    try {
      const imageData = await fileToImage(file);
      setImage(imageData.dataUrl);
      setAiStatus(`图片已准备好，点「${ocrLabel} 识别并填入」`);
      setError('');
    } catch (err) {
      setError(err.message || '图片读取失败');
    }
  }

  function handleDrop(event) {
    event.preventDefault();
    const file = event.dataTransfer?.files?.[0];
    if (file) handleFile(file);
  }

  function applyExtraction(main, extra) {
    setForm((prev) => {
      const cells = {};
      Object.keys(prev.subjects || {}).forEach((id) => {
        cells[id] = { ...prev.subjects[id] };
      });
      subjects.forEach((subject) => {
        if (!cells[subject.id]) cells[subject.id] = emptySubject(subject.full);
      });
      const next = { ...prev, subjects: cells };
      if (main?.name) next.name = String(main.name);
      if (/^\d{4}-\d{2}-\d{2}$/.test(String(main?.date || ''))) next.date = String(main.date);
      const total = normalizeTotal(main?.total);
      if (total) {
        next.totalScore = valueText(total.score);
        if (total.totalFull != null) next.totalFull = valueText(total.totalFull);
        next.district = valueText(total.district);
        next.school = valueText(total.school);
        next.class = valueText(total.class);
        next.teaching = valueText(total.teaching);
        next.firstLineDiff = valueText(total.firstLineDiff);
        next.undergradLineDiff = valueText(total.undergradLineDiff);
      }
      normalizeSubjectRows(main?.subjects).forEach((row) => {
        const id = subjectIdByName(row.name);
        if (!id) return;
        const cell = next.subjects[id];
        if (!cell) return;
        if (row.score != null) cell.score = valueText(row.score);
        if (row.gradedScore != null) cell.gradedScore = valueText(row.gradedScore);
        if (row.district != null) cell.district = valueText(row.district);
        if (row.school != null) cell.school = valueText(row.school);
        if (row.class != null) cell.class = valueText(row.class);
        if (row.teaching != null) cell.teaching = valueText(row.teaching);
        if (row.firstLineDiff != null) cell.firstLineDiff = valueText(row.firstLineDiff);
        if (row.undergradLineDiff != null) cell.undergradLineDiff = valueText(row.undergradLineDiff);
      });
      const graded = main?.graded;
      if (graded && typeof graded === 'object') {
        Object.keys(graded).forEach((name) => {
          const id = subjectIdByName(name);
          const cell = id ? next.subjects[id] : null;
          if (cell && graded[name] != null) cell.gradedScore = valueText(graded[name]);
        });
      }
      normalizeClassRows(extra?.subjects).forEach((row) => {
        const id = subjectIdByName(row.name);
        if (!id) return;
        const cell = next.subjects[id];
        if (!cell) return;
        if (row.average != null) cell.classAverage = valueText(row.average);
        if (row.highest != null) cell.classHighest = valueText(row.highest);
        if (row.teachingAverage != null) cell.teachingAverage = valueText(row.teachingAverage);
        if (row.teachingHighest != null) cell.teachingHighest = valueText(row.teachingHighest);
      });
      return next;
    });
    setAiStatus('已识别，请核对下面的分数、位次和分差');
  }

  async function runAI() {
    if (!image || !visionReady || aiBusy) return;
    setAiBusy(true);
    setError('');
    try {
      if (isGlmOcr) {
        setAiStatus('GLM-OCR 正在识别成绩单…');
        const result = await recognizeWithGlmOcr(ai, image);
        const parsed = parseExamTablesFromMarkdown(result.rawText || result.text);
        if (parsed.main && (parsed.main.subjects?.length || parsed.main.total?.score != null)) {
          applyExtraction(parsed.main, parsed.extra);
          return;
        }
        // GLM-OCR 没有解析出标准表格时，如果配置了备用 AI 视觉模型则自动回退
        if (isVisionReady(ai)) {
          setAiStatus('未解析到标准表格，改用备用 AI 视觉模型…');
          const main = await extractExamTable(ai, image, 'main');
          let extra = null;
          try {
            extra = await extractExamTable(ai, image, 'class');
          } catch (err) {
            extra = null;
          }
          applyExtraction(main, extra);
          return;
        }
        throw new Error('GLM-OCR 没有从图片里解析出成绩表格：请换一张更清晰的成绩单截图，或在设置里切换为「AI 视觉模型」识图。');
      }
      setAiStatus('正在识别主成绩表…');
      const main = await extractExamTable(ai, image, 'main');
      setAiStatus('正在识别班级信息…');
      let extra = null;
      try {
        extra = await extractExamTable(ai, image, 'class');
      } catch (err) {
        extra = null;
      }
      applyExtraction(main, extra);
    } catch (err) {
      setAiStatus('');
      setError(err.message || 'AI 识别失败，请重试或手动录入');
    } finally {
      setAiBusy(false);
    }
  }

  function handleSave() {
    if (!form.name.trim()) {
      setError('请填写考试名称');
      return;
    }
    const hasAny =
      form.totalScore !== '' ||
      form.notes.trim() ||
      subjects.some((subject) => subjectHasData(form.subjects[subject.id]));
    if (!hasAny) {
      setError('至少填一项：总分、单科成绩、位次或备注');
      return;
    }
    onSave(formToExam(form, initial, subjects));
  }

  const totalScore = numOrNull(form.totalScore);
  const totalFull = numOrNull(form.totalFull);
  const totalRate = rateText(totalScore, totalFull);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? '编辑考试成绩' : '录入考试成绩'}
      subtitle="支持总分、单科、原始分/等级分、区/校/班位次、一本/本科分差"
      size="xl"
      className="exam-modal"
      footer={
        <>
          <span className="entry-footer-note"><Icon name="shield" size={14} /> 成绩只保存在本机</span>
          <div className="entry-footer-actions">
            <Button variant="ghost" onClick={onClose}>取消</Button>
            <Button icon="check" onClick={handleSave}>{initial ? '保存修改' : '保存成绩'}</Button>
          </div>
        </>
      }
    >
      <div className="exam-form">
        <div className="exam-mode-bar">
          <div className="mode-switch" role="tablist" aria-label="成绩录入方式">
            <button type="button" className={examMode === 'ai' ? 'is-active' : ''} onClick={() => setExamMode('ai')}>{ocrLabel} 识图</button>
            <button type="button" className={examMode === 'manual' ? 'is-active' : ''} onClick={() => setExamMode('manual')}>手动输入</button>
          </div>
          <span>{examMode === 'ai' ? '上传成绩单截图自动填表，填完仍可手动修改' : '直接手动填写下面各栏'}</span>
        </div>
        {examMode === 'ai' && (
        <div className="exam-import">
          <div className="exam-import__head">
            <div>
              <strong>从成绩单截图识别</strong>
              <span>支持“我的成绩 + 班级信息”两张表，{isGlmOcr ? 'GLM-OCR' : 'AI'} 自动填到下面</span>
            </div>
            <Badge tone={visionReady ? 'success' : 'plain'}>{visionReady ? (isGlmOcr ? 'GLM-OCR 已就绪' : 'AI 识图已配置') : '未配置识图'}</Badge>
          </div>
          <div className="exam-import__body">
            <div
              className={`exam-import__drop ${image ? 'has-image' : ''}`}
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDrop}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') fileRef.current?.click(); }}
            >
              {image ? <img src={image} alt="成绩单截图" /> : <span>点击上传 / 拖拽 / Ctrl+V 粘贴成绩单截图</span>}
            </div>
            <div className="exam-import__side">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => { handleFile(e.target.files?.[0]); e.target.value = ''; }}
              />
              <Button size="sm" variant="secondary" icon="sparkles" onClick={runAI} loading={aiBusy} disabled={!image || !visionReady}>
                {ocrLabel} 识别并填入
              </Button>
              {image && <Button size="sm" variant="ghost" onClick={() => { setImage(''); setAiStatus(''); }}>移除图片</Button>}
              {!visionReady && <p className="exam-import__hint">先在「设置 → AI 大模型接入」里配置识图服务（默认 GLM-OCR）。</p>}
              {aiStatus && <p className="exam-import__status">{aiStatus}</p>}
            </div>
          </div>
        </div>
        )}

        <div className="exam-form-grid">
          <Field label="考试名称" required>
            <input type="text" value={form.name} onChange={(e) => setField('name', e.target.value)} placeholder="如：高三第一学期期中考试" />
          </Field>
          <Field label="考试日期">
            <input type="date" value={form.date} onChange={(e) => setField('date', e.target.value)} />
          </Field>
          <Field label="类型">
            <select value={form.type} onChange={(e) => setField('type', e.target.value)}>
              {EXAM_TYPES.map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}
            </select>
          </Field>
        </div>

        <div className="exam-editor-head">
          <span>总分 <em>{totalRate ? `得分率 ${totalRate}` : '可留空'}</em></span>
          <button type="button" className="text-action" onClick={fillDefaults}>使用默认满分</button>
        </div>
        <div className="exam-total-grid">
          <Field label="总分">
            <input type="number" min="0" step="0.5" value={form.totalScore} onChange={(e) => setField('totalScore', e.target.value)} placeholder="617" />
          </Field>
          <Field label="总分满分">
            <input type="number" min="0" step="0.5" value={form.totalFull} onChange={(e) => setField('totalFull', e.target.value)} placeholder="750" />
          </Field>
          {TOTAL_RANK_FIELDS.map((field) => (
            <Field key={field.key} label={field.label}>
              <input type="number" min="0" value={form[field.key]} onChange={(e) => setField(field.key, e.target.value)} placeholder="—" />
            </Field>
          ))}
          <Field label="一本分差">
            <input type="number" step="0.5" value={form.firstLineDiff} onChange={(e) => setField('firstLineDiff', e.target.value)} placeholder="+141" />
          </Field>
          <Field label="本科分差">
            <input type="number" step="0.5" value={form.undergradLineDiff} onChange={(e) => setField('undergradLineDiff', e.target.value)} placeholder="+259" />
          </Field>
        </div>

        <div className="exam-editor-head">
          <span>单科成绩 <em>原始分和等级分可以同时填</em></span>
          <span className="exam-editor-legend">位次 / 分差 / 班级对比都在下面</span>
        </div>
        <div className="exam-table-scroll">
          <table className="exam-input-table">
            <thead>
              <tr>
                <th>科目</th>
                <th>分数</th>
                <th>满分</th>
                <th>等级分</th>
                {SUBJECT_RANK_FIELDS.map((field) => <th key={field.key}>{field.label}</th>)}
                <th>一本分差</th>
                <th>本科分差</th>
              </tr>
            </thead>
            <tbody>
              {subjects.map((subject) => {
                const cell = form.subjects[subject.id];
                return (
                  <tr key={subject.id}>
                    <th scope="row" style={{ color: subject.color }}>{subject.short} {subject.name}</th>
                    <td><input type="number" min="0" step="0.5" value={cell.score} onChange={(e) => setSubject(subject.id, 'score', e.target.value)} aria-label={`${subject.name}分数`} /></td>
                    <td><input type="number" min="0" step="0.5" value={cell.full} onChange={(e) => setSubject(subject.id, 'full', e.target.value)} aria-label={`${subject.name}满分`} /></td>
                    <td><input type="number" min="0" step="0.5" value={cell.gradedScore} onChange={(e) => setSubject(subject.id, 'gradedScore', e.target.value)} aria-label={`${subject.name}等级分`} /></td>
                    {SUBJECT_RANK_FIELDS.map((field) => (
                      <td key={field.key}>
                        <input type="number" min="0" value={cell[field.key]} onChange={(e) => setSubject(subject.id, field.key, e.target.value)} aria-label={`${subject.name}${field.label}位次`} />
                      </td>
                    ))}
                    <td><input type="number" step="0.5" value={cell.firstLineDiff} onChange={(e) => setSubject(subject.id, 'firstLineDiff', e.target.value)} aria-label={`${subject.name}一本分差`} /></td>
                    <td><input type="number" step="0.5" value={cell.undergradLineDiff} onChange={(e) => setSubject(subject.id, 'undergradLineDiff', e.target.value)} aria-label={`${subject.name}本科分差`} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <details className="exam-class-details">
          <summary>班级信息（选填，AI 识别会自动填）</summary>
          <div className="exam-table-scroll">
            <table className="exam-input-table">
              <thead>
                <tr>
                  <th>科目</th>
                  <th>行政班平均</th>
                  <th>行政班最高</th>
                  <th>教学班平均</th>
                  <th>教学班最高</th>
                </tr>
              </thead>
              <tbody>
                {subjects.map((subject) => {
                  const cell = form.subjects[subject.id];
                  return (
                    <tr key={subject.id}>
                      <th scope="row" style={{ color: subject.color }}>{subject.short} {subject.name}</th>
                      <td><input type="number" step="0.01" value={cell.classAverage} onChange={(e) => setSubject(subject.id, 'classAverage', e.target.value)} aria-label={`${subject.name}行政班平均`} /></td>
                      <td><input type="number" step="0.01" value={cell.classHighest} onChange={(e) => setSubject(subject.id, 'classHighest', e.target.value)} aria-label={`${subject.name}行政班最高`} /></td>
                      <td><input type="number" step="0.01" value={cell.teachingAverage} onChange={(e) => setSubject(subject.id, 'teachingAverage', e.target.value)} aria-label={`${subject.name}教学班平均`} /></td>
                      <td><input type="number" step="0.01" value={cell.teachingHighest} onChange={(e) => setSubject(subject.id, 'teachingHighest', e.target.value)} aria-label={`${subject.name}教学班最高`} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </details>

        <Field label="备注" hint="考试难度、失分点、排名变化等">
          <textarea rows={3} value={form.notes} onChange={(e) => setField('notes', e.target.value)} placeholder="如：数学导数大题失分，英语阅读超时；这次年级排名比上次进步 30 名。" />
        </Field>
        {error && <div className="inline-error"><Icon name="alert" size={15} /><span>{error}</span></div>}
      </div>
    </Modal>
  );
}

function makeEmptyPlan() {
  return { name: '', date: '', type: 'important', notes: '' };
}

function planToForm(plan) {
  if (!plan) return makeEmptyPlan();
  return {
    name: plan.name || '',
    date: plan.date || '',
    type: plan.type || 'important',
    notes: plan.notes || '',
  };
}

function PlanModal({ open, initial, onClose, onSave }) {
  const [form, setForm] = useState(makeEmptyPlan);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setForm(planToForm(initial));
    setError('');
  }, [open, initial]);

  function setField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setError('');
  }

  function handleSave() {
    if (!form.name.trim()) {
      setError('请填写考试名称');
      return;
    }
    if (!form.date) {
      setError('请填写考试日期');
      return;
    }
    onSave({
      id: initial?.id || uid('p'),
      name: form.name.trim(),
      date: form.date,
      type: form.type,
      notes: form.notes.trim(),
      createdAt: initial?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? '编辑考试安排' : '添加考试安排'}
      subtitle="未来大考、模拟考都可以排进来，7 天计划会优先服务最近一场"
      size="md"
      footer={
        <>
          <span className="entry-footer-note"><Icon name="calendar" size={14} /> 只影响 AI 建议</span>
          <div className="entry-footer-actions">
            <Button variant="ghost" onClick={onClose}>取消</Button>
            <Button icon="check" onClick={handleSave}>{initial ? '保存修改' : '添加安排'}</Button>
          </div>
        </>
      }
    >
      <div className="exam-form">
        <div className="exam-form-grid exam-form-grid--two">
          <Field label="考试名称" required>
            <input type="text" value={form.name} onChange={(e) => setField('name', e.target.value)} placeholder="如：一模 / 二模 / 高考" />
          </Field>
          <Field label="日期" required>
            <input type="date" value={form.date} onChange={(e) => setField('date', e.target.value)} />
          </Field>
        </div>
        <div className="exam-form-grid exam-form-grid--two">
          <Field label="类型">
            <select value={form.type} onChange={(e) => setField('type', e.target.value)}>
              {EXAM_TYPES.map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}
            </select>
          </Field>
        </div>
        <Field label="备注" hint="范围、目标、注意事项">
          <textarea rows={3} value={form.notes} onChange={(e) => setField('notes', e.target.value)} placeholder="如：范围是必修+选择性必修，目标总分 620，重点看数学和物理。" />
        </Field>
        {error && <div className="inline-error"><Icon name="alert" size={15} /><span>{error}</span></div>}
      </div>
    </Modal>
  );
}

export default function Exams({ exams = [], examPlan = [], settings, ai, onSaveExam, onDeleteExam, onSavePlan, onDeletePlan, onAI }) {
  const [examOpen, setExamOpen] = useState(false);
  const [editingExam, setEditingExam] = useState(null);
  const [planOpen, setPlanOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState(null);
  const [typeFilter, setTypeFilter] = useState('all');
  const examSubjects = useMemo(
    () => examSubjectsFor(settings?.profile?.electives),
    [settings?.profile?.electives],
  );

  const sortedExams = useMemo(
    () => [...exams].sort((a, b) => String(b.date || b.createdAt || '').localeCompare(String(a.date || a.createdAt || ''))),
    [exams],
  );
  const sortedPlans = useMemo(
    () => [...examPlan].sort((a, b) => String(a.date || '9999').localeCompare(String(b.date || '9999'))),
    [examPlan],
  );
  const upcomingPlans = sortedPlans.filter((plan) => !plan.date || daysToExam(plan.date) >= 0);
  const pastPlans = sortedPlans.filter((plan) => plan.date && daysToExam(plan.date) < 0);
  const orderedPlans = [...upcomingPlans, ...pastPlans];
  const nextPlan = upcomingPlans.find((plan) => plan.date) || null;
  const latest = sortedExams[0] || null;
  const latestSummary = latest ? examSummary(latest, examSubjects) : null;
  const gaokaoDays = daysToExam(settings?.profile?.examDate);
  const importantCount = exams.filter((exam) => exam.type === 'important').length;
  const filteredExams = typeFilter === 'all' ? sortedExams : sortedExams.filter((exam) => exam.type === typeFilter);

  function closeExam() {
    setExamOpen(false);
    setEditingExam(null);
  }

  function openExam(exam) {
    setEditingExam(exam || null);
    setExamOpen(true);
  }

  function handleSaveExam(payload) {
    onSaveExam?.(payload);
    closeExam();
  }

  function closePlan() {
    setPlanOpen(false);
    setEditingPlan(null);
  }

  function openPlan(plan) {
    setEditingPlan(plan || null);
    setPlanOpen(true);
  }

  function handleSavePlan(payload) {
    onSavePlan?.(payload);
    closePlan();
  }

  return (
    <div className="page exams-page">
      <PageHeader
        eyebrow="成绩档案"
        title="历次考试与安排"
        description="支持大考常见的总分、单科、原始分/等级分、区/校/班位次、一本/本科分差和班级对比。只填一部分也能保存，AI 会说明数据缺口。"
        actions={
          <>
            <Button variant="ghost" icon="sparkles" onClick={() => onAI?.('analysis')}>AI 成绩诊断</Button>
            <Button variant="ghost" icon="calendar" onClick={() => onAI?.('plan')}>7 天计划</Button>
            <Button icon="plus" onClick={() => openExam()}>录入成绩</Button>
          </>
        }
      />

      <div className="exam-stats">
        <div className="exam-stat">
          <span>已记录考试</span>
          <strong>{exams.length}</strong>
          <em>{importantCount} 次大考</em>
        </div>
        <div className="exam-stat">
          <span>最近一场</span>
          <strong>{latest ? (latestSummary.rate || scoreText(latestSummary.score)) : '—'}</strong>
          <em>{latest ? `${latest.name} · ${examDateText(latest.date)}` : '还没有成绩记录'}</em>
        </div>
        <div className="exam-stat">
          <span>最近位次</span>
          <strong className="exam-stat__small">{latest && rankSummary(latestSummary.ranks) ? rankSummary(latestSummary.ranks) : latest?.rank || '—'}</strong>
          <em>{latest && (latestSummary.firstLineDiff != null || latestSummary.undergradLineDiff != null) ? `一本 ${signedText(latestSummary.firstLineDiff)} · 本科 ${signedText(latestSummary.undergradLineDiff)}` : '可录入区/校/班位次'}</em>
        </div>
        <div className="exam-stat">
          <span>下一场考试</span>
          <strong>{nextPlan ? daysText(nextPlan.date) : '未安排'}</strong>
          <em>{nextPlan ? `${nextPlan.name} · ${examDateText(nextPlan.date)}` : '在下方添加考试安排'}</em>
        </div>
        <div className="exam-stat">
          <span>距高考</span>
          <strong>{gaokaoDays != null ? `${gaokaoDays} 天` : '—'}</strong>
          <em>{settings?.profile?.examDate ? examDateText(settings.profile.examDate) : ''}</em>
        </div>
      </div>

      <div className="exam-ai-note">
        <span className="exam-ai-note__icon"><Icon name="sparkles" size={17} /></span>
        <div>
          <strong>成绩是 AI 分析里的证据，不是要套公式</strong>
          <p>原始分、等级分、位次、分差、班级平均可以混着录。AI 会说明缺失和数据口径，不会硬比不同满分或把原始分和等级分混在一起。</p>
        </div>
        <Button size="sm" variant="secondary" icon="sparkles" onClick={() => onAI?.('analysis')}>结合成绩分析</Button>
      </div>

      <div className="exam-layout">
        <section className="panel exam-plan-panel">
          <div className="panel__head">
            <div>
              <h2>近期考试安排</h2>
              <p>7 天计划优先服务最近一场</p>
            </div>
            <Button size="sm" variant="ghost" icon="plus" onClick={() => openPlan()}>添加</Button>
          </div>
          <div className="plan-list">
            {orderedPlans.length ? orderedPlans.map((plan) => {
              const type = examType(plan.type);
              const days = plan.date ? daysToExam(plan.date) : null;
              const past = days != null && days < 0;
              return (
                <article className={`plan-card ${past ? 'is-past' : ''}`} key={plan.id}>
                  <div className="plan-card__date">
                    <strong>{daysText(plan.date)}</strong>
                    <span>{plan.date ? examDateText(plan.date) : '未定'}</span>
                  </div>
                  <div className="plan-card__body">
                    <div className="plan-card__title">
                      <strong>{plan.name}</strong>
                      <span className="exam-type" style={{ color: type.color, background: type.soft }}>{type.name}</span>
                      {past && <span className="exam-past">已过</span>}
                    </div>
                    {plan.notes && <p>{plan.notes}</p>}
                  </div>
                  <div className="plan-card__actions">
                    <IconButton icon="edit" label="编辑安排" size={15} onClick={() => openPlan(plan)} />
                    <IconButton icon="trash" label="删除安排" size={15} onClick={() => onDeletePlan?.(plan.id)} />
                  </div>
                </article>
              );
            }) : (
              <div className="exam-empty">
                <strong>还没有考试安排</strong>
                <span>把接下来的一模、二模、大考排进来，AI 的 7 天计划会围着它转。</span>
                <Button size="sm" variant="secondary" icon="plus" onClick={() => openPlan()}>添加考试安排</Button>
              </div>
            )}
          </div>
        </section>

        <section className="panel exam-history-panel">
          <div className="panel__head">
            <div>
              <h2>成绩记录</h2>
              <p>不要求格式统一，缺哪项就空着</p>
            </div>
            <div className="exam-history-actions">
              <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} aria-label="筛选考试类型">
                <option value="all">全部类型</option>
                {EXAM_TYPES.map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}
              </select>
              <Button size="sm" variant="secondary" icon="plus" onClick={() => openExam()}>录入</Button>
            </div>
          </div>
          <div className="exam-list">
            {filteredExams.length ? filteredExams.map((exam) => {
              const type = examType(exam.type);
              const summary = examSummary(exam, examSubjects);
              const ranks = rankSummary(summary.ranks);
              const hasDiffs = summary.firstLineDiff != null || summary.undergradLineDiff != null;
              return (
                <article className="score-card" key={exam.id}>
                  <div className="score-card__head">
                    <div className="score-card__title">
                      <span className="exam-date">{examDateText(exam.date)}</span>
                      <strong>{exam.name}</strong>
                      <span className="exam-type" style={{ color: type.color, background: type.soft }}>{type.name}</span>
                    </div>
                    <div className="score-card__numbers">
                      {summary.score != null && (
                        <span className="exam-total">
                          <b>{scoreText(summary.score)}</b>
                          {summary.full ? <em> / {scoreText(summary.full)}</em> : null}
                          <i>{summary.label}</i>
                        </span>
                      )}
                      {summary.rate && <span className="exam-rate">得分率 <b>{summary.rate}</b></span>}
                      {ranks && <span className="exam-rank">{ranks}</span>}
                      {hasDiffs && <span className="exam-rank">一本 <b>{signedText(summary.firstLineDiff)}</b> · 本科 <b>{signedText(summary.undergradLineDiff)}</b></span>}
                      <div className="score-card__actions">
                        <IconButton icon="edit" label="编辑成绩" size={15} onClick={() => openExam(exam)} />
                        <IconButton icon="trash" label="删除成绩" size={15} onClick={() => onDeleteExam?.(exam.id)} />
                      </div>
                    </div>
                  </div>
                  {summary.subjects.length > 0 && (
                    <div className="exam-subject-grid">
                      {summary.subjects.map((item) => (
                        <div className="exam-subject" key={item.subject.id}>
                          <div className="exam-subject__top">
                            <span style={{ color: item.subject.color }}>{item.subject.name}</span>
                            <b>{scoreText(item.effective)}{item.full ? ` / ${scoreText(item.full)}` : ''}</b>
                          </div>
                          {(item.graded != null && item.raw != null && item.graded !== item.raw) || item.ranks.school !== '' || item.firstLineDiff != null || item.classAverage != null ? (
                            <div className="exam-subject__meta">
                              {item.graded != null && item.raw != null && item.graded !== item.raw ? <span>原始 {scoreText(item.raw)} · 等级 {scoreText(item.graded)}</span> : null}
                              {item.ranks.school !== '' || item.ranks.district !== '' ? <span>校 {scoreText(item.ranks.school)} · 区 {scoreText(item.ranks.district)}</span> : null}
                              {item.firstLineDiff != null ? <span>一本 {signedText(item.firstLineDiff)}</span> : null}
                              {item.classAverage != null ? <span>班均 {scoreText(item.classAverage)}</span> : null}
                            </div>
                          ) : null}
                          {item.rate != null && (
                            <div className="exam-subject__bar">
                              <span style={{ width: `${Math.max(2, Math.min(100, item.rate))}%`, background: item.subject.color }} />
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                  <details className="exam-detail">
                    <summary>详细成绩 / 班级信息</summary>
                    <div className="exam-table-scroll">
                      <table className="exam-detail-table">
                        <thead>
                          <tr>
                            <th>科目</th>
                            <th>分数</th>
                            <th>等级分</th>
                            <th>区</th>
                            <th>校</th>
                            <th>班</th>
                            <th>教学班</th>
                            <th>一本</th>
                            <th>本科</th>
                            <th>班均</th>
                            <th>班最高</th>
                            <th>教均</th>
                            <th>教最高</th>
                          </tr>
                        </thead>
                        <tbody>
                          {summary.subjects.map((item) => (
                            <tr key={item.subject.id}>
                              <th scope="row" style={{ color: item.subject.color }}>{item.subject.name}</th>
                              <td>{scoreText(item.raw)}</td>
                              <td>{scoreText(item.graded)}</td>
                              <td>{scoreText(item.ranks.district)}</td>
                              <td>{scoreText(item.ranks.school)}</td>
                              <td>{scoreText(item.ranks.class)}</td>
                              <td>{scoreText(item.ranks.teaching)}</td>
                              <td>{signedText(item.firstLineDiff)}</td>
                              <td>{signedText(item.undergradLineDiff)}</td>
                              <td>{scoreText(item.classAverage)}</td>
                              <td>{scoreText(item.classHighest)}</td>
                              <td>{scoreText(item.teachingAverage)}</td>
                              <td>{scoreText(item.teachingHighest)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {exam.notes && <p className="exam-notes">{exam.notes}</p>}
                    {exam.rank && !ranks && <p className="exam-notes">综合排名：{exam.rank}</p>}
                  </details>
                </article>
              );
            }) : (
              <div className="exam-empty">
                <strong>{exams.length ? '这个类型下还没有记录' : '还没有成绩记录'}</strong>
                <span>可以只录总分，也可以只录单科、位次、分差或备注；AI 会按数据完整度分析。</span>
                <Button size="sm" variant="secondary" icon="plus" onClick={() => openExam()}>录入考试成绩</Button>
              </div>
            )}
          </div>
        </section>
      </div>

      <ExamModal open={examOpen} initial={editingExam} ai={ai} onClose={closeExam} onSave={handleSaveExam} subjects={examSubjects} />
      <PlanModal open={planOpen} initial={editingPlan} onClose={closePlan} onSave={handleSavePlan} />
    </div>
  );
}
