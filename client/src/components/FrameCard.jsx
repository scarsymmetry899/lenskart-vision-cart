export default function FrameCard({ frame, active = false, onView3D, onTryOn, onAdd }) {
  const exact = frame.fit_delta_mm != null && Math.abs(frame.fit_delta_mm) <= 1;
  const delta = frame.fit_delta_mm;
  const fitLabel = frame.frame_width_mm
    ? `${frame.frame_width_mm}mm · ${delta == null ? 'fit' : `${delta > 0 ? '+' : ''}${delta}mm ${exact ? 'Exact Fit' : 'in window'}`}`
    : 'Fit pending';

  return (
    <article className={`overflow-hidden rounded-3xl border bg-white shadow-sm ${active ? 'border-cyan ring-2 ring-cyan/30' : 'border-slate-200/80'}`}>
      <div className="relative bg-gradient-to-b from-slate-100 to-white px-4 pb-2 pt-4">
        <span className="absolute right-3 top-3 rounded-full bg-obsidian px-2 py-1 font-mono text-[10px] font-semibold text-white">3D</span>
        <img src={frame.image_url} alt={frame.product_name} className="mx-auto h-28 w-full object-contain drop-shadow-md" />
      </div>
      <div className="p-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-cyan">{frame.brand_name}</p>
        <h3 className="mt-1 text-base font-semibold leading-snug text-obsidian">{frame.product_name}</h3>
        <p className="mt-2 text-xl font-semibold text-obsidian">₹{Number(frame.price).toLocaleString('en-IN')}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <span className={exact ? 'badge-verified' : 'inline-flex rounded-full bg-cyan/10 px-2.5 py-1 text-xs font-semibold text-cyan'}>
            {fitLabel}
          </span>
          {frame.stock && (
            <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600">
              {frame.stock.in_stock ? `${frame.stock.city || 'Network'} · ${frame.stock.delivery_sla_days}d` : 'Out of stock'}
            </span>
          )}
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <button type="button" onClick={() => onView3D(frame)} className="min-h-11 rounded-xl border border-obsidian/15 px-2 text-xs font-semibold text-obsidian">
            3D View
          </button>
          <button type="button" onClick={() => onTryOn(frame)} className="min-h-11 rounded-xl border border-obsidian/15 px-2 text-xs font-semibold text-obsidian">
            Try AR
          </button>
          <button type="button" onClick={() => onAdd(frame)} className="min-h-11 rounded-xl bg-obsidian px-2 text-xs font-semibold text-white">
            Add to Cart
          </button>
        </div>
      </div>
    </article>
  );
}
