import React, { useEffect, useRef, useState } from 'react';
import Icon from '../components/Icon.jsx';
import { Badge, Button, Field, Modal, PageHeader, Segmented, Switch } from '../components/ui.jsx';
import {
  AI_CAPABILITIES,
  AI_PROVIDERS,
  OCR_PROVIDERS,
  THINKING_LEVELS,
  activeOcrEngine,
  aiStatus,
  aiVisionConfig,
  isAIReady,
  isVisionReady,
  normalizeOcrProvider,
  ocrImageWithAI,
  recognizeWithGlmOcr,
  testAIConnection,
} from '../lib/ai.js';
import ApiKeyTutorial, { ApiChannelNotice } from '../components/ApiKeyTutorial.jsx';
import { APP_VERSION, RELEASES_PAGE, compareVersions, downloadLinksFor, getUpdateChannel, setUpdateChannel } from '../lib/updates.js';
import { isBuiltinGlmOcrToken } from '../lib/glmocr.js';
import { isTelemetryEnabled, setTelemetryEnabled } from '../lib/deviceId.js';
import { formatDate } from '../lib/format.js';
import { syncHealth } from '../lib/sync.js';
import { CORE_SUBJECTS, DEFAULT_ELECTIVES, ELECTIVE_SUBJECTS } from '../data/taxonomy.js';

export default function Settings({
  questions,
  settings,
  storageBytes,
  storageEstimate,
  paperCount,
  onSaveSettings,
  onExport,
  onImport,
  onClearData,
  onClearPaper,
  onSync,
  onToast,
  appVersion = APP_VERSION,
  updateState = null,
  onCheckUpdate,
}) {
  const [draft, setDraft] = useState(settings);
  const [dirty, setDirty] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [showVisionKey, setShowVisionKey] = useState(false);
  const [showGlmToken, setShowGlmToken] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [testingVision, setTestingVision] = useState(false);
  const [visionTest, setVisionTest] = useState(null);
  const [showSyncToken, setShowSyncToken] = useState(false);
  const [syncing, setSyncing] = useState('');
  const [testingSync, setTestingSync] = useState(false);
  const [syncMessage, setSyncMessage] = useState('');
  const [syncOk, setSyncOk] = useState(true);
  const [confirm, setConfirm] = useState(null);
  const [telemetryOn, setTelemetryOn] = useState(() => isTelemetryEnabled());
  const [updateChannel, setUpdateChannelState] = useState(() => getUpdateChannel());
  const fileRef = useRef(null);

  useEffect(() => {
    setDraft(settings);
    setDirty(false);
  }, [settings]);

  function toggleTelemetry(next) {
    setTelemetryOn(next);
    setTelemetryEnabled(next);
    onToast?.(next ? '已开启匿名使用统计' : '已关闭匿名使用统计');
  }

  function changeChannel(next) {
    if (next === updateChannel) return;
    const saved = setUpdateChannel(next);
    setUpdateChannelState(saved);
    onToast?.({ type: 'info', message: saved === 'beta' ? '已切换到 Beta 测试版渠道' : '已切换到稳定版 LTS 渠道' });
    onCheckUpdate?.();
  }

  // 内置 GLM-OCR 服务密钥仍不可通过「显示」查看；用户自己的 Key 可正常查看
  const usingBuiltinGlmToken = isBuiltinGlmOcrToken(draft.ai?.glmocrToken);

  // 更新渠道：LTS（1.13 长期保留）/ Beta 测试版
  const feedInfo = updateState?.info?.feed;
  const channelMeta = feedInfo?.channels || {};
  const ltsVersion = channelMeta.lts?.version || '1.13';
  const betaVersion = channelMeta.beta?.version || '';
  const usingBetaBuild = /beta/i.test(String(appVersion));
  const ltsLinks = downloadLinksFor(
    updateChannel === 'lts' && feedInfo?.downloads ? feedInfo.downloads : { releasePage: RELEASES_PAGE },
  );

  function patch(section, key, value) {
    setDraft((prev) => ({
      ...prev,
      [section]: {
        ...prev[section],
        [key]: value,
      },
    }));
    setDirty(true);
  }

  function patchAi(key, value) {
    patch('ai', key, value);
    if (key === 'glmocrToken' && isBuiltinGlmOcrToken(value)) setShowGlmToken(false);
    setTestResult(null);
    setVisionTest(null);
  }

  function chooseProvider(id) {
    const provider = AI_PROVIDERS.find((p) => p.id === id);
    setDraft((prev) => ({
      ...prev,
      ai: {
        ...prev.ai,
        provider: id,
        ...(id === 'custom'
          ? { baseUrl: 'http://localhost:11434/v1', model: 'qwen2.5:7b' }
          : provider
            ? { baseUrl: provider.baseUrl, model: provider.model }
            : {}),
      },
    }));
    setDirty(true);
    setTestResult(null);
    setVisionTest(null);
  }

  function chooseVisionProvider(id) {
    const provider = AI_PROVIDERS.find((p) => p.id === id);
    setDraft((prev) => {
      const nextId = id === 'same' ? '' : id;
      const changed = (prev.ai.visionProvider || '') !== nextId;
      return {
        ...prev,
        ai: {
          ...prev.ai,
          visionProvider: nextId,
          ...(id === 'same'
            ? {
                visionBaseUrl: '',
                visionModel: '',
                ...(changed ? { visionApiKey: '' } : {}),
              }
            : provider
              ? {
                  visionBaseUrl: provider.baseUrl,
                  visionModel: provider.visionModel || provider.model,
                  ...(changed ? { visionApiKey: '' } : {}),
                }
              : {}),
        },
      };
    });
    setDirty(true);
    setVisionTest(null);
  }

  function makeVisionTestImage() {
    const canvas = document.createElement('canvas');
    canvas.width = 280;
    canvas.height = 90;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#111111';
    ctx.font = 'bold 36px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText('TEST 123', 24, 58);
    return canvas.toDataURL('image/png');
  }

  async function testVision() {
    setTestingVision(true);
    setVisionTest(null);
    try {
      if (normalizeOcrProvider(draft.ai) === 'glmocr') {
        const result = await recognizeWithGlmOcr({ ...draft.ai, enabled: true }, makeVisionTestImage());
        const text = String(result.text || '').replace(/\s+/g, ' ').trim();
        setVisionTest({ ok: true, message: `GLM-OCR 正常，返回：${text.slice(0, 40) || '（空结果，请核对图片）'}` });
      } else {
        const result = await ocrImageWithAI({ ...draft.ai, enabled: true }, makeVisionTestImage());
        setVisionTest({ ok: true, message: `识图正常，模型返回：${String(result.content).trim().slice(0, 40)}` });
      }
    } catch (error) {
      setVisionTest({ ok: false, message: error.message });
    } finally {
      setTestingVision(false);
    }
  }

  async function testConnection() {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await testAIConnection({ ...draft.ai, enabled: true });
      setTestResult({ ok: true, message: `连接正常，模型响应：${res.content.slice(0, 40)}` });
    } catch (error) {
      setTestResult({ ok: false, message: error.message });
    } finally {
      setTesting(false);
    }
  }

  async function runSync(mode) {
    if (!draft.sync.endpoint || !draft.sync.token) {
      setSyncOk(false);
      setSyncMessage('请先填写同步服务地址和同步密钥');
      return;
    }
    setSyncing(mode);
    setSyncMessage('');
    try {
      const saved = await onSaveSettings(draft);
      if (saved?.ok === false) throw new Error(saved?.error || '保存同步设置失败');
      setDirty(false);
      const result = await onSync({ mode, endpoint: draft.sync.endpoint, token: draft.sync.token });
      const local = result.localCount ?? 0;
      if (mode === 'pull') setSyncMessage(`已用远端覆盖本机，共 ${result.questions.length} 题`);
      else if (mode === 'push') setSyncMessage(`已用本机覆盖远端，共 ${result.questions.length} 题`);
      else setSyncMessage(`同步完成：本机 ${local} 题，合并后 ${result.questions.length} 题`);
      setSyncOk(true);
      onToast?.({ type: 'success', message: '同步完成' });
    } catch (error) {
      setSyncOk(false);
      setSyncMessage(error.message || '同步失败');
    } finally {
      setSyncing('');
    }
  }

  async function testSync() {
    if (!draft.sync.endpoint || !draft.sync.token) {
      setSyncOk(false);
      setSyncMessage('请先填写同步服务地址和同步密钥');
      return;
    }
    setTestingSync(true);
    setSyncMessage('');
    try {
      const data = await syncHealth({ endpoint: draft.sync.endpoint, token: draft.sync.token });
      setSyncOk(true);
      setSyncMessage(`连接正常，远端版本 ${data?.rev || 0}`);
    } catch (error) {
      setSyncOk(false);
      setSyncMessage(error.message || '连接失败');
    } finally {
      setTestingSync(false);
    }
  }

  async function save() {
    const electives = draft.profile?.electives || [];
    if (electives.length !== 3) {
      onToast?.({ type: 'error', message: '请先在「备考信息」里选满 3 门选考科目' });
      return;
    }
    const result = await onSaveSettings(draft);
    if (result?.ok !== false) {
      setDirty(false);
      onToast?.({ type: 'success', message: '设置已保存到本机' });
    } else {
      onToast?.({ type: 'error', message: result?.error || '保存失败' });
    }
  }

  async function handleImportFile(file) {
    if (!file) return;
    const text = await file.text().catch(() => '');
    const result = await onImport(text);
    if (result?.ok) onToast?.({ type: 'success', message: `已导入 ${result.count} 道错题` });
    else onToast?.({ type: 'error', message: result?.error || '导入失败' });
    if (fileRef.current) fileRef.current.value = '';
  }

  const status = aiStatus(draft.ai);
  const ready = isAIReady(draft.ai);
  const draftElectives = Array.isArray(draft.profile?.electives) ? draft.profile.electives : DEFAULT_ELECTIVES;

  function toggleElective(id) {
    if (draftElectives.includes(id)) {
      patch('profile', 'electives', draftElectives.filter((x) => x !== id));
      return;
    }
    if (draftElectives.length >= 3) {
      onToast?.({ type: 'info', message: '选科六选三已选满，先取消一门再换' });
      return;
    }
    patch('profile', 'electives', [...draftElectives, id]);
  }
  const ocrEngine = activeOcrEngine(draft.ai);
  const ocrReady = Boolean(ocrEngine);
  const isGlmOcr = normalizeOcrProvider(draft.ai) === 'glmocr';
  const glmOcrFilled = Boolean(String(draft.ai.glmocrUrl || '').trim() && String(draft.ai.glmocrToken || '').trim());
  const visionReady = ocrReady;
  const visionConfig = aiVisionConfig(draft.ai);
  const thinkingLevel = THINKING_LEVELS.find((level) => level.id === (draft.ai.thinkingLevel || 'off')) || THINKING_LEVELS[0];
  const storageSizeText = storageBytes >= 1024 * 1024
    ? (storageBytes / (1024 * 1024)).toFixed(1) + ' MB'
    : Math.round(storageBytes / 1024) + ' KB';
  const storageQuota = storageEstimate?.quota || 0;
  const storageUsage = storageEstimate?.usage || storageBytes;
  const storageQuotaText = storageQuota >= 1024 * 1024 * 1024
    ? '，约 ' + (storageQuota / (1024 * 1024 * 1024)).toFixed(1) + ' GB'
    : storageQuota
      ? '，约 ' + Math.round(storageQuota / (1024 * 1024)) + ' MB'
      : '';
  const storagePercent = storageQuota ? Math.min(100, (storageUsage / storageQuota) * 100) : 0;
  const visionProviders = AI_PROVIDERS.filter((p) => ['zhipu', 'qwen', 'moonshot', 'openai'].includes(p.id));

  return (
    <div className="page settings-page">
      <PageHeader
        eyebrow="设置"
        title="配置与数据"
        description="主模型与识图模型可以分开配置；所有内容默认保存在本机。"
        actions={
          <>
            <Button variant="ghost" icon="download" onClick={onExport}>导出备份</Button>
            <Button icon="save" onClick={save} disabled={!dirty}>保存设置</Button>
          </>
        }
      />

      <div className="settings-grid">
        <form className="settings-main" onSubmit={(e) => e.preventDefault()}>
          <section className="panel settings-section" id="ai">
            <header className="settings-section__head">
              <div className="settings-section__title">
                <span className="settings-icon"><Icon name="key" size={19} /></span>
                <div>
                  <h2>AI 大模型接入</h2>
                  <p>填入自己的 API Key 后启用 AI；兼容 OpenAI 协议，Key 只保存在本机。</p>
                </div>
              </div>
              <div className="settings-section__status">
                <span className={`status-dot ${ready ? 'is-online' : ''}`} />
                <span>{status.label}</span>
              </div>
            </header>

            <div className="ai-toggle-row">
              <Switch
                checked={draft.ai.enabled}
                onChange={(v) => patchAi('enabled', v)}
                label="启用 AI 辅助"
                description="关闭后不影响错题、组卷、打印等核心功能"
              />
            </div>

            <ApiChannelNotice />

            <div className="ai-subhead">
              <div>
                <h3>主模型</h3>
                <p>负责薄弱分析、错题精讲、7 天计划、同类题变式</p>
              </div>
            </div>

            <div className="provider-grid">
              {AI_PROVIDERS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`provider-card ${draft.ai.provider === p.id ? 'is-active' : ''}`}
                  onClick={() => chooseProvider(p.id)}
                >
                  <span className="provider-card__mark">{p.name.slice(0, 1)}</span>
                  <span className="provider-card__body">
                    <strong>{p.name}</strong>
                    <em>{p.id === 'custom' ? '任意兼容地址' : p.model}</em>
                  </span>
                  <span className="provider-card__radio" />
                </button>
              ))}
            </div>

            <ApiKeyTutorial providerId={draft.ai.provider} />

            <div className="form-grid form-grid--ai">
              <Field label="API Base URL" hint="需包含 /v1 等版本前缀">
                <input
                  type="url"
                  value={draft.ai.baseUrl}
                  onChange={(e) => patchAi('baseUrl', e.target.value)}
                  placeholder="https://api.deepseek.com/v1"
                  spellCheck={false}
                />
              </Field>
              <Field label="模型名称">
                <input
                  type="text"
                  value={draft.ai.model}
                  onChange={(e) => patchAi('model', e.target.value)}
                  placeholder="deepseek-chat"
                  spellCheck={false}
                />
              </Field>
            </div>
            <Field label="API Key" hint="仅保存在本机浏览器">
              <div className="secret-input">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={draft.ai.apiKey}
                  onChange={(e) => patchAi('apiKey', e.target.value)}
                  placeholder="sk-…"
                  autoComplete="new-password"
                  spellCheck={false}
                />
                <button
                  type="button"
                  onClick={() => setShowKey((v) => !v)}
                  aria-label={showKey ? '隐藏 Key' : '显示 Key'}
                  title={showKey ? '隐藏 Key' : '显示 Key'}
                >
                  <Icon name={showKey ? 'eyeOff' : 'eye'} size={17} />
                </button>
              </div>
            </Field>

            <div className="form-grid form-grid--ai">
              <Field label="思考强度" hint="1.0.7 起默认「关闭」最省 token；需要更深分析可手动切「低」，但会额外消耗思考 token">
                <select
                  value={draft.ai.thinkingLevel || 'off'}
                  onChange={(e) => {
                    const level = e.target.value;
                    setDraft((prev) => ({ ...prev, ai: { ...prev.ai, thinkingLevel: level, thinkingLevelExplicit: true } }));
                    setTestResult(null);
                    setVisionTest(null);
                  }}
                >
                  {THINKING_LEVELS.map((level) => (
                    <option key={level.id} value={level.id}>{level.name}</option>
                  ))}
                </select>
              </Field>
              <Field label="省流说明" hint="只对 DeepSeek / OpenAI 推理模型生效，其他服务商自动忽略">
                <input type="text" readOnly value={thinkingLevel.note} />
              </Field>
            </div>
            <p className="security-note">
              <Icon name="info" size={14} /> 同一道题 / 同一份数据的 AI 结果会缓存复用，重复打开不再消耗 token；需要最新结果可在弹窗点「重新生成」。
            </p>

            <div className="ai-test-row">
              <Button size="sm" variant="secondary" icon="refresh" onClick={testConnection} loading={testing} disabled={!draft.ai.baseUrl || !draft.ai.apiKey}>
                测试连接
              </Button>
              <span className="security-note"><Icon name="shield" size={14} /> Key 只保存在本机，不会上传到拾遗服务器。</span>
              {testResult && (
                <span className={`test-result ${testResult.ok ? 'is-ok' : 'is-error'}`}>
                  <Icon name={testResult.ok ? 'checkCircle' : 'alert'} size={14} />
                  {testResult.message}
                </span>
              )}
            </div>

            <div className="ai-subhead ai-subhead--vision">
              <div>
                <h3>识图模型（OCR）</h3>
                <p>题目、答案、作文与成绩单识图；默认使用自建 GLM-OCR，也可切换回旧的 AI 视觉模型</p>
              </div>
              <div className="settings-section__status">
                <span className={`status-dot ${ocrReady ? 'is-online' : ''}`} />
                <span>{ocrReady ? (isGlmOcr ? 'GLM-OCR 已就绪' : 'AI 识图已就绪') : '未配置'}</span>
              </div>
            </div>

            <div className="form-grid form-grid--ai">
              <Field label="识图引擎" hint="1.0.5 起默认使用自建 GLM-OCR">
                <select
                  value={normalizeOcrProvider(draft.ai)}
                  onChange={(e) => patchAi('ocrProvider', e.target.value)}
                >
                  {OCR_PROVIDERS.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </Field>
              {isGlmOcr ? (
                <Field label="GLM-OCR 服务地址" hint="自建 GLM-OCR 网关（POST /glmocr/parse）">
                  <input
                    type="url"
                    value={draft.ai.glmocrUrl || ''}
                    onChange={(e) => patchAi('glmocrUrl', e.target.value)}
                    placeholder="http://221.204.237.61/glmocr/parse"
                    spellCheck={false}
                  />
                </Field>
              ) : (
                <Field label="识图服务商" hint="旧的 AI 视觉模型">
                  <select
                    value={draft.ai.visionProvider || 'same'}
                    onChange={(e) => chooseVisionProvider(e.target.value)}
                  >
                    <option value="same">沿用主模型（主模型需支持识图）</option>
                    {visionProviders.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} · {p.visionModel || p.model}
                      </option>
                    ))}
                    <option value="custom">自定义 / 本地</option>
                  </select>
                </Field>
              )}
            </div>

            {isGlmOcr ? (
              <div className="form-grid form-grid--ai">
                <Field label="GLM-OCR 服务密钥" hint={usingBuiltinGlmToken ? '内置服务密钥不可查看' : 'Bearer Token，只保存在本机'}>
                  <div className={`secret-input ${usingBuiltinGlmToken ? 'is-locked' : ''}`}>
                    <input
                      type={showGlmToken && !usingBuiltinGlmToken ? 'text' : 'password'}
                      value={draft.ai.glmocrToken || ''}
                      onChange={(e) => patchAi('glmocrToken', e.target.value)}
                      placeholder="GLM-OCR 访问密钥"
                      autoComplete="new-password"
                      spellCheck={false}
                    />
                    <button
                      type="button"
                      disabled={usingBuiltinGlmToken}
                      onClick={() => { if (!usingBuiltinGlmToken) setShowGlmToken((v) => !v); }}
                      aria-label={usingBuiltinGlmToken ? '内置服务密钥不可查看' : showGlmToken ? '隐藏 GLM-OCR 密钥' : '显示 GLM-OCR 密钥'}
                      title={usingBuiltinGlmToken ? '内置服务密钥不可查看；更换为自己的密钥后即可显示' : showGlmToken ? '隐藏 GLM-OCR 密钥' : '显示 GLM-OCR 密钥'}
                    >
                      <Icon name={usingBuiltinGlmToken ? 'shield' : showGlmToken ? 'eyeOff' : 'eye'} size={17} />
                    </button>
                  </div>
                </Field>
                <Field label="识别方式" hint="服务端已完成版面分析 + 文字识别">
                  <input type="text" value="glm-ocr · 自建服务器（GPU 加速）" readOnly />
                </Field>
              </div>
            ) : (
              <>
                <div className="form-grid form-grid--ai">
                  <Field label="识图模型" hint="选择服务商后自动填入">
                    <input
                      type="text"
                      value={draft.ai.visionModel || ''}
                      onChange={(e) => patchAi('visionModel', e.target.value)}
                      placeholder="如 glm-4v-flash / qwen-vl-plus"
                      spellCheck={false}
                    />
                  </Field>
                  <Field label="识图 Base URL" hint="留空则沿用主模型地址">
                    <input
                      type="url"
                      value={draft.ai.visionBaseUrl || ''}
                      onChange={(e) => patchAi('visionBaseUrl', e.target.value)}
                      placeholder="https://open.bigmodel.cn/api/paas/v4"
                      spellCheck={false}
                    />
                  </Field>
                </div>
                <Field label="识图 API Key" hint="与主模型不同服务商时必须单独填写">
                  <div className="secret-input">
                    <input
                      type={showVisionKey ? 'text' : 'password'}
                      value={draft.ai.visionApiKey || ''}
                      onChange={(e) => patchAi('visionApiKey', e.target.value)}
                      placeholder="智谱 Key"
                      autoComplete="new-password"
                      spellCheck={false}
                    />
                    <button
                      type="button"
                      onClick={() => setShowVisionKey((v) => !v)}
                      aria-label={showVisionKey ? '隐藏识图 Key' : '显示识图 Key'}
                      title={showVisionKey ? '隐藏识图 Key' : '显示识图 Key'}
                    >
                      <Icon name={showVisionKey ? 'eyeOff' : 'eye'} size={17} />
                    </button>
                  </div>
                </Field>
              </>
            )}

            <div className="ai-test-row">
              <Button
                size="sm"
                variant="secondary"
                icon="refresh"
                onClick={testVision}
                loading={testingVision}
                disabled={isGlmOcr ? !glmOcrFilled : !visionConfig.baseUrl || !visionConfig.apiKey || !visionConfig.model}
              >
                测试识图
              </Button>
              <span className="security-note">
                <Icon name="shield" size={14} /> {isGlmOcr
                  ? 'GLM-OCR 图片只发往你自己的自建服务器，不经过第三方模型。'
                  : '识图 Key 也只保存在本机；主模型用 DeepSeek 时，这里单独填视觉模型 Key。'}
              </span>
              {visionTest && (
                <span className={`test-result ${visionTest.ok ? 'is-ok' : 'is-error'}`}>
                  <Icon name={visionTest.ok ? 'checkCircle' : 'alert'} size={14} />
                  {visionTest.message}
                </span>
              )}
            </div>

            <div className="feature-toggles">
              <div className="feature-toggles__head">
                <h3>能力开关</h3>
                <span>接口已接通，开启后即可使用</span>
              </div>
              <div className="feature-toggle-grid">
                {AI_CAPABILITIES.slice(0, 4).map((cap) => (
                  <Switch
                    key={cap.id}
                    checked={Boolean(draft.ai.features?.[cap.id])}
                    onChange={(v) => patch('ai', 'features', { ...draft.ai.features, [cap.id]: v })}
                    label={cap.name}
                    description={cap.description}
                  />
                ))}
              </div>
            </div>
          </section>

          <section className="panel settings-section">
            <header className="settings-section__head">
              <div className="settings-section__title">
                <span className="settings-icon"><Icon name="user" size={19} /></span>
                <div>
                  <h2>备考信息</h2>
                  <p>用于首页倒计时和 AI 计划上下文。</p>
                </div>
              </div>
            </header>
            <div className="form-grid">
              <Field label="称呼">
                <input value={draft.profile.name} onChange={(e) => patch('profile', 'name', e.target.value)} placeholder="同学" />
              </Field>
              <Field label="高考日期" hint="用于 D-Day 倒计时">
                <input type="date" value={draft.profile.examDate} onChange={(e) => patch('profile', 'examDate', e.target.value)} />
              </Field>
              <Field label="目标分数" hint="选填">
                <input
                  type="number"
                  min="0"
                  max="750"
                  value={draft.profile.targetScore}
                  onChange={(e) => patch('profile', 'targetScore', e.target.value)}
                  placeholder="如：620"
                />
              </Field>
            </div>
            <div className="settings-electives">
              <div className="settings-electives__head">
                <strong>选科组合（六选三）</strong>
                <em className={draftElectives.length === 3 ? '' : 'is-warn'}>已选 {draftElectives.length}/3</em>
              </div>
              <div className="settings-electives__core">
                <span>必考科目</span>
                {CORE_SUBJECTS.map((s) => (
                  <span
                    key={s.id}
                    className="onboarding-core-chip"
                    style={{ '--subject': s.color, '--subject-soft': s.soft }}
                  >
                    <b>{s.short}</b>{s.name}
                  </span>
                ))}
              </div>
              <div className="onboarding-elective-grid">
                {ELECTIVE_SUBJECTS.map((s) => {
                  const active = draftElectives.includes(s.id);
                  const locked = !active && draftElectives.length >= 3;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      className={`onboarding-elective ${active ? 'is-active' : ''} ${locked ? 'is-locked' : ''}`}
                      style={{ '--subject': s.color, '--subject-soft': s.soft }}
                      aria-pressed={active}
                      onClick={() => toggleElective(s.id)}
                    >
                      <span className="onboarding-elective__char">{s.short}</span>
                      <span className="onboarding-elective__name">{s.name}</span>
                      <span className="onboarding-elective__mark">
                        {active ? <Icon name="check" size={13} strokeWidth={2.5} /> : null}
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className={`settings-electives__hint ${draftElectives.length === 3 ? '' : 'is-warn'}`}>
                {draftElectives.length === 3
                  ? '语数英 + 所选三门会计入录入、筛选、成绩档案和薄弱分析，修改后记得保存设置。'
                  : '请选满 3 门选考科目，否则无法保存。'}
              </p>
            </div>
          </section>

          <section className="panel settings-section">
            <header className="settings-section__head">
              <div className="settings-section__title">
                <span className="settings-icon"><Icon name="database" size={19} /></span>
                <div>
                  <h2>本地数据与备份</h2>
                  <p>当前 {questions.length} 道错题 · 数据约 {storageSizeText}。</p>
                </div>
              </div>
              <Badge tone="success" icon="checkCircle">自动保存</Badge>
            </header>
            <div className="data-actions">
              <button type="button" className="data-action" onClick={onExport}>
                <span><Icon name="download" size={18} /></span>
                <div><strong>导出完整备份</strong><em>错题、成绩档案、考试安排、作文、复盘记录；不含 Key</em></div>
                <Icon name="arrowRight" size={16} />
              </button>
              <button type="button" className="data-action" onClick={() => fileRef.current?.click()}>
                <span><Icon name="upload" size={18} /></span>
                <div><strong>导入备份</strong><em>合并覆盖当前数据，导入前建议先导出</em></div>
                <Icon name="arrowRight" size={16} />
              </button>
              <button type="button" className="data-action data-action--danger" onClick={() => setConfirm('clear')}>
                <span><Icon name="trash" size={18} /></span>
                <div><strong>清空错题本</strong><em>不可恢复，请先导出备份</em></div>
                <Icon name="arrowRight" size={16} />
              </button>
              <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => handleImportFile(e.target.files?.[0])} />
            </div>
            <div className="storage-meter">
              <div className="storage-meter__head"><span>本地数据（IndexedDB）</span><span>{storageSizeText}</span></div>
              <div className="storage-meter__bar"><span style={{ width: `${Math.max(2, storagePercent)}%` }} /></div>
              <p>不再受 localStorage 5MB 限制{storageQuotaText}。图片仍会压缩后存入本机，重要数据建议定期导出备份。</p>
            </div>
            <div className="settings-privacy">
              <Switch
                checked={telemetryOn}
                onChange={toggleTelemetry}
                label="匿名使用统计"
                description="仅上报随机安装标识、客户端版本与平台，用于统计 OCR 调用与活跃设备；不含账号、题目、图片或成绩，可随时关闭"
              />
            </div>
          </section>

          <section className="panel settings-section" id="sync">
            <header className="settings-section__head">
              <div className="settings-section__title">
                <span className="settings-icon"><Icon name="cloud" size={19} /></span>
                <div>
                  <h2>跨端同步</h2>
                  <p>同一 Wi-Fi 下，让 Mac、Android 和网页共用一份错题本。</p>
                </div>
              </div>
              <Badge tone={draft.sync.enabled && draft.sync.endpoint && draft.sync.token ? 'success' : 'plain'}>
                {draft.sync.enabled && draft.sync.endpoint && draft.sync.token ? '已配置' : '未启用'}
              </Badge>
            </header>
            <div className="sync-box">
              <div className="sync-switch">
                <Switch
                  checked={Boolean(draft.sync.enabled)}
                  onChange={(v) => patch('sync', 'enabled', v)}
                  label="启用跨端同步"
                  description="只同步错题、成绩档案、考试安排、作文和组卷篮，不同步 AI Key 与同步密钥"
                />
              </div>
              <div className="sync-box__row">
                <Field label="同步服务地址" hint="Mac 上启动同步服务后，填窗口打印的局域网地址">
                  <input
                    type="url"
                    value={draft.sync.endpoint || ''}
                    onChange={(e) => patch('sync', 'endpoint', e.target.value)}
                    placeholder="http://192.168.1.10:47830"
                    spellCheck={false}
                  />
                </Field>
                <Field label="同步密钥" hint="在同步服务窗口里复制">
                  <div className="secret-input">
                    <input
                      type={showSyncToken ? 'text' : 'password'}
                      value={draft.sync.token || ''}
                      onChange={(e) => patch('sync', 'token', e.target.value)}
                      placeholder="例如 9f2c..."
                      autoComplete="new-password"
                      spellCheck={false}
                    />
                    <button
                      type="button"
                      onClick={() => setShowSyncToken((v) => !v)}
                      aria-label={showSyncToken ? '隐藏同步密钥' : '显示同步密钥'}
                    >
                      <Icon name={showSyncToken ? 'eyeOff' : 'eye'} size={17} />
                    </button>
                  </div>
                </Field>
              </div>
              <div className="sync-actions">
                <Button
                  size="sm"
                  variant="secondary"
                  icon="refresh"
                  onClick={() => runSync('merge')}
                  loading={syncing === 'merge'}
                  disabled={!draft.sync.endpoint || !draft.sync.token}
                >
                  立即同步（合并）
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => runSync('push')}
                  loading={syncing === 'push'}
                  disabled={!draft.sync.endpoint || !draft.sync.token}
                >
                  上传本机覆盖远端
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => runSync('pull')}
                  loading={syncing === 'pull'}
                  disabled={!draft.sync.endpoint || !draft.sync.token}
                >
                  下载远端覆盖本机
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  icon="cloud"
                  onClick={testSync}
                  loading={testingSync}
                  disabled={!draft.sync.endpoint || !draft.sync.token}
                >
                  测试连接
                </Button>
              </div>
              <div className="sync-switch sync-switch--auto">
                <Switch
                  checked={Boolean(draft.sync.autoOnOpen)}
                  onChange={(v) => patch('sync', 'autoOnOpen', v)}
                  label="打开 App 时自动合并"
                  description="需要先保存设置；同步服务不在线时会提示失败"
                />
              </div>
              {syncMessage && (
                <div className={`sync-message ${syncOk ? 'is-ok' : 'is-error'}`}>
                  <Icon name={syncOk ? 'checkCircle' : 'alert'} size={14} />
                  {syncMessage}
                </div>
              )}
              {draft.sync.lastSyncAt && !Number.isNaN(new Date(draft.sync.lastSyncAt).getTime()) && (
                <p className="sync-last">上次同步：{formatDate(new Date(draft.sync.lastSyncAt), 'MM.DD HH:mm')}</p>
              )}
              <div className="sync-box__note">
                <Icon name="info" size={15} />
                <p>
                  在 Mac 上双击 <code>sync-server/启动同步服务.command</code>，把窗口里的地址和密钥分别填到各端。
                  手机和电脑要在同一 Wi-Fi；跨网络可用 Tailscale。合并会保留新增和修改，但不会传播删除；删除后用「上传本机覆盖远端」。
                </p>
              </div>
            </div>
          </section>

          <section className="panel settings-section" id="updates">
            <header className="settings-section__head">
              <div className="settings-section__title">
                <span className="settings-icon"><Icon name="cloud" size={19} /></span>
                <div>
                  <h2>版本与更新</h2>
                  <p>启动时向自建服务器查询更新，可在应用内一键下载并安装</p>
                </div>
              </div>
              <div className="settings-section__status">
                <span className="status-dot is-online" />
                <span>当前 v{appVersion}</span>
              </div>
            </header>
            <div className="update-channel">
              <div className="update-channel__row">
                <div className="update-channel__text">
                  <strong>更新渠道</strong>
                  <p>LTS 只收正式稳定版（1.13 长期保留）；Beta 可尝鲜测试版，随时可切回 LTS。</p>
                </div>
                <Segmented
                  value={updateChannel}
                  onChange={changeChannel}
                  options={[
                    { id: 'lts', label: `稳定版 LTS（${ltsVersion}）` },
                    { id: 'beta', label: betaVersion ? `Beta 测试版（${betaVersion}）` : 'Beta 测试版' },
                  ]}
                />
              </div>
              {updateChannel === 'lts' && usingBetaBuild && (
                <div className="update-channel__note">
                  <Icon name="info" size={15} />
                  <div>
                    <p>
                      当前正在使用测试版 v{appVersion}，LTS 稳定版为 v{ltsVersion}；LTS 渠道不会再推送测试更新。
                      如需回到 LTS，可下载 {ltsVersion} 安装包覆盖安装。降级前请先导出备份：1.13 不认识 1.14 新增的「讲题台」等数据。
                    </p>
                    <div className="update-channel__links">
                      {ltsLinks.map((link) => (
                        <a key={link.url} className="btn btn--ghost btn--sm" href={link.url} target="_blank" rel="noreferrer">
                          <Icon name="download" size={14} /> {link.label}
                        </a>
                      ))}
                    </div>
                  </div>
                </div>
              )}
              {updateChannel === 'beta' && !usingBetaBuild && (
                <div className="update-channel__note">
                  <Icon name="sparkles" size={15} />
                  <div>
                    <p>
                      当前是正式版 v{appVersion}；切到 Beta 渠道后可尝鲜测试版{betaVersion ? ` v${betaVersion}` : ''}，测试版可能不稳定，但错题与设置仍保存在本机。切换到 Beta 并检查更新后，顶部会出现更新横幅。
                    </p>
                  </div>
                </div>
              )}
            </div>
            <div className="ai-toggle-row">
              <Switch
                checked={draft.updates?.autoCheck !== false}
                onChange={(v) => patch('updates', 'autoCheck', v)}
                label="启动时自动检查更新与公告"
                description="发现新版本时顶部横幅可直接一键更新；桌面版同时发系统通知"
              />
            </div>
            <div className="ai-test-row">
              <Button
                size="sm"
                variant="secondary"
                icon="refresh"
                onClick={() => onCheckUpdate?.()}
                loading={Boolean(updateState?.checking)}
                disabled={!onCheckUpdate}
              >
                检查更新
              </Button>
              <a className="btn btn--ghost btn--sm" href={RELEASES_PAGE} target="_blank" rel="noreferrer">
                <Icon name="external" size={14} /> 安装包列表
              </a>
              {updateState?.info && (
                <span className="test-result is-ok">
                  <Icon name={updateState.info.hasUpdate ? 'sparkles' : 'checkCircle'} size={14} />
                  {updateState.info.hasUpdate
                    ? `发现新版本 v${updateState.info.feed.latest}，点顶部「立即更新」即可升级`
                    : updateState.info.isDowngrade
                      ? `当前 v${appVersion} 高于 LTS 稳定版 v${updateState.info.feed.latest}，LTS 渠道不推送测试更新`
                      : `已是最新版本 v${appVersion}`}
                </span>
              )}
              {updateState?.error && (
                <span className="test-result is-error">
                  <Icon name="alert" size={14} /> {updateState.error}
                </span>
              )}
            </div>
            {updateState?.info?.feed?.notes?.length > 0 && (
              <div className="update-notes-preview">
                <strong>{updateState.info.feed.title} 更新内容</strong>
                <ul>
                  {updateState.info.feed.notes.map((note, index) => (
                    <li key={index}>{note}</li>
                  ))}
                </ul>
              </div>
            )}
            <p className="security-note">
              <Icon name="info" size={14} /> 更新源：自建服务器 updates.json；LTS 稳定版长期保留在 /releases/latest/（1.13），Beta 测试版在 /releases/beta/。检查更新不会上传本机数据。
            </p>
          </section>

          <section className="panel settings-section">
            <header className="settings-section__head">
              <div className="settings-section__title">
                <span className="settings-icon"><Icon name="scan" size={19} /></span>
                <div>
                  <h2>OCR 与打印</h2>
                  <p>离线优先，本地资源随应用一起交付。</p>
                </div>
              </div>
            </header>
            <div className="capability-list">
              <div>
                <span className="capability-list__icon"><Icon name="sparkles" size={16} /></span>
                <div><strong>识图（GLM-OCR，推荐）</strong><p>1.0.5 起默认使用自建 GLM-OCR（版面分析 + 文字识别），比离线 OCR 准；成绩单截图还能直接解析成表格。也可在设置里切换为智谱 GLM-4V-Flash 等 AI 视觉模型。</p></div>
                <Badge tone={visionReady ? 'success' : 'plain'}>
                  {visionReady ? (isGlmOcr ? 'GLM-OCR' : 'AI 视觉') : '待配置'}
                </Badge>
              </div>
              <div>
                <span className="capability-list__icon"><Icon name="scan" size={16} /></span>
                <div><strong>离线 OCR 已内置</strong><p>中文科目用简体中文模型，英语科目自动切换英文模型；首次识别加载语言包，之后可离线使用，识别结果可手动编辑。</p></div>
                <Badge tone="success">可用</Badge>
              </div>
              <div>
                <span className="capability-list__icon"><Icon name="printer" size={16} /></span>
                <div><strong>A4 打印 / PDF</strong><p>支持只出题、题目 + 解析、只错因复盘三种版式；打印样式会隐藏全部界面。</p></div>
                <Badge tone="success">可用</Badge>
              </div>
              <div>
                <span className="capability-list__icon"><Icon name="cpu" size={16} /></span>
                <div><strong>OCR 公式校对</strong><p>离线 OCR 对公式仍可能不稳定；优先用 GLM-OCR 识图，并在题干输入框中人工校对关键符号。</p></div>
                <Badge tone="warning">需人工核对</Badge>
              </div>
            </div>
          </section>

          <section className="panel settings-section">
            <header className="settings-section__head">
              <div className="settings-section__title">
                <span className="settings-icon"><Icon name="sparkles" size={19} /></span>
                <div>
                  <h2>扩展能力</h2>
                  <p>作文自动优化已接通；其余能力接口已预留。</p>
                </div>
              </div>
            </header>
            <div className="future-grid">
              {AI_CAPABILITIES.slice(4).map((cap) => (
                <div className="future-card" key={cap.id}>
                  <div className="future-card__top">
                    <strong>{cap.name}</strong>
                    <Badge tone={cap.ready ? 'success' : 'plain'}>{cap.ready ? '已接通' : '规划中'}</Badge>
                  </div>
                  <p>{cap.description}</p>
                  <span>{cap.ready ? '可在作文本直接使用' : '接口预留 · 数据就绪'}</span>
                </div>
              ))}
              <div className="future-card">
                <div className="future-card__top">
                  <strong>同类题推荐</strong>
                  <Badge tone="plain">规划中</Badge>
                </div>
                <p>按知识点与错因从题库扩展推荐，支持外部题库接入。</p>
                <span>接口预留 · 数据就绪</span>
              </div>
            </div>
          </section>
        </form>

        <aside className="settings-aside">
          <section className="settings-profile-card">
            <div className="settings-profile-card__avatar">{(draft.profile.name || '同').slice(0, 1)}</div>
            <h3>{draft.profile.name || '同学'}</h3>
            <p>2027 届高三 · 全科错题本</p>
            <div className="settings-profile-card__meta">
              <div><span>错题</span><strong>{questions.length}</strong></div>
              <div><span>已掌握</span><strong>{questions.filter((q) => q.mastery === 'mastered').length}</strong></div>
              <div><span>组卷篮</span><strong>{paperCount || 0}</strong></div>
            </div>
            <div className="settings-profile-card__ai">
              <span className={`status-dot ${ready ? 'is-online' : ''}`} />
              {ready ? `AI 已启用 · ${draft.ai.provider}` : 'AI 未启用'}
            </div>
            {dirty && <div className="unsaved-note"><Icon name="alert" size={14} /> 有未保存的修改</div>}
            <Button size="sm" variant="secondary" onClick={save} disabled={!dirty} icon="save">保存设置</Button>
          </section>

          <section className="panel settings-quick">
            <h3>数据原则</h3>
            <ul>
              <li><Icon name="shield" size={14} /> 默认只存本机，无账号体系</li>
              <li><Icon name="scan" size={14} /> 离线 OCR 本地运行；识图默认走 GLM-OCR</li>
              <li><Icon name="key" size={14} /> API Key 不写死、不上传</li>
              <li><Icon name="download" size={14} /> 随时可导出完整 JSON 备份</li>
              <li><Icon name="chart" size={14} /> 匿名统计只记次数，可在「本地数据与备份」关闭</li>
            </ul>
          </section>

          <section className="panel settings-about">
            <div className="settings-about__mark">拾遗</div>
            <div>
              <strong>拾遗 · 高三全科错题本</strong>
              <p>v{appVersion} · 多端版</p>
              <span>最后保存 {formatDate(new Date(), 'YYYY.MM.DD HH:mm')}</span>
            </div>
          </section>
        </aside>
      </div>

      <Modal
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        title="清空全部数据？"
        subtitle="此操作不可撤销，建议先导出备份。"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirm(null)}>取消</Button>
            <Button
              variant="danger"
              icon="trash"
              onClick={async () => {
                await onClearData();
                setConfirm(null);
              }}
            >
              确认清空
            </Button>
          </>
        }
      >
        <div className="confirm-dialog">
          <Icon name="alert" size={28} />
          <p>全部错题、复盘记录、成绩档案、考试安排、作文与组卷篮都会被删除，设置会保留。</p>
        </div>
      </Modal>
    </div>
  );
}
