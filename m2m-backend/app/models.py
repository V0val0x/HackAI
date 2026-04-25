from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import Boolean, Column, DateTime, Integer, String

from app.database import Base


class Wallet(Base):
    __tablename__ = "wallets"

    wallet_id = Column(String, primary_key=True, index=True)
    owner_id = Column(String, nullable=False)
    balance_sats = Column(Integer, nullable=False, default=0)


class ApiKey(Base):
    __tablename__ = "api_keys"

    key = Column(String, primary_key=True, index=True)
    wallet_id = Column(String, nullable=False)
    tx_limit_sats = Column(Integer, nullable=False)
    daily_limit_sats = Column(Integer, nullable=False)
    active = Column(Boolean, nullable=False, default=True)


class LedgerEntry(Base):
    __tablename__ = "ledger_entries"

    entry_id = Column(String, primary_key=True)
    wallet_id = Column(String, nullable=False, index=True)
    invoice = Column(String, nullable=False)
    amount_sats = Column(Integer, nullable=False)
    merchant_agent_id = Column(String, nullable=False)
    status = Column(String, nullable=False)
    preimage = Column(String, nullable=False)
    created_at = Column(DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))


class IdempotencyRecord(Base):
    __tablename__ = "idempotency_records"

    api_key = Column(String, primary_key=True)
    idempotency_key = Column(String, primary_key=True)
    payload_fingerprint = Column(String, nullable=False)
    response_json = Column(String, nullable=False)
    created_at = Column(DateTime, nullable=False)
