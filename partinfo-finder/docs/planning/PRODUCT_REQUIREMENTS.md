# Product Requirements — PartInfo Finder (MVP)

**Version:** 0.1 (Phase 0 brief)  
**Owner:** Leahcim Yelwarf  
**Market:** Cleveland, OH first; B2B industrial buyers and local suppliers  
**Last updated:** 2026-12-17

---

## 1. Vision

PartInfo Finder is an industrial parts intelligence and procurement marketplace. Buyers search for parts, compare suppliers with transparent verification signals, and request quotes (RFQ). The product builds trust through labeled data quality — never inventing specs, prices, or inventory.

## 2. Problem

Industrial buyers waste time hunting parts across catalogs, spreadsheets, and phone calls. Supplier claims vary in reliability. Early-stage marketplaces often overpromise scraping and live inventory; PartInfo will start with curated/demo-labeled data and human RFQ workflows.

## 3. Target users (MVP)

| Persona | Needs |
|---------|--------|
| **Buyer** (MRO / plant / contractor) | Find a part by number or description; compare options; send RFQ |
| **Admin** (founder / ops) | Manage catalog seed data, suppliers, verification status, RFQs |
| **Supplier** (future) | Claim listing, respond to RFQs — role reserved in auth; light or deferred UI in MVP |

## 4. Business model (directional)

- **Near term:** Manual / relationship-driven supplier onboarding in Cleveland; RFQ facilitation; demo catalog for sales conversations.  
- **Later (post-MVP):** Paid supplier listings, featured placement, lead fees on RFQs, API access for supplier catalogs — schema should stay API-ready without building monetization in MVP.  
- **Not in MVP:** Payments, checkout, subscriptions billing, escrow.

## 5. MVP modules

### 5.1 Search

- Search by part number, manufacturer, description / keywords.  
- Filters: category, manufacturer, verification status, availability signal (if present), supplier region (Cleveland / OH bias).  
- Results show verification badge and **demo** badge when applicable.  
- Engine: Postgres full-text / trigram (no Elasticsearch in MVP).

### 5.2 Part detail

- Specs table from structured fields only (no AI-invented attributes).  
- Linked suppliers / offerings with price if known, MOQ, lead time, verification.  
- Clear “Demo data” labeling when `is_demo` is true.

### 5.3 Supplier compare

- Side-by-side compare of 2–N offerings for the same or equivalent part.  
- **Deterministic server-side scoring** with explicit rules for verified vs unverified data (see Architecture).  
- Score breakdown visible to users (trust > clever black box).

### 5.4 RFQ

- Buyer submits RFQ against one or more offerings / suppliers.  
- Captures qty, needed-by date, notes, contact.  
- Admin (and later supplier) can view status: `draft` → `submitted` → `in_review` → `quoted` / `closed` / `cancelled`.  
- No payment or purchase order execution.

### 5.5 Admin (minimal)

- CRUD or seed management for parts, suppliers, offerings.  
- Set `verification_status`, `is_demo`.  
- View / update RFQ status.  
- No public “anyone can upload scrapes” path.

## 6. Suggested pages (MVP)

| Route (indicative) | Audience | Purpose |
|--------------------|----------|---------|
| `/` | Public | Landing: brand + search CTA |
| `/search` | Public / signed-in | Results + filters |
| `/parts/[id]` | Public / signed-in | Part detail + offerings |
| `/compare` | Public / signed-in | Comparison table + scores |
| `/rfq/new` | Signed-in buyer | Create RFQ |
| `/rfq/[id]` | Owner / admin | RFQ status |
| `/account` | Signed-in | Profile / my RFQs |
| `/admin` | Admin | Catalog, suppliers, RFQ queue |
| `/sign-in`, `/sign-up` | Auth | Managed auth flows |

Exact paths may follow App Router conventions; names above are product intent.

## 7. Functional requirements

1. Search returns ranked parts with demo/verification flags in UI.  
2. Comparison never treats unverified fields as equal to verified ones in scoring.  
3. AI may help paraphrase search queries or structure free-text into filters — **must not invent specs, price, or inventory**.  
4. All demo seed rows are queryable and visually labeled.  
5. RFQ creates durable records; email notify is nice-to-have, in-app status is required.  
6. Server-side secrets only (DB, auth, AI keys).  
7. Role model supports `admin`, `buyer`, and future `supplier` without a second auth system.

## 8. Non-functional requirements

- **Trust:** Prefer empty / “unknown” over fabricated data.  
- **Performance:** Search usable on curated MVP catalog (thousands of rows, not millions).  
- **Security:** Auth on RFQ and admin; CSRF-safe mutations; no client-exposed API keys.  
- **Compliance posture:** No scraping pipelines; respect supplier-provided / licensed / demo data only.  
- **Deploy:** Local / private preview only until founder approves public deploy.  
- **A11y / responsive:** Usable on desktop first; mobile-readable search and RFQ forms.

## 9. Constraints (hard)

- No checkout / payments in MVP.  
- No scraping (automated or “just for demos”).  
- Demo data must be labeled (`is_demo` and UI).  
- No public production deploy without explicit approval.  
- Stack preference: Next.js + TypeScript + Tailwind, Postgres, managed auth, provider-independent AI adapter, server-side keys.  
- Visual: white/light gray, navy primary, teal/blue accents — modern B2B industrial SaaS.

## 10. Non-goals (MVP)

- Live inventory sync / EDI / punchout.  
- Elasticsearch / OpenSearch / vector DB as primary search.  
- Separate microservice backend.  
- Mobile native apps.  
- Multi-currency marketplace checkout.  
- Automated competitor price scraping.  
- Supplier self-serve billing portal.  
- Guaranteeing cross-manufacturer “exact equivalent” without human/rules review.

## 11. Success criteria (MVP)

- A Cleveland buyer can find a labeled demo part, compare two suppliers, and submit an RFQ.  
- Admin can see the RFQ and mark status.  
- UI never presents demo or unverified data as live verified inventory.  
- Architecture and schema are ready to grow into paid listings / API without rewrite.

## 12. Open product questions (founder)

1. Is supplier portal UI in MVP or admin-only RFQ handling first?  
2. Soft launch list: invite-only buyers vs open Cleveland landing?  
3. Minimum catalog size and categories for first demo conversations?  
4. RFQ notification: email required for Phase 1–3 or deferred?
