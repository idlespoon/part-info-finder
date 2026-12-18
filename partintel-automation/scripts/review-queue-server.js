'use strict';

/**
 * Localhost-only Supplier Review Dashboard 2.0.
 * Bind: http://127.0.0.1:5680
 * Does not publish records or contact suppliers.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const engine = require('../src/supplier-discovery');
const dashboard = require('../src/supplier-discovery/review-dashboard');
const reviewAuth = require('../src/supplier-discovery/review-auth');
const catalog = require('../src/catalog-intelligence');

const DEFAULT_HOST = '127.0.0.1';
const DEFAULT_PORT = Number(process.env.PARTINTEL_REVIEW_PORT || 5680);
const DEFAULT_STORE = process.env.PARTINTEL_STORE_DIR || path.join(__dirname, '..', 'local-files', 'supplier-discovery');
const DEFAULT_CATALOG_STORE = process.env.PARTINTEL_CATALOG_STORE_DIR || path.join(__dirname, '..', 'local-files', 'catalog-intelligence');
const UI_DIR = path.join(__dirname, 'review-ui');
const MAX_BODY_BYTES = 64 * 1024;

const STATIC_FILES = {
  '/': { file: 'index.html', type: 'text/html; charset=utf-8' },
  '/index.html': { file: 'index.html', type: 'text/html; charset=utf-8' },
  '/dashboard.css': { file: 'dashboard.css', type: 'text/css; charset=utf-8' },
  '/dashboard.js': { file: 'dashboard.js', type: 'application/javascript; charset=utf-8' },
  '/product-queue.js': { file: 'product-queue.js', type: 'application/javascript; charset=utf-8' },
};

function securityHeaders(type) {
  return {
    'Content-Type': type || 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  };
}

function send(res, status, body, type, extraHeaders) {
  const payload = typeof body === 'string' ? body : JSON.stringify(body);
  const headers = Object.assign(securityHeaders(type), extraHeaders || {});
  res.writeHead(status, headers);
  res.end(payload);
}

function readBody(req) {
  return new Promise(function (resolve, reject) {
    const chunks = [];
    let size = 0;
    req.on('data', function (chunk) {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('Request body is too large.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', function () {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); } catch (err) { reject(new Error('Invalid JSON body.')); }
    });
    req.on('error', reject);
  });
}

function queryObject(url) {
  const query = {};
  url.searchParams.forEach(function (value, key) { query[key] = value; });
  return query;
}

function writeApprovedExport(storeDir, store) {
  const approved = engine.exportApproved(store);
  const exportDir = path.join(storeDir, 'exports');
  if (!fs.existsSync(exportDir)) fs.mkdirSync(exportDir, { recursive: true });
  fs.writeFileSync(path.join(exportDir, 'approved-suppliers.json'), JSON.stringify({
    exportedAt: new Date().toISOString(),
    count: approved.length,
    notice: 'Only human-verified non-demonstration records are exported. Discovery is not partnership.',
    candidates: approved,
  }, null, 2));
  fs.writeFileSync(path.join(exportDir, 'approved-suppliers.csv'), engine.toCsv(approved));
  return approved;
}

function createReviewServer(options) {
  const opts = options || {};
  const host = opts.host || DEFAULT_HOST;
  const storeDir = opts.storeDir || DEFAULT_STORE;
  const catalogStoreDir = opts.catalogStoreDir || (
    storeDir && path.basename(storeDir) === 'supplier-discovery'
      ? path.join(storeDir, '..', 'catalog-intelligence')
      : path.join(storeDir, 'catalog-intelligence')
  );
  const auth = reviewAuth.createAuth({
    storeDir: storeDir,
    passphrase: opts.passphrase,
    reviewerName: opts.reviewerName || 'Founder',
  });
  let reviewLock = Promise.resolve();

  function withLock(work) {
    const run = reviewLock.then(work, work);
    reviewLock = run.then(function () {}, function () {});
    return run;
  }

  const server = http.createServer(async function (req, res) {
    try {
      const url = new URL(req.url, 'http://' + host);
      if (req.method === 'GET' && STATIC_FILES[url.pathname]) {
        const asset = STATIC_FILES[url.pathname];
        const filePath = path.join(UI_DIR, asset.file);
        return send(res, 200, fs.readFileSync(filePath, 'utf8'), asset.type);
      }

      if (req.method === 'GET' && url.pathname === '/api/session') {
        const session = auth.getSession(req);
        if (!session) return send(res, 200, { authenticated: false });
        return send(res, 200, {
          authenticated: true,
          reviewer: session.reviewer,
          csrfToken: session.csrfToken,
        });
      }

      if (req.method === 'POST' && url.pathname === '/api/login') {
        const body = await readBody(req);
        const result = auth.login(body.passphrase);
        return send(res, 200, { ok: true, reviewer: result.reviewer, csrfToken: result.csrfToken }, null, {
          'Set-Cookie': auth.sessionCookie(result.token),
        });
      }

      if (req.method === 'POST' && url.pathname === '/api/logout') {
        const session = auth.getSession(req);
        if (session) auth.requireCsrf(req, session);
        auth.logout(req);
        return send(res, 200, { ok: true }, null, { 'Set-Cookie': auth.clearCookie() });
      }

      const session = auth.requireSession(req);

      if (req.method === 'GET' && url.pathname === '/api/dashboard') {
        const store = engine.loadStore(storeDir);
        return send(res, 200, dashboard.queryDashboard(store, queryObject(url)));
      }

      if (req.method === 'GET' && url.pathname === '/api/queue') {
        const store = engine.loadStore(storeDir);
        const partitions = engine.partitionStore(store);
        return send(res, 200, {
          counts: dashboard.summarizeCounts(store),
          partitions: {
            demonstration: partitions.demonstration.length,
            liveUnverified: partitions.liveUnverified.length,
            humanVerified: partitions.humanVerified.length,
          },
          queue: engine.listQueue(store).map(dashboard.tableRow),
        });
      }

      if (req.method === 'GET' && url.pathname === '/api/candidate') {
        const store = engine.loadStore(storeDir);
        const presented = dashboard.presentCandidate(store, url.searchParams.get('id'));
        if (!presented) return send(res, 404, { error: 'Candidate not found' });
        return send(res, 200, presented);
      }

      if (req.method === 'GET' && url.pathname === '/api/next-pending') {
        const store = engine.loadStore(storeDir);
        return send(res, 200, dashboard.nextPendingId(store, url.searchParams.get('id'), queryObject(url)));
      }

      if (req.method === 'POST' && url.pathname === '/api/review') {
        auth.requireCsrf(req, session);
        const body = await readBody(req);
        if (Array.isArray(body) || (body && body.candidateIds)) {
          return send(res, 400, { ok: false, error: 'Bulk review submissions are not allowed.' });
        }
        auth.rememberSubmission(session, body.submissionId);
        const candidate = await withLock(function () {
          return engine.applyHumanReview(storeDir, {
            candidateId: body.candidateId,
            status: body.status,
            reviewAction: body.reviewAction,
            reviewNotes: body.reviewNotes,
            fieldsApproved: body.fieldsApproved,
            sourceEvidenceReviewed: body.sourceEvidenceReviewed === true,
            confirmAction: body.confirmAction === true,
            submissionId: body.submissionId,
            reviewer: session.reviewer,
            authorizedHumanReviewer: session.authorizedHumanReviewer === true,
          });
        });
        return send(res, 200, { ok: true, candidate: dashboard.tableRow(candidate) });
      }

      if (req.method === 'GET' && url.pathname === '/api/products') {
        const catalogStore = catalog.loadStore(catalogStoreDir);
        return send(res, 200, catalog.productDashboard.queryProducts(catalogStore, queryObject(url)));
      }

      if (req.method === 'GET' && url.pathname === '/api/product') {
        const catalogStore = catalog.loadStore(catalogStoreDir);
        const presented = catalog.productDashboard.presentProduct(catalogStore, url.searchParams.get('id'));
        if (!presented) return send(res, 404, { error: 'Product not found' });
        return send(res, 200, presented);
      }

      if (req.method === 'POST' && url.pathname === '/api/product-review') {
        auth.requireCsrf(req, session);
        const body = await readBody(req);
        if (Array.isArray(body) || (body && body.productIds)) {
          return send(res, 400, { ok: false, error: 'Bulk review submissions are not allowed.' });
        }
        if (body.canonicalProductId && !/^prd_[A-Za-z0-9]+$/.test(body.canonicalProductId)) {
          return send(res, 400, { ok: false, error: 'Invalid product ID.' });
        }
        auth.rememberSubmission(session, body.submissionId);
        const product = await withLock(function () {
          return catalog.applyHumanReview(catalogStoreDir, {
            canonicalProductId: body.canonicalProductId,
            listingId: body.listingId,
            status: body.status,
            reviewAction: body.reviewAction,
            reviewNotes: body.reviewNotes,
            sourceEvidenceReviewed: body.sourceEvidenceReviewed === true,
            confirmAction: body.confirmAction === true,
            submissionId: body.submissionId,
            reviewer: session.reviewer,
            authorizedHumanReviewer: session.authorizedHumanReviewer === true,
            reviewItems: body.reviewItems,
          });
        });
        return send(res, 200, { ok: true, product: catalog.productDashboard.tableRow(product, catalog.loadStore(catalogStoreDir)) });
      }

      if (req.method === 'POST' && url.pathname === '/api/export-approved') {
        auth.requireCsrf(req, session);
        const body = await readBody(req);
        auth.rememberSubmission(session, body.submissionId);
        const store = engine.loadStore(storeDir);
        const approved = writeApprovedExport(storeDir, store);
        return send(res, 200, { ok: true, count: approved.length });
      }

      send(res, 404, { error: 'Not found' });
    } catch (err) {
      const status = err.statusCode || 400;
      send(res, status, { ok: false, error: err.message });
    }
  });

  server.reviewHost = host;
  return server;
}

if (require.main === module) {
  const storeDir = DEFAULT_STORE;
  reviewAuth.ensurePassphrase(storeDir);
  const server = createReviewServer({ storeDir: storeDir });
  server.listen(DEFAULT_PORT, DEFAULT_HOST, function () {
    process.stdout.write('PartIntel review dashboard listening on http://' + DEFAULT_HOST + ':' + DEFAULT_PORT + '\n');
    process.stdout.write('Local review passphrase file: ' + path.join(storeDir, 'review-access.txt') + '\n');
  });
}

module.exports = {
  createReviewServer: createReviewServer,
};
