# UX Improvements — Build 0.3.3

**Date:** 2026-12-18  
**Scope:** Buyer-facing identification, clarification, results, catalog, product details, supplier comparison, and RFQ drafts.

## Identification

`/identify` now starts with **What are you trying to find?** and four options:

- Upload a Photo
- Describe a Part
- Enter a Part Number
- Upload Documentation

Users can select more than one option. Additional fields appear only for the selected inputs. Existing identification, upload, matching, and clarification APIs are unchanged.

## Clarification

The clarification engine still asks at most two questions. It now:

- Skips details already present in the interpretation or earlier answers
- Uses category-aware prompts when the category is known
- Keeps **Unknown / Not sure**
- Shows saved answers
- Reports progress without a certainty score

## Results

Results use readable labels and four buyer sections:

- What we understand
- What we still need
- Possible product matches
- Next actions

User-provided facts, extracted facts, AI hypotheses, and catalog specifications stay labeled separately. Raw metadata remains in an expandable technical section. Specifications are not invented.

## Catalog and product details

Catalog search now supports manufacturer and category filters, result counts, compact cards, verification labels, and demonstration labels. Product pages replace keys such as `bore_mm` with labels such as **Bore diameter** and keep stored units and source provenance.

## Supplier comparison

Comparison now leads with compatibility context, availability, total acquisition cost, delivery, and freshness. Unknown price or shipping is never treated as zero. Because shipping is not documented, total acquisition cost stays unknown even when an item price is present. Internal scoring remains available in an expandable section. Demo listings stay labeled as demonstration data.

## RFQ drafts

Buyers can prepare an RFQ before signing in. The draft is stored in `sessionStorage`, restored after the sign-in redirect, and submitted only after authentication when Clerk is configured. Server-side RFQ authorization is unchanged: unsigned submission still returns 401 when Clerk is configured.

## Visual treatment

The existing PartIntel navy, white, light gray, and teal system was kept. Header wrapping, card spacing, and mobile stacking were tightened. No unrelated redesign was introduced.

## Verification

Local browser checks covered progressive identification, `6205-2RS` results, catalog filters, readable specifications, comparison columns, RFQ draft restore, and a 390px identification layout. Preview HTML confirmed the same buyer surfaces.
