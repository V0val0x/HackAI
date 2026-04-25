import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { DashboardPage } from "../DashboardPage";
import { getDashboardSnapshot } from "../../api/client";

vi.mock("../../api/client", () => ({
  getDashboardSnapshot: vi.fn()
}));

describe("DashboardPage", () => {
  test("loads stats and manual refresh updates values", async () => {
    vi.mocked(getDashboardSnapshot)
      .mockResolvedValueOnce({
        wallets: [
          { wallet_id: "wal_1", owner_id: "owner_1", balance_sats: 10, spent_today_sats: 0 },
          { wallet_id: "wal_2", owner_id: "owner_2", balance_sats: 20, spent_today_sats: 0 }
        ],
        totalPayments: 3
      })
      .mockResolvedValueOnce({
        wallets: [
          { wallet_id: "wal_1", owner_id: "owner_1", balance_sats: 100, spent_today_sats: 0 },
          { wallet_id: "wal_2", owner_id: "owner_2", balance_sats: 200, spent_today_sats: 0 },
          { wallet_id: "wal_3", owner_id: "owner_3", balance_sats: 300, spent_today_sats: 0 }
        ],
        totalPayments: 7
      });

    render(<DashboardPage />);

    await waitFor(() => expect(screen.getByText("2", { selector: ".text-3xl" })).toBeInTheDocument());
    expect(screen.getByText("30", { selector: ".text-3xl" })).toBeInTheDocument();
    expect(screen.getByText("3", { selector: ".text-3xl" })).toBeInTheDocument();

    screen.getByRole("button", { name: /refresh/i }).click();

    await waitFor(() => {
      expect(screen.getByText("3", { selector: ".text-3xl" })).toBeInTheDocument();
      expect(screen.getByText("600", { selector: ".text-3xl" })).toBeInTheDocument();
      expect(screen.getByText("7", { selector: ".text-3xl" })).toBeInTheDocument();
    });

    expect(getDashboardSnapshot).toHaveBeenCalledTimes(2);
  });
});
