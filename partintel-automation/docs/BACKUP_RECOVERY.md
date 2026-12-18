# Backup & Recovery — PartIntel n8n

## What persists

| Asset | Location |
|-------|----------|
| SQLite DB, settings, encrypted credentials | Docker volume `partintel_n8n_data` |
| Workflow JSON exports (repo) | `workflows/` |
| Shared files | `local-files/` |
| Encryption key | `.env` → `N8N_ENCRYPTION_KEY` (**critical**) |

Without the encryption key, credential records in the volume cannot be decrypted.

## Backup (local only)

**Windows (PowerShell):**

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\backup.ps1
```

**macOS/Linux/WSL:**

```bash
./scripts/backup.sh
```

Output lands under `backups/<timestamp>/` (gitignored). Do **not** upload to third parties automatically.

## After computer restart

1. Start Docker Desktop.  
2. `cd partintel-automation && docker compose up -d`  
3. Open http://127.0.0.1:5679  

Named volumes survive restarts and `docker compose down` (unless you pass `-v`).

## Workflow export (manual)

In n8n: Workflow → `...` → Download / Export. Store under `workflows/` for version control (no credentials in export when possible).

## Recovery

1. Restore/create `.env` with the **same** `N8N_ENCRYPTION_KEY`.  
2. `docker volume create partintel_n8n_data` if needed.  
3. Extract tar into the volume:

```powershell
docker run --rm -v partintel_n8n_data:/data -v ${PWD}/backups/<stamp>:/backup alpine tar -xf /backup/partintel_n8n_data.tar -C /data
```

4. `docker compose up -d`

## Future cloud migration

Document separately when approved: move volume or export workflows → managed Postgres, reverse proxy, private networking. Not in scope for 0.1.0.
