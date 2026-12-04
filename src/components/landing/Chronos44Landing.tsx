import { useState, useEffect } from 'react';
import {
  Cpu, Zap, Activity, Box, ArrowUpRight,
  ChevronRight, Layers, Aperture, Disc, Crosshair, Orbit, Waves,
  Instagram, Linkedin, Github
} from 'lucide-react';

const PALETTE = {
  void: '#04060A',
  mist: '#E6ECF2',
  volt: '#00FFD5',
  gunmetal: '#1A1F2A',
  steel: '#6B7785',
  hairline: 'rgba(232, 240, 248, 0.08)',
  hairlineBright: 'rgba(0, 255, 213, 0.35)'
};

const BOOT_STAGES = [
  { pct: 8,   txt: 'INIT::core_runtime' },
  { pct: 22,  txt: 'LOAD::peripheral_hud' },
  { pct: 38,  txt: 'BIND::render_pipeline' },
  { pct: 54,  txt: 'SYNC::distribution_mesh' },
  { pct: 71,  txt: 'AUTH::hollywoodimaging_api' },
  { pct: 86,  txt: 'OPEN::telemetry_stream' },
  { pct: 100, txt: 'STATE::engine_online' }
];

function SystemLoader({ onComplete }: { onComplete: () => void }) {
  const [pct, setPct] = useState(0);
  const [stageIdx, setStageIdx] = useState(0);

  useEffect(() => {
    const tick = setInterval(() => {
      setPct(p => {
        const next = Math.min(100, p + 1.4);
        const stage = BOOT_STAGES.findIndex(s => s.pct >= next);
        setStageIdx(stage === -1 ? BOOT_STAGES.length - 1 : stage);
        if (next >= 100) {
          clearInterval(tick);
          setTimeout(onComplete, 520);
        }
        return next;
      });
    }, 28);
    return () => clearInterval(tick);
  }, [onComplete]);

  const stage = BOOT_STAGES[stageIdx];

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center font-mono"
         style={{ background: PALETTE.void }}>
      <div className="absolute inset-0 opacity-[0.04]"
           style={{
             backgroundImage: `repeating-linear-gradient(0deg, ${PALETTE.mist} 0 1px, transparent 1px 4px)`
           }} />
      <div className="relative w-[78%] max-w-[640px]">
        <div className="flex items-baseline justify-between mb-3 text-[10px] tracking-[0.3em]">
          <span style={{ color: PALETTE.steel }}>INFINITY-CORE-ENGINE</span>
          <span style={{ color: PALETTE.volt }}>v4.40.07</span>
        </div>
        <div className="h-px w-full mb-3" style={{ background: PALETTE.hairline }} />
        <div className="flex items-baseline justify-between text-[11px] mb-2">
          <span style={{ color: PALETTE.mist }}>{stage.txt}</span>
          <span style={{ color: PALETTE.volt }}>{pct.toFixed(0).padStart(3, '0')}%</span>
        </div>
        <div className="relative h-[2px] w-full overflow-hidden" style={{ background: PALETTE.gunmetal }}>
          <div className="absolute inset-y-0 left-0 transition-all duration-100"
               style={{ width: `${pct}%`, background: PALETTE.volt, boxShadow: `0 0 12px ${PALETTE.volt}` }} />
        </div>
        <div className="flex justify-between mt-2 text-[9px] tracking-[0.2em]"
             style={{ color: PALETTE.steel }}>
          <span>NODE_LA_01</span>
          <span>KNOCKSSTUDiOS</span>
          <span>HOLLYWOODIMAGING.STUDIO</span>
        </div>
      </div>
    </div>
  );
}

function PeripheralHUD() {
  const [time, setTime] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  const ts = time.toISOString().replace('T', ' ').slice(0, 19) + 'Z';

  return (
    <>
      <div className="fixed top-4 left-4 border-t border-l w-6 h-6 z-40 pointer-events-none" style={{ borderColor: PALETTE.volt }} />
      <div className="fixed top-4 right-4 border-t border-r w-6 h-6 z-40 pointer-events-none" style={{ borderColor: PALETTE.volt }} />
      <div className="fixed bottom-4 left-4 border-b border-l w-6 h-6 z-40 pointer-events-none" style={{ borderColor: PALETTE.volt }} />
      <div className="fixed bottom-4 right-4 border-b border-r w-6 h-6 z-40 pointer-events-none" style={{ borderColor: PALETTE.volt }} />
      
      <div className="fixed top-4 left-12 z-40 text-[9px] tracking-[0.3em] pointer-events-none font-mono"
           style={{ color: PALETTE.steel }}>
        ID::CHR-44 / NODE::LA-01
      </div>
      <div className="fixed top-4 right-12 z-40 text-[9px] tracking-[0.3em] pointer-events-none font-mono"
           style={{ color: PALETTE.steel }}>
        ENGINE::ONLINE • <span style={{ color: PALETTE.volt }}>●</span>
      </div>
      <div className="fixed bottom-4 left-12 z-40 text-[9px] tracking-[0.3em] pointer-events-none font-mono"
           style={{ color: PALETTE.steel }}>
        34.0522°N / 118.2437°W
      </div>
      <div className="fixed bottom-4 right-12 z-40 text-[9px] tracking-[0.3em] pointer-events-none font-mono"
           style={{ color: PALETTE.steel }}>
        {ts}
      </div>
    </>
  );
}

function HeroEngine() {
  return (
    <div className="relative min-h-screen flex items-center justify-center px-6 md:px-24 font-mono overflow-hidden">
      <div className="absolute inset-0 opacity-[0.06]"
           style={{
             backgroundImage: `linear-gradient(${PALETTE.mist} 1px, transparent 1px),
                              linear-gradient(90deg, ${PALETTE.mist} 1px, transparent 1px)`,
             backgroundSize: '64px 64px'
           }} />

      <div className="relative z-10 max-w-[1200px] w-full">
        <div className="flex items-center gap-3 mb-6">
          <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: PALETTE.volt }} />
          <span className="text-[10px] tracking-[0.4em]" style={{ color: PALETTE.steel }}>
            CHRONOS-44 / OPERATIONAL
          </span>
        </div>

        <h1 className="text-[clamp(48px,9vw,140px)] leading-[0.92] tracking-tighter mb-6"
            style={{ color: PALETTE.mist }}>
          INFINITY-<br />
          <span style={{ color: PALETTE.volt }}>CORE</span>-ENGINE
        </h1>

        <div className="max-w-[680px]">
          <p className="text-[15px] leading-[1.7] mb-2" style={{ color: PALETTE.mist }}>
            Cinematic production pipeline. Automated promotional assets — thumbnails,
            posters, short-form cuts, distribution packages — published to the
            HollywoodImaging API and KNOCKSSTUDiOS social channels.
          </p>
          <p className="text-[11px] tracking-[0.2em] uppercase" style={{ color: PALETTE.steel }}>
            Hollywood / 4K / Full-Throttle / Always-On
          </p>
        </div>

        <div className="mt-12 flex flex-wrap items-center gap-3">
          <button className="group px-6 py-3 text-[11px] tracking-[0.3em] flex items-center gap-3 transition-all"
                  style={{ background: PALETTE.volt, color: PALETTE.void }}>
            INITIATE RENDER
            <ChevronRight size={14} className="group-hover:translate-x-1 transition-transform" />
          </button>
          <button className="group px-6 py-3 text-[11px] tracking-[0.3em] flex items-center gap-3 border transition-all hover:bg-mist/5"
                  style={{ color: PALETTE.mist, borderColor: PALETTE.hairline }}>
            ENGINE DOSSIER
            <ArrowUpRight size={14} />
          </button>
        </div>

        <div className="mt-16 grid grid-cols-2 md:grid-cols-4 gap-px"
             style={{ background: PALETTE.hairline }}>
          {[
            { k: 'PIPELINE',   v: '08',   sub: 'ACTIVE STAGES' },
            { k: 'THROUGHPUT', v: '2.4k', sub: 'ASSETS / DAY' },
            { k: 'NODES',      v: '12',   sub: 'EDGE LOCATIONS' },
            { k: 'UPTIME',     v: '99.97', sub: 'PCT / 30D' }
          ].map(m => (
            <div key={m.k} className="px-5 py-4" style={{ background: PALETTE.void }}>
              <div className="text-[9px] tracking-[0.3em] mb-2" style={{ color: PALETTE.steel }}>{m.k}</div>
              <div className="text-3xl font-light mb-1" style={{ color: PALETTE.mist }}>
                {m.v}<span className="text-[10px]" style={{ color: PALETTE.volt }}> //</span>
              </div>
              <div className="text-[9px] tracking-[0.2em]" style={{ color: PALETTE.steel }}>{m.sub}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function Chronos44Landing({ onComplete }: { onComplete: () => void }) {
  const [loaded, setLoaded] = useState(false);

  const handleBootComplete = () => {
    setLoaded(true);
    // Add small delay for dramatic effect before fully revealing App
    setTimeout(onComplete, 1200);
  };

  return (
    <div className="min-h-screen overflow-x-hidden selection:bg-volt selection:text-void" style={{ background: PALETTE.void, color: PALETTE.mist }}>
      {!loaded && <SystemLoader onComplete={handleBootComplete} />}

      {loaded && (
        <>
          <PeripheralHUD />
          <main className="md:ml-12">
            <HeroEngine />
          </main>
        </>
      )}
    </div>
  );
}
