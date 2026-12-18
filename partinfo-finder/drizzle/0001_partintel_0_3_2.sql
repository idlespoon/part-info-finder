-- PartIntel Build 0.3.2 persistence migration.
-- Apply only to an isolated Neon development/staging branch.
-- Do not apply to production without founder review.
-- Demo catalog IDs are text, not UUIDs.

ALTER TABLE identify_sessions ADD COLUMN IF NOT EXISTS payload JSONB;

ALTER TABLE uploaded_files ADD COLUMN IF NOT EXISTS clerk_user_id TEXT;
ALTER TABLE uploaded_files ADD COLUMN IF NOT EXISTS content_base64 TEXT;
ALTER TABLE uploaded_files DROP CONSTRAINT IF EXISTS uploaded_files_session_id_fkey;
ALTER TABLE uploaded_files ALTER COLUMN session_id TYPE TEXT USING session_id::text;

ALTER TABLE product_matches DROP CONSTRAINT IF EXISTS product_matches_part_id_fkey;
ALTER TABLE product_matches ALTER COLUMN part_id TYPE TEXT USING part_id::text;

ALTER TABLE rfqs ADD COLUMN IF NOT EXISTS clerk_user_id TEXT;
ALTER TABLE rfqs ADD COLUMN IF NOT EXISTS quantity INTEGER NOT NULL DEFAULT 1;
ALTER TABLE rfqs ADD COLUMN IF NOT EXISTS part_id TEXT;
ALTER TABLE rfqs ADD COLUMN IF NOT EXISTS offering_id TEXT;

ALTER TABLE referral_events ADD COLUMN IF NOT EXISTS clerk_user_id TEXT;
ALTER TABLE referral_events DROP CONSTRAINT IF EXISTS referral_events_offering_id_fkey;
ALTER TABLE referral_events DROP CONSTRAINT IF EXISTS referral_events_supplier_id_fkey;
ALTER TABLE referral_events ALTER COLUMN offering_id TYPE TEXT USING offering_id::text;
ALTER TABLE referral_events ALTER COLUMN supplier_id TYPE TEXT USING supplier_id::text;

CREATE TABLE IF NOT EXISTS supplier_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key TEXT NOT NULL,
  clerk_user_id TEXT,
  company_name TEXT NOT NULL,
  contact_email TEXT NOT NULL,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'submitted',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS rfqs_owner_idx ON rfqs (owner_key);
CREATE INDEX IF NOT EXISTS rfqs_clerk_user_idx ON rfqs (clerk_user_id);
CREATE INDEX IF NOT EXISTS identify_sessions_clerk_user_idx ON identify_sessions (clerk_user_id);
CREATE INDEX IF NOT EXISTS uploaded_files_clerk_user_idx ON uploaded_files (clerk_user_id);
CREATE INDEX IF NOT EXISTS supplier_applications_owner_idx ON supplier_applications (owner_key);
