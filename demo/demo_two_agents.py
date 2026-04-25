#!/usr/bin/env python3
"""E2E demo: two AI agents transact through the M2M Payments Platform.

Agent A (buyer)  — purchases data from Agent B using its API key.
Agent B (seller) — verifies the preimage before delivering the data.

Run against a local server:
    uvicorn app.main:app --reload     # in m2m-backend/
    python demo/demo_two_agents.py    # in repo root
"""
from __future__ import annotations

import sys
import uuid

sys.path.insert(0, "m2m-backend")  # allow running from repo root

import httpx

BASE_URL = "http://localhost:8000"
http = httpx.Client(base_url=BASE_URL, timeout=10)


def log(msg: str) -> None:
    print(f"  {msg}")


def setup_agent(owner_id: str, fund_sats: int, tx_limit: int, daily_limit: int) -> tuple[str, str]:
    """Create wallet + fund it + issue an API key. Returns (wallet_id, api_key)."""
    wallet = http.post("/v1/wallets", json={"owner_id": owner_id}).json()
    wallet_id = wallet["wallet_id"]
    http.post(f"/v1/wallets/{wallet_id}/fund", json={"amount_sats": fund_sats})
    key_resp = http.post(
        "/v1/api-keys",
        json={
            "wallet_id": wallet_id,
            "tx_limit_sats": tx_limit,
            "daily_limit_sats": daily_limit,
        },
    ).json()
    return wallet_id, key_resp["api_key"]


def agent_b_generate_invoice(price_sats: int) -> str:
    """Agent B creates a Lightning invoice (stub: just a string)."""
    return f"lnbc{price_sats}n1stub_invoice_{uuid.uuid4().hex[:8]}"


def agent_b_deliver_data(preimage: str) -> str:
    """Agent B delivers the data after verifying the preimage is non-empty."""
    if not preimage:
        raise ValueError("No preimage – payment not proven")
    return "📊 analytics_report_2024.json"


def main() -> None:
    print("=" * 60)
    print("M2M Payments Demo — two agents transacting")
    print("=" * 60)

    # --- Onboarding ---
    print("\n[1] Onboarding Agent A (buyer)")
    wallet_a, key_a = setup_agent(
        owner_id="agent-buyer",
        fund_sats=1_000,
        tx_limit=500,
        daily_limit=800,
    )
    log(f"wallet_id : {wallet_a}")
    log(f"api_key   : {key_a[:20]}…")

    print("\n[2] Agent B generates invoice for analytics service (50 sats)")
    invoice = agent_b_generate_invoice(50)
    log(f"invoice: {invoice}")

    print("\n[3] Agent A pays via M2M Platform")
    idem_key = f"demo-{uuid.uuid4().hex[:8]}"
    resp = http.post(
        "/v1/invoices/pay",
        headers={"X-API-Key": key_a, "Idempotency-Key": idem_key},
        json={"invoice": invoice, "amount_sats": 50, "merchant_agent_id": "agent-b"},
    )
    if resp.status_code != 200:
        print(f"  ✗ Payment failed: {resp.json()}")
        return

    payment = resp.json()
    log(f"payment_id  : {payment['payment_id']}")
    log(f"status      : {payment['status']}")
    log(f"preimage    : {payment['preimage'][:16]}…")
    log(f"balance_left: {payment['remaining_balance_sats']} sats")

    print("\n[4] Agent B verifies preimage and delivers data")
    data = agent_b_deliver_data(payment["preimage"])
    log(f"received: {data}")

    print("\n[5] Idempotency — Agent A replays the same request")
    resp2 = http.post(
        "/v1/invoices/pay",
        headers={"X-API-Key": key_a, "Idempotency-Key": idem_key},
        json={"invoice": invoice, "amount_sats": 50, "merchant_agent_id": "agent-b"},
    )
    assert resp2.json()["payment_id"] == payment["payment_id"], "replay should return same ID"
    log(f"same payment_id returned ✓ (balance unchanged)")

    print("\n[6] Check final balance")
    wallet_info = http.get(f"/v1/wallets/{wallet_a}").json()
    log(f"balance_sats    : {wallet_info['balance_sats']}")
    log(f"spent_today_sats: {wallet_info['spent_today_sats']}")

    print("\n✅ Demo complete")


if __name__ == "__main__":
    main()
