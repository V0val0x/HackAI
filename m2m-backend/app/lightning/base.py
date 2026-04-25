from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass


@dataclass
class PaymentResult:
    preimage: str
    payment_hash: str
    fee_sats: int = 0


class LightningAdapter(ABC):
    """Abstract Lightning payment adapter.

    Concrete implementations swap between stub (in-memory simulation) and
    real Lightning backends (LNBits, NWC, etc.) without changing the payment
    service logic.
    """

    @abstractmethod
    def pay_invoice(self, bolt11: str, amount_sats: int) -> PaymentResult:
        """Pay a BOLT-11 invoice and return settlement proof.

        Raises:
            RuntimeError: if the payment fails at the Lightning layer.
        """
