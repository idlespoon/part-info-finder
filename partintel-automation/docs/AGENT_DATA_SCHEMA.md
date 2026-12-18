# Agent Data Schema — Build 0.1.2

Local staging schema for Supplier Discovery. This is **not** applied to production Neon.

Unknown values remain `null`. Empty strings are normalized to `null`. Source values are preserved in `originalSourceValues` and are not overwritten with AI-generated interpretations.

## Record classes

| Class | `isDemo` | `dataOrigin` | Commercial verification |
|-------|----------|--------------|-------------------------|
| Synthetic demonstration | `true` | `SYNTHETIC_DEMONSTRATION` | Not allowed |
| Test fixture | `false` | `TEST_FIXTURE_NOT_REAL_RESEARCH` | Not allowed |
| Real unverified candidate | `false` | `SOURCE_DISCOVERED_UNVERIFIED` | Human review required |
| Human-verified candidate | `false` | Source origin retained | `VERIFIED` only by authorized human |

Discovery does not imply partnership, inventory, pricing, delivery, or technical compatibility. Those claims remain `false` unless later separately verified.

## Supplier candidate

| Field | Type | Notes |
|-------|------|--------|
| `candidateId` | string | Stable local ID derived from identity fields plus source ID and coordinates; existing IDs are preserved on re-run by source ID |
| `companyName` | string \| null | As discovered |
| `normalizedCompanyName` | string \| null | Lowercased, punctuation and legal suffixes removed |
| `website` | string \| null | |
| `websiteDomain` | string \| null | Host without `www.` |
| `streetAddress` | string \| null | |
| `city` | string \| null | |
| `state` | string \| null | Ohio stored as `OH` |
| `postalCode` | string \| null | |
| `country` | string \| null | USA stored as `US` |
| `publicBusinessPhone` | string \| null | Public business number only |
| `publicBusinessEmail` | string \| null | Public business email only |
| `productCategories` | string[] | Controlled category keys |
| `supplierSpecialization` | string \| null | |
| `catalogUrl` | string \| null | |
| `onlinePurchasingAvailable` | boolean \| null | |
| `rfqAvailable` | boolean \| null | |
| `geographicServiceArea` | string \| null | |
| `latitude` / `longitude` | number \| null | Never invented |
| `coordinateSource` | string \| null | `SOURCE_REPORTED`, `CENSUS_GEOCODER`, or `DEMO_CITY_CENTROID` |
| `distanceMiles` | number \| null | Straight-line miles from the search origin when coordinates exist |
| `distanceType` | string | `STRAIGHT_LINE` |
| `drivingDistanceMiles` | null | Driving distance is not claimed without an authorized routing source |
| `geographicValidationStatus` | enum | `VALIDATED`, `SOURCE_COORDINATES`, `DEMO_CITY_CENTROID`, `INCOMPLETE` |
| `sourceReferences` | SourceReference[] | Required for factual claims |
| `fieldProvenance` | FieldProvenance[] | Per-field evidence |
| `fieldConflicts` | object[] | Conflicting values retained; records are not silently merged |
| `originalSourceValues` | object | Unmodified source values |
| `verificationStatus` | enum | `UNVERIFIED`, `REVIEW_REQUIRED`, `VERIFIED`, `REJECTED` |
| `duplicateStatus` | enum | `UNIQUE`, `DUPLICATE`, `BRANCH`, `SIMILAR_NAME`, `PARENT_SUBSIDIARY`, `CONFLICTING` |
| `duplicateOf` | string \| null | Candidate ID of the retained original |
| `branchOf` | string \| null | Candidate ID of a related location |
| `similarTo` | string \| null | Uncertain name match; not auto-merged |
| `matchConfidence` | number \| null | Deterministic confidence indicator |
| `researchPriorityScore` | number \| null | Research priority only |
| `dataQualityScore` | number \| null | Separate data-quality score |
| `discoveryTimestamp` | ISO-8601 \| null | |
| `lastVerificationTimestamp` | ISO-8601 \| null | Set only by human review |
| `providerId` | string \| null | Adapter that supplied the record |
| `isDemo` | boolean | `true` for synthetic demonstration records |
| `dataOrigin` | string \| null | See record classes |
| `partnershipImplied` | boolean | Always `false` at discovery |
| `inventoryClaimed` | boolean | Always `false` at discovery |
| `pricingClaimed` | boolean | Always `false` at discovery |

## Field provenance

| Field | Type |
|-------|------|
| `fieldName` | string |
| `fieldValue` | any \| null |
| `sourceIdentifier` | string \| null |
| `sourceUrl` | string \| null |
| `retrievedAt` | ISO-8601 \| null |
| `verificationStatus` | `SOURCE_REPORTED`, `CROSS_REFERENCED`, `HUMAN_VERIFIED`, `UNKNOWN`, `CONFLICTING` |

## Source reference

| Field | Type |
|-------|------|
| `sourceId` | string |
| `sourceType` | string |
| `title` | string |
| `url` | string \| null |
| `retrievedAt` | ISO-8601 |
| `fieldsSupported` | string[] |
| `notes` | string \| null |

## Local store file

`local-files/supplier-discovery/store.json`

```json
{
  "schemaVersion": "0.1.2",
  "candidates": [],
  "runs": [],
  "reviews": [],
  "usageLedger": []
}
```

- `candidates` — latest staging records
- `runs` — execution summaries
- `reviews` — human review actions
- `usageLedger` — provider request and cost accounting

JSON export contains `summary`, `candidates`, `scoringWeights`, and `dataQualityWeights`.

CSV export includes data-quality, geography, provider, and field-provenance columns.

## Duplicate vs branch vs similar name

- **DUPLICATE**: same normalized company at the same location, supported by matching domain, street, postal code, or phone
- **BRANCH**: related name or domain at a different city or street address
- **SIMILAR_NAME**: similar names without enough identifiers to merge
- **PARENT_SUBSIDIARY**: flagged relationship; records are not merged

Similar names are never auto-merged solely because company names look alike.

## Verification rules

| Status | Who may set it |
|--------|----------------|
| `UNVERIFIED` | Automated workflow |
| `REVIEW_REQUIRED` | Automated workflow |
| `VERIFIED` | Authorized human reviewer only |
| `REJECTED` | Authorized human reviewer only |

Automated workflows never publish records.
