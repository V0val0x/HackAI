import { useEffect, useMemo, useState } from "react";
import type { StackStatus } from "./ipc";

const DEFAULT_STATUS: StackStatus = {
  db: "unknown",
  backend: "unknown",
  frontend: "unknown",
  running: false
};

const AUTO_RESET_KEY = "m2m-desktop-auto-reset";

function readAutoResetPreference(): boolean {
  try {
    const stored = window.localStorage?.getItem?.(AUTO_RESET_KEY);
    if (stored === "false") return false;
    return true;
  } catch {
    return true;
  }
}

function writeAutoResetPreference(value: boolean): void {
  try {
    window.localStorage?.setItem?.(AUTO_RESET_KEY, value ? "true" : "false");
  } catch {
    /* noop */
  }
}

function statusClass(value: StackStatus[keyof StackStatus]) {
  if (value === "healthy") return "status-pill status-healthy";
  if (value === "starting") return "status-pill status-starting";
  if (value === "down") return "status-pill status-down";
  return "status-pill status-unknown";
}

function statusLabel(value: StackStatus["db"]) {
  if (value === "unknown") return "not started";
  return value;
}

export function App() {
  const [status, setStatus] = useState<StackStatus>(DEFAULT_STATUS);
  const [logs, setLogs] = useState("");
  const [busy, setBusy] = useState(false);
  const [viewPath, setViewPath] = useState("/");
  const [lastMessage, setLastMessage] = useState("Stack not started");
  const [reloadKey, setReloadKey] = useState(0);
  const [autoReset, setAutoReset] = useState<boolean>(() => readAutoResetPreference());

  useEffect(() => {
    writeAutoResetPreference(autoReset);
  }, [autoReset]);

  const viewerUrl = useMemo(
    () =>
      `http://127.0.0.1:5173${viewPath}${viewPath.includes("?") ? "&" : "?"}r=${reloadKey}&fresh=${reloadKey}`,
    [viewPath, reloadKey]
  );
  const desktopApi = window.desktopApi;

  const ensureBridge = () => {
    if (!desktopApi) {
      const message = "Desktop bridge unavailable (preload not loaded)";
      setLastMessage(message);
      setLogs(message);
      return false;
    }
    return true;
  };

  const refresh = async () => {
    if (!ensureBridge()) return;
    try {
      const nextStatus = await desktopApi.fetchStatus();
      setStatus(nextStatus);
    } catch (error) {
      setLastMessage(`Status refresh failed: ${error instanceof Error ? error.message : "unknown error"}`);
    }

    try {
      const nextLogs = await desktopApi.fetchLogs();
      setLogs(nextLogs);
    } catch (error) {
      setLogs(`Unable to load logs.\n${error instanceof Error ? error.message : "unknown error"}`);
    }
  };

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => {
      void refresh();
    }, 2500);
    return () => window.clearInterval(timer);
  }, []);

  const handleStart = async () => {
    if (!ensureBridge()) return;
    setBusy(true);
    const result = await desktopApi.startStack({ resetOnStart: autoReset });
    setLastMessage(result.message);
    if (autoReset) {
      setReloadKey((value) => value + 1);
    }
    setBusy(false);
    await refresh();
  };

  const handleStop = async () => {
    if (!ensureBridge()) return;
    setBusy(true);
    const result = await desktopApi.stopStack();
    setLastMessage(result.message);
    setBusy(false);
    await refresh();
  };

  const handleOpenDemo = async () => {
    if (!ensureBridge()) return;
    const result = await desktopApi.openDemo();
    setLastMessage(result.message);
    if (result.ok) {
      setViewPath("/demo");
    }
  };

  const handleResetDemo = async () => {
    if (!ensureBridge()) return;
    const confirmed = window.confirm(
      "Wipe all wallets, API keys, invoices and ledger from the local backend?"
    );
    if (!confirmed) return;
    setBusy(true);
    try {
      const result = await desktopApi.resetDemo();
      setLastMessage(result.message);
      if (result.ok) {
        setReloadKey((value) => value + 1);
      }
    } catch (error) {
      setLastMessage(`Reset failed: ${error instanceof Error ? error.message : "unknown error"}`);
    } finally {
      setBusy(false);
      await refresh();
    }
  };

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="card">
          <p className="title">M2M Desktop Control</p>
          <div className="actions">
            <button disabled={busy} onClick={() => void handleStart()}>
              Start Stack
            </button>
            <button disabled={busy} onClick={() => void handleStop()}>
              Stop Stack
            </button>
            <button disabled={busy} onClick={() => void refresh()}>
              Refresh
            </button>
          </div>
          <p style={{ fontSize: 12, opacity: 0.8, marginTop: 8 }}>{lastMessage}</p>
        </div>

        <div className="card">
          <p className="title">Service Health</p>
          <div className="status-grid">
            <span>Running</span>
            <span className={statusClass(status.running ? "healthy" : "unknown")}>
              {status.running ? "yes" : "no"}
            </span>
            <span>Database</span>
            <span className={statusClass(status.db)}>{statusLabel(status.db)}</span>
            <span>Backend</span>
            <span className={statusClass(status.backend)}>{statusLabel(status.backend)}</span>
            <span>Frontend</span>
            <span className={statusClass(status.frontend)}>{statusLabel(status.frontend)}</span>
          </div>
        </div>

        <div className="card">
          <p className="title">Demo</p>
          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              fontSize: 12,
              opacity: 0.85,
              marginBottom: 8
            }}
          >
            <input
              type="checkbox"
              checked={autoReset}
              onChange={(event) => setAutoReset(event.target.checked)}
            />
            Auto-reset demo data on Start Stack
          </label>
          <div className="actions">
            <button disabled={!status.running} onClick={() => setViewPath("/")}>
              Open Dashboard
            </button>
            <button disabled={!status.running} onClick={() => void handleOpenDemo()}>
              Run Demo View
            </button>
            <button
              disabled={busy || !status.running}
              onClick={() => void handleResetDemo()}
              title="POST /v1/admin/reset and reload the embedded UI"
            >
              Reset Demo Data
            </button>
          </div>
        </div>

        <div className="card">
          <p className="title">Logs</p>
          <div className="logs">{logs || "No logs yet."}</div>
        </div>
      </aside>

      <main className="viewer-wrap">
        <iframe title="M2M Frontend" className="viewer" src={viewerUrl} />
      </main>
    </div>
  );
}
