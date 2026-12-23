function RxField({ label, value, onChange }) {
  return (
    <label className="block text-[11px] font-semibold text-slate-500">
      {label}
      <input
        value={value}
        onChange={onChange}
        className="mt-1 min-h-11 w-full rounded-xl border px-2 text-sm text-obsidian"
      />
    </label>
  );
}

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
  const item = cart.items?.[0];
  return (
    <aside className="fixed inset-y-0 right-0 z-40 flex w-full max-w-md flex-col overflow-y-auto border-l border-slate-200 bg-white p-5 shadow-2xl">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-semibold text-obsidian">Verified Cart</h2>
        <button type="button" onClick={onClose} className="min-h-11 rounded-xl border px-3 text-sm">Close</button>
      </div>

      <section className="mt-4 space-y-3">
        <p className="text-sm font-semibold">Prescription</p>
        <div className="grid grid-cols-3 gap-2">
          <RxField label="Right Eye (OD) SPH" value={rx.od.sph} onChange={(e) => setRx({ ...rx, od: { ...rx.od, sph: e.target.value } })} />
          <RxField label="OD CYL" value={rx.od.cyl} onChange={(e) => setRx({ ...rx, od: { ...rx.od, cyl: e.target.value } })} />
          <RxField label="OD AXIS" value={rx.od.axis} onChange={(e) => setRx({ ...rx, od: { ...rx.od, axis: e.target.value } })} />
        </div>
        <div className="grid grid-cols-3 gap-2">
          <RxField label="Left Eye (OS) SPH" value={rx.os.sph} onChange={(e) => setRx({ ...rx, os: { ...rx.os, sph: e.target.value } })} />
          <RxField label="OS CYL" value={rx.os.cyl} onChange={(e) => setRx({ ...rx, os: { ...rx.os, cyl: e.target.value } })} />
          <RxField label="OS AXIS" value={rx.os.axis} onChange={(e) => setRx({ ...rx, os: { ...rx.os, axis: e.target.value } })} />
        </div>
        <RxField label="PD (mm)" value={rx.pd} onChange={(e) => setRx({ ...rx, pd: e.target.value })} />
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
        {item ? (
          <>
            <div className="rounded-2xl bg-porcelain p-3 text-sm">
              <p className="font-semibold">{item.product_name}</p>
              <p>{item.lens?.name} · ETA {item.delivery_sla_days}d · {item.city}</p>
            </div>
            <dl className="space-y-1 rounded-2xl border p-3 text-sm">
              <div className="flex justify-between"><dt>Frame</dt><dd>₹{item.frame_price}</dd></div>
              <div className="flex justify-between"><dt>Lens</dt><dd>₹{item.lens_price}</dd></div>
              <div className="flex justify-between"><dt>Fitting Fee</dt><dd>₹0</dd></div>
              <div className="flex justify-between"><dt>Gold Membership</dt><dd>₹0</dd></div>
              <div className="flex justify-between font-semibold"><dt>Total</dt><dd>₹{cart.total}</dd></div>
            </dl>
            <span className="badge-verified">Zero Surprise Fees Verified</span>
          </>
        ) : (
          <p className="text-sm text-slate-500">Cart is empty. Add a verified frame after power is known.</p>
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
