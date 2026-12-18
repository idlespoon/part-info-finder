'use strict';

const contract = require('./contract');
const licensing = require('../licensing');

const CATEGORY_QUERIES = {
  industrial_bearings: 'industrial bearing suppliers Cleveland Ohio',
  electric_motors: 'electric motor distributors Cleveland Ohio',
  mechanical_power_transmission: 'mechanical power transmission suppliers Cleveland Ohio',
  hydraulics: 'hydraulic equipment suppliers Cleveland Ohio',
  pneumatics: 'pneumatic equipment suppliers Cleveland Ohio',
  industrial_electrical: 'industrial electrical distributors Cleveland Ohio',
  general_mro: 'industrial MRO suppliers Cleveland Ohio',
  all: 'industrial suppliers Cleveland Ohio',
};

function createGooglePlacesProvider(config) {
  const cfg = config || {};
  const usage = contract.createUsageMetrics('google_places');

  function assertLiveAllowed() {
    if (cfg.liveRequestsEnabled !== true) {
      throw contract.disabledLiveError('google_places', 'Founder approval has not been granted.');
    }
    if (!cfg.apiKey) throw contract.missingCredentialsError('google_places');
    if (!(Number(cfg.founderSpendingAuthorizedUsd) > 0) || cfg.founderApprovedPaidProvider !== true) {
      throw contract.paidCallError('google_places');
    }
    throw contract.licensingError(
      'google_places',
      'Places content cannot be persisted into a commercial supplier database. Use is blocked pending legal review.'
    );
  }

  return {
    id: 'google_places',
    searchSuppliers: function (parameters) {
      usage.requestCount += 1;
      assertLiveAllowed();
      return {
        providerId: 'google_places',
        query: CATEGORY_QUERIES[(parameters && parameters.supplierCategory) || 'all'],
        candidates: [],
      };
    },
    getSupplierDetails: function () {
      usage.requestCount += 1;
      assertLiveAllowed();
      return null;
    },
    normalizeProviderResponse: function (response) {
      contract.assertObject(response, 'google_places');
      if (response.status && response.status !== 'OK' && response.status !== 'ZERO_RESULTS') {
        if (response.status === 'OVER_QUERY_LIMIT' || response.status === 'RESOURCE_EXHAUSTED') {
          const error = new Error('google_places rate limit');
          error.code = 'RATE_LIMIT';
          throw error;
        }
        if (response.status === 'REQUEST_DENIED') {
          const error = new Error('google_places authentication failed');
          error.code = 'AUTH_FAILURE';
          throw error;
        }
        throw contract.invalidResponseError('google_places', String(response.status));
      }
      const places = response.places || response.results || [];
      if (!Array.isArray(places)) throw contract.invalidResponseError('google_places', 'places array missing');
      return places.map(function (place) {
        return {
          providerRecordId: place.id || place.place_id || null,
          companyName: place.displayName && place.displayName.text ? place.displayName.text : (place.name || null),
          website: place.websiteUri || place.website || null,
          streetAddress: place.formattedAddress || place.formatted_address || null,
          city: null,
          state: null,
          postalCode: null,
          country: null,
          publicBusinessPhone: place.nationalPhoneNumber || place.formatted_phone_number || null,
          publicBusinessEmail: null,
          latitude: place.location && place.location.latitude !== undefined ? place.location.latitude : (place.geometry && place.geometry.location ? place.geometry.location.lat : null),
          longitude: place.location && place.location.longitude !== undefined ? place.location.longitude : (place.geometry && place.geometry.location ? place.geometry.location.lng : null),
          productCategories: [],
          providerId: 'google_places',
          dataOrigin: 'GOOGLE_PLACES_CONTENT',
        };
      });
    },
    getSourceMetadata: function () {
      return {
        providerName: 'Google Places API (New)',
        providerId: 'google_places',
        sourceUrl: 'https://developers.google.com/maps/documentation/places/web-service',
        retrievedAt: new Date().toISOString(),
        fieldsSupported: ['providerRecordId', 'companyName', 'website', 'streetAddress', 'publicBusinessPhone', 'latitude', 'longitude'],
        usageCount: usage.requestCount,
        estimatedCostUsd: null,
        actualCostUsd: null,
        dataUseRestrictions: licensing.getLicensingPolicy('google_places'),
        attributionRequirements: 'Google Maps attribution; do not store Places content outside permitted terms',
        liveRequestsEnabled: false,
      };
    },
    getUsageMetrics: function () {
      return Object.assign({}, usage);
    },
    buildTextSearchRequest: function (parameters) {
      return {
        url: 'https://places.googleapis.com/v1/places:searchText',
        method: 'POST',
        paid: true,
        body: {
          textQuery: CATEGORY_QUERIES[(parameters && parameters.supplierCategory) || 'all'],
          locationBias: {
            circle: {
              center: { latitude: 41.4993, longitude: -81.6944 },
              radius: ((parameters && parameters.searchRadiusMiles) || 50) * 1609.34,
            },
          },
        },
      };
    },
    founderApprovalRequest: function () {
      return {
        provider: 'Google Places API (New)',
        intendedUse: 'Discover industrial supplier candidates near Cleveland',
        expectedRequests: '7 category text searches plus optional details, first live test <= 20 candidates',
        publishedPricing: 'Places API (New) Text Search Pro: 5,000 free monthly events, then $32 per 1,000. IDs-only Text Search is unbilled but does not return business names or addresses. Billing account required.',
        maximumAuthorizedExpenditure: '$0.00 until founder approval',
        dataLicensingRestrictions: 'Place IDs may be stored. Lat/lng cache 30 days. Business names/addresses must not be bulk-stored or used to build a standalone marketplace database.',
        recommendation: 'Do not activate for PartIntel staging persistence.',
      };
    },
  };
}

module.exports = {
  CATEGORY_QUERIES: CATEGORY_QUERIES,
  createGooglePlacesProvider: createGooglePlacesProvider,
};
