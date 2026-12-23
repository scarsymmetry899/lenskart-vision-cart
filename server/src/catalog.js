'use strict';

const fs = require('fs');
const path = require('path');
const { DEMO_CATALOG } = require('./config');
const config = require('./config');
const {
  normalizeStore,
  normalizeStockRow,
  stockCoversCatalog,
  deriveStock,
  citySummaries,
  inferStyleVibes,
} = require('./inventory');

function readJsonIfExists(file) {
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function asArray(value, key) {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  if (Array.isArray(value[key])) return value[key];
  return [];
}

function enrichProduct(product) {
  return {
    ...product,
    style_vibes: inferStyleVibes(product),
  };
}

function indexStock(stock) {
  const byProduct = new Map();
  for (const row of stock) {
    const id = String(row.product_id);
    if (!byProduct.has(id)) byProduct.set(id, []);
    byProduct.get(id).push(row);
  }
  return byProduct;
}

function loadCatalog() {
  const demo = fs.existsSync(DEMO_CATALOG)
    ? JSON.parse(fs.readFileSync(DEMO_CATALOG, 'utf8'))
    : require('../../data/demo_catalog.json');
  const localDir = config.LOCAL_DATA_DIR;
  const localCatalog = readJsonIfExists(path.join(localDir, 'catalog.json'));
  const localStores = readJsonIfExists(path.join(localDir, 'stores.json'));
  const localStock = readJsonIfExists(path.join(localDir, 'stock.json'));
  const localCustomers = readJsonIfExists(path.join(localDir, 'customers.json'));

  const usingLocal = Boolean(localCatalog);
  const products = (usingLocal ? asArray(localCatalog, 'products') : demo.products).map(enrichProduct);
  const stores = (localStores ? asArray(localStores, 'stores') : demo.stores).map(normalizeStore);
  const explicitStock = (localStock ? asArray(localStock, 'stock') : (usingLocal ? [] : demo.stock)).map(normalizeStockRow);
  const derived = usingLocal && !stockCoversCatalog(explicitStock, products);
  const stock = derived ? [] : explicitStock;

  return {
    source: usingLocal ? 'local' : 'demo',
    products,
    stores,
    stock,
    stockIndex: indexStock(stock),
    stockMode: derived ? 'derived' : 'explicit',
    customers: localCustomers ? asArray(localCustomers, 'customers') : [],
    face_profiles: demo.face_profiles,
    lens_packages: demo.lens_packages,
    cities: citySummaries(stores),
  };
}

function getProduct(catalog, productId) {
  return catalog.products.find((p) => p.product_id === productId) || null;
}

function stockFor(catalog, productId, city) {
  if (catalog.stockMode === 'derived') {
    return deriveStock(productId, city, catalog.stores);
  }
  const rows = catalog.stockIndex?.get(String(productId)) || catalog.stock.filter((s) => s.product_id === productId);
  if (!city) {
    const qty = rows.reduce((sum, r) => sum + Number(r.qty || 0), 0);
    const best = rows.filter((r) => Number(r.qty) > 0).sort((a, b) => a.delivery_sla_days - b.delivery_sla_days)[0];
    return { qty, delivery_sla_days: best?.delivery_sla_days ?? null, city: best?.city ?? null, in_stock: qty > 0 };
  }
  const row = rows.find((s) => String(s.city).toLowerCase() === String(city).toLowerCase());
  if (!row) {
    if (!rows.length) return deriveStock(productId, city, catalog.stores);
    return { qty: 0, delivery_sla_days: null, city, in_stock: false };
  }
  const sla = row.delivery_sla_days != null
    ? Number(row.delivery_sla_days)
    : (catalog.stores.find((s) => String(s.city).toLowerCase() === String(city).toLowerCase())?.delivery_sla_days ?? 2);
  return {
    qty: Number(row.qty || 0),
    delivery_sla_days: sla,
    city: row.city,
    in_stock: Number(row.qty || 0) > 0,
  };
}

function storeForCity(catalog, city) {
  if (!city) return catalog.stores.find((s) => s.home_eye_test) || catalog.stores[0] || null;
  const matches = catalog.stores.filter((s) => String(s.city).toLowerCase() === String(city).toLowerCase());
  return matches.find((s) => s.home_eye_test) || matches[0] || null;
}

module.exports = { loadCatalog, getProduct, stockFor, storeForCity };
