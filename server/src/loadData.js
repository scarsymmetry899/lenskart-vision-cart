#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const config = require('./config');
const { normalizeStore, normalizeStockRow, inferStyleVibes } = require('./inventory');

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i];
    if (key.startsWith('--')) {
      out[key.slice(2)] = argv[i + 1];
      i += 1;
    }
  }
  return out;
}

function parseCsv(text) {
  const lines = String(text).replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
  if (!lines.length) return [];
  const headers = splitCsvLine(lines[0]).map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const cols = splitCsvLine(line);
    const row = {};
    headers.forEach((h, idx) => {
      row[h] = cols[idx] != null ? cols[idx].trim() : '';
    });
    return row;
  });
}

function splitCsvLine(line) {
  const out = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        quoted = !quoted;
      }
    } else if (ch === ',' && !quoted) {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function coerceProduct(row) {
  const num = (k) => (row[k] === '' || row[k] == null ? null : Number(row[k]));
  return {
    product_id: row.product_id,
    product_name: row.product_name,
    brand_name: row.brand_name,
    frame_shape: row.frame_shape,
    rim_type: row.rim_type,
    frame_material: row.frame_material,
    frame_color: row.frame_color,
    frame_size: row.frame_size,
    lens_width_mm: num('lens_width_mm'),
    bridge_mm: num('bridge_mm'),
    temple_length_mm: num('temple_length_mm'),
    frame_width_mm: num('frame_width_mm'),
    price: num('price'),
    image_url: row.image_url || `/api/frames/${row.product_id}.svg`,
    side_image_url: row.side_image_url || `/api/frames/${row.product_id}-side.svg`,
    collection: row.collection || '',
    style_vibes: inferStyleVibes({
      ...row,
      style_vibes: row.style_vibes ? String(row.style_vibes).split('|').map((v) => v.trim()).filter(Boolean) : [],
    }),
  };
}

function loadFile(file) {
  if (!file) return null;
  const abs = path.resolve(file);
  if (!fs.existsSync(abs)) {
    throw new Error(`File not found: ${abs}`);
  }
  const raw = fs.readFileSync(abs, 'utf8');
  if (abs.endsWith('.json')) return JSON.parse(raw);
  return parseCsv(raw);
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const LOCAL_DATA_DIR = config.LOCAL_DATA_DIR;
  fs.mkdirSync(LOCAL_DATA_DIR, { recursive: true });
  const summary = {};

  if (args.catalog) {
    const rows = loadFile(args.catalog);
    const products = (Array.isArray(rows) ? rows : rows.products).map((r) => (r.product_id ? coerceProduct(r) : r));
    fs.writeFileSync(path.join(LOCAL_DATA_DIR, 'catalog.json'), JSON.stringify({ products }, null, 2));
    summary.catalog = products.length;
  }
  if (args.stores) {
    const rows = loadFile(args.stores);
    const stores = (Array.isArray(rows) ? rows : rows.stores).map(normalizeStore);
    fs.writeFileSync(path.join(LOCAL_DATA_DIR, 'stores.json'), JSON.stringify({ stores }, null, 2));
    summary.stores = stores.length;
  }
  if (args.stock) {
    const rows = loadFile(args.stock);
    const stock = (Array.isArray(rows) ? rows : rows.stock).map(normalizeStockRow);
    fs.writeFileSync(path.join(LOCAL_DATA_DIR, 'stock.json'), JSON.stringify({ stock }, null, 2));
    summary.stock = stock.length;
  } else if (args.catalog) {
    const stockPath = path.join(LOCAL_DATA_DIR, 'stock.json');
    if (fs.existsSync(stockPath)) fs.unlinkSync(stockPath);
    summary.stock = 'derived';
  }
  if (args.customers) {
    const rows = loadFile(args.customers);
    const customers = Array.isArray(rows) ? rows : rows.customers;
    fs.writeFileSync(path.join(LOCAL_DATA_DIR, 'customers.json'), JSON.stringify({ customers }, null, 2));
    summary.customers = customers.length;
  }

  if (!Object.keys(summary).length) {
    console.error('Usage: npm run load-data -- --catalog <path> --stores <path> --stock <path> --customers <path>');
    process.exit(1);
  }
  console.log(JSON.stringify({ ok: true, dest: LOCAL_DATA_DIR, summary }, null, 2));
}

if (require.main === module) {
  try {
    main();
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}

module.exports = { parseCsv, coerceProduct, parseArgs, normalizeStore };
