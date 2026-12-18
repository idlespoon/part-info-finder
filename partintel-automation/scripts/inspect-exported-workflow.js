'use strict';

const fs = require('fs');
const path = require('path');

const file = process.argv[2] || path.join(__dirname, '..', 'local-files', 'workflow-export-0.1.2-check.json');
const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
const wf = Array.isArray(raw) ? raw[0] : raw;
const pipe = wf.nodes.find(function (node) { return node.name === 'Supplier Discovery Pipeline'; });
const inputs = wf.nodes.find(function (node) { return node.name === 'Search Inputs'; });
console.log(JSON.stringify({
  id: wf.id,
  name: wf.name,
  active: wf.active,
  hasBundle: pipe.parameters.jsCode.indexOf('__modules.engine') !== -1,
  has012: pipe.parameters.jsCode.indexOf('0.1.2') !== -1,
  jsBytes: pipe.parameters.jsCode.length,
  inputNames: inputs.parameters.assignments.assignments.map(function (item) { return item.name; }),
  tags: (wf.tags || []).map(function (tag) { return tag.name || tag; }),
}, null, 2));
