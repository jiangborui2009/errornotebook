// 自动分题（1.11）：同一张照片里有多道题时，按题号边界把 OCR 结果拆成可勾选的题目块。
// 输入：OCR 纯文本 + （可选）GLM-OCR 版面块 json_result（含 0–1000 归一化 bbox_2d）。
// 输出：题目块（题干/答案/解析/错因、自动归类、bbox、题号），无 DOM 依赖，便于单测。
import { cleanGlmOcrMarkdown } from './glmocr.js';
import { latexToText } from './latex.js';
import { parseOCRText } from './ocr.js';
import { KNOWLEDGE, classifyQuestion } from '../data/taxonomy.js';

export const SPLIT_MAX_QUESTION_NUMBER = 99;
export const SPLIT_MAX_GAP = 5;

const PAREN_MARKER = /^[（(]\s*\d{1,3}\s*[）)]/;
const TITLE_MARKER = /^第\s*(\d{1,3})\s*题[\s.．、:：]*?(.*)$/;
const NUM_MARKER = /^(\d{1,3})\s*([.．、)）:：])\s*(.*)$/;

/** 清理单行：去 Markdown 标记与转义，保留题目正文 */
export function cleanSplitLine(raw) {
  return String(raw ?? '')
    .replace(/\r/g, '')
    .replace(/[\u200b-\u200d\ufeff]/g, '')
    .replace(/^\s{0,3}#{1,6}\s+/, '')
    .replace(/^\s{0,3}>\s?/, '')
    .replace(/\*\*/g, '')
    .replace(/__/g, '')
    .replace(/`/g, '')
    .replace(/\\([.．、)）:：])/g, '$1')
    .trim();
}

/**
 * 是否为「顶层题号」行。
 * 支持：`1. 已知…`、`1．已知…`、`1、已知…`、`1) 已知…`、`第 3 题 已知…`。
 * 不把 `（1）`/`(1)`（通常是小问）、`1.5 倍`（小数）、`8:30`（时间）当成题号。
 */
export function matchQuestionMarker(line) {
  const cleaned = cleanSplitLine(line);
  if (!cleaned) return null;
  if (PAREN_MARKER.test(cleaned)) return null;

  const title = cleaned.match(TITLE_MARKER);
  if (title) {
    const number = Number(title[1]);
    if (number >= 1 && number <= SPLIT_MAX_QUESTION_NUMBER) {
      return { number, rest: title[2].trim(), style: 'title' };
    }
    return null;
  }

  const matched = cleaned.match(NUM_MARKER);
  if (!matched) return null;
  const number = Number(matched[1]);
  const sep = matched[2];
  const rest = matched[3].trim();
  if (!(number >= 1 && number <= SPLIT_MAX_QUESTION_NUMBER)) return null;
  // 排除小数（1.5）、时间/比例（8:30）等：分隔符后紧跟数字的一律不是题号
  if (/^\d/.test(rest)) return null;
  return { number, rest, style: sep === '、' ? 'di' : 'dot' };
}

/**
 * 从候选行中挑出「题号严格递增」的最长序列。
 * 这样能过滤掉题目正文里偶然出现的 `2.`，并兼容照片从第 12 题开始的情况。
 */
export function pickQuestionChain(candidates = []) {
  if (!Array.isArray(candidates) || candidates.length < 2) return [];
  let best = [];
  for (let i = 0; i < candidates.length; i += 1) {
    const chain = [candidates[i]];
    for (let j = i + 1; j < candidates.length; j += 1) {
      const last = chain[chain.length - 1];
      const next = candidates[j];
      if (next.number > last.number && next.number - last.number <= SPLIT_MAX_GAP) {
        chain.push(next);
      }
    }
    if (chain.length > best.length) best = chain;
  }
  return best.length >= 2 ? best : [];
}

function normalizeBbox(raw, imageSize) {
  if (!Array.isArray(raw) || raw.length !== 4) return null;
  let [x1, y1, x2, y2] = raw.map(Number);
  if (![x1, y1, x2, y2].every(Number.isFinite)) return null;
  if (x2 <= x1 || y2 <= y1) return null;
  // GLM-OCR 返回 0–1000 归一化坐标；若遇到像素坐标则按图片尺寸换算
  const width = Number(imageSize?.width) || 0;
  const height = Number(imageSize?.height) || 0;
  if ((x2 > 1000 || y2 > 1000) && width > 0 && height > 0) {
    x1 = (x1 / width) * 1000;
    x2 = (x2 / width) * 1000;
    y1 = (y1 / height) * 1000;
    y2 = (y2 / height) * 1000;
  }
  const clamp = (value) => Math.max(0, Math.min(1000, value));
  const box = [clamp(x1), clamp(y1), clamp(x2), clamp(y2)];
  if (box[2] <= box[0] || box[3] <= box[1]) return null;
  return box;
}

/** 把 GLM-OCR 的 json_result（[[block, …]] 或 [block, …]）整理为按阅读顺序排列的版面块 */
export function normalizeLayoutBlocks(layout, imageSize = null) {
  if (!Array.isArray(layout) || !layout.length) return [];
  let pages = layout;
  if (!Array.isArray(pages[0])) pages = [pages];
  const page = Array.isArray(pages[0]) ? pages[0] : [];
  return page
    .map((block, position) => ({
      content: String(block?.content ?? block?.text ?? ''),
      bbox: normalizeBbox(block?.bbox_2d ?? block?.bbox, imageSize),
      index: Number.isFinite(Number(block?.index)) ? Number(block.index) : position,
    }))
    .filter((block) => block.content.trim())
    .sort((a, b) => a.index - b.index);
}

function buildLineEntries(text, layout, imageSize) {
  const blocks = normalizeLayoutBlocks(layout, imageSize);
  const entries = [];
  if (blocks.length) {
    blocks.forEach((block, blockIndex) => {
      // 1.11 修复：GLM-OCR 版面块里的公式（$…$、\(…\)、\frac 等）也要先转成可读符号，
      // 否则分出来的题干会残留 LaTeX（markdown_result 路径已在 applyRecognition 里转过一次）。
      const content = latexToText(cleanGlmOcrMarkdown(block.content)).trim();
      if (!content) return;
      content.split('\n').forEach((line) => {
        entries.push({
          text: cleanSplitLine(line),
          raw: line,
          bbox: block.bbox,
          blockIndex,
        });
      });
    });
    if (entries.some((entry) => entry.text)) return entries;
  }
  // 纯文本兜底：同样做一次 LaTeX 转换（已转换过的文本再转一次保持不变）
  return latexToText(String(text || ''))
    .replace(/\r/g, '')
    .split('\n')
    .map((line) => ({ text: cleanSplitLine(line), raw: line, bbox: null, blockIndex: -1 }));
}

function trimBlankLines(lines) {
  const next = [...lines];
  while (next.length && !next[0]) next.shift();
  while (next.length && !next[next.length - 1]) next.pop();
  return next;
}

function unionBbox(list) {
  let box = null;
  list.forEach((item) => {
    if (!item) return;
    if (!box) box = [...item];
    else box = [Math.min(box[0], item[0]), Math.min(box[1], item[1]), Math.max(box[2], item[2]), Math.max(box[3], item[3])];
  });
  return box;
}

function resolveClassification(classifier) {
  if (!classifier) return null;
  const { subject, knowledge, knowledgeName } = classifier;
  const list = KNOWLEDGE[subject] || [];
  if (!list.length) return null;
  const matched = list.find((item) => item.id === knowledge);
  return {
    subject,
    knowledge: matched ? matched.id : list[0].id,
    knowledgeName: matched ? matched.name : list[0].name,
    mistakeType: classifier.mistakeType || '概念不清',
  };
}

/**
 * 把 OCR 结果拆成题目块。
 * @param {object} input
 * @param {string} [input.text] OCR 纯文本（cleanGlmOcrMarkdown 处理后的文本）
 * @param {any} [input.layout] GLM-OCR json_result（含 bbox_2d 的版面块）
 * @param {{width:number,height:number}} [input.imageSize] 图片尺寸（用于像素坐标兜底换算）
 * @param {Array} [input.subjects] 允许的学科列表（activeSubjects）
 * @returns {{multi:boolean, blocks:Array, preamble:string, markerCount:number, source:string}}
 */
export function splitMultiQuestion({ text = '', layout = null, imageSize = null, subjects = null } = {}) {
  const entries = buildLineEntries(text, layout, imageSize);
  const candidates = [];
  entries.forEach((entry, lineIndex) => {
    const marker = matchQuestionMarker(entry.text);
    if (marker) candidates.push({ ...marker, lineIndex });
  });
  const chain = pickQuestionChain(candidates);
  const allowed = (subject) => !Array.isArray(subjects) || !subjects.length || subjects.some((item) => item.id === subject);

  if (chain.length < 2) {
    return {
      multi: false,
      blocks: [],
      preamble: '',
      markerCount: candidates.length,
      source: entries.some((entry) => entry.bbox) ? 'layout' : 'text',
    };
  }

  const preamble = trimBlankLines(entries.slice(0, chain[0].lineIndex).map((entry) => entry.text)).join('\n');
  const blocks = [];
  chain.forEach((marker, position) => {
    const end = position + 1 < chain.length ? chain[position + 1].lineIndex : entries.length;
    const slice = entries.slice(marker.lineIndex, end);
    const bodyLines = trimBlankLines([marker.rest, ...slice.slice(1).map((entry) => entry.text)]);
    const bodyText = bodyLines.join('\n').trim();
    if (!bodyText) return;

    let parsed;
    try {
      parsed = parseOCRText(bodyText);
    } catch (error) {
      parsed = { stem: bodyText, answer: '', myAnswer: '', analysis: '', wrongReason: '' };
    }
    const stem = (parsed.stem || bodyText).trim();
    const auto = resolveClassification(classifyQuestion(stem));
    blocks.push({
      index: blocks.length,
      number: marker.number,
      label: `第 ${marker.number} 题`,
      stem,
      answer: (parsed.answer || '').trim(),
      myAnswer: (parsed.myAnswer || '').trim(),
      analysis: (parsed.analysis || '').trim(),
      wrongReason: (parsed.wrongReason || '').trim(),
      subject: auto && allowed(auto.subject) ? auto.subject : '',
      knowledge: auto && allowed(auto.subject) ? auto.knowledge : '',
      knowledgeName: auto && allowed(auto.subject) ? auto.knowledgeName : '',
      mistakeType: auto ? auto.mistakeType : '概念不清',
      bbox: unionBbox(slice.map((entry) => entry.bbox)),
      chars: bodyText.length,
      text: bodyText,
    });
  });

  return {
    multi: blocks.length >= 2,
    blocks,
    preamble,
    markerCount: chain.length,
    source: blocks.some((block) => block.bbox) ? 'layout' : 'text',
  };
}

/** 题目块预览（单行、截断） */
export function splitBlockPreview(block, max = 96) {
  const text = String(block?.stem || block?.text || '').replace(/\s+/g, ' ').trim();
  if (text.length <= max) return text;
  return `${text.slice(0, max)}…`;
}
