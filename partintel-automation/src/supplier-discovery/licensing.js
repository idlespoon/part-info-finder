'use strict';

const POLICIES = {
  demonstration: {
    provider: 'demonstration',
    persistentStoragePermitted: true,
    commercialMarketplaceUse: false,
    redistribution: 'Internal demonstration only',
    retention: 'Local staging until founder deletes demo data',
    attribution: 'Label as SYNTHETIC_DEMONSTRATION',
    derivedDatasets: 'Demo-only; never mix with verified commercial records',
    liveRequestsDefault: false,
  },
  test_fixture: {
    provider: 'test_fixture',
    persistentStoragePermitted: true,
    commercialMarketplaceUse: false,
    redistribution: 'Test fixtures only',
    retention: 'Test stores only',
    attribution: 'Label as TEST_FIXTURE_NOT_REAL_RESEARCH',
    derivedDatasets: 'Must not be presented as real supplier research',
    liveRequestsDefault: false,
  },
  alt_fixture: {
    provider: 'alt_fixture',
    persistentStoragePermitted: true,
    commercialMarketplaceUse: false,
    redistribution: 'Test fixtures only',
    retention: 'Test stores only',
    attribution: 'Label as TEST_FIXTURE_NOT_REAL_RESEARCH',
    derivedDatasets: 'Must not be presented as real supplier research',
    liveRequestsDefault: false,
  },
  google_places: {
    provider: 'google_places',
    persistentStoragePermitted: false,
    commercialMarketplaceUse: 'Restricted; Google Maps Content may not be copied into a standalone supplier database',
    redistribution: 'Not permitted for stored place names/addresses',
    retention: 'Place IDs may be stored indefinitely; lat/lng up to 30 days; other content must not be bulk-stored',
    attribution: 'Google Maps attribution required if displayed',
    derivedDatasets: 'Not permitted',
    liveRequestsDefault: false,
    founderReviewRequired: true,
  },
  osm_extract: {
    provider: 'osm_extract',
    persistentStoragePermitted: true,
    commercialMarketplaceUse: 'OSM data is ODbL; commercial use is permitted with attribution and share-alike for derivative databases',
    redistribution: 'ODbL share-alike for derivative databases',
    retention: 'Permitted under ODbL with attribution',
    attribution: '© OpenStreetMap contributors (ODbL)',
    derivedDatasets: 'Share-alike applies',
    liveRequestsDefault: false,
    founderReviewRequired: true,
  },
  osm_overpass: {
    provider: 'osm_overpass',
    persistentStoragePermitted: true,
    commercialMarketplaceUse: 'OSM data is ODbL; public overpass-api.de prohibits commercial app use',
    redistribution: 'ODbL share-alike for derivative databases',
    retention: 'Permitted under ODbL with attribution, subject to endpoint policy',
    attribution: '© OpenStreetMap contributors (ODbL)',
    derivedDatasets: 'Share-alike applies',
    liveRequestsDefault: false,
    founderReviewRequired: true,
  },
  census_geocoder: {
    provider: 'census_geocoder',
    persistentStoragePermitted: true,
    commercialMarketplaceUse: true,
    redistribution: 'Coordinates may be stored; do not imply Census endorsement',
    retention: 'No published short cache limit comparable to Google Places',
    attribution: 'This product uses the Census Bureau Data API but is not endorsed or certified by the Census Bureau.',
    derivedDatasets: 'Geocodes only; not a supplier discovery source',
    liveRequestsDefault: false,
    founderReviewRequired: true,
  },
};

function getLicensingPolicy(providerId) {
  return POLICIES[providerId] || null;
}

function assertPersistenceAllowed(providerId, record) {
  const policy = getLicensingPolicy(providerId);
  if (!policy) {
    const error = new Error('Unknown provider licensing policy: ' + providerId);
    error.code = 'LICENSING_RESTRICTION';
    throw error;
  }
  if (policy.persistentStoragePermitted === false) {
    const error = new Error(providerId + ' does not permit persistent storage of discovered business content.');
    error.code = 'LICENSING_RESTRICTION';
    throw error;
  }
  if (record && record.dataOrigin === 'GOOGLE_PLACES_CONTENT') {
    const error = new Error('Google Places content cannot be persisted into the PartIntel staging database.');
    error.code = 'LICENSING_RESTRICTION';
    throw error;
  }
  return policy;
}

module.exports = {
  POLICIES: POLICIES,
  getLicensingPolicy: getLicensingPolicy,
  assertPersistenceAllowed: assertPersistenceAllowed,
};
