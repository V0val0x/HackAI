import { FormEvent, useEffect, useState } from "react";
import {
  createInvoice,
  createWallet,
  fundWallet,
  listApiKeys,
  listWallets,
  payInvoice,
  type CreateInvoiceResponse,
  type PayInvoiceResponse,
  type Wallet,
} from "../api/client";
import { WalletPicker } from "../components/WalletPicker";
import { useWalletContext } from "../hooks/useWalletContext";

function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard.writeText(text).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 2000);
        });
      }}
      className="signal-btn-secondary shrink-0 px-3 py-1 text-xs"
    >
      {done ? "COPIED" : "COPY"}
    </button>
  );
}

export function WalletsPage() {
  const { activeWalletId, setActiveWalletId } = useWalletContext();
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Shared wallet selector for Receive / Send
  const [selectedWalletId, setSelectedWalletId] = useState(activeWalletId);
  const [resolvedApiKey, setResolvedApiKey] = useState<string | null>(null);
  const [keyLoading, setKeyLoading] = useState(false);
  const [keyError, setKeyError] = useState<string | null>(null);

  // Receive state
  const [receiveAmount, setReceiveAmount] = useState("21");
  const [receiveDesc, setReceiveDesc] = useState("M2M payment");
  const [createdInvoice, setCreatedInvoice] = useState<CreateInvoiceResponse | null>(null);
  const [receiveBusy, setReceiveBusy] = useState(false);
  const [receiveError, setReceiveError] = useState<string | null>(null);

  // Send state
  const [sendBolt11, setSendBolt11] = useState("");
  const [sendAmount, setSendAmount] = useState("21");
  const [sendMerchant, setSendMerchant] = useState("external");
  const [sendResult, setSendResult] = useState<PayInvoiceResponse | null>(null);
  const [sendBusy, setSendBusy] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  // Admin form state
  const [ownerId, setOwnerId] = useState("");
  const [fundWalletId, setFundWalletId] = useState(activeWalletId);
  const [fundAmount, setFundAmount] = useState("100");

  const loadWallets = async () => {
    try {
      setError(null);
      setWallets(await listWallets());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load wallets");
    }
  };

  useEffect(() => { void loadWallets(); }, []);

  // When selected wallet changes, auto-load its first active API key
  useEffect(() => {
    if (!selectedWalletId) {
      setResolvedApiKey(null);
      return;
    }
    setKeyLoading(true);
    setKeyError(null);
    setResolvedApiKey(null);
    setCreatedInvoice(null);
    setSendResult(null);
    listApiKeys(selectedWalletId)
      .then((keys) => {
        const active = keys.find((k) => k.active);
        if (active) {
          setResolvedApiKey(active.api_key);
        } else {
          setKeyError("No active API key for this wallet — create one in API Keys tab.");
        }
      })
      .catch(() => setKeyError("Failed to load API keys for this wallet."))
      .finally(() => setKeyLoading(false));
  }, [selectedWalletId]);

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

  const submitReceive = async (event: FormEvent) => {
    event.preventDefault();
    if (!resolvedApiKey) return;
    const amount = Number(receiveAmount);
    if (!Number.isFinite(amount) || amount <= 0) return;
    setReceiveBusy(true);
    setReceiveError(null);
    setCreatedInvoice(null);
    try {
      const inv = await createInvoice(
        { amount_sats: amount, description: receiveDesc || "M2M payment" },
        resolvedApiKey,
      );
      setCreatedInvoice(inv);
    } catch (err) {
      setReceiveError(err instanceof Error ? err.message : "Failed to create invoice");
    } finally {
      setReceiveBusy(false);
    }
  };

  const submitSend = async (event: FormEvent) => {
    event.preventDefault();
    if (!resolvedApiKey || !sendBolt11.trim()) return;
    const amount = Number(sendAmount);
    if (!Number.isFinite(amount) || amount <= 0) return;
    setSendBusy(true);
    setSendError(null);
    setSendResult(null);
    try {
      const result = await payInvoice(
        { invoice: sendBolt11.trim(), amount_sats: amount, merchant_agent_id: sendMerchant || "external" },
        resolvedApiKey,
        `pay-${Date.now()}`,
      );
      setSendResult(result);
      setSendBolt11("");
      await loadWallets();
    } catch (err) {
      setSendError(err instanceof Error ? err.message : "Payment failed");
    } finally {
      setSendBusy(false);
    }
  };

  return (
    <section className="space-y-6">
      <h1 className="signal-section-title text-2xl font-semibold">Wallets</h1>
      {error ? <p className="signal-alert-error rounded-md p-3 text-sm">{error}</p> : null}

      {/* ── Wallet selector ─────────────────────────────── */}
      <div className="signal-panel rounded-xl p-4">
        <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-[var(--signal-muted)]">
          Active wallet for Receive / Send
        </p>
        <WalletPicker
          value={selectedWalletId}
          onChange={setSelectedWalletId}
          className="signal-input w-full px-3 py-2 text-sm"
        />
        {keyLoading ? (
          <p className="signal-muted mt-2 text-xs">Loading API key…</p>
        ) : keyError ? (
          <p className="mt-2 text-xs text-amber-500">{keyError}</p>
        ) : resolvedApiKey ? (
          <p className="signal-muted mt-2 font-mono text-[10px]">
            Key: {resolvedApiKey.slice(0, 20)}…
          </p>
        ) : null}
      </div>

      {/* ── Receive + Send ──────────────────────────────── */}
      <div className="grid gap-4 lg:grid-cols-2">

        {/* Receive */}
        <div className="signal-panel space-y-4 rounded-xl p-5">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-widest text-[var(--signal-accent)]">
              ↓ Receive
            </h2>
            <p className="signal-muted mt-0.5 text-xs">Generate a Lightning invoice to receive sats</p>
          </div>

          {!selectedWalletId ? (
            <p className="signal-muted text-xs">Select a wallet above.</p>
          ) : keyError ? (
            <p className="text-xs text-amber-500">
              Go to <strong>API Keys</strong> tab to create a key for this wallet, then return here.
            </p>
          ) : (
            <form onSubmit={submitReceive} className="space-y-3">
              <div className="flex gap-2">
                <input
                  value={receiveAmount}
                  onChange={(e) => setReceiveAmount(e.target.value)}
                  placeholder="Amount (sats)"
                  type="number"
                  min="1"
                  className="signal-input flex-1 px-3 py-2 text-sm"
                  required
                />
                <input
                  value={receiveDesc}
                  onChange={(e) => setReceiveDesc(e.target.value)}
                  placeholder="Description"
                  className="signal-input flex-1 px-3 py-2 text-sm"
                />
              </div>
              <button
                disabled={receiveBusy || !resolvedApiKey}
                className="signal-btn-primary w-full py-2 text-sm disabled:opacity-50"
              >
                {receiveBusy ? "Generating…" : "Create Invoice"}
              </button>
            </form>
          )}

          {receiveError ? (
            <p className="signal-alert-error rounded p-2 text-xs">{receiveError}</p>
          ) : null}

          {createdInvoice ? (
            <div className="space-y-2 rounded border border-[var(--signal-border)] bg-[var(--signal-bg)] p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[var(--signal-accent)]">
                  {createdInvoice.amount_sats} sats · {createdInvoice.status}
                </span>
                <CopyButton text={createdInvoice.bolt11} />
              </div>
              <p className="break-all font-mono text-[10px] leading-relaxed text-[var(--signal-muted)]">
                {createdInvoice.bolt11}
              </p>
              <p className="text-[10px] text-[var(--signal-muted)]">
                Expires: {new Date(createdInvoice.expires_at).toLocaleTimeString()}
              </p>
            </div>
          ) : null}
        </div>

        {/* Send */}
        <div className="signal-panel space-y-4 rounded-xl p-5">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-widest text-[var(--signal-accent)]">
              ↑ Send
            </h2>
            <p className="signal-muted mt-0.5 text-xs">Pay a Lightning invoice from this wallet</p>
          </div>

          {!selectedWalletId ? (
            <p className="signal-muted text-xs">Select a wallet above.</p>
          ) : keyError ? (
            <p className="text-xs text-amber-500">
              Go to <strong>API Keys</strong> tab to create a key for this wallet, then return here.
            </p>
          ) : (
            <form onSubmit={submitSend} className="space-y-3">
              <textarea
                value={sendBolt11}
                onChange={(e) => setSendBolt11(e.target.value)}
                placeholder="Paste bolt11 invoice (lnbc…)"
                rows={3}
                className="signal-input w-full px-3 py-2 font-mono text-xs"
                required
              />
              <div className="flex gap-2">
                <input
                  value={sendAmount}
                  onChange={(e) => setSendAmount(e.target.value)}
                  placeholder="Amount (sats)"
                  type="number"
                  min="1"
                  className="signal-input flex-1 px-3 py-2 text-sm"
                  required
                />
                <input
                  value={sendMerchant}
                  onChange={(e) => setSendMerchant(e.target.value)}
                  placeholder="Merchant ID"
                  className="signal-input flex-1 px-3 py-2 text-sm"
                />
              </div>
              <button
                disabled={sendBusy || !sendBolt11.trim() || !resolvedApiKey}
                className="signal-btn-primary w-full py-2 text-sm disabled:opacity-50"
              >
                {sendBusy ? "Sending…" : "Pay Invoice"}
              </button>
            </form>
          )}

          {sendError ? (
            <p className="signal-alert-error rounded p-2 text-xs">{sendError}</p>
          ) : null}

          {sendResult ? (
            <div className="rounded border border-emerald-800/40 bg-emerald-950/20 p-3 text-xs">
              <p className="font-semibold text-emerald-400">Payment sent ✓</p>
              <p className="signal-muted mt-1">Status: {sendResult.status}</p>
              <p className="signal-muted">
                Remaining balance: {sendResult.remaining_balance_sats.toLocaleString()} sats
              </p>
              <p className="signal-muted font-mono text-[10px]">ID: {sendResult.payment_id}</p>
            </div>
          ) : null}
        </div>
      </div>

      {/* ── Admin: create / fund ─────────────────────────── */}
      <details className="signal-panel rounded-xl p-4">
        <summary className="cursor-pointer text-sm font-medium text-[var(--signal-muted)]">
          Admin — Create / Fund wallet
        </summary>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <form onSubmit={submitCreate} className="space-y-3">
            <h2 className="text-xs font-medium uppercase tracking-widest text-[var(--signal-muted)]">
              Create Wallet
            </h2>
            <input
              value={ownerId}
              onChange={(e) => setOwnerId(e.target.value)}
              placeholder="owner_id"
              className="signal-input w-full px-3 py-2 text-sm"
            />
            <button
              disabled={busy || !ownerId.trim()}
              className="signal-btn-secondary px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50"
            >
              Create Wallet
            </button>
          </form>

          <form onSubmit={submitFund} className="space-y-3">
            <h2 className="text-xs font-medium uppercase tracking-widest text-[var(--signal-muted)]">
              Fund Wallet{" "}
              <span className="text-amber-500">(stub only)</span>
            </h2>
            <WalletPicker
              value={fundWalletId}
              onChange={setFundWalletId}
              className="signal-input w-full px-3 py-2 text-sm"
            />
            <input
              value={fundAmount}
              onChange={(e) => setFundAmount(e.target.value)}
              placeholder="amount_sats"
              type="number"
              className="signal-input w-full px-3 py-2 text-sm"
            />
            <button
              disabled={busy}
              className="signal-btn-secondary px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50"
            >
              Fund Wallet
            </button>
          </form>
        </div>
      </details>

      {/* ── Wallet table ─────────────────────────────────── */}
      <div className="signal-panel overflow-hidden rounded-xl">
        <table className="w-full text-left text-sm">
          <thead className="signal-muted bg-transparent text-xs uppercase tracking-wide">
            <tr>
              <th className="px-4 py-3">ID</th>
              <th className="px-4 py-3">Owner</th>
              <th className="px-4 py-3">Balance</th>
              <th className="px-4 py-3">Spent Today</th>
              <th className="px-4 py-3">Set Active</th>
            </tr>
          </thead>
          <tbody>
            {wallets.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-5 text-center text-slate-500">
                  No wallets yet.
                </td>
              </tr>
            ) : (
              wallets.map((wallet) => (
                <tr key={wallet.wallet_id} className="border-t border-[var(--signal-border)]">
                  <td className="px-4 py-3 font-mono text-xs">{wallet.wallet_id}</td>
                  <td className="px-4 py-3">{wallet.owner_id}</td>
                  <td className="px-4 py-3 font-mono text-[var(--signal-accent)]">
                    {wallet.balance_sats.toLocaleString()}
                  </td>
                  <td className="px-4 py-3">{(wallet.spent_today_sats ?? 0).toLocaleString()}</td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveWalletId(wallet.wallet_id);
                        setSelectedWalletId(wallet.wallet_id);
                      }}
                      className={
                        wallet.wallet_id === activeWalletId
                          ? "signal-btn-primary px-3 py-1 text-xs"
                          : "signal-btn-secondary px-3 py-1 text-xs"
                      }
                    >
                      {wallet.wallet_id === activeWalletId ? "Active" : "Select"}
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
