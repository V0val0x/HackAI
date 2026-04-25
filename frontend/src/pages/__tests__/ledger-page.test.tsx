import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { LedgerPage } from "../LedgerPage";
import { getLedger } from "../../api/client";

vi.mock("../../api/client", () => ({
  getLedger: vi.fn()
}));

describe("LedgerPage", () => {
  test("applies wallet_id query param filter", async () => {
    vi.mocked(getLedger).mockResolvedValue([]);

    render(
      <MemoryRouter initialEntries={["/ledger?wallet_id=wal_1"]}>
        <Routes>
          <Route path="/ledger" element={<LedgerPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => expect(getLedger).toHaveBeenCalledWith("wal_1"));
  });

  test("shows wallet_id filter value from query param", async () => {
    vi.mocked(getLedger).mockResolvedValue([]);
    render(
      <MemoryRouter initialEntries={["/ledger?wallet_id=wal_filter"]}>
        <Routes>
          <Route path="/ledger" element={<LedgerPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => expect(getLedger).toHaveBeenCalledWith("wal_filter"));
    expect(screen.getByPlaceholderText("wallet_id filter")).toHaveValue("wal_filter");
  });
});
