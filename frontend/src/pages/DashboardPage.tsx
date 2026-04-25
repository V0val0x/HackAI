import { useEffect, useMemo, useState } from "react";
import { getDashboardSnapshot } from "../api/client";
import { StatCard } from "../components/StatCard";

export function DashboardPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [walletCount, setWalletCount] = useState(0);
  const [totalBalance, setTotalBalance] = useState(0);
  const [totalPayments, setTotalPayments] = useState(0);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const load = async () => {
    try {
      setError(null);
      const snapshot = await getDashboardSnapshot();
      setWalletCount(snapshot.wallets.length);
      setTotalBalance(snapshot.wallets.reduce((sum, wallet) => sum + wallet.balance_sats, 0));
      setTotalPayments(snapshot.totalPayments);
      setLastUpdated(new Date());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 5000);
    return () => window.clearInterval(timer);
  }, []);

  const lastUpdatedText = useMemo(() => {
    if (!lastUpdated) return "never";
    return lastUpdated.toLocaleTimeString();
  }, [lastUpdated]);

  return (
    <section className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-100">Dashboard</h1>
          <p className="mt-1 text-sm text-slate-400">Auto-refresh every 5 seconds. Last update: {lastUpdatedText}</p>
        </div>
        <button
          onClick={() => void load()}
          className="rounded-md border border-slate-700 bg-slate-800 px-4 py-2 text-sm text-slate-200 hover:bg-slate-700"
        >
          Refresh
        </button>
      </div>

      {error ? <p className="rounded-md border border-rose-700 bg-rose-900/40 p-3 text-sm text-rose-200">{error}</p> : null}

      <div className="grid gap-4 md:grid-cols-3">
        <StatCard label="Wallets" value={loading ? "..." : walletCount} subLabel="active wallets" />
        <StatCard
          label="Total Balance (sats)"
          value={loading ? "..." : totalBalance.toLocaleString()}
          subLabel="on platform"
        />
        <StatCard label="Total Payments" value={loading ? "..." : totalPayments} subLabel="ledger entries" />
      </div>
    </section>
  );
}
