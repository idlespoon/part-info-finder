# Architecture — PartIntel Autonomous Operations (Build 0.1.2)

## Runtime (this milestone)

```
[Founder browser] → http://127.0.0.1:5679
                         │
                         ▼
              [Docker: n8nio/n8n:3.6.8]
                         │
                         ▼
         Volume partintel_n8n_data (SQLite + encrypted creds)
```

- **n8n Community Edition**, pinned image `n8nio/n8n:3.6.8` (docs “stable” at pack time)  
- **SQLite** inside the volume (default) — local only  
- **No** Redis, Traefik, Kubernetes, Docker-in-Docker, or Neon production wiring  

Separate from the Next.js app in `partinfo-finder/`.

## Agent workforce (design)

### Active design (not fully automated yet)

| Agent | Purpose | Guardrails |
|-------|---------|------------|
| **Supplier Discovery** | Research Greater Cleveland industrial suppliers (bearings, motors, PT, hydraulics, pneumatics, electrical, MRO) | No fabricated partners; no unauthorized scraping; human verification before publish |
| **Operations Orchestrator** | Track runs, failures, duplicates, usage costs; draft founder briefings | No recurring schedules in 0.1.0; approvals required for outbound actions |

### Future agents (documented only)

| Agent | Proposed responsibility |
|-------|-------------------------|
| Catalog Intelligence | Structure supplier CSV/catalog signals into staging findings |
| Market Research | Cleveland market/category briefs from approved sources |
| Business Development | Draft outreach only after approval queues |
| Development QA | Smoke-check app routes / demos without production writes |

## Integration with PartIntel app (future)

App stack: Next.js, TypeScript, Neon, Drizzle, Clerk, Vercel.

n8n remains an **ops plane**. Findings land in **staging tables** (see `AGENT_ROADMAP.md` / schema proposal). Agents never auto-publish unverified suppliers to production catalog tables.

## Network posture

- Port bind: `127.0.0.1:5679` only  
- Webhooks stay local URLs in 0.1.0 (no public tunnel)  
- No privileged AI code sandboxes  
