'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const constants = require('./constants');
const licensing = require('./licensing');
const costControls = require('./cost-controls');
const ingest = require('./ingest');
const normalize = require('./normalize');
const matching = require('./matching');
const offers = require('./offers');
const storeApi = require('./store');
const verification = require('./verification');
const aiInterface = require('./ai-interface');
const productDashboard = require('./product-dashboard');

function nowIso(clock) {
  return (clock ? clock() : new Date()).toISOString();
}

function createImportId(clock) {
  const ts = nowIso(clock).replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  return 'imp_' + ts + '_' + Math.random().toString(36).slice(2, 8);
}

function attachCanonicalIds(store) {
  const products = matching.buildCanonicalProducts(store.listings);
  const previousByKey = {};
  store.products.forEach(function (item) {
    previousByKey[item.canonicalKey || ('UNRESOLVED|' + (item.listingIds || [])[0])] = item;
  });
  store.products = products.map(function (product) {
    const previous = previousByKey[product.canonicalKey || ('UNRESOLVED|' + product.listingIds[0])];
    if (previous) {
      product.canonicalProductId = previous.canonicalProductId;
      product.verificationStatus = previous.verificationStatus;
      product.lastVerificationTimestamp = previous.lastVerificationTimestamp || null;
    }
    const demo = product.listingIds.some(function (listingId) {
      const listing = store.listings.find(function (item) { return item.listingId === listingId; });
      return listing && listing.isDemo;
    });
    product.isDemo = demo;
    const classifications = product.listingIds.map(function (listingId) {
      const listing = store.listings.find(function (item) { return item.listingId === listingId; });
      return listing && listing.sourceClassification;
    });
    product.sourceClassification = classifications.indexOf('UNKNOWN_RIGHTS') !== -1
      ? 'UNKNOWN_RIGHTS'
      : (classifications[0] || 'UNKNOWN_RIGHTS');
    product.listingIds.forEach(function (listingId) {
      const listing = store.listings.find(function (item) { return item.listingId === listingId; });
      if (listing) listing.canonicalProductId = product.canonicalProductId;
    });
    return product;
  });
}

function rebuildDerived(store, now) {
  attachCanonicalIds(store);
  store.matches = matching.matchListings(store.listings, store.crossReferences);
  store.matches.forEach(function (match) {
    if (match.classification === 'CONFLICTING_SPECIFICATIONS' || match.classification === 'EXACT_IDENTIFIER_MATCH') {
      [match.leftListingId, match.rightListingId].forEach(function (listingId) {
        const listing = store.listings.find(function (item) { return item.listingId === listingId; });
        if (listing && listing.verificationStatus === 'UNVERIFIED') listing.verificationStatus = 'REVIEW_REQUIRED';
      });
    }
  });
  store.products.forEach(function (product) {
    const related = store.matches.filter(function (match) {
      return product.listingIds.indexOf(match.leftListingId) !== -1 || product.listingIds.indexOf(match.rightListingId) !== -1;
    });
    if (product.verificationStatus === 'UNVERIFIED' && related.some(function (item) {
      return item.classification === 'CONFLICTING_SPECIFICATIONS' || item.classification === 'EXACT_IDENTIFIER_MATCH';
    })) {
      product.verificationStatus = 'REVIEW_REQUIRED';
    }
  });

  store.listings.forEach(function (listing) {
    const next = offers.createOffer(listing, listing.canonicalProductId, { now: now });
    const index = store.offers.findIndex(function (item) { return item.offerId === next.offerId; });
    if (index === -1) {
      store.offers.push(next);
      offers.appendOfferHistory(store.offerHistory, null, next);
    } else {
      const previous = store.offers[index];
      next.lastVerifiedTimestamp = previous.lastVerifiedTimestamp;
      next.recordedAt = now;
      offers.appendOfferHistory(store.offerHistory, previous, next);
      store.offers[index] = Object.assign({}, previous, next, {
        lastVerifiedTimestamp: previous.lastVerifiedTimestamp,
      });
    }
  });
}

function upsertListing(store, listing) {
  const index = store.listings.findIndex(function (item) { return item.listingId === listing.listingId; });
  if (index === -1) store.listings.push(listing);
  else {
    const previous = store.listings[index];
    store.listings[index] = Object.assign({}, previous, listing, {
      listingId: previous.listingId,
      verificationStatus: previous.verificationStatus === 'VERIFIED' || previous.verificationStatus === 'REJECTED'
        ? previous.verificationStatus
        : listing.verificationStatus,
    });
  }
}

function runCatalogImport(input, options) {
  const started = Date.now();
  const opts = options || {};
  const request = input || {};
  const limitCheck = costControls.validateLimits(request);
  if (!limitCheck.ok) {
    return { ok: false, errors: limitCheck.errors, candidates: [], summary: null };
  }
  const limits = limitCheck.limits;
  const classificationInfo = licensing.assertImportClassification(request.sourceClassification);
  const sourceClassification = classificationInfo.classification;
  const isDemo = sourceClassification === 'SYNTHETIC_DEMONSTRATION' || request.isDemo === true;
  const usage = costControls.createUsage(nowIso(opts.clock));
  const importId = createImportId(opts.clock);
  aiInterface.requestAi({ founderAiApproved: false, maxAiRequests: 0 });

  let buffer;
  let filePath = request.filePath || null;
  if (request.buffer) {
    buffer = Buffer.isBuffer(request.buffer) ? request.buffer : Buffer.from(request.buffer);
  } else if (filePath) {
    if (!fs.existsSync(filePath)) {
      return { ok: false, errors: ['Catalog file not found.'], summary: null };
    }
    buffer = fs.readFileSync(filePath);
  } else if (request.records) {
    buffer = Buffer.from(JSON.stringify(request.records), 'utf8');
    request.format = request.format || 'json';
  } else {
    return { ok: false, errors: ['Provide filePath, buffer, or records.'], summary: null };
  }

  try {
    costControls.assertFileAllowed(filePath || request.fileName || 'memory', buffer.length, limits);
  } catch (err) {
    return { ok: false, errors: [err.message], summary: null };
  }

  if ((Date.now() - started) > limits.maxDurationMs) {
    return { ok: false, errors: ['Catalog import exceeded maximum execution duration.'], summary: null };
  }

  let ingested;
  try {
    ingested = ingest.ingestBuffer({
      buffer: buffer,
      filePath: filePath || request.fileName || ('catalog.' + (request.format || 'json')),
      format: request.format,
    });
  } catch (err) {
    return { ok: false, errors: [err.message], summary: null };
  }

  if (ingested.ocrRequired) {
    const summary = {
      importId: importId,
      agent: constants.AGENT_NAME,
      format: ingested.format,
      ocrRequired: true,
      recordsImported: 0,
      sourceClassification: sourceClassification,
      warning: ingested.warning,
      usage: usage,
      commercialExportBlocked: true,
    };
    usage.finishedAt = nowIso(opts.clock);
    usage.durationMs = Date.now() - started;
    return {
      ok: true,
      ocrRequired: true,
      listings: [],
      products: [],
      warning: ingested.warning,
      extractedText: ingested.extractedText,
      summary: summary,
    };
  }

  if (ingested.records.length > limits.maxRecordsPerImport) {
    return { ok: false, errors: ['Catalog import exceeds the maximum records per import.'], summary: null };
  }

  const ingestedAt = nowIso(opts.clock);
  const listings = ingested.records.map(function (record) {
    return normalize.normalizeRecord(record, {
      supplierId: request.supplierId || null,
      sourceClassification: sourceClassification,
      isDemo: isDemo,
      ingestedAt: ingestedAt,
      importId: importId,
      sourceFile: filePath || request.fileName || null,
    });
  });

  usage.filesProcessed = 1;
  usage.recordsImported = listings.length;
  usage.finishedAt = nowIso(opts.clock);
  usage.durationMs = Date.now() - started;

  const result = {
    ok: true,
    ocrRequired: false,
    listings: listings,
    warning: ingested.warning,
    extractedText: ingested.extractedText,
    summary: {
      importId: importId,
      agent: constants.AGENT_NAME,
      format: ingested.format,
      ocrRequired: false,
      recordsImported: listings.length,
      sourceClassification: sourceClassification,
      commercialExportBlocked: classificationInfo.commercialExportBlocked || isDemo,
      usage: usage,
      liveStoreMutated: false,
    },
  };

  if (opts.persist) {
    const storeDir = opts.storeDir;
    if (!storeDir) return { ok: false, errors: ['storeDir is required to persist catalog imports.'], summary: null };
    const store = storeApi.loadStore(storeDir);
    listings.forEach(function (listing) { upsertListing(store, listing); });
    rebuildDerived(store, ingestedAt);
    store.imports.push(result.summary);
    store.usageLedger.push({
      importId: importId,
      recordsImported: listings.length,
      estimatedCostUsd: 0,
      actualCostUsd: 0,
      aiRequestsUsed: 0,
      recordedAt: ingestedAt,
    });
    storeApi.saveStore(storeDir, store);
    result.products = store.products;
    result.matches = store.matches;
    result.offers = store.offers.map(function (item) { return offers.presentOffer(item); });
    result.summary.liveStoreMutated = true;
    result.storage = { storePath: path.join(storeDir, 'store.json') };
  } else {
    const temp = storeApi.emptyStore();
    listings.forEach(function (listing) { temp.listings.push(listing); });
    rebuildDerived(temp, ingestedAt);
    result.products = temp.products;
    result.matches = temp.matches;
    result.offers = temp.offers.map(function (item) { return offers.presentOffer(item); });
  }

  return result;
}

function applyHumanReview(storeDir, request) {
  const store = storeApi.loadStore(storeDir);
  const target = verification.applyProductReview(store, request);
  storeApi.saveStore(storeDir, store);
  return target;
}

function fileSha256(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

module.exports = {
  SCHEMA_VERSION: constants.SCHEMA_VERSION,
  AGENT_NAME: constants.AGENT_NAME,
  HARD_LIMITS: constants.HARD_LIMITS,
  runCatalogImport: runCatalogImport,
  applyHumanReview: applyHumanReview,
  loadStore: storeApi.loadStore,
  saveStore: storeApi.saveStore,
  emptyStore: storeApi.emptyStore,
  migrateStore: storeApi.migrateStore,
  commercialExport: verification.commercialExport,
  ingest: ingest,
  normalize: normalize,
  matching: matching,
  offers: offers,
  licensing: licensing,
  costControls: costControls,
  aiInterface: aiInterface,
  productDashboard: productDashboard,
  fileSha256: fileSha256,
};
