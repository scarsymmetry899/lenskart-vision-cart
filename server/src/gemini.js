'use strict';

const { GEMINI_MODEL, COST_GEMINI_INR } = require('./config');

async function enhanceReply({ apiKey, intent, frames, face, lens }) {
  if (!apiKey) return null;
  const started = Date.now();
  const prompt = [
    'You are FitCart AI, a concise optical stylist.',
    'Reply in 2 sentences max. Do not invent prices, stock, or discounts.',
    `Face: ${face ? `${face.face_shape} ${face.face_width_mm}mm` : 'unknown'}`,
    `Intent: ${intent?.action} city=${intent?.city || ''} budget=${intent?.budget || ''}`,
    `Lens: ${lens?.name || 'pending'}`,
    `Frames: ${(frames || []).slice(0, 3).map((f) => `${f.product_id} ${f.frame_shape} ₹${f.price}`).join('; ')}`,
  ].join('\n');

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.3, maxOutputTokens: 120 },
    }),
  });
  if (!res.ok) {
    return { ok: false, latency_ms: Date.now() - started, cost_inr: 0, text: null };
  }
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || null;
  return {
    ok: Boolean(text),
    latency_ms: Date.now() - started,
    cost_inr: COST_GEMINI_INR,
    text,
    model_tier: 'gemini-2.5-flash',
  };
}

module.exports = { enhanceReply };
