'use strict';

const HARMONY = {
  Round: ['Square', 'Rectangle', 'Geometric', 'Cat Eye', 'Clubmaster'],
  Square: ['Round', 'Oval', 'Cat Eye', 'Aviator'],
  Oblong: ['Round', 'Aviator', 'Square', 'Clubmaster'],
  Heart: ['Round', 'Oval', 'Aviator', 'Cat Eye'],
  Oval: ['Round', 'Oval', 'Square', 'Rectangle', 'Aviator', 'Cat Eye', 'Clubmaster', 'Geometric'],
};

function sizeBand(faceWidthMm) {
  if (faceWidthMm < 130) return 'Narrow';
  if (faceWidthMm <= 140) return 'Medium';
  return 'Wide';
}

function recommendedShapes(faceShape) {
  return HARMONY[faceShape] || HARMONY.Oval;
}

function fitDelta(frameWidthMm, faceWidthMm) {
  return Number(frameWidthMm) - Number(faceWidthMm);
}

function isExactFit(frameWidthMm, faceWidthMm, windowMm = 5) {
  return Math.abs(fitDelta(frameWidthMm, faceWidthMm)) <= windowMm;
}

function fitBadge(frameWidthMm, faceWidthMm) {
  const delta = fitDelta(frameWidthMm, faceWidthMm);
  const sign = delta > 0 ? `+${delta}` : `${delta}`;
  const label = Math.abs(delta) <= 1 ? 'exact fit' : Math.abs(delta) <= 5 ? 'in window' : 'out of fit';
  return `${frameWidthMm} mm frame on ${faceWidthMm} mm face · ${sign} mm ${label}`;
}

module.exports = { HARMONY, sizeBand, recommendedShapes, fitDelta, isExactFit, fitBadge };
