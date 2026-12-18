'use strict';

const contract = require('./contract');
const licensing = require('../licensing');

/**
 * Offline stand-in for an authorized live provider.
 * These records are fixtures, not real supplier research.
 */
const TEST_FIXTURE_CATALOG = [
  {
    fixtureId: 'livefix-001',
    providerId: 'test_fixture',
    companyName: 'TEST FIXTURE North Coast Industrial Supply',
    website: 'https://test-north-coast-industrial.example',
    streetAddress: '1500 Fixture Ave',
    city: 'Cleveland',
    state: 'OH',
    postalCode: '44115',
    country: 'US',
    publicBusinessPhone: '216-555-0191',
    publicBusinessEmail: null,
    latitude: 41.4975,
    longitude: -81.6937,
    coordinateSource: 'SOURCE_REPORTED',
    productCategories: ['industrial_bearings', 'general_mro'],
    supplierSpecialization: 'Labeled test fixture, not a real supplier',
    catalogUrl: null,
    onlinePurchasingAvailable: null,
    rfqAvailable: null,
    geographicServiceArea: null,
  },
  {
    fixtureId: 'livefix-002',
    providerId: 'test_fixture',
    companyName: 'TEST FIXTURE North Coast Industrial Supply Inc',
    website: 'https://www.test-north-coast-industrial.example/contact',
    streetAddress: '1500 Fixture Avenue',
    city: 'Cleveland',
    state: 'OH',
    postalCode: '44115',
    country: 'US',
    publicBusinessPhone: '(216) 555-0191',
    publicBusinessEmail: null,
    latitude: 41.4975,
    longitude: -81.6937,
    coordinateSource: 'SOURCE_REPORTED',
    productCategories: ['industrial_bearings'],
    supplierSpecialization: 'Labeled duplicate fixture',
    catalogUrl: null,
    onlinePurchasingAvailable: null,
    rfqAvailable: null,
    geographicServiceArea: null,
  },
  {
    fixtureId: 'livefix-003',
    providerId: 'alt_fixture',
    companyName: 'TEST FIXTURE North Coast Industrial Supply',
    website: 'https://test-north-coast-industrial.example',
    streetAddress: '1500 Fixture Ave',
    city: 'Cleveland',
    state: 'OH',
    postalCode: '44115',
    country: 'US',
    publicBusinessPhone: '216-555-0199',
    publicBusinessEmail: null,
    latitude: 41.4975,
    longitude: -81.6937,
    coordinateSource: 'SOURCE_REPORTED',
    productCategories: ['general_mro'],
    supplierSpecialization: 'Cross-provider conflict fixture',
    catalogUrl: null,
    onlinePurchasingAvailable: null,
    rfqAvailable: null,
    geographicServiceArea: null,
  },
  {
    fixtureId: 'livefix-004',
    providerId: 'test_fixture',
    companyName: 'TEST FIXTURE North Coast Industrial Supply Akron',
    website: 'https://test-north-coast-industrial.example/akron',
    streetAddress: '90 Fixture Branch Rd',
    city: 'Akron',
    state: 'OH',
    postalCode: '44308',
    country: 'US',
    publicBusinessPhone: '330-555-0194',
    publicBusinessEmail: null,
    latitude: 41.0814,
    longitude: -81.519,
    coordinateSource: 'SOURCE_REPORTED',
    productCategories: ['industrial_bearings'],
    supplierSpecialization: 'Labeled branch fixture',
    catalogUrl: null,
    onlinePurchasingAvailable: null,
    rfqAvailable: null,
    geographicServiceArea: null,
  },
  {
    fixtureId: 'livefix-005',
    providerId: 'test_fixture',
    companyName: 'TEST FIXTURE Missing Coordinates LLC',
    website: 'https://test-missing-coords.example',
    streetAddress: '12 Unknown Pin St',
    city: 'Cleveland',
    state: 'OH',
    postalCode: '44113',
    country: 'US',
    publicBusinessPhone: null,
    publicBusinessEmail: null,
    latitude: null,
    longitude: null,
    coordinateSource: null,
    productCategories: ['hydraulics'],
    supplierSpecialization: 'Fixture with no coordinates',
    catalogUrl: null,
    onlinePurchasingAvailable: null,
    rfqAvailable: null,
    geographicServiceArea: null,
  },
];

function createTestFixtureProvider() {
  const usage = contract.createUsageMetrics('test_fixture');
  return {
    id: 'test_fixture',
    searchSuppliers: function () {
      usage.requestCount += 1;
      usage.candidateCount += TEST_FIXTURE_CATALOG.length;
      return {
        providerId: 'test_fixture',
        retrievedAt: new Date().toISOString(),
        candidates: TEST_FIXTURE_CATALOG.slice(),
      };
    },
    getSupplierDetails: function (identifier) {
      return TEST_FIXTURE_CATALOG.find(function (item) { return item.fixtureId === identifier; }) || null;
    },
    normalizeProviderResponse: function (response) {
      contract.assertObject(response, 'test_fixture');
      if (!Array.isArray(response.candidates)) throw contract.invalidResponseError('test_fixture', 'candidates array missing');
      return response.candidates;
    },
    getSourceMetadata: function () {
      return {
        providerName: 'PartIntel Test Fixture Provider',
        providerId: 'test_fixture',
        sourceUrl: null,
        retrievedAt: new Date().toISOString(),
        fieldsSupported: ['companyName', 'website', 'latitude', 'longitude'],
        usageCount: usage.requestCount,
        estimatedCostUsd: 0,
        actualCostUsd: 0,
        dataUseRestrictions: licensing.getLicensingPolicy('test_fixture'),
        attributionRequirements: 'Label as TEST_FIXTURE_NOT_REAL_RESEARCH',
        liveRequestsEnabled: false,
      };
    },
    getUsageMetrics: function () {
      return Object.assign({}, usage);
    },
  };
}

module.exports = {
  TEST_FIXTURE_CATALOG: TEST_FIXTURE_CATALOG,
  createTestFixtureProvider: createTestFixtureProvider,
};
