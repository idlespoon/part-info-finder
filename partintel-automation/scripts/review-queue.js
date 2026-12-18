'use strict';

/**
 * Local human review queue CLI.
 *
 *   node scripts/review-queue.js list
 *   node scripts/review-queue.js inspect --id cand_xxx
 *   node scripts/review-queue.js export-approved
 */

const fs = require('fs');
const path = require('path');
const engine = require('../src/supplier-discovery');

function arg(name) {
  const index = process.argv.indexOf(name);
  if (index === -1) return null;
  return process.argv[index + 1] || null;
}

const storeDir = process.env.PARTINTEL_STORE_DIR || path.join(__dirname, '..', 'local-files', 'supplier-discovery');
const command = process.argv[2] || 'list';
const store = engine.loadStore(storeDir);

if (command === 'list') {
  const partitions = engine.partitionStore(store);
  const queue = engine.listQueue(store).map(function (candidate) {
    return {
      candidateId: candidate.candidateId,
      companyName: candidate.companyName,
      city: candidate.city,
      verificationStatus: candidate.verificationStatus,
      duplicateStatus: candidate.duplicateStatus,
      dataOrigin: candidate.dataOrigin,
      dataQualityScore: candidate.dataQualityScore,
      researchPriorityScore: candidate.researchPriorityScore,
      fieldConflicts: (candidate.fieldConflicts || []).length,
    };
  });
  process.stdout.write(JSON.stringify({
    schemaVersion: store.schemaVersion,
    counts: {
      demonstration: partitions.demonstration.length,
      liveUnverified: partitions.liveUnverified.length,
      humanVerified: partitions.humanVerified.length,
      reviews: (store.reviews || []).length,
    },
    queue: queue,
  }, null, 2) + '\n');
} else if (command === 'inspect') {
  const candidate = (store.candidates || []).find(function (item) { return item.candidateId === arg('--id'); });
  if (!candidate) {
    process.stderr.write('Candidate not found.\n');
    process.exit(1);
  }
  process.stdout.write(JSON.stringify(candidate, null, 2) + '\n');
} else if (command === 'export-approved') {
  const approved = engine.exportApproved(store);
  const outDir = path.join(storeDir, 'exports');
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
  const jsonPath = path.join(outDir, 'approved-suppliers.json');
  const csvPath = path.join(outDir, 'approved-suppliers.csv');
  fs.writeFileSync(jsonPath, JSON.stringify({
    exportedAt: new Date().toISOString(),
    count: approved.length,
    notice: 'Only human-verified non-demonstration records are exported. Discovery is not partnership.',
    candidates: approved,
  }, null, 2));
  fs.writeFileSync(csvPath, engine.toCsv(approved));
  process.stdout.write(JSON.stringify({ count: approved.length, jsonPath: jsonPath, csvPath: csvPath }, null, 2) + '\n');
} else {
  process.stderr.write('Unknown command. Use list, inspect, or export-approved.\n');
  process.exit(1);
}
