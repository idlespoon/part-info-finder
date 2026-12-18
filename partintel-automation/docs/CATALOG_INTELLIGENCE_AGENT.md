# Catalog Intelligence Agent — Build 0.1.3

Workflow name: **PartIntel - Catalog Intelligence Agent**  
Workflow ID: `catalogIntel013a`

This agent ingests authorized supplier and manufacturer catalogs into local staging. It does **not** scrape restricted websites, publish products, contact suppliers, or write to production Neon.

## What it does

1. Validate cost and file limits
2. Detect CSV, XLSX, JSON, or PDF
3. Extract source rows without inventing missing values
4. Flag scanned PDFs as `OCR_REQUIRED`
5. Normalize manufacturer, part number, category, units, and specifications
6. Preserve original values
7. Create supplier listings, canonical products, and offers
8. Classify cross-supplier matches
9. Keep automated statuses at `UNVERIFIED` or `REVIEW_REQUIRED`
10. Persist locally under `local-files/catalog-intelligence/`

The workflow uses a **manual trigger only**. Recurring schedules are not enabled.

## Local execution

```powershell
cd "D:\Program Files (x86)\Grok\Projects\Big Business\partintel-suppliers\partintel-automation"
node .\scripts\run-catalog-import.js --file .\tests\fixtures\catalog\supplier-a.csv --classification SUPPLIER_SUBMITTED --supplier cand_example --persist
```

Supported inputs: CSV, XLSX, structured JSON, text-based PDF.

Default spending authorization remains `$0.00`. Paid AI APIs stay inactive.

## Rights classifications

- `SUPPLIER_SUBMITTED`
- `MANUFACTURER_AUTHORIZED`
- `CUSTOMER_PROVIDED`
- `LICENSED_DATASET`
- `SYNTHETIC_DEMONSTRATION`
- `UNKNOWN_RIGHTS`

`UNKNOWN_RIGHTS` and demonstration records are blocked from commercial export.

## Rebuild the n8n workflow JSON

```powershell
node .\scripts\build-catalog-workflow.js
```

Import **PartIntel - Catalog Intelligence Agent** as a new workflow. Do not overwrite **PartIntel - Supplier Discovery Agent** or **PartIntel - Automation Health Check**.

Place the catalog file at `local-files/catalog-intelligence/inbox/catalog.csv` or change the workflow `filePath` input. Default classification is `UNKNOWN_RIGHTS` until an operator sets an authorized value.

## Related docs

- [PRODUCT_DATA_SCHEMA.md](./PRODUCT_DATA_SCHEMA.md)
- [PRODUCT_MATCHING_ENGINE.md](./PRODUCT_MATCHING_ENGINE.md)
- [PRODUCT_DATA_LICENSING.md](./PRODUCT_DATA_LICENSING.md)
- [SUPPLIER_REVIEW_QUEUE.md](./SUPPLIER_REVIEW_QUEUE.md)
