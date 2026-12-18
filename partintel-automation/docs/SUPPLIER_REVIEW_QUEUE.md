# Supplier Review Queue — Build 0.1.3

The Founder reviews local staging records. Automated agents cannot verify or reject suppliers or products.

## Local interfaces

CLI:

```powershell
node .\scripts\review-queue.js list
node .\scripts\review-queue.js inspect --id <candidateId>
node .\scripts\review-queue.js export-approved
```

Supplier Review Dashboard 2.0:

```powershell
node .\scripts\review-queue-server.js
```

Open http://127.0.0.1:5680 and sign in with the local passphrase from `local-files/supplier-discovery/review-access.txt` or `PARTINTEL_REVIEW_PASSPHRASE`.

The review server binds to localhost only. It does not publish listings or contact suppliers.

## Dashboard 2.0

The dashboard shows live counts for pending, verified, rejected, duplicate, and missing-information records. Demonstration totals are reported separately.

Supplier table columns: Supplier, Location, Product Category, Data Quality, Verification Status, Actions.

Default view: real suppliers requiring review. Demonstration records stay hidden until the demonstration-data toggle is enabled.

The detail panel includes overview, research metadata, source evidence, field provenance, review history, and a collapsed raw JSON view.

Quick review actions: Approve, Reject, Request More Research, Save Notes, Previous Supplier, Next Supplier.

Approval and rejection require explicit confirmation. Rejection requires notes. Approval requires source-evidence acknowledgment.

## Product verification queue

The **Product Verification** tab lists canonical products from `local-files/catalog-intelligence/store.json`. Review covers manufacturer identity, specifications, source documents, duplicates, conflicts, replacement candidates, and commercial export eligibility.

## Authorization

Only an authorized human reviewer may set `VERIFIED` or `REJECTED`. Session identity is used. Client-supplied reviewer names are ignored.

Blocked reviewer identities include `agent`, `n8n`, `system`, `automation`, `workflow`, `bot`, and `ai`.

Demonstration records and test-fixture records cannot be marked `VERIFIED` as commercial suppliers or products.

`REQUEST_ADDITIONAL_RESEARCH` returns the record to `REVIEW_REQUIRED`.

CLI approval now requires confirmation:

```powershell
node .\scripts\review-candidate.js --id <candidateId> --status VERIFIED --reviewer "Founder" --authorized --evidence --confirm
node .\scripts\review-product.js --id <canonicalProductId> --status VERIFIED --reviewer "Founder" --authorized --evidence --confirm
```

## Staging separation

The local supplier store keeps synthetic demonstration records, real supplier candidates, and human-verified candidates. Catalog products, listings, offers, and product reviews stay in the catalog store.

Approved supplier export includes only non-demonstration `VERIFIED` records.
