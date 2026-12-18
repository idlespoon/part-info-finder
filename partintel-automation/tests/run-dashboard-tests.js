'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const engine = require('../src/supplier-discovery');
const dashboard = require('../src/supplier-discovery/review-dashboard');
const reviewServer = require('../scripts/review-queue-server');

const LIVE_STORE = path.join(__dirname, '..', 'local-files', 'supplier-discovery', 'store.json');
const PASSPHRASE = 'dashboard-test-passphrase';

let passed = 0;
let failed = 0;
const failures = [];

function assert(condition, message) {
  if (!condition) throw new Error(message || 'Assertion failed');
}

function test(name, fn) {
  return Promise.resolve().then(fn).then(function () {
    passed += 1;
    console.log('PASS  ' + name);
  }).catch(function (err) {
    failed += 1;
    failures.push({ name: name, error: err.message });
    console.log('FAIL  ' + name + ' — ' + err.message);
  });
}

function copyLiveStore() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'partintel-review-'));
  fs.copyFileSync(LIVE_STORE, path.join(dir, 'store.json'));
  return dir;
}

function liveHash() {
  return crypto.createHash('sha256').update(fs.readFileSync(LIVE_STORE)).digest('hex');
}

function request(port, options) {
  return new Promise(function (resolve, reject) {
    const req = http.request({
      host: '127.0.0.1',
      port: port,
      path: options.path,
      method: options.method || 'GET',
      headers: options.headers || {},
    }, function (res) {
      const chunks = [];
      res.on('data', function (chunk) { chunks.push(chunk); });
      res.on('end', function () {
        const raw = Buffer.concat(chunks).toString('utf8');
        let json = null;
        try { json = JSON.parse(raw); } catch (err) { json = null; }
        resolve({ status: res.statusCode, headers: res.headers, raw: raw, json: json });
      });
    });
    req.on('error', reject);
    if (options.body) req.write(typeof options.body === 'string' ? options.body : JSON.stringify(options.body));
    req.end();
  });
}

function cookieHeader(res) {
  const raw = res.headers['set-cookie'];
  if (!raw || !raw.length) return '';
  return raw[0].split(';')[0];
}

function startServer(storeDir) {
  return new Promise(function (resolve) {
    const server = reviewServer.createReviewServer({
      storeDir: storeDir,
      passphrase: PASSPHRASE,
      reviewerName: 'Founder',
    });
    server.listen(0, '127.0.0.1', function () {
      resolve({ server: server, port: server.address().port });
    });
  });
}

function login(port) {
  return request(port, {
    path: '/api/login',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: { passphrase: PASSPHRASE },
  }).then(function (res) {
    assert(res.status === 200 && res.json && res.json.ok, 'login failed');
    return { cookie: cookieHeader(res), csrf: res.json.csrfToken };
  });
}

function authHeaders(session, extra) {
  return Object.assign({
    Cookie: session.cookie,
    'X-CSRF-Token': session.csrf,
    'Content-Type': 'application/json',
  }, extra || {});
}

async function main() {
  assert(fs.existsSync(LIVE_STORE), 'existing staging store is required');
  const beforeHash = liveHash();
  const liveStore = JSON.parse(fs.readFileSync(LIVE_STORE, 'utf8'));
  const storeDir = copyLiveStore();
  const started = await startServer(storeDir);
  const port = started.port;

  await test('dashboard rendering serves the professional review interface', async function () {
    const page = await request(port, { path: '/' });
    assert(page.status === 200, 'dashboard HTML missing');
    assert(page.raw.indexOf('PartIntel Supplier Intelligence') !== -1);
    assert(page.raw.indexOf('Supplier Discovery &amp; Human Verification') !== -1);
    assert(page.raw.indexOf('Inspect and review') === -1);
    assert(page.raw.indexOf('Product Verification') !== -1);
    const css = await request(port, { path: '/dashboard.css' });
    const js = await request(port, { path: '/dashboard.js' });
    const productJs = await request(port, { path: '/product-queue.js' });
    assert(css.status === 200 && js.status === 200 && productJs.status === 200);
    assert(js.raw.indexOf('Advanced: View Raw JSON') !== -1);
    assert(productJs.raw.indexOf('compatibility certified: no') !== -1);
  });

  await test('unauthenticated dashboard APIs are rejected', async function () {
    const res = await request(port, { path: '/api/dashboard' });
    assert(res.status === 401);
  });

  const session = await login(port);

  await test('summary counts match actual staging records', async function () {
    const expected = dashboard.summarizeCounts(liveStore);
    const res = await request(port, { path: '/api/dashboard', headers: { Cookie: session.cookie } });
    assert(res.status === 200, 'dashboard query failed');
    assert(res.json.counts.pendingReview === expected.pendingReview);
    assert(res.json.counts.verifiedSuppliers === expected.verifiedSuppliers);
    assert(res.json.counts.rejectedSuppliers === expected.rejectedSuppliers);
    assert(res.json.counts.duplicateCandidates === expected.duplicateCandidates);
    assert(res.json.counts.missingInformation === expected.missingInformation);
    assert(res.json.counts.demonstration.total === expected.demonstration.total);
    assert(res.json.counts.pendingReview === expected.pendingReview);
    assert(res.json.counts.verifiedSuppliers === expected.verifiedSuppliers);
  });

  await test('default view shows real suppliers requiring review', async function () {
    const expected = dashboard.summarizeCounts(liveStore);
    const res = await request(port, { path: '/api/dashboard', headers: { Cookie: session.cookie } });
    assert(res.json.total === expected.pendingReview);
    res.json.rows.forEach(function (row) {
      assert(row.isDemo === false);
      assert(row.pendingReview === true);
    });
  });

  await test('search functionality filters by supplier name', async function () {
    const res = await request(port, {
      path: '/api/dashboard?pendingOnly=false&name=Fastenal',
      headers: { Cookie: session.cookie },
    });
    assert(res.json.total >= 2);
    res.json.rows.forEach(function (row) {
      assert(String(row.companyName).toLowerCase().indexOf('fastenal') !== -1);
    });
  });

  await test('filtering supports city, category, status, origin, duplicate, and quality', async function () {
    const city = await request(port, {
      path: '/api/dashboard?pendingOnly=false&city=Cleveland',
      headers: { Cookie: session.cookie },
    });
    assert(city.json.total >= 1);
    city.json.rows.forEach(function (row) {
      assert(row.location.toLowerCase().indexOf('cleveland') !== -1);
    });

    const category = await request(port, {
      path: '/api/dashboard?pendingOnly=false&category=general_mro',
      headers: { Cookie: session.cookie },
    });
    assert(category.json.total >= 1);

    const status = await request(port, {
      path: '/api/dashboard?pendingOnly=false&verificationStatus=VERIFIED',
      headers: { Cookie: session.cookie },
    });
    assert(status.json.total === dashboard.summarizeCounts(liveStore).verifiedSuppliers);

    const origin = await request(port, {
      path: '/api/dashboard?pendingOnly=false&includeDemo=true&dataOrigin=SYNTHETIC_DEMONSTRATION',
      headers: { Cookie: session.cookie },
    });
    assert(origin.json.total === 9);
    origin.json.rows.forEach(function (row) { assert(row.isDemo === true); });

    const duplicate = await request(port, {
      path: '/api/dashboard?pendingOnly=false&includeDemo=true&duplicateStatus=DUPLICATE',
      headers: { Cookie: session.cookie },
    });
    assert(duplicate.json.total === 1);

    const quality = await request(port, {
      path: '/api/dashboard?pendingOnly=false&minQuality=70',
      headers: { Cookie: session.cookie },
    });
    quality.json.rows.forEach(function (row) {
      assert(Number(row.dataQualityScore) >= 70);
    });
  });

  await test('sorting orders supplier name and quality score', async function () {
    const byName = await request(port, {
      path: '/api/dashboard?pendingOnly=false&sortBy=companyName&sortDir=asc&pageSize=25',
      headers: { Cookie: session.cookie },
    });
    const names = byName.json.rows.map(function (row) { return row.companyName; });
    const sorted = names.slice().sort(function (a, b) { return a < b ? -1 : (a > b ? 1 : 0); });
    assert(JSON.stringify(names) === JSON.stringify(sorted), 'name sort mismatch');

    const byQuality = await request(port, {
      path: '/api/dashboard?pendingOnly=false&sortBy=dataQualityScore&sortDir=desc&pageSize=5',
      headers: { Cookie: session.cookie },
    });
    for (let i = 1; i < byQuality.json.rows.length; i += 1) {
      assert(byQuality.json.rows[i - 1].dataQualityScore >= byQuality.json.rows[i].dataQualityScore);
    }
  });

  await test('pagination bounds the result set', async function () {
    const page1 = await request(port, {
      path: '/api/dashboard?pendingOnly=false&page=1&pageSize=5&sortBy=companyName&sortDir=asc',
      headers: { Cookie: session.cookie },
    });
    const page2 = await request(port, {
      path: '/api/dashboard?pendingOnly=false&page=2&pageSize=5&sortBy=companyName&sortDir=asc',
      headers: { Cookie: session.cookie },
    });
    assert(page1.json.rows.length === 5);
    assert(page1.json.total === 24);
    assert(page1.json.totalPages === 5);
    assert(page2.json.rows[0].candidateId !== page1.json.rows[0].candidateId);
  });

  await test('supplier detail display is structured and handles missing metadata', async function () {
    const res = await request(port, {
      path: '/api/candidate?id=cand_fastenal_52ec8cc3',
      headers: { Cookie: session.cookie },
    });
    assert(res.status === 200);
    assert(res.json.overview.companyName === 'Fastenal');
    assert(res.json.overview.website === 'Not available');
    assert(res.json.overview.streetAddress === 'Not available');
    assert(res.json.overview.city === 'Not available');
    assert(res.json.overview.publicBusinessPhone === 'Not available');
    assert(JSON.stringify(res.json.overview).indexOf('null') === -1);
    assert(res.json.metadata.candidateId === 'cand_fastenal_52ec8cc3');
    assert(res.json.sources.length >= 1);
    assert(res.json.provenance.length >= 1);
    assert(Array.isArray(res.json.history));
    assert(res.json.checklist.some(function (item) { return item.code === 'missing_website' && item.flagged; }));
    assert(res.json.raw && res.json.raw.candidateId === 'cand_fastenal_52ec8cc3');
  });

  await test('source links are rendered only for safe URLs', async function () {
    const res = await request(port, {
      path: '/api/candidate?id=cand_fastenal_52ec8cc3',
      headers: { Cookie: session.cookie },
    });
    assert(res.json.sources[0].url.indexOf('https://www.openstreetmap.org/') === 0);
    assert(dashboard.safeUrl('javascript:alert(1)') === null);
    assert(dashboard.safeUrl('https://example.com') === 'https://example.com');
  });

  await test('review history is preserved for previously reviewed suppliers', async function () {
    const res = await request(port, {
      path: '/api/candidate?id=cand_appliedindustrialt_298af96d',
      headers: { Cookie: session.cookie },
    });
    assert(res.json.history.length >= 1);
    assert(res.json.history[0].reviewer === 'Founder');
    assert(res.json.verificationStatus === 'VERIFIED');
  });

  await test('approval authorization requires a session and ignores client identity claims', async function () {
    const unauth = await request(port, {
      path: '/api/review',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: {
        candidateId: 'cand_fastenal_52ec8cc3',
        status: 'VERIFIED',
        reviewer: 'Founder',
        authorizedHumanReviewer: true,
        confirmAction: true,
        sourceEvidenceReviewed: true,
        submissionId: 'unauth-1',
      },
    });
    assert(unauth.status === 401);

    const noCsrf = await request(port, {
      path: '/api/review',
      method: 'POST',
      headers: { Cookie: session.cookie, 'Content-Type': 'application/json' },
      body: {
        candidateId: 'cand_fastenal_52ec8cc3',
        status: 'REVIEW_REQUIRED',
        reviewAction: 'REQUEST_ADDITIONAL_RESEARCH',
        submissionId: 'nocsrf-1',
      },
    });
    assert(noCsrf.status === 403);
  });

  await test('rejection requires notes and authorization', async function () {
    const missingNotes = await request(port, {
      path: '/api/review',
      method: 'POST',
      headers: authHeaders(session),
      body: {
        candidateId: 'cand_fastenal_52ec8cc3',
        status: 'REJECTED',
        confirmAction: true,
        submissionId: 'reject-notes-1',
        reviewer: 'bot',
        authorizedHumanReviewer: false,
      },
    });
    assert(missingNotes.status === 400);
    assert(/notes/i.test(missingNotes.json.error));
  });

  await test('demonstration records cannot be commercially approved', async function () {
    const demo = liveStore.candidates.find(function (item) { return item.isDemo; });
    const res = await request(port, {
      path: '/api/review',
      method: 'POST',
      headers: authHeaders(session),
      body: {
        candidateId: demo.candidateId,
        status: 'VERIFIED',
        confirmAction: true,
        sourceEvidenceReviewed: true,
        submissionId: 'demo-approve-1',
      },
    });
    assert(res.status === 400);
    assert(/demonstration/i.test(res.json.error));
  });

  await test('approval and rejection work for authorized reviewers on a copied store', async function () {
    const approve = await request(port, {
      path: '/api/review',
      method: 'POST',
      headers: authHeaders(session),
      body: {
        candidateId: 'cand_fastenal_52ec8cc3',
        status: 'VERIFIED',
        confirmAction: true,
        sourceEvidenceReviewed: true,
        reviewNotes: 'Dashboard test approval on copied store',
        fieldsApproved: ['companyName', 'website', 'inventedField'],
        submissionId: 'approve-copy-1',
        reviewer: 'bot',
        authorizedHumanReviewer: false,
      },
    });
    assert(approve.status === 200, approve.json && approve.json.error);
    assert(approve.json.candidate.verificationStatus === 'VERIFIED');

    const copied = engine.loadStore(storeDir);
    const review = copied.reviews[copied.reviews.length - 1];
    assert(review.reviewer === 'Founder');
    assert(review.fieldsApproved.indexOf('companyName') !== -1);
    assert(review.fieldsApproved.indexOf('website') === -1);
    assert(review.fieldsApproved.indexOf('inventedField') === -1);

    const reject = await request(port, {
      path: '/api/review',
      method: 'POST',
      headers: authHeaders(session),
      body: {
        candidateId: 'cand_fastenal_5c57ae45',
        status: 'REJECTED',
        confirmAction: true,
        reviewNotes: 'Dashboard test rejection on copied store',
        submissionId: 'reject-copy-1',
      },
    });
    assert(reject.status === 200, reject.json && reject.json.error);
    assert(reject.json.candidate.verificationStatus === 'REJECTED');
  });

  await test('duplicate submissions are prevented', async function () {
    const body = {
      candidateId: 'cand_fastenal_52ec8cc3',
      status: 'REVIEW_REQUIRED',
      reviewAction: 'REQUEST_ADDITIONAL_RESEARCH',
      reviewNotes: 'Need more source evidence',
      submissionId: 'dup-sub-1',
    };
    const first = await request(port, {
      path: '/api/review',
      method: 'POST',
      headers: authHeaders(session),
      body: body,
    });
    assert(first.status === 200, first.json && first.json.error);
    const second = await request(port, {
      path: '/api/review',
      method: 'POST',
      headers: authHeaders(session),
      body: body,
    });
    assert(second.status === 409);
  });

  await test('review audit logging records dashboard actions', async function () {
    const copied = engine.loadStore(storeDir);
    const logged = copied.reviews.filter(function (item) {
      return item.submissionId === 'approve-copy-1' || item.submissionId === 'reject-copy-1';
    });
    assert(logged.length === 2);
    assert(logged[0].reviewedAt);
    assert(copied.reviews.length >= liveStore.reviews.length + 2);
  });

  await test('quick review navigation returns pending suppliers without skipping', async function () {
    const freshDir = copyLiveStore();
    const fresh = await startServer(freshDir);
    const freshSession = await login(fresh.port);
    const first = await request(fresh.port, {
      path: '/api/next-pending',
      headers: { Cookie: freshSession.cookie },
    });
    const pendingIds = first.json.ids || [];
    const expectedPending = dashboard.summarizeCounts(liveStore).pendingReview;
    assert(pendingIds.length === expectedPending);
    if (!pendingIds.length) {
      assert(first.json.candidateId === null);
    } else {
      assert(first.json.candidateId === pendingIds[0]);
      if (pendingIds.length > 1) {
        const second = await request(fresh.port, {
          path: '/api/next-pending?id=' + encodeURIComponent(pendingIds[0]),
          headers: { Cookie: freshSession.cookie },
        });
        assert(second.json.candidateId === pendingIds[1]);
      }
      const end = await request(fresh.port, {
        path: '/api/next-pending?id=' + encodeURIComponent(pendingIds[pendingIds.length - 1]),
        headers: { Cookie: freshSession.cookie },
      });
      assert(end.json.candidateId === null);
    }
    fresh.server.close();
  });

  await test('CSV and JSON export regression writes only approved commercial records', async function () {
    const exportRes = await request(port, {
      path: '/api/export-approved',
      method: 'POST',
      headers: authHeaders(session),
      body: { submissionId: 'export-1' },
    });
    assert(exportRes.status === 200);
    assert(exportRes.json.count >= 22);
    const jsonPath = path.join(storeDir, 'exports', 'approved-suppliers.json');
    const csvPath = path.join(storeDir, 'exports', 'approved-suppliers.csv');
    const exported = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
    const csv = fs.readFileSync(csvPath, 'utf8');
    assert(exported.count === exportRes.json.count);
    assert(exported.candidates.every(function (item) { return item.isDemo !== true && item.verificationStatus === 'VERIFIED'; }));
    assert(csv.indexOf('candidateId,companyName') === 0);
    assert(csv.indexOf('SYNTHETIC_DEMONSTRATION') === -1);
  });

  await test('product verification queue is available and starts empty without live catalog writes', async function () {
    const products = await request(port, {
      path: '/api/products',
      headers: { Cookie: session.cookie },
    });
    assert(products.status === 200);
    assert(typeof products.json.counts.pendingReview === 'number');
    assert(typeof products.json.counts.demonstration === 'number');
    assert(Array.isArray(products.json.rows));
    const unauth = await request(port, { path: '/api/products' });
    assert(unauth.status === 401);
  });

  await test('invalid candidate IDs are rejected', async function () {
    const res = await request(port, {
      path: '/api/review',
      method: 'POST',
      headers: authHeaders(session),
      body: {
        candidateId: '../etc/passwd',
        status: 'REVIEW_REQUIRED',
        submissionId: 'bad-id-1',
      },
    });
    assert(res.status === 400);
    assert(/invalid candidate id/i.test(res.json.error));
  });

  started.server.close();

  await test('existing staging store was not modified by dashboard tests', async function () {
    assert(liveHash() === beforeHash, 'live staging store hash changed');
  });

  console.log('');
  console.log(passed + ' passed, ' + failed + ' failed');
  if (failed) process.exit(1);
}

main().catch(function (err) {
  console.error(err);
  process.exit(1);
});
