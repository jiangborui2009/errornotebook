// 拾遗错题本：应用内更新（1.0.10）
// - 桌面端（Electron）：由主进程下载安装包、解压并替换应用目录，自动重启
// - Android：由原生桥接下载 APK 并拉起系统安装器
// - Web / 浏览器：退化为直接下载安装包
import { detectPlatform } from './updates.js';

export function detectUpdateEnvironment(win = typeof window !== 'undefined' ? window : null) {
  const platform = detectPlatform();
  const desktop = Boolean(win?.shiyiDesktop && typeof win.shiyiDesktop.installUpdate === 'function');
  const android = Boolean(win?.ShiyiBridge && typeof win.ShiyiBridge.installUpdate === 'function');
  return { platform, desktop, android, auto: desktop || android };
}

export function selectInstallUrl(feed, env = detectUpdateEnvironment()) {
  const downloads = feed?.downloads || {};
  if (env.platform === 'macos') {
    // macOS 自动更新优先用 ZIP（解压即可替换 .app），手动下载用 DMG 更友好
    return env.desktop ? downloads.macosZip || downloads.macos || '' : downloads.macos || downloads.macosZip || '';
  }
  if (env.platform === 'windows') return downloads.windows || '';
  if (env.platform === 'android') return downloads.android || '';
  return '';
}

export function updateActionLabel(env = detectUpdateEnvironment()) {
  if (env.desktop) return '立即更新并重启';
  if (env.android) return '立即下载并安装';
  if (env.platform === 'macos') return '下载 macOS 安装包';
  if (env.platform === 'windows') return '下载 Windows 安装包';
  if (env.platform === 'android') return '下载 Android 安装包';
  return '下载安装包';
}

export function updateActionHint(env = detectUpdateEnvironment()) {
  if (env.desktop) return '点击后自动下载并安装，完成后应用会重启；本机错题、设置与 API Key 都会保留。';
  if (env.android) return '点击后自动下载 APK 并打开系统安装界面，确认安装即可；本机错题、设置与 API Key 都会保留。';
  return '点击后直接下载当前平台的安装包，下载完成后手动覆盖安装即可；本机错题、设置与 API Key 都会保留。';
}

export function triggerBrowserDownload(url) {
  if (typeof document === 'undefined') return;
  const link = document.createElement('a');
  link.href = url;
  link.download = '';
  link.target = '_blank';
  link.rel = 'noreferrer';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    try {
      link.remove();
    } catch {
      // ignore
    }
  }, 1000);
}

export async function runInAppUpdate(feed, { onStatus = () => {}, env = null } = {}) {
  const target = env || detectUpdateEnvironment();
  const url = selectInstallUrl(feed, target);
  if (!url) {
    throw new Error('更新清单里没有当前平台的安装包，请点「安装包列表」手动下载。');
  }
  const version = String(feed?.latest || '');

  if (target.desktop && typeof window !== 'undefined' && window.shiyiDesktop) {
    if (typeof window.shiyiDesktop.onUpdateEvent === 'function') {
      window.shiyiDesktop.onUpdateEvent((event) => {
        if (event && typeof event === 'object') onStatus(event);
      });
    }
    onStatus({ phase: 'preparing', percent: 0, message: '正在准备更新…' });
    const result = await window.shiyiDesktop.installUpdate({ url, version, platform: target.platform });
    if (!result || result.ok === false) {
      throw new Error(result?.error || '自动更新启动失败');
    }
    return { mode: 'desktop', ...result };
  }

  if (target.android && typeof window !== 'undefined' && window.ShiyiBridge) {
    return new Promise((resolve, reject) => {
      let settled = false;
      const finish = (fn, value) => {
        if (settled) return;
        settled = true;
        fn(value);
      };
      window.__shiyiUpdateEvent = (event) => {
        if (!event || typeof event !== 'object') return;
        onStatus(event);
        if (event.phase === 'install' || event.phase === 'permission') {
          finish(resolve, { mode: 'android', phase: event.phase });
        } else if (event.phase === 'error') {
          finish(reject, new Error(event.message || '更新失败'));
        }
      };
      try {
        onStatus({ phase: 'preparing', percent: 0, message: '正在准备下载安装包…' });
        window.ShiyiBridge.installUpdate(url, version);
      } catch (error) {
        finish(reject, error);
      }
    });
  }

  onStatus({
    phase: 'manual',
    percent: null,
    message: '已开始下载安装包，下载完成后请按原来的方式手动安装。',
  });
  triggerBrowserDownload(url);
  return { mode: 'manual', url };
}
