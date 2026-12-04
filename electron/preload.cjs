const { contextBridge } = require('electron');
contextBridge.exposeInMainWorld('novaDesktop', Object.freeze({ platform: process.platform }));
