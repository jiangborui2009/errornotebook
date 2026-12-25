import React, { useEffect, useMemo, useState } from 'react';
import Icon from '../components/Icon.jsx';
import { Badge, Button, EmptyState, PageHeader, ProgressBar, SubjectTabs } from '../components/ui.jsx';
import { Donut, HorizontalBars, RadarChart, TrendChart } from '../components/Charts.jsx';
import {
  autoWeakSummary,
  errorTypeStats,
  knowledgeStats,
  masteryLabel,
  masteryTone,
  overallStats,
  subjectStats,
  weeklyTrend,
} from '../lib/stats.js';
import { formatDate, subjectInfo } from '../lib/format.js';

export default function Analysis({ questions, settings, subjects: activeSubjects, preset, onAI, onOpen, onNavigate, onAdd }) {
  const [subject, setSubject] = useState(preset?.subject || 'all');

  useEffect(() => {
    if (preset?.subject) setSubject(preset.subject);
  }, [preset?.nonce, preset?.subject]);

  useEffect(() => {
    if (subject !== 'all' && activeSubjects?.length && !activeSubjects.some((s) => s.id === subject)) {
      setSubject('all');
    }
  }, [activeSubjects, subject]);

  const filtered = useMemo(
    () => (subject === 'all' ? questions : questions.filter((q) => q.subject === subject)),
    [questions, subject],
  );
  const subjects = useMemo(() => subjectStats(questions, activeSubjects), [questions, activeSubjects]);
  const allKnowledge = useMemo(() => knowledgeStats(filtered), [filtered]);
  const weak = allKnowledge.slice(0, 6);
  const summary = autoWeakSummary(filtered);
  const errors = errorTypeStats(filtered);
  const trend = weeklyTrend(filtered);
  const stats = overallStats(filtered);
  const overall = overallStats(questions);
  const scopeName = subject === 'all' ? '全科' : subjectInfo(subject).name;
  const radarItems = subjects.map((s) => ({ label: s.name, value: s.score ?? 0 }));
  const avgMastery = Math.round(
    subjects.filter((s) => s.score != null).reduce((sum, s) => sum + s.score, 0) /
      Math.max(1, subjects.filter((s) => s.score != null).length),
  );
  const reviewAccuracy = subject === 'all'
    ? overall.accuracy
    : (() => {
        const rows = filtered.flatMap((q) => q.reviewRecords || []);
        return rows.length ? Math.round((rows.filter((r) => r.result === 'good').length / rows.length) * 100) : null;
      })();
  const topError = errors[0];

  return (
    <div className="page analysis-page">
      <PageHeader
        eyebrow="薄弱分析 / 数据看板"
        title="把时间花在最该补的地方"
        description="掌握度由错题数量、难度、星级、错因与复盘结果量化，每次改动实时刷新。"
        actions={
          <>
            <Button variant="secondary" icon="sparkles" onClick={() => onAI('analysis', { focusSubject: subject })}>AI 深度诊断</Button>
            <Button icon="plus" onClick={onAdd}>录入错题</Button>
          </>
        }
      />

      <SubjectTabs value={subject} onChange={setSubject} counts={Object.fromEntries([['all', questions.length], ...subjects.map((s) => [s.id, s.count])])} subjects={activeSubjects} />

      <section className="analysis-hero">
        <div className="analysis-hero__main">
          <span className="eyebrow">{scopeName}自动诊断</span>
          <h2>{summary.headline}</h2>
          <p>{summary.text}</p>
          <div className="analysis-hero__tags">
            {summary.weak.map((w, i) => (
              <span key={w.id} className={i === 0 ? 'is-top' : ''}>
                <em>0{i + 1}</em>
                {subjectInfo(w.subject).name} · {w.name}
                <strong>{w.score}</strong>
              </span>
            ))}
            {!summary.weak.length && <span>录题后自动生成</span>}
          </div>
        </div>
        <div className="analysis-hero__kpis">
          <div><span>平均掌握度</span><strong>{avgMastery}<em>分</em></strong><small>{masteryLabel(avgMastery)}</small></div>
          <div>
            <span>复盘正确率</span>
            <strong>{reviewAccuracy == null ? '—' : reviewAccuracy}<em>{reviewAccuracy == null ? '' : '%'}</em></strong>
            <small>
              {stats.reviews
                ? `${stats.reviews} 次复盘 · 95% 区间 ${stats.accuracyInterval?.low ?? '—'}%–${stats.accuracyInterval?.high ?? '—'}%`
                : '还没有复盘记录'}
            </small>
          </div>
          <div><span>高频错因</span><strong className="analysis-hero__text">{topError?.name || '—'}</strong><small>{topError ? `占 ${topError.share}%` : '暂无数据'}</small></div>
        </div>
        <div className="analysis-hero__actions">
          <Button size="sm" icon="paper" onClick={() => onNavigate('paper')}>按薄弱点组卷</Button>
          <Button size="sm" variant="ghost" icon="review" onClick={() => onNavigate('review')}>去复盘</Button>
          <Button size="sm" variant="ghost" icon="target" onClick={() => onNavigate('modeling')}>模型中心</Button>
        </div>
      </section>

      <div className="analysis-grid">
        <section className="panel analysis-radar">
          <header className="panel__head">
            <div>
              <h2>科目掌握雷达</h2>
              <p>全科视角 · 数值越接近 100 越稳固</p>
            </div>
            <Badge tone="plain">实时</Badge>
          </header>
          <div className="analysis-radar__body">
            <RadarChart items={radarItems} size={420} />
          </div>
          <div className="analysis-radar__legend">
            {subjects.map((s) => (
              <button type="button" key={s.id} className={subject === s.id ? 'is-active' : ''} onClick={() => setSubject(s.id)}>
                <span style={{ background: s.color }} />
                {s.name}
                <strong className={`tone-${masteryTone(s.score)}`}>{s.score ?? '—'}</strong>
              </button>
            ))}
          </div>
          <div className="analysis-note">
            <Icon name="info" size={14} />
            掌握度 = 旧公式（100 − 平均错题权重 − 题量风险 + 复盘增益）；「证据不足」表示错题 &lt; 3 道且复盘 &lt; 2 次，不据此下强结论。
            v2 六指标 + AHP/熵权 + TOPSIS 见「模型中心 → 诊断 2.0」。
          </div>
        </section>

        <section className="panel ranking-panel">
          <header className="panel__head">
            <div>
              <h2>{scopeName}知识点优先级</h2>
              <p>按薄弱权重排序，前 3 个自动高亮</p>
            </div>
            <span className="rank-stamp">TOP 3</span>
          </header>
          {weak.length ? (
            <div className="ranking-list">
              {weak.map((item, index) => (
                <button
                  type="button"
                  key={item.id}
                  className={`ranking-item ${index < 3 ? 'is-top' : ''}`}
                  onClick={() => onNavigate('bank', { subject: item.subject, knowledge: item.id })}
                >
                  <span className="ranking-item__rank">{String(index + 1).padStart(2, '0')}</span>
                  <span className="ranking-item__body">
                    <span className="ranking-item__head">
                      <span className="ranking-item__subject" style={{ color: subjectInfo(item.subject).color }}>
                        {subjectInfo(item.subject).name}
                      </span>
                      <strong>{item.name}</strong>
                      <span className={`ranking-item__score tone-${masteryTone(item.score)}`}>{item.score}</span>
                    </span>
                    <span className="ranking-item__bar">
                      <ProgressBar value={item.score} tone={index === 0 ? 'accent' : 'ink'} height={5} />
                    </span>
                    <span className="ranking-item__meta">
                      <span>{item.count} 题</span>
                      <span>{item.errorTypes.join(' / ')}</span>
                      <span>{item.reviewed}/{item.count} 已复盘</span>
                      {item.reviews > 0 && (
                        <span title="95% Wilson 区间">
                          复盘 {item.good}/{item.reviews}
                          {item.accuracyInterval ? `（${item.accuracyInterval.low}–${item.accuracyInterval.high}%）` : ''}
                        </span>
                      )}
                      {item.evidence && !item.evidence.ok && <span className="evidence-chip">证据不足</span>}
                      <span className={`mastery-label tone-${masteryTone(item.score)}`}>{masteryLabel(item.score)}</span>
                    </span>
                  </span>
                  <Icon name="arrowRight" size={15} />
                </button>
              ))}
              <div className="ranking-foot">
                <span>掌握度低于 60 的模块应优先安排整块时间重学，而不是只刷题。</span>
                <Button size="sm" variant="ghost" onClick={() => onAI('analysis', { focusSubject: subject })}>
                  AI 解读
                </Button>
              </div>
            </div>
          ) : (
            <EmptyState
              compact
              icon="chart"
              title="暂无可分析的知识点"
              description="录入带知识点和错因的错题后，这里会自动排序。"
              action={<Button size="sm" variant="secondary" onClick={onAdd}>录入错题</Button>}
            />
          )}
        </section>

        <section className="panel error-panel">
          <header className="panel__head">
            <div>
              <h2>错因结构</h2>
              <p>{scopeName} · 共 {filtered.length} 题</p>
            </div>
          </header>
          {errors.length ? (
            <>
              <div className="error-panel__body">
                <Donut items={errors} size={172} centerLabel="错题" />
                <div className="error-legend">
                  {errors.map((e, i) => (
                    <div key={e.name}>
                      <span className="error-legend__dot" style={{ background: ['#B24A33', '#2E5E7E', '#9A682D', '#567544', '#655687', '#6F7D80'][i % 6] }} />
                      <span className="error-legend__name">{e.name}</span>
                      <span className="error-legend__count">{e.count}</span>
                      <em>{e.share}%</em>
                    </div>
                  ))}
                </div>
              </div>
              <div className="error-insight">
                <Icon name="brain" size={15} />
                <p>「{errors[0].name}」占比最高。{errors[0].name === '计算失误' || errors[0].name === '粗心' ? '建议在复盘时强制写出每一步，并做 10 分钟限时计算训练。' : errors[0].name === '审题错误' ? '建议先圈出题干限制词，再动笔列式。' : errors[0].name === '方法不会' ? '先补方法模型，再做题；同类题至少连续做对 2 道。' : '先回教材/笔记重建概念，再用判断题自检。'}</p>
              </div>
            </>
          ) : (
            <p className="muted panel-pad">暂无错因数据。</p>
          )}
        </section>

        <section className="panel subject-table-panel">
          <header className="panel__head">
            <div>
              <h2>科目数据明细</h2>
              <p>错题量、占比、掌握度与复盘正确率</p>
            </div>
            <span className="panel__head-note">点击行切换单科</span>
          </header>
          <div className="subject-table-wrap">
            <table className="subject-table">
              <thead>
                <tr>
                  <th>学科</th>
                  <th>错题数</th>
                  <th>占比</th>
                  <th>掌握度</th>
                  <th>待复盘</th>
                  <th>复盘正确率</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {subjects.map((s) => {
                  const acc = s.reviews ? Math.round((s.good / s.reviews) * 100) : null;
                  return (
                    <tr key={s.id} className={subject === s.id ? 'is-active' : ''} onClick={() => setSubject(subject === s.id ? 'all' : s.id)}>
                      <td>
                        <span className="subject-table__name">
                          <span style={{ background: s.color }}>{s.short}</span>
                          {s.name}
                        </span>
                      </td>
                      <td><strong>{s.count}</strong></td>
                      <td>{s.share}%</td>
                      <td>
                        <span className="subject-table__mastery">
                          <ProgressBar value={s.score ?? 0} tone={masteryTone(s.score) === 'danger' ? 'accent' : 'ink'} height={5} />
                          <strong className={`tone-${masteryTone(s.score)}`}>{s.score ?? '—'}</strong>
                        </span>
                      </td>
                      <td>{s.unreviewed}</td>
                      <td>
                        {acc == null ? '—' : (
                          <>
                            {acc}%
                            {s.accuracyInterval && (
                              <em className="ci-mini">95% {s.accuracyInterval.low}–{s.accuracyInterval.high}%</em>
                            )}
                          </>
                        )}
                      </td>
                      <td><Icon name="chevronRight" size={14} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel analysis-trend">
          <header className="panel__head">
            <div>
              <h2>阶段性进步趋势</h2>
              <p>{scopeName} · 近 8 周复盘正确率与新增错题</p>
            </div>
            <div className="trend-summary">
              <div><span>累计复盘</span><strong>{stats.reviews}</strong></div>
              <div><span>已掌握</span><strong>{stats.mastered}</strong></div>
            </div>
          </header>
          <TrendChart data={trend} height={240} />
        </section>

        <section className="panel knowledge-table-panel">
          <header className="panel__head">
            <div>
              <h2>知识点掌握清单</h2>
              <p>{scopeName} · 含错题数与最近复盘</p>
            </div>
          </header>
          {allKnowledge.length ? (
            <div className="knowledge-table">
              {allKnowledge.map((item) => (
                <button type="button" key={item.id} onClick={() => onNavigate('bank', { subject: item.subject, knowledge: item.id })}>
                  <span className="knowledge-table__subject" style={{ color: subjectInfo(item.subject).color }}>{subjectInfo(item.subject).short}</span>
                  <span className="knowledge-table__name">{item.name}</span>
                  <span className="knowledge-table__count">
                    {item.count} 题
                    {item.evidence && !item.evidence.ok && <span className="evidence-chip">证据不足</span>}
                  </span>
                  <span className="knowledge-table__bar"><ProgressBar value={item.score} tone={masteryTone(item.score) === 'danger' ? 'accent' : 'ink'} height={4} /></span>
                  <span className={`knowledge-table__score tone-${masteryTone(item.score)}`}>{item.score}</span>
                </button>
              ))}
            </div>
          ) : (
            <p className="muted panel-pad">暂无知识点数据。</p>
          )}
        </section>
      </div>

      <section className="analysis-ai-banner">
        <div className="analysis-ai-banner__icon"><Icon name="sparkles" size={22} /></div>
        <div>
          <h3>这些数据已经为 AI 分析准备好</h3>
          <p>包括学科、知识点、难度、错因、星级、复盘记录与趋势。接入模型后可生成诊断、计划与同类题，无需改代码。</p>
        </div>
        <Button variant="secondary" icon="sparkles" onClick={() => onAI('analysis', { focusSubject: subject })}>生成 AI 诊断</Button>
        <span className="analysis-ai-banner__date">数据更新于 {formatDate(new Date(), 'MM.DD HH:mm')}</span>
      </section>
    </div>
  );
}
