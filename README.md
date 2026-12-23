# FitCart AI

Agentic eyewear shopping for the **Lenskart × GrowthX Vision Hack, Track 04**. FitCart scans a face, retrieves frames inside a ±5 mm true-size window, auto-selects lens packages, and checks out through a verified cart with an independent policy guard.

The app runs with **one command** on the synthetic demo catalog. No API key is required. If `GEMINI_API_KEY` is present, replies can be lightly rewritten by Gemini (`GEMINI_MODEL`, default `gemini-3.5-flash-lite`, with `gemini-2.5-flash-lite` fallback); skills, retrieval, pricing, and guardrails stay deterministic.

## 1-command run

```bash
npm install
npm start
```

`npm start` builds the React client if needed and serves the boutique UI + API at [http://127.0.0.1:3000](http://127.0.0.1:3000).

Health check: `GET /api/health`

## 1-command data loader

Judges can ingest unseen Track 2/4 CSVs without committing confidential files:

```bash
npm run load-data -- --catalog ./catalog.csv --stores ./stores.csv --stock ./stock.csv --customers ./customers.csv
```

Loaded files land in gitignored `data/local/`. Restart `npm start` to serve the new catalog. Demo data remains in `data/demo_catalog.json` (40 frames, 8 Indian cities/stores, 4 preset faces).

`--stock` is optional. If it is omitted, or the stock file does not cover the loaded product IDs, FitCart derives deterministic city/warehouse availability and 1–5 day SLAs so every loaded frame stays searchable by city. Real `stores.csv` rows (`store_code,name,city,state,zone,format,status,lat,lon`) are normalised automatically; active stores default to Home Eye Test when that column is absent. Style vibes are inferred from shape, rim, material, colour, brand, and collection.

Catalog headers:

`product_id, product_name, brand_name, frame_shape, rim_type, frame_material, frame_color, frame_size, lens_width_mm, bridge_mm, temple_length_mm, frame_width_mm, price, image_url, side_image_url`

## 1-command eval

```bash
npm run eval
```

Runs a naive keyword baseline **and** FitCart AI on 30 labelled cases and prints:

- JTBD Pass Rate
- Fit Violation Rate
- Guard Catch Rate on Poisoned Actions
- Avg Latency (ms)
- Avg Cost per Order (₹)

## Tests

```bash
npm test
npm run build:client
```

## What the shopper can do

1. Live webcam FaceMesh scan, photo upload, or 4 instant presets (Wide Square 142 mm, Medium Oval 135 mm, Narrow Heart 126 mm, Oblong 139 mm).
2. Style vibe picker and live AR try-on with a true-size fit badge.
3. Voice (Web Speech) + TTS mute + chat, including Hinglish, typos, `57-14-124` sizes, budgets, cities, and deadlines.
4. Prescription auto-lens selection, or Home Eye Test booking behind a HITL card when power is missing/expired.
5. Verified cart, Lenskart.com handoff link, sandbox UPI QR / payment link, and shipping milestone simulation.

## Architecture (short)

See [ARCHITECTURE.md](./ARCHITECTURE.md). Every chat turn updates an explicit session context graph:

`shopperFace → prescription → styleConstraints → candidateFrames → storeDelivery → verifiedCart → orderShipping`

Seven typed skills live in `server/src/skills/`. `server/src/guard/policyGuard.js` intercepts every mutating action **before** state commits.

## Rubric mapping

| Pillar | Implementation |
| --- | --- |
| P1 JTBD | Face-fit retrieval, Rx/lens, home eye test, cart, checkout, shipping answers |
| P2 Skills + context | 7 skills, no mega-prompt, inspectable graph |
| P3 Verification | Fit window, stock/SLA, Rx bounds, transparent pricing, eval suite |
| P4 Guard + HITL | Independent policy engine, poisoned-action button, checkout/home-test confirmation |
| P5 Closed loop | 30-case eval, traces, unit economics, capture-failure endpoint |

## Cost / latency

| Path | Model tier | Typical latency | Unit cost |
| --- | --- | --- | --- |
| Default (no key) | Deterministic skills | ~5–40 ms / turn | ~₹0.01–₹0.04 |
| Optional Gemini | Gemini 2.0 Flash rewrite | +200–600 ms | ~₹0.02–₹0.08 / order |

Storage writes to `data/runtime/`, then `/tmp/fitcart-ai`, then in-memory if the host filesystem is read-only.

## Safety

- Never commit `.env`, API keys, or confidential Lenskart extracts.
- Guard blocks fit violations, over-budget carts, OOS/late delivery, invalid Rx, high-power rimless, surprise Gold/fitting fees, and prompt injection (`GUARD_BLOCKED`).
- Live Lenskart checkout APIs are not public; payment QR is labelled **Sandbox Checkout Demo**.
