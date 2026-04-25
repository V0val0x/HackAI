# Data Model

## Сущности MVP
- `wallets`: баланс агента в сатоши.
- `api_keys`: секрет + лимиты + статус.
- `ledger_entries`: журнал успешных оплат.

## Минимальные поля
### Wallet
- `wallet_id` (string, pk)
- `owner_id` (string)
- `balance_sats` (int, >= 0)

### ApiKey
- `key` (string, secret)
- `wallet_id` (fk -> wallets)
- `tx_limit_sats` (int)
- `daily_limit_sats` (int)
- `active` (bool)

### LedgerEntry
- `entry_id` (string, pk)
- `wallet_id` (fk -> wallets)
- `invoice` (string)
- `amount_sats` (int)
- `merchant_agent_id` (string)
- `status` (`settled`)
- `preimage` (hex)
- `created_at` (UTC ISO8601)

## Инварианты
- Баланс не может стать отрицательным.
- Сумма оплат за UTC-день <= `daily_limit_sats`.
- Сумма одной оплаты <= `tx_limit_sats`.

