import { buildAIContext } from './stats.js';
import { knowledgeName, subjectById } from '../data/taxonomy.js';
import {
  GLMOCR_DEFAULT_TOKEN,
  GLMOCR_DEFAULT_URL,
  OCR_PROVIDERS,
  cleanGlmOcrMarkdown,
  glmOcrConfig,
  isGlmOcrReady,
  normalizeOcrProvider,
  recognizeWithGlmOcr,
} from './glmocr.js';

export {
  GLMOCR_DEFAULT_TOKEN,
  GLMOCR_DEFAULT_URL,
  OCR_PROVIDERS,
  cleanGlmOcrMarkdown,
  glmOcrConfig,
  isGlmOcrReady,
  normalizeOcrProvider,
  recognizeWithGlmOcr,
};

export const AI_PROVIDERS = [
  { id: 'deepseek', name: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-flash', visionModel: '' },
  { id: 'openai', name: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini', visionModel: 'gpt-4o-mini' },
  { id: 'moonshot', name: 'Moonshot / Kimi', baseUrl: 'https://api.moonshot.cn/v1', model: 'moonshot-v1-8k', visionModel: 'moonshot-v1-8k-vision-preview' },
  { id: 'zhipu', name: '智谱 GLM', baseUrl: 'https://open.bigmodel.cn/api/paas/v4', model: 'glm-4-flash', visionModel: 'glm-4v-flash', visionNote: 'GLM-4V-Flash 限时免费' },
  { id: 'qwen', name: '通义千问', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-plus', visionModel: 'qwen-vl-plus' },
  { id: 'custom', name: '自定义 / 本地模型', baseUrl: 'http://localhost:11434/v1', model: 'qwen2.5:7b', visionModel: '' },
];

// 内置体验 Key：DeepSeek 主模型（deepseek-flash）+ 智谱 GLM-4V-Flash 备用识图。
// 属于公用测试额度，可能限流或失效；长期使用建议换成自己的 Key。
export const TEST_AI_KEYS = {
  main: {
    provider: 'deepseek',
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-flash',
    apiKey: 'sk-0ec2fbd1333642a9be06c12b499bdda3',
  },
  vision: {
    visionProvider: 'zhipu',
    visionBaseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    visionModel: 'glm-4v-flash',
    visionApiKey: 'd1be899cec58455f802090181149cac7.wLY4i6ZsAIIbZTvo',
  },
};

export const THINKING_LEVELS = [
  { id: 'off', name: '关闭（默认，最省 token）', note: '不输出思考过程，速度最快、开销最低' },
  { id: 'low', name: '低', note: '保留少量思考，适合薄弱点分析等复杂任务' },
  { id: 'high', name: '高', note: '接近 DeepSeek 默认档位，token 消耗最高' },
];

export function normalizeThinkingLevel(value) {
  return ['off', 'low', 'high'].includes(value) ? value : 'off';
}

/**
 * 1.0.7 迁移：旧版本默认的「低思考」在用户没有主动改过的情况下改为「关闭」以省 token；
 * 用户在设置里主动选过（thinkingLevelExplicit=true）则尊重其选择。
 */
export function migrateThinkingLevel(ai = {}) {
  const stored = ai?.thinkingLevel;
  if (ai?.thinkingLevelExplicit === true) return normalizeThinkingLevel(stored);
  if (stored === 'low') return 'off';
  return normalizeThinkingLevel(stored);
}

// 1.0.10：内置体验 Key 的判定方式改为「文本框内容与所有曾随版本发布过的内置体验 Key 完全一致（trim 后）即锁定」。
// 更新会保留用户本机保存的 Key：如果用户一直保留的是旧版本内置 Key（例如 1.0.4–1.0.7 的旧 DeepSeek Key），
// 只对比当前 TEST_AI_KEYS 会把它误判为「自己的 Key」而允许显示；因此把历史内置 Key 一并纳入对比。
// 以后每次更换内置 Key，请把被替换的旧 Key 追加到 LEGACY_* 列表。
export const LEGACY_TEST_API_KEYS = [
  'sk-d6f76d48efaf4358976b79c944f7faff', // 1.0.4–1.0.7 内置 DeepSeek 体验 Key
];
export const LEGACY_TEST_VISION_KEYS = [];

export function builtinTestApiKeys() {
  return [TEST_AI_KEYS.main.apiKey, ...LEGACY_TEST_API_KEYS]
    .map((item) => String(item || '').trim())
    .filter(Boolean);
}

export function builtinTestVisionKeys() {
  return [TEST_AI_KEYS.vision.visionApiKey, ...LEGACY_TEST_VISION_KEYS]
    .map((item) => String(item || '').trim())
    .filter(Boolean);
}

export function isTestApiKey(value) {
  const key = String(value ?? '').trim();
  return Boolean(key && builtinTestApiKeys().includes(key));
}

export function isTestVisionKey(value) {
  const key = String(value ?? '').trim();
  return Boolean(key && builtinTestVisionKeys().includes(key));
}

export function fillTestAIKeys(ai = {}) {
  return {
    ...ai,
    enabled: true,
    ...TEST_AI_KEYS.main,
    ...TEST_AI_KEYS.vision,
    ocrProvider: 'glmocr',
    glmocrUrl: ai.glmocrUrl || GLMOCR_DEFAULT_URL,
    glmocrToken: ai.glmocrToken || GLMOCR_DEFAULT_TOKEN,
    thinkingLevel: normalizeThinkingLevel(ai.thinkingLevel),
  };
}

/**
 * 当前生效的识图引擎：'glmocr'（默认，自建 GLM-OCR）| 'vision'（旧版 AI 视觉模型）| ''
 */
export function activeOcrEngine(ai) {
  if (!ai?.enabled) return '';
  if (normalizeOcrProvider(ai) === 'vision') return isVisionReady(ai) ? 'vision' : '';
  return isGlmOcrReady(ai) ? 'glmocr' : '';
}

/**
 * 生成主模型的思考强度参数（pure，便于测试与多种服务商兼容）。
 * - DeepSeek V4（deepseek-flash / deepseek-v4-pro 等）：现在默认开启 high 强度思考，开销很大；
 *   这里显式传 thinking + reasoning_effort 控制强度，低档/关闭都能显著省 token。
 * - OpenAI o 系列 / gpt-5：传 reasoning_effort。
 * - 其他 OpenAI 兼容服务商：不传额外字段，避免 400。
 */
export function buildThinkingPayload(ai, level) {
  const mode = normalizeThinkingLevel(level ?? ai?.thinkingLevel);
  const model = String(ai?.model || '').trim();
  const baseUrl = String(ai?.baseUrl || '').trim();
  const deepseek =
    ai?.provider === 'deepseek' || /api\.deepseek\.com/i.test(baseUrl) || /^deepseek/i.test(model);
  if (deepseek) {
    if (mode === 'off') return { thinking: { type: 'disabled' } };
    return { thinking: { type: 'enabled' }, reasoning_effort: mode };
  }
  if (/^gpt-5/i.test(model)) {
    return { reasoning_effort: mode === 'off' ? 'minimal' : mode };
  }
  if (/^o[134]/i.test(model)) {
    return { reasoning_effort: mode === 'high' ? 'high' : 'low' };
  }
  return {};
}

export function isAIReady(ai) {
  return Boolean(ai?.enabled && ai?.apiKey?.trim() && ai?.baseUrl?.trim() && ai?.model?.trim());
}

export function aiStatus(ai) {
  if (!ai?.enabled) return { ready: false, label: '未启用' };
  if (!ai?.apiKey?.trim()) return { ready: false, label: '未填写 Key' };
  return { ready: true, label: '已就绪' };
}

export function aiVisionConfig(ai) {
  const mainBaseUrl = String(ai?.baseUrl || '').trim();
  const visionBaseUrl = String(ai?.visionBaseUrl || '').trim();
  const baseUrl = visionBaseUrl || mainBaseUrl;
  const visionApiKey = String(ai?.visionApiKey || '').trim();
  const mainApiKey = String(ai?.apiKey || '').trim();
  const apiKey = visionApiKey || (visionBaseUrl && visionBaseUrl !== mainBaseUrl ? '' : mainApiKey);
  return {
    provider: String(ai?.visionProvider || '').trim(),
    baseUrl,
    apiKey,
    model: String(ai?.visionModel || '').trim(),
  };
}

export function aiVisionModel(ai) {
  return aiVisionConfig(ai).model;
}

export function isVisionReady(ai) {
  const vision = aiVisionConfig(ai);
  return Boolean(ai?.enabled && vision.baseUrl && vision.apiKey && vision.model);
}

export function maxTokensFor(ai, requested) {
  const wanted = Number(requested) > 0 ? Number(requested) : 1400;
  const zhipu = ai?.provider === 'zhipu' || /bigmodel\.cn/i.test(String(ai?.baseUrl || ''));
  return zhipu ? Math.max(1, Math.min(wanted, 1024)) : wanted;
}

function extractContent(message) {
  if (!message) return '';
  if (typeof message.content === 'string') return message.content;
  if (Array.isArray(message.content)) {
    return message.content
      .map((part) => {
        if (typeof part === 'string') return part;
        if (part && typeof part.text === 'string') return part.text;
        return '';
      })
      .join('');
  }
  return '';
}

function isReasoningModel(model) {
  return /reasoner|(^|[-_/])r1|(^|[-_/])o1|(^|[-_/])o3/i.test(String(model || ''));
}

async function callOnce({ endpoint, headers, payload, timeout, model }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      const detail = body?.error?.message || body?.message || `HTTP ${response.status}`;
      let message;
      if (response.status === 401) message = 'API Key 无效或已过期（401）。';
      else if (response.status === 429) message = '请求太频繁或额度不足（429），已自动重试一次。';
      else message = `模型接口返回错误：${detail}`;
      const error = new Error(message);
      error.retryable = response.status === 429 || response.status >= 500;
      throw error;
    }
    const choice = (body?.choices || [])[0] || {};
    const message = choice.message || {};
    const content = extractContent(message);
    const finishReason = choice.finish_reason || '';
    if (!content.trim()) {
      const error = new Error(
        `模型没有返回最终答案${finishReason ? '（' + finishReason + '）' : ''}，已自动重试；仍失败请稍后再试或换一个模型。`,
      );
      error.retryable = true;
      error.emptyResponse = true;
      // 思考模式把 max_tokens 用完导致正文为空时，标记出来，后面自动降级为关闭思考再试一次
      error.reasoningTruncated = finishReason === 'length';
      throw error;
    }
    return { content, usage: body.usage || null, model: body.model || model };
  } catch (error) {
    if (error.name === 'AbortError') {
      const timeoutError = new Error('请求超时，请检查网络或换一个更快的模型。');
      timeoutError.retryable = false;
      throw timeoutError;
    }
    if (error instanceof TypeError) {
      const networkError = new Error('无法连接模型接口，可能是网络、Base URL 或跨域（CORS）限制。');
      networkError.retryable = true;
      throw networkError;
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export async function callAI(
  ai,
  messages,
  { temperature, maxTokens = 1400, timeout = 60_000, thinking } = {},
) {
  if (!isAIReady(ai)) {
    throw new Error('AI 尚未启用：请先在设置页填写 API Key，并打开 AI 开关。');
  }
  let targetEndpoint = ai.baseUrl.trim().replace(/\/+$/, '');
  if (!/\/chat\/completions$/.test(targetEndpoint)) targetEndpoint += '/chat/completions';
  const bridge = typeof window !== 'undefined' ? window.ShiyiBridge : null;
  const nativeProxy = bridge
    ? 'http://127.0.0.1:47822/__ai_proxy'
    : typeof navigator !== 'undefined' && /ShiyiDesktop/i.test(navigator.userAgent)
      ? 'http://127.0.0.1:47821/__ai_proxy'
      : '';
  const endpoint = nativeProxy || targetEndpoint;
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${ai.apiKey.trim()}`,
  };
  if (nativeProxy) headers['X-Shiyi-Target'] = targetEndpoint;

  const payload = {
    model: ai.model.trim(),
    messages,
    max_tokens: maxTokensFor(ai, maxTokens),
    stream: false,
  };
  // 思考强度：vision / 连通性测试等确定性任务可显式传 thinking: 'off'（关闭思考）
  const thinkingConfig = thinking === false ? {} : buildThinkingPayload(ai, thinking ?? ai.thinkingLevel);
  Object.assign(payload, thinkingConfig);
  const thinkingActive = thinkingConfig.thinking?.type === 'enabled';
  if (!isReasoningModel(ai.model) && !thinkingActive && !(thinkingConfig.reasoning_effort && !thinkingConfig.thinking)) {
    payload.temperature = temperature ?? Number(ai.temperature ?? 0.4);
  }

  const maxAttempts = 2;
  let lastError;
  let reasoningFallbackUsed = false;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await callOnce({ endpoint, headers, payload, timeout, model: ai.model });
    } catch (error) {
      lastError = error;
      // 思考过程把输出预算吃光 → 自动关闭思考再试一次，避免空返回与无意义重试
      if (error.reasoningTruncated && payload.thinking?.type === 'enabled' && !reasoningFallbackUsed) {
        reasoningFallbackUsed = true;
        payload.thinking = { type: 'disabled' };
        delete payload.reasoning_effort;
        attempt -= 1;
        continue;
      }
      // 1.0.7：正文为空不再盲目重发一次完整请求（输入 token 会重复计费）；直接提示用户手动重试
      if (error.emptyResponse) throw error;
      if (error.retryable && attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 900));
        continue;
      }
      throw error;
    }
  }
  throw lastError;
}

export async function testAIConnection(ai) {
  const result = await callAI(
    { ...ai, enabled: true },
    [
      { role: 'system', content: '你是一个连通性测试助手。' },
      { role: 'user', content: '只回复两个字：正常。' },
    ],
    { maxTokens: 40, temperature: 0, timeout: 25_000, thinking: 'off' },
  );
  return result;
}

const SYSTEM_VISION_OCR = `你是一个精准的试题 OCR 工具。你只做文字识别与版面还原，不解答题目、不添加解释。
要求：
1. 原样输出图片中的题目文字，保留题号、选项、公式、单位与换行。
2. 如果图片中有“题目 / 答案 / 解析 / 我的答案 / 错因”等栏目标题，请保留标题并单独成行。
3. 数学公式必须用常见 Unicode 符号表示（如 x²、√、≤、≠、∠、△、Ω、₀₁₂）；禁止输出 LaTeX 命令或美元符号（\frac、\sqrt、$...$、\(...\)）。
4. 多道题按题号逐题输出；不要合并或改写题意。
5. 手写批注也一并识别，但不要臆造图片中不存在的内容。`;

export async function ocrImageWithAI(ai, dataUrl, { onProgress, instruction, system, maxTokens = 3200 } = {}) {
  const vision = aiVisionConfig(ai);
  if (!vision.baseUrl) {
    throw new Error('还没有填写识图接口地址，请到「设置 → AI 大模型接入」中配置识图服务。');
  }
  if (!vision.apiKey) {
    throw new Error('还没有填写识图 API Key；识图服务商与主模型不同时，Key 不能复用。');
  }
  if (!vision.model) {
    throw new Error('还没有填写识图模型，请在设置里填写，例如 glm-4v-flash。');
  }
  if (typeof onProgress === 'function') onProgress(0.08);
  const result = await callAI(
    {
      ...ai,
      provider: vision.provider || ai.provider,
      baseUrl: vision.baseUrl,
      apiKey: vision.apiKey,
      model: vision.model,
      enabled: true,
    },
    [
      { role: 'system', content: system || SYSTEM_VISION_OCR },
      {
        role: 'user',
        content: [
          {
            type: 'text',
            text: instruction || '请识别这张图片里的题目文字。只输出识别到的原文，不要解答，不要总结。',
          },
          { type: 'image_url', image_url: { url: dataUrl } },
        ],
      },
    ],
    { maxTokens, temperature: 0, timeout: 120_000, thinking: 'off' },
  );
  if (typeof onProgress === 'function') onProgress(1);
  return result;
}

function parseJsonObject(text) {
  const cleaned = String(text || '')
    .replace(/```json/gi, '')
    .replace(/```/g, '')
    .trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end <= start) {
    throw new Error('AI 没有返回可解析的成绩数据，请换一张更清晰的截图或手动录入');
  }
  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1));
    if (!parsed || typeof parsed !== 'object') throw new Error('bad');
    return parsed;
  } catch (error) {
    throw new Error('AI 返回的成绩 JSON 不完整，请重试、换一张更清晰的截图，或手动补录');
  }
}

const EXAM_TABLE_SYSTEM = `你是一个成绩单表格解析器。你只输出一个 JSON 对象，不解释、不解答、不使用 Markdown 代码块。
没有的数字、空单元格、短横线都用 null；不要编造图片里不存在的数据。`;

const EXAM_TABLE_MAIN_PROMPT = `请识别图片中“我的成绩”表，只输出 JSON。
列：科目、分数、区位次、校位次、班位次、教学班位次、一本分差、本科分差；表格下方可能还有“物理等级分 / 化学等级分 / 生物等级分”。
输出格式：
{"name":"考试名称","date":"YYYY-MM-DD 或空字符串","total":[总分,区位次,校位次,班位次,教学班位次,一本分差,本科分差,总分满分],"subjects":[["语文",分数,区位次,校位次,班位次,教学班位次,一本分差,本科分差,等级分],["数学",...],["英语",...],["物理",...],["化学",...],["生物",...]]}
规则：
- 按 语文、数学、英语、物理、化学、生物 顺序输出 6 行；
- “总分”行不要放进 subjects；
- 等级分只填物理/化学/生物（对应“物理等级分”等），其他填 null；
- 没有的数字用 null；
- 只输出 JSON。`;

const EXAM_TABLE_CLASS_PROMPT = `请识别图片中“班级信息”表，只输出 JSON。
列：科目、行政班平均分、行政班最高分、教学班平均分、教学班最高分。
输出格式：
{"subjects":[["语文",行政班平均分,行政班最高分,教学班平均分,教学班最高分],["数学",...],["英语",...],["物理",...],["化学",...],["生物",...]]}
规则：按 6 科顺序；没有的数字用 null；只输出 JSON。`;

export async function extractExamTable(ai, dataUrl, part = 'main') {
  const vision = aiVisionConfig(ai);
  if (!vision.baseUrl || !vision.apiKey || !vision.model) {
    throw new Error('还没有配置识图模型，请先在设置里填写识图服务的 Base URL、Key 和模型');
  }
  const result = await callAI(
    {
      ...ai,
      provider: vision.provider || ai.provider,
      baseUrl: vision.baseUrl,
      apiKey: vision.apiKey,
      model: vision.model,
      enabled: true,
    },
    [
      { role: 'system', content: EXAM_TABLE_SYSTEM },
      {
        role: 'user',
        content: [
          { type: 'text', text: part === 'class' ? EXAM_TABLE_CLASS_PROMPT : EXAM_TABLE_MAIN_PROMPT },
          { type: 'image_url', image_url: { url: dataUrl } },
        ],
      },
    ],
    { maxTokens: 1400, temperature: 0, timeout: 120_000, thinking: 'off' },
  );
  return parseJsonObject(result.content);
}


const SYSTEM_ESSAY_OCR = `你是一个中文作文 OCR 工具。你只做文字识别与分段，不批改、不润色、不续写。
要求：
1. 原样输出图片中的作文题目、材料或正文，保留段落、标点和换行。
2. 不添加原文没有的内容；看不清的字用“□”占位，不要猜写。
3. 手写作文按自然段输出；如果图片中有标题，保留标题并单独成行。
4. 不输出解释、评分、修改建议或 Markdown 代码块。`;

export async function ocrEssayImage(ai, dataUrl, kind = 'body') {
  const instruction = kind === 'prompt'
    ? '请识别图片中的作文题目、材料和写作要求，原样输出，保留段落与换行；不要改写、不要添加标题。'
    : '请识别图片中的作文正文，原样输出，保留自然段、标点与换行；不要润色、不要批改、不要续写。';
  const result = await ocrImageWithAI(ai, dataUrl, {
    instruction,
    system: SYSTEM_ESSAY_OCR,
    maxTokens: kind === 'body' ? 4096 : 1800,
  });
  return String(result.content || '').trim();
}

const SYSTEM_ESSAY_COACH = `你是一位资深高中语文教师，长期批改高考作文。你只输出最终诊断、升格稿和可执行修改建议，不输出思考过程、草稿或自我检查。
要求：
1. 严格围绕高考议论文/记叙文的评分要求，先指出最影响得分的问题。
2. 升格时保留学生原有观点、素材和语气，不另起炉灶，不编造学生没有提供的经历。
3. 结构清楚，段落完整，语言具体，避免空泛套话。
4. 输出使用 Markdown 小标题和列表；不要使用 LaTeX。`;

export async function optimizeEssay(ai, essay) {
  const body = String(essay?.body || '').trim();
  if (!body) throw new Error('请先填写或识别作文正文，再做优化。');
  const prompt = `请对下面这篇高三作文做“自动优化/升格”。按以下结构输出：
## 诊断
用 3-5 条指出最影响得分的问题（立意、结构、论证或细节、语言、字数）。
## 升格稿
在不改变学生核心观点和素材的前提下，给出完整升格稿，保留原文段落的基本顺序；如果原文较短，可扩写到接近 800 字；不要只给修改片段。
## 可迁移修改点
给出 5 条下次写作可以直接复用的修改要点。
诊断与修改点尽量精炼；升格稿必须完整。

作文题目 / 材料：${essay.title || '未填写'}
题目来源：${essay.source || '未填写'}
写作时长：${essay.durationMin ? essay.durationMin + ' 分钟' : '未记录'}
学生原文字数：${essay.wordCount || Array.from(body.replace(/\s+/g, '')).length} 字

学生原文：
${body}`;
  return callAI(ai, [
    { role: 'system', content: SYSTEM_ESSAY_COACH },
    { role: 'user', content: prompt },
  ], { maxTokens: 2400, temperature: 0.5, timeout: 120_000 });
}

const SYSTEM_EXAM_COACH = `你是一位资深高三全科教研老师，服务对象是准备高考的理科考生。
要求：
1. 只谈应试提分、查漏补缺、复盘与训练，不谈社交和空泛鼓励。
2. 结论先行，条理清晰，使用简短 Markdown 小标题和列表。
3. 结合用户提供的错题数据，不编造不存在的错题。
4. 数学/物理/化学公式用可读的纯文本或 Unicode 表达，避免依赖 LaTeX 渲染。
5. 建议必须能在 7 天内执行，给出题量、时长和检验方式。
6. 只输出最终结论和可执行建议，不要输出思考过程、推理步骤、草稿或自我检查。`;

export async function explainQuestion(ai, question) {
  const subject = subjectById(question.subject).name;
  const knowledge = knowledgeName(question.subject, question.knowledge);
  const prompt = `请针对下面这道高三错题做“错题精讲”。按以下结构输出：
一、考点定位（对应考纲与知识模块）
二、我的错因诊断（结合错误类型与个人错因）
三、正确解法（分步骤，必要时给易错提醒）
四、同类题迁移（给出 1 道相似题，附答案要点）
五、30 秒复述清单（3 条以内）
各节简洁，全文不超过 900 字，不要复述题目原文。

学科：${subject}
知识点：${knowledge}
难度：${question.difficulty}/5
错题星级：${question.stars}/5
错误类型：${question.mistakeType}
题目：${question.stem}
正确答案：${question.answer || '未填写'}
我的错误答案：${question.myAnswer || '未填写'}
原解析：${question.analysis || '未填写'}
个人错因：${question.wrongReason || '未填写'}`;
  return callAI(ai, [
    { role: 'system', content: SYSTEM_EXAM_COACH },
    { role: 'user', content: prompt },
  ], { maxTokens: 1500, temperature: 0.4, timeout: 120_000 });
}

export async function analyzeWeakness(ai, questions, settings, focusSubject = 'all', exams = [], examPlan = []) {
  const context = buildAIContext(questions, settings, exams, examPlan);
  const scope = focusSubject === 'all' ? '全科（语数英 + 所选三门）' : subjectById(focusSubject).name;
  const prompt = `下面是这位高三学生的错题本和历次考试成绩数据（JSON）。请做一次${scope}薄弱点诊断。
数据说明：成绩格式不统一——有的只有总分，有的只有单科/排名/备注，不同考试满分也可能不同，缺失是正常的。成绩里可能同时有原始分和等级分（赋分）、区/校/班/教学班位次、一本/本科分差、班级平均/最高；原始分和等级分不要混，班级平均/最高通常是原始分。缺失就明确写“数据不足”，不要编造，也不要直接横比不同满分的原始分。
请按以下结构输出：
## 成绩趋势
用 3-5 条说明最近几次的总分/得分率/排名变化、各科波动、大考与模拟考的差异；没有成绩数据就写“暂无成绩记录”。
## 最薄弱的两个知识模块
用 3 句话总结，引用错题和成绩证据。
## 3 个最该优先补的“知识点 × 错因”
逐条写：知识点、错因、依据、怎么练。
## 可能被忽视的风险
结合新错题未复盘、某科长期无记录、成绩波动等。
## 未来 7 天训练安排
每天 20-30 分钟，写清任务和题量；如果 upcomingExams 里有 7 天内的考试，要为它让路。
不要泛泛而谈，务必引用关键数据；全文控制在 1200 字以内，不要整段复述 JSON。

数据：${JSON.stringify(context)}`;
  return callAI(ai, [
    { role: 'system', content: SYSTEM_EXAM_COACH },
    { role: 'user', content: prompt },
  ], { maxTokens: 1800, temperature: 0.4, timeout: 120_000 });
}

export async function generateReviewPlan(ai, questions, settings, exams = [], examPlan = []) {
  const context = buildAIContext(questions, settings, exams, examPlan);
  const prompt = `根据下面的错题本和历次考试成绩数据，生成一份“未来 7 天复盘计划”。
要求：
- 成绩数据格式不统一；缺失就明确说明，不要编造。
- 7 天计划优先服务最近的考试：如果 upcomingExams 里有 7 天内的考试，前 5 天按薄弱科和错题补漏，最后 1-2 天整卷/错题回看，不塞新难题；考前一天减量。
- 结合成绩里的位次、一本/本科分差和班级平均，判断优先补哪一科；不要把所有科目平均分配。
- 如果没有近期考试，按薄弱知识点和错题优先级安排。
- 每天给出：复盘主题、优先题号/知识点、建议时长、输出任务（口述/重做/变式）。
- 优先安排 4–5 星错题和已逾期错题。
- 至少留出 1 天做整卷重练。
- 最后给出下一次考试的可量化目标（总分/位次/单科）；数据不足就写“待补充”。
- 使用紧凑表格或清单，全文控制在 1000 字以内，不重复贴原始数据，简洁可执行。

数据：${JSON.stringify(context)}`;
  return callAI(ai, [
    { role: 'system', content: SYSTEM_EXAM_COACH },
    { role: 'user', content: prompt },
  ], { maxTokens: 1500, temperature: 0.4, timeout: 120_000 });
}

export async function generateSimilarQuestions(ai, question) {
  const subject = subjectById(question.subject).name;
  const knowledge = knowledgeName(question.subject, question.knowledge);
  const prompt = `请基于下面这道错题，出 2 道“同考点、不同情境”的变式题（不要原题改数字）。
对每道题给出：题目、答案、关键步骤、它检测的易错点。答案与步骤尽量精炼，总字数控制在 700 字以内。
学科：${subject}；知识点：${knowledge}；难度：${question.difficulty}/5。
原题：${question.stem}
原答案：${question.answer || '未填写'}`;
  return callAI(ai, [
    { role: 'system', content: SYSTEM_EXAM_COACH },
    { role: 'user', content: prompt },
  ], { maxTokens: 1100, temperature: 0.4, timeout: 120_000 });
}

export const AI_CAPABILITIES = [
  {
    id: 'analysis',
    name: '薄弱点分析',
    description: '基于错题分布，定位最该补的知识模块与错因。',
    ready: true,
  },
  {
    id: 'explain',
    name: '错题精讲',
    description: '按考点、错因、解法、迁移四步讲解单题。',
    ready: true,
  },
  {
    id: 'plan',
    name: '复习计划',
    description: '按优先级生成 7 天可执行的复盘安排。',
    ready: true,
  },
  {
    id: 'similar',
    name: '同类题推送',
    description: '生成同考点变式题，验证是否真正掌握。',
    ready: true,
  },
  {
    id: 'paper',
    name: 'AI 智能组卷',
    description: '按薄弱点自动选题、补题。接口已预留。',
    ready: false,
  },
  {
    id: 'report',
    name: '阶段学习报告',
    description: '周/月学习报告与趋势解读。接口已预留。',
    ready: false,
  },
  {
    id: 'essay',
    name: '作文自动优化',
    description: '保留原意，输出诊断、完整升格稿和可迁移修改点。',
    ready: true,
  },
];
