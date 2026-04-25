# 24h Execution Plan

## Критический путь
1. Backend API + policy + ledger (часы 0-6)
2. Интеграция LNBits/NWC adapter (часы 6-12)
3. Python/Node SDK thin wrappers (часы 12-18)
4. E2E демо двух агентов + docs (часы 18-24)

## Milestones
- M1: `pay_invoice` работает со strict limits.
- M2: платежи идут через LN test wallet.
- M3: агент вызывает SDK функцию и получает подтверждение.
- M4: demo-script и runbook на инциденты.

## Стоп-критерии
- Любой случай отрицательного баланса.
- Непредсказуемая задержка > 2 секунды на `pay_invoice`.
- Падение API без recover-пути.

