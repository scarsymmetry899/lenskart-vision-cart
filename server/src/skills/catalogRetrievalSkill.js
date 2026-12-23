'use strict';

const { stockFor } = require('../catalog');
const { isExactFit, fitDelta, fitBadge, recommendedShapes } = require('../harmony');
const { productMatchesColor } = require('../colors');
const { estimateLensPrice } = require('../lensEstimate');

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
    if (!productMatchesColor(product, color)) return null;
    score += 30;
    reasons.push(`color:${color}`);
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
