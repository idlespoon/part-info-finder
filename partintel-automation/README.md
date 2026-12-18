# PartIntel Automation (n8n) — Build 0.1.3

Local Docker Compose pack for PartIntel’s autonomous ops plane (n8n Community Edition).

**Separate from** the Next.js website in `partinfo-finder/`.

## Status of this environment

Build 0.1.0 established the local n8n runtime.  
Build 0.1.1 added the **Supplier Discovery Agent**.  
Build 0.1.2 adds live-source adapters, provenance, geographic validation, data-quality scoring, and a local human review queue. Build 0.1.3 adds Supplier Review Dashboard 2.0 and Catalog Intelligence for authorized CSV, XLSX, JSON, and text-PDF catalogs. The n8n workflow default remains demonstration mode. Google Places, public Overpass, schedules, paid AI, and production writes remain disabled.

Local n8n UI: http://127.0.0.1:5679

## Quick start (local machine, after Docker Desktop works)

```powershell
cd partintel-automation
powershell -ExecutionPolicy Bypass -File .\scripts\generate-env.ps1
docker compose pull
docker compose up -d
```

Open http://127.0.0.1:5679 → sign in → keep **PartIntel - Automation Health Check** → import `workflows/partintel-supplier-discovery-agent.json` if it is not already imported → Execute.

## Docs

| Doc | Topic |
|-----|--------|
| [INSTALLATION.md](./docs/INSTALLATION.md) | Docker Desktop + compose steps |
| [ARCHITECTURE.md](./docs/ARCHITECTURE.md) | Runtime + agent design |
| [SECURITY.md](./docs/SECURITY.md) | Localhost, secrets, guardrails |
| [BACKUP_RECOVERY.md](./docs/BACKUP_RECOVERY.md) | Volumes, scripts, recovery |
| [AGENT_ROADMAP.md](./docs/AGENT_ROADMAP.md) | Agents + staging schema proposal |
| [SUPPLIER_DISCOVERY_AGENT.md](./docs/SUPPLIER_DISCOVERY_AGENT.md) | Build 0.1.2 workflow |
| [AGENT_DATA_SCHEMA.md](./docs/AGENT_DATA_SCHEMA.md) | Staging record schema |
| [AGENT_SECURITY.md](./docs/AGENT_SECURITY.md) | Discovery agent guardrails |
| [AGENT_COST_CONTROLS.md](./docs/AGENT_COST_CONTROLS.md) | Execution and cost limits |
| [AGENT_TESTING.md](./docs/AGENT_TESTING.md) | Repeatable tests |
| [BUILD_0.1.1_REPORT.md](./docs/BUILD_0.1.1_REPORT.md) | Prior milestone completion report |
| [LIVE_SOURCE_ADAPTERS.md](./docs/LIVE_SOURCE_ADAPTERS.md) | Provider adapters and source comparison |
| [SUPPLIER_DATA_LICENSING.md](./docs/SUPPLIER_DATA_LICENSING.md) | Licensing and retention rules |
| [SUPPLIER_REVIEW_QUEUE.md](./docs/SUPPLIER_REVIEW_QUEUE.md) | Local human review queue |
| [BUILD_0.1.2_REPORT.md](./docs/BUILD_0.1.2_REPORT.md) | Build 0.1.2 completion report |
| [CATALOG_INTELLIGENCE_AGENT.md](./docs/CATALOG_INTELLIGENCE_AGENT.md) | Catalog ingestion and staging |
| [PRODUCT_DATA_SCHEMA.md](./docs/PRODUCT_DATA_SCHEMA.md) | Canonical products, listings, offers |
| [PRODUCT_MATCHING_ENGINE.md](./docs/PRODUCT_MATCHING_ENGINE.md) | Match classifications |
| [PRODUCT_DATA_LICENSING.md](./docs/PRODUCT_DATA_LICENSING.md) | Catalog rights and export gates |
| [BUILD_0.1.3_REPORT.md](./docs/BUILD_0.1.3_REPORT.md) | Build 0.1.3 completion report |

## Image pin

`n8nio/n8n:3.6.8` (n8n docs “stable” at pack creation). Bump deliberately and retest.
