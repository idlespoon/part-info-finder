'use strict';

const offers = require('./offers');
const licensing = require('./licensing');
const verification = require('./verification');

function display(value) {
  if (value === null || value === undefined || value === '') return 'Not available';
  if (Array.isArray(value) && !value.length) return 'Not available';
  return String(value);
}

function productIsDemo(product, store) {
  const listings = ((store && store.listings) || []).filter(function (item) {
    return (product.listingIds || []).indexOf(item.listingId) !== -1;
  });
  if (!listings.length) return product.isDemo === true;
  return listings.every(function (item) { return item.isDemo === true; });
}

function summarizeProductCounts(store) {
  const products = (store && store.products) || [];
  const listings = (store && store.listings) || [];
  const matches = (store && store.matches) || [];
  const real = products.filter(function (item) { return !productIsDemo(item, store); });
  const demo = products.filter(function (item) { return productIsDemo(item, store); });
  return {
    pendingReview: real.filter(function (item) { return item.verificationStatus !== 'VERIFIED' && item.verificationStatus !== 'REJECTED'; }).length,
    verifiedProducts: real.filter(function (item) { return item.verificationStatus === 'VERIFIED'; }).length,
    rejectedProducts: real.filter(function (item) { return item.verificationStatus === 'REJECTED'; }).length,
    conflictingSpecifications: matches.filter(function (item) { return item.classification === 'CONFLICTING_SPECIFICATIONS'; }).length,
    unknownRights: listings.filter(function (item) { return item.sourceClassification === 'UNKNOWN_RIGHTS'; }).length,
    demonstration: demo.length,
    listings: listings.length,
    offers: ((store && store.offers) || []).length,
  };
}

function tableRow(product, store) {
  const listings = ((store && store.listings) || []).filter(function (item) {
    return (product.listingIds || []).indexOf(item.listingId) !== -1;
  });
  return {
    canonicalProductId: product.canonicalProductId,
    manufacturer: display(product.manufacturerNormalized),
    manufacturerPartNumber: display(product.manufacturerPartNumber),
    category: display(product.categoryNormalized),
    listingCount: listings.length,
    verificationStatus: product.verificationStatus || 'UNVERIFIED',
    sourceClassification: listings[0] ? listings[0].sourceClassification : 'Not available',
    isDemo: listings.length ? listings.every(function (item) { return item.isDemo === true; }) : product.isDemo === true,
  };
}

function queryProducts(store, query) {
  const q = query || {};
  const name = String(q.name || '').trim().toLowerCase();
  const status = String(q.verificationStatus || 'all');
  const pendingOnly = !(q.pendingOnly === false || q.pendingOnly === 'false' || q.pendingOnly === '0');
  const includeDemo = q.includeDemo === true || q.includeDemo === 'true' || q.includeDemo === '1';
  let products = ((store && store.products) || []).slice();
  products = products.filter(function (product) {
    const row = tableRow(product, store);
    if (!includeDemo && row.isDemo) return false;
    if (pendingOnly && product.verificationStatus !== 'UNVERIFIED' && product.verificationStatus !== 'REVIEW_REQUIRED') return false;
    if (status !== 'all' && product.verificationStatus !== status) return false;
    if (name) {
      const hay = (row.manufacturer + ' ' + row.manufacturerPartNumber + ' ' + row.canonicalProductId).toLowerCase();
      if (hay.indexOf(name) === -1) return false;
    }
    return true;
  });
  products.sort(function (a, b) {
    return String(a.canonicalProductId).localeCompare(String(b.canonicalProductId));
  });
  const pageSize = Math.min(25, Math.max(1, Number(q.pageSize) || 10));
  const total = products.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize) || 1);
  const page = Math.min(totalPages, Math.max(1, Number(q.page) || 1));
  const start = (page - 1) * pageSize;
  return {
    counts: summarizeProductCounts(store),
    page: page,
    pageSize: pageSize,
    total: total,
    totalPages: totalPages,
    rows: products.slice(start, start + pageSize).map(function (item) { return tableRow(item, store); }),
    productIds: products.map(function (item) { return item.canonicalProductId; }),
  };
}

function presentProduct(store, canonicalProductId, nowMs) {
  const product = ((store && store.products) || []).find(function (item) {
    return item.canonicalProductId === canonicalProductId;
  });
  if (!product) return null;
  const listings = ((store && store.listings) || []).filter(function (item) {
    return (product.listingIds || []).indexOf(item.listingId) !== -1;
  });
  const productOffers = ((store && store.offers) || []).filter(function (item) {
    return item.canonicalProductId === canonicalProductId;
  }).map(function (item) { return offers.presentOffer(item, nowMs); });
  const matches = ((store && store.matches) || []).filter(function (item) {
    return (product.listingIds || []).indexOf(item.leftListingId) !== -1 ||
      (product.listingIds || []).indexOf(item.rightListingId) !== -1;
  });
  const history = ((store && store.reviews) || []).filter(function (item) {
    return item.canonicalProductId === canonicalProductId;
  });
  const demo = listings.length ? listings.every(verification.isDemoProduct) : product.isDemo === true;
  return {
    canonicalProductId: product.canonicalProductId,
    verificationStatus: product.verificationStatus,
    isDemo: demo,
    canCommerciallyVerify: !demo && listings.every(function (item) {
      return licensing.normalizeClassification(item.sourceClassification) !== 'UNKNOWN_RIGHTS';
    }),
    overview: {
      manufacturer: display(product.manufacturerNormalized),
      manufacturerPartNumber: display(product.manufacturerPartNumber),
      category: display(product.categoryNormalized),
      listingCount: listings.length,
    },
    listings: listings.map(function (item) {
      return {
        listingId: item.listingId,
        supplierId: display(item.supplierId),
        supplierSku: display(item.supplierSku),
        manufacturerOriginal: display(item.manufacturerOriginal),
        manufacturerPartNumberOriginal: display(item.manufacturerPartNumberOriginal),
        descriptionOriginal: display(item.descriptionOriginal),
        sourceClassification: display(item.sourceClassification),
        verificationStatus: display(item.verificationStatus),
        specifications: item.specifications,
      };
    }),
    offers: productOffers.map(function (item) {
      return {
        offerId: item.offerId,
        supplierId: display(item.supplierId),
        supplierSku: display(item.supplierSku),
        unitPrice: display(item.unitPrice),
        currency: display(item.currency),
        quantityAvailable: display(item.quantityAvailable),
        stockStatus: display(item.stockStatus),
        leadTime: display(item.leadTime),
        shippingEstimate: item.shippingEstimate === null || item.shippingEstimate === undefined ? 'Not available' : String(item.shippingEstimate),
        shippingInterpretedAsFree: false,
        freshness: item.freshness,
        presentedAsCurrent: item.presentedAsCurrent,
        lastVerifiedTimestamp: display(item.lastVerifiedTimestamp),
      };
    }),
    matches: matches,
    history: history,
    commercialExportEligible: licensing.commercialExportAllowed({
      isDemo: demo,
      sourceClassification: listings[0] && listings[0].sourceClassification,
      verificationStatus: product.verificationStatus,
    }),
    raw: product,
  };
}

module.exports = {
  summarizeProductCounts: summarizeProductCounts,
  queryProducts: queryProducts,
  presentProduct: presentProduct,
  tableRow: tableRow,
};
