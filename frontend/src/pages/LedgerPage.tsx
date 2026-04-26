import { FormEvent, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { getLedger, type LedgerEntry } from "../api/client";
import { WalletPicker } from "../components/WalletPicker";
import { useWalletContext } from "../hooks/useWalletContext";

export function LedgerPage() {
  const { activeWalletId, setActiveWalletId } = useWalletContext();
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [searchParams, setSearchParams] = useSearchParams();
  const [walletFilter, setWalletFilter] = useState(searchParams.get("wallet_id") ?? activeWalletId);
  const [error, setError] = useState<string | null>(null);

  const load = async (walletId?: string) => {
    try {
      const result = await getLedger(walletId || undefined);
      setEntries(result);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load ledger");
    }
  };

  useEffect(() => {
    void load(searchParams.get("wallet_id") ?? undefined);
  }, [searchParams]);

  const submitFilter = (event: FormEvent) => {
    event.preventDefault();
    const next = new URLSearchParams(searchParams);
    if (walletFilter.trim()) {
      const nextWalletId = walletFilter.trim();
      next.set("wallet_id", nextWalletId);
      setActiveWalletId(nextWalletId);
    } else {
      next.delete("wallet_id");
    }
    setSearchParams(next);
  };

  return (
    <section className="space-y-6">
      <h1 className="signal-section-title text-2xl font-semibold">Ledger</h1>

      <form onSubmit={submitFilter} className="signal-panel flex gap-2 rounded-xl p-4">
        <WalletPicker
          value={walletFilter}
          onChange={setWalletFilter}
          className="signal-input w-80 px-3 py-2 text-sm"
        />
        <button className="signal-btn-primary px-4 py-2 text-sm">Apply</button>
      </form>

      {error ? <p className="text-xs text-amber-500">Last refresh failed - {error}</p> : null}

      <div className="signal-panel overflow-hidden rounded-xl">
        <table className="w-full text-left text-sm">
          <thead className="signal-muted bg-transparent text-xs uppercase tracking-wide">
            <tr>
              <th className="px-4 py-3">Payment ID</th>
              <th className="px-4 py-3">Wallet</th>
              <th className="px-4 py-3">Amount</th>
              <th className="px-4 py-3">Merchant</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Time</th>
            </tr>
          </thead>
          <tbody>
            {entries.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-5 text-center text-slate-500">
                  No ledger entries.
                </td>
              </tr>
            ) : (
              entries.map((entry) => (
                <tr key={entry.entry_id} className="border-t border-[var(--signal-border)]">
                  <td className="px-4 py-3 font-mono">{entry.entry_id}</td>
                  <td className="px-4 py-3 font-mono">{entry.wallet_id}</td>
                  <td className="px-4 py-3">{entry.amount_sats}</td>
                  <td className="px-4 py-3">{entry.merchant_agent_id}</td>
                  <td className="px-4 py-3">
                    <span className="signal-badge-success rounded-full px-2 py-1 text-xs">{entry.status}</span>
                  </td>
                  <td className="px-4 py-3">{new Date(entry.created_at).toLocaleString()}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
