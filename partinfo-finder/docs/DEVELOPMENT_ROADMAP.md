# Development Roadmap — PartIntel

**Updated:** 2026-12-18 for Build 0.3.1  
**Rule:** No public deploy without founder approval.

## Completed locally in this workspace

- 0.1.x supplier discovery automation
- 0.2.0 QA foundation
- 0.3.0 multimodal identification experience in `partinfo-finder`
- 0.3.1 reliable identification, evidence separation, and catalog contract

## Build 0.3.1 status

Working local identification flow:

1. Photograph, description, partial markings, and dimensions
2. Private uploads
3. Demo interpretation with schema `0.3.1`
4. Clarification, including Unknown / Not Sure
5. Evidence-supported catalog matching
6. Supplier comparison, referrals, and RFQ with evidence
7. Versioned catalog integration contract using demonstration records

## Next recommended work

1. Founder review of the local 0.3.1 experience
2. Approve a supplier-record handoff that conforms to contract `0.3.1`
3. Connect Neon and apply `drizzle/0000_partintel_0_3_0.sql` in a non-production branch
4. Configure Clerk keys for authenticated RFQ in a private preview
5. Authorize a paid vision model only if the founder wants photograph OCR beyond demo extraction
6. Keep public deploy blocked

## Later

- Supplier portal
- Licensed catalog ingest
- Autonomous purchasing only after identification quality is proven
