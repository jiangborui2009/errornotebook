import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon.jsx';
import { Button, Field } from './ui.jsx';
import { AI_PROVIDERS, testAIConnection } from '../lib/ai.js';
import ApiKeyTutorial, { ApiChannelNotice } from './ApiKeyTutorial.jsx';
import {
  CORE_SUBJECTS,
  DEFAULT_ELECTIVES,
  ELECTIVE_SUBJECTS,
  normalizeElectives,
} from '../data/taxonomy.js';

const WIZARD_PROVIDER_IDS = ['deepseek', 'zhipu', 'qwen', 'moonshot', 'openai'];

const WIZARD_PROVIDERS = WIZARD_PROVIDER_IDS
  .map((id) => AI_PROVIDERS.find((p) => p.id === id))
  .filter(Boolean);

function maskKey(value) {
  const text = String(value || '');
  if (!text) return '';
  return text.length <= 12 ? text : `${text.slice(0, 6)}…${text.slice(-4)}`;
}

export default function Onboarding({ open, settings, onSubmit }) {
  const [step, setStep] = useState(0);
  const [electives, setElectives] = useState(() => normalizeElectives(settings?.profile?.electives));
  const [electiveHint, setElectiveHint] = useState('');
  const [providerId, setProviderId] = useState(() => (
    WIZARD_PROVIDER_IDS.includes(settings?.ai?.provider) ? settings.ai.provider : 'deepseek'
  ));
  const [apiKey, setApiKey] = useState(settings?.ai?.apiKey || '');
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [vision, setVision] = useState(() => ({
    visionProvider: settings?.ai?.visionProvider || '',
    visionBaseUrl: settings?.ai?.visionBaseUrl || '',
    visionModel: settings?.ai?.visionModel || '',
    visionApiKey: settings?.ai?.visionApiKey || '',
  }));

  useEffect(() => {
    if (!open) return undefined;
    setStep(0);
    setElectives(normalizeElectives(settings?.profile?.electives));
    setElectiveHint('');
    setProviderId(WIZARD_PROVIDER_IDS.includes(settings?.ai?.provider) ? settings.ai.provider : 'deepseek');
    setApiKey(settings?.ai?.apiKey || '');
    setShowKey(false);
    setTesting(false);
    setTestResult(null);
    setSubmitting(false);
    setVision({
      visionProvider: settings?.ai?.visionProvider || '',
      visionBaseUrl: settings?.ai?.visionBaseUrl || '',
      visionModel: settings?.ai?.visionModel || '',
      visionApiKey: settings?.ai?.visionApiKey || '',
    });
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const provider = WIZARD_PROVIDERS.find((p) => p.id === providerId) || WIZARD_PROVIDERS[0];
  const selectedCount = electives.length;
  const canNext = selectedCount === 3;
  const visionConfigured = Boolean(vision.visionApiKey?.trim() && vision.visionModel?.trim());

  function toggleElective(id) {
    if (electives.includes(id)) {
      setElectives(electives.filter((x) => x !== id));
      setElectiveHint('');
      return;
    }
    if (electives.length >= 3) {
      setElectiveHint('六选三已选满，先取消一门再换');
      return;
    }
    setElectives([...electives, id]);
    setElectiveHint('');
  }

  function chooseProvider(id) {
    if (id === providerId) return;
    setProviderId(id);
    setApiKey('');
    setVision({ visionProvider: '', visionBaseUrl: '', visionModel: '', visionApiKey: '' });
    setTestResult(null);
    setShowKey(false);
  }

  async function testConnection() {
    if (!apiKey.trim() || !provider) return;
    setTesting(true);
    setTestResult(null);
    try {
      const res = await testAIConnection({
        ...(settings?.ai || {}),
        provider: provider.id,
        baseUrl: provider.baseUrl,
        model: provider.model,
        apiKey: apiKey.trim(),
        enabled: true,
      });
      setTestResult({ ok: true, message: `连接正常，模型响应：${String(res?.content || '').slice(0, 24)}` });
    } catch (error) {
      setTestResult({ ok: false, message: error?.message || '连接失败，请检查 Key 和网络' });
    } finally {
      setTesting(false);
    }
  }

  function finish({ skipAI = false } = {}) {
    if (submitting) return;
    const key = apiKey.trim();
    const visionPatch = vision.visionApiKey?.trim() && vision.visionModel?.trim()
      ? {
          visionProvider: vision.visionProvider || '',
          visionBaseUrl: vision.visionBaseUrl || '',
          visionModel: vision.visionModel.trim(),
          visionApiKey: vision.visionApiKey.trim(),
        }
      : {};
    const aiPatch = !skipAI && key && provider
      ? {
          provider: provider.id,
          baseUrl: provider.baseUrl,
          model: provider.model,
          apiKey: key,
          enabled: true,
          ...visionPatch,
        }
      : null;
    setSubmitting(true);
    onSubmit({
      electives: normalizeElectives(electives),
      ai: aiPatch,
    });
  }

  return createPortal(
    <div className="onboarding-overlay">
      <div
        className="onboarding-modal"
        role="dialog"
        aria-modal="true"
        aria-label="首次使用引导"
      >
        <header className="onboarding-head">
          <div className="onboarding-brand">
            <span className="onboarding-brand__seal">拾</span>
            <div>
              <strong>欢迎使用拾遗 · 高三错题本</strong>
              <em>首次使用只需两步：选科组合 + AI Key（可跳过）</em>
            </div>
          </div>
          <ol className="onboarding-steps" aria-label="引导进度">
            <li className={step === 0 ? 'is-current' : step > 0 ? 'is-done' : ''}>
              <span>{step > 0 ? <Icon name="check" size={12} /> : '1'}</span> 选科组合
            </li>
            <i />
            <li className={step === 1 ? 'is-current' : ''}>
              <span>2</span> 配置 API Key
            </li>
          </ol>
        </header>

        {step === 0 && (
          <div className="onboarding-body">
            <div className="onboarding-maker" aria-label="made by JBR · Just Better Review">
              <span className="onboarding-maker__label">made by</span>
              <span className="jbr-expand" aria-hidden="true">
                <span className="jbr-unit jbr-unit--1"><b>J</b><i>ust-</i></span>
                <span className="jbr-unit jbr-unit--2"><b>B</b><i>etter-</i></span>
                <span className="jbr-unit jbr-unit--3"><b>R</b><i>eview</i></span>
              </span>
            </div>
            <div className="onboarding-intro">
              <h2>先确定你的选科组合</h2>
              <p>语数英为必考科目；再从物理、化学、生物、历史、地理、政治中选 3 门。之后可在「设置 → 备考信息」里修改。</p>
            </div>

            <div className="onboarding-core">
              <span className="onboarding-label">必考科目</span>
              <div className="onboarding-core__list">
                {CORE_SUBJECTS.map((s) => (
                  <span
                    key={s.id}
                    className="onboarding-core-chip"
                    style={{ '--subject': s.color, '--subject-soft': s.soft }}
                  >
                    <b>{s.short}</b>{s.name}
                    <Icon name="check" size={12} />
                  </span>
                ))}
              </div>
            </div>

            <div className="onboarding-electives">
              <div className="onboarding-electives__head">
                <span className="onboarding-label">选考科目（六选三）</span>
                <em className={selectedCount === 3 ? 'is-complete' : ''}>已选 {selectedCount}/3</em>
              </div>
              <div className="onboarding-elective-grid">
                {ELECTIVE_SUBJECTS.map((s) => {
                  const active = electives.includes(s.id);
                  const locked = !active && selectedCount >= 3;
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
              <div className="onboarding-elective-foot">
                <span className="onboarding-hint">{electiveHint || (selectedCount === 3 ? '选科组合已就绪' : '点击科目卡片选择，选满 3 门后进入下一步')}</span>
                <button
                  type="button"
                  className="onboarding-default"
                  onClick={() => { setElectives([...DEFAULT_ELECTIVES]); setElectiveHint(''); }}
                >
                  暂用默认：物化生
                </button>
              </div>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="onboarding-body onboarding-body--ai">
            <div className="onboarding-intro">
              <h2>配置自己的 API Key <span className="onboarding-optional">可选</span></h2>
              <p>AI 用于薄弱分析、错题精讲、7 天计划和 AI 识图。内置公共 API 体验通道已暂时关闭，自 1.13 起需要填入自己的 API Key 才能启用 AI；不配置也能正常使用错题本、组卷打印、复盘、成绩档案等核心功能。</p>
            </div>

            <ApiChannelNotice compact />

            <div className="onboarding-ai-grid">
              <div className="onboarding-ai-main">
                <span className="onboarding-label">选择服务商</span>
                <div className="onboarding-provider-grid">
                  {WIZARD_PROVIDERS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className={`onboarding-provider ${providerId === p.id ? 'is-active' : ''}`}
                      onClick={() => chooseProvider(p.id)}
                    >
                      <span className="onboarding-provider__mark">{p.name.slice(0, 1)}</span>
                      <span className="onboarding-provider__name">{p.name}</span>
                      {providerId === p.id && <span className="onboarding-provider__radio"><Icon name="check" size={11} strokeWidth={2.5} /></span>}
                    </button>
                  ))}
                </div>

                <ApiKeyTutorial providerId={providerId} compact />
              </div>

              <div className="onboarding-ai-side">
                <div className="onboarding-key-card">
                  <div className="onboarding-key-card__head">
                    <strong><Icon name="key" size={15} /> 填入 API Key</strong>
                    <span>{provider?.model}</span>
                  </div>
                  <Field label="API Key" hint="只保存在本机">
                    <div className="secret-input">
                      <input
                        type={showKey ? 'text' : 'password'}
                        value={apiKey}
                        onChange={(e) => {
                          setApiKey(e.target.value);
                          setTestResult(null);
                        }}
                        placeholder="粘贴你的 API Key，如 sk-…"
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
                  <div className={`onboarding-vision-line ${visionConfigured ? 'is-ready' : ''}`}>
                    <span className="onboarding-vision-line__icon"><Icon name="scan" size={15} /></span>
                    <div>
                      <strong>识图模型（默认 GLM-OCR）</strong>
                      {visionConfigured ? (
                        <p>
                          智谱 GLM · {vision.visionModel}
                          <em>已填入 Key</em>
                          <code>{maskKey(vision.visionApiKey)}</code>
                        </p>
                      ) : (
                        <p>填入主模型 Key 并启用 AI 后，识图默认使用自建 GLM-OCR，无需另外申请识图 Key；也可以在设置里切换为智谱 GLM-4V-Flash 等 AI 视觉模型。</p>
                      )}
                    </div>
                  </div>
                  <div className="onboarding-test-row">
                    <Button
                      size="sm"
                      variant="secondary"
                      icon="refresh"
                      loading={testing}
                      disabled={!apiKey.trim()}
                      onClick={testConnection}
                    >
                      测试连接
                    </Button>
                    {testResult && (
                      <span className={`test-result ${testResult.ok ? 'is-ok' : 'is-error'}`}>
                        <Icon name={testResult.ok ? 'checkCircle' : 'alert'} size={14} />
                        {testResult.message}
                      </span>
                    )}
                  </div>
                  <p className="onboarding-secure">
                    <Icon name="shield" size={14} /> Key 仅保存在本机 IndexedDB，不会上传到任何服务器，也不会写进导出备份。
                  </p>
                </div>

                <div className="onboarding-vision-tip">
                  <Icon name="sparkles" size={15} />
                  <p>题目、答案、作文与成绩单默认走自建 GLM-OCR 识图，不需要再申请识图 Key；如想改用 AI 视觉模型，可到「设置 → AI 大模型接入 → 识图模型」切换为智谱 GLM-4V-Flash 等，并填入对应服务商的 Key。</p>
                </div>
              </div>
            </div>
          </div>
        )}

        <footer className="onboarding-foot">
          {step === 0 ? (
            <>
              <span className="onboarding-foot__note">
                <Icon name="info" size={14} /> 选科只影响后续录入、筛选、成绩和分析里显示的科目。
              </span>
              <div className="onboarding-foot__actions">
                <Button
                  iconRight="arrowRight"
                  disabled={!canNext}
                  onClick={() => setStep(1)}
                >
                  下一步：配置 API Key
                </Button>
              </div>
            </>
          ) : (
            <>
              <Button variant="ghost" icon="arrowLeft" onClick={() => setStep(0)} disabled={submitting}>
                上一步
              </Button>
              <div className="onboarding-foot__actions">
                <Button variant="ghost" onClick={() => finish({ skipAI: true })} disabled={submitting}>
                  先跳过，稍后在设置里配置
                </Button>
                <Button icon="check" onClick={() => finish()} disabled={!apiKey.trim() || testing || submitting}>
                  完成并启用 AI
                </Button>
              </div>
            </>
          )}
        </footer>
      </div>
    </div>,
    document.body,
  );
}
