const { app, BrowserWindow, shell, dialog, ipcMain, Notification } = require('electron');
const http = require('http');
const https = require('https');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, execFile } = require('child_process');

const PORT = 47821;
const ROOT = path.join(__dirname, '..', 'dist');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm',
  '.gz': 'application/gzip',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

function handleProxy(req, res) {
  const target = String(req.headers['x-shiyi-target'] || '');
  let targetUrl;
  try {
    targetUrl = new URL(target);
  } catch {
    res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: { message: '代理目标地址无效' } }));
    return;
  }
  if (targetUrl.protocol !== 'http:' && targetUrl.protocol !== 'https:') {
    res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: { message: '代理只支持 http/https' } }));
    return;
  }
  const chunks = [];
  req.on('data', (chunk) => chunks.push(chunk));
  req.on('end', () => {
    const body = Buffer.concat(chunks);
    const client = targetUrl.protocol === 'https:' ? https : http;
    const headers = {
      'Content-Type': req.headers['content-type'] || 'application/json',
      'Content-Length': body.length,
      'Accept-Encoding': 'identity',
    };
    if (req.headers.authorization) headers.Authorization = req.headers.authorization;
    // 1.0.10：把客户端版本号透传给 GLM-OCR 网关，用于服务端停用旧版本
    if (req.headers['x-shiyi-version']) headers['X-Shiyi-Version'] = req.headers['x-shiyi-version'];
    // 1.14beta：透传匿名安装标识与平台，仅用于统计活跃设备
    if (req.headers['x-shiyi-platform']) headers['X-Shiyi-Platform'] = req.headers['x-shiyi-platform'];
    if (req.headers['x-shiyi-device']) headers['X-Shiyi-Device'] = req.headers['x-shiyi-device'];
    const proxyReq = client.request(
      {
        protocol: targetUrl.protocol,
        hostname: targetUrl.hostname,
        port: targetUrl.port || (targetUrl.protocol === 'https:' ? 443 : 80),
        path: targetUrl.pathname + targetUrl.search,
        method: 'POST',
        headers,
      },
      (proxyRes) => {
        const responseHeaders = {
          'Content-Type': proxyRes.headers['content-type'] || 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
          'Access-Control-Allow-Origin': '*',
        };
        if (proxyRes.headers['content-encoding']) {
          responseHeaders['Content-Encoding'] = proxyRes.headers['content-encoding'];
        }
        res.writeHead(proxyRes.statusCode || 502, responseHeaders);
        proxyRes.pipe(res);
      },
    );
    proxyReq.setTimeout(240000, () => proxyReq.destroy(new Error('请求超时')));
    proxyReq.on('error', (error) => {
      if (!res.headersSent) {
        res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: { message: '代理请求失败：' + error.message } }));
      } else {
        res.destroy();
      }
    });
    proxyReq.write(body);
    proxyReq.end();
  });
  req.on('error', () => {
    try { res.destroy(); } catch {}
  });
}

let server = null;

function startServer() {
  return new Promise((resolve, reject) => {
    server = http.createServer((req, res) => {
      let pathname = '/';
      try {
        pathname = decodeURIComponent(String(req.url || '/').split('?')[0]);
      } catch {
        pathname = '/';
      }
      if (req.method === 'POST' && pathname === '/__ai_proxy') {
        handleProxy(req, res);
        return;
      }
      const relPath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
      const filePath = path.resolve(ROOT, relPath);
      if (filePath !== ROOT && !filePath.startsWith(ROOT + path.sep)) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Forbidden');
        return;
      }
      fs.readFile(filePath, (err, data) => {
        if (err) {
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Not found');
          return;
        }
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, {
          'Content-Type': MIME[ext] || 'application/octet-stream',
          'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
          'Content-Length': data.length,
        });
        res.end(data);
      });
    });
    server.on('error', reject);
    server.listen(PORT, '127.0.0.1', resolve);
  });
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1360,
    height: 940,
    minWidth: 1000,
    minHeight: 680,
    title: '拾遗 · 高三全科错题本',
    backgroundColor: '#EEF0F4',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  win.once('ready-to-show', () => win.show());
  win.webContents.setUserAgent(win.webContents.getUserAgent() + ' ShiyiDesktop/1.14beta');
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });

  win.webContents.on('did-finish-load', () => {
    win.webContents.executeJavaScript(
      "(function(){if(window.__shiyiPrintHooked)return;window.__shiyiPrintHooked=true;" +
        "window.print=function(){try{if(window.shiyiDesktop&&window.shiyiDesktop.print)window.shiyiDesktop.print();}catch(e){}};})();",
    ).catch(() => {});
  });

  win.loadURL('http://127.0.0.1:' + PORT + '/');
  return win;
}

ipcMain.on('shiyi-print', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win) return;
  win.webContents.print({ silent: false, printBackground: true }, (success, reason) => {
    if (!success && reason) console.warn('打印未完成：' + reason);
  });
});

ipcMain.on('shiyi-notify', (event, payload) => {
  try {
    if (!Notification.isSupported()) return;
    const title = String(payload && payload.title ? payload.title : '拾遗错题本').slice(0, 120);
    const body = String(payload && payload.body ? payload.body : '').slice(0, 400);
    new Notification({ title, body }).show();
  } catch (error) {
    console.warn('系统通知发送失败：' + (error && error.message ? error.message : error));
  }
});

// ===== 应用内更新（1.0.6）：下载安装包、校验、替换并重启 =====
let updateJob = null;

function formatMb(bytes) {
  return (Number(bytes || 0) / (1024 * 1024)).toFixed(1) + ' MB';
}

function sendUpdateEvent(sender, payload) {
  try {
    if (sender && !sender.isDestroyed()) sender.send('shiyi-update-event', payload);
  } catch {
    // 窗口已关闭时忽略
  }
}

function downloadToFile(urlString, destPath, onProgress, redirects = 0) {
  return new Promise((resolve, reject) => {
    let parsed;
    try {
      parsed = new URL(urlString);
    } catch {
      reject(new Error('更新地址无效'));
      return;
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      reject(new Error('只支持 http/https 下载更新'));
      return;
    }
    const client = parsed.protocol === 'https:' ? https : http;
    const request = client.get(
      parsed,
      { headers: { 'User-Agent': 'ShiyiUpdater/1.14beta', Accept: '*/*' } },
      (response) => {
        const status = response.statusCode || 0;
        if (status >= 300 && status < 400 && response.headers.location && redirects < 8) {
          response.resume();
          const next = new URL(response.headers.location, parsed).toString();
          downloadToFile(next, destPath, onProgress, redirects + 1).then(resolve, reject);
          return;
        }
        if (status !== 200) {
          response.resume();
          reject(new Error('下载失败：HTTP ' + status));
          return;
        }
        const total = Number(response.headers['content-length'] || 0) || 0;
        let received = 0;
        let lastReport = 0;
        let settled = false;
        const file = fs.createWriteStream(destPath);
        const fail = (error) => {
          if (settled) return;
          settled = true;
          try { response.destroy(); } catch {}
          try { file.destroy(); } catch {}
          try { fs.rmSync(destPath, { force: true }); } catch {}
          reject(error instanceof Error ? error : new Error(String(error)));
        };
        response.on('error', fail);
        file.on('error', fail);
        response.on('data', (chunk) => {
          received += chunk.length;
          const now = Date.now();
          if (onProgress && now - lastReport > 150) {
            lastReport = now;
            onProgress(received, total);
          }
        });
        response.pipe(file);
        file.on('finish', () => {
          if (settled) return;
          settled = true;
          file.close(() => {
            if (onProgress) onProgress(received, total);
            if (total > 0 && received !== total) {
              reject(new Error(`下载不完整（${formatMb(received)} / ${formatMb(total)}），请重试`));
              return;
            }
            resolve({ received, total });
          });
        });
      },
    );
    request.setTimeout(60000, () => request.destroy(new Error('下载超时，请检查网络后重试')));
    request.on('error', (error) => reject(error));
  });
}

function runCommand(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    execFile(command, args, { timeout: 240000, maxBuffer: 8 * 1024 * 1024, ...options }, (error, stdout, stderr) => {
      if (error) {
        const detail = String(stderr || error.message || '').trim().split('\n').slice(-3).join(' ');
        reject(new Error(detail || '命令执行失败'));
        return;
      }
      resolve(String(stdout || ''));
    });
  });
}

function assertZipFile(filePath) {
  const fd = fs.openSync(filePath, 'r');
  try {
    const head = Buffer.alloc(4);
    fs.readSync(fd, head, 0, 4, 0);
    if (head[0] !== 0x50 || head[1] !== 0x4b) {
      throw new Error('安装包校验失败：不是有效的压缩包');
    }
  } finally {
    fs.closeSync(fd);
  }
}

function ensureWritableDir(dir, message) {
  try {
    fs.accessSync(dir, fs.constants.W_OK);
  } catch {
    throw new Error(message);
  }
}

function reportDownload(sender) {
  return (received, total) => {
    const percent = total ? Math.min(99, Math.floor((received / total) * 100)) : null;
    sendUpdateEvent(sender, {
      phase: 'download',
      percent,
      received,
      total,
      message: total
        ? `正在下载安装包 ${percent}%（${formatMb(received)} / ${formatMb(total)}）`
        : `正在下载安装包（已下载 ${formatMb(received)}）`,
    });
  };
}

async function prepareMacUpdate(sender, { url, version }) {
  if (process.platform !== 'darwin') throw new Error('当前系统不是 macOS');
  if (!app.isPackaged) throw new Error('开发模式不支持应用内自动更新，请手动下载安装包。');
  const appBundle = path.resolve(path.dirname(process.execPath), '../..');
  if (!appBundle.endsWith('.app')) throw new Error('无法定位应用程序包');
  const parentDir = path.dirname(appBundle);
  ensureWritableDir(parentDir, `无法写入 ${parentDir}，请检查应用目录权限，或手动下载安装包。`);

  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shiyi-update-'));
  const zipPath = path.join(workDir, 'update.zip');
  sendUpdateEvent(sender, { phase: 'download', percent: 0, message: '正在下载安装包…' });
  await downloadToFile(url, zipPath, reportDownload(sender));

  sendUpdateEvent(sender, { phase: 'extract', percent: 100, message: '下载完成，正在校验并解压…' });
  assertZipFile(zipPath);
  const extractDir = path.join(workDir, 'extract');
  fs.mkdirSync(extractDir, { recursive: true });
  await runCommand('/usr/bin/ditto', ['-x', '-k', zipPath, extractDir]);
  let newApp = '';
  for (const name of fs.readdirSync(extractDir)) {
    if (name.startsWith('.')) continue;
    const candidate = path.join(extractDir, name);
    if (candidate.endsWith('.app') && fs.statSync(candidate).isDirectory()) {
      newApp = candidate;
      break;
    }
  }
  if (!newApp) throw new Error('安装包里没有找到 .app 应用');
  try {
    const foundVersion = (
      await runCommand('/usr/libexec/PlistBuddy', ['-c', 'Print :CFBundleShortVersionString', path.join(newApp, 'Contents/Info.plist')])
    ).trim();
    if (version && foundVersion && foundVersion !== version) {
      throw new Error(`安装包版本 v${foundVersion} 与更新清单 v${version} 不一致`);
    }
  } catch (error) {
    if (/不一致/.test(String(error && error.message))) throw error;
  }

  const applyScript = path.join(workDir, 'apply.sh');
  const logPath = path.join(workDir, 'apply.log');
  const script = [
    '#!/bin/bash',
    'exec >>"$4" 2>&1',
    'PID="$1"; OLD="$2"; NEW="$3"; WORK="$5"',
    'echo "[$(date)] apply start pid=$PID"',
    'for i in $(seq 1 160); do',
    '  if ! kill -0 "$PID" 2>/dev/null; then break; fi',
    '  sleep 0.5',
    'done',
    'sleep 1',
    'PARENT="$(dirname "$OLD")"; NAME="$(basename "$OLD")"',
    'BACKUP="$PARENT/.$NAME.updating"',
    'rm -rf "$BACKUP"',
    'if mv "$OLD" "$BACKUP"; then',
    '  if mv "$NEW" "$OLD"; then',
    '    xattr -dr com.apple.quarantine "$OLD" >/dev/null 2>&1 || true',
    '    rm -rf "$BACKUP"',
    '    open "$OLD"',
    '    echo "[$(date)] updated ok"',
    '    rm -rf "$WORK"',
    '  else',
    '    mv "$BACKUP" "$OLD"',
    '    echo "[$(date)] failed to move new app into place"',
    '    open "$OLD"',
    '  fi',
    'else',
    '  echo "[$(date)] failed to move old app (permission?)"',
    '  open "$NEW"',
    'fi',
    'exit 0',
    '',
  ].join('\n');
  fs.writeFileSync(applyScript, script, { mode: 0o755 });
  fs.chmodSync(applyScript, 0o755);
  const child = spawn('/bin/bash', [applyScript, String(process.pid), appBundle, newApp, logPath, workDir], {
    detached: true,
    stdio: 'ignore',
  });
  child.unref();
  return { ok: true, restarting: true };
}

function psQuote(value) {
  return "'" + String(value).replace(/'/g, "''") + "'";
}

function findWindowsAppDir(extractDir) {
  const entries = fs.readdirSync(extractDir).filter((name) => name !== '__MACOSX');
  for (const name of entries) {
    const full = path.join(extractDir, name);
    let isDir = false;
    try {
      isDir = fs.statSync(full).isDirectory();
    } catch {
      isDir = false;
    }
    if (!isDir) continue;
    const exe = fs.readdirSync(full).find((file) => /\.exe$/i.test(file));
    if (exe) return { dir: full, exeName: exe };
  }
  const direct = entries.find((name) => /\.exe$/i.test(name));
  if (direct) return { dir: extractDir, exeName: direct };
  return null;
}

function expandZipWindows(zipPath, destDir) {
  const command = [
    "$ErrorActionPreference='Stop';",
    `Expand-Archive -LiteralPath ${psQuote(zipPath)} -DestinationPath ${psQuote(destDir)} -Force`,
  ].join(' ');
  return runCommand(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', command],
    { timeout: 300000 },
  );
}

async function prepareWindowsUpdate(sender, { url }) {
  if (process.platform !== 'win32') throw new Error('当前系统不是 Windows');
  if (!app.isPackaged) throw new Error('开发模式不支持应用内自动更新，请手动下载安装包。');
  const oldDir = path.dirname(app.getPath('exe'));
  const parentDir = path.dirname(oldDir);
  ensureWritableDir(parentDir, `无法写入 ${parentDir}，请把应用放到有写入权限的目录，或手动下载安装包。`);

  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shiyi-update-'));
  const zipPath = path.join(workDir, 'update.zip');
  sendUpdateEvent(sender, { phase: 'download', percent: 0, message: '正在下载安装包…' });
  await downloadToFile(url, zipPath, reportDownload(sender));

  sendUpdateEvent(sender, { phase: 'extract', percent: 100, message: '下载完成，正在校验并解压…' });
  assertZipFile(zipPath);
  const extractDir = path.join(workDir, 'extract');
  fs.mkdirSync(extractDir, { recursive: true });
  await expandZipWindows(zipPath, extractDir);
  const found = findWindowsAppDir(extractDir);
  if (!found) throw new Error('安装包里没有找到可执行文件');

  const logPath = path.join(workDir, 'apply.log');
  const oldBackup = oldDir + '.old';
  const psScript = [
    "$ErrorActionPreference = 'SilentlyContinue'",
    `function Write-Log($m) { try { Add-Content -LiteralPath ${psQuote(logPath)} -Value ("[{0}] {1}" -f (Get-Date -Format o), $m) -Encoding UTF8 } catch {} }`,
    'Write-Log "apply start"',
    'try {',
    `  $pidToWait = ${Number(process.pid)};`,
    '  for ($i = 0; $i -lt 120; $i++) { if (-not (Get-Process -Id $pidToWait -ErrorAction SilentlyContinue)) { break }; Start-Sleep -Milliseconds 500 }',
    '  Start-Sleep -Milliseconds 1200;',
    `  $oldDir = ${psQuote(oldDir)};`,
    `  $newDir = ${psQuote(found.dir)};`,
    `  $exeName = ${psQuote(found.exeName)};`,
    `  $backup = ${psQuote(oldBackup)};`,
    '  Remove-Item -LiteralPath $backup -Recurse -Force -ErrorAction SilentlyContinue;',
    '  $renamed = $false;',
    '  for ($i = 0; $i -lt 24; $i++) { try { Rename-Item -LiteralPath $oldDir -NewName (Split-Path $backup -Leaf) -ErrorAction Stop; $renamed = $true; break } catch { Start-Sleep -Milliseconds 500 } }',
    '  if (-not $renamed) { throw "无法移动旧版本目录（可能仍在运行或没有权限）" }',
    '  try { Move-Item -LiteralPath $newDir -Destination $oldDir -Force -ErrorAction Stop } catch { New-Item -ItemType Directory -Path $oldDir -Force | Out-Null; Copy-Item -Path (Join-Path $newDir "*") -Destination $oldDir -Recurse -Force -ErrorAction Stop }',
    '  Start-Process -FilePath (Join-Path $oldDir $exeName);',
    '  Write-Log "updated ok";',
    '  Remove-Item -LiteralPath $backup -Recurse -Force -ErrorAction SilentlyContinue;',
    `  Remove-Item -LiteralPath ${psQuote(workDir)} -Recurse -Force -ErrorAction SilentlyContinue;`,
    '} catch {',
    '  Write-Log ("apply failed: " + $_.Exception.Message);',
    `  try { if (-not (Test-Path -LiteralPath ${psQuote(oldDir)})) { if (Test-Path -LiteralPath ${psQuote(oldBackup)}) { Move-Item -LiteralPath ${psQuote(oldBackup)} -Destination ${psQuote(oldDir)} -Force } }; $oldExe = Get-ChildItem -LiteralPath ${psQuote(oldDir)} -Filter "*.exe" -ErrorAction SilentlyContinue | Select-Object -First 1; if ($oldExe) { Start-Process -FilePath $oldExe.FullName } } catch {}`,
    '}',
  ].join('\r\n');
  const encoded = Buffer.from(psScript, 'utf16le').toString('base64');
  const child = spawn(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-EncodedCommand', encoded],
    { detached: true, stdio: 'ignore', windowsHide: true },
  );
  child.unref();
  return { ok: true, restarting: true };
}

ipcMain.handle('shiyi-update-install', async (event, payload) => {
  if (updateJob) return { ok: false, error: '已有更新任务正在进行，请稍候' };
  const url = String((payload && payload.url) || '').trim();
  const version = String((payload && payload.version) || '').trim();
  if (!/^https?:\/\//i.test(url)) return { ok: false, error: '更新地址无效' };
  updateJob = { startedAt: Date.now() };
  try {
    let result;
    if (process.platform === 'darwin') {
      result = await prepareMacUpdate(event.sender, { url, version });
    } else if (process.platform === 'win32') {
      result = await prepareWindowsUpdate(event.sender, { url, version });
    } else {
      throw new Error('当前系统暂不支持应用内自动更新，请手动下载安装包。');
    }
    if (result && result.restarting) {
      setTimeout(() => {
        try { app.quit(); } catch {}
      }, 800);
    } else {
      updateJob = null;
    }
    return result;
  } catch (error) {
    updateJob = null;
    const message = String((error && error.message) || error || '更新失败');
    return { ok: false, error: message };
  }
});

app.setName('拾遗错题本');
app.setAppUserModelId('com.shiyi.wrongbook');

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const win = BrowserWindow.getAllWindows()[0];
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  });

  app.whenReady().then(async () => {
    try {
      await startServer();
      createWindow();
    } catch (error) {
      dialog.showErrorBox('启动失败', String((error && error.message) || error));
      app.quit();
    }
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    app.quit();
  });

  app.on('will-quit', () => {
    if (server) server.close();
  });
}
