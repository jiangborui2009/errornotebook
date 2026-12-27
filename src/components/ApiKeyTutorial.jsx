import React from 'react';
import Icon from './Icon.jsx';
import { apiKeyGuideFor } from '../lib/apiKeyGuide.js';

export function ApiChannelNotice({ compact = false }) {
  return (
    <div className={`key-channel-notice ${compact ? 'key-channel-notice--compact' : ''}`}>
      <span className="key-channel-notice__icon"><Icon name="alert" size={16} /></span>
      <div>
        <strong>内置公共 API 体验通道已暂时关闭</strong>
        <p>
          请填入自己的 API Key 以继续使用 AI 分析、错题精讲、7 天计划等功能；不填写也可以手动录入错题、组卷打印、复盘与成绩档案。
          填写并启用 AI 后，识图默认继续使用自建 GLM-OCR，无需再单独申请识图 Key；Key 只保存在本机，不会上传。
        </p>
      </div>
    </div>
  );
}

export default function ApiKeyTutorial({ providerId = 'deepseek', compact = false, className = '' }) {
  const guide = apiKeyGuideFor(providerId);
  return (
    <section className={`key-tutorial ${compact ? 'key-tutorial--compact' : ''} ${className}`} aria-label={`如何获取 ${guide.name} API Key`}>
      <div className="key-tutorial__head">
        <div>
          <strong>
            <Icon name="key" size={15} /> 如何获取 {guide.name} API Key
            {guide.recommended && <em>推荐</em>}
          </strong>
          <p>{guide.summary}</p>
        </div>
        <a className="btn btn--ghost btn--sm" href={guide.url} target="_blank" rel="noreferrer">
          <Icon name="external" size={14} /> {guide.linkLabel}
        </a>
      </div>
      <ol className="key-tutorial__steps">
        {guide.steps.map((step, index) => (
          <li key={step}>
            <span>{index + 1}</span>
            <p>{step}</p>
          </li>
        ))}
      </ol>
      {guide.tips?.length > 0 && (
        <ul className="key-tutorial__tips">
          {guide.tips.map((tip) => (
            <li key={tip}>
              <Icon name="shield" size={13} />
              <span>{tip}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
