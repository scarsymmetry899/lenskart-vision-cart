export default function FrameCard({ frame, onTryOn, onAdd }) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
      <div className="flex gap-3">
        <img src={frame.image_url} alt={frame.product_name} className="h-20 w-32 rounded-xl bg-mist object-contain" />
        <div className="min-w-0 flex-1">
          <p className="text-xs uppercase tracking-wide text-teal font-semibold">{frame.brand_name}</p>
          <h3 className="font-semibold text-navy truncate">{frame.product_name}</h3>
          <p className="text-xs text-slate-500">
            {frame.lens_width_mm}-{frame.bridge_mm}-{frame.temple_length_mm} · {frame.frame_width_mm} mm · {frame.frame_shape} · {frame.rim_type}
          </p>
          <p className="text-sm font-semibold text-navy mt-1">₹{frame.price}</p>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {frame.fit_badge && <span className="badge-verified">{frame.fit_badge}</span>}
        {frame.stock && (
          <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600">
            {frame.stock.in_stock ? `${frame.stock.city || 'Network'} · ${frame.stock.delivery_sla_days}d ETA` : 'Out of stock'}
          </span>
        )}
      </div>
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={() => onTryOn(frame)} className="flex-1 rounded-xl border border-navy px-3 py-2 text-sm font-semibold text-navy">
          Try On in AR
        </button>
        <button type="button" onClick={() => onAdd(frame)} className="flex-1 rounded-xl bg-teal px-3 py-2 text-sm font-semibold text-white">
          Verified Add to Cart
        </button>
      </div>
    </article>
  );
}
