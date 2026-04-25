"use strict";

/**
 * M2M Payments Platform – Node.js SDK
 *
 * Uses the built-in `fetch` API available since Node 18.
 * No external dependencies required.
 *
 * @example
 * const { M2MClient } = require("@m2m/sdk");
 * const client = new M2MClient({ apiKey: "sk_m2m_...", baseUrl: "http://localhost:8000" });
 *
 * const result = await client.payInvoice({
 *   invoice: "lnbc50n...",
 *   amountSats: 50,
 *   merchantAgentId: "agent-analytics",
 *   idempotencyKey: "order-42",
 * });
 * console.log(result.preimage);
 */

class M2MError extends Error {
  /**
   * @param {number} statusCode
   * @param {string} detail
   */
  constructor(statusCode, detail) {
    super(`[${statusCode}] ${detail}`);
    this.name = "M2MError";
    this.statusCode = statusCode;
    this.detail = detail;
  }
}

class M2MClient {
  /**
   * @param {object} options
   * @param {string} options.apiKey   – X-API-Key issued by the platform
   * @param {string} [options.baseUrl] – defaults to http://localhost:8000
   * @param {number} [options.timeoutMs] – request timeout in ms (default 30 000)
   */
  constructor({ apiKey, baseUrl = "http://localhost:8000", timeoutMs = 30_000 } = {}) {
    if (!apiKey) throw new Error("apiKey is required");
    this._apiKey = apiKey;
    this._baseUrl = baseUrl.replace(/\/$/, "");
    this._timeoutMs = timeoutMs;
  }

  // ------------------------------------------------------------------ //
  // Wallet helpers                                                       //
  // ------------------------------------------------------------------ //

  /**
   * Return wallet info: balance_sats, spent_today_sats, owner_id.
   * @param {string} walletId
   * @returns {Promise<object>}
   */
  async getBalance(walletId) {
    return this._request("GET", `/v1/wallets/${walletId}`);
  }

  // ------------------------------------------------------------------ //
  // Payment                                                              //
  // ------------------------------------------------------------------ //

  /**
   * Pay a Lightning invoice through the platform.
   *
   * @param {object} params
   * @param {string} params.invoice           – BOLT-11 invoice string
   * @param {number} params.amountSats        – amount in satoshis
   * @param {string} params.merchantAgentId   – payee agent identifier
   * @param {string} params.idempotencyKey    – unique key for safe retries
   * @returns {Promise<{paymentId: string, status: string, preimage: string, amountSats: number, remainingBalanceSats: number}>}
   */
  async payInvoice({ invoice, amountSats, merchantAgentId, idempotencyKey }) {
    const data = await this._request(
      "POST",
      "/v1/invoices/pay",
      { invoice, amount_sats: amountSats, merchant_agent_id: merchantAgentId },
      { "Idempotency-Key": idempotencyKey },
    );
    return {
      paymentId: data.payment_id,
      status: data.status,
      preimage: data.preimage,
      amountSats: data.amount_sats,
      remainingBalanceSats: data.remaining_balance_sats,
    };
  }

  // ------------------------------------------------------------------ //
  // Ledger                                                               //
  // ------------------------------------------------------------------ //

  /**
   * Return the full platform ledger (all settled payments).
   * @returns {Promise<Array>}
   */
  async getLedger() {
    return this._request("GET", "/v1/ledger");
  }

  // ------------------------------------------------------------------ //
  // Internal helpers                                                     //
  // ------------------------------------------------------------------ //

  /**
   * @private
   */
  async _request(method, path, body = null, extraHeaders = {}) {
    const url = `${this._baseUrl}${path}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this._timeoutMs);

    const headers = {
      "Content-Type": "application/json",
      "X-API-Key": this._apiKey,
      ...extraHeaders,
    };

    const init = { method, headers, signal: controller.signal };
    if (body !== null) {
      init.body = JSON.stringify(body);
    }

    let response;
    try {
      response = await fetch(url, init);
    } finally {
      clearTimeout(timer);
    }

    const text = await response.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      json = { detail: text };
    }

    if (!response.ok) {
      throw new M2MError(response.status, json.detail ?? text);
    }
    return json;
  }
}

module.exports = { M2MClient, M2MError };
