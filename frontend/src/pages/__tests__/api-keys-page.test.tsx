import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { ApiKeysPage } from "../ApiKeysPage";
import { createApiKey, listApiKeys, listWallets, revokeApiKey, updateApiKeyLimits } from "../../api/client";

vi.mock("../../api/client", () => ({
  createApiKey: vi.fn(),
  listApiKeys: vi.fn(),
  revokeApiKey: vi.fn(),
  listWallets: vi.fn(),
  updateApiKeyLimits: vi.fn(),
  getHealth: vi.fn().mockResolvedValue({ status: "ok", lightning_backend: "stub" })
}));

describe("ApiKeysPage", () => {
  test("hides forms until action button is pressed", () => {
    render(<ApiKeysPage />);
    expect(screen.queryByPlaceholderText("wallet_id")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /create api key/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /load keys/i })).toBeInTheDocument();
  });

  test("shows backend error when list endpoint fails", async () => {
    vi.mocked(listWallets).mockResolvedValue([{ wallet_id: "wal_1", owner_id: "agent_1", balance_sats: 100 }]);
    vi.mocked(createApiKey).mockResolvedValue({
      api_key: "sk_m2m_x",
      wallet_id: "wal_1",
      tx_limit_sats: 200,
      daily_limit_sats: 1000,
      active: true
    });
    vi.mocked(listApiKeys).mockRejectedValue(new Error("not implemented"));
    vi.mocked(revokeApiKey).mockRejectedValue(new Error("not implemented"));

    render(<ApiKeysPage />);

    fireEvent.click(screen.getByRole("button", { name: /create api key/i }));
    await waitFor(() => expect(screen.getByRole("option", { name: /wal_1/i })).toBeInTheDocument());
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "wal_1" } });
    fireEvent.change(screen.getByPlaceholderText("tx_limit_sats"), { target: { value: "200" } });
    fireEvent.change(screen.getByPlaceholderText("daily_limit_sats"), { target: { value: "1000" } });

    fireEvent.click(screen.getByRole("button", { name: /^create$/i }));

    await waitFor(() => expect(screen.getByText("not implemented")).toBeInTheDocument());
  });

  test("edits limits for an active key", async () => {
    vi.mocked(listWallets).mockResolvedValue([{ wallet_id: "wal_1", owner_id: "agent_1", balance_sats: 100 }]);
    vi.mocked(listApiKeys).mockResolvedValue([
      {
        api_key: "sk_m2m_edit",
        wallet_id: "wal_1",
        tx_limit_sats: 100,
        daily_limit_sats: 1000,
        active: true
      }
    ]);
    vi.mocked(updateApiKeyLimits).mockResolvedValue({
      api_key: "sk_m2m_edit",
      wallet_id: "wal_1",
      tx_limit_sats: 250,
      daily_limit_sats: 2200,
      active: true
    });

    render(<ApiKeysPage />);
    fireEvent.click(screen.getByRole("button", { name: /load keys/i }));
    await waitFor(() => expect(screen.getByRole("option", { name: /wal_1/i })).toBeInTheDocument());
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "wal_1" } });
    fireEvent.click(screen.getByRole("button", { name: /^load$/i }));

    await waitFor(() => expect(screen.getByText("sk_m2m_edit")).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: /edit limits/i }));
    fireEvent.change(screen.getByLabelText("tx_limit_sk_m2m_edit"), { target: { value: "250" } });
    fireEvent.change(screen.getByLabelText("daily_limit_sk_m2m_edit"), { target: { value: "2200" } });
    fireEvent.click(screen.getByRole("button", { name: /^save$/i }));

    await waitFor(() =>
      expect(updateApiKeyLimits).toHaveBeenCalledWith("sk_m2m_edit", {
        tx_limit_sats: 250,
        daily_limit_sats: 2200
      })
    );
    await waitFor(() => expect(screen.getByText("250")).toBeInTheDocument());
    expect(screen.getByText("2200")).toBeInTheDocument();
  });
});
