'use strict';

const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');

const FILES = [
  ['reviewQueue', 'src/supplier-discovery/review-queue.js'],
  ['constants', 'src/catalog-intelligence/constants.js'],
  ['licensing', 'src/catalog-intelligence/licensing.js'],
  ['costControls', 'src/catalog-intelligence/cost-controls.js'],
  ['aiInterface', 'src/catalog-intelligence/ai-interface.js'],
  ['zip', 'src/catalog-intelligence/zip.js'],
  ['ingest', 'src/catalog-intelligence/ingest.js'],
  ['normalize', 'src/catalog-intelligence/normalize.js'],
  ['matching', 'src/catalog-intelligence/matching.js'],
  ['offers', 'src/catalog-intelligence/offers.js'],
  ['store', 'src/catalog-intelligence/store.js'],
  ['verification', 'src/catalog-intelligence/verification.js'],
  ['productDashboard', 'src/catalog-intelligence/product-dashboard.js'],
  ['engine', 'src/catalog-intelligence/engine.js'],
];

const PATH_MAP = {
  './constants': 'constants',
  './licensing': 'licensing',
  './cost-controls': 'costControls',
  './ai-interface': 'aiInterface',
  './zip': 'zip',
  './ingest': 'ingest',
  './normalize': 'normalize',
  './matching': 'matching',
  './offers': 'offers',
  './store': 'store',
  './verification': 'verification',
  './product-dashboard': 'productDashboard',
  '../supplier-discovery/review-queue': 'reviewQueue',
};

function bundleCatalogEngine() {
  const parts = [];
  parts.push('const __builtinRequire = (typeof require === "function") ? require : null;');
  parts.push('const __modules = {};');
  parts.push('function __load(name, factory) { __modules[name] = factory(); }');
  parts.push('function __requireLocal(request) {');
  parts.push('  if (request === "fs" || request === "path" || request === "crypto" || request === "zlib") {');
  parts.push('    if (!__builtinRequire) throw new Error("Builtin module unavailable: " + request);');
  parts.push('    return __builtinRequire(request);');
  parts.push('  }');
  parts.push('  const key = ' + JSON.stringify(PATH_MAP) + '[request];');
  parts.push('  if (!key || !__modules[key]) throw new Error("Cannot require " + request);');
  parts.push('  return __modules[key];');
  parts.push('}');

  FILES.forEach(function (entry) {
    const name = entry[0];
    const filePath = path.join(root, entry[1]);
    const source = fs.readFileSync(filePath, 'utf8');
    parts.push('__load(' + JSON.stringify(name) + ', function () {');
    parts.push('  const module = { exports: {} };');
    parts.push('  const exports = module.exports;');
    parts.push('  const require = __requireLocal;');
    parts.push(source);
    parts.push('  return module.exports;');
    parts.push('});');
  });

  parts.push('const runCatalogImport = __modules.engine.runCatalogImport;');
  return parts.join('\n');
}

module.exports = { bundleCatalogEngine: bundleCatalogEngine };
