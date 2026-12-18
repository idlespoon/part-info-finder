# Supplier Data Licensing — Build 0.1.2

This document records the licensing review required before any live provider data is persisted.

If permission is unclear, persistence stops and the issue is flagged for founder review.

## Review checklist

Before persisting live provider data:

1. Review the provider's documented terms.
2. Identify permitted storage duration.
3. Identify restrictions on redistribution.
4. Identify attribution requirements.
5. Identify whether commercial marketplace usage is permitted.
6. Identify restrictions on derived datasets.

Provider policies live in `src/supplier-discovery/licensing.js`. Persistence calls `assertPersistenceAllowed()`.

Normalized or derived records do not bypass retention restrictions.

## Provider policies

### Demonstration

- Persistent storage: permitted in local staging
- Commercial marketplace use: no
- Retention: local staging until the founder deletes demo data
- Attribution: `SYNTHETIC_DEMONSTRATION`

### Test fixtures

- Persistent storage: permitted in test stores
- Commercial marketplace use: no
- Attribution: `TEST_FIXTURE_NOT_REAL_RESEARCH`
- Must never be presented as real supplier research

### Google Places

- Persistent storage of Places business content: **not permitted**
- Place IDs: may be stored indefinitely
- Latitude/longitude: temporary cache up to 30 days
- Business names and addresses: must not be copied into a standalone database
- Derived datasets: not permitted
- Commercial marketplace reuse: restricted
- Build 0.1.2 action: live calls disabled; persistence blocked

### OpenStreetMap / Overpass

- OSM data license: ODbL
- Attribution: `© OpenStreetMap contributors`
- Share-alike applies to derivative databases
- Public `overpass-api.de`: commercial app/website use is against the instance policy except non-substantial one-off queries
- Geofabrik extracts: OSM data remains ODbL; commercial reuse is permitted with attribution and share-alike for derivative databases
- Build 0.1.2 Stage B action: founder-approved local extract used; public Overpass remained disabled
- Stage B persistence: local staging only; records remain unverified until human review

### Census Geocoder

- Discovery: not a supplier directory
- Coordinates: may be stored
- Commercial use: permitted
- Attribution: do not imply Census endorsement
- Build 0.1.2 action: live geocoding disabled pending founder approval

## Persistence rules

- Google Places content cannot be written to `store.json`
- Test fixtures and demonstration records stay labeled
- Real unverified candidates, when later authorized, remain separate from verified records
- Unknown fields remain `null`
- Source provenance is retained after duplicate detection

## Founder review flags

The following remain blocked:

- Paid provider activation
- Persistent storage of Google Places business content
- Commercial use of public Overpass/Nominatim
- Any source whose redistribution rights are unclear
