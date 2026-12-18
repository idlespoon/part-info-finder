'use strict';

const fs = require('fs');
const path = require('path');

const storeDir = path.join(__dirname, '..', 'local-files', 'supplier-discovery');
const store = JSON.parse(fs.readFileSync(path.join(storeDir, 'store.json'), 'utf8'));
const latest = JSON.parse(fs.readFileSync(path.join(storeDir, 'latest.json'), 'utf8'));
const csv = fs.readFileSync(path.join(storeDir, 'latest.csv'), 'utf8').trim().split(/\r?\n/);
const n8nJsonExists = fs.existsSync(path.join(storeDir, 'n8n-latest.json'));
const n8nCsvExists = fs.existsSync(path.join(storeDir, 'n8n-latest.csv'));

console.log(JSON.stringify({
  schemaVersion: store.schemaVersion,
  candidateCount: store.candidates.length,
  runCount: store.runs.length,
  reviewCount: (store.reviews || []).length,
  usageLedgerCount: (store.usageLedger || []).length,
  ids: store.candidates.map(function (item) { return item.candidateId; }),
  allDemo: store.candidates.every(function (item) { return item.isDemo === true; }),
  verified: store.candidates.filter(function (item) { return item.verificationStatus === 'VERIFIED'; }).length,
  duplicates: latest.candidates.filter(function (item) { return item.duplicateStatus === 'DUPLICATE'; }).length,
  branches: latest.candidates.filter(function (item) { return item.duplicateStatus === 'BRANCH'; }).length,
  latestExecutionId: latest.summary.executionId,
  latestSchema: latest.summary.schemaVersion,
  liveResearchExecuted: latest.summary.liveResearchExecuted,
  demonstrationMode: latest.summary.demonstrationMode,
  retained: latest.summary.counts.retained,
  outOfRadius: latest.summary.counts.outOfRadius,
  csvRows: csv.length - 1,
  csvHasQuality: csv[0].indexOf('dataQualityScore') !== -1,
  n8nJsonExists: n8nJsonExists,
  n8nCsvExists: n8nCsvExists,
  productionDatabaseWrites: latest.summary.productionDatabaseWrites,
  externalCommunications: latest.summary.externalCommunications,
  spending: latest.summary.usage.founderSpendingAuthorizedUsd,
}, null, 2));
