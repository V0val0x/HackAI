# Architecture

## Контур компонентов
- API Gateway / Auth: принимает запросы агентов, проверяет API-ключ.
- Payment Service: проверяет лимиты и роутит платеж в Lightning adapter.
- Accounting Service: атомарно пишет ledger и обновляет баланс.
- Policy Engine: применяет `tx_limit` и `daily_limit`.
- Lightning Adapter: сейчас stub, затем LNBits/NWC.

## E2E поток
1. Agent A получает цену и invoice от Agent B.
2. Agent A вызывает `POST /v1/invoices/pay`.
3. Платформа валидирует ключ, лимиты, баланс.
4. Платформа оплачивает invoice (в MVP: симуляция, позже LN).
5. Платформа возвращает `payment_status=settled` + `preimage`.
6. Agent B отдает данные после проверки preimage.

## Почему так
- API-first: одинаковая логика для SDK/интеграций и будущего UI.
- Разделение policy и accounting снижает риск отрицательных балансов.
- Adapter-подход позволяет быстро заменить stub на LNBits без перелома API.

