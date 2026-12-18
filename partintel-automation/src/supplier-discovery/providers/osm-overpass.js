'use strict';

const contract = require('./contract');
const licensing = require('../licensing');

function createOsmOverpassProvider(config) {
  const cfg = config || {};
  const usage = contract.createUsageMetrics('osm_overpass');

  function assertLiveAllowed() {
    if (cfg.liveRequestsEnabled !== true || cfg.founderApprovedLiveSource !== true) {
      throw contract.disabledLiveError(
        'osm_overpass',
        'Public Overpass commercial use is not authorized. Founder review is required before any live query.'
      );
    }
    throw contract.licensingError(
      'osm_overpass',
      'overpass-api.de is not approved for this commercial discovery workload.'
    );
  }

  return {
    id: 'osm_overpass',
    searchSuppliers: function () {
      usage.requestCount += 1;
      assertLiveAllowed();
      return { providerId: 'osm_overpass', candidates: [] };
    },
    getSupplierDetails: function () {
      usage.requestCount += 1;
      assertLiveAllowed();
      return null;
    },
    normalizeProviderResponse: function (response) {
      contract.assertObject(response, 'osm_overpass');
      const elements = response.elements;
      if (!Array.isArray(elements)) throw contract.invalidResponseError('osm_overpass', 'elements array missing');
      return elements.map(function (element) {
        const tags = element.tags || {};
        return {
          providerRecordId: element.type && element.id ? element.type + '/' + element.id : null,
          companyName: tags.name || null,
          website: tags.website || tags['contact:website'] || null,
          streetAddress: [tags['addr:housenumber'], tags['addr:street']].filter(Boolean).join(' ') || null,
          city: tags['addr:city'] || null,
          state: tags['addr:state'] || null,
          postalCode: tags['addr:postcode'] || null,
          country: tags['addr:country'] || null,
          publicBusinessPhone: tags.phone || tags['contact:phone'] || null,
          publicBusinessEmail: tags.email || tags['contact:email'] || null,
          latitude: element.lat !== undefined ? element.lat : (element.center ? element.center.lat : null),
          longitude: element.lon !== undefined ? element.lon : (element.center ? element.center.lon : null),
          productCategories: [],
          providerId: 'osm_overpass',
          dataOrigin: 'OSM_OVERPASS',
        };
      }).filter(function (item) { return item.companyName; });
    },
    getSourceMetadata: function () {
      return {
        providerName: 'OpenStreetMap Overpass',
        providerId: 'osm_overpass',
        sourceUrl: 'https://wiki.openstreetmap.org/wiki/Overpass_API',
        retrievedAt: new Date().toISOString(),
        fieldsSupported: ['companyName', 'website', 'streetAddress', 'city', 'state', 'postalCode', 'publicBusinessPhone', 'latitude', 'longitude'],
        usageCount: usage.requestCount,
        estimatedCostUsd: 0,
        actualCostUsd: 0,
        dataUseRestrictions: licensing.getLicensingPolicy('osm_overpass'),
        attributionRequirements: '© OpenStreetMap contributors (ODbL)',
        liveRequestsEnabled: false,
      };
    },
    getUsageMetrics: function () {
      return Object.assign({}, usage);
    },
    buildSearchQuery: function () {
      return {
        endpoint: 'https://overpass-api.de/api/interpreter',
        note: 'Query builder only. Live calls remain disabled.',
      };
    },
  };
}

module.exports = {
  createOsmOverpassProvider: createOsmOverpassProvider,
};
