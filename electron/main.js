import { app, BrowserWindow, ipcMain, safeStorage } from 'electron';
import path from 'path';
import { fileURLToPath } from 'url';
// import isDev from 'electron-is-dev';

import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CONFIG_PATH = path.join(app.getPath('userData'), 'config.json');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    title: "FlowCraft Vibe Desktop",
    backgroundColor: '#ffffff',
  });

  const startUrl = !app.isPackaged 
    ? 'http://localhost:3001' 
    : `file://${path.join(__dirname, '../dist/index.html')}`;

  mainWindow.loadURL(startUrl);

  if (!app.isPackaged) {
    mainWindow.webContents.openDevTools();
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (mainWindow === null) {
    createWindow();
  }
});

// IPC Handlers for Secure API Key Management
ipcMain.handle('save-api-key', (event, key) => {
  try {
    if (!safeStorage.isEncryptionAvailable()) {
      return { success: false, error: 'Encryption not available on this system.' };
    }
    
    const encrypted = safeStorage.encryptString(key);
    let config = {};
    
    if (fs.existsSync(CONFIG_PATH)) {
      config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
    }
    
    config.geminiApiKey = encrypted.toString('base64');
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2));
    
    return { success: true };
  } catch (error) {
    console.error('Failed to save API key:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('get-api-key', (event) => {
  try {
    if (!fs.existsSync(CONFIG_PATH)) {
      return { success: true, key: '' };
    }
    
    const config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
    if (!config.geminiApiKey) {
      return { success: true, key: '' };
    }
    
    if (!safeStorage.isEncryptionAvailable()) {
      return { success: false, error: 'Encryption not available' };
    }

    const encryptedBuffer = Buffer.from(config.geminiApiKey, 'base64');
    const decrypted = safeStorage.decryptString(encryptedBuffer);
    
    return { success: true, key: decrypted };
  } catch (error) {
    console.error('Failed to get API key:', error);
    return { success: false, error: error.message };
  }
});
