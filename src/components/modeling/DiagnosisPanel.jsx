import React, { useMemo, useState } from 'react';
import Icon from '../Icon.jsx';
import { Badge, Button, EmptyState, SubjectTabs } from '../ui.jsx';
import { buildDiagnosisSnapshot } from '../../lib/modeling/diagnosis.js';
import { formatNumber, formatPercent } from '../../lib/modeling/metrics.js';
import { CRITERIA, CRITERIA_IDS, buildDefaultAhpMatrix } from '../../lib/modeling/weights.js';
import { subjectInfo } from '../../lib/format.js';

const ALPHA_PRESETS = [0.3, 0.5, 0.7];

function round2(value) {
  return Math.round(Number(value) * 100) / 100;
}

function indicatorText(id, value) {
  if (value == null) return '—';
  switch (id) {
    case 'exposure':
      return `${value} 题`;
    case 'difficulty':
      return value.toFixed(1);
    case 'retention':
      return formatPercent(value, 0);
    case 'stability':
      return formatPercent(value, 0);
    case 'severity':
      return formatPercent(value, 0);
    case 'urgency':
      return value.toFixed(2);
    default:
      return formatNumber(value, 2);
  }
}

export default function DiagnosisPanel({ questions, settings, subjects, onUpdateModeling, onNavigate }) {
  const [subject, setSubject] = useState('all');
  const [showMatrix, setShowMatrix] = useState(false);
  const modeling = settings.modeling || {};

  const snapshot = useMemo(
    () => buildDiagnosisSnapshot({ questions, modeling, subject, now: new Date() }),
    [questions, modeling, subject],
  );

  const counts = useMemo(() => {
    const map = { all: questions.length };
    (subjects || []).forEach((s) => {
      map[s.id] = questions.filter((q) => q.subject === s.id).length;
    });
    return map;
  }, [questions, subjects]);

  const alpha = snapshot.config?.alpha ?? 0.5;
  const entropyEnabled = Boolean(snapshot.entropy?.enabled);
  const ahp = snapshot.ahp;
  const combinedWeights = snapshot.combined?.weights || [];
  const matrix = ahp?.matrix || buildDefaultAhpMatrix();
  const topLimit = 3;

  function updateAlpha(value) {
    const next = Math.min(0.7, Math.max(0.3, Number(value)));
    onUpdateModeling?.({ alpha: next });
  }

  function updateMatrixCell(i, j, raw) {
    const value = Number(raw);
    if (!Number.isFinite(value) || value <= 0) return;
    const next = matrix.map((row) => [...row]);
    next[i][j] = Math.min(99, Math.max(0.01, value));
    next[j][i] = Number((1 / next[i][j]).toFixed(6));
    onUpdateModeling?.({ ahpMatrix: next });
  }

  function resetMatrix() {
    onUpdateModeling?.({ ahpMatrix: null });
  }

  return (
    <div className="modeling-stack">
      <section className="modeling-intro panel">
        <div className="modeling-intro__icon"><Icon name="layers" size={20} /></div>
        <div>
          <h3>六指标 · AHP + 熵权 · TOPSIS 贴近度</h3>
          <p>
            只在<strong>当前有证据的知识点集合</strong>内计算相对优先级 C（0–1，越高越该先复习）。
            它<strong>不是掌握率</strong>，不能跨周直接比较；证据不足的知识点不插补、不排名。
          </p>
        </div>
        <div className="modeling-intro__steps">
          <span><em>1</em>AHP 一致性检验 CR &lt; 0.10</span>
          <span><em>2</em>有证据知识点 ≥ 8 才启用熵权</span>
          <span><em>3</em>α 敏感性 + 新旧对照</span>
        </div>
      </section>

      <SubjectTabs value={subject} onChange={setSubject} counts={counts} subjects={subjects} />

      <div className="diagnosis-grid">
        <section className="panel weights-panel">
          <header className="panel__head">
            <div>
              <h2>组合赋权</h2>
              <p>w = α · w_AHP + (1−α) · w_熵权；判断矩阵公开、可改、自动算 CR</p>
            </div>
            <Badge tone={ahp?.consistent ? 'success' : 'danger'}>
              CR = {ahp?.CR == null ? '—' : formatNumber(ahp.CR, 4)} {ahp?.consistent ? '✓' : '≥ 0.10'}
            </Badge>
          </header>

          <div className="weights-meta">
            <span>λmax = <strong>{formatNumber(ahp?.lambdaMax, 4)}</strong></span>
            <span>CI = <strong>{formatNumber(ahp?.CI, 4)}</strong></span>
            <span>n = <strong>{snapshot.nCandidates}</strong> 个有证据知识点</span>
          </div>
          {ahp?.error && <p className="modeling-warning"><Icon name="alert" size={14} /> {ahp.error}</p>}
          {!ahp?.consistent && !ahp?.error && (
            <p className="modeling-warning"><Icon name="alert" size={14} /> 一致性检验未通过（CR ≥ 0.10），请调整判断矩阵后再解读排序。</p>
          )}

          <div className="alpha-control">
            <div className="alpha-control__head">
              <span>α（AHP 权重占比）</span>
              <strong>{formatNumber(alpha, 2)}</strong>
            </div>
            <input
              type="range"
              min="0.3"
              max="0.7"
              step="0.05"
              value={Math.min(0.7, Math.max(0.3, alpha))}
              disabled={!entropyEnabled}
              onChange={(e) => updateAlpha(e.target.value)}
              aria-label="α 滑杆"
            />
            <div className="alpha-control__presets">
              {ALPHA_PRESETS.map((value) => (
                <button
                  key={value}
                  type="button"
                  className={Math.abs(alpha - value) < 1e-6 ? 'is-active' : ''}
                  disabled={!entropyEnabled}
                  onClick={() => updateAlpha(value)}
                >
                  α = {value.toFixed(1)}
                </button>
              ))}
            </div>
            <p className={`alpha-control__note ${entropyEnabled ? '' : 'is-off'}`}>
              {entropyEnabled ? snapshot.entropy.reason : snapshot.entropy?.reason || '熵权未启用'}
            </p>
          </div>

          <div className="model-table-wrap">
            <table className="model-table weights-table">
              <thead>
                <tr>
                  <th>指标</th>
                  <th>AHP</th>
                  <th>熵权</th>
                  <th>组合</th>
                </tr>
              </thead>
              <tbody>
                {CRITERIA.map((criterion, index) => (
                  <tr key={criterion.id}>
                    <td>
                      <strong>{criterion.name}</strong>
                      <em className="criteria-dir">{criterion.direction === 'cost' ? '越小越好' : '越大越好'}</em>
                    </td>
                    <td>{formatNumber(ahp?.weights?.[index] ?? 0, 3)}</td>
                    <td>{entropyEnabled && snapshot.entropy?.weights ? formatNumber(snapshot.entropy.weights[index], 3) : <span className="muted">未启用</span>}</td>
                    <td><strong>{formatNumber(combinedWeights[index] ?? 0, 3)}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="matrix-toggle">
            <button type="button" className="text-action" onClick={() => setShowMatrix((v) => !v)}>
              <Icon name="grid" size={14} /> {showMatrix ? '收起' : '公开 / 编辑'} AHP 判断矩阵（6×6）
            </button>
            {showMatrix && (
              <button type="button" className="text-action" onClick={resetMatrix}>
                <Icon name="refresh" size={13} /> 恢复默认矩阵
              </button>
            )}
          </div>
          {showMatrix && (
            <div className="model-table-wrap matrix-wrap">
              <table className="model-table ahp-matrix">
                <thead>
                  <tr>
                    <th />
                    {CRITERIA.map((criterion) => <th key={criterion.id}>{criterion.short}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {CRITERIA.map((rowCriterion, i) => (
                    <tr key={rowCriterion.id}>
                      <th>{rowCriterion.short}</th>
                      {CRITERIA.map((colCriterion, j) => {
                        if (i === j) return <td key={colCriterion.id} className="ahp-matrix__diag">1</td>;
                        if (j < i) return <td key={colCriterion.id} className="ahp-matrix__recip">{round2(1 / matrix[j][i])}</td>;
                        return (
                          <td key={colCriterion.id}>
                            <input
                              type="number"
                              min="0.11"
                              max="9"
                              step="0.05"
                              value={round2(matrix[i][j])}
                              onChange={(e) => updateMatrixCell(i, j, e.target.value)}
                              aria-label={`${rowCriterion.short} 相对 ${colCriterion.short}`}
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="modeling-footnote">
                上三角可编辑（a_ij 表示行指标相对列指标的重要度），下三角自动取倒数；对角线为 1。
                修改后立即重算特征向量、λmax、CI、CR，并保存到本机设置。
              </p>
            </div>
          )}
        </section>

        <section className="panel ranking-2-panel">
          <header className="panel__head">
            <div>
              <h2>{subject === 'all' ? '全科' : subjectInfo(subject).name} · 复习优先级（TOPSIS）</h2>
              <p>只在本次快照内相对可比 · 不是掌握率 · 缺失不插补 · 证据不足不排名</p>
            </div>
            <span className="rank-stamp">TOP {topLimit}</span>
          </header>

          {snapshot.candidates.length ? (
            <>
              <div className="model-table-wrap">
                <table className="model-table diagnosis-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>知识点</th>
                      <th>C（相对优先级）</th>
                      {CRITERIA_IDS.map((id) => {
                        const criterion = CRITERIA.find((item) => item.id === id);
                        return <th key={id}>{criterion?.short || id}</th>;
                      })}
                      <th>样本</th>
                      <th>提示</th>
                    </tr>
                  </thead>
                  <tbody>
                    {snapshot.candidates.map((row, index) => (
                      <tr
                        key={row.key}
                        className={index < topLimit ? 'is-top' : ''}
                        onClick={() => onNavigate?.('bank', { subject: row.subject, knowledge: row.id })}
                      >
                        <td><strong>{String(row.rank).padStart(2, '0')}</strong></td>
                        <td>
                          <span className="model-entity">
                            <span className="model-entity__subject" style={{ color: subjectInfo(row.subject).color }}>{subjectInfo(row.subject).short}</span>
                            {row.name}
                          </span>
                        </td>
                        <td>
                          <span className="c-value">
                            <strong>{formatNumber(row.c, 3)}</strong>
                            <span className="c-bar"><span style={{ width: `${Math.round(row.c * 100)}%` }} /></span>
                          </span>
                        </td>
                        {CRITERIA_IDS.map((id) => (
                          <td key={id}>{indicatorText(id, row.indicators?.[id])}</td>
                        ))}
                        <td>{row.count} 题 · {row.reviews} 复盘</td>
                        <td>
                          <span className="diagnosis-flags">
                            {index === 0 && snapshot.closeTop && <Badge tone="plain">优势不显著</Badge>}
                            {row.stability?.sensitive && <Badge tone="warning">对权重敏感</Badge>}
                            {index >= topLimit && !row.stability?.sensitive && <span className="muted">—</span>}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="diagnosis-notes">
                <p className="modeling-footnote">
                  {snapshot.closeTop
                    ? `第 1 名与第 2 名的 C 值差仅 ${formatNumber(snapshot.topGap, 3)}（< 0.02），标记「优势不显著」。`
                    : `第 1 名与第 2 名的 C 值差 ${formatNumber(snapshot.topGap, 3)}（≥ 0.02）。`}
                  {entropyEnabled
                    ? ' α 在 0.3–0.7 变动时名次变化 > 1 的知识点标记「对权重敏感」。'
                    : ' 熵权未启用（有证据知识点不足 8 个），覆盖全部 α 后排序不变。'}
                </p>
                <p className="modeling-footnote">
                  保持率 = (good+1)/(复盘+2)；稳定性取最近 3 次加权（good=1 / fuzzy=0.5 / bad=0）；紧迫度 = min(2, 距上次复盘天数 / 间隔)。
                </p>
              </div>
            </>
          ) : (
            <EmptyState
              compact
              icon="chart"
              title="还没有达到证据门槛的知识点"
              description="每个知识点至少需要 3 道错题或 2 次复盘才进入排名；不足就显示「证据不足」，不强行排序。"
            />
          )}

          {snapshot.insufficient.length > 0 && (
            <div className="insufficient-block">
              <h3>证据不足 · 不参与排名（{snapshot.insufficient.length}）</h3>
              <div className="insufficient-list">
                {snapshot.insufficient.map((row) => (
                  <span key={row.key} className="insufficient-chip" title={row.evidence.note}>
                    {subjectInfo(row.subject).short} · {row.name}
                    <em>{row.count} 题 / {row.reviews} 复盘</em>
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      <section className="panel oldnew-panel">
        <header className="panel__head">
          <div>
            <h2>新旧诊断对照</h2>
            <p>旧公式（100 − 平均权重×2.15 − 题量风险 + 复盘增益）得分 vs 新模型 C；解释「为什么推荐顺序变了」</p>
          </div>
          {snapshot.comparison.topN > 0 && (
            <div className="modeling-chip-row">
              <Badge tone="plain">前 {snapshot.comparison.topN} 重叠 {snapshot.comparison.topOverlap}/{snapshot.comparison.topN}</Badge>
              <Badge tone={snapshot.comparison.spearman != null && snapshot.comparison.spearman >= 0.6 ? 'success' : 'warning'}>
                Spearman ρ = {snapshot.comparison.spearman == null ? '—' : formatNumber(snapshot.comparison.spearman, 2)}
              </Badge>
            </div>
          )}
        </header>
        {snapshot.comparison.topN > 0 ? (
          <>
            <div className="oldnew-columns">
              <div>
                <h3>旧公式优先 TOP {snapshot.comparison.topN}</h3>
                <ol>
                  {snapshot.comparison.oldTop.map((key) => {
                    const row = snapshot.candidates.find((item) => item.key === key);
                    return (
                      <li key={key}>
                        <span>{subjectInfo(row?.subject).short} · {row?.name}</span>
                        <em>旧 {row?.oldScore ?? '—'} 分</em>
                      </li>
                    );
                  })}
                </ol>
              </div>
              <div>
                <h3>新模型优先 TOP {snapshot.comparison.topN}</h3>
                <ol>
                  {snapshot.comparison.newTop.map((key) => {
                    const row = snapshot.candidates.find((item) => item.key === key);
                    return (
                      <li key={key}>
                        <span>{subjectInfo(row?.subject).short} · {row?.name}</span>
                        <em>C = {row ? formatNumber(row.c, 3) : '—'}</em>
                      </li>
                    );
                  })}
                </ol>
              </div>
            </div>
            <div className="model-table-wrap">
              <table className="model-table">
                <thead>
                  <tr>
                    <th>知识点</th>
                    <th>旧公式得分</th>
                    <th>旧优先名次</th>
                    <th>新 C</th>
                    <th>新优先名次</th>
                    <th>名次变化</th>
                  </tr>
                </thead>
                <tbody>
                  {snapshot.comparison.rows.map((row) => (
                    <tr key={row.id}>
                      <td>{subjectInfo(row.subject).short} · {row.name}</td>
                      <td>{row.oldScore ?? '—'}</td>
                      <td>{row.oldRank}</td>
                      <td>{formatNumber(row.c, 3)}</td>
                      <td>{row.newRank}</td>
                      <td>{row.change === 0 ? '—' : row.change > 0 ? `↑ ${row.change}` : `↓ ${-row.change}`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="modeling-footnote modeling-footnote--pad">
              旧公式把题量当作风险、复盘次数当作加分；新模型把六项指标分开、组合赋权并只给相对优先级。
              ρ 越接近 1 说明两种排序越一致；出现差异时，可回到上表看是 exposure / urgency / stability 哪一项改变了位置。
            </p>
          </>
        ) : (
          <p className="muted panel-pad">至少需要 1 个有证据知识点才能做新旧对照；当前证据不足。</p>
        )}
      </section>
    </div>
  );
}
