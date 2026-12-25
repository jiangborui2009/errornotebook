import React, { useEffect, useMemo, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import { Badge, Button, Field, IconButton, Modal, Stars } from './ui.jsx';
import { DIFFICULTY, ERROR_TYPES, KNOWLEDGE, STAR_LABELS, SUBJECTS, classifyQuestion, knowledgeFor, subjectById } from '../data/taxonomy.js';
import { compressImage, cropImageRegion, fileToImage, parseOCRText, recognizeImage } from '../lib/ocr.js';
import { latexToText } from '../lib/latex.js';
import { activeOcrEngine, aiVisionModel, ocrImageWithAI, recognizeWithGlmOcr } from '../lib/ai.js';
import { knowledgeName, subjectInfo, uid } from '../lib/format.js';
import { splitBlockPreview, splitMultiQuestion } from '../lib/splitter.js';

const blankForm = {
  subject: 'math',
  knowledge: 'math-function',
  stem: '',
  answer: '',
  myAnswer: '',
  analysis: '',
  wrongReason: '',
  mistakeType: '概念不清',
  difficulty: 3,
  stars: 3,
  tags: [],
  source: '',
  image: '',
  analysisImage: '',
};

function initForm(initial) {
  if (!initial) return { ...blankForm };
  return {
    ...blankForm,
    ...initial,
    knowledge: initial.knowledge || knowledgeFor(initial.subject)[0]?.id || '',
    tags: Array.isArray(initial.tags) ? initial.tags : [],
  };
}

const BLANK_OCR = { status: 'idle', engine: '', progress: 0, confidence: null, text: '', error: '', model: '', converted: false };

export default function EntryModal({ open, initial, onClose, onSave, ai, onOpenSettings, subjects, onToast }) {
  const [form, setForm] = useState(blankForm);
  const [errors, setErrors] = useState({});
  const [tagInput, setTagInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [imagePreview, setImagePreview] = useState('');
  const [imageInfo, setImageInfo] = useState(null);
  const [ocrState, setOcrState] = useState({ ...BLANK_OCR });
  const [answerImagePreview, setAnswerImagePreview] = useState('');
  const [answerBusy, setAnswerBusy] = useState(false);
  const [answerStatus, setAnswerStatus] = useState('');
  const [questionMode, setQuestionMode] = useState('ai');
  const [answerMode, setAnswerMode] = useState('ai');
  const [dragging, setDragging] = useState(false);
  const [notice, setNotice] = useState('');
  // 1.11 自动分题：识别到多道题时进入勾选状态（blocks + 已选下标 + 分组 id）
  const [splitState, setSplitState] = useState(null);
  const [splitImages, setSplitImages] = useState([]);
  const [splitBusy, setSplitBusy] = useState(false);
  const [splitProgress, setSplitProgress] = useState('');
  // 1.11.1：勾选后进入「逐题核对」——每题载入完整表单，可修改后再保存，不再直接批量入库
  const [splitReview, setSplitReview] = useState(null);
  const albumRef = useRef(null);
  const cameraRef = useRef(null);
  const answerFileRef = useRef(null);
  const pasteTargetRef = useRef('question');

  useEffect(() => {
    if (!open) return;
    const next = initForm(initial);
    setForm(next);
    setErrors({});
    setTagInput('');
    setSaving(false);
    setImagePreview(initial?.image || '');
    setImageInfo(null);
    setOcrState({ ...BLANK_OCR });
    setAnswerImagePreview(initial?.analysisImage || '');
    setAnswerBusy(false);
    setAnswerStatus('');
    setQuestionMode('ai');
    setAnswerMode('ai');
    pasteTargetRef.current = 'question';
    setNotice('');
    setSplitState(null);
    setSplitImages([]);
    setSplitBusy(false);
    setSplitProgress('');
    setSplitReview(null);
  }, [open, initial]);

  // 自动分题：为每道题异步裁剪缩略图（有版面 bbox 时），用于确认勾选的题目区域
  useEffect(() => {
    const blocks = splitState?.blocks;
    if (!blocks || !blocks.length || !imagePreview) {
      setSplitImages([]);
      return undefined;
    }
    let cancelled = false;
    (async () => {
      const thumbs = await Promise.all(
        blocks.map(async (block) => {
          if (!block.bbox) return '';
          try {
            return await cropImageRegion(imagePreview, block.bbox, { padding: 0.02, maxSize: 520, quality: 0.72 });
          } catch (error) {
            return '';
          }
        }),
      );
      if (!cancelled) setSplitImages(thumbs);
    })();
    return () => {
      cancelled = true;
    };
  }, [splitState?.blocks, imagePreview]);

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
            if (pasteTargetRef.current === 'answer') handleAnswerFile(file);
            else handleFile(file);
            return;
          }
        }
      }
    };
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, [open]);

  const ocrEngine = activeOcrEngine(ai);
  const ocrReady = Boolean(ocrEngine);
  const isGlmOcr = ocrEngine === 'glmocr';
  const ocrLabel = isGlmOcr ? 'GLM-OCR' : 'AI 识图';
  const visionReady = ocrReady;
  const visionModel = isGlmOcr ? 'glm-ocr' : aiVisionModel(ai);
  const knowledgeList = KNOWLEDGE[form.subject] || [];
  const allowedSubjects = subjects && subjects.length ? subjects : SUBJECTS;
  const subjectChoices = form.subject && !allowedSubjects.some((s) => s.id === form.subject)
    ? [...allowedSubjects, subjectById(form.subject)]
    : allowedSubjects;
  const suggestion = useMemo(
    () => classifyQuestion(`${form.stem}\n${form.wrongReason}`),
    [form.stem, form.wrongReason],
  );
  const suggestionAllowed = suggestion && allowedSubjects.some((s) => s.id === suggestion.subject);
  const showSuggestion =
    suggestionAllowed &&
    form.stem.trim().length >= 8 &&
    (suggestion.subject !== form.subject || (suggestion.knowledge && suggestion.knowledge !== form.knowledge));

  function set(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: '' }));
  }

  function applySuggestion() {
    if (!suggestion || !suggestionAllowed) return;
    const nextKnowledge =
      suggestion.knowledge && KNOWLEDGE[suggestion.subject]?.some((k) => k.id === suggestion.knowledge)
        ? suggestion.knowledge
        : KNOWLEDGE[suggestion.subject]?.[0]?.id;
    setForm((prev) => ({
      ...prev,
      subject: suggestion.subject,
      knowledge: nextKnowledge,
      mistakeType: suggestion.mistakeType || prev.mistakeType,
    }));
    setNotice('已应用本地自动归类，可继续手动调整。');
  }

  async function handleFile(file) {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setOcrState((s) => ({ ...s, status: 'error', error: '请选择图片文件。' }));
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setOcrState((s) => ({ ...s, status: 'error', error: '图片超过 20MB，请压缩后再试。' }));
      return;
    }
    try {
      const image = await fileToImage(file);
      setImagePreview(image.dataUrl);
      setImageInfo({ width: image.width, height: image.height, name: file.name });
      setOcrState({ ...BLANK_OCR, status: 'ready' });
      setSplitState(null);
      setSplitImages([]);
      setSplitBusy(false);
      setSplitProgress('');
      setNotice('');
    } catch (error) {
      setOcrState((s) => ({ ...s, status: 'error', error: error.message }));
    }
  }

  async function handleAnswerFile(file) {
    if (!file) return;
    if (!file.type?.startsWith('image/')) {
      setAnswerStatus('请选择图片文件');
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setAnswerStatus('图片超过 20MB，请压缩后再试');
      return;
    }
    try {
      const image = await fileToImage(file);
      setAnswerImagePreview(image.dataUrl);
      setAnswerStatus(`原图已准备好，可 ${ocrLabel}、本地 OCR 或直接保存`);
    } catch (error) {
      setAnswerStatus(error.message || '图片读取失败');
    }
  }

  function applyAnswerText(rawText, engine) {
    const raw = String(rawText || '');
    const text = latexToText(raw);
    const parsed = parseOCRText(text);
    const fallback = !parsed.answer && !parsed.analysis && !parsed.myAnswer && !parsed.wrongReason ? parsed.stem : '';
    if (!parsed.answer && !parsed.analysis && !parsed.myAnswer && !parsed.wrongReason && !fallback) {
      throw new Error('没有识别到答案或解析文字');
    }
    setForm((prev) => ({
      ...prev,
      answer: prev.answer.trim() ? prev.answer : parsed.answer,
      myAnswer: prev.myAnswer?.trim() ? prev.myAnswer : (parsed.myAnswer || ''),
      analysis: prev.analysis.trim() ? prev.analysis : (parsed.analysis || fallback),
      wrongReason: prev.wrongReason.trim() ? prev.wrongReason : parsed.wrongReason,
    }));
    setAnswerStatus(
      engine === 'local'
        ? 'OCR 完成，已填入答案与解析空白字段'
        : `${engine === 'glmocr' ? 'GLM-OCR' : 'AI 识图'}完成，已填入答案与解析空白字段`,
    );
  }

  async function runAnswerAI() {
    if (!answerImagePreview || !ocrReady || answerBusy) return;
    setAnswerBusy(true);
    setAnswerStatus(isGlmOcr ? 'GLM-OCR 正在识别答案/解析…' : 'AI 正在识别答案/解析…');
    try {
      if (isGlmOcr) {
        const result = await recognizeWithGlmOcr(ai, answerImagePreview);
        applyAnswerText(result.text, 'glmocr');
      } else {
        const result = await ocrImageWithAI(ai, answerImagePreview, {
          instruction: '请识别图片中的答案、解析、错因内容。原样输出，并尽量按“答案：”“解析：”“我的答案：”“错因：”标题分行；不要解答、不要添加解释。',
        });
        applyAnswerText(result.content, 'ai');
      }
    } catch (error) {
      setAnswerStatus(error.message || '识图失败');
    } finally {
      setAnswerBusy(false);
    }
  }

  async function runAnswerLocal() {
    if (!answerImagePreview || answerBusy) return;
    setAnswerBusy(true);
    setAnswerStatus('正在本地识别…');
    try {
      const lang = form.subject === 'english' ? 'eng' : 'chi_sim';
      const result = await recognizeImage(
        answerImagePreview,
        (progress) => setAnswerStatus('正在本地识别 ' + Math.round(progress * 100) + '%'),
        lang,
      );
      applyAnswerText(result.text, 'local');
    } catch (error) {
      setAnswerStatus(error.message || 'OCR 识别失败');
    } finally {
      setAnswerBusy(false);
    }
  }

  function applyRecognition(rawText, meta = {}) {
    const raw = String(rawText || '');
    const text = latexToText(raw);
    const hadLatex = /\$|\\[a-zA-Z]+|\\\(|\\\[|\^[A-Za-z0-9{(\\]|_[A-Za-z0-9{(\\]/.test(raw);
    const split = splitMultiQuestion({
      text,
      layout: meta.layout || null,
      imageSize: imageInfo ? { width: imageInfo.width, height: imageInfo.height } : null,
      // 以当前所选学科为准：分类器只负责匹配知识点，避免把数学题误判成其他学科后分条跑错科目
      subjects: form.subject ? [{ id: form.subject }] : allowedSubjects,
    });
    const parsed = parseOCRText(text);
    if (!parsed.stem && !parsed.answer && !split.blocks.length) {
      throw new Error('没有识别到文字，请换一张更清晰、正向的图片。');
    }
    setOcrState({
      status: 'done',
      engine: meta.engine || 'local',
      progress: 1,
      confidence: meta.confidence ?? null,
      text,
      error: '',
      model: meta.model || '',
      converted: hadLatex && text !== raw.trim(),
    });
    if (split.multi && !splitReview) {
      // 1.11：同一张照片里识别到多道题 → 先不填表，等用户勾选后进入逐题核对
      setSplitState({
        blocks: split.blocks,
        preamble: split.preamble,
        selected: split.blocks.map((_, index) => index),
        groupId: uid('split'),
      });
      setSplitImages([]);
      setNotice(`识别到 ${split.blocks.length} 道题：勾选题目后点「核对并录入所选」，下一步可以逐题修改再保存；也可以合并成一道题。`);
      return;
    }
    setSplitState(null);
    setSplitImages([]);
    setForm((prev) => ({
      ...prev,
      stem: prev.stem.trim() ? prev.stem : parsed.stem,
      answer: prev.answer.trim() ? prev.answer : parsed.answer,
      myAnswer: prev.myAnswer?.trim() ? prev.myAnswer : (parsed.myAnswer || ''),
      analysis: prev.analysis.trim() ? prev.analysis : parsed.analysis,
      wrongReason: prev.wrongReason.trim() ? prev.wrongReason : parsed.wrongReason,
    }));
    setNotice(
      meta.engine === 'local'
        ? 'OCR 识别完成，已填入空白字段；请核对题干与公式。'
        : `${meta.engine === 'glmocr' ? 'GLM-OCR' : 'AI 识图'}完成，已填入空白字段；公式和符号请再核对一遍。`,
    );
    const auto = classifyQuestion(parsed.stem);
    if (auto && (!subjects || !subjects.length || subjects.some((s) => s.id === auto.subject))) {
      setForm((prev) => ({
        ...prev,
        subject: auto.subject,
        knowledge:
          auto.knowledge && KNOWLEDGE[auto.subject]?.some((k) => k.id === auto.knowledge)
            ? auto.knowledge
            : KNOWLEDGE[auto.subject]?.[0]?.id || prev.knowledge,
      }));
    }
  }

  async function runOCR() {
    if (!imagePreview) return;
    setOcrState({ ...BLANK_OCR, status: 'running', engine: 'local', progress: 0.02 });
    try {
      const lang = form.subject === 'english' ? 'eng' : 'chi_sim';
      const result = await recognizeImage(
        imagePreview,
        (progress) => {
          setOcrState((s) => (s.status === 'running' && s.engine === 'local' ? { ...s, progress } : s));
        },
        lang,
      );
      applyRecognition(result.text, { engine: 'local', confidence: result.confidence });
    } catch (error) {
      setOcrState({ ...BLANK_OCR, status: 'error', engine: 'local', error: error.message || 'OCR 识别失败' });
    }
  }

  async function runAIOcr() {
    if (!imagePreview) return;
    if (!ocrReady) {
      setOcrState({
        ...BLANK_OCR,
        status: 'error',
        engine: isGlmOcr ? 'glmocr' : 'ai',
        error: isGlmOcr
          ? 'GLM-OCR 还没有配置：请在「设置 → AI 大模型接入 → 识图模型」中填写服务地址和密钥。'
          : 'AI 识图还没有配置：请在设置里填写识图服务的 Base URL、API Key 和模型。',
      });
      return;
    }
    const engineName = isGlmOcr ? 'glmocr' : 'ai';
    setOcrState({ ...BLANK_OCR, status: 'running', engine: engineName, progress: 0.08, model: visionModel });
    try {
      let text = '';
      let model = visionModel;
      let layout = null;
      if (isGlmOcr) {
        const result = await recognizeWithGlmOcr(ai, imagePreview, {
          onProgress: (progress) => {
            setOcrState((s) => (s.status === 'running' && s.engine === 'glmocr' ? { ...s, progress } : s));
          },
        });
        text = result.text;
        model = result.model || 'glm-ocr';
        // 1.11：GLM-OCR 的 json_result 自带版面块 bbox，用于自动分题与按题裁剪原图
        layout = result.json || null;
      } else {
        const result = await ocrImageWithAI(ai, imagePreview, {
          onProgress: (progress) => {
            setOcrState((s) => (s.status === 'running' && s.engine === 'ai' ? { ...s, progress } : s));
          },
        });
        text = result.content;
        model = result.model || visionModel;
      }
      applyRecognition(text, { engine: engineName, model, layout });
    } catch (error) {
      setOcrState({
        ...BLANK_OCR,
        status: 'error',
        engine: engineName,
        error: error.message || '识图失败',
        model: visionModel,
      });
    }
  }

  async function overwriteWithOCR() {
    if (!ocrState.text) return;
    const parsed = parseOCRText(ocrState.text);
    setForm((prev) => ({
      ...prev,
      stem: parsed.stem || prev.stem,
      answer: parsed.answer || prev.answer,
      myAnswer: parsed.myAnswer || prev.myAnswer || '',
      analysis: parsed.analysis || prev.analysis,
      wrongReason: parsed.wrongReason || prev.wrongReason,
    }));
    setSplitState(null);
    setSplitImages([]);
    setNotice('已用识别结果覆盖对应字段。');
  }

  // ===== 1.11 自动分题：勾选 → 逐题核对修改 → 分条保存 =====
  function toggleSplitIndex(index) {
    setSplitState((prev) => {
      if (!prev) return prev;
      const exists = prev.selected.includes(index);
      const selected = exists
        ? prev.selected.filter((item) => item !== index)
        : [...prev.selected, index].sort((a, b) => a - b);
      return { ...prev, selected };
    });
  }

  function toggleAllSplit() {
    setSplitState((prev) => {
      if (!prev) return prev;
      const allSelected = prev.selected.length === prev.blocks.length;
      return { ...prev, selected: allSelected ? [] : prev.blocks.map((_, index) => index) };
    });
  }

  function applyMergedToForm() {
    if (!ocrState.text) return;
    const parsed = parseOCRText(ocrState.text);
    setForm((prev) => ({
      ...prev,
      stem: prev.stem.trim() ? prev.stem : parsed.stem,
      answer: prev.answer.trim() ? prev.answer : parsed.answer,
      myAnswer: prev.myAnswer?.trim() ? prev.myAnswer : (parsed.myAnswer || ''),
      analysis: prev.analysis.trim() ? prev.analysis : parsed.analysis,
      wrongReason: prev.wrongReason.trim() ? prev.wrongReason : parsed.wrongReason,
    }));
    setSplitState(null);
    setSplitImages([]);
    setNotice('已把识别内容合并填入表单，可在下方手动拆分。');
  }

  function splitTarget(block) {
    const subject = block.subject || form.subject;
    const list = KNOWLEDGE[subject] || [];
    const knowledge =
      block.subject === subject && list.some((item) => item.id === block.knowledge)
        ? block.knowledge
        : subject === form.subject && form.knowledge
          ? form.knowledge
          : list[0]?.id || '';
    return { subject, knowledge };
  }

  function resetEntryState() {
    setForm(initForm(null));
    setErrors({});
    setTagInput('');
    setImagePreview('');
    setImageInfo(null);
    setOcrState({ ...BLANK_OCR });
    setAnswerImagePreview('');
    setAnswerBusy(false);
    setAnswerStatus('');
    setQuestionMode('ai');
    setAnswerMode('ai');
    setSplitState(null);
    setSplitImages([]);
    setSplitReview(null);
    setSplitBusy(false);
    setSplitProgress('');
  }

  // 把某道待核对题载入完整表单（步骤 01–04 全部可编辑）
  function loadReviewForm(item) {
    setForm({ ...blankForm, ...item.form, tags: [...((item.form && item.form.tags) || [])] });
    setErrors({});
    setTagInput('');
    setImagePreview(item.image || '');
    setImageInfo(null);
    setAnswerImagePreview(item.answerImage || '');
    setAnswerStatus('');
    setOcrState({ ...BLANK_OCR });
  }

  // 把当前表单（含尚未保存的修改）写回核对队列
  function snapshotReviewItems(review = splitReview) {
    if (!review) return [];
    return review.items.map((item, idx) => {
      if (idx !== review.cursor) return item;
      return {
        ...item,
        form: { ...form, tags: [...(form.tags || [])] },
        image: imagePreview || '',
        answerImage: answerImagePreview || '',
      };
    });
  }

  function scrollEntryTop() {
    const body = document.querySelector('.entry-modal .modal__body');
    if (body) body.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // 勾选 → 逐题核对：只裁剪原图并建立草稿队列，此时还不保存任何错题
  async function startSplitReview() {
    if (!splitState || splitBusy) return;
    const picked = splitState.selected.filter((index) => splitState.blocks[index]);
    if (!picked.length) {
      setNotice('请先勾选至少一道要录入的题目。');
      return;
    }
    setSplitBusy(true);
    setSplitProgress('正在准备题目…');
    try {
      const images = {};
      let fallbackImage = '';
      for (let k = 0; k < picked.length; k += 1) {
        const index = picked[k];
        const block = splitState.blocks[index];
        setSplitProgress(`正在裁剪第 ${k + 1}/${picked.length} 题原图…`);
        if (block.bbox) {
          try {
            const cropped = await cropImageRegion(imagePreview, block.bbox, { padding: 0.02, maxSize: 1400, quality: 0.86 });
            if (cropped) {
              images[index] = cropped;
              continue;
            }
          } catch (error) {
            // 裁剪失败时退回整张原图
          }
        }
        if (!fallbackImage) fallbackImage = await compressImage(imagePreview);
        images[index] = fallbackImage;
      }
      const selection = {
        blocks: splitState.blocks,
        preamble: splitState.preamble,
        selected: picked,
        groupId: splitState.groupId,
      };
      const now = new Date().toISOString();
      const items = picked.map((blockIndex) => {
        const block = splitState.blocks[blockIndex];
        const target = splitTarget(block);
        return {
          blockIndex,
          originNumber: block.number,
          draftId: uid('q'),
          createdAt: now,
          status: 'pending',
          image: images[blockIndex] || '',
          answerImage: '',
          form: {
            ...blankForm,
            subject: target.subject,
            knowledge: target.knowledge,
            stem: block.stem,
            answer: block.answer || '',
            myAnswer: block.myAnswer || '',
            analysis: block.analysis || '',
            wrongReason: block.wrongReason || '',
            mistakeType: block.mistakeType || '概念不清',
            difficulty: 3,
            stars: 3,
            tags: [],
            source: form.source.trim(),
            image: '',
            analysisImage: '',
          },
        };
      });
      const review = {
        groupId: splitState.groupId,
        totalBlocks: splitState.blocks.length,
        items,
        cursor: 0,
        selection,
        originalImage: imagePreview,
        originalImageInfo: imageInfo,
        originalOcrState: { ...ocrState },
        originalSource: form.source,
      };
      setSplitReview(review);
      loadReviewForm(items[0]);
      setSplitState(null);
      setSplitImages([]);
      setOcrState({ ...BLANK_OCR });
      setNotice('');
    } catch (error) {
      setNotice(error.message || '整理题目失败，请重试。');
    } finally {
      setSplitBusy(false);
      setSplitProgress('');
    }
  }

  function goToReviewItem(targetIndex) {
    if (!splitReview || splitBusy || saving) return;
    if (targetIndex < 0 || targetIndex >= splitReview.items.length) return;
    const items = snapshotReviewItems();
    setSplitReview({ ...splitReview, items, cursor: targetIndex });
    loadReviewForm(items[targetIndex]);
    scrollEntryTop();
  }

  function exitSplitReview() {
    if (!splitReview || splitBusy || saving) return;
    const savedCount = splitReview.items.filter((item) => item.status === 'saved').length;
    const selection = splitReview.selection;
    if (savedCount > 0) {
      resetEntryState();
      setNotice(`分条录入已结束：已保存 ${savedCount} 道题，其余 ${selection.selected.length - savedCount} 道未录入。`);
      onToast?.({ type: 'success', message: `已分条录入 ${savedCount} 道题` });
      return;
    }
    // 一题都没保存：回到勾选面板，保留原始整图与识别文本
    setSplitReview(null);
    setForm({ ...initForm(null), source: splitReview.originalSource || '' });
    setErrors({});
    setTagInput('');
    setImagePreview(splitReview.originalImage || '');
    setImageInfo(splitReview.originalImageInfo || null);
    setOcrState(splitReview.originalOcrState ? { ...splitReview.originalOcrState } : { ...BLANK_OCR });
    setAnswerImagePreview('');
    setAnswerStatus('');
    setSplitState({ ...selection });
    setSplitImages([]);
    setNotice('已返回勾选题目（尚未保存任何题目）。');
  }

  // 分条核对中点右上角关闭/遮罩/Esc：不要直接丢草稿，按「返回勾选 / 退出分条」处理
  function handleRequestClose() {
    if (splitReview) {
      exitSplitReview();
      return;
    }
    onClose?.();
  }

  // 保存当前这一题（含用户的所有修改），然后自动载入下一道未保存的题
  async function saveReviewCurrent() {
    if (!splitReview || splitBusy || saving) return;
    if (!validate()) {
      setNotice('请先修正标红字段（学科、知识点和题干为必填）。');
      scrollEntryTop();
      return;
    }
    setSaving(true);
    setSplitBusy(true);
    try {
      const current = splitReview.items[splitReview.cursor];
      let storedImage = '';
      if (imagePreview) {
        storedImage = imagePreview === current.image ? current.image : await compressImage(imagePreview);
      }
      let storedAnalysisImage = '';
      if (answerImagePreview) {
        storedAnalysisImage = answerImagePreview === current.answerImage ? current.answerImage : await compressImage(answerImagePreview);
      }
      const now = new Date().toISOString();
      const payload = {
        ...form,
        id: current.draftId,
        stem: form.stem.trim(),
        answer: form.answer.trim(),
        myAnswer: form.myAnswer?.trim() || '',
        analysis: form.analysis.trim(),
        wrongReason: form.wrongReason.trim(),
        source: form.source.trim(),
        tags: form.tags,
        image: storedImage,
        analysisImage: storedAnalysisImage,
        createdAt: current.createdAt || now,
        updatedAt: now,
        reviewRecords: [],
        reviewCount: 0,
        lastReviewedAt: '',
        mastery: 'new',
        favorite: false,
        aiExplanation: '',
        aiSimilar: '',
        splitFrom: {
          groupId: splitReview.groupId,
          index: current.blockIndex,
          total: splitReview.totalBlocks,
          number: current.originNumber,
        },
      };
      await onSave?.(payload, { silent: true });
      const savedItems = splitReview.items.map((item, idx) =>
        idx === splitReview.cursor
          ? {
              ...item,
              form: { ...form, tags: [...(form.tags || [])] },
              image: storedImage,
              answerImage: storedAnalysisImage,
              status: 'saved',
            }
          : item,
      );
      const savedCount = savedItems.filter((item) => item.status === 'saved').length;
      let nextIndex = savedItems.findIndex((item, idx) => idx > splitReview.cursor && item.status !== 'saved');
      if (nextIndex === -1) nextIndex = savedItems.findIndex((item) => item.status !== 'saved');
      if (nextIndex !== -1) {
        setSplitReview({ ...splitReview, items: savedItems, cursor: nextIndex });
        loadReviewForm(savedItems[nextIndex]);
        scrollEntryTop();
        onToast?.({ type: 'success', message: `已保存第 ${current.originNumber} 题（${savedCount}/${savedItems.length}）` });
        setNotice('');
      } else {
        const total = savedItems.length;
        resetEntryState();
        setNotice(`已分条录入 ${total} 道题，可继续录入下一张。`);
        onToast?.({ type: 'success', message: `已分条录入 ${total} 道题` });
      }
    } catch (error) {
      setNotice(error.message || '保存失败，请重试。');
    } finally {
      setSaving(false);
      setSplitBusy(false);
    }
  }

  function addTag(raw) {
    const value = raw.trim().replace(/^#/, '').slice(0, 18);
    if (!value) return;
    if (form.tags.includes(value)) {
      setTagInput('');
      return;
    }
    if (form.tags.length >= 8) {
      setNotice('最多添加 8 个自定义标签。');
      return;
    }
    set('tags', [...form.tags, value]);
    setTagInput('');
  }

  function validate() {
    const next = {};
    if (!form.subject) next.subject = '请选择学科';
    if (!form.knowledge) next.knowledge = '请选择知识点';
    if (!form.stem.trim()) next.stem = '题干不能为空';
    if (form.stem.trim().length > 6000) next.stem = '题干过长，请精简到 6000 字以内';
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSave(keepOpen = false) {
    if (!validate()) return;
    setSaving(true);
    try {
      // 1.11：以当前预览为准——移除图片后保存要真正清空，而不是保留旧图
      let storedImage = '';
      if (imagePreview) {
        storedImage = imagePreview === form.image ? form.image : await compressImage(imagePreview);
      }
      let storedAnalysisImage = '';
      if (answerImagePreview) {
        storedAnalysisImage = answerImagePreview === form.analysisImage ? form.analysisImage : await compressImage(answerImagePreview);
      }
      const payload = {
        ...form,
        id: initial?.id || uid('q'),
        stem: form.stem.trim(),
        answer: form.answer.trim(),
        myAnswer: form.myAnswer?.trim() || '',
        analysis: form.analysis.trim(),
        wrongReason: form.wrongReason.trim(),
        source: form.source.trim(),
        tags: form.tags,
        image: storedImage,
        analysisImage: storedAnalysisImage,
        createdAt: initial?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        reviewRecords: initial?.reviewRecords || [],
        reviewCount: initial?.reviewCount || 0,
        lastReviewedAt: initial?.lastReviewedAt || '',
        mastery: initial?.mastery || 'new',
        favorite: initial?.favorite || false,
        aiExplanation: initial?.aiExplanation || '',
        aiSimilar: initial?.aiSimilar || '',
      };
      await onSave(payload);
      if (keepOpen) {
        setForm(initForm(null));
        setImagePreview('');
        setOcrState({ ...BLANK_OCR });
        setAnswerImagePreview('');
        setAnswerStatus('');
        setNotice('已保存，可以继续录入下一题。');
      } else {
        onClose?.();
      }
    } catch (error) {
      setNotice(error.message || '保存失败');
    } finally {
      setSaving(false);
    }
  }

  function handleDrop(e) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  }

  const reviewItems = splitReview?.items || [];
  const reviewCurrent = splitReview ? reviewItems[splitReview.cursor] || null : null;
  const reviewSavedCount = reviewItems.filter((item) => item.status === 'saved').length;
  const reviewCurrentSaved = reviewCurrent?.status === 'saved';
  const reviewHasLaterPending = Boolean(splitReview) && reviewItems.some((item, idx) => idx > splitReview.cursor && item.status !== 'saved');
  const reviewNextLabel = !splitReview
    ? '保存错题'
    : reviewCurrentSaved
      ? '保存修改'
      : reviewHasLaterPending
        ? '保存，下一题'
        : '保存并完成';
  const reviewExitLabel = reviewSavedCount > 0 ? '退出分条' : '返回勾选';

  return (
    <Modal
      open={open}
      onClose={handleRequestClose}
      title={initial ? '编辑错题' : '录入错题'}
      subtitle={
        initial
          ? '修改后会实时更新薄弱点分析'
          : splitReview
            ? '分条录入：逐题核对并修改，确认后保存并进入下一题'
            : '拍照识别或手动录入，30 秒内建档'
      }
      size="xl"
      className="entry-modal"
      footer={
        splitReview ? (
          <>
            <span className="entry-footer-note">
              <Icon name="shield" size={14} />
              第 {splitReview.cursor + 1} / {reviewItems.length} 题 · 已保存 {reviewSavedCount} 题 · 仅保存在本机
            </span>
            <div className="entry-footer-actions">
              <Button variant="ghost" onClick={exitSplitReview} disabled={splitBusy || saving}>
                {reviewExitLabel}
              </Button>
              {splitReview.cursor > 0 && (
                <Button variant="secondary" icon="arrowLeft" onClick={() => goToReviewItem(splitReview.cursor - 1)} disabled={splitBusy || saving}>
                  上一题
                </Button>
              )}
              <Button icon="check" onClick={saveReviewCurrent} loading={splitBusy || saving}>
                {reviewNextLabel}
              </Button>
            </div>
          </>
        ) : (
          <>
            <span className="entry-footer-note">
              <Icon name="shield" size={14} />
              数据仅保存在本机浏览器
            </span>
            <div className="entry-footer-actions">
              <Button variant="ghost" onClick={onClose}>取消</Button>
              {!initial && (
                <Button variant="secondary" onClick={() => handleSave(true)} disabled={saving}>
                  保存并继续
                </Button>
              )}
              <Button icon="check" onClick={() => handleSave(false)} loading={saving}>
                {initial ? '保存修改' : '保存错题'}
              </Button>
            </div>
          </>
        )
      }
    >
      <div className="entry-form">
        {splitReview && reviewCurrent && (
          <div className="split-review-bar">
            <div className="split-review-bar__head">
              <span className="split-review-bar__badge"><Icon name="scissors" size={14} /> 分条录入</span>
              <strong>
                {reviewCurrentSaved ? '已保存' : '正在核对'} · 第 {splitReview.cursor + 1} / {reviewItems.length} 题（原第 {reviewCurrent.originNumber} 题）
              </strong>
              <span className="split-review-bar__meta">已保存 {reviewSavedCount} / {reviewItems.length} 题</span>
              <button type="button" className="split-review-bar__back" onClick={exitSplitReview} disabled={splitBusy || saving}>
                {reviewExitLabel}
              </button>
            </div>
            <div className="split-review-bar__queue">
              {reviewItems.map((item, idx) => (
                <button
                  key={item.draftId}
                  type="button"
                  className={`split-chip ${idx === splitReview.cursor ? 'is-current' : ''} ${item.status === 'saved' ? 'is-saved' : ''}`}
                  onClick={() => goToReviewItem(idx)}
                  disabled={splitBusy || saving}
                  title={item.status === 'saved' ? '已保存，点击可回来修改' : '点击切换到此题'}
                >
                  <span>{item.status === 'saved' ? <Icon name="check" size={11} /> : item.originNumber}</span>
                  第 {item.originNumber} 题
                </button>
              ))}
            </div>
            <p className="split-review-bar__hint">
              下面所有字段都可以修改（题干、答案、解析、错因、难度、星级、错因类型、标签、原图）；确认后点右下角「{reviewNextLabel}」。LaTeX 公式已转为可读符号，原图已按题目裁剪。
            </p>
          </div>
        )}
        <div className="entry-section">
          <div className="entry-section__head">
            <span className="step-no">01</span>
            <div>
              <h3>学科与知识点</h3>
              <p>所选科目考纲知识点库，支持录入后自动归类</p>
            </div>
          </div>
          <div className="subject-picks">
            {subjectChoices.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`subject-pick ${form.subject === s.id ? 'is-active' : ''}`}
                style={{ '--subject': s.color, '--subject-soft': s.soft }}
                onClick={() => {
                  setForm((prev) => ({
                    ...prev,
                    subject: s.id,
                    knowledge: KNOWLEDGE[s.id]?.[0]?.id || '',
                  }));
                }}
              >
                <span className="subject-pick__char">{s.short}</span>
                {s.name}
              </button>
            ))}
          </div>
          <div className="entry-row entry-row--knowledge">
            <Field label="章节 / 知识点" required error={errors.knowledge}>
              <select value={form.knowledge} onChange={(e) => set('knowledge', e.target.value)}>
                {knowledgeList.map((k) => (
                  <option key={k.id} value={k.id}>{k.name}</option>
                ))}
              </select>
            </Field>
            <Field label="来源 / 试卷" hint="选填">
              <input
                type="text"
                value={form.source}
                onChange={(e) => set('source', e.target.value)}
                placeholder="如：2027 届高三上 · 周测三"
              />
            </Field>
            {showSuggestion && (
              <button type="button" className="classify-hint" onClick={applySuggestion}>
                <Icon name="sparkles" size={16} />
                <span>
                  本地识别为 <strong>{subjectById(suggestion.subject).name}</strong>
                  {suggestion.knowledgeName && <> · {suggestion.knowledgeName}</>}
                </span>
                <em>一键应用</em>
              </button>
            )}
          </div>
        </div>

        <div className="entry-section">
          <div className="entry-section__head">
            <span className="step-no">02</span>
            <div>
              <h3>题目内容</h3>
              <p>可拍照 OCR，也可直接手打；公式可用文字表达</p>
            </div>
            <div className="mode-switch" role="tablist" aria-label="题目录入方式">
              <button type="button" className={questionMode === 'ai' ? 'is-active' : ''} onClick={() => setQuestionMode('ai')}>{ocrLabel}</button>
              <button type="button" className={questionMode === 'manual' ? 'is-active' : ''} onClick={() => setQuestionMode('manual')}>手动输入</button>
            </div>
          </div>

          <div className={`ocr-zone ${dragging ? 'is-dragging' : ''}`}>
            <div
              className={`ocr-zone__drop ${imagePreview ? 'has-image' : ''}`}
              onClick={() => { pasteTargetRef.current = 'question'; }}
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
            >
              {imagePreview ? (
                <>
                  <img src={imagePreview} alt="错题题目预览" />
                  <div className="ocr-zone__image-actions">
                    <IconButton icon="trash" label="移除图片" size={15} variant="light" onClick={() => { setImagePreview(''); setImageInfo(null); setOcrState({ ...BLANK_OCR }); setSplitState(null); setSplitImages([]); }} />
                  </div>
                </>
              ) : (
                <div className="ocr-zone__empty">
                  <Icon name="scan" size={24} />
                  <strong>放入题目图片</strong>
                  <span>支持 JPG / PNG，可 Ctrl/⌘+V 粘贴，原图会保存</span>
                  <div className="ocr-zone__buttons">
                    <Button size="sm" variant="secondary" icon="image" onClick={() => albumRef.current?.click()}>
                      相册导入
                    </Button>
                    <Button size="sm" variant="ghost" icon="camera" onClick={() => cameraRef.current?.click()}>
                      拍照
                    </Button>
                  </div>
                </div>
              )}
              <input
                ref={albumRef}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => { handleFile(e.target.files?.[0]); e.target.value = ''; }}
              />
              <input
                ref={cameraRef}
                type="file"
                accept="image/*"
                capture="environment"
                hidden
                onChange={(e) => { handleFile(e.target.files?.[0]); e.target.value = ''; }}
              />
            </div>
            <div className="ocr-zone__side">
              {!imagePreview && (
                <p className="ocr-hint">
                  支持相册、拍照或 Ctrl/⌘+V 粘贴。原图会随错题保存；手动模式只存图不识别，识图模式会用 {ocrLabel} 识别文字。
                </p>
              )}
              {imagePreview && (
                <>
                  <div className="ocr-actions">
                    {questionMode === 'ai' && (
                      <>
                        <Button
                          size="sm"
                          variant="primary"
                          icon="sparkles"
                          onClick={runAIOcr}
                          loading={ocrState.status === 'running' && (ocrState.engine === 'ai' || ocrState.engine === 'glmocr')}
                          disabled={!ocrReady}
                        >
                          {ocrLabel}
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          icon="scan"
                          onClick={runOCR}
                          loading={ocrState.status === 'running' && ocrState.engine === 'local'}
                        >
                          {ocrState.status === 'done' && ocrState.engine === 'local' ? '重新识别' : '本地 OCR'}
                        </Button>
                      </>
                    )}
                    <Button size="sm" variant="ghost" icon="image" onClick={() => albumRef.current?.click()}>换图</Button>
                  </div>
                  {questionMode === 'manual' && (
                    <p className="ocr-hint">手动输入模式：图片只作为原图保存，不做识别；直接在下面的题干里输入即可。</p>
                  )}
                  {questionMode === 'ai' && !visionReady && (
                    <div className="ocr-ai-hint">
                      <Icon name="sparkles" size={14} />
                      <span>{isGlmOcr ? 'GLM-OCR 识图服务尚未就绪，请检查设置里的服务地址和密钥。' : 'AI 识图对公式更准，推荐智谱 GLM-4V-Flash（免费）。'}</span>
                      <button type="button" onClick={onOpenSettings}>去配置</button>
                    </div>
                  )}
                  {questionMode === 'ai' && ocrState.status === 'running' && ocrState.engine === 'local' && (
                    <div className="ocr-progress">
                      <div className="ocr-progress__head">
                        <span>正在本地识别文字</span>
                        <span>{Math.round(ocrState.progress * 100)}%</span>
                      </div>
                      <div className="ocr-progress__bar"><span style={{ width: `${ocrState.progress * 100}%` }} /></div>
                      <small>首次加载语言包后，后续识别可离线使用。</small>
                    </div>
                  )}
                  {questionMode === 'ai' && ocrState.status === 'running' && (ocrState.engine === 'ai' || ocrState.engine === 'glmocr') && (
                    <div className="ocr-progress">
                      <div className="ocr-progress__head">
                        <span>{ocrState.engine === 'glmocr' ? 'GLM-OCR 正在识别题目' : 'AI 正在识别题目'}</span>
                        <span>请稍候</span>
                      </div>
                      <div className="ocr-progress__bar is-indeterminate"><span /></div>
                      <small>{ocrState.engine === 'glmocr' ? 'GLM-OCR 正在做版面分析与文字识别，通常 5–20 秒。' : '视觉模型正在还原公式与排版，通常 5–20 秒。'}</small>
                    </div>
                  )}
                  {questionMode === 'ai' && ocrState.status === 'done' && (
                    <div className="ocr-result">
                      <div className="ocr-result__head">
                        <Badge tone="success" icon="checkCircle">
                          {ocrState.engine === 'ai' ? 'AI 识图完成' : ocrState.engine === 'glmocr' ? 'GLM-OCR 识别完成' : '识别完成'}
                        </Badge>
                        <span>
                          {ocrState.engine === 'local'
                            ? `置信度 ${ocrState.confidence}%`
                            : `模型 ${ocrState.model || visionModel}`}
                        </span>
                      </div>
                      <p>
                        {splitState
                          ? `识别到 ${splitState.blocks.length} 道题：请在下方勾选要录入的题目，下一步逐题核对修改后再保存。`
                          : ocrState.engine === 'local'
                            ? '已按“答案 / 解析 / 错因”标题自动拆分，填入下方空白字段。'
                            : '已按标题拆分并填入下方空白字段，公式请再核对一遍。'}
                      </p>
                      {ocrState.converted && (
                        <p className="ocr-converted">已将 LaTeX 公式转换为可读符号</p>
                      )}
                      {!splitState && (
                        <div className="ocr-result__actions">
                          <button type="button" onClick={overwriteWithOCR}>覆盖已填内容</button>
                          <button type="button" onClick={() => setOcrState((s) => ({ ...s, text: '' }))}>收起原文</button>
                        </div>
                      )}
                      {ocrState.text && (
                        <details>
                          <summary>{ocrState.converted ? '查看转换后的识别文本' : '查看识别原文'}</summary>
                          <pre>{ocrState.text}</pre>
                        </details>
                      )}
                    </div>
                  )}
                  {questionMode === 'ai' && ocrState.status === 'error' && (
                    <div className="inline-error">
                      <Icon name="alert" size={15} />
                      <span>{ocrState.error}</span>
                      {ocrState.engine !== 'local' && !ocrReady && (
                        <button type="button" className="inline-error__link" onClick={onOpenSettings}>去设置</button>
                      )}
                    </div>
                  )}
                </>
              )}
              {questionMode === 'ai' && notice && <div className="inline-note">{notice}</div>}
            </div>
          </div>

          {splitState && (
            <div className="split-panel">
              <div className="split-panel__head">
                <div className="split-panel__title">
                  <span className="split-panel__icon"><Icon name="scissors" size={16} /></span>
                  <div>
                    <strong>识别到 {splitState.blocks.length} 道题</strong>
                    <span>勾选要录入的题目，保存后每道题独立建档 · 已选 {splitState.selected.length}/{splitState.blocks.length}</span>
                  </div>
                </div>
                <button type="button" className="text-action" onClick={toggleAllSplit} disabled={splitBusy}>
                  {splitState.selected.length === splitState.blocks.length ? '全不选' : '全选'}
                </button>
              </div>
              {splitState.preamble && (
                <div className="split-panel__preamble" title={splitState.preamble}>
                  <Icon name="file" size={13} />
                  <span>{splitState.preamble.replace(/\n+/g, ' · ')}</span>
                </div>
              )}
              <ul className="split-list">
                {splitState.blocks.map((block, index) => {
                  const checked = splitState.selected.includes(index);
                  const target = splitTarget(block);
                  const thumb = splitImages[index];
                  const autoName = block.subject === target.subject && block.knowledgeName
                    ? block.knowledgeName
                    : knowledgeName(target.subject, target.knowledge);
                  return (
                    <li key={`${splitState.groupId}_${index}`} className={`split-item ${checked ? 'is-selected' : ''}`}>
                      <label className="split-item__label">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSplitIndex(index)}
                          disabled={splitBusy}
                          aria-label={`选择第 ${block.number} 题`}
                        />
                        <span className="split-item__no">{block.number}</span>
                        <span className="split-item__body">
                          <span className="split-item__meta">
                            <strong>第 {block.number} 题</strong>
                            <em>{subjectInfo(target.subject).short} · {autoName}</em>
                            <em>{block.chars} 字</em>
                            {block.bbox && <em className="split-item__crop">已定位原图</em>}
                          </span>
                          <span className="split-item__preview">{splitBlockPreview(block, 110)}</span>
                          {(block.answer || block.analysis) && (
                            <span className="split-item__extra">
                              {block.answer && <>答案 {block.answer.slice(0, 28)}{block.answer.length > 28 ? '…' : ''}</>}
                              {block.answer && block.analysis && ' · '}
                              {block.analysis && '含解析'}
                            </span>
                          )}
                        </span>
                      </label>
                      <span className="split-item__thumb">
                        {thumb ? <img src={thumb} alt={`第 ${block.number} 题原图区域`} /> : <span>{block.bbox ? <Icon name="scan" size={16} /> : '整图'}</span>}
                      </span>
                    </li>
                  );
                })}
              </ul>
              <div className="split-panel__actions">
                <Button
                  icon="arrowRight"
                  onClick={startSplitReview}
                  loading={splitBusy}
                  disabled={!splitState.selected.length || splitBusy}
                >
                  核对并录入所选（{splitState.selected.length}）
                </Button>
                <Button variant="secondary" onClick={applyMergedToForm} disabled={splitBusy}>
                  合并为一道题
                </Button>
                <span className="split-panel__hint">
                  {splitBusy && splitProgress
                    ? splitProgress
                    : '下一步会逐题载入下方表单（步骤 01–04 全部可改），改完一题保存一题；LaTeX 公式已转为可读符号。'}
                </span>
              </div>
            </div>
          )}

          <Field label="题干" required error={errors.stem} hint={`${form.stem.length} 字`}>
            <textarea
              rows={5}
              className="textarea--stem"
              value={form.stem}
              onChange={(e) => set('stem', e.target.value)}
              placeholder="输入或粘贴题目原文。OCR 后可在此二次编辑，公式可用 x²、√、≤ 等符号。"
            />
          </Field>
        </div>

        <div className="entry-section">
          <div className="entry-section__head">
            <span className="step-no">03</span>
            <div>
              <h3>答案、解析与错因</h3>
              <p>错因比答案更重要，复盘和组卷会用到</p>
            </div>
            <div className="mode-switch" role="tablist" aria-label="答案录入方式">
              <button type="button" className={answerMode === 'ai' ? 'is-active' : ''} onClick={() => setAnswerMode('ai')}>{ocrLabel}</button>
              <button type="button" className={answerMode === 'manual' ? 'is-active' : ''} onClick={() => setAnswerMode('manual')}>手动输入</button>
            </div>
          </div>

          <div
            className={`answer-image-box ${answerImagePreview ? 'has-image' : ''}`}
            onClick={() => { pasteTargetRef.current = 'answer'; }}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); handleAnswerFile(e.dataTransfer.files?.[0]); }}
          >
            <div className="answer-image-thumb">
              {answerImagePreview ? (
                <img src={answerImagePreview} alt="答案与解析原图" />
              ) : (
                <span><Icon name="image" size={20} />答案 / 解析原图</span>
              )}
            </div>
            <div className="answer-image-body">
              <div className="answer-image-title">
                <strong>答案 / 解析原图</strong>
                <span>先点一下这里，再 Ctrl/⌘+V 粘贴；识图只填答案、解析和错因，不改题干</span>
              </div>
              <div className="answer-image-actions">
                <input
                  ref={answerFileRef}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => { handleAnswerFile(e.target.files?.[0]); e.target.value = ''; }}
                />
                <Button size="sm" variant="secondary" icon="image" onClick={() => answerFileRef.current?.click()}>上传</Button>
                {answerMode === 'ai' && (
                  <>
                    <Button size="sm" variant="secondary" icon="sparkles" onClick={runAnswerAI} loading={answerBusy} disabled={!answerImagePreview || !ocrReady}>{ocrLabel}</Button>
                    <Button size="sm" variant="ghost" icon="scan" onClick={runAnswerLocal} loading={answerBusy} disabled={!answerImagePreview}>本地 OCR</Button>
                  </>
                )}
                {answerImagePreview && <Button size="sm" variant="ghost" onClick={() => { setAnswerImagePreview(''); setAnswerStatus(''); }}>移除</Button>}
                {answerMode === 'manual' && <span className="answer-image-hint">手动模式：图片只作为原图保存，不做识别</span>}
                {answerMode === 'ai' && !ocrReady && <span className="answer-image-hint">{isGlmOcr ? 'GLM-OCR 识图服务尚未就绪，请检查设置' : 'AI 识图需先在设置里配置识图模型'}</span>}
                {answerMode === 'ai' && answerStatus && <span className="answer-image-status">{answerStatus}</span>}
              </div>
            </div>
          </div>

          <div className="entry-grid entry-grid--two">
            <Field label="正确答案" hint="选填，建议补全">
              <textarea rows={3} value={form.answer} onChange={(e) => set('answer', e.target.value)} placeholder="正确答案 / 关键结论" />
            </Field>
            <Field label="我的错误答案" hint="选填，便于对比">
              <textarea rows={3} value={form.myAnswer} onChange={(e) => set('myAnswer', e.target.value)} placeholder="当时写错的答案 / 错误结论" />
            </Field>
          </div>
          <Field label="解题思路 / 解析" hint="选填">
            <textarea rows={3} value={form.analysis} onChange={(e) => set('analysis', e.target.value)} placeholder="关键步骤、公式、易错提醒" />
          </Field>
          <Field label="我的错因" hint="用自己的话写，复盘时优先看">
            <textarea rows={2} value={form.wrongReason} onChange={(e) => set('wrongReason', e.target.value)} placeholder="例：求导后漏掉极值点，只代入了区间端点。" />
          </Field>
        </div>

        <div className="entry-section">
          <div className="entry-section__head">
            <span className="step-no">04</span>
            <div>
              <h3>难度、错因与标签</h3>
              <p>用于筛选、组卷和分析，不影响保存</p>
            </div>
          </div>
          <div className="entry-grid entry-grid--meta">
            <Field label="难度分级">
              <div className="difficulty-picker">
                {[1, 2, 3, 4, 5].map((level) => (
                  <button
                    key={level}
                    type="button"
                    className={`difficulty-pick ${Number(form.difficulty) === level ? 'is-active' : ''}`}
                    onClick={() => set('difficulty', level)}
                  >
                    <span>D{level}</span>
                    <em>{DIFFICULTY[level].name}</em>
                  </button>
                ))}
              </div>
            </Field>
            <Field label="错题星级" hint={STAR_LABELS[form.stars]}>
              <div className="stars-picker">
                <Stars value={form.stars} onChange={(n) => set('stars', n)} size={23} label={false} />
                <span className="stars-picker__label">{STAR_LABELS[form.stars]}</span>
              </div>
            </Field>
          </div>
          <Field label="错误类型" required>
            <div className="error-picks">
              {ERROR_TYPES.map((type) => (
                <button
                  key={type.id}
                  type="button"
                  className={`error-pick ${form.mistakeType === type.id ? 'is-active' : ''}`}
                  onClick={() => set('mistakeType', type.id)}
                >
                  <span>{type.short}</span>
                  {type.name}
                </button>
              ))}
            </div>
          </Field>
          <Field label="自定义标签" hint="回车添加，最多 8 个">
            <div className="tag-input">
              {form.tags.map((tag) => (
                <span className="tag" key={tag}>
                  #{tag}
                  <button type="button" onClick={() => set('tags', form.tags.filter((t) => t !== tag))} aria-label={`删除标签 ${tag}`}>
                    <Icon name="close" size={11} />
                  </button>
                </span>
              ))}
              <input
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ',') {
                    e.preventDefault();
                    addTag(tagInput);
                  }
                  if (e.key === 'Backspace' && !tagInput && form.tags.length) {
                    set('tags', form.tags.slice(0, -1));
                  }
                }}
                onBlur={() => tagInput && addTag(tagInput)}
                placeholder={form.tags.length ? '继续添加…' : '如：圆锥曲线、易错、压轴'}
              />
            </div>
          </Field>
        </div>
      </div>
    </Modal>
  );
}
