import { FormEvent, useEffect, useRef, useState } from "react";
import { createApiKey, listApiKeys, revokeApiKey, type ApiKeyRecord } from "../api/client";
import { WalletPicker } from "../components/WalletPicker";
import { useWalletContext } from "../hooks/useWalletContext";

type ApiKeysMode = "create" | "load" | null;

export function ApiKeysPage() {
  const { activeWalletId, setActiveWalletId, setActiveApiKey } = useWalletContext();
  const lightningMode = (import.meta.env.VITE_LIGHTNING_BACKEND ?? "stub").toString().toLowerCase();
  const isLiveMode = lightningMode === "lnbits";
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [walletId, setWalletId] = useState(activeWalletId);
  const [txLimit, setTxLimit] = useState("200");
  const [dailyLimit, setDailyLimit] = useState("1000");
  const [keys, setKeys] = useState<ApiKeyRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<ApiKeysMode>(null);

  useEffect(() => {
    if (!mode) return;

    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (!panelRef.current?.contains(target)) {
        setMode(null);
      }
    };

    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [mode]);

  const load = async (id: string) => {
    try {
      const records = await listApiKeys(id);
      setKeys(records);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load API keys");
      setKeys([]);
    }
  };

  const submitCreate = async (event: FormEvent) => {
    event.preventDefault();
    if (!walletId.trim()) return;
    setBusy(true);
    try {
      const record = await createApiKey({
        wallet_id: walletId.trim(),
        tx_limit_sats: Number(txLimit),
        daily_limit_sats: Number(dailyLimit)
      });
      setActiveWalletId(walletId.trim());
      setActiveApiKey(record.api_key);
      setKeys((prev) => [record, ...prev]);
      await load(walletId.trim());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create API key");
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async (apiKey: string) => {
    try {
      await revokeApiKey(apiKey);
      setKeys((prev) => prev.map((item) => (item.api_key === apiKey ? { ...item, active: false } : item)));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to revoke API key");
    }
  };

  return (
    <section className="space-y-6">
      <h1 className="signal-section-title text-2xl font-semibold">API Keys</h1>
      {error ? <p className="signal-alert-error rounded-md p-3 text-sm">{error}</p> : null}

      <div className="signal-panel rounded-xl p-4 text-sm">
        <p className="font-semibold">Safety notes</p>
        <p className="signal-muted mt-1">
          Create separate API keys per wallet and keep conservative limits (`tx_limit_sats`, `daily_limit_sats`).
        </p>
        {isLiveMode ? (
          <p className="mt-1 text-amber-600">Live LNBits mode: actions can affect real funds.</p>
        ) : null}
      </div>

      <div ref={panelRef} className="signal-panel rounded-xl p-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className={`px-4 py-2 text-sm ${mode === "create" ? "signal-btn-primary" : "signal-btn-secondary"}`}
            onClick={() => setMode("create")}
          >
            Create API key
          </button>
          <button
            type="button"
            className={`px-4 py-2 text-sm ${mode === "load" ? "signal-btn-primary" : "signal-btn-secondary"}`}
            onClick={() => setMode("load")}
          >
            Load keys
          </button>
          {mode ? (
            <button type="button" className="signal-btn-secondary px-3 py-2 text-xs" onClick={() => setMode(null)}>
              Hide fields
            </button>
          ) : null}
        </div>

        {mode === "create" ? (
          <form onSubmit={submitCreate} className="signal-reveal mt-4 grid gap-3 md:grid-cols-4">
            <WalletPicker
              value={walletId}
              onChange={setWalletId}
              className="signal-input px-3 py-2 text-sm"
            />
            {walletId.trim() ? (
              <>
                <input
                  value={txLimit}
                  onChange={(event) => setTxLimit(event.target.value)}
                  placeholder="tx_limit_sats"
                  type="number"
                  className="signal-input px-3 py-2 text-sm"
                  required
                />
                <input
                  value={dailyLimit}
                  onChange={(event) => setDailyLimit(event.target.value)}
                  placeholder="daily_limit_sats"
                  type="number"
                  className="signal-input px-3 py-2 text-sm"
                  required
                />
                <button
                  disabled={busy}
                  className="signal-btn-primary px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busy ? "Creating..." : "Create"}
                </button>
              </>
            ) : (
              <p className="signal-muted text-xs md:col-span-3">Select wallet to reveal limits and submit action.</p>
            )}
          </form>
        ) : null}

        {mode === "load" ? (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void load(walletId.trim());
            }}
            className="signal-reveal mt-4 flex flex-wrap items-center gap-2"
          >
            <WalletPicker
              value={walletId}
              onChange={setWalletId}
              className="signal-input min-w-64 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={!walletId.trim()}
              className="signal-btn-secondary px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50"
            >
              Load
            </button>
          </form>
        ) : null}
      </div>

      <div className="signal-panel overflow-hidden rounded-xl">
        <table className="w-full text-left text-sm">
          <thead className="signal-muted bg-transparent text-xs uppercase tracking-wide">
            <tr>
              <th className="px-4 py-3">API Key</th>
              <th className="px-4 py-3">Wallet</th>
              <th className="px-4 py-3">tx_limit</th>
              <th className="px-4 py-3">daily_limit</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {keys.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-5 text-center text-slate-500">
                  No keys loaded.
                </td>
              </tr>
            ) : (
              keys.map((item) => (
                <tr key={item.api_key} className="border-t border-[var(--signal-border)]">
                  <td className="px-4 py-3 font-mono text-xs">{item.api_key}</td>
                  <td className="px-4 py-3 font-mono">{item.wallet_id}</td>
                  <td className="px-4 py-3">{item.tx_limit_sats}</td>
                  <td className="px-4 py-3">{item.daily_limit_sats}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-1 text-xs ${item.active ? "signal-badge-success" : "signal-muted"}`}>
                      {item.active ? "active" : "revoked"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      disabled={!item.active}
                      onClick={() => void handleRevoke(item.api_key)}
                      className="signal-btn-secondary px-3 py-1 text-xs disabled:opacity-50"
                    >
                      Revoke
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
