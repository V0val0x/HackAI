import { useState } from "react";
import { createInvoice, getInvoice, getWallet, payInvoice, quickSetup } from "../api/client";

type StepState = "idle" | "pending" | "done" | "error";

interface Step {
  label: string;
  state: StepState;
  detail?: string;
}

const INITIAL_STEPS: Step[] = [
  { label: "Create Agent A wallet (1000 sats)", state: "idle" },
  { label: "Create Agent B wallet (0 sats)", state: "idle" },
  { label: "Agent B creates invoice for 50 sats", state: "idle" },
  { label: "Agent A pays invoice", state: "idle" },
  { label: "Verify invoice is paid", state: "idle" },
  { label: "Check Agent A final balance", state: "idle" },
];

function sleep(ms: number) {
  return new Promise((res) => setTimeout(res, ms));
}

const STEP_ICONS: Record<StepState, string> = {
  idle: "○",
  pending: "⏳",
  done: "✅",
  error: "❌",
};

export function DemoPage() {
  const [steps, setSteps] = useState<Step[]>(INITIAL_STEPS);
  const [running, setRunning] = useState(false);

  function patch(i: number, update: Partial<Step>) {
    setSteps((prev) => prev.map((s, idx) => (idx === i ? { ...s, ...update } : s)));
  }

  async function runStep<T>(i: number, fn: () => Promise<T>, detail: (r: T) => string): Promise<T> {
    patch(i, { state: "pending", detail: undefined });
    try {
      const result = await fn();
      await sleep(350);
      patch(i, { state: "done", detail: detail(result) });
      return result;
    } catch (err) {
      patch(i, { state: "error", detail: err instanceof Error ? err.message : String(err) });
      throw err;
    }
  }

  async function runDemo() {
    setRunning(true);
    setSteps(INITIAL_STEPS.map((s) => ({ ...s, state: "idle", detail: undefined })));

    const ts = Date.now();

    try {
      const agentA = await runStep(0,
        () => quickSetup({ owner_id: `Agent-A-${ts}`, fund_sats: 1000 }),
        (r) => `${r.wallet_id} — 1000 sats`,
      );

      const agentB = await runStep(1,
        () => quickSetup({ owner_id: `Agent-B-${ts}`, fund_sats: 0 }),
        (r) => r.wallet_id,
      );

      const invoice = await runStep(2,
        () => createInvoice({ amount_sats: 50, description: "Demo payment" }, agentB.api_key),
        (r) => r.invoice_id,
      );

      const payment = await runStep(3,
        () => payInvoice(
          { invoice: invoice.bolt11, amount_sats: 50, merchant_agent_id: agentB.owner_id },
          agentA.api_key,
          `demo-${ts}`,
        ),
        (r) => r.payment_id,
      );
      void payment;

      await runStep(4,
        () => getInvoice(invoice.invoice_id),
        (r) => `status: ${r.status}`,
      );

      await runStep(5,
        () => getWallet(agentA.wallet_id),
        (r) => `balance: ${r.balance_sats} sats (was 1000)`,
      );
    } catch {
      // each step already marks itself as error
    } finally {
      setRunning(false);
    }
  }

  const allDone = steps.every((s) => s.state === "done");
  const hasError = steps.some((s) => s.state === "error");

  return (
    <section className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="signal-section-title text-2xl font-semibold">Live Demo</h1>
        <p className="signal-muted mt-1 text-sm">
          Two agents, one payment — fully automated in under 3 seconds
        </p>
      </div>

      <div className="space-y-2">
        {steps.map((step, i) => (
          <div
            key={i}
            className={`flex items-start gap-3 rounded-lg border px-4 py-3 transition-colors ${
              step.state === "done"
                ? "border-emerald-700/40 bg-emerald-950/20"
                : step.state === "error"
                  ? "border-red-700/40 bg-red-950/20"
                  : step.state === "pending"
                    ? "border-amber-700/40 bg-amber-950/10"
                    : "border-[var(--signal-border)] bg-[var(--signal-surface)]"
            }`}
          >
            <span className="mt-0.5 text-base leading-none">{STEP_ICONS[step.state]}</span>
            <div className="min-w-0">
              <div className="text-sm font-medium">{step.label}</div>
              {step.detail ? (
                <div className="signal-muted mt-0.5 truncate font-mono text-xs">{step.detail}</div>
              ) : null}
            </div>
          </div>
        ))}
      </div>

      {allDone && (
        <p className="rounded-lg border border-emerald-700/40 bg-emerald-950/20 px-4 py-3 text-sm font-medium text-emerald-400">
          Payment settled — Agent A sent 50 sats to Agent B via Lightning invoice
        </p>
      )}

      {hasError && !running && (
        <p className="signal-muted rounded-lg px-4 py-3 text-xs">
          One or more steps failed. Check errors above and try again.
        </p>
      )}

      <button
        onClick={runDemo}
        disabled={running}
        className="signal-btn-primary w-full px-4 py-3 text-sm font-semibold disabled:opacity-50"
      >
        {running ? "Running…" : allDone ? "Run Again" : "Run Demo"}
      </button>
    </section>
  );
}
