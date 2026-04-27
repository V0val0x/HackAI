# Tech Pitch — 60 seconds

## Видео-сценарий: Stack, Architecture, Implementation

---

### [0:00 – 0:08] Problem framing

**Экран:** простая схема: Agent → ? → Lightning Network  
**Текст за кадром:**

> "Every time an AI agent needs to move money over Lightning,
> someone has to manually set up a wallet, manage keys, write retry logic, handle limits.
> We built the missing layer."

---

### [0:08 – 0:20] Architecture overview

**Экран:** нарисованная схема (можно Excalidraw или просто текст в терминале):

```
Agent Code
    │
    ▼  POST /v1/setup · POST /v1/invoices/pay
FastAPI Backend  ←──── Idempotency-Key ────────
    │
    ├── SQLAlchemy ORM → PostgreSQL (prod)
    │                 → SQLite (test/dev)
    │
    └── Lightning Adapter Layer
            ├── StubAdapter   (dev)
            ├── LNBitsAdapter
            ├── AlbyAdapter
            └── LexeAdapter   ← active now
```

**Текст за кадром:**

> "FastAPI backend. SQLAlchemy ORM — SQLite for tests, Postgres in Docker.
> A pluggable Lightning adapter layer: stub for dev, LNBits, Alby, or Lexe for prod.
> Switch backends with one environment variable. No code changes."

---

### [0:20 – 0:35] Key engineering decisions

**Экран:** Swagger UI, открытый на `POST /v1/invoices/pay` — показываем `Idempotency-Key` header  
**Текст за кадром:**

> "Three non-obvious decisions we made:

> One: Idempotency keys on every payment. Network retry? Same key — no double spend.

> Two: Per-API-key spend limits — tx_limit_sats and daily_limit_sats.
> An agent can only spend what you allow. Enforced in the backend, not in the agent code.

> Three: Atomic setup endpoint — POST /v1/setup creates a wallet AND an API key in one transaction.
> One call, one agent, ready to transact."

---

### [0:35 – 0:48] Test coverage + Docker

**Экран:** терминал: `make test` → 27 backend + 13 frontend, все зелёные  
**Экран:** `make up` → db healthy → backend healthy → frontend up  
**Текст за кадром:**

> "27 backend tests with pytest — SQLite in-memory, StaticPool, no Docker needed.
> 13 frontend tests with Vitest — mocked API layer, component-level assertions.
> Full stack ships with a single `make up`.
> PostgreSQL, FastAPI, React — all containerised, all healthchecked."

---

### [0:48 – 0:60] Live Lightning + closing

**Экран:** `.env` файл (без seed), `LIGHTNING_BACKEND=lexe`  
**Экран:** `curl health → lightning_backend: lexe`  
**Текст за кадром:**

> "Lexe adapter: self-custodial Lightning, no external node required.
> Lazy provision — wallet registers on first payment, server starts instantly.
> Mainnet invoice submitted. When sats arrive — one `make up` and the demo goes live.

> Stack: Python 3.12, FastAPI, SQLAlchemy 2, Alembic, React 18, TypeScript, Vite, Tailwind, Docker Compose.
> Built in 24 hours. Tested. Shipped."

---

## Ключевые фреймы для захвата экрана

| Момент | Что показывать |
|---|---|
| 0:08 | Схема архитектуры (ASCII или Excalidraw) |
| 0:20 | Swagger → `POST /v1/invoices/pay` с полями |
| 0:27 | Swagger → показать `Idempotency-Key` header |
| 0:33 | Swagger → `PATCH /v1/api-keys/{key}` — лимиты |
| 0:35 | Терминал: `make test` → 27 passed + 13 passed |
| 0:42 | Терминал: `make up` → all healthy |
| 0:48 | `.env.example` с переменными Lightning backend |
| 0:54 | `curl /health` → `{"lightning_backend": "lexe"}` |

---

## Архитектурная схема (ASCII, для слайда)

```
┌─────────────────────────────────────────────────────────┐
│                    AI Agent Code                        │
│         (Python SDK / Node SDK / raw HTTP)              │
└───────────────────┬─────────────────────────────────────┘
                    │  REST API  +  X-API-Key
                    │  Idempotency-Key header
                    ▼
┌─────────────────────────────────────────────────────────┐
│              FastAPI Backend  :8000                     │
│                                                         │
│  POST /v1/setup          → atomic wallet + key          │
│  POST /v1/invoices       → create Lightning invoice     │
│  POST /v1/invoices/pay   → pay with limits + idempotent │
│  GET  /v1/ledger         → audit trail                  │
│  PATCH /v1/api-keys/{k}  → adjust limits live          │
│                                                         │
│  ┌──────────────┐    ┌──────────────────────────────┐   │
│  │  SQLAlchemy  │    │   Lightning Adapter Layer    │   │
│  │  ORM + Alembic│   │  stub | lnbits | alby | lexe │   │
│  └──────┬───────┘    └──────────────────────────────┘   │
│         │                                               │
└─────────┼───────────────────────────────────────────────┘
          ▼
┌─────────────────┐
│   PostgreSQL    │  (SQLite in tests)
│   (Docker)      │
└─────────────────┘
```
