'use strict';

const fs = require('fs');
const path = require('path');
const contract = require('./contract');
const licensing = require('../licensing');
const geo = require('../geo');

const INDUSTRIAL_NAME = /\b(bearing|bearings|hydraulic|hydraulics|pneumatic|pneumatics|power transmission|industrial supply|industrial supplies|industrial surplus|industrial equipment|industrial group|mro|electric motor|electric motors|motor repair|gearbox|gear reducer|fastenal|grainger|motion industries|applied industrial|msc industrial|fasteners?|tool supply|hose master|hose products|electrical supply|electric supply)\b/i;
const AUTOMOTIVE_NAME = /\b(autozone|advance auto|o'?reilly|napa auto|pep boys|carquest|jiffy lube|midas|meineke|firestone|goodyear|discount tire|valvoline|car wash|auto parts|automotive|motor vehicles|motor inn|motor cars|motor yard|motor pool|motor road)\b/i;
const STREET_LIKE_NAME = /\b(road|street|avenue|court|drive|boulevard|lane|highway|parkway|track|bridge)\b/i;
const NON_SUPPLIER_NAME = /\b(lumber|paving|for the birds|bureau of motor|general motors|tool\s*&\s*die|tool and die|plumbing|abc supply|roofing|heating supply)\b/i;
const EXCLUDED_SHOPS = [
  'car', 'car_parts', 'car_repair', 'tyres', 'motorcycle', 'supermarket', 'convenience',
  'clothes', 'shoes', 'bakery', 'hairdresser', 'beauty', 'mobile_phone', 'gift',
];
const EXCLUDED_AMENITIES = [
  'restaurant', 'cafe', 'fast_food', 'bar', 'pub', 'bank', 'fuel', 'school', 'place_of_worship',
  'hospital', 'pharmacy', 'atm', 'parking',
];

function defaultCatalogPath() {
  if (process.env.PARTINTEL_OSM_CATALOG) return process.env.PARTINTEL_OSM_CATALOG;
  const n8nPath = '/files/osm-extract/cleveland-supplier-candidates.json';
  if (fs.existsSync(n8nPath)) return n8nPath;
  const base = typeof __dirname !== 'undefined' ? __dirname : process.cwd();
  return path.join(base, '..', '..', '..', 'local-files', 'osm-extract', 'cleveland-supplier-candidates.json');
}

function tag(tags, key) {
  return tags && tags[key] ? String(tags[key]).trim() : null;
}

function classifyIndustrialSupplier(feature) {
  const tags = feature.tags || {};
  const name = tag(tags, 'name');
  if (!name) return null;
  const shop = (tag(tags, 'shop') || '').toLowerCase();
  const amenity = (tag(tags, 'amenity') || '').toLowerCase();
  const craft = (tag(tags, 'craft') || '').toLowerCase();
  const industrial = (tag(tags, 'industrial') || '').toLowerCase();
  const office = (tag(tags, 'office') || '').toLowerCase();
  const building = (tag(tags, 'building') || '').toLowerCase();
  const description = [name, tag(tags, 'description'), tag(tags, 'industrial'), shop, craft].filter(Boolean).join(' ');

  if (tag(tags, 'tourism')) return null;
  if ((tag(tags, 'highway') || tag(tags, 'railway')) && (STREET_LIKE_NAME.test(name) || !INDUSTRIAL_NAME.test(name))) {
    return null;
  }
  if (office === 'government') return null;
  if (EXCLUDED_AMENITIES.indexOf(amenity) !== -1) return null;
  if (EXCLUDED_SHOPS.indexOf(shop) !== -1 && !INDUSTRIAL_NAME.test(description)) return null;
  if (AUTOMOTIVE_NAME.test(name)) return null;
  if (NON_SUPPLIER_NAME.test(name)) return null;
  if (STREET_LIKE_NAME.test(name) && !shop && !craft && !industrial) return null;

  const categories = [];
  if (/\bbearings?\b/i.test(description)) categories.push('industrial_bearings');
  if (/\b(electric motors?|motor repair|motor distributor|motor supply)\b/i.test(description)) {
    categories.push('electric_motors');
  }
  if (/\b(power transmission|gearbox|gear reducer|belting|pulleys?)\b/i.test(description)) {
    categories.push('mechanical_power_transmission');
  }
  if (/\bhydraulics?\b/i.test(description) || industrial === 'hydraulic' || /\b(hose master|hose products|industrial hose)\b/i.test(description)) {
    categories.push('hydraulics');
  }
  if (/\bpneumatics?\b/i.test(description) || industrial === 'pneumatic') categories.push('pneumatics');
  if (shop === 'electrical' || /\b(industrial electrical|electrical supply|electrical wholesale|electric supply|mars electric)\b/i.test(description)) {
    categories.push('industrial_electrical');
  }
  if (/\b(industrial supply|industrial supplies|industrial surplus|industrial equipment|industrial group|mro|maintenance supply|fastenal|grainger|motion industries|applied industrial|fasteners?|tool supply)\b/i.test(description)) {
    categories.push('general_mro');
  }
  if (shop === 'trade' && /\b(supply|supplies|industrial|fastenal|bearing|hydraulic|electric)\b/i.test(name)) {
    categories.push('general_mro');
  }
  if (craft && categories.length === 0 && INDUSTRIAL_NAME.test(description)) categories.push('general_mro');
  if ((industrial || building === 'industrial' || office === 'company') && categories.length === 0 && INDUSTRIAL_NAME.test(description)) {
    categories.push('general_mro');
  }

  if (!categories.length) return null;
  return {
    categories: categories.filter(function (item, index, all) { return all.indexOf(item) === index; }),
    reason: 'OSM tags or name indicate industrial supply capability.',
  };
}

function featureToCandidate(feature) {
  const classified = classifyIndustrialSupplier(feature);
  if (!classified) return null;
  const tags = feature.tags || {};
  const street = [tag(tags, 'addr:housenumber'), tag(tags, 'addr:street')].filter(Boolean).join(' ') || null;
  return {
    fixtureId: null,
    providerId: 'osm_extract',
    providerRecordId: feature.type + '/' + feature.id,
    sourceUrl: 'https://www.openstreetmap.org/' + feature.type + '/' + feature.id,
    companyName: tag(tags, 'name'),
    website: tag(tags, 'website') || tag(tags, 'contact:website'),
    streetAddress: street,
    city: tag(tags, 'addr:city'),
    state: tag(tags, 'addr:state'),
    postalCode: tag(tags, 'addr:postcode'),
    country: tag(tags, 'addr:country') || 'US',
    publicBusinessPhone: tag(tags, 'phone') || tag(tags, 'contact:phone'),
    publicBusinessEmail: tag(tags, 'email') || tag(tags, 'contact:email'),
    latitude: feature.lat,
    longitude: feature.lon,
    coordinateSource: 'SOURCE_REPORTED',
    productCategories: classified.categories,
    supplierSpecialization: classified.reason,
    catalogUrl: null,
    onlinePurchasingAvailable: null,
    rfqAvailable: null,
    geographicServiceArea: null,
    dataOrigin: 'OSM_EXTRACT',
    osmTags: {
      shop: tag(tags, 'shop'),
      craft: tag(tags, 'craft'),
      industrial: tag(tags, 'industrial'),
      office: tag(tags, 'office'),
    },
  };
}

function withinRadius(candidate, origin, radiusMiles) {
  if (candidate.latitude === null || candidate.longitude === null) return false;
  return geo.haversineMiles(origin, { lat: candidate.latitude, lon: candidate.longitude }) <= radiusMiles;
}

function createOsmExtractProvider(config) {
  const cfg = config || {};
  const usage = contract.createUsageMetrics('osm_extract');
  const catalogPath = cfg.catalogPath || defaultCatalogPath();

  function assertLiveAllowed() {
    if (cfg.liveRequestsEnabled !== true || cfg.founderApprovedLiveSource !== true) {
      throw contract.disabledLiveError('osm_extract', 'Founder approval is required before using the OSM extract.');
    }
  }

  function loadCatalog() {
    if (!fs.existsSync(catalogPath)) {
      throw contract.invalidResponseError('osm_extract', 'prepared catalog missing at ' + catalogPath);
    }
    const parsed = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
    if (!parsed || !Array.isArray(parsed.candidates)) {
      throw contract.invalidResponseError('osm_extract', 'catalog candidates array missing');
    }
    return parsed;
  }

  return {
    id: 'osm_extract',
    searchSuppliers: function (parameters) {
      usage.requestCount += 1;
      assertLiveAllowed();
      const catalog = loadCatalog();
      const origin = geo.resolveOrigin((parameters && parameters.searchLocation) || 'Cleveland, Ohio');
      const radius = (parameters && parameters.searchRadiusMiles) || 50;
      const category = (parameters && parameters.supplierCategory) || 'all';
      const candidates = catalog.candidates.filter(function (item) {
        if (!withinRadius(item, origin, radius)) return false;
        if (category !== 'all' && (!item.productCategories || item.productCategories.indexOf(category) === -1)) return false;
        return true;
      });
      usage.candidateCount += candidates.length;
      return {
        providerId: 'osm_extract',
        retrievedAt: catalog.retrievedAt,
        sourceFile: catalog.sourceFile,
        attribution: catalog.attribution,
        candidates: candidates,
      };
    },
    getSupplierDetails: function (identifier) {
      assertLiveAllowed();
      const catalog = loadCatalog();
      return catalog.candidates.find(function (item) { return item.providerRecordId === identifier; }) || null;
    },
    normalizeProviderResponse: function (response) {
      contract.assertObject(response, 'osm_extract');
      if (!Array.isArray(response.candidates)) {
        throw contract.invalidResponseError('osm_extract', 'candidates array missing');
      }
      return response.candidates;
    },
    getSourceMetadata: function () {
      return {
        providerName: 'OpenStreetMap Geofabrik extract',
        providerId: 'osm_extract',
        sourceUrl: 'https://download.geofabrik.de/north-america/us/ohio.html',
        retrievedAt: new Date().toISOString(),
        fieldsSupported: ['companyName', 'website', 'streetAddress', 'city', 'state', 'postalCode', 'publicBusinessPhone', 'latitude', 'longitude'],
        usageCount: usage.requestCount,
        estimatedCostUsd: 0,
        actualCostUsd: 0,
        dataUseRestrictions: licensing.getLicensingPolicy('osm_extract'),
        attributionRequirements: '© OpenStreetMap contributors (ODbL)',
        liveRequestsEnabled: cfg.liveRequestsEnabled === true && cfg.founderApprovedLiveSource === true,
      };
    },
    getUsageMetrics: function () {
      return Object.assign({}, usage);
    },
  };
}

module.exports = {
  classifyIndustrialSupplier: classifyIndustrialSupplier,
  featureToCandidate: featureToCandidate,
  createOsmExtractProvider: createOsmExtractProvider,
  defaultCatalogPath: defaultCatalogPath,
};
