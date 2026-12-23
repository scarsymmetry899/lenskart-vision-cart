import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from './lib/api';
import FrameCard from './components/FrameCard';
import Inspector from './components/Inspector';
import TryOnStage from './components/TryOnStage';

const VIBES = ['Minimalist', 'Executive', 'Bold Statement', 'Retro Classic', 'Sporty Light', 'Pastel Transparent'];
const CITIES = ['Mumbai', 'Delhi', 'Bengaluru', 'Hyderabad', 'Chennai', 'Pune', 'Kolkata', 'Ahmedabad'];

const emptyRx = {
  od: { sph: '', cyl: '', axis: '' },
  os: { sph: '', cyl: '', axis: '' },
  pd: '',
  issued_on: '2026-06-01',
};

export default function App() {
  const [sessionId, setSessionId] = useState(null);
  const [profiles, setProfiles] = useState([]);
  const [face, setFace] = useState(null);
  const [presetId, setPresetId] = useState('preset-medium-oval');
  const [vibe, setVibe] = useState('Minimalist');
  const [city, setCity] = useState('Pune');
  const [cameraOn, setCameraOn] = useState(false);
  const [uploadedImage, setUploadedImage] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [frames, setFrames] = useState([]);
  const [selected, setSelected] = useState(null);
  const [cart, setCart] = useState({ items: [], total: 0 });
  const [pendingHitl, setPendingHitl] = useState(null);
  const [checkout, setCheckout] = useState(null);
  const [order, setOrder] = useState(null);
  const [graph, setGraph] = useState(null);
  const [traces, setTraces] = useState([]);
  const [economics, setEconomics] = useState(null);
  const [guard, setGuard] = useState(null);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [evalReport, setEvalReport] = useState(null);
  const [rx, setRx] = useState(emptyRx);
  const [muted, setMuted] = useState(false);
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [health, setHealth] = useState(null);
  const chatListRef = useRef(null);
  const recogRef = useRef(null);
  const [cities, setCities] = useState(CITIES.map((city) => ({ city, store_count: 1, home_eye_test: true })));

  const portrait = useMemo(
    () => profiles.find((p) => p.id === presetId)?.portrait || 'medium-oval',
    [profiles, presetId],
  );

  useEffect(() => {
    (async () => {
      const boot = await api.bootstrap();
      setSessionId(boot.sessionId);
      setProfiles(boot.face_profiles);
      setGraph(boot.graph);
      if (boot.cities?.length) setCities(boot.cities);
      setHealth(await api.health());
    })();
  }, []);

  useEffect(() => {
    const el = chatListRef.current;
    if (!el || messages.length === 0) return;
    el.scrollTop = el.scrollHeight;
  }, [messages]);

  function speak(text) {
    if (muted || !window.speechSynthesis || !text) return;
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 1.02;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
  }

  function applyTurn(data) {
    if (data.reply) {
      setMessages((m) => [...m, { role: 'assistant', text: data.reply }]);
      speak(data.reply);
    }
    if (data.frames) setFrames(data.frames);
    if (data.frames?.[0] && !selected) setSelected(data.frames[0]);
    if (data.cart) setCart(data.cart);
    if (data.pendingHitl !== undefined) setPendingHitl(data.pendingHitl);
    if (data.graph) setGraph(data.graph);
    if (data.traces) setTraces(data.traces);
    if (data.economics) setEconomics(data.economics);
    if (data.guard) setGuard(data.guard);
    if (data.order) setOrder(data.order);
    if (data.checkout) setCheckout(data.checkout);
    if (data.lens?.output?.lens || data.lens?.lens) {
      /* keep */
    }
  }

  async function refreshInspector() {
    if (!sessionId) return;
    const data = await api.inspector(sessionId);
    setGraph(data.graph);
    setTraces(data.traces);
    setEconomics(data.economics);
    setGuard(data.guard);
  }

  async function applyFace(nextFace, nextPreset) {
    setBusy(true);
    try {
      const data = await api.face({
        sessionId,
        face: nextFace,
        presetId: nextPreset,
        styleVibe: vibe,
        city,
        prescription: parsedRx(),
      });
      if (nextFace) setFace(nextFace);
      else if (nextPreset) {
        const preset = profiles.find((p) => p.id === nextPreset);
        if (preset) setFace({ ...preset, source: 'preset' });
      }
      applyTurn(data);
    } finally {
      setBusy(false);
    }
  }

  function parsedRx() {
    if (rx.od.sph === '' && rx.os.sph === '') return undefined;
    return {
      od: { sph: Number(rx.od.sph || 0), cyl: Number(rx.od.cyl || 0), axis: Number(rx.od.axis || 0) },
      os: { sph: Number(rx.os.sph || 0), cyl: Number(rx.os.cyl || 0), axis: Number(rx.os.axis || 0) },
      pd: rx.pd ? Number(rx.pd) : face?.pd_mm,
      issued_on: rx.issued_on,
    };
  }

  async function sendChat(text = input) {
    if (!text.trim() || !sessionId) return;
    setMessages((m) => [...m, { role: 'user', text }]);
    setInput('');
    setBusy(true);
    try {
      const data = await api.chat({
        sessionId,
        message: text,
        city,
        styleVibe: vibe,
        prescription: parsedRx(),
        face,
      });
      applyTurn(data);
    } finally {
      setBusy(false);
    }
  }

  function startVoice() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      setMessages((m) => [...m, { role: 'assistant', text: 'Voice input is not supported in this browser. Please type instead.' }]);
      return;
    }
    const recog = new SR();
    recog.lang = 'en-IN';
    recog.onresult = (e) => {
      const said = e.results[0][0].transcript;
      sendChat(said);
    };
    recog.onend = () => setListening(false);
    recogRef.current = recog;
    setListening(true);
    recog.start();
  }

  async function addFrame(frame) {
    setBusy(true);
    try {
      const data = await api.addToCart({
        sessionId,
        product_id: frame.product_id,
        prescription: parsedRx(),
      });
      applyTurn({ ...data, reply: data.reply });
      if (!data.ok && data.pendingHitl) setPendingHitl(data.pendingHitl);
    } finally {
      setBusy(false);
    }
  }

  async function confirmHitl() {
    const data = await api.confirmHitl({ sessionId });
    applyTurn(data);
    if (data.checkout) setCheckout(data.checkout);
  }

  async function startCheckout() {
    const data = await api.checkout({ sessionId, hitl_confirmed: false });
    setPendingHitl(data.pendingHitl);
    if (data.reply) setMessages((m) => [...m, { role: 'assistant', text: data.reply }]);
  }

  async function onUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setUploadedImage(url);
    setCameraOn(false);
    try {
      const { analyzeUploadedPhoto } = await import('./lib/faceScan');
      const measured = await analyzeUploadedPhoto(url);
      if (measured) {
        setFace(measured);
        await applyFace(measured);
      }
    } catch {
      setMessages((m) => [...m, { role: 'assistant', text: 'I could not read that photo. Try another portrait or pick a preset face.' }]);
    }
  }

  return (
    <div className="min-h-screen bg-mist text-navy">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1500px] items-center justify-between px-4 py-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-teal">Lenskart × GrowthX · Track 04</p>
            <h1 className="font-display text-3xl">FitCart AI</h1>
          </div>
          <div className="flex items-center gap-2">
            <span className="badge-verified">{health?.catalog_source === 'local' ? 'Local dataset' : 'Synthetic demo catalog'}</span>
            <button type="button" onClick={() => { setInspectorOpen(true); refreshInspector(); }} className="rounded-xl bg-navy px-4 py-2 text-sm font-semibold text-white">
              AI Engineer Inspector
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1500px] gap-4 px-4 py-4 lg:grid-cols-[320px_minmax(0,1fr)_340px]">
        <section className="panel p-4 space-y-4">
          <h2 className="font-display text-xl">Face scan + style</h2>
          <TryOnStage
            cameraOn={cameraOn}
            portrait={portrait}
            product={selected}
            face={face}
            uploadedImage={uploadedImage}
            onMeasured={(measured) => {
              setFace((prev) => {
                if (prev && Math.abs(prev.face_width_mm - measured.face_width_mm) < 2 && prev.source === 'webcam') return prev;
                return measured;
              });
            }}
          />
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setCameraOn((v) => !v)} className="rounded-xl bg-navy px-3 py-2 text-sm font-semibold text-white">
              {cameraOn ? 'Stop camera' : 'Live webcam scan'}
            </button>
            <label className="rounded-xl border border-navy px-3 py-2 text-sm font-semibold cursor-pointer">
              Upload photo
              <input type="file" accept="image/*" className="hidden" onChange={onUpload} />
            </label>
            {cameraOn && face?.source === 'webcam' && (
              <button type="button" onClick={() => applyFace(face)} className="rounded-xl bg-teal px-3 py-2 text-sm font-semibold text-white">
                Use live measurements
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {profiles.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setPresetId(p.id);
                  setFace({ ...p, source: 'preset' });
                  setCameraOn(false);
                  setUploadedImage(null);
                  applyFace(null, p.id);
                }}
                className={`rounded-xl border px-2 py-2 text-left text-xs ${presetId === p.id ? 'border-teal bg-teal/10' : 'border-slate-200'}`}
              >
                <span className="block font-semibold">{p.label}</span>
                {p.face_shape} · PD {p.pd_mm}
              </button>
            ))}
          </div>
          {face && (
            <div className="rounded-xl bg-mist p-3 text-sm">
              <p><strong>{face.face_shape}</strong> · {face.face_width_mm} mm · PD {face.pd_mm}</p>
              <p className="text-slate-500">Size band {face.recommended_size_band || 'auto'} · fit window ±5 mm</p>
            </div>
          )}
          <div>
            <p className="text-sm font-semibold mb-2">Style vibe</p>
            <div className="flex flex-wrap gap-2">
              {VIBES.map((v) => (
                <button key={v} type="button" onClick={() => setVibe(v)} className={`rounded-full px-3 py-1 text-xs font-semibold ${vibe === v ? 'bg-navy text-white' : 'bg-slate-100'}`}>
                  {v}
                </button>
              ))}
            </div>
          </div>
          <label className="block text-sm font-semibold">
            Delivery city
            <select value={city} onChange={(e) => setCity(e.target.value)} className="mt-1 w-full rounded-xl border px-3 py-2">
              {cities.map((c) => <option key={c.city} value={c.city}>{c.city}{c.store_count ? ` · ${c.store_count} stores` : ''}</option>)}
            </select>
          </label>
          <div className="space-y-2">
            <p className="text-sm font-semibold">Prescription</p>
            {['od', 'os'].map((eye) => (
              <div key={eye} className="grid grid-cols-3 gap-2">
                {['sph', 'cyl', 'axis'].map((k) => (
                  <input
                    key={k}
                    placeholder={`${eye.toUpperCase()} ${k.toUpperCase()}`}
                    value={rx[eye][k]}
                    onChange={(e) => setRx({ ...rx, [eye]: { ...rx[eye], [k]: e.target.value } })}
                    className="rounded-lg border px-2 py-1 text-sm"
                  />
                ))}
              </div>
            ))}
            <input placeholder="PD mm" value={rx.pd} onChange={(e) => setRx({ ...rx, pd: e.target.value })} className="w-full rounded-lg border px-2 py-1 text-sm" />
            <button type="button" onClick={() => sendChat("I don't know my power")} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
              I don't know my power
            </button>
          </div>
        </section>

        <section className="panel p-4 flex flex-col min-h-[80vh]">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl">Voice + chat shopper</h2>
            <div className="flex gap-2">
              <button type="button" onClick={() => setMuted((m) => !m)} className="rounded-lg border px-3 py-1 text-xs">{muted ? 'Unmute TTS' : 'Mute TTS'}</button>
              <button type="button" onClick={startVoice} className={`rounded-lg px-3 py-1 text-xs font-semibold text-white ${listening ? 'bg-guard' : 'bg-teal'}`}>
                {listening ? 'Listening…' : 'Mic'}
              </button>
            </div>
          </div>
          <div ref={chatListRef} className="mt-3 flex-1 space-y-3 overflow-y-auto rounded-2xl bg-mist p-3 max-h-[420px]">
            {messages.length === 0 && (
              <p className="text-sm text-slate-500">Ask in English or Hinglish: “rectangle frames under ₹2000 delivered to Pune by Friday with blue-cut”.</p>
            )}
            {messages.map((m, i) => (
              <div key={i} className={`max-w-[90%] rounded-2xl px-3 py-2 text-sm ${m.role === 'user' ? 'ml-auto bg-navy text-white' : 'bg-white border'}`}>
                {m.text}
              </div>
            ))}
          </div>
          <form
            className="mt-3 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              sendChat();
            }}
          >
            <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Type or speak your fit, budget, city, power…" className="flex-1 rounded-xl border px-3 py-2" />
            <button type="submit" disabled={busy} className="rounded-xl bg-navy px-4 py-2 text-sm font-semibold text-white">Send</button>
          </form>
          {pendingHitl && (
            <div className="mt-3 rounded-2xl border border-amber-300 bg-amber-50 p-3">
              <p className="text-sm font-semibold">Human-in-the-loop confirmation</p>
              <p className="text-sm mt-1">{pendingHitl.label || (pendingHitl.type === 'collect_prescription' ? 'Add your prescription details to continue.' : pendingHitl.type === 'checkout' ? 'Confirm sandbox checkout and Lenskart account handoff' : pendingHitl.type)}</p>
              <button type="button" onClick={confirmHitl} className="mt-2 rounded-xl bg-navy px-3 py-2 text-sm font-semibold text-white">
                Confirm
              </button>
            </div>
          )}
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {frames.map((frame) => (
              <FrameCard
                key={frame.product_id}
                frame={frame}
                onTryOn={setSelected}
                onAdd={addFrame}
              />
            ))}
          </div>
        </section>

        <section className="panel p-4 space-y-4">
          <h2 className="font-display text-xl">Verified cart</h2>
          {cart.items?.length ? (
            <div className="space-y-2">
              {cart.items.map((item) => (
                <div key={item.product_id} className="rounded-xl bg-mist p-3 text-sm">
                  <p className="font-semibold">{item.product_name}</p>
                  <p>{item.lens?.name} · ETA {item.delivery_sla_days}d · {item.city}</p>
                  <p>Frame ₹{item.frame_price} + Lens ₹{item.lens_price} = ₹{item.line_total}</p>
                </div>
              ))}
              <p className="font-semibold">Total ₹{cart.total}</p>
              <span className="badge-verified">Zero Surprise Fees Verified · no Gold · no ₹199 fitting fee</span>
            </div>
          ) : (
            <p className="text-sm text-slate-500">Cart is empty. Add a verified frame after power is known.</p>
          )}
          <button type="button" disabled={!cart.items?.length} onClick={startCheckout} className="w-full rounded-xl bg-teal px-3 py-2 text-sm font-semibold text-white disabled:opacity-40">
            Checkout handoff
          </button>
          {checkout && (
            <div className="space-y-2 rounded-2xl border p-3">
              <p className="text-xs font-semibold text-guard">{checkout.sandbox_label}</p>
              <a className="block text-sm text-teal underline" href={checkout.lenskart_handoff_url} target="_blank" rel="noreferrer">
                Open Lenskart login / product search
              </a>
              <div className="rounded-xl bg-white p-2" dangerouslySetInnerHTML={{ __html: checkout.qr_svg }} />
              <a className="block break-all text-xs" href={checkout.upi_deep_link}>{checkout.upi_deep_link}</a>
              <p className="text-xs">Shareable payment link: {checkout.payment_link}</p>
            </div>
          )}
          <div>
            <h3 className="font-semibold">Shipping coordinator</h3>
            {order ? (
              <ol className="mt-2 space-y-1 text-sm">
                {order.timeline.map((step) => (
                  <li key={step.name} className={step.done ? 'text-verified font-semibold' : 'text-slate-400'}>
                    {step.done ? '●' : '○'} {step.name}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-slate-500 mt-1">Place a sandbox order to track Lens Lab → QC → Dispatch.</p>
            )}
            <button type="button" disabled={!order} onClick={async () => applyTurn(await api.advanceShipping({ sessionId }))} className="mt-2 w-full rounded-xl border px-3 py-2 text-sm disabled:opacity-40">
              Simulate shipping update
            </button>
          </div>
        </section>
      </main>

      <Inspector
        open={inspectorOpen}
        onClose={() => setInspectorOpen(false)}
        graph={graph}
        traces={traces}
        economics={economics}
        evalReport={evalReport}
        guard={guard}
        onPoison={async () => {
          const data = await api.poisonTest({ sessionId });
          setGuard(data.verdict);
          setMessages((m) => [...m, { role: 'assistant', text: `${data.verdict.verdict}: ${data.verdict.message}` }]);
          refreshInspector();
        }}
        onRunEval={async () => setEvalReport(await api.runEval())}
        onCapture={async () => {
          await api.captureFailure({
            label: 'inspector-capture',
            input: { message: messages.at(-1)?.text, face, city },
            observed: { reply: messages.at(-1)?.text, guard },
          });
        }}
      />
    </div>
  );
}
