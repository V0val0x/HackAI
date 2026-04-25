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
      <h1 className="text-2xl font-semibold text-slate-100">API Keys</h1>
      {error ? <p className="rounded-md border border-amber-700 bg-amber-900/30 p-3 text-sm text-amber-100">{error}</p> : null}

      <form onSubmit={submitCreate} className="grid gap-3 rounded-xl border border-slate-800 bg-slate-900 p-4 md:grid-cols-4">
        <input
          value={walletId}
          onChange={(event) => setWalletId(event.target.value)}
          placeholder="wallet_id"
          className="rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
          required
        />
        <input
          value={txLimit}
          onChange={(event) => setTxLimit(event.target.value)}
          placeholder="tx_limit_sats"
          type="number"
          className="rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
          required
        />
        <input
          value={dailyLimit}
          onChange={(event) => setDailyLimit(event.target.value)}
          placeholder="daily_limit_sats"
          type="number"
          className="rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
          required
        />
        <div className="flex gap-2">
          <button disabled={busy} className="rounded-md bg-brand-amber px-4 py-2 text-sm font-semibold text-slate-900">
            Create
          </button>
          <button
            type="button"
            onClick={() => void load(walletId.trim())}
            disabled={!walletId.trim()}
            className="rounded-md border border-slate-700 px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50"
          >
            Load
          </button>
        </div>
      </form>

      <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-950 text-xs uppercase tracking-wide text-slate-400">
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
                <tr key={item.api_key} className="border-t border-slate-800">
                  <td className="px-4 py-3 font-mono text-xs">{item.api_key}</td>
                  <td className="px-4 py-3 font-mono">{item.wallet_id}</td>
                  <td className="px-4 py-3">{item.tx_limit_sats}</td>
                  <td className="px-4 py-3">{item.daily_limit_sats}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-1 text-xs ${
                        item.active ? "bg-emerald-900/50 text-emerald-300" : "bg-slate-800 text-slate-400"
                      }`}
                    >
                      {item.active ? "active" : "revoked"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      disabled={!item.active}
                      onClick={() => void handleRevoke(item.api_key)}
                      className="rounded-md border border-slate-700 px-3 py-1 text-xs disabled:opacity-50"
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
