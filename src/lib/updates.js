// 拾遗错题本：联网检查更新与推送公告（1.13-beta 测试版）
// 更新源是自建服务器上的 updates.json（JSON 静态文件），安装包同样由自建服务器托管。
export const APP_VERSION = '1.13-beta';
export const UPDATE_SERVER = 'http://221.204.237.61';
export const RELEASES_PAGE = `${UPDATE_SERVER}/releases/latest/`;
export const UPDATE_FEED_URLS = [`${UPDATE_SERVER}/updates.json`];
export const UPDATE_STORAGE_KEY = 'shiyi_wrongbook_updates_v1';
export const UPDATE_CHECK_INTERVAL = 30 * 60 * 1000;
export const UPDATE_FOCUS_GAP = 5 * 60 * 1000;

export function normalizeVersion(value) {
  return String(value ?? '')
    .trim()
    .replace(/^v/i, '')
    .replace(/[+].*$/, '');
}

export function compareVersions(a, b) {
  const left = normalizeVersion(a).split('.').map((n) => parseInt(n, 10) || 0);
  const right = normalizeVersion(b).split('.').map((n) => parseInt(n, 10) || 0);
  const length = Math.max(left.length, right.length, 3);
  for (let i = 0; i < length; i++) {
    const x = left[i] || 0;
    const y = right[i] || 0;
    if (x > y) return 1;
    if (x < y) return -1;
  }
  return 0;
}

export function isNewerVersion(latest, current) {
  return compareVersions(latest, current) > 0;
}

export function detectPlatform() {
  const ua = typeof navigator !== 'undefined' ? String(navigator.userAgent || '') : '';
  if (/Android/i.test(ua)) return 'android';
  if (/Windows/i.test(ua)) return 'windows';
  if (/Mac OS X|Macintosh/i.test(ua)) return 'macos';
  return 'web';
}

export function downloadLinksFor(downloads = {}) {
  const platform = detectPlatform();
  const list = [];
  const push = (label, url) => {
    if (url) list.push({ label, url: String(url) });
  };
  if (platform === 'macos') {
    push('下载 macOS 版（.dmg）', downloads.macos);
    push('macOS 免安装版（.zip）', downloads.macosZip);
  } else if (platform === 'windows') {
    push('下载 Windows 版（.zip）', downloads.windows);
  } else if (platform === 'android') {
    push('下载 Android 版（.apk）', downloads.android);
  }
  push('打开安装包列表', downloads.releasePage || RELEASES_PAGE);
  return list;
}

export function parseUpdateFeed(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('更新源格式不正确');
  const latest = normalizeVersion(raw.latest ?? raw.version ?? '');
  if (!/^\d+(\.\d+){1,3}$/.test(latest)) throw new Error('更新源缺少有效版本号');
  const notes = Array.isArray(raw.notes)
    ? raw.notes.map((item) => String(item ?? '').trim()).filter(Boolean)
    : [];
  const downloads = {};
  if (raw.downloads && typeof raw.downloads === 'object') {
    Object.keys(raw.downloads).forEach((key) => {
      if (raw.downloads[key]) downloads[key] = String(raw.downloads[key]);
    });
  }
  const notices = Array.isArray(raw.notices)
    ? raw.notices
        .map((item, index) => ({
          id: String(item?.id || `notice-${index}`).trim(),
          title: String(item?.title || '').trim(),
          body: String(item?.body || '').trim(),
          level: item?.level === 'warning' ? 'warning' : 'info',
          url: String(item?.url || '').trim(),
          expiresAt: item?.expiresAt ? String(item.expiresAt) : '',
          minVersion: item?.minVersion ? normalizeVersion(item.minVersion) : '',
          maxVersion: item?.maxVersion ? normalizeVersion(item.maxVersion) : '',
        }))
        .filter((item) => item.title)
    : [];
  return {
    latest,
    releasedAt: String(raw.releasedAt || ''),
    title: String(raw.title || `拾遗错题本 ${latest}`),
    notes,
    downloads,
    notices,
  };
}

export function filterActiveNotices(notices, { seen = [], version = APP_VERSION, now = Date.now() } = {}) {
  const seenSet = new Set(seen || []);
  return (notices || []).filter((notice) => {
    if (!notice || !notice.id || seenSet.has(notice.id)) return false;
    if (notice.expiresAt) {
      const expires = Date.parse(notice.expiresAt);
      if (Number.isFinite(expires) && expires <= now) return false;
    }
    if (notice.minVersion && compareVersions(version, notice.minVersion) < 0) return false;
    if (notice.maxVersion && compareVersions(version, notice.maxVersion) > 0) return false;
    return true;
  });
}

export async function fetchUpdateFeed({ urls, timeout = 8000 } = {}) {
  const candidates = (Array.isArray(urls) && urls.length ? urls : UPDATE_FEED_URLS)
    .map((url) => String(url || '').trim())
    .filter(Boolean);
  let lastError = null;
  for (const url of candidates) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetch(url, { cache: 'no-store', signal: controller.signal });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const feed = parseUpdateFeed(await response.json());
      clearTimeout(timer);
      return { feed, source: url };
    } catch (error) {
      clearTimeout(timer);
      lastError = error;
    }
  }
  throw new Error('检查更新失败：' + (lastError?.message || '网络不可用'));
}

export function loadUpdateMemory() {
  const empty = {
    seenNotices: [],
    notifiedNotices: [],
    dismissedUpdate: '',
    notifiedUpdate: '',
    lastCheckAt: 0,
  };
  try {
    if (typeof localStorage === 'undefined') return empty;
    const parsed = JSON.parse(localStorage.getItem(UPDATE_STORAGE_KEY) || '{}');
    return {
      seenNotices: Array.isArray(parsed.seenNotices) ? parsed.seenNotices.map(String) : [],
      notifiedNotices: Array.isArray(parsed.notifiedNotices) ? parsed.notifiedNotices.map(String) : [],
      dismissedUpdate: String(parsed.dismissedUpdate || ''),
      notifiedUpdate: String(parsed.notifiedUpdate || ''),
      lastCheckAt: Number(parsed.lastCheckAt) || 0,
    };
  } catch {
    return empty;
  }
}

export function saveUpdateMemory(patch = {}) {
  const next = { ...loadUpdateMemory(), ...patch };
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(UPDATE_STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // ignore quota / privacy mode errors
  }
  return next;
}

export async function checkForUpdates({ currentVersion = APP_VERSION, urls, timeout = 8000, now = Date.now() } = {}) {
  const { feed, source } = await fetchUpdateFeed({ urls, timeout });
  const memory = loadUpdateMemory();
  return {
    feed,
    source,
    currentVersion,
    checkedAt: new Date(now).toISOString(),
    hasUpdate: isNewerVersion(feed.latest, currentVersion),
    notices: filterActiveNotices(feed.notices, { seen: memory.seenNotices, version: currentVersion, now }),
  };
}
