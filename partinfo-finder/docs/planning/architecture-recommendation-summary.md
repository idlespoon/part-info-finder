---
cursor:
  subagentId: "bc-d321a033-e484-5d1c-94a1-a7bcd1f6c5df"
---

# Architecture recommendation — founder summary

**For:** Leahcim Yelwarf  
**Product:** PartInfo Finder  
**Date:** 2026-12-17 (America/New_York)

Full detail: `docs/ARCHITECTURE.md`, `docs/DATABASE_SCHEMA.md`, `docs/PRODUCT_REQUIREMENTS.md`, `docs/DEVELOPMENT_ROADMAP.md`.

---

## Recommendation

Ship MVP as a **single Next.js App Router** app (TypeScript + Tailwind): UI, Server Actions, and thin JSON routes together — no separate backend yet.

- **Postgres on Neon** + **Drizzle** (SQL-close, good for full-text/trigram and scoring queries).  
- **Clerk** for auth (admin + buyer now; supplier role reserved).  
- **Search:** Postgres FTS + trigram — not Elasticsearch.  
- **Compare:** deterministic server scoring; verified beats unverified; demo always disclosed.  
- **AI:** server-only adapter returning structured JSON; **never** invents specs, price, or inventory.  
- **Visual:** light B2B industrial (white/gray, navy, teal/blue).  
- **Deploy:** local / private only until you explicitly approve public launch.

## Schema highlights

Parts, manufacturers, categories, suppliers, offerings, RFQs (+ lines/events), and app user role mirror. Every catalog-facing row can carry **`is_demo`** and **`verification_status`**. Offerings/suppliers include **`external_id` / `source` / `status`** so paid listings or partner APIs can land later without a rewrite. Search uses `tsvector` + trigram indexes on part numbers.

## Risks needing your decisions

1. **Supplier replies in MVP?** Admin-handled RFQs only vs early supplier portal.  
2. **Clerk vs Auth.js** — recommend Clerk for speed; confirm you accept vendor lock-in for MVP.  
3. **Email on RFQ** — required for first Cleveland demos or in-app only?  
4. **Catalog policy** — what sources are allowed beyond labeled seed (supplier-provided only)?  
5. **Invite-only vs open landing** for soft launch.  
6. **Private preview hosting** — when (if ever) before public deploy approval.

## What to approve to start Phase 1

Approve: monolith Next.js, Neon + Drizzle, Clerk, Postgres search, deterministic compare rules, AI non-invention policy, demo labeling, and **no public deploy** without a further yes. Then Phase 1 is: scaffold, schema/migrations, auth, and `is_demo` seed — still docs-approved implementation, not a public product.
