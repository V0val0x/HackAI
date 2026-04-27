# Pre-Release Security Audit — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Find and fix all security issues before hackathon submission — exposed secrets, unauthenticated destructive endpoints, XSS, and infrastructure hardening.

**Architecture:** Local demo app (Docker Compose). Backend on :8000, frontend on :5173, PostgreSQL on :5432. All currently exposed to 0.0.0.0 — visible on shared WiFi.

**Tech Stack:** FastAPI, SQLAlchemy, Pydantic, Docker Compose, React 18 / Vite

---

## Findings Summary

| Severity | Finding | File | Status |
|---|---|---|---|
| CRITICAL | `POST /v1/admin/reset` unauthenticated — wipes all data | `main.py:156` | Fix Task 1 |
| CRITICAL | XSS in `GET /dashboard` — `owner_id`, `merchant_agent_id` inserted raw into HTML | `main.py` | Fix Task 2 |
| HIGH | PostgreSQL port 5432 exposed to 0.0.0.0 | `docker-compose.yml` | Fix Task 3 |
| HIGH | `DELETE /v1/api-keys/{key}` unauthenticated — anyone can revoke any key | `main.py` | Fix Task 4 |
| HIGH | `PATCH /v1/api-keys/{key}` unauthenticated — anyone can raise spend limits | `main.py` | Fix Task 4 |
| MEDIUM | `POST /v1/wallets/{wallet_id}/fund` unauthenticated | `main.py` | Document Task 5 |
| MEDIUM | `GET /v1/api-keys` leaks api_key values without auth | `main.py` | Document Task 5 |
| LOW | `rate_limit_windows` dict unbounded memory growth | `main.py` | Fix Task 6 |
| LOW | `owner_id` and `merchant_agent_id` no max_length | `main.py` | Fix Task 6 |
| PASS ✅ | No secrets in git history | git | — |
| PASS ✅ | `.env` gitignored, never committed | `.gitignore` | — |
| PASS ✅ | SQLAlchemy ORM — no raw SQL / no injection | all | — |
| PASS ✅ | Frontend React JSX auto-escapes all output | `frontend/` | — |
| PASS ✅ | `frontend/dist/` gitignored | `.gitignore` | — |
| PASS ✅ | API keys use `secrets.token_urlsafe(24)` | `main.py` | — |

---

## Task 1: Protect `/v1/admin/reset`

**Files:**
- Modify: `m2m-backend/app/main.py:156-170`
- Modify: `docker-compose.yml` (add `ADMIN_TOKEN` env)
- Modify: `.env.example`

**Context:** The endpoint deletes all wallets, keys, invoices, ledger, and idempotency records with zero auth. Port 8000 is exposed on 0.0.0.0, so anyone on the same WiFi can call it during the hackathon presentation.

- [ ] **Step 1: Write the failing test**

Add to `m2m-backend/tests/test_api.py`:

```python
def test_admin_reset_requires_token(client):
    """Reset without token must be rejected."""
    resp = client.post("/v1/admin/reset")
    assert resp.status_code == 401

def test_admin_reset_wrong_token(client):
    resp = client.post("/v1/admin/reset", headers={"X-Admin-Token": "wrong"})
    assert resp.status_code == 403

def test_admin_reset_correct_token(client, monkeypatch):
    monkeypatch.setenv("ADMIN_TOKEN", "demo-secret")
    resp = client.post("/v1/admin/reset", headers={"X-Admin-Token": "demo-secret"})
    assert resp.status_code == 200
    assert resp.json()["reset"] is True
```

- [ ] **Step 2: Run test to verify it fails**

```bash
python3 -m pytest m2m-backend/tests/test_api.py::test_admin_reset_requires_token -v
```

Expected: FAIL (currently returns 200)

- [ ] **Step 3: Implement token check in `main.py`**

Replace the `admin_reset` function (lines ~156-170):

```python
@app.post("/v1/admin/reset")
def admin_reset(
    x_admin_token: str = Header(default="", alias="X-Admin-Token"),
    db: Session = Depends(get_db),
) -> dict:
    """Wipe all demo data. Requires X-Admin-Token header matching ADMIN_TOKEN env var."""
    expected = os.environ.get("ADMIN_TOKEN", "")
    if not expected:
        raise HTTPException(status_code=401, detail="ADMIN_TOKEN not configured")
    if not secrets.compare_digest(x_admin_token, expected):
        raise HTTPException(status_code=403, detail="invalid admin token")
    cleared = {
        "ledger": db.query(LedgerModel).delete(),
        "invoices": db.query(InvoiceModel).delete(),
        "idempotency": db.query(IdempotencyModel).delete(),
        "api_keys": db.query(ApiKeyModel).delete(),
        "wallets": db.query(WalletModel).delete(),
    }
    db.commit()
    rate_limit_windows.clear()
    return {"reset": True, "cleared": {k: int(v or 0) for k, v in cleared.items()}}
```

Note: `secrets.compare_digest` prevents timing attacks.

- [ ] **Step 4: Add `ADMIN_TOKEN` to docker-compose.yml**

In the `backend` service `environment:` block, add:
```yaml
ADMIN_TOKEN: ${ADMIN_TOKEN:-demo-reset-2026}
```

- [ ] **Step 5: Add to `.env.example`**

```bash
# Admin endpoint protection (POST /v1/admin/reset)
ADMIN_TOKEN=demo-reset-2026
```

- [ ] **Step 6: Run tests**

```bash
python3 -m pytest m2m-backend/tests/ -q
```

Expected: all pass (27+3)

- [ ] **Step 7: Commit**

```bash
git add m2m-backend/app/main.py m2m-backend/tests/test_api.py docker-compose.yml .env.example
git commit -m "security: protect /v1/admin/reset with X-Admin-Token header"
```

---

## Task 2: Fix XSS in `/dashboard` HTML endpoint

**Files:**
- Modify: `m2m-backend/app/main.py` (dashboard function, ~line 220-295)

**Context:** `owner_id`, `wallet_id`, `merchant_agent_id` are user-controlled strings inserted directly into HTML f-strings. An agent could create a wallet with `owner_id="<script>alert(1)</script>"` and it would execute in any browser viewing `/dashboard`.

- [ ] **Step 1: Write the failing test**

Add to `m2m-backend/tests/test_api.py`:

```python
def test_dashboard_escapes_xss_in_owner_id(client):
    """owner_id with HTML must be escaped in /dashboard response."""
    client.post("/v1/wallets", json={"owner_id": "<script>alert(1)</script>"})
    resp = client.get("/dashboard")
    assert resp.status_code == 200
    assert "<script>alert(1)</script>" not in resp.text
    assert "&lt;script&gt;" in resp.text

def test_dashboard_escapes_merchant_id_in_ledger(client):
    """merchant_agent_id with HTML must be escaped in ledger section."""
    setup = client.post("/v1/setup", json={"owner_id": "xss-test", "fund_sats": 1000}).json()
    wallet_id = setup["wallet_id"]
    api_key = setup["api_key"]
    # Create invoice and pay it to create a ledger entry with malicious merchant_id
    inv = client.post(
        "/v1/invoices",
        json={"amount_sats": 10, "description": "test"},
        headers={"X-API-Key": api_key},
    ).json()
    client.post(
        "/v1/invoices/pay",
        json={"invoice": inv["bolt11"], "amount_sats": 10, "merchant_agent_id": "<img src=x onerror=alert(1)>"},
        headers={"X-API-Key": api_key, "Idempotency-Key": "xss-test-01"},
    )
    resp = client.get("/dashboard")
    assert "<img src=x" not in resp.text
    assert "&lt;img" in resp.text
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
python3 -m pytest m2m-backend/tests/test_api.py::test_dashboard_escapes_xss_in_owner_id -v
```

Expected: FAIL (raw HTML in response)

- [ ] **Step 3: Add `html` import and escape all user values**

At the top of `main.py`, add to existing imports:
```python
import html
```

In the `dashboard()` function, replace the two f-string rows:

```python
# wallet_rows — escape owner_id (wallet_id is UUID, safe but escape defensively)
wallet_rows = "".join(
    f"<tr><td>{html.escape(w.wallet_id)}</td><td>{html.escape(w.owner_id)}</td><td>{w.balance_sats:,}</td></tr>"
    for w in wallets
)

# ledger_rows — escape merchant_agent_id and wallet_id
ledger_rows = "".join(
    f"<tr><td>{html.escape(e.entry_id)}</td><td>{html.escape(e.wallet_id)}</td>"
    f"<td>{e.amount_sats:,}</td><td>{html.escape(e.merchant_agent_id)}</td>"
    f"<td>{e.created_at.strftime('%Y-%m-%d %H:%M:%S')}</td></tr>"
    for e in entries
)
```

- [ ] **Step 4: Run tests**

```bash
python3 -m pytest m2m-backend/tests/ -q
```

Expected: all pass

- [ ] **Step 5: Commit**

```bash
git add m2m-backend/app/main.py m2m-backend/tests/test_api.py
git commit -m "security: html.escape() all user values in /dashboard to prevent XSS"
```

---

## Task 3: Harden Docker — remove PostgreSQL external port

**Files:**
- Modify: `docker-compose.yml`

**Context:** PostgreSQL was previously documented with a dev-only password in example YAML and was bound to `0.0.0.0:5432`. On a hackathon WiFi, anyone can connect to the database directly. The backend is the only service that needs the DB — no host access needed. Passwords now come from `.env` only (`POSTGRES_PASSWORD`), never as literals in `docker-compose.yml`.

- [ ] **Step 1: Remove PostgreSQL port binding from `docker-compose.yml`**

Change the `db` service — remove the `ports:` block entirely (backend connects via internal Docker network `db:5432`):

```yaml
  db:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: m2m
      POSTGRES_USER: m2m
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?set in .env}
    # No ports: — DB is not accessible from host or network
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U m2m -d m2m"]
      interval: 5s
      timeout: 5s
      retries: 10
```

- [ ] **Step 2: Bind backend port to localhost only**

Change backend `ports:` to bind only on loopback (prevents WiFi access):

```yaml
    ports:
      - "127.0.0.1:8000:8000"
```

- [ ] **Step 3: Verify stack still starts**

```bash
make down && make up && curl -s http://localhost:8000/health
```

Expected: `{"status":"ok","lightning_backend":"stub"}`

Expected: `psql -h localhost -p 5432 -U m2m m2m` should now FAIL (connection refused)

- [ ] **Step 4: Commit**

```bash
git add docker-compose.yml
git commit -m "security: remove PostgreSQL external port, bind backend to 127.0.0.1"
```

---

## Task 4: Add auth to `DELETE` and `PATCH` `/v1/api-keys/{key}`

**Files:**
- Modify: `m2m-backend/app/main.py` (revoke_api_key, update_api_key_limits)
- Modify: `m2m-backend/tests/test_api.py`

**Context:** Anyone who discovers an API key value can revoke it (disabling the victim agent) or raise its spending limits (to exceed intended caps). The API key itself should authorize modifications to itself.

The fix: require the `X-API-Key` header to match the key being revoked/patched.

- [ ] **Step 1: Write failing tests**

Add to `m2m-backend/tests/test_api.py`:

```python
def test_revoke_requires_matching_api_key(client):
    """Revoking a key requires authenticating as that key."""
    setup = client.post("/v1/setup", json={"owner_id": "auth-test", "fund_sats": 0}).json()
    api_key = setup["api_key"]
    # No auth header → 401
    resp = client.delete(f"/v1/api-keys/{api_key}")
    assert resp.status_code == 401

def test_revoke_with_correct_api_key(client):
    setup = client.post("/v1/setup", json={"owner_id": "auth-test-2", "fund_sats": 0}).json()
    api_key = setup["api_key"]
    resp = client.delete(f"/v1/api-keys/{api_key}", headers={"X-API-Key": api_key})
    assert resp.status_code == 200
    assert resp.json()["revoked"] is True

def test_patch_limits_requires_matching_api_key(client):
    setup = client.post("/v1/setup", json={"owner_id": "patch-test", "fund_sats": 0}).json()
    api_key = setup["api_key"]
    resp = client.patch(f"/v1/api-keys/{api_key}", json={"tx_limit_sats": 9999})
    assert resp.status_code == 401
```

- [ ] **Step 2: Run tests to verify failure**

```bash
python3 -m pytest m2m-backend/tests/test_api.py::test_revoke_requires_matching_api_key -v
```

Expected: FAIL (currently 200)

- [ ] **Step 3: Add `X-API-Key` check to both endpoints**

```python
@app.delete("/v1/api-keys/{key}")
def revoke_api_key(
    key: str,
    x_api_key: str = Header(default="", alias="X-API-Key"),
    db: Session = Depends(get_db),
) -> dict:
    api_key = db.get(ApiKeyModel, key)
    if not api_key:
        raise HTTPException(status_code=404, detail="api key not found")
    if not x_api_key or not secrets.compare_digest(x_api_key, key):
        raise HTTPException(status_code=401, detail="X-API-Key must match the key being revoked")
    api_key.active = False
    db.commit()
    return {"revoked": True}


@app.patch("/v1/api-keys/{key}")
def update_api_key_limits(
    key: str,
    req: UpdateApiKeyRequest,
    x_api_key: str = Header(default="", alias="X-API-Key"),
    db: Session = Depends(get_db),
) -> dict:
    api_key = db.get(ApiKeyModel, key)
    if not api_key:
        raise HTTPException(status_code=404, detail="api key not found")
    if not x_api_key or not secrets.compare_digest(x_api_key, key):
        raise HTTPException(status_code=401, detail="X-API-Key must match the key being patched")
    if req.tx_limit_sats is None and req.daily_limit_sats is None:
        raise HTTPException(status_code=400, detail="no fields to update")
    if req.tx_limit_sats is not None:
        api_key.tx_limit_sats = req.tx_limit_sats
    if req.daily_limit_sats is not None:
        api_key.daily_limit_sats = req.daily_limit_sats
    db.commit()
    db.refresh(api_key)
    return {
        "api_key": api_key.key,
        "wallet_id": api_key.wallet_id,
        "tx_limit_sats": api_key.tx_limit_sats,
        "daily_limit_sats": api_key.daily_limit_sats,
        "active": api_key.active,
    }
```

- [ ] **Step 4: Update frontend to send `X-API-Key` on revoke and patch**

In `frontend/src/api/client.ts`:

```typescript
export async function revokeApiKey(apiKey: string): Promise<{ revoked: boolean }> {
  return request<{ revoked: boolean }>(`/v1/api-keys/${encodeURIComponent(apiKey)}`, {
    method: "DELETE",
    headers: { "X-API-Key": apiKey },
  });
}

export async function updateApiKeyLimits(apiKey: string, input: UpdateApiKeyLimitsInput): Promise<ApiKeyRecord> {
  return request<ApiKeyRecord>(`/v1/api-keys/${encodeURIComponent(apiKey)}`, {
    method: "PATCH",
    headers: { "X-API-Key": apiKey },
    body: JSON.stringify(input),
  });
}
```

- [ ] **Step 5: Run all tests**

```bash
python3 -m pytest m2m-backend/tests/ -q
npm test --prefix frontend -- --run
```

Expected: all pass

- [ ] **Step 6: Commit**

```bash
git add m2m-backend/app/main.py m2m-backend/tests/test_api.py frontend/src/api/client.ts
git commit -m "security: require X-API-Key auth on DELETE and PATCH /v1/api-keys"
```

---

## Task 5: Document accepted risks (admin operations without full auth)

**Files:**
- Modify: `RUNBOOK.md` (add security notes section)

**Context:** The following endpoints are intentionally unauthenticated for the hackathon demo. This should be documented so reviewers don't think these are oversights.

| Endpoint | Risk | Accepted Because |
|---|---|---|
| `GET /v1/api-keys?wallet_id=` | Leaks api_key values | Required for UI flow; local-only demo |
| `POST /v1/wallets` | Unlimited wallet creation | No quota needed for demo |
| `POST /v1/wallets/{id}/fund` | Arbitrary balance injection | Stub mode only; not real funds |
| `GET /v1/ledger` | Full transaction history visible | Demo transparency |

- [ ] **Step 1: Add security section to RUNBOOK.md**

Append after the last section:

```markdown
## Security Notes (Hackathon Scope)

This platform is designed for local demonstration. The following are accepted, documented limitations:

### Protected endpoints
- `POST /v1/invoices/pay` — requires `X-API-Key` + `Idempotency-Key`
- `POST /v1/invoices` — requires `X-API-Key`
- `POST /v1/admin/reset` — requires `X-Admin-Token` header (set `ADMIN_TOKEN` env var)
- `DELETE /v1/api-keys/{key}` — requires `X-API-Key` matching the key
- `PATCH /v1/api-keys/{key}` — requires `X-API-Key` matching the key

### Intentionally unauthenticated (local demo)
- Wallet creation, listing, balance reads
- Ledger reads
- Invoice reads
- `POST /v1/wallets/{id}/fund` — only meaningful in stub mode (no real sats)

### Do NOT expose this stack to the public internet without adding:
- Full auth layer on all write operations
- Rate limiting on wallet/key creation
- HTTPS / TLS termination
- Postgres password rotation
```

- [ ] **Step 2: Commit**

```bash
git add RUNBOOK.md
git commit -m "docs: document security posture and accepted risks for hackathon"
```

---

## Task 6: Low-severity hardening

**Files:**
- Modify: `m2m-backend/app/main.py`

### 6a — HTML escape (already done in Task 2, skip if complete)

### 6b — Add `max_length` to open string fields

- [ ] **Step 1: Add max_length constraints to Pydantic models**

```python
class CreateWalletRequest(BaseModel):
    owner_id: str = Field(min_length=1, max_length=128)

class PayInvoiceRequest(BaseModel):
    invoice: str = Field(min_length=4, max_length=2048)
    amount_sats: int = Field(gt=0)
    merchant_agent_id: str = Field(min_length=1, max_length=128)

class SetupRequest(BaseModel):
    owner_id: str = Field(min_length=1, max_length=128)
    fund_sats: int = Field(default=1000, ge=0)
    tx_limit_sats: int = Field(default=500, gt=0)
    daily_limit_sats: int = Field(default=2000, gt=0)
```

### 6c — Bound `rate_limit_windows` to prevent unbounded memory

- [ ] **Step 2: Cap the rate_limit_windows dict size**

After the `rate_limit_windows: Dict[str, Deque[datetime]] = {}` declaration, add the constant:

```python
RATE_LIMIT_MAX_KEYS = 10_000  # cap in-memory dict size
```

In `_enforce_rate_limit`, add before `window.append(now)`:

```python
def _enforce_rate_limit(api_key: str) -> None:
    now = datetime.now(timezone.utc)
    # Evict oldest key if dict is too large (prevents unbounded memory growth)
    if api_key not in rate_limit_windows and len(rate_limit_windows) >= RATE_LIMIT_MAX_KEYS:
        oldest_key = next(iter(rate_limit_windows))
        del rate_limit_windows[oldest_key]
    window = rate_limit_windows.setdefault(api_key, deque())
    while window and (now - window[0]).total_seconds() >= 60:
        window.popleft()
    if len(window) >= RATE_LIMIT_PER_MINUTE:
        raise HTTPException(status_code=429, detail="rate limit exceeded")
    window.append(now)
```

- [ ] **Step 3: Run all tests**

```bash
python3 -m pytest m2m-backend/tests/ -q
npm test --prefix frontend -- --run
```

Expected: all pass

- [ ] **Step 4: Commit**

```bash
git add m2m-backend/app/main.py
git commit -m "security: max_length on string fields, cap rate_limit_windows memory"
```

---

## Task 7: Final verification checklist

- [ ] **Step 1: Verify no secrets in git**

```bash
git log --all -S "sk_m2m_" --oneline
git log --all -S "topic surround" --oneline
git log --all -S "LEXE_SEED=" --oneline
```

Expected: all empty (no output)

- [ ] **Step 2: Verify .env is not tracked**

```bash
git ls-files .env
```

Expected: empty output

- [ ] **Step 3: Confirm admin reset requires token**

```bash
curl -s -o /dev/null -w "%{http_code}" -X POST http://localhost:8000/v1/admin/reset
```

Expected: `401`

- [ ] **Step 4: Confirm PostgreSQL not accessible from host**

```bash
nc -z localhost 5432 && echo "EXPOSED" || echo "CLOSED"
```

Expected: `CLOSED`

- [ ] **Step 5: Confirm XSS is escaped**

```bash
curl -s -X POST http://localhost:8000/v1/wallets \
  -H "Content-Type: application/json" \
  -d '{"owner_id": "<script>alert(1)</script>"}' && \
curl -s http://localhost:8000/dashboard | grep -o "alert(1)"
```

Expected: no output (XSS not present)

- [ ] **Step 6: Run full test suite**

```bash
python3 -m pytest m2m-backend/tests/ -q && npm test --prefix frontend -- --run
```

Expected: 30+ backend tests pass, 13 frontend tests pass

- [ ] **Step 7: Final commit and push**

```bash
git push origin debug
```

---

## Spec Coverage Self-Review

| Requirement | Covered by |
|---|---|
| No exposed secrets/keys in code or git | Task 7 verification |
| No auth bypass on destructive endpoints | Task 1 (reset), Task 4 (revoke/patch) |
| XSS prevention | Task 2 |
| SQL injection prevention | Already PASS (ORM) |
| Infrastructure hardening | Task 3 (PostgreSQL, port binding) |
| Input validation | Task 6b |
| Memory safety | Task 6c |
| Documentation of remaining risks | Task 5 |
