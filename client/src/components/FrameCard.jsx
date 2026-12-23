import { useRef } from 'react';

export default function FrameCard({ frame, lensPrice = 0, onView3D, onTryOn, onAdd }) {
  const ref = useRef(null);

  function onMove(e) {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    el.style.transform = `perspective(900px) rotateX(${(0.5 - y) * 8}deg) rotateY(${(x - 0.5) * 10}deg)`;
    el.style.setProperty('--sx', `${x * 100}%`);
    el.style.setProperty('--sy', `${y * 100}%`);
  }

  function onLeave() {
    if (ref.current) ref.current.style.transform = 'perspective(900px) rotateX(0) rotateY(0)';
  }

  const total = Number(frame.price || 0) + Number(lensPrice || 0);
  const exact = frame.fit_delta_mm != null && Math.abs(frame.fit_delta_mm) <= 1;

  return (
    <article
      ref={ref}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      className="frame-card group relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-4 shadow-sm transition-transform duration-150"
    >
      <div className="pointer-events-none absolute inset-0 opacity-0 transition group-hover:opacity-100" style={{ background: 'radial-gradient(420px circle at var(--sx,50%) var(--sy,40%), rgba(0,194,209,0.16), transparent 42%)' }} />
      <div className="relative flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-cyan">{frame.brand_name}</p>
          <h3 className="mt-1 text-base font-semibold leading-snug text-obsidian">{frame.product_name}</h3>
        </div>
        <span className="rounded-full bg-slate-100 px-2 py-1 font-mono text-[11px] text-slate-600">3D</span>
      </div>
      <img src={frame.image_url} alt={frame.product_name} className="relative mt-3 h-32 w-full rounded-2xl bg-porcelain object-contain p-2" />
      <p className="relative mt-3 font-mono text-xs text-slate-500">
        {frame.lens_width_mm}-{frame.bridge_mm}-{frame.temple_length_mm} · {frame.frame_width_mm} mm · {frame.frame_shape}
      </p>
      <div className="relative mt-2 flex flex-wrap gap-2">
        {frame.fit_badge && (
          <span className={exact ? 'badge-verified' : 'inline-flex rounded-full bg-cyan/10 px-2.5 py-1 text-xs font-semibold text-cyan'}>
            {exact ? 'Exact Fit' : frame.fit_badge}
          </span>
        )}
        {frame.stock && (
          <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600">
            {frame.stock.in_stock ? `${frame.stock.city || 'Network'} · ${frame.stock.delivery_sla_days}d ETA` : 'Out of stock'}
          </span>
        )}
      </div>
      <p className="relative mt-3 font-mono text-sm text-obsidian">
        Frame ₹{frame.price}{lensPrice ? ` + Lens ₹${lensPrice} = ₹${total}` : ''}
      </p>
      <div className="relative mt-3 grid grid-cols-3 gap-2">
        <button type="button" onClick={() => onView3D(frame)} className="min-h-11 rounded-xl border border-obsidian/15 px-2 text-xs font-semibold text-obsidian">
          View in 3D
        </button>
        <button type="button" onClick={() => onTryOn(frame)} className="min-h-11 rounded-xl border border-obsidian/15 px-2 text-xs font-semibold text-obsidian">
          Try in AR
        </button>
        <button type="button" onClick={() => onAdd(frame)} className="min-h-11 rounded-xl bg-obsidian px-2 text-xs font-semibold text-white">
          Verified Add
        </button>
      </div>
    </article>
  );
}
