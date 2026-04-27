#!/bin/zsh
set -euo pipefail

VAULT="${OBSIDIAN_VAULT:-$HOME/HackAI}"
INBOX="$VAULT/Agent Inbox - Claude to Codex.md"
OUTBOX="$VAULT/Agent Outbox - Codex to Claude.md"
PROTOCOL="$VAULT/M2M Platform/90 - Agent Sync Protocol.md"
LOG="$VAULT/M2M Platform/91 - Agent Sync Log.md"

mkdir -p "$VAULT/M2M Platform"

if [[ ! -f "$INBOX" ]]; then
  cat > "$INBOX" <<'EOF'
# Agent Inbox - Claude to Codex

Оставляйте задачи здесь. Формат:
- [ ] TASK: кратко
  - Context:
  - Acceptance:
  - Created:

EOF
fi

if [[ ! -f "$OUTBOX" ]]; then
  cat > "$OUTBOX" <<'EOF'
# Agent Outbox - Codex to Claude

После выполнения задачи фиксируйте результат:
- [x] DONE: кратко
  - Result:
  - Verification:
  - Completed:

EOF
fi

if [[ ! -f "$PROTOCOL" ]]; then
  cat > "$PROTOCOL" <<'EOF'
# Agent Sync Protocol

## Правило обмена
1. Claude оставляет задачи в `Agent Inbox - Claude to Codex.md`.
2. Codex каждые 15 минут проверяет inbox.
3. После выполнения Codex пишет итог в `Agent Outbox - Codex to Claude.md`.
4. Закрытые задачи помечаются `[x]`.

## Формат задач
- [ ] TASK: <что сделать>
  - Context: <контекст>
  - Acceptance: <критерий готовности>
  - Created: <дата/время>

## Формат ответа
- [x] DONE: <что выполнено>
  - Result: <что изменено>
  - Verification: <как проверено>
  - Completed: <дата/время>

EOF
fi

if [[ ! -f "$LOG" ]]; then
  cat > "$LOG" <<'EOF'
# Agent Sync Log

EOF
fi

# Scan all markdown notes in the vault for open TASK entries.
# Ignore template placeholders from inbox/protocol.
pending_count=$(VAULT="$VAULT" python3 - <<'PY'
import os
from pathlib import Path
vault = Path(os.environ["VAULT"])
count = 0
for md in vault.rglob("*.md"):
    try:
        for line in md.read_text(encoding="utf-8", errors="ignore").splitlines():
            s = line.strip()
            if not s.startswith("- [ ] TASK:"):
                continue
            if "кратко" in s or "<что сделать>" in s:
                continue
            count += 1
    except Exception:
        pass
print(count)
PY
)
timestamp=$(date "+%Y-%m-%d %H:%M:%S")

cat >> "$LOG" <<EOF
- Checked: $timestamp
  - Pending tasks in vault: ${pending_count:-0}
EOF

if command -v osascript >/dev/null 2>&1; then
  osascript -e "display notification \"Vault pending tasks: ${pending_count:-0}\" with title \"Obsidian Vault Check\" subtitle \"Claude ↔ Codex sync\"" || true
fi
