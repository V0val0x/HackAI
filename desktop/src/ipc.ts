export type ServiceHealth = "unknown" | "starting" | "healthy" | "down";

export type StackStatus = {
  db: ServiceHealth;
  backend: ServiceHealth;
  frontend: ServiceHealth;
  running: boolean;
};

export type DesktopApi = {
  startStack: (options?: { resetOnStart?: boolean }) => Promise<{ ok: boolean; message: string }>;
  stopStack: () => Promise<{ ok: boolean; message: string }>;
  fetchStatus: () => Promise<StackStatus>;
  fetchLogs: () => Promise<string>;
  openDemo: () => Promise<{ ok: boolean; message: string }>;
  resetDemo: () => Promise<{ ok: boolean; message: string }>;
};
