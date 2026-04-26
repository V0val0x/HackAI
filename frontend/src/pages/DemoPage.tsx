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
  { label: "Check final balances (Agent A + Agent B)", state: "idle" }
];

function sleep(ms: number) {
  return new Promise((res) => setTimeout(res, ms));
}

export function DemoPage() {
  const [steps, setSteps] = useState<Step[]>(INITIAL_STEPS);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function setStep(i: number, patch: Partial<Step>) {
    setSteps((prev) => prev.map((s, idx) => (idx === i ? { ...s, ...patch } : s)));
  }

  async function runDemo() {
    setRunning(true);
    setError(null);
    setSteps(INITIAL_STEPS.map((s) => ({ ...s, state: "idle", detail: undefined })));

    const ts = Date.now();
    let agentA: any;
    let agentB: any;
    let invoice: any;

    try {
      setStep(0, { state: "pending" });
      agentA = await quickSetup({ owner_id: `Agent-A-${ts}`, fund_sats: 1000 });
      await sleep(250);
      setStep(0, { state: "done", detail: `${agentA.wallet_id} - 1000 sats` });

      setStep(1, { state: "pending" });
      agentB = await quickSetup({ owner_id: `Agent-B-${ts}`, fund_sats: 0 });
      await sleep(250);
      setStep(1, { state: "done", detail: agentB.wallet_id });

      setStep(2, { state: "pending" });
      invoice = await createInvoice({ amount_sats: 50, description: "Demo payment" }, agentB.api_key);
      await sleep(250);
      setStep(2, { state: "done", detail: invoice.invoice_id });

      setStep(3, { state: "pending" });
      const payment = await payInvoice(
        { invoice: invoice.bolt11, amount_sats: 50, merchant_agent_id: agentB.owner_id },
        agentA.api_key,
        `demo-${ts}`
      );
      await sleep(250);
      setStep(3, { state: "done", detail: payment.payment_id });

      setStep(4, { state: "pending" });
      const inv = await getInvoice(invoice.invoice_id);
      await sleep(250);
      setStep(4, { state: inv.status === "paid" ? "done" : "error", detail: `status: ${inv.status}` });

      setStep(5, { state: "pending" });
      const [walletA, walletB] = await Promise.all([getWallet(agentA.wallet_id), getWallet(agentB.wallet_id)]);
      await sleep(250);
      const finalOk = walletA.balance_sats === 950 && walletB.balance_sats === 50;
      setStep(5, {
        state: finalOk ? "done" : "error",
        detail: `A=${walletA.balance_sats} sats, B=${walletB.balance_sats} sats`
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Demo failed");
    } finally {
      setRunning(false);
    }
  }

  return (
    <section className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="signal-section-title text-2xl font-semibold">Live Demo</h1>
        <p className="signal-muted mt-1 text-sm">Automated 6-step agent payment flow</p>
      </div>

      {error ? <p className="signal-alert-error rounded-md p-3 text-sm">{error}</p> : null}

      <div className="space-y-3">
        {steps.map((step, i) => (
          <div key={i} className="signal-panel flex items-center gap-3 rounded-lg px-4 py-3">
            <span className="text-lg">
              {step.state === "idle" && "○"}
              {step.state === "pending" && "⏳"}
              {step.state === "done" && "✅"}
              {step.state === "error" && "❌"}
            </span>
            <div>
              <div className="text-sm font-medium">{step.label}</div>
              {step.detail ? <div className="signal-muted mt-0.5 font-mono text-xs">{step.detail}</div> : null}
            </div>
          </div>
        ))}
      </div>

      <button onClick={runDemo} disabled={running} className="signal-btn-primary w-full px-4 py-3 text-sm disabled:opacity-50">
        {running ? "Running..." : "Run Demo"}
      </button>
    </section>
  );
}
