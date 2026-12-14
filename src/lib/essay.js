import { formatDate } from './format.js';

export const ESSAY_DURATION_PRESETS = [30, 45, 60, 90];

export function countEssayChars(text = '') {
  return Array.from(String(text).replace(/\s+/g, '')).length;
}

export function essayTitle(essay) {
  return String(essay?.title || '').trim() || '未命名作文';
}

export function essayDateLabel(essay) {
  const date = String(essay?.date || '').trim();
  if (date) return date.replace(/-/g, '.');
  return formatDate(essay?.createdAt, 'YYYY.MM.DD');
}

export function essayDurationLabel(essay) {
  const minutes = Number(essay?.durationMin);
  return Number.isFinite(minutes) && minutes > 0 ? `${minutes} 分钟` : '未记录';
}

export function essayWordCount(essay) {
  const stored = Number(essay?.wordCount);
  if (Number.isFinite(stored) && stored > 0) return stored;
  return countEssayChars(essay?.body || '');
}

export function essayExcerpt(essay, length = 120) {
  const clean = String(essay?.body || '').replace(/\s+/g, ' ').trim();
  return clean.length > length ? `${clean.slice(0, length)}…` : clean;
}

export function sanitizeFilename(name = '') {
  return String(name)
    .replace(/[\\/:*?"<>|\n\r\t]+/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60) || '作文';
}

export function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function inline(text) {
  return escapeHtml(text)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
}

function renderPreserve(text = '') {
  const value = escapeHtml(text);
  if (!value.trim()) return '<p class="muted">未填写</p>';
  return `<p class="body-text">${value.replace(/\n/g, '<br>')}</p>`;
}

function renderMarkdown(text = '') {
  const source = String(text).replace(/\r/g, '').trim();
  if (!source) return '<p class="muted">未生成</p>';
  const lines = source.split('\n');
  const blocks = [];
  let list = [];
  let ordered = false;
  const flushList = () => {
    if (!list.length) return;
    blocks.push(`<${ordered ? 'ol' : 'ul'}>${list.map((item) => `<li>${inline(item)}</li>`).join('')}</${ordered ? 'ol' : 'ul'}>`);
    list = [];
  };
  lines.forEach((raw) => {
    const line = raw.trim();
    if (!line) { flushList(); return; }
    const heading = line.match(/^(#{1,4})\s+(.*)$/);
    if (heading) {
      flushList();
      const level = Math.min(6, heading[1].length + 1);
      blocks.push(`<h${level}>${inline(heading[2])}</h${level}>`);
      return;
    }
    const bullet = line.match(/^[-*•]\s+(.*)$/);
    if (bullet) {
      if (ordered) flushList();
      ordered = false;
      list.push(bullet[1]);
      return;
    }
    const numbered = line.match(/^\d+[.、)]\s+(.*)$/);
    if (numbered) {
      if (!ordered) flushList();
      ordered = true;
      list.push(numbered[1]);
      return;
    }
    flushList();
    if (/^>\s?/.test(line)) {
      blocks.push(`<blockquote>${inline(line.replace(/^>\s?/, ''))}</blockquote>`);
      return;
    }
    blocks.push(`<p>${inline(line)}</p>`);
  });
  flushList();
  return blocks.join('\n');
}

function imageTag(src, alt) {
  if (!src || !/^data:image\//i.test(src)) return '';
  return `<figure><img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}"><figcaption>${escapeHtml(alt)}</figcaption></figure>`;
}

const EXPORT_CSS = `
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body { margin: 0; background: #f6f2ea; color: #2b2a26; font-family: "Songti SC", "Noto Serif SC", Georgia, serif; line-height: 1.85; }
  .wrap { max-width: 860px; margin: 0 auto; padding: 46px 26px 70px; }
  .export-head { border-bottom: 2px solid #2b3a42; padding-bottom: 18px; margin-bottom: 28px; }
  .brand { font-size: 12px; letter-spacing: .16em; color: #8a5a44; font-family: -apple-system, "PingFang SC", sans-serif; }
  .export-head h1 { margin: 8px 0 6px; font-size: 28px; letter-spacing: .04em; }
  .export-head p { margin: 0; color: #777; font-size: 12px; font-family: -apple-system, "PingFang SC", sans-serif; }
  .essay { background: #fff; border: 1px solid #e5ded2; border-radius: 14px; padding: 28px 30px 30px; margin: 0 0 26px; box-shadow: 0 12px 30px rgba(43, 58, 66, .05); }
  .essay-head { display: flex; align-items: baseline; gap: 12px; border-bottom: 1px solid #eee7db; padding-bottom: 13px; margin-bottom: 16px; }
  .essay-no { font-family: -apple-system, "PingFang SC", sans-serif; font-size: 11px; color: #b24a33; letter-spacing: .12em; }
  .essay-head h2 { flex: 1; margin: 0; font-size: 23px; letter-spacing: .03em; }
  .essay-date { color: #8a8377; font-size: 12px; font-family: -apple-system, "PingFang SC", sans-serif; white-space: nowrap; }
  .meta { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 20px; font-family: -apple-system, "PingFang SC", sans-serif; font-size: 11px; color: #5f6b70; }
  .meta span { background: #f5f1e8; border: 1px solid #e8e0d3; border-radius: 999px; padding: 3px 9px; }
  .essay section { margin-top: 22px; }
  .essay h3 { margin: 0 0 8px; font-size: 13px; letter-spacing: .08em; color: #b24a33; font-family: -apple-system, "PingFang SC", sans-serif; }
  .body-text { margin: 0; white-space: normal; font-size: 15.5px; line-height: 1.95; text-align: justify; }
  .prose { font-size: 14.5px; line-height: 1.9; }
  .prose h2, .prose h3, .prose h4 { font-size: 16px; color: #2b3a42; margin: 18px 0 6px; }
  .prose p { margin: 0 0 8px; }
  .prose ul, .prose ol { margin: 4px 0 10px; padding-left: 22px; }
  .prose li { margin: 2px 0; }
  .prose blockquote { margin: 8px 0; padding: 4px 12px; border-left: 3px solid #d8c9b5; color: #666; }
  .prose code { background: #f4f0e7; padding: 1px 4px; border-radius: 3px; font-family: ui-monospace, monospace; font-size: .9em; }
  .muted { color: #9a9488; font-size: 12px; }
  figure { margin: 8px 0 0; }
  figure img { display: block; max-width: 100%; max-height: 520px; border-radius: 8px; border: 1px solid #e5ded2; }
  figcaption { margin-top: 4px; color: #9a9488; font-size: 10px; font-family: -apple-system, "PingFang SC", sans-serif; }
  .export-foot { margin-top: 30px; color: #a39a8c; text-align: center; font-size: 11px; font-family: -apple-system, "PingFang SC", sans-serif; }
  @media print {
    @page { size: A4; margin: 16mm 15mm; }
    body { background: #fff; }
    .wrap { max-width: none; padding: 0; }
    .essay { box-shadow: none; border: 0; border-radius: 0; padding: 0; margin: 0 0 18mm; break-after: page; page-break-after: always; }
    .essay:last-child { break-after: auto; page-break-after: auto; }
    .export-head { break-after: avoid; }
  }
`;

export function buildEssayHtml(input, { title = '' } = {}) {
  const essays = (Array.isArray(input) ? input : [input]).filter(Boolean);
  const heading = title || (essays.length > 1 ? '拾遗作文本' : essayTitle(essays[0]));
  const now = formatDate(new Date(), 'YYYY.MM.DD HH:mm');
  const sections = essays.map((essay, index) => {
    const words = essayWordCount(essay);
    const promptImage = imageTag(essay.promptImage, '作文题目 / 材料原图');
    const bodyImage = imageTag(essay.bodyImage, '作文录入原图');
    return `
      <article class="essay">
        <header class="essay-head">
          <span class="essay-no">${String(index + 1).padStart(2, '0')}</span>
          <h2>${escapeHtml(essayTitle(essay))}</h2>
          <span class="essay-date">${escapeHtml(essayDateLabel(essay))}</span>
        </header>
        <div class="meta">
          <span>来源：${escapeHtml(essay.source || '未填写')}</span>
          <span>写作时长：${escapeHtml(essayDurationLabel(essay))}</span>
          <span>字数：${words} 字</span>
          <span>写作日期：${escapeHtml(essayDateLabel(essay))}</span>
        </div>
        <section>
          <h3>题目 / 材料</h3>
          ${renderPreserve(essay.title || '')}
          ${promptImage}
        </section>
        <section>
          <h3>作文正文</h3>
          ${renderPreserve(essay.body || '')}
          ${bodyImage ? `<h3 style="margin-top:18px">作文录入原图</h3>${bodyImage}` : ''}
        </section>
        <section>
          <h3>AI 自动优化</h3>
          <div class="prose">${renderMarkdown(essay.optimized || '')}</div>
        </section>
      </article>`;
  }).join('\n');
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(heading)} · 拾遗作文本</title>
<style>${EXPORT_CSS}</style>
</head>
<body>
<div class="wrap">
  <header class="export-head">
    <div class="brand">拾遗 · 高三作文本</div>
    <h1>${escapeHtml(heading)}</h1>
    <p>共 ${essays.length} 篇 · 导出于 ${escapeHtml(now)}</p>
  </header>
  ${sections || '<p class="muted">暂无作文。</p>'}
  <footer class="export-foot">由拾遗错题本独立导出，包含题目、来源、写作时长、字数、日期、作文原文、原图与 AI 优化结果。</footer>
</div>
</body>
</html>`;
}
