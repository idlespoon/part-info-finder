'use strict';

const constants = require('./constants');
const normalize = require('./normalize');

function isUnknown(value) {
  return value === undefined || value === null || value === '';
}

function freshnessStatus(offer, nowMs) {
  if (!offer || isUnknown(offer.lastVerifiedTimestamp)) return 'UNKNOWN';
  const verified = Date.parse(offer.lastVerifiedTimestamp);
  if (isNaN(verified)) return 'UNKNOWN';
  const now = nowMs || Date.now();
  if (!isUnknown(offer.offerExpiration)) {
    const expires = Date.parse(offer.offerExpiration);
    if (!isNaN(expires) && expires < now) return 'EXPIRED';
  }
  if ((now - verified) > constants.OFFER_FRESHNESS_MS) return 'STALE';
  return 'CURRENT';
}

function presentOffer(offer, nowMs) {
  const freshness = freshnessStatus(offer, nowMs);
  return Object.assign({}, offer, {
    freshness: freshness,
    presentedAsCurrent: freshness === 'CURRENT',
    shippingInterpretedAsFree: false,
    shippingEstimate: isUnknown(offer && offer.shippingEstimate) ? null : offer.shippingEstimate,
  });
}

function createOffer(listing, canonicalProductId, context) {
  const draft = listing.offerDraft || {};
  const now = (context && context.now) || new Date().toISOString();
  return {
    offerId: normalize.hashId('off_', [listing.listingId, listing.supplierId || '', listing.supplierSku || '']),
    supplierId: listing.supplierId || null,
    canonicalProductId: canonicalProductId || null,
    listingId: listing.listingId,
    supplierSku: listing.supplierSku || null,
    unitPrice: isUnknown(draft.unitPrice) ? null : draft.unitPrice,
    unitPriceOriginal: draft.unitPriceOriginal || null,
    currency: isUnknown(draft.currency) ? null : draft.currency,
    quantityAvailable: isUnknown(draft.quantityAvailable) ? null : draft.quantityAvailable,
    stockStatus: isUnknown(draft.stockStatus) ? null : draft.stockStatus,
    leadTime: isUnknown(draft.leadTime) ? null : draft.leadTime,
    shippingEstimate: isUnknown(draft.shippingEstimate) ? null : draft.shippingEstimate,
    shippingInterpretedAsFree: false,
    pickupAvailable: draft.pickupAvailable === true || draft.pickupAvailable === false ? draft.pickupAvailable : null,
    offerExpiration: isUnknown(draft.offerExpiration) ? null : draft.offerExpiration,
    source: listing.sourceFile || listing.importId || null,
    lastVerifiedTimestamp: null,
    sourceClassification: listing.sourceClassification,
    isDemo: listing.isDemo === true,
    recordedAt: now,
  };
}

function appendOfferHistory(history, previous, next) {
  const rows = history || [];
  if (!previous) {
    rows.push({
      offerId: next.offerId,
      recordedAt: next.recordedAt,
      unitPrice: next.unitPrice,
      currency: next.currency,
      quantityAvailable: next.quantityAvailable,
      stockStatus: next.stockStatus,
      shippingEstimate: next.shippingEstimate,
      lastVerifiedTimestamp: next.lastVerifiedTimestamp,
      changeType: 'CREATED',
    });
    return rows;
  }
  const changed = ['unitPrice', 'currency', 'quantityAvailable', 'stockStatus', 'leadTime', 'shippingEstimate', 'pickupAvailable', 'offerExpiration']
    .some(function (field) { return previous[field] !== next[field]; });
  if (changed) {
    rows.push({
      offerId: next.offerId,
      recordedAt: next.recordedAt,
      previous: {
        unitPrice: previous.unitPrice,
        currency: previous.currency,
        quantityAvailable: previous.quantityAvailable,
        stockStatus: previous.stockStatus,
        shippingEstimate: previous.shippingEstimate,
      },
      unitPrice: next.unitPrice,
      currency: next.currency,
      quantityAvailable: next.quantityAvailable,
      stockStatus: next.stockStatus,
      shippingEstimate: next.shippingEstimate,
      lastVerifiedTimestamp: next.lastVerifiedTimestamp,
      changeType: 'UPDATED',
    });
  }
  return rows;
}

module.exports = {
  freshnessStatus: freshnessStatus,
  presentOffer: presentOffer,
  createOffer: createOffer,
  appendOfferHistory: appendOfferHistory,
};
