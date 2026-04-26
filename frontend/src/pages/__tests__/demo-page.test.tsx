import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { DemoPage } from "../DemoPage";
import { createInvoice, getInvoice, getWallet, payInvoice, quickSetup } from "../../api/client";

vi.mock("../../api/client", () => ({
  quickSetup: vi.fn(),
  createInvoice: vi.fn(),
  payInvoice: vi.fn(),
  getInvoice: vi.fn(),
  getWallet: vi.fn()
}));

describe("DemoPage", () => {
  test("runs flow and verifies final balances for both agents", async () => {
    vi.mocked(quickSetup)
      .mockResolvedValueOnce({
        wallet_id: "wal_a",
        owner_id: "agent-a",
        balance_sats: 1000,
        api_key: "sk_a",
        tx_limit_sats: 500,
        daily_limit_sats: 2000
      })
      .mockResolvedValueOnce({
        wallet_id: "wal_b",
        owner_id: "agent-b",
        balance_sats: 0,
        api_key: "sk_b",
        tx_limit_sats: 500,
        daily_limit_sats: 2000
      });
    vi.mocked(createInvoice).mockResolvedValue({
      invoice_id: "inv_1",
      bolt11: "lnbc_demo",
      amount_sats: 50,
      description: "Demo payment",
      expires_at: "2030-01-01T00:00:00Z",
      status: "pending"
    });
    vi.mocked(payInvoice).mockResolvedValue({
      payment_id: "pay_1",
      status: "settled",
      preimage: "abc",
      amount_sats: 50,
      remaining_balance_sats: 950
    });
    vi.mocked(getInvoice).mockResolvedValue({
      invoice_id: "inv_1",
      bolt11: "lnbc_demo",
      amount_sats: 50,
      description: "Demo payment",
      expires_at: "2030-01-01T00:00:00Z",
      status: "paid"
    });
    vi.mocked(getWallet)
      .mockResolvedValueOnce({ wallet_id: "wal_a", owner_id: "agent-a", balance_sats: 950 })
      .mockResolvedValueOnce({ wallet_id: "wal_b", owner_id: "agent-b", balance_sats: 50 });

    render(<DemoPage />);
    fireEvent.click(screen.getByRole("button", { name: /run demo/i }));

    await waitFor(() => expect(getWallet).toHaveBeenCalledTimes(2), { timeout: 5000 });
    await waitFor(() => expect(screen.getByText("A=950 sats, B=50 sats")).toBeInTheDocument(), { timeout: 5000 });
  });
});
