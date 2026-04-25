import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { WalletsPage } from "../WalletsPage";
import { createWallet, getDashboardSnapshot, getWallet } from "../../api/client";

vi.mock("../../api/client", () => ({
  createWallet: vi.fn(),
  fundWallet: vi.fn(),
  getDashboardSnapshot: vi.fn(),
  getWallet: vi.fn()
}));

describe("WalletsPage", () => {
  test("keeps create button disabled when owner_id is empty", async () => {
    vi.mocked(getDashboardSnapshot).mockResolvedValue({ wallets: [], totalPayments: 0 });
    vi.mocked(getWallet).mockResolvedValue({
      wallet_id: "wal_x",
      owner_id: "agent_x",
      balance_sats: 10,
      spent_today_sats: 0
    });

    render(<WalletsPage />);
    await waitFor(() => expect(screen.getByText(/no wallets yet/i)).toBeInTheDocument());
    expect(screen.getByRole("button", { name: /create wallet/i })).toBeDisabled();
  });

  test("submits create wallet form and refreshes wallet table", async () => {
    vi.mocked(getDashboardSnapshot)
      .mockResolvedValueOnce({ wallets: [], totalPayments: 0 })
      .mockResolvedValueOnce({
        wallets: [{ wallet_id: "wal_new", owner_id: "agent_new", balance_sats: 400, spent_today_sats: 0 }],
        totalPayments: 0
      });
    vi.mocked(createWallet).mockResolvedValue({
      wallet_id: "wal_new",
      owner_id: "agent_new",
      balance_sats: 0,
      spent_today_sats: 0
    });
    vi.mocked(getWallet).mockResolvedValue({
      wallet_id: "wal_new",
      owner_id: "agent_new",
      balance_sats: 400,
      spent_today_sats: 0
    });

    render(<WalletsPage />);

    fireEvent.change(screen.getByPlaceholderText("owner_id"), { target: { value: "agent_new" } });
    fireEvent.click(screen.getByRole("button", { name: /create wallet/i }));

    await waitFor(() => expect(createWallet).toHaveBeenCalledWith("agent_new"));
    await waitFor(() => expect(screen.getByText("wal_new")).toBeInTheDocument());
  });
});
