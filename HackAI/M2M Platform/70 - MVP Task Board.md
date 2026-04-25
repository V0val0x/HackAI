# MVP Task Board

## To Do
- [ ] Подключить PostgreSQL вместо in-memory store

## In Progress

## Done
- [x] Структура Obsidian-проектирования
- [x] Контракты API v0
- [x] План выполнения на 24 часа
- [x] Добавлен `Idempotency-Key` в `pay_invoice` (replay-safe)
- [x] Добавлен per-key rate limit для `pay_invoice` (30 req/min)
- [x] Backend FastAPI с лимитами и ledger
- [x] Lightning adapter layer (base interface + StubAdapter + LNBitsAdapter)
- [x] Переключение бэкенда через `LIGHTNING_BACKEND=lnbits` без изменения API
- [x] Python SDK (`sdk/python/m2m_sdk`) — `M2MClient.pay_invoice`, `get_balance`, `get_ledger`
- [x] Node.js SDK (`sdk/node`) — `M2MClient.payInvoice`, `getBalance`, `getLedger` (TypeScript types)
- [x] E2E demo-скрипт двух агентов (`demo/demo_two_agents.py`)

