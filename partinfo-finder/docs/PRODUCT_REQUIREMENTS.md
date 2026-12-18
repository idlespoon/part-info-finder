# Product Requirements — PartIntel Build 0.3.1

**Product:** PartIntel  
**Milestone:** 0.3.1 — Reliable AI Product Identification  
**Owner:** Founder  
**Last updated:** 2026-12-18  
**Public deploy:** Not approved

## Direction

PartIntel identifies industrial replacement components from incomplete buyer information. Build 0.3.1 preserves the 0.3.0 multimodal flow and makes identification, matching, and sourcing evidence more reliable.

Users may identify components with photographs, descriptions, partial markings, dimensions, clarification answers, catalog candidates, supplier comparison, and RFQ.

## Buyer workflow

1. Upload a photograph
2. Describe a component
3. Enter partial markings
4. Provide dimensions
5. Answer clarification questions
6. Receive evidence-supported candidates
7. Compare supplier options
8. Submit an RFQ

## Evidence separation

The application keeps these layers separate:

- AI interpretation and hypotheses
- Documented product matches
- Technical compatibility
- Supplier offer verification

AI-generated guesses are never presented as verified engineering facts. Partial part numbers are not treated as exact documented matches. Visual similarity is not verified compatibility.

## Catalog integration

Approved product records use the versioned contract in `CATALOG_INTEGRATION_CONTRACT.md`. Demonstration records remain in use until approved supplier data is available. Live supplier information is not fabricated.

## Safety and cost

- Paid AI stays off without founder authorization
- Uploaded files stay private
- Demo catalog and demo offers stay labeled
- Missing price or delivery stays unknown
- Public deploy remains blocked

## Non-goals for 0.3.1

- Public production deploy
- Paid photograph OCR
- Direct reads of supplier staging data
- Autonomous purchasing
- Live inventory claims
