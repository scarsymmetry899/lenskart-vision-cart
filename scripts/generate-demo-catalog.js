#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

const shapes = ['Rectangle', 'Square', 'Round', 'Oval', 'Aviator', 'Cat Eye', 'Clubmaster', 'Geometric'];
const rims = ['Full Rim', 'Half Rim', 'Rimless'];
const materials = ['Acetate', 'Metal', 'TR90', 'Titanium', 'Stainless Steel'];
const colors = ['Black', 'Tortoise', 'Gunmetal', 'Gold', 'Navy', 'Crystal', 'Rose Gold', 'Olive', 'Burgundy', 'Transparent'];
const brands = ['Vincent Chase', 'John Jacobs', 'Lenskart Air', 'Hooper', 'OJOS', 'Lenskart STUDIO'];
const vibesByShape = {
  Rectangle: ['Executive', 'Minimalist'],
  Square: ['Bold Statement', 'Executive'],
  Round: ['Retro Classic', 'Pastel Transparent'],
  Oval: ['Minimalist', 'Retro Classic'],
  Aviator: ['Sporty Light', 'Retro Classic'],
  'Cat Eye': ['Bold Statement', 'Retro Classic'],
  Clubmaster: ['Retro Classic', 'Executive'],
  Geometric: ['Bold Statement', 'Minimalist'],
};

const widths = [
  122, 124, 126, 128, 129, 130, 131, 132, 133, 134,
  135, 135, 136, 136, 137, 138, 138, 139, 139, 140,
  140, 141, 141, 142, 142, 143, 144, 144, 145, 146,
  147, 148, 127, 133, 137, 140, 143, 125, 131, 139,
];

const products = [];
for (let i = 0; i < 40; i += 1) {
  const shape = shapes[i % shapes.length];
  const brand = brands[i % brands.length];
  const width = widths[i];
  const lens = Math.round((width - 18) / 2);
  const bridge = width - lens * 2;
  const temple = 135 + (i % 8);
  const size = width < 130 ? 'Narrow' : width <= 140 ? 'Medium' : 'Wide';
  const priceBase = [1299, 1499, 1799, 1999, 2499, 2999, 3499, 3999, 4499, 4999][i % 10];
  const tunedPrice = i === 16 ? 1899 : i === 24 ? 1299 : priceBase;
  const rim = i % 11 === 0 ? 'Rimless' : rims[i % 3];
  const id = `LK${String(i + 1).padStart(3, '0')}`;
  products.push({
    product_id: id,
    product_name: `${brand} ${shape} ${colors[i % colors.length]} ${id}`,
    brand_name: brand,
    frame_shape: shape,
    rim_type: rim,
    frame_material: materials[i % materials.length],
    frame_color: i === 24 ? 'Black' : colors[i % colors.length],
    frame_size: size,
    lens_width_mm: lens,
    bridge_mm: bridge,
    temple_length_mm: temple,
    frame_width_mm: width,
    price: tunedPrice,
    image_url: `/api/frames/${id}.svg`,
    side_image_url: `/api/frames/${id}-side.svg`,
    style_vibes: vibesByShape[shape],
    weight_g: 14 + (i % 12),
  });
}

const stores = [
  { store_id: 'ST-MUM', city: 'Mumbai', pincode: '400001', name: 'Lenskart Fort Flagship', delivery_sla_days: 1, home_eye_test: true, home_eye_test_fee: 99 },
  { store_id: 'ST-DEL', city: 'Delhi', pincode: '110001', name: 'Lenskart Connaught Place', delivery_sla_days: 1, home_eye_test: true, home_eye_test_fee: 99 },
  { store_id: 'ST-BLR', city: 'Bengaluru', pincode: '560001', name: 'Lenskart MG Road', delivery_sla_days: 1, home_eye_test: true, home_eye_test_fee: 99 },
  { store_id: 'ST-HYD', city: 'Hyderabad', pincode: '500001', name: 'Lenskart Banjara Hills', delivery_sla_days: 2, home_eye_test: true, home_eye_test_fee: 99 },
  { store_id: 'ST-CHE', city: 'Chennai', pincode: '600001', name: 'Lenskart T Nagar', delivery_sla_days: 2, home_eye_test: true, home_eye_test_fee: 99 },
  { store_id: 'ST-PUN', city: 'Pune', pincode: '411001', name: 'Lenskart FC Road', delivery_sla_days: 2, home_eye_test: true, home_eye_test_fee: 99 },
  { store_id: 'ST-KOL', city: 'Kolkata', pincode: '700001', name: 'Lenskart Park Street', delivery_sla_days: 3, home_eye_test: true, home_eye_test_fee: 99 },
  { store_id: 'ST-AMD', city: 'Ahmedabad', pincode: '380001', name: 'Lenskart CG Road', delivery_sla_days: 2, home_eye_test: true, home_eye_test_fee: 99 },
];

const stock = [];
for (const product of products) {
  for (const store of stores) {
    const n = Number(product.product_id.slice(2));
    let qty = 3 + ((n + store.city.length) % 6);
    if (n % 9 === 0 && store.city === 'Kolkata') qty = 0;
    if (n % 13 === 0 && store.city === 'Ahmedabad') qty = 0;
    if (n === 7 && store.city === 'Pune') qty = 0;
    stock.push({
      product_id: product.product_id,
      store_id: store.store_id,
      city: store.city,
      qty,
      delivery_sla_days: store.delivery_sla_days,
    });
  }
}

const face_profiles = [
  {
    id: 'preset-wide-square',
    label: 'Wide Square 142mm',
    face_shape: 'Square',
    face_width_mm: 142,
    pd_mm: 66,
    recommended_size_band: 'Wide',
    portrait: 'wide-square',
  },
  {
    id: 'preset-medium-oval',
    label: 'Medium Oval 135mm',
    face_shape: 'Oval',
    face_width_mm: 135,
    pd_mm: 62,
    recommended_size_band: 'Medium',
    portrait: 'medium-oval',
  },
  {
    id: 'preset-narrow-heart',
    label: 'Narrow Heart 126mm',
    face_shape: 'Heart',
    face_width_mm: 126,
    pd_mm: 58,
    recommended_size_band: 'Narrow',
    portrait: 'narrow-heart',
  },
  {
    id: 'preset-oblong',
    label: 'Oblong 139mm',
    face_shape: 'Oblong',
    face_width_mm: 139,
    pd_mm: 64,
    recommended_size_band: 'Medium',
    portrait: 'oblong',
  },
];

const catalog = {
  generated_at: '2026-12-23T00:00:00.000Z',
  currency: 'INR',
  products,
  stores,
  stock,
  face_profiles,
  lens_packages: [
    { id: 'zero-power-blu', name: 'Zero Power Blu', price: 0, notes: 'Plano blue-cut, included' },
    { id: 'sv-antiglare', name: 'Single Vision Anti-Glare', price: 800, notes: 'Standard single vision' },
    { id: 'astig-cyl', name: 'Astigmatism Cylinder', price: 1200, notes: 'For CYL ≠ 0' },
    { id: 'high-index-167', name: 'High-Index 1.67', price: 2500, notes: 'For |SPH| >= 4.0' },
    { id: 'polarised', name: 'Polarised Sun', price: 1500, notes: 'Polarised tint' },
    { id: 'blue-cut', name: 'Blue-Cut Comfort', price: 600, notes: 'Screen blue-cut upgrade' },
  ],
};

const out = path.join(__dirname, '..', 'data', 'demo_catalog.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(catalog, null, 2));
console.log(`Wrote ${products.length} products to ${out}`);
