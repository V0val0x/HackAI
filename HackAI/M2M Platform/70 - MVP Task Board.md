# MVP Task Board

## ⚠️ ДЕДЛАЙН: 2026-04-26 09:00 Vienna (UTC+2)
**Claude Code = ведущий агент.** `make up` должен работать на любом устройстве без ошибок.

## Status Update Standard
- Формат записи: `- [ ] <задача> — owner: <agent>, scope: <dir/feature>, verify: <command/result>`
- При старте задачи переносить пункт в **In Progress**.
- После проверки (`build/test/run`) переносить пункт в **Done** и менять `[ ]` на `[x]`.
- Для каждой завершенной задачи добавлять короткий итог проверки в конце пункта.

## To Do

## In Progress

## Done

- [x] **LEDGER ZERO visual redesign** — owner: Claude Code, scope: `frontend/src/index.css` + `Layout.tsx` + `StatCard.tsx` + `index.html`, verify: `npm test` (9/9) + `npm run build` + `make up`
  - JetBrains Mono throughout, `#00E87A` phosphor green accent, `#050508` near-black bg
  - Scanline texture, hairline borders, sharp 3px radius
  - Masthead: `[M2M]` bracket brand + live UTC clock + pulse dot
  - StatCard: `//` prefix labels, green monospaced values

- [x] **Demo page UX fix** — owner: Claude Code, scope: `frontend/src/pages/DemoPage.tsx`, verify: `npm test` (9/9)
  - `runStep()` helper: каждый шаг сам себя помечает ❌ при ошибке
  - Цветовые карточки: зелёный/красный/янтарный по статусу
  - Зелёный баннер успеха, кнопка «Run Again»

- [x] **Auto-load without button** — owner: Claude Code, scope: `ApiKeysPage.tsx` + `LedgerPage.tsx`, verify: ручная проверка в браузере
  - Wallet select → данные загружаются автоматически
  - Кнопки «Load» и «Apply» заменены на «Refresh»

- [x] **UX Overhaul — backend** — owner: Claude Code, scope: `m2m-backend/app/main.py` + `tests/`, verify: `pytest -q` (23/23)
  - `GET /v1/wallets` — список кошельков
  - `POST /v1/setup` — атомарное создание кошелька + api_key
  - `fund_sats: ge=0` — нулевой баланс разрешён

- [x] **UX Overhaul — frontend** — owner: Claude Code + Cursor, scope: `frontend/src/**`, verify: `npm test` (9/9) + `npm run build`
  - WalletPicker везде вместо ручного ввода
  - Quick Setup banner на Dashboard
  - Demo page 6-шагов
  - localStorage context (activeWalletId, activeApiKey)
  - Runtime lightning mode из `/health`

- [x] Smoke test инфраструктуры стека — owner: Cursor+Claude, scope: `docker-compose.yml`, verify: `make up` ✅ db healthy, backend healthy, frontend up

- [x] RUNBOOK: добавлен раздел по LNBits (где взять и как включить live mode) — owner: Cursor, scope: `RUNBOOK.md`, verify: manual doc review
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

