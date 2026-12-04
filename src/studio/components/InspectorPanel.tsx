import { useState, type FormEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Layers,
  Plus,
  Sliders,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import type {
  AiAssistRequest,
  AiAssistResponse,
  BlendMode,
  IntroCreditsSequence,
  StudioProject,
  TimelineClip,
  VfxEffectType,
  VfxNode,
} from '../../shared/types';
import { createVfxNode, VFX_NODE_TEMPLATES } from '../../shared/config';
import { studioApi } from '../services/studioApi';

interface InspectorPanelProps {
  project: StudioProject;
  selectedClip: TimelineClip | null;
  activeSubTab: 'clip' | 'vfx' | 'ai';
  onChangeSubTab: (tab: 'clip' | 'vfx' | 'ai') => void;
  onUpdateClip: (clipId: string, updater: (clip: TimelineClip) => TimelineClip) => void;
  onApplyAiResult: (response: AiAssistResponse) => void;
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

export default function InspectorPanel({
  project,
  selectedClip,
  activeSubTab,
  onChangeSubTab,
  onUpdateClip,
  onApplyAiResult,
}: InspectorPanelProps) {
  const [newEffectType, setNewEffectType] = useState<VfxEffectType>('color_grade');
  const [aiAction, setAiAction] = useState<AiAssistRequest['action']>('scene_breakdown');
  const [aiPrompt, setAiPrompt] = useState('Create a high-tension sci-fi sequence transition with cyan telemetry accents.');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<AiAssistResponse | null>(null);

  const updateSequence = (updater: (cfg: IntroCreditsSequence) => IntroCreditsSequence) => {
    if (!selectedClip?.sequenceConfig) return;
    onUpdateClip(selectedClip.id, (c) => ({
      ...c,
      sequenceConfig: c.sequenceConfig ? updater(c.sequenceConfig) : undefined,
    }));
  };

  const handleAddVfxNode = () => {
    if (!selectedClip) return;
    const node = createVfxNode(newEffectType);
    onUpdateClip(selectedClip.id, (c) => ({
      ...c,
      vfxNodes: [...c.vfxNodes, node],
    }));
  };

  const handleToggleVfxNode = (nodeId: string) => {
    if (!selectedClip) return;
    onUpdateClip(selectedClip.id, (c) => ({
      ...c,
      vfxNodes: c.vfxNodes.map((n) => (n.id === nodeId ? { ...n, enabled: !n.enabled } : n)),
    }));
  };

  const handleMoveVfxNode = (index: number, direction: -1 | 1) => {
    if (!selectedClip) return;
    const target = index + direction;
    if (target < 0 || target >= selectedClip.vfxNodes.length) return;
    onUpdateClip(selectedClip.id, (c) => {
      const next = [...c.vfxNodes];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return { ...c, vfxNodes: next };
    });
  };

  const handleRemoveVfxNode = (nodeId: string) => {
    if (!selectedClip) return;
    onUpdateClip(selectedClip.id, (c) => ({
      ...c,
      vfxNodes: c.vfxNodes.filter((n) => n.id !== nodeId),
    }));
  };

  const handleUpdateVfxParam = (nodeId: string, key: string, value: number) => {
    if (!selectedClip) return;
    onUpdateClip(selectedClip.id, (c) => ({
      ...c,
      vfxNodes: c.vfxNodes.map((n) =>
        n.id === nodeId ? { ...n, params: { ...n.params, [key]: value } } : n
      ),
    }));
  };

  const handleRunAiAssist = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setAiLoading(true);
    setAiError(null);
    try {
      const result = await studioApi.aiAssist({
        action: aiAction,
        prompt: aiPrompt,
        projectContext: {
          name: project.name,
          fps: project.fps,
          resolution: project.resolution,
          clipCount: project.clips.length,
          durationFrames: project.durationFrames,
        },
      });
      setAiResult(result);
    } catch (err: any) {
      setAiError(err?.message || 'Director request failed');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <aside className="w-full lg:w-[330px] border-t lg:border-t-0 lg:border-l border-line bg-panel flex flex-col shrink-0 min-h-0">
      {/* Chronos Inspector Mode Tabs */}
      <div className="grid grid-cols-3 gap-px bg-line border-b border-line">
        <button
          type="button"
          onClick={() => onChangeSubTab('clip')}
          className={`py-2.5 font-mono text-[10px] tracking-[0.16em] uppercase flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
            activeSubTab === 'clip' ? 'bg-surface text-volt font-semibold' : 'bg-void text-muted hover:text-ink'
          }`}
        >
          <Sliders size={11} />
          INSPECT
        </button>
        <button
          type="button"
          onClick={() => onChangeSubTab('vfx')}
          className={`py-2.5 font-mono text-[10px] tracking-[0.16em] uppercase flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
            activeSubTab === 'vfx' ? 'bg-surface text-volt font-semibold' : 'bg-void text-muted hover:text-ink'
          }`}
        >
          <Layers size={11} />
          VFX_STACK
        </button>
        <button
          type="button"
          onClick={() => onChangeSubTab('ai')}
          className={`py-2.5 font-mono text-[10px] tracking-[0.16em] uppercase flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
            activeSubTab === 'ai' ? 'bg-surface text-volt font-semibold' : 'bg-void text-muted hover:text-ink'
          }`}
        >
          <Sparkles size={11} />
          DIRECTOR
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {activeSubTab === 'clip' && (
          <>
            {!selectedClip ? (
              <div className="py-12 text-center space-y-2 border border-dashed border-line p-4">
                <p className="font-mono text-[11px] tracking-[0.18em] uppercase text-ink">NO CLIP SELECTED</p>
                <p className="text-xs text-muted leading-relaxed">
                  Select a clip on the timeline to inspect timing, compositing transforms, or Intro and End-Credits sequences.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] tracking-[0.18em] uppercase text-muted">
                      CLIP_PROPERTIES
                    </span>
                    <span className="font-mono text-[10px] text-volt uppercase tracking-widest">
                      {selectedClip.kind}
                    </span>
                  </div>
                  <input
                    type="text"
                    value={selectedClip.name}
                    onChange={(e) =>
                      onUpdateClip(selectedClip.id, (c) => ({ ...c, name: e.target.value }))
                    }
                    className="w-full px-2.5 py-1.5 text-xs font-mono bg-void border border-line text-ink focus:outline-none focus:border-volt"
                  />
                </div>

                {/* Timing */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-mono text-[9px] tracking-[0.16em] uppercase text-muted mb-1">
                      START_FRAME
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={project.durationFrames - selectedClip.durationFrames}
                      value={selectedClip.startFrame}
                      onChange={(e) =>
                        onUpdateClip(selectedClip.id, (c) => ({
                          ...c,
                          startFrame: Math.max(0, Number(e.target.value)),
                        }))
                      }
                      className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-void border border-line text-ink focus:border-volt focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[9px] tracking-[0.16em] uppercase text-muted mb-1">
                      DURATION_FRM
                    </label>
                    <input
                      type="number"
                      min={12}
                      max={project.durationFrames}
                      value={selectedClip.durationFrames}
                      onChange={(e) =>
                        onUpdateClip(selectedClip.id, (c) => ({
                          ...c,
                          durationFrames: Math.max(12, Number(e.target.value)),
                        }))
                      }
                      className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-void border border-line text-ink focus:border-volt focus:outline-none"
                    />
                  </div>
                </div>

                {/* Compositing Transform */}
                {selectedClip.kind !== 'audio_bed' && selectedClip.kind !== 'sfx_trigger' ? (
                  <div className="space-y-3 pt-3 border-t border-line">
                    <div className="font-mono text-[10px] tracking-[0.18em] uppercase text-ink">
                      COMPOSITING
                    </div>
                    <div>
                      <div className="flex justify-between font-mono text-[10px] text-muted mb-1">
                        <span>OPACITY</span>
                        <span className="text-volt tabular-nums">{Math.round(selectedClip.opacity * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.02}
                        value={selectedClip.opacity}
                        onChange={(e) =>
                          onUpdateClip(selectedClip.id, (c) => ({ ...c, opacity: Number(e.target.value) }))
                        }
                        className="w-full accent-volt"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between font-mono text-[10px] text-muted mb-1">
                        <span>SCALE</span>
                        <span className="text-volt tabular-nums">{selectedClip.scale.toFixed(2)}X</span>
                      </div>
                      <input
                        type="range"
                        min={0.5}
                        max={2}
                        step={0.02}
                        value={selectedClip.scale}
                        onChange={(e) =>
                          onUpdateClip(selectedClip.id, (c) => ({ ...c, scale: Number(e.target.value) }))
                        }
                        className="w-full accent-volt"
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-[9px] tracking-[0.16em] uppercase text-muted mb-1">
                        BLEND_MODE
                      </label>
                      <select
                        value={selectedClip.blendMode}
                        onChange={(e) =>
                          onUpdateClip(selectedClip.id, (c) => ({
                            ...c,
                            blendMode: e.target.value as BlendMode,
                          }))
                        }
                        className="w-full px-2.5 py-1.5 text-xs font-mono bg-void border border-line text-ink uppercase"
                      >
                        {BLEND_MODES.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3 pt-3 border-t border-line">
                    <div className="font-mono text-[10px] tracking-[0.18em] uppercase text-ink">
                      AUDIO_CLIP_GAIN
                    </div>
                    <div>
                      <div className="flex justify-between font-mono text-[10px] text-muted mb-1">
                        <span>CLIP_GAIN</span>
                        <span className="text-volt tabular-nums">{selectedClip.gainDb.toFixed(1)} dB</span>
                      </div>
                      <input
                        type="range"
                        min={-24}
                        max={6}
                        step={0.5}
                        value={selectedClip.gainDb}
                        onChange={(e) =>
                          onUpdateClip(selectedClip.id, (c) => ({ ...c, gainDb: Number(e.target.value) }))
                        }
                        className="w-full accent-volt"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between font-mono text-[10px] text-muted mb-1">
                        <span>STEREO_PAN</span>
                        <span className="text-volt tabular-nums">
                          {selectedClip.pan === 0 ? 'CENTER' : selectedClip.pan < 0 ? `L ${Math.abs(selectedClip.pan).toFixed(2)}` : `R ${selectedClip.pan.toFixed(2)}`}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={-1}
                        max={1}
                        step={0.05}
                        value={selectedClip.pan}
                        onChange={(e) =>
                          onUpdateClip(selectedClip.id, (c) => ({ ...c, pan: Number(e.target.value) }))
                        }
                        className="w-full accent-volt"
                      />
                    </div>
                  </div>
                )}

                {/* Intro & End-Credits Sequencer */}
                {selectedClip.sequenceConfig && (
                  <div className="space-y-3 pt-3 border-t border-line">
                    <div className="font-mono text-[10px] font-semibold tracking-[0.18em] uppercase text-volt">
                      {selectedClip.sequenceConfig.kind === 'intro' ? 'INTRO_SEQUENCER' : 'CREDITS_SEQUENCER'}
                    </div>
                    <div>
                      <label className="block font-mono text-[9px] tracking-[0.16em] uppercase text-muted mb-1">
                        STUDIO_NAME
                      </label>
                      <input
                        type="text"
                        value={selectedClip.sequenceConfig.studioName}
                        onChange={(e) =>
                          updateSequence((cfg) => ({ ...cfg, studioName: e.target.value }))
                        }
                        className="w-full px-2.5 py-1.5 text-xs font-mono bg-void border border-line text-ink"
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-[9px] tracking-[0.16em] uppercase text-muted mb-1">
                        MAIN_TITLE
                      </label>
                      <input
                        type="text"
                        value={selectedClip.sequenceConfig.mainTitle}
                        onChange={(e) =>
                          updateSequence((cfg) => ({ ...cfg, mainTitle: e.target.value }))
                        }
                        className="w-full px-2.5 py-1.5 text-xs font-mono bg-void border border-line text-ink"
                      />
                    </div>
                    {selectedClip.sequenceConfig.kind === 'intro' ? (
                      <>
                        <div>
                          <label className="block font-mono text-[9px] tracking-[0.16em] uppercase text-muted mb-1">
                            SUBTITLE
                          </label>
                          <input
                            type="text"
                            value={selectedClip.sequenceConfig.subtitle}
                            onChange={(e) =>
                              updateSequence((cfg) => ({ ...cfg, subtitle: e.target.value }))
                            }
                            className="w-full px-2.5 py-1.5 text-xs font-mono bg-void border border-line text-ink"
                          />
                        </div>
                        <div>
                          <label className="block font-mono text-[9px] tracking-[0.16em] uppercase text-muted mb-1">
                            DIRECTOR_CREDIT
                          </label>
                          <input
                            type="text"
                            value={selectedClip.sequenceConfig.director}
                            onChange={(e) =>
                              updateSequence((cfg) => ({ ...cfg, director: e.target.value }))
                            }
                            className="w-full px-2.5 py-1.5 text-xs font-mono bg-void border border-line text-ink"
                          />
                        </div>
                      </>
                    ) : (
                      <>
                        <div>
                          <div className="flex justify-between font-mono text-[10px] text-muted mb-1">
                            <span>SCROLL_SPEED</span>
                            <span className="text-volt tabular-nums">{selectedClip.sequenceConfig.scrollSpeed.toFixed(1)}X</span>
                          </div>
                          <input
                            type="range"
                            min={0.5}
                            max={2.5}
                            step={0.1}
                            value={selectedClip.sequenceConfig.scrollSpeed}
                            onChange={(e) =>
                              updateSequence((cfg) => ({ ...cfg, scrollSpeed: Number(e.target.value) }))
                            }
                            className="w-full accent-volt"
                          />
                        </div>
                        <div>
                          <label className="block font-mono text-[9px] tracking-[0.16em] uppercase text-muted mb-1">
                            CREDITS_ROLL
                          </label>
                          <textarea
                            rows={6}
                            value={selectedClip.sequenceConfig.creditsLines.join('\n')}
                            onChange={(e) =>
                              updateSequence((cfg) => ({
                                ...cfg,
                                creditsLines: e.target.value.split('\n'),
                              }))
                            }
                            className="w-full px-2.5 py-1.5 text-xs font-mono bg-void border border-line text-ink"
                          />
                        </div>
                      </>
                    )}
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block font-mono text-[9px] tracking-[0.16em] uppercase text-muted mb-1">
                          TYPOGRAPHY
                        </label>
                        <select
                          value={selectedClip.sequenceConfig.stylePreset}
                          onChange={(e) =>
                            updateSequence((cfg) => ({
                              ...cfg,
                              stylePreset: e.target.value as IntroCreditsSequence['stylePreset'],
                            }))
                          }
                          className="w-full px-2 py-1 text-xs font-mono bg-void border border-line text-ink"
                        >
                          <option value="cinema_serif">Cinema Serif</option>
                          <option value="modern_grotesque">Modern Sans</option>
                          <option value="technical_mono">Technical Mono</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-mono text-[9px] tracking-[0.16em] uppercase text-muted mb-1">
                          BACKDROP
                        </label>
                        <select
                          value={selectedClip.sequenceConfig.backgroundStyle}
                          onChange={(e) =>
                            updateSequence((cfg) => ({
                              ...cfg,
                              backgroundStyle: e.target.value as IntroCreditsSequence['backgroundStyle'],
                            }))
                          }
                          className="w-full px-2 py-1 text-xs font-mono bg-void border border-line text-ink"
                        >
                          <option value="void">Pure Void</option>
                          <option value="gradient">Radial Glow</option>
                          <option value="starfield">Starfield</option>
                        </select>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {activeSubTab === 'vfx' && (
          <div className="space-y-4">
            {!selectedClip ? (
              <div className="py-10 text-center font-mono text-xs text-muted border border-dashed border-line p-4">
                SELECT A TIMELINE CLIP TO CONFIGURE ITS VFX NODE GRAPH
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-mono text-[10px] tracking-[0.18em] uppercase text-ink">
                      VFX_PIPELINE
                    </div>
                    <div className="text-[11px] font-mono text-muted truncate max-w-[200px]">{selectedClip.name}</div>
                  </div>
                  <span className="font-mono text-[10px] text-volt tracking-widest uppercase tabular-nums">
                    {selectedClip.vfxNodes.filter((n) => n.enabled).length} ACTIVE
                  </span>
                </div>

                {/* Quick Look Presets */}
                <div className="space-y-1.5">
                  <div className="font-mono text-[9px] tracking-[0.16em] uppercase text-muted">
                    LOOK_PRESETS
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {LOOK_PRESETS.map((preset) => (
                      <button
                        key={preset.name}
                        type="button"
                        onClick={() =>
                          onUpdateClip(selectedClip.id, (c) => ({
                            ...c,
                            vfxNodes: preset.nodes(),
                          }))
                        }
                        className="px-2.5 py-1.5 font-mono text-[10px] tracking-wider bg-void hover:bg-surface border border-line hover:border-volt/60 text-ink text-left transition-colors cursor-pointer"
                      >
                        {preset.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Add Node */}
                <div className="flex gap-1.5 pt-2 border-t border-line">
                  <select
                    value={newEffectType}
                    onChange={(e) => setNewEffectType(e.target.value as VfxEffectType)}
                    className="flex-1 px-2.5 py-1.5 text-xs font-mono bg-void border border-line text-ink"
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
                    className="px-3 py-1.5 font-mono text-[10px] font-bold tracking-[0.15em] uppercase bg-volt text-void flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Plus size={12} />
                    ADD
                  </button>
                </div>

                {/* Node List */}
                <div className="space-y-2">
                  {selectedClip.vfxNodes.length === 0 ? (
                    <div className="p-4 border border-dashed border-line text-center font-mono text-[11px] text-muted">
                      NO VFX NODES ATTACHED
                    </div>
                  ) : (
                    selectedClip.vfxNodes.map((node, idx) => (
                      <div key={node.id} className="p-3 bg-void border border-line space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <label className="flex items-center gap-2 font-mono text-[11px] text-ink cursor-pointer">
                            <input
                              type="checkbox"
                              checked={node.enabled}
                              onChange={() => handleToggleVfxNode(node.id)}
                              className="accent-volt"
                            />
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
                              disabled={idx === selectedClip.vfxNodes.length - 1}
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
                          <div className="space-y-2 pt-1">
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
              </>
            )}
          </div>
        )}

        {activeSubTab === 'ai' && (
          <div className="space-y-4">
            <div>
              <div className="font-mono text-[11px] font-semibold tracking-[0.18em] uppercase text-volt">
                LOCAL_DIRECTOR_ENGINE
              </div>
              <p className="text-xs text-muted mt-1 leading-relaxed">
                Synthesize scene breakdowns, intro/credits titles, VFX color grades, or timed sound cues directly on the local production kernel.
              </p>
            </div>

            <form onSubmit={handleRunAiAssist} className="space-y-3">
              <div>
                <label className="block font-mono text-[9px] tracking-[0.16em] uppercase text-muted mb-1">
                  DIRECTIVE_MODE
                </label>
                <select
                  value={aiAction}
                  onChange={(e) => setAiAction(e.target.value as AiAssistRequest['action'])}
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-void border border-line text-ink"
                >
                  <option value="scene_breakdown">Generate Scene Breakdown</option>
                  <option value="intro_credits">Write Intro &amp; Credits Sequence</option>
                  <option value="vfx_grade">Design VFX Color Grade</option>
                  <option value="sound_cues">Plan Sound Design Cues</option>
                </select>
              </div>
              <div>
                <label className="block font-mono text-[9px] tracking-[0.16em] uppercase text-muted mb-1">
                  CREATIVE_BRIEF
                </label>
                <textarea
                  rows={3}
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-void border border-line text-ink focus:outline-none focus:border-volt"
                />
              </div>
              <button
                type="submit"
                disabled={aiLoading}
                className="w-full py-2 px-3 bg-volt text-void font-mono text-[11px] font-bold tracking-[0.18em] uppercase hover:bg-volt/90 transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Wand2 size={13} />
                {aiLoading ? 'SYNTHESIZING...' : 'EXECUTE_DIRECTIVE'}
              </button>
            </form>

            {aiError && (
              <div className="p-3 border border-crimson/50 bg-crimson/10 font-mono text-xs text-crimson leading-relaxed">
                {aiError}
              </div>
            )}

            {aiResult && (
              <div className="p-3 bg-void border border-line space-y-3">
                <div className="text-xs font-medium text-ink">{aiResult.summary}</div>
                <pre className="text-[10px] font-mono text-muted overflow-x-auto max-h-44 whitespace-pre-wrap">
                  {JSON.stringify(aiResult.suggestions, null, 2)}
                </pre>
                <button
                  type="button"
                  onClick={() => onApplyAiResult(aiResult)}
                  className="w-full py-1.5 px-3 bg-surface hover:bg-volt hover:text-void border border-volt/60 text-volt font-mono text-[10px] font-bold tracking-[0.18em] uppercase transition-colors cursor-pointer"
                >
                  APPLY_TO_TIMELINE
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
