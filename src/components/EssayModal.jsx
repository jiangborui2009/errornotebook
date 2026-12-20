import React, { useEffect, useMemo, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import Markdown from './Markdown.jsx';
import { Badge, Button, Field, IconButton, Modal } from './ui.jsx';
import { compressImage, fileToImage, recognizeImage } from '../lib/ocr.js';
import { activeOcrEngine, isAIReady, ocrEssayImage, optimizeEssay, recognizeWithGlmOcr } from '../lib/ai.js';
import { countEssayChars, ESSAY_DURATION_PRESETS } from '../lib/essay.js';
import { formatDate, uid } from '../lib/format.js';

function blankForm() {
  return {
    title: '',
    source: '',
    date: formatDate(new Date(), 'YYYY-MM-DD'),
    durationMin: '',
    body: '',
    promptImage: '',
    bodyImage: '',
    optimized: '',
    optimizedAt: '',
    optimizationModel: '',
  };
}

function initForm(initial) {
  if (!initial) return blankForm();
  return {
    ...blankForm(),
    ...initial,
    durationMin: initial.durationMin == null ? '' : String(initial.durationMin),
    promptImage: initial.promptImage || '',
    bodyImage: initial.bodyImage || '',
    optimized: initial.optimized || '',
    optimizedAt: initial.optimizedAt || '',
    optimizationModel: initial.optimizationModel || '',
  };
}

function cleanOCRText(raw) {
  return String(raw || '')
    .replace(/^```[a-zA-Z]*\s*/g, '')
    .replace(/```$/g, '')
    .replace(/\r/g, '')
    .trim();
}

export default function EssayModal({ open, initial, onClose, onSave, ai, onOpenSettings }) {
  const [form, setForm] = useState(blankForm);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [promptMode, setPromptMode] = useState('ai');
  const [bodyMode, setBodyMode] = useState('ai');
  const [promptBusy, setPromptBusy] = useState(false);
  const [bodyBusy, setBodyBusy] = useState(false);
  const [promptStatus, setPromptStatus] = useState('');
  const [bodyStatus, setBodyStatus] = useState('');
  const [promptDragging, setPromptDragging] = useState(false);
  const [bodyDragging, setBodyDragging] = useState(false);
  const [optimizing, setOptimizing] = useState(false);
  const [optimizeError, setOptimizeError] = useState('');
  const promptFileRef = useRef(null);
  const bodyFileRef = useRef(null);
  const pasteTargetRef = useRef('prompt');
  const ocrEngine = activeOcrEngine(ai);
  const ocrReady = Boolean(ocrEngine);
  const isGlmOcr = ocrEngine === 'glmocr';
  const ocrLabel = isGlmOcr ? 'GLM-OCR' : 'AI 识图';
  const aiReady = isAIReady(ai);
  const wordCount = useMemo(() => countEssayChars(form.body), [form.body]);

  useEffect(() => {
    if (!open) return;
    setForm(initForm(initial));
    setErrors({});
    setSaving(false);
    setNotice('');
    setPromptMode('ai');
    setBodyMode('ai');
    setPromptBusy(false);
    setBodyBusy(false);
    setPromptStatus('');
    setBodyStatus('');
    setPromptDragging(false);
    setBodyDragging(false);
    setOptimizing(false);
    setOptimizeError('');
    pasteTargetRef.current = 'prompt';
  }, [open, initial]);

  useEffect(() => {
    if (!open) return undefined;
    const onPaste = (event) => {
      const items = event.clipboardData?.items;
      if (!items) return;
      for (let index = 0; index < items.length; index += 1) {
        if (items[index].type?.startsWith('image/')) {
          const file = items[index].getAsFile();
          if (!file) continue;
          event.preventDefault();
          handleImage(file, pasteTargetRef.current === 'body' ? 'body' : 'prompt');
          return;
        }
      }
    };
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, [open]);

  function setField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: '' }));
  }

  async function handleImage(file, kind) {
    if (!file) return;
    if (!file.type?.startsWith('image/')) {
      if (kind === 'prompt') setPromptStatus('请选择图片文件');
      else setBodyStatus('请选择图片文件');
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      if (kind === 'prompt') setPromptStatus('图片超过 20MB，请压缩后再试');
      else setBodyStatus('图片超过 20MB，请压缩后再试');
      return;
    }
    try {
      const image = await fileToImage(file);
      if (kind === 'prompt') {
        setField('promptImage', image.dataUrl);
        setPromptStatus(`题目原图已准备好，可 ${ocrLabel}、本地 OCR 或直接保存`);
      } else {
        setField('bodyImage', image.dataUrl);
        setBodyStatus(`作文原图已准备好，可 ${ocrLabel}、本地 OCR 或直接保存`);
      }
    } catch (error) {
      if (kind === 'prompt') setPromptStatus(error.message || '图片读取失败');
      else setBodyStatus(error.message || '图片读取失败');
    }
  }

  function applyOCR(kind, rawText, engine) {
    const text = cleanOCRText(rawText);
    if (!text) throw new Error('没有识别到文字，请换一张更清晰、正向的图片');
    const field = kind === 'prompt' ? 'title' : 'body';
    const hadContent = form[field].trim();
    setForm((prev) => ({
      ...prev,
      [field]: prev[field].trim() ? prev[field] : text,
    }));
    const engineLabel = engine === 'glmocr' ? 'GLM-OCR' : engine === 'ai' ? 'AI 识图' : '本地 OCR';
    const status = hadContent
      ? `${engineLabel}完成；${kind === 'prompt' ? '题目' : '正文'}已有内容，未覆盖`
      : `${engineLabel}完成，已填入空白${kind === 'prompt' ? '题目' : '正文'}`;
    if (kind === 'prompt') setPromptStatus(status);
    else setBodyStatus(status);
  }

  async function runOCR(kind, engine) {
    const image = kind === 'prompt' ? form.promptImage : form.bodyImage;
    if (!image) return;
    const busy = kind === 'prompt' ? promptBusy : bodyBusy;
    if (busy || (engine === 'ai' && !ocrReady)) return;
    const setBusy = kind === 'prompt' ? setPromptBusy : setBodyBusy;
    const setStatus = kind === 'prompt' ? setPromptStatus : setBodyStatus;
    setBusy(true);
    const smartLabel = isGlmOcr ? 'GLM-OCR' : 'AI';
    setStatus(engine === 'ai' ? (kind === 'prompt' ? `${smartLabel} 正在识别题目…` : `${smartLabel} 正在识别作文正文…`) : '正在本地识别…');
    try {
      if (engine === 'ai') {
        if (isGlmOcr) {
          const result = await recognizeWithGlmOcr(ai, image);
          applyOCR(kind, result.text, 'glmocr');
        } else {
          const text = await ocrEssayImage(ai, image, kind);
          applyOCR(kind, text, 'ai');
        }
      } else {
        const result = await recognizeImage(
          image,
          (progress) => setStatus(`正在本地识别 ${Math.round(progress * 100)}%`),
          'chi_sim',
        );
        applyOCR(kind, result.text, 'local');
      }
    } catch (error) {
      setStatus(error.message || '识别失败，请重试或手动输入');
    } finally {
      setBusy(false);
    }
  }

  async function runOptimize() {
    if (!form.body.trim()) {
      setOptimizeError('请先填写或识别作文正文，再做优化。');
      return;
    }
    if (!aiReady) {
      setOptimizeError('主模型 AI 尚未就绪，请先在设置里填写 API Key。');
      return;
    }
    setOptimizing(true);
    setOptimizeError('');
    setNotice('');
    try {
      const result = await optimizeEssay(ai, { ...form, wordCount });
      setForm((prev) => ({
        ...prev,
        optimized: result.content || '',
        optimizedAt: new Date().toISOString(),
        optimizationModel: result.model || ai.model || '',
      }));
      setNotice('AI 优化完成，已生成诊断、升格稿和修改要点。');
    } catch (error) {
      setOptimizeError(error.message || 'AI 优化失败，请稍后重试');
    } finally {
      setOptimizing(false);
    }
  }

  function validate() {
    const next = {};
    if (!form.title.trim()) next.title = '请填写作文题目 / 材料';
    if (!form.body.trim()) next.body = '请填写或识别作文正文';
    if (!form.date) next.date = '请选择写作日期';
    if (form.durationMin !== '' && (!Number.isFinite(Number(form.durationMin)) || Number(form.durationMin) < 0)) {
      next.durationMin = '写作时长请填非负数字（分钟）';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSave() {
    if (!validate() || saving) return;
    setSaving(true);
    setNotice('');
    try {
      let promptImage = form.promptImage || '';
      if (promptImage && promptImage !== initial?.promptImage) promptImage = await compressImage(promptImage, 1600, 0.82);
      let bodyImage = form.bodyImage || '';
      if (bodyImage && bodyImage !== initial?.bodyImage) bodyImage = await compressImage(bodyImage, 1600, 0.82);
      const payload = {
        ...form,
        id: initial?.id || uid('e'),
        title: form.title.trim(),
        source: form.source.trim(),
        body: form.body.trim(),
        date: form.date,
        durationMin: form.durationMin === '' ? null : Number(form.durationMin),
        wordCount,
        promptImage,
        bodyImage,
        createdAt: initial?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      await onSave(payload);
      onClose?.();
    } catch (error) {
      setNotice(error.message || '保存失败');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? '编辑作文' : '收集一篇作文'}
      subtitle="题目可识图，正文可 OCR；字数自动统计，AI 一键升格"
      size="xl"
      className="essay-modal"
      footer={
        <>
          <span className="entry-footer-note"><Icon name="shield" size={14} /> 作文只保存在本机</span>
          <div className="entry-footer-actions">
            <Button variant="ghost" onClick={onClose}>取消</Button>
            <Button icon="check" onClick={handleSave} loading={saving}>{initial ? '保存修改' : '保存作文'}</Button>
          </div>
        </>
      }
    >
      <div className="entry-form essay-form">
        <div className="entry-section">
          <div className="entry-section__head">
            <span className="step-no">01</span>
            <div>
              <h3>题目与来源</h3>
              <p>作文题目可拍照 / 粘贴识别，也可以直接手打</p>
            </div>
            <div className="mode-switch" role="tablist" aria-label="作文题目录入方式">
              <button type="button" className={promptMode === 'ai' ? 'is-active' : ''} onClick={() => setPromptMode('ai')}>{ocrLabel}</button>
              <button type="button" className={promptMode === 'manual' ? 'is-active' : ''} onClick={() => setPromptMode('manual')}>手动输入</button>
            </div>
          </div>

          <div className={`ocr-zone ${promptDragging ? 'is-dragging' : ''}`}>
            <div
              className={`ocr-zone__drop ${form.promptImage ? 'has-image' : ''}`}
              onClick={() => { pasteTargetRef.current = 'prompt'; }}
              onDragOver={(e) => { e.preventDefault(); setPromptDragging(true); }}
              onDragLeave={() => setPromptDragging(false)}
              onDrop={(e) => { e.preventDefault(); setPromptDragging(false); handleImage(e.dataTransfer.files?.[0], 'prompt'); }}
            >
              {form.promptImage ? (
                <>
                  <img src={form.promptImage} alt="作文题目预览" />
                  <div className="ocr-zone__image-actions">
                    <IconButton icon="trash" label="移除题目图片" size={15} variant="light" onClick={() => { setField('promptImage', ''); setPromptStatus(''); }} />
                  </div>
                </>
              ) : (
                <div className="ocr-zone__empty">
                  <Icon name="scan" size={24} />
                  <strong>放入题目 / 材料图片</strong>
                  <span>支持 JPG / PNG，可 Ctrl/⌘+V 粘贴，原图会随作文保存</span>
                  <div className="ocr-zone__buttons">
                    <Button size="sm" variant="secondary" icon="image" onClick={() => promptFileRef.current?.click()}>相册导入</Button>
                    <Button size="sm" variant="ghost" icon="camera" onClick={() => promptFileRef.current?.click()}>拍照</Button>
                  </div>
                </div>
              )}
              <input
                ref={promptFileRef}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => { handleImage(e.target.files?.[0], 'prompt'); e.target.value = ''; }}
              />
            </div>
            <div className="ocr-zone__side">
              {!form.promptImage && <p className="ocr-hint">支持相册、拍照或 Ctrl/⌘+V 粘贴。原图会随作文保存；手动模式只存图不识别。</p>}
              {form.promptImage && (
                <>
                  <div className="ocr-actions">
                    {promptMode === 'ai' && (
                      <>
                        <Button size="sm" variant="primary" icon="sparkles" onClick={() => runOCR('prompt', 'ai')} loading={promptBusy} disabled={!ocrReady}>{ocrLabel}</Button>
                        <Button size="sm" variant="secondary" icon="scan" onClick={() => runOCR('prompt', 'local')} loading={promptBusy}>本地 OCR</Button>
                      </>
                    )}
                    <Button size="sm" variant="ghost" icon="image" onClick={() => promptFileRef.current?.click()}>换图</Button>
                  </div>
                  {promptMode === 'manual' && <p className="ocr-hint">手动模式：图片只作为题目原图保存，不做识别。</p>}
                  {promptMode === 'ai' && !ocrReady && (
                    <div className="ocr-ai-hint">
                      <Icon name="sparkles" size={14} />
                      <span>{isGlmOcr ? 'GLM-OCR 识图服务尚未就绪，请检查设置里的服务地址和密钥。' : 'AI 识图需先配置识图模型，推荐智谱 GLM-4V-Flash。'}</span>
                      <button type="button" onClick={onOpenSettings}>去配置</button>
                    </div>
                  )}
                  {promptStatus && <p className="ocr-hint">{promptStatus}</p>}
                </>
              )}
            </div>
          </div>

          <Field label="题目 / 材料" required error={errors.title} hint={`${form.title.length} 字`}>
            <textarea
              rows={3}
              value={form.title}
              onChange={(e) => setField('title', e.target.value)}
              placeholder="输入作文题目、材料或写作要求；识图后可在这里二次编辑。"
            />
          </Field>
          <div className="entry-grid entry-grid--two essay-meta-grid">
            <Field label="题目来源" hint="选填">
              <input type="text" value={form.source} onChange={(e) => setField('source', e.target.value)} placeholder="如：2027 届高三上 · 期中考试" />
            </Field>
            <Field label="写作日期" required error={errors.date}>
              <input type="date" value={form.date} onChange={(e) => setField('date', e.target.value)} />
            </Field>
            <Field label="写作时长（分钟）" error={errors.durationMin} hint="选填">
              <div className="essay-duration">
                <input type="number" min="0" value={form.durationMin} onChange={(e) => setField('durationMin', e.target.value)} placeholder="如 45" />
                <div className="essay-duration__presets">
                  {ESSAY_DURATION_PRESETS.map((minutes) => (
                    <button key={minutes} type="button" className={String(form.durationMin) === String(minutes) ? 'is-active' : ''} onClick={() => setField('durationMin', minutes)}>
                      {minutes}′
                    </button>
                  ))}
                </div>
              </div>
            </Field>
            <div className="essay-wordcount-card">
              <span>字数（自动计算）</span>
              <strong>{wordCount}<em>字</em></strong>
              <small>按非空白字符统计，含标点</small>
            </div>
          </div>
        </div>

        <div className="entry-section">
          <div className="entry-section__head">
            <span className="step-no">02</span>
            <div>
              <h3>作文正文</h3>
              <p>手写作文可拍照 OCR，也可以直接粘贴文字</p>
            </div>
            <div className="mode-switch" role="tablist" aria-label="作文正文录入方式">
              <button type="button" className={bodyMode === 'ai' ? 'is-active' : ''} onClick={() => setBodyMode('ai')}>{ocrLabel}</button>
              <button type="button" className={bodyMode === 'manual' ? 'is-active' : ''} onClick={() => setBodyMode('manual')}>手动输入</button>
            </div>
          </div>

          <div className={`ocr-zone ${bodyDragging ? 'is-dragging' : ''}`}>
            <div
              className={`ocr-zone__drop ${form.bodyImage ? 'has-image' : ''}`}
              onClick={() => { pasteTargetRef.current = 'body'; }}
              onDragOver={(e) => { e.preventDefault(); setBodyDragging(true); }}
              onDragLeave={() => setBodyDragging(false)}
              onDrop={(e) => { e.preventDefault(); setBodyDragging(false); handleImage(e.dataTransfer.files?.[0], 'body'); }}
            >
              {form.bodyImage ? (
                <>
                  <img src={form.bodyImage} alt="作文正文预览" />
                  <div className="ocr-zone__image-actions">
                    <IconButton icon="trash" label="移除正文图片" size={15} variant="light" onClick={() => { setField('bodyImage', ''); setBodyStatus(''); }} />
                  </div>
                </>
              ) : (
                <div className="ocr-zone__empty">
                  <Icon name="pen" size={24} />
                  <strong>放入作文正文图片</strong>
                  <span>手写稿尽量拍正、拍全；可多页分别识别后粘贴合并</span>
                  <div className="ocr-zone__buttons">
                    <Button size="sm" variant="secondary" icon="image" onClick={() => bodyFileRef.current?.click()}>相册导入</Button>
                    <Button size="sm" variant="ghost" icon="camera" onClick={() => bodyFileRef.current?.click()}>拍照</Button>
                  </div>
                </div>
              )}
              <input
                ref={bodyFileRef}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => { handleImage(e.target.files?.[0], 'body'); e.target.value = ''; }}
              />
            </div>
            <div className="ocr-zone__side">
              {!form.bodyImage && <p className="ocr-hint">支持相册、拍照或 Ctrl/⌘+V 粘贴。原图会随作文保存；长作文建议分段识别或使用支持长输出的识图模型。</p>}
              {form.bodyImage && (
                <>
                  <div className="ocr-actions">
                    {bodyMode === 'ai' && (
                      <>
                        <Button size="sm" variant="primary" icon="sparkles" onClick={() => runOCR('body', 'ai')} loading={bodyBusy} disabled={!ocrReady}>{ocrLabel}</Button>
                        <Button size="sm" variant="secondary" icon="scan" onClick={() => runOCR('body', 'local')} loading={bodyBusy}>本地 OCR</Button>
                      </>
                    )}
                    <Button size="sm" variant="ghost" icon="image" onClick={() => bodyFileRef.current?.click()}>换图</Button>
                  </div>
                  {bodyMode === 'manual' && <p className="ocr-hint">手动模式：图片只作为作文原图保存，不做识别。</p>}
                  {bodyMode === 'ai' && !ocrReady && (
                    <div className="ocr-ai-hint">
                      <Icon name="sparkles" size={14} />
                      <span>{isGlmOcr ? 'GLM-OCR 识图服务尚未就绪，请检查设置里的服务地址和密钥。' : 'AI 识图需先配置识图模型，长作文建议用输出上限更高的视觉模型。'}</span>
                      <button type="button" onClick={onOpenSettings}>去配置</button>
                    </div>
                  )}
                  {bodyStatus && <p className="ocr-hint">{bodyStatus}</p>}
                </>
              )}
            </div>
          </div>

          <Field label="作文正文" required error={errors.body} hint={`${wordCount} 字`}>
            <textarea
              rows={14}
              className="textarea--essay"
              value={form.body}
              onChange={(e) => setField('body', e.target.value)}
              placeholder="在这里写作文，或粘贴 OCR 识别结果。字数会自动统计；AI 优化不会覆盖这段原文。"
            />
          </Field>
          <div className="essay-autocount">
            <span><Icon name="file" size={14} /> 当前字数 <strong>{wordCount}</strong> 字</span>
            <span>字数按非空白字符自动计算，保存后会写入作文记录。</span>
          </div>
        </div>

        <div className="entry-section">
          <div className="entry-section__head">
            <span className="step-no">03</span>
            <div>
              <h3>AI 自动优化</h3>
              <p>保留原意，生成诊断、完整升格稿和可迁移修改点</p>
            </div>
            <Badge tone={form.optimized ? 'success' : 'plain'} icon="sparkles">{form.optimized ? '已生成' : '未生成'}</Badge>
          </div>
          <div className="essay-optimize">
            <div className="essay-optimize__head">
              <div>
                <strong>一键升格这篇作文</strong>
                <p>使用主模型；诊断、升格稿和修改建议会随作文保存，并进入独立导出。</p>
              </div>
              <div className="essay-optimize__actions">
                <Button size="sm" variant="primary" icon="sparkles" onClick={runOptimize} loading={optimizing} disabled={!form.body.trim()}>
                  {form.optimized ? '重新优化' : 'AI 自动优化'}
                </Button>
                {form.optimized && <Button size="sm" variant="ghost" onClick={() => setForm((prev) => ({ ...prev, optimized: '', optimizedAt: '', optimizationModel: '' }))}>清空</Button>}
              </div>
            </div>
            {!aiReady && (
              <div className="ocr-ai-hint">
                <Icon name="sparkles" size={14} />
                <span>主模型 AI 尚未就绪，请先在「设置 → AI 大模型接入」填写 API Key。</span>
                <button type="button" onClick={onOpenSettings}>去设置</button>
              </div>
            )}
            {optimizeError && <div className="inline-error"><Icon name="alert" size={15} /><span>{optimizeError}</span></div>}
            {form.optimized ? (
              <div className="essay-optimize__result">
                <div className="essay-optimize__meta">
                  <span><Icon name="sparkles" size={13} /> {form.optimizationModel || '主模型'} · {formatDate(form.optimizedAt, 'YYYY.MM.DD HH:mm')}</span>
                  <span>优化稿字数 {countEssayChars(form.optimized)} 字</span>
                </div>
                <Markdown text={form.optimized} />
              </div>
            ) : (
              <div className="essay-optimize__empty">
                <Icon name="sparkles" size={20} />
                <p>填写正文后点「AI 自动优化」，这里会显示诊断、升格稿和修改要点。</p>
              </div>
            )}
          </div>
          {notice && <div className="inline-note">{notice}</div>}
        </div>
      </div>
    </Modal>
  );
}
