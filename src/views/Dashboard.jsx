import React from 'react';
import Icon from '../components/Icon.jsx';
import { Badge, Button, MasteryBadge, PageHeader, ProgressBar, Stars, SubjectMark } from '../components/ui.jsx';
import { RadarChart, TrendChart } from '../components/Charts.jsx';
import { CompactQuestion } from '../components/QuestionRow.jsx';
import {
  autoWeakSummary,
  dueQuestions,
  errorTypeStats,
  knowledgeStats,
  masteryTone,
  overallStats,
  subjectStats,
  weeklyTrend,
} from '../lib/stats.js';
import { daysToExam, formatDate, relativeDay, subjectInfo, truncate } from '../lib/format.js';
import { checkinStats } from '../lib/checkins.js';

function StatCard({ label, value, unit, note, icon, tone = 'default', onClick }) {
  return (
    <button type="button" className={`stat-card stat-card--${tone}`} onClick={onClick}>
      <div className="stat-card__top">
        <span>{label}</span>
        <span className="stat-card__icon"><Icon name={icon} size={17} /></span>
      </div>
      <div className="stat-card__value">
        {value ?? '—'}<em>{unit}</em>
      </div>
      <div className="stat-card__note">{note}</div>
    </button>
  );
}

export default function Dashboard({ questions, settings, subjects: activeSubjects, onAdd, onNavigate, onOpen, onStartReview, onAI }) {
  const stats = overallStats(questions);
  const subjects = subjectStats(questions, activeSubjects);
  const weak = knowledgeStats(questions).slice(0, 3);
  const due = dueQuestions(questions);
  const errors = errorTypeStats(questions);
  const trend = weeklyTrend(questions);
  const summary = autoWeakSummary(questions);
  const checkin = checkinStats(questions);
  const days = daysToExam(settings.profile.examDate);
  const recent = [...questions].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 4);
  const todayDueHigh = due.filter((q) => q.stars >= 4).length;
  const reviewsThisWeek = trend[trend.length - 1]?.reviews || 0;
  const avgMastery = Math.round(
    subjects.filter((s) => s.score != null).reduce((sum, s) => sum + s.score, 0) /
      Math.max(1, subjects.filter((s) => s.score != null).length),
  );
  const radarItems = subjects.map((s) => ({ label: s.name, value: s.score ?? 0 }));
  const name = settings.profile.name?.trim() || '同学';

  const hour = new Date().getHours();
  const greeting = hour < 6 ? '夜深了' : hour < 11 ? '早上好' : hour < 14 ? '中午好' : hour < 18 ? '下午好' : '晚上好';

  return (
    <div className="page dashboard">
      <PageHeader
        eyebrow={days != null && days >= 0 ? `${settings.profile.examDate?.slice(0, 4)} 高考 · D-${days}` : '高三全科'}
        title={`${greeting}，${name}`}
        description={stats.due ? `今天有 ${stats.due} 道错题到期，其中 ${todayDueHigh} 道是 4–5 星高频错题。先复盘，再刷新题。` : '今日没有到期错题，可以组一份薄弱点专项卷，或补录最近做错的题。'}
        actions={
          <>
            <Button variant="secondary" icon="paper" onClick={() => onNavigate('paper')}>组卷打印</Button>
            <Button icon="plus" onClick={onAdd}>录入错题</Button>
          </>
        }
      />

      <button type="button" className="checkin-strip" onClick={() => onNavigate('checkin')}>
        <span className="checkin-strip__icon"><Icon name="flame" size={19} /></span>
        <span className="checkin-strip__main">
          <strong>{checkin.currentStreak ? `连续录题 ${checkin.currentStreak} 天` : '今天开始签到'}</strong>
          <em>
            {checkin.todayChecked
              ? `今天已录 ${checkin.todayCount} 道题 · 本周 ${checkin.weekCount}/${checkin.weekGoal} 天`
              : '录入 1 道错题，点亮今天；录题即签到'}
          </em>
        </span>
        <span className="checkin-strip__goal">
          <span>本周目标</span>
          <strong>{checkin.weekCount}/{checkin.weekGoal}</strong>
        </span>
        <span className="checkin-strip__cta">{checkin.todayChecked ? '查看签到' : '去签到'} <Icon name="arrowRight" size={14} /></span>
      </button>

      <div className="stat-grid">
        <StatCard
          label="错题总量"
          value={stats.total}
          unit="题"
          note={stats.newThisWeek ? `本周新增 ${stats.newThisWeek} 题` : '本周暂无新增'}
          icon="library"
          onClick={() => onNavigate('bank')}
        />
        <StatCard
          label="今日待复盘"
          value={stats.due}
          unit="题"
          note={todayDueHigh ? `含 ${todayDueHigh} 道高频错题` : stats.due ? '按星级间隔排期' : '今日队列已清空'}
          icon="review"
          tone={stats.due ? 'accent' : 'default'}
          onClick={() => onNavigate('review')}
        />
        <StatCard
          label="复盘正确率"
          value={stats.accuracy == null ? '—' : stats.accuracy}
          unit={stats.accuracy == null ? '' : '%'}
          note={stats.reviews ? `n=${stats.reviews} · 95% 区间 ${stats.accuracyInterval?.low ?? '—'}%–${stats.accuracyInterval?.high ?? '—'}%` : '还没有复盘记录'}
          icon="target"
          onClick={() => onNavigate('analysis')}
        />
        <StatCard
          label="已掌握"
          value={stats.mastered}
          unit="题"
          note={`覆盖 ${subjects.filter((s) => s.count).length} 个学科 · 平均掌握 ${avgMastery} 分`}
          icon="checkCircle"
          onClick={() => onNavigate('analysis')}
        />
      </div>

      <div className="dash-grid">
        <section className="panel radar-panel">
          <header className="panel__head">
            <div>
              <h2>科目掌握雷达</h2>
              <p>错题权重 + 复盘状态实时计算</p>
            </div>
            <button type="button" className="link-action" onClick={() => onNavigate('analysis')}>
              详细分析 <Icon name="arrowRight" size={14} />
            </button>
          </header>
          <div className="radar-panel__body">
            <RadarChart items={radarItems} size={330} />
            <div className="radar-panel__legend">
              {subjects.map((s) => (
                <button key={s.id} type="button" onClick={() => onNavigate('analysis', { subject: s.id })}>
                  <span className="radar-legend__dot" style={{ background: s.color }} />
                  <span className="radar-legend__name">{s.name}</span>
                  <span className={`radar-legend__score tone-${masteryTone(s.score)}`}>{s.score ?? '—'}</span>
                  <span className="radar-legend__count">{s.count} 题</span>
                </button>
              ))}
            </div>
          </div>
          <div className="radar-panel__foot">
            <span><i className="dot-strong" /> 最弱科目</span>
            <strong>{subjects.filter((s) => s.score != null).sort((a, b) => a.score - b.score)[0]?.name || '待诊断'}</strong>
            <span className="muted">掌握度按错题数、难度、星级与复盘结果量化</span>
          </div>
        </section>

        <section className="panel weak-panel">
          <header className="panel__head">
            <div>
              <h2>最该补的漏洞</h2>
              <p>自动高亮最弱 TOP 3</p>
            </div>
            <span className="rank-stamp">TOP 3</span>
          </header>
          <div className="weak-list">
            {weak.length ? weak.map((item, index) => (
              <button key={item.id} type="button" className="weak-item" onClick={() => onNavigate('bank', { subject: item.subject, knowledge: item.id })}>
                <span className={`weak-item__rank weak-item__rank--${index + 1}`}>{String(index + 1).padStart(2, '0')}</span>
                <div className="weak-item__body">
                  <div className="weak-item__top">
                    <span className="weak-item__subject" style={{ color: subjectInfo(item.subject).color }}>
                      {subjectInfo(item.subject).name}
                    </span>
                    <strong>{item.name}</strong>
                    <span className={`weak-item__score tone-${masteryTone(item.score)}`}>{item.score}</span>
                    {item.evidence && !item.evidence.ok && <span className="evidence-chip">证据不足</span>}
                  </div>
                  <div className="weak-item__bar">
                    <ProgressBar value={item.score} tone={index === 0 ? 'accent' : 'ink'} height={5} />
                  </div>
                  <div className="weak-item__meta">
                    <span>{item.count} 道错题</span>
                    <span>{item.reviews ? `复盘 ${item.good}/${item.reviews}` : '未复盘'}</span>
                    {item.accuracyInterval && <span>正确率 {item.accuracyInterval.rate}%（{item.accuracyInterval.low}–{item.accuracyInterval.high}%）</span>}
                    {!item.accuracyInterval && <span>{item.errorTypes.slice(0, 2).join(' / ')}</span>}
                  </div>
                </div>
              </button>
            )) : (
              <div className="weak-empty">
                <Icon name="chart" size={24} />
                <p>录入错题后自动定位薄弱点</p>
              </div>
            )}
          </div>
          <div className="weak-summary">
            <div className="weak-summary__label"><Icon name="brain" size={15} /> 自动薄弱总结</div>
            <p>{summary.text}</p>
            {errors[0] && (
              <div className="error-chips">
                {errors.slice(0, 3).map((e) => <span key={e.name}>{e.name} {e.share}%</span>)}
              </div>
            )}
          </div>
          <button type="button" className="ai-cta" onClick={() => onAI('analysis')}>
            <Icon name="sparkles" size={16} />
            <span>用 AI 深入分析薄弱点</span>
            <Icon name="arrowRight" size={14} />
          </button>
        </section>

        <section className="panel due-panel">
          <header className="panel__head">
            <div>
              <h2>今日复盘</h2>
              <p>{due.length ? `${due.length} 道到期` : '暂无到期'}</p>
            </div>
            <span className={`due-badge ${due.length ? 'is-due' : ''}`}>{due.length}</span>
          </header>
          {due.length ? (
            <div className="due-list">
              {due.slice(0, 4).map((q, i) => (
                <button type="button" key={q.id} className="due-item" onClick={() => onOpen(q)}>
                  <span className="due-item__no">{String(i + 1).padStart(2, '0')}</span>
                  <span className="due-item__body">
                    <span className="due-item__meta">
                      <span style={{ color: subjectInfo(q.subject).color }}>{subjectInfo(q.subject).name}</span>
                      <span>{relativeDay(q.lastReviewedAt)}</span>
                    </span>
                    <span className="due-item__stem">{truncate(q.stem, 40)}</span>
                  </span>
                  <span className="due-item__stars">{q.stars}★</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="due-empty">
              <div className="due-empty__mark"><Icon name="check" size={20} /></div>
              <p>到期队列已清空</p>
              <span>可以补录新错题，或自选题目重做。</span>
            </div>
          )}
          <div className="due-foot">
            <div className="due-foot__hint">
              <Icon name="clock" size={14} />
              {due.length ? `建议先做 ${Math.min(6, due.length)} 题` : '下次到期会自动提醒'}
            </div>
            <Button size="sm" variant={due.length ? 'primary' : 'secondary'} iconRight="arrowRight" onClick={() => due.length ? onStartReview() : onNavigate('bank')}>
              {due.length ? '开始复盘' : '浏览错题库'}
            </Button>
          </div>
        </section>

        <section className="panel trend-panel">
          <header className="panel__head">
            <div>
              <h2>复盘趋势</h2>
              <p>近 8 周 · 正确率与新增错题</p>
            </div>
            <div className="head-stat">
              <span>本周复盘</span>
              <strong>{reviewsThisWeek}<em>次</em></strong>
            </div>
          </header>
          <TrendChart data={trend} height={224} />
        </section>

        <section className="panel recent-panel">
          <header className="panel__head">
            <div>
              <h2>最近录入</h2>
              <p>按录入时间排序</p>
            </div>
            <button type="button" className="link-action" onClick={() => onNavigate('bank')}>
              全部错题 <Icon name="arrowRight" size={14} />
            </button>
          </header>
          <div className="recent-list">
            {recent.map((q, i) => (
              <button type="button" className="recent-item" key={q.id} onClick={() => onOpen(q)}>
                <span className="recent-item__no">{String(i + 1).padStart(2, '0')}</span>
                <span className="recent-item__body">
                  <span className="recent-item__meta">
                    <span style={{ color: subjectInfo(q.subject).color }}>{subjectInfo(q.subject).name}</span>
                    <span>{relativeDay(q.createdAt)}</span>
                    <MasteryBadge value={q.mastery} />
                  </span>
                  <span className="recent-item__stem">{truncate(q.stem, 52)}</span>
                </span>
                <Icon name="chevronRight" size={15} />
              </button>
            ))}
            {!recent.length && <p className="muted">还没有错题，点击右上角录入第一道。</p>}
          </div>
        </section>

        <section className="focus-strip">
          <div className="focus-strip__left">
            <span className="focus-strip__label">今日建议</span>
            <p>
              {weak.length
                ? <>先复盘「{weak[0].name}」的 4–5 星错题，再抽 2 道同类题验证迁移。 </>
                : '先录入最近一次考试的错题，系统会自动生成薄弱点分析。'}
              {stats.accuracy != null && stats.accuracy < 60 ? '最近复盘正确率偏低，建议缩短单次题量、口述解题步骤。' : ''}
            </p>
          </div>
          <div className="focus-strip__actions">
            <Button size="sm" variant="ghost" icon="sparkles" onClick={() => onAI('plan')}>生成 7 天计划</Button>
            <Button size="sm" variant="secondary" icon="paper" onClick={() => onNavigate('paper')}>按薄弱点组卷</Button>
          </div>
        </section>
      </div>
    </div>
  );
}
