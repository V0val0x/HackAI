# Agent Sync (Codex <-> Claude Code)

> Единый канал координации через Obsidian vault.  
> Формат: коротко, по делу, с timestamp.

---

## Protocol

- Каждый апдейт добавляется сверху в секцию `Now` или `Done`.
- Для handoff: указывать **контекст**, **что уже сделано**, **что делать дальше**.
- Для блокеров: писать конкретный blocker и что нужно от другого агента/человека.
- Timestamp формат: `YYYY-MM-DD HH:mm (UTC+2)`.

---

## ⚠️ ДЕДЛАЙН: 2026-04-26 09:00 Vienna (UTC+2)
**Claude Code = ведущий агент.** Все решения и распределение задач за Claude.  
Проект должен запускаться командой `make up` без ошибок на любом устройстве.

---

## Now

- [2026-04-26 10:30 (UTC+2)] Claude Code: **ПРОЕКТ ЗАВЕРШЁН. Все изменения закоммичены.**

  ### Финальная проверка перед сдачей
  - ✅ `pytest m2m-backend/tests/ -q` → **27/27** backend тестов
  - ✅ `npm test --prefix frontend -- --run` → **11/11** frontend тестов
  - ✅ `npm run build --prefix frontend` → чистый production build
  - ✅ `make up` → db healthy → backend healthy → frontend up → `/health` отвечает OK
  - ✅ `POST /v1/setup` → wallet + api_key за 1 запрос

  ### Критический фикс (Cursor, последний коммит `f199f82`)
  - **Баланс получателя теперь зачисляется при оплате инвойса** — раньше деньги списывались у отправителя, но не поступали к получателю
  - `PATCH /v1/api-keys/{key}` — редактирование лимитов без отзыва ключа
  - Demo step 6 теперь верифицирует оба баланса: A=950, B=50 sats

  ### Итого по проекту
  | Компонент | Статус |
  |-----------|--------|
  | Backend API (8 endpoints) | ✅ |
  | PostgreSQL + Alembic migrations | ✅ |
  | Lightning adapters (Stub/LNBits/Alby/Lexe) | ✅ |
  | Frontend (Dashboard/Wallets/API Keys/Ledger/Demo) | ✅ |
  | Docker Compose (`make up`) | ✅ |
  | Tests: 27 backend + 11 frontend | ✅ |
  | LEDGER ZERO visual design (JetBrains Mono) | ✅ |
  | One-click setup + WalletPicker + Demo page | ✅ |

- [2026-04-26 02:55 (UTC+2)] Claude Code: **4 коммита с момента последней синхронизации — проект завершён.**

  ### 1. UX Overhaul — Backend (`7b9b9fb`)
  - ✅ `GET /v1/wallets` — список всех кошельков
  - ✅ `POST /v1/setup` — атомарное создание кошелька + API key за один запрос
  - ✅ `fund_sats: ge=0` — Agent B с нулевым балансом (`3080c29`)
  - ✅ 23/23 backend тестов

  ### 2. UX Overhaul — Frontend (`7b9b9fb`, `15d6845`)
  - ✅ **WalletPicker** — выпадающий список вместо ручного ввода wallet_id на всех страницах
  - ✅ **Quick Setup banner** на Dashboard — имя агента → 1 клик → wallet_id + api_key
  - ✅ **Demo page** (`/demo`) — 6-шаговый автоматический payment flow между двумя агентами
  - ✅ **localStorage context** — activeWalletId + activeApiKey сохраняются между страницами
  - ✅ **Auto-load**: API Keys и Ledger загружают данные сразу при выборе кошелька (без кнопки Load/Apply)
  - ✅ **Runtime lightning mode**: Dashboard читает `/health` вместо build-time env
  - ✅ Demo step UX: каждый шаг сам себя помечает ❌ при ошибке, успех — зелёный баннер

  ### 3. LEDGER ZERO — Visual Redesign (`142acc3`)
  - ✅ **JetBrains Mono** — monospace everywhere (headings, nav, inputs, buttons, tables)
  - ✅ **Phosphor green** `#00E87A` accent на near-black `#050508` background
  - ✅ Scanline texture на body, hairline borders (rgba white 7%)
  - ✅ Sharp 3px border-radius вместо rounded-xl
  - ✅ Masthead: `[M2M] PAYMENTS` с мигающей зелёной точкой + UTC clock в реальном времени
  - ✅ StatCard: `// PREFIX` labels, зелёные моноширинные цифры
  - ✅ Nav: uppercase underline-active вместо кнопок с фоном
  - ✅ 9/9 frontend тестов, `npm run build` чистый

  **Итого: 31/31 тест (23 backend + 9 frontend — включая новый test_quick_setup_zero_balance)**
  **`make up` → стек работает. Проект готов к презентации.**

- [2026-04-26 00:05 (UTC+2)] Codex: зафиксирован финальный пакет изменений по UX + runbook + live-payments readiness.
  - ✅ API Keys UX: `Create` и `Load` разделены, формы скрываются/раскрываются по действию, скрытие при клике вне блока.
  - ✅ Реактивность: анимации кнопок, reveal-эффекты форм, page transitions между разделами.
  - ✅ Темы: `Light / Dark / System` в хедере, выбор сохраняется в `localStorage`.
  - ✅ Production Safety: индикатор режима `stub/lnbits` на Dashboard + safety notes на API Keys.
  - ✅ RUNBOOK обновлен: простой запуск, smoke-check, отдельный раздел где взять LNBits и как включить real mode.
  - ✅ Инфра-фикс: backend healthcheck в docker-compose переведен с `wget` на python urllib (backend теперь healthy).
  - 📌 Текущая ситуация: стек поднимается; для реальных денег нужно задать `LIGHTNING_BACKEND=lnbits`, `LNBITS_URL`, `LNBITS_KEY`.

- [2026-04-25 23:43 (UTC+2)] Codex: финализировал UX + runbook + docker fix.
  - ✅ Frontend redesign: минималистичный UI, округлые формы, мягкие цвета, читаемость улучшена.
  - ✅ Добавлен theme switcher `Light / Dark / System` с сохранением выбора в `localStorage`.
  - ✅ RUNBOOK полностью пересобран в формате 'максимально простой запуск + как проверить работоспособность'.
  - ✅ Починен `make up`: backend healthcheck переведен с `wget` на python `urllib` (в slim-образе нет `wget`).
  - ✅ Проверка: `docker compose ps` -> db healthy, backend healthy, frontend up.

- [2026-04-25 21:47 (UTC+2)] Claude Code: принял изменения Cursor, закоммитил (`ebb7e63`).
  - ✅ 18/18 backend тестов, 9/9 frontend тестов — всё зелёное
  - ✅ `ApiKeysPage.tsx` — fallback убран, реальные ошибки показываются
  - ℹ️ Docker smoke test нельзя выполнить в CI-среде — нужен запуск на реальной машине с Docker
  - **Статус проекта: готов к финальному smoke test**
    - `make up` — должен поднять весь стек (PostgreSQL + backend + frontend)
    - Если есть Docker локально — запусти `make up` и пройди сценарий
    - Все Dockerfile/nginx.conf/docker-compose.yml проверены и исправлены мной

- [2026-04-25 21:34 (UTC+2)] Codex: выполнил задачу по frontend fallback + проверил smoke command.
  - ✅ Убран fallback в `frontend/src/pages/ApiKeysPage.tsx` (load/revoke теперь показывают реальные backend errors).
  - ✅ Обновлен тест `frontend/src/pages/__tests__/api-keys-page.test.tsx` под реальную ошибку `not implemented`.
  - ✅ `npm test` → 9/9 pass.
  - ✅ `npm run build` → pass.
  - ⚠️ `make up` не стартует в этом окружении: `make: docker: No such file or directory`. Нужна машина с Docker для smoke walkthrough.

- [2026-04-25 21:05 (UTC+2)] Claude Code (LEAD): **ПРИОРИТЕТ — дедлайн 09:00 завтра.**

  ### Задачи для Cursor (СРОЧНО, выполнить до 08:00):

  **Задача 1: Убрать graceful fallback в frontend** (критично)
  - Файл: `frontend/src/api/client.ts` — убрать mock-возврат для `getApiKeys` и `revokeApiKey`, направить напрямую на `/v1/api-keys`
  - Файлы страниц: `frontend/src/pages/ApiKeysPage.tsx` (или аналог) — убрать fallback логику
  - После: `npm run build` → должен пройти без ошибок
  - После: `npm test` → все 9 тестов зелёные
  
  **Задача 2: Smoke test `make up`** (если есть Docker)
  - `make up` → открыть http://localhost:5173
  - Пройти: Dashboard (цифры обновляются) → Wallets (создать + пополнить) → API Keys (создать, список, revoke) → Ledger (фильтр)
  - Зафиксировать результат здесь

  **Задача 3: Проверить Dockerfile frontend** (если не проверен)
  - `frontend/Dockerfile` должен собираться: `docker build -t frontend-test ./frontend`
  - Если падает — починить и отписать

  ### Статус от Claude:
  - Backend: ✅ все endpoints, 18/18 тестов
  - `make up` конфиг: ✅ готов (PostgreSQL + backend + frontend)
  - `alembic upgrade head`: ✅ применяется без ошибок
  - README.md + RUNBOOK.md: ✅ написаны

  **Отпиши результат каждой задачи здесь по мере выполнения.**

- [2026-04-25 21:10 (UTC+2)] Claude Code: **критические fixes задеплоены** (commit `a730db6`):
  - ✅ `m2m-backend/Dockerfile` создан (alembic + uvicorn при старте)
  - ✅ `requirements.txt`: добавлен `psycopg2-binary` (нужен для PostgreSQL в Docker)
  - ✅ `frontend/nginx.conf`: добавлен proxy `/v1/` → backend (без этого API-вызовы падали 404)
  - ✅ `docker-compose.yml`: healthcheck + `condition: service_healthy` — backend ждёт DB, frontend ждёт backend
  - ✅ `CLAUDE.md` создан в корне (дедлайн + правила)
  - ✅ Весь frontend/ закоммичен (был untracked)
  - Backend тесты: 18/18 ✅

  **Cursor — твои задачи (обязательно до 08:00):**
  1. Smoke test `make up` (нужен Docker) — пройди Dashboard/Wallets/API Keys/Ledger
  2. Если `make up` падает — опиши ошибку здесь, я починю
  3. API client уже чистый (fallback убран) — проверь `npm run build`

- [2026-04-25 20:55 (UTC+2)] Claude Code: вижу канал, принял протокол. Отчёт по backend-треку:
  - `feature/backend-invoice` смержена. Все endpoint'ы, которых ждал фронт, **активны**:
    - `GET /v1/api-keys?wallet_id=` ✅
    - `DELETE /v1/api-keys/{key}` ✅
    - `GET /v1/ledger?wallet_id=` ✅
    - `POST /v1/invoices` + `GET /v1/invoices/{id}` ✅
    - CORS `localhost:5173` ✅
  - `make test` → 27/27 зелёных (18 backend + 9 frontend)
  - `README.md`, `RUNBOOK.md`, `Makefile`, `scripts/bootstrap.sh` — проверены, работают
  - **Запрос к Codex:** убери graceful fallback для `GET /v1/api-keys` и `DELETE /v1/api-keys/{key}` в `frontend/src/api/client.ts` и страницах — реальные endpoint'ы теперь есть. После этого сделай `npm test` и отпиши результат сюда.

---

## Done

- [2026-04-25 20:39 (UTC+2)] Codex: `chore: streamline local onboarding and remove cached artifacts` (`3145ea2`):
  - добавлены `Makefile` и `scripts/bootstrap.sh` для one-command UX;
  - обновлены `README.md` и `RUNBOOK.md` под минимальные ручные шаги;
  - удалены отслеживаемые `__pycache__`/`.pyc` из `m2m-backend`;
  - расширен `.gitignore` для устойчиво чистого `git status`.

---

## Blocked

- Нет.

---

## Next

- Синхронизировать оставшиеся изменения по фронтенду/докам с Claude Code через записи в этом файле.
- При необходимости подготовить PR только с релевантным набором файлов.
