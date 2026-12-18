# Agent Roadmap & Staging Schema — PartIntel

## Build 0.1.0 scope

- n8n runtime healthy  
- Architecture documented  
- **No** recurring schedules  
- **No** Neon migrations without explicit founder approval  
- **No** auto-publish to production catalog  

## Build 0.1.2 scope

- Provider adapter architecture with live requests disabled until approval
- Field-level provenance and licensing gates
- Geographic validation without invented coordinates
- Separate data-quality scoring
- Local human review queue
- Still **no** Neon writes, schedules, paid APIs, scraping, or supplier outreach

## Build 0.1.1 scope

- Local Supplier Discovery Agent in n8n  
- Demonstration mode with labeled synthetic fixtures  
- Local staging files under `local-files/supplier-discovery/`  
- Human review required before `VERIFIED`  
- Still **no** Neon writes, schedules, paid APIs, or supplier outreach  

## Agent 1 — Supplier Discovery

**Goal:** Build a verified pipeline of Greater Cleveland industrial supplier *candidates*.

Categories: bearings, electric motors, mechanical power transmission, hydraulics, pneumatics, industrial electrical, general MRO.

**Outputs (staging):** name, location, website, categories, public contact, sources, verification_status, partnership_relevance.

**Rules:** No fabrication; no unauthorized scraping; human approval before any PartIntel catalog publish.

## Agent 2 — Operations Orchestrator

**Goal:** Coordinate approved workflows; produce founder briefings.

Tracks: executions, successes/failures, duplicate research, API cost estimates, tasks needing approval.

**Rules:** No schedules until approved; no silent outbound communications.

## Future agents

| Agent | Responsibility |
|-------|----------------|
| Catalog Intelligence | Normalize approved catalog uploads into staging findings |
| Market Research | Category/market briefs from licensed/public sources |
| Business Development | Draft BD materials only after approval_requests |
| Development QA | Non-destructive app smoke checks |

## Proposed staging tables (NOT applied)

For a future **staging** Neon branch / schema only — never auto-migrate production:

```sql
-- PROPOSAL ONLY — do not run against production without approval

CREATE TABLE agent_definitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'draft', -- draft|active|paused
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE agent_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id UUID REFERENCES agent_definitions(id),
  n8n_execution_id TEXT,
  status TEXT NOT NULL, -- running|success|failed|cancelled
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at TIMESTAMPTZ,
  summary JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE agent_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id UUID REFERENCES agent_runs(id) ON DELETE CASCADE,
  task_type TEXT NOT NULL,
  status TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  result JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE agent_findings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id UUID REFERENCES agent_runs(id),
  finding_type TEXT NOT NULL,
  content JSONB NOT NULL,
  verification_status TEXT NOT NULL DEFAULT 'unverified',
  is_demo BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE supplier_candidates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  location TEXT,
  website TEXT,
  categories TEXT[],
  public_contact JSONB,
  sources JSONB NOT NULL DEFAULT '[]'::jsonb,
  verification_status TEXT NOT NULL DEFAULT 'unverified',
  partnership_relevance TEXT,
  finding_id UUID REFERENCES agent_findings(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE approval_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_type TEXT NOT NULL,
  subject_id UUID NOT NULL,
  action TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending', -- pending|approved|rejected
  requested_by TEXT,
  decided_by TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  decided_at TIMESTAMPTZ
);

CREATE TABLE agent_usage_costs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id UUID REFERENCES agent_runs(id),
  provider TEXT,
  metric TEXT,
  quantity NUMERIC,
  estimated_usd NUMERIC,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

**Publishing rule:** `supplier_candidates` → production `suppliers` only via explicit founder/admin approval workflow.
