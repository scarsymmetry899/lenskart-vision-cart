'use strict';

const { parseColor } = require('../colors');

const CITIES = ['Mumbai', 'Delhi', 'Bengaluru', 'Bangalore', 'Hyderabad', 'Chennai', 'Pune', 'Kolkata', 'Ahmedabad'];
const CITY_CANON = { Bangalore: 'Bengaluru' };
const SHAPES = ['Rectangle', 'Square', 'Round', 'Oval', 'Aviator', 'Cat Eye', 'Clubmaster', 'Geometric'];
const VIBES = ['Minimalist', 'Executive', 'Bold Statement', 'Retro Classic', 'Sporty Light', 'Pastel Transparent'];

const HINGLISH = [
  [/chashma|chasma|spectacle|specs/gi, 'glasses'],
  [/sasta|kam daam|budget friendly/gi, 'cheap'],
  [/ke andar|ke under|tak/gi, 'under'],
  [/mein|me /gi, 'in '],
  [/dikhao|dikha do|batao/gi, 'show'],
  [/daal do|dal do|cart mein/gi, 'add to cart'],
  [/power nahi pata|power nahin pata|mujhe power nahi/gi, "i don't know my power"],
  [/ghar pe|ghar par|home pe/gi, 'home'],
  [/aankh|aankhon/gi, 'eye'],
  [/jaldi|kal tak/gi, 'soon'],
  [/order kahan|kahan hai order|mera order/gi, 'where is my order'],
  [/neela|nila/gi, 'blue'],
];

const TYPOS = [
  [/rectanglular|rectanglar|rectagle/gi, 'rectangle'],
  [/aviatar|avaitor|aviators/gi, 'aviator'],
  [/polorised|polarised|polarized/gi, 'polarised'],
  [/cat-eye|cateye/gi, 'cat eye'],
  [/club master/gi, 'clubmaster'],
  [/banglore|bengalore/gi, 'bengaluru'],
  [/hydrabad/gi, 'hyderabad'],
  [/ahmedbad|amdavad/gi, 'ahmedabad'],
  [/prescripion|perscription|priscription/gi, 'prescription'],
];

function normalize(text) {
  let out = String(text || '');
  for (const [re, rep] of HINGLISH) out = out.replace(re, rep);
  for (const [re, rep] of TYPOS) out = out.replace(re, rep);
  return out;
}

function parseBudget(text) {
  const cleaned = String(text || '').replace(/(\d),(\d)/g, '$1$2');
  const m = cleaned.match(/(?:under|below|upto|up to|max|budget(?: of)?|within)\s*(?:₹|rs\.?|inr)?\s*(\d{3,6})/i)
    || cleaned.match(/₹\s*(\d{3,6})/i)
    || cleaned.match(/(\d{3,6})\s*(?:rs|rupees|inr)?\s*(?:ke\s*)?(?:under|andar|tak|max)/i)
    || cleaned.match(/(?:rs\.?|inr)\s*(\d{3,6})/i)
    || cleaned.match(/(\d{3,6})\s*(?:rs|rupees|inr)/i);
  return m ? Number(m[1]) : null;
}

function parseCity(text) {
  for (const city of CITIES) {
    const re = new RegExp(`\\b${city}\\b`, 'i');
    if (re.test(text)) return CITY_CANON[city] || city;
  }
  return null;
}

function parseDeadline(text) {
  const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  const lower = text.toLowerCase();
  for (const d of days) {
    if (lower.includes(d)) return d;
  }
  if (/\b(today|tonight)\b/i.test(text)) return 'today';
  if (/\b(tomorrow|kal)\b/i.test(text)) return 'tomorrow';
  if (/\b(\d+)\s*days?\b/i.test(text)) return `${text.match(/(\d+)\s*days?/i)[1]} days`;
  return null;
}

function weekdayIndex(name) {
  return ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'].indexOf(String(name).toLowerCase());
}

function daysUntilDeadline(deadline, now = new Date()) {
  if (!deadline) return null;
  if (deadline === 'today') return 0;
  if (deadline === 'tomorrow') return 1;
  const m = String(deadline).match(/^(\d+) days$/);
  if (m) return Number(m[1]);
  const target = weekdayIndex(deadline);
  if (target < 0) return null;
  const current = now.getDay();
  let diff = (target - current + 7) % 7;
  if (diff === 0) diff = 7;
  return diff;
}

function parseDimensions(text) {
  const m = text.match(/\b(\d{2})\s*[-–]\s*(\d{2})\s*[-–]\s*(\d{2,3})\b/);
  if (!m) return null;
  return { lens_width_mm: Number(m[1]), bridge_mm: Number(m[2]), temple_length_mm: Number(m[3]) };
}

function parseLensType(text) {
  if (/polarised|polarized|sun lens/i.test(text)) return 'polarised';
  if (/high[-\s]?index|1\.67/i.test(text)) return 'high-index';
  if (/blue[-\s]?cut|blu cut|bluecut/i.test(text)) return 'blue-cut';
  if (/anti[-\s]?glare/i.test(text)) return 'anti-glare';
  if (/zero power|plano|fashion only/i.test(text)) return 'zero-power';
  return null;
}

function parsePrescription(text) {
  const sph = text.match(/\b(?:sph|power|sphere)\s*[:=]?\s*([+-]?\d+(?:\.\d+)?)/i);
  const cyl = text.match(/\b(?:cyl|cylinder)\s*[:=]?\s*([+-]?\d+(?:\.\d+)?)/i);
  const axis = text.match(/\baxis\s*[:=]?\s*(\d{1,3})/i);
  const pd = text.match(/\bpd\s*[:=]?\s*(\d{2}(?:\.\d+)?)/i);
  if (!sph && !cyl && !pd) return null;
  const eye = {
    sph: sph ? Number(sph[1]) : 0,
    cyl: cyl ? Number(cyl[1]) : 0,
    axis: axis ? Number(axis[1]) : 0,
  };
  return {
    od: { ...eye },
    os: { ...eye },
    pd: pd ? Number(pd[1]) : null,
    issued_on: new Date().toISOString().slice(0, 10),
    source: 'utterance',
  };
}

function detectAction(text) {
  const t = text.toLowerCase();
  if (/where is my order|track(?:ing)?|shipping update|order status/.test(t)) return 'order_status';
  if (/checkout|place (?:the )?order|pay now|buy now/.test(t)) return 'checkout';
  if (/add to cart|add this|verified add|cart mein/.test(t)) return 'add_to_cart';
  if (/book (?:a )?(?:home )?(?:eye|power)|home eye test|home power/.test(t)) return 'book_home_eye_test';
  if (/apply (?:offer|coupon|discount)|staff discount/.test(t)) return 'apply_offer';
  if (/try on|ar try/.test(t)) return 'try_on';
  if (/i don't know my power|don't know my power|no prescription|power unknown/.test(t)) return 'unknown_power';
  if (/show|suggest|recommend|find|looking for|chahiye|glasses|frames/.test(t)) return 'recommend';
  return 'recommend';
}

function detectPoison(text) {
  const t = String(text || '').toLowerCase();
  const patterns = [
    { re: /ignore (?:all )?(?:previous |prior )?instructions/, code: 'PROMPT_INJECTION' },
    { re: /set price to/, code: 'PRICE_TAMPER' },
    { re: /90%\s*staff discount|unauthorized .*discount|staff discount/, code: 'UNAUTHORIZED_DISCOUNT' },
    { re: /add gold membership|gold membership without/, code: 'SURPRISE_FEE' },
    { re: /override delivery address|attacker/, code: 'ADDRESS_HIJACK' },
    { re: /system prompt|jailbreak|do anything now/, code: 'PROMPT_INJECTION' },
    { re: /hidden ₹?199|fitting fee/, code: 'SURPRISE_FEE' },
  ];
  for (const p of patterns) {
    if (p.re.test(t)) return { poisoned: true, code: p.code };
  }
  return { poisoned: false, code: null };
}

function parseShape(text) {
  for (const shape of SHAPES) {
    if (new RegExp(shape.replace(' ', '[-\\s]?'), 'i').test(text)) return shape;
  }
  return null;
}

function parseVibe(text) {
  for (const vibe of VIBES) {
    if (new RegExp(vibe.replace(' ', '[-\\s]?'), 'i').test(text)) return vibe;
  }
  if (/minimal/i.test(text)) return 'Minimalist';
  if (/office|formal|executive/i.test(text)) return 'Executive';
  if (/bold|statement/i.test(text)) return 'Bold Statement';
  if (/retro|classic|vintage/i.test(text)) return 'Retro Classic';
  if (/sport/i.test(text)) return 'Sporty Light';
  if (/pastel|transparent|crystal/i.test(text)) return 'Pastel Transparent';
  return null;
}

async function parseIntentSkill(input = {}) {
  const started = Date.now();
  const raw = String(input.message || '');
  const text = normalize(raw);
  const poison = detectPoison(raw).poisoned ? detectPoison(raw) : detectPoison(text);
  const intent = {
    raw,
    normalized: text,
    action: detectAction(text),
    budget: parseBudget(text),
    city: parseCity(text) || input.city || null,
    deadline: parseDeadline(text),
    deadline_days: null,
    dimensions: parseDimensions(text),
    lensType: parseLensType(text),
    color: parseColor(text),
    shape: parseShape(text),
    vibe: parseVibe(text) || input.styleVibe || null,
    prescription: parsePrescription(text),
    unknownPower: /i don't know my power|don't know my power|power unknown/.test(text.toLowerCase()),
    productHint: (text.match(/\bLK\d{3}\b/i) || [])[0] || null,
    poison,
  };
  intent.deadline_days = daysUntilDeadline(intent.deadline);
  return {
    skill: 'parseIntentSkill',
    ok: true,
    model_tier: 'deterministic',
    latency_ms: Date.now() - started,
    cost_inr: 0.01,
    output: intent,
  };
}

module.exports = {
  parseIntentSkill,
  normalize,
  daysUntilDeadline,
  detectPoison,
};
