'use strict';

const fs = require('fs');
const path = require('path');
const bundleEngine = require('./bundle-engine').bundleEngine;

const bundle = bundleEngine();
const runner = new Function(bundle + '\nreturn runSupplierDiscovery({ researchMode: "demonstration" }, { persist: false });');
const result = runner();
if (!result.ok) {
  console.error(result.errors);
  process.exit(1);
}
const workflow = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'workflows', 'partintel-supplier-discovery-agent.json'), 'utf8'));
const pipeline = workflow.nodes.find(function (node) { return node.name === 'Supplier Discovery Pipeline'; });
console.log(JSON.stringify({
  bundleOk: result.ok,
  count: result.candidates.length,
  schemaVersion: result.summary.schemaVersion,
  liveResearchExecuted: result.summary.liveResearchExecuted,
  allDemo: result.candidates.every(function (item) { return item.isDemo; }),
  workflowId: workflow.id,
  nodeCount: workflow.nodes.length,
  jsBytes: pipeline.parameters.jsCode.length,
}, null, 2));
