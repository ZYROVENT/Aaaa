const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('kestrelDesktop', {
  isElectron: true,
  platform: process.platform,
  graphicsBackend: process.platform === 'win32' ? 'directx11-angle' : 'webgl-native',
});
