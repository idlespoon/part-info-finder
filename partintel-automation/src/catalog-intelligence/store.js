'use strict';

const fs = require('fs');
const path = require('path');
const constants = require('./constants');

function emptyStore() {
  return {
    schemaVersion: constants.SCHEMA_VERSION,
    products: [],
    listings: [],
    offers: [],
    offerHistory: [],
    matches: [],
    crossReferences: [],
    imports: [],
    reviews: [],
    usageLedger: [],
  };
}

function migrateStore(parsed) {
  const store = parsed && typeof parsed === 'object' ? parsed : emptyStore();
  store.schemaVersion = store.schemaVersion || constants.SCHEMA_VERSION;
  store.products = store.products || [];
  store.listings = store.listings || [];
  store.offers = store.offers || [];
  store.offerHistory = store.offerHistory || [];
  store.matches = store.matches || [];
  store.crossReferences = store.crossReferences || [];
  store.imports = store.imports || [];
  store.reviews = store.reviews || [];
  store.usageLedger = store.usageLedger || [];
  if (store.schemaVersion !== constants.SCHEMA_VERSION) {
    store.schemaVersion = constants.SCHEMA_VERSION;
  }
  return store;
}

function loadStore(storeDir) {
  const storePath = path.join(storeDir, 'store.json');
  if (!fs.existsSync(storePath)) return emptyStore();
  return migrateStore(JSON.parse(fs.readFileSync(storePath, 'utf8')));
}

function saveStore(storeDir, store) {
  if (!fs.existsSync(storeDir)) fs.mkdirSync(storeDir, { recursive: true });
  const exportDir = path.join(storeDir, 'exports');
  if (!fs.existsSync(exportDir)) fs.mkdirSync(exportDir, { recursive: true });
  const migrated = migrateStore(store);
  fs.writeFileSync(path.join(storeDir, 'store.json'), JSON.stringify(migrated, null, 2));
  return migrated;
}

module.exports = {
  emptyStore: emptyStore,
  migrateStore: migrateStore,
  loadStore: loadStore,
  saveStore: saveStore,
};
