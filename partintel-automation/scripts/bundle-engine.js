'use strict';

const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');

const FILES = [
  ['contract', 'src/supplier-discovery/providers/contract.js'],
  ['authorizedLive', 'src/supplier-discovery/providers/authorized-live.js'],
  ['geo', 'src/supplier-discovery/geo.js'],
  ['provenance', 'src/supplier-discovery/provenance.js'],
  ['quality', 'src/supplier-discovery/quality.js'],
  ['licensing', 'src/supplier-discovery/licensing.js'],
  ['reviewQueue', 'src/supplier-discovery/review-queue.js'],
  ['retry', 'src/supplier-discovery/retry.js'],
  ['demonstration', 'src/supplier-discovery/providers/demonstration.js'],
  ['googlePlaces', 'src/supplier-discovery/providers/google-places.js'],
  ['osmOverpass', 'src/supplier-discovery/providers/osm-overpass.js'],
  ['osmExtract', 'src/supplier-discovery/providers/osm-extract.js'],
  ['census', 'src/supplier-discovery/providers/census-geocoder.js'],
  ['testFixture', 'src/supplier-discovery/providers/test-fixture.js'],
  ['registry', 'src/supplier-discovery/providers/registry.js'],
  ['engine', 'src/supplier-discovery/engine.js'],
];

const PATH_MAP = {
  './contract': 'contract',
  './geo': 'geo',
  './provenance': 'provenance',
  './quality': 'quality',
  './licensing': 'licensing',
  './review-queue': 'reviewQueue',
  './providers/registry': 'registry',
  './providers/demonstration': 'demonstration',
  './demonstration': 'demonstration',
  './google-places': 'googlePlaces',
  './osm-overpass': 'osmOverpass',
  './osm-extract': 'osmExtract',
  './census-geocoder': 'census',
  './test-fixture': 'testFixture',
  './authorized-live': 'authorizedLive',
  '../licensing': 'licensing',
  '../geo': 'geo',
  './retry': 'retry',
};

function bundleEngine() {
  const parts = [];
  parts.push('const __builtinRequire = (typeof require === "function") ? require : null;');
  parts.push('const __modules = {};');
  parts.push('function __load(name, factory) { __modules[name] = factory(); }');
  parts.push('function __requireLocal(request) {');
  parts.push('  if (request === "fs" || request === "path" || request === "crypto") {');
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

  parts.push('const runSupplierDiscovery = __modules.engine.runSupplierDiscovery;');
  return parts.join('\n');
}

module.exports = { bundleEngine: bundleEngine };
