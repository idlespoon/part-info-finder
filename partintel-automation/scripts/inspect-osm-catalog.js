'use strict';

const fs = require('fs');
const path = require('path');
const geo = require('../src/supplier-discovery/geo');

const catalog = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'local-files', 'osm-extract', 'cleveland-supplier-candidates.json'), 'utf8'));
const rows = catalog.candidates.map(function (item) {
  return {
    id: item.providerRecordId,
    name: item.companyName,
    city: item.city,
    street: item.streetAddress,
    phone: item.publicBusinessPhone,
    website: item.website,
    categories: (item.productCategories || []).join('|'),
    miles: Math.round(geo.haversineMiles(geo.CLEVELAND_ORIGIN, { lat: item.latitude, lon: item.longitude }) * 10) / 10,
    tags: item.osmTags,
  };
}).sort(function (a, b) { return a.miles - b.miles; });

console.log(JSON.stringify({ count: rows.length, rows: rows }, null, 2));
