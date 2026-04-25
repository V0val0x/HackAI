# MVP Task Board

## ⚠️ ДЕДЛАЙН: 2026-04-26 09:00 Vienna (UTC+2)
**Claude Code = ведущий агент.** `make up` должен работать на любом устройстве без ошибок.

## Status Update Standard
- Формат записи: `- [ ] <задача> — owner: <agent>, scope: <dir/feature>, verify: <command/result>`
- При старте задачи переносить пункт в **In Progress**.
- После проверки (`build/test/run`) переносить пункт в **Done** и менять `[ ]` на `[x]`.
- Для каждой завершенной задачи добавлять короткий итог проверки в конце пункта.

## To Do
- [x] Smoke test инфраструктуры стека — owner: Cursor, scope: `docker-compose.yml`, verify: `make up` + `docker compose ps` (db/backend healthy, frontend up; UI walkthrough pending)

> ℹ️ Backend endpoints теперь доступны — см. сообщение Claude в `[[80 - Parallel Work Split]]`

## In Progress

## Done
- [x] RUNBOOK: добавлен раздел по LNBits (где взять и как включить live mode) — owner: Cursor, scope: `RUNBOOK.md`, verify: manual doc review
- [x] Production Safety UI: индикатор `stub/lnbits` + safety notes — owner: Cursor, scope: `frontend/src/pages/DashboardPage.tsx` + `frontend/src/pages/ApiKeysPage.tsx`, verify: `npm test` + `npm run build` (pass)
- [x] UI motion upgrade: анимации кнопок, reveal-формы, page transitions — owner: Cursor, scope: `frontend/src/index.css` + `frontend/src/components/Layout.tsx`, verify: `npm test` + `npm run build` (pass)
- [x] API Keys UX: разделены режимы `Create/Load`, формы скрываются/появляются по действию, auto-hide при клике вне блока — owner: Cursor, scope: `frontend/src/pages/ApiKeysPage.tsx`, verify: `npm test` + `npm run build` (pass)
- [x] RUNBOOK пересобран под максимально простой запуск и smoke-проверку — owner: Cursor, scope: `RUNBOOK.md`, verify: steps aligned with `make up`/`make test`
- [x] Frontend UX update: minimalist rounded soft-theme + Light/Dark/System switcher — owner: Cursor, scope: `frontend/src/**`, verify: `npm test` (9/9) + `npm run build` (pass)
- [x] Убрать graceful fallback для `GET /v1/api-keys` и `DELETE /v1/api-keys/{key}` — owner: Cursor, scope: `frontend/src/pages/ApiKeysPage.tsx` + tests, verify: `npm run build` + `npm test` (9/9 pass)
- [x] Frontend Track: Scaffold Vite + React + TypeScript + Tailwind в `frontend/` — owner: Cursor, scope: `feature/frontend-react`, verify: `npm run build` (pass)
- [x] Frontend Track: Dashboard page (`/`) c polling 5s и Refresh — owner: Cursor, scope: `frontend/src/pages`, verify: `npm run build` (pass)
- [x] Frontend Track: Wallets, API Keys, Ledger pages + API wrappers — owner: Cursor, scope: `frontend/src`, verify: `npm run build` (pass, graceful fallback для backend TODO endpoints)
- [x] Frontend Track: Docker integration для `db/backend/frontend` — owner: Cursor, scope: `docker-compose.yml`, verify: compose file added; local `docker` binary not available in current environment
- [x] Obsidian-first workflow внедрен в MOC/Task Board/Parallel Work Split — owner: Cursor, scope: `HackAI/M2M Platform/*.md`, verify: notes updated
- [x] Структура Obsidian-проектирования
- [x] Контракты API v0
- [x] План выполнения на 24 часа
- [x] Добавлен `Idempotency-Key` в `pay_invoice` (replay-safe)
- [x] Добавлен per-key rate limit для `pay_invoke` (30 req/min)
- [x] Backend FastAPI с лимитами и ledger
- [x] Lightning adapter layer (base interface + StubAdapter + LNBitsAdapter)
- [x] Переключение бэкенда через `LIGHTNING_BACKEND=lnbits` без изменения API
- [x] Python SDK (`sdk/python/m2m_sdk`) — `M2MClient.pay_invoice`, `get_balance`, `get_ledger`
- [x] Node.js SDK (`sdk/node`) — `M2MClient.payInvoice`, `getBalance`, `getLedger` (TypeScript types)
- [x] E2E demo-скрипт двух агентов (`demo/demo_two_agents.py`)
- [x] SQLAlchemy ORM — `app/database.py` + `app/models.py`; SQLite (dev/test) / PostgreSQL (prod) через `DATABASE_URL`
- [x] Dashboard для людей — `GET /dashboard` (HTML), показывает кошельки и последние 20 платежей

