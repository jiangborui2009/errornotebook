// 1.13：内置公共 API 体验通道已关闭，客户端不再内置任何可用 Key。
// 旧版本曾把内置体验 Key 写入用户设置；升级后用「不可逆指纹」识别并清空，
// 这样既不需要保留 Key 原文，也不会把用户自己的 Key 清掉。
const RETIRED_BUILTIN_KEY_FINGERPRINTS = new Set([
  '66d9223acf545ddf', // 1.0.8–1.12 内置 DeepSeek 体验 Key（已下线）
  'dffd881b61d7de5b', // 1.0.4–1.0.7 内置 DeepSeek 体验 Key（已下线）
  '0f614f33f975ada8', // 1.0.4–1.12 内置智谱备用识图 Key（已下线）
]);

/** 64 位 FNV-1a 指纹：仅用于识别旧内置 Key，不保留原文，也不可反推出 Key。 */
export function keyFingerprint(value) {
  const text = String(value ?? '').trim();
  if (!text) return '';
  let hash = 0xcbf29ce484222325n;
  const prime = 0x100000001b3n;
  const mask = 0xffffffffffffffffn;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= BigInt(text.charCodeAt(i) & 0xff);
    hash = (hash * prime) & mask;
  }
  return hash.toString(16).padStart(16, '0');
}

export function isRetiredBuiltinAiKey(value, fingerprints = RETIRED_BUILTIN_KEY_FINGERPRINTS) {
  const text = String(value ?? '').trim();
  return Boolean(text && fingerprints?.has?.(keyFingerprint(text)));
}

/** 清空设置里残留的旧内置体验 Key；用户自己的 Key 原样保留。 */
export function sanitizeRetiredAiKeys(ai, fingerprints = RETIRED_BUILTIN_KEY_FINGERPRINTS) {
  if (!ai || typeof ai !== 'object') return ai;
  let next = ai;
  if (isRetiredBuiltinAiKey(ai.apiKey, fingerprints)) next = { ...next, apiKey: '' };
  if (isRetiredBuiltinAiKey(ai.visionApiKey, fingerprints)) next = { ...next, visionApiKey: '' };
  return next;
}
