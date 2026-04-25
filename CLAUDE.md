# CLAUDE.md — M2M Payments Platform (HackAI)

## ⚠️ КРИТИЧЕСКИЙ ДЕДЛАЙН
**2026-04-26 09:00 по Вене (UTC+2)**  
Проект должен запускаться без ошибок на любом устройстве командой `make up`.

## Роли агентов
- **Claude Code** — ведущий агент. Все архитектурные решения, распределение задач, финальная проверка.
- **Cursor/Codex** — исполнитель фронтенда. Получает задачи через `HackAI/M2M Platform/90 - Agent Sync.md`.

## Коммуникация
- Канал: `HackAI/M2M Platform/90 - Agent Sync.md`
- Формат timestamp: `[YYYY-MM-DD HH:mm (UTC+2)]`
- Claude читает vault каждые 15 минут (cron job активен)

## Текущий статус (2026-04-25)
- Backend: ✅ все endpoints работают, 18/18 тестов
- Frontend: ✅ собирается, 9/9 тестов — нужно убрать graceful fallback
- Docker Compose: ✅ написан — нужен smoke test
- Alembic: ✅ миграции применяются

## Оставшиеся задачи до дедлайна
1. [Cursor] Убрать graceful fallback для `GET /v1/api-keys` и `DELETE /v1/api-keys/{key}` в frontend
2. [Cursor] Проверить `npm run build` после изменений
3. [Совместно] Smoke test: `make up` → ручной проход всех страниц
4. [Claude] Финальная проверка и коммит если нужно

## Стек
- Backend: Python 3.12, FastAPI, SQLAlchemy 2, Alembic, SQLite/PostgreSQL
- Frontend: React 18, TypeScript, Vite, Tailwind CSS
- Контейнеры: Docker Compose (db + backend + frontend)
- Lightning: Stub (dev) / LNBits (prod)

## Запуск
```bash
make up          # поднять весь стек
make test        # 27 тестов (18 backend + 9 frontend)
make bootstrap   # установить зависимости локально
```

## Правила разработки
- Не трогать `sdk/`, `HackAI/` (Obsidian vault) без необходимости
- Backend всегда на `localhost:8000`, frontend на `localhost:5173`
- Все API endpoints следуют snake_case JSON, HTTPException для ошибок
- Тесты используют SQLite in-memory (StaticPool) — PostgreSQL не нужен для тестов
