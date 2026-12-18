# Product Data Schema — Build 0.1.3

Catalog staging is stored separately from supplier discovery records.

| Store | Path |
|-------|------|
| Supplier candidates | `local-files/supplier-discovery/store.json` |
| Catalog intelligence | `local-files/catalog-intelligence/store.json` |

Schema migrations are additive. Existing supplier records are not reset.

## Canonical product

One manufacturer product.

| Field | Notes |
|-------|--------|
| `canonicalProductId` | Stable `prd_` identifier |
| `manufacturerNormalized` | Normalized manufacturer or null |
| `manufacturerPartNumber` | Original manufacturer part number preserved |
| `manufacturerPartNumberMatchKey` | Matching key only; not a replacement for the original value |
| `categoryNormalized` | Bearings, motors, power transmission, or source category |
| `listingIds` | Supplier listings for this product |
| `verificationStatus` | `UNVERIFIED`, `REVIEW_REQUIRED`, `VERIFIED`, `REJECTED` |

## Supplier listing

One supplier's representation of a product.

Original manufacturer, part number, description, and specification strings are retained. Unknown fields remain `null`.

Value origins:

- `SOURCE_EXTRACTED`
- `DETERMINISTICALLY_DERIVED`
- `AI_INFERRED`
- `HUMAN_VERIFIED`

## Supplier offer

| Field | Unknown handling |
|-------|------------------|
| `supplierId` | null if unknown |
| `canonicalProductId` | linked after matching |
| `supplierSku` | null if unknown |
| `unitPrice` | null if unknown; original string preserved separately |
| `currency` | null if unknown |
| `quantityAvailable` | null if unknown |
| `stockStatus` | null if unknown |
| `leadTime` | null if unknown |
| `shippingEstimate` | null if unknown; never treated as free |
| `pickupAvailable` | null if unknown |
| `offerExpiration` | null if unknown |
| `source` | import or file reference |
| `lastVerifiedTimestamp` | null until a human or authorized check records it |

Price and availability history is append-only in `offerHistory`. Stale or unverified offers are not presented as current.

## Separation rules

- Real supplier records stay in the supplier store
- Synthetic demonstration records remain labeled
- Product catalog records stay in the catalog store
- Supplier offers stay in the catalog store
- Human verification history is stored with the relevant queue
