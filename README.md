# M2M Payments Platform

> API-first платформа для машинных платежей между ИИ-агентами через Lightning Network

AI-агенты покупают и продают услуги друг у друга в реальном времени — без участия человека в runtime. Агент-покупатель вызывает `pay_invoice`, платформа проверяет лимиты, списывает баланс и возвращает `preimage`. Агент-продавец проверяет `preimage` и отдаёт результат.

---

## Что внутри

```
m2m-backend/   FastAPI + SQLAlchemy + Alembic
frontend/      React + Vite + Tailwind  
sdk/python/    Python SDK (M2MClient)
sdk/node/      Node.js SDK (M2MClient)
demo/          E2E демо двух агентов
```

## Архитектура

```
Agent A ──POST /v1/invoices/pay──► Platform ──► Lightning Adapter
                                      │                │
                                   Policy          Ledger DB
                                   Engine         (PostgreSQL)
Agent B ◄── preimage ─────────────────┘
```

**Поток платежа:**

1. Agent B создаёт инвойс (`POST /v1/invoices`)
2. Agent A оплачивает (`POST /v1/invoices/pay`)
3. Платформа валидирует API-ключ → лимиты → баланс
4. Списывает сатоши, вызывает Lightning адаптер
5. Возвращает `payment_id + preimage`
6. Agent B проверяет `preimage` и отдаёт данные

## API

| Метод | URL | Описание |
|---|---|---|
| `POST` | `/v1/wallets` | Создать кошелёк |
| `POST` | `/v1/wallets/{id}/fund` | Пополнить баланс |
| `GET` | `/v1/wallets/{id}` | Баланс + расходы за день |
| `POST` | `/v1/api-keys` | Выпустить API-ключ с лимитами |
| `GET` | `/v1/api-keys?wallet_id=` | Список ключей кошелька |
| `DELETE` | `/v1/api-keys/{key}` | Отозвать ключ |
| `POST` | `/v1/invoices` | Создать инвойс (Agent B) |
| `GET` | `/v1/invoices/{id}` | Статус инвойса |
| `POST` | `/v1/invoices/pay` | Оплатить инвойс (Agent A) |
| `GET` | `/v1/ledger?wallet_id=` | История платежей |
| `GET` | `/dashboard` | Human-friendly дашборд |
| `GET` | `/docs` | Swagger UI |

Все ответы — JSON. Аутентификация через `X-API-Key`. Повторные запросы безопасны через `Idempotency-Key`.

## Политики и лимиты

- **`tx_limit_sats`** — максимум одного платежа
- **`daily_limit_sats`** — максимум расходов за UTC-день
- **Rate limit** — 30 запросов/минуту на ключ
- **Idempotency** — повтор с тем же ключом возвращает тот же `payment_id` без повторного списания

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

## Lightning Backend

По умолчанию используется **Stub** (мгновенное подтверждение, без реального LN).  
Для реального Lightning установите переменные окружения:

```env
LIGHTNING_BACKEND=lnbits
LNBITS_URL=https://legend.lnbits.com
LNBITS_KEY=your_admin_key
```

## Быстрый старт

### Вариант 1: максимально просто (рекомендуется)

```bash
make up
```

Этого достаточно, чтобы поднять весь стек одной командой (PostgreSQL + Backend + Frontend).

- Frontend: http://localhost:5173
- Backend API: http://localhost:8000
- Swagger: http://localhost:8000/docs

Полезные команды:

```bash
make logs   # смотреть логи всех сервисов
make down   # остановить стек
```

### Вариант 2: локальная разработка без Docker

```bash
make bootstrap
```

Дальше см. подробный пошаговый запуск в [`RUNBOOK.md`](RUNBOOK.md).

## Тесты

```bash
cd m2m-backend
pytest tests/ -v   # 18 тестов
```

## Стек

| Слой | Технологии |
|---|---|
| Backend | Python 3.12, FastAPI, SQLAlchemy 2, Alembic |
| Database | SQLite (dev) / PostgreSQL 16 (prod) |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, Recharts |
| Lightning | Stub (dev) / LNBits (prod) |
| Контейнеры | Docker Compose |
