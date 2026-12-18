'use strict';

const constants = require('./constants');
const licensing = require('./licensing');
const reviewQueue = require('../supplier-discovery/review-queue');

function isDemoProduct(record) {
  return Boolean(record && (record.isDemo === true || record.sourceClassification === 'SYNTHETIC_DEMONSTRATION'));
}

function applyProductReview(store, request) {
  if (Array.isArray(request)) throw new Error('Bulk review submissions are not allowed.');
  const productId = String((request && (request.canonicalProductId || request.productId)) || '').trim();
  const listingId = String((request && request.listingId) || '').trim();
  const reviewer = String((request && request.reviewer) || '').trim();
  const authorized = request && request.authorizedHumanReviewer === true;
  const reviewAction = String((request && request.reviewAction) || '').trim();
  const reviewNotes = String((request && request.reviewNotes) || '').trim();
  const submissionId = String((request && request.submissionId) || '').trim();
  if (!productId && !listingId) throw new Error('canonicalProductId or listingId is required.');

  const product = productId
    ? store.products.find(function (item) { return item.canonicalProductId === productId; })
    : null;
  const listing = listingId
    ? store.listings.find(function (item) { return item.listingId === listingId; })
    : null;
  const target = product || listing;
  if (!target) throw new Error('Product record not found.');
  if (submissionId && store.reviews.some(function (item) { return item.submissionId === submissionId; })) {
    throw new Error('Duplicate submission rejected.');
  }

  const notesOnly = reviewAction === 'SAVE_NOTES';
  let status = notesOnly ? target.verificationStatus : String((request && request.status) || '').trim();
  if (!notesOnly && constants.VERIFICATION_STATUSES.indexOf(status) === -1) {
    throw new Error('Invalid verification status.');
  }
  if (notesOnly && !reviewNotes) throw new Error('Review notes are required to save notes.');
  if (!notesOnly && (status === 'VERIFIED' || status === 'REJECTED') && (!authorized || !reviewer)) {
    throw new Error('Only an authorized human reviewer may set VERIFIED or REJECTED.');
  }
  if (!notesOnly && reviewer && reviewQueue.isImpersonatingReviewer(reviewer) && (status === 'VERIFIED' || status === 'REJECTED')) {
    throw new Error('Automated agents may not impersonate human reviewers.');
  }
  if (!notesOnly && isDemoProduct(target) && status === 'VERIFIED') {
    throw new Error('Synthetic demonstration records cannot be marked VERIFIED as commercial products.');
  }
  if (!notesOnly && licensing.normalizeClassification(target.sourceClassification) === 'UNKNOWN_RIGHTS' && status === 'VERIFIED') {
    throw new Error('UNKNOWN_RIGHTS records cannot be commercially verified.');
  }
  if (!notesOnly && (status === 'VERIFIED' || status === 'REJECTED') && request.confirmAction !== true) {
    throw new Error('Explicit confirmation is required before approval or rejection.');
  }
  if (!notesOnly && status === 'VERIFIED' && request.sourceEvidenceReviewed !== true) {
    throw new Error('Source evidence must be acknowledged before approval.');
  }
  if (!notesOnly && status === 'REJECTED' && !reviewNotes) {
    throw new Error('Review notes are required for rejection.');
  }
  if (reviewAction === 'REQUEST_ADDITIONAL_RESEARCH') status = 'REVIEW_REQUIRED';

  if (!notesOnly) {
    target.verificationStatus = status;
    target.lastVerificationTimestamp = new Date().toISOString();
    if (product) {
      store.listings.forEach(function (item) {
        if ((product.listingIds || []).indexOf(item.listingId) !== -1 && item.verificationStatus !== 'REJECTED') {
          item.verificationStatus = status === 'VERIFIED' ? item.verificationStatus : status;
        }
      });
    }
  }

  store.reviews.push({
    canonicalProductId: product ? product.canonicalProductId : (listing && listing.canonicalProductId) || null,
    listingId: listing ? listing.listingId : null,
    status: target.verificationStatus,
    reviewer: reviewer || null,
    reviewedAt: new Date().toISOString(),
    authorizedHumanReviewer: authorized,
    reviewNotes: reviewNotes || null,
    sourceEvidenceReviewed: request && request.sourceEvidenceReviewed === true,
    reviewAction: reviewAction || status,
    submissionId: submissionId || null,
    reviewItems: request.reviewItems || {
      manufacturerIdentity: request.manufacturerIdentityReviewed === true,
      specifications: request.specificationsReviewed === true,
      sourceDocuments: request.sourceEvidenceReviewed === true,
      duplicates: request.duplicatesReviewed === true,
      conflicts: request.conflictsReviewed === true,
      replacements: request.replacementsReviewed === true,
      commercialExportEligibility: request.commercialExportReviewed === true,
    },
  });
  return target;
}

function commercialExport(store) {
  return (store.products || []).filter(function (product) {
    const listings = (store.listings || []).filter(function (item) {
      return (product.listingIds || []).indexOf(item.listingId) !== -1;
    });
    if (product.verificationStatus !== 'VERIFIED') return false;
    if (product.isDemo === true) return false;
    return listings.every(function (listing) {
      return licensing.commercialExportAllowed(Object.assign({}, listing, {
        verificationStatus: product.verificationStatus,
      }));
    });
  }).map(function (product) {
    return {
      canonicalProductId: product.canonicalProductId,
      manufacturerNormalized: product.manufacturerNormalized,
      manufacturerPartNumber: product.manufacturerPartNumber,
      categoryNormalized: product.categoryNormalized,
      listingIds: product.listingIds,
      verificationStatus: product.verificationStatus,
    };
  });
}

module.exports = {
  isDemoProduct: isDemoProduct,
  applyProductReview: applyProductReview,
  commercialExport: commercialExport,
};
