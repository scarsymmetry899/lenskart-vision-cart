'use strict';

const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');

module.exports = {
  ROOT,
  PORT: Number(process.env.PORT || 3000),
  DEMO_CATALOG: path.join(ROOT, 'data', 'demo_catalog.json'),
  get LOCAL_DATA_DIR() {
    return process.env.FITCART_LOCAL_DATA_DIR || path.join(ROOT, 'data', 'local');
  },
  EVAL_CASES: path.join(ROOT, 'server', 'evals', 'eval_cases.json'),
  FIT_WINDOW_MM: 5,
  RX_EXPIRY_MONTHS: 12,
  HIGH_POWER_SPH: 4.0,
  HOME_EYE_TEST_FEE: 99,
  GEMINI_MODEL: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
  GEMINI_FALLBACK_MODEL: process.env.GEMINI_FALLBACK_MODEL || 'gemini-2.5-flash-lite',
  COST_DETERMINISTIC_INR: 0.01,
  COST_GEMINI_INR: 0.05,
};
