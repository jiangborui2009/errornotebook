const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('shiyiDesktop', {
  print: () => ipcRenderer.send('shiyi-print'),
  isDesktop: true,
});
