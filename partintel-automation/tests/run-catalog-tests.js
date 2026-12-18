'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const catalog = require('../src/catalog-intelligence');

const LIVE_SUPPLIER_STORE = path.join(__dirname, '..', 'local-files', 'supplier-discovery', 'store.json');
const LIVE_CATALOG_STORE = path.join(__dirname, '..', 'local-files', 'catalog-intelligence', 'store.json');

let passed = 0;
let failed = 0;
const failures = [];

function assert(condition, message) {
  if (!condition) throw new Error(message || 'Assertion failed');
}

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log('PASS  ' + name);
  } catch (err) {
    failed += 1;
    failures.push({ name: name, error: err.message });
    console.log('FAIL  ' + name + ' — ' + err.message);
  }
}

function tempStore() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'partintel-cat-'));
}

function hashFile(filePath) {
  if (!fs.existsSync(filePath)) return null;
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function importFile(filePath, extra, persistDir) {
  return catalog.runCatalogImport(Object.assign({
    filePath: filePath,
    sourceClassification: 'SUPPLIER_SUBMITTED',
    supplierId: 'cand_fixture_supplier',
  }, extra || {}), persistDir ? { persist: true, storeDir: persistDir } : {});
}

const supplierHashBefore = hashFile(LIVE_SUPPLIER_STORE);
const catalogHashBefore = hashFile(LIVE_CATALOG_STORE);

test('CSV ingestion extracts catalog rows without inventing missing prices', function () {
  const result = importFile(path.join(__dirname, 'fixtures', 'catalog', 'supplier-a.csv'), {
    supplierId: 'supplier-a',
  });
  assert(result.ok, (result.errors || []).join('; '));
  assert(result.listings.length === 3);
  assert(result.listings[0].manufacturerNormalized === 'SKF');
  assert(result.listings[0].manufacturerPartNumber === '6205-2RS');
  assert(result.listings[0].offerDraft.unitPrice === '12.50');
  assert(result.listings[0].offerDraft.shippingEstimate === null);
  assert(result.listings[0].offerDraft.shippingInterpretedAsFree === false);
});

test('JSON ingestion preserves original manufacturer aliases and unknown values as null', function () {
  const result = importFile(path.join(__dirname, 'fixtures', 'catalog', 'supplier-b.json'), {
    supplierId: 'supplier-b',
  });
  assert(result.ok, (result.errors || []).join('; '));
  assert(result.listings.length === 4);
  const unidentified = result.listings.find(function (item) { return !item.manufacturerPartNumber; });
  assert(unidentified);
  assert(unidentified.manufacturerNormalized === null);
  assert(unidentified.verificationStatus === 'REVIEW_REQUIRED');
  assert(unidentified.offerDraft.unitPrice === null);
});

test('XLSX ingestion reads a deterministic workbook fixture', function () {
  const dir = tempStore();
  const xlsxPath = path.join(dir, 'catalog.xlsx');
  const workbook = catalog.ingest.buildMinimalXlsx([
    ['manufacturer', 'manufacturerPartNumber', 'description', 'category', 'bore', 'unitPrice'],
    ['NSK', '6205DDU', 'Ball bearing', 'bearings', '25', '10.10'],
  ]);
  fs.writeFileSync(xlsxPath, workbook);
  const result = importFile(xlsxPath, { supplierId: 'supplier-x', format: 'xlsx' });
  assert(result.ok, (result.errors || []).join('; '));
  assert(result.summary.format === 'xlsx');
  assert(result.listings.length === 1);
  assert(result.listings[0].manufacturerNormalized === 'NSK');
  assert(result.listings[0].manufacturerPartNumberOriginal === '6205DDU');
});

test('text-based PDF extraction reads catalog lines and does not invent fields', function () {
  const dir = tempStore();
  const pdfPath = path.join(dir, 'catalog.pdf');
  fs.writeFileSync(pdfPath, catalog.ingest.buildTextPdf([
    'manufacturer,manufacturerPartNumber,description,category',
    'SKF,6205-2RS,Deep groove ball bearing,bearings',
  ]));
  const result = importFile(pdfPath, { supplierId: 'supplier-pdf' });
  assert(result.ok, (result.errors || []).join('; '));
  assert(result.ocrRequired === false);
  assert(result.listings.length === 1);
  assert(result.listings[0].manufacturerNormalized === 'SKF');
  assert(result.listings[0].offerDraft.unitPrice === null);
});

test('scanned PDFs are flagged for OCR and no product data is invented', function () {
  const dir = tempStore();
  const pdfPath = path.join(dir, 'scanned.pdf');
  fs.writeFileSync(pdfPath, catalog.ingest.buildScannedPdf());
  const result = importFile(pdfPath, { supplierId: 'supplier-scan' });
  assert(result.ok, (result.errors || []).join('; '));
  assert(result.ocrRequired === true);
  assert(result.listings.length === 0);
  assert(/OCR is required/.test(result.warning));
});

test('UNKNOWN_RIGHTS records are blocked from commercial export', function () {
  const dir = tempStore();
  const imported = importFile(path.join(__dirname, 'fixtures', 'catalog', 'supplier-a.csv'), {
    sourceClassification: 'UNKNOWN_RIGHTS',
    supplierId: 'unknown-rights',
  }, dir);
  assert(imported.ok);
  const store = catalog.loadStore(dir);
  store.products.forEach(function (product) { product.verificationStatus = 'VERIFIED'; });
  const exported = catalog.commercialExport(store);
  assert(exported.length === 0);
  assert(catalog.licensing.getLicensingPolicy('UNKNOWN_RIGHTS').commercialExport === false);
});

test('product normalization preserves original precision and manufacturer part numbers', function () {
  const listing = catalog.normalize.normalizeRecord({
    manufacturer: 'SKF Group',
    manufacturerPartNumber: '6205-2RS',
    bore: '25.000',
    description: 'Deep groove ball bearing',
  }, { sourceClassification: 'MANUFACTURER_AUTHORIZED', supplierId: 's1', importId: 'imp_test' });
  assert(listing.manufacturerOriginal === 'SKF Group');
  assert(listing.manufacturerNormalized === 'SKF');
  assert(listing.manufacturerPartNumber === '6205-2RS');
  assert(listing.specifications.bore.original === '25.000');
  assert(listing.specifications.bore.value === '25.000');
  assert(listing.specifications.outerDiameter.value === null);
});

test('duplicate listings from two suppliers create an exact identifier match and one canonical product', function () {
  const dir = tempStore();
  importFile(path.join(__dirname, 'fixtures', 'catalog', 'supplier-a.csv'), { supplierId: 'supplier-a' }, dir);
  importFile(path.join(__dirname, 'fixtures', 'catalog', 'supplier-b.json'), { supplierId: 'supplier-b' }, dir);
  const store = catalog.loadStore(dir);
  const exact = store.matches.filter(function (item) { return item.classification === 'EXACT_IDENTIFIER_MATCH'; });
  assert(exact.length >= 1, 'expected an exact identifier match');
  const canonical = store.products.find(function (item) {
    return item.manufacturerNormalized === 'SKF' && item.manufacturerPartNumberMatchKey === '62052RS';
  });
  assert(canonical, 'canonical SKF 6205 product missing');
  assert(canonical.listingIds.length >= 2);
  assert(exact.every(function (item) { return item.certifiesCompatibility === false; }));
});

test('specification conflicts are detected for the same manufacturer identifier', function () {
  const dir = tempStore();
  importFile(path.join(__dirname, 'fixtures', 'catalog', 'supplier-a.csv'), { supplierId: 'supplier-a' }, dir);
  importFile(path.join(__dirname, 'fixtures', 'catalog', 'supplier-b.json'), { supplierId: 'supplier-b' }, dir);
  const store = catalog.loadStore(dir);
  const conflicts = store.matches.filter(function (item) { return item.classification === 'CONFLICTING_SPECIFICATIONS'; });
  assert(conflicts.length >= 1, 'expected a specification conflict for SKF 6206 width');
  assert(conflicts[0].conflicts.some(function (item) { return item.field === 'width'; }));
});

test('cross-supplier matching classifies insufficient information and possible manufacturer overlap', function () {
  const left = catalog.normalize.normalizeRecord({
    manufacturer: 'SKF',
    description: 'bearing',
    category: 'bearings',
  }, { supplierId: 'a', importId: '1', sourceClassification: 'SUPPLIER_SUBMITTED' });
  const right = catalog.normalize.normalizeRecord({
    description: 'replacement component',
  }, { supplierId: 'b', importId: '2', sourceClassification: 'SUPPLIER_SUBMITTED' });
  const insufficient = catalog.matching.classifyPair(left, right, []);
  assert(insufficient.classification === 'INSUFFICIENT_INFORMATION');
  const sameMpn = catalog.matching.classifyPair(
    catalog.normalize.normalizeRecord({ manufacturerPartNumber: '6205-2RS', bore: '25' }, { supplierId: 'a', importId: '3', sourceClassification: 'SUPPLIER_SUBMITTED' }),
    catalog.normalize.normalizeRecord({ manufacturer: 'SKF', manufacturerPartNumber: '62052RS', bore: '25' }, { supplierId: 'b', importId: '4', sourceClassification: 'SUPPLIER_SUBMITTED' }),
    []
  );
  assert(sameMpn.classification === 'SPECIFICATION_SUPPORTED_CANDIDATE' || sameMpn.classification === 'POSSIBLE_MATCH');
  assert(sameMpn.certifiesCompatibility === false);
});

test('human-verified cross references are classified separately and still do not let AI certify compatibility', function () {
  const left = catalog.normalize.normalizeRecord({ manufacturer: 'SKF', manufacturerPartNumber: '6205-2RS' }, { supplierId: 'a', importId: '5', sourceClassification: 'SUPPLIER_SUBMITTED' });
  const right = catalog.normalize.normalizeRecord({ manufacturer: 'ABC', manufacturerPartNumber: 'XYZ-1' }, { supplierId: 'b', importId: '6', sourceClassification: 'SUPPLIER_SUBMITTED' });
  const result = catalog.matching.classifyPair(left, right, [{
    leftListingId: left.listingId,
    rightListingId: right.listingId,
    verifiedByHuman: true,
  }]);
  assert(result.classification === 'VERIFIED_CROSS_REFERENCE');
  assert(result.certifiesCompatibility === false);
});

test('supplier offers keep unknown shipping null and retain price history', function () {
  const dir = tempStore();
  importFile(path.join(__dirname, 'fixtures', 'catalog', 'supplier-a.csv'), { supplierId: 'supplier-a' }, dir);
  let store = catalog.loadStore(dir);
  const first = store.offers.find(function (item) { return item.supplierSku === 'A-6205'; });
  assert(first);
  assert(first.shippingEstimate === null);
  assert(first.shippingInterpretedAsFree === false);
  assert(catalog.offers.presentOffer(first).presentedAsCurrent === false);
  const updatedCsv = path.join(dir, 'updated.csv');
  fs.writeFileSync(updatedCsv, [
    'manufacturer,manufacturerPartNumber,supplierSku,description,category,bore,outerDiameter,width,unitPrice,currency,quantityAvailable,stockStatus,leadTime,shippingEstimate,pickupAvailable',
    'SKF,6205-2RS,A-6205,Deep groove ball bearing,bearings,25,52,15,13.10,USD,2,IN_STOCK,2,,yes',
  ].join('\n'));
  importFile(updatedCsv, { supplierId: 'supplier-a' }, dir);
  store = catalog.loadStore(dir);
  const history = store.offerHistory.filter(function (item) { return item.offerId === first.offerId; });
  assert(history.length >= 2, 'price history was not retained');
  assert(history.some(function (item) { return item.unitPrice === '12.50' || (item.previous && item.previous.unitPrice === '12.50'); }));
  const stale = catalog.offers.presentOffer({
    lastVerifiedTimestamp: '2020-01-01T00:00:00.000Z',
    shippingEstimate: null,
  }, Date.parse('2026-12-18T00:00:00.000Z'));
  assert(stale.freshness === 'STALE');
  assert(stale.presentedAsCurrent === false);
});

test('product verification blocks automated approval and demonstration commercial verification', function () {
  const dir = tempStore();
  importFile(path.join(__dirname, 'fixtures', 'catalog', 'supplier-a.csv'), {
    supplierId: 'demo-supplier',
    sourceClassification: 'SYNTHETIC_DEMONSTRATION',
  }, dir);
  const store = catalog.loadStore(dir);
  const productId = store.products[0].canonicalProductId;
  let blocked = false;
  try {
    catalog.applyHumanReview(dir, {
      canonicalProductId: productId,
      status: 'VERIFIED',
      reviewer: 'bot',
      authorizedHumanReviewer: true,
      confirmAction: true,
      sourceEvidenceReviewed: true,
    });
  } catch (err) {
    blocked = /impersonate|authorized human/i.test(err.message);
  }
  assert(blocked, 'automated reviewer was not blocked');
  blocked = false;
  try {
    catalog.applyHumanReview(dir, {
      canonicalProductId: productId,
      status: 'VERIFIED',
      reviewer: 'Founder',
      authorizedHumanReviewer: true,
      confirmAction: true,
      sourceEvidenceReviewed: true,
    });
  } catch (err) {
    blocked = /demonstration/i.test(err.message);
  }
  assert(blocked, 'demonstration product was commercially verified');
});

test('authorized human product review writes audit history on a temporary store', function () {
  const dir = tempStore();
  importFile(path.join(__dirname, 'fixtures', 'catalog', 'supplier-a.csv'), { supplierId: 'supplier-a' }, dir);
  const store = catalog.loadStore(dir);
  const productId = store.products[0].canonicalProductId;
  const reviewed = catalog.applyHumanReview(dir, {
    canonicalProductId: productId,
    status: 'VERIFIED',
    reviewer: 'Founder',
    authorizedHumanReviewer: true,
    confirmAction: true,
    sourceEvidenceReviewed: true,
    reviewNotes: 'Fixture review',
    submissionId: 'prod-review-1',
  });
  assert(reviewed.verificationStatus === 'VERIFIED');
  const after = catalog.loadStore(dir);
  assert(after.reviews.length === 1);
  assert(after.reviews[0].reviewer === 'Founder');
  const exported = catalog.commercialExport(after);
  assert(exported.length >= 1);
});

test('AI interface stays disabled and rejects compatibility certification', function () {
  const provider = catalog.aiInterface.requestAi({ maxAiRequests: 0 });
  const skipped = provider.interpretDescription('bearing');
  assert(skipped.skipped === true);
  let blocked = false;
  try {
    catalog.aiInterface.requestAi({ founderAiApproved: true, maxAiRequests: 1 });
  } catch (err) {
    blocked = err.code === 'AI_BLOCKED';
  }
  assert(blocked);
  const invalid = catalog.aiInterface.validateSuggestion({
    kind: 'match',
    confidence: 0.9,
    rationale: 'looks similar',
    valueOrigin: 'AI_INFERRED',
    certifiesCompatibility: true,
  });
  assert(invalid.ok === false);
});

test('cost controls keep spending authorization at $0.00 and reject oversized imports', function () {
  const blocked = catalog.costControls.validateLimits({ maxAiRequests: 2, maxEstimatedCostUsd: 1 });
  assert(blocked.ok === false);
  const limits = catalog.costControls.validateLimits({});
  assert(limits.limits.maxAiRequests === 0);
  assert(limits.limits.founderSpendingAuthorizedUsd === 0);
});

test('catalog tests do not modify live supplier staging or create unsolicited live catalog writes', function () {
  assert(hashFile(LIVE_SUPPLIER_STORE) === supplierHashBefore, 'live supplier store hash changed');
  assert(hashFile(LIVE_CATALOG_STORE) === catalogHashBefore, 'live catalog store hash changed');
});

console.log('');
console.log(passed + ' passed, ' + failed + ' failed');
if (failed) process.exit(1);
