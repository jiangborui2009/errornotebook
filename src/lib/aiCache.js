// 拾遗错题本：AI 结果本地缓存（1.0.7）
// 相同题目 / 相同数据状态下的 AI 结果直接复用，不再重复消耗 token；点「重新生成」才重新请求。
export const AI_CACHE_KEY = 'shiyi_wrongbook_ai_cache_v1';
export const AI_CACHE_MAX_ENTRIES = 60;
export const AI_CACHE_MAX_AGE = 30 * 24 * 60 * 60 * 1000;

export function hashString(input) {
  const str = String(input ?? '');
  let h1 = 0xdeadbeef ^ str.length;
  let h2 = 0x41c6ce57 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

export function makeCacheKey(parts = []) {
  const list = Array.isArray(parts) ? parts : [parts];
  return hashString(list.map((item) => (item == null ? '' : String(item))).join('\u0001'));
}

function getStorage() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

function readStore() {
  const storage = getStorage();
  if (!storage) return { entries: {} };
  try {
    const parsed = JSON.parse(storage.getItem(AI_CACHE_KEY) || '{}');
    if (!parsed || typeof parsed !== 'object' || !parsed.entries || typeof parsed.entries !== 'object') {
      return { entries: {} };
    }
    return { entries: parsed.entries };
  } catch {
    return { entries: {} };
  }
}

function writeStore(store) {
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.setItem(AI_CACHE_KEY, JSON.stringify({ version: 1, entries: store.entries }));
    return true;
  } catch {
    // 配额不足或隐私模式：缓存失败不影响主流程
    return false;
  }
}

function pruneEntries(entries, now) {
  const keys = Object.keys(entries);
  const fresh = [];
  for (const key of keys) {
    const entry = entries[key];
    if (!entry || typeof entry.content !== 'string' || !entry.content) {
      delete entries[key];
      continue;
    }
    if (entry.savedAt && now - entry.savedAt > AI_CACHE_MAX_AGE) {
      delete entries[key];
      continue;
    }
    fresh.push(key);
  }
  if (fresh.length > AI_CACHE_MAX_ENTRIES) {
    fresh.sort((a, b) => (entries[a].savedAt || 0) - (entries[b].savedAt || 0));
    fresh.slice(0, fresh.length - AI_CACHE_MAX_ENTRIES).forEach((key) => delete entries[key]);
  }
}

export function readAICache(key, now = Date.now()) {
  if (!key) return null;
  const store = readStore();
  const entry = store.entries[key];
  if (!entry || typeof entry.content !== 'string' || !entry.content) return null;
  if (entry.savedAt && now - entry.savedAt > AI_CACHE_MAX_AGE) {
    delete store.entries[key];
    writeStore(store);
    return null;
  }
  return entry;
}

export function writeAICache(key, { content, type = '', savedAt = Date.now() } = {}) {
  if (!key || !content || typeof content !== 'string') return false;
  const store = readStore();
  store.entries[key] = { content, type: String(type || ''), savedAt };
  pruneEntries(store.entries, savedAt);
  return writeStore(store);
}

export function removeAICache(key) {
  if (!key) return;
  const store = readStore();
  if (Object.prototype.hasOwnProperty.call(store.entries, key)) {
    delete store.entries[key];
    writeStore(store);
  }
}

export function clearAICache() {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(AI_CACHE_KEY);
  } catch {
    // ignore
  }
}

export function aiCacheStats(now = Date.now()) {
  const store = readStore();
  const entries = Object.values(store.entries).filter(
    (entry) => entry && typeof entry.content === 'string' && entry.content && (!entry.savedAt || now - entry.savedAt <= AI_CACHE_MAX_AGE),
  );
  return {
    count: entries.length,
    chars: entries.reduce((sum, entry) => sum + entry.content.length, 0),
  };
}
