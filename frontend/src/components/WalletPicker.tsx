import { useEffect, useState } from "react";
import { listWallets } from "../api/client";
import type { Wallet } from "../api/client";

interface Props {
  value: string;
  onChange: (walletId: string) => void;
  className?: string;
}

export function WalletPicker({ value, onChange, className }: Props) {
  const [wallets, setWallets] = useState<Wallet[]>([]);

  useEffect(() => {
    listWallets().then(setWallets).catch(() => setWallets([]));
  }, []);

  return (
    <select
      className={className ?? "signal-input rounded-xl px-3 py-2 text-sm"}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">- select wallet -</option>
      {wallets.map((w) => (
        <option key={w.wallet_id} value={w.wallet_id}>
          {w.owner_id} ({w.wallet_id}) - {w.balance_sats} sats
        </option>
      ))}
    </select>
  );
}
