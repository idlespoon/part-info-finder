'use strict';

const demonstration = require('./demonstration');
const googlePlaces = require('./google-places');
const osmOverpass = require('./osm-overpass');
const osmExtract = require('./osm-extract');
const census = require('./census-geocoder');
const testFixture = require('./test-fixture');
const contract = require('./contract');
const authorizedLive = require('./authorized-live');

function createProvider(providerId, config) {
  let provider;
  if (providerId === 'demonstration') provider = demonstration.createDemonstrationProvider();
  else if (providerId === 'test_fixture') provider = testFixture.createTestFixtureProvider();
  else if (providerId === 'google_places') provider = googlePlaces.createGooglePlacesProvider(config);
  else if (providerId === 'osm_overpass') provider = osmOverpass.createOsmOverpassProvider(config);
  else if (providerId === 'osm_extract') provider = osmExtract.createOsmExtractProvider(config);
  else if (providerId === 'census_geocoder') provider = census.createCensusGeocoderProvider(config);
  else {
    const error = new Error('Unknown provider: ' + providerId);
    error.code = 'UNKNOWN_PROVIDER';
    throw error;
  }
  authorizedLive.assertAuthorizedLiveProvider(provider);
  return provider;
}

function listProviders(config) {
  return contract.PROVIDER_IDS.map(function (id) {
    return createProvider(id, config).getSourceMetadata();
  });
}

module.exports = {
  createProvider: createProvider,
  listProviders: listProviders,
};
