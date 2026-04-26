import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { ApiKeysPage } from "../ApiKeysPage";
import { createApiKey, listApiKeys, listWallets, revokeApiKey } from "../../api/client";

vi.mock("../../api/client", () => ({
  createApiKey: vi.fn(),
  listApiKeys: vi.fn(),
  revokeApiKey: vi.fn(),
  listWallets: vi.fn()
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
});
