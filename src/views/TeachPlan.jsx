import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from '../components/Icon.jsx';
import { Badge, Button, EmptyState, IconButton, Segmented } from '../components/ui.jsx';
import TeachField from '../components/teach/TeachField.jsx';
import TeachEntryModal from '../components/teach/TeachEntryModal.jsx';
import TeachScriptDocument from '../components/teach/TeachScriptDocument.jsx';
import {
  buildScriptHtml,
  buildSelectionDiff,
  computeRows,
  createEmptyDraft,
  displayRows,
  itemKey,
  mergeDemoTeach,
  moveInOrder,
  normalizeNumber,
  numberDistribution,
  removePaper,
  selectedRows,
  stripDemoTeach,
  updateItem,
} from '../lib/teach.js';
import { AI_DRAFT_LABEL, canGenerateDraft, generateDraft } from '../lib/teachAI.js';
import { DEMO_CLASS_NAME, demoTeachSnapshot } from '../data/teachDemo.js';
import { downloadText } from '../lib/storage.js';
import { readImageFile } from '../lib/teachImage.js';
import { formatDate } from '../lib/format.js';

const hasDraftContent = (draft) =>
  Boolean(draft?.steps || draft?.mistakes || draft?.followups || draft?.answerSuggestion);

const percent = (value) => `${Math.round(value * 100)}%`;

function NumberEditor({ row, onCommit }) {
  const [value, setValue] = useState(row.number);
  useEffect(() => setValue(row.number), [row.id, row.number]);
  return (
    <input
      value={value}
      onChange={(event) => setValue(event.target.value)}
      onBlur={() => {
        const next = normalizeNumber(value);
        if (!next) {
          setValue(row.number);
          return;
        }
        if (next !== row.number) onCommit(next);
        else setValue(row.number);
      }}
    />
  );
}

function DistributionChart({ rows, papers }) {
  const [paperId, setPaperId] = useState('');
  const target = papers.find((p) => p.id === paperId) || papers[0];
  const bars = useMemo(() => (target ? numberDistribution(rows, target.id) : []), [rows, target]);
  const max = bars.reduce((m, bar) => Math.max(m, bar.wrongCount), 0) || 1;
  if (!target) return null;
  return (
    <section className="teach-card">
      <header className="teach-card__head">
        <h3>题号分布（辅助）</h3>
        <select value={target.id} onChange={(event) => setPaperId(event.target.value)} aria-label="选择试卷">
          {papers.map((paper) => (
            <option key={paper.id} value={paper.id}>{paper.name}</option>
          ))}
        </select>
      </header>
      <div className="teach-dist">
        {bars.map((bar) => (
          <div className="teach-dist__row" key={bar.number}>
            <span className="teach-dist__no">第 {bar.number} 题</span>
            <span className="teach-dist__bar">
              <i style={{ width: `${Math.round((bar.wrongCount / max) * 100)}%` }} />
            </span>
            <span className="teach-dist__val">
              {bar.wrongCount} 人{bar.rate != null ? ` · ${percent(bar.rate)}` : ''}
            </span>
          </div>
        ))}
        {!bars.length && <p className="teach-hint">这份试卷在当前范围内没有题目。</p>}
      </div>
      <p className="teach-hint">
        只作辅助观察：不同试卷的题号不对应同一知识点或难度，系统不会据此做跨试卷推断。
      </p>
    </section>
  );
}

function DiffPanel({ diff }) {
  const { summary } = diff;
  return (
    <section className="teach-card">
      <header className="teach-card__head">
        <h3>系统推荐 vs 你的最终选择</h3>
        <span className="teach-hint">以最终选题数 {summary.selectedCount} 为基准</span>
      </header>
      {!summary.selectedCount ? (
        <p className="teach-hint">还没有选题。勾选「选入讲稿」或设为「必讲」后，这里会显示你与系统推荐的差异。</p>
      ) : (
        <>
          <p className="teach-diff__summary">
            系统推荐前 {summary.systemTopCount} 题中，你保留 {summary.selectedCount - summary.addedCount} 题、
            换成自己的 {summary.addedCount} 题；顺序调整 {summary.reorderedCount} 处；暂时移除 {summary.removedCount} 题。
          </p>
          <div className="teach-diff__groups">
            <div>
              <h4>你新增的题（系统未进前 {summary.selectedCount}）</h4>
              {diff.added.length ? (
                <ul>
                  {diff.added.map((item) => (
                    <li key={item.id}>
                      第 {item.number} 题 · {item.paperName}（系统第 {item.systemRank} 位{item.mustTeach ? '，必讲' : ''}）
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="teach-hint">无</p>
              )}
            </div>
            <div>
              <h4>系统推荐但你没选</h4>
              {diff.dropped.length ? (
                <ul>
                  {diff.dropped.map((item) => (
                    <li key={item.id}>
                      第 {item.number} 题 · {item.paperName}（系统第 {item.systemRank} 位{item.removed ? '，已移除' : ''}）
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="teach-hint">无</p>
              )}
            </div>
            <div>
              <h4>顺序调整</h4>
              {diff.reordered.length ? (
                <ul>
                  {diff.reordered.map((item) => (
                    <li key={item.id}>
                      第 {item.number} 题：系统第 {item.systemPosition} 位 → 你放到第 {item.finalPosition} 位
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="teach-hint">无</p>
              )}
            </div>
          </div>
        </>
      )}
      <p className="teach-hint">系统只提供排序建议，讲什么、怎么讲由你决定。</p>
    </section>
  );
}

export default function TeachPlan({ teach, onChangeTeach, ai, onToast }) {
  const [activeId, setActiveId] = useState('');
  const [rightTab, setRightTab] = useState('draft');
  const [entryOpen, setEntryOpen] = useState(false);
  const [showReasons, setShowReasons] = useState(true);
  const [removedOpen, setRemovedOpen] = useState(false);
  const [busy, setBusy] = useState(null);
  const [itemBusyId, setItemBusyId] = useState('');
  const printRef = useRef(false);

  const { papers, rows } = useMemo(() => computeRows(teach), [teach]);
  const { system, active, removed, isCustomOrder, systemRank } = useMemo(() => displayRows(rows, teach), [rows, teach]);
  const selected = useMemo(() => selectedRows(active), [active]);
  const diff = useMemo(() => buildSelectionDiff({ system, active, selected }), [system, active, selected]);
  const activeRow = rows.find((row) => row.id === activeId) || null;
  const hasDemo = teach.papers.some((paper) => paper.isDemo);
  const aiReady = canGenerateDraft(ai);
  const paperById = useMemo(() => new Map(teach.papers.map((paper) => [paper.id, paper])), [teach.papers]);

  useEffect(() => {
    if (activeId && rows.some((row) => row.id === activeId)) return;
    setActiveId(active[0]?.id || '');
  }, [activeId, rows, active]);

  function toast(message) {
    onToast?.(message);
  }

  function toggleScope(paperId) {
    onChangeTeach((prev) => {
      const all = prev.papers.map((paper) => paper.id);
      const current = Array.isArray(prev.scopePaperIds) ? prev.scopePaperIds : all;
      const next = current.includes(paperId) ? current.filter((id) => id !== paperId) : [...current, paperId];
      return { ...prev, scopePaperIds: next };
    });
  }

  function move(itemId, delta) {
    onChangeTeach((prev) => ({
      ...prev,
      order: moveInOrder(active.map((row) => row.id), itemId, delta),
    }));
  }

  function resetOrder() {
    onChangeTeach((prev) => ({ ...prev, order: [] }));
    toast({ type: 'info', message: '已恢复系统推荐顺序（必讲、移除等标记保留）' });
  }

  function patchItem(itemId, patch) {
    onChangeTeach((prev) => updateItem(prev, itemId, patch));
  }

  function patchDraft(itemId, patch) {
    onChangeTeach((prev) => {
      const item = prev.items.find((it) => it.id === itemId);
      if (!item) return prev;
      return updateItem(prev, itemId, {
        draft: { ...item.draft, ...patch, updatedAt: new Date().toISOString() },
      });
    });
  }

  function commitNumber(row, nextNumber) {
    const clash = teach.items.find(
      (it) => it.id !== row.id && itemKey(it.paperId, it.number) === itemKey(row.paperId, nextNumber),
    );
    if (clash) {
      toast({ type: 'error', message: `这份试卷里已经有第 ${nextNumber} 题，题号未修改` });
      return;
    }
    patchItem(row.id, { number: nextNumber });
  }

  async function handleItemImage(row, file) {
    if (!file) return;
    try {
      const dataUrl = await readImageFile(file);
      patchItem(row.id, { image: dataUrl });
    } catch (error) {
      toast({ type: 'error', message: error?.message || '图片读取失败' });
    }
  }

  function adoptSuggestion(row) {
    patchItem(row.id, { answer: row.draft.answerSuggestion });
    patchDraft(row.id, { answerSuggestion: '' });
    toast({ type: 'success', message: '已采用为正确答案，请再次核对' });
  }

  async function generateOne(row) {
    if (!aiReady) {
      toast({ type: 'info', message: '未配置 AI，已保留空白模板，可直接手动编辑' });
      return;
    }
    setItemBusyId(row.id);
    try {
      const draft = await generateDraft(ai, row, paperById.get(row.paperId));
      onChangeTeach((prev) =>
        updateItem(prev, row.id, {
          draft: {
            ...createEmptyDraft(),
            ...draft,
            aiGenerated: true,
            teacherChecked: false,
            updatedAt: new Date().toISOString(),
          },
        }),
      );
      toast({ type: 'success', message: `第 ${row.number} 题的 AI 草稿已生成，需你核对后再使用` });
    } catch (error) {
      toast({ type: 'error', message: error?.message || '生成失败' });
    } finally {
      setItemBusyId('');
    }
  }

  async function handleGenerateAll() {
    if (!selected.length) {
      toast({ type: 'error', message: '请先在中间列表勾选「选入讲稿」，或把某题设为「必讲」' });
      return;
    }
    const targets = selected.filter((row) => !hasDraftContent(row.draft));
    if (!targets.length) {
      toast({ type: 'info', message: '已选题目的讲解草稿都已存在，没有覆盖你的编辑' });
      setRightTab('script');
      return;
    }
    if (!aiReady) {
      onChangeTeach((prev) => {
        let next = prev;
        for (const row of targets) {
          next = updateItem(next, row.id, {
            draft: { ...createEmptyDraft(), updatedAt: new Date().toISOString() },
          });
        }
        return next;
      });
      toast({ type: 'info', message: `未配置 AI，已为 ${targets.length} 道题准备空白模板，可手动编辑` });
      setRightTab('script');
      return;
    }

    setBusy({ total: targets.length, done: 0, current: '' });
    let ok = 0;
    const failures = [];
    for (const row of targets) {
      setBusy((prev) => ({ ...prev, current: row.number }));
      try {
        const draft = await generateDraft(ai, row, paperById.get(row.paperId));
        onChangeTeach((prev) =>
          updateItem(prev, row.id, {
            draft: {
              ...createEmptyDraft(),
              ...draft,
              aiGenerated: true,
              teacherChecked: false,
              updatedAt: new Date().toISOString(),
            },
          }),
        );
        ok += 1;
      } catch (error) {
        failures.push(`第 ${row.number} 题：${error?.message || '生成失败'}`);
      }
      setBusy((prev) => ({ ...prev, done: prev.done + 1 }));
    }
    setBusy(null);
    setRightTab('script');
    if (failures.length) {
      toast({ type: 'error', message: `已生成 ${ok} 题；失败 ${failures.length} 题：${failures[0]}`, duration: 6000 });
    } else {
      toast({ type: 'success', message: `已生成 ${ok} 道题的 AI 草稿，请逐题核对` });
    }
  }

  function handlePrint() {
    if (!selected.length) {
      toast({ type: 'error', message: '讲稿里还没有题目' });
      return;
    }
    document.body.classList.add('teach-printing');
    const cleanup = () => {
      document.body.classList.remove('teach-printing');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    printRef.current = true;
    window.print();
    setTimeout(cleanup, 1500);
  }

  function handleExport() {
    if (!selected.length) {
      toast({ type: 'error', message: '讲稿里还没有题目' });
      return;
    }
    const generatedAt = formatDate(new Date(), 'YYYY-MM-DD HH:mm');
    const html = buildScriptHtml({
      title: teach.scriptTitle,
      note: teach.scriptNote,
      rows: selected,
      generatedAt,
    });
    downloadText(`讲题草稿-${formatDate(new Date(), 'YYYYMMDD')}.html`, html, 'text/html');
    toast({ type: 'success', message: '已导出可打印的 HTML 页面，双击即可打开或打印' });
  }

  function loadDemo() {
    onChangeTeach((prev) => mergeDemoTeach(prev, demoTeachSnapshot()));
    toast({ type: 'info', message: '已载入虚构演示数据，仅用于试用流程' });
  }

  function removeDemo() {
    onChangeTeach((prev) => stripDemoTeach(prev));
    toast({ type: 'info', message: '已移除全部演示数据' });
  }

  const generatedAt = formatDate(new Date(), 'YYYY-MM-DD HH:mm');

  return (
    <div className="page teach-page">
      <header className="teach-head">
        <div>
          <div className="eyebrow">教师工具 · 试用版</div>
          <h1>讲题台</h1>
          <p>输入错题数据 → 看讲题优先级 → 你来调整 → 生成并编辑讲解草稿 → 导出或打印。系统只给建议，决定权在你。</p>
        </div>
        <Button icon="sparkles" onClick={handleGenerateAll} loading={Boolean(busy)}>
          {busy ? `生成中 ${busy.done}/${busy.total}` : '生成讲题草稿'}
        </Button>
      </header>

      {hasDemo && (
        <div className="teach-demo-banner">
          <Icon name="alert" size={16} />
          <span>
            当前包含<strong>虚构演示数据</strong>（{DEMO_CLASS_NAME}），班级、试卷与答错人数均为编造，仅用于试用流程，不代表任何真实班级。
          </span>
          <button type="button" className="chip chip--ghost" onClick={removeDemo}>移除演示数据</button>
        </div>
      )}

      <div className="teach-cols">
        {/* 左栏：试卷选择、日期范围、数据入口 */}
        <aside className="teach-col teach-col--left">
          <section className="teach-card">
            <header className="teach-card__head"><h3>数据入口</h3></header>
            <div className="teach-card__actions">
              <Button variant="secondary" icon="plus" onClick={() => setEntryOpen(true)}>手动录入试卷与错题</Button>
              <Button variant="ghost" icon="database" onClick={loadDemo}>载入演示班级（虚构数据）</Button>
            </div>
            <p className="teach-hint">没有真实班级数据时，不会把单个学生的错题记录当成班级分布。</p>
          </section>

          <section className="teach-card">
            <header className="teach-card__head">
              <h3>试卷与范围</h3>
              <span className="teach-hint">已选 {papers.length} / {teach.papers.length} 份</span>
            </header>
            {teach.papers.length ? (
              <ul className="teach-papers">
                {teach.papers.map((paper) => {
                  const count = teach.items.filter((it) => it.paperId === paper.id).length;
                  const checked = Array.isArray(teach.scopePaperIds) ? teach.scopePaperIds.includes(paper.id) : true;
                  return (
                    <li key={paper.id} className={checked ? '' : 'is-off'}>
                      <label>
                        <input type="checkbox" checked={checked} onChange={() => toggleScope(paper.id)} />
                        <span className="teach-papers__name">
                          {paper.name}
                          {paper.isDemo && <em className="teach-tag teach-tag--demo">虚构演示</em>}
                        </span>
                      </label>
                      <span className="teach-papers__meta">
                        {paper.date || '日期未填'} · {count} 题 ·{' '}
                        {paper.totalStudents ? `${paper.totalStudents} 人参考` : '未录总人数'}
                      </span>
                      <IconButton
                        icon="trash"
                        label={`删除试卷 ${paper.name}`}
                        onClick={() => onChangeTeach((prev) => removePaper(prev, paper.id))}
                      />
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="teach-hint">还没有试卷。可以手动录入，或先载入演示班级熟悉流程。</p>
            )}
            <div className="teach-dates">
              <TeachField label="起始日期">
                <input
                  type="date"
                  value={teach.dateFrom}
                  onChange={(event) => onChangeTeach((prev) => ({ ...prev, dateFrom: event.target.value }))}
                />
              </TeachField>
              <TeachField label="结束日期">
                <input
                  type="date"
                  value={teach.dateTo}
                  onChange={(event) => onChangeTeach((prev) => ({ ...prev, dateTo: event.target.value }))}
                />
              </TeachField>
            </div>
          </section>

          <section className="teach-card">
            <header className="teach-card__head"><h3>排序规则（透明可核对）</h3></header>
            <p className="teach-rule">
              优先级 = 70% × 答错人数标准化得分 + 30% × 近期错题权重
            </p>
            <ul className="teach-rule-list">
              <li>标准化得分 = 本题答错人数 ÷ 范围内最高答错人数</li>
              <li>近期权重：最近一份试卷 3，前一份 2，再前一份 1，更早 0</li>
              <li>没有参与总人数时只显示答错人数，不计算错误率</li>
              <li>不做知识点推断，不用题号跨试卷归并</li>
            </ul>
          </section>
        </aside>

        {/* 中栏：优先级列表、教师调整 */}
        <section className="teach-col teach-col--mid">
          <div className="teach-mid-head">
            <div>
              <h2>讲题优先级</h2>
              <p className="teach-hint">
                共 {active.length} 题待选，已选 {selected.length} 题
                {isCustomOrder ? ' · 顺序已被你调整' : ' · 当前为系统推荐顺序'}
              </p>
            </div>
            <div className="teach-mid-head__actions">
              <button type="button" className="chip chip--ghost" onClick={() => setShowReasons((v) => !v)}>
                {showReasons ? '收起排序理由' : '展开排序理由'}
              </button>
              {isCustomOrder && (
                <button type="button" className="chip chip--ghost" onClick={resetOrder}>恢复系统推荐顺序</button>
              )}
            </div>
          </div>

          {active.length ? (
            <div className="teach-list">
              {active.map((row, index) => (
                <article
                  key={row.id}
                  className={`teach-item ${row.id === activeId ? 'is-active' : ''} ${row.mustTeach ? 'is-must' : ''}`}
                  onClick={() => { setActiveId(row.id); setRightTab('draft'); }}
                >
                  <div className="teach-item__top">
                    <span className="teach-item__rank">{index + 1}</span>
                    <div className="teach-item__title">
                      <strong>第 {row.number} 题</strong>
                      <em>{row.paperName}{row.paperDate ? ` · ${row.paperDate}` : ''}</em>
                      {row.paperIsDemo && <span className="teach-tag teach-tag--demo">虚构演示</span>}
                      {row.mustTeach && <span className="teach-tag teach-tag--must">必讲</span>}
                      {row.draft?.aiGenerated && !row.draft.teacherChecked && (
                        <span className="teach-tag teach-tag--ai">{AI_DRAFT_LABEL}</span>
                      )}
                    </div>
                    <div className="teach-item__score">
                      <strong>{Math.round(row.score * 100)}</strong>
                      <em>优先级</em>
                    </div>
                  </div>

                  <div className="teach-item__metrics">
                    <span>答错 <b>{row.wrongCount}</b> 人</span>
                    <span>
                      {row.rate != null
                        ? `错误率 ${percent(row.rate)}（${row.wrongCount}/${row.totalStudents}）`
                        : '未录总人数 · 不计算错误率'}
                    </span>
                    <span>近期权重 {row.recentWeight}</span>
                    <span>系统第 {systemRank.get(row.id)} 位</span>
                  </div>

                  {showReasons && (
                    <div className="teach-item__reason">
                      <h4>为什么排在这里？</h4>
                      <ul>
                        {row.reason.map((line) => (
                          <li key={line}>{line}</li>
                        ))}
                        {row.tagNote && <li>{row.tagNote}</li>}
                      </ul>
                    </div>
                  )}

                  <div className="teach-item__actions" onClick={(event) => event.stopPropagation()}>
                    <IconButton icon="arrowUp" label="上移" onClick={() => move(row.id, -1)} disabled={index === 0} />
                    <IconButton
                      icon="arrowDown"
                      label="下移"
                      onClick={() => move(row.id, 1)}
                      disabled={index === active.length - 1}
                    />
                    <button
                      type="button"
                      className={`chip ${row.mustTeach ? 'is-on' : ''}`}
                      onClick={() => patchItem(row.id, { mustTeach: !row.mustTeach })}
                    >
                      必讲
                    </button>
                    <button
                      type="button"
                      className={`chip ${row.mustTeach || row.inScript ? 'is-on' : ''}`}
                      onClick={() => patchItem(row.id, { inScript: !row.inScript })}
                      disabled={row.mustTeach}
                      title={row.mustTeach ? '必讲题已在讲稿中' : ''}
                    >
                      选入讲稿
                    </button>
                    <button
                      type="button"
                      className="chip chip--ghost"
                      onClick={() => patchItem(row.id, { removed: true, inScript: false })}
                    >
                      暂时移除
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <EmptyState
              icon="list"
              title="当前范围内没有题目"
              description="在左侧录入试卷与错题，或载入演示班级；也可以放宽日期范围与试卷勾选。"
            />
          )}

          {removed.length > 0 && (
            <section className="teach-card teach-removed">
              <header className="teach-card__head">
                <h3>已暂时移除（{removed.length}）</h3>
                <button type="button" className="chip chip--ghost" onClick={() => setRemovedOpen((v) => !v)}>
                  {removedOpen ? '收起' : '展开'}
                </button>
              </header>
              {removedOpen && (
                <ul className="teach-removed__list">
                  {removed.map((row) => (
                    <li key={row.id}>
                      <span>第 {row.number} 题 · {row.paperName}（系统第 {systemRank.get(row.id)} 位）</span>
                      <button type="button" className="chip" onClick={() => patchItem(row.id, { removed: false })}>恢复</button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          <DiffPanel diff={diff} />
          <DistributionChart rows={rows} papers={papers} />
        </section>

        {/* 右栏：原题、讲解草稿、编辑与导出 */}
        <section className="teach-col teach-col--right">
          <Segmented
            value={rightTab}
            onChange={setRightTab}
            options={[
              { id: 'draft', label: '单题草稿' },
              { id: 'script', label: `讲稿（${selected.length}）` },
            ]}
          />

          {rightTab === 'draft' ? (
            activeRow ? (
              <div className="teach-draft">
                <header className="teach-draft__head">
                  <div>
                    <h3>第 {activeRow.number} 题 · {activeRow.paperName}</h3>
                    <p className="teach-hint">
                      答错 {activeRow.wrongCount} 人
                      {activeRow.rate != null ? ` · 错误率 ${percent(activeRow.rate)}` : ' · 未录总人数，不计算错误率'}
                    </p>
                  </div>
                  <div className="teach-draft__badges">
                    {activeRow.draft?.aiGenerated && !activeRow.draft.teacherChecked && (
                      <Badge tone="danger" icon="alert">{AI_DRAFT_LABEL}</Badge>
                    )}
                    {activeRow.draft?.aiGenerated && activeRow.draft.teacherChecked && (
                      <Badge tone="success" icon="checkCircle">教师已核对</Badge>
                    )}
                    {!activeRow.answer && <Badge tone="warning">答案待教师补充</Badge>}
                  </div>
                </header>

                <section className="teach-card">
                  <header className="teach-card__head"><h3>题目信息（可编辑）</h3></header>
                  <div className="teach-entry__grid">
                    <TeachField label="题号">
                      <NumberEditor row={activeRow} onCommit={(next) => commitNumber(activeRow, next)} />
                    </TeachField>
                    <TeachField label="答错人数">
                      <input
                        type="number"
                        min="0"
                        value={activeRow.wrongCount}
                        onChange={(event) => {
                          const value = Number(event.target.value);
                          if (Number.isFinite(value) && value >= 0) patchItem(activeRow.id, { wrongCount: Math.round(value) });
                        }}
                      />
                    </TeachField>
                    <TeachField label="参与总人数" hint="留空沿用试卷">
                      <input
                        type="number"
                        min="1"
                        value={activeRow.totalStudents ?? ''}
                        placeholder={paperById.get(activeRow.paperId)?.totalStudents ? `试卷：${paperById.get(activeRow.paperId).totalStudents}` : '未录入'}
                        onChange={(event) => {
                          const raw = event.target.value;
                          const value = raw === '' ? null : Number(raw);
                          if (value === null || (Number.isFinite(value) && value > 0)) {
                            patchItem(activeRow.id, { totalStudents: value === null ? null : Math.round(value) });
                          }
                        }}
                      />
                    </TeachField>
                    <TeachField label="考点标签" hint="可选，仅用于你自己归并">
                      <input
                        value={activeRow.tag}
                        onChange={(event) => patchItem(activeRow.id, { tag: event.target.value })}
                        placeholder="例如：导数与最值"
                      />
                    </TeachField>
                  </div>
                  <TeachField label="原题文本">
                    <textarea
                      rows={4}
                      value={activeRow.stem}
                      onChange={(event) => patchItem(activeRow.id, { stem: event.target.value })}
                      placeholder="粘贴题干；没有文本时上传题目图片"
                    />
                  </TeachField>
                  <TeachField label="原题图片" hint="可选" htmlFor="teach-draft-image">
                    <div className="teach-draft__image">
                      <input id="teach-draft-image" type="file" accept="image/*" onChange={(event) => handleItemImage(activeRow, event.target.files?.[0])} />
                      {activeRow.image && (
                        <>
                          <img src={activeRow.image} alt={`第 ${activeRow.number} 题原图`} />
                          <button type="button" className="chip chip--ghost" onClick={() => patchItem(activeRow.id, { image: '' })}>
                            移除图片
                          </button>
                        </>
                      )}
                    </div>
                  </TeachField>
                  <TeachField label="正确答案" hint="留空则显示「待教师补充」，不会自动编造">
                    <textarea
                      rows={2}
                      value={activeRow.answer}
                      onChange={(event) => patchItem(activeRow.id, { answer: event.target.value })}
                      placeholder="待教师补充"
                    />
                  </TeachField>
                  {activeRow.draft?.answerSuggestion && (
                    <div className="teach-suggestion">
                      <div className="teach-suggestion__head">
                        <span className="teach-tag teach-tag--ai">{AI_DRAFT_LABEL}</span>
                        <strong>AI 建议答案（未采用）</strong>
                      </div>
                      <p>{activeRow.draft.answerSuggestion}</p>
                      <div className="teach-suggestion__actions">
                        <button type="button" className="chip" onClick={() => adoptSuggestion(activeRow)}>采用为正确答案</button>
                        <button
                          type="button"
                          className="chip chip--ghost"
                          onClick={() => patchDraft(activeRow.id, { answerSuggestion: '' })}
                        >
                          忽略
                        </button>
                      </div>
                    </div>
                  )}
                </section>

                <section className="teach-card">
                  <header className="teach-card__head">
                    <h3>讲解草稿</h3>
                    <div className="teach-card__actions">
                      <Button
                        variant="secondary"
                        size="sm"
                        icon="sparkles"
                        onClick={() => generateOne(activeRow)}
                        loading={itemBusyId === activeRow.id}
                      >
                        AI 生成这道题
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => patchDraft(activeRow.id, { ...createEmptyDraft() })}
                      >
                        清空
                      </Button>
                    </div>
                  </header>
                  {!aiReady && (
                    <p className="teach-hint">
                      未配置 AI（设置 → AI 大模型接入）。现在可以直接手动填写下方模板；配置 Key 后可用「AI 生成这道题」。
                    </p>
                  )}
                  <TeachField label="分步讲解">
                    <textarea
                      rows={5}
                      value={activeRow.draft?.steps || ''}
                      onChange={(event) => patchDraft(activeRow.id, { steps: event.target.value })}
                      placeholder="1. …&#10;2. …"
                    />
                  </TeachField>
                  <TeachField label="常见错误">
                    <textarea
                      rows={3}
                      value={activeRow.draft?.mistakes || ''}
                      onChange={(event) => patchDraft(activeRow.id, { mistakes: event.target.value })}
                      placeholder="学生最常错在哪里"
                    />
                  </TeachField>
                  <TeachField label="课堂追问 / 变式题">
                    <textarea
                      rows={3}
                      value={activeRow.draft?.followups || ''}
                      onChange={(event) => patchDraft(activeRow.id, { followups: event.target.value })}
                      placeholder="讲完后的追问或变式"
                    />
                  </TeachField>
                  {activeRow.draft?.aiGenerated && (
                    <label className="teach-check">
                      <input
                        type="checkbox"
                        checked={Boolean(activeRow.draft.teacherChecked)}
                        onChange={(event) => patchDraft(activeRow.id, { teacherChecked: event.target.checked })}
                      />
                      <span>我已核对这份 AI 草稿（未勾选时，讲稿与打印稿会保留「{AI_DRAFT_LABEL}」标识）</span>
                    </label>
                  )}
                </section>
              </div>
            ) : (
              <EmptyState
                icon="book"
                title="在中间列表选一道题"
                description="选中后可以编辑原题、正确答案与讲解草稿。"
                compact
              />
            )
          ) : (
            <div className="teach-script">
              <section className="teach-card">
                <header className="teach-card__head"><h3>讲稿组合</h3></header>
                <TeachField label="讲稿标题">
                  <input
                    value={teach.scriptTitle}
                    onChange={(event) => onChangeTeach((prev) => ({ ...prev, scriptTitle: event.target.value }))}
                  />
                </TeachField>
                <TeachField label="备注" hint="会显示在打印稿开头">
                  <textarea
                    rows={2}
                    value={teach.scriptNote}
                    onChange={(event) => onChangeTeach((prev) => ({ ...prev, scriptNote: event.target.value }))}
                    placeholder="例如：下节课前 15 分钟讲第 1–3 题"
                  />
                </TeachField>
                {selected.length ? (
                  <ul className="teach-script__list">
                    {selected.map((row, index) => (
                      <li key={row.id}>
                        <span className="teach-script__no">{index + 1}</span>
                        <button
                          type="button"
                          className="teach-script__name"
                          onClick={() => { setActiveId(row.id); setRightTab('draft'); }}
                        >
                          第 {row.number} 题 · {row.paperName}
                          {row.mustTeach && <em className="teach-tag teach-tag--must">必讲</em>}
                          {row.draft?.aiGenerated && !row.draft.teacherChecked && (
                            <em className="teach-tag teach-tag--ai">待核对</em>
                          )}
                        </button>
                        <span className="teach-script__actions">
                          <IconButton icon="arrowUp" label="上移" onClick={() => move(row.id, -1)} disabled={index === 0} />
                          <IconButton
                            icon="arrowDown"
                            label="下移"
                            onClick={() => move(row.id, 1)}
                            disabled={index === selected.length - 1}
                          />
                          <IconButton
                            icon="close"
                            label="移出讲稿"
                            onClick={() => patchItem(row.id, { inScript: false, mustTeach: false })}
                          />
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="teach-hint">讲稿还是空的。在中间列表勾选「选入讲稿」或设为「必讲」。</p>
                )}
                <div className="teach-card__actions">
                  <Button variant="secondary" icon="printer" onClick={handlePrint}>打印 / 另存为 PDF</Button>
                  <Button variant="ghost" icon="download" onClick={handleExport}>导出打印页面</Button>
                </div>
                <p className="teach-hint">
                  草稿自动保存在本机（{teach.updatedAt ? `上次保存 ${formatDate(teach.updatedAt, 'MM-DD HH:mm')}` : '尚未保存'}），刷新页面后仍在。
                </p>
              </section>

              <section className="teach-card">
                <header className="teach-card__head"><h3>整体打印预览</h3></header>
                {selected.length ? (
                  <div className="teach-preview">
                    <TeachScriptDocument
                      rows={selected}
                      title={teach.scriptTitle}
                      note={teach.scriptNote}
                      generatedAt={generatedAt}
                    />
                  </div>
                ) : (
                  <p className="teach-hint">选题后这里会显示完整的打印预览。</p>
                )}
              </section>
            </div>
          )}
        </section>
      </div>

      <TeachEntryModal
        open={entryOpen}
        onClose={() => setEntryOpen(false)}
        teach={teach}
        onChangeTeach={onChangeTeach}
        onToast={onToast}
      />

      {createPortal(
        <div id="teach-print-root" aria-hidden="true">
          <TeachScriptDocument
            rows={selected}
            title={teach.scriptTitle}
            note={teach.scriptNote}
            generatedAt={generatedAt}
          />
        </div>,
        document.body,
      )}
    </div>
  );
}
