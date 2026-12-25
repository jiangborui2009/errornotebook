import React, { useMemo } from 'react';
import Icon from '../Icon.jsx';
import { Badge, Button, EmptyState } from '../ui.jsx';
import { buildCalibrationReport } from '../../lib/modeling/backtest.js';
import { knowledgeLabel } from '../../lib/modeling/indicators.js';
import { formatNumber, formatPercent } from '../../lib/modeling/metrics.js';
import { knowledgeStats } from '../../lib/stats.js';
import { formatDate, subjectInfo } from '../../lib/format.js';
import CollectionGuide from './CollectionGuide.jsx';

const RESULT_LABEL = { good: '已掌握', fuzzy: '仍模糊', bad: '未掌握' };

function BarRow({ label, value, max, tone, note }) {
  const width = max > 0 && Number.isFinite(value) ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className={`cal-bar-row cal-bar-row--${tone}`}>
      <span className="cal-bar-row__label">{label}</span>
      <span className="cal-bar-row__track">
        <span style={{ width: `${width}%` }} />
      </span>
      <strong>{formatNumber(value)}</strong>
      {note && <em>{note}</em>}
    </div>
  );
}

export default function CalibrationPanel({ questions, settings, n1, simulatorLogs, onNavigate, onOpenTab, onToast }) {
  const report = useMemo(() => buildCalibrationReport(questions), [questions]);
  const evidenceRows = useMemo(() => {
    const list = knowledgeStats(questions);
    return [...list].sort((a, b) => Number(b.evidence?.ok) - Number(a.evidence?.ok) || b.reviews - a.reviews || b.count - a.count);
  }, [questions]);

  const evidenceOkCount = evidenceRows.filter((row) => row.evidence?.ok).length;
  const insufficientCount = evidenceRows.length - evidenceOkCount;

  return (
    <div className="modeling-stack">
      <CollectionGuide
        questions={questions}
        settings={settings}
        n1={n1}
        simulatorLogs={simulatorLogs}
        onNavigate={onNavigate}
        onOpenTab={onOpenTab}
        onToast={onToast}
      />

      <section className="modeling-intro panel">
        <div className="modeling-intro__icon"><Icon name="target" size={20} /></div>
        <div>
          <h3>把每次复盘变成一次样本外检验</h3>
          <p>
            生成复盘预测 → 学生先自评、再对答案 → 结果出现后计分。模型只用<strong>预测时点之前</strong>的数据估计参数，
            基线（全局通过率 / 上次结果）也只用该次复盘之前的数据滚动更新，不拿未来数据回填。
          </p>
        </div>
        <div className="modeling-intro__steps">
          <span><em>1</em>复盘前生成 p_good</span>
          <span><em>2</em>记录 good / fuzzy / bad</span>
          <span><em>3</em>Brier · 对数损失 · 校准分桶</span>
        </div>
      </section>

      <section className="panel">
        <header className="panel__head">
          <div>
            <h2>复盘预测校准报告</h2>
            <p>主指标：Brier 分数（越低越好）；辅助：对数损失、ECE、Brier 技巧分 BSS</p>
          </div>
          {report.ready ? (
            <Badge tone={report.verdict.status === 'outperforms' ? 'success' : report.verdict.status === 'partial' ? 'warning' : 'danger'}>
              {report.verdict.label}
            </Badge>
          ) : (
            <Badge tone="plain">等待预测样本</Badge>
          )}
        </header>

        {!report.ready ? (
          <EmptyState
            icon="target"
            title="还没有带预测的复盘记录"
            description={report.message}
            action={(
              <div className="empty-actions">
                <Button size="sm" icon="review" onClick={() => onNavigate?.('review')}>去做今日复盘</Button>
              </div>
            )}
          />
        ) : (
          <div className="cal-report">
            <div className="cal-kpis">
              <div><span>有效预测</span><strong>{report.n}<em> 次</em></strong></div>
              <div><span>模型 Brier</span><strong>{formatNumber(report.overall.model.brier)}</strong></div>
              <div><span>基线 · 全局通过率</span><strong>{formatNumber(report.overall.baselines.global.brier)}</strong></div>
              <div><span>基线 · 上次结果</span><strong>{formatNumber(report.overall.baselines.lastResult.brier)}</strong></div>
              <div><span>ECE（校准误差）</span><strong>{formatNumber(report.overall.model.ece)}</strong></div>
              <div><span>BSS（相对全局基线）</span><strong>{report.bss == null ? '—' : formatNumber(report.bss)}</strong></div>
            </div>

            <div className="cal-compare">
              <BarRow label="模型预测" value={report.overall.model.brier} max={Math.max(report.overall.model.brier, report.overall.baselines.global.brier, report.overall.baselines.lastResult.brier, report.human?.brier || 0) * 1.12} tone="model" />
              <BarRow label="基线 · 全局通过率" value={report.overall.baselines.global.brier} max={Math.max(report.overall.model.brier, report.overall.baselines.global.brier, report.overall.baselines.lastResult.brier, report.human?.brier || 0) * 1.12} tone="base" />
              <BarRow label="基线 · 上次结果" value={report.overall.baselines.lastResult.brier} max={Math.max(report.overall.model.brier, report.overall.baselines.global.brier, report.overall.baselines.lastResult.brier, report.human?.brier || 0) * 1.12} tone="base" />
              {report.human && (
                <BarRow label={`你的自评（n=${report.human.n}）`} value={report.human.brier} max={Math.max(report.overall.model.brier, report.overall.baselines.global.brier, report.overall.baselines.lastResult.brier, report.human.brier) * 1.12} tone="human" />
              )}
            </div>

            <div className={`cal-verdict-box cal-verdict-box--${report.verdict.status}`}>
              <Icon name={report.verdict.status === 'outperforms' ? 'checkCircle' : 'info'} size={17} />
              <div>
                <strong>{report.verdict.label}</strong>
                <p>
                  {report.verdict.note}
                  {report.verdict.smallSample ? ` 当前 n=${report.n}（< 30），置信区间较宽，仅作观察。` : ''}
                </p>
              </div>
            </div>

            <div className="cal-buckets">
              <h3>校准分桶（预测—实际对照）</h3>
              <div className="model-table-wrap">
                <table className="model-table">
                  <thead>
                    <tr>
                      <th>预测区间</th>
                      <th>题数 n</th>
                      <th>平均预测 p̄</th>
                      <th>实际掌握率 Ȳ</th>
                      <th>校准偏差 |Ȳ − p̄|</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.overall.model.buckets.map((bucket) => (
                      <tr key={bucket.index}>
                        <td>{Math.round(bucket.lo * 100)}–{Math.round(bucket.hi * 100)}%</td>
                        <td>{bucket.n}</td>
                        <td>{bucket.meanP == null ? '—' : formatPercent(bucket.meanP, 0)}</td>
                        <td>{bucket.rate == null ? '—' : formatPercent(bucket.rate, 0)}</td>
                        <td>{bucket.gap == null ? '—' : formatNumber(bucket.gap, 3)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="modeling-footnote">
                理想情况下每行「平均预测」≈「实际掌握率」。两个基线只用该次复盘之前的数据滚动估计（拉普拉斯平滑）；
                模型预测在复盘结果出现前生成，整份报告为样本外检验；对数损失把 p 截断到 [0.01, 0.99]。
              </p>
            </div>

            {report.recentRows.length > 0 && (
              <div className="cal-recent">
                <h3>最近 {report.recentRows.length} 次带预测的复盘</h3>
                <div className="model-table-wrap">
                  <table className="model-table">
                    <thead>
                      <tr>
                        <th>时间</th>
                        <th>知识点</th>
                        <th>模型 p</th>
                        <th>你的自评</th>
                        <th>实际结果</th>
                        <th>Brier</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.recentRows.map((row) => (
                        <tr key={`${row.qid}_${row.id}`}>
                          <td>{formatDate(row.at, 'MM.DD HH:mm')}</td>
                          <td>{subjectInfo(row.subject).short} · {knowledgeLabel(row.subject, row.knowledge, row.knowledgeName)}</td>
                          <td>{formatPercent(row.predictedP, 0)}</td>
                          <td>{row.confidenceP == null ? '—' : formatPercent(row.confidenceP, 0)}</td>
                          <td>{RESULT_LABEL[row.result] || row.result}</td>
                          <td>{formatNumber(row.brier, 3)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="modeling-footnote">
                  当前模型：样本少时用分层 Beta 平滑（先验 Beta(1,1)），累计 ≥ 30 条复盘后改用岭正则逻辑回归；
                  具体版本记录在每条复盘里。
                </p>
              </div>
            )}
          </div>
        )}
      </section>

      <section className="panel">
        <header className="panel__head">
          <div>
            <h2>证据分级 · Wilson 区间</h2>
            <p>错题 ≥ 3 道或复盘 ≥ 2 次才算「达到门槛」；正确率必须同时给样本数与 95% 区间</p>
          </div>
          <div className="modeling-chip-row">
            <Badge tone="success">达标 {evidenceOkCount}</Badge>
            <Badge tone="warning">证据不足 {insufficientCount}</Badge>
          </div>
        </header>
        {evidenceRows.length ? (
          <div className="model-table-wrap">
            <table className="model-table">
              <thead>
                <tr>
                  <th>知识点</th>
                  <th>错题 n</th>
                  <th>复盘 n</th>
                  <th>复盘正确率（95% Wilson 区间）</th>
                  <th>证据级别</th>
                </tr>
              </thead>
              <tbody>
                {evidenceRows.map((row) => (
                  <tr key={`${row.subject}|${row.id}`} className={row.evidence?.ok ? '' : 'is-muted'}>
                    <td>
                      <span className="model-entity">
                        <span className="model-entity__subject" style={{ color: subjectInfo(row.subject).color }}>{subjectInfo(row.subject).short}</span>
                        {row.name}
                      </span>
                    </td>
                    <td>{row.count}</td>
                    <td>{row.reviews || 0}</td>
                    <td>
                      {row.accuracyInterval
                        ? `${row.accuracyInterval.rate}%（${row.accuracyInterval.low}%–${row.accuracyInterval.high}%）`
                        : '—'}
                    </td>
                    <td>
                      <Badge tone={row.evidence?.ok ? 'success' : 'warning'}>{row.evidence?.label || '—'}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted panel-pad">录入错题后，这里会按知识点给出证据级别与 Wilson 区间。</p>
        )}
        <p className="modeling-footnote modeling-footnote--pad">
          Wilson 区间在 n 很小时会非常宽（例如 2 次复盘全对，95% 区间约 34%–100%），这正是「证据不足」不给强结论的原因。
        </p>
      </section>
    </div>
  );
}
