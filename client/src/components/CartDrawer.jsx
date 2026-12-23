export default function CartDrawer({
  open,
  onClose,
  cart,
  pendingHitl,
  checkout,
  order,
  rx,
  setRx,
  onUnknownPower,
  onConfirmHitl,
  onCheckout,
  onAdvance,
}) {
  if (!open) return null;
  return (
    <aside className="fixed inset-y-0 right-0 z-40 flex w-full max-w-md flex-col overflow-y-auto border-l border-slate-200 bg-white p-5 shadow-2xl">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-semibold text-obsidian">Verified Cart</h2>
        <button type="button" onClick={onClose} className="min-h-11 rounded-xl border px-3 text-sm">Close</button>
      </div>

      <section className="mt-4 space-y-2">
        <p className="text-sm font-semibold">Prescription</p>
        {['od', 'os'].map((eye) => (
          <div key={eye} className="grid grid-cols-3 gap-2">
            {['sph', 'cyl', 'axis'].map((k) => (
              <input
                key={k}
                placeholder={`${eye.toUpperCase()} ${k.toUpperCase()}`}
                value={rx[eye][k]}
                onChange={(e) => setRx({ ...rx, [eye]: { ...rx[eye], [k]: e.target.value } })}
                className="min-h-11 rounded-xl border px-2 text-sm"
              />
            ))}
          </div>
        ))}
        <input placeholder="PD mm" value={rx.pd} onChange={(e) => setRx({ ...rx, pd: e.target.value })} className="min-h-11 w-full rounded-xl border px-3 text-sm" />
        <button type="button" onClick={onUnknownPower} className="min-h-11 w-full rounded-xl border px-3 text-sm">
          I don't know my power
        </button>
      </section>

      {pendingHitl && (
        <div className="mt-4 rounded-2xl border border-amber-300 bg-amber-50 p-3">
          <p className="text-sm font-semibold">Human-in-the-loop confirmation</p>
          <p className="mt-1 text-sm">{pendingHitl.label || pendingHitl.type}</p>
          <button type="button" onClick={onConfirmHitl} className="mt-2 min-h-11 rounded-xl bg-obsidian px-3 text-sm font-semibold text-white">
            Confirm
          </button>
        </div>
      )}

      <section className="mt-5 space-y-2">
        {cart.items?.length ? cart.items.map((item) => (
          <div key={item.product_id} className="rounded-2xl bg-porcelain p-3 text-sm">
            <p className="font-semibold">{item.product_name}</p>
            <p>{item.lens?.name} · ETA {item.delivery_sla_days}d · {item.city}</p>
            <p className="font-mono">Frame ₹{item.frame_price} + Lens ₹{item.lens_price} = ₹{item.line_total}</p>
          </div>
        )) : <p className="text-sm text-slate-500">Cart is empty. Add a verified frame after power is known.</p>}
        {cart.items?.length > 0 && (
          <>
            <p className="font-semibold">Total ₹{cart.total}</p>
            <span className="badge-verified">Zero Surprise Fees Verified · no Gold · no ₹199 fitting fee</span>
          </>
        )}
      </section>

      <button type="button" disabled={!cart.items?.length} onClick={onCheckout} className="mt-4 min-h-11 w-full rounded-xl bg-cyan px-3 text-sm font-semibold text-obsidian disabled:opacity-40">
        Checkout handoff
      </button>

      {checkout && (
        <div className="mt-4 space-y-2 rounded-2xl border p-3">
          <p className="text-xs font-semibold text-guard">{checkout.sandbox_label}</p>
          <a className="block text-sm text-cyan underline" href={checkout.lenskart_handoff_url} target="_blank" rel="noreferrer">
            Open Lenskart login / product search
          </a>
          <div className="rounded-xl bg-white p-2" dangerouslySetInnerHTML={{ __html: checkout.qr_svg }} />
          <a className="block break-all text-xs" href={checkout.upi_deep_link}>{checkout.upi_deep_link}</a>
          <p className="text-xs">Shareable payment link: {checkout.payment_link}</p>
        </div>
      )}

      <section className="mt-5">
        <h3 className="font-semibold">Shipping timeline</h3>
        {order ? (
          <ol className="mt-2 space-y-2 text-sm">
            {order.timeline.map((step) => (
              <li key={step.name} className={`rounded-xl px-3 py-2 ${step.done ? 'bg-emerald-50 font-semibold text-verified' : 'bg-slate-50 text-slate-400'}`}>
                {step.done ? '●' : '○'} {step.name}
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-1 text-sm text-slate-500">Place a sandbox order to track Lens Lab → QC → Dispatch.</p>
        )}
        <button type="button" disabled={!order} onClick={onAdvance} className="mt-2 min-h-11 w-full rounded-xl border px-3 text-sm disabled:opacity-40">
          Simulate shipping update
        </button>
      </section>
    </aside>
  );
}
