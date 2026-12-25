import React, { useMemo } from 'react';
import Icon from '../Icon.jsx';
import { Badge, Button } from '../ui.jsx';
import { buildModelCard, modelCardToMarkdown } from '../../lib/modeling/modelCard.js';
import { formatNumber, formatPercent } from '../../lib/modeling/metrics.js';
import { formatDate } from '../../lib/format.js';
import { downloadText } from '../../lib/storage.js';

export default function ModelCardPanel({ questions, settings, simulatorLogs = [], n1, onToast }) {
  const card = useMemo(
    () => buildModelCard({ questions, settings, simulatorLogs, n1 }),
    [questions, settings, simulatorLogs, n1],
  );
  const markdown = useMemo(() => modelCardToMarkdown(card), [card]);

  function exportMarkdown() {
    downloadText(
      `拾遗模型卡-${card.modelVersion}-${formatDate(new Date(), 'YYYYMMDD')}.md`,
      markdown,
      'text/markdown',
    );
    onToast?.('模型卡 Markdown 已导出');
  }

  function exportJson() {
    downloadText(
      `拾遗模型卡-${card.modelVersion}-${formatDate(new Date(), 'YYYYMMDD')}.json`,
      JSON.stringify(card, null, 2),
    );
    onToast?.('模型卡 JSON 已导出（含配置哈希，可复现）');
  }

  return (
    <div className="modeling-stack">
      <section className="panel model-card-head">
        <header className="panel__head">
          <div>
            <h2>模型卡 · {card.modelVersion}</h2>
            <p>版本 / 数据截止日 / 样本量 / 指标定义 / 权重与 α / 随机种子 / 回测结论 / 已知局限</p>
          </div>
          <div className="modeling-chip-row">
            <Button size="sm" variant="secondary" icon="download" onClick={exportMarkdown}>导出 Markdown</Button>
            <Button size="sm" variant="secondary" icon="download" onClick={exportJson}>导出 JSON</Button>
          </div>
        </header>
        <div className="model-card-meta">
          <span>生成时间 <strong>{formatDate(card.generatedAt, 'YYYY.MM.DD HH:mm')}</strong></span>
          <span>数据截止 <strong>{formatDate(card.dataCutoff, 'YYYY.MM.DD HH:mm')}</strong></span>
          <span>配置哈希 <code>{card.configHash}</code></span>
          <span>种子（模拟器 / N1） <strong>{card.seeds.simulator} / {card.seeds.n1}</strong></span>
        </div>
        <div className="model-card-grid">
          <div>
            <span>数据快照</span>
            <strong>{card.data.questions} 题 · {card.data.reviews} 次复盘</strong>
            <em>带预测复盘 {card.data.predictions} 次 · 有证据知识点 {card.evidence.eligiblePoints} 个 · 证据不足 {card.evidence.insufficientPoints} 个</em>
          </div>
          <div>
            <span>校准（样本外）</span>
            <strong>
              {card.calibration ? `Brier ${formatNumber(card.calibration.brier)} · ${card.calibration.verdict}` : '尚未生成'}
            </strong>
            <em>
              {card.calibration
                ? `基线 全局 ${formatNumber(card.calibration.baselineGlobalBrier)} · 上次 ${formatNumber(card.calibration.baselineLastResultBrier)} · ECE ${formatNumber(card.calibration.ece)} · BSS ${formatNumber(card.calibration.brierSkill)}`
                : '完成带预测的复盘后生成'}
            </em>
          </div>
          <div>
            <span>提分模拟器门槛</span>
            <strong><Badge tone={card.simulator.passed ? 'success' : card.simulator.status === 'insufficient' ? 'plain' : 'warning'}>{card.simulator.label}</Badge></strong>
            <em>{card.simulator.reasons.join('；') || '—'}</em>
          </div>
          <div>
            <span>N1 实验</span>
            <strong>{card.n1.pairs} 对（完整 {card.n1.complete} 对）</strong>
            <em>预注册种子 {card.n1.seed} · 7 天延迟平行变式 · 精确 McNemar + bootstrap CI</em>
          </div>
        </div>
      </section>

      <div className="model-card-grid model-card-grid--two">
        <section className="panel">
          <header className="panel__head">
            <div>
              <h2>六项指标定义</h2>
              <p>全部来自现有错题与复盘字段，缺失不插补</p>
            </div>
          </header>
          <div className="model-table-wrap">
            <table className="model-table">
              <thead>
                <tr><th>指标</th><th>方向</th><th>口径</th></tr>
              </thead>
              <tbody>
                {card.indicators.map((item) => (
                  <tr key={item.id}>
                    <td><strong>{item.name}</strong></td>
                    <td>{item.direction === 'cost' ? '越小越好' : '越大越好'}</td>
                    <td>{item.desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel">
          <header className="panel__head">
            <div>
              <h2>权重、α 与一致性</h2>
              <p>公开矩阵 + CR 检验；α 可调并做敏感性标记</p>
            </div>
          </header>
          <div className="model-card-weights">
            {card.ahp ? (
              <p>
                <span>λmax</span><strong>{formatNumber(card.ahp.lambdaMax, 4)}</strong>
                <span>CI</span><strong>{formatNumber(card.ahp.CI, 4)}</strong>
                <span>CR</span><strong>{formatNumber(card.ahp.CR, 4)}</strong>
                <Badge tone={card.ahp.consistent ? 'success' : 'danger'}>{card.ahp.consistent ? 'CR < 0.10' : '未通过'}</Badge>
              </p>
            ) : (
              <p className="muted">当前没有有证据知识点，未计算权重。</p>
            )}
            <div className="model-table-wrap">
              <table className="model-table">
                <thead>
                  <tr><th>指标</th><th>AHP</th><th>熵权</th><th>组合（α={formatNumber(card.alpha, 2)}）</th></tr>
                </thead>
                <tbody>
                  {card.indicators.map((item) => (
                    <tr key={item.id}>
                      <td>{item.name}</td>
                      <td>{card.ahp ? formatNumber(card.ahp.weights[item.id], 3) : '—'}</td>
                      <td>{card.entropy?.enabled ? formatNumber(card.entropy.weights[item.id], 3) : '未启用'}</td>
                      <td><strong>{card.combinedWeights ? formatNumber(card.combinedWeights[item.id], 3) : '—'}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {card.entropy && <p className="modeling-footnote">{card.entropy.reason}</p>}
            {!card.entropy?.enabled && card.data.eligiblePoints === 0 && (
              <p className="modeling-footnote">证据门槛：{card.evidence.rule}。</p>
            )}
          </div>
        </section>
      </div>

      <section className="panel">
        <header className="panel__head">
          <div>
            <h2>已知局限（必须一起展示）</h2>
            <p>模型能做什么、不能做什么，写在明处</p>
          </div>
          <Badge tone="plain">诚实报告</Badge>
        </header>
        <ul className="model-card-limits">
          {card.limitations.map((item) => (
            <li key={item}><Icon name="info" size={14} /> {item}</li>
          ))}
        </ul>
        <details className="model-card-raw">
          <summary>查看 Markdown 原文（可随作品集/论文附录导出）</summary>
          <pre>{markdown}</pre>
        </details>
      </section>
    </div>
  );
}
