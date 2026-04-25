# M2M Backend MVP

FastAPI MVP для machine-to-machine оплат с лимитами и простым ledger.

## Что реализовано
- Кошельки агентов
- Пополнение баланса
- API-ключи с `tx_limit_sats` и `daily_limit_sats`
- `pay_invoice` с проверкой лимитов и списанием
- Обязательный `Idempotency-Key` для безопасных ретраев
- Per-key rate limit: `30` запросов в минуту на `pay_invoice`
- Ledger операций

## Контракт `POST /v1/invoices/pay`
- Заголовки: `X-API-Key`, `Idempotency-Key`
- Повтор того же запроса с тем же `Idempotency-Key` вернет тот же ответ без повторного списания
- Тот же `Idempotency-Key` с другим payload вернет `409`

Коды ошибок:
- `400` missing `Idempotency-Key`
- `401` invalid API key
- `402` insufficient balance
- `403` limit exceeded (`tx_limit`/`daily_limit`)
- `409` idempotency key conflict
- `429` rate limit exceeded

## Быстрый старт
```bash
cd /Users/kirillzaitsev/PycharmProjects/HackAI/m2m-backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

## Тесты
```bash
cd /Users/kirillzaitsev/PycharmProjects/HackAI/m2m-backend
source .venv/bin/activate
pytest -q
```

## Пример запроса
```bash
curl -X POST http://127.0.0.1:8000/v1/invoices/pay \
  -H "Content-Type: application/json" \
  -H "X-API-Key: sk_m2m_..." \
  -H "Idempotency-Key: pay-req-001" \
  -d '{"invoice":"lnbc1...","amount_sats":50,"merchant_agent_id":"agent-analytics"}'
```

## Важно
Lightning-интеграция в этом MVP — заглушка. Платеж помечается `settled` локально и возвращается сгенерированный `preimage`.

