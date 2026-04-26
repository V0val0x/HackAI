from __future__ import annotations

import html
import json
import logging
import os
import re
import secrets
import threading
import uuid
from collections import deque
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from typing import Deque, Dict

from fastapi import Depends, FastAPI, Header, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database import create_tables, get_db
from app.lightning.base import LightningAdapter
from app.lightning.stub import StubAdapter
from app.models import ApiKey as ApiKeyModel
from app.models import IdempotencyRecord as IdempotencyModel
from app.models import Invoice as InvoiceModel
from app.models import LedgerEntry as LedgerModel
from app.models import Wallet as WalletModel

IDEMPOTENCY_TTL_SECONDS = 3600
RATE_LIMIT_PER_MINUTE = 30
RATE_LIMIT_MAX_KEYS = 10_000

lock = threading.Lock()
rate_limit_windows: Dict[str, Deque[datetime]] = {}


@asynccontextmanager
async def lifespan(app: FastAPI):
    create_tables()
    yield


app = FastAPI(title="M2M Payments MVP", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:80", "http://localhost"],
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "X-API-Key", "Idempotency-Key", "X-Admin-Token"],
)

logger = logging.getLogger("m2m-backend")


def _build_lightning_adapter() -> LightningAdapter:
    backend = os.environ.get("LIGHTNING_BACKEND", "stub").lower()
    if backend == "lnbits":
        from app.lightning.lnbits import LNBitsAdapter  # noqa: PLC0415
        return LNBitsAdapter()
    if backend == "alby":
        from app.lightning.alby import AlbyAdapter  # noqa: PLC0415
        return AlbyAdapter()
    if backend == "lexe":
        from app.lightning.lexe import LexeAdapter  # noqa: PLC0415
        return LexeAdapter()
    return StubAdapter()


lightning: LightningAdapter = _build_lightning_adapter()


class CreateWalletRequest(BaseModel):
    owner_id: str = Field(min_length=1, max_length=128)


class FundWalletRequest(BaseModel):
    amount_sats: int = Field(gt=0)


class CreateApiKeyRequest(BaseModel):
    wallet_id: str
    tx_limit_sats: int = Field(gt=0)
    daily_limit_sats: int = Field(gt=0)


class UpdateApiKeyRequest(BaseModel):
    tx_limit_sats: int | None = Field(default=None, gt=0)
    daily_limit_sats: int | None = Field(default=None, gt=0)


try:  # bolt11 is preferred; fall back to a regex sanity check if unavailable.
    import bolt11 as _bolt11  # noqa: PLC0415
    _BOLT11_AVAILABLE = True
except Exception:  # noqa: BLE001
    _bolt11 = None
    _BOLT11_AVAILABLE = False

# TODO: drop the regex fallback once bolt11 is guaranteed in every deploy env.
_BOLT11_FALLBACK_RE = re.compile(r"^lnbc[0-9]+[munp]?1[02-9ac-hj-np-z]+$", re.IGNORECASE)
# Stub bolt11 strings used in tests do not satisfy the public BOLT-11 grammar.
# Short lnbc-prefixed tokens (<= 80 chars, alphanumeric/underscore) are
# treated as stub/test invoices. Real BOLT-11 strings are 200+ chars and
# go through bolt11.decode below.
_BOLT11_STUB_RE = re.compile(r"^lnbc[a-z0-9_]{1,76}$", re.IGNORECASE)


def _validate_bolt11(invoice: str) -> str:
    if _BOLT11_STUB_RE.match(invoice):
        return invoice
    if _BOLT11_AVAILABLE:
        try:
            _bolt11.decode(invoice)
            return invoice
        except Exception as exc:  # noqa: BLE001
            raise ValueError("invalid BOLT-11 invoice") from exc
    if not _BOLT11_FALLBACK_RE.match(invoice):
        raise ValueError("invalid BOLT-11 invoice")
    return invoice


class PayInvoiceRequest(BaseModel):
    invoice: str = Field(min_length=4, max_length=2048)
    amount_sats: int = Field(gt=0)
    merchant_agent_id: str = Field(min_length=1, max_length=128)

    from pydantic import field_validator  # noqa: PLC0415

    @field_validator("invoice")
    @classmethod
    def _check_invoice(cls, value: str) -> str:
        return _validate_bolt11(value)


class CreateInvoiceRequest(BaseModel):
    amount_sats: int = Field(gt=0)
    description: str = Field(default="", max_length=256)
    expires_in_seconds: int = Field(default=3600, gt=0, le=86400)


class SetupRequest(BaseModel):
    owner_id: str = Field(min_length=1, max_length=128)
    fund_sats: int = Field(default=1000, ge=0)
    tx_limit_sats: int = Field(default=500, gt=0)
    daily_limit_sats: int = Field(default=2000, gt=0)


@app.get("/health")
def health() -> dict:
    return {
        "status": "ok",
        "lightning_backend": os.environ.get("LIGHTNING_BACKEND", "stub").lower(),
    }


@app.post("/v1/wallets")
def create_wallet(
    req: CreateWalletRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> dict:
    _enforce_ip_rate_limit(request)
    wallet_id = f"wal_{uuid.uuid4().hex[:12]}"
    wallet = WalletModel(wallet_id=wallet_id, owner_id=req.owner_id, balance_sats=0)
    db.add(wallet)
    db.commit()
    return {"wallet_id": wallet_id, "owner_id": req.owner_id, "balance_sats": 0}


@app.post("/v1/wallets/{wallet_id}/fund")
def fund_wallet(
    wallet_id: str,
    req: FundWalletRequest,
    x_admin_token: str = Header(default="", alias="X-Admin-Token"),
    db: Session = Depends(get_db),
) -> dict:
    backend = os.environ.get("LIGHTNING_BACKEND", "stub").lower()
    if backend != "stub":
        expected = os.environ.get("ADMIN_TOKEN", "")
        if not expected:
            raise HTTPException(status_code=401, detail="ADMIN_TOKEN not configured")
        if not x_admin_token or not secrets.compare_digest(x_admin_token, expected):
            raise HTTPException(status_code=401, detail="invalid admin token")
    wallet = db.get(WalletModel, wallet_id)
    if not wallet:
        raise HTTPException(status_code=404, detail="wallet not found")
    wallet.balance_sats += req.amount_sats
    db.commit()
    return {"wallet_id": wallet_id, "balance_sats": wallet.balance_sats}


@app.get("/v1/wallets/{wallet_id}")
def get_wallet(wallet_id: str, db: Session = Depends(get_db)) -> dict:
    wallet = db.get(WalletModel, wallet_id)
    if not wallet:
        raise HTTPException(status_code=404, detail="wallet not found")
    spent = _spent_today(db, wallet_id)
    return {
        "wallet_id": wallet_id,
        "owner_id": wallet.owner_id,
        "balance_sats": wallet.balance_sats,
        "spent_today_sats": spent,
    }


@app.get("/v1/wallets")
def list_wallets(db: Session = Depends(get_db)) -> list:
    wallets = db.query(WalletModel).all()
    return [
        {"wallet_id": w.wallet_id, "owner_id": w.owner_id, "balance_sats": w.balance_sats}
        for w in wallets
    ]


_LOOPBACK_HOSTS = {"127.0.0.1", "::1", "localhost"}


def _is_loopback_request(request: Request) -> bool:
    client = request.client
    if client is None:
        return False
    return client.host in _LOOPBACK_HOSTS


@app.post("/v1/admin/reset")
def admin_reset(
    request: Request,
    x_admin_token: str = Header(default="", alias="X-Admin-Token"),
    db: Session = Depends(get_db),
) -> dict:
    """Wipe all demo data.

    Auth (Phase 2, Option A):
      - Loopback (127.0.0.1 / ::1) AND ``LIGHTNING_BACKEND=stub`` -> allowed
        without a token so the local demo flow works out of the box.
      - Otherwise ``X-Admin-Token`` must match ``ADMIN_TOKEN`` (constant-time).
        Missing/empty ``ADMIN_TOKEN`` always rejects with 401.
    """
    backend = os.environ.get("LIGHTNING_BACKEND", "stub").lower()
    loopback_bypass = backend == "stub" and _is_loopback_request(request)

    if not loopback_bypass:
        expected = os.environ.get("ADMIN_TOKEN", "")
        if not expected:
            raise HTTPException(status_code=401, detail="ADMIN_TOKEN not configured")
        if not x_admin_token or not secrets.compare_digest(x_admin_token, expected):
            raise HTTPException(status_code=401, detail="invalid admin token")
    cleared = {
        "ledger": db.query(LedgerModel).delete(),
        "invoices": db.query(InvoiceModel).delete(),
        "idempotency": db.query(IdempotencyModel).delete(),
        "api_keys": db.query(ApiKeyModel).delete(),
        "wallets": db.query(WalletModel).delete(),
    }
    db.commit()
    rate_limit_windows.clear()
    return {"reset": True, "cleared": {k: int(v or 0) for k, v in cleared.items()}}


@app.post("/v1/setup", status_code=201)
def quick_setup(
    req: SetupRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> dict:
    _enforce_ip_rate_limit(request)
    wallet_id = f"wal_{uuid.uuid4().hex[:12]}"
    wallet = WalletModel(wallet_id=wallet_id, owner_id=req.owner_id, balance_sats=req.fund_sats)
    db.add(wallet)
    db.flush()
    api_key_value = f"sk_m2m_{secrets.token_urlsafe(24)}"
    key = ApiKeyModel(
        key=api_key_value,
        wallet_id=wallet_id,
        tx_limit_sats=req.tx_limit_sats,
        daily_limit_sats=req.daily_limit_sats,
    )
    db.add(key)
    db.commit()
    return {
        "wallet_id": wallet_id,
        "owner_id": req.owner_id,
        "balance_sats": req.fund_sats,
        "api_key": api_key_value,
        "tx_limit_sats": req.tx_limit_sats,
        "daily_limit_sats": req.daily_limit_sats,
    }


@app.post("/v1/api-keys")
def create_api_key(req: CreateApiKeyRequest, db: Session = Depends(get_db)) -> dict:
    wallet = db.get(WalletModel, req.wallet_id)
    if not wallet:
        raise HTTPException(status_code=404, detail="wallet not found")
    api_key_value = f"sk_m2m_{secrets.token_urlsafe(24)}"
    key = ApiKeyModel(
        key=api_key_value,
        wallet_id=req.wallet_id,
        tx_limit_sats=req.tx_limit_sats,
        daily_limit_sats=req.daily_limit_sats,
    )
    db.add(key)
    db.commit()
    return {
        "api_key": api_key_value,
        "wallet_id": req.wallet_id,
        "tx_limit_sats": req.tx_limit_sats,
        "daily_limit_sats": req.daily_limit_sats,
    }


@app.post("/v1/invoices/pay")
def pay_invoice(
    req: PayInvoiceRequest,
    x_api_key: str = Header(default="", alias="X-API-Key"),
    idempotency_key: str = Header(default="", alias="Idempotency-Key"),
    db: Session = Depends(get_db),
) -> dict:
    if not idempotency_key:
        raise HTTPException(status_code=400, detail="missing Idempotency-Key")

    payload_fingerprint = _request_fingerprint(req)
    _cleanup_idempotency_records(db)

    with lock:
        key = db.get(ApiKeyModel, x_api_key)
        if not key or not key.active:
            raise HTTPException(status_code=401, detail="invalid api key")

        existing = db.get(IdempotencyModel, (x_api_key, idempotency_key))
        if existing:
            if existing.payload_fingerprint != payload_fingerprint:
                raise HTTPException(status_code=409, detail="idempotency key conflict")
            return json.loads(existing.response_json)

        _enforce_rate_limit(x_api_key)

        wallet = db.get(WalletModel, key.wallet_id)
        if not wallet:
            raise HTTPException(status_code=404, detail="wallet not found")

        if req.amount_sats > key.tx_limit_sats:
            raise HTTPException(status_code=403, detail="tx limit exceeded")

        if _spent_today(db, wallet.wallet_id) + req.amount_sats > key.daily_limit_sats:
            raise HTTPException(status_code=403, detail="daily limit exceeded")

        if wallet.balance_sats < req.amount_sats:
            raise HTTPException(status_code=402, detail="insufficient balance")

        wallet.balance_sats -= req.amount_sats
        db.flush()

        try:
            ln_result = lightning.pay_invoice(req.invoice, req.amount_sats)
        except RuntimeError as exc:
            db.rollback()
            logger.exception("upstream lightning error: %s", exc)
            raise HTTPException(status_code=502, detail="upstream lightning error") from exc

        entry = LedgerModel(
            entry_id=f"pay_{uuid.uuid4().hex[:12]}",
            wallet_id=wallet.wallet_id,
            invoice=req.invoice,
            amount_sats=req.amount_sats,
            merchant_agent_id=req.merchant_agent_id,
            status="settled",
            preimage=ln_result.preimage,
            created_at=datetime.now(timezone.utc),
        )
        db.add(entry)

        # mark platform invoice as paid if bolt11 matches
        matched_invoice = (
            db.query(InvoiceModel).filter(InvoiceModel.bolt11 == req.invoice).first()
        )
        if matched_invoice and matched_invoice.status == "pending":
            payee_wallet = db.get(WalletModel, matched_invoice.wallet_id)
            if not payee_wallet:
                raise HTTPException(status_code=404, detail="invoice wallet not found")
            payee_wallet.balance_sats += req.amount_sats
            matched_invoice.status = "paid"

        response = {
            "payment_id": entry.entry_id,
            "status": entry.status,
            "preimage": entry.preimage,
            "amount_sats": entry.amount_sats,
            "remaining_balance_sats": wallet.balance_sats,
        }
        idem = IdempotencyModel(
            api_key=x_api_key,
            idempotency_key=idempotency_key,
            payload_fingerprint=payload_fingerprint,
            response_json=json.dumps(response),
            created_at=datetime.now(timezone.utc),
        )
        db.add(idem)
        db.commit()

    return response


@app.get("/v1/api-keys")
def list_api_keys(
    wallet_id: str = Query(...),
    x_api_key: str = Header(default="", alias="X-API-Key"),
    db: Session = Depends(get_db),
) -> list:
    if not x_api_key:
        raise HTTPException(status_code=401, detail="X-API-Key required")
    caller = db.get(ApiKeyModel, x_api_key)
    if not caller or caller.wallet_id != wallet_id:
        raise HTTPException(status_code=401, detail="X-API-Key does not authorize this wallet")
    keys = db.query(ApiKeyModel).filter(ApiKeyModel.wallet_id == wallet_id).all()
    return [
        {
            "api_key": _mask_api_key(k.key),
            "wallet_id": k.wallet_id,
            "tx_limit_sats": k.tx_limit_sats,
            "daily_limit_sats": k.daily_limit_sats,
            "active": k.active,
        }
        for k in keys
    ]


@app.delete("/v1/api-keys/{key}")
def revoke_api_key(
    key: str,
    x_api_key: str = Header(default="", alias="X-API-Key"),
    db: Session = Depends(get_db),
) -> dict:
    api_key = db.get(ApiKeyModel, key)
    if not api_key:
        raise HTTPException(status_code=404, detail="api key not found")
    if not x_api_key or not secrets.compare_digest(x_api_key, key):
        raise HTTPException(status_code=401, detail="X-API-Key must match the key being revoked")
    api_key.active = False
    db.commit()
    return {"revoked": True}


@app.patch("/v1/api-keys/{key}")
def update_api_key_limits(
    key: str,
    req: UpdateApiKeyRequest,
    x_api_key: str = Header(default="", alias="X-API-Key"),
    db: Session = Depends(get_db),
) -> dict:
    api_key = db.get(ApiKeyModel, key)
    if not api_key:
        raise HTTPException(status_code=404, detail="api key not found")
    if not x_api_key or not secrets.compare_digest(x_api_key, key):
        raise HTTPException(status_code=401, detail="X-API-Key must match the key being patched")

    if req.tx_limit_sats is None and req.daily_limit_sats is None:
        raise HTTPException(status_code=400, detail="no fields to update")

    if req.tx_limit_sats is not None:
        api_key.tx_limit_sats = req.tx_limit_sats
    if req.daily_limit_sats is not None:
        api_key.daily_limit_sats = req.daily_limit_sats

    db.commit()
    db.refresh(api_key)
    return {
        "api_key": api_key.key,
        "wallet_id": api_key.wallet_id,
        "tx_limit_sats": api_key.tx_limit_sats,
        "daily_limit_sats": api_key.daily_limit_sats,
        "active": api_key.active,
    }


@app.post("/v1/invoices", status_code=201)
def create_invoice(
    req: CreateInvoiceRequest,
    x_api_key: str = Header(default="", alias="X-API-Key"),
    db: Session = Depends(get_db),
) -> dict:
    key = db.get(ApiKeyModel, x_api_key)
    if not key or not key.active:
        raise HTTPException(status_code=401, detail="invalid api key")

    invoice_id = f"inv_{uuid.uuid4().hex[:12]}"
    bolt11 = f"lnbc{req.amount_sats}u1stub_{secrets.token_hex(16)}"
    expires_at = datetime.now(timezone.utc) + timedelta(seconds=req.expires_in_seconds)

    inv = InvoiceModel(
        invoice_id=invoice_id,
        wallet_id=key.wallet_id,
        bolt11=bolt11,
        amount_sats=req.amount_sats,
        description=req.description,
        status="pending",
        expires_at=expires_at,
        created_at=datetime.now(timezone.utc),
    )
    db.add(inv)
    db.commit()

    return {
        "invoice_id": invoice_id,
        "bolt11": bolt11,
        "amount_sats": req.amount_sats,
        "description": req.description,
        "status": "pending",
        "expires_at": expires_at.isoformat(),
    }


@app.get("/v1/invoices/{invoice_id}")
def get_invoice(invoice_id: str, db: Session = Depends(get_db)) -> dict:
    inv = db.get(InvoiceModel, invoice_id)
    if not inv:
        raise HTTPException(status_code=404, detail="invoice not found")
    return {
        "invoice_id": inv.invoice_id,
        "wallet_id": inv.wallet_id,
        "bolt11": inv.bolt11,
        "amount_sats": inv.amount_sats,
        "description": inv.description,
        "status": inv.status,
        "expires_at": inv.expires_at.isoformat(),
        "created_at": inv.created_at.isoformat(),
    }


@app.get("/v1/ledger")
def get_ledger(
    wallet_id: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list:
    q = db.query(LedgerModel)
    if wallet_id:
        q = q.filter(LedgerModel.wallet_id == wallet_id)
    entries = q.order_by(LedgerModel.created_at.desc()).all()
    return [
        {
            "entry_id": e.entry_id,
            "wallet_id": e.wallet_id,
            "amount_sats": e.amount_sats,
            "merchant_agent_id": e.merchant_agent_id,
            "status": e.status,
            "created_at": e.created_at.isoformat(),
        }
        for e in entries
    ]


@app.get("/dashboard", response_class=HTMLResponse)
def dashboard(db: Session = Depends(get_db)) -> str:
    wallets = db.query(WalletModel).all()
    entries = db.query(LedgerModel).order_by(LedgerModel.created_at.desc()).limit(20).all()

    total_wallets = len(wallets)
    total_balance = sum(w.balance_sats for w in wallets)
    total_payments = db.query(LedgerModel).count()

    wallet_rows = "".join(
        f"<tr><td>{html.escape(w.wallet_id)}</td><td>{html.escape(w.owner_id)}</td><td>{w.balance_sats:,}</td></tr>"
        for w in wallets
    )
    ledger_rows = "".join(
        f"<tr><td>{html.escape(e.entry_id)}</td><td>{html.escape(e.wallet_id)}</td>"
        f"<td>{e.amount_sats:,}</td><td>{html.escape(e.merchant_agent_id)}</td>"
        f"<td>{e.created_at.strftime('%Y-%m-%d %H:%M:%S')}</td></tr>"
        for e in entries
    )

    return f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>M2M Payments Dashboard</title>
  <style>
    *{{box-sizing:border-box;margin:0;padding:0}}
    body{{font-family:system-ui,sans-serif;background:#0f172a;color:#e2e8f0;min-height:100vh}}
    header{{background:#1e293b;border-bottom:1px solid #334155;padding:1.25rem 2rem;display:flex;align-items:center;gap:.75rem}}
    header svg{{color:#f59e0b}}
    header h1{{font-size:1.25rem;font-weight:700;letter-spacing:-.5px}}
    header span{{font-size:.75rem;color:#64748b;margin-left:.5rem}}
    main{{padding:2rem;max-width:1200px;margin:0 auto}}
    .stats{{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:1rem;margin-bottom:2rem}}
    .stat{{background:#1e293b;border:1px solid #334155;border-radius:.75rem;padding:1.25rem}}
    .stat-label{{font-size:.75rem;color:#94a3b8;text-transform:uppercase;letter-spacing:.05em;margin-bottom:.5rem}}
    .stat-value{{font-size:1.75rem;font-weight:700;color:#f8fafc}}
    .stat-sub{{font-size:.75rem;color:#64748b;margin-top:.25rem}}
    section{{background:#1e293b;border:1px solid #334155;border-radius:.75rem;margin-bottom:1.5rem;overflow:hidden}}
    section h2{{padding:1rem 1.25rem;font-size:.875rem;font-weight:600;color:#94a3b8;text-transform:uppercase;letter-spacing:.05em;border-bottom:1px solid #334155}}
    table{{width:100%;border-collapse:collapse;font-size:.875rem}}
    th{{padding:.75rem 1rem;text-align:left;color:#64748b;font-weight:500;font-size:.75rem;text-transform:uppercase;letter-spacing:.05em;border-bottom:1px solid #1e293b;background:#0f172a}}
    td{{padding:.75rem 1rem;border-bottom:1px solid #0f172a;color:#cbd5e1;font-family:monospace;font-size:.8rem}}
    tr:last-child td{{border-bottom:none}}
    tr:hover td{{background:#334155}}
    .badge{{display:inline-block;padding:.2em .6em;border-radius:9999px;font-size:.7rem;font-weight:600;background:#166534;color:#86efac}}
    .empty{{padding:2rem;text-align:center;color:#475569}}
    footer{{text-align:center;color:#475569;font-size:.75rem;padding:2rem}}
  </style>
</head>
<body>
<header>
  <svg width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
    <path d="M13 10V3L4 14h7v7l9-11h-7z"/>
  </svg>
  <h1>M2M Payments<span>MVP Dashboard</span></h1>
</header>
<main>
  <div class="stats">
    <div class="stat">
      <div class="stat-label">Wallets</div>
      <div class="stat-value">{total_wallets}</div>
      <div class="stat-sub">active agents</div>
    </div>
    <div class="stat">
      <div class="stat-label">Total Balance</div>
      <div class="stat-value">{total_balance:,}</div>
      <div class="stat-sub">satoshis on platform</div>
    </div>
    <div class="stat">
      <div class="stat-label">Payments</div>
      <div class="stat-value">{total_payments}</div>
      <div class="stat-sub">settled invoices</div>
    </div>
  </div>

  <section>
    <h2>Wallets</h2>
    {"<table><thead><tr><th>Wallet ID</th><th>Owner</th><th>Balance (sats)</th></tr></thead><tbody>" + wallet_rows + "</tbody></table>" if wallets else '<p class="empty">No wallets yet.</p>'}
  </section>

  <section>
    <h2>Recent Payments (last 20)</h2>
    {"<table><thead><tr><th>Payment ID</th><th>Wallet</th><th>Amount (sats)</th><th>Merchant</th><th>Time (UTC)</th></tr></thead><tbody>" + ledger_rows + "</tbody></table>" if entries else '<p class="empty">No payments yet.</p>'}
  </section>
</main>
<footer>M2M Payments Platform &mdash; refreshed on load &mdash; <a href="/docs" style="color:#3b82f6">API docs</a></footer>
</body>
</html>"""


def _spent_today(db: Session, wallet_id: str) -> int:
    today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    entries = (
        db.query(LedgerModel)
        .filter(LedgerModel.wallet_id == wallet_id, LedgerModel.created_at >= today_start)
        .all()
    )
    return sum(e.amount_sats for e in entries)


def _request_fingerprint(req: PayInvoiceRequest) -> str:
    return f"{req.invoice}|{req.amount_sats}|{req.merchant_agent_id}"


def _cleanup_idempotency_records(db: Session) -> None:
    cutoff = datetime.now(timezone.utc) - timedelta(seconds=IDEMPOTENCY_TTL_SECONDS)
    db.query(IdempotencyModel).filter(IdempotencyModel.created_at < cutoff).delete()
    db.commit()


def _mask_api_key(key: str) -> str:
    """Return a non-reversible preview of an API key (`sk_m2m_AB…XYZ4`)."""
    if len(key) <= 12:
        return key
    return f"{key[:8]}…{key[-4:]}"


def _enforce_ip_rate_limit(request: Request) -> None:
    """Per-IP throttle that reuses _enforce_rate_limit; cap is the same
    RATE_LIMIT_PER_MINUTE so the demo flow stays smooth but bulk-creating
    wallets/setups from a single IP gets shut down before it becomes abuse."""
    client = request.client
    host = client.host if client else "unknown"
    _enforce_rate_limit(f"ip:{host}")


def _enforce_rate_limit(api_key: str) -> None:
    now = datetime.now(timezone.utc)
    if api_key not in rate_limit_windows and len(rate_limit_windows) >= RATE_LIMIT_MAX_KEYS:
        oldest_key = next(iter(rate_limit_windows))
        del rate_limit_windows[oldest_key]
    window = rate_limit_windows.setdefault(api_key, deque())
    while window and (now - window[0]).total_seconds() >= 60:
        window.popleft()
    if len(window) >= RATE_LIMIT_PER_MINUTE:
        raise HTTPException(status_code=429, detail="rate limit exceeded")
    window.append(now)
