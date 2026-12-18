# Security — PartIntel n8n (Build 0.1.0)

## Controls in place (by design)

| Control | How |
|---------|-----|
| Localhost-only admin UI | `127.0.0.1:5679` port bind |
| Credential encryption at rest | `N8N_ENCRYPTION_KEY` in `.env` (not committed) |
| No secrets in Git | `.gitignore` excludes `.env`, backups, credentials |
| SQLite local only | Not wired to PartIntel Neon production |
| No public webhooks | Local `WEBHOOK_URL`; no ngrok/cloudflare tunnel in compose |
| No DinD / privileged runners | `N8N_RUNNERS_ENABLED=false`; no docker.sock mount for n8n |
| Owner account | Created by founder in UI — not agent-generated passwords |

## Must never do (0.1.0)

- Expose 5678 on `0.0.0.0` or LAN without explicit approval  
- Commit `.env` or print encryption keys in chat/logs  
- Give agents write credentials to production Neon  
- Enable unrestricted shell / code execution sandboxes for AI agents  
- Scrape supplier sites without authorization  
- Auto-publish unverified supplier records  

## Founder checklist

1. Generate `.env` with `scripts/generate-env.ps1` (or `.sh`).  
2. Back up `N8N_ENCRYPTION_KEY` in a password manager.  
3. Create a strong owner password in the n8n setup wizard.  
4. Confirm `docker compose ps` shows only localhost publishing.  
5. Do not share Docker Desktop “open to network” without review.
