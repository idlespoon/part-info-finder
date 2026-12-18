# Neon Integration — PartIntel Build 0.3.2

## Purpose

Vercel cannot persist identification sessions, RFQs, referrals, supplier applications, or uploaded files on the local filesystem. When `DATABASE_URL` is set, PartIntel writes those records through Drizzle and the Neon HTTP driver.

When `DATABASE_URL` is empty, the app uses the labeled local demo catalog and private `.data/` storage. That mode is for local development only.

## Isolation rules

- Preview and Development use Marketplace resource `partintel-mvp`.
- Production uses a separate Marketplace resource `partintel-mvp-prod`.
- Preview writes were not pointed at the production database.
- `DATABASE_URL` is not committed or printed.
- The catalog remains in labeled demonstration mode.

## Access path

Server-only modules:

- `partinfo-finder/lib/db/client.ts`
- `partinfo-finder/lib/store/db-store.ts`
- `partinfo-finder/lib/store/persist.ts`

Browser code never receives the connection string.

## Migrations

Applied to both Neon resources:

1. `partinfo-finder/drizzle/0000_partintel_0_3_0.sql`
2. `partinfo-finder/drizzle/0001_partintel_0_3_2.sql`

Identification now saves the session row before the usage row. Neon enforces `ai_usage_events.session_id` as a foreign key, so the earlier order failed on the live database.

## Persisted MVP records

| Record | Storage |
|--------|---------|
| Identification sessions | `identify_sessions.payload` |
| Uploaded files | `uploaded_files.content_base64`, private |
| Buyer RFQs | `rfqs` |
| Referral events | `referral_events` |
| Supplier applications | `supplier_applications` |
| Clerk-linked users | `app_users` |

## Current status — 2026-12-18

| Check | Result |
|-------|--------|
| Preview resource | `partintel-mvp` / `flat-glade-73131418` |
| Production resource | `partintel-mvp-prod` / `raspy-rain-88008254` |
| Plan | Neon Free via Vercel Marketplace |
| Region | `iad1` |
| Neon Auth | Off; Clerk remains the application auth provider |
| Preview schema | Applied |
| Production schema | Applied |
| Preview persistence | Session and referral rows verified |
| Production persistence | Identify POST/GET verified on https://partinfo.work |
