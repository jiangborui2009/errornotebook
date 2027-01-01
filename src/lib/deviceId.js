// 拾遗错题本 1.14beta：匿名安装标识与使用统计开关
// 随机 UUID 存在本机 localStorage，仅在联网请求（OCR / 检查更新）时附带；
// 服务端只保存它的短哈希，用于按版本、平台统计调用量并估算活跃设备与留存。
// 不采集账号、题目、图片、成绩或任何硬件标识；可在「设置 → 本地数据与备份」里随时关闭。
export const INSTALL_ID_KEY = 'shiyi_install_id_v1';
export const TELEMETRY_KEY = 'shiyi_telemetry_v1';
export const DEVICE_HEADER = 'X-Shiyi-Device';
export const PLATFORM_HEADER = 'X-Shiyi-Platform';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function readStorage(key) {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
  } catch {
    // 隐私模式或配额受限时忽略；ID 会在本次会话内临时生成，不落盘
  }
}

function randomId() {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    // fall through
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant RFC 4122
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0'));
  return `${hex.slice(0, 4).join('')}-${hex.slice(4, 6).join('')}-${hex.slice(6, 8).join('')}-${hex.slice(8, 10).join('')}-${hex.slice(10, 16).join('')}`;
}

export function isTelemetryEnabled() {
  return readStorage(TELEMETRY_KEY) !== 'off';
}

export function setTelemetryEnabled(enabled) {
  writeStorage(TELEMETRY_KEY, enabled ? 'on' : 'off');
}

export function getInstallId() {
  const stored = readStorage(INSTALL_ID_KEY);
  if (stored && UUID_RE.test(stored)) return stored;
  const next = randomId();
  writeStorage(INSTALL_ID_KEY, next);
  return next;
}

export function detectClientPlatform() {
  const ua = typeof navigator !== 'undefined' ? String(navigator.userAgent || '') : '';
  if (/Android/i.test(ua)) return 'android';
  if (/Windows/i.test(ua)) return 'windows';
  if (/Mac OS X|Macintosh/i.test(ua)) return 'macos';
  return 'web';
}

export function telemetryHeaders() {
  if (!isTelemetryEnabled()) return {};
  return {
    [DEVICE_HEADER]: getInstallId(),
    [PLATFORM_HEADER]: detectClientPlatform(),
  };
}

// 给 GET 请求（如 updates.json）追加 v（版本）/ p（平台）/ d（匿名安装标识）查询参数：
// 查询串会进入 nginx 访问日志，服务端据此统计各端启动检查与活跃设备；关闭统计时只保留 v / p。
export function appendTelemetryParams(url, version = '') {
  try {
    const base = typeof location !== 'undefined' && location.href ? location.href : 'http://localhost/';
    const u = new URL(String(url), base);
    if (version) u.searchParams.set('v', String(version));
    u.searchParams.set('p', detectClientPlatform());
    if (isTelemetryEnabled()) u.searchParams.set('d', getInstallId());
    return u.toString();
  } catch {
    return String(url);
  }
}
