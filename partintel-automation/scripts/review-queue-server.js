'use strict';

/**
 * Localhost-only supplier review queue.
 * Bind: http://127.0.0.1:5680
 * Does not publish records or contact suppliers.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const engine = require('../src/supplier-discovery');

const HOST = '127.0.0.1';
const PORT = Number(process.env.PARTINTEL_REVIEW_PORT || 5680);
const storeDir = process.env.PARTINTEL_STORE_DIR || path.join(__dirname, '..', 'local-files', 'supplier-discovery');

function send(res, status, body, type) {
  const payload = typeof body === 'string' ? body : JSON.stringify(body, null, 2);
  res.writeHead(status, {
    'Content-Type': type || 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(payload);
}

function readBody(req) {
  return new Promise(function (resolve, reject) {
    const chunks = [];
    req.on('data', function (chunk) { chunks.push(chunk); });
    req.on('end', function () {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); } catch (err) { reject(err); }
    });
    req.on('error', reject);
  });
}

function pageHtml() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>PartIntel Supplier Review Queue</title>
  <style>
    body { font-family: Segoe UI, sans-serif; margin: 24px; color: #1b1b1b; background: #f6f4ef; }
    h1 { margin-bottom: 4px; }
    .note { color: #555; margin-bottom: 16px; }
    table { border-collapse: collapse; width: 100%; background: #fff; }
    th, td { border: 1px solid #ddd; padding: 8px; text-align: left; vertical-align: top; font-size: 13px; }
    th { background: #ece7dc; }
    .panel { background: #fff; border: 1px solid #ddd; padding: 16px; margin-top: 16px; }
    label { display: block; margin: 8px 0 4px; }
    input, textarea, select { width: 100%; max-width: 520px; padding: 6px; }
    button { margin-right: 8px; margin-top: 12px; padding: 8px 12px; }
    .warn { color: #8a3b12; }
  </style>
</head>
<body>
  <h1>PartIntel Supplier Review Queue</h1>
  <p class="note">Local staging only. Discovery is not partnership. VERIFIED and REJECTED require an authorized human reviewer. Demonstration and test-fixture records cannot be commercially verified.</p>
  <div id="counts"></div>
  <table>
    <thead>
      <tr>
        <th>Candidate</th><th>Origin</th><th>Status</th><th>Match</th><th>Geo</th><th>Quality</th><th>Conflicts</th>
      </tr>
    </thead>
    <tbody id="rows"></tbody>
  </table>
  <div class="panel">
    <h2>Inspect and review</h2>
    <pre id="detail">Select a candidate.</pre>
    <label>Candidate ID</label><input id="candidateId">
    <label>Reviewer identity</label><input id="reviewer" placeholder="Founder">
    <label>Review notes</label><textarea id="reviewNotes" rows="3"></textarea>
    <label>Fields approved (comma-separated)</label><input id="fieldsApproved" placeholder="companyName,website">
    <label><input id="evidence" type="checkbox"> Source evidence reviewed</label>
    <label><input id="authorized" type="checkbox"> I am an authorized human reviewer</label>
    <div>
      <button onclick="submitReview('REVIEW_REQUIRED', 'REQUEST_ADDITIONAL_RESEARCH')">Request additional research</button>
      <button onclick="submitReview('VERIFIED')">Approve / VERIFIED</button>
      <button onclick="submitReview('REJECTED')">Reject</button>
      <button onclick="exportApproved()">Export approved records</button>
    </div>
    <p class="warn" id="message"></p>
  </div>
  <script>
    async function loadQueue() {
      const data = await fetch('/api/queue').then(r => r.json());
      document.getElementById('counts').textContent =
        'Demonstration: ' + data.counts.demonstration +
        ' | Real unverified: ' + data.counts.liveUnverified +
        ' | Human-verified: ' + data.counts.humanVerified;
      document.getElementById('rows').innerHTML = data.queue.map(function (item) {
        return '<tr onclick="inspect(\\'' + item.candidateId + '\\')"><td>' + item.companyName + '<br>' + item.candidateId +
          '</td><td>' + (item.dataOrigin || '') + '</td><td>' + item.verificationStatus +
          '</td><td>' + item.duplicateStatus + '</td><td>' + (item.geographicValidationStatus || '') +
          '</td><td>' + (item.dataQualityScore == null ? '' : item.dataQualityScore) +
          '</td><td>' + ((item.fieldConflicts || []).length) + '</td></tr>';
      }).join('');
    }
    async function inspect(id) {
      const data = await fetch('/api/candidate?id=' + encodeURIComponent(id)).then(r => r.json());
      document.getElementById('candidateId').value = id;
      document.getElementById('detail').textContent = JSON.stringify(data, null, 2);
    }
    async function submitReview(status, reviewAction) {
      const body = {
        candidateId: document.getElementById('candidateId').value,
        status: status,
        reviewer: document.getElementById('reviewer').value,
        reviewNotes: document.getElementById('reviewNotes').value,
        fieldsApproved: document.getElementById('fieldsApproved').value.split(',').map(s => s.trim()).filter(Boolean),
        sourceEvidenceReviewed: document.getElementById('evidence').checked,
        authorizedHumanReviewer: document.getElementById('authorized').checked,
        reviewAction: reviewAction || status
      };
      const res = await fetch('/api/review', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json();
      document.getElementById('message').textContent = data.ok ? ('Saved ' + data.candidate.verificationStatus) : data.error;
      loadQueue();
    }
    async function exportApproved() {
      const data = await fetch('/api/export-approved', { method: 'POST' }).then(r => r.json());
      document.getElementById('message').textContent = 'Approved export count: ' + data.count;
    }
    loadQueue();
  </script>
</body>
</html>`;
}

const server = http.createServer(async function (req, res) {
  try {
    const url = new URL(req.url, 'http://' + HOST + ':' + PORT);
    if (req.method === 'GET' && url.pathname === '/') {
      return send(res, 200, pageHtml(), 'text/html; charset=utf-8');
    }
    if (req.method === 'GET' && url.pathname === '/api/queue') {
      const store = engine.loadStore(storeDir);
      const partitions = engine.partitionStore(store);
      return send(res, 200, {
        counts: {
          demonstration: partitions.demonstration.length,
          liveUnverified: partitions.liveUnverified.length,
          humanVerified: partitions.humanVerified.length,
        },
        queue: engine.listQueue(store),
      });
    }
    if (req.method === 'GET' && url.pathname === '/api/candidate') {
      const store = engine.loadStore(storeDir);
      const candidate = (store.candidates || []).find(function (item) { return item.candidateId === url.searchParams.get('id'); });
      if (!candidate) return send(res, 404, { error: 'Candidate not found' });
      return send(res, 200, candidate);
    }
    if (req.method === 'POST' && url.pathname === '/api/review') {
      const body = await readBody(req);
      const candidate = engine.applyHumanReview(storeDir, body);
      return send(res, 200, { ok: true, candidate: candidate });
    }
    if (req.method === 'POST' && url.pathname === '/api/export-approved') {
      const store = engine.loadStore(storeDir);
      const approved = engine.exportApproved(store);
      const exportDir = path.join(storeDir, 'exports');
      if (!fs.existsSync(exportDir)) fs.mkdirSync(exportDir, { recursive: true });
      fs.writeFileSync(path.join(exportDir, 'approved-suppliers.json'), JSON.stringify({
        exportedAt: new Date().toISOString(),
        count: approved.length,
        candidates: approved,
      }, null, 2));
      fs.writeFileSync(path.join(exportDir, 'approved-suppliers.csv'), engine.toCsv(approved));
      return send(res, 200, { count: approved.length });
    }
    send(res, 404, { error: 'Not found' });
  } catch (err) {
    send(res, 400, { ok: false, error: err.message });
  }
});

server.listen(PORT, HOST, function () {
  process.stdout.write('PartIntel review queue listening on http://' + HOST + ':' + PORT + '\n');
});
