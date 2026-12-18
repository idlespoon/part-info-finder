# Catalog Integration Contract — Build 0.3.1

**Contract version:** `0.3.1`  
**Consumers:** PartIntel identification and sourcing  
**Producers:** demonstration catalog now; approved supplier records later

The customer application does **not** read the Supplier Agent staging database. Future approved product records must arrive through this versioned contract.

## Required record fields

| Field | Purpose |
|-------|---------|
| `canonicalProductId` | Stable product identifier |
| `manufacturer` | Documented manufacturer name |
| `manufacturerPartNumber` | Manufacturer part number |
| `productCategory` | Catalog category |
| `specifications` | Documented attributes only |
| `sourceReferences` | Citations for the record |
| `verificationStatus` | `unverified`, `pending`, `verified`, `rejected`, or `stale` |
| `supplierOffers` | Offers attached to the product |
| `dataFreshness` | As-of time, freshness status, and source |

## Offer fields

Each offer may include price, delivery, SKU, and verification status. Unknown commercial values stay `null`. `confirmedLiveOffer` remains `false` until a live offer is independently confirmed.

## Demonstration rule

Until approved supplier data is available, PartIntel uses labeled demonstration records. Demo prices, delivery times, and inventory must not be presented as live supplier information.

## Safety

Catalog matches, AI interpretation, technical compatibility, and supplier-offer verification stay separate. An approved catalog record is not, by itself, an installation certification.

Implementation: [`../lib/catalog/contract.ts`](../lib/catalog/contract.ts)
