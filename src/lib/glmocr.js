// GLM-OCR 自建服务客户端（拾遗 1.0.9：请求携带客户端版本号，服务端只对最新版本开放识图）
// 服务端：自建服务器上的 GLM-OCR（版面分析 + OCR），经 nginx 网关以 Bearer Token 暴露。
import { APP_VERSION } from './updates.js';
import { telemetryHeaders } from './deviceId.js';

export const GLMOCR_DEFAULT_URL = 'http://221.204.237.61/glmocr/parse';
export const GLMOCR_VERSION_HEADER = 'X-Shiyi-Version';
// 1.0.10：内置 GLM-OCR 服务密钥（含历史版本）也不可通过「显示」查看；以后更换请把旧值追加到 LEGACY_GLMOCR_TOKENS
export const LEGACY_GLMOCR_TOKENS = [];

export function builtinGlmOcrTokens() {
  return [GLMOCR_DEFAULT_TOKEN, ...LEGACY_GLMOCR_TOKENS]
    .map((item) => String(item || '').trim())
    .filter(Boolean);
}

export function isBuiltinGlmOcrToken(value) {
  const token = String(value ?? '').trim();
  return Boolean(token && builtinGlmOcrTokens().includes(token));
}
export const GLMOCR_DEFAULT_TOKEN = 'syocr_fca1f185e0a14b7b656ed1aad837b9b2';
export const GLMOCR_MODEL = 'glm-ocr';

export const OCR_PROVIDERS = [
  { id: 'glmocr', name: 'GLM-OCR（自建服务，推荐）' },
  { id: 'vision', name: 'AI 视觉模型（OpenAI 兼容）' },
];

export function normalizeOcrProvider(ai) {
  return ai?.ocrProvider === 'vision' ? 'vision' : 'glmocr';
}

export function glmOcrConfig(ai = {}) {
  return {
    url: String(ai?.glmocrUrl ?? GLMOCR_DEFAULT_URL).trim(),
    token: String(ai?.glmocrToken ?? GLMOCR_DEFAULT_TOKEN).trim(),
  };
}

export function isGlmOcrReady(ai) {
  if (!ai?.enabled) return false;
  const { url, token } = glmOcrConfig(ai);
  return Boolean(url && token);
}

const NAMED_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ldquo: '“',
  rdquo: '”',
  lsquo: '‘',
  rsquo: '’',
  hellip: '…',
  mdash: '—',
  ndash: '–',
  middot: '·',
  times: '×',
  divide: '÷',
  yen: '¥',
  copy: '©',
  reg: '®',
};

export function decodeHtmlEntities(text) {
  return String(text || '').replace(/&(#[xX]?[0-9a-fA-F]+|[a-zA-Z]+);/g, (match, code) => {
    if (code[0] === '#') {
      const hex = code[1] === 'x' || code[1] === 'X';
      const num = hex ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(num) && num > 0 && num <= 0x10ffff ? String.fromCodePoint(num) : match;
    }
    const named = NAMED_ENTITIES[code.toLowerCase()];
    return named == null ? match : named;
  });
}

function htmlCellText(html) {
  return decodeHtmlEntities(
    String(html || '')
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<[^>]+>/g, ' '),
  )
    .replace(/[ \t\u00a0]+/g, ' ')
    .replace(/\s*\n\s*/g, ' ')
    .trim();
}

export function parseHtmlTable(tableHtml) {
  const rows = [];
  const trRe = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
  let tr;
  while ((tr = trRe.exec(String(tableHtml || ''))) !== null) {
    const cells = [];
    const cellRe = /<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi;
    let td;
    while ((td = cellRe.exec(tr[1])) !== null) cells.push(htmlCellText(td[1]));
    if (cells.some((c) => c)) rows.push(cells);
  }
  return rows;
}

function splitPipeRow(line) {
  let text = String(line || '').trim();
  if (text.startsWith('|')) text = text.slice(1);
  if (text.endsWith('|')) text = text.slice(0, -1);
  return text.split('|').map((cell) => cell.trim());
}

function isPipeSeparator(line) {
  const cells = splitPipeRow(line);
  return cells.length > 0 && cells.every((cell) => /^:?-{2,}:?$/.test(cell.replace(/\s+/g, '')));
}

function parsePipeTables(markdown) {
  const tables = [];
  const lines = String(markdown || '').replace(/\r/g, '').split('\n');
  let block = [];
  const flush = () => {
    if (block.length >= 2) {
      const rows = block.filter((line) => !isPipeSeparator(line)).map(splitPipeRow).filter((row) => row.some((c) => c));
      if (rows.length >= 2) tables.push(rows);
    }
    block = [];
  };
  for (const line of lines) {
    if (line.includes('|') && line.trim().length > 1) block.push(line);
    else flush();
  }
  flush();
  return tables;
}

/**
 * 从 GLM-OCR 的 Markdown 输出里按顺序提取表格（HTML 表格优先，其次 Markdown 管道表格）。
 * 返回：table[][]，每个 table 是行数组，每行是单元格字符串数组。
 */
export function extractTables(markdown) {
  const htmlTables = [];
  const tableRe = /<table[^>]*>[\s\S]*?<\/table>/gi;
  let match;
  while ((match = tableRe.exec(String(markdown || ''))) !== null) {
    const rows = parseHtmlTable(match[0]);
    if (rows.length) htmlTables.push(rows);
  }
  if (htmlTables.length) return htmlTables;
  return parsePipeTables(markdown);
}

/**
 * 把 GLM-OCR 的 Markdown 结果清理成适合输入框/纯文本展示的文字：
 * 表格转成 `a | b | c` 行，去掉标题 #、加粗、代码标记与 HTML 标签。
 */
export function cleanGlmOcrMarkdown(markdown) {
  let text = String(markdown || '').replace(/\r/g, '');
  if (!text.trim()) return '';
  text = text.replace(/<table[^>]*>[\s\S]*?<\/table>/gi, (block) => {
    const rows = parseHtmlTable(block);
    if (!rows.length) return '';
    return `\n${rows.map((cells) => cells.join(' | ')).join('\n')}\n`;
  });
  text = text
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, '');
  text = decodeHtmlEntities(text);
  const lines = text.split('\n').map((line) =>
    line
      .replace(/^\s{0,3}#{1,6}\s+/, '')
      .replace(/^\s{0,3}>\s?/, '')
      .replace(/^\s{0,3}([-*_])\1{2,}\s*$/, '')
      .replace(/^\s{0,3}[-*]\s+/, '• ')
      .replace(/\*\*/g, '')
      .replace(/^`{3,}.*$/, '')
      .replace(/`/g, '')
      .trimEnd(),
  );
  return lines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function resolveEndpoint(url) {
  const direct = String(url || '').trim();
  if (typeof window !== 'undefined' && window.ShiyiBridge) {
    return { endpoint: 'http://127.0.0.1:47822/__ai_proxy', target: direct };
  }
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  if (/ShiyiDesktop/i.test(ua)) {
    return { endpoint: 'http://127.0.0.1:47821/__ai_proxy', target: direct };
  }
  return { endpoint: direct, target: '' };
}

// 请求头（纯函数，便于测试）：1.0.9 起必须携带 X-Shiyi-Version，服务端据此停用旧版本
export function glmOcrRequestHeaders(token, target = '') {
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
    [GLMOCR_VERSION_HEADER]: APP_VERSION,
    // 1.14beta：附带匿名安装标识与平台（可在设置里关闭），仅用于统计活跃设备
    ...telemetryHeaders(),
  };
  if (target) headers['X-Shiyi-Target'] = target;
  return headers;
}

export async function recognizeWithGlmOcr(ai, dataUrl, { timeout = 180_000, onProgress } = {}) {
  if (!ai?.enabled) throw new Error('AI 尚未启用：请先在设置里打开 AI 开关。');
  const { url, token } = glmOcrConfig(ai);
  if (!url) throw new Error('还没有填写 GLM-OCR 服务地址，请到「设置 → AI 大模型接入 → 识图模型」中配置。');
  if (!token) throw new Error('还没有填写 GLM-OCR 服务密钥，请到「设置 → AI 大模型接入 → 识图模型」中配置。');
  if (!dataUrl) throw new Error('没有可识别的图片。');
  if (typeof onProgress === 'function') onProgress(0.08);

  const { endpoint, target } = resolveEndpoint(url);
  const headers = glmOcrRequestHeaders(token, target);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  let response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({ images: [dataUrl], model: GLMOCR_MODEL }),
      signal: controller.signal,
    });
  } catch (error) {
    clearTimeout(timer);
    if (error?.name === 'AbortError') {
      throw new Error('GLM-OCR 识别超时，请稍后重试，或换一张分辨率更低的图片。');
    }
    throw new Error('无法连接 GLM-OCR 服务，请检查网络，或在设置里确认 GLM-OCR 服务地址。');
  }

  try {
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      let detail = body?.message ?? body?.error ?? '';
      if (typeof detail !== 'string') detail = JSON.stringify(detail);
      // 1.0.9：服务端只允许最新版本使用识图；旧版本收到 426（或 code=version_required）
      if (response.status === 426 || body?.code === 'version_required') {
        const minVersion = body?.minVersion || '';
        const message = detail || `拾遗错题本 ${minVersion || '最新版'} 已发布：旧版本已停止识图服务，请立即更新到最新版后使用。`;
        const versionError = new Error(message);
        versionError.code = 'VERSION_REQUIRED';
        versionError.minVersion = minVersion;
        if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
          try {
            window.dispatchEvent(new CustomEvent('shiyi:version-required', { detail: { message, minVersion } }));
          } catch (eventError) {
            // 忽略事件派发失败，错误仍会抛给调用方
          }
        }
        throw versionError;
      }
      if (response.status === 401) throw new Error('GLM-OCR 服务鉴权失败（401），请检查识图服务密钥。');
      if (response.status === 413) throw new Error('图片太大，GLM-OCR 服务拒收（413），请换一张小一些的图片。');
      if (response.status >= 500) throw new Error(`GLM-OCR 服务暂时不可用（${response.status}），请稍后再试。`);
      throw new Error(`GLM-OCR 识别失败（${response.status}）${detail ? '：' + detail : ''}`);
    }
    const rawText = String(body?.markdown_result ?? body?.md_results ?? '');
    const jsonResult = body?.json_result ?? body?.layout_details ?? null;
    if (typeof onProgress === 'function') onProgress(1);
    return {
      text: cleanGlmOcrMarkdown(rawText),
      rawText,
      tables: extractTables(rawText),
      json: jsonResult,
      model: body?.model || GLMOCR_MODEL,
    };
  } finally {
    clearTimeout(timer);
  }
}
