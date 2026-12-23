import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { api } from './lib/api';
import { analyzeUploadedPhoto } from './lib/faceScan';
import CartDrawer from './components/CartDrawer';
import FrameCard from './components/FrameCard';
import Inspector from './components/Inspector';
import TryOnStage from './components/TryOnStage';

const Frame3DViewer = lazy(() => import('./components/Frame3DViewer'));

const VIBES = ['Minimalist', 'Executive', 'Bold Statement', 'Retro Classic', 'Sporty Light', 'Pastel Transparent'];
const CITIES = ['Mumbai', 'Delhi', 'Bengaluru', 'Hyderabad', 'Chennai', 'Pune', 'Kolkata', 'Ahmedabad'];
const PROMPTS = [
  'black rectangle frames under Rs 2,000, blue-cut, Pune by Friday',
  'retro classic frames for a round face',
  "I don't know my power",
];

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
  const [cartOpen, setCartOpen] = useState(false);
  const [evalReport, setEvalReport] = useState(null);
  const [rx, setRx] = useState(emptyRx);
  const [muted, setMuted] = useState(false);
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [health, setHealth] = useState(null);
  const [stageMode, setStageMode] = useState('3d');
  const [lensTint, setLensTint] = useState('clear');
  const chatListRef = useRef(null);
  const recogRef = useRef(null);
  const [cities, setCities] = useState(CITIES.map((c) => ({ city: c, store_count: 1, home_eye_test: true })));

  const portrait = useMemo(
    () => profiles.find((p) => p.id === presetId)?.portrait || 'medium-oval',
    [profiles, presetId],
  );

  const lensPrice = useMemo(() => {
    if (lensTint === 'blue-cut') return 600;
    if (rx.od.sph !== '' || rx.os.sph !== '') return 800;
    return 0;
  }, [lensTint, rx]);

  useEffect(() => {
    (async () => {
      const boot = await api.bootstrap();
      setSessionId(boot.sessionId);
      setProfiles(boot.face_profiles);
      setGraph(boot.graph);
      if (boot.cities?.length) setCities(boot.cities);
      setHealth(await api.health());
      const preset = (boot.face_profiles || []).find((p) => p.id === 'preset-medium-oval') || boot.face_profiles?.[0];
      if (preset) {
        setFace({ ...preset, source: 'preset' });
        const data = await api.face({
          sessionId: boot.sessionId,
          presetId: preset.id,
          styleVibe: 'Minimalist',
          city: 'Pune',
        });
        applyTurn(data);
      }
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
    if (data.cart) {
      setCart(data.cart);
      if (data.cart.items?.length) setCartOpen(true);
    }
    if (data.pendingHitl !== undefined) setPendingHitl(data.pendingHitl);
    if (data.graph) setGraph(data.graph);
    if (data.traces) setTraces(data.traces);
    if (data.economics) setEconomics(data.economics);
    if (data.guard) setGuard(data.guard);
    if (data.order) setOrder(data.order);
    if (data.checkout) setCheckout(data.checkout);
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
    if (/blue[-\s]?cut/i.test(text)) setLensTint('blue-cut');
    if (/polar/i.test(text)) setLensTint('polarised');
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
    recog.onresult = (e) => sendChat(e.results[0][0].transcript);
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
      setCartOpen(true);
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
    setCartOpen(true);
    if (data.reply) setMessages((m) => [...m, { role: 'assistant', text: data.reply }]);
  }

  async function onUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setUploadedImage(url);
    setCameraOn(false);
    setStageMode('scan');
    try {
      const measured = await analyzeUploadedPhoto(url);
      if (measured) {
        setFace(measured);
        await applyFace(measured);
      }
    } catch {
      setMessages((m) => [...m, { role: 'assistant', text: 'I could not read that photo. Try another portrait or pick a preset face.' }]);
    }
  }

  const fitBadge = selected && face
    ? `${selected.frame_width_mm}mm frame · ${selected.frame_width_mm - face.face_width_mm}mm ${Math.abs(selected.frame_width_mm - face.face_width_mm) <= 1 ? 'Exact Fit' : 'in window'}`
    : 'Scan or pick a preset to unlock true-size fit';

  return (
    <div className="min-h-screen bg-porcelain text-obsidian">
      <header className="sticky top-0 z-30 border-b border-white/40 bg-white/75 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-obsidian text-sm font-semibold text-white">FC</div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-cyan">Optical Studio</p>
              <h1 className="whitespace-nowrap text-xl font-semibold">FitCart AI</h1>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <label className="hidden items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-sm md:flex">
              <span className="text-slate-500">Deliver to</span>
              <select value={city} onChange={(e) => setCity(e.target.value)} className="bg-transparent font-semibold outline-none">
                {cities.map((c) => <option key={c.city} value={c.city}>{c.city}</option>)}
              </select>
            </label>
            <span className={`rounded-full px-3 py-2 text-xs font-semibold ${listening ? 'bg-cyan text-obsidian' : 'bg-slate-100 text-slate-600'}`}>
              {listening ? 'Voice live' : 'Voice ready'}
            </span>
            <button type="button" onClick={() => setCartOpen(true)} className="min-h-11 rounded-full bg-obsidian px-4 text-sm font-semibold text-white">
              Cart {cart.items?.length || 0} · ₹{cart.total || 0}
            </button>
            <button type="button" onClick={() => { setInspectorOpen(true); refreshInspector(); }} className="min-h-11 rounded-full border border-obsidian/15 px-4 text-sm font-semibold">
              AI Engineer Inspector
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1440px] gap-5 px-4 py-5 lg:grid-cols-[0.45fr_0.55fr]">
        <section className="space-y-4">
          <div className="flex rounded-full bg-white p-1 shadow-sm">
            {[
              ['3d', '3D Studio'],
              ['ar', 'AR Try-On'],
              ['scan', 'Face Scan'],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setStageMode(id);
                  if (id !== 'scan') setCameraOn(false);
                }}
                className={`min-h-11 flex-1 rounded-full text-sm font-semibold ${stageMode === id ? 'bg-obsidian text-white' : 'text-slate-600'}`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="relative overflow-hidden rounded-[28px] bg-obsidian shadow-xl">
            <div className="h-[340px]">
              {stageMode === '3d' ? (
                <Suspense fallback={<div className="flex h-full items-center justify-center text-white/70">Loading 3D studio…</div>}>
                  <Frame3DViewer product={selected} face={face} lensTint={lensTint} />
                </Suspense>
              ) : (
                <TryOnStage
                  cameraOn={cameraOn || stageMode === 'scan'}
                  portrait={portrait}
                  product={selected}
                  face={face}
                  uploadedImage={uploadedImage}
                  scanning={stageMode === 'scan' || cameraOn}
                  onMeasured={(measured) => {
                    setFace((prev) => {
                      if (prev && Math.abs(prev.face_width_mm - measured.face_width_mm) < 2 && prev.source === 'webcam') return prev;
                      return measured;
                    });
                  }}
                />
              )}
            </div>
            <div className="absolute bottom-3 left-3 right-3 flex flex-col gap-2">
              <span className="w-fit rounded-full bg-white/90 px-3 py-2 text-xs font-semibold text-obsidian backdrop-blur">{fitBadge}</span>
              <div className="flex flex-wrap gap-2">
                {['clear', 'blue-cut', 'polarised'].map((tint) => (
                  <button key={tint} type="button" onClick={() => setLensTint(tint)} className={`rounded-full px-3 py-2 text-xs font-semibold ${lensTint === tint ? 'bg-cyan text-obsidian' : 'bg-white/15 text-white'}`}>
                    {tint}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-[24px] bg-white p-4 shadow-sm">
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => { setStageMode('scan'); setCameraOn(true); }} className="min-h-11 rounded-xl bg-obsidian px-4 text-sm font-semibold text-white">
                {cameraOn ? 'Scanning…' : 'Webcam scan'}
              </button>
              <label className="inline-flex min-h-11 cursor-pointer items-center rounded-xl border px-4 text-sm font-semibold">
                Upload photo
                <input type="file" accept="image/*" className="hidden" onChange={onUpload} />
              </label>
              {cameraOn && face?.source === 'webcam' && (
                <button type="button" onClick={() => applyFace(face)} className="min-h-11 rounded-xl bg-cyan px-4 text-sm font-semibold text-obsidian">
                  Use live measurements
                </button>
              )}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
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
                  className={`min-h-11 rounded-2xl border px-3 py-2 text-left text-xs ${presetId === p.id ? 'border-cyan bg-cyan/10' : 'border-slate-200'}`}
                >
                  <span className="block font-semibold">{p.label}</span>
                  {p.face_shape} · PD {p.pd_mm}
                </button>
              ))}
            </div>
            {face && (
              <p className="mt-3 text-sm text-slate-600">
                <strong>{face.face_shape}</strong> · {face.face_width_mm} mm · PD {face.pd_mm} · ±5 mm fit zone
              </p>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              {VIBES.map((v) => (
                <button key={v} type="button" onClick={() => setVibe(v)} className={`min-h-11 rounded-full px-3 text-xs font-semibold ${vibe === v ? 'bg-obsidian text-white' : 'bg-slate-100'}`}>
                  {v}
                </button>
              ))}
            </div>
            <label className="mt-4 block text-sm font-semibold md:hidden">
              Delivery city
              <select value={city} onChange={(e) => setCity(e.target.value)} className="mt-1 min-h-11 w-full rounded-xl border px-3">
                {cities.map((c) => <option key={c.city} value={c.city}>{c.city}</option>)}
              </select>
            </label>
          </div>
        </section>

        <section className="space-y-4">
          <div className="rounded-[28px] bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xl font-semibold">Voice + chat shopper</h2>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setMuted((m) => !m)} className="min-h-11 rounded-full border px-3 text-xs">{muted ? 'Unmute' : 'Mute TTS'}</button>
                <button type="button" onClick={startVoice} className={`voice-btn min-h-11 min-w-11 rounded-full px-4 text-xs font-semibold text-white ${listening ? 'bg-guard' : 'bg-cyan text-obsidian'}`}>
                  {listening ? <span className="wave" /> : 'Mic'}
                </button>
              </div>
            </div>
            <div ref={chatListRef} className="mt-3 max-h-[150px] space-y-3 overflow-y-auto rounded-2xl bg-porcelain p-3">
              {messages.length === 0 && (
                <p className="text-sm text-slate-500">Ask in English or Hinglish. Try a prompt chip below.</p>
              )}
              {messages.map((m, i) => (
                <div key={i} className={`max-w-[90%] rounded-2xl px-3 py-2 text-sm ${m.role === 'user' ? 'ml-auto bg-obsidian text-white' : 'bg-white border'}`}>
                  {m.text}
                </div>
              ))}
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {PROMPTS.map((p) => (
                <button key={p} type="button" onClick={() => sendChat(p)} className="rounded-full bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-600">
                  {p}
                </button>
              ))}
            </div>
            {pendingHitl && (
              <div className="mt-3 rounded-2xl border border-amber-300 bg-amber-50 p-3">
                <p className="text-sm font-semibold">Human-in-the-loop confirmation</p>
                <p className="mt-1 text-sm">{pendingHitl.label || pendingHitl.type}</p>
                <button type="button" onClick={confirmHitl} className="mt-2 min-h-11 rounded-xl bg-obsidian px-3 text-sm font-semibold text-white">
                  Confirm
                </button>
              </div>
            )}
            <form
              className="mt-3 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                sendChat();
              }}
            >
              <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Type or speak your fit, budget, city, power…" className="min-h-11 flex-1 rounded-xl border px-3" />
              <button type="submit" disabled={busy} className="min-h-11 rounded-xl bg-obsidian px-4 text-sm font-semibold text-white">Send</button>
            </form>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {frames.map((frame) => (
              <FrameCard
                key={frame.product_id}
                frame={frame}
                lensPrice={lensPrice}
                onView3D={(f) => { setSelected(f); setStageMode('3d'); }}
                onTryOn={(f) => { setSelected(f); setStageMode('ar'); }}
                onAdd={addFrame}
              />
            ))}
          </div>
        </section>
      </main>

      {cart.items?.length > 0 && !cartOpen && (
        <button type="button" onClick={() => setCartOpen(true)} className="fixed bottom-4 left-1/2 z-20 min-h-11 -translate-x-1/2 rounded-full bg-obsidian px-5 text-sm font-semibold text-white shadow-xl">
          Verified cart · {cart.items.length} · ₹{cart.total}
        </button>
      )}

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={cart}
        pendingHitl={pendingHitl}
        checkout={checkout}
        order={order}
        rx={rx}
        setRx={setRx}
        onUnknownPower={() => sendChat("I don't know my power")}
        onConfirmHitl={confirmHitl}
        onCheckout={startCheckout}
        onAdvance={async () => applyTurn(await api.advanceShipping({ sessionId }))}
      />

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
