# MVP Task Board

## To Do
- [ ] Подключить PostgreSQL вместо in-memory store
- [ ] Реализовать adapter к LNBits API
- [ ] Подготовить Python SDK (`pay_lightning_invoice`)
- [ ] Подготовить Node SDK (`payLightningInvoice`)

## In Progress
- [ ] Backend FastAPI с лимитами и ledger

## Done
- [x] Структура Obsidian-проектирования
- [x] Контракты API v0
- [x] План выполнения на 24 часа
- [x] Добавлен `Idempotency-Key` в `pay_invoice` (replay-safe)
- [x] Добавлен per-key rate limit для `pay_invoice` (30 req/min)

