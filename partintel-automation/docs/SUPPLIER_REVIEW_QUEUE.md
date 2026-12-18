# Supplier Review Queue — Build 0.1.2

The Founder reviews local staging records. Automated agents cannot verify or reject suppliers.

## Local interfaces

CLI:

```powershell
node .\scripts\review-queue.js list
node .\scripts\review-queue.js inspect --id <candidateId>
node .\scripts\review-queue.js export-approved
```

Localhost review page:

```powershell
node .\scripts\review-queue-server.js
```

Open http://127.0.0.1:5680

The review server binds to localhost only. It does not publish listings or contact suppliers.

## Founder actions

1. View discovered suppliers
2. Inspect source references and field provenance
3. Review conflicting information
4. Identify duplicate candidates
5. Approve supplier records
6. Reject supplier records
7. Request additional research
8. Export approved records

## Review metadata

Each review stores:

- Candidate ID
- Review status
- Reviewer identity
- Review timestamp
- Review notes
- Fields approved
- Source evidence reviewed
- Review action

## Authorization

Only an authorized human reviewer may set `VERIFIED` or `REJECTED`.

Blocked reviewer identities include `agent`, `n8n`, `system`, `automation`, `workflow`, `bot`, and `ai`.

Demonstration records and test-fixture records cannot be marked `VERIFIED` as commercial suppliers.

`REQUEST_ADDITIONAL_RESEARCH` returns the record to `REVIEW_REQUIRED`.

## Staging separation

The local store keeps:

- Synthetic demonstration records (`isDemo: true`)
- Real unverified candidates
- Human-verified candidates

Approved export includes only non-demonstration `VERIFIED` records.

## Example review

```powershell
node .\scripts\review-candidate.js --id <candidateId> --status REJECTED --reviewer "Founder" --authorized --notes "Insufficient source evidence" --evidence
```
