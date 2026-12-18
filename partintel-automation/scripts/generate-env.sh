#!/usr/bin/env bash
# Generates .env for PartIntel n8n (macOS / Linux / WSL)
# Does not print the encryption key.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ENV_FILE="$ROOT/.env"

if [[ -f "$ENV_FILE" ]]; then
  echo ".env already exists — not overwriting. Delete it first if you want a new key."
  exit 1
fi

KEY="$(openssl rand -base64 32)"
cat >"$ENV_FILE" <<EOF
GENERIC_TIMEZONE=America/New_York
N8N_ENCRYPTION_KEY=$KEY
EOF

chmod 600 "$ENV_FILE"
echo "Created .env with a new encryption key (value not printed)."
echo "Keep this file private. Losing N8N_ENCRYPTION_KEY makes stored credentials unreadable."
