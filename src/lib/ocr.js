export async function fileToImage(file) {
  if (!file || !file.type?.startsWith('image/')) {
    throw new Error('请选择图片文件（JPG、PNG、HEIC 等）。');
  }
  const dataUrl = await readAsDataURL(file);
  const image = await loadImage(dataUrl);
  const max = 2000;
  const scale = Math.min(1, max / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  const png = file.type === 'image/png';
  return {
    dataUrl: canvas.toDataURL(png ? 'image/png' : 'image/jpeg', 0.92),
    width: canvas.width,
    height: canvas.height,
    originalName: file.name,
  };
}

export async function compressImage(dataUrl, max = 1400, quality = 0.8) {
  const image = await loadImage(dataUrl);
  const scale = Math.min(1, max / Math.max(image.width, image.height));
  if (scale === 1 && dataUrl.length < 900_000) return dataUrl;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', quality);
}

/**
 * 按 0–1000 归一化 bbox 裁剪图片区域（1.11 自动分题：为每道题保存独立原图）。
 * padding 为归一化边距（例如 0.015 表示上下左右各多留 1.5%），maxSize 限制输出最长边。
 */
export async function cropImageRegion(dataUrl, bbox, { padding = 0.015, maxSize = 1400, quality = 0.86 } = {}) {
  if (!Array.isArray(bbox) || bbox.length !== 4) throw new Error('裁剪区域无效');
  const image = await loadImage(dataUrl);
  const [nx1, ny1, nx2, ny2] = bbox.map(Number);
  if (![nx1, ny1, nx2, ny2].every(Number.isFinite)) throw new Error('裁剪区域无效');
  const pad = Math.max(0, Number(padding) || 0) * 1000;
  const x1 = Math.max(0, Math.floor(((nx1 - pad) / 1000) * image.width));
  const y1 = Math.max(0, Math.floor(((ny1 - pad) / 1000) * image.height));
  const x2 = Math.min(image.width, Math.ceil(((nx2 + pad) / 1000) * image.width));
  const y2 = Math.min(image.height, Math.ceil(((ny2 + pad) / 1000) * image.height));
  const width = Math.max(1, x2 - x1);
  const height = Math.max(1, y2 - y1);
  const scale = Math.min(1, (Number(maxSize) || 1400) / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, x1, y1, width, height, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', Math.min(0.95, Math.max(0.5, Number(quality) || 0.86)));
}

export function readAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('读取图片失败。'));
    reader.readAsDataURL(file);
  });
}

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('图片解析失败，请换一张图片。'));
    img.src = src;
  });
}

const HEADING_WORDS = {
  stem: ['题目', '原题', '题干', 'question'],
  answer: ['参考答案', '正确答案', '标准答案', '答案', 'answer'],
  myAnswer: ['我的答案', '我的解答', '错误答案', '错答', 'my answer'],
  analysis: ['答案解析', '答案与解析', '解析', '详解', '分析', '解答', '解题思路', '思路', 'analysis', 'explanation'],
  wrongReason: ['错因分析', '错因', '错误原因', '失分原因', '做错原因', '我的错因', '易错点', 'reason'],
};

function escapeRegExp(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchHeading(line) {
  const cleaned = String(line)
    .trim()
    .replace(/^#{1,6}\s*/, '')
    .replace(/^[>*•·–—-]\s+/, '')
    .replace(/^\d+[.、)]\s*/, '')
    .replace(/\*\*/g, '')
    .replace(/__/g, '')
    .replace(/`/g, '')
    .trim();
  if (!cleaned) return null;

  const bracket = cleaned.match(/^【\s*([^】]{1,16}?)\s*】\s*[：:]?\s*(.*)$/);
  if (bracket) {
    const key = bracket[1].replace(/\s+/g, '').toLowerCase();
    for (const field of Object.keys(HEADING_WORDS)) {
      if (HEADING_WORDS[field].some((word) => word.toLowerCase() === key)) {
        return { field, rest: bracket[2] };
      }
    }
  }

  for (const field of Object.keys(HEADING_WORDS)) {
    for (const word of HEADING_WORDS[field]) {
      const re = new RegExp('^' + escapeRegExp(word) + '\\s*[：:]\\s*(.*)$', 'i');
      const matched = cleaned.match(re);
      if (matched) return { field, rest: matched[1] };
    }
  }

  const exact = cleaned.replace(/[：:]\s*$/, '').trim();
  for (const field of Object.keys(HEADING_WORDS)) {
    if (HEADING_WORDS[field].some((word) => word.toLowerCase() === exact.toLowerCase())) {
      return { field, rest: '' };
    }
  }
  return null;
}

/**
 * 将 OCR 全量文本按常见标题切成结构化字段。
 * 无法识别标题时，全部作为题干，避免丢字。
 * 同时兼容 AI 识图输出的 Markdown 标题与加粗标题。
 */
export function parseOCRText(raw = '') {
  const text = String(raw)
    .replace(/\r/g, '')
    .replace(/[\u200b-\u200d\ufeff]/g, '')
    .replace(/\*\*/g, '')
    .replace(/__/g, '')
    .replace(/`/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (!text) return { stem: '', answer: '', myAnswer: '', analysis: '', wrongReason: '', raw: '' };

  const sections = { stem: [], answer: [], myAnswer: [], analysis: [], wrongReason: [] };
  let current = 'stem';
  let foundHeading = false;

  text.split('\n').forEach((line) => {
    const trimmed = line.trim();
    const heading = matchHeading(trimmed);
    if (heading) {
      current = heading.field;
      foundHeading = true;
      if (heading.rest) sections[current].push(heading.rest);
      return;
    }

    if (current === 'analysis' && /^[A-Za-zＡ-ＺΔ△][：:]\s*\S/.test(trimmed)) {
      if (/(?:错|误|漏|忘|忽略|粗心|不会|导致|看错|算错)/.test(trimmed)) {
        current = 'wrongReason';
        foundHeading = true;
        sections.wrongReason.push(trimmed.replace(/^[A-Za-zＡ-ＺΔ△][：:]\s*/, ''));
        return;
      }
    }

    sections[current].push(line);
  });

  if (!foundHeading) {
    return { stem: text, answer: '', myAnswer: '', analysis: '', wrongReason: '', raw: text };
  }
  return {
    stem: sections.stem.join('\n').trim(),
    answer: sections.answer.join('\n').trim(),
    myAnswer: sections.myAnswer.join('\n').trim(),
    analysis: sections.analysis.join('\n').trim(),
    wrongReason: sections.wrongReason.join('\n').trim(),
    raw: text,
  };
}

let workerRef = null;
let workerLang = '';
let progressHandler = null;

function makeLogger() {
  return (message) => {
    if (typeof progressHandler !== 'function') return;
    const status = String(message?.status || '');
    const progress = Math.max(0, Math.min(1, Number(message?.progress) || 0));
    if (status.includes('recognizing')) progressHandler(0.32 + 0.68 * progress);
    else if (status.includes('language')) progressHandler(0.06 + 0.18 * progress);
    else if (status.includes('initializing api')) progressHandler(0.3);
    else if (status.includes('core') || status.includes('tesseract')) progressHandler(0.02 + 0.06 * progress);
  };
}

async function getOCRWorker(lang) {
  if (workerRef && workerLang === lang) return workerRef;
  if (workerRef) {
    try {
      await workerRef.terminate();
    } catch {
      // ignore
    }
    workerRef = null;
    workerLang = '';
  }
  const { createWorker } = await import('tesseract.js');
  const origin = window.location.origin;
  const worker = await createWorker(lang, 1, {
    workerPath: `${origin}/ocr/worker.min.js`,
    corePath: `${origin}/ocr/core/tesseract-core-simd-lstm.wasm.js`,
    langPath: `${origin}/ocr/lang`,
    gzip: true,
    logger: makeLogger(),
    errorHandler: (err) => {
      console.error('OCR worker error', err);
    },
  });
  workerRef = worker;
  workerLang = lang;
  return worker;
}

export async function recognizeImage(dataUrl, onProgress, lang = 'chi_sim') {
  progressHandler = typeof onProgress === 'function' ? onProgress : null;
  try {
    const worker = await getOCRWorker(lang);
    const result = await worker.recognize(dataUrl);
    return {
      text: result?.data?.text || '',
      confidence: Math.round(result?.data?.confidence || 0),
      words: result?.data?.words?.length || 0,
    };
  } finally {
    progressHandler = null;
  }
}

export async function terminateOCR() {
  progressHandler = null;
  if (!workerRef) return;
  try {
    await workerRef.terminate();
  } finally {
    workerRef = null;
    workerLang = '';
  }
}
