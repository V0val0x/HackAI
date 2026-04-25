#!/usr/bin/env python3
"""One-time Lexe wallet setup.

Run once to create a wallet and print the credentials string.
Save the output as LEXE_CLIENT_CREDENTIALS env var.

Usage:
    pip install lexe-sdk
    python scripts/lexe_setup.py
"""

from lexe_sdk import RootSeed, WalletConfig, LexeWallet  # type: ignore[import]

NETWORK = "mainnet"  # change to "testnet3" for testing without real money

def main() -> None:
    print(f"Creating Lexe wallet on {NETWORK}...")
    seed = RootSeed.generate()
    mnemonic = seed.to_mnemonic()
    print(f"\n⚠️  SAVE THIS SEED PHRASE (backup):\n{mnemonic}\n")

    config = WalletConfig.testnet3() if NETWORK == "testnet3" else WalletConfig.mainnet()
    wallet = LexeWallet(seed.to_credentials(), config)
    wallet.signup()
    wallet.start()

    client_creds = wallet.export_client_credentials()
    creds_str = client_creds.export_string()

    print("✅ Wallet created!\n")
    print("Add to your environment:")
    print(f"\nexport LEXE_CLIENT_CREDENTIALS='{creds_str}'")
    print(f"export LEXE_NETWORK='{NETWORK}'")
    print(f"export LIGHTNING_BACKEND=lexe")
    print("\nThen fund your wallet:")
    invoice = wallet.create_invoice(expiration_secs=3600, description="Fund M2M wallet")
    print(f"\nPay this invoice to fund your wallet (from any LN wallet):")
    print(f"{invoice.invoice}")

    wallet.stop()

if __name__ == "__main__":
    main()
