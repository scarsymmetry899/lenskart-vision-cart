import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { api } from './lib/api';
import { analyzeUploadedPhoto } from './lib/faceScan';
import CartDrawer from './components/CartDrawer';
import FrameCard from './components/FrameCard';
import Inspector from './components/Inspector';
import { fitStatus, fitToneClass, stageFitLabel } from './lib/fitLabel';
const Frame3DViewer = lazy(() => import('./components/Frame3DViewer'));
const TryOnStage = lazy(() => import('./components/TryOnStage'));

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
  const selectedRef = useRef(null);
  const faceRef = useRef(null);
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
        const initialFace = { ...preset, source: 'preset' };
        faceRef.current = initialFace;
        setFace(initialFace);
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
    selectedRef.current = selected;
  }, [selected]);

  useEffect(() => {
    faceRef.current = face;
  }, [face]);

  useEffect(() => {
    const el = chatListRef.current;
    if (!el) return;
    el.scrollTop = messages.length <= 1 ? 0 : el.scrollHeight;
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
    if (data.frames) {
      setFrames(data.frames);
      const top = data.frames[0];
      const current = selectedRef.current;
      const faceWidth = faceRef.current?.face_width_mm;
      const stillListed = current && data.frames.some((frame) => frame.product_id === current.product_id);
      const delta = current && faceWidth != null ? current.frame_width_mm - faceWidth : null;
      const outside = delta != null && Math.abs(delta) > 5;
      if (top && (!current || !stillListed || outside)) {
        selectedRef.current = top;
        setSelected(top);
      } else if (stillListed) {
        const refreshed = data.frames.find((frame) => frame.product_id === current.product_id);
        if (refreshed) {
          selectedRef.current = refreshed;
          setSelected(refreshed);
        }
      }
    }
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
      if (nextFace) {
        faceRef.current = nextFace;
        setFace(nextFace);
      } else if (nextPreset) {
        const preset = profiles.find((p) => p.id === nextPreset);
        if (preset) {
          const next = { ...preset, source: 'preset' };
          faceRef.current = next;
          setFace(next);
        }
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

  async function applyVibe(nextVibe) {
    setVibe(nextVibe);
    if (!sessionId) return;
    setBusy(true);
    try {
      const data = await api.chat({
        sessionId,
        message: `${nextVibe} frames`,
        city,
        styleVibe: nextVibe,
        prescription: parsedRx(),
        face,
      });
      applyTurn(data);
    } finally {
      setBusy(false);
    }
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

  const fitDelta = selected && face ? selected.frame_width_mm - face.face_width_mm : null;
  const fitMeta = fitStatus(fitDelta);
  const fitBadge = selected && face ? stageFitLabel(selected.frame_width_mm, face.face_width_mm) : 'Scan or pick a preset to unlock true-size fit';

  const journeyStep = cart.items?.length ? 4 : (rx.od.sph || pendingHitl) ? 3 : selected ? 2 : 1;
  const journey = [
    `1. Face Fit${face ? ` · ${face.face_width_mm}mm ${face.face_shape}` : ''}`,
    '2. 3D & AR Try-On',
    '3. Power / Eye Test',
    '4. Verified Cart',
  ];

  return (
    <div className="min-h-screen bg-porcelain text-obsidian">
      <header className="sticky top-0 z-30 border-b border-white/40 bg-white/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1380px] items-center justify-between gap-2 px-4 py-3 lg:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-obsidian text-sm font-semibold text-white">FC</div>
            <h1 className="whitespace-nowrap text-lg font-semibold sm:text-xl">FitCart AI</h1>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <label className="flex items-center rounded-full border border-slate-200 bg-white px-2 py-2 text-xs font-semibold sm:px-3 sm:text-sm">
              <select value={city} onChange={(e) => setCity(e.target.value)} className="max-w-[72px] bg-transparent outline-none sm:max-w-none">
                {cities.map((c) => <option key={c.city} value={c.city}>{c.city}</option>)}
              </select>
            </label>
            <button type="button" onClick={() => setCartOpen(true)} className="min-h-11 rounded-full bg-obsidian px-3 text-xs font-semibold text-white sm:px-4 sm:text-sm">
              Cart ({cart.items?.length || 0})
            </button>
            <button type="button" onClick={() => { setInspectorOpen(true); refreshInspector(); }} className="min-h-11 rounded-full border border-obsidian/15 px-3 text-xs font-semibold sm:px-4 sm:text-sm">
              <span className="sm:hidden">Inspector</span>
              <span className="hidden sm:inline">AI Engineer Inspector</span>
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1380px] px-4 pt-4 lg:px-6">
        <ol className="flex flex-wrap gap-2 pb-1 text-xs font-semibold text-slate-500">
          {journey.map((label, idx) => (
            <li key={label} className={`whitespace-nowrap rounded-full px-3 py-2 ${journeyStep === idx + 1 ? 'bg-obsidian text-white' : 'bg-white'}`}>
              {label}
            </li>
          ))}
        </ol>
      </div>

      <main className="mx-auto max-w-[1380px] px-4 py-4 lg:px-6">
        <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
          <section className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex flex-1 rounded-full bg-white p-1 shadow-sm">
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
                    className={`min-h-11 flex-1 whitespace-nowrap rounded-full px-1 text-[11px] font-semibold sm:px-3 sm:text-sm ${stageMode === id ? 'bg-obsidian text-white' : 'text-slate-600'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button type="button" onClick={() => { setStageMode('scan'); setCameraOn(true); }} className="min-h-11 rounded-full bg-obsidian px-4 text-sm font-semibold text-white">
                Start Live Camera
              </button>
              <label className="inline-flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-sm font-semibold">
                Upload Photo
                <input type="file" accept="image/*" className="hidden" onChange={onUpload} />
              </label>
            </div>

            <div className="relative overflow-hidden rounded-[28px] bg-obsidian shadow-xl">
              <div className={stageMode === '3d' ? 'h-[460px] sm:h-[500px]' : 'h-[380px]'}>
                {stageMode === '3d' ? (
                  <Suspense fallback={<div className="flex h-full items-center justify-center text-white/70">Loading 3D studio…</div>}>
                    <Frame3DViewer product={selected} lensTint={lensTint} onTint={setLensTint} fitBadge={fitBadge} fitTone={fitMeta.tone} />
                  </Suspense>
                ) : (
                  <Suspense fallback={<div className="flex h-full items-center justify-center text-white/70">Loading try-on…</div>}>
                <TryOnStage
                    cameraOn={cameraOn || stageMode === 'scan'}
                    portrait={portrait}
                    product={selected}
                    face={face}
                    uploadedImage={uploadedImage}
                    scanning={stageMode === 'scan' || cameraOn}
                    lensTint={lensTint}
                    onMeasured={(measured) => {
                      setFace((prev) => {
                        if (prev && Math.abs(prev.face_width_mm - measured.face_width_mm) < 2 && prev.source === 'webcam') return prev;
                        return measured;
                      });
                    }}
                  />
                  </Suspense>
                )}
              </div>
              {stageMode !== '3d' && (
                <div className="absolute bottom-3 left-3 right-3 flex flex-wrap gap-2">
                  <span className={`${fitToneClass(fitMeta.tone)} bg-white/90`}>{fitBadge}</span>
                </div>
              )}
            </div>

            <div className="rounded-[24px] bg-white p-4 shadow-sm">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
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
              <div className="mt-3 flex flex-wrap gap-2">
                {VIBES.map((v) => (
                  <button key={v} type="button" onClick={() => applyVibe(v)} className={`min-h-11 rounded-full px-3 text-xs font-semibold ${vibe === v ? 'bg-obsidian text-white' : 'bg-slate-100'}`}>
                    {v}
                  </button>
                ))}
              </div>
            </div>
          </section>

          <section className="rounded-[28px] bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xl font-semibold">Voice + chat shopper</h2>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setMuted((m) => !m)} className="min-h-11 rounded-full border px-3 text-xs">{muted ? 'Unmute' : 'Mute TTS'}</button>
                <button type="button" onClick={startVoice} className={`voice-btn min-h-11 min-w-11 rounded-full px-4 text-xs font-semibold text-white ${listening ? 'bg-guard' : 'bg-cyan text-obsidian'}`}>
                  {listening ? <span className="wave" /> : 'Mic'}
                </button>
              </div>
            </div>
            <div ref={chatListRef} className="mt-3 max-h-[320px] space-y-3 overflow-y-auto rounded-2xl bg-porcelain px-3 pb-3 pt-4">
              {messages.length === 0 && (
                <p className="text-sm leading-6 text-slate-500">Ask in English or Hinglish. Try a prompt chip below.</p>
              )}
              {messages.map((m, i) => (
                <div key={i} className={`flex gap-2 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  {m.role !== 'user' && <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-obsidian text-[10px] font-semibold text-white">AI</span>}
                  <div className={`max-w-[90%] rounded-2xl px-3 py-2 text-sm leading-6 ${m.role === 'user' ? 'bg-obsidian text-white' : 'border bg-white'}`}>
                    {m.text}
                  </div>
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
                <p className="mt-1 text-sm leading-6">{pendingHitl.label || pendingHitl.type}</p>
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
          </section>
        </div>

        <section className="mt-5">
          <div className="mb-3 flex items-end justify-between">
            <h2 className="text-xl font-semibold">Recommended Frames</h2>
            <p className="text-sm text-slate-500">{frames.length} curated fits</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {frames.map((frame) => (
              <FrameCard
                key={frame.product_id}
                frame={frame}
                active={selected?.product_id === frame.product_id}
                onView3D={(f) => {
                  setSelected(f);
                  setStageMode('3d');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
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
