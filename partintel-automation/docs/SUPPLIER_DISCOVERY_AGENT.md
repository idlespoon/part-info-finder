# Supplier Discovery Agent — Build 0.1.3

Workflow name: **PartIntel - Supplier Discovery Agent**  
Workflow ID: `fwKxd2njXinLrfQJ`

This workflow researches supplier *candidates* for Greater Cleveland industrial categories and stores structured staging records for later human review.

It does **not** publish suppliers, contact companies, or write to the production Neon database.

## What it does

1. Validate input and select a provider
2. Generate an execution ID
3. Initialize execution and cost limits
4. Discover supplier candidates through the selected adapter
5. Extract business information and preserve original source values
6. Normalize supplier records
7. Attach field-level provenance
8. Identify duplicates, branches, similar names, and conflicts
9. Validate geography without inventing coordinates
10. Validate source references
11. Calculate research priority and separate data-quality scores
12. Store results locally
13. Generate JSON/CSV reports
14. Return an execution summary for human review

The workflow uses a **manual trigger only**. Recurring schedules are not enabled.

## Default inputs

| Input | Default |
|-------|---------|
| Search location | Cleveland, Ohio |
| Search radius | 50 miles |
| Supplier category | all |
| Maximum candidates | 20 |
| Research depth | Standard |
| Research mode | demonstration |
| Provider | demonstration |
| Founder live-research approval | false |
| Founder spending authorization | 0 |

Supported categories:

- `industrial_bearings`
- `electric_motors`
- `mechanical_power_transmission`
- `hydraulics`
- `pneumatics`
- `industrial_electrical`
- `general_mro`
- `all`

Category-specific query examples used by live adapters, when later authorized:

- `industrial bearing suppliers Cleveland Ohio`
- `electric motor distributors Cleveland Ohio`
- `hydraulic equipment suppliers Cleveland Ohio`
- `industrial electrical distributors Cleveland Ohio`

## Demonstration mode

The n8n workflow default remains **demonstration mode** using labeled synthetic fixtures such as `DEMO Lakeshore Bearing House`.

These records:

- are fictional
- are marked `isDemo: true`
- use `dataOrigin: SYNTHETIC_DEMONSTRATION`
- must never be treated as real supplier research
- cannot be marked `VERIFIED` as commercial suppliers

Unknown fields remain `null`. The agent does not invent companies, addresses, coordinates, prices, inventory, or partnerships.

## Authorized OSM extract mode

After founder approval, Stage B used provider `osm_extract` against a local Geofabrik Ohio catalog. Those records are real source-reported candidates, not demonstration fixtures. They stay unverified until a human reviewer acts. Discovery is not partnership, inventory, pricing, delivery, or compatibility.

Prepare the catalog:

```powershell
node .\scripts\prepare-osm-extract.js --approved
```

The prepared catalog is `local-files/osm-extract/cleveland-supplier-candidates.json`. Inside n8n that path is `/files/osm-extract/cleveland-supplier-candidates.json`.

## Local URLs and paths

| Item | Value |
|------|--------|
| n8n UI | http://127.0.0.1:5679 |
| Review dashboard | http://127.0.0.1:5680 |
| Catalog staging | `local-files/catalog-intelligence/store.json` |
| Workflow JSON | `workflows/partintel-supplier-discovery-agent.json` |
| Staging store | `local-files/supplier-discovery/store.json` |
| Latest JSON export | `local-files/supplier-discovery/latest.json` |
| Latest CSV export | `local-files/supplier-discovery/latest.csv` |

Inside the container, staging files are written to `/files/supplier-discovery`.

## Rebuild the workflow JSON

Canonical logic lives under `src/supplier-discovery/`. After changing it:

```powershell
node .\scripts\build-workflow.js
```

The n8n Code node cannot `require` local project modules, so the workflow bundles those modules.

Then update the existing n8n workflow. Do not overwrite **PartIntel - Automation Health Check**. Do not create an uncontrolled duplicate.

## Related docs

- [LIVE_SOURCE_ADAPTERS.md](./LIVE_SOURCE_ADAPTERS.md)
- [SUPPLIER_DATA_LICENSING.md](./SUPPLIER_DATA_LICENSING.md)
- [SUPPLIER_REVIEW_QUEUE.md](./SUPPLIER_REVIEW_QUEUE.md)
- [AGENT_DATA_SCHEMA.md](./AGENT_DATA_SCHEMA.md)
- [AGENT_COST_CONTROLS.md](./AGENT_COST_CONTROLS.md)
- [AGENT_TESTING.md](./AGENT_TESTING.md)
- [BUILD_0.1.2_REPORT.md](./BUILD_0.1.2_REPORT.md)
- [CATALOG_INTELLIGENCE_AGENT.md](./CATALOG_INTELLIGENCE_AGENT.md)
- [BUILD_0.1.3_REPORT.md](./BUILD_0.1.3_REPORT.md)
