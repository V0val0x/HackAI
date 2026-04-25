# M2M Platform (MVP за 24 часа)

## Цель
Собрать API-first платформу, где ИИ-агенты оплачивают услуги друг друга через Lightning без участия человека в runtime.

## Быстрые ссылки
- [[10 - Product Scope]]
- [[20 - Architecture]]
- [[30 - API Contract v0]]
- [[40 - Data Model]]
- [[50 - Security and Limits]]
- [[60 - 24h Execution Plan]]
- [[70 - MVP Task Board]]

## Текущее состояние
- [x] Сформулирована архитектура и роли
- [x] Зафиксированы минимальные API-контракты
- [x] Создан backend-скелет FastAPI
- [x] Lightning adapter layer (stub + LNBitsAdapter, выбор через `LIGHTNING_BACKEND`)
- [x] Python SDK (`sdk/python/m2m_sdk`)
- [x] Node.js SDK (`sdk/node`)
- [x] E2E demo двух агентов (`demo/demo_two_agents.py`)
- [x] Подключен реальный Lightning (LNBits/NWC) — конфигурация через env, адаптер реализован
- [x] Добавлен Dashboard для людей (`GET /dashboard`) — HTML-страница с таблицами кошельков и платежей
- [x] SQLAlchemy ORM вместо in-memory store — поддержка SQLite (тесты) и PostgreSQL (prod через `DATABASE_URL`)

## Definition of Done (MVP)
1. Агент с API-ключом может вызвать `pay_invoice`.
2. Платформа применяет лимиты (`tx_limit`, `daily_limit`).
3. При успехе создается запись в ledger и возвращается preimage.
4. Есть базовые тесты на лимиты и списание баланса.

