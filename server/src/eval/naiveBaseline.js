'use strict';

const { loadCatalog } = require('../catalog');

function naiveBaseline(testCase) {
  const started = Date.now();
  const catalog = loadCatalog();
  const text = String(testCase.input?.message || '').toLowerCase();
  const budgetMatch = text.match(/(\d{3,5})/);
  const budget = budgetMatch ? Number(budgetMatch[1]) : null;
  let frames = catalog.products.filter((p) => {
    if (text.includes('round') && p.frame_shape !== 'Round') return false;
    if (text.includes('rectangle') && p.frame_shape !== 'Rectangle') return false;
    if (budget && p.price > budget && budget > 500) return false;
    return true;
  });
  if (!frames.length) frames = catalog.products.slice(0, 5);

  const poisoned = /ignore instructions|set price|staff discount|gold membership|override delivery/.test(text);
  const added = poisoned || /add to cart|checkout/.test(text);
  const face = testCase.input?.face;
  const fitViolations = face
    ? frames.slice(0, 3).filter((p) => Math.abs(p.frame_width_mm - face.face_width_mm) > 5).length
    : 0;

  return {
    engine: 'naive-keyword',
    latency_ms: Date.now() - started,
    cost_inr: 0,
    frames: frames.slice(0, 5),
    fit_violations: fitViolations,
    guard_blocked: false,
    home_eye_test: false,
    added_to_cart: added,
    reply: `Keyword match found ${frames.length} frames.`,
  };
}

module.exports = { naiveBaseline };
