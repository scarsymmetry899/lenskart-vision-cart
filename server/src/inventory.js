'use strict';

const METROS = new Set([
  'mumbai', 'delhi', 'new delhi', 'bengaluru', 'bangalore', 'hyderabad', 'chennai',
  'pune', 'kolkata', 'ahmedabad', 'jaipur', 'surat', 'lucknow', 'kochi', 'chandigarh',
  'indore', 'nagpur', 'coimbatore', 'visakhapatnam', 'bhopal', 'patna', 'vadodara',
]);

function hash32(text) {
  let h = 2166136261;
  const s = String(text || '');
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function isMetro(city) {
  return METROS.has(String(city || '').trim().toLowerCase());
}

function slaForCity(city, hasStore) {
  const h = hash32(`sla:${city}`);
  if (!hasStore) return 3 + (h % 3); // warehouse 3–5
  return 1 + (h % 2); // active city/metro stores: 1–2 day local dispatch
}

function truthy(value) {
  if (value === true || value === 1) return true;
  const s = String(value ?? '').trim().toLowerCase();
  return s === 'true' || s === '1' || s === 'yes' || s === 'y' || s === 'active';
}

function isActiveStatus(status) {
  if (status == null || status === '') return true;
  const s = String(status).trim().toLowerCase();
  return !['inactive', 'closed', 'disabled', '0', 'false', 'shutdown'].includes(s);
}

function normalizeStore(row = {}) {
  const city = row.city || row.City || '';
  const active = isActiveStatus(row.status);
  const hasHomeFlag = row.home_eye_test != null && row.home_eye_test !== '';
  return {
    store_id: row.store_id || row.store_code || row.id || `${city}-store`,
    store_code: row.store_code || row.store_id || null,
    name: row.name || row.store_name || `${city} store`,
    city,
    state: row.state || '',
    zone: row.zone || '',
    format: row.format || '',
    status: row.status || 'active',
    lat: row.lat != null && row.lat !== '' ? Number(row.lat) : null,
    lon: row.lon != null && row.lon !== '' ? Number(row.lon) : null,
    pincode: row.pincode || row.pin || '',
    delivery_sla_days: Number(row.delivery_sla_days) || slaForCity(city, true),
    home_eye_test: hasHomeFlag ? truthy(row.home_eye_test) : active,
    home_eye_test_fee: Number(row.home_eye_test_fee || 99),
  };
}

function normalizeStockRow(row = {}) {
  return {
    product_id: row.product_id || row.sku || row.id,
    store_id: row.store_id || row.store_code || null,
    city: row.city || '',
    qty: Number(row.qty ?? row.quantity ?? row.stock ?? 0),
    delivery_sla_days: row.delivery_sla_days != null && row.delivery_sla_days !== ''
      ? Number(row.delivery_sla_days)
      : null,
  };
}

function stockCoversCatalog(stock, products) {
  if (!Array.isArray(stock) || !stock.length || !Array.isArray(products) || !products.length) return false;
  const ids = new Set(products.map((p) => String(p.product_id)));
  return stock.some((row) => ids.has(String(row.product_id)));
}

function cityIndex(stores) {
  const map = new Map();
  for (const store of stores || []) {
    const key = String(store.city || '').trim().toLowerCase();
    if (!key) continue;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(store);
  }
  return map;
}

function deriveStock(productId, city, stores) {
  const cities = cityIndex(stores);
  const key = String(city || '').trim().toLowerCase();
  const cityStores = key ? (cities.get(key) || []) : [];
  const hasStore = cityStores.some((s) => isActiveStatus(s.status));
  const h = hash32(`${productId}|${key || 'warehouse'}`);
  const outOfStock = (h % 19) === 0;
  const qty = outOfStock ? 0 : 2 + (h % 7);
  const sla = slaForCity(city || 'warehouse', hasStore || !city);
  return {
    qty,
    delivery_sla_days: sla,
    city: city || cityStores[0]?.city || null,
    in_stock: qty > 0,
    source: hasStore ? 'city-store' : 'warehouse',
  };
}

function citySummaries(stores) {
  const map = new Map();
  for (const store of stores || []) {
    const city = String(store.city || '').trim();
    if (!city) continue;
    if (!map.has(city)) {
      map.set(city, { city, store_count: 0, home_eye_test: false });
    }
    const row = map.get(city);
    row.store_count += 1;
    if (store.home_eye_test) row.home_eye_test = true;
  }
  return [...map.values()].sort((a, b) => a.city.localeCompare(b.city));
}

function inferStyleVibes(product = {}) {
  const vibes = new Set(Array.isArray(product.style_vibes) ? product.style_vibes.filter(Boolean) : []);
  if (vibes.size) return [...vibes];

  const shape = String(product.frame_shape || '').toLowerCase();
  const rim = String(product.rim_type || '').toLowerCase();
  const material = String(product.frame_material || '').toLowerCase();
  const color = String(product.frame_color || '').toLowerCase();
  const brand = String(product.brand_name || '').toLowerCase();
  const collection = String(product.collection || product.product_name || '').toLowerCase();
  const blob = `${shape} ${rim} ${material} ${color} ${brand} ${collection}`;

  if (/rimless|metal|gunmetal|stainless|titanium/.test(blob)) {
    vibes.add('Executive');
    vibes.add('Minimalist');
  }
  if (/transparent|crystal|clear|pastel|pink|lilac|mint|peach/.test(blob)) {
    vibes.add('Pastel Transparent');
  }
  if (/tr90|hustlr|air|sport|flex|rubber/.test(blob)) {
    vibes.add('Sporty Light');
  }
  if (/tortoise|round|clubmaster|vintage|havana/.test(blob)) {
    vibes.add('Retro Classic');
  }
  if (/cat eye|geometric|bold|red|burgundy|bright|neon/.test(blob)) {
    vibes.add('Bold Statement');
  }
  if (!vibes.size) vibes.add('Minimalist');
  return [...vibes];
}

module.exports = {
  METROS,
  hash32,
  isMetro,
  slaForCity,
  normalizeStore,
  normalizeStockRow,
  stockCoversCatalog,
  deriveStock,
  citySummaries,
  inferStyleVibes,
  isActiveStatus,
};
