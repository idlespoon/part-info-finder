'use strict';

/**
 * Authorized human review helper.
 * Automated workflows must not call this with authorizedHumanReviewer=true.
 *
 * Usage:
 *   node scripts/review-candidate.js --id cand_xxx --status REVIEW_REQUIRED --reviewer "Founder"
 *   node scripts/review-candidate.js --id cand_xxx --status VERIFIED --reviewer "Founder" --authorized --evidence --confirm
 *   node scripts/review-candidate.js --id cand_xxx --status REJECTED --reviewer "Founder" --authorized --notes "Insufficient evidence" --confirm
 */

const path = require('path');
const engine = require('../src/supplier-discovery');

function arg(name) {
  const index = process.argv.indexOf(name);
  if (index === -1) return null;
  return process.argv[index + 1] || null;
}

const storeDir = process.env.PARTINTEL_STORE_DIR || path.join(__dirname, '..', 'local-files', 'supplier-discovery');

try {
  const candidate = engine.applyHumanReview(storeDir, {
    candidateId: arg('--id'),
    status: arg('--status'),
    reviewer: arg('--reviewer'),
    authorizedHumanReviewer: process.argv.indexOf('--authorized') !== -1,
    reviewNotes: arg('--notes'),
    fieldsApproved: (arg('--fields') || '').split(',').map(function (item) { return item.trim(); }).filter(Boolean),
    sourceEvidenceReviewed: process.argv.indexOf('--evidence') !== -1,
    reviewAction: arg('--action'),
    confirmAction: process.argv.indexOf('--confirm') !== -1,
    submissionId: arg('--submission'),
  });
  process.stdout.write(JSON.stringify({
    candidateId: candidate.candidateId,
    verificationStatus: candidate.verificationStatus,
    isDemo: candidate.isDemo,
  }, null, 2) + '\n');
} catch (err) {
  process.stderr.write(err.message + '\n');
  process.exit(1);
}
