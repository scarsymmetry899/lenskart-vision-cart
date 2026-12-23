'use strict';

const fs = require('fs');
const path = require('path');
const { DEMO_CATALOG, LOCAL_DATA_DIR } = require('./config');

function readJsonIfExists(file) {
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function loadCatalog() {
  const demo = JSON.parse(fs.readFileSync(DEMO_CATALOG, 'utf8'));
  const localCatalog = readJsonIfExists(path.join(LOCAL_DATA_DIR, 'catalog.json'));
  const localStores = readJsonIfExists(path.join(LOCAL_DATA_DIR, 'stores.json'));
  const localStock = readJsonIfExists(path.join(LOCAL_DATA_DIR, 'stock.json'));
  const localCustomers = readJsonIfExists(path.join(LOCAL_DATA_DIR, 'customers.json'));

  return {
    source: localCatalog ? 'local' : 'demo',
    products: localCatalog?.products || localCatalog || demo.products,
    stores: localStores?.stores || localStores || demo.stores,
    stock: localStock?.stock || localStock || demo.stock,
    customers: localCustomers?.customers || localCustomers || [],
    face_profiles: demo.face_profiles,
    lens_packages: demo.lens_packages,
  };
}

function getProduct(catalog, productId) {
  return catalog.products.find((p) => p.product_id === productId) || null;
}

function stockFor(catalog, productId, city) {
  const rows = catalog.stock.filter((s) => s.product_id === productId);
  if (!city) {
    const qty = rows.reduce((sum, r) => sum + Number(r.qty || 0), 0);
    const best = rows.filter((r) => Number(r.qty) > 0).sort((a, b) => a.delivery_sla_days - b.delivery_sla_days)[0];
    return { qty, delivery_sla_days: best?.delivery_sla_days ?? null, city: best?.city ?? null, in_stock: qty > 0 };
  }
  const row = rows.find((s) => String(s.city).toLowerCase() === String(city).toLowerCase());
  if (!row) return { qty: 0, delivery_sla_days: null, city, in_stock: false };
  return {
    qty: Number(row.qty || 0),
    delivery_sla_days: Number(row.delivery_sla_days),
    city: row.city,
    in_stock: Number(row.qty || 0) > 0,
  };
}

function storeForCity(catalog, city) {
  if (!city) return catalog.stores[0] || null;
  return catalog.stores.find((s) => String(s.city).toLowerCase() === String(city).toLowerCase()) || null;
}

module.exports = { loadCatalog, getProduct, stockFor, storeForCity };
