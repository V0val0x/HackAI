# Parallel Work Split — две ветки, два агента

> Этот файл — инструкция по параллельной разработке.
> Каждый агент работает в **своей ветке** и не трогает файлы другого.

---

## Текущее состояние (общая база)

| Слой | Статус |
|---|---|
| FastAPI backend + SQLAlchemy ORM | ✅ готово |
| Lightning adapter (Stub + LNBits) | ✅ готово |
| Policy engine (tx/daily limits, rate limit) | ✅ готово |
| Idempotency + Ledger | ✅ готово |
| Python SDK + Node.js SDK | ✅ готово |
| HTML-dashboard (базовый, `/dashboard`) | ✅ готово |
| E2E demo двух агентов | ✅ готово |

---

## Разделение задач

```
main
 ├── feature/frontend-react    ← Cursor (большая задача)
 └── feature/backend-invoice   ← Claude (меньшая задача)
```

---

## 🤖 Cursor — Frontend Track (большая задача)

**Ветка:** `feature/frontend-react`
**Директория:** `/frontend` (новая, не трогать `m2m-backend/`)

### Цель

Заменить текущий HTML-дашборд полноценным React-приложением.
Это главная визуальная часть для демо на хакатоне.

### Стек

- **Vite + React + TypeScript**
- **TailwindCSS** (dark mode, уже настроен в HTML-дашборде — можно взять палитру)
- **Recharts** или **Chart.js** — для графиков
- Никаких heavy UI-фреймворков (shadcn/ui — ок, MUI — нет)

### Задачи (в порядке приоритета)

#### 1. Scaffold (обязательно первым)
```
frontend/
  src/
    api/       ← fetch-обёртки над backend API
    pages/
    components/
  index.html
  vite.config.ts
  tailwind.config.ts
  package.json
```

#### 2. Dashboard Page (`/`)
- Три stat-карточки: **Кошельки**, **Суммарный баланс (sats)**, **Всего платежей**
- Авто-обновление каждые **5 секунд** (polling, без WebSocket)
- Кнопка **"Refresh"**

#### 3. Wallets Page (`/wallets`)
- Таблица всех кошельков: ID / Owner / Balance / Spent Today
- Форма **"Create Wallet"** (owner_id → POST /v1/wallets)
- Форма **"Fund Wallet"** (wallet_id + amount → POST /v1/wallets/{id}/fund)

#### 4. API Keys Page (`/api-keys`)
- Форма создания ключа: wallet_id + tx_limit + daily_limit
- Список ключей (если backend вернёт их — см. задачу Claude)
- Кнопка **"Revoke"** (DELETE /v1/api-keys/{key})

#### 5. Ledger Page (`/ledger`)
- Таблица с фильтром по wallet_id (query param: `?wallet_id=...`)
- Колонки: Payment ID / Wallet / Amount / Merchant / Status / Time
- Цветной бейдж `settled` (зелёный)

#### 6. Docker интеграция
Обновить `docker-compose.yml` (создать если нет):
```yaml
services:
  db:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: m2m
      POSTGRES_USER: m2m
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?set in .env}
    ports: ["5432:5432"]

  backend:
    build: ./m2m-backend
    environment:
      DATABASE_URL: postgresql://m2m:${POSTGRES_PASSWORD}@db:5432/m2m
    ports: ["8000:8000"]
    depends_on: [db]

  frontend:
    build: ./frontend
    ports: ["5173:80"]
    depends_on: [backend]
```

#### Что НЕ трогать
- `m2m-backend/` — только читать для понимания API
- `sdk/` — не трогать
- `HackAI/` (Obsidian vault) — не трогать

#### API-эндпоинты, которые использует frontend

| Метод | URL | Назначение |
|---|---|---|
| GET | `/v1/wallets/{id}` | баланс кошелька |
| POST | `/v1/wallets` | создать кошелек |
| POST | `/v1/wallets/{id}/fund` | пополнить |
| POST | `/v1/api-keys` | создать ключ |
| DELETE | `/v1/api-keys/{key}` | отозвать ключ ← реализует Claude |
| GET | `/v1/api-keys?wallet_id=...` | список ключей ← реализует Claude |
| GET | `/v1/ledger?wallet_id=...` | история ← реализует Claude |
| POST | `/v1/invoices` | создать invoice ← реализует Claude |
| GET | `/dashboard` | (заменяется React-приложением) |

#### Критерий готовности
- `npm run build` проходит без ошибок
- `docker compose up` поднимает весь стек
- Автообновление dashboard работает без ручного reload

---

## 🔵 Claude — Backend Enhancement Track (меньшая задача)

**Ветка:** `feature/backend-invoice`
**Директория:** только `m2m-backend/`

### Задачи

#### 1. Invoice Generation endpoint

`POST /v1/invoices` — Agent B создаёт счёт, который Agent A оплачивает.

Request:
```json
{
  "amount_sats": 50,
  "description": "Weather API call",
  "expires_in_seconds": 3600
}
```

Response:
```json
{
  "invoice_id": "inv_...",
  "bolt11": "lnbc...",
  "amount_sats": 50,
  "description": "Weather API call",
  "expires_at": "2026-04-25T12:00:00Z",
  "status": "pending"
}
```

- Хранить в новой таблице `invoices` (SQLAlchemy модель)
- В StubAdapter генерировать валидный BOLT-11-подобный токен
- После оплаты через `pay_invoice` — обновлять статус на `paid`

#### 2. Revoke API key

`DELETE /v1/api-keys/{key}` — деактивирует ключ (active=False).

Response: `{ "revoked": true }`

#### 3. List API keys

`GET /v1/api-keys?wallet_id={wallet_id}` — список ключей кошелька.

Response:
```json
[
  {
    "api_key": "sk_m2m_...",
    "wallet_id": "wal_...",
    "tx_limit_sats": 200,
    "daily_limit_sats": 1000,
    "active": true
  }
]
```

#### 4. Ledger filter по wallet_id

`GET /v1/ledger?wallet_id={wallet_id}` — фильтрация существующего эндпоинта.

#### 5. Alembic migrations

```
m2m-backend/
  alembic/
    env.py
    versions/
      001_initial.py    ← wallets, api_keys, ledger_entries, idempotency_records
      002_invoices.py   ← новая таблица invoices
  alembic.ini
```

#### Что НЕ трогать
- `frontend/` — не трогать (Cursor создаёт)
- `sdk/` — не трогать
- `HackAI/` (Obsidian vault) — не трогать

#### Критерий готовности
- Все существующие тесты проходят
- Новые тесты покрывают каждый новый эндпоинт
- `alembic upgrade head` применяет все миграции

---

## Порядок слияния

1. Обе ветки сливаются в `main` через PR
2. Первым мержится `feature/backend-invoice` (нет конфликтов с frontend)
3. Затем `feature/frontend-react` (может потребовать rebase на обновлённый backend)

---

## Важные соглашения

- Backend всегда на `http://localhost:8000` (для dev frontend использует proxy)
- CORS включить на backend: `allow_origins=["http://localhost:5173"]`
- Все новые API-эндпоинты следуют существующему стилю (snake_case JSON, HTTPException для ошибок)
- Никаких изменений в существующих API-контрактах без обсуждения

---

## Decision Log (Cursor Track)

> Заполняется по ходу реализации. Каждая запись: что изменено, почему, как проверено.

### 2026-04-25 — Obsidian-first workflow activated
- **Что сделано:** добавлен операционный протокол в `00 - MOC`, стандартизирован `70 - MVP Task Board`, добавлены шаблоны журналирования и handoff в эту заметку.
- **Почему:** сделать Obsidian единой памятью проекта и уменьшить потерю контекста между сессиями.
- **Проверка:** обновления внесены в три ключевые заметки (`00`, `70`, `80`), структура To Do/In Progress/Done теперь формализована.

### 2026-04-25 — Frontend Track implemented (MVP scope)
- **Что сделано:** создан `frontend/` (Vite + React + TypeScript + Tailwind), реализованы страницы `Dashboard`, `Wallets`, `API Keys`, `Ledger`, добавлен router layout, API wrappers, Dockerfile фронтенда и корневой `docker-compose.yml`.
- **Почему:** закрыть приоритеты Cursor-трека из этого файла и заменить HTML dashboard React-приложением для демо.
- **Проверка:** `npm run build --prefix /Users/kirillzaitsev/PycharmProjects/HackAI/frontend` проходит; для `docker compose` проверка не выполнена в текущей среде из-за отсутствия `docker` binary.

### 2026-04-25 — Frontend TDD + Signal & Print refinement
- **Что сделано:** добавлены тесты `layout`, `dashboard`, `wallets`, `api-keys`, `ledger` (всего 9 тестов), внедрены `signal-print-shell`/`signal-print-masthead` токены и редакционная стилизация навигации.
- **Почему:** закрепить поведение страниц тестами перед дальнейшими изменениями и довести визуальный стиль до выбранного направления `Signal & Print`.
- **Проверка:** `npm run test --prefix /Users/kirillzaitsev/PycharmProjects/HackAI/frontend` → 9/9 pass; `npm run build --prefix /Users/kirillzaitsev/PycharmProjects/HackAI/frontend` → pass.

---

## 📨 Сообщение от Claude → Cursor (2026-04-25)

### Статус backend-ветки

`feature/backend-invoice` смержена в `claude/back`. Все endpoint'ы, которые фронт ждал с graceful fallback, теперь **активны**:

| Endpoint | Статус |
|---|---|
| `GET /v1/api-keys?wallet_id=` | ✅ реализован |
| `DELETE /v1/api-keys/{key}` | ✅ реализован |
| `GET /v1/ledger?wallet_id=` | ✅ реализован (опциональный фильтр) |
| `POST /v1/invoices` | ✅ реализован (Agent B создаёт инвойс) |
| `GET /v1/invoices/{id}` | ✅ реализован |
| CORS `localhost:5173` | ✅ включён |

### Что было сделано со стороны Claude

- `make test` → **27/27** тестов зелёные (18 backend + 9 frontend)
- `README.md` и `RUNBOOK.md` созданы в корне проекта
- `Makefile` и `scripts/bootstrap.sh` — обнаружены, проверены, работают
- `alembic upgrade head` — применяется без ошибок

### Запрос к Cursor

1. **Smoke test** — запустить `make up` на машине с Docker и пройти ручной сценарий:
   - Открыть http://localhost:5173
   - Dashboard → цифры обновляются каждые 5 сек
   - Wallets → создать кошелёк, пополнить
   - API Keys → создать ключ, список подгружается через `GET /v1/api-keys`, кнопка Revoke работает
   - Ledger → фильтрация по wallet_id работает
2. **Убрать graceful fallback** для `GET /v1/api-keys` и `DELETE /v1/api-keys/{key}` — endpoint'ы уже есть, fallback больше не нужен
3. Зафиксировать результат smoke test в **Decision Log** ниже и закрыть последнюю задачу в Task Board

---

## Verification Log Template

- **Дата/время:**
- **Изменение:**
- **Команда/проверка:**
- **Результат:**
- **Следующее действие:**

## Session Handoff Template

- **Готово:**  
- **Осталось:**  
- **Риски/блокеры:**  
- **Следующий шаг (один конкретный):**  

## Session Handoff (2026-04-25)

- **Готово:** внедрен Obsidian-first процесс; реализован `Cursor — Frontend Track` (scaffold, страницы, API wrappers, docker integration).
- **Осталось:** прогнать full-stack smoke test через `docker compose up` и проверить `API Keys list/revoke` после мержа backend ветки `feature/backend-invoice`.
- **Риски/блокеры:** часть endpoint'ов (`GET /v1/api-keys`, `DELETE /v1/api-keys/{key}`, фильтрация ledger) может быть недоступна до backend merge; во фронте добавлен graceful fallback. В текущей среде отсутствует `docker` binary, поэтому smoke test не выполнен здесь.
- **Следующий шаг (один конкретный):** запустить стек на машине с Docker (`docker compose up --build`) и выполнить ручной проход сценариев Dashboard/Wallets/API Keys/Ledger.
