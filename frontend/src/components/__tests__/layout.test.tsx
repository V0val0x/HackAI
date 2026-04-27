import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { Layout } from "../Layout";

describe("Layout", () => {
  beforeEach(() => {
    try {
      window.localStorage?.removeItem?.("m2m-theme-mode");
    } catch {
      /* noop */
    }
    document.documentElement.removeAttribute("data-theme-mode");
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("renders signal-print shell and navigation labels", () => {
    render(
      <MemoryRouter>
        <Layout>
          <div>content</div>
        </Layout>
      </MemoryRouter>
    );

    expect(screen.getByText(/m2m payments/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^dashboard$/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /wallets/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /api keys/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /ledger/i })).toBeInTheDocument();
  });

  test("applies signal-print theme tokens via shell classes", () => {
    render(
      <MemoryRouter>
        <Layout>
          <div>content</div>
        </Layout>
      </MemoryRouter>
    );

    const shell = screen.getByTestId("signal-shell");
    const masthead = screen.getByTestId("signal-masthead");

    expect(shell).toHaveClass("signal-print-shell");
    expect(masthead).toHaveClass("signal-print-masthead");
  });

  test("clicking light/dark sets resolved theme on document root", () => {
    render(
      <MemoryRouter>
        <Layout>
          <div>content</div>
        </Layout>
      </MemoryRouter>
    );

    const lightBtn = screen.getByRole("button", { name: /^light$/i });
    const darkBtn = screen.getByRole("button", { name: /^dark$/i });

    act(() => {
      fireEvent.click(lightBtn);
    });
    expect(document.documentElement.dataset.themeMode).toBe("light");

    act(() => {
      fireEvent.click(darkBtn);
    });
    expect(document.documentElement.dataset.themeMode).toBe("dark");
  });

  test("system theme resolves via matchMedia", () => {
    const mql = {
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn()
    };
    const original = (window as unknown as { matchMedia?: unknown }).matchMedia;
    (window as unknown as { matchMedia: unknown }).matchMedia = () =>
      mql as unknown as MediaQueryList;

    render(
      <MemoryRouter>
        <Layout>
          <div>content</div>
        </Layout>
      </MemoryRouter>
    );

    expect(document.documentElement.dataset.themeMode).toBe("light");

    act(() => {
      fireEvent.click(screen.getByRole("button", { name: /^system$/i }));
    });
    expect(document.documentElement.dataset.themeMode).toBe("light");
    expect(mql.addEventListener).toHaveBeenCalledWith("change", expect.any(Function));

    (window as unknown as { matchMedia: unknown }).matchMedia = original as unknown;
  });

  test("Clear context button is visible and clickable", () => {
    render(
      <MemoryRouter>
        <Layout>
          <div>content</div>
        </Layout>
      </MemoryRouter>
    );

    const btn = screen.getByRole("button", { name: /clear context/i });
    expect(btn).toBeInTheDocument();
    fireEvent.click(btn);
  });
});
