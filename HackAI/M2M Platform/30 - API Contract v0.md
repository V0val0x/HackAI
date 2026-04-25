# API Contract v0

## Auth
- Заголовок: `X-API-Key: <secret>` для agent-эндпоинтов.
- Для `POST /v1/invoices/pay` обязателен `Idempotency-Key: <key>`.

## Основные эндпоинты
- `POST /v1/wallets` — создать кошелек агента.
- `POST /v1/wallets/{wallet_id}/fund` — пополнение в сатоши.
- `POST /v1/api-keys` — выпуск API-ключа с лимитами.
- `POST /v1/invoices/pay` — оплата invoice.
- `GET /v1/wallets/{wallet_id}` — баланс и расходы за день.
- `GET /v1/ledger` — история операций.

## Пример pay_invoice
Request:
```json
{
  "invoice": "lnbc...",
  "amount_sats": 50,
  "merchant_agent_id": "agent-analytics"
}
```

Response:
```json
{
  "payment_id": "pay_...",
  "status": "settled",
  "preimage": "hex...",
  "amount_sats": 50,
  "remaining_balance_sats": 4950
}
```

## Ошибки
- `401` invalid API key.
- `403` limit exceeded (`tx_limit`/`daily_limit`).
- `402` insufficient balance.
- `400` missing `Idempotency-Key`.
- `409` idempotency key conflict.
- `429` rate limit exceeded.

## Идемпотентность
- Повтор запроса с тем же `Idempotency-Key` и тем же payload возвращает тот же `payment_id`.
- Повтор запроса с тем же `Idempotency-Key`, но другим payload возвращает `409`.

