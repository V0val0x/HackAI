import { useEffect, useMemo, useState } from "react";
import { getDashboardSnapshot } from "../api/client";
import { StatCard } from "../components/StatCard";

export function DashboardPage() {
  const [lightningMode, setLightningMode] = useState<string>("stub");
  const isLiveMode = lightningMode === "lnbits";
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [walletCount, setWalletCount] = useState(0);
  const [totalBalance, setTotalBalance] = useState(0);
  const [totalPayments, setTotalPayments] = useState(0);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const load = async () => {
    try {
      setError(null);
      const [snapshot, healthRes] = await Promise.all([
        getDashboardSnapshot(),
        fetch("/health").then(r => r.json()).catch(() => ({})),
      ]);
      if (healthRes.lightning_backend) setLightningMode(healthRes.lightning_backend);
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
      <div className="signal-panel flex items-center justify-between rounded-xl p-4">
        <div>
          <h1 className="signal-section-title text-2xl font-semibold">Dashboard</h1>
          <p className="signal-muted mt-1 text-sm">Auto-refresh every 5 seconds. Last update: {lastUpdatedText}</p>
        </div>
        <div className="mr-3 rounded-xl border border-[var(--signal-border)] bg-[var(--signal-surface-strong)] px-3 py-2 text-xs">
          <span className="signal-muted">Lightning mode: </span>
          <span className={isLiveMode ? "text-emerald-500 font-semibold" : "text-amber-500 font-semibold"}>
            {isLiveMode ? "lnbits (real payments)" : "stub (simulation)"}
          </span>
        </div>
        <button
          onClick={() => void load()}
          className="signal-btn-secondary px-4 py-2 text-sm font-medium"
        >
          Refresh
        </button>
      </div>

      {error ? <p className="signal-alert-error rounded-md p-3 text-sm">{error}</p> : null}

      <div className="signal-panel rounded-xl p-4 text-sm">
        <p className="font-semibold">Production Safety</p>
        {isLiveMode ? (
          <p className="mt-1 text-amber-600">
            Real-money mode is active. Double-check wallet IDs, limits, and invoice amount before confirming actions.
          </p>
        ) : (
          <p className="signal-muted mt-1">
            Simulation mode is active. Payments are emulated and no real sats are transferred.
          </p>
        )}
      </div>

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
