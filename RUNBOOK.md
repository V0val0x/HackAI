# RUNBOOK: максимально простой запуск и проверка

Этот документ нужен, чтобы поднять проект и проверить, что он работает, за 5-10 минут.

## 1) Самый простой путь (рекомендуется)

Перед **первым** запуском из корня репозитория задайте секреты в `.env` (файл в git не попадает):

```bash
cp .env.example .env
# Отредактируйте .env:обязателен POSTGRES_PASSWORD; ADMIN_TOKEN — по желанию (для non-local)
```

Дальше:

```bash
make up
```

Что делает команда:
- поднимает PostgreSQL;
- поднимает backend (`m2m-backend`);
- поднимает frontend (`frontend`) на nginx;
- связывает сервисы через `docker compose`.

Ожидаемые адреса:
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:8000`
- Swagger: `http://localhost:8000/docs`

Полезные команды:

```bash
make logs   # смотреть логи всех сервисов
make ps     # статус контейнеров
make down   # остановить стек
```

---

## 2) Как это работает (коротко)

Архитектура запуска:
- `db` (PostgreSQL 16) хранит кошельки/ключи/ledger/invoices;
- `backend` (FastAPI) реализует API и бизнес-правила (лимиты, idempotency, rate limit);
- `frontend` (React + nginx) ходит в backend по `/v1/*`.

Платежный поток:
1. Создаем кошелек и пополняем баланс.
2. Создаем API key с лимитами.
3. Создаем invoice (`/v1/invoices`).
4. Оплачиваем invoice (`/v1/invoices/pay`).
5. Смотрим результат в `/v1/ledger` и UI.

---

## 3) Проверка работоспособности (обязательно)

### A. Smoke check инфраструктуры

1. `make up`
2. Открой:
   - `http://localhost:5173`
   - `http://localhost:8000/docs`
3. Убедись, что страницы открываются без 5xx.

### B. Smoke check UI

На `http://localhost:5173`:
1. **Dashboard**: видны 3 карточки (`Wallets`, `Total Balance`, `Total Payments`), кнопка `Refresh` работает.
2. **Wallets**:
   - создать кошелек (`owner_id`);
   - пополнить кошелек (`wallet_id`, `amount_sats`);
   - запись появилась в таблице.
3. **API Keys**:
   - создать ключ (`wallet_id`, `tx_limit_sats`, `daily_limit_sats`);
   - нажать `Load` и убедиться, что ключ отображается;
   - нажать `Revoke`, статус стал `revoked`.
4. **Ledger**:
   - после оплаты есть запись;
   - фильтр `wallet_id` отрабатывает.

### C. Smoke check API через curl

```bash
# 1) wallet
curl -s -X POST http://localhost:8000/v1/wallets \
  -H "Content-Type: application/json" \
  -d '{"owner_id":"agent-a"}'
```

Сохрани `wallet_id`, затем:

```bash
# 2) fund
curl -s -X POST http://localhost:8000/v1/wallets/{wallet_id}/fund \
  -H "Content-Type: application/json" \
  -d '{"amount_sats":1000}'
```

```bash
# 3) create api key
curl -s -X POST http://localhost:8000/v1/api-keys \
  -H "Content-Type: application/json" \
  -d '{"wallet_id":"{wallet_id}","tx_limit_sats":500,"daily_limit_sats":2000}'
```

Сохрани `api_key`, затем:

```bash
# 4) create invoice
curl -s -X POST http://localhost:8000/v1/invoices \
  -H "Content-Type: application/json" \
  -H "X-API-Key: {api_key}" \
  -d '{"amount_sats":50,"description":"test","expires_in_seconds":3600}'
```

Сохрани `bolt11`, затем:

```bash
# 5) pay invoice
curl -s -X POST http://localhost:8000/v1/invoices/pay \
  -H "Content-Type: application/json" \
  -H "X-API-Key: {api_key}" \
  -H "Idempotency-Key: smoke-001" \
  -d '{"invoice":"{bolt11}","amount_sats":50,"merchant_agent_id":"agent-b"}'
```

Ожидаемо: ответ содержит `payment_id`, `status=settled`, `preimage`.

---

## 4) Тесты (если нужен формальный прогон)

Из корня:

```bash
make test
```

Либо отдельно:

```bash
make test-backend
make test-frontend
```

---

## 5) Если что-то не работает

Быстрая диагностика:

```bash
make ps
make logs
```

Частые причины:
- `docker: No such file or directory` -> не установлен Docker Desktop.
- Frontend пустой/ошибки API -> backend не поднялся, смотри `make logs`.
- `port already in use` -> заняты `5173`, `8000` или `5432`.
- Ошибки миграций -> backend лог покажет причину, затем перезапусти `make up`.

---

## 6) Локальный запуск без Docker (опционально)

Если Docker недоступен:

```bash
make bootstrap
```

Backend:

```bash
cd m2m-backend
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Frontend:

```bash
cd frontend
npm run dev
```

Открой `http://localhost:5173`.

---

## 7) Где взять LNBits и как включить реальные платежи

Есть два варианта:

1. **Быстро для тестов (hosted LNBits)**  
   Использовать публичный инстанс LNBits (например, `legend.lnbits.com`), создать там кошелек и взять ключ.

2. **Для прод/контроля (свой LNBits)**  
   Поднять LNBits самостоятельно (VPS или локально), подключить свой Lightning node (LND/CLN), использовать свой домен и секреты.

### Быстрый путь (hosted)

1. Открой [https://legend.lnbits.com](https://legend.lnbits.com)  
2. Создай wallet  
3. В настройках wallet скопируй `Admin key` (или соответствующий ключ для invoice/payment операций)

### Включение в этом проекте

Перед запуском backend установи:

```bash
export LIGHTNING_BACKEND=lnbits
export LNBITS_URL="https://legend.lnbits.com"
export LNBITS_KEY="<your_lnbits_key>"
```

Дальше запусти:

```bash
make up
```

### Проверка, что режим действительно live

- На Dashboard есть индикатор `Lightning mode`.
- Должно быть: `lnbits (real payments)`.
- Если видишь `stub (simulation)` — backend работает в режиме заглушки, реальные sats не списываются.

---

## 8) Desktop app для macOS (без Terminal у пользователя)

В проекте добавлен Electron desktop shell (`desktop/`), который управляет стеком из UI:
- `Start Stack` / `Stop Stack`,
- health-статусы `db/backend/frontend`,
- просмотр логов `docker compose`,
- встроенный просмотр веб-интерфейса и route `/demo`.

### Сборка `.app` (для разработчика/сборщика)

Из корня проекта:

```bash
cd desktop
npm install
npm run dist
```

Артефакты появляются в `desktop/release/`:
- `M2M Desktop-0.1.0-arm64.dmg`
- `M2M Desktop-0.1.0-arm64.zip`

### Использование `.app` (для пользователя)

1. Установить и запустить Docker Desktop.
2. Открыть `M2M Desktop.app`.
3. Нажать `Start Stack`.
4. Дождаться статусов `healthy` для backend/frontend.
5. Использовать встроенный интерфейс; для демо нажать `Run Demo View`.
6. Для остановки нажать `Stop Stack`.

### Важные замечания

- Приложение не требует ручного открытия Terminal, но Docker Desktop должен быть установлен и запущен.
- Если сервисы не стартуют, открыть панель `Logs` в desktop app — там выводятся ошибки `docker compose`.

## Security notes / accepted risks

- **Rate limiter is per-process**: the in-memory rate limiter (`/v1/pay/invoice`,
  `/v1/setup`, `/v1/wallets`) lives inside one FastAPI worker. Behind multiple
  workers or replicas it under-counts. Acceptable for the demo profile; for
  production swap in Redis-backed limiting (e.g. `slowapi` + Redis).
- **`ADMIN_TOKEN` rotation**: for any non-loopback deploy, set a strong random
  `ADMIN_TOKEN` in your local `.env` (the template leaves it empty; never
  commit the filled file) — `/v1/admin/reset`, `POST /v1/wallets/{id}/fund` on
  non-stub backends, and future admin endpoints require it in those modes.
- **Reset endpoint loopback bypass**: `/v1/admin/reset` accepts requests from
  `127.0.0.1`/`::1` *only when* `LIGHTNING_BACKEND=stub`. Any other backend
  (`lnbits`, `alby`, `lexe`) requires a matching `X-Admin-Token`. The
  Electron desktop app reads `ADMIN_TOKEN` from `process.env` or the project
  `.env` file and forwards it as `X-Admin-Token` so the reset button keeps
  working when the operator switches to a real LN backend.
- **API keys are masked**: `GET /v1/api-keys?wallet_id=...` returns
  `<first8>…<last4>` form for every key. The dashboard never echoes full
  secrets back. The full secret is only returned at creation time
  (`POST /v1/api-keys`).
- **CSP allows inline scripts/styles**: `script-src 'self' 'unsafe-inline'`
  and `style-src 'self' 'unsafe-inline'` are required for Vite's runtime
  primer and for the inline theme bootstrap in `index.html` / Tailwind. We
  scope `connect-src` to `localhost:8000` / `127.0.0.1:8000`. Tighten only
  after migrating the inline bootstrap to a hashed external script.
- **Vite dev host**: `frontend/vite.config.ts` binds the dev server to
  `127.0.0.1` by default. For LAN demos run `npm run dev -- --host 0.0.0.0`
  (or set the host explicitly); do not commit a relaxed default.
- **Throwaway Lexe seed**: any `LEXE_SEED` previously committed in `.env`
  was a throwaway used only for stub flows. Real deployments must populate
  `LEXE_SEED` via a secret manager (placeholder
  `# LEXE_SEED=__SET_VIA_SECRET_MANAGER__` in `.env.example`).
