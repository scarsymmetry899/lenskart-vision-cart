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

function fitStatusLabel(delta) {
  const abs = Math.abs(delta);
  const signed = delta > 0 ? `+${delta}mm` : `${delta}mm`;
  if (abs <= 2) return delta === 0 ? '0mm Exact Fit' : `${signed} Exact Fit`;
  if (abs <= 5) return `${signed} In Fit Window`;
  return `${signed} Outside ±5mm Fit`;
}

function fitBadge(frameWidthMm, faceWidthMm) {
  const delta = fitDelta(frameWidthMm, faceWidthMm);
  return `${frameWidthMm} mm frame on ${faceWidthMm} mm face · ${fitStatusLabel(delta)}`;
}

module.exports = { HARMONY, sizeBand, recommendedShapes, fitDelta, isExactFit, fitBadge, fitStatusLabel };
