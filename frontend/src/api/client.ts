export type Wallet = {
  wallet_id: string;
  owner_id: string;
  balance_sats: number;
  spent_today_sats: number;
};

export type LedgerEntry = {
  entry_id: string;
  wallet_id: string;
  amount_sats: number;
  merchant_agent_id: string;
  status: string;
  created_at: string;
};

export type ApiKeyRecord = {
  api_key: string;
  wallet_id: string;
  tx_limit_sats: number;
  daily_limit_sats: number;
  active: boolean;
};

type DashboardSnapshot = {
  wallets: Wallet[];
  totalPayments: number;
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {})
    }
  });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(body || `Request failed: ${response.status}`);
  }
  return (await response.json()) as T;
}

export async function createWallet(ownerId: string): Promise<Wallet> {
  return request<Wallet>("/v1/wallets", {
    method: "POST",
    body: JSON.stringify({ owner_id: ownerId })
  });
}

export async function fundWallet(walletId: string, amountSats: number): Promise<{ wallet_id: string; balance_sats: number }> {
  return request(`/v1/wallets/${walletId}/fund`, {
    method: "POST",
    body: JSON.stringify({ amount_sats: amountSats })
  });
}

export async function getWallet(walletId: string): Promise<Wallet> {
  return request<Wallet>(`/v1/wallets/${walletId}`);
}

export async function createApiKey(input: {
  wallet_id: string;
  tx_limit_sats: number;
  daily_limit_sats: number;
}): Promise<ApiKeyRecord> {
  const created = await request<Omit<ApiKeyRecord, "active">>("/v1/api-keys", {
    method: "POST",
    body: JSON.stringify(input)
  });
  return { ...created, active: true };
}

export async function listApiKeys(walletId: string): Promise<ApiKeyRecord[]> {
  return request<ApiKeyRecord[]>(`/v1/api-keys?wallet_id=${encodeURIComponent(walletId)}`);
}

export async function revokeApiKey(apiKey: string): Promise<{ revoked: boolean }> {
  return request<{ revoked: boolean }>(`/v1/api-keys/${encodeURIComponent(apiKey)}`, { method: "DELETE" });
}

export async function getLedger(walletId?: string): Promise<LedgerEntry[]> {
  const suffix = walletId ? `?wallet_id=${encodeURIComponent(walletId)}` : "";
  return request<LedgerEntry[]>(`/v1/ledger${suffix}`);
}

// Backend has no dedicated list-wallets endpoint yet, so we parse the server dashboard.
export async function getDashboardSnapshot(): Promise<DashboardSnapshot> {
  const response = await fetch("/dashboard");
  if (!response.ok) {
    throw new Error(`Unable to load dashboard: ${response.status}`);
  }
  const html = await response.text();
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, "text/html");

  const walletRows = Array.from(doc.querySelectorAll("section table tbody tr")).slice(0);
  const wallets: Wallet[] = [];

  for (const row of walletRows) {
    const cells = row.querySelectorAll("td");
    if (cells.length < 3) continue;
    const walletId = cells[0]?.textContent?.trim() ?? "";
    if (!walletId.startsWith("wal_")) continue;
    const ownerId = cells[1]?.textContent?.trim() ?? "";
    const balanceSats = Number((cells[2]?.textContent ?? "0").replace(/,/g, ""));
    wallets.push({
      wallet_id: walletId,
      owner_id: ownerId,
      balance_sats: Number.isFinite(balanceSats) ? balanceSats : 0,
      spent_today_sats: 0
    });
  }

  const paymentsNode = Array.from(doc.querySelectorAll(".stat-value"))[2];
  const totalPayments = Number((paymentsNode?.textContent ?? "0").replace(/,/g, ""));

  return {
    wallets,
    totalPayments: Number.isFinite(totalPayments) ? totalPayments : 0
  };
}
