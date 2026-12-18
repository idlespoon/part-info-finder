'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const engine = require('../src/supplier-discovery');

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
  return fs.mkdtempSync(path.join(os.tmpdir(), 'partintel-sd-'));
}

function run(input, persist) {
  const storeDir = persist ? tempStore() : undefined;
  return engine.runSupplierDiscovery(Object.assign({
    searchLocation: 'Cleveland, Ohio',
    searchRadiusMiles: 50,
    supplierCategory: 'all',
    maxCandidates: 20,
    researchDepth: 'Standard',
    researchMode: 'demonstration',
  }, input || {}), { persist: Boolean(persist), storeDir: storeDir });
}

test('input validation rejects invalid radius', function () {
  const result = engine.validateInput({ searchRadiusMiles: 0 });
  assert(result.ok === false, 'expected validation failure');
});

test('input validation applies defaults', function () {
  const result = engine.validateInput({});
  assert(result.ok === true, result.errors.join('; '));
  assert(result.value.searchLocation === 'Cleveland, Ohio');
  assert(result.value.searchRadiusMiles === 50);
  assert(result.value.maxCandidates === 20);
  assert(result.value.researchDepth === 'Standard');
});

test('paid AI is rejected', function () {
  const result = engine.validateInput({ allowPaidAi: true });
  assert(result.ok === false);
});

test('supplier normalization strips legal suffixes and extracts domain', function () {
  assert(engine.normalizeCompanyName('DEMO Lakeshore Bearing House LLC') === 'demo lakeshore bearing house');
  assert(engine.extractDomain('https://www.demo-lakeshore-bearing.example/about') === 'demo-lakeshore-bearing.example');
  const originalUrl = global.URL;
  global.URL = undefined;
  try {
    assert(engine.extractDomain('https://www.demo-lakeshore-bearing.example/about') === 'demo-lakeshore-bearing.example');
  } finally {
    global.URL = originalUrl;
  }
});

test('duplicate detection flags same Cleveland company', function () {
  const result = run();
  assert(result.ok, (result.errors || []).join('; '));
  const dup = result.candidates.find(function (item) {
    return item.companyName === 'DEMO Lakeshore Bearing House LLC';
  });
  assert(dup, 'duplicate fixture missing');
  assert(dup.duplicateStatus === 'DUPLICATE', 'expected DUPLICATE, got ' + dup.duplicateStatus);
});

test('separate supplier branches are not treated as duplicates', function () {
  const result = run();
  const branch = result.candidates.find(function (item) {
    return item.companyName.indexOf('Akron Branch') !== -1;
  });
  assert(branch, 'branch fixture missing');
  assert(branch.duplicateStatus === 'BRANCH', 'expected BRANCH, got ' + branch.duplicateStatus);
  assert(branch.duplicateOf === null);
});

test('missing information remains null', function () {
  const result = run();
  const incomplete = result.candidates.find(function (item) {
    return item.companyName === 'DEMO Erie Pneumatic Depot';
  });
  assert(incomplete, 'missing-info fixture not retained');
  assert(incomplete.streetAddress === null);
  assert(incomplete.publicBusinessPhone === null);
  assert(incomplete.publicBusinessEmail === null);
  assert(incomplete.catalogUrl === null);
  assert(incomplete.rfqAvailable === null);
});

test('source attribution is present for factual claims', function () {
  const result = run();
  result.candidates.forEach(function (candidate) {
    const check = engine.validateSourceReferences(candidate);
    assert(check.ok, candidate.companyName + ': ' + check.issues.join('; '));
    assert(candidate.sourceReferences[0].sourceType === 'SYNTHETIC_FIXTURE');
    assert(candidate.isDemo === true);
    assert(candidate.dataOrigin === 'SYNTHETIC_DEMONSTRATION');
  });
});

test('priority scoring is deterministic and documented', function () {
  const first = run();
  const second = run();
  assert(first.candidates[0].researchPriorityScore === second.candidates[0].researchPriorityScore);
  first.candidates.forEach(function (candidate) {
    assert(typeof candidate.researchPriorityScore === 'number');
    assert(candidate.scoreBreakdown.note.indexOf('not a supplier quality') !== -1);
    const sum = candidate.scoreBreakdown.productCategoryRelevance +
      candidate.scoreBreakdown.geographicRelevance +
      candidate.scoreBreakdown.catalogAvailability +
      candidate.scoreBreakdown.rfqCapability +
      candidate.scoreBreakdown.contactInformation +
      candidate.scoreBreakdown.marketplaceSuitability;
    assert(sum === candidate.researchPriorityScore, 'score breakdown mismatch');
  });
});

test('out-of-radius fixtures are excluded', function () {
  const result = run();
  const columbus = result.candidates.find(function (item) {
    return item.companyName === 'DEMO Scioto Bearing Outlet';
  });
  assert(!columbus, 'Columbus fixture should be outside 50 miles');
  assert(result.summary.counts.outOfRadius >= 1);
});

test('category filter retains matching suppliers', function () {
  const result = run({ supplierCategory: 'hydraulics' });
  assert(result.ok);
  assert(result.candidates.length >= 1);
  result.candidates.forEach(function (candidate) {
    assert(candidate.productCategories.indexOf('hydraulics') !== -1);
  });
});

test('storage persistence writes local records', function () {
  const storeDir = tempStore();
  const result = engine.runSupplierDiscovery({ researchMode: 'demonstration' }, { persist: true, storeDir: storeDir });
  assert(result.ok);
  const store = engine.loadStore(storeDir);
  assert(store.candidates.length === result.candidates.length, 'stored ' + store.candidates.length + ' vs retained ' + result.candidates.length);
  assert(store.runs.length === 1);
  assert(fs.existsSync(path.join(storeDir, 'store.json')));
});

test('JSON export writes structured report', function () {
  const storeDir = tempStore();
  const result = engine.runSupplierDiscovery({ researchMode: 'demonstration' }, { persist: true, storeDir: storeDir });
  const exported = JSON.parse(fs.readFileSync(result.storage.jsonPath, 'utf8'));
  assert(exported.summary.executionId === result.executionId);
  assert(Array.isArray(exported.candidates));
  assert(exported.candidates[0].sourceReferences.length > 0);
});

test('CSV export includes headers and demo rows', function () {
  const storeDir = tempStore();
  const result = engine.runSupplierDiscovery({ researchMode: 'demonstration' }, { persist: true, storeDir: storeDir });
  const csv = fs.readFileSync(result.storage.csvPath, 'utf8');
  assert(csv.indexOf('candidateId,companyName') === 0);
  assert(csv.indexOf('DEMO Lakeshore Bearing House') !== -1);
  assert(csv.indexOf('SYNTHETIC_DEMONSTRATION') !== -1);
});

test('automated workflow cannot assign VERIFIED', function () {
  const result = run();
  result.candidates.forEach(function (candidate) {
    assert(candidate.verificationStatus !== 'VERIFIED');
    assert(['UNVERIFIED', 'REVIEW_REQUIRED'].indexOf(candidate.verificationStatus) !== -1);
  });
});

test('human approval restrictions are enforced', function () {
  const storeDir = tempStore();
  const result = engine.runSupplierDiscovery({ researchMode: 'demonstration' }, { persist: true, storeDir: storeDir });
  const id = result.candidates[0].candidateId;
  let threw = false;
  try {
    engine.applyHumanReview(storeDir, { candidateId: id, status: 'VERIFIED', reviewer: 'bot', authorizedHumanReviewer: false });
  } catch (err) {
    threw = /authorized human reviewer/i.test(err.message);
  }
  assert(threw, 'unauthorized VERIFIED should fail');

  threw = false;
  try {
    engine.applyHumanReview(storeDir, { candidateId: id, status: 'VERIFIED', reviewer: 'Founder', authorizedHumanReviewer: true });
  } catch (err) {
    threw = /demonstration/i.test(err.message);
  }
  assert(threw, 'demo records cannot be commercially verified');
});

test('error handling returns structured validation failure', function () {
  const result = engine.runSupplierDiscovery({ supplierCategory: 'not-a-category' });
  assert(result.ok === false);
  assert(result.errorType === 'INPUT_VALIDATION');
  assert(result.candidates.length === 0);
});

test('cost-limit enforcement caps candidates by depth', function () {
  const result = run({ researchDepth: 'Quick', maxCandidates: 20 });
  assert(result.ok);
  assert(result.candidates.length <= 8);
  assert(result.summary.limits.maxAiRequests === 0);
  assert(result.summary.usage.estimatedCostUsd === 0);
  assert(result.summary.usage.aiRequestsUsed === 0);
});

test('hard candidate limit is validated', function () {
  const result = engine.validateInput({ maxCandidates: 51 });
  assert(result.ok === false);
});

test('demonstration mode performs no external communications', function () {
  const result = run();
  assert(result.summary.externalCommunications === false);
  assert(result.summary.productionDatabaseWrites === false);
  assert(result.summary.paidAiApis === false);
  assert(result.summary.demonstrationMode === true);
});

const fixtures = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'live-provider-response.json'), 'utf8'));

test('provider response validation accepts labeled fixtures', function () {
  const google = engine.createProvider('google_places');
  const places = google.normalizeProviderResponse(fixtures.googlePlacesValid);
  assert(places[0].companyName === 'TEST FIXTURE Places Response Co');
  const osm = engine.createProvider('osm_overpass');
  const nodes = osm.normalizeProviderResponse(fixtures.osmValid);
  assert(nodes[0].companyName === 'TEST FIXTURE OSM Node');
  const census = engine.createProvider('census_geocoder');
  const geoResult = census.normalizeProviderResponse(fixtures.censusValid);
  assert(geoResult.latitude === 41.4975);
});

test('missing API credentials block paid provider', function () {
  const google = engine.createProvider('google_places', { liveRequestsEnabled: true });
  let code = null;
  try { google.searchSuppliers({ supplierCategory: 'all' }); } catch (err) { code = err.code; }
  assert(code === 'MISSING_CREDENTIALS' || code === 'PAID_CALL_PREVENTION' || code === 'LIVE_REQUESTS_DISABLED');
});

test('invalid source responses are rejected', function () {
  const osm = engine.createProvider('osm_overpass');
  let threw = false;
  try { osm.normalizeProviderResponse({ nope: true }); } catch (err) { threw = err.code === 'INVALID_SOURCE_RESPONSE'; }
  assert(threw);
});

test('rate-limit handling is surfaced', function () {
  const google = engine.createProvider('google_places');
  let code = null;
  try { google.normalizeProviderResponse(fixtures.googlePlacesRateLimit); } catch (err) { code = err.code; }
  assert(code === 'RATE_LIMIT');
});

test('provider request limits remain in force', function () {
  const result = run({ researchDepth: 'Quick', maxCandidates: 20 });
  assert(result.summary.limits.maxResearchRequests <= 12);
});

test('licensing restrictions block Google Places persistence', function () {
  let code = null;
  try {
    engine.runSupplierDiscovery({ researchMode: 'authorized', providerId: 'google_places' });
  } catch (err) {
    code = err.code;
  }
  const blocked = engine.runSupplierDiscovery({ researchMode: 'authorized', providerId: 'google_places' });
  assert(blocked.ok === false);
  assert(['LIVE_REQUESTS_DISABLED', 'LICENSING_RESTRICTION', 'PAID_CALL_PREVENTION'].indexOf(blocked.errorType) !== -1);
});

test('source attribution includes field-level provenance', function () {
  const result = run();
  result.candidates.forEach(function (candidate) {
    assert(Array.isArray(candidate.fieldProvenance) && candidate.fieldProvenance.length > 0);
    const nameField = candidate.fieldProvenance.find(function (item) { return item.fieldName === 'companyName'; });
    assert(nameField && nameField.verificationStatus === 'SOURCE_REPORTED');
  });
});

test('conflicting field values are detected', function () {
  const conflicts = engine.detectFieldConflicts(
    [{ fieldName: 'publicBusinessPhone', fieldValue: '216-555-0191', sourceIdentifier: 'a' }],
    [{ fieldName: 'publicBusinessPhone', fieldValue: '216-555-0199', sourceIdentifier: 'b' }]
  );
  assert(conflicts.length === 1);
  assert(conflicts[0].verificationStatus === 'CONFLICTING');
});

test('duplicate records across providers are identified without silent merge', function () {
  const result = engine.runSupplierDiscovery({
    researchMode: 'authorized',
    providerId: 'test_fixture',
    maxCandidates: 20,
  });
  assert(result.ok, (result.errors || []).join('; '));
  const dup = result.candidates.find(function (item) {
    return item.companyName === 'TEST FIXTURE North Coast Industrial Supply Inc';
  });
  assert(dup && dup.duplicateStatus === 'DUPLICATE');
  const cross = result.candidates.find(function (item) { return item.publicBusinessPhone === '216-555-0199'; });
  assert(cross, 'cross-provider fixture missing');
  assert(cross.sourceReferences.length >= 1);
  assert((cross.fieldConflicts || []).some(function (item) { return item.fieldName === 'publicBusinessPhone'; }));
});

test('authorized live provider contract is implemented by adapters', function () {
  ['demonstration', 'test_fixture', 'google_places', 'osm_overpass', 'osm_extract', 'census_geocoder'].forEach(function (id) {
    const provider = engine.createProvider(id);
    ['searchSuppliers', 'getSupplierDetails', 'normalizeProviderResponse', 'getSourceMetadata', 'getUsageMetrics'].forEach(function (method) {
      assert(typeof provider[method] === 'function', id + ' missing ' + method);
    });
    const metadata = provider.getSourceMetadata();
    assert(metadata.providerName);
    assert(Object.prototype.hasOwnProperty.call(metadata, 'dataUseRestrictions'));
    assert(Object.prototype.hasOwnProperty.call(metadata, 'attributionRequirements'));
  });
});

test('bounded retries do not repeat paid or licensing failures', function () {
  let calls = 0;
  const outcome = engine.boundedRetry(function () {
    calls += 1;
    const error = new Error('paid');
    error.code = 'PAID_CALL_PREVENTION';
    throw error;
  }, { maxAttempts: 3 });
  assert(outcome.ok === false);
  assert(calls === 1);
});

test('existing demonstration candidate IDs are preserved on re-run', function () {
  const storeDir = tempStore();
  const first = engine.runSupplierDiscovery({ researchMode: 'demonstration' }, { persist: true, storeDir: storeDir });
  const originalIds = first.candidates.map(function (item) { return item.candidateId; }).sort();
  const store = engine.loadStore(storeDir);
  store.candidates.forEach(function (candidate) {
    candidate.websiteDomain = null;
    candidate.candidateId = candidate.candidateId.replace(/_[0-9a-f]+$/, '_legacy');
  });
  require('fs').writeFileSync(require('path').join(storeDir, 'store.json'), JSON.stringify(store, null, 2));
  const second = engine.runSupplierDiscovery({ researchMode: 'demonstration' }, { persist: true, storeDir: storeDir });
  assert(second.ok);
  const reloaded = engine.loadStore(storeDir);
  assert(reloaded.candidates.length === first.candidates.length, 'legacy records were duplicated');
  reloaded.candidates.forEach(function (candidate) {
    assert(/_legacy$/.test(candidate.candidateId), 'legacy candidateId was not preserved');
  });
  assert(originalIds.length === first.candidates.length);
});

test('separate supplier branches remain distinct in fixture mode', function () {
  const result = engine.runSupplierDiscovery({ researchMode: 'authorized', providerId: 'test_fixture' });
  const branch = result.candidates.find(function (item) {
    return item.companyName.indexOf('Akron') !== -1;
  });
  assert(branch && branch.duplicateStatus === 'BRANCH');
});

test('geographic distance calculations use validated coordinates', function () {
  const miles = engine.haversineMiles({ lat: 41.4993, lon: -81.6944 }, { lat: 41.0814, lon: -81.519 });
  assert(miles > 30 && miles < 45, 'Akron distance unexpected: ' + miles);
  const result = engine.runSupplierDiscovery({ researchMode: 'authorized', providerId: 'test_fixture' });
  const cleveland = result.candidates.find(function (item) {
    return item.companyName === 'TEST FIXTURE North Coast Industrial Supply';
  });
  assert(cleveland.geographicValidationStatus === 'VALIDATED');
  assert(cleveland.distanceType === 'STRAIGHT_LINE');
  assert(cleveland.drivingDistanceMiles === null);
});

test('missing coordinates do not invent distances', function () {
  const result = engine.runSupplierDiscovery({ researchMode: 'authorized', providerId: 'test_fixture' });
  const missing = result.candidates.find(function (item) {
    return item.companyName === 'TEST FIXTURE Missing Coordinates LLC';
  });
  assert(missing);
  assert(missing.latitude === null);
  assert(missing.longitude === null);
  assert(missing.distanceMiles === null);
  assert(missing.geographicValidationStatus === 'INCOMPLETE');
});

test('data quality scoring is separate from research priority', function () {
  const result = run();
  result.candidates.forEach(function (candidate) {
    assert(typeof candidate.dataQualityScore === 'number');
    assert(candidate.dataQualityBreakdown.note.indexOf('separate from research priority') !== -1);
  });
});

test('human review authorization rejects agent impersonation', function () {
  const storeDir = tempStore();
  const persisted = engine.runSupplierDiscovery({ researchMode: 'authorized', providerId: 'test_fixture' }, { persist: true, storeDir: storeDir });
  assert(persisted.ok, (persisted.errors || []).join('; '));
  const store = engine.loadStore(storeDir);
  assert(store.candidates.length > 0, 'fixture candidates were not stored');
  const id = store.candidates[0].candidateId;
  let threw = false;
  try {
    engine.applyHumanReview(storeDir, {
      candidateId: id,
      status: 'REJECTED',
      reviewer: 'agent',
      authorizedHumanReviewer: true,
    });
  } catch (err) {
    threw = /impersonate/i.test(err.message);
  }
  assert(threw);
});

test('review audit logging records reviewer metadata', function () {
  const storeDir = tempStore();
  const persisted = engine.runSupplierDiscovery({ researchMode: 'authorized', providerId: 'test_fixture' }, { persist: true, storeDir: storeDir });
  assert(persisted.ok, (persisted.errors || []).join('; '));
  const store = engine.loadStore(storeDir);
  const id = store.candidates[0].candidateId;
  engine.applyHumanReview(storeDir, {
    candidateId: id,
    status: 'REVIEW_REQUIRED',
    reviewer: 'Founder',
    authorizedHumanReviewer: true,
    reviewNotes: 'Need catalog confirmation',
    fieldsApproved: ['companyName'],
    sourceEvidenceReviewed: true,
    reviewAction: 'REQUEST_ADDITIONAL_RESEARCH',
  });
  const updated = engine.loadStore(storeDir);
  assert(updated.reviews.length === 1);
  assert(updated.reviews[0].reviewNotes === 'Need catalog confirmation');
  assert(updated.reviews[0].sourceEvidenceReviewed === true);
});

test('export filtering returns only human-verified commercial records', function () {
  const storeDir = tempStore();
  engine.runSupplierDiscovery({ researchMode: 'demonstration' }, { persist: true, storeDir: storeDir });
  const store = engine.loadStore(storeDir);
  const approved = engine.exportApproved(store);
  assert(approved.length === 0);
});

test('paid-call prevention keeps spending authorization at zero', function () {
  const blocked = engine.runSupplierDiscovery({
    researchMode: 'authorized',
    providerId: 'google_places',
    founderSpendingAuthorizedUsd: 0,
  });
  assert(blocked.ok === false);
  const google = engine.createProvider('google_places', {
    liveRequestsEnabled: true,
    apiKey: 'not-a-real-key',
    founderSpendingAuthorizedUsd: 0,
  });
  let code = null;
  try { google.searchSuppliers({}); } catch (err) { code = err.code; }
  assert(code === 'PAID_CALL_PREVENTION');
});

test('demonstration mode regression still labels synthetic records', function () {
  const result = run();
  assert(result.ok);
  assert(result.candidates.every(function (item) { return item.isDemo === true; }));
  assert(result.summary.liveResearchExecuted === false);
});

test('OSM extract classifier excludes automotive retailers and keeps industrial names', function () {
  const osmExtract = require('../src/supplier-discovery/providers/osm-extract');
  assert(osmExtract.classifyIndustrialSupplier({ tags: { name: 'AutoZone', shop: 'car_parts' } }) === null);
  assert(osmExtract.classifyIndustrialSupplier({ tags: { name: 'Ohio Bureau of Motor Vehicles', office: 'government' } }) === null);
  assert(osmExtract.classifyIndustrialSupplier({ tags: { name: 'Bearing Court', highway: 'residential' } }) === null);
  assert(osmExtract.classifyIndustrialSupplier({ tags: { name: 'Menyhart Plumbing and Heating Supply', shop: 'trade' } }) === null);
  assert(osmExtract.classifyIndustrialSupplier({ tags: { name: 'ABC Supply', shop: 'trade' } }) === null);
  const miller = osmExtract.classifyIndustrialSupplier({ tags: { name: 'TEST FIXTURE Miller Bearing Company Inc', highway: 'service' } });
  assert(miller && miller.categories.indexOf('industrial_bearings') !== -1);
  const bearings = osmExtract.classifyIndustrialSupplier({ tags: { name: 'TEST FIXTURE Bearing House', shop: 'trade' } });
  assert(bearings && bearings.categories.indexOf('industrial_bearings') !== -1);
});

test('OSM extract live search stays blocked without founder approval', function () {
  const blocked = engine.runSupplierDiscovery({
    researchMode: 'authorized',
    providerId: 'osm_extract',
    founderLiveResearchApproved: false,
  });
  assert(blocked.ok === false);
  assert(blocked.errorType === 'LIVE_REQUESTS_DISABLED');
});

test('same-name OSM branches keep distinct candidate IDs', function () {
  const catalogPath = path.join(tempStore(), 'osm-branches.json');
  fs.writeFileSync(catalogPath, JSON.stringify({
    providerId: 'osm_extract',
    retrievedAt: '2026-12-18T00:00:00.000Z',
    sourceFile: 'TEST_FIXTURE_NOT_REAL_RESEARCH',
    attribution: 'TEST FIXTURE',
    candidates: [
      {
        providerId: 'osm_extract',
        providerRecordId: 'node/101',
        sourceUrl: 'https://www.openstreetmap.org/node/101',
        companyName: 'TEST FIXTURE OSM Fastenal Branch',
        website: null,
        streetAddress: null,
        city: null,
        state: null,
        postalCode: null,
        country: 'US',
        publicBusinessPhone: null,
        publicBusinessEmail: null,
        latitude: 41.4993,
        longitude: -81.6944,
        coordinateSource: 'SOURCE_REPORTED',
        productCategories: ['general_mro'],
        supplierSpecialization: 'Labeled test fixture, not a real supplier',
      },
      {
        providerId: 'osm_extract',
        providerRecordId: 'node/102',
        sourceUrl: 'https://www.openstreetmap.org/node/102',
        companyName: 'TEST FIXTURE OSM Fastenal Branch',
        website: null,
        streetAddress: null,
        city: null,
        state: null,
        postalCode: null,
        country: 'US',
        publicBusinessPhone: null,
        publicBusinessEmail: null,
        latitude: 41.55,
        longitude: -81.45,
        coordinateSource: 'SOURCE_REPORTED',
        productCategories: ['general_mro'],
        supplierSpecialization: 'Labeled test fixture, not a real supplier',
      },
    ],
  }));
  process.env.PARTINTEL_OSM_CATALOG = catalogPath;
  const result = engine.runSupplierDiscovery({
    researchMode: 'authorized',
    providerId: 'osm_extract',
    founderLiveResearchApproved: true,
    maxCandidates: 20,
  });
  delete process.env.PARTINTEL_OSM_CATALOG;
  assert(result.ok, (result.errors || []).join('; '));
  assert(result.candidates.length === 2);
  assert(result.candidates[0].candidateId !== result.candidates[1].candidateId);
  assert(result.candidates.every(function (item) { return item.verificationStatus !== 'VERIFIED'; }));
});

test('approved OSM extract fixture run keeps records unverified', function () {
  process.env.PARTINTEL_OSM_CATALOG = path.join(__dirname, 'fixtures', 'osm-extract-catalog.json');
  const result = engine.runSupplierDiscovery({
    researchMode: 'authorized',
    providerId: 'osm_extract',
    founderLiveResearchApproved: true,
    maxCandidates: 20,
  });
  delete process.env.PARTINTEL_OSM_CATALOG;
  assert(result.ok, (result.errors || []).join('; '));
  assert(result.candidates.length === 1);
  assert(result.candidates[0].isDemo === false);
  assert(result.candidates[0].verificationStatus !== 'VERIFIED');
  assert(result.candidates[0].partnershipImplied === false);
  assert(result.summary.liveResearchExecuted === true);
});

console.log('');
console.log(passed + ' passed, ' + failed + ' failed');
if (failed) {
  process.exit(1);
}

const dashboardTests = require('child_process').spawnSync(process.execPath, [path.join(__dirname, 'run-dashboard-tests.js')], {
  stdio: 'inherit',
});
if (dashboardTests.status) {
  process.exit(dashboardTests.status);
}

const catalogTests = require('child_process').spawnSync(process.execPath, [path.join(__dirname, 'run-catalog-tests.js')], {
  stdio: 'inherit',
});
if (catalogTests.status) {
  process.exit(catalogTests.status);
}
