import { useEffect, useMemo, useState } from "react";
import { getLedger, listWallets, quickSetup, type SetupResponse } from "../api/client";
import { StatCard } from "../components/StatCard";
import { useWalletContext } from "../hooks/useWalletContext";

function QuickSetupBanner({ onSetup }: { onSetup: (result: SetupResponse) => void }) {
  const [ownerName, setOwnerName] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SetupResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSetup() {
    if (!ownerName.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const response = await quickSetup({ owner_id: ownerName.trim() });
      setResult(response);
      onSetup(response);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Quick setup failed");
    } finally {
      setLoading(false);
    }
  }

  if (result) {
    return (
      <div className="signal-panel rounded-xl border border-emerald-600/30 bg-emerald-950/20 p-4">
        <p className="font-semibold text-emerald-400">Wallet ready!</p>
        <p className="signal-muted mt-1 font-mono text-xs">Wallet: {result.wallet_id}</p>
        <p className="signal-muted font-mono text-xs">API Key: {result.api_key}</p>
      </div>
    );
  }

  return (
    <div className="signal-panel rounded-xl p-4">
      <p className="mb-3 font-semibold">Quick Setup - create a funded wallet instantly</p>
      <div className="flex flex-wrap gap-2">
        <input
          value={ownerName}
          onChange={(e) => setOwnerName(e.target.value)}
          placeholder="Agent name (e.g. my-bot)"
          className="signal-input min-w-72 flex-1 px-3 py-2 text-sm"
        />
        <button
          onClick={handleSetup}
          disabled={loading || !ownerName.trim()}
          className="signal-btn-primary px-4 py-2 text-sm disabled:opacity-50"
        >
          {loading ? "..." : "Set Up Now"}
        </button>
      </div>
      {error ? <p className="signal-alert-error mt-3 rounded-md p-2 text-xs">{error}</p> : null}
    </div>
  );
}

export function DashboardPage() {
  const { setActiveWalletId, setActiveApiKey } = useWalletContext();
  const [lightningMode, setLightningMode] = useState("stub");
  const isLiveMode = lightningMode !== "stub";
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [walletCount, setWalletCount] = useState(0);
  const [totalBalance, setTotalBalance] = useState(0);
  const [totalPayments, setTotalPayments] = useState(0);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const load = async () => {
    try {
      setError(null);
      const [wallets, ledger, health] = await Promise.all([
        listWallets(),
        getLedger(),
        fetch("/health").then((r) => r.json()).catch(() => ({ lightning_backend: "stub" })),
      ]);
      setWalletCount(wallets.length);
      setTotalBalance(wallets.reduce((sum, wallet) => sum + wallet.balance_sats, 0));
      setTotalPayments(ledger.length);
      setLightningMode((health as any).lightning_backend ?? "stub");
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

      <QuickSetupBanner
        onSetup={(result) => {
          setActiveWalletId(result.wallet_id);
          setActiveApiKey(result.api_key);
          void load();
        }}
      />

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
