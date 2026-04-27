import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { DashboardPage } from "../DashboardPage";
import { getHealth, getLedger, listWallets } from "../../api/client";

vi.mock("../../api/client", () => ({
  listWallets: vi.fn(),
  getLedger: vi.fn(),
  getHealth: vi.fn(),
  quickSetup: vi.fn()
}));

beforeEach(() => {
  vi.mocked(getHealth).mockResolvedValue({ status: "ok", lightning_backend: "stub" });
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("DashboardPage", () => {
  test("loads stats and manual refresh updates values", async () => {
    vi.mocked(listWallets)
      .mockResolvedValueOnce([
        { wallet_id: "wal_1", owner_id: "owner_1", balance_sats: 10, spent_today_sats: 0 },
        { wallet_id: "wal_2", owner_id: "owner_2", balance_sats: 20, spent_today_sats: 0 }
      ])
      .mockResolvedValueOnce([
        { wallet_id: "wal_1", owner_id: "owner_1", balance_sats: 100, spent_today_sats: 0 },
        { wallet_id: "wal_2", owner_id: "owner_2", balance_sats: 200, spent_today_sats: 0 },
        { wallet_id: "wal_3", owner_id: "owner_3", balance_sats: 300, spent_today_sats: 0 }
      ]);
    vi.mocked(getLedger)
      .mockResolvedValueOnce([
        { entry_id: "e1", wallet_id: "wal_1", amount_sats: 1, merchant_agent_id: "m", status: "paid", created_at: "" },
        { entry_id: "e2", wallet_id: "wal_2", amount_sats: 1, merchant_agent_id: "m", status: "paid", created_at: "" },
        { entry_id: "e3", wallet_id: "wal_2", amount_sats: 1, merchant_agent_id: "m", status: "paid", created_at: "" }
      ])
      .mockResolvedValueOnce([
        { entry_id: "e1", wallet_id: "wal_1", amount_sats: 1, merchant_agent_id: "m", status: "paid", created_at: "" },
        { entry_id: "e2", wallet_id: "wal_2", amount_sats: 1, merchant_agent_id: "m", status: "paid", created_at: "" },
        { entry_id: "e3", wallet_id: "wal_2", amount_sats: 1, merchant_agent_id: "m", status: "paid", created_at: "" },
        { entry_id: "e4", wallet_id: "wal_3", amount_sats: 1, merchant_agent_id: "m", status: "paid", created_at: "" },
        { entry_id: "e5", wallet_id: "wal_3", amount_sats: 1, merchant_agent_id: "m", status: "paid", created_at: "" },
        { entry_id: "e6", wallet_id: "wal_3", amount_sats: 1, merchant_agent_id: "m", status: "paid", created_at: "" },
        { entry_id: "e7", wallet_id: "wal_3", amount_sats: 1, merchant_agent_id: "m", status: "paid", created_at: "" }
      ]);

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

    expect(listWallets).toHaveBeenCalledTimes(2);
    expect(getLedger).toHaveBeenCalledTimes(2);
  });

  test("renders runtime lightning mode label from /health", async () => {
    vi.mocked(getHealth).mockResolvedValueOnce({ status: "ok", lightning_backend: "lnbits" });
    vi.mocked(listWallets).mockResolvedValue([]);
    vi.mocked(getLedger).mockResolvedValue([]);

    render(<DashboardPage />);

    await waitFor(() => {
      expect(screen.getByText("lnbits (real payments)")).toBeInTheDocument();
    });
  });

  test("keeps last data when refresh fails and shows inline notice", async () => {
    vi.mocked(listWallets)
      .mockResolvedValueOnce([
        { wallet_id: "wal_1", owner_id: "owner_1", balance_sats: 50, spent_today_sats: 0 }
      ])
      .mockRejectedValueOnce(new Error("Failed to fetch"));
    vi.mocked(getLedger)
      .mockResolvedValueOnce([])
      .mockRejectedValueOnce(new Error("Failed to fetch"));

    render(<DashboardPage />);

    await waitFor(() => expect(screen.getByText("50", { selector: ".text-3xl" })).toBeInTheDocument());

    screen.getByRole("button", { name: /refresh/i }).click();

    await waitFor(() => {
      expect(screen.getByText(/Last refresh failed/i)).toBeInTheDocument();
    });

    expect(screen.getByText("50", { selector: ".text-3xl" })).toBeInTheDocument();
    expect(screen.queryByText(/^Failed to fetch$/)).not.toBeInTheDocument();
  });
});
