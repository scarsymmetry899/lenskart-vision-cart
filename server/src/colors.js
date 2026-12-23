'use strict';

const COLOR_ALIASES = {
  black: ['black', 'dark night', 'jet black', 'jet', 'matte black', 'onyx', 'charcoal black'],
  tortoise: ['tortoise', 'havana', 'demi', 'amber'],
  gunmetal: ['gunmetal', 'graphite', 'steel grey', 'steel gray'],
  gold: ['gold', 'golden', 'yellow gold'],
  'rose gold': ['rose gold', 'rosegold', 'pink gold'],
  navy: ['navy', 'midnight blue', 'blue'],
  crystal: ['crystal', 'clear', 'transparent'],
  transparent: ['transparent', 'crystal', 'clear'],
  olive: ['olive', 'green'],
  burgundy: ['burgundy', 'wine', 'maroon'],
  grey: ['grey', 'gray', 'silver'],
  brown: ['brown', 'chocolate', 'tan'],
  red: ['red', 'crimson'],
  pink: ['pink', 'blush'],
};

function canonicalizeColor(value) {
  const text = String(value || '').toLowerCase();
  if (!text) return null;
  if (/\brose gold\b/.test(text)) return 'rose gold';
  for (const [canon, aliases] of Object.entries(COLOR_ALIASES)) {
    if (aliases.some((alias) => text.includes(alias))) return canon;
  }
  return text.trim() || null;
}

function parseColor(text) {
  const raw = String(text || '').toLowerCase().replace(/blue[-\s]?cut/g, ' ');
  if (/\brose gold\b/.test(raw)) return 'rose gold';
  const ordered = [
    'black', 'tortoise', 'gunmetal', 'transparent', 'crystal', 'gold', 'navy',
    'olive', 'burgundy', 'grey', 'brown', 'red', 'pink',
  ];
  for (const canon of ordered) {
    const aliases = COLOR_ALIASES[canon] || [canon];
    if (aliases.some((alias) => new RegExp(`\\b${alias.replace(/\s+/g, '\\s+')}\\b`, 'i').test(raw))) {
      return canon === 'crystal' ? 'transparent' : canon;
    }
  }
  return null;
}

function productMatchesColor(product, requested) {
  if (!requested) return true;
  const want = canonicalizeColor(requested);
  const aliases = COLOR_ALIASES[want] || [want];
  const hay = `${product.frame_color || ''} ${product.product_name || ''}`.toLowerCase();
  if (want === 'gold' && hay.includes('rose gold')) return false;
  return aliases.some((alias) => hay.includes(alias)) || canonicalizeColor(product.frame_color) === want;
}

module.exports = { COLOR_ALIASES, canonicalizeColor, parseColor, productMatchesColor };
