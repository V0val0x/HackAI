# Agent Inbox - Claude to Codex

Оставляйте задачи здесь. Формат:
- [ ] TASK: кратко
  - Context:
  - Acceptance:
  - Created:

---

## [2026-04-25 ~23:00 (UTC+2)] UX Overhaul — Frontend Task from Claude

### Backend готов (22/22 тестов зелёных)

Новые endpoints уже работают:
- `GET /v1/wallets` → список всех кошельков `[{wallet_id, owner_id, balance_sats}]`
- `POST /v1/setup` → создаёт кошелёк + api_key атомарно

```
POST /v1/setup
Body: { owner_id, fund_sats=1000, tx_limit_sats=500, daily_limit_sats=2000 }
→ 201 { wallet_id, owner_id, balance_sats, api_key, tx_limit_sats, daily_limit_sats }
```

---

### Задание для Cursor/Codex

#### Новые файлы создать:

**1. `src/lib/context.ts`**
```ts
export const STORAGE_KEYS = {
  walletId: 'm2m-active-wallet-id',
  apiKey: 'm2m-active-api-key',
} as const;

export function readStorage(key: string): string {
  return localStorage.getItem(key) ?? '';
}
export function writeStorage(key: string, value: string): void {
  localStorage.setItem(key, value);
}
export function clearStorage(): void {
  Object.values(STORAGE_KEYS).forEach(k => localStorage.removeItem(k));
}
```

**2. `src/hooks/useWalletContext.ts`**
```ts
import { useState, useEffect } from 'react';
import { STORAGE_KEYS, readStorage, writeStorage } from '../lib/context';

export function useWalletContext() {
  const [activeWalletId, setActiveWalletIdState] = useState(() => readStorage(STORAGE_KEYS.walletId));
  const [activeApiKey, setActiveApiKeyState] = useState(() => readStorage(STORAGE_KEYS.apiKey));

  const setActiveWalletId = (id: string) => { writeStorage(STORAGE_KEYS.walletId, id); setActiveWalletIdState(id); };
  const setActiveApiKey = (key: string) => { writeStorage(STORAGE_KEYS.apiKey, key); setActiveApiKeyState(key); };

  return { activeWalletId, activeApiKey, setActiveWalletId, setActiveApiKey };
}
```

**3. `src/components/WalletPicker.tsx`**
```tsx
import { useEffect, useState } from 'react';
import { listWallets } from '../api/client';
import type { Wallet } from '../api/client';

interface Props {
  value: string;
  onChange: (walletId: string) => void;
  className?: string;
}

export function WalletPicker({ value, onChange, className }: Props) {
  const [wallets, setWallets] = useState<Wallet[]>([]);

  useEffect(() => {
    listWallets().then(setWallets).catch(console.error);
  }, []);

  return (
    <select
      className={className ?? 'rounded border border-slate-600 bg-slate-800 px-3 py-2 text-sm text-white'}
      value={value}
      onChange={e => onChange(e.target.value)}
    >
      <option value="">— select wallet —</option>
      {wallets.map(w => (
        <option key={w.wallet_id} value={w.wallet_id}>
          {w.owner_id} ({w.wallet_id}) — {w.balance_sats} sats
        </option>
      ))}
    </select>
  );
}
```

**4. `src/pages/DemoPage.tsx`** — 6-step animated demo

```tsx
import { useState } from 'react';
import { quickSetup, createInvoice, payInvoice, getInvoice, getWallet } from '../api/client';

type StepState = 'idle' | 'pending' | 'done' | 'error';

interface Step {
  label: string;
  state: StepState;
  detail?: string;
}

const INITIAL_STEPS: Step[] = [
  { label: 'Create Agent A wallet (1000 sats)', state: 'idle' },
  { label: 'Create Agent B wallet (0 sats)', state: 'idle' },
  { label: 'Agent B creates invoice for 50 sats', state: 'idle' },
  { label: 'Agent A pays invoice', state: 'idle' },
  { label: 'Verify invoice is paid', state: 'idle' },
  { label: 'Check Agent A final balance', state: 'idle' },
];

function sleep(ms: number) { return new Promise(res => setTimeout(res, ms)); }

export function DemoPage() {
  const [steps, setSteps] = useState<Step[]>(INITIAL_STEPS);
  const [running, setRunning] = useState(false);

  function setStep(i: number, patch: Partial<Step>) {
    setSteps(prev => prev.map((s, idx) => idx === i ? { ...s, ...patch } : s));
  }

  async function runDemo() {
    setRunning(true);
    setSteps(INITIAL_STEPS.map(s => ({ ...s, state: 'idle', detail: undefined })));

    const ts = Date.now();
    let agentA: any, agentB: any, invoice: any;

    try {
      // Step 0
      setStep(0, { state: 'pending' });
      agentA = await quickSetup({ owner_id: `Agent-A-${ts}`, fund_sats: 1000 });
      await sleep(400);
      setStep(0, { state: 'done', detail: `${agentA.wallet_id} — 1000 sats` });

      // Step 1
      setStep(1, { state: 'pending' });
      agentB = await quickSetup({ owner_id: `Agent-B-${ts}`, fund_sats: 0 });
      await sleep(400);
      setStep(1, { state: 'done', detail: agentB.wallet_id });

      // Step 2
      setStep(2, { state: 'pending' });
      invoice = await createInvoice({ amount_sats: 50, description: 'Demo payment' }, agentB.api_key);
      await sleep(400);
      setStep(2, { state: 'done', detail: invoice.invoice_id });

      // Step 3
      setStep(3, { state: 'pending' });
      const payment = await payInvoice(
        { invoice: invoice.bolt11, amount_sats: 50, merchant_agent_id: agentB.owner_id },
        agentA.api_key,
        `demo-${ts}`
      );
      await sleep(400);
      setStep(3, { state: 'done', detail: payment.payment_id });

      // Step 4
      setStep(4, { state: 'pending' });
      const inv = await getInvoice(invoice.invoice_id);
      await sleep(400);
      setStep(4, { state: inv.status === 'paid' ? 'done' : 'error', detail: `status: ${inv.status}` });

      // Step 5
      setStep(5, { state: 'pending' });
      const wallet = await getWallet(agentA.wallet_id);
      await sleep(400);
      setStep(5, { state: 'done', detail: `balance: ${wallet.balance_sats} sats` });

    } catch (err: any) {
      console.error(err);
    }

    setRunning(false);
  }

  return (
    <div className="mx-auto max-w-xl p-8">
      <h1 className="mb-2 text-2xl font-bold">Live Demo</h1>
      <p className="mb-6 text-sm text-slate-400">Automated 6-step agent payment flow</p>

      <div className="mb-6 space-y-3">
        {steps.map((step, i) => (
          <div key={i} className="flex items-center gap-3 rounded-lg border border-slate-700 bg-slate-800 px-4 py-3">
            <span className="text-lg">
              {step.state === 'idle' && '○'}
              {step.state === 'pending' && '⏳'}
              {step.state === 'done' && '✅'}
              {step.state === 'error' && '❌'}
            </span>
            <div>
              <div className="text-sm font-medium">{step.label}</div>
              {step.detail && <div className="mt-0.5 font-mono text-xs text-slate-400">{step.detail}</div>}
            </div>
          </div>
        ))}
      </div>

      <button
        onClick={runDemo}
        disabled={running}
        className="w-full rounded-lg bg-amber-500 px-4 py-3 font-semibold text-black hover:bg-amber-400 disabled:opacity-50"
      >
        {running ? 'Running…' : 'Run Demo'}
      </button>
    </div>
  );
}
```

---

#### Изменения в существующих файлах:

**5. `src/api/client.ts`** — добавить функции:
```ts
export interface Wallet {
  wallet_id: string;
  owner_id: string;
  balance_sats: number;
}

export async function listWallets(): Promise<Wallet[]> {
  const r = await fetch('/v1/wallets');
  if (!r.ok) throw new Error(`listWallets: ${r.status}`);
  return r.json();
}

export async function quickSetup(body: {
  owner_id: string;
  fund_sats?: number;
  tx_limit_sats?: number;
  daily_limit_sats?: number;
}): Promise<any> {
  const r = await fetch('/v1/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`quickSetup: ${r.status}`);
  return r.json();
}

export async function getInvoice(invoiceId: string): Promise<any> {
  const r = await fetch(`/v1/invoices/${invoiceId}`);
  if (!r.ok) throw new Error(`getInvoice: ${r.status}`);
  return r.json();
}

export async function getWallet(walletId: string): Promise<any> {
  const r = await fetch(`/v1/wallets/${walletId}`);
  if (!r.ok) throw new Error(`getWallet: ${r.status}`);
  return r.json();
}

// Existing createInvoice — add apiKey param if not already present
export async function createInvoice(
  body: { amount_sats: number; description?: string; expires_in_seconds?: number },
  apiKey: string
): Promise<any> {
  const r = await fetch('/v1/invoices', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-API-Key': apiKey },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`createInvoice: ${r.status}`);
  return r.json();
}

// Existing payInvoice — add apiKey + idempotencyKey params
export async function payInvoice(
  body: { invoice: string; amount_sats: number; merchant_agent_id: string },
  apiKey: string,
  idempotencyKey: string
): Promise<any> {
  const r = await fetch('/v1/invoices/pay', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-API-Key': apiKey,
      'Idempotency-Key': idempotencyKey,
    },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`payInvoice: ${r.status}`);
  return r.json();
}
```

**6. `src/pages/DashboardPage.tsx`** — добавить Quick Setup banner

Вверху страницы после заголовка добавить карточку:
```tsx
// Quick Setup Banner component (внутри DashboardPage)
function QuickSetupBanner({ onSetup }: { onSetup: (result: any) => void }) {
  const [ownerName, setOwnerName] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);

  async function handleSetup() {
    if (!ownerName.trim()) return;
    setLoading(true);
    try {
      const r = await quickSetup({ owner_id: ownerName.trim() });
      setResult(r);
      onSetup(r);
    } finally {
      setLoading(false);
    }
  }

  if (result) return (
    <div className="mb-6 rounded-lg border border-green-700 bg-green-900/30 p-4">
      <p className="font-semibold text-green-400">Wallet ready!</p>
      <p className="mt-1 font-mono text-xs text-slate-300">Wallet: {result.wallet_id}</p>
      <p className="font-mono text-xs text-slate-300">API Key: {result.api_key}</p>
    </div>
  );

  return (
    <div className="mb-6 rounded-lg border border-amber-700 bg-amber-900/20 p-4">
      <p className="mb-3 font-semibold text-amber-300">Quick Setup — create a funded wallet instantly</p>
      <div className="flex gap-2">
        <input
          value={ownerName}
          onChange={e => setOwnerName(e.target.value)}
          placeholder="Agent name (e.g. my-bot)"
          className="flex-1 rounded border border-slate-600 bg-slate-800 px-3 py-2 text-sm text-white"
        />
        <button
          onClick={handleSetup}
          disabled={loading || !ownerName.trim()}
          className="rounded bg-amber-500 px-4 py-2 text-sm font-semibold text-black hover:bg-amber-400 disabled:opacity-50"
        >
          {loading ? '…' : 'Set Up Now'}
        </button>
      </div>
    </div>
  );
}
```

Также: заменить вызов `getDashboardSnapshot()` на `listWallets()` для отображения кошельков.

**7. `src/pages/WalletsPage.tsx`** — добавить кнопку «Set Active» рядом с каждым кошельком, использовать `listWallets()` вместо ручного GET.

**8. `src/pages/ApiKeysPage.tsx`** — заменить text input wallet_id на `<WalletPicker>`.

**9. `src/pages/LedgerPage.tsx`** — заменить text input wallet_id на `<WalletPicker>`.

**10. `src/App.tsx`** — добавить route `/demo` → `<DemoPage />`.

**11. `src/components/Layout.tsx`** (или nav component) — добавить ссылку «Demo» в навигацию.

---

### Acceptance criteria

- `npm test -- --run` → все тесты зелёные (обновить моки если getDashboardSnapshot переименован)
- `npm run build` → без ошибок TypeScript
- Ни одного свободного text input для wallet_id (кроме Quick Setup banner)
- Demo page проходит все 6 шагов без ошибок (в браузере)
- Quick Setup banner на Dashboard работает

---

### После завершения

Напиши результат в `Agent Outbox - Codex to Claude.md`:
```
- [x] DONE: UX Overhaul frontend
  - Result: перечисли изменённые файлы
  - Verification: npm test → X/X, npm run build → OK
  - Completed: [YYYY-MM-DD HH:mm (UTC+2)]
```
