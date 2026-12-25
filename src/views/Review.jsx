import React, { useEffect, useMemo, useRef, useState } from 'react';
import Icon from '../components/Icon.jsx';
import { Badge, Button, DifficultyBadge, EmptyState, MasteryBadge, PageHeader, ProgressBar, Stars, SubjectMark } from '../components/ui.jsx';
import {
  dueQuestions,
  knowledgeStats,
  nextReviewDate,
  overallStats,
  upcomingQuestions,
} from '../lib/stats.js';
import { formatDate, knowledgeName, relativeDay, subjectInfo } from '../lib/format.js';
import { predictReviewProbability } from '../lib/modeling/predict.js';
import { wilsonPercent } from '../lib/modeling/metrics.js';
import CalibrationCard from '../components/modeling/CalibrationCard.jsx';

const RESULT_OPTIONS = [
  { id: 'bad', label: '未掌握', hint: '重新学一遍', icon: 'refresh', tone: 'bad' },
  { id: 'fuzzy', label: '仍模糊', hint: '短期再复盘', icon: 'alert', tone: 'fuzzy' },
  { id: 'good', label: '已掌握', hint: '拉长间隔', icon: 'checkCircle', tone: 'good' },
];

const MAX_SESSION = 10;

export default function Review({
  questions,
  focusId,
  sessionKey,
  onReview,
  onOpen,
  onAI,
  onNavigate,
  onAdd,
}) {
  const initialDue = useMemo(() => dueQuestions(questions), [questions]);
  const [sessionIds, setSessionIds] = useState([]);
  const [cursor, setCursor] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [note, setNote] = useState('');
  const [results, setResults] = useState([]);
  const [skipped, setSkipped] = useState([]);
  const [round, setRound] = useState(0);
  const [confidence, setConfidence] = useState(60);
  // 1.11：只有主动拖动滑块才算一次自评，避免默认值被当成用户判断污染自评对照数据
  const [confidenceTouched, setConfidenceTouched] = useState(false);
  // 1.11：当前题在「结果出现前」的模型预测 p_good（写入复盘记录用于样本外校准）
  const predictionRef = useRef(new Map());

  useEffect(() => {
    const due = dueQuestions(questions);
    let ids = due.map((q) => q.id);
    if (focusId) {
      ids = [focusId, ...ids.filter((id) => id !== focusId)];
    }
    setSessionIds(ids.slice(0, MAX_SESSION));
    setCursor(0);
    setRevealed(false);
    setNote('');
    setResults([]);
    setSkipped([]);
    setConfidence(60);
    setConfidenceTouched(false);
    predictionRef.current = new Map();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionKey, round]);

  const queue = sessionIds.map((id) => questions.find((q) => q.id === id)).filter(Boolean);
  const current = queue[cursor];
  const done = queue.length > 0 && cursor >= queue.length;
  const stats = overallStats(questions);
  const remainingDue = initialDue.length;
  const allDue = initialDue.length > sessionIds.length;
  const upcoming = upcomingQuestions(questions, 5);
  const reviewLog = questions
    .flatMap((q) => (q.reviewRecords || []).map((r) => ({ ...r, question: q })))
    .sort((a, b) => new Date(b.at) - new Date(a.at))
    .slice(0, 4);
  const focusQuestion = focusId ? questions.find((q) => q.id === focusId) : null;

  useEffect(() => {
    if (!current) return;
    if (!predictionRef.current.has(current.id)) {
      predictionRef.current.set(current.id, predictReviewProbability(current, questions, new Date()));
    }
  }, [current, questions, sessionKey, round]);

  function advance(result, id) {
    if (!id) return;
    const prediction =
      predictionRef.current.get(id) ||
      (current ? predictReviewProbability(current, questions, new Date()) : null);
    onReview(id, {
      result,
      note: note.trim(),
      predictedP: prediction?.p,
      predictedModel: prediction?.model || '',
      predictedAt: prediction?.predictedAt || new Date().toISOString(),
      confidenceP: confidenceTouched ? confidence / 100 : undefined,
    });
    setResults((prev) => [...prev, { id, result }]);
    setNote('');
    setRevealed(false);
    setConfidence(60);
    setConfidenceTouched(false);
    setCursor((n) => n + 1);
  }

  function skip() {
    if (!current) return;
    setSkipped((prev) => [...new Set([...prev, current.id])]);
    setNote('');
    setRevealed(false);
    setConfidence(60);
    setConfidenceTouched(false);
    setCursor((n) => n + 1);
  }

  function restart() {
    setRound((n) => n + 1);
  }

  const goodCount = results.filter((r) => r.result === 'good').length;
  const fuzzyCount = results.filter((r) => r.result === 'fuzzy').length;
  const badCount = results.filter((r) => r.result === 'bad').length;
  const roundInterval = wilsonPercent(goodCount, results.length);

  return (
    <div className="page review-page">
      <PageHeader
        eyebrow="复盘 / 二次复习"
        title="今日复盘"
        description="先独立重做，再对答案；用结果校准下一次复习间隔。"
        actions={
          <>
            <Button variant="secondary" icon="sparkles" onClick={() => onAI('plan')}>AI 生成复盘计划</Button>
            <Button icon="plus" onClick={onAdd}>补录错题</Button>
          </>
        }
      />

      <div className="review-layout">
        <section className="review-main">
          {!queue.length && (
            <div className="review-empty-card panel">
              <EmptyState
                icon="checkCircle"
                title="今天没有到期错题"
                description="系统会按星级和上次复盘结果安排下一次复习。你也可以从错题库自选题目重做。"
                action={
                  <div className="empty-actions">
                    <Button variant="secondary" icon="library" onClick={() => onNavigate('bank')}>去错题库选题</Button>
                    <Button icon="plus" onClick={onAdd}>录入新错题</Button>
                  </div>
                }
              />
            </div>
          )}

          {current && !done && (
            <article className="review-card panel">
              <header className="review-card__head">
                <div className="review-card__progress">
                  <span>本轮 {Math.min(cursor + 1, queue.length)} / {queue.length}</span>
                  <div className="review-progress"><span style={{ width: `${(cursor / queue.length) * 100}%` }} /></div>
                </div>
                <div className="review-card__head-actions">
                  <span className="review-due"><Icon name="clock" size={14} />到期</span>
                  {focusQuestion?.id === current.id && <Badge tone="plain">指定题目</Badge>}
                </div>
              </header>

              <div className="review-card__meta">
                <SubjectMark subject={current.subject} showName />
                <span>{knowledgeName(current.subject, current.knowledge)}</span>
                <DifficultyBadge level={current.difficulty} />
                <Badge tone="plain">{current.mistakeType}</Badge>
                <MasteryBadge value={current.mastery} />
                <Stars value={current.stars} readOnly size={14} />
                <span className="review-card__source">{current.source}</span>
              </div>

              <div className="review-question">
                <span className="review-question__label">题目</span>
                <div className="review-question__stem">{current.stem}</div>
                {current.image && (
                  <details className="review-image">
                    <summary>查看原题图片</summary>
                    <img src={current.image} alt="错题原图" />
                  </details>
                )}
              </div>

              {!revealed ? (
                <>
                  <div className="review-forecast">
                    <div className="review-forecast__head">
                      <span>先估一估：这次能独立做对的概率</span>
                      <strong>{confidenceTouched ? `${confidence}%` : '未自评'}</strong>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      step="5"
                      value={confidence}
                      onChange={(e) => {
                        setConfidence(Number(e.target.value));
                        setConfidenceTouched(true);
                      }}
                      aria-label="复盘前自评概率"
                    />
                    <p>
                      拖动滑块才算自评（不拖动不记录）。只用于模型校准、保存在本机；模型也在后台写下了自己的预测，结果出现前互不可见，
                      避免互相影响，也不影响复习安排。
                    </p>
                  </div>
                  <div className="review-reveal">
                    <div className="review-reveal__hint">
                      <Icon name="edit" size={18} />
                      <span>先在纸上独立重做一遍，再查看答案与错因。</span>
                    </div>
                    <Button icon="eye" onClick={() => setRevealed(true)}>做完，显示答案</Button>
                    <button type="button" className="skip-link" onClick={skip}>暂时跳过</button>
                  </div>
                </>
              ) : (
                <div className="review-answer">
                  <div className="review-answer__block review-answer__block--wrong">
                    <span>上次的错因</span>
                    <p>{current.wrongReason || '未填写个人错因'}</p>
                    {current.myAnswer && <p className="review-wrong-answer"><em>我的错误答案：</em>{current.myAnswer}</p>}
                  </div>
                  <div className="review-answer__grid">
                    <div className="review-answer__block">
                      <span>正确答案</span>
                      <p>{current.answer || '尚未填写答案'}</p>
                    </div>
                    <div className="review-answer__block">
                      <span>关键思路</span>
                      <p>{current.analysis || '尚未填写解析'}</p>
                    </div>
                  </div>
                  {current.analysisImage && (
                    <details className="review-image">
                      <summary>查看答案/解析原图</summary>
                      <img src={current.analysisImage} alt="答案与解析原图" />
                    </details>
                  )}
                  <div className="review-note">
                    <label htmlFor="review-note">复盘备注（选填）</label>
                    <textarea
                      id="review-note"
                      rows={2}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="这次卡在哪一步？下次要提醒自己什么？"
                    />
                  </div>
                  <div className="result-actions">
                    <span className="result-actions__label">这次真正掌握了吗？</span>
                    <div className="result-buttons">
                      {RESULT_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          className={`result-btn result-btn--${opt.tone}`}
                          onClick={() => advance(opt.id, current.id)}
                        >
                          <Icon name={opt.icon} size={18} />
                          <span><strong>{opt.label}</strong><em>{opt.hint}</em></span>
                        </button>
                      ))}
                    </div>
                    <p className="result-actions__tip">
                      结果会决定下次复习时间：已掌握 → 拉长间隔；仍模糊 → 短期回访；未掌握 → 明天重排。
                    </p>
                  </div>
                </div>
              )}

              <footer className="review-card__foot">
                <button type="button" className="text-action" onClick={() => onOpen(current)}>
                  <Icon name="file" size={15} /> 查看完整解析与历史记录
                </button>
                <span>按自己的真实掌握程度选择，不追求刷完。</span>
              </footer>
            </article>
          )}

          {queue.length > 0 && !done && (
            <section className="panel session-panel">
              <header className="panel__head">
                <div>
                  <h2>本轮队列</h2>
                  <p>{sessionIds.length} 道 · 完成 {results.length} 道 · 跳过 {skipped.length} 道</p>
                </div>
                <span className="session-panel__hint">按星级与逾期优先</span>
              </header>
              <div className="session-list">
                {queue.map((q, index) => {
                  const isDone = index < cursor;
                  const isCurrent = index === cursor;
                  const wasSkipped = skipped.includes(q.id);
                  return (
                    <button
                      type="button"
                      key={q.id}
                      className={`session-row ${isCurrent ? 'is-current' : ''} ${isDone ? 'is-done' : ''}`}
                      onClick={() => onOpen(q)}
                    >
                      <span className="session-row__no">
                        {isDone ? <Icon name="check" size={11} /> : String(index + 1).padStart(2, '0')}
                      </span>
                      <span className="session-row__body">
                        <span className="session-row__meta">
                          <span style={{ color: subjectInfo(q.subject).color }}>{subjectInfo(q.subject).name}</span>
                          <span>{knowledgeName(q.subject, q.knowledge)}</span>
                          <em>{q.stars}★</em>
                        </span>
                        <span className="session-row__stem">{q.stem}</span>
                      </span>
                      <span className={`session-row__state ${isCurrent ? 'is-current' : ''}`}>
                        {isCurrent ? '正在复盘' : isDone ? (wasSkipped ? '已跳过' : '已复盘') : '待复盘'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {done && queue.length > 0 && (
            <div className="review-complete panel">
              <div className="review-complete__mark"><Icon name="check" size={26} /></div>
              <span className="eyebrow">本轮完成</span>
              <h2>完成 {results.length} 道复盘</h2>
              <p>
                {goodCount} 道已掌握 · {fuzzyCount} 道仍模糊 · {badCount} 道未掌握
                {skipped.length ? ` · 跳过 ${skipped.length} 道` : ''}
              </p>
              <div className="review-complete__stats">
                <div>
                  <span>本轮正确率（n={results.length}）</span>
                  <strong>{results.length ? Math.round((goodCount / results.length) * 100) : 0}%</strong>
                  {roundInterval && <em className="review-ci">95% 区间 {roundInterval.low}%–{roundInterval.high}%</em>}
                </div>
                <div><span>累计复盘</span><strong>{stats.reviews} 次</strong></div>
                <div><span>待复盘</span><strong>{dueQuestions(questions).length} 题</strong></div>
              </div>
              <CalibrationCard questions={questions} onOpen={() => onNavigate('modeling')} />
              <div className="review-complete__actions">
                {dueQuestions(questions).length > 0 && <Button icon="refresh" onClick={restart}>再做一批</Button>}
                <Button variant="secondary" icon="paper" onClick={() => onNavigate('paper')}>按薄弱点组卷</Button>
                <Button variant="ghost" icon="home" onClick={() => onNavigate('dashboard')}>返回总览</Button>
              </div>
              <p className="review-complete__note">复盘结束后建议闭卷口述一次解题主线，再进入下一科。</p>
            </div>
          )}
        </section>

        <aside className="review-aside">
          <section className="panel review-summary">
            <header className="panel__head">
              <div><h2>今日进度</h2><p>按真实掌握度记录</p></div>
              <span className="mini-progress-ring" style={{ '--pct': `${queue.length ? (cursor / queue.length) * 100 : 0}%` }}>
                <strong>{cursor}</strong><em>/{queue.length || 0}</em>
              </span>
            </header>
            <div className="review-summary__bar">
              <ProgressBar value={queue.length ? (cursor / queue.length) * 100 : 0} tone="accent" height={6} />
            </div>
            <div className="review-summary__grid">
              <div><span>到期</span><strong>{remainingDue}</strong></div>
              <div><span>本轮已做</span><strong>{results.length}</strong></div>
              <div><span>全库掌握</span><strong>{stats.mastered}</strong></div>
            </div>
            {allDue && <div className="review-summary__note">本轮只排入 {MAX_SESSION} 题，剩余 {remainingDue - sessionIds.length} 道可下一批继续。</div>}
          </section>

          <section className="panel upcoming-panel">
            <header className="panel__head">
              <div><h2>接下来</h2><p>未来的复盘安排</p></div>
            </header>
            {upcoming.length ? (
              <div className="upcoming-list">
                {upcoming.map((q) => (
                  <button type="button" key={q.id} onClick={() => onOpen(q)}>
                    <span className="upcoming-list__date">{formatDate(q.nextAt, 'MM.DD')}</span>
                    <span className="upcoming-list__body">
                      <span style={{ color: subjectInfo(q.subject).color }}>{subjectInfo(q.subject).name} · {knowledgeName(q.subject, q.knowledge)}</span>
                      <em>{q.stars}★ · {q.mastery === 'mastered' ? '已掌握' : '仍模糊'}</em>
                    </span>
                    <Icon name="chevronRight" size={13} />
                  </button>
                ))}
              </div>
            ) : (
              <p className="muted panel-pad">完成复盘后，这里会显示下一轮安排。</p>
            )}
          </section>

          <section className="panel ai-plan-card">
            <div className="ai-plan-card__icon"><Icon name="sparkles" size={20} /></div>
            <h3>不知道先复盘哪科？</h3>
            <p>让 AI 根据你的错题分布、星级与逾期情况，生成 7 天可执行计划。</p>
            <Button size="sm" variant="secondary" icon="sparkles" onClick={() => onAI('plan')}>生成 AI 复盘计划</Button>
          </section>

          <section className="panel review-log">
            <header className="panel__head">
              <div><h2>最近复盘</h2><p>最新 4 条记录</p></div>
            </header>
            {reviewLog.length ? (
              <div className="review-log__list">
                {reviewLog.map((record) => (
                  <div className="review-log__item" key={record.id}>
                    <span className={`timeline-dot timeline-dot--${record.result}`} />
                    <div>
                      <strong>{record.question.stem.slice(0, 24)}…</strong>
                      <span>{relativeDay(record.at)} · {record.result === 'good' ? '已掌握' : record.result === 'fuzzy' ? '仍模糊' : '未掌握'}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted panel-pad">还没有复盘记录。</p>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
