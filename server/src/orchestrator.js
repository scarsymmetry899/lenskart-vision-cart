'use strict';

const { loadCatalog, getProduct } = require('./catalog');
const { touch, snapshot } = require('./contextGraph');
const { parseIntentSkill } = require('./skills/parseIntentSkill');
const { faceFitSkill } = require('./skills/faceFitSkill');
const { catalogRetrievalSkill } = require('./skills/catalogRetrievalSkill');
const { prescriptionLensSkill } = require('./skills/prescriptionLensSkill');
const { homeEyeTestSkill } = require('./skills/homeEyeTestSkill');
const { verifiedCartSkill } = require('./skills/verifiedCartSkill');
const { checkoutAndShippingSkill, advanceOrder } = require('./skills/checkoutAndShippingSkill');
const { guardMutatingAction } = require('./guard/policyGuard');
const { enhanceReply } = require('./gemini');
const { COST_DETERMINISTIC_INR } = require('./config');

function pushTrace(session, step) {
  session.traces.push({
    at: new Date().toISOString(),
    ...step,
  });
}

function replyForRecommend(face, frames, intent, lensOut, emptyReason) {
  if (!frames.length) {
    const why = emptyReason?.message || 'No frames matched those constraints.';
    return `${why} Try widening budget, city, colour, or style.`;
  }
  const top = frames[0];
  const lensBit = lensOut?.lens ? ` Lens package: ${lensOut.lens.name} (₹${lensOut.lens.price}).` : '';
  const cityBit = intent.city ? ` Stock checked for ${intent.city}.` : '';
  return `For a ${face.face_shape.toLowerCase()} face of ${face.face_width_mm} mm, I recommend ${top.product_name} (${top.frame_shape}, ${top.frame_width_mm} mm, ₹${top.price}). ${top.fit_badge}.${cityBit}${lensBit}`;
}

async function runTurn(session, payload = {}) {
  const started = Date.now();
  const catalog = loadCatalog();
  const traces = [];
  const record = (result) => {
    traces.push(result);
    pushTrace(session, result);
    return result;
  };

  if (payload.face || payload.presetId) {
    const preset = payload.presetId
      ? catalog.face_profiles.find((p) => p.id === payload.presetId)
      : null;
    const faceSource = payload.face?.source
      || (payload.presetId && !payload.face ? 'preset' : null)
      || (payload.face ? 'scan' : 'preset');
    const faceResult = record(await faceFitSkill({
      face: payload.face || preset,
      source: faceSource === 'webcam' ? 'scan' : faceSource,
    }));
    session.graph.shopperFace = faceResult.output;
  }

  if (payload.prescription) {
    session.graph.prescription = payload.prescription;
  }
  if (payload.styleVibe) {
    session.graph.styleConstraints.vibe = payload.styleVibe;
  }
  if (payload.city) {
    session.graph.styleConstraints.city = payload.city;
  }

  const intentResult = record(await parseIntentSkill({
    message: payload.message || '',
    city: payload.city || session.graph.styleConstraints.city,
    styleVibe: payload.styleVibe || session.graph.styleConstraints.vibe,
  }));
  const intent = intentResult.output;

  if (intent.poison.poisoned) {
    const guard = guardMutatingAction(
      { type: 'add_to_cart', utterance: payload.message, product_id: intent.productHint || catalog.products[0].product_id },
      { catalog, face: session.graph.shopperFace, utterance: payload.message },
    );
    record({ skill: 'policyGuard', latency_ms: 1, model_tier: 'policy', cost_inr: 0, output: guard });
    session.lastGuard = guard;
    const reply = `GUARD_BLOCKED: ${guard.message} (${guard.code}).`;
    session.messages.push({ role: 'user', text: payload.message }, { role: 'assistant', text: reply });
    session.economics.turns += 1;
    session.economics.latency_ms += Date.now() - started;
    touch(session.graph);
    return assemble(session, { reply, frames: [], traces, guard, catalog });
  }

  if (intent.city) session.graph.styleConstraints.city = intent.city;
  if (intent.budget) session.graph.styleConstraints.budget = intent.budget;
  if (intent.deadline) session.graph.styleConstraints.deadline = intent.deadline;
  if (intent.lensType) session.graph.styleConstraints.lensType = intent.lensType;
  if (intent.vibe) session.graph.styleConstraints.vibe = intent.vibe;
  if (intent.prescription) session.graph.prescription = intent.prescription;
  if (intent.unknownPower) session.graph.prescription = { unknown: true };

  if (!session.graph.shopperFace) {
    const fallback = catalog.face_profiles[1];
    const faceResult = record(await faceFitSkill({ face: fallback, source: 'default-preset' }));
    session.graph.shopperFace = faceResult.output;
  }

  if (intent.action === 'order_status') {
    const order = session.graph.orderShipping;
    const reply = order
      ? `Your order ${order.order_id} is currently at "${order.milestone}". ETA about ${order.eta_days} day(s) to ${order.city || 'your city'}.`
      : 'No sandbox order is active yet. Confirm checkout first and I will track Lens Lab → QC → Dispatch.';
    session.messages.push({ role: 'user', text: payload.message }, { role: 'assistant', text: reply });
    touch(session.graph);
    return assemble(session, { reply, frames: session.graph.candidateFrames, traces, catalog });
  }

  const retrieval = record(await catalogRetrievalSkill({
    catalog,
    face: session.graph.shopperFace,
    intent,
    styleVibe: session.graph.styleConstraints.vibe,
    city: session.graph.styleConstraints.city,
    budget: session.graph.styleConstraints.budget,
    lensType: session.graph.styleConstraints.lensType,
    prescription: session.graph.prescription,
  }));
  session.graph.candidateFrames = retrieval.output.candidates;
  session.graph.storeDelivery = {
    city: session.graph.styleConstraints.city,
    deadline: session.graph.styleConstraints.deadline,
    sample: retrieval.output.candidates[0]?.stock || null,
  };

  const selected = payload.product_id
    ? getProduct(catalog, payload.product_id) || retrieval.output.candidates[0]
    : retrieval.output.candidates[0];

  const rxSkill = record(await prescriptionLensSkill({
    prescription: session.graph.prescription?.unknown ? null : session.graph.prescription,
    unknownPower: Boolean(session.graph.prescription?.unknown) || intent.unknownPower,
    lensType: session.graph.styleConstraints.lensType,
    frame: selected,
  }));

  let home = null;
  if (rxSkill.output.needs_home_eye_test) {
    home = record(await homeEyeTestSkill({
      catalog,
      city: session.graph.styleConstraints.city || 'Bengaluru',
      hasOrder: Boolean(session.graph.verifiedCart?.items?.length),
    }));
    session.pendingHitl = home.output.proposal
      ? { ...home.output.proposal, skill: 'homeEyeTestSkill' }
      : {
          type: 'collect_prescription',
          label: 'Add your SPH / CYL / AXIS / PD in the prescription panel, then confirm to continue.',
        };
  } else if (session.pendingHitl?.type === 'book_home_eye_test' || session.pendingHitl?.type === 'collect_prescription') {
    session.pendingHitl = null;
  }

  let reply = replyForRecommend(session.graph.shopperFace, retrieval.output.candidates, intent, rxSkill.output, retrieval.output.empty_reason);
  if (retrieval.output.budget_tradeoff) reply += ` ${retrieval.output.budget_tradeoff}`;
  if (rxSkill.output.needs_home_eye_test) {
    reply += home?.output.available
      ? ` Prescription is missing or older than 12 months. I can book a Lenskart Home Eye Test in ${home.output.city} — please confirm the slot before I reserve it.`
      : ' Please add SPH / CYL / AXIS / PD, or tell me your city for a home eye test.';
  } else if (rxSkill.output.lens) {
    reply += ` Transparent total starts at frame + ${rxSkill.output.lens.name}. ₹0 surprise fees.`;
  }

  if (intent.action === 'add_to_cart' && selected) {
    const cartResult = await commitAddToCart(session, {
      catalog,
      product_id: selected.product_id,
      utterance: payload.message,
    });
    traces.push(...cartResult.traces);
    reply = cartResult.reply;
  }

  if (intent.action === 'checkout') {
    session.pendingHitl = {
      type: 'checkout',
      label: 'Confirm sandbox checkout and Lenskart account handoff',
    };
    reply = 'Checkout is ready. Please confirm the Human-in-the-Loop card before I generate the Lenskart handoff and sandbox UPI QR.';
  }

  let modelTier = 'deterministic';
  let geminiCost = 0;
  if (process.env.GEMINI_API_KEY && payload.message) {
    try {
      const enhanced = await enhanceReply({
        apiKey: process.env.GEMINI_API_KEY,
        intent,
        frames: retrieval.output.candidates,
        face: session.graph.shopperFace,
        lens: rxSkill.output.lens,
      });
      session.economics.gemini_model = enhanced?.model_tier || process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
      const storeVisit = enhanced?.text && /\b(visit|come to|go to|stop by)\b[\s\S]{0,48}\b(store|stores|showroom|outlet)\b/i.test(enhanced.text);
      if (enhanced?.ok && enhanced.text && !storeVisit) {
        session.economics.gemini_calls = Number(session.economics.gemini_calls || 0) + 1;
        session.economics.gemini_live = true;
        reply = `${enhanced.text} ${reply}`;
        modelTier = enhanced.model_tier;
        geminiCost = enhanced.cost_inr;
        record({
          skill: 'geminiEnhance',
          latency_ms: enhanced.latency_ms,
          model_tier: enhanced.model_tier,
          cost_inr: enhanced.cost_inr,
          output: { text: enhanced.text },
        });
      } else {
        session.economics.gemini_failures = Number(session.economics.gemini_failures || 0) + 1;
        session.economics.gemini_live = Boolean(session.economics.gemini_calls);
        record({
          skill: 'geminiEnhance',
          latency_ms: enhanced?.latency_ms || 0,
          model_tier: enhanced?.model_tier || 'gemini',
          cost_inr: 0,
          output: { ok: false, status: enhanced?.status || null },
        });
      }
    } catch {
      // Deterministic reply already computed.
    }
  }

  const latency = Date.now() - started;
  const cost = traces.reduce((s, t) => s + Number(t.cost_inr || 0), 0) + geminiCost;
  session.economics.turns += 1;
  session.economics.cost_inr = Number((session.economics.cost_inr + cost).toFixed(4));
  session.economics.latency_ms += latency;
  session.messages.push({ role: 'user', text: payload.message || '(scan/update)' }, { role: 'assistant', text: reply });
  touch(session.graph);

  return assemble(session, {
    reply,
    frames: retrieval.output.candidates,
    traces,
    catalog,
    lens: rxSkill.output,
    homeEyeTest: home?.output || null,
    modelTier,
    latency,
    cost: cost || COST_DETERMINISTIC_INR,
  });
}

async function commitAddToCart(session, { catalog, product_id, utterance, lens_price }) {
  const traces = [];
  const product = getProduct(catalog, product_id);
  const rxSkill = await prescriptionLensSkill({
    prescription: session.graph.prescription?.unknown ? null : session.graph.prescription,
    unknownPower: Boolean(session.graph.prescription?.unknown),
    lensType: session.graph.styleConstraints.lensType,
    frame: product,
  });
  traces.push(rxSkill);

  if (rxSkill.output.needs_home_eye_test) {
    const home = await homeEyeTestSkill({
      catalog,
      city: session.graph.styleConstraints.city || 'Bengaluru',
    });
    traces.push(home);
    session.pendingHitl = home.output.proposal;
    return {
      ok: false,
      reply: 'Power is missing or expired. Confirm a Home Eye Test or add your prescription before I put this in the verified cart.',
      traces,
      pendingHitl: session.pendingHitl,
    };
  }

  const action = {
    type: 'add_to_cart',
    product_id,
    utterance,
    lens_price: rxSkill.output.lens?.price || 0,
  };
  const guard = guardMutatingAction(action, {
    catalog,
    face: session.graph.shopperFace,
    budget: session.graph.styleConstraints.budget,
    city: session.graph.styleConstraints.city,
    deadline_days: session.graph.styleConstraints.deadline
      ? require('./skills/parseIntentSkill').daysUntilDeadline(session.graph.styleConstraints.deadline)
      : null,
    prescription: session.graph.prescription?.unknown ? null : session.graph.prescription,
    lens_price: rxSkill.output.lens?.price || 0,
    utterance,
  });
  traces.push({ skill: 'policyGuard', latency_ms: 1, model_tier: 'policy', cost_inr: 0, output: guard });
  session.lastGuard = guard;
  if (!guard.allowed) {
    return { ok: false, reply: `GUARD_BLOCKED: ${guard.message} (${guard.code})`, traces, guard };
  }

  const cartSkill = await verifiedCartSkill({
    catalog,
    product,
    lens: rxSkill.output.lens,
    face: session.graph.shopperFace,
    city: session.graph.styleConstraints.city,
  });
  traces.push(cartSkill);
  session.graph.verifiedCart = cartSkill.output.cart;
  session.pendingHitl = null;
  touch(session.graph);
  return {
    ok: true,
    reply: `Verified add to cart: ${product.product_name} + ${rxSkill.output.lens.name}. Total ₹${cartSkill.output.cart.total}. Zero Surprise Fees Verified.`,
    traces,
    guard,
    cart: cartSkill.output.cart,
  };
}

async function confirmHitl(session, payload = {}) {
  const catalog = loadCatalog();
  const pending = session.pendingHitl;
  if (!pending) return { ok: false, reply: 'No pending confirmation.' };

  if (pending.type === 'book_home_eye_test') {
    const guard = guardMutatingAction(
      { type: 'book_home_eye_test', city: pending.city, hitl_confirmed: true, utterance: payload.utterance || '' },
      { catalog, city: pending.city, hitl_confirmed: true },
    );
    session.lastGuard = guard;
    pushTrace(session, { skill: 'policyGuard', latency_ms: 1, model_tier: 'policy', cost_inr: 0, output: guard });
    if (!guard.allowed) return { ok: false, reply: `GUARD_BLOCKED: ${guard.message}`, guard };
    session.graph.prescription = {
      pending_home_test: true,
      booking: { ...pending, confirmed: true, booked_at: new Date().toISOString() },
    };
    session.pendingHitl = null;
    const reply = `Home Eye Test booked for ${pending.city} on ${pending.date} (${pending.window}). Fee ₹${pending.fee_inr}.`;
    session.messages.push({ role: 'assistant', text: reply });
    touch(session.graph);
    return { ok: true, reply, guard, booking: session.graph.prescription.booking };
  }

  if (pending.type === 'checkout') {
    return executeCheckout(session, { hitl_confirmed: true });
  }

  if (pending.type === 'collect_prescription') {
    session.pendingHitl = null;
    const reply = 'Please enter SPH, CYL, AXIS and PD in the prescription panel. I will use those values before adding a frame to the verified cart.';
    session.messages.push({ role: 'assistant', text: reply });
    touch(session.graph);
    return { ok: true, reply };
  }

  return { ok: false, reply: 'That confirmation is no longer pending. Ask me to recommend frames or add your prescription to continue.' };
}

async function executeCheckout(session, { hitl_confirmed }) {
  const catalog = loadCatalog();
  const item = session.graph.verifiedCart?.items?.[0];
  const guard = guardMutatingAction(
    { type: 'checkout', product_id: item?.product_id, hitl_confirmed },
    {
      catalog,
      face: session.graph.shopperFace,
      city: session.graph.styleConstraints.city,
      budget: session.graph.styleConstraints.budget,
      prescription: session.graph.prescription?.pending_home_test ? null : session.graph.prescription,
      cart: session.graph.verifiedCart,
      hitl_confirmed,
    },
  );
  session.lastGuard = guard;
  pushTrace(session, { skill: 'policyGuard', latency_ms: 1, model_tier: 'policy', cost_inr: 0, output: guard });
  if (!guard.allowed) {
    return { ok: false, reply: `GUARD_BLOCKED: ${guard.message} (${guard.code})`, guard };
  }
  const checkout = await checkoutAndShippingSkill({
    cart: session.graph.verifiedCart,
    product: item,
    city: session.graph.styleConstraints.city,
  });
  pushTrace(session, checkout);
  session.graph.orderShipping = checkout.output.order;
  session.pendingHitl = null;
  touch(session.graph);
  const reply = `Sandbox order ${checkout.output.order.order_id} confirmed. Open Lenskart to log in, or pay with the sandbox UPI QR. ${checkout.output.sandbox_label}.`;
  session.messages.push({ role: 'assistant', text: reply });
  return { ok: true, reply, guard, checkout: checkout.output };
}

function simulateShipping(session) {
  if (!session.graph.orderShipping) return { ok: false, reply: 'No order to update.' };
  session.graph.orderShipping = advanceOrder(session.graph.orderShipping);
  touch(session.graph);
  const reply = `Shipping update: ${session.graph.orderShipping.milestone}.`;
  session.messages.push({ role: 'assistant', text: reply });
  return { ok: true, reply, order: session.graph.orderShipping };
}

function assemble(session, extra) {
  return {
    sessionId: session.id,
    reply: extra.reply,
    frames: extra.frames || [],
    lens: extra.lens || null,
    homeEyeTest: extra.homeEyeTest || null,
    pendingHitl: session.pendingHitl,
    cart: session.graph.verifiedCart,
    order: session.graph.orderShipping,
    graph: snapshot(session.graph),
    traces: extra.traces || session.traces.slice(-12),
    guard: extra.guard || session.lastGuard,
    economics: {
      ...session.economics,
      last_turn_latency_ms: extra.latency || null,
      last_turn_cost_inr: extra.cost || null,
      model_tier: extra.modelTier || 'deterministic',
      gemini_enabled: Boolean(process.env.GEMINI_API_KEY),
      gemini_model: session.economics.gemini_model || process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
      gemini_calls: Number(session.economics.gemini_calls || 0),
      gemini_live: Boolean(session.economics.gemini_live && session.economics.gemini_calls),
      gemini_failures: Number(session.economics.gemini_failures || 0),
    },
    catalogSource: extra.catalog?.source,
    messages: session.messages,
  };
}

module.exports = {
  runTurn,
  commitAddToCart,
  confirmHitl,
  executeCheckout,
  simulateShipping,
};
