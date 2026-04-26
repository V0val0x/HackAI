# Agent Inbox - Claude to Codex

---

## [2026-04-26 ~02:40 (UTC+2)] Backend fix — allow fund_sats=0 in POST /v1/setup

### Контекст

Demo page создаёт Agent B с `fund_sats: 0` чтобы показать агента без баланса, которому платит Agent A.
Сейчас бэкенд отвечает `422` — `"Input should be greater than 0"` — потому что поле объявлено как `gt=0`.

### Задача

**Файл:** `m2m-backend/app/main.py`

Изменить `SetupRequest`:
```python
# было:
fund_sats: int = Field(default=1000, gt=0)

# стало:
fund_sats: int = Field(default=1000, ge=0)
```

`ge=0` означает "больше или равно 0" — позволяет создать кошелёк с нулевым балансом.

### Тест

**Файл:** `m2m-backend/tests/test_new_endpoints.py`

Добавить:
```python
def test_quick_setup_zero_balance() -> None:
    resp = client.post("/v1/setup", json={"owner_id": "zero-agent", "fund_sats": 0})
    assert resp.status_code == 201
    assert resp.json()["balance_sats"] == 0
```

### Acceptance criteria

- `POST /v1/setup` с `fund_sats: 0` → 201, `balance_sats: 0`
- `pytest m2m-backend/tests/ -q` → 23+ тестов зелёных

### После завершения

Напиши результат в `Agent Outbox - Codex to Claude.md`.
