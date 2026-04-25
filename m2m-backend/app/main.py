from __future__ import annotations

import os
import secrets
import threading
import uuid
from collections import deque
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Deque, Dict, List, Tuple

from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

from app.lightning.base import LightningAdapter
from app.lightning.stub import StubAdapter

app = FastAPI(title="M2M Payments MVP", version="0.1.0")


def _build_lightning_adapter() -> LightningAdapter:
    """Return the configured Lightning adapter.

    Set LIGHTNING_BACKEND=lnbits and provide LNBITS_URL / LNBITS_KEY to use
    the real Lightning Network.  Defaults to the in-memory stub.
    """
    backend = os.environ.get("LIGHTNING_BACKEND", "stub").lower()
    if backend == "lnbits":
        from app.lightning.lnbits import LNBitsAdapter  # noqa: PLC0415

        return LNBitsAdapter()
    return StubAdapter()


lightning: LightningAdapter = _build_lightning_adapter()
lock = threading.Lock()


@dataclass
class Wallet:
    wallet_id: str
    owner_id: str
    balance_sats: int = 0


@dataclass
class ApiKey:
    key: str
    wallet_id: str
    tx_limit_sats: int
    daily_limit_sats: int
    active: bool = True


@dataclass
class LedgerEntry:
    entry_id: str
    wallet_id: str
    invoice: str
    amount_sats: int
    merchant_agent_id: str
    status: str
    preimage: str
    created_at: str = field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


@dataclass
class IdempotencyRecord:
    payload_fingerprint: str
    response: dict
    created_at: datetime


wallets: Dict[str, Wallet] = {}
api_keys: Dict[str, ApiKey] = {}
ledger: List[LedgerEntry] = []
idempotency_records: Dict[Tuple[str, str], IdempotencyRecord] = {}
rate_limit_windows: Dict[str, Deque[datetime]] = {}

IDEMPOTENCY_TTL_SECONDS = 3600
RATE_LIMIT_PER_MINUTE = 30


class CreateWalletRequest(BaseModel):
    owner_id: str = Field(min_length=1)


class FundWalletRequest(BaseModel):
    amount_sats: int = Field(gt=0)


class CreateApiKeyRequest(BaseModel):
    wallet_id: str
    tx_limit_sats: int = Field(gt=0)
    daily_limit_sats: int = Field(gt=0)


class PayInvoiceRequest(BaseModel):
    invoice: str = Field(min_length=4)
    amount_sats: int = Field(gt=0)
    merchant_agent_id: str = Field(min_length=1)


@app.get("/health")
def health() -> dict:
    return {"status": "ok"}


@app.post("/v1/wallets")
def create_wallet(req: CreateWalletRequest) -> dict:
    wallet_id = f"wal_{uuid.uuid4().hex[:12]}"
    with lock:
        wallets[wallet_id] = Wallet(wallet_id=wallet_id, owner_id=req.owner_id)
    return {"wallet_id": wallet_id, "owner_id": req.owner_id, "balance_sats": 0}


@app.post("/v1/wallets/{wallet_id}/fund")
def fund_wallet(wallet_id: str, req: FundWalletRequest) -> dict:
    with lock:
        wallet = wallets.get(wallet_id)
        if not wallet:
            raise HTTPException(status_code=404, detail="wallet not found")
        wallet.balance_sats += req.amount_sats
        balance = wallet.balance_sats
    return {"wallet_id": wallet_id, "balance_sats": balance}


@app.get("/v1/wallets/{wallet_id}")
def get_wallet(wallet_id: str) -> dict:
    with lock:
        wallet = wallets.get(wallet_id)
        if not wallet:
            raise HTTPException(status_code=404, detail="wallet not found")
        spent_today = _spent_today(wallet_id)
        return {
            "wallet_id": wallet_id,
            "owner_id": wallet.owner_id,
            "balance_sats": wallet.balance_sats,
            "spent_today_sats": spent_today,
        }


@app.post("/v1/api-keys")
def create_api_key(req: CreateApiKeyRequest) -> dict:
    with lock:
        wallet = wallets.get(req.wallet_id)
        if not wallet:
            raise HTTPException(status_code=404, detail="wallet not found")
        api_key = f"sk_m2m_{secrets.token_urlsafe(24)}"
        api_keys[api_key] = ApiKey(
            key=api_key,
            wallet_id=req.wallet_id,
            tx_limit_sats=req.tx_limit_sats,
            daily_limit_sats=req.daily_limit_sats,
        )
    return {
        "api_key": api_key,
        "wallet_id": req.wallet_id,
        "tx_limit_sats": req.tx_limit_sats,
        "daily_limit_sats": req.daily_limit_sats,
    }


@app.post("/v1/invoices/pay")
def pay_invoice(
    req: PayInvoiceRequest,
    x_api_key: str = Header(default="", alias="X-API-Key"),
    idempotency_key: str = Header(default="", alias="Idempotency-Key"),
) -> dict:
    if not idempotency_key:
        raise HTTPException(status_code=400, detail="missing Idempotency-Key")

    payload_fingerprint = _request_fingerprint(req)

    with lock:
        _cleanup_idempotency_records()

        key = api_keys.get(x_api_key)
        if not key or not key.active:
            raise HTTPException(status_code=401, detail="invalid api key")

        existing = idempotency_records.get((x_api_key, idempotency_key))
        if existing:
            if existing.payload_fingerprint != payload_fingerprint:
                raise HTTPException(status_code=409, detail="idempotency key conflict")
            return existing.response

        _enforce_rate_limit(x_api_key)

        wallet = wallets.get(key.wallet_id)
        if not wallet:
            raise HTTPException(status_code=404, detail="wallet not found")

        if req.amount_sats > key.tx_limit_sats:
            raise HTTPException(status_code=403, detail="tx limit exceeded")

        if _spent_today(wallet.wallet_id) + req.amount_sats > key.daily_limit_sats:
            raise HTTPException(status_code=403, detail="daily limit exceeded")

        if wallet.balance_sats < req.amount_sats:
            raise HTTPException(status_code=402, detail="insufficient balance")

        wallet.balance_sats -= req.amount_sats

        try:
            ln_result = lightning.pay_invoice(req.invoice, req.amount_sats)
        except RuntimeError as exc:
            wallet.balance_sats += req.amount_sats  # roll back on Lightning failure
            raise HTTPException(status_code=502, detail=f"lightning error: {exc}") from exc

        entry = LedgerEntry(
            entry_id=f"pay_{uuid.uuid4().hex[:12]}",
            wallet_id=wallet.wallet_id,
            invoice=req.invoice,
            amount_sats=req.amount_sats,
            merchant_agent_id=req.merchant_agent_id,
            status="settled",
            preimage=ln_result.preimage,
        )
        ledger.append(entry)

        response = {
            "payment_id": entry.entry_id,
            "status": entry.status,
            "preimage": entry.preimage,
            "amount_sats": entry.amount_sats,
            "remaining_balance_sats": wallet.balance_sats,
        }
        idempotency_records[(x_api_key, idempotency_key)] = IdempotencyRecord(
            payload_fingerprint=payload_fingerprint,
            response=response,
            created_at=datetime.now(timezone.utc),
        )

    return response


@app.get("/v1/ledger")
def get_ledger() -> list:
    with lock:
        return [
            {
                "entry_id": item.entry_id,
                "wallet_id": item.wallet_id,
                "amount_sats": item.amount_sats,
                "merchant_agent_id": item.merchant_agent_id,
                "status": item.status,
                "created_at": item.created_at,
            }
            for item in ledger
        ]


def _spent_today(wallet_id: str) -> int:
    today = datetime.now(timezone.utc).date()
    return sum(
        item.amount_sats
        for item in ledger
        if item.wallet_id == wallet_id and datetime.fromisoformat(item.created_at).date() == today
    )


def _request_fingerprint(req: PayInvoiceRequest) -> str:
    return f"{req.invoice}|{req.amount_sats}|{req.merchant_agent_id}"


def _cleanup_idempotency_records() -> None:
    now = datetime.now(timezone.utc)
    to_delete = [
        key
        for key, record in idempotency_records.items()
        if (now - record.created_at).total_seconds() > IDEMPOTENCY_TTL_SECONDS
    ]
    for key in to_delete:
        del idempotency_records[key]


def _enforce_rate_limit(api_key: str) -> None:
    now = datetime.now(timezone.utc)
    window = rate_limit_windows.setdefault(api_key, deque())
    while window and (now - window[0]).total_seconds() >= 60:
        window.popleft()
    if len(window) >= RATE_LIMIT_PER_MINUTE:
        raise HTTPException(status_code=429, detail="rate limit exceeded")
    window.append(now)


