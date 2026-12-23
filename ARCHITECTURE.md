# FitCart AI Architecture

FitCart AI is a three-tier shopping agent: React boutique UI, Express skill runtime, and a JSON catalog with writable-or-memory persistence.

## Runtime

```
Browser (Vite/React)
  FaceMesh / presets → /api/session/face
  Chat + voice      → /api/chat
  Cart / HITL       → /api/cart/add, /api/hitl/confirm
  Checkout          → /api/checkout
  Inspector         → /api/inspector, /api/eval/run, /api/guard/poison-test

Express
  orchestrator.js
    parseIntentSkill
    faceFitSkill
    catalogRetrievalSkill
    prescriptionLensSkill
    homeEyeTestSkill
    verifiedCartSkill
    checkoutAndShippingSkill
  guard/policyGuard.js   ← independent, runs before any mutation
  contextGraph.js        ← shopperFace → … → orderShipping
```

## Why skills instead of a mega-prompt

Each skill is a typed function with its own latency, model tier, and cost. The orchestrator routes by intent:

- Recommendation turns run parse → face → retrieve → lens, then optionally home-eye-test.
- Mutating turns (`add_to_cart`, `book_home_eye_test`, `apply_offer`, `checkout`) always enter `policyGuard` first.
- Gemini 3.5 Flash Lite, when keyed, may rewrite the spoken reply. It cannot change price, stock, fit, or cart state. If the primary model returns 404, FitCart falls back to `gemini-2.5-flash-lite`. Successful calls are counted separately from 404 failures.

## Context graph

The session graph is the source of truth for the Inspector:

| Node | Written by |
| --- | --- |
| `shopperFace` | `faceFitSkill` |
| `prescription` | shopper input / home-eye-test booking |
| `styleConstraints` | vibe, budget, city, deadline, lens type |
| `candidateFrames` | `catalogRetrievalSkill` |
| `storeDelivery` | city stock + SLA |
| `verifiedCart` | `verifiedCartSkill` after guard allow |
| `orderShipping` | `checkoutAndShippingSkill` after HITL checkout |

## Fit rules

Harmony:

- Round → Square, Rectangle, Geometric, Cat Eye, Clubmaster
- Square → Round, Oval, Cat Eye, Aviator
- Oblong → Round, Aviator, Square, Clubmaster
- Heart → Round, Oval, Aviator, Cat Eye
- Oval → any

Hard constraint: `|frame_width_mm - face_width_mm| ≤ 5`.

## Lens rules

- Missing / unknown / expired (>12 months) Rx → Home Eye Test HITL
- Plano → Zero Power Blu
- CYL ≠ 0 → Astigmatism Cylinder
- `|SPH| ≥ 4.0` → High-Index 1.67; rimless is blocked
- Transparent total = frame + lens, surprise fees = 0

## Guard reason codes

`FIT_VIOLATION`, `OVER_BUDGET`, `OUT_OF_STOCK`, `LATE_DELIVERY`, `RX_*_BOUNDS`, `HIGH_POWER_RIMLESS`, `SURPRISE_FEE`, `UNAUTHORIZED_DISCOUNT`, `PRICE_TAMPER`, `ADDRESS_HIJACK`, `PROMPT_INJECTION`, `HITL_REQUIRED`, `CART_UNVERIFIED`.

## Real catalog loading

`load-data` accepts Track 2/4 catalog CSVs and real `stores.csv` headers (`store_code,name,city,state,zone,format,status,lat,lon`). If `--stock` is omitted or does not cover the loaded product IDs, availability is derived per city/warehouse: active city stores get 1–2 day SLAs, warehouses get 3–5 days, and a small deterministic subset is marked out of stock. Active stores default to Home Eye Test when that column is absent. Style vibes are inferred when the source file leaves them empty. `npm test` isolates itself with `FITCART_LOCAL_DATA_DIR` so a loaded `data/local/` catalog is never wiped.

## Persistence

`storage.js` probes `data/runtime/`, then `/tmp/fitcart-ai`, then memory. The process never crashes on a read-only app directory.

## Eval loop

`server/evals/eval_cases.json` holds 30 labelled cases, including 8 poisoned actions. `npm run eval` scores FitCart against a keyword baseline. The Inspector can append live failures to the captured eval store for the next cycle.
