const { contextBridge, ipcRenderer } = require('electron');

let updateEventCallback = null;
ipcRenderer.on('shiyi-update-event', (_event, payload) => {
  if (typeof updateEventCallback !== 'function') return;
  try {
    updateEventCallback(payload);
  } catch {
    // 渲染层回调异常不影响主进程
  }
});

contextBridge.exposeInMainWorld('shiyiDesktop', {
  print: () => ipcRenderer.send('shiyi-print'),
  notify: (title, body) => ipcRenderer.send('shiyi-notify', { title: String(title || ''), body: String(body || '') }),
  installUpdate: (payload) => ipcRenderer.invoke('shiyi-update-install', payload),
  onUpdateEvent: (callback) => {
    updateEventCallback = typeof callback === 'function' ? callback : null;
  },
  version: '1.13-beta',
  isDesktop: true,
});
