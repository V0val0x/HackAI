from __future__ import annotations

import os

from app.lightning.base import LightningAdapter, PaymentResult


class LexeAdapter(LightningAdapter):
    """Lightning adapter backed by Lexe cloud wallet (lexe.tech).

    Required environment variables:
        LEXE_CLIENT_CREDENTIALS – exported credentials string from `lexe_setup.py`

    Optional:
        LEXE_NETWORK – "mainnet" (default) or "testnet3"

    Run scripts/lexe_setup.py once to create a wallet and get credentials.
    """

    def __init__(self) -> None:
        from lexe_sdk import ClientCredentials, LexeWallet, WalletConfig  # type: ignore[import]

        creds_str = os.environ["LEXE_CLIENT_CREDENTIALS"]
        network = os.environ.get("LEXE_NETWORK", "mainnet")

        creds = ClientCredentials.from_string(creds_str)
        config = WalletConfig.testnet3() if network == "testnet3" else WalletConfig.mainnet()

        self._wallet = LexeWallet(creds, config)
        self._wallet.start()

    def pay_invoice(self, bolt11: str, amount_sats: int) -> PaymentResult:
        from lexe_sdk import PaymentStatus  # type: ignore[import]

        resp = self._wallet.pay_invoice(invoice=bolt11)
        payment = self._wallet.wait_for_payment(resp.index, timeout_secs=60)

        if payment.status == PaymentStatus.FAILED:
            raise RuntimeError(f"Lexe payment failed: {payment}")

        preimage: str = getattr(payment, "preimage", "") or ""
        payment_hash: str = getattr(payment, "payment_hash", "") or ""
        return PaymentResult(preimage=preimage, payment_hash=payment_hash)
