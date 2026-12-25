import React, { useEffect, useMemo, useState } from 'react';
import Icon from '../components/Icon.jsx';
import {
  Badge,
  Button,
  DifficultyBadge,
  EmptyState,
  Field,
  IconButton,
  Modal,
  PageHeader,
  Segmented,
  Stars,
  SubjectDot,
  Switch,
} from '../components/ui.jsx';
import PaperDocument from '../components/PaperDocument.jsx';
import { DIFFICULTY, ERROR_TYPES, STAR_LABELS, SUBJECTS } from '../data/taxonomy.js';
import { knowledgeName, subjectInfo, truncate, formatDate } from '../lib/format.js';
import { filteredQuestions, knowledgeOptions } from '../lib/stats.js';

const STYLE_OPTIONS = [
  { id: 'questions', name: '只出题', desc: '只保留题干与答题空间，不含答案', icon: 'edit' },
  { id: 'full', name: '题目 + 解析', desc: '题目后附答案与解析，适合自测后订正', icon: 'book' },
  { id: 'review', name: '只错因复盘', desc: '题目 + 我的错因 + 正确思路，专攻二次复盘', icon: 'target' },
];

const DEFAULT_PICKER_FILTERS = {
  subject: 'all',
  knowledge: 'all',
  difficulty: 'all',
  mistakeType: 'all',
  stars: 'all',
  time: 'all',
  status: 'all',
  query: '',
  // 1.12+ 选题默认按最新录入排序，找刚录的错题不用再翻页
  sort: 'newest',
};

const STATUS_LABELS = { due: '今日到期', new: '从未复盘', mastered: '已掌握', favorite: '已收藏' };
const QUICK_STATUS = [
  { id: 'new', label: '未复盘' },
  { id: 'due', label: '今日到期' },
  { id: 'favorite', label: '已收藏' },
];
const QUICK_TIME = ['all', '7', '30', '90'];

function entryTimeLabel(input) {
  if (!input) return '';
  const date = new Date(input);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const pad = (n) => String(n).padStart(2, '0');
  if (date.toDateString() === now.toDateString()) return `今天 ${pad(date.getHours())}:${pad(date.getMinutes())}`;
  if (date.toDateString() === yesterday.toDateString()) return '昨天';
  const prefix = date.getFullYear() === now.getFullYear() ? '' : `${date.getFullYear()}.`;
  return `${prefix}${pad(date.getMonth() + 1)}.${pad(date.getDate())}`;
}

function reviewState(q) {
  if (!q.reviewCount) return { label: '未复盘', tone: 'is-new' };
  if (q.mastery === 'mastered') return { label: '已掌握', tone: 'is-mastered' };
  return { label: '待巩固', tone: 'is-shaky' };
}

export default function PaperBuilder({
  questions,
  subjects,
  paperIds,
  paperSettings,
  onTogglePaper,
  onClearPaper,
  onUpdatePaperSettings,
  onReorderPaper,
  onPrint,
  onAdd,
  onOpen,
}) {
  const [filters, setFilters] = useState({ ...DEFAULT_PICKER_FILTERS });
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [mobileSettings, setMobileSettings] = useState(false);

  useEffect(() => {
    document.body.classList.toggle('paper-settings-open', mobileSettings);
    return () => document.body.classList.remove('paper-settings-open');
  }, [mobileSettings]);

  const selected = useMemo(
    () => paperIds.map((id) => questions.find((q) => q.id === id)).filter(Boolean),
    [paperIds, questions],
  );
  // 复用错题库的筛选/排序口径：可按录入时间、知识点、错因、星级、复盘状态过滤
  const list = useMemo(() => filteredQuestions(questions, filters), [questions, filters]);
  const knowledgeList = useMemo(() => knowledgeOptions(questions, filters.subject), [questions, filters.subject]);
  const moreActive = ['knowledge', 'difficulty', 'mistakeType', 'stars'].filter((key) => filters[key] !== 'all').length;
  const allVisibleSelected = list.length > 0 && list.every((q) => paperIds.includes(q.id));

  const chips = [];
  if (filters.knowledge !== 'all') {
    const item = knowledgeList.find((entry) => entry.id === filters.knowledge);
    chips.push({ key: 'knowledge', label: item ? item.name : filters.knowledge });
  }
  if (filters.difficulty !== 'all') chips.push({ key: 'difficulty', label: `难度 ${DIFFICULTY[filters.difficulty]?.name || filters.difficulty}` });
  if (filters.mistakeType !== 'all') chips.push({ key: 'mistakeType', label: `错因 ${filters.mistakeType}` });
  if (filters.stars !== 'all') chips.push({ key: 'stars', label: `${filters.stars} 星及以上` });
  if (filters.time !== 'all') chips.push({ key: 'time', label: `近 ${filters.time} 天录入` });
  if (filters.status !== 'all') chips.push({ key: 'status', label: STATUS_LABELS[filters.status] || filters.status });

  function setFilter(key, value) {
    setFilters((prev) => ({
      ...prev,
      [key]: value,
      ...(key === 'subject' ? { knowledge: 'all' } : {}),
    }));
  }

  function clearFilters() {
    setFilters({ ...DEFAULT_PICKER_FILTERS });
  }

  function toggleSelectAll() {
    if (!list.length) return;
    if (allVisibleSelected) {
      list.forEach((q) => paperIds.includes(q.id) && onTogglePaper(q.id));
    } else {
      list.forEach((q) => !paperIds.includes(q.id) && onTogglePaper(q.id));
    }
  }

  function sortSelectedByEntry() {
    if (selected.length < 2) return;
    const ordered = [...selected]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((q) => q.id);
    onReorderPaper(ordered);
  }

  function update(key, value) {
    onUpdatePaperSettings({ [key]: value });
  }

  function move(index, dir) {
    const next = [...paperIds];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    onReorderPaper(next);
  }

  function printNow() {
    if (!selected.length) return;
    setPreviewOpen(false);
    setTimeout(onPrint, 120);
  }

  return (
    <div className="page paper-page">
      <PageHeader
        eyebrow="组卷 / 打印"
        title="自由组卷"
        description="按薄弱点挑题，选择版式，A4 自动分页；打印时可另存为 PDF。"
        actions={
          <>
            {paperIds.length > 0 && <Button variant="ghost" icon="trash" onClick={onClearPaper}>清空</Button>}
            <Button variant="secondary" icon="eye" onClick={() => setPreviewOpen(true)} disabled={!selected.length}>预览</Button>
            <Button icon="printer" onClick={printNow} disabled={!selected.length}>打印 / 导出 PDF</Button>
          </>
        }
      />

      <div className="build-steps">
        <div className={`build-step ${selected.length ? 'is-done' : 'is-active'}`}>
          <span>1</span>
          <div><strong>选题</strong><em>{selected.length ? `已选 ${selected.length} 题` : '勾选错题加入组卷'}</em></div>
        </div>
        <i />
        <div className={`build-step ${selected.length ? 'is-active' : ''}`}>
          <span>2</span>
          <div><strong>排版</strong><em>三种版式与答题空间</em></div>
        </div>
        <i />
        <div className="build-step">
          <span>3</span>
          <div><strong>输出</strong><em>A4 打印 / PDF</em></div>
        </div>
        <div className="build-steps__meta">A4 · 自动分页</div>
      </div>

      <div className="paper-layout">
        <section className="panel paper-selector">
          <header className="paper-selector__head">
            <div>
              <h2>从错题库选题</h2>
              <p>
                共 {questions.length} 道
                {list.length !== questions.length ? ` · 当前命中 ${list.length} 道` : ''}
                ，已选 {selected.length} 道
              </p>
            </div>
            {list.length > 0 && (
              <button type="button" className="link-action" onClick={toggleSelectAll}>
                {allVisibleSelected ? `取消当前（${list.length}）` : `全选当前（${list.length}）`}
              </button>
            )}
          </header>
          <div className="picker-filters">
            <SubjectTabsCompact value={filters.subject} onChange={(v) => setFilter('subject', v)} questions={questions} subjects={subjects} />
            <div className="picker-filters__row">
              <label className="search-field search-field--sm">
                <Icon name="search" size={15} />
                <input
                  value={filters.query}
                  onChange={(e) => setFilter('query', e.target.value)}
                  placeholder="搜索题目 / 错因 / 标签"
                />
                {filters.query && (
                  <button type="button" onClick={() => setFilter('query', '')} aria-label="清空搜索">
                    <Icon name="close" size={13} />
                  </button>
                )}
              </label>
              <select
                className="picker-sort"
                value={filters.sort}
                onChange={(e) => setFilter('sort', e.target.value)}
                aria-label="排序方式"
                title="排序方式"
              >
                <option value="newest">最新录入</option>
                <option value="oldest">最早录入</option>
                <option value="priority">重要度优先</option>
                <option value="difficulty">难度优先</option>
                <option value="unreviewed">待复盘优先</option>
              </select>
              <button
                type="button"
                className={`filter-toggle picker-filter-toggle ${showMoreFilters || moreActive ? 'is-active' : ''}`}
                onClick={() => setShowMoreFilters((v) => !v)}
                aria-expanded={showMoreFilters}
              >
                <Icon name="filter" size={15} />
                筛选
                {moreActive > 0 && <span>{moreActive}</span>}
              </button>
            </div>
            <div className="picker-quick" role="group" aria-label="快捷筛选">
              <span className="picker-quick__label">录入时间</span>
              {QUICK_TIME.map((value) => (
                <button
                  key={value}
                  type="button"
                  className={`picker-chip ${filters.time === value ? 'is-active' : ''}`}
                  onClick={() => setFilter('time', value)}
                >
                  {value === 'all' ? '全部' : `近 ${value} 天`}
                </button>
              ))}
              <i className="picker-quick__sep" aria-hidden="true" />
              {QUICK_STATUS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`picker-chip ${filters.status === item.id ? 'is-active' : ''}`}
                  onClick={() => setFilter('status', filters.status === item.id ? 'all' : item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            {showMoreFilters && (
              <div className="picker-more">
                <div className="filter-panel__grid picker-more__grid">
                  <Field label="知识点">
                    <select value={filters.knowledge} onChange={(e) => setFilter('knowledge', e.target.value)}>
                      <option value="all">全部知识点</option>
                      {knowledgeList.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
                    </select>
                  </Field>
                  <Field label="难度">
                    <select value={filters.difficulty} onChange={(e) => setFilter('difficulty', e.target.value)}>
                      <option value="all">全部难度</option>
                      {[1, 2, 3, 4, 5].map((d) => <option key={d} value={d}>D{d} · {DIFFICULTY[d].name}</option>)}
                    </select>
                  </Field>
                  <Field label="错误类型">
                    <select value={filters.mistakeType} onChange={(e) => setFilter('mistakeType', e.target.value)}>
                      <option value="all">全部错因</option>
                      {ERROR_TYPES.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
                    </select>
                  </Field>
                  <Field label="星级">
                    <select value={filters.stars} onChange={(e) => setFilter('stars', e.target.value)}>
                      <option value="all">全部星级</option>
                      {[5, 4, 3, 2, 1].map((s) => <option key={s} value={s}>{s} 星及以上 · {STAR_LABELS[s]}</option>)}
                    </select>
                  </Field>
                </div>
                <div className="picker-more__actions">
                  <Button variant="ghost" size="sm" onClick={clearFilters}>重置全部筛选</Button>
                  <Button variant="secondary" size="sm" onClick={() => setShowMoreFilters(false)}>收起</Button>
                </div>
              </div>
            )}
            {(chips.length > 0 || filters.query) && (
              <div className="picker-chips">
                <span>已筛选</span>
                {filters.query && (
                  <button type="button" onClick={() => setFilter('query', '')}>
                    搜索 “{filters.query}” <Icon name="close" size={11} />
                  </button>
                )}
                {chips.map((chip) => (
                  <button type="button" key={chip.key} onClick={() => setFilter(chip.key, 'all')}>
                    {chip.label} <Icon name="close" size={11} />
                  </button>
                ))}
                <button type="button" className="picker-chips__clear" onClick={clearFilters}>清除全部</button>
              </div>
            )}
          </div>

          <div className="picker-list">
            {list.map((q) => {
              const checked = paperIds.includes(q.id);
              const subject = subjectInfo(q.subject);
              const state = reviewState(q);
              return (
                <article key={q.id} className={`picker-row ${checked ? 'is-selected' : ''}`}>
                  <label className="check">
                    <input type="checkbox" checked={checked} onChange={() => onTogglePaper(q.id)} />
                    <span className="check__box"><Icon name="check" size={12} strokeWidth={2.5} /></span>
                  </label>
                  <div className="picker-row__body">
                    <div className="picker-row__meta">
                      <span style={{ color: subject.color }}><SubjectDot subject={q.subject} />{subject.name}</span>
                      <span>{knowledgeName(q.subject, q.knowledge)}</span>
                      <DifficultyBadge level={q.difficulty} compact />
                      <span className="picker-row__stars">{q.stars}★</span>
                      <span className="picker-row__time" title={`录入于 ${formatDate(q.createdAt, 'YYYY.MM.DD HH:mm')}`}>
                        <Icon name="clock" size={11} />{entryTimeLabel(q.createdAt)}
                      </span>
                      <span className={`picker-row__state ${state.tone}`}>{state.label}</span>
                    </div>
                    <p>{truncate(q.stem, 105)}</p>
                    {(q.source || q.tags?.length > 0) && (
                      <div className="picker-row__foot">
                        {q.source && <span className="picker-row__source">{truncate(q.source, 26)}</span>}
                        {q.tags?.slice(0, 3).map((tag) => (
                          <span className="tag tag--tiny" key={tag}>#{tag}</span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="picker-row__aside">
                    <span className="picker-row__error">{q.mistakeType}</span>
                    <button
                      type="button"
                      className="picker-row__open"
                      onClick={() => onOpen?.(q)}
                      title="查看题目详情（不离开选题）"
                      aria-label="查看题目详情"
                    >
                      <Icon name="chevronRight" size={14} />
                    </button>
                  </div>
                </article>
              );
            })}
            {!list.length && (
              <EmptyState
                compact
                icon="search"
                title={questions.length ? '没有匹配的错题' : '错题库还是空的'}
                description={questions.length ? '放宽筛选条件，或清除时间/状态快捷筛选再试。' : '先录入一道错题，再回来组卷。'}
                action={questions.length
                  ? <Button size="sm" variant="secondary" onClick={clearFilters}>清除筛选</Button>
                  : <Button size="sm" variant="secondary" onClick={onAdd}>录入错题</Button>}
              />
            )}
          </div>
        </section>

        <aside className={`paper-config ${mobileSettings ? 'is-open' : ''}`}>
          <div className="paper-config__head">
            <div>
              <h2>试卷设置</h2>
              <p>实时生效 · 自动保存</p>
            </div>
            <span className="paper-config__count">{selected.length}<em>题</em></span>
            <IconButton className="paper-config__close" icon="close" label="关闭设置" onClick={() => setMobileSettings(false)} />
          </div>

          <div className="paper-config__scroll">
            <Field label="试卷标题">
              <input
                type="text"
                value={paperSettings.title}
                onChange={(e) => update('title', e.target.value)}
                placeholder="高三错题重组卷"
              />
            </Field>
            <Field label="副标题" hint="选填">
              <input
                type="text"
                value={paperSettings.subtitle}
                onChange={(e) => update('subtitle', e.target.value)}
                placeholder="如：数学 · 函数与导数专项"
              />
            </Field>

            <Field label="输出格式">
              <div className="style-options">
                {STYLE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`style-option ${paperSettings.style === opt.id ? 'is-active' : ''}`}
                    onClick={() => update('style', opt.id)}
                  >
                    <span className="style-option__icon"><Icon name={opt.icon} size={17} /></span>
                    <span className="style-option__body">
                      <strong>{opt.name}</strong>
                      <em>{opt.desc}</em>
                    </span>
                    <span className="style-option__radio" />
                  </button>
                ))}
              </div>
            </Field>

            <div className="config-switches">
              <Switch
                checked={paperSettings.showMeta}
                onChange={(v) => update('showMeta', v)}
                label="显示知识点标签"
                description="题号后显示学科、知识点与难度"
              />
              <Switch
                checked={paperSettings.answerSpace}
                onChange={(v) => update('answerSpace', v)}
                label="留答题空间"
                description="按难度预留不同高度的答题区"
                disabled={paperSettings.style === 'review'}
              />
              <Switch
                checked={paperSettings.showWrongReason}
                onChange={(v) => update('showWrongReason', v)}
                label="解析中附原错因"
                description="仅“题目 + 解析”版式生效"
                disabled={paperSettings.style !== 'full'}
              />
            </div>

            <div className="selected-box">
              <div className="selected-box__head">
                <span>已选题目</span>
                <span className="selected-box__tools">
                  {selected.length > 1 && (
                    <button
                      type="button"
                      className="selected-box__sort"
                      onClick={sortSelectedByEntry}
                      title="按录入时间从新到旧重排试卷题目顺序"
                    >
                      按录入时间排
                    </button>
                  )}
                  <span>{selected.length}</span>
                </span>
              </div>
              {selected.length ? (
                <ol className="selected-list">
                  {selected.map((q, index) => (
                    <li key={q.id}>
                      <span className="selected-list__no">{index + 1}</span>
                      <span className="selected-list__body" title={q.stem}>
                        <span style={{ color: subjectInfo(q.subject).color }}>{subjectInfo(q.subject).name}</span>
                        <em>{truncate(q.stem, 32)}</em>
                      </span>
                      <span className="selected-list__tools">
                        <button type="button" onClick={() => move(index, -1)} disabled={index === 0} aria-label="上移"><Icon name="arrowUp" size={12} /></button>
                        <button type="button" onClick={() => move(index, 1)} disabled={index === selected.length - 1} aria-label="下移"><Icon name="arrowDown" size={12} /></button>
                        <button type="button" onClick={() => onTogglePaper(q.id)} aria-label="移除"><Icon name="close" size={12} /></button>
                      </span>
                    </li>
                  ))}
                </ol>
              ) : (
                <div className="selected-box__empty">
                  <Icon name="plus" size={16} />
                  从左侧勾选错题
                </div>
              )}
            </div>
          </div>

          <div className="paper-config__foot">
            <div className="print-note">
              <Icon name="printer" size={15} />
              <span>A4 · 自动分页 · 打印时选“另存为 PDF”</span>
            </div>
            <Button variant="secondary" icon="eye" onClick={() => setPreviewOpen(true)} disabled={!selected.length}>整页预览</Button>
            <Button icon="download" onClick={printNow} disabled={!selected.length}>导出 PDF / 打印</Button>
          </div>
        </aside>
      </div>

      <button type="button" className="mobile-config-trigger" onClick={() => setMobileSettings(true)}>
        <Icon name="settings" size={17} />
        试卷设置与导出
        <span>{selected.length} 题</span>
      </button>

      <Modal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title="A4 打印预览"
        subtitle={`${selected.length} 题 · ${STYLE_OPTIONS.find((s) => s.id === paperSettings.style)?.name} · A4 自动分页`}
        size="full"
        className="preview-modal"
        footer={
          <>
            <span className="entry-footer-note"><Icon name="info" size={14} /> 打印对话框中纸张选择 A4、边距默认</span>
            <div className="entry-footer-actions">
              <Button variant="ghost" onClick={() => setPreviewOpen(false)}>返回编辑</Button>
              <Button icon="printer" onClick={printNow}>打印 / 另存为 PDF</Button>
            </div>
          </>
        }
      >
        <div className="paper-preview">
          <PaperDocument questions={selected} settings={paperSettings} />
        </div>
      </Modal>
    </div>
  );
}

function SubjectTabsCompact({ value, onChange, questions, subjects }) {
  const counts = useMemo(() => {
    const c = { all: questions.length };
    questions.forEach((q) => { c[q.subject] = (c[q.subject] || 0) + 1; });
    return c;
  }, [questions]);
  const options = [{ id: 'all', name: '全部', short: '全' }, ...(subjects && subjects.length ? subjects : SUBJECTS)];
  return (
    <div className="mini-subject-tabs">
      {options.map((s) => (
        <button
          key={s.id}
          type="button"
          className={value === s.id ? 'is-active' : ''}
          style={{ '--subject': s.color || '#6B6256' }}
          onClick={() => onChange(s.id)}
        >
          {s.short}
          <span>{s.name}</span>
          <em>{counts[s.id] || 0}</em>
        </button>
      ))}
    </div>
  );
}
