import React, { useMemo, useState } from 'react';
import Icon from '../Icon.jsx';
import { Badge, Button, EmptyState, Field, SubjectTabs } from '../ui.jsx';
import { evaluateSimulatorBacktest } from '../../lib/modeling/backtest.js';
import { buildDiagnosisSnapshot } from '../../lib/modeling/diagnosis.js';
import { formatNumber, formatPercent } from '../../lib/modeling/metrics.js';
import {
  buildSevenDayPlan,
  buildSimulatorPoints,
  marginalValues,
  simulateExam,
} from '../../lib/modeling/montecarlo.js';
import { formatDate, subjectInfo, uid } from '../../lib/format.js';

function numberField(value) {
  return value === '' || value == null ? null : Number(value);
}

export default function SimulatorPanel({
  questions,
  settings,
  subjects,
  simulatorLogs = [],
  onUpdateModeling,
  onUpdateSimulatorLogs,
  onToast,
  onOpenDiagnosis,
}) {
  const stored = settings.modeling?.simulator || {};
  const [draft, setDraft] = useState(() => ({ ...stored }));
  const [result, setResult] = useState(null);

  const gate = useMemo(() => evaluateSimulatorBacktest(simulatorLogs), [simulatorLogs]);
  const logs = Array.isArray(simulatorLogs) ? simulatorLogs : [];
  const activeSubjects = subjects || [];

  function patchDraft(key, value) {
    setDraft((prev) => ({ ...prev, [key]: value }));
  }

  function runSimulation() {
    const subject = draft.subject && activeSubjects.some((s) => s.id === draft.subject) ? draft.subject : activeSubjects[0]?.id || 'math';
    const targetScore = numberField(draft.targetScore);
    const minutesPerPoint = Number(draft.minutesPerPoint) > 0 ? Number(draft.minutesPerPoint) : 30;
    const modeling = {
      ...(settings.modeling || {}),
      simulator: { ...(settings.modeling?.simulator || {}), ...draft, subject },
    };
    const snapshot = buildDiagnosisSnapshot({ questions, modeling, subject, now: new Date() });
    const points = buildSimulatorPoints(snapshot.candidates, { hoursPerPoint: minutesPerPoint / 60 });
    if (!points.length) {
      setResult({
        error: '当前科目还没有达到证据门槛的知识点（需错题 ≥ 3 道或复盘 ≥ 2 次）。模拟器不使用拍脑袋的 θ，请先积累样本。',
      });
      return;
    }
    try {
      const totalQuestions = Math.max(1, Math.round(Number(draft.totalQuestions) || 20));
      const fullScore = Number(draft.fullScore) > 0 ? Number(draft.fullScore) : 150;
      const n = Math.max(100, Math.round(Number(draft.n) || 10000));
      const seed = Number.isFinite(Number(draft.seed)) ? Math.trunc(Number(draft.seed)) : 20260101;
      const sigma = Math.max(0, Number(draft.sigma) || 0);
      const improveDelta = Number.isFinite(Number(draft.improveDelta)) ? Number(draft.improveDelta) : 0.15;
      const sim = simulateExam(points, { totalQuestions, fullScore, targetScore, sigma, n, seed, histogramBins: 10 });
      const marginal = marginalValues(points, {
        totalQuestions,
        fullScore,
        targetScore,
        sigma,
        n,
        seed,
        improveDelta,
      });
      const plan = buildSevenDayPlan(marginal.values, {
        days: 7,
        budgetMinutesPerDay: Number(draft.budgetMinutesPerDay) || 60,
        minutesPerPoint,
      });
      setResult({
        at: new Date().toISOString(),
        subject,
        examName: String(draft.examName || '').trim(),
        targetScore,
        fullScore,
        points: points.length,
        sim,
        marginal,
        plan,
      });
      onUpdateModeling?.({ simulator: { ...modeling.simulator, subject } });
    } catch (error) {
      onToast?.({ type: 'error', message: error?.message || '模拟运行失败' });
    }
  }

  function recordPrediction() {
    if (!result || result.error) return;
    const sim = result.sim;
    const log = {
      id: uid('sim'),
      at: new Date().toISOString(),
      examName: result.examName || '未命名考试',
      subject: result.subject,
      fullScore: result.fullScore,
      targetScore: result.targetScore ?? '',
      p10: sim.p10,
      p50: sim.p50,
      p90: sim.p90,
      mean: sim.mean,
      probTarget: sim.probTarget,
      n: sim.n,
      seed: sim.seed,
      actualScore: '',
    };
    onUpdateSimulatorLogs?.([log, ...logs]);
    onToast?.('已记录本次情景预测；考后填入实际得分即可参与回测');
  }

  function updateActual(logId, value) {
    const next = logs.map((log) =>
      log.id === logId ? { ...log, actualScore: value === '' ? '' : Number(value), updatedAt: new Date().toISOString() } : log,
    );
    onUpdateSimulatorLogs?.(next);
  }

  function removeLog(logId) {
    onUpdateSimulatorLogs?.(logs.filter((log) => log.id !== logId));
  }

  const gateMessage = gate.passed
    ? '模拟器已通过历史回测门槛（MAE 与目标线 Brier 不劣于两个基线，区间覆盖率达标），可作为 7 天计划的排序参考。'
    : gate.status === 'insufficient'
      ? `回测样本不足（${gate.n}/${gate.required} 次带实际成绩的考试）：模拟器只标记为「未校准情景」，不进入 7 天主推荐依据，页面数字仅作情景演示。`
      : `回测未跑赢基线（${gate.reasons.join('；')}）：模拟器降级为「未校准情景」，不进入 7 天主推荐依据。`;

  const histMax = result?.sim ? Math.max(1, ...result.sim.histogram.map((bin) => bin.count)) : 1;

  return (
    <div className="modeling-stack">
      <section className={`gate-banner gate-banner--${gate.status}`}>
        <div className="gate-banner__icon"><Icon name={gate.passed ? 'shield' : 'alert'} size={20} /></div>
        <div className="gate-banner__body">
          <strong>启用门槛：{gate.label} <Badge tone={gate.passed ? 'success' : gate.status === 'insufficient' ? 'plain' : 'warning'}>{gate.passed ? '已启用' : '未启用'}</Badge></strong>
          <p>{gateMessage}</p>
        </div>
      </section>

      <section className="panel sim-config-panel">
        <header className="panel__head">
          <div>
            <h2>情景参数</h2>
            <p>目标考试（日期、科目、满分、题量）· 各知识点考纲权重默认按有证据知识点平均 · 固定 seed 可复现</p>
          </div>
          <Badge tone="plain">N × 蒙特卡洛</Badge>
        </header>
        <div className="sim-config">
          <SubjectTabs
            value={draft.subject}
            onChange={(id) => patchDraft('subject', id)}
            subjects={activeSubjects}
            includeAll={false}
            counts={Object.fromEntries(activeSubjects.map((s) => [s.id, questions.filter((q) => q.subject === s.id).length]))}
          />
          <div className="sim-form">
            <Field label="考试名称">
              <input type="text" value={draft.examName || ''} placeholder="如：下次月考" onChange={(e) => patchDraft('examName', e.target.value)} />
            </Field>
            <Field label="满分">
              <input type="number" min="10" value={draft.fullScore} onChange={(e) => patchDraft('fullScore', e.target.value)} />
            </Field>
            <Field label="题量">
              <input type="number" min="1" value={draft.totalQuestions} onChange={(e) => patchDraft('totalQuestions', e.target.value)} />
            </Field>
            <Field label="目标线（可不填）">
              <input type="number" value={draft.targetScore} placeholder="如 90" onChange={(e) => patchDraft('targetScore', e.target.value)} />
            </Field>
            <Field label="模拟次数 N">
              <input type="number" min="100" step="500" value={draft.n} onChange={(e) => patchDraft('n', e.target.value)} />
            </Field>
            <Field label="随机种子 seed">
              <input type="number" value={draft.seed} onChange={(e) => patchDraft('seed', e.target.value)} />
            </Field>
            <Field label="θ 提升一档">
              <input type="number" min="0.01" max="0.5" step="0.05" value={draft.improveDelta} onChange={(e) => patchDraft('improveDelta', e.target.value)} />
            </Field>
            <Field label="粗心/时间噪声 σ（分）">
              <input type="number" min="0" step="0.5" value={draft.sigma} onChange={(e) => patchDraft('sigma', e.target.value)} />
            </Field>
            <Field label="每知识点预计耗时（分钟）">
              <input type="number" min="5" step="5" value={draft.minutesPerPoint} onChange={(e) => patchDraft('minutesPerPoint', e.target.value)} />
            </Field>
            <Field label="每日预算（分钟）">
              <input type="number" min="10" step="10" value={draft.budgetMinutesPerDay} onChange={(e) => patchDraft('budgetMinutesPerDay', e.target.value)} />
            </Field>
          </div>
          <div className="sim-config__actions">
            <Button icon="play" onClick={runSimulation}>运行模拟</Button>
            <span className="modeling-footnote">θ_k ~ Beta(1+good, 1+非good)，样本少时向学科均值收缩；每次模拟抽题量 → 抽 θ_k → 抽对错 → 汇总分数。</span>
          </div>
        </div>
      </section>

      {result?.error && (
        <section className="panel panel-pad">
          <p className="modeling-warning"><Icon name="alert" size={15} /> {result.error}</p>
        </section>
      )}

      {result && !result.error && (
        <>
          <section className="panel sim-result-panel">
            <header className="panel__head">
              <div>
                <h2>{result.examName || '目标考试'} · 分数分布情景</h2>
                <p>
                  {subjectInfo(result.subject).name} · 纳入 {result.points} 个有证据知识点 · N = {result.sim.n} · seed = {result.sim.seed}
                  {' '}<Badge tone="warning">模型情景 · 不是承诺</Badge>
                </p>
              </div>
              <Button size="sm" variant="secondary" icon="save" onClick={recordPrediction}>记录本次情景预测</Button>
            </header>
            <div className="sim-summary">
              <div><span>均值</span><strong>{result.sim.mean.toFixed(1)}<em> 分</em></strong></div>
              <div><span>80% 区间（P10–P90）</span><strong>{result.sim.p10.toFixed(0)}–{result.sim.p90.toFixed(0)}</strong></div>
              <div><span>中位数 P50</span><strong>{result.sim.p50.toFixed(0)}</strong></div>
              <div>
                <span>达到目标线{result.targetScore != null ? ` ${result.targetScore}` : ''} 的概率</span>
                <strong>{result.sim.probTarget == null ? '未设目标线' : formatPercent(result.sim.probTarget, 1)}</strong>
              </div>
            </div>
            <p className="sim-headline">
              按当前证据，{result.examName || '本次考试'}总分均值约 <strong>{result.sim.mean.toFixed(1)}</strong>，80% 区间约{' '}
              <strong>{result.sim.p10.toFixed(0)}–{result.sim.p90.toFixed(0)}</strong>
              {result.targetScore != null
                ? `；达到目标线 ${result.targetScore} 分的概率约 ${formatPercent(result.sim.probTarget, 0)}（模型情景，不是承诺）。`
                : '（未设置目标线，仅展示分布；模型情景，不是承诺）。'}
            </p>
            <div className="sim-histogram" aria-label="模拟分数分布直方图">
              {result.sim.histogram.map((bin) => (
                <div key={bin.index} className="sim-histogram__col" title={`${bin.lo.toFixed(0)}–${bin.hi.toFixed(0)} 分：${bin.count} 次`}>
                  <span style={{ height: `${Math.max(2, (bin.count / histMax) * 100)}%` }} />
                </div>
              ))}
            </div>
            <div className="sim-histogram__axis">
              <span>0</span>
              <span>{Math.round(result.sim.fullScore / 2)}</span>
              <span>{result.sim.fullScore}</span>
            </div>
          </section>

          <div className="sim-grid">
            <section className="panel">
              <header className="panel__head">
                <div>
                  <h2>各知识点边际价值</h2>
                  <p>θ 提升 {result.marginal.delta.toFixed(2)} 后 E[提分]（共同随机数，{result.marginal.marginalN} 次配对模拟）÷ 预计复习时间</p>
                </div>
                <Badge tone="plain">每小时期望提分</Badge>
              </header>
              <div className="model-table-wrap">
                <table className="model-table">
                  <thead>
                    <tr>
                      <th>知识点</th>
                      <th>当前 θ</th>
                      <th>提升后 θ</th>
                      <th>期望提分</th>
                      <th>90% 区间</th>
                      <th>每小时期望提分</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.marginal.values.slice(0, 10).map((item) => (
                      <tr key={item.id}>
                        <td>{item.name}</td>
                        <td>{formatPercent(item.currentTheta, 0)}</td>
                        <td>{formatPercent(item.improvedTheta, 0)}</td>
                        <td><strong>+{item.deltaMean.toFixed(1)}</strong></td>
                        <td>{item.ciLow == null ? '—' : `${item.ciLow.toFixed(1)} ~ ${item.ciHigh.toFixed(1)}`}</td>
                        <td><strong>+{item.perHour.toFixed(1)}</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="modeling-footnote modeling-footnote--pad">
                区间为配对差分的 5%–95% 分位；每小时提分 = 期望提分 ÷（每点预计耗时 {draft.minutesPerPoint} 分钟）。q_k 默认平均，不计跨知识点相关。
              </p>
            </section>

            <section className="panel sim-plan-panel">
              <header className="panel__head">
                <div>
                  <h2>7 天计划（模拟器版）</h2>
                  <p>按每小时期望提分贪心分配 · 每日预算 {result.plan.budgetMinutesPerDay} 分钟</p>
                </div>
                <Badge tone={gate.passed ? 'success' : 'warning'}>{gate.passed ? '已通过门槛' : '未通过门槛 · 仅情景'}</Badge>
              </header>
              {gate.passed ? (
                <div className="sim-plan">
                  {result.plan.days.map((day) => (
                    <div key={day.day} className="sim-plan__day">
                      <span>Day {day.day}</span>
                      <div>
                        {day.items.length ? day.items.map((item) => (
                          <em key={item.id}>{item.name} <strong>+{item.perHour.toFixed(1)}/h</strong></em>
                        )) : <em className="muted">机动 / 休息</em>}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="sim-plan-locked">
                  <Icon name="shield" size={22} />
                  <h3>7 天主推荐计划未启用</h3>
                  <p>
                    {gate.reasons[0] || '模拟器尚未通过历史回测门槛'}。通过门槛前，7 天主推荐仍按「诊断 2.0」的 AHP + TOPSIS 优先级排序，
                    模拟器只作为未校准的情景演示。
                  </p>
                  <Button size="sm" variant="secondary" onClick={onOpenDiagnosis}>查看诊断 2.0</Button>
                </div>
              )}
            </section>
          </div>
        </>
      )}

      <section className="panel sim-backtest-panel">
        <header className="panel__head">
          <div>
            <h2>历史考试回测日志（启用门槛）</h2>
            <p>考前记录一次情景预测，考后填实际得分；时间切分比较覆盖率、MAE 与目标线 Brier，对照「上次成绩」「历史平均」两个基线</p>
          </div>
          <Badge tone={gate.passed ? 'success' : gate.status === 'insufficient' ? 'plain' : 'warning'}>{gate.label}</Badge>
        </header>
        {logs.length ? (
          <>
            <div className="model-table-wrap">
              <table className="model-table">
                <thead>
                  <tr>
                    <th>记录时间</th>
                    <th>考试</th>
                    <th>目标线</th>
                    <th>预测 P10–P90</th>
                    <th>达标概率</th>
                    <th>实际得分</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log) => (
                    <tr key={log.id}>
                      <td>{formatDate(log.at, 'MM.DD HH:mm')}</td>
                      <td>{log.examName || '未命名'} <em className="muted">{subjectInfo(log.subject).short}</em></td>
                      <td>{log.targetScore === '' || log.targetScore == null ? '—' : log.targetScore}</td>
                      <td>{Number(log.p10).toFixed(0)}–{Number(log.p90).toFixed(0)}（中位 {Number(log.p50).toFixed(0)}）</td>
                      <td>{log.probTarget == null ? '—' : formatPercent(log.probTarget, 0)}</td>
                      <td>
                        <input
                          type="number"
                          className="sim-actual-input"
                          value={log.actualScore ?? ''}
                          placeholder="考后填"
                          onChange={(e) => updateActual(log.id, e.target.value)}
                          aria-label="实际得分"
                        />
                      </td>
                      <td>
                        <button type="button" className="icon-btn icon-btn--ghost" onClick={() => removeLog(log.id)} aria-label="删除回测日志">
                          <Icon name="trash" size={15} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="backtest-summary">
              <div><span>有效回测样本</span><strong>{gate.n}/{gate.required}</strong></div>
              <div><span>80% 区间覆盖率</span><strong>{gate.coverage == null ? '—' : formatPercent(gate.coverage, 0)}</strong></div>
              <div>
                <span>MAE（模型 / 上次 / 平均）</span>
                <strong>
                  {gate.metrics.maeModel == null ? '—' : `${gate.metrics.maeModel.toFixed(1)} / ${gate.metrics.maeLast.toFixed(1)} / ${gate.metrics.maeMean.toFixed(1)}`}
                </strong>
              </div>
              <div>
                <span>目标线 Brier（模型 / 上次 / 平均）</span>
                <strong>
                  {gate.metrics.brierModel == null ? '—' : `${formatNumber(gate.metrics.brierModel, 3)} / ${formatNumber(gate.metrics.brierLast, 3)} / ${formatNumber(gate.metrics.brierMean, 3)}`}
                </strong>
              </div>
            </div>
            <ul className="gate-reasons">
              {gate.reasons.map((reason) => <li key={reason}>{reason}</li>)}
            </ul>
          </>
        ) : (
          <EmptyState
            compact
            icon="calendar"
            title="还没有回测日志"
            description="先在上方运行一次模拟并点「记录本次情景预测」，考试出分后填入实际得分。样本 < 3 次或没跑赢基线时，模拟器保持「未校准情景」。"
          />
        )}
      </section>
    </div>
  );
}
