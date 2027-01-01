// 拾遗 · 讲题台 AI 草稿（1.14 beta）
// 只在教师已配置 API Key 时调用；没有 Key 时讲题台仍可用空白模板手动编辑。
// 生成内容一律标记为「AI 草稿，需教师核对」；无法确定答案时不编造，留给教师补充。

import { callAI, isAIReady } from './ai.js';

export const AI_DRAFT_LABEL = 'AI 草稿，需教师核对';

const SYSTEM = `你是一位高三数学备课助手，为教师生成课堂讲解草稿。
硬性要求：
1. 只输出一个 JSON 对象，不要 Markdown 代码块、不要多余解释。
2. JSON 字段固定为四个字符串：answerSuggestion、steps、mistakes、followups。
3. 如果题目信息不足、题干不完整或无法确定唯一正确答案，answerSuggestion 必须是空字符串，并在 steps 末尾写明「信息不足，需教师补充」。绝对不要猜测或编造答案。
4. steps 用「1. …」的分步形式；mistakes 列出 2-3 条学生常见错误；followups 给出 1-2 道课堂追问或变式题。
5. 公式用可读的纯文本或 Unicode（如 x²、√、≤、π），不要 LaTeX 命令。
6. 全文中文，简洁，控制在 500 字以内。`;

export function buildDraftMessages(item, paper) {
  const parts = [
    `试卷：${paper?.name || '未命名试卷'}`,
    `题号：第 ${item.number} 题`,
    `答错人数：${item.wrongCount}`,
    `题目：${item.stem || '（未录入题目文本）'}`,
    `教师已录入的正确答案：${item.answer ? item.answer : '（未录入）'}`,
  ];
  if (item.tag) parts.push(`教师标注的考点：${item.tag}`);
  return [
    { role: 'system', content: SYSTEM },
    { role: 'user', content: `请为下面这道题生成课堂讲解草稿。\n\n${parts.join('\n')}` },
  ];
}

function extractJson(text) {
  const cleaned = String(text || '')
    .replace(/```json/gi, '')
    .replace(/```/g, '')
    .trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end <= start) throw new Error('AI 没有返回可解析的草稿结构，请重试或手动编辑');
  return JSON.parse(cleaned.slice(start, end + 1));
}

/** 解析 AI 返回；字段缺失一律补空字符串，不做任何推测性填充。 */
export function parseDraftResponse(text) {
  let parsed;
  try {
    parsed = extractJson(text);
  } catch (error) {
    throw new Error(error?.message || 'AI 返回的草稿无法解析，请重试或手动编辑');
  }
  const pick = (value) => (typeof value === 'string' ? value.trim() : '');
  return {
    answerSuggestion: pick(parsed?.answerSuggestion),
    steps: pick(parsed?.steps),
    mistakes: pick(parsed?.mistakes),
    followups: pick(parsed?.followups),
  };
}

export function canGenerateDraft(ai) {
  return isAIReady(ai);
}

export async function generateDraft(ai, item, paper) {
  if (!isAIReady(ai)) throw new Error('尚未配置 AI（设置 → AI 大模型接入），可先使用空白模板手动编辑');
  if (!item.stem && !item.image) throw new Error('这道题还没有题目文本或图片，请先补充原题再生成草稿');
  const result = await callAI(ai, buildDraftMessages(item, paper), {
    maxTokens: 1200,
    temperature: 0.3,
    timeout: 90_000,
  });
  const draft = parseDraftResponse(result.content);
  return { ...draft, aiModel: result.model || ai.model || '', aiAt: new Date().toISOString() };
}
