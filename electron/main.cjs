const { app, BrowserWindow, powerSaveBlocker } = require('electron');
const os = require('node:os');
const path = require('node:path');

// Forzar backend gráfico DirectX (ANGLE D3D11) y GPU dedicada de alto rendimiento en Windows
if (process.platform === 'win32') {
  app.commandLine.appendSwitch('use-angle', 'd3d11');
  app.commandLine.appendSwitch('use-gl', 'angle');
}
app.commandLine.appendSwitch('force_high_performance_gpu');
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-zero-copy');
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('high-dpi-support', '1');

// Elevar prioridad de CPU del proceso principal cuando el SO lo permita
try {
  os.setPriority(os.constants.priority.PRIORITY_ABOVE_NORMAL);
} catch {
  // Ignorar si no tiene permisos
}

let blockerId = null;

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 720,
    backgroundColor: '#0b1220',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });

  const targetUrl = process.env.ELECTRON_START_URL || 'http://localhost:3000';
  win.loadURL(targetUrl).catch(() => {
    win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  });
}

app.whenReady().then(() => {
  blockerId = powerSaveBlocker.start('prevent-app-suspension');
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (blockerId !== null && powerSaveBlocker.isStarted(blockerId)) {
    powerSaveBlocker.stop(blockerId);
  }
  if (process.platform !== 'darwin') app.quit();
});
