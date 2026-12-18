# Neon Integration — PartIntel Build 0.3.2

## Purpose

Vercel cannot persist identification sessions, RFQs, referrals, supplier applications, or uploaded files on the local filesystem. When `DATABASE_URL` is set, PartIntel writes those records through Drizzle and the Neon HTTP driver.

When `DATABASE_URL` is empty, the app uses the labeled local demo catalog and private `.data/` storage. That mode is for local development only.

## Isolation rules

- Use an isolated Neon development/staging branch for testing.
- Do not test against a production Neon database.
- Do not expose `DATABASE_URL`.
- Do not automatically import unverified supplier research records.
- Keep the catalog in labeled demonstration mode until approved records exist.

## Access path

Server-only modules:

- `partinfo-finder/lib/db/client.ts`
- `partinfo-finder/lib/store/db-store.ts`
- `partinfo-finder/lib/store/persist.ts`

Browser code never receives the connection string.

## Migrations

1. Apply `partinfo-finder/drizzle/0000_partintel_0_3_0.sql`
2. Apply `partinfo-finder/drizzle/0001_partintel_0_3_2.sql`

`0001` adds session payloads, private file bytes, Clerk ownership columns, RFQ commercial fields, text catalog IDs for demonstration records, and `supplier_applications`. It drops the original UUID foreign keys that would reject demo catalog IDs such as `part-6205-2rs`.

Review both files before execution. Apply them only to the isolated staging branch.

## Persisted MVP records

| Record | Storage |
|--------|---------|
| Identification sessions | `identify_sessions.payload` |
| Uploaded files | `uploaded_files.content_base64`, private |
| Buyer RFQs | `rfqs` |
| Referral events | `referral_events` |
| Supplier applications | `supplier_applications` |
| Clerk-linked users | `app_users` |

Upload size on Vercel is capped at 4 MB so request bodies stay under the platform limit.

## Current status — 2026-12-18

| Check | Result |
|-------|--------|
| `DATABASE_URL` in the agent environment | Not set |
| Neon API key | Not set |
| Staging branch created | No |
| Migrations applied | No |
| Live persistence verified | No |
| Local fallback persistence tests | Passed |

Neon staging remains blocked until the Founder provides a staging connection string or Neon API access.
