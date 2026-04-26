import { useEffect, useMemo, useState } from "react";
import { getHealth, getLedger, listWallets, quickSetup, type SetupResponse } from "../api/client";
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

type ModeKind = "stub" | "real" | "unknown";

function classifyMode(backend: string | null): { kind: ModeKind; label: string } {
  if (!backend) return { kind: "unknown", label: "mode: unknown" };
  const normalized = backend.toLowerCase();
  if (normalized === "stub") return { kind: "stub", label: "stub (simulation)" };
  if (["lnbits", "alby", "lexe"].includes(normalized)) {
    return { kind: "real", label: `${normalized} (real payments)` };
  }
  return { kind: "unknown", label: `mode: ${normalized}` };
}

export function DashboardPage() {
  const { setActiveWalletId, setActiveApiKey } = useWalletContext();
  const [lightningBackend, setLightningBackend] = useState<string | null>(null);
  const mode = classifyMode(lightningBackend);
  const isLiveMode = mode.kind === "real";

  const [walletCount, setWalletCount] = useState<number | null>(null);
  const [totalBalance, setTotalBalance] = useState<number | null>(null);
  const [totalPayments, setTotalPayments] = useState<number | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [refreshFailedAt, setRefreshFailedAt] = useState<Date | null>(null);

  const load = async () => {
    const results = await Promise.allSettled([listWallets(), getLedger(), getHealth()]);
    const [walletsRes, ledgerRes, healthRes] = results;

    let firstError: string | null = null;
    if (walletsRes.status === "fulfilled") {
      setWalletCount(walletsRes.value.length);
      setTotalBalance(walletsRes.value.reduce((sum, wallet) => sum + wallet.balance_sats, 0));
    } else if (!firstError) {
      firstError = walletsRes.reason instanceof Error ? walletsRes.reason.message : "Failed to load wallets";
    }

    if (ledgerRes.status === "fulfilled") {
      setTotalPayments(ledgerRes.value.length);
    } else if (!firstError) {
      firstError = ledgerRes.reason instanceof Error ? ledgerRes.reason.message : "Failed to load ledger";
    }

    if (healthRes.status === "fulfilled") {
      setLightningBackend(healthRes.value.lightning_backend ?? null);
    }

    if (firstError) {
      setRefreshError(firstError);
      setRefreshFailedAt(new Date());
    } else {
      setRefreshError(null);
      setRefreshFailedAt(null);
      setLastUpdated(new Date());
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

  const refreshFailedText = useMemo(() => {
    if (!refreshFailedAt) return null;
    return refreshFailedAt.toLocaleTimeString();
  }, [refreshFailedAt]);

  const hasData = walletCount !== null && totalBalance !== null && totalPayments !== null;
  const initialLoading = !hasData && !refreshError;

  const modePillClass =
    mode.kind === "real"
      ? "text-emerald-500 font-semibold"
      : mode.kind === "stub"
        ? "text-amber-500 font-semibold"
        : "signal-muted font-semibold";

  return (
    <section className="space-y-6">
      <div className="signal-panel flex items-center justify-between rounded-xl p-4">
        <div>
          <h1 className="signal-section-title text-2xl font-semibold">Dashboard</h1>
          <p className="signal-muted mt-1 text-sm">
            Auto-refresh every 5 seconds. Last update: {lastUpdatedText}
          </p>
          {refreshFailedText ? (
            <p className="mt-1 text-xs text-amber-500">
              Last refresh failed at {refreshFailedText}
              {refreshError ? ` - ${refreshError}` : ""}
            </p>
          ) : null}
        </div>
        <div className="mr-3 rounded-xl border border-[var(--signal-border)] bg-[var(--signal-surface-strong)] px-3 py-2 text-xs">
          <span className="signal-muted">Lightning mode: </span>
          <span className={modePillClass}>{mode.label}</span>
        </div>
        <button
          onClick={() => void load()}
          className="signal-btn-secondary px-4 py-2 text-sm font-medium"
        >
          Refresh
        </button>
      </div>

      {/* Workflow guide */}
      <div className="signal-panel rounded-xl p-5">
        <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-[var(--signal-muted)]">
          How it works
        </p>
        <div className="grid gap-3 sm:grid-cols-4">
          {[
            { n: "01", title: "Setup", desc: "Create agent wallet + API key below in one click" },
            { n: "02", title: "Receive", desc: "Wallets → Generate invoice → share bolt11 → get sats" },
            { n: "03", title: "Send", desc: "Wallets → Paste invoice → Pay Invoice → confirmed on-chain" },
            { n: "04", title: "Monitor", desc: "Ledger shows every payment with status + balance delta" },
          ].map((step) => (
            <div key={step.n} className="flex gap-3">
              <span className="mt-0.5 shrink-0 font-mono text-xs text-[var(--signal-accent)] opacity-60">
                {step.n}
              </span>
              <div>
                <p className="text-xs font-semibold">{step.title}</p>
                <p className="signal-muted mt-0.5 text-[11px] leading-relaxed">{step.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <QuickSetupBanner
        onSetup={(result) => {
          setActiveWalletId(result.wallet_id);
          setActiveApiKey(result.api_key);
          void load();
        }}
      />

      {isLiveMode ? (
        <div className="signal-panel rounded-xl border border-amber-800/40 bg-amber-950/10 p-4 text-sm">
          <p className="font-semibold text-amber-400">⚡ Live Lightning mode</p>
          <p className="mt-1 text-amber-600/80 text-xs">
            Real sats are moving. Double-check wallet IDs, limits, and invoice amounts before confirming.
          </p>
        </div>
      ) : null}

      <div className="grid gap-4 md:grid-cols-3">
        <StatCard
          label="Wallets"
          value={initialLoading ? "..." : walletCount ?? 0}
          subLabel="active wallets"
        />
        <StatCard
          label="Total Balance (sats)"
          value={initialLoading ? "..." : (totalBalance ?? 0).toLocaleString()}
          subLabel="on platform"
        />
        <StatCard
          label="Total Payments"
          value={initialLoading ? "..." : totalPayments ?? 0}
          subLabel="ledger entries"
        />
      </div>
    </section>
  );
}
