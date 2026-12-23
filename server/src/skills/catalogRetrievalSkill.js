'use strict';

const { stockFor } = require('../catalog');
const { isExactFit, fitDelta, fitBadge, recommendedShapes } = require('../harmony');
const { productMatchesColor, colorMatchScore } = require('../colors');
const { estimateLensPrice } = require('../lensEstimate');

function isSunglass(product) {
  const blob = [
    product.product_type,
    product.category,
    product.classification,
    product.frame_type,
    product.product_name,
    product.collection,
  ].join(' ').toLowerCase();
  return /sunglass|sun glass|\bshades\b/.test(blob);
}

function wantsSunglasses(intent = {}) {
  const text = `${intent.raw || ''} ${intent.normalized || ''}`.toLowerCase();
  return intent.lensType === 'polarised' || /sunglass|shades|polarised|polarized/.test(text);
}

function matchesDimensions(product, dims) {
  if (!dims) return true;
  return (
    Number(product.lens_width_mm) === Number(dims.lens_width_mm)
    && Number(product.bridge_mm) === Number(dims.bridge_mm)
    && Number(product.temple_length_mm) === Number(dims.temple_length_mm)
  );
}

function scoreProduct(product, { face, shapes, intent, vibe, city, catalog, budget, lensPrice, color }) {
  const reasons = [];
  let score = 0;
  if (!wantsSunglasses(intent) && isSunglass(product)) return null;
  if (face) {
    const delta = Math.abs(fitDelta(product.frame_width_mm, face.face_width_mm));
    if (!isExactFit(product.frame_width_mm, face.face_width_mm)) return null;
    score += 40 - delta * 4;
    reasons.push(fitBadge(product.frame_width_mm, face.face_width_mm));
    if (shapes.includes(product.frame_shape)) {
      score += 18;
      reasons.push(`harmony:${product.frame_shape}`);
    } else if (face.face_shape !== 'Oval') {
      score -= 6;
    }
  }
  if (intent.shape && String(product.frame_shape).toLowerCase() !== intent.shape.toLowerCase()) return null;
  if (intent.shape) score += 12;
  if (!matchesDimensions(product, intent.dimensions)) return null;
  if (intent.dimensions) score += 25;
  const total = Number(product.price) + Number(lensPrice || 0);
  if (budget && total > budget) return null;
  if (budget) score += 8;
  if (vibe && Array.isArray(product.style_vibes) && product.style_vibes.includes(vibe)) {
    score += 10;
    reasons.push(`vibe:${vibe}`);
  }
  if (color) {
    const colorScore = colorMatchScore(product, color);
    if (!colorScore) return null;
    score += colorScore;
    reasons.push(`color:${color}:${colorScore}`);
  }
  const stock = stockFor(catalog, product.product_id, city);
  if (city && !stock.in_stock) return null;
  if (intent.deadline_days != null && stock.delivery_sla_days != null && stock.delivery_sla_days > intent.deadline_days) {
    return null;
  }
  if (stock.in_stock) score += 6;
  if (intent.productHint && String(product.product_id).toUpperCase() === intent.productHint.toUpperCase()) score += 50;

  return {
    ...product,
    score,
    fit_delta_mm: face ? fitDelta(product.frame_width_mm, face.face_width_mm) : null,
    fit_badge: face ? fitBadge(product.frame_width_mm, face.face_width_mm) : null,
    estimated_lens_price: lensPrice,
    estimated_total: total,
    stock,
    reasons,
  };
}

function collect(catalog, opts) {
  const scored = [];
  for (const product of catalog.products) {
    const row = scoreProduct(product, opts);
    if (row) scored.push(row);
  }
  scored.sort((a, b) => b.score - a.score || a.estimated_total - b.estimated_total);
  return scored;
}

function diagnoseEmpty(catalog, opts) {
  const { face, intent, city, budget, lensPrice, color } = opts;
  let pool = catalog.products.slice();
  const steps = [];

  if (face) {
    const next = pool.filter((p) => isExactFit(p.frame_width_mm, face.face_width_mm));
    steps.push({ key: 'fit_window', before: pool.length, after: next.length });
    pool = next;
  }
  if (intent.shape) {
    const next = pool.filter((p) => String(p.frame_shape).toLowerCase() === intent.shape.toLowerCase());
    steps.push({ key: 'shape', before: pool.length, after: next.length });
    pool = next;
  }
  if (color) {
    const next = pool.filter((p) => productMatchesColor(p, color));
    steps.push({ key: 'color', before: pool.length, after: next.length });
    pool = next;
  }
  if (budget) {
    const next = pool.filter((p) => Number(p.price) + Number(lensPrice || 0) <= budget);
    steps.push({ key: 'budget', before: pool.length, after: next.length });
    pool = next;
  }
  if (city) {
    const inStock = pool.filter((p) => stockFor(catalog, p.product_id, city).in_stock);
    steps.push({ key: 'stock', before: pool.length, after: inStock.length });
    if (intent.deadline_days != null) {
      const onTime = inStock.filter((p) => {
        const sla = stockFor(catalog, p.product_id, city).delivery_sla_days;
        return sla == null || sla <= intent.deadline_days;
      });
      steps.push({ key: 'deadline', before: inStock.length, after: onTime.length });
      pool = onTime;
    } else {
      pool = inStock;
    }
  }

  const killer = [...steps].reverse().find((s) => s.before > 0 && s.after === 0) || steps.find((s) => s.after === 0);
  const messages = {
    fit_window: 'No frames sit inside the ±5 mm fit window for this face.',
    shape: 'No remaining frames match the requested shape.',
    color: `No remaining frames match the requested colour${color ? ` (${color})` : ''}.`,
    budget: `No remaining frames fit the ₹${budget} budget${lensPrice ? ' once lens price is included' : ''}.`,
    stock: `Matching frames are out of stock in ${city}.`,
    deadline: `Matching frames in ${city} miss the requested delivery deadline.`,
  };
  return {
    constraint: killer?.key || 'unknown',
    message: messages[killer?.key] || 'No frames matched those constraints.',
    steps,
  };
}

async function catalogRetrievalSkill(input = {}) {
  const started = Date.now();
  const { catalog, face, intent = {}, styleVibe } = input;
  const city = intent.city || input.city || null;
  const budget = intent.budget || input.budget || null;
  const vibe = intent.vibe || styleVibe || null;
  const color = intent.color || input.color || null;
  const shapes = face ? recommendedShapes(face.face_shape) : null;
  const lensPrice = estimateLensPrice({
    lensType: intent.lensType || input.lensType,
    prescription: input.prescription,
  });

  const base = { face, shapes, intent, vibe, city, catalog, budget, color };
  let scored = collect(catalog, { ...base, lensPrice });
  let budgetTradeoff = null;
  if (!scored.length && budget && lensPrice > 0) {
    scored = collect(catalog, { ...base, lensPrice: 0 });
    if (scored.length) {
      budgetTradeoff = `No frame + lens package fits ₹${budget}. Showing frames whose price alone is within budget; adding lenses may exceed it.`;
    }
  }
  if (!scored.length && color) {
    scored = collect(catalog, { ...base, lensPrice, color: null });
  }

  const top = scored.slice(0, 8);
  const empty = top.length ? null : diagnoseEmpty(catalog, { ...base, lensPrice });
  return {
    skill: 'catalogRetrievalSkill',
    ok: true,
    model_tier: 'deterministic',
    latency_ms: Date.now() - started,
    cost_inr: 0.01,
    output: {
      count: top.length,
      candidates: top,
      budget_tradeoff: budgetTradeoff,
      empty_reason: empty,
      estimated_lens_price: lensPrice,
      filters: {
        city,
        budget,
        vibe,
        color,
        shape: intent.shape || null,
        deadline_days: intent.deadline_days ?? null,
        lens_price: lensPrice,
      },
    },
  };
}

module.exports = { catalogRetrievalSkill };
