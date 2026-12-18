# Agent Testing — Build 0.1.2

Tests use labeled synthetic fixtures only. They must not be mixed with verified commercial supplier records.

- Demonstration fixtures: `DEMO_CATALOG` in `src/supplier-discovery/providers/demonstration.js`
- Offline authorized-mode fixtures: `TEST_FIXTURE_CATALOG` in `src/supplier-discovery/providers/test-fixture.js`
- Provider contract fixtures: `tests/fixtures/live-provider-response.json`
- OSM extract fixture: `tests/fixtures/osm-extract-catalog.json`

These fixtures are **not** real supplier research.

## Automated tests

From the project folder:

```powershell
node .\tests\run-tests.js
```

Covered cases:

- All Build 0.1.1 regression cases
- Provider response validation
- Missing API credentials
- Invalid source responses
- Rate-limit handling
- Provider request limits
- Licensing restrictions
- Source attribution and field provenance
- Conflicting field values
- Duplicate records across providers
- Separate supplier branches
- Geographic distance calculations
- Missing coordinates
- Data-quality scoring
- Human review authorization
- Review audit logging
- Export filtering
- Paid-call prevention
- Demonstration mode regression
- AuthorizedLiveProvider contract
- Bounded retries
- Preservation of existing demonstration candidate IDs
- OSM extract classifier exclusions
- OSM extract live search blocked without founder approval
- Same-name OSM branches keep distinct candidate IDs
- Approved OSM extract fixture run stays unverified

Host Node.js 17 was used for this suite. The tests avoid APIs that require Node 18+.

## Optional local engine run

This writes to the same staging folder as n8n. Prefer n8n execution for workflow verification.

```powershell
node .\scripts\run-discovery.js --persist
```

## n8n workflow verification

1. Confirm **PartIntel - Automation Health Check** is still present
2. Confirm **PartIntel - Supplier Discovery Agent** is present and inactive
3. Execute the Supplier Discovery workflow in demonstration mode
4. Confirm structured candidate output
5. Confirm files under `local-files/supplier-discovery/`
6. Confirm duplicate and branch flags
7. Confirm JSON and CSV exports
8. Confirm no `VERIFIED` statuses
9. Confirm demonstration labeling
10. Confirm `liveResearchExecuted` is false

CLI execution path used when the UI password is not available to the agent:

```powershell
docker compose stop n8n
docker compose run --rm --no-deps n8n execute --id=fwKxd2njXinLrfQJ --rawOutput
docker compose start n8n
```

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
