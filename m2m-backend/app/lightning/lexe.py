from __future__ import annotations

import os

from app.lightning.base import LightningAdapter, PaymentResult


class LexeAdapter(LightningAdapter):
    """Lightning adapter backed by Lexe cloud wallet (lexe.tech, free).

    Required environment variables:
        LEXE_SEED   – BIP-39 mnemonic (12/24 words) from scripts/lexe_setup.py

    Optional:
        LEXE_NETWORK – "mainnet" (default) or "testnet3"

    Run scripts/lexe_setup.py once to create a wallet and fund it.
    """

    def __init__(self) -> None:
        from lexe import Credentials, LexeWallet, RootSeed, WalletConfig  # type: ignore[import]

        mnemonic = os.environ["LEXE_SEED"]
        network = os.environ.get("LEXE_NETWORK", "mainnet")

        seed = RootSeed.from_mnemonic(mnemonic)
        self._creds = Credentials.from_root_seed(seed)
        config = WalletConfig.testnet3() if network == "testnet3" else WalletConfig.mainnet()

        self._wallet = LexeWallet.load_or_fresh(config, self._creds)
        self._provisioned = False

    def _ensure_provisioned(self) -> None:
        if not self._provisioned:
            self._wallet.provision(self._creds)
            self._provisioned = True

    def pay_invoice(self, bolt11: str, amount_sats: int) -> PaymentResult:
        from lexe import PaymentStatus  # type: ignore[import]

        self._ensure_provisioned()
        resp = self._wallet.pay_invoice(invoice=bolt11)
        payment = self._wallet.wait_for_payment(resp.index, timeout_secs=60)

        if payment.status == PaymentStatus.FAILED:
            raise RuntimeError(f"Lexe payment failed: {payment.status_msg}")

        preimage: str = payment.preimage or ""
        payment_hash: str = payment.hash or ""
        return PaymentResult(preimage=preimage, payment_hash=payment_hash)
