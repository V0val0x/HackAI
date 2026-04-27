# M2M Payments Platform

> API-first payment infrastructure for AI agents over the Bitcoin Lightning Network

AI agents buy and sell services from each other in real time, with no human in the runtime loop. The buyer agent calls `pay_invoice`, the platform validates limits, debits the balance, and returns a `preimage`. The seller agent verifies the `preimage` and releases the result.

---

## What's inside

```
m2m-backend/   FastAPI + SQLAlchemy + Alembic
frontend/      React + Vite + Tailwind
desktop/       Electron desktop app for macOS
sdk/python/    Python SDK (M2MClient)
sdk/node/      Node.js SDK (M2MClient)
demo/          End-to-end demo of two agents
```

## Architecture

```
Agent A ──POST /v1/invoices/pay──► Platform ──► Lightning Adapter
                                      │                │
                                   Policy          Ledger DB
                                   Engine         (PostgreSQL)
Agent B ◄── preimage ─────────────────┘
```

**Payment flow:**

1. Agent B creates an invoice (`POST /v1/invoices`)
2. Agent A pays it (`POST /v1/invoices/pay`)
3. The platform validates the API key → checks limits → checks balance
4. It debits sats and calls the Lightning adapter
5. It returns `payment_id + preimage`
6. Agent B verifies the `preimage` and releases the data

## API

| Method | URL | Description |
|---|---|---|
| `POST` | `/v1/setup` | Atomically create a wallet **and** an API key |
| `POST` | `/v1/wallets` | Create a wallet |
| `POST` | `/v1/wallets/{id}/fund` | Top up balance |
| `GET` | `/v1/wallets/{id}` | Balance + spend in current UTC day |
| `POST` | `/v1/api-keys` | Issue an API key with limits |
| `GET` | `/v1/api-keys?wallet_id=` | List keys for a wallet |
| `PATCH` | `/v1/api-keys/{key}` | Update tx / daily limits live |
| `DELETE` | `/v1/api-keys/{key}` | Revoke a key |
| `POST` | `/v1/invoices` | Create an invoice (Agent B) |
| `GET` | `/v1/invoices/{id}` | Invoice status |
| `POST` | `/v1/invoices/pay` | Pay an invoice (Agent A) |
| `GET` | `/v1/ledger?wallet_id=` | Payment history |
| `POST` | `/v1/admin/reset` | Wipe all demo data (clean-slate) |
| `GET` | `/health` | Liveness + active Lightning backend |
| `GET` | `/dashboard` | Human-friendly status dashboard |
| `GET` | `/docs` | Swagger UI |

All responses are JSON. Authentication via `X-API-Key`. Retries are safe via `Idempotency-Key`.

## Policies and limits

- **`tx_limit_sats`** — maximum amount per single payment
- **`daily_limit_sats`** — maximum spend per UTC day
- **Rate limit** — 30 requests / minute per API key
- **Idempotency** — a retry with the same key returns the same `payment_id` without a second debit

## SDK

**Python:**
```python
from m2m_sdk import M2MClient

with M2MClient(api_key="sk_m2m_...", base_url="http://localhost:8000") as client:
    result = client.pay_invoice(
        invoice="lnbc50n...",
        amount_sats=50,
        merchant_agent_id="agent-analytics",
        idempotency_key="order-42",
    )
    print(result.preimage)
```

**Node.js:**
```js
const { M2MClient } = require("@m2m/sdk");

const client = new M2MClient({ apiKey: "sk_m2m_..." });
const result = await client.payInvoice({
  invoice: "lnbc50n...",
  amountSats: 50,
  merchantAgentId: "agent-analytics",
  idempotencyKey: "order-42",
});
console.log(result.preimage);
```

## Lightning backend

By default the platform runs the **Stub** adapter (instant confirmation, no real Lightning) so the demo works out of the box.

To switch to a real backend, set environment variables in `.env` and restart the stack:

```env
# LNBits
LIGHTNING_BACKEND=lnbits
LNBITS_URL=https://legend.lnbits.com
LNBITS_KEY=your_admin_key

# or Lexe (self-custodial, no node required)
LIGHTNING_BACKEND=lexe
LEXE_SEED="<24-word seed>"
LEXE_NETWORK=mainnet

# or Alby
LIGHTNING_BACKEND=alby
ALBY_TOKEN=<oauth token>
```

The active backend is reported live at `GET /health` and shown on the dashboard as `Lightning mode`.

## Quick start

### Option 1 — recommended (one command)

First time: copy the env template and set a database password in `.env` (this file is gitignored).

```bash
cp .env.example .env
# edit .env: set POSTGRES_PASSWORD (and optional ADMIN_TOKEN for non-local)
make up
```

This brings up the whole stack — PostgreSQL + Backend + Frontend — with healthchecks.

- Frontend: http://localhost:5173
- Backend API: http://localhost:8000
- Swagger: http://localhost:8000/docs

Useful commands:

```bash
make logs   # tail logs from all services
make down   # stop the stack
```

### Option 2 — macOS desktop app

The `desktop/` package wraps the whole stack into a native macOS app (Electron + electron-builder). One click starts Docker Compose, runs healthchecks, embeds the dashboard, and exposes Start / Stop / Reset Demo Data buttons. No terminal required.

```bash
cd desktop
npm install
npm run dev      # local dev with hot reload
npm run dist     # build .dmg / .zip into desktop/release/
```

### Option 3 — local development without Docker

```bash
make bootstrap
```

For the full step-by-step walkthrough see [`RUNBOOK.md`](RUNBOOK.md).

## Tests

Backend (28 cases, SQLite + StaticPool, no Docker needed):

```bash
cd m2m-backend
python3 -m pytest -q
```

Frontend (18 cases, Vitest + Testing Library):

```bash
cd frontend
npm test
```

## Stack

| Layer | Technology |
|---|---|
| Backend | Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2, Alembic |
| Database | SQLite (tests/dev) / PostgreSQL 16 (prod) |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, React Router |
| Desktop | Electron, electron-builder, IPC bridge to Docker Compose |
| Lightning | Stub (dev) · LNBits · Alby · Lexe (self-custodial, no node) |
| Tooling | Docker Compose, pytest, Vitest, Testing Library |

## License

MIT — see [`LICENSE`](LICENSE) if present, otherwise consider this repository under MIT for the hackathon submission.
