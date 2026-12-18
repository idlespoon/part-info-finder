'use strict';

const normalize = require('./normalize');

const SPEC_FIELDS = ['bore', 'outerDiameter', 'width', 'horsepower', 'rpm', 'voltage', 'frame'];

function specMap(listing) {
  const specs = (listing && listing.specifications) || {};
  const out = {};
  SPEC_FIELDS.forEach(function (field) {
    const item = specs[field] || {};
    out[field] = item.value === undefined || item.value === null || item.value === '' ? null : String(item.value);
  });
  return out;
}

function compareSpecs(left, right) {
  const a = specMap(left);
  const b = specMap(right);
  const conflicts = [];
  const supported = [];
  const missing = [];
  SPEC_FIELDS.forEach(function (field) {
    if (a[field] === null && b[field] === null) return;
    if (a[field] === null || b[field] === null) {
      missing.push(field);
      return;
    }
    if (a[field] === b[field]) supported.push(field);
    else conflicts.push({ field: field, left: a[field], right: b[field] });
  });
  return { conflicts: conflicts, supported: supported, missing: missing };
}

function classifyPair(left, right, verifiedCrossRefs) {
  if (!left || !right) {
    return { classification: 'INSUFFICIENT_INFORMATION', certifiesCompatibility: false, reasons: ['Missing listing'] };
  }
  const refs = verifiedCrossRefs || [];
  const verified = refs.find(function (item) {
    return item && item.verifiedByHuman === true && (
      (item.leftListingId === left.listingId && item.rightListingId === right.listingId) ||
      (item.leftListingId === right.listingId && item.rightListingId === left.listingId)
    );
  });
  if (verified) {
    return {
      classification: 'VERIFIED_CROSS_REFERENCE',
      certifiesCompatibility: false,
      reasons: ['Human-verified cross-reference'],
      valueOrigin: 'HUMAN_VERIFIED',
    };
  }

  const leftKey = normalize.canonicalKey(left);
  const rightKey = normalize.canonicalKey(right);
  const specCompare = compareSpecs(left, right);

  if (leftKey && rightKey && leftKey === rightKey) {
    if (specCompare.conflicts.length) {
      return {
        classification: 'CONFLICTING_SPECIFICATIONS',
        certifiesCompatibility: false,
        reasons: ['Shared manufacturer identifier with conflicting specifications'],
        conflicts: specCompare.conflicts,
        valueOrigin: 'DETERMINISTICALLY_DERIVED',
      };
    }
    return {
      classification: 'EXACT_IDENTIFIER_MATCH',
      certifiesCompatibility: false,
      reasons: ['Manufacturer and manufacturer part number match'],
      valueOrigin: 'DETERMINISTICALLY_DERIVED',
    };
  }

  if (!left.manufacturerPartNumberMatchKey && !right.manufacturerPartNumberMatchKey && specCompare.supported.length === 0) {
    return {
      classification: 'INSUFFICIENT_INFORMATION',
      certifiesCompatibility: false,
      reasons: ['Missing manufacturer identifiers and comparable specifications'],
      valueOrigin: 'DETERMINISTICALLY_DERIVED',
    };
  }

  if (specCompare.conflicts.length && (left.manufacturerPartNumberMatchKey || specCompare.supported.length)) {
    return {
      classification: 'CONFLICTING_SPECIFICATIONS',
      certifiesCompatibility: false,
      reasons: ['Comparable records contain conflicting specifications'],
      conflicts: specCompare.conflicts,
      valueOrigin: 'DETERMINISTICALLY_DERIVED',
    };
  }

  if (left.manufacturerPartNumberMatchKey && left.manufacturerPartNumberMatchKey === right.manufacturerPartNumberMatchKey) {
    return {
      classification: specCompare.supported.length ? 'SPECIFICATION_SUPPORTED_CANDIDATE' : 'POSSIBLE_MATCH',
      certifiesCompatibility: false,
      reasons: ['Manufacturer part numbers match after normalization, but manufacturer identity is incomplete or different'],
      valueOrigin: 'DETERMINISTICALLY_DERIVED',
    };
  }

  if (specCompare.supported.length >= 2 && left.categoryNormalized && left.categoryNormalized === right.categoryNormalized) {
    return {
      classification: 'SPECIFICATION_SUPPORTED_CANDIDATE',
      certifiesCompatibility: false,
      reasons: ['Category and multiple specifications agree; identifiers are incomplete'],
      valueOrigin: 'DETERMINISTICALLY_DERIVED',
    };
  }

  if (left.manufacturerNormalized && left.manufacturerNormalized === right.manufacturerNormalized && left.categoryNormalized === right.categoryNormalized) {
    return {
      classification: 'POSSIBLE_MATCH',
      certifiesCompatibility: false,
      reasons: ['Same manufacturer and category without a confirmed identifier match'],
      valueOrigin: 'DETERMINISTICALLY_DERIVED',
    };
  }

  if (!leftKey || !rightKey) {
    return {
      classification: 'INSUFFICIENT_INFORMATION',
      certifiesCompatibility: false,
      reasons: ['Insufficient identifiers to support a match'],
      valueOrigin: 'DETERMINISTICALLY_DERIVED',
    };
  }

  return {
    classification: 'POSSIBLE_MATCH',
    certifiesCompatibility: false,
    reasons: ['Records are related only by weak similarity'],
    valueOrigin: 'DETERMINISTICALLY_DERIVED',
  };
}

function buildCanonicalProducts(listings) {
  const groups = {};
  (listings || []).forEach(function (listing) {
    const key = normalize.canonicalKey(listing) || ('UNRESOLVED|' + listing.listingId);
    if (!groups[key]) groups[key] = [];
    groups[key].push(listing);
  });
  return Object.keys(groups).sort().map(function (key) {
    const members = groups[key];
    const first = members[0];
    const unresolved = key.indexOf('UNRESOLVED|') === 0;
    return {
      canonicalProductId: normalize.hashId('prd_', [key]),
      canonicalKey: unresolved ? null : key,
      manufacturerNormalized: first.manufacturerNormalized,
      manufacturerPartNumber: first.manufacturerPartNumber,
      manufacturerPartNumberMatchKey: first.manufacturerPartNumberMatchKey,
      categoryNormalized: first.categoryNormalized,
      listingIds: members.map(function (item) { return item.listingId; }),
      verificationStatus: 'UNVERIFIED',
      unresolved: unresolved,
    };
  });
}

function matchListings(listings, verifiedCrossRefs) {
  const items = listings || [];
  const matches = [];
  for (let i = 0; i < items.length; i += 1) {
    for (let j = i + 1; j < items.length; j += 1) {
      const result = classifyPair(items[i], items[j], verifiedCrossRefs);
      if (result.classification === 'POSSIBLE_MATCH' &&
          items[i].manufacturerPartNumberMatchKey !== items[j].manufacturerPartNumberMatchKey &&
          compareSpecs(items[i], items[j]).supported.length === 0) {
        continue;
      }
      matches.push({
        matchId: normalize.hashId('mch_', [items[i].listingId, items[j].listingId, result.classification]),
        leftListingId: items[i].listingId,
        rightListingId: items[j].listingId,
        classification: result.classification,
        certifiesCompatibility: false,
        reasons: result.reasons,
        conflicts: result.conflicts || [],
        valueOrigin: result.valueOrigin,
        aiCertified: false,
      });
    }
  }
  return matches;
}

module.exports = {
  compareSpecs: compareSpecs,
  classifyPair: classifyPair,
  buildCanonicalProducts: buildCanonicalProducts,
  matchListings: matchListings,
};
