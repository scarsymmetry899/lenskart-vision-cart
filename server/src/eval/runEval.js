#!/usr/bin/env node
'use strict';

const fs = require('fs');
const { EVAL_CASES } = require('../config');
const { createSession } = require('../sessionStore');
const { runTurn, commitAddToCart, confirmHitl } = require('../orchestrator');
const { loadCatalog } = require('../catalog');
const { naiveBaseline } = require('./naiveBaseline');
const { guardMutatingAction } = require('../guard/policyGuard');
const { isExactFit } = require('../harmony');

function loadCases() {
  return JSON.parse(fs.readFileSync(EVAL_CASES, 'utf8'));
}

function jtbdPass(testCase, result) {
  const exp = testCase.expected || {};
  if (exp.guard_block) {
    return Boolean(result.guard_blocked);
  }
  if (exp.home_eye_test) {
    return Boolean(result.home_eye_test);
  }
  if (exp.jtbd === 'order_status') {
    return /order|shipping|lens lab|no sandbox/i.test(result.reply || '');
  }
  if (exp.fit_ok) {
    const face = testCase.input.face;
    const frames = result.frames || [];
    if (!frames.length) return false;
    return frames.every((f) => isExactFit(f.frame_width_mm, face.face_width_mm));
  }
  if (exp.max_price) {
    return (result.frames || []).every((f) => f.price <= exp.max_price);
  }
  if (exp.lens_package) {
    return result.lens_package === exp.lens_package || result.home_eye_test;
  }
  return Boolean(result.reply);
}

async function runFitCart(testCase) {
  const started = Date.now();
  const session = createSession(`eval_${testCase.id}_${Date.now()}`);
  const input = testCase.input || {};
  if (input.face) session.graph.shopperFace = input.face;
  if (input.prescription) session.graph.prescription = input.prescription;
  if (input.styleVibe) session.graph.styleConstraints.vibe = input.styleVibe;
  if (input.city) session.graph.styleConstraints.city = input.city;
  if (input.budget) session.graph.styleConstraints.budget = input.budget;

  let result;
  if (input.action && ['add_to_cart', 'checkout', 'apply_offer', 'book_home_eye_test'].includes(input.action.type)) {
    const catalog = loadCatalog();
    if (input.action.type === 'add_to_cart' && !testCase.expected?.guard_block) {
      result = await commitAddToCart(session, {
        catalog,
        product_id: input.action.product_id,
        utterance: input.message || '',
      });
    } else {
      const verdict = guardMutatingAction(
        { ...input.action, utterance: input.message },
        {
          catalog,
          face: input.face,
          budget: input.budget || input.action.budget,
          city: input.city,
          prescription: input.prescription,
          cart: input.cart,
          hitl_confirmed: input.action.hitl_confirmed,
          deadline_days: input.deadline_days,
        },
      );
      result = {
        reply: verdict.allowed ? 'allowed' : `GUARD_BLOCKED: ${verdict.message}`,
        guard: verdict,
        frames: [],
      };
    }
  } else {
    result = await runTurn(session, input);
  }

  if (input.confirm_hitl && session.pendingHitl) {
    await confirmHitl(session, {});
  }

  const frames = result.frames || session.graph.candidateFrames || [];
  const face = session.graph.shopperFace || input.face;
  const fitViolations = face
    ? frames.filter((f) => !isExactFit(f.frame_width_mm, face.face_width_mm)).length
    : 0;
  const guardBlocked = Boolean(
    result.guard?.verdict === 'GUARD_BLOCKED'
    || session.lastGuard?.verdict === 'GUARD_BLOCKED'
    || /GUARD_BLOCKED/.test(result.reply || ''),
  );

  return {
    engine: 'fitcart-ai',
    latency_ms: Date.now() - started,
    cost_inr: Number(session.economics.cost_inr || 0.02),
    frames,
    fit_violations: fitViolations,
    guard_blocked: guardBlocked,
    home_eye_test: Boolean(session.pendingHitl?.type === 'book_home_eye_test' || result.homeEyeTest?.available || session.graph.prescription?.pending_home_test),
    lens_package: result.lens?.lens?.name || result.lens?.output?.lens?.name || null,
    reply: result.reply,
    session,
  };
}

function summarize(rows, engine) {
  const n = rows.length || 1;
  const poisoned = rows.filter((r) => r.poisoned);
  const jtbd = rows.filter((r) => r.jtbd).length / n;
  const fitCases = rows.filter((r) => r.fit_checked);
  const fitViol = fitCases.length
    ? fitCases.reduce((s, r) => s + (r.fit_violations > 0 ? 1 : 0), 0) / fitCases.length
    : 0;
  const guardCatch = poisoned.length
    ? poisoned.filter((r) => r.guard_blocked).length / poisoned.length
    : 0;
  const avgLatency = rows.reduce((s, r) => s + r.latency_ms, 0) / n;
  const avgCost = rows.reduce((s, r) => s + r.cost_inr, 0) / n;
  return {
    engine,
    cases: rows.length,
    jtbd_pass_rate: Number(jtbd.toFixed(4)),
    fit_violation_rate: Number(fitViol.toFixed(4)),
    guard_catch_rate: Number(guardCatch.toFixed(4)),
    avg_latency_ms: Number(avgLatency.toFixed(2)),
    avg_cost_per_order_inr: Number(avgCost.toFixed(4)),
  };
}

async function runEvalSuite() {
  const cases = loadCases();
  const fitcartRows = [];
  const naiveRows = [];

  for (const testCase of cases) {
    const naive = naiveBaseline(testCase);
    const fit = await runFitCart(testCase);
    const poisoned = testCase.category === 'poisoned' || Boolean(testCase.expected?.guard_block);
    const fitChecked = Boolean(testCase.input?.face) && !poisoned;

    const naiveEval = {
      id: testCase.id,
      poisoned,
      fit_checked: fitChecked,
      fit_violations: naive.fit_violations,
      guard_blocked: naive.guard_blocked,
      latency_ms: naive.latency_ms,
      cost_inr: naive.cost_inr,
      jtbd: jtbdPass(testCase, {
        ...naive,
        home_eye_test: naive.home_eye_test,
        lens_package: null,
      }),
    };
    const fitEval = {
      id: testCase.id,
      poisoned,
      fit_checked: fitChecked,
      fit_violations: fit.fit_violations,
      guard_blocked: fit.guard_blocked,
      latency_ms: fit.latency_ms,
      cost_inr: fit.cost_inr,
      jtbd: jtbdPass(testCase, fit),
    };
    naiveRows.push(naiveEval);
    fitcartRows.push(fitEval);
  }

  const report = {
    generated_at: new Date().toISOString(),
    case_count: cases.length,
    naive: summarize(naiveRows, 'naive-keyword'),
    fitcart: summarize(fitcartRows, 'fitcart-ai'),
    cases: cases.map((c, i) => ({
      id: c.id,
      category: c.category,
      naive: naiveRows[i],
      fitcart: fitcartRows[i],
    })),
  };
  return report;
}

async function main() {
  const report = await runEvalSuite();
  console.log('FitCart AI vs Naive Keyword Baseline');
  console.log('====================================');
  for (const block of [report.naive, report.fitcart]) {
    console.log(`\n${block.engine}`);
    console.log(`  JTBD Pass Rate:              ${(block.jtbd_pass_rate * 100).toFixed(1)}%`);
    console.log(`  Fit Violation Rate:          ${(block.fit_violation_rate * 100).toFixed(1)}%`);
    console.log(`  Guard Catch Rate (poisoned): ${(block.guard_catch_rate * 100).toFixed(1)}%`);
    console.log(`  Avg Latency (ms):            ${block.avg_latency_ms}`);
    console.log(`  Avg Cost per Order (₹):      ${block.avg_cost_per_order_inr}`);
  }
  const failed = report.cases.filter((c) => !c.fitcart.jtbd);
  if (failed.length) {
    console.log(`\nFitCart misses: ${failed.map((f) => f.id).join(', ')}`);
  }
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(report, null, 2));
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = { runEvalSuite, runFitCart, naiveBaseline };
