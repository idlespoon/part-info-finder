-- PartIntel accounts, feedback, and material costs.
-- Adds new tables only. No existing table is changed.
-- Apply to a Neon development branch first. Do not apply to production without founder review.

CREATE TABLE IF NOT EXISTS account_profiles (
  user_id TEXT PRIMARY KEY,
  display_name TEXT,
  company TEXT,
  trade TEXT,
  region TEXT,
  is_public BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS consent_events (
  id UUID PRIMARY KEY,
  user_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  granted BOOLEAN NOT NULL,
  version TEXT NOT NULL,
  wording TEXT NOT NULL,
  source TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS consent_events_user_idx ON consent_events (user_id, kind, created_at DESC);

CREATE TABLE IF NOT EXISTS saved_parts (
  id UUID PRIMARY KEY,
  user_id TEXT NOT NULL,
  part_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL,
  UNIQUE (user_id, part_id)
);

CREATE TABLE IF NOT EXISTS material_costs (
  id UUID PRIMARY KEY,
  user_id TEXT NOT NULL,
  item TEXT NOT NULL,
  manufacturer TEXT,
  part_number TEXT,
  manufacturer_key TEXT NOT NULL,
  part_key TEXT NOT NULL,
  unit_price NUMERIC(12, 4) NOT NULL CHECK (unit_price > 0),
  unit TEXT NOT NULL,
  quantity NUMERIC(14, 3) NOT NULL CHECK (quantity > 0),
  supplier TEXT,
  region TEXT,
  purchased_on DATE NOT NULL,
  shared BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS material_costs_user_idx ON material_costs (user_id);
CREATE INDEX IF NOT EXISTS material_costs_shared_idx ON material_costs (part_key, manufacturer_key) WHERE shared;

CREATE TABLE IF NOT EXISTS feedback_items (
  id UUID PRIMARY KEY,
  user_id TEXT,
  kind TEXT NOT NULL,
  verdict TEXT,
  comment TEXT NOT NULL,
  part_id TEXT,
  may_publish BOOLEAN NOT NULL DEFAULT false,
  may_contact BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'new',
  reply TEXT,
  published BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL,
  CHECK (NOT published OR may_publish)
);
CREATE INDEX IF NOT EXISTS feedback_items_user_idx ON feedback_items (user_id);
CREATE INDEX IF NOT EXISTS feedback_items_published_idx ON feedback_items (part_id) WHERE published;
