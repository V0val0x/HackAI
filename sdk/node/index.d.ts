export declare class M2MError extends Error {
  statusCode: number;
  detail: string;
  constructor(statusCode: number, detail: string);
}

export interface WalletInfo {
  wallet_id: string;
  owner_id: string;
  balance_sats: number;
  spent_today_sats: number;
}

export interface PaymentResult {
  paymentId: string;
  status: string;
  preimage: string;
  amountSats: number;
  remainingBalanceSats: number;
}

export interface PayInvoiceParams {
  invoice: string;
  amountSats: number;
  merchantAgentId: string;
  idempotencyKey: string;
}

export interface M2MClientOptions {
  apiKey: string;
  baseUrl?: string;
  timeoutMs?: number;
}

export declare class M2MClient {
  constructor(options: M2MClientOptions);
  getBalance(walletId: string): Promise<WalletInfo>;
  payInvoice(params: PayInvoiceParams): Promise<PaymentResult>;
  getLedger(): Promise<object[]>;
}
