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
- [[80 - Parallel Work Split]] ← распределение задач между агентами

## Obsidian Operating Protocol

### Обязательные заметки в начале каждой сессии
1. `[[00 - MOC]]` — контекст проекта и актуальные ссылки.
2. `[[80 - Parallel Work Split]]` — границы работ, ветка, критерии готовности.
3. `[[70 - MVP Task Board]]` — фактический прогресс (To Do/In Progress/Done).

### Ритм обновления vault
- **Перед реализацией:** зафиксировать цель, область изменений и критерий готовности.
- **После каждого существенного изменения:** обновить статус задачи в `[[70 - MVP Task Board]]` и коротко записать решение/проверку в `[[80 - Parallel Work Split]]`.
- **Перед завершением сессии:** оставить handoff-блок (что сделано, что осталось, следующий шаг).

### Правило источника правды
- Актуальный статус задач и решений хранится в Obsidian, а не в чате.
- Если задача или границы работ меняются, сначала обновляется заметка, затем код.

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

