import { FormEvent, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { getLedger, type LedgerEntry } from "../api/client";

export function LedgerPage() {
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [searchParams, setSearchParams] = useSearchParams();
  const [walletFilter, setWalletFilter] = useState(searchParams.get("wallet_id") ?? "");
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
      next.set("wallet_id", walletFilter.trim());
    } else {
      next.delete("wallet_id");
    }
    setSearchParams(next);
  };

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-semibold text-slate-100">Ledger</h1>

      <form onSubmit={submitFilter} className="flex gap-2">
        <input
          value={walletFilter}
          onChange={(event) => setWalletFilter(event.target.value)}
          placeholder="wallet_id filter"
          className="w-80 rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
        />
        <button className="rounded-md bg-brand-amber px-4 py-2 text-sm font-semibold text-slate-900">Apply</button>
      </form>

      {error ? <p className="rounded-md border border-rose-700 bg-rose-900/40 p-3 text-sm text-rose-200">{error}</p> : null}

      <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-950 text-xs uppercase tracking-wide text-slate-400">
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
                <tr key={entry.entry_id} className="border-t border-slate-800">
                  <td className="px-4 py-3 font-mono">{entry.entry_id}</td>
                  <td className="px-4 py-3 font-mono">{entry.wallet_id}</td>
                  <td className="px-4 py-3">{entry.amount_sats}</td>
                  <td className="px-4 py-3">{entry.merchant_agent_id}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-emerald-900/50 px-2 py-1 text-xs text-emerald-300">{entry.status}</span>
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
