import React, { useEffect, useMemo, useState } from 'react';
import Icon from '../components/Icon.jsx';
import { Badge, Button, EmptyState, Field, PageHeader, SubjectTabs } from '../components/ui.jsx';
import QuestionRow from '../components/QuestionRow.jsx';
import { DIFFICULTY, ERROR_TYPES, STAR_LABELS } from '../data/taxonomy.js';
import {
  filteredQuestions,
  knowledgeOptions,
} from '../lib/stats.js';

const DEFAULT_FILTERS = {
  subject: 'all',
  knowledge: 'all',
  difficulty: 'all',
  mistakeType: 'all',
  stars: 'all',
  time: 'all',
  status: 'all',
  query: '',
  sort: 'priority',
};

export default function QuestionBank({
  questions,
  subjects,
  paperIds,
  preset,
  onAdd,
  onOpen,
  onTogglePaper,
  onClearPaper,
  onNavigatePaper,
  onToggleFavorite,
}) {
  const [filters, setFilters] = useState({ ...DEFAULT_FILTERS, ...(preset || {}) });
  const [showFilters, setShowFilters] = useState(false);
  const [visible, setVisible] = useState(20);

  useEffect(() => {
    if (!preset) return;
    setFilters((prev) => ({ ...prev, ...preset }));
    setVisible(20);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset?.nonce]);

  useEffect(() => {
    setVisible(20);
  }, [filters]);

  const counts = useMemo(() => {
    const map = { all: questions.length };
    questions.forEach((q) => { map[q.subject] = (map[q.subject] || 0) + 1; });
    return map;
  }, [questions]);

  const list = useMemo(() => filteredQuestions(questions, filters), [questions, filters]);
  const knowledgeList = useMemo(() => knowledgeOptions(questions, filters.subject), [questions, filters.subject]);
  const activeCount = Object.entries(filters).filter(([key, value]) =>
    !['subject', 'query', 'sort'].includes(key) && value !== 'all' && value !== '',
  ).length;
  const selectedVisible = list.length > 0 && list.every((q) => paperIds.includes(q.id));
  const selectedCount = paperIds.length;
  const visibleList = list.slice(0, visible);

  function setFilter(key, value) {
    setFilters((prev) => ({
      ...prev,
      [key]: value,
      ...(key === 'subject' ? { knowledge: 'all' } : {}),
    }));
  }

  function clearFilters() {
    setFilters({ ...DEFAULT_FILTERS });
  }

  function selectAllVisible() {
    if (selectedVisible) {
      list.forEach((q) => {
        if (paperIds.includes(q.id)) onTogglePaper(q.id);
      });
    } else {
      list.forEach((q) => {
        if (!paperIds.includes(q.id)) onTogglePaper(q.id);
      });
    }
  }

  const chips = [];
  if (filters.knowledge !== 'all') {
    const k = knowledgeList.find((item) => item.id === filters.knowledge);
    chips.push({ key: 'knowledge', label: k ? k.name : filters.knowledge });
  }
  if (filters.difficulty !== 'all') chips.push({ key: 'difficulty', label: `难度 ${DIFFICULTY[filters.difficulty]?.name}` });
  if (filters.mistakeType !== 'all') chips.push({ key: 'mistakeType', label: filters.mistakeType });
  if (filters.stars !== 'all') chips.push({ key: 'stars', label: `${filters.stars} 星及以上` });
  if (filters.time !== 'all') chips.push({ key: 'time', label: `近 ${filters.time} 天` });
  if (filters.status !== 'all') {
    const labels = { due: '待复盘', new: '未复盘', mastered: '已掌握', favorite: '已收藏' };
    chips.push({ key: 'status', label: labels[filters.status] });
  }

  return (
    <div className="page bank-page">
      <PageHeader
        eyebrow="错题库"
        title="所有错题"
        description={`${questions.length} 道错题 · 按知识点、难度、错因、星级自由筛选`}
        actions={
          <>
            <Button variant="secondary" icon="paper" onClick={onNavigatePaper}>
              组卷篮 {selectedCount > 0 && <span className="btn-count">{selectedCount}</span>}
            </Button>
            <Button icon="plus" onClick={onAdd}>录入错题</Button>
          </>
        }
      />

      <div className="bank-toolbar">
        <SubjectTabs value={filters.subject} onChange={(v) => setFilter('subject', v)} counts={counts} subjects={subjects} />
        <div className="bank-tools">
          <label className="search-field">
            <Icon name="search" size={17} />
            <input
              type="search"
              value={filters.query}
              onChange={(e) => setFilter('query', e.target.value)}
              placeholder="搜索题干、答案、错因、标签…"
            />
            {filters.query && (
              <button type="button" onClick={() => setFilter('query', '')} aria-label="清空搜索">
                <Icon name="close" size={14} />
              </button>
            )}
          </label>
          <button
            type="button"
            className={`filter-toggle ${showFilters || activeCount ? 'is-active' : ''}`}
            onClick={() => setShowFilters((v) => !v)}
          >
            <Icon name="filter" size={16} />
            筛选
            {activeCount > 0 && <span>{activeCount}</span>}
          </button>
          <select className="sort-select" value={filters.sort} onChange={(e) => setFilter('sort', e.target.value)} aria-label="排序">
            <option value="priority">按重要度</option>
            <option value="newest">最新录入</option>
            <option value="oldest">最早录入</option>
            <option value="difficulty">难度优先</option>
            <option value="unreviewed">待复盘优先</option>
          </select>
        </div>
      </div>

      {showFilters && (
        <div className="filter-panel">
          <div className="filter-panel__grid">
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
            <Field label="录入时间">
              <select value={filters.time} onChange={(e) => setFilter('time', e.target.value)}>
                <option value="all">全部时间</option>
                <option value="7">近 7 天</option>
                <option value="30">近 30 天</option>
                <option value="90">近 90 天</option>
              </select>
            </Field>
            <Field label="复盘状态">
              <select value={filters.status} onChange={(e) => setFilter('status', e.target.value)}>
                <option value="all">全部状态</option>
                <option value="due">今日到期</option>
                <option value="new">从未复盘</option>
                <option value="mastered">已掌握</option>
                <option value="favorite">已收藏</option>
              </select>
            </Field>
            <div className="filter-panel__actions">
              <Button variant="ghost" size="sm" onClick={clearFilters}>重置筛选</Button>
              <Button variant="secondary" size="sm" onClick={() => setShowFilters(false)}>收起</Button>
            </div>
          </div>
        </div>
      )}

      {(chips.length > 0 || filters.query) && (
        <div className="active-filters">
          <span>当前筛选</span>
          {filters.query && (
            <button type="button" onClick={() => setFilter('query', '')}>搜索 “{filters.query}” <Icon name="close" size={11} /></button>
          )}
          {chips.map((chip) => (
            <button type="button" key={chip.key} onClick={() => setFilter(chip.key, 'all')}>
              {chip.label} <Icon name="close" size={11} />
            </button>
          ))}
          <button type="button" className="active-filters__clear" onClick={clearFilters}>全部清除</button>
        </div>
      )}

      <div className="list-head">
        <div className="list-head__count">
          共 <strong>{list.length}</strong> 道
          {list.length !== questions.length && <span> / 全库 {questions.length}</span>}
        </div>
        <div className="list-head__actions">
          <button type="button" className={`select-all ${selectedVisible ? 'is-active' : ''}`} onClick={selectAllVisible}>
            <span className={`check__box ${selectedVisible ? 'is-checked' : ''}`}><Icon name="check" size={11} /></span>
            {selectedVisible ? '取消全选' : '全选当前'}
          </button>
          {selectedCount > 0 && (
            <span className="selection-hint">已选 {selectedCount} 题加入组卷</span>
          )}
        </div>
      </div>

      <div className="q-list">
        {visibleList.map((q) => (
          <QuestionRow
            key={q.id}
            question={q}
            selected={paperIds.includes(q.id)}
            onToggleSelect={onTogglePaper}
            onOpen={onOpen}
            onToggleFavorite={onToggleFavorite}
            onAddPaper={onTogglePaper}
          />
        ))}
      </div>

      {!list.length && (
        <EmptyState
          icon="search"
          title={questions.length ? '没有符合条件的错题' : '错题库还是空的'}
          description={questions.length ? '放宽筛选条件，或清空搜索词再试。' : '先录入一道错题；拍照 OCR 或手动输入都可以。'}
          action={questions.length ? <Button variant="secondary" onClick={clearFilters}>清空筛选</Button> : <Button icon="plus" onClick={onAdd}>录入第一道错题</Button>}
        />
      )}

      {visible < list.length && (
        <div className="load-more">
          <Button variant="ghost" onClick={() => setVisible((v) => v + 20)}>加载更多（剩余 {list.length - visible} 道）</Button>
        </div>
      )}

      {selectedCount > 0 && (
        <div className="bulk-bar">
          <div className="bulk-bar__count">
            <span className="bulk-bar__check"><Icon name="check" size={13} /></span>
            已选 <strong>{selectedCount}</strong> 道题
          </div>
          <div className="bulk-bar__actions">
            <button type="button" className="bulk-bar__clear" onClick={onClearPaper}>清空</button>
            <Button size="sm" icon="paper" onClick={onNavigatePaper}>去组卷 / 打印</Button>
          </div>
        </div>
      )}
    </div>
  );
}
