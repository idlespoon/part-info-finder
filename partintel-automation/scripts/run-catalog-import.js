'use strict';

/**
 * Local Catalog Intelligence import.
 * Does not scrape websites, call paid APIs, or publish products.
 *
 *   node scripts/run-catalog-import.js --file catalog.csv --classification SUPPLIER_SUBMITTED --supplier cand_xxx --persist
 */

const path = require('path');
const catalog = require('../src/catalog-intelligence');

function arg(name) {
  const index = process.argv.indexOf(name);
  if (index === -1) return null;
  return process.argv[index + 1] || null;
}

const filePath = arg('--file');
const storeDir = process.env.PARTINTEL_CATALOG_STORE_DIR || path.join(__dirname, '..', 'local-files', 'catalog-intelligence');
const persist = process.argv.indexOf('--persist') !== -1;

if (!filePath) {
  process.stderr.write('Usage: node scripts/run-catalog-import.js --file <path> --classification <SOURCE_CLASSIFICATION> [--supplier <id>] [--persist]\n');
  process.exit(1);
}

const result = catalog.runCatalogImport({
  filePath: path.resolve(filePath),
  sourceClassification: arg('--classification') || 'UNKNOWN_RIGHTS',
  supplierId: arg('--supplier'),
  format: arg('--format'),
}, {
  persist: persist,
  storeDir: persist ? storeDir : undefined,
});

process.stdout.write(JSON.stringify(result.summary || result, null, 2) + '\n');
if (!result.ok) process.exit(1);
if (result.ocrRequired) {
  process.stderr.write((result.warning || 'OCR required') + '\n');
}
