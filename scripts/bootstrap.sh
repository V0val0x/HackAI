#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

echo "[bootstrap] Installing backend dependencies..."
python3 -m pip install -r "${ROOT_DIR}/m2m-backend/requirements.txt"

echo "[bootstrap] Installing frontend dependencies..."
npm install --prefix "${ROOT_DIR}/frontend"

echo "[bootstrap] Done."
echo "Next steps:"
echo "  1) make up"
echo "  2) open http://localhost:5173"
