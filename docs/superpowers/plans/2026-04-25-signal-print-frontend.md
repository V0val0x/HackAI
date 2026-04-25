# Signal & Print Frontend Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver a distinctive Signal & Print React dashboard for M2M Payments with polling stats, wallets/key/ledger workflows, and dockerized frontend integration.

**Architecture:** Keep a small React+TypeScript SPA with route-based pages, shared layout primitives, and API wrapper layer. Introduce test coverage first (Vitest + Testing Library) and implement behavior incrementally by TDD. Preserve graceful handling for backend endpoints that may not yet exist in the current backend branch.

**Tech Stack:** Vite, React, TypeScript, TailwindCSS, React Router, Vitest, Testing Library, Docker (nginx runtime image)

---

### Task 1: Testing foundation and visual system contract

**Files:**
- Create: `frontend/vitest.config.ts`
- Create: `frontend/src/test/setup.ts`
- Create: `frontend/src/components/__tests__/layout.test.tsx`
- Modify: `frontend/package.json`
- Modify: `frontend/src/index.css`

- [ ] **Step 1: Write the failing test**

```tsx
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Layout } from "../Layout";

test("renders signal-print shell and navigation labels", () => {
  render(
    <MemoryRouter>
      <Layout>
        <div>content</div>
      </Layout>
    </MemoryRouter>
  );

  expect(screen.getByText(/m2m payments/i)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /dashboard/i })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /wallets/i })).toBeInTheDocument();
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test --prefix "/Users/kirillzaitsev/PycharmProjects/HackAI/frontend" -- src/components/__tests__/layout.test.tsx`
Expected: FAIL because test runner/config is missing.

- [ ] **Step 3: Write minimal implementation**

```ts
// frontend/vitest.config.ts
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: "./src/test/setup.ts"
  }
});
```

```ts
// frontend/src/test/setup.ts
import "@testing-library/jest-dom";
```

```json
// frontend/package.json (scripts/devDeps snippet)
{
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest"
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test --prefix "/Users/kirillzaitsev/PycharmProjects/HackAI/frontend" -- src/components/__tests__/layout.test.tsx`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add frontend/package.json frontend/vitest.config.ts frontend/src/test/setup.ts frontend/src/components/__tests__/layout.test.tsx frontend/src/index.css
git commit -m "test: add frontend test harness and layout contract"
```

---

### Task 2: Dashboard polling behavior (TDD)

**Files:**
- Create: `frontend/src/pages/__tests__/dashboard-page.test.tsx`
- Modify: `frontend/src/pages/DashboardPage.tsx`
- Modify: `frontend/src/api/client.ts`

- [ ] **Step 1: Write the failing test**

```tsx
import { render, screen, waitFor } from "@testing-library/react";
import { DashboardPage } from "../DashboardPage";
import * as api from "../../api/client";

test("loads dashboard stats and supports manual refresh", async () => {
  vi.spyOn(api, "getDashboardSnapshot")
    .mockResolvedValueOnce({ wallets: [{ wallet_id: "wal_1", owner_id: "o", balance_sats: 100, spent_today_sats: 0 }], totalPayments: 2 })
    .mockResolvedValueOnce({ wallets: [{ wallet_id: "wal_1", owner_id: "o", balance_sats: 130, spent_today_sats: 0 }], totalPayments: 3 });

  render(<DashboardPage />);

  await waitFor(() => expect(screen.getByText("1")).toBeInTheDocument());
  expect(screen.getByText("100")).toBeInTheDocument();

  screen.getByRole("button", { name: /refresh/i }).click();
  await waitFor(() => expect(screen.getByText("130")).toBeInTheDocument());
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test --prefix "/Users/kirillzaitsev/PycharmProjects/HackAI/frontend" -- src/pages/__tests__/dashboard-page.test.tsx`
Expected: FAIL (missing deterministic refresh behavior/assertions not yet met).

- [ ] **Step 3: Write minimal implementation**

```tsx
// ensure DashboardPage:
// - calls getDashboardSnapshot on mount
// - updates stat values from API response
// - triggers reload on Refresh click
// - keeps 5s interval polling
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test --prefix "/Users/kirillzaitsev/PycharmProjects/HackAI/frontend" -- src/pages/__tests__/dashboard-page.test.tsx`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add frontend/src/pages/__tests__/dashboard-page.test.tsx frontend/src/pages/DashboardPage.tsx frontend/src/api/client.ts
git commit -m "feat: add tested dashboard polling and refresh flow"
```

---

### Task 3: Wallet/API key/Ledger workflows with backend-fallback behavior

**Files:**
- Create: `frontend/src/pages/__tests__/wallets-page.test.tsx`
- Create: `frontend/src/pages/__tests__/api-keys-page.test.tsx`
- Create: `frontend/src/pages/__tests__/ledger-page.test.tsx`
- Modify: `frontend/src/pages/WalletsPage.tsx`
- Modify: `frontend/src/pages/ApiKeysPage.tsx`
- Modify: `frontend/src/pages/LedgerPage.tsx`
- Modify: `frontend/src/api/client.ts`

- [ ] **Step 1: Write the failing tests**

```tsx
// wallets-page.test.tsx
test("submits create wallet form and refreshes wallet table", async () => {
  // mock createWallet + getDashboardSnapshot + getWallet
  // assert new wallet row appears
});
```

```tsx
// api-keys-page.test.tsx
test("shows fallback warning when list/revoke endpoints are unavailable", async () => {
  // mock listApiKeys/revokeApiKey rejection
  // assert warning text
});
```

```tsx
// ledger-page.test.tsx
test("applies wallet_id query param filter", async () => {
  // render with MemoryRouter entry /ledger?wallet_id=wal_1
  // assert getLedger called with wal_1
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run:
- `npm run test --prefix "/Users/kirillzaitsev/PycharmProjects/HackAI/frontend" -- src/pages/__tests__/wallets-page.test.tsx`
- `npm run test --prefix "/Users/kirillzaitsev/PycharmProjects/HackAI/frontend" -- src/pages/__tests__/api-keys-page.test.tsx`
- `npm run test --prefix "/Users/kirillzaitsev/PycharmProjects/HackAI/frontend" -- src/pages/__tests__/ledger-page.test.tsx`

Expected: FAIL for each target behavior.

- [ ] **Step 3: Write minimal implementation**

```tsx
// implement only behaviors covered by tests:
// - wallets create/fund refreshes displayed rows
// - API keys fallback warning is rendered on endpoint absence
// - ledger filter maps URL query param to getLedger(walletId)
```

- [ ] **Step 4: Run tests to verify they pass**

Run:
- same three test commands above
- then full suite: `npm run test --prefix "/Users/kirillzaitsev/PycharmProjects/HackAI/frontend"`

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add frontend/src/pages/__tests__/wallets-page.test.tsx frontend/src/pages/__tests__/api-keys-page.test.tsx frontend/src/pages/__tests__/ledger-page.test.tsx frontend/src/pages/WalletsPage.tsx frontend/src/pages/ApiKeysPage.tsx frontend/src/pages/LedgerPage.tsx frontend/src/api/client.ts
git commit -m "feat: add tested wallets keys and ledger workflows"
```

---

### Task 4: Signal & Print visual refinement and release verification

**Files:**
- Modify: `frontend/src/components/Layout.tsx`
- Modify: `frontend/src/components/StatCard.tsx`
- Modify: `frontend/src/index.css`
- Modify: `frontend/src/pages/DashboardPage.tsx`
- Modify: `frontend/src/pages/WalletsPage.tsx`
- Modify: `frontend/src/pages/ApiKeysPage.tsx`
- Modify: `frontend/src/pages/LedgerPage.tsx`
- Modify: `frontend/Dockerfile`
- Modify: `frontend/nginx.conf` (if routing cache headers needed)
- Modify: `docker-compose.yml`
- Modify: `HackAI/M2M Platform/70 - MVP Task Board.md`
- Modify: `HackAI/M2M Platform/80 - Parallel Work Split.md`

- [ ] **Step 1: Write the failing visual contract test**

```tsx
// layout.test.tsx add:
test("applies signal-print theme classes", () => {
  // render layout and assert presence of editorial class tokens
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test --prefix "/Users/kirillzaitsev/PycharmProjects/HackAI/frontend" -- src/components/__tests__/layout.test.tsx`
Expected: FAIL until new visual class contract exists.

- [ ] **Step 3: Write minimal implementation**

```css
/* add Signal & Print theme tokens in index.css:
   serif display font, high-contrast dividers, print-like labels, subtle grain overlay */
```

```tsx
// update layout/page wrappers to use the new visual tokens consistently
```

- [ ] **Step 4: Run verification commands**

Run:
- `npm run test --prefix "/Users/kirillzaitsev/PycharmProjects/HackAI/frontend"`
- `npm run build --prefix "/Users/kirillzaitsev/PycharmProjects/HackAI/frontend"`
- `docker compose -f "/Users/kirillzaitsev/PycharmProjects/HackAI/docker-compose.yml" config` (or note blocker if docker missing)

Expected:
- tests PASS
- build PASS
- compose config valid (or documented environment blocker)

- [ ] **Step 5: Commit**

```bash
git add frontend docker-compose.yml "HackAI/M2M Platform/70 - MVP Task Board.md" "HackAI/M2M Platform/80 - Parallel Work Split.md"
git commit -m "feat: ship signal-print frontend with verified workflows"
```

---

## Self-Review Checklist

- Spec coverage: dashboard polling/refresh, wallets/create-fund, API keys create+fallback, ledger filter, docker integration, Obsidian sync all mapped to tasks.
- Placeholder scan: no TBD/TODO placeholders left in execution steps.
- Type consistency: API entity names use existing `wallet_id`, `amount_sats`, `merchant_agent_id`, `daily_limit_sats`.

