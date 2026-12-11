import { useEffect, useRef, useState } from 'react';
import { Engine } from './three/engine';
import type { PartId } from './three/mito';
import { HOME_VIEW, JOURNEY, MITO_STEPS, PART_INFO } from './data';

type Screen = 'home' | 'journey' | 'mito';

export default function App() {
  const host = useRef<HTMLDivElement>(null);
  const eng = useRef<Engine | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const [screen, setScreen] = useState<Screen>('home');
  const [step, setStep] = useState(0);
  const [hover, setHover] = useState<PartId | null>(null);
  const [cut, setCut] = useState(true);
  const [caption, setCaption] = useState<string | null>(null);

  useEffect(() => {
    const e = new Engine(host.current!, {
      onPhase: setCaption,
      onHover: setHover,
      onCut: setCut,
      onPick: (p) => {
        const idx = MITO_STEPS.findIndex((s) => s.part === p);
        if (idx >= 0) setStep(idx);
      },
    });
    eng.current = e;
    return () => {
      e.dispose();
      eng.current = null;
    };
  }, []);

  const steps = screen === 'journey' ? JOURNEY : MITO_STEPS;
  const cur = screen === 'home' ? null : steps[Math.min(step, steps.length - 1)];
  const view = screen === 'home' ? HOME_VIEW : cur!.view;

  useEffect(() => {
    eng.current?.goto(view);
  }, [view]);

  useEffect(() => {
    const el = bottom.current;
    if (!el) {
      eng.current?.setInset(0);
      return;
    }
    const ro = new ResizeObserver(() => eng.current?.setInset(el.offsetHeight));
    ro.observe(el);
    eng.current?.setInset(el.offsetHeight);
    return () => ro.disconnect();
  }, [screen]);

  const last = steps.length - 1;
  const mainLabel = step === 0 ? 'Başla' : step === last ? 'Başa dön' : 'Geç →';
  const onMain = () => setStep(step >= last ? 0 : step + 1);
  const hoverInfo = screen === 'mito' && hover ? PART_INFO[hover] : null;

  const start = (s: Screen) => {
    setStep(0);
    setScreen(s);
  };

  return (
    <div className="fixed inset-0 overflow-hidden select-none">
      <div ref={host} className="stage" />

      {screen === 'home' && (
        <div className="pointer-events-none absolute inset-0 flex items-center">
          <div className="pointer-events-auto w-full max-w-md px-6 sm:px-14">
            <h1 className="mb-8 text-5xl font-extrabold leading-tight tracking-tight text-slate-800 sm:text-6xl">
              Hücresel
              <br />
              Solunum
            </h1>
            <div className="flex flex-col gap-4">
              <button className="menu-card" onClick={() => start('journey')}>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#e04a24] text-white">1</span>
                Hücresel Solunum Yolculuğu
              </button>
              <button className="menu-card" onClick={() => start('mito')}>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#b7cc35] text-slate-800">2</span>
                Sadece Mitokondri
              </button>
            </div>
          </div>
        </div>
      )}

      {screen !== 'home' && cur && (
        <>
          {/* top bar */}
          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-4">
            <div className="pointer-events-auto flex flex-wrap gap-2">
              <button className="btn-small" onClick={() => setScreen('home')}>
                ← Ana menü
              </button>
              <button className="btn-small" onClick={() => eng.current?.resetView()}>
                Görünümü sıfırla
              </button>
            </div>
            <div className="glass rounded-full px-4 py-1.5 text-sm font-bold tabular-nums text-slate-700">
              {step + 1} / {steps.length}
            </div>
            <div className="pointer-events-auto w-[150px] sm:w-[190px] flex justify-end">
              {view.kesit && (
                <button className="btn-small flex items-center gap-2.5" onClick={() => eng.current?.toggleCut()}>
                  Kesit
                  <span className={`switch ${cut ? 'on' : ''}`} />
                </button>
              )}
            </div>
          </div>

          {/* bottom area */}
          <div ref={bottom} className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-start gap-3 p-4">
            {view.legend && (
              <div key={view.id} className="glass rise pointer-events-none flex flex-wrap gap-x-4 gap-y-1 rounded-2xl px-4 py-2.5 text-sm font-semibold text-slate-700">
                {view.legend.map((l) => (
                  <span key={l.text} className="flex items-center gap-1.5">
                    <i className="inline-block h-3 w-3 rounded-full" style={{ background: l.color }} />
                    {l.text}
                  </span>
                ))}
              </div>
            )}
            {cur.extra === 'inspect' && (
              <button
                className="btn-small pointer-events-auto"
                onClick={() => {
                  setStep(0);
                  setScreen('mito');
                }}
              >
                Sadece mitokondriyi incele
              </button>
            )}
            <div className="glass pointer-events-auto mx-auto flex w-full max-w-[1100px] flex-col gap-4 rounded-3xl p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
              <div key={hoverInfo ? hover : view.id} className="rise min-h-[3.2rem] flex-1">
                <div className="mb-1 text-xs font-bold uppercase tracking-widest text-[#e04a24]">
                  {hoverInfo ? hoverInfo.title : cur.title}
                </div>
                {cur.extra === 'summary' && !hoverInfo ? (
                  <Summary />
                ) : (
                  <p className="text-base leading-snug text-slate-800 sm:text-lg">{hoverInfo ? hoverInfo.text : cur.text}</p>
                )}
                {caption && !hoverInfo && (
                  <p key={caption} className="rise mt-2 flex items-start gap-2 text-sm font-semibold text-teal-700 sm:text-base">
                    <span className="mt-1.5 inline-block h-2 w-2 shrink-0 rounded-full bg-teal-600" />
                    {caption}
                  </p>
                )}
              </div>
              <button className="btn-main" onClick={onMain}>
                {mainLabel}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function Summary() {
  return (
    <div>
      <div className="mb-3 text-xl font-extrabold tracking-tight text-slate-800 sm:text-2xl">
        C₆H₁₂O₆ + 6O₂ → 6CO₂ + 6H₂O + ATP
      </div>
      <ul className="grid gap-1.5 text-sm text-slate-700 sm:grid-cols-3 sm:gap-4 sm:text-base">
        <li className="flex gap-2">
          <i className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-[#f59e0b]" />
          Glikoliz sitoplazmada gerçekleşir.
        </li>
        <li className="flex gap-2">
          <i className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-[#939b24]" />
          Pirüvatın oksidasyonu ve Krebs döngüsü matrikste gerçekleşir.
        </li>
        <li className="flex gap-2">
          <i className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-[#b7cc35]" />
          Elektron taşıma sistemi iç zarda gerçekleşir.
        </li>
      </ul>
    </div>
  );
}
