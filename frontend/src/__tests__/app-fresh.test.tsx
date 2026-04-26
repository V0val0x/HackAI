import { render, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import App from "../App";
import { STORAGE_KEYS } from "../lib/context";

vi.mock("../api/client", () => ({
  getHealth: vi.fn().mockResolvedValue({
    status: "ok",
    db: "ok",
    backend: "stub",
    version: "test"
  }),
  listWallets: vi.fn().mockResolvedValue([]),
  getLedger: vi.fn().mockResolvedValue([]),
  quickSetup: vi.fn(),
  payInvoice: vi.fn(),
  getWallet: vi.fn(),
  createInvoice: vi.fn(),
  listApiKeys: vi.fn().mockResolvedValue([]),
  createApiKey: vi.fn(),
  rotateApiKey: vi.fn(),
  updateApiKeyLimits: vi.fn(),
  createWallet: vi.fn(),
  topUpWallet: vi.fn()
}));

function buildLocalStorageStub() {
  const data = new Map<string, string>();
  return {
    data,
    storage: {
      get length() {
        return data.size;
      },
      clear: () => data.clear(),
      getItem: (key: string) => (data.has(key) ? data.get(key)! : null),
      setItem: (key: string, value: string) => {
        data.set(key, String(value));
      },
      removeItem: (key: string) => {
        data.delete(key);
      },
      key: (index: number) => Array.from(data.keys())[index] ?? null
    }
  };
}

describe("?fresh query parameter", () => {
  const originalLocation = window.location;
  const originalHistory = window.history;
  const originalLocalStorageDescriptor = Object.getOwnPropertyDescriptor(window, "localStorage");

  let stub: ReturnType<typeof buildLocalStorageStub>;

  beforeEach(() => {
    stub = buildLocalStorageStub();
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      get: () => stub.storage
    });
  });

  afterEach(() => {
    Object.defineProperty(window, "location", {
      configurable: true,
      value: originalLocation
    });
    Object.defineProperty(window, "history", {
      configurable: true,
      value: originalHistory
    });
    if (originalLocalStorageDescriptor) {
      Object.defineProperty(window, "localStorage", originalLocalStorageDescriptor);
    }
  });

  test("clears active wallet/api-key when fresh=1", async () => {
    stub.data.set(STORAGE_KEYS.walletId, "wal_stale");
    stub.data.set(STORAGE_KEYS.apiKey, "sk_stale");

    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        ...originalLocation,
        href: "http://localhost/?fresh=1",
        hash: "",
        pathname: "/",
        search: "?fresh=1"
      }
    });
    const replaceState = vi.fn();
    Object.defineProperty(window, "history", {
      configurable: true,
      value: { ...originalHistory, replaceState }
    });

    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(stub.data.has(STORAGE_KEYS.walletId)).toBe(false);
      expect(stub.data.has(STORAGE_KEYS.apiKey)).toBe(false);
    });

    expect(replaceState).toHaveBeenCalled();
  });

  test("does not wipe storage without fresh param", async () => {
    stub.data.set(STORAGE_KEYS.walletId, "wal_stale");
    stub.data.set(STORAGE_KEYS.apiKey, "sk_stale");

    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...originalLocation, href: "http://localhost/", hash: "", pathname: "/", search: "" }
    });

    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>
    );

    await new Promise((r) => setTimeout(r, 30));

    expect(stub.data.get(STORAGE_KEYS.walletId)).toBe("wal_stale");
    expect(stub.data.get(STORAGE_KEYS.apiKey)).toBe("sk_stale");
  });
});
