# Product Data Licensing — Build 0.1.3

Use authorized supplier and manufacturer catalogs only. Do not scrape restricted websites.

## Source classifications

| Classification | Commercial export |
|----------------|-------------------|
| `SUPPLIER_SUBMITTED` | Allowed only after human `VERIFIED` |
| `MANUFACTURER_AUTHORIZED` | Allowed only after human `VERIFIED` |
| `CUSTOMER_PROVIDED` | Allowed only after human `VERIFIED` and reuse confirmation |
| `LICENSED_DATASET` | Allowed only within recorded license terms and after human `VERIFIED` |
| `SYNTHETIC_DEMONSTRATION` | Blocked |
| `UNKNOWN_RIGHTS` | Blocked |

Missing or unrecognized classifications become `UNKNOWN_RIGHTS`.

## Restrictions

- Demonstration catalog rows cannot be commercially verified
- Unknown-rights rows cannot be commercially verified
- Commercial export is a local staging extract, not a website publish
- Production Neon is not used
- No data licenses are purchased by this agent
