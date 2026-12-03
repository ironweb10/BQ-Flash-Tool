'use strict';
const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('bq', {
  invoke: (channel, args) => ipcRenderer.invoke(channel, args),
  on: (event, cb) => {
    const handler = (_e, data) => cb(data);
    ipcRenderer.on(event, handler);
    return () => ipcRenderer.removeListener(event, handler);
  },
  pathForFile: (file) => webUtils.getPathForFile(file),
});
