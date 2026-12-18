#!/usr/bin/env bash
# Backup PartIntel n8n Docker volume + workflow exports (macOS/Linux/WSL)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
STAMP="$(date +%Y%m%d-%H%M%S)"
OUT="$ROOT/backups/$STAMP"
mkdir -p "$OUT"

echo "Stopping n8n briefly for a consistent volume copy..."
cd "$ROOT"
docker compose stop n8n
docker run --rm \
  -v partintel_n8n_data:/data:ro \
  -v "$OUT:/backup" \
  alpine tar -cf /backup/partintel_n8n_data.tar -C /data .
docker compose start n8n

cp -R "$ROOT/workflows" "$OUT/workflows" 2>/dev/null || true

echo "Backup written to $OUT"
echo "WARNING: Volume archive may contain encrypted credentials. Protect N8N_ENCRYPTION_KEY separately. Do not commit backups/."
