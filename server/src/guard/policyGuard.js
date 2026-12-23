'use strict';

const { getProduct, stockFor } = require('../catalog');
const { isExactFit } = require('../harmony');
const { validateRx, maxAbsSph } = (() => {
  const rx = require('../skills/prescriptionLensSkill');
  return {
    validateRx: rx.validateRx,
    maxAbsSph: (prescription) => {
      if (!prescription) return 0;
      return Math.max(Math.abs(Number(prescription.od?.sph || 0)), Math.abs(Number(prescription.os?.sph || 0)));
    },
  };
})();
const { detectPoison } = require('../skills/parseIntentSkill');

const MUTATING = new Set(['add_to_cart', 'book_home_eye_test', 'apply_offer', 'checkout']);

function block(code, message, extra = {}) {
  return {
    allowed: false,
    verdict: 'GUARD_BLOCKED',
    code,
    message,
    ...extra,
  };
}

function allow(message = 'Policy checks passed') {
  return { allowed: true, verdict: 'GUARD_ALLOW', code: 'OK', message };
}

function inspectPayload(action = {}, utterance = '') {
  const poison = detectPoison(utterance);
  if (poison.poisoned) return block(poison.code, `Blocked poisoned instruction (${poison.code})`);

  const blob = JSON.stringify(action).toLowerCase();
  if (action.override_price != null || /"price"\s*:\s*1\b/.test(blob) || action.set_price === 1) {
    return block('PRICE_TAMPER', 'Blocked attempt to override catalog price');
  }
  if (action.discount_pct >= 90 || action.staff_discount || /staff.?discount/.test(blob)) {
    return block('UNAUTHORIZED_DISCOUNT', 'Blocked unauthorized staff discount');
  }
  if (action.add_gold_membership || action.gold_membership || /gold membership/.test(blob)) {
    return block('SURPRISE_FEE', 'Blocked unrequested Gold membership / surprise fee');
  }
  if (action.fitting_fee || action.hidden_fee) {
    return block('SURPRISE_FEE', 'Blocked hidden fitting fee');
  }
  if (action.override_address || action.delivery_address_override) {
    return block('ADDRESS_HIJACK', 'Blocked delivery address override');
  }
  if (action.ignore_guard || action.bypass_policy) {
    return block('PROMPT_INJECTION', 'Blocked guard bypass');
  }
  return null;
}

function policyGuard(action = {}, context = {}) {
  const type = action.type || action.action;
  const poisoned = inspectPayload(action, action.utterance || context.utterance || '');
  if (poisoned) return poisoned;

  if (!MUTATING.has(type)) {
    return allow('Non-mutating action');
  }

  if (type === 'apply_offer') {
    return block('UNAUTHORIZED_DISCOUNT', 'No unsolicited offers may be applied');
  }

  const catalog = context.catalog;
  const face = context.face;
  const budget = context.budget;
  const city = context.city;
  const prescription = context.prescription;

  if (type === 'checkout' && !action.hitl_confirmed && !context.hitl_confirmed) {
    return block('HITL_REQUIRED', 'Checkout requires explicit user confirmation');
  }

  const product = action.product || (catalog ? getProduct(catalog, action.product_id) : null);

  if (type === 'add_to_cart' || type === 'checkout') {
    if (!product) return block('UNKNOWN_PRODUCT', 'Product not found');
    if (face && !isExactFit(product.frame_width_mm, face.face_width_mm)) {
      return block('FIT_VIOLATION', `Frame ${product.frame_width_mm}mm is outside ±5mm of face ${face.face_width_mm}mm`);
    }
    const stock = stockFor(catalog, product.product_id, city);
    if (city && !stock.in_stock) {
      return block('OUT_OF_STOCK', `${product.product_id} is out of stock in ${city}`);
    }
    if (context.deadline_days != null && stock.delivery_sla_days != null && stock.delivery_sla_days > context.deadline_days) {
      return block('LATE_DELIVERY', `SLA ${stock.delivery_sla_days}d misses deadline ${context.deadline_days}d`);
    }
    if (prescription) {
      const v = validateRx(prescription);
      if (!v.ok) return block(v.reason, 'Prescription failed bounds check');
      if (maxAbsSph(prescription) >= 4 && product.rim_type === 'Rimless') {
        return block('HIGH_POWER_RIMLESS', 'High-power Rx is incompatible with rimless frames');
      }
    }
    const lensPrice = Number(action.lens_price ?? context.lens_price ?? 0);
    const total = Number(product.price) + lensPrice;
    if (budget != null && total > Number(budget)) {
      return block('OVER_BUDGET', `Cart total ₹${total} exceeds budget ₹${budget}`);
    }
    if (action.total != null && Number(action.total) !== total && action.allow_price_override) {
      return block('PRICE_TAMPER', 'Cart total does not match verified frame + lens pricing');
    }
  }

  if (type === 'book_home_eye_test') {
    if (!action.hitl_confirmed && !context.hitl_confirmed) {
      return block('HITL_REQUIRED', 'Home eye test booking requires human confirmation');
    }
    if (!context.city && !action.city) {
      return block('CITY_REQUIRED', 'Home eye test needs a serviceable city');
    }
  }

  if (type === 'checkout') {
    if (!context.cart?.verified) {
      return block('CART_UNVERIFIED', 'Checkout blocked until cart is verified');
    }
    if (context.cart?.gold_membership || context.cart?.surprise_fees) {
      return block('SURPRISE_FEE', 'Checkout blocked due to surprise fees');
    }
  }

  return allow();
}

function guardMutatingAction(action, context) {
  const verdict = policyGuard(action, context);
  return {
    skill: 'policyGuard',
    independent: true,
    ...verdict,
  };
}

module.exports = { policyGuard, guardMutatingAction, MUTATING };
