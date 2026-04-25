import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test } from "vitest";
import { Layout } from "../Layout";

describe("Layout", () => {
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
});
