'use strict';

const CLEVELAND_ORIGIN = {
  label: 'Cleveland, Ohio',
  lat: 41.4993,
  lon: -81.6944,
  source: 'SEARCH_ORIGIN_REFERENCE',
};

const DEMO_CITY_COORDS = {
  'cleveland|oh': { lat: 41.4993, lon: -81.6944 },
  'parma|oh': { lat: 41.4048, lon: -81.7229 },
  'euclid|oh': { lat: 41.5931, lon: -81.5268 },
  'lakewood|oh': { lat: 41.482, lon: -81.7982 },
  'akron|oh': { lat: 41.0814, lon: -81.519 },
  'lorain|oh': { lat: 41.4528, lon: -82.1824 },
  'columbus|oh': { lat: 39.9612, lon: -82.9988 },
};

function asNumberOrNull(value) {
  if (value === undefined || value === null || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function isValidCoordinate(lat, lon) {
  return lat !== null && lon !== null && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180;
}

function haversineMiles(a, b) {
  const toRad = function (deg) { return (deg * Math.PI) / 180; };
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 3958.8 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function cityKey(city, state) {
  return String(city || '').trim().toLowerCase() + '|' + String(state || '').trim().toLowerCase();
}

function resolveOrigin(searchLocation) {
  const text = String(searchLocation || CLEVELAND_ORIGIN.label);
  if (/cleveland/i.test(text)) return CLEVELAND_ORIGIN;
  return {
    label: text,
    lat: null,
    lon: null,
    source: 'UNKNOWN',
  };
}

function validateGeography(record, searchLocation, options) {
  const opts = options || {};
  const origin = resolveOrigin(searchLocation);
  const lat = asNumberOrNull(record.latitude);
  const lon = asNumberOrNull(record.longitude);
  const result = {
    latitude: lat,
    longitude: lon,
    distanceMiles: null,
    distanceType: 'STRAIGHT_LINE',
    drivingDistanceMiles: null,
    geographicValidationStatus: 'INCOMPLETE',
    coordinateSource: record.coordinateSource || null,
  };

  if (isValidCoordinate(lat, lon) && isValidCoordinate(origin.lat, origin.lon)) {
    result.distanceMiles = Math.round(haversineMiles(origin, { lat: lat, lon: lon }) * 10) / 10;
    result.geographicValidationStatus = record.coordinateSource === 'SOURCE_REPORTED' || record.coordinateSource === 'CENSUS_GEOCODER'
      ? 'VALIDATED'
      : 'SOURCE_COORDINATES';
    return result;
  }

  if (opts.allowDemoCityCentroid && record.isDemo) {
    const state = String(record.state || '').toLowerCase() === 'ohio' ? 'oh' : String(record.state || '').toLowerCase();
    const from = DEMO_CITY_COORDS[cityKey(origin.label.split(',')[0], 'oh')];
    const to = DEMO_CITY_COORDS[cityKey(record.city, state === 'oh' ? 'oh' : record.state)];
    if (from && to) {
      result.distanceMiles = Math.round(haversineMiles(from, to) * 10) / 10;
      result.geographicValidationStatus = 'DEMO_CITY_CENTROID';
      result.coordinateSource = 'DEMO_CITY_CENTROID';
      return result;
    }
  }

  result.geographicValidationStatus = 'INCOMPLETE';
  result.coordinateSource = record.coordinateSource || null;
  return result;
}

module.exports = {
  CLEVELAND_ORIGIN: CLEVELAND_ORIGIN,
  DEMO_CITY_COORDS: DEMO_CITY_COORDS,
  haversineMiles: haversineMiles,
  isValidCoordinate: isValidCoordinate,
  resolveOrigin: resolveOrigin,
  validateGeography: validateGeography,
};
