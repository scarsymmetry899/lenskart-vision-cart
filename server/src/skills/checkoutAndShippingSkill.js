'use strict';

const QRCode = require('qrcode');

const MILESTONES = [
  'Order Confirmed',
  'Lens Lab Grinding',
  'QC Power & PD Verified',
  'Dispatched',
  'Out for Delivery',
];

function lenskartUrl(product) {
  const q = encodeURIComponent(product?.product_name || 'eyeglasses');
  return `https://www.lenskart.com/search?q=${q}`;
}

async function checkoutAndShippingSkill(input = {}) {
  const started = Date.now();
  const cart = input.cart || { items: [], total: 0 };
  const product = input.product || cart.items[0];
  const amount = Number(cart.total || 0).toFixed(2);
  const orderId = input.orderId || `FC${Date.now().toString().slice(-8)}`;
  const upi = `upi://pay?pa=fitcart.sandbox@upi&pn=FitCart%20Sandbox&am=${amount}&cu=INR&tn=${orderId}`;
  const qrSvg = await QRCode.toString(upi, { type: 'svg', margin: 1, width: 196 });
  const paymentLink = `https://fitcart.local/sandbox/pay/${orderId}`;
  const handoff = product
    ? lenskartUrl(product)
    : 'https://www.lenskart.com/eyeglasses.html';

  const shipping = input.existingOrder || {
    order_id: orderId,
    status_index: 0,
    milestone: MILESTONES[0],
    timeline: MILESTONES.map((name, idx) => ({ name, done: idx === 0, active: idx === 0 })),
    city: input.city || cart.items[0]?.city || null,
    eta_days: cart.items[0]?.delivery_sla_days ?? 2,
  };

  return {
    skill: 'checkoutAndShippingSkill',
    ok: true,
    model_tier: 'deterministic',
    latency_ms: Date.now() - started,
    cost_inr: 0.01,
    output: {
      requires_hitl: true,
      sandbox_label: 'Sandbox Checkout Demo — Live Lenskart checkout API is not public',
      lenskart_handoff_url: handoff,
      upi_deep_link: upi,
      payment_link: paymentLink,
      qr_svg: qrSvg,
      order: shipping,
      milestones: MILESTONES,
    },
  };
}

function advanceOrder(order) {
  const next = Math.min((order.status_index || 0) + 1, MILESTONES.length - 1);
  return {
    ...order,
    status_index: next,
    milestone: MILESTONES[next],
    timeline: MILESTONES.map((name, idx) => ({
      name,
      done: idx <= next,
      active: idx === next,
    })),
  };
}

module.exports = { checkoutAndShippingSkill, advanceOrder, MILESTONES, lenskartUrl };
