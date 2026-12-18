# PartInfo Finder — Documentation

**Product:** Industrial parts intelligence & procurement marketplace  
**Founder:** Leahcim Yelwarf  
**Launch market:** Cleveland, OH  
**Status:** Planning (Phase 0) — awaiting architecture approval  
**Codebase:** None yet. Workspace was empty; no prior PartInfo app exists.

---

## What this is

PartInfo Finder helps buyers find industrial parts, compare suppliers, and send RFQs. MVP scope is search, supplier comparison, and RFQ — **no checkout or payments**, **no web scraping**, and **no public deploy without founder approval**. Demo/seed data must be clearly labeled.

## How to use this docs set

| Doc | Purpose |
|-----|---------|
| [PRODUCT_REQUIREMENTS.md](./PRODUCT_REQUIREMENTS.md) | PRD: modules, pages, business model, constraints, MVP non-goals |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | Recommended stack, app shape, auth, AI, security, risks |
| [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md) | Initial Postgres schema (SQL DDL + rationale) |
| [DEVELOPMENT_ROADMAP.md](./DEVELOPMENT_ROADMAP.md) | Phases 1–7 incremental plan with exit criteria |

Read in that order for first review. Architecture and schema are the approval gates before implementation.

## Current status

- **Phase:** 0 — Planning docs only  
- **Implementation:** Not started (by design)  
- **Blocker:** Founder approval of architecture, schema direction, and Phase 1 scope

## Next step after approval

1. Confirm open decisions listed in `ARCHITECTURE.md` and the founder summary under `internal/`.  
2. Start **Phase 1** per `DEVELOPMENT_ROADMAP.md`: Next.js + TypeScript + Tailwind scaffold, Postgres + ORM, auth, and `is_demo` seed labeling — still **no public deploy**.

## Visual direction (for later UI work)

Modern B2B industrial SaaS: white / light gray surfaces, navy primary, teal/blue accents. No purple-default AI aesthetic; keep it clean and trustworthy for procurement users.
