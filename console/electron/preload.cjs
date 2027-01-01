const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('ShiyiConsole', {
  fetchStats: () => ipcRenderer.invoke('console:fetch-stats'),
  platform: process.platform,
});
