from __future__ import annotations

import os

import httpx

from app.lightning.base import LightningAdapter, PaymentResult


class AlbyAdapter(LightningAdapter):
    """Lightning adapter backed by Alby (getalby.com).

    Required environment variables:
        ALBY_TOKEN  – Alby access token (Settings → Developer → Personal Access Token)

    Pays BOLT-11 invoices via Alby REST API and returns the preimage.
    """

    BASE_URL = "https://api.getalby.com"

    def __init__(self) -> None:
        self.token = os.environ["ALBY_TOKEN"]

    def pay_invoice(self, bolt11: str, amount_sats: int) -> PaymentResult:
        response = httpx.post(
            f"{self.BASE_URL}/payments/bolt11",
            headers={
                "Authorization": f"Bearer {self.token}",
                "Content-Type": "application/json",
            },
            json={"invoice": bolt11},
            timeout=30,
        )
        if response.status_code not in (200, 201):
            raise RuntimeError(
                f"Alby payment failed: {response.status_code} {response.text}"
            )
        data = response.json()
        preimage: str = data.get("payment_preimage", "")
        payment_hash: str = data.get("payment_hash", "")
        if not preimage:
            raise RuntimeError(f"Alby returned no preimage: {data}")
        return PaymentResult(preimage=preimage, payment_hash=payment_hash)
