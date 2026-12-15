import React, { useEffect, useState } from 'react';
import Icon from './Icon.jsx';
import { Badge, Button, Modal } from './ui.jsx';
import Markdown from './Markdown.jsx';
import { analyzeWeakness, explainQuestion, generateReviewPlan, generateSimilarQuestions, isAIReady } from '../lib/ai.js';
import { knowledgeName, subjectInfo } from '../lib/format.js';

const ACTION_META = {
  explain: { title: 'AI 错题精讲', subtitle: '考点定位 · 错因诊断 · 正确解法 · 同类迁移' },
  similar: { title: 'AI 同类题变式', subtitle: '换情境，不复刻原题，检验真实迁移' },
  analysis: { title: 'AI 薄弱点分析', subtitle: '基于你的错题数据，不凭空建议' },
  plan: { title: 'AI 7 天复盘计划', subtitle: '按星级、逾期情况和分值优先级排期' },
};

export default function AIModal({ open, action, ai, questions, settings, exams = [], examPlan = [], onClose, onNeedConfig, onSaveResult }) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState('');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const ready = isAIReady(ai);
  const type = action?.type || 'explain';
  const featureKey = type === 'explain' ? 'explain' : type === 'similar' ? 'similar' : type === 'analysis' ? 'analysis' : 'plan';
  const featureEnabled = ai?.features?.[featureKey] !== false;
  const meta = ACTION_META[type] || ACTION_META.explain;
  const actionKey = `${type}-${action?.question?.id || action?.focusSubject || 'all'}-${open ? 'open' : 'closed'}`;

  useEffect(() => {
    if (!open || !action) return;
    setResult('');
    setError('');
    setSaved(false);
    if (!ready || !featureEnabled) return;
    let cancelled = false;
    setLoading(true);
    const run = async () => {
      try {
        let res;
        if (type === 'explain') res = await explainQuestion(ai, action.question);
        else if (type === 'similar') res = await generateSimilarQuestions(ai, action.question);
        else if (type === 'analysis') res = await analyzeWeakness(ai, questions, settings, action.focusSubject || 'all', exams, examPlan);
        else res = await generateReviewPlan(ai, questions, settings, exams, examPlan);
        if (!cancelled) setResult(res.content);
      } catch (err) {
        if (!cancelled) setError(err.message || 'AI 请求失败');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    run();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, actionKey, ready, featureEnabled]);

  function retry() {
    setResult('');
    setError('');
    if (!ready || !featureEnabled) return;
    setLoading(true);
    const run = async () => {
      try {
        let res;
        if (type === 'explain') res = await explainQuestion(ai, action.question);
        else if (type === 'similar') res = await generateSimilarQuestions(ai, action.question);
        else if (type === 'analysis') res = await analyzeWeakness(ai, questions, settings, action.focusSubject || 'all', exams, examPlan);
        else res = await generateReviewPlan(ai, questions, settings, exams, examPlan);
        setResult(res.content);
      } catch (err) {
        setError(err.message || 'AI 请求失败');
      } finally {
        setLoading(false);
      }
    };
    run();
  }

  async function copyResult() {
    try {
      await navigator.clipboard.writeText(result);
    } catch {
      // ignore
    }
  }

  const scope = action?.question
    ? `${subjectInfo(action.question.subject).name} · ${knowledgeName(action.question.subject, action.question.knowledge)}`
    : type === 'analysis'
      ? action?.focusSubject && action.focusSubject !== 'all'
        ? `${subjectInfo(action.focusSubject).name}单科`
        : '全科（语数英 + 所选三门）'
      : '全部错题';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={meta.title}
      subtitle={meta.subtitle}
      size="lg"
      className="ai-modal"
      footer={
        ready && result ? (
          <>
            <span className="entry-footer-note"><Icon name="shield" size={14} /> 回答由第三方模型生成，请核对</span>
            <div className="entry-footer-actions">
              <Button variant="ghost" icon="copy" onClick={copyResult}>复制</Button>
              {type === 'explain' || type === 'similar' ? (
                <Button
                  variant="secondary"
                  icon={saved ? 'checkCircle' : 'save'}
                  onClick={() => { onSaveResult?.(type, result); setSaved(true); }}
                  disabled={saved}
                >
                  {saved ? '已保存到错题' : '保存到错题'}
                </Button>
              ) : null}
              <Button onClick={onClose}>完成</Button>
            </div>
          </>
        ) : (
          <Button variant="ghost" onClick={onClose}>关闭</Button>
        )
      }
    >
      <div className="ai-modal__meta">
        <Badge tone="plain" icon="target">{scope}</Badge>
        <Badge tone={ready ? 'success' : 'plain'}>{ready ? `${ai.provider} · ${ai.model}` : '未连接模型'}</Badge>
        {action?.question && <span className="ai-modal__stars">{action.question.stars} 星错题</span>}
      </div>
      {(type === 'analysis' || type === 'plan') && (exams.length > 0 || examPlan.length > 0) && (
        <div className="ai-context-note">
          <Icon name="calendar" size={14} />
          已纳入 {exams.length} 次考试成绩、{examPlan.length} 场考试安排
        </div>
      )}

      {ready && !featureEnabled && (
        <div className="ai-unconfigured">
          <div className="ai-unconfigured__icon"><Icon name="pause" size={28} /></div>
          <h3>这项 AI 能力已关闭</h3>
          <p>你可以在设置页的「能力开关」中重新启用，不影响已保存的错题与复盘数据。</p>
          <div className="ai-unconfigured__actions">
            <Button icon="settings" onClick={onNeedConfig}>前往开启</Button>
            <Button variant="ghost" onClick={onClose}>稍后再说</Button>
          </div>
        </div>
      )}

      {!ready && (
        <div className="ai-unconfigured">
          <div className="ai-unconfigured__icon"><Icon name="key" size={28} /></div>
          <h3>先接入你自己的大模型</h3>
          <p>支持 OpenAI、DeepSeek、Kimi、智谱、通义及任意 OpenAI 兼容接口。Key 只保存在本机，不写死在代码里。</p>
          <div className="ai-unconfigured__actions">
            <Button icon="settings" onClick={onNeedConfig}>前往配置</Button>
            <Button variant="ghost" onClick={onClose}>稍后再说</Button>
          </div>
          <ul className="ai-unconfigured__list">
            <li>API Key 独立配置，随时更换服务商</li>
            <li>不配置也能正常使用错题库、组卷与打印</li>
            <li>AI 输出仅供参考，务必自行核对</li>
          </ul>
        </div>
      )}

      {ready && loading && (
        <div className="ai-loading">
          <div className="ai-loading__orb"><Icon name="sparkles" size={22} /></div>
          <div>
            <strong>{exams.length > 0 ? '正在结合错题和成绩数据生成…' : '正在结合你的错题数据生成…'}</strong>
            <p>通常需要 5–20 秒，请保持页面打开。</p>
          </div>
          <div className="ai-loading__lines"><span /><span /><span /></div>
        </div>
      )}

      {ready && !loading && error && (
        <div className="ai-error">
          <Icon name="alert" size={22} />
          <div>
            <strong>请求没有完成</strong>
            <p>{error}</p>
          </div>
          <div className="ai-error__actions">
            <Button size="sm" variant="secondary" icon="refresh" onClick={retry}>重试</Button>
            <Button size="sm" variant="ghost" onClick={onNeedConfig}>检查配置</Button>
          </div>
        </div>
      )}

      {ready && !loading && result && (
        <div className="ai-result">
          <Markdown text={result} />
        </div>
      )}
    </Modal>
  );
}
