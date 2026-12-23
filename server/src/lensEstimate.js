'use strict';

function maxAbsSph(rx) {
  if (!rx || rx.unknown || rx.pending_home_test) return 0;
  return Math.max(Math.abs(Number(rx.od?.sph || 0)), Math.abs(Number(rx.os?.sph || 0)));
}

function hasCylinder(rx) {
  if (!rx || rx.unknown || rx.pending_home_test) return false;
  return Math.abs(Number(rx.od?.cyl || 0)) > 0 || Math.abs(Number(rx.os?.cyl || 0)) > 0;
}

function estimateLensPrice({ lensType, prescription } = {}) {
  if (lensType === 'polarised') return 1500;
  if (lensType === 'high-index') return 2500;
  if (maxAbsSph(prescription) >= 4) return 2500;
  if (hasCylinder(prescription)) return 1200;
  if (lensType === 'blue-cut') return 600;
  if (lensType === 'anti-glare') return 800;
  if (lensType === 'zero-power') return 0;
  if (prescription && !prescription.unknown && !prescription.pending_home_test) {
    const sph = maxAbsSph(prescription);
    if (sph === 0 && !hasCylinder(prescription)) return lensType === 'blue-cut' ? 600 : 0;
    return 800;
  }
  return 0;
}

module.exports = { estimateLensPrice, maxAbsSph, hasCylinder };
