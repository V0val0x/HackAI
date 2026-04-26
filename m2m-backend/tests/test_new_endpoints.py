from __future__ import annotations

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from fastapi.testclient import TestClient

from app.database import Base, get_db
from app.main import app as fastapi_app
from app.main import rate_limit_windows
import app.models  # noqa: F401

SQLALCHEMY_DATABASE_URL = "sqlite:///:memory:"

engine = create_engine(
    SQLALCHEMY_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base.metadata.create_all(bind=engine)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


fastapi_app.dependency_overrides[get_db] = override_get_db
client = TestClient(fastapi_app)


def setup_function() -> None:
    db = TestingSessionLocal()
    for table in reversed(Base.metadata.sorted_tables):
        db.execute(table.delete())
    db.commit()
    db.close()
    rate_limit_windows.clear()


# ─── GET /v1/wallets ─────────────────────────────────────────────────────────

def test_list_wallets_empty() -> None:
    resp = client.get("/v1/wallets")
    assert resp.status_code == 200
    assert resp.json() == []


def test_list_wallets_returns_all() -> None:
    client.post("/v1/wallets", json={"owner_id": "owner-alpha"})
    client.post("/v1/wallets", json={"owner_id": "owner-beta"})

    resp = client.get("/v1/wallets")
    assert resp.status_code == 200
    body = resp.json()
    assert len(body) >= 2
    owner_ids = [w["owner_id"] for w in body]
    assert "owner-alpha" in owner_ids
    assert "owner-beta" in owner_ids


# ─── POST /v1/setup ──────────────────────────────────────────────────────────

def test_quick_setup_returns_wallet_and_api_key() -> None:
    resp = client.post("/v1/setup", json={"owner_id": "demo"})
    assert resp.status_code == 201
    body = resp.json()
    assert body["wallet_id"].startswith("wal_")
    assert body["api_key"].startswith("sk_m2m_")
    assert body["owner_id"] == "demo"
    assert body["balance_sats"] == 1000
    assert body["tx_limit_sats"] == 500
    assert body["daily_limit_sats"] == 2000


def test_quick_setup_custom_limits() -> None:
    resp = client.post(
        "/v1/setup",
        json={"owner_id": "custom", "fund_sats": 500, "tx_limit_sats": 100, "daily_limit_sats": 800},
    )
    assert resp.status_code == 201
    body = resp.json()
    assert body["balance_sats"] == 500
    assert body["tx_limit_sats"] == 100
    assert body["daily_limit_sats"] == 800


def test_quick_setup_zero_balance() -> None:
    resp = client.post("/v1/setup", json={"owner_id": "zero-agent", "fund_sats": 0})
    assert resp.status_code == 201
    assert resp.json()["balance_sats"] == 0


# ─── helpers ────────────────────────────────────────────────────────────────

def _make_wallet(owner: str = "test-owner") -> dict:
    return client.post("/v1/wallets", json={"owner_id": owner}).json()


def _fund(wallet_id: str, sats: int) -> None:
    client.post(f"/v1/wallets/{wallet_id}/fund", json={"amount_sats": sats})


def _make_key(wallet_id: str, tx: int = 500, daily: int = 5000) -> dict:
    return client.post(
        "/v1/api-keys",
        json={"wallet_id": wallet_id, "tx_limit_sats": tx, "daily_limit_sats": daily},
    ).json()


# ─── POST /v1/invoices ───────────────────────────────────────────────────────

def test_create_invoice_returns_bolt11_and_id() -> None:
    wallet = _make_wallet("merchant-1")
    key = _make_key(wallet["wallet_id"])

    resp = client.post(
        "/v1/invoices",
        headers={"X-API-Key": key["api_key"]},
        json={"amount_sats": 100, "description": "Weather API", "expires_in_seconds": 3600},
    )

    assert resp.status_code == 201
    body = resp.json()
    assert body["invoice_id"].startswith("inv_")
    assert len(body["bolt11"]) > 10
    assert body["amount_sats"] == 100
    assert body["description"] == "Weather API"
    assert body["status"] == "pending"
    assert "expires_at" in body


def test_create_invoice_invalid_key_returns_401() -> None:
    resp = client.post(
        "/v1/invoices",
        headers={"X-API-Key": "sk_m2m_bad"},
        json={"amount_sats": 50, "description": "x", "expires_in_seconds": 60},
    )
    assert resp.status_code == 401


def test_pay_invoice_marks_invoice_as_paid() -> None:
    # merchant creates invoice
    merchant_wallet = _make_wallet("merchant-2")
    merchant_key = _make_key(merchant_wallet["wallet_id"])
    inv = client.post(
        "/v1/invoices",
        headers={"X-API-Key": merchant_key["api_key"]},
        json={"amount_sats": 80, "description": "Data feed", "expires_in_seconds": 3600},
    ).json()

    # buyer pays it
    buyer_wallet = _make_wallet("buyer-1")
    _fund(buyer_wallet["wallet_id"], 1000)
    buyer_key = _make_key(buyer_wallet["wallet_id"])

    paid = client.post(
        "/v1/invoices/pay",
        headers={"X-API-Key": buyer_key["api_key"], "Idempotency-Key": "pay-inv-1"},
        json={"invoice": inv["bolt11"], "amount_sats": 80, "merchant_agent_id": "merchant-2"},
    )
    assert paid.status_code == 200

    # invoice status updated
    status_resp = client.get(f"/v1/invoices/{inv['invoice_id']}")
    assert status_resp.status_code == 200
    assert status_resp.json()["status"] == "paid"

    buyer_state = client.get(f"/v1/wallets/{buyer_wallet['wallet_id']}")
    merchant_state = client.get(f"/v1/wallets/{merchant_wallet['wallet_id']}")
    assert buyer_state.status_code == 200
    assert merchant_state.status_code == 200
    assert buyer_state.json()["balance_sats"] == 920
    assert merchant_state.json()["balance_sats"] == 80


def test_get_invoice_not_found_returns_404() -> None:
    resp = client.get("/v1/invoices/inv_nonexistent")
    assert resp.status_code == 404


# ─── GET /v1/api-keys ────────────────────────────────────────────────────────

def test_list_api_keys_by_wallet_id() -> None:
    wallet = _make_wallet("owner-list")
    k1 = _make_key(wallet["wallet_id"], tx=100, daily=1000)
    _make_key(wallet["wallet_id"], tx=200, daily=2000)

    resp = client.get(
        f"/v1/api-keys?wallet_id={wallet['wallet_id']}",
        headers={"X-API-Key": k1["api_key"]},
    )
    assert resp.status_code == 200
    keys = resp.json()
    assert len(keys) == 2
    assert all(k["wallet_id"] == wallet["wallet_id"] for k in keys)
    # Phase 3: keys are masked, never echoed back in full.
    assert all("…" in k["api_key"] for k in keys)
    assert all(not k["api_key"].endswith("…") for k in keys)


def test_list_api_keys_requires_x_api_key() -> None:
    wallet = _make_wallet("owner-noauth")
    _make_key(wallet["wallet_id"])
    resp = client.get(f"/v1/api-keys?wallet_id={wallet['wallet_id']}")
    assert resp.status_code == 401


def test_list_api_keys_rejects_other_wallets_key() -> None:
    w1 = _make_wallet("owner-self")
    w2 = _make_wallet("owner-other")
    _make_key(w1["wallet_id"])
    other = _make_key(w2["wallet_id"])

    resp = client.get(
        f"/v1/api-keys?wallet_id={w1['wallet_id']}",
        headers={"X-API-Key": other["api_key"]},
    )
    assert resp.status_code == 401


# ─── DELETE /v1/api-keys/{key} ───────────────────────────────────────────────

def test_revoke_api_key_prevents_future_payments() -> None:
    wallet = _make_wallet("owner-revoke")
    _fund(wallet["wallet_id"], 1000)
    key = _make_key(wallet["wallet_id"])
    api_key = key["api_key"]

    revoke_resp = client.delete(f"/v1/api-keys/{api_key}", headers={"X-API-Key": api_key})
    assert revoke_resp.status_code == 200
    assert revoke_resp.json()["revoked"] is True

    pay_resp = client.post(
        "/v1/invoices/pay",
        headers={"X-API-Key": api_key, "Idempotency-Key": "after-revoke"},
        json={"invoice": "lnbc1test", "amount_sats": 10, "merchant_agent_id": "agent-x"},
    )
    assert pay_resp.status_code == 401


def test_revoke_unknown_key_returns_404() -> None:
    resp = client.delete("/v1/api-keys/sk_m2m_nonexistent")
    assert resp.status_code == 404


def test_update_api_key_limits_full_success() -> None:
    wallet = _make_wallet("owner-update")
    key = _make_key(wallet["wallet_id"], tx=100, daily=1000)

    resp = client.patch(
        f"/v1/api-keys/{key['api_key']}",
        headers={"X-API-Key": key["api_key"]},
        json={"tx_limit_sats": 250, "daily_limit_sats": 1800},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["tx_limit_sats"] == 250
    assert body["daily_limit_sats"] == 1800


def test_update_api_key_limits_partial_success() -> None:
    wallet = _make_wallet("owner-update-partial")
    key = _make_key(wallet["wallet_id"], tx=100, daily=1000)

    resp = client.patch(
        f"/v1/api-keys/{key['api_key']}",
        headers={"X-API-Key": key["api_key"]},
        json={"tx_limit_sats": 300},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["tx_limit_sats"] == 300
    assert body["daily_limit_sats"] == 1000


def test_update_api_key_limits_unknown_key_returns_404() -> None:
    resp = client.patch(
        "/v1/api-keys/sk_m2m_unknown",
        json={"tx_limit_sats": 200},
    )
    assert resp.status_code == 404


def test_update_api_key_limits_empty_payload_returns_400() -> None:
    wallet = _make_wallet("owner-update-empty")
    key = _make_key(wallet["wallet_id"], tx=100, daily=1000)

    resp = client.patch(
        f"/v1/api-keys/{key['api_key']}",
        headers={"X-API-Key": key["api_key"]},
        json={},
    )
    assert resp.status_code == 400


# ─── GET /v1/ledger?wallet_id= ───────────────────────────────────────────────

def test_ledger_filter_by_wallet_id() -> None:
    w1 = _make_wallet("ledger-a")
    _fund(w1["wallet_id"], 1000)
    k1 = _make_key(w1["wallet_id"])

    w2 = _make_wallet("ledger-b")
    _fund(w2["wallet_id"], 1000)
    k2 = _make_key(w2["wallet_id"])

    client.post(
        "/v1/invoices/pay",
        headers={"X-API-Key": k1["api_key"], "Idempotency-Key": "l1"},
        json={"invoice": "lnbc1w1", "amount_sats": 10, "merchant_agent_id": "m"},
    )
    client.post(
        "/v1/invoices/pay",
        headers={"X-API-Key": k2["api_key"], "Idempotency-Key": "l2"},
        json={"invoice": "lnbc1w2", "amount_sats": 20, "merchant_agent_id": "m"},
    )

    resp = client.get(f"/v1/ledger?wallet_id={w1['wallet_id']}")
    assert resp.status_code == 200
    entries = resp.json()
    assert len(entries) == 1
    assert entries[0]["wallet_id"] == w1["wallet_id"]


def test_ledger_no_filter_returns_all() -> None:
    w = _make_wallet("ledger-all")
    _fund(w["wallet_id"], 1000)
    k = _make_key(w["wallet_id"])

    for i in range(3):
        client.post(
            "/v1/invoices/pay",
            headers={"X-API-Key": k["api_key"], "Idempotency-Key": f"all-{i}"},
            json={"invoice": f"lnbc1all{i}", "amount_sats": 1, "merchant_agent_id": "m"},
        )

    resp = client.get("/v1/ledger")
    assert len(resp.json()) >= 3


# ─── POST /v1/admin/reset ────────────────────────────────────────────────────

def test_admin_reset_clears_all_demo_data(monkeypatch) -> None:
    monkeypatch.setenv("ADMIN_TOKEN", "test-reset-token")
    setup_resp = client.post(
        "/v1/setup",
        json={"owner_id": "to-be-wiped", "fund_sats": 200},
    )
    body = setup_resp.json()
    api_key = body["api_key"]

    invoice_resp = client.post(
        "/v1/invoices",
        headers={"X-API-Key": api_key},
        json={"amount_sats": 50, "description": "demo"},
    )
    bolt11 = invoice_resp.json()["bolt11"]

    client.post(
        "/v1/invoices/pay",
        headers={"X-API-Key": api_key, "Idempotency-Key": "wipe-test"},
        json={"invoice": bolt11, "amount_sats": 50, "merchant_agent_id": "merchant"},
    )

    assert client.get("/v1/wallets").json() != []
    assert client.get("/v1/ledger").json() != []

    reset_resp = client.post("/v1/admin/reset", headers={"X-Admin-Token": "test-reset-token"})
    assert reset_resp.status_code == 200
    payload = reset_resp.json()
    assert payload["reset"] is True
    cleared = payload["cleared"]
    assert cleared["wallets"] >= 1
    assert cleared["api_keys"] >= 1
    assert cleared["invoices"] >= 1
    assert cleared["ledger"] >= 1

    assert client.get("/v1/wallets").json() == []
    assert client.get("/v1/ledger").json() == []
