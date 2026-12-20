const { app, BrowserWindow, shell, dialog, ipcMain, Notification } = require('electron');
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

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
    backgroundColor: '#F4F1E9',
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
  win.webContents.setUserAgent(win.webContents.getUserAgent() + ' ShiyiDesktop/1.0.5');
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
