export type Wallet = {
  wallet_id: string;
  owner_id: string;
  balance_sats: number;
  spent_today_sats?: number;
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

export type SetupResponse = {
  wallet_id: string;
  owner_id: string;
  balance_sats: number;
  api_key: string;
  tx_limit_sats: number;
  daily_limit_sats: number;
};

export type CreateInvoiceInput = {
  amount_sats: number;
  description?: string;
  expires_in_seconds?: number;
};

export type CreateInvoiceResponse = {
  invoice_id: string;
  bolt11: string;
  amount_sats: number;
  description: string;
  expires_at: string;
  status: string;
};

export type PayInvoiceInput = {
  invoice: string;
  amount_sats: number;
  merchant_agent_id: string;
};

export type PayInvoiceResponse = {
  payment_id: string;
  status: string;
  preimage: string;
  amount_sats: number;
  remaining_balance_sats: number;
};

export type UpdateApiKeyLimitsInput = {
  tx_limit_sats?: number;
  daily_limit_sats?: number;
};

export type HealthResponse = {
  status: string;
  lightning_backend: string;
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

export async function getHealth(): Promise<HealthResponse> {
  return request<HealthResponse>("/health");
}

export async function resetDemoData(): Promise<{ reset: boolean; cleared: Record<string, number> }> {
  // No X-Admin-Token: relies on the backend's loopback+stub bypass (Phase 2).
  // Real LN backends need the operator to call admin reset from Electron or
  // curl with `X-Admin-Token`; the dashboard never holds the secret.
  return request<{ reset: boolean; cleared: Record<string, number> }>("/v1/admin/reset", {
    method: "POST"
  });
}

export async function createWallet(ownerId: string): Promise<Wallet> {
  return request<Wallet>("/v1/wallets", {
    method: "POST",
    body: JSON.stringify({ owner_id: ownerId })
  });
}

export async function listWallets(): Promise<Wallet[]> {
  return request<Wallet[]>("/v1/wallets");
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

export async function quickSetup(body: {
  owner_id: string;
  fund_sats?: number;
  tx_limit_sats?: number;
  daily_limit_sats?: number;
}): Promise<SetupResponse> {
  return request<SetupResponse>("/v1/setup", {
    method: "POST",
    body: JSON.stringify(body)
  });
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
  return request<{ revoked: boolean }>(`/v1/api-keys/${encodeURIComponent(apiKey)}`, {
    method: "DELETE",
    headers: { "X-API-Key": apiKey },
  });
}

export async function updateApiKeyLimits(apiKey: string, input: UpdateApiKeyLimitsInput): Promise<ApiKeyRecord> {
  return request<ApiKeyRecord>(`/v1/api-keys/${encodeURIComponent(apiKey)}`, {
    method: "PATCH",
    headers: { "X-API-Key": apiKey },
    body: JSON.stringify(input)
  });
}

export async function getLedger(walletId?: string): Promise<LedgerEntry[]> {
  const suffix = walletId ? `?wallet_id=${encodeURIComponent(walletId)}` : "";
  return request<LedgerEntry[]>(`/v1/ledger${suffix}`);
}

export async function getInvoice(invoiceId: string): Promise<CreateInvoiceResponse> {
  return request<CreateInvoiceResponse>(`/v1/invoices/${encodeURIComponent(invoiceId)}`);
}

export async function createInvoice(body: CreateInvoiceInput, apiKey: string): Promise<CreateInvoiceResponse> {
  return request<CreateInvoiceResponse>("/v1/invoices", {
    method: "POST",
    headers: { "X-API-Key": apiKey },
    body: JSON.stringify(body)
  });
}

export async function payInvoice(body: PayInvoiceInput, apiKey: string, idempotencyKey: string): Promise<PayInvoiceResponse> {
  return request<PayInvoiceResponse>("/v1/invoices/pay", {
    method: "POST",
    headers: {
      "X-API-Key": apiKey,
      "Idempotency-Key": idempotencyKey
    },
    body: JSON.stringify(body)
  });
}
