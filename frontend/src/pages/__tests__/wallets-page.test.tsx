import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { WalletsPage } from "../WalletsPage";
import { createWallet, listWallets } from "../../api/client";

vi.mock("../../api/client", () => ({
  createWallet: vi.fn(),
  fundWallet: vi.fn(),
  listWallets: vi.fn(),
  listApiKeys: vi.fn().mockResolvedValue([]),
  createInvoice: vi.fn(),
  payInvoice: vi.fn()
}));

describe("WalletsPage", () => {
  test("keeps create button disabled when owner_id is empty", async () => {
    vi.mocked(listWallets).mockResolvedValue([]);

    render(<WalletsPage />);
    await waitFor(() => expect(screen.getByText(/no wallets yet/i)).toBeInTheDocument());
    expect(screen.getByRole("button", { name: /create wallet/i })).toBeDisabled();
  });

  test("submits create wallet form and refreshes wallet table", async () => {
    vi.mocked(listWallets).mockResolvedValue([]);
    vi.mocked(createWallet).mockResolvedValue({
      wallet_id: "wal_new",
      owner_id: "agent_new",
      balance_sats: 0,
      spent_today_sats: 0
    });

    render(<WalletsPage />);

    fireEvent.change(screen.getByPlaceholderText("owner_id"), { target: { value: "agent_new" } });
    fireEvent.click(screen.getByRole("button", { name: /create wallet/i }));

    await waitFor(() => expect(createWallet).toHaveBeenCalledWith("agent_new"));
    await waitFor(() => expect(listWallets).toHaveBeenCalled());
  });
});
