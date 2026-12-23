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
  return colorMatchScore(product, requested) > 0;
}

function colorMatchScore(product, requested) {
  if (!requested) return 0;
  const want = canonicalizeColor(requested);
  const aliases = COLOR_ALIASES[want] || [want];
  const frameColor = String(product.frame_color || '').toLowerCase().trim();
  const name = String(product.product_name || '').toLowerCase();
  if (want === 'gold' && (frameColor.includes('rose gold') || name.includes('rose gold'))) return 0;

  if (aliases.some((alias) => frameColor === alias)) return 40;

  const otherColorWords = ['grey', 'gray', 'transparent', 'crystal', 'blue', 'gold', 'brown', 'tortoise', 'gunmetal', 'green', 'red', 'pink'];
  const hasWantInFrame = aliases.some((alias) => frameColor.includes(alias));
  const hasOther = otherColorWords.some((word) => word !== want && frameColor.includes(word) && !(want === 'black' && word === 'gold' && frameColor.includes('rose gold')));
  if (hasWantInFrame && hasOther) return 12;
  if (hasWantInFrame) return 28;
  if (aliases.some((alias) => name.includes(alias))) return 18;
  return 0;
}

module.exports = { COLOR_ALIASES, canonicalizeColor, parseColor, productMatchesColor, colorMatchScore };
