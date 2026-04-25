from __future__ import annotations

import os

import httpx

from app.lightning.base import LightningAdapter, PaymentResult


class LNBitsAdapter(LightningAdapter):
    """Lightning adapter backed by an LNBits instance.

    Required environment variables:
        LNBITS_URL   – base URL of the LNBits instance, e.g. https://legend.lnbits.com
        LNBITS_KEY   – admin or invoice key for the wallet used to route payments

    The adapter calls the LNBits `/api/v1/payments` endpoint to pay a BOLT-11
    invoice and returns the preimage on success.
    """

    def __init__(self) -> None:
        self.base_url = os.environ["LNBITS_URL"].rstrip("/")
        self.api_key = os.environ["LNBITS_KEY"]

    def pay_invoice(self, bolt11: str, amount_sats: int) -> PaymentResult:
        response = httpx.post(
            f"{self.base_url}/api/v1/payments",
            headers={"X-Api-Key": self.api_key, "Content-Type": "application/json"},
            json={"out": True, "bolt11": bolt11},
            timeout=30,
        )
        if response.status_code not in (200, 201):
            raise RuntimeError(
                f"LNBits payment failed: {response.status_code} {response.text}"
            )
        data = response.json()
        preimage: str = data.get("payment_preimage", "")
        payment_hash: str = data.get("payment_hash", "")
        if not preimage:
            raise RuntimeError(f"LNBits returned no preimage: {data}")
        return PaymentResult(preimage=preimage, payment_hash=payment_hash)
