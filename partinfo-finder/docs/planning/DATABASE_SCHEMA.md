# Database Schema — PartInfo Finder (Initial)

**Engine:** PostgreSQL 15+ (Neon or equivalent)  
**ORM:** Drizzle (schema mirrored in code in Phase 1)  
**Goal:** Searchable parts catalog, supplier offerings, RFQs, verification/demo flags, API-ready supplier listings — without payments tables.

---

## 1. Design principles

1. **Label trust in the row** — `is_demo`, `verification_status`, optional `verified_at` / `verified_by`.  
2. **Never invent** — nullable price/qty/lead-time; UI shows unknown.  
3. **Search in Postgres** — `tsvector` + trigram on part numbers.  
4. **API-ready** — `external_id`, `source`, soft `status` on suppliers & offerings for future ingest.  
5. **UUID PKs** — stable for public URLs and future APIs.

---

## 2. Enums

```sql
CREATE TYPE verification_status AS ENUM (
  'unverified',
  'pending',
  'verified',
  'rejected',
  'stale'
);

CREATE TYPE listing_status AS ENUM (
  'draft',
  'active',
  'paused',
  'archived'
);

CREATE TYPE rfq_status AS ENUM (
  'draft',
  'submitted',
  'in_review',
  'quoted',
  'closed',
  'cancelled'
);

CREATE TYPE user_role AS ENUM (
  'buyer',
  'admin',
  'supplier'
);
```

**Rationale:** Explicit statuses keep compare scoring and admin queues simple. Clerk remains source of auth identity; `app_users` maps Clerk IDs → roles/profile.

---

## 3. Core DDL

```sql
-- Extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- Auth profile mirror (Clerk user id as external key)
CREATE TABLE app_users (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clerk_user_id   TEXT NOT NULL UNIQUE,
  email           TEXT,
  display_name    TEXT,
  role            user_role NOT NULL DEFAULT 'buyer',
  company_name    TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE manufacturers (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT NOT NULL,
  slug        TEXT NOT NULL UNIQUE,
  website     TEXT,
  is_demo     BOOLEAN NOT NULL DEFAULT false,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE categories (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT NOT NULL,
  slug        TEXT NOT NULL UNIQUE,
  parent_id   UUID REFERENCES categories(id),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE parts (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  part_number          TEXT NOT NULL,
  normalized_part_number TEXT NOT NULL, -- uppercased / stripped for match
  manufacturer_id      UUID REFERENCES manufacturers(id),
  category_id          UUID REFERENCES categories(id),
  title                TEXT NOT NULL,
  description          TEXT,
  specs                JSONB NOT NULL DEFAULT '{}'::jsonb, -- only known keys
  unit_of_measure      TEXT,
  is_demo              BOOLEAN NOT NULL DEFAULT false,
  verification_status  verification_status NOT NULL DEFAULT 'unverified',
  verified_at          TIMESTAMPTZ,
  verified_by          UUID REFERENCES app_users(id),
  source               TEXT,          -- 'seed' | 'supplier' | 'manual' | ...
  external_id          TEXT,          -- future partner catalog id
  search_vector        tsvector,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (manufacturer_id, normalized_part_number)
);

CREATE TABLE suppliers (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name                 TEXT NOT NULL,
  slug                 TEXT NOT NULL UNIQUE,
  website              TEXT,
  phone                TEXT,
  email                TEXT,
  city                 TEXT,
  region               TEXT,          -- e.g. OH
  country              TEXT DEFAULT 'US',
  description          TEXT,
  is_demo              BOOLEAN NOT NULL DEFAULT false,
  verification_status  verification_status NOT NULL DEFAULT 'unverified',
  verified_at          TIMESTAMPTZ,
  verified_by          UUID REFERENCES app_users(id),
  status               listing_status NOT NULL DEFAULT 'draft',
  source               TEXT,
  external_id          TEXT,
  -- future API / claim
  claimed_by_user_id   UUID REFERENCES app_users(id),
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Offerings = supplier listing for a part (API-ready commercial row)
CREATE TABLE offerings (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  part_id              UUID NOT NULL REFERENCES parts(id) ON DELETE CASCADE,
  supplier_id          UUID NOT NULL REFERENCES suppliers(id) ON DELETE CASCADE,
  sku                  TEXT,
  price_cents          INTEGER,       -- nullable = unknown
  currency             CHAR(3) DEFAULT 'USD',
  min_order_qty        NUMERIC(12, 3),
  lead_time_days       INTEGER,
  quantity_available   NUMERIC(14, 3), -- nullable; never invent
  availability_note    TEXT,
  is_demo              BOOLEAN NOT NULL DEFAULT false,
  verification_status  verification_status NOT NULL DEFAULT 'unverified',
  verified_at          TIMESTAMPTZ,
  verified_by          UUID REFERENCES app_users(id),
  status               listing_status NOT NULL DEFAULT 'draft',
  source               TEXT,
  external_id          TEXT,
  last_verified_at     TIMESTAMPTZ,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (supplier_id, part_id, COALESCE(sku, ''))
);

-- Optional curated alternates (human only in MVP)
CREATE TABLE part_equivalents (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  part_id         UUID NOT NULL REFERENCES parts(id) ON DELETE CASCADE,
  equivalent_id   UUID NOT NULL REFERENCES parts(id) ON DELETE CASCADE,
  note            TEXT,
  is_demo         BOOLEAN NOT NULL DEFAULT false,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (part_id <> equivalent_id),
  UNIQUE (part_id, equivalent_id)
);

CREATE TABLE rfqs (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  buyer_user_id   UUID NOT NULL REFERENCES app_users(id),
  status          rfq_status NOT NULL DEFAULT 'draft',
  title           TEXT,
  needed_by       DATE,
  notes           TEXT,
  contact_email   TEXT,
  contact_phone   TEXT,
  is_demo         BOOLEAN NOT NULL DEFAULT false,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE rfq_lines (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rfq_id          UUID NOT NULL REFERENCES rfqs(id) ON DELETE CASCADE,
  part_id         UUID REFERENCES parts(id),
  offering_id     UUID REFERENCES offerings(id),
  supplier_id     UUID REFERENCES suppliers(id),
  quantity        NUMERIC(14, 3) NOT NULL,
  unit_of_measure TEXT,
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE rfq_events (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rfq_id      UUID NOT NULL REFERENCES rfqs(id) ON DELETE CASCADE,
  actor_id    UUID REFERENCES app_users(id),
  from_status rfq_status,
  to_status   rfq_status,
  message     TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

> Note: `UNIQUE (supplier_id, part_id, COALESCE(sku, ''))` is illustrative; in Postgres prefer a unique index on `(supplier_id, part_id, sku)` with `COALESCE` via expression index if sku is nullable.

```sql
CREATE UNIQUE INDEX offerings_supplier_part_sku_uidx
  ON offerings (supplier_id, part_id, (COALESCE(sku, '')));
```

---

## 4. Search indexes

```sql
-- Maintain search_vector (trigger or app-side on write)
-- Example weight: part_number A, title B, description C
CREATE INDEX parts_search_vector_idx ON parts USING GIN (search_vector);

CREATE INDEX parts_part_number_trgm_idx
  ON parts USING GIN (normalized_part_number gin_trgm_ops);

CREATE INDEX parts_title_trgm_idx
  ON parts USING GIN (title gin_trgm_ops);

CREATE INDEX parts_verification_idx ON parts (verification_status);
CREATE INDEX parts_is_demo_idx ON parts (is_demo);

CREATE INDEX offerings_part_id_idx ON offerings (part_id);
CREATE INDEX offerings_supplier_id_idx ON offerings (supplier_id);
CREATE INDEX offerings_status_active_idx ON offerings (status)
  WHERE status = 'active';

CREATE INDEX suppliers_region_idx ON suppliers (region);
CREATE INDEX suppliers_verification_idx ON suppliers (verification_status);

CREATE INDEX rfqs_buyer_idx ON rfqs (buyer_user_id);
CREATE INDEX rfqs_status_idx ON rfqs (status);
```

**Rationale:** GIN on `tsvector` for keyword search; trigram for typos / partial part numbers common in MRO. Partial index on active offerings keeps compare queries cheap.

---

## 5. Demo-data labeling

| Mechanism | Usage |
|-----------|--------|
| `is_demo BOOLEAN NOT NULL DEFAULT false` | On `parts`, `suppliers`, `offerings`, `manufacturers`, `rfqs`, `part_equivalents` |
| Seed script | All seed rows set `is_demo = true`, `source = 'seed'` |
| UI | Persistent “Demo” badge; compare disclaimer; admin filters |
| Verification | Demo rows may be `verified` *as demo-accurate* but must still show demo badge — verification ≠ production inventory |

**Rule:** Promoting a row out of demo requires clearing `is_demo` and setting verification via admin workflow — never silently.

---

## 6. Future API-ready supplier listings

Already present for later partner ingest / supplier sync:

- `suppliers.external_id`, `suppliers.source`, `suppliers.status`, `claimed_by_user_id`  
- `offerings.external_id`, `offerings.source`, `offerings.status`, `last_verified_at`  
- Stable UUIDs and JSON `parts.specs` with documented keys over free-form HTML  

MVP does **not** include public write APIs; schema avoids a second migration when they arrive.

---

## 7. Out of scope tables (intentionally absent)

- Payments, invoices, carts, subscriptions  
- Scrape jobs / raw crawl HTML  
- Vector embedding stores  
- Full CMS  

---

## 8. Migration approach (Phase 1+)

1. Author Drizzle schema matching this DDL.  
2. `drizzle-kit` migrations against Neon.  
3. Seed script sets demo flags and builds `search_vector`.  
4. Add trigger or application hook to refresh `search_vector` on part write.
