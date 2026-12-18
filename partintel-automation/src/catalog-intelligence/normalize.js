'use strict';

const crypto = require('crypto');

const MANUFACTURER_ALIASES = {
  skf: 'SKF',
  'skf group': 'SKF',
  timken: 'TIMKEN',
  'the timken company': 'TIMKEN',
  nsk: 'NSK',
  ntn: 'NTN',
  fag: 'FAG',
  ina: 'INA',
  schaeffler: 'SCHAEFFLER',
  koyo: 'KOYO',
  nachi: 'NACHI',
  dodge: 'DODGE',
  baldor: 'BALDOR',
  'baldor reliance': 'BALDOR',
  abb: 'ABB',
  siemens: 'SIEMENS',
  weg: 'WEG',
  toshiba: 'TOSHIBA',
  marathon: 'MARATHON',
  leeson: 'LEESON',
  gates: 'GATES',
  browning: 'BROWNING',
  martin: 'MARTIN',
  dodgebaldor: 'BALDOR',
};

const CATEGORY_ALIASES = {
  bearing: 'industrial_bearings',
  bearings: 'industrial_bearings',
  'ball bearing': 'industrial_bearings',
  'industrial bearings': 'industrial_bearings',
  industrial_bearings: 'industrial_bearings',
  motor: 'electric_motors',
  motors: 'electric_motors',
  'electric motor': 'electric_motors',
  'electric motors': 'electric_motors',
  electric_motors: 'electric_motors',
  'power transmission': 'mechanical_power_transmission',
  'mechanical power transmission': 'mechanical_power_transmission',
  mechanical_power_transmission: 'mechanical_power_transmission',
  belt: 'mechanical_power_transmission',
  coupling: 'mechanical_power_transmission',
  gearbox: 'mechanical_power_transmission',
};

const UNIT_ALIASES = {
  mm: 'mm',
  millimeter: 'mm',
  millimeters: 'mm',
  millimetre: 'mm',
  in: 'in',
  inch: 'in',
  inches: 'in',
  '"': 'in',
  rpm: 'rpm',
  hp: 'hp',
  horsepower: 'hp',
  kw: 'kW',
  kilowatt: 'kW',
  v: 'V',
  volt: 'V',
  volts: 'V',
  kg: 'kg',
  lb: 'lb',
  lbs: 'lb',
};

const FIELD_ALIASES = {
  manufacturer: ['manufacturer', 'mfr', 'brand', 'manufacturer_name', 'manufacturerName', 'make'],
  manufacturerPartNumber: ['manufacturerPartNumber', 'manufacturer_part_number', 'mpn', 'part_number', 'partNumber', 'mfr_part_number', 'catalogNumber'],
  supplierSku: ['supplierSku', 'supplier_sku', 'sku', 'itemNumber', 'item_number'],
  description: ['description', 'product_description', 'productDescription', 'name', 'title', 'supplierDescription'],
  category: ['category', 'product_category', 'productCategory', 'type'],
  unitPrice: ['unitPrice', 'unit_price', 'price', 'listPrice'],
  currency: ['currency', 'curr'],
  quantityAvailable: ['quantityAvailable', 'quantity', 'qty', 'qtyAvailable', 'stockQty'],
  stockStatus: ['stockStatus', 'stock_status', 'availability', 'stock'],
  leadTime: ['leadTime', 'lead_time', 'leadTimeDays', 'lead_time_days'],
  shippingEstimate: ['shippingEstimate', 'shipping', 'shipping_estimate', 'freight'],
  pickupAvailable: ['pickupAvailable', 'pickup', 'pickup_available'],
  offerExpiration: ['offerExpiration', 'expires', 'expiration', 'offer_expiration'],
  bore: ['bore', 'bore_mm', 'boreMm', 'inner_diameter', 'id'],
  outerDiameter: ['outerDiameter', 'od', 'outer_diameter', 'outerDiameterMm'],
  width: ['width', 'width_mm', 'widthMm'],
  horsepower: ['horsepower', 'hp'],
  rpm: ['rpm', 'speed'],
  voltage: ['voltage', 'volts'],
  frame: ['frame', 'frameSize', 'nemaFrame'],
  unit: ['unit', 'uom', 'units'],
};

function asText(value) {
  if (value === undefined || value === null) return null;
  const text = String(value).trim();
  return text === '' ? null : text;
}

function pick(record, field) {
  const keys = FIELD_ALIASES[field] || [field];
  for (let i = 0; i < keys.length; i += 1) {
    if (record[keys[i]] !== undefined && record[keys[i]] !== null && String(record[keys[i]]).trim() !== '') {
      return record[keys[i]];
    }
  }
  return null;
}

function hashId(prefix, parts) {
  const digest = crypto.createHash('sha256').update(parts.join('|'), 'utf8').digest('hex').slice(0, 12);
  return prefix + digest;
}

function normalizeManufacturer(value) {
  const original = asText(value);
  if (!original) return { original: null, normalized: null, origin: null };
  const key = original.toLowerCase().replace(/\s+/g, ' ');
  return {
    original: original,
    normalized: MANUFACTURER_ALIASES[key] || original.toUpperCase(),
    origin: MANUFACTURER_ALIASES[key] ? 'DETERMINISTICALLY_DERIVED' : 'SOURCE_EXTRACTED',
  };
}

function normalizePartNumber(value) {
  const original = asText(value);
  if (!original) return { original: null, normalized: null, matchKey: null };
  return {
    original: original,
    normalized: original,
    matchKey: original.toUpperCase().replace(/[\s\-\/\.]/g, ''),
  };
}

function normalizeCategory(value, description) {
  const original = asText(value);
  const haystack = ((original || '') + ' ' + (asText(description) || '')).toLowerCase();
  if (original && CATEGORY_ALIASES[original.toLowerCase()]) {
    return { original: original, normalized: CATEGORY_ALIASES[original.toLowerCase()], origin: 'DETERMINISTICALLY_DERIVED' };
  }
  if (/\bbearing/.test(haystack)) return { original: original, normalized: 'industrial_bearings', origin: original ? 'DETERMINISTICALLY_DERIVED' : 'DETERMINISTICALLY_DERIVED' };
  if (/\bmotor/.test(haystack)) return { original: original, normalized: 'electric_motors', origin: 'DETERMINISTICALLY_DERIVED' };
  if (/\b(belt|coupling|sheave|sprocket|gearbox|power transmission)\b/.test(haystack)) {
    return { original: original, normalized: 'mechanical_power_transmission', origin: 'DETERMINISTICALLY_DERIVED' };
  }
  return { original: original, normalized: original, origin: original ? 'SOURCE_EXTRACTED' : null };
}

function parseNumberPreserve(value) {
  const original = asText(value);
  if (!original) return { original: null, numeric: null };
  const cleaned = original.replace(/,/g, '');
  const match = /^(-?\d+(?:\.\d+)?)/.exec(cleaned);
  if (!match) return { original: original, numeric: null };
  return { original: original, numeric: match[1] };
}

function normalizeUnit(value) {
  const original = asText(value);
  if (!original) return { original: null, normalized: null };
  const key = original.toLowerCase();
  return { original: original, normalized: UNIT_ALIASES[key] || original };
}

function specValue(record, field, unitHint) {
  const parsed = parseNumberPreserve(pick(record, field));
  if (!parsed.original) {
    return { value: null, unit: null, original: null, origin: null };
  }
  const unit = normalizeUnit(unitHint || pick(record, 'unit'));
  return {
    value: parsed.numeric,
    unit: unit.normalized,
    original: parsed.original,
    origin: 'SOURCE_EXTRACTED',
  };
}

function moneyOrNull(value) {
  const parsed = parseNumberPreserve(value);
  if (!parsed.original) return { amount: null, original: null };
  return { amount: parsed.numeric, original: parsed.original };
}

function integerOrNull(value) {
  const parsed = parseNumberPreserve(value);
  if (parsed.numeric === null) return { amount: null, original: parsed.original };
  if (!/^-?\d+$/.test(parsed.numeric)) return { amount: parsed.numeric, original: parsed.original };
  return { amount: parsed.numeric, original: parsed.original };
}

function booleanOrNull(value) {
  if (value === true || value === false) return value;
  const text = asText(value);
  if (!text) return null;
  const key = text.toLowerCase();
  if (['yes', 'true', 'y', '1'].indexOf(key) !== -1) return true;
  if (['no', 'false', 'n', '0'].indexOf(key) !== -1) return false;
  return null;
}

function normalizeRecord(raw, context) {
  const ctx = context || {};
  const manufacturer = normalizeManufacturer(pick(raw, 'manufacturer'));
  const partNumber = normalizePartNumber(pick(raw, 'manufacturerPartNumber'));
  const description = asText(pick(raw, 'description'));
  const category = normalizeCategory(pick(raw, 'category'), description);
  const supplierSku = asText(pick(raw, 'supplierSku'));
  const price = moneyOrNull(pick(raw, 'unitPrice'));
  const quantity = integerOrNull(pick(raw, 'quantityAvailable'));
  const shipping = moneyOrNull(pick(raw, 'shippingEstimate'));
  const specifications = {
    bore: specValue(raw, 'bore'),
    outerDiameter: specValue(raw, 'outerDiameter'),
    width: specValue(raw, 'width'),
    horsepower: specValue(raw, 'horsepower', 'hp'),
    rpm: specValue(raw, 'rpm', 'rpm'),
    voltage: specValue(raw, 'voltage', 'V'),
    frame: {
      value: asText(pick(raw, 'frame')),
      unit: null,
      original: asText(pick(raw, 'frame')),
      origin: asText(pick(raw, 'frame')) ? 'SOURCE_EXTRACTED' : null,
    },
  };

  const missingIdentity = !manufacturer.normalized && !partNumber.original;
  const listingId = hashId('lst_', [
    ctx.supplierId || 'unknown-supplier',
    supplierSku || '',
    manufacturer.normalized || '',
    partNumber.matchKey || '',
    description || '',
  ]);

  return {
    listingId: listingId,
    supplierId: ctx.supplierId || null,
    supplierSku: supplierSku,
    manufacturerOriginal: manufacturer.original,
    manufacturerNormalized: manufacturer.normalized,
    manufacturerPartNumberOriginal: partNumber.original,
    manufacturerPartNumber: partNumber.normalized,
    manufacturerPartNumberMatchKey: partNumber.matchKey,
    descriptionOriginal: description,
    descriptionNormalized: description,
    categoryOriginal: category.original,
    categoryNormalized: category.normalized,
    specifications: specifications,
    originalRecord: raw,
    sourceClassification: ctx.sourceClassification,
    isDemo: ctx.isDemo === true,
    verificationStatus: missingIdentity ? 'REVIEW_REQUIRED' : 'UNVERIFIED',
    valueOrigins: {
      manufacturer: manufacturer.origin,
      manufacturerPartNumber: partNumber.original ? 'SOURCE_EXTRACTED' : null,
      category: category.origin,
      description: description ? 'SOURCE_EXTRACTED' : null,
    },
    offerDraft: {
      unitPrice: price.amount,
      unitPriceOriginal: price.original,
      currency: asText(pick(raw, 'currency')),
      quantityAvailable: quantity.amount,
      quantityAvailableOriginal: quantity.original,
      stockStatus: asText(pick(raw, 'stockStatus')),
      leadTime: asText(pick(raw, 'leadTime')),
      shippingEstimate: shipping.amount,
      shippingEstimateOriginal: shipping.original,
      shippingInterpretedAsFree: false,
      pickupAvailable: booleanOrNull(pick(raw, 'pickupAvailable')),
      offerExpiration: asText(pick(raw, 'offerExpiration')),
    },
    ingestedAt: ctx.ingestedAt,
    importId: ctx.importId,
    sourceFile: ctx.sourceFile || null,
    rowNumber: raw._rowNumber || null,
  };
}

function canonicalKey(listing) {
  if (listing.manufacturerNormalized && listing.manufacturerPartNumberMatchKey) {
    return listing.manufacturerNormalized + '|' + listing.manufacturerPartNumberMatchKey;
  }
  return null;
}

module.exports = {
  MANUFACTURER_ALIASES: MANUFACTURER_ALIASES,
  asText: asText,
  hashId: hashId,
  normalizeManufacturer: normalizeManufacturer,
  normalizePartNumber: normalizePartNumber,
  normalizeCategory: normalizeCategory,
  normalizeRecord: normalizeRecord,
  canonicalKey: canonicalKey,
  parseNumberPreserve: parseNumberPreserve,
};
