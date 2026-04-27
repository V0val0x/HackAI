from __future__ import annotations

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from fastapi.testclient import TestClient

from app.database import Base, get_db
from app.main import app as fastapi_app
from app.main import rate_limit_windows
import app.models  # noqa: F401 — registers models with Base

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


def test_pay_invoice_happy_path() -> None:
    wallet = client.post("/v1/wallets", json={"owner_id": "dev-1"}).json()
    client.post(f"/v1/wallets/{wallet['wallet_id']}/fund", json={"amount_sats": 500})
    key = client.post(
        "/v1/api-keys",
        json={"wallet_id": wallet["wallet_id"], "tx_limit_sats": 200, "daily_limit_sats": 400},
    ).json()

    paid = client.post(
        "/v1/invoices/pay",
        headers={"X-API-Key": key["api_key"], "Idempotency-Key": "idem-1"},
        json={"invoice": "lnbc1test", "amount_sats": 150, "merchant_agent_id": "agent-b"},
    )

    assert paid.status_code == 200
    body = paid.json()
    assert body["status"] == "settled"
    assert body["remaining_balance_sats"] == 350


def test_tx_limit_exceeded() -> None:
    wallet = client.post("/v1/wallets", json={"owner_id": "dev-2"}).json()
    client.post(f"/v1/wallets/{wallet['wallet_id']}/fund", json={"amount_sats": 1000})
    key = client.post(
        "/v1/api-keys",
        json={"wallet_id": wallet["wallet_id"], "tx_limit_sats": 100, "daily_limit_sats": 1000},
    ).json()

    paid = client.post(
        "/v1/invoices/pay",
        headers={"X-API-Key": key["api_key"], "Idempotency-Key": "idem-2"},
        json={"invoice": "lnbc1test", "amount_sats": 150, "merchant_agent_id": "agent-b"},
    )

    assert paid.status_code == 403
    assert paid.json()["detail"] == "tx limit exceeded"


def test_daily_limit_exceeded() -> None:
    wallet = client.post("/v1/wallets", json={"owner_id": "dev-3"}).json()
    client.post(f"/v1/wallets/{wallet['wallet_id']}/fund", json={"amount_sats": 1000})
    key = client.post(
        "/v1/api-keys",
        json={"wallet_id": wallet["wallet_id"], "tx_limit_sats": 500, "daily_limit_sats": 300},
    ).json()

    first = client.post(
        "/v1/invoices/pay",
        headers={"X-API-Key": key["api_key"], "Idempotency-Key": "idem-3"},
        json={"invoice": "lnbc1test", "amount_sats": 200, "merchant_agent_id": "agent-b"},
    )
    assert first.status_code == 200

    second = client.post(
        "/v1/invoices/pay",
        headers={"X-API-Key": key["api_key"], "Idempotency-Key": "idem-4"},
        json={"invoice": "lnbc1test2", "amount_sats": 200, "merchant_agent_id": "agent-b"},
    )
    assert second.status_code == 403
    assert second.json()["detail"] == "daily limit exceeded"


def test_idempotent_replay_returns_same_payment_without_second_charge() -> None:
    wallet = client.post("/v1/wallets", json={"owner_id": "dev-4"}).json()
    client.post(f"/v1/wallets/{wallet['wallet_id']}/fund", json={"amount_sats": 1000})
    key = client.post(
        "/v1/api-keys",
        json={"wallet_id": wallet["wallet_id"], "tx_limit_sats": 500, "daily_limit_sats": 1000},
    ).json()

    payload = {"invoice": "lnbc1idem", "amount_sats": 250, "merchant_agent_id": "agent-c"}
    headers = {"X-API-Key": key["api_key"], "Idempotency-Key": "same-key"}

    first = client.post("/v1/invoices/pay", headers=headers, json=payload)
    second = client.post("/v1/invoices/pay", headers=headers, json=payload)

    assert first.status_code == 200
    assert second.status_code == 200
    assert first.json()["payment_id"] == second.json()["payment_id"]

    wallet_state = client.get(f"/v1/wallets/{wallet['wallet_id']}").json()
    assert wallet_state["balance_sats"] == 750


def test_idempotency_conflict_returns_409() -> None:
    wallet = client.post("/v1/wallets", json={"owner_id": "dev-5"}).json()
    client.post(f"/v1/wallets/{wallet['wallet_id']}/fund", json={"amount_sats": 1000})
    key = client.post(
        "/v1/api-keys",
        json={"wallet_id": wallet["wallet_id"], "tx_limit_sats": 500, "daily_limit_sats": 1000},
    ).json()

    headers = {"X-API-Key": key["api_key"], "Idempotency-Key": "conflict-key"}
    first = client.post(
        "/v1/invoices/pay",
        headers=headers,
        json={"invoice": "lnbc1abc", "amount_sats": 100, "merchant_agent_id": "agent-z"},
    )
    assert first.status_code == 200

    conflict = client.post(
        "/v1/invoices/pay",
        headers=headers,
        json={"invoice": "lnbc1abc", "amount_sats": 101, "merchant_agent_id": "agent-z"},
    )
    assert conflict.status_code == 409
    assert conflict.json()["detail"] == "idempotency key conflict"


def test_rate_limit_exceeded_returns_429() -> None:
    wallet = client.post("/v1/wallets", json={"owner_id": "dev-6"}).json()
    client.post(f"/v1/wallets/{wallet['wallet_id']}/fund", json={"amount_sats": 10_000})
    key = client.post(
        "/v1/api-keys",
        json={"wallet_id": wallet["wallet_id"], "tx_limit_sats": 500, "daily_limit_sats": 10_000},
    ).json()

    for idx in range(30):
        response = client.post(
            "/v1/invoices/pay",
            headers={"X-API-Key": key["api_key"], "Idempotency-Key": f"rate-{idx}"},
            json={"invoice": f"lnbc1rate{idx}", "amount_sats": 1, "merchant_agent_id": "agent-r"},
        )
        assert response.status_code == 200

    limited = client.post(
        "/v1/invoices/pay",
        headers={"X-API-Key": key["api_key"], "Idempotency-Key": "rate-over"},
        json={"invoice": "lnbc1rate_over", "amount_sats": 1, "merchant_agent_id": "agent-r"},
    )
    assert limited.status_code == 429
    assert limited.json()["detail"] == "rate limit exceeded"


def test_dashboard_returns_html() -> None:
    response = client.get("/dashboard")
    assert response.status_code == 200
    assert "text/html" in response.headers["content-type"]
    assert "M2M" in response.text


def test_dashboard_shows_wallet_data() -> None:
    client.post("/v1/wallets", json={"owner_id": "dash-owner"})
    response = client.get("/dashboard")
    assert "dash-owner" in response.text


# ─── Admin reset auth ────────────────────────────────────────────────────────

def test_admin_reset_requires_token(monkeypatch) -> None:
    # Phase 2: with no ADMIN_TOKEN env and a non-loopback caller, must reject.
    monkeypatch.delenv("ADMIN_TOKEN", raising=False)
    monkeypatch.setattr("app.main._is_loopback_request", lambda req: False)
    resp = client.post("/v1/admin/reset")
    assert resp.status_code == 401


def test_admin_reset_wrong_token(monkeypatch) -> None:
    monkeypatch.setenv("ADMIN_TOKEN", "demo-secret")
    monkeypatch.setattr("app.main._is_loopback_request", lambda req: False)
    resp = client.post("/v1/admin/reset", headers={"X-Admin-Token": "wrong"})
    assert resp.status_code == 401


def test_admin_reset_correct_token(monkeypatch) -> None:
    monkeypatch.setenv("ADMIN_TOKEN", "demo-secret")
    resp = client.post("/v1/admin/reset", headers={"X-Admin-Token": "demo-secret"})
    assert resp.status_code == 200
    assert resp.json()["reset"] is True


# ─── XSS prevention in /dashboard ───────────────────────────────────────────

def test_dashboard_escapes_xss_in_owner_id() -> None:
    client.post("/v1/wallets", json={"owner_id": "<script>alert(1)</script>"})
    resp = client.get("/dashboard")
    assert resp.status_code == 200
    assert "<script>alert(1)</script>" not in resp.text
    assert "&lt;script&gt;" in resp.text


def test_dashboard_escapes_merchant_id_in_ledger() -> None:
    setup = client.post("/v1/setup", json={"owner_id": "xss-test", "fund_sats": 1000}).json()
    api_key = setup["api_key"]
    inv = client.post(
        "/v1/invoices",
        json={"amount_sats": 10, "description": "test"},
        headers={"X-API-Key": api_key},
    ).json()
    client.post(
        "/v1/invoices/pay",
        json={"invoice": inv["bolt11"], "amount_sats": 10, "merchant_agent_id": "<img src=x onerror=alert(1)>"},
        headers={"X-API-Key": api_key, "Idempotency-Key": "xss-test-01"},
    )
    resp = client.get("/dashboard")
    assert "<img src=x" not in resp.text
    assert "&lt;img" in resp.text


# ─── API key auth on DELETE / PATCH ─────────────────────────────────────────

def test_revoke_requires_matching_api_key() -> None:
    setup = client.post("/v1/setup", json={"owner_id": "auth-test", "fund_sats": 0}).json()
    api_key = setup["api_key"]
    resp = client.delete(f"/v1/api-keys/{api_key}")
    assert resp.status_code == 401


def test_revoke_with_correct_api_key() -> None:
    setup = client.post("/v1/setup", json={"owner_id": "auth-test-2", "fund_sats": 0}).json()
    api_key = setup["api_key"]
    resp = client.delete(f"/v1/api-keys/{api_key}", headers={"X-API-Key": api_key})
    assert resp.status_code == 200
    assert resp.json()["revoked"] is True


def test_patch_limits_requires_matching_api_key() -> None:
    setup = client.post("/v1/setup", json={"owner_id": "patch-test", "fund_sats": 0}).json()
    api_key = setup["api_key"]
    resp = client.patch(f"/v1/api-keys/{api_key}", json={"tx_limit_sats": 9999})
    assert resp.status_code == 401

# ─── Phase 2: loopback + stub bypass ─────────────────────────────────────────

def test_admin_reset_loopback_stub_no_token(monkeypatch) -> None:
    # Loopback caller + LIGHTNING_BACKEND=stub => bypass even without token.
    monkeypatch.delenv("ADMIN_TOKEN", raising=False)
    monkeypatch.setenv("LIGHTNING_BACKEND", "stub")
    monkeypatch.setattr("app.main._is_loopback_request", lambda req: True)
    resp = client.post("/v1/admin/reset")
    assert resp.status_code == 200
    assert resp.json()["reset"] is True


def test_admin_reset_loopback_lnbits_no_token(monkeypatch) -> None:
    # Loopback caller but real LN backend => still requires token.
    monkeypatch.delenv("ADMIN_TOKEN", raising=False)
    monkeypatch.setenv("LIGHTNING_BACKEND", "lnbits")
    monkeypatch.setattr("app.main._is_loopback_request", lambda req: True)
    resp = client.post("/v1/admin/reset")
    assert resp.status_code == 401


def test_admin_reset_non_loopback_no_token(monkeypatch) -> None:
    # Non-loopback caller, stub backend, no token => still rejected.
    monkeypatch.delenv("ADMIN_TOKEN", raising=False)
    monkeypatch.setenv("LIGHTNING_BACKEND", "stub")
    monkeypatch.setattr("app.main._is_loopback_request", lambda req: False)
    resp = client.post("/v1/admin/reset")
    assert resp.status_code == 401


def test_admin_reset_any_host_with_valid_token(monkeypatch) -> None:
    # Any host with a valid token must always succeed.
    monkeypatch.setenv("ADMIN_TOKEN", "release-secret")
    monkeypatch.setattr("app.main._is_loopback_request", lambda req: False)
    resp = client.post("/v1/admin/reset", headers={"X-Admin-Token": "release-secret"})
    assert resp.status_code == 200


def test_admin_reset_any_host_with_bad_token(monkeypatch) -> None:
    monkeypatch.setenv("ADMIN_TOKEN", "release-secret")
    monkeypatch.setattr("app.main._is_loopback_request", lambda req: False)
    resp = client.post("/v1/admin/reset", headers={"X-Admin-Token": "nope"})
    assert resp.status_code == 401

# ─── Phase 3: fund admin gate ────────────────────────────────────────────────

def test_fund_wallet_stub_no_token_ok(monkeypatch) -> None:
    monkeypatch.setenv("LIGHTNING_BACKEND", "stub")
    w = client.post("/v1/wallets", json={"owner_id": "fund-stub"}).json()
    resp = client.post(f"/v1/wallets/{w['wallet_id']}/fund", json={"amount_sats": 100})
    assert resp.status_code == 200


def test_fund_wallet_lnbits_requires_admin_token(monkeypatch) -> None:
    monkeypatch.setenv("LIGHTNING_BACKEND", "lnbits")
    monkeypatch.setenv("ADMIN_TOKEN", "release-secret")
    w = client.post("/v1/wallets", json={"owner_id": "fund-real"}).json()

    resp = client.post(f"/v1/wallets/{w['wallet_id']}/fund", json={"amount_sats": 100})
    assert resp.status_code == 401

    resp = client.post(
        f"/v1/wallets/{w['wallet_id']}/fund",
        headers={"X-Admin-Token": "release-secret"},
        json={"amount_sats": 100},
    )
    assert resp.status_code == 200


# ─── Phase 3: per-IP rate limit on /v1/setup and /v1/wallets ───────────────

def test_create_wallet_per_ip_rate_limit() -> None:
    from app.main import rate_limit_windows, RATE_LIMIT_PER_MINUTE
    rate_limit_windows.clear()
    last_status = None
    rejected_at = None
    for i in range(RATE_LIMIT_PER_MINUTE + 5):
        resp = client.post("/v1/wallets", json={"owner_id": f"ip-spam-{i}"})
        last_status = resp.status_code
        if resp.status_code == 429:
            rejected_at = i
            break
    assert rejected_at is not None, "expected 429 after exceeding RATE_LIMIT_PER_MINUTE"
    assert rejected_at >= RATE_LIMIT_PER_MINUTE
    rate_limit_windows.clear()


def test_setup_per_ip_rate_limit_independent_of_wallets() -> None:
    from app.main import rate_limit_windows, RATE_LIMIT_PER_MINUTE
    rate_limit_windows.clear()
    rejected_at = None
    for i in range(RATE_LIMIT_PER_MINUTE + 5):
        resp = client.post("/v1/setup", json={"owner_id": f"setup-spam-{i}"})
        if resp.status_code == 429:
            rejected_at = i
            break
    assert rejected_at is not None
    rate_limit_windows.clear()

# ─── Phase 4: BOLT-11 validation ─────────────────────────────────────────────

VALID_BOLT11 = (
    "lnbc25u1p57uftnpp5qqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqypqdq8w3jhxa"
    "qsp5zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zygs606w5q3p7yhfu4zcl0fq920"
    "yt8xq5d49qtacvzltck77c7u4fcvht9mlcd6tctyha9agml39prudsadh5h0l33ykjpxyke2twjqe5l"
    "qpfjp2h9"
)


def test_pay_invoice_rejects_non_bolt11_string() -> None:
    setup = client.post("/v1/setup", json={"owner_id": "v-bad", "fund_sats": 200}).json()
    resp = client.post(
        "/v1/invoices/pay",
        headers={"X-API-Key": setup["api_key"], "Idempotency-Key": "v-bad-1"},
        json={"invoice": "<script>alert(1)</script>", "amount_sats": 1, "merchant_agent_id": "m"},
    )
    assert resp.status_code == 422


def test_pay_invoice_rejects_random_garbage() -> None:
    setup = client.post("/v1/setup", json={"owner_id": "v-bad-2", "fund_sats": 200}).json()
    resp = client.post(
        "/v1/invoices/pay",
        headers={"X-API-Key": setup["api_key"], "Idempotency-Key": "v-bad-2"},
        json={"invoice": "not-a-bolt11", "amount_sats": 1, "merchant_agent_id": "m"},
    )
    assert resp.status_code == 422


def test_pay_invoice_accepts_real_bolt11_test_vector() -> None:
    setup = client.post("/v1/setup", json={"owner_id": "v-good", "fund_sats": 1000}).json()
    resp = client.post(
        "/v1/invoices/pay",
        headers={"X-API-Key": setup["api_key"], "Idempotency-Key": "v-good-1"},
        json={
            "invoice": VALID_BOLT11,
            "amount_sats": 1,
            "merchant_agent_id": "m",
        },
    )
    # Stub adapter accepts the invoice, validator approves -> settled.
    assert resp.status_code == 200


def test_pay_invoice_generic_502_on_upstream_lightning_error(monkeypatch) -> None:
    setup = client.post("/v1/setup", json={"owner_id": "v-fail", "fund_sats": 1000}).json()

    def _raise(*_a, **_kw):
        raise RuntimeError("Detailed upstream timeout 12345")

    monkeypatch.setattr("app.main.lightning.pay_invoice", _raise)
    resp = client.post(
        "/v1/invoices/pay",
        headers={"X-API-Key": setup["api_key"], "Idempotency-Key": "v-fail-1"},
        json={
            "invoice": "lnbc1stub_abc",
            "amount_sats": 1,
            "merchant_agent_id": "m",
        },
    )
    assert resp.status_code == 502
    assert resp.json() == {"detail": "upstream lightning error"}

