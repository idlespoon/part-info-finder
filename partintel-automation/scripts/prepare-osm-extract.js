'use strict';

/**
 * Prepare Cleveland-area industrial supplier candidates from a Geofabrik Ohio PBF.
 * OSM data is ODbL. This does not query the public Overpass API.
 */

const fs = require('fs');
const https = require('https');
const path = require('path');
const parseOSM = require('osm-pbf-parser');
const geo = require('../src/supplier-discovery/geo');
const osmExtract = require('../src/supplier-discovery/providers/osm-extract');
const census = require('../src/supplier-discovery/providers/census-geocoder');

const root = path.join(__dirname, '..');
const extractDir = path.join(root, 'local-files', 'osm-extract');
const pbfPath = path.join(extractDir, 'ohio-latest.osm.pbf');
const catalogPath = path.join(extractDir, 'cleveland-supplier-candidates.json');
const RADIUS_MILES = 50;
const ORIGIN = geo.CLEVELAND_ORIGIN;

function streamItems(filePath, onItem) {
  return new Promise(function (resolve, reject) {
    const parser = parseOSM();
    const input = fs.createReadStream(filePath);
    parser.on('data', function (items) {
      items.forEach(onItem);
    });
    parser.on('end', resolve);
    parser.on('error', reject);
    input.on('error', reject);
    input.pipe(parser);
  });
}

function inOhioBbox(lat, lon) {
  return lat >= 40.7 && lat <= 42.3 && lon >= -83.1 && lon <= -80.5;
}

function httpsJson(url) {
  return new Promise(function (resolve, reject) {
    const req = https.get(url, { timeout: 15000, headers: { 'User-Agent': 'PartIntel-SupplierDiscovery/0.1.2 (local research)' } }, function (res) {
      const chunks = [];
      res.on('data', function (chunk) { chunks.push(chunk); });
      res.on('end', function () {
        if (res.statusCode === 429) {
          const error = new Error('census_geocoder rate limit');
          error.code = 'RATE_LIMIT';
          reject(error);
          return;
        }
        if (res.statusCode < 200 || res.statusCode >= 300) {
          reject(new Error('census_geocoder HTTP ' + res.statusCode));
          return;
        }
        try {
          resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
        } catch (err) {
          reject(err);
        }
      });
    });
    req.on('timeout', function () {
      req.destroy();
      const error = new Error('census_geocoder timeout');
      error.code = 'NETWORK_TIMEOUT';
      reject(error);
    });
    req.on('error', reject);
  });
}

function sleep(ms) {
  return new Promise(function (resolve) { setTimeout(resolve, ms); });
}

async function geocodeMissing(candidates) {
  const provider = census.createCensusGeocoderProvider({
    liveRequestsEnabled: true,
    founderApprovedLiveSource: true,
  });
  let geocoded = 0;
  for (let i = 0; i < candidates.length; i += 1) {
    const item = candidates[i];
    if (item.latitude !== null && item.longitude !== null) continue;
    const address = [item.streetAddress, item.city, item.state, item.postalCode].filter(Boolean).join(', ');
    if (!item.streetAddress || !item.city) continue;
    const request = census.buildGeocodeRequest(address);
    try {
      const response = await httpsJson(request.url);
      const normalized = provider.normalizeProviderResponse(response);
      if (normalized.latitude !== null && normalized.longitude !== null) {
        item.latitude = normalized.latitude;
        item.longitude = normalized.longitude;
        item.coordinateSource = 'CENSUS_GEOCODER';
        geocoded += 1;
      }
    } catch (err) {
      item.geocodeError = err.code || err.message;
    }
    await sleep(1100);
  }
  return geocoded;
}

async function main() {
  if (process.argv.indexOf('--approved') === -1) {
    throw new Error('Refusing OSM extract preparation without --approved.');
  }
  if (!fs.existsSync(pbfPath)) {
    throw new Error('Missing PBF extract: ' + pbfPath);
  }

  const nodeCandidates = [];
  const pendingWays = [];
  const neededNodeIds = {};

  process.stdout.write('Pass 1: scanning named industrial features...\n');
  await streamItems(pbfPath, function (item) {
    if (!item || !item.tags || !item.tags.name) return;
    const classified = osmExtract.classifyIndustrialSupplier(item);
    if (!classified) return;
    if (item.type === 'node') {
      if (!inOhioBbox(item.lat, item.lon)) return;
      nodeCandidates.push({
        type: 'node',
        id: item.id,
        lat: item.lat,
        lon: item.lon,
        tags: item.tags,
      });
    } else if (item.type === 'way' && Array.isArray(item.refs) && item.refs.length) {
      pendingWays.push({
        type: 'way',
        id: item.id,
        refs: item.refs,
        tags: item.tags,
      });
      item.refs.forEach(function (ref) { neededNodeIds[ref] = true; });
    }
  });

  const nodeCoords = {};
  process.stdout.write('Pass 2: resolving way coordinates...\n');
  await streamItems(pbfPath, function (item) {
    if (item && item.type === 'node' && neededNodeIds[item.id]) {
      nodeCoords[item.id] = { lat: item.lat, lon: item.lon };
    }
  });

  const wayCandidates = [];
  pendingWays.forEach(function (way) {
    const coords = way.refs.map(function (ref) { return nodeCoords[ref]; }).filter(Boolean);
    if (!coords.length) return;
    const lat = coords.reduce(function (sum, item) { return sum + item.lat; }, 0) / coords.length;
    const lon = coords.reduce(function (sum, item) { return sum + item.lon; }, 0) / coords.length;
    if (!inOhioBbox(lat, lon)) return;
    wayCandidates.push({
      type: 'way',
      id: way.id,
      lat: lat,
      lon: lon,
      tags: way.tags,
    });
  });

  const features = nodeCandidates.concat(wayCandidates);
  let candidates = features.map(osmExtract.featureToCandidate).filter(Boolean);
  candidates = candidates.filter(function (item) {
    return geo.haversineMiles(ORIGIN, { lat: item.latitude, lon: item.longitude }) <= RADIUS_MILES;
  });

  let geocoded = 0;
  if (process.argv.indexOf('--geocode-missing') !== -1) {
    geocoded = await geocodeMissing(candidates);
    candidates = candidates.filter(function (item) {
      if (item.latitude === null || item.longitude === null) return true;
      return geo.haversineMiles(ORIGIN, { lat: item.latitude, lon: item.longitude }) <= RADIUS_MILES;
    });
  }

  const catalog = {
    providerId: 'osm_extract',
    retrievedAt: new Date().toISOString(),
    sourceFile: 'https://download.geofabrik.de/north-america/us/ohio-latest.osm.pbf',
    attribution: '© OpenStreetMap contributors (ODbL)',
    license: 'ODbL-1.0',
    searchOrigin: ORIGIN,
    searchRadiusMiles: RADIUS_MILES,
    counts: {
      nodeFeatures: nodeCandidates.length,
      wayFeatures: wayCandidates.length,
      retainedInRadius: candidates.length,
      censusGeocoded: geocoded,
    },
    notice: 'These are unverified OSM source candidates, not confirmed PartIntel partners.',
    candidates: candidates,
  };

  fs.writeFileSync(catalogPath, JSON.stringify(catalog, null, 2));
  process.stdout.write(JSON.stringify({
    catalogPath: catalogPath,
    counts: catalog.counts,
  }, null, 2) + '\n');
}

main().catch(function (err) {
  process.stderr.write(err.message + '\n');
  process.exit(1);
});
