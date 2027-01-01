import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from './components/Icon.jsx';
import { Button, IconButton, Toast } from './components/ui.jsx';
import Dashboard from './views/Dashboard.jsx';
import QuestionBank from './views/QuestionBank.jsx';
import PaperBuilder from './views/PaperBuilder.jsx';
import Analysis from './views/Analysis.jsx';
import Review from './views/Review.jsx';
import Exams from './views/Exams.jsx';
import Essays from './views/Essays.jsx';
import Checkin from './views/Checkin.jsx';
import Settings from './views/Settings.jsx';
import Modeling from './views/Modeling.jsx';
import TeachPlan from './views/TeachPlan.jsx';
import EntryModal from './components/EntryModal.jsx';
import QuestionDrawer from './components/QuestionDrawer.jsx';
import AIModal from './components/AIModal.jsx';
import Onboarding from './components/Onboarding.jsx';
import { UpdateBanner, UpdateModal } from './components/UpdateNotice.jsx';
import PaperDocument from './components/PaperDocument.jsx';
import {
  createEmptyDB,
  downloadText,
  exportDB,
  loadDB,
  saveDB,
  validateImport,
} from './lib/storage.js';
import { dueQuestions, nextReviewDate, subjectStats } from './lib/stats.js';
import { daysToExam, formatDate, uid } from './lib/format.js';
import { aiStatus, isAIReady } from './lib/ai.js';
import { mergeSnapshots, syncNow } from './lib/sync.js';
import { APP_VERSION, UPDATE_CHECK_INTERVAL, UPDATE_FOCUS_GAP, checkForUpdates, loadUpdateMemory, saveUpdateMemory } from './lib/updates.js';
import { runInAppUpdate } from './lib/updater.js';
import { activeSubjectsFor, normalizeElectives } from './data/taxonomy.js';
import { normalizeModelingSettings } from './lib/modeling/config.js';
import { normalizeN1 } from './lib/modeling/n1.js';
import { createEmptyTeach } from './lib/teach.js';

const PRIMARY_NAV = [
  { id: 'dashboard', label: '总览', short: '总览', icon: 'home' },
  { id: 'bank', label: '错题库', short: '错题', icon: 'library' },
  { id: 'review', label: '今日复盘', short: '复盘', icon: 'review' },
  { id: 'essays', label: '作文本', short: '作文', icon: 'pen' },
  { id: 'paper', label: '组卷打印', short: '组卷', icon: 'paper' },
];

const MORE_NAV = [
  { id: 'analysis', label: '薄弱分析', short: '分析', icon: 'chart' },
  { id: 'modeling', label: '模型中心', short: '模型', icon: 'target' },
  { id: 'exams', label: '成绩档案', short: '成绩', icon: 'calendar' },
  { id: 'checkin', label: '学习签到', short: '签到', icon: 'flame' },
];

const TEACH_NAV = [
  { id: 'teach', label: '讲题台', short: '讲题', icon: 'target' },
];

const NAV = [...PRIMARY_NAV, ...MORE_NAV, ...TEACH_NAV];
const MOBILE_PRIMARY_NAV = PRIMARY_NAV.filter((item) => item.id !== 'paper');
const MOBILE_MORE_NAV = [...PRIMARY_NAV.filter((item) => item.id === 'paper'), ...MORE_NAV, ...TEACH_NAV];
const MOBILE_MORE_ROUTES = new Set(['paper', ...MORE_NAV.map((item) => item.id), ...TEACH_NAV.map((item) => item.id)]);
const MORE_SHEET_DESC = {
  paper: '选题、排版、打印与导出 PDF',
  analysis: '薄弱知识点与掌握度',
  modeling: '校准闭环、诊断 2.0、模拟器与 N1 实验',
  exams: '历次成绩与考试安排',
  checkin: '录题签到、连续天数与里程碑',
  settings: 'AI、选科与数据备份',
  teach: '讲题优先级、讲解草稿与打印（教师试用）',
};

const VALID_ROUTES = new Set([...NAV.map((n) => n.id), 'settings']);

function readRoute() {
  const hash = window.location.hash.replace(/^#\/?/, '');
  return VALID_ROUTES.has(hash) ? hash : 'dashboard';
}

export default function App() {
  const [db, setDb] = useState(createEmptyDB);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [storageEstimate, setStorageEstimate] = useState({ usage: 0, quota: 0 });
  const [route, setRoute] = useState(readRoute);
  const [moreOpen, setMoreOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [entryOpen, setEntryOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [detailId, setDetailId] = useState(null);
  const [aiAction, setAiAction] = useState(null);
  const [bankPreset, setBankPreset] = useState(null);
  const [analysisPreset, setAnalysisPreset] = useState(null);
  const [reviewFocus, setReviewFocus] = useState(null);
  const [reviewKey, setReviewKey] = useState(0);
  const [updateState, setUpdateState] = useState({ checking: false, info: null, error: '', checkedAt: '' });
  const [installState, setInstallState] = useState({ running: false, phase: '', percent: null, message: '', error: '' });
  const [updateModal, setUpdateModal] = useState(null);
  const [dismissedUpdate, setDismissedUpdate] = useState(() => loadUpdateMemory().dismissedUpdate || '');
  const [seenNotices, setSeenNotices] = useState(() => loadUpdateMemory().seenNotices || []);
  const storageErrorShown = React.useRef(false);

  const questions = db.questions;
  const settings = db.settings;
  const paperIds = db.paperIds || [];
  const exams = db.exams || [];
  const examPlan = db.examPlan || [];
  const essays = db.essays || [];
  const teach = useMemo(() => db.teach || createEmptyTeach(), [db.teach]);
  const detailQuestion = questions.find((q) => q.id === detailId) || null;
  const selectedPaperQuestions = paperIds.map((id) => questions.find((q) => q.id === id)).filter(Boolean);
  const due = useMemo(() => dueQuestions(questions), [questions]);
  const stats = useMemo(() => subjectStats(questions), [questions]);
  const activeSubjects = useMemo(() => activeSubjectsFor(settings.profile?.electives), [settings.profile?.electives]);
  const aiReady = isAIReady(settings.ai);
  const examDays = daysToExam(settings.profile.examDate);
  const todayKey = formatDate(new Date(), 'YYYY-MM-DD');
  const checkedInToday = questions.some((q) => formatDate(q.createdAt, 'YYYY-MM-DD') === todayKey);

  useEffect(() => {
    const handle = () => setRoute(readRoute());
    window.addEventListener('hashchange', handle);
    return () => window.removeEventListener('hashchange', handle);
  }, []);

  // 1.0.9：服务端返回「旧版本已停用识图」时，明确告知并强制引导更新
  useEffect(() => {
    const handleVersionRequired = (event) => {
      const detail = event?.detail || {};
      showToast({
        type: 'error',
        message: detail.message || '当前版本已停止在线服务，请立即更新到最新版后继续使用。',
        duration: 6000,
      });
      setUpdateModal({ type: 'update', required: true });
      runUpdateCheck({ manual: true });
    };
    window.addEventListener('shiyi:version-required', handleVersionRequired);
    return () => window.removeEventListener('shiyi:version-required', handleVersionRequired);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (MORE_NAV.some((item) => item.id === route)) setMoreOpen(true);
    setMobileMoreOpen(false);
  }, [route]);

  useEffect(() => {
    if (!mobileMoreOpen) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') setMobileMoreOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mobileMoreOpen]);

  useEffect(() => {
    let cancelled = false;
    loadDB()
      .then((next) => {
        if (cancelled) return;
        // 老用户已有错题时不再弹出首次引导，选科可在设置里调整
        const loaded = next.questions?.length && next.settings?.onboarding
          ? { ...next, settings: { ...next.settings, onboarding: false } }
          : next;
        setDb(loaded);
        setReady(true);
        if (navigator.storage && navigator.storage.persist) {
          navigator.storage.persist().catch(() => {});
        }
      })
      .catch((error) => {
        if (cancelled) return;
        setLoadError(error?.message || '无法打开本机数据库');
        setReady(true);
      });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!ready || loadError) return undefined;
    let cancelled = false;
    saveDB(db).then((result) => {
      if (cancelled) return;
      if (!result.ok && !storageErrorShown.current) {
        storageErrorShown.current = true;
        setToast({ type: 'error', message: `保存失败：${result.error}。请及时导出备份。`, duration: 6000 });
      }
    });
    return () => { cancelled = true; };
  }, [db, ready, loadError]);

  useEffect(() => {
    if (!ready || loadError) return undefined;
    let cancelled = false;
    if (navigator.storage && navigator.storage.estimate) {
      navigator.storage.estimate()
        .then((estimate) => {
          if (!cancelled) setStorageEstimate({ usage: estimate.usage || 0, quota: estimate.quota || 0 });
        })
        .catch(() => {});
    }
    return () => { cancelled = true; };
  }, [db, ready, loadError]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    document.title = route === 'dashboard' ? '拾遗 · 高三全科错题本' : `${NAV.find((n) => n.id === route)?.label || '设置'} · 拾遗`;
  }, [route]);

  function showToast(message) {
    setToast(typeof message === 'string' ? { type: 'success', message } : { ...message, id: Date.now() });
  }

  function pushSystemNotice(title, body = '') {
    try {
      if (window.shiyiDesktop?.notify) {
        window.shiyiDesktop.notify(title, body);
        return;
      }
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted' && document.hidden) {
        new Notification(title, { body });
      }
    } catch {
      // 系统通知失败不影响页面内横幅
    }
  }

  async function runUpdateCheck({ manual = false } = {}) {
    setUpdateState((prev) => ({ ...prev, checking: true, error: '' }));
    try {
      const result = await checkForUpdates({ currentVersion: APP_VERSION });
      saveUpdateMemory({ lastCheckAt: Date.now() });
      setUpdateState({ checking: false, info: result, error: '', checkedAt: result.checkedAt });
      if (manual) {
        if (result.hasUpdate) {
          showToast({ type: 'info', message: `发现新版本 v${result.feed.latest}，点顶部「立即更新」即可安装` });
        } else {
          showToast({
            type: 'success',
            message: result.isDowngrade
              ? `当前 v${APP_VERSION} 高于 LTS 稳定版 v${result.feed.latest}，LTS 渠道不推送测试更新`
              : `已是最新版本 v${APP_VERSION}`,
          });
        }
      } else if (result.hasUpdate || result.notices.length > 0) {
        const firstNotice = result.notices[0];
        // 1.0.7：前台定时/聚焦检查也要推送，但同一版本、同一条公告只发一次系统通知
        const memory = loadUpdateMemory();
        if (result.hasUpdate) {
          const latest = result.feed.latest;
          if (memory.notifiedUpdate !== latest && memory.dismissedUpdate !== latest) {
            pushSystemNotice(`拾遗错题本 v${latest} 可用`, result.feed.notes?.[0] || '点击查看更新内容');
            saveUpdateMemory({ notifiedUpdate: latest });
          }
        } else if (firstNotice && !(memory.notifiedNotices || []).includes(firstNotice.id)) {
          pushSystemNotice(firstNotice.title, firstNotice.body || '');
          saveUpdateMemory({ notifiedNotices: Array.from(new Set([...(memory.notifiedNotices || []), firstNotice.id])) });
        }
      }
      // 1.0.9：不更新到最新版不允许使用在线服务——发现新版本即弹出不可关闭的更新窗口
      if (result.hasUpdate) {
        setUpdateModal((prev) => (prev?.type === 'notice' ? prev : { type: 'update', required: true }));
      }
      return result;
    } catch (error) {
      const message = error?.message || '检查更新失败';
      setUpdateState((prev) => ({ ...prev, checking: false, error: message }));
      if (manual) showToast({ type: 'error', message });
      return null;
    }
  }

  function applyInstallStatus(status) {
    const phase = String(status?.phase || '');
    const terminal = phase === 'error' || phase === 'manual' || phase === 'install' || phase === 'permission' || phase === 'done';
    setInstallState((prev) => ({
      running: terminal ? false : true,
      phase,
      percent: typeof status?.percent === 'number' ? status.percent : prev.percent,
      message: status?.message || prev.message,
      error: phase === 'error' ? status?.message || '更新失败' : '',
    }));
  }

  async function startUpdateInstall() {
    const feed = updateState.info?.feed;
    if (!feed || installState.running) return;
    setUpdateModal({ type: 'update' });
    setInstallState({ running: true, phase: 'preparing', percent: 0, message: '正在准备更新…', error: '' });
    try {
      const result = await runInAppUpdate(feed, { onStatus: applyInstallStatus });
      if (result?.mode === 'desktop') {
        setInstallState((prev) => ({
          ...prev,
          running: true,
          phase: 'apply',
          message: '更新已就绪，应用即将自动重启完成安装…',
          error: '',
        }));
      } else if (result?.mode === 'manual') {
        showToast({ type: 'info', message: '已开始下载安装包，下载完成后请手动安装' });
      }
    } catch (error) {
      setInstallState({
        running: false,
        phase: 'error',
        percent: null,
        message: '',
        error: error?.message || '更新失败',
      });
    }
  }

  function closeUpdateModal() {
    if (installState.running) return;
    if (updateModal?.required) return;
    setUpdateModal(null);
    setInstallState((prev) =>
      ['error', 'manual', 'install', 'permission', 'done'].includes(prev.phase)
        ? { running: false, phase: '', percent: null, message: '', error: '' }
        : prev,
    );
  }

  function dismissUpdate() {
    const latest = updateState.info?.feed?.latest;
    if (!latest) return;
    setDismissedUpdate(latest);
    saveUpdateMemory({ dismissedUpdate: latest });
  }

  function dismissNotice(notice) {
    if (!notice?.id) return;
    setSeenNotices((prev) => {
      const next = Array.from(new Set([...prev, notice.id]));
      saveUpdateMemory({ seenNotices: next });
      return next;
    });
  }

  function openNoticeModal(notice) {
    if (!notice) return;
    setUpdateModal({ type: 'notice', notice });
    dismissNotice(notice);
  }

  function navigate(next, payload) {
    setMobileMoreOpen(false);
    if (next === 'bank' && !payload) {
      setBankPreset({
        nonce: Date.now(),
        subject: 'all',
        knowledge: 'all',
        difficulty: 'all',
        mistakeType: 'all',
        stars: 'all',
        time: 'all',
        status: 'all',
        query: '',
        sort: 'priority',
      });
    }
    if (next === 'bank' && payload) setBankPreset({ ...payload, nonce: Date.now() });
    if (next === 'analysis' && !payload) setAnalysisPreset({ nonce: Date.now(), subject: 'all' });
    if (next === 'analysis' && payload) setAnalysisPreset({ ...payload, nonce: Date.now() });
    if (next === 'review' && !payload?.keepFocus) {
      setReviewFocus(null);
      setReviewKey((k) => k + 1);
    }
    setRoute(next);
    if (window.location.hash !== `#/${next}`) window.location.hash = `#/${next}`;
  }

  function openEntry(question = null) {
    setEditing(question);
    setEntryOpen(true);
  }

  function closeEntry() {
    setEntryOpen(false);
    setEditing(null);
  }

  async function handleSaveQuestion(question, options = {}) {
    setDb((prev) => {
      const exists = prev.questions.some((q) => q.id === question.id);
      return {
        ...prev,
        questions: exists
          ? prev.questions.map((q) => (q.id === question.id ? question : q))
          : [question, ...prev.questions],
      };
    });
    // 1.11：自动分题批量保存时逐条静默写入，由录入弹窗统一提示「已分条录入 N 道题」
    if (options?.silent) return;
    if (!editing) {
      showToast(checkedInToday ? '已保存，薄弱点分析已更新' : '已保存，今日签到成功，连续天数已更新');
    } else {
      showToast('错题已更新，分析数据已刷新');
    }
  }

  function toggleFavorite(id) {
    setDb((prev) => ({
      ...prev,
      questions: prev.questions.map((q) => (q.id === id ? { ...q, favorite: !q.favorite } : q)),
    }));
  }

  function deleteQuestion(id) {
    setDb((prev) => ({
      ...prev,
      questions: prev.questions.filter((q) => q.id !== id),
      paperIds: (prev.paperIds || []).filter((pid) => pid !== id),
    }));
    setDetailId(null);
    showToast('错题已删除');
  }

  function togglePaper(id) {
    setDb((prev) => {
      const ids = prev.paperIds || [];
      return {
        ...prev,
        paperIds: ids.includes(id) ? ids.filter((pid) => pid !== id) : [...ids, id],
      };
    });
  }

  function reorderPaper(ids) {
    setDb((prev) => ({ ...prev, paperIds: ids }));
  }

  function clearPaper() {
    setDb((prev) => ({ ...prev, paperIds: [] }));
  }

  function saveExam(exam) {
    const now = new Date().toISOString();
    const next = { ...exam, updatedAt: now };
    setDb((prev) => {
      const list = prev.exams || [];
      const exists = list.some((item) => item.id === next.id);
      return {
        ...prev,
        exams: exists ? list.map((item) => (item.id === next.id ? next : item)) : [next, ...list],
      };
    });
    showToast(exam.id ? '考试记录已更新' : '考试记录已保存');
  }

  function deleteExam(id) {
    if (!confirm('删除这次考试记录？')) return;
    setDb((prev) => ({ ...prev, exams: (prev.exams || []).filter((item) => item.id !== id) }));
    showToast('考试记录已删除');
  }

  function saveExamPlan(plan) {
    const now = new Date().toISOString();
    const next = { ...plan, updatedAt: now };
    setDb((prev) => {
      const list = prev.examPlan || [];
      const exists = list.some((item) => item.id === next.id);
      return {
        ...prev,
        examPlan: exists ? list.map((item) => (item.id === next.id ? next : item)) : [next, ...list],
      };
    });
    showToast(plan.id ? '考试安排已更新' : '考试安排已添加');
  }

  function deleteExamPlan(id) {
    if (!confirm('删除这条考试安排？')) return;
    setDb((prev) => ({ ...prev, examPlan: (prev.examPlan || []).filter((item) => item.id !== id) }));
    showToast('考试安排已删除');
  }

  function saveEssay(essay) {
    const now = new Date().toISOString();
    const next = { ...essay, updatedAt: now };
    setDb((prev) => {
      const list = prev.essays || [];
      const exists = list.some((item) => item.id === next.id);
      return {
        ...prev,
        essays: exists ? list.map((item) => (item.id === next.id ? next : item)) : [next, ...list],
      };
    });
    showToast('作文已保存');
  }

  function deleteEssay(id) {
    setDb((prev) => ({ ...prev, essays: (prev.essays || []).filter((item) => item.id !== id) }));
    showToast('作文已删除');
  }

  function updatePaperSettings(patch) {
    setDb((prev) => ({
      ...prev,
      settings: { ...prev.settings, paper: { ...prev.settings.paper, ...patch } },
    }));
  }

  function updateTeach(updater) {
    setDb((prev) => ({
      ...prev,
      teach: typeof updater === 'function' ? updater(prev.teach || createEmptyTeach()) : updater,
    }));
  }

  function recordReview(id, payload = {}) {
    const { result, note = '', predictedP, predictedModel = '', predictedAt = '', confidenceP } = payload;
    const now = new Date().toISOString();
    const record = { id: uid('r'), at: now, result, note: note || '' };
    // 1.11：记录复盘前的模型预测 p_good 与自评概率，用于样本外校准（N1 预测校准子研究）
    if (Number.isFinite(Number(predictedP))) {
      record.predictedP = Math.min(1, Math.max(0, Number(predictedP)));
      record.predictedModel = predictedModel || '';
      record.predictedAt = predictedAt || now;
    }
    if (Number.isFinite(Number(confidenceP))) {
      record.confidenceP = Math.min(1, Math.max(0, Number(confidenceP)));
    }
    const mastery = result === 'good' ? 'mastered' : 'shaky';
    const current = questions.find((q) => q.id === id);
    if (current) {
      const projected = {
        ...current,
        reviewRecords: [...(current.reviewRecords || []), record].slice(-80),
        reviewCount: Number(current.reviewCount || 0) + 1,
        lastReviewedAt: now,
        mastery,
      };
      const next = nextReviewDate(projected);
      const labels = { good: '已掌握', fuzzy: '仍模糊', bad: '未掌握' };
      showToast(`${labels[result]} · 下次复盘 ${formatDate(next, 'MM.DD')}`);
    }
    setDb((prev) => ({
      ...prev,
      questions: prev.questions.map((q) =>
        q.id === id
          ? {
              ...q,
              reviewRecords: [...(q.reviewRecords || []), record].slice(-80),
              reviewCount: Number(q.reviewCount || 0) + 1,
              lastReviewedAt: now,
              mastery,
              updatedAt: now,
            }
          : q,
      ),
    }));
  }

  function startReview(focusId = null) {
    setReviewFocus(focusId);
    setReviewKey((k) => k + 1);
    setDetailId(null);
    navigate('review', { keepFocus: true });
  }

  function openAI(type, payload = {}) {
    if (type === 'explain' || type === 'similar') {
      setAiAction({ type, question: payload, key: Date.now() });
    } else {
      setAiAction({ type, focusSubject: payload?.focusSubject || 'all', key: Date.now() });
    }
  }

  function configureAI() {
    setAiAction(null);
    navigate('settings');
    setTimeout(() => document.getElementById('ai')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 200);
  }

  function saveAIResult(type, text) {
    if (!aiAction?.question) return;
    const id = aiAction.question.id;
    setDb((prev) => ({
      ...prev,
      questions: prev.questions.map((q) =>
        q.id === id
          ? {
              ...q,
              ...(type === 'explain' ? { aiExplanation: text } : { aiSimilar: text }),
              updatedAt: new Date().toISOString(),
            }
          : q,
      ),
    }));
    showToast('AI 结果已保存到该错题');
  }

  function handlePrint() {
    if (!selectedPaperQuestions.length) {
      showToast({ type: 'error', message: '请先在组卷篮中选择题目' });
      return;
    }
    const previousTitle = document.title;
    document.title = settings.paper.title || '高三错题重组卷';
    const restore = () => {
      document.title = previousTitle;
      window.removeEventListener('afterprint', restore);
    };
    window.addEventListener('afterprint', restore);
    setTimeout(() => {
      window.print();
      setTimeout(restore, 5000);
    }, 80);
  }

  function handleExport() {
    const safeDb = {
      ...db,
      settings: {
        ...db.settings,
        ai: { ...db.settings.ai, apiKey: '', visionApiKey: '' },
        sync: { ...db.settings.sync, token: '' },
      },
    };
    downloadText(`拾遗错题本备份-${formatDate(new Date(), 'YYYYMMDD')}.json`, exportDB(safeDb));
    showToast('备份已导出（不含 API Key 和同步密钥）');
  }

  async function handleSync({ endpoint, token, mode }) {
    const localQuestions = db.questions;
    const localPaperIds = db.paperIds || [];
    const localExams = db.exams || [];
    const localExamPlan = db.examPlan || [];
    const localEssays = db.essays || [];
    const localN1 = db.n1 || null;
    const localSimulatorLogs = db.simulatorLogs || [];
    const result = await syncNow({
      endpoint,
      token,
      mode,
      questions: localQuestions,
      paperIds: localPaperIds,
      exams: localExams,
      examPlan: localExamPlan,
      essays: localEssays,
      n1: localN1,
      simulatorLogs: localSimulatorLogs,
    });
    const now = new Date().toISOString();
    setDb((prev) => {
      const next =
        mode === 'pull'
          ? {
              questions: result.questions,
              paperIds: result.paperIds,
              exams: result.exams || [],
              examPlan: result.examPlan || [],
              essays: result.essays || [],
              n1: result.n1 || prev.n1,
              simulatorLogs: result.simulatorLogs || [],
            }
          : mergeSnapshots(
              {
                questions: prev.questions,
                paperIds: prev.paperIds || [],
                exams: prev.exams || [],
                examPlan: prev.examPlan || [],
                essays: prev.essays || [],
                n1: prev.n1,
                simulatorLogs: prev.simulatorLogs || [],
              },
              {
                questions: result.questions,
                paperIds: result.paperIds,
                exams: result.exams || [],
                examPlan: result.examPlan || [],
                essays: result.essays || [],
                n1: result.n1,
                simulatorLogs: result.simulatorLogs || [],
              },
            );
      return {
        ...prev,
        questions: next.questions,
        paperIds: next.paperIds,
        exams: next.exams || prev.exams || [],
        examPlan: next.examPlan || prev.examPlan || [],
        essays: next.essays || prev.essays || [],
        n1: next.n1 || prev.n1,
        simulatorLogs: next.simulatorLogs || prev.simulatorLogs || [],
        settings: { ...prev.settings, sync: { ...prev.settings.sync, lastSyncAt: now } },
      };
    });
    return { ...result, localCount: localQuestions.length };
  }

  async function handleImport(raw) {
    try {
      const imported = validateImport(raw);
      imported.settings = {
        ...imported.settings,
        onboarding: false,
        ai: {
          ...imported.settings.ai,
          apiKey: settings.ai.apiKey,
          visionApiKey: settings.ai.visionApiKey,
          enabled: settings.ai.enabled,
        },
        sync: settings.sync,
      };
      setDb(imported);
      showToast(`已导入 ${imported.questions.length} 道错题${imported.essays?.length ? `、${imported.essays.length} 篇作文` : ''}`);
      return { ok: true, count: imported.questions.length, essays: imported.essays?.length || 0 };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  }

  function clearAll() {
    setDb({ ...createEmptyDB(), settings: { ...db.settings, onboarding: false } });
    showToast('错题本已清空，设置已保留');
  }

  async function saveSettings(next) {
    const electives = normalizeElectives(next.profile?.electives);
    setDb((prev) => ({
      ...prev,
      settings: { ...next, profile: { ...next.profile, electives } },
    }));
    return { ok: true };
  }

  // ===== 1.11 模型中心：设置、N1 实验、模拟器回测日志 =====
  function updateModeling(patch = {}) {
    setDb((prev) => {
      const current = normalizeModelingSettings(prev.settings.modeling);
      const nextModeling = {
        ...current,
        ...patch,
        simulator: { ...current.simulator, ...(patch.simulator || {}) },
      };
      return { ...prev, settings: { ...prev.settings, modeling: nextModeling } };
    });
  }

  function updateN1(patch = {}) {
    setDb((prev) => ({ ...prev, n1: normalizeN1({ ...(prev.n1 || {}), ...patch }) }));
  }

  function updateSimulatorLogs(nextLogs) {
    setDb((prev) => ({ ...prev, simulatorLogs: Array.isArray(nextLogs) ? nextLogs : [] }));
  }

  function completeOnboarding({ electives, ai }) {
    setDb((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        onboarding: false,
        profile: { ...prev.settings.profile, electives: normalizeElectives(electives) },
        ai: ai ? { ...prev.settings.ai, ...ai } : prev.settings.ai,
      },
    }));
    showToast(ai?.apiKey ? '选科与 AI 配置完成，可以开始录题了' : '选科完成，之后可在设置里配置 AI Key');
  }

  const autoSyncStarted = useRef(false);
  useEffect(() => {
    if (!ready || loadError) return undefined;
    if (autoSyncStarted.current) return undefined;
    const sync = settings.sync;
    if (!sync?.enabled || !sync?.autoOnOpen || !sync.endpoint || !sync.token) return;
    autoSyncStarted.current = true;
    const timer = setTimeout(async () => {
      try {
        const result = await syncNow({
          endpoint: sync.endpoint,
          token: sync.token,
          mode: 'merge',
          questions: db.questions,
          paperIds: db.paperIds || [],
          exams: db.exams || [],
          examPlan: db.examPlan || [],
          essays: db.essays || [],
          n1: db.n1 || null,
          simulatorLogs: db.simulatorLogs || [],
        });
        const now = new Date().toISOString();
        setDb((prev) => {
          const merged = mergeSnapshots(
            {
              questions: prev.questions,
              paperIds: prev.paperIds || [],
              exams: prev.exams || [],
              examPlan: prev.examPlan || [],
              essays: prev.essays || [],
              n1: prev.n1,
              simulatorLogs: prev.simulatorLogs || [],
            },
            {
              questions: result.questions,
              paperIds: result.paperIds,
              exams: result.exams || [],
              examPlan: result.examPlan || [],
              essays: result.essays || [],
              n1: result.n1,
              simulatorLogs: result.simulatorLogs || [],
            },
          );
          return {
            ...prev,
            questions: merged.questions,
            paperIds: merged.paperIds,
            exams: merged.exams || prev.exams || [],
            examPlan: merged.examPlan || prev.examPlan || [],
            essays: merged.essays || prev.essays || [],
            n1: merged.n1 || prev.n1,
            simulatorLogs: merged.simulatorLogs || prev.simulatorLogs || [],
            settings: { ...prev.settings, sync: { ...prev.settings.sync, lastSyncAt: now } },
          };
        });
        showToast('自动同步完成');
      } catch (error) {
        showToast({ type: 'error', message: '自动同步失败：' + (error.message || '请检查同步服务') });
      }
    }, 700);
    return () => clearTimeout(timer);
  }, [ready, loadError]);

  useEffect(() => {
    if (!ready || loadError) return undefined;
    if (settings.updates?.autoCheck === false) return undefined;
    // 1.0.7 主动推送：启动后检查一次；前台每 30 分钟检查一次；回到前台且距上次检查超过 5 分钟也检查一次
    let lastCheck = 0;
    const runAutoCheck = () => {
      const now = Date.now();
      if (now - lastCheck < 1500) return;
      lastCheck = now;
      runUpdateCheck({ manual: false });
    };
    const firstTimer = setTimeout(runAutoCheck, 1200);
    const interval = setInterval(runAutoCheck, UPDATE_CHECK_INTERVAL);
    const onFocus = () => {
      if (Date.now() - lastCheck >= UPDATE_FOCUS_GAP) runAutoCheck();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') onFocus();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearTimeout(firstTimer);
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, loadError, settings.updates?.autoCheck]);

  if (!ready || loadError) {
    return (
      <div className="app-boot">
        <div className="app-boot__mark">拾</div>
        {loadError ? (
          <>
            <h1>本机数据打不开</h1>
            <p>{loadError}</p>
            <p>建议双击项目里的「启动.command」打开，或换用 Chrome / Edge。</p>
            <button type="button" className="btn primary" onClick={() => window.location.reload()}>重试</button>
          </>
        ) : (
          <>
            <h1>正在打开错题本…</h1>
            <p>数据从本机 IndexedDB 读取，不会上传。</p>
          </>
        )}
      </div>
    );
  }

  const activeRoute = route;
  const isPaper = activeRoute === 'paper';
  const moreActive = MORE_NAV.some((item) => item.id === activeRoute);
  const mobileMoreActive = MOBILE_MORE_ROUTES.has(activeRoute);

  function renderSideNavItem(item) {
    const active = activeRoute === item.id;
    return (
      <button
        key={item.id}
        type="button"
        className={`side-nav__item ${active ? 'is-active' : ''}`}
        onClick={() => navigate(item.id)}
      >
        <Icon name={item.icon} size={19} />
        <span>{item.label}</span>
        {item.id === 'bank' && <em className="side-nav__count">{questions.length}</em>}
        {item.id === 'essays' && essays.length > 0 && <em className="side-nav__count">{essays.length}</em>}
        {item.id === 'paper' && paperIds.length > 0 && <em className="side-nav__count side-nav__count--accent">{paperIds.length}</em>}
        {item.id === 'review' && due.length > 0 && <em className="side-nav__dot" />}
        {item.id === 'checkin' && !checkedInToday && <em className="side-nav__dot" />}
      </button>
    );
  }

  return (
    <div className="app">
      <div className="aurora" aria-hidden="true">
        <i /><i /><i /><i />
      </div>
      <aside className="sidebar">
        <button type="button" className="brand" onClick={() => navigate('dashboard')}>
          <span className="brand__seal">拾</span>
          <span className="brand__text">
            <strong>拾遗</strong>
            <em>高三全科错题本</em>
          </span>
        </button>
        <div className="sidebar__ver">{APP_VERSION}</div>

        <Button icon="plus" className="sidebar__add" onClick={() => openEntry()}>录入错题</Button>

        <nav className="side-nav" aria-label="主导航">
          <span className="side-nav__label">学习台</span>
          {PRIMARY_NAV.map(renderSideNavItem)}
          <button
            type="button"
            className={`side-nav__item side-nav__more-toggle ${moreOpen ? 'is-open' : ''} ${moreActive ? 'is-group-active' : ''}`}
            onClick={() => setMoreOpen((v) => !v)}
            aria-expanded={moreOpen}
          >
            <Icon name="layers" size={19} />
            <span>更多</span>
            <span className="side-nav__more-meta">
              {!moreOpen && !checkedInToday && <em className="side-nav__dot" />}
              <Icon name="chevronDown" size={15} className="side-nav__chevron" />
            </span>
          </button>
          {moreOpen && <div className="side-nav__sub">{MORE_NAV.map(renderSideNavItem)}</div>}
          <span className="side-nav__label side-nav__label--second">教师工具</span>
          {TEACH_NAV.map(renderSideNavItem)}
          <span className="side-nav__label side-nav__label--second">配置</span>
          <button
            type="button"
            className={`side-nav__item ${activeRoute === 'settings' ? 'is-active' : ''}`}
            onClick={() => navigate('settings')}
          >
            <Icon name="settings" size={19} />
            <span>设置</span>
            <em className={`side-nav__ai ${aiReady ? 'is-ready' : ''}`}>{aiReady ? 'AI' : '本地'}</em>
          </button>
        </nav>

        <div className="sidebar__bottom">
          <div className="exam-card">
            <div className="exam-card__top">
              <span>高考倒计时</span>
              <span className="exam-card__year">{settings.profile.examDate?.slice(0, 4) || '2027'}</span>
            </div>
            <div className="exam-card__days">
              <strong>{examDays != null && examDays >= 0 ? examDays : '—'}</strong>
              <em>天</em>
            </div>
            <div className="exam-card__bar"><span style={{ width: `${Math.min(100, Math.max(0, 100 - (examDays || 0) / 3))}%` }} /></div>
            <p>距 {formatDate(settings.profile.examDate, 'YYYY.MM.DD')} 高考</p>
          </div>
          <button type="button" className="user-card" onClick={() => navigate('settings')}>
            <span className="user-card__avatar">{(settings.profile.name || '同').slice(0, 1)}</span>
            <span className="user-card__body">
              <strong>{settings.profile.name || '同学'}</strong>
              <em>{aiReady ? 'AI 已连接' : '数据保存在本机'}</em>
            </span>
            <Icon name="chevronRight" size={15} />
          </button>
        </div>
      </aside>

      <div className="mobile-topbar">
        <button type="button" className="brand brand--mobile" onClick={() => navigate('dashboard')}>
          <span className="brand__seal">拾</span>
          <span className="brand__text"><strong>拾遗</strong><em>高三错题本</em></span>
        </button>
        <div className="mobile-topbar__actions">
          <span className="mobile-exam">D-{examDays != null ? examDays : '—'}</span>
          <button type="button" className="mobile-icon-btn" onClick={() => navigate('settings')} aria-label="设置">
            <Icon name="settings" size={19} />
          </button>
          <button type="button" className="mobile-icon-btn mobile-icon-btn--accent" onClick={() => openEntry()} aria-label="录入错题">
            <Icon name="plus" size={20} />
          </button>
        </div>
      </div>

      <main className={`main ${isPaper ? 'main--paper' : ''}`}>
        {!isPaper && (
          <UpdateBanner
            update={updateState.info?.hasUpdate && dismissedUpdate !== updateState.info.feed.latest ? updateState.info.feed : null}
            notice={
              updateState.info?.hasUpdate && dismissedUpdate !== updateState.info.feed.latest
                ? null
                : updateState.info?.notices?.find((n) => !seenNotices.includes(n.id)) || null
            }
            installState={installState}
            onInstallUpdate={startUpdateInstall}
            onOpenUpdate={() => setUpdateModal({ type: 'update' })}
            onOpenNotice={() => {
              const notice = updateState.info?.notices?.find((n) => !seenNotices.includes(n.id));
              openNoticeModal(notice);
            }}
            onDismissUpdate={dismissUpdate}
            onDismissNotice={() => {
              const notice = updateState.info?.notices?.find((n) => !seenNotices.includes(n.id));
              dismissNotice(notice);
            }}
          />
        )}
        {activeRoute === 'dashboard' && (
          <Dashboard
            questions={questions}
            settings={settings}
            subjects={activeSubjects}
            onAdd={() => openEntry()}
            onNavigate={navigate}
            onOpen={(q) => setDetailId(q.id)}
            onStartReview={() => startReview()}
            onAI={openAI}
          />
        )}
        {activeRoute === 'bank' && (
          <QuestionBank
            questions={questions}
            subjects={activeSubjects}
            paperIds={paperIds}
            preset={bankPreset}
            onAdd={() => openEntry()}
            onOpen={(q) => setDetailId(q.id)}
            onTogglePaper={togglePaper}
            onClearPaper={clearPaper}
            onNavigatePaper={() => navigate('paper')}
            onToggleFavorite={toggleFavorite}
          />
        )}
        {activeRoute === 'paper' && (
          <PaperBuilder
            questions={questions}
            subjects={activeSubjects}
            paperIds={paperIds}
            paperSettings={settings.paper}
            onTogglePaper={togglePaper}
            onClearPaper={clearPaper}
            onUpdatePaperSettings={updatePaperSettings}
            onReorderPaper={reorderPaper}
            onPrint={handlePrint}
            onAdd={() => openEntry()}
            onOpen={(q) => setDetailId(q.id)}
          />
        )}
        {activeRoute === 'analysis' && (
          <Analysis
            questions={questions}
            subjects={activeSubjects}
            settings={settings}
            preset={analysisPreset}
            onAI={openAI}
            onOpen={(q) => setDetailId(q.id)}
            onNavigate={navigate}
            onAdd={() => openEntry()}
          />
        )}
        {activeRoute === 'modeling' && (
          <Modeling
            questions={questions}
            settings={settings}
            subjects={activeSubjects}
            n1={db.n1}
            simulatorLogs={db.simulatorLogs || []}
            onUpdateModeling={updateModeling}
            onUpdateN1={updateN1}
            onUpdateSimulatorLogs={updateSimulatorLogs}
            onNavigate={navigate}
            onToast={showToast}
          />
        )}
        {activeRoute === 'exams' && (
          <Exams
            exams={exams}
            examPlan={examPlan}
            settings={settings}
            ai={settings.ai}
            onSaveExam={saveExam}
            onDeleteExam={deleteExam}
            onSavePlan={saveExamPlan}
            onDeletePlan={deleteExamPlan}
            onAI={openAI}
          />
        )}
        {activeRoute === 'essays' && (
          <Essays
            essays={essays}
            ai={settings.ai}
            onSaveEssay={saveEssay}
            onDeleteEssay={deleteEssay}
            onOpenSettings={() => navigate('settings')}
            onToast={showToast}
          />
        )}
        {activeRoute === 'checkin' && (
          <Checkin questions={questions} onAdd={() => openEntry()} />
        )}
        {activeRoute === 'review' && (
          <Review
            questions={questions}
            focusId={reviewFocus}
            sessionKey={reviewKey}
            onReview={recordReview}
            onOpen={(q) => setDetailId(q.id)}
            onAI={openAI}
            onNavigate={navigate}
            onAdd={() => openEntry()}
          />
        )}
        {activeRoute === 'teach' && (
          <TeachPlan
            teach={teach}
            onChangeTeach={updateTeach}
            ai={settings.ai}
            onToast={showToast}
          />
        )}
        {activeRoute === 'settings' && (
          <Settings
            questions={questions}
            settings={settings}
            storageBytes={storageEstimate.usage || 0}
            storageEstimate={storageEstimate}
            paperCount={paperIds.length}
            onSaveSettings={saveSettings}
            onExport={handleExport}
            onImport={handleImport}
            onClearData={clearAll}
            onClearPaper={clearPaper}
            onSync={handleSync}
            onToast={showToast}
            appVersion={APP_VERSION}
            updateState={updateState}
            onCheckUpdate={() => runUpdateCheck({ manual: true })}
          />
        )}
      </main>

      <nav className="mobile-nav" aria-label="移动端导航">
        {MOBILE_PRIMARY_NAV.map((item) => (
          <button
            key={item.id}
            type="button"
            className={activeRoute === item.id ? 'is-active' : ''}
            onClick={() => navigate(item.id)}
          >
            <span className="mobile-nav__icon">
              <Icon name={item.icon} size={20} />
              {item.id === 'review' && due.length > 0 && <i />}
            </span>
            <span>{item.short || item.label}</span>
          </button>
        ))}
        <button
          type="button"
          className={mobileMoreOpen || mobileMoreActive ? 'is-active' : ''}
          onClick={() => setMobileMoreOpen((v) => !v)}
          aria-expanded={mobileMoreOpen}
          aria-label="更多功能"
        >
          <span className="mobile-nav__icon">
            <Icon name="grid" size={20} />
            {!checkedInToday && !mobileMoreActive && <i />}
          </span>
          <span>更多</span>
        </button>
      </nav>

      {mobileMoreOpen && createPortal(
        <div className="more-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setMobileMoreOpen(false); }}>
          <div className="more-sheet" role="dialog" aria-modal="true" aria-label="更多功能">
            <div className="more-sheet__head">
              <div>
                <strong>更多功能</strong>
                <em>菜单已精简，其他入口都在这里</em>
              </div>
              <button type="button" onClick={() => setMobileMoreOpen(false)} aria-label="关闭">
                <Icon name="close" size={17} />
              </button>
            </div>
            <div className="more-sheet__grid">
              {MOBILE_MORE_NAV.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`more-sheet__item ${activeRoute === item.id ? 'is-active' : ''}`}
                  onClick={() => { setMobileMoreOpen(false); navigate(item.id); }}
                >
                  <span className="more-sheet__icon">
                    <Icon name={item.icon} size={20} />
                    {item.id === 'paper' && paperIds.length > 0 && <b className="more-sheet__badge">{paperIds.length}</b>}
                    {item.id === 'checkin' && !checkedInToday && <i className="more-sheet__dot" />}
                  </span>
                  <span className="more-sheet__body">
                    <strong>{item.label}</strong>
                    <em>{MORE_SHEET_DESC[item.id]}</em>
                  </span>
                  <Icon name="chevronRight" size={15} />
                </button>
              ))}
              <button
                type="button"
                className={`more-sheet__item ${activeRoute === 'settings' ? 'is-active' : ''}`}
                onClick={() => { setMobileMoreOpen(false); navigate('settings'); }}
              >
                <span className="more-sheet__icon"><Icon name="settings" size={20} /></span>
                <span className="more-sheet__body">
                  <strong>设置</strong>
                  <em>{MORE_SHEET_DESC.settings}</em>
                </span>
                <Icon name="chevronRight" size={15} />
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}

      <EntryModal
        open={entryOpen}
        initial={editing}
        subjects={activeSubjects}
        onClose={closeEntry}
        onSave={handleSaveQuestion}
        onToast={showToast}
        ai={settings.ai}
        onOpenSettings={() => {
          closeEntry();
          navigate('settings');
        }}
      />

      <QuestionDrawer
        question={detailQuestion}
        open={Boolean(detailQuestion)}
        onClose={() => setDetailId(null)}
        onEdit={(q) => { setDetailId(null); openEntry(q); }}
        onDelete={deleteQuestion}
        onToggleFavorite={toggleFavorite}
        onAddPaper={togglePaper}
        isInPaper={detailQuestion ? paperIds.includes(detailQuestion.id) : false}
        onStartReview={startReview}
        onAI={openAI}
        aiReady={aiReady}
        onConfigureAI={configureAI}
        onSaveAIResult={saveAIResult}
      />

      <AIModal
        open={Boolean(aiAction)}
        action={aiAction}
        ai={settings.ai}
        questions={questions}
        settings={settings}
        exams={exams}
        examPlan={examPlan}
        onClose={() => setAiAction(null)}
        onNeedConfig={configureAI}
        onSaveResult={saveAIResult}
      />

      <Onboarding
        open={ready && !loadError && settings.onboarding && questions.length === 0}
        settings={settings}
        onSubmit={completeOnboarding}
      />

      <UpdateModal
        open={Boolean(updateModal) && Boolean(updateModal?.type === 'notice' ? updateModal.notice : updateState.info?.feed)}
        required={Boolean(updateModal?.required || (updateModal?.type === 'update' && updateState.info?.hasUpdate))}
        update={updateModal?.type === 'update' ? updateState.info?.feed || null : null}
        notice={updateModal?.type === 'notice' ? updateModal.notice : null}
        installState={installState}
        onInstallUpdate={startUpdateInstall}
        onClose={closeUpdateModal}
      />

      <Toast toast={toast} onClose={() => setToast(null)} />

      {createPortal(
        <div id="print-root" aria-hidden="true">
          <PaperDocument questions={selectedPaperQuestions} settings={settings.paper} forPrint />
        </div>,
        document.body,
      )}
    </div>
  );
}
