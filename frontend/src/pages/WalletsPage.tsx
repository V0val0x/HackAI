import { FormEvent, useEffect, useState } from "react";
import { createWallet, fundWallet, getDashboardSnapshot, getWallet, type Wallet } from "../api/client";

export function WalletsPage() {
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [ownerId, setOwnerId] = useState("");
  const [fundWalletId, setFundWalletId] = useState("");
  const [fundAmount, setFundAmount] = useState("100");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadWallets = async () => {
    try {
      setError(null);
      const snapshot = await getDashboardSnapshot();
      const ids = snapshot.wallets.map((wallet) => wallet.wallet_id);
      const hydrated = await Promise.all(ids.map((id) => getWallet(id).catch(() => null)));
      setWallets(hydrated.filter((wallet): wallet is Wallet => wallet !== null));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load wallets");
    }
  };

  useEffect(() => {
    void loadWallets();
  }, []);

  const submitCreate = async (event: FormEvent) => {
    event.preventDefault();
    if (!ownerId.trim()) return;
    setBusy(true);
    try {
      await createWallet(ownerId.trim());
      setOwnerId("");
      await loadWallets();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create wallet");
    } finally {
      setBusy(false);
    }
  };

  const submitFund = async (event: FormEvent) => {
    event.preventDefault();
    const amount = Number(fundAmount);
    if (!fundWalletId.trim() || !Number.isFinite(amount) || amount <= 0) return;
    setBusy(true);
    try {
      await fundWallet(fundWalletId.trim(), amount);
      setFundWalletId("");
      setFundAmount("100");
      await loadWallets();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fund wallet");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-semibold text-slate-100">Wallets</h1>
      {error ? <p className="rounded-md border border-rose-700 bg-rose-900/40 p-3 text-sm text-rose-200">{error}</p> : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <form onSubmit={submitCreate} className="space-y-3 rounded-xl border border-slate-800 bg-slate-900 p-4">
          <h2 className="text-sm font-medium text-slate-200">Create Wallet</h2>
          <input
            value={ownerId}
            onChange={(event) => setOwnerId(event.target.value)}
            placeholder="owner_id"
            className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
          />
          <button
            disabled={busy || !ownerId.trim()}
            className="rounded-md bg-brand-amber px-4 py-2 text-sm font-semibold text-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Create Wallet
          </button>
        </form>

        <form onSubmit={submitFund} className="space-y-3 rounded-xl border border-slate-800 bg-slate-900 p-4">
          <h2 className="text-sm font-medium text-slate-200">Fund Wallet</h2>
          <input
            value={fundWalletId}
            onChange={(event) => setFundWalletId(event.target.value)}
            placeholder="wallet_id"
            className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
          />
          <input
            value={fundAmount}
            onChange={(event) => setFundAmount(event.target.value)}
            placeholder="amount_sats"
            type="number"
            className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
          />
          <button disabled={busy} className="rounded-md bg-brand-amber px-4 py-2 text-sm font-semibold text-slate-900">
            Fund Wallet
          </button>
        </form>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-950 text-xs uppercase tracking-wide text-slate-400">
            <tr>
              <th className="px-4 py-3">ID</th>
              <th className="px-4 py-3">Owner</th>
              <th className="px-4 py-3">Balance</th>
              <th className="px-4 py-3">Spent Today</th>
            </tr>
          </thead>
          <tbody>
            {wallets.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-5 text-center text-slate-500">
                  No wallets yet.
                </td>
              </tr>
            ) : (
              wallets.map((wallet) => (
                <tr key={wallet.wallet_id} className="border-t border-slate-800">
                  <td className="px-4 py-3 font-mono">{wallet.wallet_id}</td>
                  <td className="px-4 py-3">{wallet.owner_id}</td>
                  <td className="px-4 py-3">{wallet.balance_sats.toLocaleString()}</td>
                  <td className="px-4 py-3">{wallet.spent_today_sats.toLocaleString()}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
