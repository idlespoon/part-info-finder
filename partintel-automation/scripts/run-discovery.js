'use strict';

const path = require('path');
const engine = require('../src/supplier-discovery');

const persist = process.argv.indexOf('--persist') !== -1;
const storeDir = process.env.PARTINTEL_STORE_DIR || path.join(__dirname, '..', 'local-files', 'supplier-discovery');

const input = {
  searchLocation: process.env.PARTINTEL_LOCATION || 'Cleveland, Ohio',
  searchRadiusMiles: Number(process.env.PARTINTEL_RADIUS || 50),
  supplierCategory: process.env.PARTINTEL_CATEGORY || 'all',
  maxCandidates: Number(process.env.PARTINTEL_MAX || 20),
  researchDepth: process.env.PARTINTEL_DEPTH || 'Standard',
  researchMode: 'demonstration',
};

const result = engine.runSupplierDiscovery(input, { persist: persist, storeDir: storeDir });
process.stdout.write(JSON.stringify({
  ok: result.ok,
  executionId: result.executionId,
  status: result.status,
  errors: result.errors || [],
  counts: result.summary && result.summary.counts,
  storage: result.storage || null,
}, null, 2) + '\n');
process.exit(result.ok ? 0 : 1);
