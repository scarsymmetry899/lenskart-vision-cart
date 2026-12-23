'use strict';

const { sizeBand, recommendedShapes, fitBadge, isExactFit, fitDelta } = require('../harmony');

function classifyShape(metrics = {}) {
  if (metrics.face_shape) return metrics.face_shape;
  const ratio = Number(metrics.length_to_width || 1.3);
  const jaw = Number(metrics.jaw_to_forehead || 1);
  if (ratio >= 1.5) return 'Oblong';
  if (jaw < 0.9) return 'Heart';
  if (ratio <= 1.15 && jaw >= 0.98) return 'Square';
  if (ratio <= 1.2) return 'Round';
  return 'Oval';
}

async function faceFitSkill(input = {}) {
  const started = Date.now();
  const src = input.face || input.preset || {};
  const face_width_mm = Number(src.face_width_mm || input.face_width_mm || 135);
  const pd_mm = Number(src.pd_mm || input.pd_mm || Math.round(face_width_mm * 0.46));
  const face_shape = classifyShape(src);
  const output = {
    face_shape,
    face_width_mm,
    pd_mm,
    recommended_size_band: sizeBand(face_width_mm),
    harmony_shapes: recommendedShapes(face_shape),
    source: src.source || input.source || 'preset',
    fit_window_mm: 5,
  };
  return {
    skill: 'faceFitSkill',
    ok: true,
    model_tier: 'deterministic',
    latency_ms: Date.now() - started,
    cost_inr: 0,
    output,
    helpers: { fitBadge, isExactFit, fitDelta },
  };
}

module.exports = { faceFitSkill, classifyShape };
