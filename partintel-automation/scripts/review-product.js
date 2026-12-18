'use strict';

/**
 * Authorized human product review helper.
 *
 *   node scripts/review-product.js --id prd_xxx --status VERIFIED --reviewer "Founder" --authorized --evidence --confirm
 */

const path = require('path');
const catalog = require('../src/catalog-intelligence');

function arg(name) {
  const index = process.argv.indexOf(name);
  if (index === -1) return null;
  return process.argv[index + 1] || null;
}

const storeDir = process.env.PARTINTEL_CATALOG_STORE_DIR || path.join(__dirname, '..', 'local-files', 'catalog-intelligence');

try {
  const product = catalog.applyHumanReview(storeDir, {
    canonicalProductId: arg('--id'),
    listingId: arg('--listing'),
    status: arg('--status'),
    reviewer: arg('--reviewer'),
    authorizedHumanReviewer: process.argv.indexOf('--authorized') !== -1,
    reviewNotes: arg('--notes'),
    sourceEvidenceReviewed: process.argv.indexOf('--evidence') !== -1,
    reviewAction: arg('--action'),
    confirmAction: process.argv.indexOf('--confirm') !== -1,
    submissionId: arg('--submission'),
  });
  process.stdout.write(JSON.stringify({
    canonicalProductId: product.canonicalProductId || null,
    listingId: product.listingId || null,
    verificationStatus: product.verificationStatus,
  }, null, 2) + '\n');
} catch (err) {
  process.stderr.write(err.message + '\n');
  process.exit(1);
}
