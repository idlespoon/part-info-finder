# Architecture — PartInfo Finder (MVP)

**Status:** Recommendation for founder approval (Phase 0)  
**Stance:** Simplest suitable full-stack monolith; defer distributed systems until product proves demand.

---

## 1. Recommendation summary

| Concern | Choice | Why |
|---------|--------|-----|
| App shape | **Next.js App Router monolith** (UI + Route Handlers / Server Actions) | One deployable, TypeScript end-to-end, fits MVP team size |
| Language / UI | TypeScript + Tailwind | Founder stack preference; fast B2B UI iteration |
| Database | **Postgres** on managed free/cheap tier (**Neon** preferred) | SQL, FTS/trigram, serverless-friendly branching for demos |
| ORM | **Drizzle** | Lightweight, SQL-close schema-as-code, excellent Neon fit; less magic than Prisma for scoring queries |
| Auth | **Clerk** | Fastest path to admin + buyer + future supplier roles; hosted UI; Next.js App Router first-class |
| Search | Postgres `tsvector` + `pg_trgm` | Enough for curated catalog; no ES ops cost |
| Compare | Deterministic server-side scorer | Auditable trust rules; verified ≠ unverified |
| AI | Thin server adapter (`AiProvider`) → structured JSON | Swap OpenAI/Anthropic/etc.; never invent facts |
| Hosting (later) | Vercel or similar — **only after approval** | Not provisioned in Phase 0 |

## 2. System context

```
[Browser]
    │ HTTPS
    ▼
[Next.js App Router]
  ├── Server Components / Server Actions
  ├── Route Handlers (API-ready JSON for future suppliers)
  ├── Auth middleware (Clerk)
  └── AiAdapter (server-only)
         │
         ▼
[Postgres / Neon]  ← parts, suppliers, offerings, rfqs, audit fields
```

No separate Nest/Express API in MVP. Future public supplier API can grow from Route Handlers + the same schema.

## 3. Directory structure (proposed)

```
partinfo-finder/
  app/
    (marketing)/          # landing
    (app)/                # search, parts, compare, rfq, account
    admin/                # admin-only
    api/                  # versioned JSON where needed (rfq, search)
    sign-in/ sign-up/     # Clerk-hosted or embedded
  components/
    ui/                   # primitives
    search/ compare/ rfq/
  lib/
    db/                   # drizzle client, schema, migrations
    auth/                 # role helpers
    search/               # FTS/trigram query builders
    compare/              # scoring rules (pure functions + tests)
    ai/                   # AiProvider interface + implementations
  scripts/
    seed.ts               # demo seed; sets is_demo = true
  docs/                   # product docs (this set may live in Project store)
```

Exact monorepo vs single package: **single Next.js package** until a second consumer appears.

## 4. Dependencies (indicative)

**Runtime / app**

- `next`, `react`, `react-dom`
- `typescript`, `tailwindcss`, `zod`
- `drizzle-orm`, `@neondatabase/serverless` (or `postgres` driver)
- `@clerk/nextjs`
- AI SDK or thin `fetch` wrappers behind `AiProvider` (e.g. Vercel AI SDK **optional**; keep provider-agnostic)

**Dev**

- `drizzle-kit`, `eslint`, `prettier`, Vitest or Node test runner for compare/scoring unit tests

Avoid Elasticsearch, Redis, and queue infra until RFQ volume or search pain justifies them.

## 5. Auth choice — Clerk (vs Auth.js)

**Pick: Clerk**

| | Clerk | Auth.js / NextAuth |
|--|-------|-------------------|
| Setup | Minutes; hosted sign-in | More DIY pages/config |
| Roles | Organizations / public metadata for `admin` \| `buyer` \| `supplier` | Custom tables + session callbacks |
| MVP fit | Strong for admin + future supplier invites | Fine if wanting zero vendor lock-in day one |

**Tradeoff:** Vendor lock-in vs speed. For a founder MVP with role growth, Clerk wins. Revisit Auth.js only if cost or data residency becomes a blocker.

**Role model**

- `admin` — catalog + RFQ ops  
- `buyer` — create RFQs, view own  
- `supplier` — reserved; may be unused in early UI  
- Anonymous — search / part view / compare (read-only public catalog OK for MVP)

Protect `/admin/**` and RFQ mutations in middleware + server checks (defense in depth).

## 6. Data & search

- All durable state in Postgres.  
- Search: generated `search_vector` on parts (+ offerings text as needed); GIN indexes; `pg_trgm` for part-number fuzzy match.  
- See [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md).

## 7. Comparison engine

Server module `lib/compare/scoreOffering.ts`:

1. Inputs: structured offering + part fields + `verification_status` + `is_demo`.  
2. Outputs: `{ score, breakdown[], disclaimers[] }` — all deterministic.  
3. **Rules (initial):**  
   - Verified numeric fields outrank unverified for price/lead-time factors.  
   - Missing fields contribute `unknown` (neutral or slight penalty), never imputed values.  
   - `is_demo === true` caps trust component and forces disclaimer.  
   - Unverified price/inventory cannot win “best price / in stock” badges alone.  
4. Unit-tested pure functions; no LLM in the scoring path.

## 8. AI integration shape

```ts
// Conceptual — not implementation
interface AiProvider {
  completeStructured<T>(input: {
    system: string;
    user: string;
    schema: ZodSchema<T>;
  }): Promise<T>;
}
```

**Allowed MVP uses**

- Map messy buyer text → search filters / part-number candidates  
- Summarize RFQ notes for admin (optional)  
- Suggest clarifying questions (optional)

**Forbidden**

- Inventing specs, prices, MOQ, lead times, or inventory  
- “Filling gaps” in the catalog from model memory  
- Client-side API keys

Store provider name + model in env; adapter selected at runtime. Prefer returning only IDs / filter objects that are re-validated against Postgres.

## 9. Security

- Secrets in env / platform secret store; never `NEXT_PUBLIC_` for keys.  
- Clerk session validation on mutations.  
- Zod validate all inputs.  
- SQL via parameterized Drizzle only.  
- Admin actions audited lightly (`updated_by`, timestamps).  
- No scraping jobs or credentialed crawl configs in repo.  
- Demo data cannot be bulk-exported as “verified catalog” without flags.

## 10. Important technical decisions

1. **Monolith first** — Separate backend only when a second client or heavy background workload appears.  
2. **Drizzle over Prisma** — Closer to SQL for FTS/scoring; smaller runtime; migrations via drizzle-kit. Prisma remains acceptable if the team strongly prefers its DX; document a one-time choice before Phase 1.  
3. **Neon over self-hosted Postgres** — Branching for demo resets; free tier enough for MVP.  
4. **Public read, authenticated write** for RFQ — lowers friction for Cleveland demos.  
5. **API-ready tables** — `external_id`, `source`, status enums on suppliers/offerings for later partner ingest — without building the partner API now.  
6. **No public deploy** until founder sign-off; local + private preview only.

## 11. Unresolved requirements & risks

| Item | Risk | Needs |
|------|------|-------|
| Supplier UI timing | Scope creep vs RFQ dead-ends | Founder: admin-only vs supplier replies in MVP |
| Catalog provenance | Legal/trust if sources unclear | Written policy: demo vs licensed vs supplier-provided |
| Clerk cost / lock-in | Future migration cost | Accept for MVP or mandate Auth.js |
| Neon region / PII | Buyer contact on RFQs | Confirm US region; retention policy |
| Equivalence / cross-ref | Wrong “alternates” harm trust | Human-curated links only in MVP; no AI equivalents |
| Email delivery | RFQs missed if in-app only | Decide Resend/etc. phase |
| Public deploy gate | Accidental production | Explicit checklist before any public URL |

## 12. What “approved architecture” means

Founder agrees to: monolith Next.js, Neon Postgres + Drizzle, Clerk, Postgres FTS search, deterministic compare, thin AI adapter rules, demo labeling, and no public deploy without a further yes. Then Phase 1 may begin per [DEVELOPMENT_ROADMAP.md](./DEVELOPMENT_ROADMAP.md).
