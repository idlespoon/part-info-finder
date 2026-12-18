# Agent Testing — Build 0.1.3

Tests use labeled synthetic fixtures only. They must not be mixed with verified commercial supplier records.

- Demonstration fixtures: `DEMO_CATALOG` in `src/supplier-discovery/providers/demonstration.js`
- Offline authorized-mode fixtures: `TEST_FIXTURE_CATALOG` in `src/supplier-discovery/providers/test-fixture.js`
- Provider contract fixtures: `tests/fixtures/live-provider-response.json`
- OSM extract fixture: `tests/fixtures/osm-extract-catalog.json`
- Catalog fixtures: `tests/fixtures/catalog/`

These fixtures are **not** real supplier research.

## Automated tests

From the project folder:

```powershell
node .\tests\run-tests.js
```

This runs:

1. Build 0.1.1 / 0.1.2 supplier intelligence regression (`tests/run-tests.js`)
2. Dashboard 2.0 suite (`tests/run-dashboard-tests.js`)
3. Catalog Intelligence suite (`tests/run-catalog-tests.js`)

Covered supplier cases include normalization, duplicate detection, branch relationships, source attribution, geographic validation, human approval, and review audit history.

Covered dashboard cases include rendering, summary counts, search, filtering, sorting, pagination, supplier detail, source evidence, quick review navigation, and approval/rejection authorization.

Covered catalog cases include CSV, XLSX, JSON, and PDF ingestion, OCR detection, source licensing, product normalization, duplicate/cross-supplier matching, specification conflicts, price freshness, availability history, and commercial export restrictions.

Dashboard and catalog mutation tests copy or create temporary stores. The live supplier staging file is hash-checked.

Host Node.js 17 was used for this suite. The tests avoid APIs that require Node 18+.

## Optional local engine run

Supplier discovery writes to the same staging folder as n8n. Prefer n8n execution for workflow verification.

```powershell
node .\scripts\run-discovery.js --persist
```

Catalog import against a temporary store:

```powershell
node .\scripts\run-catalog-import.js --file .\tests\fixtures\catalog\supplier-a.csv --classification SYNTHETIC_DEMONSTRATION --supplier demo
```

Add `--persist` only when a local catalog staging write is intended.

## n8n workflow verification

1. Confirm **PartIntel - Automation Health Check** is still present
2. Confirm **PartIntel - Supplier Discovery Agent** is present and inactive
3. Confirm **PartIntel - Catalog Intelligence Agent** is present and inactive after import
4. Execute the Supplier Discovery workflow in demonstration mode
5. Confirm structured candidate output
6. Confirm files under `local-files/supplier-discovery/`
7. Confirm no automated `VERIFIED` statuses
8. Confirm `liveResearchExecuted` is false

## Human review checks

Unauthorized verification must fail:

```powershell
node .\scripts\review-candidate.js --id <candidateId> --status VERIFIED --reviewer "bot"
```

Demonstration records must also fail commercial verification even with `--authorized`.

## What tests do not do

- Call paid APIs
- Call live Google Places, Overpass, Nominatim, or Census endpoints
- Scrape supplier websites
- Write to Neon
- Send supplier communications
- Activate schedules
- Claim that synthetic fixtures are real Cleveland suppliers
