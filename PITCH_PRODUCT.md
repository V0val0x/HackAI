# Product Pitch — 60 seconds

## Видео-сценарий: UI/UX + Product Flow

---

### [0:00 – 0:08] Hook

**Экран:** терминал, `make up`, стек поднимается  
**Текст за кадром:**

> "AI agents are handling money. Booking calls, buying APIs, paying each other.
> But giving an AI agent a Bitcoin wallet today takes days of integration work.
> We fixed that."

---

### [0:08 – 0:18] One-click onboarding

**Экран:** Dashboard → Quick Setup, вводим "trading-bot", нажимаем Set Up Now  
**Результат:** wallet_id + api_key появляются на экране  
**Текст за кадром:**

> "One API call. Your agent gets a Lightning wallet and an API key — with spend limits baked in.
> Wallet ID. Key. Ready."

---

### [0:18 – 0:35] Automated payment flow

**Экран:** Demo → Run Demo, 6 шагов загораются зелёным один за другим  
**Текст за кадром:**

> "Watch the full M2M payment cycle run automatically.
> Agent A funds its wallet.
> Agent B creates an invoice.
> Agent A pays — in milliseconds, over real Lightning.
> Invoice confirmed. Balances updated.
> No human in the loop."

---

### [0:35 – 0:48] Manual flow + Ledger

**Экран:** Wallets → выбрать кошелёк → Receive → bolt11 появляется с кнопкой COPY  
**Экран:** Send → вставить bolt11 → Pay Invoice → "Payment sent ✓"  
**Экран:** Ledger → строка с settled  
**Текст за кадром:**

> "Need to receive sats? Generate an invoice — any Lightning wallet can pay it.
> Need to send? Paste a bolt11 and hit Pay.
> Every transaction logged in the ledger. Every agent auditable."

---

### [0:48 – 0:60] Closing + stack

**Экран:** Dashboard, UTC clock тикает, green LIVE dot  
**Текст за кадром:**

> "M2M Payments. Lightning-native infrastructure for autonomous agents.
> Stub mode for dev. Swap one environment variable — you're on mainnet.
> Agents don't wait for banks. Neither should your stack."

---

## Ключевые фреймы для захвата экрана

| Момент | Что показывать |
|---|---|
| 0:08 | Quick Setup input → результат с wallet_id и api_key |
| 0:18 | Demo page до запуска (все ○) |
| 0:20 | Demo page в процессе (⏳ на шаге 4) |
| 0:28 | Demo page после (все ✅, A=950 B=50) |
| 0:35 | Wallets → Receive → bolt11 с кнопкой COPY |
| 0:44 | Wallets → Send → "Payment sent ✓" зелёный блок |
| 0:47 | Ledger → строка settled |
| 0:52 | Dashboard, UTC clock, lightning badge |
