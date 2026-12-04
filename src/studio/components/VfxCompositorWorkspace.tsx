import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Layers,
  Pause,
  Play,
  Plus,
  Sliders,
  Trash2,
} from 'lucide-react';
import type {
  BlendMode,
  StudioProject,
  TimelineClip,
  VfxEffectType,
  VfxNode,
} from '../../shared/types';
import { createVfxNode, framesToTimecode, VFX_NODE_TEMPLATES } from '../../shared/config';
import { renderCompositeFrame, type MediaCacheEntry } from '../render/CompositorPreview';

interface VfxCompositorWorkspaceProps {
  project: StudioProject;
  selectedClipId: string | null;
  playheadFrame: number;
  isPlaying: boolean;
  mediaVersion: number;
  mediaCache: Map<string, MediaCacheEntry>;
  onSelectClip: (clipId: string) => void;
  onUpdateClip: (clipId: string, updater: (clip: TimelineClip) => TimelineClip) => void;
  onTogglePlay: () => void;
  onSeekFrame: (frame: number) => void;
  onStepFrame: (delta: number) => void;
}

const BLEND_MODES: BlendMode[] = ['normal', 'screen', 'add', 'multiply', 'overlay'];

const LOOK_PRESETS: Array<{ name: string; nodes: () => VfxNode[] }> = [
  {
    name: 'VOLT_CINEMA',
    nodes: () => [
      createVfxNode('color_grade', { contrast: 1.15, saturation: 0.9, temperature: -12 }),
      createVfxNode('anamorphic_bloom', { intensity: 0.45 }),
      createVfxNode('letterbox', { ratio: 2.39, opacity: 1 }),
      createVfxNode('vignette', { amount: 0.4 }),
    ],
  },
  {
    name: 'CINEMA_SCOPE',
    nodes: () => [
      createVfxNode('color_grade', { contrast: 1.12, saturation: 1.05, temperature: 6 }),
      createVfxNode('anamorphic_bloom', { intensity: 0.45 }),
      createVfxNode('letterbox', { ratio: 2.39, opacity: 1 }),
      createVfxNode('vignette', { amount: 0.35 }),
    ],
  },
  {
    name: 'OPTIC_NOIR',
    nodes: () => [
      createVfxNode('color_grade', { contrast: 1.24, saturation: 0.72, temperature: -6 }),
      createVfxNode('film_grain', { amount: 0.22 }),
      createVfxNode('vignette', { amount: 0.55 }),
    ],
  },
  {
    name: 'CLEAN_LOG',
    nodes: () => [createVfxNode('color_grade', { exposure: 0, contrast: 1.0, saturation: 1.0, temperature: 0 })],
  },
];

export default function VfxCompositorWorkspace({
  project,
  selectedClipId,
  playheadFrame,
  isPlaying,
  mediaVersion,
  mediaCache,
  onSelectClip,
  onUpdateClip,
  onTogglePlay,
  onSeekFrame,
  onStepFrame,
}: VfxCompositorWorkspaceProps) {
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const scopeCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [newEffectType, setNewEffectType] = useState<VfxEffectType>('color_grade');
  const [splitCompare, setSplitCompare] = useState(false);
  const [splitRatio, setSplitRatio] = useState(0.5);

  const visualClips = project.clips.filter(
    (c) => c.kind !== 'audio_bed' && c.kind !== 'sfx_trigger'
  );
  const activeClip =
    visualClips.find((c) => c.id === selectedClipId) ??
    visualClips.find((c) => c.kind === 'vfx_adjustment') ??
    visualClips[0] ??
    null;

  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;

    if (!splitCompare) {
      renderCompositeFrame(ctx, w, h, playheadFrame, project, mediaCache, { showSafeGuides: true });
    } else {
      renderCompositeFrame(ctx, w, h, playheadFrame, project, mediaCache, { showSafeGuides: true });

      const splitX = Math.round(w * splitRatio);
      const rawProject: StudioProject = {
        ...project,
        clips: project.clips.map((c) => ({ ...c, vfxNodes: [] })),
      };
      const offscreen = document.createElement('canvas');
      offscreen.width = w;
      offscreen.height = h;
      const offCtx = offscreen.getContext('2d');
      if (offCtx) {
        renderCompositeFrame(offCtx, w, h, playheadFrame, rawProject, mediaCache, { showSafeGuides: false });
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, splitX, h);
        ctx.clip();
        ctx.drawImage(offscreen, 0, 0);
        ctx.restore();
      }

      ctx.save();
      ctx.strokeStyle = '#00FFD5';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(splitX, 0);
      ctx.lineTo(splitX, h);
      ctx.stroke();

      ctx.fillStyle = 'rgba(4, 6, 10, 0.85)';
      ctx.fillRect(splitX - 68, 12, 60, 20);
      ctx.fillRect(splitX + 8, 12, 64, 20);
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.fillStyle = '#E6ECF2';
      ctx.fillText('RAW_LOG', splitX - 60, 25);
      ctx.fillStyle = '#00FFD5';
      ctx.fillText('VFX_OUT', splitX + 15, 25);
      ctx.restore();
    }

    const scopeCanvas = scopeCanvasRef.current;
    if (scopeCanvas) {
      const sCtx = scopeCanvas.getContext('2d');
      if (sCtx) {
        const sw = scopeCanvas.width;
        const sh = scopeCanvas.height;
        const imgData = ctx.getImageData(0, 0, w, h).data;
        const binsR = new Uint32Array(64);
        const binsG = new Uint32Array(64);
        const binsB = new Uint32Array(64);
        let maxBin = 1;

        for (let i = 0; i < imgData.length; i += 16) {
          const r = imgData[i] >> 2;
          const g = imgData[i + 1] >> 2;
          const b = imgData[i + 2] >> 2;
          binsR[r]++;
          binsG[g]++;
          binsB[b]++;
          if (binsR[r] > maxBin) maxBin = binsR[r];
          if (binsG[g] > maxBin) maxBin = binsG[g];
          if (binsB[b] > maxBin) maxBin = binsB[b];
        }

        sCtx.fillStyle = '#04060A';
        sCtx.fillRect(0, 0, sw, sh);

        sCtx.strokeStyle = 'rgba(230, 236, 242, 0.08)';
        sCtx.lineWidth = 1;
        for (let x = 1; x < 4; x++) {
          sCtx.beginPath();
          sCtx.moveTo((sw / 4) * x, 0);
          sCtx.lineTo((sw / 4) * x, sh);
          sCtx.stroke();
        }

        const drawChannel = (bins: Uint32Array, color: string) => {
          sCtx.strokeStyle = color;
          sCtx.lineWidth = 1.4;
          sCtx.beginPath();
          for (let i = 0; i < 64; i++) {
            const x = (i / 63) * sw;
            const y = sh - Math.min(1, bins[i] / (maxBin * 0.85)) * (sh - 8) - 4;
            if (i === 0) sCtx.moveTo(x, y);
            else sCtx.lineTo(x, y);
          }
          sCtx.stroke();
        };

        drawChannel(binsR, 'rgba(255, 59, 92, 0.85)');
        drawChannel(binsG, 'rgba(0, 255, 213, 0.9)');
        drawChannel(binsB, 'rgba(56, 189, 248, 0.85)');
      }
    }
  }, [playheadFrame, project, mediaCache, mediaVersion, splitCompare, splitRatio]);

  const handleAddVfxNode = () => {
    if (!activeClip) return;
    const node = createVfxNode(newEffectType);
    onUpdateClip(activeClip.id, (c) => ({
      ...c,
      vfxNodes: [...c.vfxNodes, node],
    }));
  };

  const handleToggleVfxNode = (nodeId: string) => {
    if (!activeClip) return;
    onUpdateClip(activeClip.id, (c) => ({
      ...c,
      vfxNodes: c.vfxNodes.map((n) => (n.id === nodeId ? { ...n, enabled: !n.enabled } : n)),
    }));
  };

  const handleMoveVfxNode = (index: number, direction: -1 | 1) => {
    if (!activeClip) return;
    const target = index + direction;
    if (target < 0 || target >= activeClip.vfxNodes.length) return;
    onUpdateClip(activeClip.id, (c) => {
      const next = [...c.vfxNodes];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return { ...c, vfxNodes: next };
    });
  };

  const handleRemoveVfxNode = (nodeId: string) => {
    if (!activeClip) return;
    onUpdateClip(activeClip.id, (c) => ({
      ...c,
      vfxNodes: c.vfxNodes.filter((n) => n.id !== nodeId),
    }));
  };

  const handleUpdateVfxParam = (nodeId: string, key: string, value: number) => {
    if (!activeClip) return;
    onUpdateClip(activeClip.id, (c) => ({
      ...c,
      vfxNodes: c.vfxNodes.map((n) =>
        n.id === nodeId ? { ...n, params: { ...n.params, [key]: value } } : n
      ),
    }));
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-y-auto bg-void">
      {/* Full-Bleed Tiled Header Strip */}
      <div className="px-5 py-3 border-b border-line bg-panel flex flex-wrap items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3">
          <span className="w-1.5 h-1.5 bg-volt animate-pulse" />
          <h1 className="font-mono text-xs font-semibold tracking-[0.22em] uppercase text-ink">
            VFX_NODE_COMPOSITOR_GRADE
          </h1>
          <span className="hidden md:inline font-mono text-[10px] text-muted tracking-widest uppercase">
            · SHADER GRAPH · WIPE SCOPE · COLOR PIPELINE
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSplitCompare((v) => !v)}
            className={`px-3 py-1 font-mono text-[10px] tracking-[0.16em] uppercase border flex items-center gap-1.5 cursor-pointer transition-colors ${
              splitCompare
                ? 'bg-volt text-void border-volt font-bold'
                : 'bg-void border-line hover:border-volt/60 text-ink'
            }`}
          >
            <Columns2 size={12} />
            {splitCompare ? 'SPLIT_WIPE_ON' : 'BEFORE_AFTER_WIPE'}
          </button>
          {splitCompare && (
            <input
              type="range"
              min={0.1}
              max={0.9}
              step={0.01}
              value={splitRatio}
              onChange={(e) => setSplitRatio(Number(e.target.value))}
              aria-label="Before and after split wipe ratio"
              className="w-28 accent-volt"
            />
          )}
        </div>
      </div>

      {/* Edge-to-Edge Full-Tile 1px Hairline Grid */}
      <div className="flex-1 grid grid-cols-1 xl:grid-cols-12 gap-px bg-line min-h-0">
        {/* Left Tile Column: Viewport + Transport + Scopes/Layer Select */}
        <div className="xl:col-span-7 flex flex-col gap-px bg-line min-h-0">
          {/* Viewport Tile */}
          <div className="flex-1 p-4 md:p-5 bg-void chronos-grid-bg flex flex-col justify-center gap-4 min-h-[280px]">
            <div className="relative w-full max-w-[880px] mx-auto aspect-video bg-black border border-line">
              <div className="absolute -top-1.5 -left-1.5 w-4 h-4 border-t border-l border-volt pointer-events-none z-20" />
              <div className="absolute -top-1.5 -right-1.5 w-4 h-4 border-t border-r border-volt pointer-events-none z-20" />
              <div className="absolute -bottom-1.5 -left-1.5 w-4 h-4 border-b border-l border-volt pointer-events-none z-20" />
              <div className="absolute -bottom-1.5 -right-1.5 w-4 h-4 border-b border-r border-volt pointer-events-none z-20" />
              <canvas
                ref={previewCanvasRef}
                width={960}
                height={540}
                className="w-full h-full block"
              />
            </div>

            <div className="w-full max-w-[880px] mx-auto space-y-2.5">
              <input
                type="range"
                min={0}
                max={Math.max(1, project.durationFrames - 1)}
                value={playheadFrame}
                onChange={(e) => onSeekFrame(Number(e.target.value))}
                aria-label="Scrub frame in compositor"
                className="w-full accent-volt"
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="font-mono text-sm font-semibold text-volt tabular-nums">
                  {framesToTimecode(playheadFrame, project.fps)}{' '}
                  <span className="text-[11px] text-muted font-normal ml-2">
                    FRM {String(playheadFrame).padStart(4, '0')} / {project.durationFrames}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onStepFrame(-1)}
                    className="p-2 bg-panel border border-line hover:border-volt/50 text-ink cursor-pointer"
                  >
                    <ChevronLeft size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={onTogglePlay}
                    className="px-4 py-1.5 bg-volt text-void font-mono text-[10px] font-bold tracking-[0.18em] uppercase flex items-center gap-1.5 cursor-pointer"
                  >
                    {isPlaying ? <Pause size={12} /> : <Play size={12} />}
                    {isPlaying ? 'PAUSE' : 'PLAY'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onStepFrame(1)}
                    className="p-2 bg-panel border border-line hover:border-volt/50 text-ink cursor-pointer"
                  >
                    <ChevronRight size={13} />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Split Tiles: RGB Histogram Scope + Layer Select */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-line shrink-0">
            <div className="bg-panel p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-semibold tracking-[0.18em] uppercase text-ink">
                  RGB_HISTOGRAM_SCOPE
                </span>
                <span className="font-mono text-[9px] text-volt tracking-widest uppercase">
                  LIVE_BUFFER
                </span>
              </div>
              <canvas
                ref={scopeCanvasRef}
                width={320}
                height={110}
                className="w-full h-[110px] border border-line bg-void block"
              />
            </div>

            <div className="bg-panel p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-semibold tracking-[0.18em] uppercase text-ink">
                  VISUAL_LAYER_SELECT
                </span>
                <span className="font-mono text-[9px] text-muted uppercase">
                  {visualClips.length} LAYERS
                </span>
              </div>
              <div className="space-y-px max-h-[110px] overflow-y-auto bg-line border border-line">
                {visualClips.map((clip) => {
                  const isSelected = activeClip?.id === clip.id;
                  return (
                    <button
                      key={clip.id}
                      type="button"
                      onClick={() => {
                        onSelectClip(clip.id);
                        onSeekFrame(clip.startFrame + Math.round(clip.durationFrames / 2));
                      }}
                      className={`w-full px-3 py-1.5 text-left flex items-center justify-between gap-2 font-mono text-[10px] cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-surface text-volt border-l-2 border-l-volt'
                          : 'bg-void text-ink hover:bg-surface/60'
                      }`}
                    >
                      <span className="truncate">{clip.name}</span>
                      <span className="text-[9px] text-muted shrink-0">
                        FX:{clip.vfxNodes.filter((n) => n.enabled).length}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Right Tile Column: Node Pipeline, Blend Transform & Look Presets */}
        <section className="xl:col-span-5 bg-panel flex flex-col min-h-0">
          {!activeClip ? (
            <div className="p-12 text-center font-mono text-xs text-muted">
              NO VISUAL CLIPS ON TIMELINE
            </div>
          ) : (
            <div className="flex-1 flex flex-col divide-y divide-line overflow-y-auto">
              <div className="p-4 bg-void flex items-center justify-between">
                <div className="flex items-center gap-2 min-w-0">
                  <Layers size={14} className="text-volt shrink-0" />
                  <h2 className="font-mono text-xs font-semibold tracking-[0.16em] uppercase text-ink truncate">
                    {activeClip.name}
                  </h2>
                </div>
                <span className="font-mono text-[10px] text-volt tracking-widest uppercase shrink-0">
                  {activeClip.vfxNodes.filter((n) => n.enabled).length} NODES_ACTIVE
                </span>
              </div>

              {/* Layer Transform & Blend Tile */}
              <div className="grid grid-cols-3 gap-px bg-line">
                <div className="p-3 bg-panel">
                  <div className="flex justify-between font-mono text-[9px] text-muted mb-1">
                    <span>OPACITY</span>
                    <span className="text-volt tabular-nums">{Math.round(activeClip.opacity * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={activeClip.opacity}
                    onChange={(e) =>
                      onUpdateClip(activeClip.id, (c) => ({ ...c, opacity: Number(e.target.value) }))
                    }
                    className="w-full accent-volt"
                  />
                </div>
                <div className="p-3 bg-panel">
                  <div className="flex justify-between font-mono text-[9px] text-muted mb-1">
                    <span>SCALE</span>
                    <span className="text-volt tabular-nums">{activeClip.scale.toFixed(2)}X</span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={2}
                    step={0.02}
                    value={activeClip.scale}
                    onChange={(e) =>
                      onUpdateClip(activeClip.id, (c) => ({ ...c, scale: Number(e.target.value) }))
                    }
                    className="w-full accent-volt"
                  />
                </div>
                <div className="p-3 bg-panel">
                  <label className="block font-mono text-[9px] text-muted mb-1 uppercase">BLEND</label>
                  <select
                    value={activeClip.blendMode}
                    onChange={(e) =>
                      onUpdateClip(activeClip.id, (c) => ({
                        ...c,
                        blendMode: e.target.value as BlendMode,
                      }))
                    }
                    className="w-full px-2 py-1 text-[10px] font-mono bg-void border border-line text-ink uppercase"
                  >
                    {BLEND_MODES.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Look Presets Tile */}
              <div className="p-4 space-y-2 bg-panel">
                <div className="font-mono text-[9px] tracking-[0.16em] uppercase text-muted flex items-center gap-1.5">
                  <Sliders size={11} className="text-volt" />
                  OPTICAL_LOOK_PRESETS
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-2 gap-px bg-line border border-line">
                  {LOOK_PRESETS.map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() =>
                        onUpdateClip(activeClip.id, (c) => ({
                          ...c,
                          vfxNodes: preset.nodes(),
                        }))
                      }
                      className="px-3 py-2 font-mono text-[10px] tracking-wider bg-void hover:bg-surface text-ink hover:text-volt text-left transition-colors cursor-pointer"
                    >
                      {preset.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Add Node Tile */}
              <div className="p-4 bg-void flex gap-1.5">
                <select
                  value={newEffectType}
                  onChange={(e) => setNewEffectType(e.target.value as VfxEffectType)}
                  className="flex-1 px-2.5 py-1.5 text-xs font-mono bg-panel border border-line text-ink"
                >
                  {(Object.keys(VFX_NODE_TEMPLATES) as VfxEffectType[]).map((key) => (
                    <option key={key} value={key}>
                      {VFX_NODE_TEMPLATES[key].name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleAddVfxNode}
                  className="px-3.5 py-1.5 font-mono text-[10px] font-bold tracking-[0.15em] uppercase bg-volt text-void flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Plus size={12} />
                  ADD_NODE
                </button>
              </div>

              {/* Ordered Node Graph Tiles */}
              <div className="flex-1 divide-y divide-line overflow-y-auto bg-void">
                {activeClip.vfxNodes.length === 0 ? (
                  <div className="p-8 text-center font-mono text-[11px] text-muted">
                    NO SHADER NODES IN STACK
                  </div>
                ) : (
                  activeClip.vfxNodes.map((node, idx) => (
                    <div key={node.id} className="p-4 bg-void space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <label className="flex items-center gap-2 font-mono text-[11px] text-ink cursor-pointer">
                          <input
                            type="checkbox"
                            checked={node.enabled}
                            onChange={() => handleToggleVfxNode(node.id)}
                            className="accent-volt"
                          />
                          <span className="text-volt/70">0{idx + 1}</span>
                          {node.name}
                        </label>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleMoveVfxNode(idx, -1)}
                            disabled={idx === 0}
                            className="p-1 text-muted hover:text-volt disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveVfxNode(idx, 1)}
                            disabled={idx === activeClip.vfxNodes.length - 1}
                            className="p-1 text-muted hover:text-volt disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveVfxNode(node.id)}
                            className="p-1 text-muted hover:text-crimson cursor-pointer"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>

                      {node.enabled && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 pt-1">
                          {Object.entries(node.params).map(([paramKey, paramVal]) => {
                            if (typeof paramVal !== 'number') return null;
                            const range =
                              paramKey === 'temperature' || paramKey === 'tint'
                                ? { min: -30, max: 30, step: 1 }
                                : paramKey === 'exposure'
                                ? { min: -0.5, max: 0.5, step: 0.02 }
                                : paramKey === 'contrast' || paramKey === 'saturation'
                                ? { min: 0.2, max: 1.8, step: 0.02 }
                                : paramKey === 'ratio'
                                ? { min: 1.33, max: 2.76, step: 0.01 }
                                : paramKey === 'shiftPx' || paramKey === 'radiusPx'
                                ? { min: 0, max: 12, step: 0.5 }
                                : paramKey === 'streakWidth'
                                ? { min: 4, max: 48, step: 1 }
                                : { min: 0, max: 1, step: 0.02 };

                            return (
                              <div key={paramKey}>
                                <div className="flex justify-between font-mono text-[10px] text-muted mb-0.5">
                                  <span className="uppercase">{paramKey.replace(/([A-Z])/g, ' $1')}</span>
                                  <span className="text-volt tabular-nums">{paramVal.toFixed(2)}</span>
                                </div>
                                <input
                                  type="range"
                                  min={range.min}
                                  max={range.max}
                                  step={range.step}
                                  value={paramVal}
                                  onChange={(e) => handleUpdateVfxParam(node.id, paramKey, Number(e.target.value))}
                                  className="w-full accent-volt"
                                />
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
