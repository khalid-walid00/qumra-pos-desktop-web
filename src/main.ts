import { app, BrowserWindow, ipcMain } from 'electron';
import path from 'node:path';
import started from 'electron-squirrel-startup';
import type { QumraNodeUsbPrinter } from '@qumra/node-usb';

// Handle creating/removing shortcuts on Windows when installing/uninstalling.
if (started) {
  app.quit();
}

// ── الطباعة الحرارية (node-usb) ─────────────────────────────────
// الـrenderer يبني الفاتورة ويرسل البايتات هنا عبر window.qumraNative (preload).
let printer: QumraNodeUsbPrinter | null = null;

// @qumra/node-usb حزمة ESM ⇒ نحمّلها عبر import() ديناميكي من سياق main.
async function getPrinter(): Promise<QumraNodeUsbPrinter> {
  if (printer) return printer;
  const { QumraNodeUsbPrinter } = await import('@qumra/node-usb');
  printer = new QumraNodeUsbPrinter();
  return printer;
}

// connect() في node-usb يفضّل تعريف فئة الطابعة (USB class 7) فلا يمسك
// محوّل شبكة/تخزين بالخطأ (تفادياً لـ LIBUSB_ERROR_ACCESS).
async function ensureConnected(): Promise<QumraNodeUsbPrinter> {
  const p = await getPrinter();
  if (p.connected) return p;
  await p.connect();
  return p;
}

ipcMain.handle('printer:list', async () => (await getPrinter()).list());

ipcMain.handle('printer:connect', async () => {
  const p = await ensureConnected();
  const [device] = await p.list();
  return { transport: 'bridge', ...(device ?? {}) };
});

ipcMain.handle('printer:print', async (_e, bytes: number[]) => {
  const p = await ensureConnected();
  await p.print(Uint8Array.from(bytes));
});

ipcMain.handle('printer:disconnect', async () => {
  if (printer?.connected) await printer.disconnect();
});
const iconPath = app.isPackaged
  ? path.join(process.resourcesPath, 'assets', 'icon.ico')
  : path.join(__dirname, '..', '..', 'assets', 'icon.ico');

const createWindow = () => {
  // Create the browser window.
  const mainWindow = new BrowserWindow({
    width: 800,
    height: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
    },
    icon: iconPath,
    autoHideMenuBar: true,
  });

  // and load the index.html of the app.
  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(
      path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`),
    );
  }

  // Open the DevTools.
  // mainWindow.webContents.openDevTools();
};

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.on('ready', createWindow);

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  // On OS X it's common to re-create a window in the app when the
  // dock icon is clicked and there are no other windows open.
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

// In this file you can include the rest of your app's specific main process
// code. You can also put them in separate files and import them here.
