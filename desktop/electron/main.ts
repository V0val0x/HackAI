import { app, BrowserWindow, ipcMain } from "electron";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { fetchLogs, fetchStatus, openDemoRoute, resetDemo, startStack, stopStack } from "./stackManager.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isDev = Boolean(process.env.ELECTRON_START_URL);

function createWindow() {
  const preloadPath = path.join(__dirname, "preload.cjs");
  console.log("[desktop] preload path:", preloadPath, "exists:", existsSync(preloadPath));

  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1100,
    minHeight: 760,
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  win.webContents.on("did-fail-load", (_event, errorCode, errorDescription) => {
    console.error("[desktop] did-fail-load:", errorCode, errorDescription);
  });
  win.webContents.on("render-process-gone", (_event, details) => {
    console.error("[desktop] render-process-gone:", details.reason, details.exitCode);
  });
  win.webContents.on("console-message", (_event, level, message) => {
    if (level >= 2) {
      console.error("[renderer]", message);
    }
  });

  if (isDev) {
    void win.loadURL(process.env.ELECTRON_START_URL!);
  } else {
    void win.loadFile(path.join(__dirname, "../dist/index.html"));
  }
}

ipcMain.handle(
  "stack:start",
  async (_event, options?: { resetOnStart?: boolean }) => startStack(options ?? {})
);
ipcMain.handle("stack:stop", async () => stopStack());
ipcMain.handle("stack:status", async () => fetchStatus());
ipcMain.handle("stack:logs", async () => fetchLogs());
ipcMain.handle("stack:open-demo", async () => openDemoRoute());
ipcMain.handle("stack:reset-demo", async () => resetDemo());

app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
