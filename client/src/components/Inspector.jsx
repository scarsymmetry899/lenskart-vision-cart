export default function Inspector({
  open,
  onClose,
  graph,
  traces,
  economics,
  evalReport,
  onRunEval,
  onPoison,
  onCapture,
  guard,
}) {
  if (!open) return null;
  return (
    <aside className="fixed inset-y-0 right-0 z-50 w-full max-w-xl overflow-y-auto border-l border-slate-200 bg-white p-5 shadow-2xl">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-semibold text-obsidian">AI Engineer Inspector</h2>
        <button type="button" onClick={onClose} className="rounded-lg border px-3 py-1 text-sm">Close</button>
      </div>
      <p className="mt-1 text-sm text-slate-500">Live context graph, step traces, guard verdicts, unit economics, and the 30-case eval loop.</p>

      <section className="mt-5">
        <h3 className="font-semibold text-navy">Session Context Graph</h3>
        <div className="mt-2 grid gap-2">
          {(graph?.nodes || []).map((node) => (
            <div key={node.id} className="rounded-xl bg-mist p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-teal">{node.id}</p>
              <pre className="mt-1 overflow-x-auto text-[11px] text-slate-600">{JSON.stringify(node.value, null, 2)}</pre>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-5">
        <h3 className="font-semibold text-navy">Per-step execution trace</h3>
        <div className="mt-2 space-y-2">
          {(traces || []).slice(-16).map((step, idx) => (
            <div key={`${step.skill}-${idx}`} className="rounded-xl border border-slate-200 p-3 text-sm">
              <div className="flex justify-between gap-2">
                <span className="font-semibold">{step.skill}</span>
                <span className="text-xs text-slate-500">{step.latency_ms ?? 0} ms · {step.model_tier || 'n/a'} · ₹{step.cost_inr ?? 0}</span>
              </div>
              {step.output?.verdict && (
                <p className={step.output.verdict === 'GUARD_BLOCKED' ? 'badge-guard mt-2' : 'badge-verified mt-2'}>
                  {step.output.verdict} {step.output.code || ''}
                </p>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="mt-5 rounded-2xl bg-mist p-4">
        <h3 className="font-semibold text-navy">Unit economics</h3>
        <p className="text-sm text-slate-600 mt-1">
          Turns {economics?.turns || 0} · Cost ₹{economics?.cost_inr || 0} · Gemini {economics?.gemini_live ? 'live' : economics?.gemini_enabled ? 'keyed' : 'off'}
          {economics?.gemini_model ? ` · ${economics.gemini_model}` : ''}
          {economics?.gemini_calls != null ? ` · ${economics.gemini_calls} successful calls` : ''}
          {economics?.gemini_failures ? ` · ${economics.gemini_failures} failed` : ''}
        </p>
        {guard && (
          <p className={guard.verdict === 'GUARD_BLOCKED' ? 'badge-guard mt-2' : 'badge-verified mt-2'}>
            Last guard: {guard.verdict} {guard.code}
          </p>
        )}
      </section>

      <div className="mt-5 flex flex-wrap gap-2">
        <button type="button" onClick={onPoison} className="rounded-xl bg-guard px-3 py-2 text-sm font-semibold text-white">
          Test Poisoned Action
        </button>
        <button type="button" onClick={onRunEval} className="rounded-xl bg-navy px-3 py-2 text-sm font-semibold text-white">
          Run 30-case eval
        </button>
        <button type="button" onClick={onCapture} className="rounded-xl border border-navy px-3 py-2 text-sm font-semibold text-navy">
          Capture Failure to Eval Set
        </button>
      </div>

      {evalReport && (
        <section className="mt-5">
          <h3 className="font-semibold text-navy">Eval comparison</h3>
          <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
            {['naive', 'fitcart'].map((key) => (
              <div key={key} className="rounded-xl border p-3">
                <p className="font-semibold capitalize">{evalReport[key].engine}</p>
                <p>JTBD {(evalReport[key].jtbd_pass_rate * 100).toFixed(1)}%</p>
                <p>Fit violations {(evalReport[key].fit_violation_rate * 100).toFixed(1)}%</p>
                <p>Guard catch {(evalReport[key].guard_catch_rate * 100).toFixed(1)}%</p>
                <p>Latency {evalReport[key].avg_latency_ms} ms</p>
                <p>Cost ₹{evalReport[key].avg_cost_per_order_inr}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </aside>
  );
}
