'use strict';

const contract = require('./contract');
const licensing = require('../licensing');

function createCensusGeocoderProvider(config) {
  const cfg = config || {};
  const usage = contract.createUsageMetrics('census_geocoder');

  function assertLiveAllowed() {
    if (cfg.liveRequestsEnabled !== true || cfg.founderApprovedLiveSource !== true) {
      throw contract.disabledLiveError('census_geocoder', 'Founder approval is required before geocoder requests.');
    }
  }

  return {
    id: 'census_geocoder',
    searchSuppliers: function () {
      throw contract.invalidResponseError('census_geocoder', 'geocoder cannot discover suppliers');
    },
    getSupplierDetails: function () {
      return null;
    },
    geocodeAddress: function (address) {
      usage.requestCount += 1;
      assertLiveAllowed();
      return {
        request: buildGeocodeRequest(address),
        note: 'Live Census request path is implemented but not executed in Build 0.1.2.',
      };
    },
    normalizeProviderResponse: function (response) {
      contract.assertObject(response, 'census_geocoder');
      const matches = response.result && response.result.addressMatches;
      if (!Array.isArray(matches)) throw contract.invalidResponseError('census_geocoder', 'addressMatches missing');
      if (!matches.length) return { latitude: null, longitude: null, matchedAddress: null, geographicValidationStatus: 'INCOMPLETE' };
      const first = matches[0];
      const coords = first.coordinates || {};
      return {
        latitude: coords.y !== undefined ? Number(coords.y) : null,
        longitude: coords.x !== undefined ? Number(coords.x) : null,
        matchedAddress: first.matchedAddress || null,
        coordinateSource: 'CENSUS_GEOCODER',
        geographicValidationStatus: 'VALIDATED',
      };
    },
    getSourceMetadata: function () {
      return {
        providerName: 'U.S. Census Bureau Geocoder',
        providerId: 'census_geocoder',
        sourceUrl: 'https://geocoding.geo.census.gov/geocoder/',
        retrievedAt: new Date().toISOString(),
        fieldsSupported: ['latitude', 'longitude', 'matchedAddress'],
        usageCount: usage.requestCount,
        estimatedCostUsd: 0,
        actualCostUsd: 0,
        dataUseRestrictions: licensing.getLicensingPolicy('census_geocoder'),
        attributionRequirements: 'This product uses the Census Bureau Data API but is not endorsed or certified by the Census Bureau.',
        estimatedOrActualCost: 0,
        liveRequestsEnabled: false,
      };
    },
    getUsageMetrics: function () {
      return Object.assign({}, usage);
    },
  };
}

function buildGeocodeRequest(address) {
  const encoded = encodeURIComponent(address || '');
  return {
    method: 'GET',
    url: 'https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?address=' + encoded + '&benchmark=Public_AR_Current&format=json',
    paid: false,
  };
}

module.exports = {
  createCensusGeocoderProvider: createCensusGeocoderProvider,
  buildGeocodeRequest: buildGeocodeRequest,
};
