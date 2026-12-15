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
import { DIFFICULTY, STAR_LABELS, SUBJECTS } from '../data/taxonomy.js';
import { knowledgeName, subjectInfo, truncate } from '../lib/format.js';

const STYLE_OPTIONS = [
  { id: 'questions', name: '只出题', desc: '只保留题干与答题空间，不含答案', icon: 'edit' },
  { id: 'full', name: '题目 + 解析', desc: '题目后附答案与解析，适合自测后订正', icon: 'book' },
  { id: 'review', name: '只错因复盘', desc: '题目 + 我的错因 + 正确思路，专攻二次复盘', icon: 'target' },
];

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
}) {
  const [filters, setFilters] = useState({ subject: 'all', query: '', difficulty: 'all', stars: 'all' });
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
  const list = useMemo(() => {
    return questions
      .filter((q) => {
        if (filters.subject !== 'all' && q.subject !== filters.subject) return false;
        if (filters.difficulty !== 'all' && Number(q.difficulty) !== Number(filters.difficulty)) return false;
        if (filters.stars !== 'all' && Number(q.stars) < Number(filters.stars)) return false;
        if (filters.query.trim()) {
          const text = [q.stem, q.answer, q.wrongReason, knowledgeName(q.subject, q.knowledge)].join(' ').toLowerCase();
          if (!text.includes(filters.query.trim().toLowerCase())) return false;
        }
        return true;
      })
      .sort((a, b) => b.stars - a.stars || b.difficulty - a.difficulty);
  }, [questions, filters]);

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
              <p>共 {questions.length} 道，已选 {selected.length} 道</p>
            </div>
            <button
              type="button"
              className="link-action"
              onClick={() => {
                if (list.every((q) => paperIds.includes(q.id))) {
                  list.forEach((q) => paperIds.includes(q.id) && onTogglePaper(q.id));
                } else {
                  list.forEach((q) => !paperIds.includes(q.id) && onTogglePaper(q.id));
                }
              }}
            >
              {list.length && list.every((q) => paperIds.includes(q.id)) ? '取消当前' : '全选当前'}
            </button>
          </header>
          <div className="picker-filters">
            <SubjectTabsCompact value={filters.subject} onChange={(v) => setFilters((f) => ({ ...f, subject: v }))} questions={questions} subjects={subjects} />
            <div className="picker-filters__row">
              <label className="search-field search-field--sm">
                <Icon name="search" size={15} />
                <input
                  value={filters.query}
                  onChange={(e) => setFilters((f) => ({ ...f, query: e.target.value }))}
                  placeholder="搜索题目 / 知识点"
                />
              </label>
              <select value={filters.difficulty} onChange={(e) => setFilters((f) => ({ ...f, difficulty: e.target.value }))}>
                <option value="all">全部难度</option>
                {[1, 2, 3, 4, 5].map((d) => <option key={d} value={d}>D{d} {DIFFICULTY[d].name}</option>)}
              </select>
              <select value={filters.stars} onChange={(e) => setFilters((f) => ({ ...f, stars: e.target.value }))}>
                <option value="all">全部星级</option>
                {[5, 4, 3, 2].map((s) => <option key={s} value={s}>{s} 星及以上</option>)}
              </select>
            </div>
          </div>

          <div className="picker-list">
            {list.map((q) => {
              const checked = paperIds.includes(q.id);
              const subject = subjectInfo(q.subject);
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
                    </div>
                    <p>{truncate(q.stem, 95)}</p>
                  </div>
                  <span className="picker-row__error">{q.mistakeType}</span>
                </article>
              );
            })}
            {!list.length && (
              <EmptyState compact icon="search" title="没有匹配的错题" description="调整筛选条件，或先录入新错题。" action={<Button size="sm" variant="secondary" onClick={onAdd}>录入错题</Button>} />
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
                <span>{selected.length}</span>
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
