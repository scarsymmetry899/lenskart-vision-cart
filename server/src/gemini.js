'use strict';

const { GEMINI_MODEL, GEMINI_FALLBACK_MODEL, COST_GEMINI_INR } = require('./config');

async function callModel(apiKey, model, prompt) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.3, maxOutputTokens: 120 },
    }),
  });
  return res;
}

async function enhanceReply({ apiKey, intent, frames, face, lens }) {
  if (!apiKey) return null;
  const started = Date.now();
  const prompt = [
    'You are FitCart AI, a concise optical stylist for online shopping.',
    'Reply in 2 sentences max. Do not invent prices, stock, or discounts.',
    'Never tell the shopper to visit a physical store, showroom, or outlet to try frames on.',
    'Keep the shopper in FitCart AI: invite them to try the frame in the 3D Studio or AR Try-On here, add it to the Verified Cart, or book a Lenskart Home Eye Test.',
    `Face: ${face ? `${face.face_shape} ${face.face_width_mm}mm` : 'unknown'}`,
    `Intent: ${intent?.action} city=${intent?.city || ''} budget=${intent?.budget || ''}`,
    `Lens: ${lens?.name || 'pending'}`,
    `Frames: ${(frames || []).slice(0, 3).map((f) => `${f.product_id} ${f.frame_shape} ₹${f.price}`).join('; ')}`,
  ].join('\n');

  const primary = process.env.GEMINI_MODEL || GEMINI_MODEL;
  let model = primary;
  let res = await callModel(apiKey, model, prompt);
  if (res.status === 404 && GEMINI_FALLBACK_MODEL && GEMINI_FALLBACK_MODEL !== model) {
    model = GEMINI_FALLBACK_MODEL;
    res = await callModel(apiKey, model, prompt);
  }
  if (!res.ok) {
    return {
      ok: false,
      status: res.status,
      latency_ms: Date.now() - started,
      cost_inr: 0,
      text: null,
      model_tier: model,
    };
  }
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || null;
  return {
    ok: Boolean(text),
    status: res.status,
    latency_ms: Date.now() - started,
    cost_inr: COST_GEMINI_INR,
    text,
    model_tier: model,
  };
}

module.exports = { enhanceReply };
