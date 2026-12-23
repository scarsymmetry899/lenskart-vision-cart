export function fitStatus(delta) {
  if (delta == null || Number.isNaN(Number(delta))) {
    return { tone: 'pending', label: 'Fit pending', signed: '' };
  }
  const value = Number(delta);
  const abs = Math.abs(value);
  const signed = value > 0 ? `+${value}mm` : `${value}mm`;
  if (abs <= 2) {
    return {
      tone: 'exact',
      signed: value === 0 ? '0mm' : signed,
      label: value === 0 ? '0mm Exact Fit' : `${signed} Exact Fit`,
    };
  }
  if (abs <= 5) {
    return { tone: 'window', signed, label: `${signed} In Fit Window` };
  }
  return { tone: 'outside', signed, label: `${signed} Outside ±5mm Fit` };
}

export function stageFitLabel(frameWidthMm, faceWidthMm) {
  if (frameWidthMm == null || faceWidthMm == null) return 'Scan or pick a preset to unlock true-size fit';
  const status = fitStatus(Number(frameWidthMm) - Number(faceWidthMm));
  return `${frameWidthMm}mm frame · ${status.label}`;
}

export function cardFitLabel(frameWidthMm, delta) {
  if (frameWidthMm == null) return 'Fit pending';
  if (delta == null) return `${frameWidthMm}mm · fit`;
  return `${frameWidthMm}mm · ${fitStatus(delta).label}`;
}

export function fitToneClass(tone) {
  if (tone === 'exact') return 'badge-verified';
  if (tone === 'window') return 'inline-flex rounded-full bg-cyan/10 px-2.5 py-1 text-xs font-semibold text-cyan';
  if (tone === 'outside') return 'inline-flex rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800';
  return 'inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600';
}
