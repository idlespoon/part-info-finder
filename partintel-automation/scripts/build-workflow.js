'use strict';

const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const outPath = path.join(root, 'workflows', 'partintel-supplier-discovery-agent.json');
const bundleEngine = require('./bundle-engine').bundleEngine;

const engineSource = bundleEngine();

const n8nAdapter = `
const incoming = ($input.first() && $input.first().json) ? $input.first().json : {};
const result = runSupplierDiscovery(incoming, {
  persist: true,
  storeDir: '/files/supplier-discovery',
});
if (!result.ok) {
  throw new Error((result.errors || ['Supplier discovery failed']).join(' '));
}
return result.candidates.map(function (candidate) {
  return {
    json: Object.assign({}, candidate, {
      executionId: result.executionId,
      executionSummary: result.summary,
      storage: result.storage,
    }),
  };
});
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
  name: 'PartIntel - Supplier Discovery Agent',
  nodes: [
    node('b1100000-0000-4000-8000-000000000001', 'When clicking Execute workflow', 'n8n-nodes-base.manualTrigger', 1, [0, 300]),
    node('b1100000-0000-4000-8000-000000000002', 'Search Inputs', 'n8n-nodes-base.set', 3.5, [240, 300], {
      mode: 'manual',
      assignments: {
        assignments: [
          { id: 'in-location', name: 'searchLocation', value: 'Cleveland, Ohio', type: 'string' },
          { id: 'in-radius', name: 'searchRadiusMiles', value: 50, type: 'number' },
          { id: 'in-category', name: 'supplierCategory', value: 'all', type: 'string' },
          { id: 'in-max', name: 'maxCandidates', value: 20, type: 'number' },
          { id: 'in-depth', name: 'researchDepth', value: 'Standard', type: 'string' },
          { id: 'in-mode', name: 'researchMode', value: 'demonstration', type: 'string' },
          { id: 'in-provider', name: 'providerId', value: 'demonstration', type: 'string' },
          { id: 'in-spend', name: 'founderSpendingAuthorizedUsd', value: 0, type: 'number' },
          { id: 'in-live', name: 'founderLiveResearchApproved', value: false, type: 'boolean' },
        ],
      },
      options: {},
    }),
    node('b1100000-0000-4000-8000-000000000003', 'Supplier Discovery Pipeline', 'n8n-nodes-base.code', 2, [500, 300], {
      mode: 'runOnceForAllItems',
      language: 'javaScript',
      jsCode: jsCode,
    }, {
      notes: 'Build 0.1.2 stages: validate, provider selection, limits, discover, extract, normalize, provenance, duplicates, geo validation, scoring, data quality, local storage, review-ready reports, summary. Live provider calls remain disabled.',
      notesInFlow: true,
    }),
    node('b1100000-0000-4000-8000-000000000004', 'Restore Execution Summary', 'n8n-nodes-base.code', 2, [760, 300], {
      jsCode: "const first = $input.first().json;\nreturn [{\n  json: {\n    summary: first.executionSummary,\n    storage: first.storage,\n    candidateCount: $input.all().length,\n    candidates: $input.all().map(function (item) {\n      const copy = Object.assign({}, item.json);\n      delete copy.executionSummary;\n      delete copy.storage;\n      return copy;\n    }),\n  },\n}];",
    }),
    node('b1100000-0000-4000-8000-000000000005', 'Candidates For CSV', 'n8n-nodes-base.code', 2, [760, 520], {
      jsCode: "return $input.all().map(function (item) {\n  const row = Object.assign({}, item.json);\n  delete row.executionSummary;\n  delete row.storage;\n  delete row.scoreBreakdown;\n  row.productCategories = Array.isArray(row.productCategories) ? row.productCategories.join('|') : row.productCategories;\n  row.sourceReferences = JSON.stringify(row.sourceReferences || []);\n  return { json: row };\n});",
    }),
    node('b1100000-0000-4000-8000-000000000006', 'Convert JSON Export', 'n8n-nodes-base.convertToFile', 1.2, [1020, 180], {
      operation: 'toJson',
      mode: 'once',
      binaryPropertyName: 'data',
      options: { format: true, fileName: 'supplier-discovery.json' },
    }),
    node('b1100000-0000-4000-8000-000000000007', 'Write JSON Export', 'n8n-nodes-base.readWriteFile', 1.1, [1280, 180], {
      operation: 'write',
      fileName: '/files/supplier-discovery/n8n-latest.json',
      dataPropertyName: 'data',
      options: {},
    }),
    node('b1100000-0000-4000-8000-000000000008', 'Convert CSV Export', 'n8n-nodes-base.convertToFile', 1.2, [1020, 520], {
      operation: 'csv',
      binaryPropertyName: 'data',
      options: { fileName: 'supplier-discovery.csv', headerRow: true },
    }),
    node('b1100000-0000-4000-8000-000000000009', 'Write CSV Export', 'n8n-nodes-base.readWriteFile', 1.1, [1280, 520], {
      operation: 'write',
      fileName: '/files/supplier-discovery/n8n-latest.csv',
      dataPropertyName: 'data',
      options: {},
    }),
    node('b1100000-0000-4000-8000-000000000010', 'Execution Summary', 'n8n-nodes-base.code', 2, [1280, 300], {
      jsCode: "const payload = $('Restore Execution Summary').first().json;\nreturn [{\n  json: {\n    status: payload.summary.status,\n    executionId: payload.summary.executionId,\n    researchMode: payload.summary.researchMode,\n    demonstrationMode: payload.summary.demonstrationMode,\n    candidateCount: payload.candidateCount,\n    duplicates: payload.summary.counts.duplicates,\n    branches: payload.summary.counts.branches,\n    reviewRequired: payload.summary.counts.reviewRequired,\n    scoringDisclaimer: payload.summary.scoringDisclaimer,\n    jsonExport: '/files/supplier-discovery/n8n-latest.json',\n    csvExport: '/files/supplier-discovery/n8n-latest.csv',\n    storePath: payload.storage && payload.storage.storePath,\n    paidAiApis: false,\n    externalCommunications: false,\n    productionDatabaseWrites: false,\n    notice: payload.summary.notice,\n    summary: payload.summary,\n  },\n}];",
    }),
    node('b1100000-0000-4000-8000-000000000011', 'Build 0.1.2 Notes', 'n8n-nodes-base.stickyNote', 1, [-40, 40], {
      content: '## PartIntel Supplier Discovery Agent\n\nManual execution only. No schedules.\n\nDefaults: Cleveland, Ohio / 50 miles / 20 candidates / Standard / demonstration provider.\n\nLive APIs stay disabled until founder approval. Demonstration records are synthetic. VERIFIED requires an authorized human reviewer.\n\nLocal storage: `/files/supplier-discovery`.\n\nResearch priority and data-quality scores are separate. Neither is a reliability rating.',
      height: 280,
      width: 360,
    }),
  ],
  connections: {
    'When clicking Execute workflow': { main: [[{ node: 'Search Inputs', type: 'main', index: 0 }]] },
    'Search Inputs': { main: [[{ node: 'Supplier Discovery Pipeline', type: 'main', index: 0 }]] },
    'Supplier Discovery Pipeline': {
      main: [[
        { node: 'Restore Execution Summary', type: 'main', index: 0 },
        { node: 'Candidates For CSV', type: 'main', index: 0 },
      ]],
    },
    'Restore Execution Summary': {
      main: [[
        { node: 'Convert JSON Export', type: 'main', index: 0 },
        { node: 'Execution Summary', type: 'main', index: 0 },
      ]],
    },
    'Candidates For CSV': { main: [[{ node: 'Convert CSV Export', type: 'main', index: 0 }]] },
    'Convert JSON Export': { main: [[{ node: 'Write JSON Export', type: 'main', index: 0 }]] },
    'Convert CSV Export': { main: [[{ node: 'Write CSV Export', type: 'main', index: 0 }]] },
  },
  pinData: {},
  settings: { executionOrder: 'v1' },
  staticData: null,
  id: 'fwKxd2njXinLrfQJ',
  tags: [{ name: 'partintel' }, { name: 'supplier-discovery' }, { name: 'build-0.1.2' }],
  meta: { templateCredsSetupCompleted: true },
  active: false,
};

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(workflow, null, 2));
console.log('Wrote ' + outPath);
