import React, { useMemo, useState } from 'react';
import Icon from '../components/Icon.jsx';
import { Badge, Button, EmptyState, PageHeader } from '../components/ui.jsx';
import EssayModal from '../components/EssayModal.jsx';
import {
  buildEssayHtml,
  essayDateLabel,
  essayDurationLabel,
  essayExcerpt,
  essayTitle,
  essayWordCount,
  sanitizeFilename,
} from '../lib/essay.js';
import { downloadText } from '../lib/storage.js';
import { formatDate } from '../lib/format.js';

export default function Essays({ essays = [], ai, onSaveEssay, onDeleteEssay, onOpenSettings, onToast }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const sorted = useMemo(
    () => [...essays].sort((a, b) => String(b.date || b.createdAt || '').localeCompare(String(a.date || a.createdAt || ''))),
    [essays],
  );
  const totalWords = useMemo(() => essays.reduce((sum, essay) => sum + essayWordCount(essay), 0), [essays]);
  const durations = essays.map((essay) => Number(essay.durationMin)).filter((value) => Number.isFinite(value) && value > 0);
  const averageDuration = durations.length ? Math.round(durations.reduce((sum, value) => sum + value, 0) / durations.length) : null;
  const optimizedCount = essays.filter((essay) => essay.optimized?.trim()).length;

  function startNew() {
    setEditing(null);
    setOpen(true);
  }

  function startEdit(essay) {
    setEditing(essay);
    setOpen(true);
  }

  function openAISettings() {
    setOpen(false);
    onOpenSettings?.();
  }

  function exportOne(essay) {
    const html = buildEssayHtml([essay], { title: essayTitle(essay) });
    const filename = `拾遗作文-${essay.date || formatDate(essay.createdAt, 'YYYYMMDD')}-${sanitizeFilename(essayTitle(essay))}.html`;
    downloadText(filename, html, 'text/html');
    onToast?.('作文已独立导出（含题目、来源、时长、字数、日期、正文、原图与 AI 优化）');
  }

  function exportAll() {
    if (!essays.length) return;
    const html = buildEssayHtml(sorted, { title: '拾遗作文本' });
    downloadText(`拾遗作文本-${formatDate(new Date(), 'YYYYMMDD')}.html`, html, 'text/html');
    onToast?.(`已导出 ${essays.length} 篇作文（HTML，含全部字段与图片）`);
  }

  function handleDelete(essay) {
    if (!window.confirm(`删除《${essayTitle(essay)}》？删除后不可恢复。`)) return;
    onDeleteEssay?.(essay.id);
  }

  return (
    <div className="page essays-page">
      <PageHeader
        eyebrow="作文收集 · 独立导出"
        title="作文本"
        description="记录题目、来源、写作时长、自动字数、写作日期和作文 OCR；AI 一键升格，导出时全部带走。"
        actions={
          <>
            {essays.length > 0 && <Button variant="secondary" icon="download" onClick={exportAll}>导出全部</Button>}
            <Button icon="pen" onClick={startNew}>写作文</Button>
          </>
        }
      />

      <div className="essay-summary">
        <div className="essay-summary__item">
          <span>已收集</span>
          <strong>{essays.length}<em>篇</em></strong>
          <small>{essays.length ? '作文都在本机' : '从第一篇开始'}</small>
        </div>
        <div className="essay-summary__item">
          <span>累计字数</span>
          <strong>{totalWords}<em>字</em></strong>
          <small>按非空白字符自动统计</small>
        </div>
        <div className="essay-summary__item">
          <span>平均时长</span>
          <strong>{averageDuration ?? '—'}<em>{averageDuration ? '分钟' : ''}</em></strong>
          <small>{durations.length ? `已记录 ${durations.length} 篇时长` : '写作时顺手记一下'}</small>
        </div>
        <div className="essay-summary__item">
          <span>AI 已优化</span>
          <strong>{optimizedCount}<em>篇</em></strong>
          <small>{optimizedCount ? '升格稿已随作文保存' : '写完可一键升格'}</small>
        </div>
      </div>

      {sorted.length ? (
        <div className="essay-list">
          {sorted.map((essay) => {
            const words = essayWordCount(essay);
            return (
              <article key={essay.id} className="essay-card" onClick={() => startEdit(essay)}>
                <div className="essay-card__top">
                  <span className="essay-card__date">{essayDateLabel(essay)}</span>
                  <div className="essay-card__badges">
                    {essay.optimized?.trim() && <Badge tone="success" icon="sparkles">已优化</Badge>}
                    {!essay.body?.trim() && <Badge tone="warning">正文待补</Badge>}
                  </div>
                </div>
                <h3>{essayTitle(essay)}</h3>
                <p className="essay-card__source"><Icon name="quote" size={13} /> {essay.source || '未填写题目来源'}</p>
                <p className="essay-card__excerpt">{essayExcerpt(essay) || '还没有正文，点击继续写。'}</p>
                <div className="essay-card__meta">
                  <span><Icon name="file" size={14} /> {words} 字</span>
                  <span><Icon name="clock" size={14} /> {essayDurationLabel(essay)}</span>
                </div>
                <div className="essay-card__actions">
                  <button type="button" onClick={(event) => { event.stopPropagation(); exportOne(essay); }}>
                    <Icon name="download" size={14} /> 导出本篇
                  </button>
                  <button type="button" className="is-danger" onClick={(event) => { event.stopPropagation(); handleDelete(essay); }}>
                    <Icon name="trash" size={14} /> 删除
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon="pen"
          title="还没有收集作文"
          description="把写过的作文、考场作文或素材整理进来；题目可识图，正文可 OCR，字数自动统计。"
          action={<Button icon="pen" onClick={startNew}>写第一篇</Button>}
        />
      )}

      <EssayModal
        open={open}
        initial={editing}
        onClose={() => { setOpen(false); setEditing(null); }}
        onSave={onSaveEssay}
        ai={ai}
        onOpenSettings={openAISettings}
      />
    </div>
  );
}
