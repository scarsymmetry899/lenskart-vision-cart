'use strict';

const { getProduct, stockFor } = require('../catalog');
const { isExactFit, fitBadge } = require('../harmony');

async function verifiedCartSkill(input = {}) {
  const started = Date.now();
  const product = input.product || getProduct(input.catalog, input.product_id);
  const lens = input.lens;
  const face = input.face;
  const city = input.city;
  const stock = product ? stockFor(input.catalog, product.product_id, city) : { in_stock: false };
  const framePrice = Number(product?.price || 0);
  const lensPrice = Number(lens?.price || 0);
  const total = framePrice + lensPrice;
  const item = product && lens
    ? {
        product_id: product.product_id,
        product_name: product.product_name,
        frame_width_mm: product.frame_width_mm,
        fit_badge: face ? fitBadge(product.frame_width_mm, face.face_width_mm) : null,
        fit_ok: face ? isExactFit(product.frame_width_mm, face.face_width_mm) : true,
        lens,
        frame_price: framePrice,
        lens_price: lensPrice,
        line_total: total,
        city: stock.city || city,
        delivery_sla_days: stock.delivery_sla_days,
        qty: 1,
      }
    : null;

  return {
    skill: 'verifiedCartSkill',
    ok: Boolean(item && item.fit_ok && stock.in_stock),
    model_tier: 'deterministic',
    latency_ms: Date.now() - started,
    cost_inr: 0.01,
    output: {
      item,
      cart: {
        items: item ? [item] : [],
        total,
        verified: Boolean(item && item.fit_ok && stock.in_stock),
        surprise_fees: 0,
        gold_membership: false,
        fitting_fee: 0,
        badge: 'Zero Surprise Fees Verified',
      },
      stock,
    },
  };
}

module.exports = { verifiedCartSkill };
