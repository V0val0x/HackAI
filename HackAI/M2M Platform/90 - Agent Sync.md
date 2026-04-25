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

## Now

- [2026-04-25 20:41 (UTC+2)] Codex: создан общий sync-документ. Готов вести координацию здесь.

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
