import React, { useMemo, useState } from 'react';
import Icon from '../components/Icon.jsx';
import { Badge, Button, IconButton, PageHeader, ProgressBar } from '../components/ui.jsx';
import { checkinStats, monthCalendar, WEEKDAY_SHORT } from '../lib/checkins.js';

function Metric({ label, value, unit, note }) {
  return (
    <div className="checkin-metric">
      <span>{label}</span>
      <strong>{value ?? 0}<em>{unit}</em></strong>
      {note && <small>{note}</small>}
    </div>
  );
}

export default function Checkin({ questions = [], onAdd }) {
  const stats = useMemo(() => checkinStats(questions), [questions]);
  const [offset, setOffset] = useState(0);
  const now = new Date();
  const base = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const calendar = useMemo(
    () => monthCalendar(stats.days, base.getFullYear(), base.getMonth(), now),
    [stats.days, base.getFullYear(), base.getMonth(), now.getFullYear(), now.getMonth()],
  );
  const monthChecked = calendar.weeks.flat().filter((cell) => cell?.checked).length;
  const monthQuestions = calendar.weeks.flat().reduce((sum, cell) => sum + (cell?.count || 0), 0);
  const weekPercent = Math.round((stats.weekCount / stats.weekGoal) * 100);
  const nextMilestone = stats.nextMilestone;

  return (
    <div className="page checkin-page">
      <PageHeader
        eyebrow="录题即签到"
        title="学习签到"
        description="每天录入至少 1 道错题即自动签到。连续天数、周目标和里程碑都会随录题实时更新。"
        actions={<Button icon="plus" onClick={onAdd}>{stats.todayChecked ? '再录一道题' : '录入今天第一道'}</Button>}
      />

      <section className={`checkin-hero ${stats.todayChecked ? 'is-checked' : ''}`}>
        <div className="checkin-hero__main">
          <div className="checkin-flame" aria-hidden="true">
            <Icon name="flame" size={30} />
          </div>
          <div className="checkin-hero__copy">
            <div className="checkin-hero__eyebrow">
              <span>当前连续</span>
              <Badge tone={stats.todayChecked ? 'success' : 'warning'} icon={stats.todayChecked ? 'checkCircle' : 'clock'}>
                {stats.todayChecked ? '今日已签到' : '今日待签到'}
              </Badge>
            </div>
            <div className="checkin-hero__streak">
              <strong>{stats.currentStreak}</strong><em>天</em>
            </div>
            <p>{stats.message}</p>
            <div className="checkin-hero__actions">
              <Button icon={stats.todayChecked ? 'plus' : 'flame'} onClick={onAdd}>
                {stats.todayChecked ? '继续录题' : '去录题签到'}
              </Button>
              {nextMilestone && (
                <span className="checkin-hero__next">下一个里程碑：连续 {nextMilestone} 天</span>
              )}
            </div>
          </div>
        </div>
        <div className="checkin-hero__metrics">
          <Metric label="累计签到" value={stats.totalDays} unit="天" note={`累计录入 ${stats.totalQuestions} 道错题`} />
          <Metric label="最长连续" value={stats.longestStreak} unit="天" note={stats.longestStreak ? '历史最佳' : '从今天开始'} />
          <Metric label="本月签到" value={stats.monthDays} unit="天" note={`本月录入 ${stats.monthQuestions} 道`} />
          <Metric label="本周进度" value={stats.weekCount} unit={`/${stats.weekGoal} 天`} note={stats.weekCount >= stats.weekGoal ? '本周已达标' : '周一至周日'} />
        </div>
      </section>

      <div className="checkin-grid">
        <section className="panel checkin-calendar-panel">
          <header className="panel__head">
            <div>
              <h2>签到日历</h2>
              <p>{calendar.label} · 本月 {monthChecked} 天 / {monthQuestions} 道</p>
            </div>
            <div className="checkin-month-nav">
              <IconButton icon="arrowLeft" label="上个月" size={16} onClick={() => setOffset((value) => value - 1)} />
              <button type="button" className="checkin-month-label" onClick={() => setOffset(0)}>{calendar.label}</button>
              <IconButton icon="arrowRight" label="下个月" size={16} disabled={offset >= 0} onClick={() => setOffset((value) => Math.min(0, value + 1))} />
            </div>
          </header>
          <div className="checkin-calendar">
            {WEEKDAY_SHORT.map((label) => <span key={label} className="checkin-calendar__weekday">{label}</span>)}
            {calendar.weeks.flat().map((cell, index) => (
              cell ? (
                <div
                  key={cell.key}
                  className={`checkin-calendar__cell ${cell.checked ? 'is-checked' : ''} ${cell.isToday ? 'is-today' : ''}`}
                  title={cell.checked ? `${cell.key} · 录入 ${cell.count} 道` : `${cell.key} · 未签到`}
                >
                  <span className="checkin-calendar__day">{cell.day}</span>
                  {cell.checked && <span className="checkin-calendar__count">{cell.count}</span>}
                  {cell.isToday && <em className="checkin-calendar__today">今天</em>}
                </div>
              ) : <span key={`blank-${index}`} className="checkin-calendar__blank" />
            ))}
          </div>
          <div className="checkin-calendar__legend">
            <span><i className="is-checked" /> 已签到</span>
            <span><i className="is-today" /> 今天</span>
            <span>数字 = 当天录入错题数</span>
          </div>
        </section>

        <div className="checkin-side">
          <section className="panel checkin-week-panel">
            <header className="panel__head">
              <div>
                <h2>本周目标</h2>
                <p>每周录题 {stats.weekGoal} 天，保持手感</p>
              </div>
              <Badge tone={stats.weekCount >= stats.weekGoal ? 'success' : 'plain'}>
                {stats.weekCount}/{stats.weekGoal}
              </Badge>
            </header>
            <div className="checkin-week">
              {stats.week.map((day) => (
                <div key={day.key} className={`checkin-week__day ${day.checked ? 'is-checked' : ''} ${day.isToday ? 'is-today' : ''} ${day.isFuture ? 'is-future' : ''}`}>
                  <span>{day.label}</span>
                  <strong>{day.day}</strong>
                  <i>{day.checked ? day.count : ''}</i>
                </div>
              ))}
            </div>
            <div className="checkin-week__progress">
              <ProgressBar value={weekPercent} tone={stats.weekCount >= stats.weekGoal ? 'green' : 'accent'} height={6} />
              <span>{stats.weekCount >= stats.weekGoal ? '本周目标已完成，继续保持。' : `再坚持 ${stats.weekGoal - stats.weekCount} 天完成本周目标。`}</span>
            </div>
          </section>

          <section className="panel checkin-milestone-panel">
            <header className="panel__head">
              <div>
                <h2>连续里程碑</h2>
                <p>最长连续 {stats.longestStreak} 天</p>
              </div>
              <Icon name="target" size={18} />
            </header>
            <div className="checkin-milestones">
              {stats.milestones.map((milestone) => (
                <div key={milestone.days} className={`checkin-milestone ${milestone.achieved ? 'is-achieved' : ''} ${stats.nextMilestone === milestone.days ? 'is-next' : ''}`}>
                  <span className="checkin-milestone__badge">
                    {milestone.achieved ? <Icon name="check" size={13} /> : <Icon name="flame" size={13} />}
                  </span>
                  <strong>{milestone.days} 天</strong>
                  <small>{milestone.achieved ? '已点亮' : stats.nextMilestone === milestone.days ? '下一个' : '待解锁'}</small>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      <section className="checkin-note">
        <span><Icon name="info" size={15} /> 签到规则</span>
        <p>每天录入至少 1 道错题即自动签到；同一天录多道只记 1 天，但会累计题目数。连续天数按自然日计算，中断后从下一次录题重新开始。作文不计入录题签到。</p>
      </section>
    </div>
  );
}
