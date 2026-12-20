const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('shiyiDesktop', {
  print: () => ipcRenderer.send('shiyi-print'),
  notify: (title, body) => ipcRenderer.send('shiyi-notify', { title: String(title || ''), body: String(body || '') }),
  version: '1.0.5',
  isDesktop: true,
});
