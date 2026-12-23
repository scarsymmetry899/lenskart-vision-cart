'use strict';

const { stockFor } = require('../catalog');
const { isExactFit, fitDelta, fitBadge, recommendedShapes } = require('../harmony');

function matchesDimensions(product, dims) {
  if (!dims) return true;
  return (
    Number(product.lens_width_mm) === Number(dims.lens_width_mm)
    && Number(product.bridge_mm) === Number(dims.bridge_mm)
    && Number(product.temple_length_mm) === Number(dims.temple_length_mm)
  );
}

async function catalogRetrievalSkill(input = {}) {
  const started = Date.now();
  const { catalog, face, intent = {}, styleVibe } = input;
  const city = intent.city || input.city || null;
  const budget = intent.budget || input.budget || null;
  const vibe = intent.vibe || styleVibe || null;
  const shapes = face ? recommendedShapes(face.face_shape) : null;

  const scored = [];
  for (const product of catalog.products) {
    const reasons = [];
    let score = 0;
    if (face) {
      const delta = Math.abs(fitDelta(product.frame_width_mm, face.face_width_mm));
      if (!isExactFit(product.frame_width_mm, face.face_width_mm)) {
        continue;
      }
      score += 40 - delta * 4;
      reasons.push(fitBadge(product.frame_width_mm, face.face_width_mm));
      if (shapes.includes(product.frame_shape)) {
        score += 18;
        reasons.push(`harmony:${product.frame_shape}`);
      } else if (face.face_shape !== 'Oval') {
        score -= 6;
      }
    }
    if (intent.shape && product.frame_shape.toLowerCase() !== intent.shape.toLowerCase()) continue;
    if (intent.shape) score += 12;
    if (!matchesDimensions(product, intent.dimensions)) continue;
    if (intent.dimensions) score += 25;
    if (budget && product.price > budget) continue;
    if (budget) score += 8;
    if (vibe && Array.isArray(product.style_vibes) && product.style_vibes.includes(vibe)) {
      score += 10;
      reasons.push(`vibe:${vibe}`);
    }
    const stock = stockFor(catalog, product.product_id, city);
    if (city && !stock.in_stock) continue;
    if (intent.deadline_days != null && stock.delivery_sla_days != null && stock.delivery_sla_days > intent.deadline_days) {
      continue;
    }
    if (stock.in_stock) score += 6;
    if (intent.productHint && product.product_id.toUpperCase() === intent.productHint.toUpperCase()) score += 50;

    scored.push({
      ...product,
      score,
      fit_delta_mm: face ? fitDelta(product.frame_width_mm, face.face_width_mm) : null,
      fit_badge: face ? fitBadge(product.frame_width_mm, face.face_width_mm) : null,
      stock,
      reasons,
    });
  }

  scored.sort((a, b) => b.score - a.score || a.price - b.price);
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
      filters: { city, budget, vibe, shape: intent.shape || null, deadline_days: intent.deadline_days ?? null },
    },
  };
}

module.exports = { catalogRetrievalSkill };
