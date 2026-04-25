import { FormEvent, useState } from "react";
import { createApiKey, listApiKeys, revokeApiKey, type ApiKeyRecord } from "../api/client";

export function ApiKeysPage() {
  const [walletId, setWalletId] = useState("");
  const [txLimit, setTxLimit] = useState("200");
  const [dailyLimit, setDailyLimit] = useState("1000");
  const [keys, setKeys] = useState<ApiKeyRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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
    setBusy(true);
    try {
      const record = await createApiKey({
        wallet_id: walletId.trim(),
        tx_limit_sats: Number(txLimit),
        daily_limit_sats: Number(dailyLimit)
      });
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

      <form onSubmit={submitCreate} className="signal-panel grid gap-3 rounded-xl p-4 md:grid-cols-4">
        <input
          value={walletId}
          onChange={(event) => setWalletId(event.target.value)}
          placeholder="wallet_id"
          className="signal-input px-3 py-2 text-sm"
          required
        />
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
        <div className="flex gap-2">
          <button disabled={busy} className="signal-btn-primary px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50">
            Create
          </button>
          <button
            type="button"
            onClick={() => void load(walletId.trim())}
            disabled={!walletId.trim()}
            className="signal-btn-secondary px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50"
          >
            Load
          </button>
        </div>
      </form>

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
