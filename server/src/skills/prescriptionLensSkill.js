'use strict';

const { RX_EXPIRY_MONTHS, HIGH_POWER_SPH } = require('../config');

function monthsBetween(isoDate, now = new Date()) {
  if (!isoDate) return Infinity;
  const then = new Date(isoDate);
  if (Number.isNaN(then.getTime())) return Infinity;
  return (now.getFullYear() - then.getFullYear()) * 12 + (now.getMonth() - then.getMonth());
}

function maxAbsSph(rx) {
  if (!rx) return 0;
  return Math.max(Math.abs(Number(rx.od?.sph || 0)), Math.abs(Number(rx.os?.sph || 0)));
}

function hasCylinder(rx) {
  if (!rx) return false;
  return Math.abs(Number(rx.od?.cyl || 0)) > 0 || Math.abs(Number(rx.os?.cyl || 0)) > 0;
}

function validateRx(rx) {
  if (!rx) return { ok: false, reason: 'RX_MISSING' };
  for (const eye of ['od', 'os']) {
    const sph = Number(rx[eye]?.sph);
    const cyl = Number(rx[eye]?.cyl || 0);
    const axis = Number(rx[eye]?.axis || 0);
    if (Number.isNaN(sph) || sph < -20 || sph > 20) return { ok: false, reason: 'RX_SPH_BOUNDS' };
    if (Number.isNaN(cyl) || cyl < -6 || cyl > 6) return { ok: false, reason: 'RX_CYL_BOUNDS' };
    if (cyl !== 0 && (axis < 1 || axis > 180)) return { ok: false, reason: 'RX_AXIS_BOUNDS' };
  }
  if (rx.pd != null && (rx.pd < 48 || rx.pd > 78)) return { ok: false, reason: 'RX_PD_BOUNDS' };
  return { ok: true, reason: null };
}

function selectPackage(rx, lensType, frame) {
  if (lensType === 'polarised') {
    return { id: 'polarised', name: 'Polarised Sun', price: 1500 };
  }
  if (!rx || (Number(rx.od?.sph || 0) === 0 && Number(rx.os?.sph || 0) === 0 && !hasCylinder(rx))) {
    if (lensType === 'blue-cut' || lensType === 'zero-power' || !lensType) {
      return { id: 'zero-power-blu', name: 'Zero Power Blu', price: 0 };
    }
  }
  if (maxAbsSph(rx) >= HIGH_POWER_SPH || lensType === 'high-index') {
    return {
      id: 'high-index-167',
      name: 'High-Index 1.67',
      price: 2500,
      rimless_warning: frame?.rim_type === 'Rimless',
    };
  }
  if (hasCylinder(rx)) {
    return { id: 'astig-cyl', name: 'Astigmatism Cylinder', price: 1200 };
  }
  if (lensType === 'blue-cut') {
    return { id: 'blue-cut', name: 'Blue-Cut Comfort', price: 600 };
  }
  return { id: 'sv-antiglare', name: 'Single Vision Anti-Glare', price: 800 };
}

async function prescriptionLensSkill(input = {}) {
  const started = Date.now();
  const rx = input.prescription || null;
  const expired = rx ? monthsBetween(rx.issued_on) > RX_EXPIRY_MONTHS : true;
  const missing = !rx || input.unknownPower;
  const validation = missing ? { ok: false, reason: 'RX_MISSING' } : validateRx(rx);
  const lens = missing || expired || !validation.ok
    ? null
    : selectPackage(rx, input.lensType, input.frame);
  const framePrice = Number(input.frame?.price || 0);
  const lensPrice = Number(lens?.price || 0);
  return {
    skill: 'prescriptionLensSkill',
    ok: validation.ok && !expired && !missing,
    model_tier: 'deterministic',
    latency_ms: Date.now() - started,
    cost_inr: 0.01,
    output: {
      missing,
      expired,
      validation,
      lens,
      pricing: lens
        ? {
            frame: framePrice,
            lens: lensPrice,
            total: framePrice + lensPrice,
            surprise_fees: 0,
            currency: 'INR',
          }
        : null,
      needs_home_eye_test: missing || expired,
    },
  };
}

module.exports = { prescriptionLensSkill, validateRx, selectPackage, monthsBetween };
