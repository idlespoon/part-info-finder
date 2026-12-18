# Database Schema — PartIntel Build 0.3.2

Engine: PostgreSQL / Neon  
ORM: Drizzle  
Local demo: private JSON/file store when `DATABASE_URL` is unset

The 0.3.0 catalog tables remain: `app_users`, `manufacturers`, `categories`, `parts`, `suppliers`, `offerings`, `rfqs`.

## Persistence tables used by the MVP

| Table | Purpose |
|-------|---------|
| `identify_sessions` | Identification sessions; 0.3.2 stores the full session JSON in `payload` |
| `uploaded_files` | Private customer files; bytes stored as `content_base64` when Neon is configured |
| `clarification_turns` | Questions and answers |
| `product_matches` | Match classification; `part_id` is text so demo catalog IDs can persist |
| `ai_usage_events` | Model usage and estimated cost |
| `rfqs` | Buyer RFQs with owner key, Clerk user ID, quantity, part, and offering |
| `referral_events` | Referral tracking with text offering and supplier IDs |
| `supplier_applications` | Supplier applications that do not create live listings |
| `app_users` | Clerk-linked buyer, admin, and supplier roles |

`uploaded_files.is_public` must remain false.

Until Neon is connected, local demonstration uses the labeled demo catalog and `.data/` storage. Vercel previews must set `DATABASE_URL` because the serverless filesystem is ephemeral.

SQL:

- [`../drizzle/0000_partintel_0_3_0.sql`](../drizzle/0000_partintel_0_3_0.sql)
- [`../drizzle/0001_partintel_0_3_2.sql`](../drizzle/0001_partintel_0_3_2.sql)

Drizzle: [`../lib/db/schema.ts`](../lib/db/schema.ts)  
Contract: [`./CATALOG_INTEGRATION_CONTRACT.md`](./CATALOG_INTEGRATION_CONTRACT.md)

Apply Neon migrations only to an isolated development/staging branch after founder review. Do not import unverified supplier research records.
