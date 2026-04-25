"""M2M Platform SDK client."""
from __future__ import annotations

from dataclasses import dataclass
from typing import Optional

import httpx


class M2MError(Exception):
    """Raised when the M2M Platform returns a non-2xx response."""

    def __init__(self, status_code: int, detail: str) -> None:
        self.status_code = status_code
        self.detail = detail
        super().__init__(f"[{status_code}] {detail}")


@dataclass
class PaymentResponse:
    payment_id: str
    status: str
    preimage: str
    amount_sats: int
    remaining_balance_sats: int


class M2MClient:
    """Thin synchronous client for the M2M Payments API.

    Args:
        api_key:  ``X-API-Key`` issued by the platform.
        base_url: Base URL of the platform, e.g. ``http://localhost:8000``.
        timeout:  HTTP timeout in seconds (default 30).

    Example::

        client = M2MClient(api_key="sk_m2m_...", base_url="http://localhost:8000")
        result = client.pay_invoice(
            invoice="lnbc50n...",
            amount_sats=50,
            merchant_agent_id="agent-analytics",
            idempotency_key="order-42",
        )
        print(result.preimage)
    """

    def __init__(
        self,
        api_key: str,
        base_url: str = "http://localhost:8000",
        timeout: float = 30.0,
    ) -> None:
        self._base_url = base_url.rstrip("/")
        self._http = httpx.Client(
            base_url=self._base_url,
            headers={"X-API-Key": api_key},
            timeout=timeout,
        )

    # ------------------------------------------------------------------
    # Wallet helpers
    # ------------------------------------------------------------------

    def get_balance(self, wallet_id: str) -> dict:
        """Return wallet info including ``balance_sats`` and ``spent_today_sats``."""
        resp = self._http.get(f"/v1/wallets/{wallet_id}")
        self._raise_for_status(resp)
        return resp.json()

    # ------------------------------------------------------------------
    # Payment
    # ------------------------------------------------------------------

    def pay_invoice(
        self,
        invoice: str,
        amount_sats: int,
        merchant_agent_id: str,
        idempotency_key: str,
    ) -> PaymentResponse:
        """Pay a Lightning invoice through the platform.

        Args:
            invoice:           BOLT-11 invoice string.
            amount_sats:       Amount to pay in satoshis.
            merchant_agent_id: Identifier of the payee agent.
            idempotency_key:   Caller-supplied unique key for safe retries.

        Returns:
            :class:`PaymentResponse` with settlement proof.

        Raises:
            :class:`M2MError` on any non-2xx response from the platform.
        """
        resp = self._http.post(
            "/v1/invoices/pay",
            headers={"Idempotency-Key": idempotency_key},
            json={
                "invoice": invoice,
                "amount_sats": amount_sats,
                "merchant_agent_id": merchant_agent_id,
            },
        )
        self._raise_for_status(resp)
        data = resp.json()
        return PaymentResponse(
            payment_id=data["payment_id"],
            status=data["status"],
            preimage=data["preimage"],
            amount_sats=data["amount_sats"],
            remaining_balance_sats=data["remaining_balance_sats"],
        )

    # ------------------------------------------------------------------
    # Ledger
    # ------------------------------------------------------------------

    def get_ledger(self) -> list:
        """Return the full platform ledger (all settled payments)."""
        resp = self._http.get("/v1/ledger")
        self._raise_for_status(resp)
        return resp.json()

    # ------------------------------------------------------------------
    # Internal helpers
    # ------------------------------------------------------------------

    @staticmethod
    def _raise_for_status(resp: httpx.Response) -> None:
        if resp.status_code >= 400:
            try:
                detail = resp.json().get("detail", resp.text)
            except Exception:
                detail = resp.text
            raise M2MError(status_code=resp.status_code, detail=detail)

    def close(self) -> None:
        self._http.close()

    def __enter__(self) -> "M2MClient":
        return self

    def __exit__(self, *_: object) -> None:
        self.close()
