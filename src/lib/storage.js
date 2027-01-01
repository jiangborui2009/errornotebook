import { createInitialDB, DEFAULT_SETTINGS } from '../data/seed.js';
import { normalizeElectives } from '../data/taxonomy.js';
import { countEssayChars } from './essay.js';
import { normalizeModelingSettings } from './modeling/config.js';
import { sanitizeRetiredAiKeys } from './retiredKeys.js';
import { normalizeN1 } from './modeling/n1.js';
import { createEmptyTeach, normalizeTeach } from './teach.js';

export const STORAGE_KEY = 'shiyi_wrongbook_v1';
export const BACKUP_KEY = 'shiyi_wrongbook_backup';

const IDB_NAME = 'shiyi_wrongbook_db';
const IDB_VERSION = 1;
const IDB_STORE = 'state';
const IDB_KEY = 'db';

let idbPromise = null;

function openIDB() {
  if (idbPromise) return idbPromise;
  idbPromise = new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('当前浏览器不支持 IndexedDB，请用启动.command 打开'));
      return;
    }
    let request;
    try {
      request = indexedDB.open(IDB_NAME, IDB_VERSION);
    } catch (error) {
      reject(error);
      return;
    }
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('无法打开本机数据库'));
    request.onblocked = () => reject(new Error('本机数据库被其他页面占用，请关闭其他页面后重试'));
  }).catch((error) => {
    idbPromise = null;
    throw error;
  });
  return idbPromise;
}

function idbGet() {
  return openIDB().then((db) => new Promise((resolve, reject) => {
    const request = db.transaction(IDB_STORE, 'readonly').objectStore(IDB_STORE).get(IDB_KEY);
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error || new Error('读取本机数据库失败'));
  }));
}

function idbPut(value) {
  return openIDB().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(value, IDB_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('写入本机数据库失败'));
    tx.onabort = () => reject(tx.error || new Error('写入本机数据库被中止'));
  }));
}

function idbClear() {
  return openIDB().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('清空本机数据库失败'));
  }));
}

function mergeSettings(settings = {}) {
  const profile = { ...DEFAULT_SETTINGS.profile, ...(settings.profile || {}) };
  profile.electives = normalizeElectives(profile.electives);
  const storedAi = settings.ai || {};
  const rawLevel = ['off', 'low', 'high'].includes(storedAi.thinkingLevel) ? storedAi.thinkingLevel : '';
  // 1.0.7：旧版默认「低思考」在没有被用户主动改过时迁移为「关闭」；主动选过的保留
  const thinkingLevel =
    storedAi.thinkingLevelExplicit === true
      ? rawLevel || 'off'
      : rawLevel === 'low'
        ? 'off'
        : rawLevel || DEFAULT_SETTINGS.ai.thinkingLevel;
  const ai = sanitizeRetiredAiKeys({
    ...DEFAULT_SETTINGS.ai,
    ...storedAi,
    thinkingLevel,
    thinkingLevelExplicit: storedAi.thinkingLevelExplicit === true,
    features: { ...DEFAULT_SETTINGS.ai.features, ...(storedAi.features || {}) },
  });
  return {
    ...DEFAULT_SETTINGS,
    ...settings,
    profile,
    ai,
    paper: { ...DEFAULT_SETTINGS.paper, ...(settings.paper || {}) },
    sync: { ...DEFAULT_SETTINGS.sync, ...(settings.sync || {}) },
    updates: { ...DEFAULT_SETTINGS.updates, ...(settings.updates || {}) },
    modeling: normalizeModelingSettings(settings.modeling),
  };
}

// schema v1 → v2 迁移：补齐 settings.modeling、n1、simulatorLogs；复盘记录字段原样保留
function migrateDB(parsed) {
  const n1 = normalizeN1(parsed?.n1);
  const simulatorLogs = (Array.isArray(parsed?.simulatorLogs) ? parsed.simulatorLogs : [])
    .filter((log) => log && typeof log === 'object')
    .map((log, index) => ({
      ...log,
      id: log.id || `sim_${Date.now()}_${index}`,
      at: log.at || new Date().toISOString(),
    }));
  return { schemaVersion: 2, n1, simulatorLogs };
}

function normalizeEssayRecord(essay, index = 0) {
  const body = String(essay?.body || '');
  return {
    id: essay?.id || `e_import_${Date.now()}_${index}`,
    title: String(essay?.title || '').trim(),
    source: String(essay?.source || ''),
    body,
    date: essay?.date || '',
    durationMin: essay?.durationMin == null || essay?.durationMin === '' ? null : Number(essay.durationMin) || null,
    wordCount: essay?.wordCount == null ? countEssayChars(body) : Number(essay.wordCount) || 0,
    promptImage: essay?.promptImage || '',
    bodyImage: essay?.bodyImage || '',
    optimized: String(essay?.optimized || ''),
    optimizedAt: essay?.optimizedAt || '',
    optimizationModel: essay?.optimizationModel || '',
    createdAt: essay?.createdAt || new Date().toISOString(),
    updatedAt: essay?.updatedAt || new Date().toISOString(),
  };
}

function normalizeEssayList(essays) {
  return (Array.isArray(essays) ? essays : [])
    .filter((essay) => essay && typeof essay === 'object')
    .map((essay, index) => normalizeEssayRecord(essay, index))
    .filter((essay) => essay.title || essay.body);
}

function normalizeDB(parsed) {
  if (!parsed || !Array.isArray(parsed.questions)) {
    throw new Error('本机数据格式不正确');
  }
  const questions = parsed.questions
    .filter((q) => !String(q?.id || '').startsWith('q_seed_'))
    .map((q) => ({
      ...q,
      tags: Array.isArray(q.tags) ? q.tags : [],
      reviewRecords: Array.isArray(q.reviewRecords) ? q.reviewRecords : [],
      reviewCount: Number(q.reviewCount || q.reviewRecords?.length || 0),
    }));
  const questionIds = new Set(questions.map((q) => q.id));
  return {
    ...createInitialDB(),
    ...parsed,
    ...migrateDB(parsed),
    questions,
    paperIds: (Array.isArray(parsed.paperIds) ? parsed.paperIds : []).filter((id) => questionIds.has(id)),
    exams: Array.isArray(parsed.exams) ? parsed.exams : [],
    examPlan: Array.isArray(parsed.examPlan) ? parsed.examPlan : [],
    essays: normalizeEssayList(parsed.essays),
    teach: normalizeTeach(parsed.teach),
    settings: mergeSettings(parsed.settings),
  };
}

export async function loadDB() {
  const stored = await idbGet();
  if (stored) return normalizeDB(stored);

  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw) {
    let parsed = null;
    try {
      parsed = JSON.parse(raw);
    } catch (error) {
      parsed = null;
    }
    if (parsed && Array.isArray(parsed.questions)) {
      const normalized = normalizeDB(parsed);
      await idbPut(normalized);
      try { localStorage.removeItem(STORAGE_KEY); } catch (error) {}
      return normalized;
    }
    try { localStorage.setItem(BACKUP_KEY, raw); } catch (error) {}
  }

  const initial = createInitialDB();
  await idbPut(initial);
  return initial;
}

export async function saveDB(db) {
  try {
    await idbPut({ ...db, updatedAt: new Date().toISOString() });
    return { ok: true };
  } catch (error) {
    console.error('保存失败', error);
    const message = error?.name === 'QuotaExceededError'
      ? '本机存储空间不足，请清理磁盘或导出备份'
      : error?.message || '本机数据库写入失败';
    return { ok: false, error: message };
  }
}

export function exportDB(db) {
  return JSON.stringify(
    {
      app: 'shiyi-wrongbook',
      exportedAt: new Date().toISOString(),
      ...db,
    },
    null,
    2,
  );
}

export function validateImport(raw) {
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('文件不是有效的 JSON。');
  }
  if (!parsed || !Array.isArray(parsed.questions)) {
    throw new Error('文件缺少 questions 数据，不是拾遗错题本备份。');
  }
  const questions = parsed.questions
    .map((q, index) => {
      if (!q || !q.subject || !q.stem) {
        throw new Error(`第 ${index + 1} 条记录缺少学科或题干。`);
      }
      return {
        ...q,
        id: q.id || `q_import_${Date.now()}_${index}`,
        tags: Array.isArray(q.tags) ? q.tags : [],
        reviewRecords: Array.isArray(q.reviewRecords) ? q.reviewRecords : [],
        reviewCount: Number(q.reviewCount || q.reviewRecords?.length || 0),
      };
    })
    .filter((q) => !String(q.id || '').startsWith('q_seed_'));
  const exams = (Array.isArray(parsed.exams) ? parsed.exams : [])
    .filter((exam) => exam && exam.name)
    .map((exam, index) => ({
      ...exam,
      id: exam.id || `e_import_${Date.now()}_${index}`,
      date: exam.date || '',
      type: exam.type || 'other',
      totalScore: exam.totalScore ?? null,
      totalFull: exam.totalFull ?? null,
      rank: exam.rank || '',
      notes: exam.notes || '',
      subjects: exam.subjects && typeof exam.subjects === 'object' ? exam.subjects : {},
      createdAt: exam.createdAt || new Date().toISOString(),
      updatedAt: exam.updatedAt || new Date().toISOString(),
    }));
  const examPlan = (Array.isArray(parsed.examPlan) ? parsed.examPlan : [])
    .filter((plan) => plan && plan.name)
    .map((plan, index) => ({
      ...plan,
      id: plan.id || `p_import_${Date.now()}_${index}`,
      date: plan.date || '',
      type: plan.type || 'other',
      notes: plan.notes || '',
      createdAt: plan.createdAt || new Date().toISOString(),
      updatedAt: plan.updatedAt || new Date().toISOString(),
    }));
  const essays = normalizeEssayList(parsed.essays);
  const questionIds = new Set(questions.map((q) => q.id));
  return {
    ...createInitialDB(),
    ...parsed,
    ...migrateDB(parsed),
    questions,
    paperIds: (Array.isArray(parsed.paperIds) ? parsed.paperIds : []).filter((id) => questionIds.has(id)),
    exams,
    examPlan,
    essays,
    teach: normalizeTeach(parsed.teach),
    settings: mergeSettings(parsed.settings),
  };
}

export function downloadText(filename, content, type = 'application/json') {
  if (window.ShiyiBridge && typeof window.ShiyiBridge.saveBase64 === 'function') {
    try {
      const bytes = new TextEncoder().encode(content);
      let binary = '';
      const chunk = 0x8000;
      for (let i = 0; i < bytes.length; i += chunk) {
        binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
      }
      window.ShiyiBridge.saveBase64(btoa(binary), filename, type);
      return;
    } catch (error) {
      console.warn('原生保存失败，回退到浏览器下载。', error);
    }
  }
  const blob = new Blob([content], { type: `${type};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export async function storageUsage() {
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const estimate = await navigator.storage.estimate();
      return { bytes: estimate.usage || 0, quota: estimate.quota || 0 };
    }
  } catch (error) {}
  return { bytes: 0, quota: 0 };
}

export async function clearDB() {
  await idbClear();
  try { localStorage.removeItem(STORAGE_KEY); } catch (error) {}
}

export function createEmptyDB() {
  return {
    ...createInitialDB(),
    questions: [],
    paperIds: [],
    settings: mergeSettings({ ...DEFAULT_SETTINGS, onboarding: false }),
  };
}
