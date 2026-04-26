import { contextBridge, ipcRenderer } from "electron";

const api = {
  startStack: (options?: { resetOnStart?: boolean }) =>
    ipcRenderer.invoke("stack:start", options),
  stopStack: () => ipcRenderer.invoke("stack:stop"),
  fetchStatus: () => ipcRenderer.invoke("stack:status"),
  fetchLogs: () => ipcRenderer.invoke("stack:logs"),
  openDemo: () => ipcRenderer.invoke("stack:open-demo"),
  resetDemo: () => ipcRenderer.invoke("stack:reset-demo")
} as const;

contextBridge.exposeInMainWorld("desktopApi", api);
