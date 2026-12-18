# Development Roadmap — PartInfo Finder

**Model:** Incremental MVP. Each phase has exit criteria.  
**Hard rules throughout:** No scraping. Demo data labeled. No public deploy without founder approval. No checkout/payments.

---

## Phase 0 — Planning (current)

**Deliverables:** Product requirements, architecture, schema, this roadmap, founder summary.  
**Exit criteria:**

- [x] Docs written under Project `docs/`  
- [ ] Founder approves architecture stance (stack, auth, ORM, search, AI rules)  
- [ ] Founder answers open questions blocking Phase 1 (see Architecture + summary)

**Next:** Phase 1 only after approval.

---

## Phase 1 — Foundation

**Goal:** Runnable local app shell with DB, auth, and demo seed — no marketplace UX yet.

**Work**

- Scaffold Next.js (App Router) + TypeScript + Tailwind  
- Neon Postgres + Drizzle schema/migrations from `DATABASE_SCHEMA.md`  
- Clerk auth; map users → `app_users` with `admin` / `buyer`  
- Env-based secrets; middleware stub for `/admin`  
- Seed script: manufacturers, categories, parts, suppliers, offerings with `is_demo = true`  
- Minimal design tokens: white/light gray, navy, teal/blue  

**Exit criteria**

- [ ] `dev` boots locally against Neon (or local Postgres)  
- [ ] Migrations apply cleanly; seed inserts labeled demo rows  
- [ ] Sign-in works; admin role can hit a placeholder `/admin` page  
- [ ] No public production deploy  

---

## Phase 2 — Search & part detail

**Goal:** Buyer can find labeled demo parts and open a detail page.

**Work**

- Search UI + server query (`tsvector` + trigram)  
- Filters: category, manufacturer, verification, demo  
- Part detail: specs from JSON, offerings list, demo/verification badges  
- Empty / unknown states (no fabricated specs)  

**Exit criteria**

- [ ] Keyword and part-number search return expected seed hits  
- [ ] Demo badge visible on demo parts/offerings  
- [ ] Unverified fields render as unknown, not guessed  

---

## Phase 3 — Supplier compare

**Goal:** Deterministic side-by-side comparison with trust-aware scoring.

**Work**

- Compare page (2–N offerings)  
- Pure scoring module + unit tests  
- Score breakdown + disclaimers for demo/unverified  
- Rules: verified > unverified; no invented price/stock winners  

**Exit criteria**

- [ ] Same inputs always yield same score  
- [ ] Demo/unverified cannot claim “best verified price” alone  
- [ ] Tests cover core rule matrix  

---

## Phase 4 — RFQ flow

**Goal:** Authenticated buyer submits RFQ; admin can process status.

**Work**

- `/rfq/new` multi-line form (part/offering/qty/notes)  
- Persist `rfqs`, `rfq_lines`, `rfq_events`  
- Buyer “my RFQs”; admin RFQ queue + status transitions  
- Optional: email notify (only if founder approved in Phase 0/1)  

**Exit criteria**

- [ ] Buyer submits RFQ end-to-end on demo catalog  
- [ ] Admin moves `submitted` → `in_review` → `quoted` / `closed`  
- [ ] Unauthorized users cannot read others’ RFQs  

---

## Phase 5 — Admin catalog ops

**Goal:** Operate catalog without raw SQL.

**Work**

- Admin CRUD (or guided edit) for parts, suppliers, offerings  
- Set `verification_status`, clear/set `is_demo`, `listing_status`  
- Basic audit via `updated_at` / `verified_by`  
- Guardrails: cannot publish scrape imports (no import-from-URL features)  

**Exit criteria**

- [ ] Admin can correct a part and verify an offering  
- [ ] Promoting off demo requires explicit action  
- [ ] Non-admins denied  

---

## Phase 6 — AI assist (thin, safe)

**Goal:** Optional AI for query understanding only — never catalog invention.

**Work**

- `AiProvider` server adapter + one concrete provider  
- Structured JSON output validated with Zod  
- Use case: natural-language → search filters / part-number candidates, then **re-query Postgres**  
- Logging/redaction for prompts; keys server-only  
- UI copy: “Suggestions from your catalog only”  

**Exit criteria**

- [ ] Adapter swappable via env  
- [ ] Model cannot write specs/price/inventory into DB  
- [ ] Failure falls back to plain search  

---

## Phase 7 — Hardening & private preview

**Goal:** Cleveland demo-ready private preview; still gated from public prod.

**Work**

- Polish landing (brand-first B2B industrial look)  
- A11y pass on search/RFQ; loading/error states  
- Basic analytics (privacy-light) optional  
- Checklist: secrets, role tests, demo labeling QA, backup/branch strategy on Neon  
- **Private** preview URL only if founder approves preview (≠ public launch)  

**Exit criteria**

- [ ] Founder can run a Cleveland buyer demo: search → compare → RFQ → admin status  
- [ ] Written “public deploy approval” checklist remains unsatisfied until explicit yes  
- [ ] Known issues documented; no silent demo/production confusion  

---

## After Phase 7 (out of this roadmap)

Possible later tracks (not scheduled): supplier portal, paid listings, partner catalog API, email/SLA workflows, Elasticsearch only if Postgres search fails at scale, payments — each as a new approved phase.

---

## Dependency sketch

```
Phase 0 ──► 1 Foundation ──► 2 Search ──► 3 Compare ──► 4 RFQ
                │                              │
                └──────────► 5 Admin ◄─────────┘
                                │
                                ▼
                           6 AI assist
                                │
                                ▼
                        7 Private preview
```

Phases 5 and 6 can partially overlap with 4 after RFQ create works; do not start 6 before search re-validation exists (Phase 2).
