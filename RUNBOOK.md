# Руководство по запуску — M2M Payments Platform

## Содержание

1. [Docker (рекомендуется)](#1-docker-рекомендуется)
2. [Локально — backend](#2-локально--backend)
3. [Локально — frontend](#3-локально--frontend)
4. [Переменные окружения](#4-переменные-окружения)
5. [Первые шаги после запуска](#5-первые-шаги-после-запуска)
6. [E2E демо двух агентов](#6-e2e-демо-двух-агентов)
7. [Подключение реального Lightning (LNBits)](#7-подключение-реального-lightning-lnbits)
8. [Миграции базы данных](#8-миграции-базы-данных)
9. [Тесты](#9-тесты)
10. [Устранение неполадок](#10-устранение-неполадок)

---

## 1. Docker (рекомендуется)

Поднимает весь стек: PostgreSQL + Backend + Frontend.

```bash
# из корня репозитория (one-command старт)
make up
```

Альтернатива без `make`:

```bash
docker compose up --build -d
```

| Сервис | URL |
|---|---|
| Frontend (React) | http://localhost:5173 |
| Backend API | http://localhost:8000 |
| Swagger UI | http://localhost:8000/docs |
| HTML Dashboard | http://localhost:8000/dashboard |
| PostgreSQL | localhost:5432 |

**Остановить:**
```bash
make down                    # сохранить данные
docker compose down -v       # удалить volumes (сбросить БД)
```

**Пересобрать после изменений:**
```bash
make up
```

---

## 2. Локально — backend

### Требования

- Python 3.10+
- pip

### Быстрая подготовка зависимостей (backend + frontend)

```bash
make bootstrap
```

### Установка

```bash
cd m2m-backend
pip install -r requirements.txt
```

### Запуск с SQLite (без PostgreSQL)

```bash
cd m2m-backend
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

База данных `m2m.db` создастся автоматически в `m2m-backend/`.

### Запуск с PostgreSQL

```bash
cd m2m-backend
DATABASE_URL=postgresql://user:password@localhost:5432/m2m \
  uvicorn app.main:app --reload
```

---

## 3. Локально — frontend

### Требования

- Node.js 18+
- npm

### Установка и запуск

```bash
cd frontend
npm install
npm run dev
```

Frontend поднимается на http://localhost:5173 и проксирует `/v1`, `/dashboard`, `/health` на `localhost:8000`.

> Backend должен работать до запуска frontend.

### Production-сборка

```bash
cd frontend
npm run build    # артефакты в frontend/dist/
npm run preview  # локальный preview production-сборки
```

---

## 4. Переменные окружения

| Переменная | По умолчанию | Описание |
|---|---|---|
| `DATABASE_URL` | `sqlite:///./m2m.db` | URL базы данных |
| `LIGHTNING_BACKEND` | `stub` | `stub` или `lnbits` |
| `LNBITS_URL` | — | Базовый URL LNBits (только при `lnbits`) |
| `LNBITS_KEY` | — | Admin/Invoice ключ LNBits (только при `lnbits`) |

**Пример `.env` для production:**
```env
DATABASE_URL=postgresql://m2m:m2m@localhost:5432/m2m
LIGHTNING_BACKEND=lnbits
LNBITS_URL=https://legend.lnbits.com
LNBITS_KEY=ваш_ключ_сюда
```

---

## 5. Первые шаги после запуска

После запуска backend выполните следующую последовательность через Swagger UI (http://localhost:8000/docs) или `curl`.

### 1. Создать кошелёк

```bash
curl -X POST http://localhost:8000/v1/wallets \
  -H "Content-Type: application/json" \
  -d '{"owner_id": "agent-buyer"}'
```

Запомните `wallet_id` из ответа.

### 2. Пополнить баланс

```bash
curl -X POST http://localhost:8000/v1/wallets/{wallet_id}/fund \
  -H "Content-Type: application/json" \
  -d '{"amount_sats": 10000}'
```

### 3. Выпустить API-ключ

```bash
curl -X POST http://localhost:8000/v1/api-keys \
  -H "Content-Type: application/json" \
  -d '{
    "wallet_id": "{wallet_id}",
    "tx_limit_sats": 500,
    "daily_limit_sats": 5000
  }'
```

Запомните `api_key` из ответа.

### 4. Создать инвойс (Agent B)

```bash
curl -X POST http://localhost:8000/v1/invoices \
  -H "Content-Type: application/json" \
  -H "X-API-Key: {api_key}" \
  -d '{
    "amount_sats": 100,
    "description": "Analytics API call",
    "expires_in_seconds": 3600
  }'
```

Запомните `bolt11` из ответа.

### 5. Оплатить инвойс (Agent A)

```bash
curl -X POST http://localhost:8000/v1/invoices/pay \
  -H "Content-Type: application/json" \
  -H "X-API-Key: {api_key}" \
  -H "Idempotency-Key: unique-key-001" \
  -d '{
    "invoice": "{bolt11}",
    "amount_sats": 100,
    "merchant_agent_id": "agent-seller"
  }'
```

Ответ содержит `preimage` — доказательство оплаты.

---

## 6. E2E демо двух агентов

Запустите backend, затем из корня репозитория:

```bash
# убедитесь что backend запущен
python demo/demo_two_agents.py
```

Демо автоматически:
- Регистрирует двух агентов
- Пополняет баланс покупателя
- Agent B создаёт инвойс
- Agent A оплачивает
- Проверяет idempotency (повторный запрос)
- Выводит итоговый баланс

---

## 7. Подключение реального Lightning (LNBits)

### Получить LNBits-аккаунт

1. Зайдите на https://legend.lnbits.com (публичный тестовый экземпляр)
2. Создайте кошелёк
3. Скопируйте **Admin key** из настроек кошелька

### Запустить с LNBits

```bash
cd m2m-backend
LIGHTNING_BACKEND=lnbits \
LNBITS_URL=https://legend.lnbits.com \
LNBITS_KEY=ваш_admin_key \
  uvicorn app.main:app --reload
```

> В режиме `lnbits` инвойс должен быть настоящим BOLT-11, а не заглушкой.

---

## 8. Миграции базы данных

Проект использует [Alembic](https://alembic.sqlalchemy.org/).

```bash
cd m2m-backend

# применить все миграции
alembic upgrade head

# посмотреть текущую версию
alembic current

# сгенерировать новую миграцию после изменения моделей
alembic revision --autogenerate -m "описание_изменений"
```

**С PostgreSQL:**
```bash
DATABASE_URL=postgresql://m2m:m2m@localhost:5432/m2m alembic upgrade head
```

---

## 9. Тесты

### Backend

```bash
cd m2m-backend
pytest tests/ -v        # все тесты
pytest tests/ -k "pay"  # фильтр по имени
```

Тесты используют SQLite in-memory — PostgreSQL не нужен.

### Frontend

```bash
cd frontend
npm test           # один прогон
npm run test:watch # watch-режим
```

---

## 10. Устранение неполадок

| Проблема | Решение |
|---|---|
| `402 insufficient balance` | Пополните кошелёк: `POST /v1/wallets/{id}/fund` |
| `403 tx limit exceeded` | Сумма платежа превышает `tx_limit_sats` ключа |
| `403 daily limit exceeded` | Дневной лимит исчерпан, ждите UTC 00:00 |
| `400 missing Idempotency-Key` | Добавьте заголовок `Idempotency-Key` |
| `429 rate limit exceeded` | Превышено 30 запросов/мин на ключ |
| `502 lightning error` | Ошибка Lightning адаптера; в режиме stub — не должно быть |
| Backend не стартует | Проверьте `DATABASE_URL`, доступность PostgreSQL |
| Frontend не видит backend | Убедитесь что backend на `localhost:8000`, proxy в `vite.config.ts` |
| `alembic upgrade` падает | Проверьте `DATABASE_URL`, запустите `alembic current` |
