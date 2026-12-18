# Live Source Adapters — Build 0.1.2

Supplier Discovery uses a modular provider layer. Core engine logic does not embed provider-specific request formats.

Canonical interface:

- `searchSuppliers(parameters)`
- `getSupplierDetails(identifier)`
- `normalizeProviderResponse(response)`
- `getSourceMetadata()`
- `getUsageMetrics()`

The `AuthorizedLiveProvider` contract is defined in `src/supplier-discovery/providers/authorized-live.js`.

## Implemented adapters

| Provider ID | Role | Live requests |
|-------------|------|----------------|
| `demonstration` | Synthetic demonstration catalog | Disabled; local fixtures only |
| `test_fixture` | Labeled offline stand-in for authorized-mode tests | Disabled; not real research |
| `google_places` | Places API (New) text-search adapter | Disabled |
| `osm_overpass` | OSM/Overpass adapter | Disabled |
| `osm_extract` | Geofabrik Ohio PBF extract, prepared locally | Enabled only with founder live-research approval |
| `census_geocoder` | Address geocoder only; cannot discover suppliers | Disabled |

## Source comparison

Evaluation date: 2026-12-18. Public visibility is not treated as permission to scrape or republish.

| Source | Industrial coverage | Cleveland coverage | Fields | Docs | Pricing | Free use | Rate limits | Retention | Commercial reuse | Attribution | Reliability | Build 0.1.2 decision |
|--------|---------------------|--------------------|--------|------|---------|----------|-------------|-----------|------------------|-------------|-------------|----------------------|
| Google Places API (New) | Strong for listed businesses; category fit must be reviewed | Strong | Name, address, phone, website, coordinates, place ID | Official | Text Search Pro: 5,000 free monthly events, then $32/1,000. Billing required | Limited monthly no-cost cap after billing is enabled | Quota / OVER_QUERY_LIMIT | Place IDs may be stored; lat/lng 30 days; names/addresses must not be bulk-stored | Restricted; cannot copy Maps Content into a standalone supplier database | Google Maps attribution | High | Adapter implemented; live calls and persistence blocked |
| Public Overpass (`overpass-api.de`) | Uneven industrial tagging | Partial | Name, address tags, phone, website, coordinates | OSM wiki | Free public instance | Community/non-substantial use only | Fair-use / instance policy | OSM data under ODbL | OSM data may be reused commercially under ODbL; public Overpass commercial app use is against policy | © OpenStreetMap contributors | Medium; volunteer capacity | Adapter implemented; live calls blocked |
| OSM planet/extract or self-hosted Overpass | Same as OSM data quality | Partial | Same as OSM | ODbL | Hosting cost | Data free; hosting is not | Operator-defined | ODbL share-alike | Permitted with attribution and share-alike | Required | Medium | Stage B used a downloaded Geofabrik Ohio extract; public Overpass was not queried |
| Nominatim public API | Search, not a supplier directory | Partial | Geocoding / place search | Official policy | Free public instance | Strict AUP | 1 req/sec; no systematic POI download | ODbL | Systematic area download forbidden | Required | Limited for bulk | Not used |
| U.S. Census Geocoder | None for discovery | Good for US addresses | Coordinates, matched address | Official | Free, no key | Yes | Census may block excessive use | Coordinates may be stored | Commercial use permitted; no endorsement claim | Recommended Census notice | High for geocoding | Adapter implemented for later coordinate validation; live calls pending founder approval |
| Official manufacturer distributor locators | High category relevance | Varies | Locator-specific | Per manufacturer | Usually free to view | Public pages | Site-specific | Usually not a licensed dataset | Republishing often restricted | Per site | High for authorized distributors | Future permissioned/licensed path |
| Licensed business APIs | Potentially high | Depends on vendor | Vendor-specific | Vendor | Typically paid | Rarely persistent commercial DB rights without a license | Vendor | Contract-defined | Contract-defined | Contract-defined | High if licensed | Requires founder approval |
| Supplier-submitted records | High if suppliers participate | Local | As submitted | Internal | Internal | Yes | Internal | Internal with consent | Best long-term path | Supplier attribution as agreed | High after verification | Future intake workflow |

## Recommendation

Do **not** activate Google Places for a persistent PartIntel marketplace database.

Do **not** query public Overpass or Nominatim for commercial supplier discovery.

Do **not** scrape supplier websites or directories.

Stage B live path used after founder approval:

1. Download the Geofabrik Ohio OSM extract. Do not query public Overpass or Nominatim.
2. Prepare a local Cleveland 50-mile catalog with `scripts/prepare-osm-extract.js --approved`.
3. Run `osm_extract` only when `founderLiveResearchApproved` is true.
4. Keep demonstration mode as the n8n workflow default.
5. Use the Census Geocoder only if an authorized address is missing coordinates. Stage B did not need Census because OSM geometry supplied coordinates.

Google Places remains disabled. Public Overpass and Nominatim remain disabled. Supplier websites were not scraped.

OSM attribution: `© OpenStreetMap contributors (ODbL)`.

## Configuration

Default workflow inputs:

- `researchMode`: `demonstration`
- `providerId`: `demonstration`
- `founderLiveResearchApproved`: `false`
- `founderSpendingAuthorizedUsd`: `0`

Credentials, if a later provider is approved, belong in n8n credentials or local environment files. They must not be committed.

## Founder approval request — Google Places

This is a request for review, not an activation.

- **Provider:** Google Places API (New)
- **Intended use:** Discover industrial supplier candidates near Cleveland
- **Expected requests:** 7 category text searches plus optional details; first live test target 20 candidates
- **Published pricing:** Text Search Pro 5,000 free monthly events, then $32 per 1,000. A billing account is required.
- **Maximum authorized expenditure:** `$0.00` until founder approval
- **Data licensing restrictions:** Place IDs may be stored indefinitely. Latitude/longitude may be cached for 30 days. Business names, addresses, and other Places content must not be bulk-stored or used to build a standalone marketplace database.
- **Recommendation:** Do not activate for PartIntel staging persistence.

## Founder approval request — Census Geocoder

- **Provider:** U.S. Census Bureau Geocoder
- **Intended use:** Validate coordinates for already authorized supplier addresses
- **Expected requests:** One request per address missing validated coordinates; first batch well under 50
- **Published pricing:** Free
- **Maximum authorized expenditure:** `$0.00`
- **Data licensing restrictions:** Do not imply Census endorsement. Do not treat a no-match as proof a business does not exist.
- **Recommendation:** Approve only after a permitted discovery source exists. Geocoding is not supplier discovery.
