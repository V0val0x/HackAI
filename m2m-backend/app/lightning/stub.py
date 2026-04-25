from __future__ import annotations

import hashlib
import secrets

from app.lightning.base import LightningAdapter, PaymentResult


class StubAdapter(LightningAdapter):
    """In-memory Lightning stub — always settles instantly.

    Suitable for tests and local demos where a real Lightning node is not
    available.  The preimage is a random 32-byte hex string; the payment
    hash is its SHA-256 (matching the real BOLT-11 convention).
    """

    def pay_invoice(self, bolt11: str, amount_sats: int) -> PaymentResult:
        preimage = secrets.token_hex(32)
        payment_hash = hashlib.sha256(bytes.fromhex(preimage)).hexdigest()
        return PaymentResult(preimage=preimage, payment_hash=payment_hash)
