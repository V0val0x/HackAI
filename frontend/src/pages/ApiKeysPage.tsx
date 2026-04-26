import { FormEvent, useEffect, useRef, useState } from "react";
import { createApiKey, getHealth, listApiKeys, revokeApiKey, updateApiKeyLimits, type ApiKeyRecord } from "../api/client";
import { WalletPicker } from "../components/WalletPicker";
import { useWalletContext } from "../hooks/useWalletContext";

type ApiKeysMode = "create" | "load" | null;

const REAL_BACKENDS = new Set(["lnbits", "alby", "lexe"]);

export function ApiKeysPage() {
  const { activeWalletId, setActiveWalletId, setActiveApiKey } = useWalletContext();
  const [lightningBackend, setLightningBackend] = useState<string | null>(null);
  const isLiveMode = lightningBackend ? REAL_BACKENDS.has(lightningBackend.toLowerCase()) : false;
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [walletId, setWalletId] = useState(activeWalletId);
  const [txLimit, setTxLimit] = useState("200");
  const [dailyLimit, setDailyLimit] = useState("1000");
  const [keys, setKeys] = useState<ApiKeyRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<ApiKeysMode>(null);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editTxLimit, setEditTxLimit] = useState("");
  const [editDailyLimit, setEditDailyLimit] = useState("");

  useEffect(() => {
    let cancelled = false;
    void getHealth()
      .then((h) => {
        if (!cancelled) setLightningBackend(h.lightning_backend ?? null);
      })
      .catch(() => {
        /* leave backend null - UI shows neutral state */
      });
    return () => {
      cancelled = true;
    };
  }, []);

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

  const startEdit = (item: ApiKeyRecord) => {
    setEditingKey(item.api_key);
    setEditTxLimit(String(item.tx_limit_sats));
    setEditDailyLimit(String(item.daily_limit_sats));
  };

  const cancelEdit = () => {
    setEditingKey(null);
    setEditTxLimit("");
    setEditDailyLimit("");
  };

  const handleEditSave = async (apiKey: string) => {
    const tx = Number(editTxLimit);
    const daily = Number(editDailyLimit);
    if (!Number.isFinite(tx) || tx <= 0 || !Number.isFinite(daily) || daily <= 0) {
      setError("Limits must be positive numbers");
      return;
    }
    setBusy(true);
    try {
      const updated = await updateApiKeyLimits(apiKey, {
        tx_limit_sats: tx,
        daily_limit_sats: daily
      });
      setKeys((prev) => prev.map((item) => (item.api_key === apiKey ? updated : item)));
      setError(null);
      cancelEdit();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update limits");
    } finally {
      setBusy(false);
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
          <p className="mt-1 text-amber-600">
            Live {(lightningBackend ?? "").toLowerCase()} mode: actions can affect real funds.
          </p>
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
                  <td className="px-4 py-3">
                    {editingKey === item.api_key ? (
                      <input
                        value={editTxLimit}
                        onChange={(event) => setEditTxLimit(event.target.value)}
                        type="number"
                        className="signal-input w-28 px-2 py-1 text-xs"
                        aria-label={`tx_limit_${item.api_key}`}
                      />
                    ) : (
                      item.tx_limit_sats
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {editingKey === item.api_key ? (
                      <input
                        value={editDailyLimit}
                        onChange={(event) => setEditDailyLimit(event.target.value)}
                        type="number"
                        className="signal-input w-28 px-2 py-1 text-xs"
                        aria-label={`daily_limit_${item.api_key}`}
                      />
                    ) : (
                      item.daily_limit_sats
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-1 text-xs ${item.active ? "signal-badge-success" : "signal-muted"}`}>
                      {item.active ? "active" : "revoked"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      {editingKey === item.api_key ? (
                        <>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleEditSave(item.api_key)}
                            className="signal-btn-primary px-3 py-1 text-xs disabled:opacity-50"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={cancelEdit}
                            className="signal-btn-secondary px-3 py-1 text-xs disabled:opacity-50"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          disabled={!item.active}
                          onClick={() => startEdit(item)}
                          className="signal-btn-secondary px-3 py-1 text-xs disabled:opacity-50"
                        >
                          Edit limits
                        </button>
                      )}
                      <button
                        disabled={!item.active || editingKey === item.api_key}
                        onClick={() => void handleRevoke(item.api_key)}
                        className="signal-btn-secondary px-3 py-1 text-xs disabled:opacity-50"
                      >
                        Revoke
                      </button>
                    </div>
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
