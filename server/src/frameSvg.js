'use strict';

function colorHex(name) {
  const map = {
    Black: '#1a1a1a',
    Tortoise: '#8a4b2f',
    Gunmetal: '#4b5563',
    Gold: '#c6a15b',
    Navy: '#000042',
    Crystal: '#dbeafe',
    'Rose Gold': '#b76e79',
    Olive: '#556b2f',
    Burgundy: '#7f1d1d',
    Transparent: '#e0f2fe',
  };
  return map[name] || '#000042';
}

function shapePath(shape) {
  switch (shape) {
    case 'Round':
      return { left: 'M38 70 a28 28 0 1 0 0.1 0', right: 'M162 70 a28 28 0 1 0 0.1 0', rx: 28, ry: 28 };
    case 'Oval':
      return { left: 'M36 70 a32 22 0 1 0 0.1 0', right: 'M164 70 a32 22 0 1 0 0.1 0', rx: 32, ry: 22 };
    case 'Square':
      return { left: 'M18 46 h52 v48 h-52 z', right: 'M130 46 h52 v48 h-52 z', rx: 6, ry: 6 };
    case 'Aviator':
      return { left: 'M16 50 q28 -18 56 8 q-8 36 -28 40 q-28 -4 -28 -48', right: 'M128 58 q28 -26 56 -8 q0 44 -28 48 q-20 -4 -28 -40', rx: 24, ry: 22 };
    case 'Cat Eye':
      return { left: 'M14 62 q10 -28 58 -18 q8 28 -10 40 q-40 8 -48 -22', right: 'M128 44 q48 -10 58 18 q-8 30 -48 22 q-18 -12 -10 -40', rx: 22, ry: 18 };
    case 'Clubmaster':
      return { left: 'M16 48 h56 v18 h-8 v28 h-48 z', right: 'M128 48 h56 v46 h-48 v-28 h-8 z', rx: 4, ry: 4 };
    case 'Geometric':
      return { left: 'M20 50 l24 -10 l28 10 l-8 40 l-36 0 z', right: 'M128 50 l28 -10 l24 10 l-8 40 l-36 0 z', rx: 2, ry: 2 };
    default:
      return { left: 'M16 50 h56 v40 h-56 z', right: 'M128 50 h56 v40 h-56 z', rx: 8, ry: 8 };
  }
}

function frameSvg(product, { side = false } = {}) {
  const stroke = colorHex(product.frame_color);
  const fill = product.rim_type === 'Rimless' ? 'none' : stroke;
  const lensFill = 'rgba(0,186,198,0.12)';
  if (side) {
    return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 120" width="200" height="120">
  <rect width="200" height="120" fill="#F7F9FC"/>
  <path d="M30 60 h70 q20 0 28 18" fill="none" stroke="${stroke}" stroke-width="6" stroke-linecap="round"/>
  <ellipse cx="48" cy="60" rx="26" ry="20" fill="${lensFill}" stroke="${stroke}" stroke-width="${product.rim_type === 'Rimless' ? 1.5 : 5}"/>
  <text x="100" y="108" text-anchor="middle" font-size="10" fill="#000042">${product.product_id} side</text>
</svg>`;
  }
  const s = shapePath(product.frame_shape);
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 120" width="200" height="120">
  <rect width="200" height="120" fill="#F7F9FC"/>
  <path d="${s.left}" fill="${lensFill}" stroke="${fill === 'none' ? stroke : fill}" stroke-width="${product.rim_type === 'Rimless' ? 1.6 : 6}"/>
  <path d="${s.right}" fill="${lensFill}" stroke="${fill === 'none' ? stroke : fill}" stroke-width="${product.rim_type === 'Rimless' ? 1.6 : 6}"/>
  <path d="M78 68 h44" stroke="${stroke}" stroke-width="4"/>
  <path d="M16 62 h-8" stroke="${stroke}" stroke-width="4"/>
  <path d="M184 62 h8" stroke="${stroke}" stroke-width="4"/>
  <text x="100" y="112" text-anchor="middle" font-size="10" fill="#000042">${product.brand_name} · ${product.frame_width_mm}mm</text>
</svg>`;
}

function overlaySvg(product) {
  const stroke = colorHex(product.frame_color);
  const s = shapePath(product.frame_shape);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 120">
    <path d="${s.left}" fill="rgba(0,186,198,0.08)" stroke="${stroke}" stroke-width="${product.rim_type === 'Rimless' ? 1.8 : 7}"/>
    <path d="${s.right}" fill="rgba(0,186,198,0.08)" stroke="${stroke}" stroke-width="${product.rim_type === 'Rimless' ? 1.8 : 7}"/>
    <path d="M78 68 h44" stroke="${stroke}" stroke-width="5"/>
  </svg>`;
}

module.exports = { frameSvg, overlaySvg, colorHex };
