#!/usr/bin/env python3
"""One-time Lexe wallet setup.

Creates a wallet, registers with Lexe cloud, prints env vars to set.

Usage:
    python scripts/lexe_setup.py
"""

from lexe import RootSeed, WalletConfig, LexeWallet, Credentials  # type: ignore[import]

NETWORK = "mainnet"  # change to "testnet3" for testing without real money

def main() -> None:
    print(f"Creating Lexe wallet on {NETWORK}...")

    seed = RootSeed.generate()
    mnemonic = seed.to_mnemonic()
    print(f"\n⚠️  SAVE THIS SEED PHRASE (your wallet backup):\n{mnemonic}\n")

    creds = Credentials.from_root_seed(seed)
    config = WalletConfig.testnet3() if NETWORK == "testnet3" else WalletConfig.mainnet()

    print("Signing up with Lexe cloud (this takes ~30s)...")
    wallet = LexeWallet.fresh(config, creds)
    wallet.signup(seed)
    wallet.provision(creds)

    print("\n✅ Wallet ready!\n")
    print("=" * 60)
    print("Set these env vars before running make up:")
    print("=" * 60)
    print(f'export LIGHTNING_BACKEND=lexe')
    print(f'export LEXE_SEED="{mnemonic}"')
    print(f'export LEXE_NETWORK={NETWORK}')
    print("=" * 60)

    print("\nFund your wallet — create an invoice to receive sats:")
    inv = wallet.create_invoice(
        expiration_secs=3600,
        amount_sats=5000,
        description="Fund M2M platform wallet",
    )
    print(f"\nBolt11 (pay from any LN wallet, e.g. Phoenix/Muun/Breez):")
    print(inv.invoice)

if __name__ == "__main__":
    main()
