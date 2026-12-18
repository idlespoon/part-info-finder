'use strict';

const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const outPath = path.join(root, 'workflows', 'partintel-catalog-intelligence-agent.json');
const bundleCatalogEngine = require('./bundle-catalog-engine').bundleCatalogEngine;

const engineSource = bundleCatalogEngine();

const n8nAdapter = `
const incoming = ($input.first() && $input.first().json) ? $input.first().json : {};
const result = runCatalogImport({
  filePath: incoming.filePath || '/files/catalog-intelligence/inbox/catalog.csv',
  sourceClassification: incoming.sourceClassification || 'UNKNOWN_RIGHTS',
  supplierId: incoming.supplierId || null,
  format: incoming.format || null,
  maxAiRequests: 0,
  maxEstimatedCostUsd: 0,
}, {
  persist: incoming.persist !== false,
  storeDir: '/files/catalog-intelligence',
});
if (!result.ok) {
  throw new Error((result.errors || ['Catalog import failed']).join(' '));
}
return [{
  json: {
    summary: result.summary,
    ocrRequired: result.ocrRequired === true,
    warning: result.warning || null,
    listingCount: (result.listings || []).length,
    productCount: (result.products || []).length,
    matchCount: (result.matches || []).length,
    paidAiApis: false,
    productionDatabaseWrites: false,
    commercialExportBlocked: result.summary && result.summary.commercialExportBlocked,
  },
}];
`;

const jsCode = engineSource + '\n' + n8nAdapter;

function node(id, name, type, typeVersion, position, parameters, extra) {
  return Object.assign({
    parameters: parameters || {},
    id: id,
    name: name,
    type: type,
    typeVersion: typeVersion,
    position: position,
  }, extra || {});
}

const workflow = {
  name: 'PartIntel - Catalog Intelligence Agent',
  nodes: [
    node('c1300000-0000-4000-8000-000000000001', 'When clicking Execute workflow', 'n8n-nodes-base.manualTrigger', 1, [0, 300]),
    node('c1300000-0000-4000-8000-000000000002', 'Catalog Inputs', 'n8n-nodes-base.set', 3.5, [240, 300], {
      mode: 'manual',
      assignments: {
        assignments: [
          { id: 'in-file', name: 'filePath', value: '/files/catalog-intelligence/inbox/catalog.csv', type: 'string' },
          { id: 'in-class', name: 'sourceClassification', value: 'UNKNOWN_RIGHTS', type: 'string' },
          { id: 'in-supplier', name: 'supplierId', value: '', type: 'string' },
          { id: 'in-persist', name: 'persist', value: true, type: 'boolean' },
        ],
      },
      options: {},
    }),
    node('c1300000-0000-4000-8000-000000000003', 'Catalog Intelligence Pipeline', 'n8n-nodes-base.code', 2, [520, 300], {
      mode: 'runOnceForAllItems',
      language: 'javaScript',
      jsCode: jsCode,
    }, {
      notes: 'Build 0.1.3 catalog ingestion. CSV, XLSX, JSON, and text PDF. Scanned PDFs require OCR. UNKNOWN_RIGHTS is blocked from commercial export. No paid AI. No production writes.',
      notesInFlow: true,
    }),
    node('c1300000-0000-4000-8000-000000000004', 'Build 0.1.3 Notes', 'n8n-nodes-base.stickyNote', 1, [-40, 40], {
      content: '## PartIntel Catalog Intelligence Agent\n\nManual execution only. No schedules.\n\nPlace an authorized catalog in `/files/catalog-intelligence/inbox/`.\nDefault rights classification is UNKNOWN_RIGHTS until an operator sets an authorized classification.\n\nScanned PDFs stop with OCR required. No fields are invented.\nAI requests remain 0. Spending authorization remains $0.00.\nHuman verification is required before VERIFIED.',
      height: 280,
      width: 380,
    }),
  ],
  connections: {
    'When clicking Execute workflow': { main: [[{ node: 'Catalog Inputs', type: 'main', index: 0 }]] },
    'Catalog Inputs': { main: [[{ node: 'Catalog Intelligence Pipeline', type: 'main', index: 0 }]] },
  },
  pinData: {},
  settings: { executionOrder: 'v1' },
  staticData: null,
  id: 'catalogIntel013a',
  tags: [{ name: 'partintel' }, { name: 'catalog-intelligence' }, { name: 'build-0.1.3' }],
  meta: { templateCredsSetupCompleted: true },
  active: false,
};

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(workflow, null, 2));
console.log('Wrote ' + outPath);
