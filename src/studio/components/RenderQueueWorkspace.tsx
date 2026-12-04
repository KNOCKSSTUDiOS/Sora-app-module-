import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Download,
  Film,
  Loader2,
  Play,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import type {
  AdapterCategory,
  ExportContainerFormat,
  FrameRate,
  PluginAdapterInfo,
  RenderJob,
  ResolutionPresetKey,
  StudioProject,
} from '../../shared/types';
import {
  EXPORT_CONTAINERS,
  FRAME_RATES,
  framesToTimecode,
  RESOLUTION_PRESETS,
} from '../../shared/config';
import { recordTimelineWebmInBrowser, type MediaCacheEntry } from '../render/CompositorPreview';
import { sharedAudioEngine } from '../audio/WebAudioStudioEngine';

interface RenderQueueWorkspaceProps {
  project: StudioProject;
  inFrame: number;
  outFrame: number;
  jobs: RenderJob[];
  adapters: PluginAdapterInfo[];
  mediaCache: Map<string, MediaCacheEntry>;
  onEnqueueRender: (params: {
    container: ExportContainerFormat;
    resolution: ResolutionPresetKey;
    fps: FrameRate;
    rangeMode: 'full' | 'in_out';
    includeIntro: boolean;
    includeCredits: boolean;
    loudnessTargetLufs: number;
    simulateErrorAtPct?: number;
  }) => Promise<void>;
  onCancelJob: (jobId: string) => void;
  onRetryJob: (jobId: string) => void;
  onSelectAdapter: (category: AdapterCategory, id: string) => void;
}

export default function RenderQueueWorkspace({
  project,
  inFrame,
  outFrame,
  jobs,
  adapters,
  mediaCache,
  onEnqueueRender,
  onCancelJob,
  onRetryJob,
  onSelectAdapter,
}: RenderQueueWorkspaceProps) {
  const [container, setContainer] = useState<ExportContainerFormat>('mp4_h264');
  const [resolution, setResolution] = useState<ResolutionPresetKey>(project.resolution);
  const [fps, setFps] = useState<FrameRate>(project.fps);
  const [rangeMode, setRangeMode] = useState<'full' | 'in_out'>('full');
  const [includeIntro, setIncludeIntro] = useState(true);
  const [includeCredits, setIncludeCredits] = useState(true);
  const [simulateFault, setSimulateFault] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [browserRecording, setBrowserRecording] = useState(false);
  const [browserRecPct, setBrowserRecPct] = useState(0);
  const [expandedJobLogs, setExpandedJobLogs] = useState<string | null>(null);

  const targetIn = rangeMode === 'in_out' ? inFrame : 0;
  const targetOut = rangeMode === 'in_out' ? outFrame : project.durationFrames;

  const handleEnqueue = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onEnqueueRender({
        container,
        resolution,
        fps,
        rangeMode,
        includeIntro,
        includeCredits,
        loudnessTargetLufs: project.audioMaster.targetLufs,
        simulateErrorAtPct: simulateFault ? 55 : undefined,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleBrowserWebmCapture = async () => {
    setBrowserRecording(true);
    setBrowserRecPct(0);
    try {
      const blob = await recordTimelineWebmInBrowser(
        project,
        targetIn,
        targetOut,
        mediaCache,
        sharedAudioEngine,
        (pct) => setBrowserRecPct(pct)
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${project.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_master.webm`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Browser WebM export failed:', err);
    } finally {
      setBrowserRecording(false);
    }
  };

  const selectedContainerSpec = EXPORT_CONTAINERS[container];
  const selectedResSpec = RESOLUTION_PRESETS[resolution];

  const renderStatusBadge = (job: RenderJob) => {
    if (job.status === 'completed') {
      return (
        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.16em] uppercase text-volt">
          <CheckCircle2 size={12} />
          COMPLETED
        </span>
      );
    }
    if (job.status === 'failed') {
      return (
        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.16em] uppercase text-crimson">
          <AlertTriangle size={12} />
          FAILED
        </span>
      );
    }
    if (job.status === 'cancelled') {
      return (
        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.16em] uppercase text-muted">
          <XCircle size={12} />
          CANCELLED
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.16em] uppercase text-volt">
        <Loader2 size={12} className="animate-spin" />
        {job.status.replace('_', ' ')}
      </span>
    );
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-y-auto bg-void divide-y divide-line">
      {/* Full-Bleed Header Bar */}
      <div className="px-5 py-3 bg-panel flex flex-wrap items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3">
          <span className="w-1.5 h-1.5 bg-volt animate-pulse" />
          <h1 className="font-mono text-xs font-semibold tracking-[0.22em] uppercase text-ink">
            EXPORT_PIPELINE_RENDER_QUEUE
          </h1>
          <span className="hidden md:inline font-mono text-[10px] text-muted tracking-widest uppercase">
            · CONTAINERS · LIVE QUEUE · ADAPTER MATRIX
          </span>
        </div>
        <div className="font-mono text-[11px] text-volt tabular-nums uppercase tracking-wider">
          SPAN: {framesToTimecode(targetIn, fps)} — {framesToTimecode(targetOut, fps)} ({targetOut - targetIn}F)
        </div>
      </div>

      {/* Upper Full-Tile Split: Master Config + Active Job Queue */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-px bg-line">
        {/* Export Pipeline Configuration Tile */}
        <section className="xl:col-span-5 bg-panel p-5 space-y-4">
          <h2 className="font-mono text-[11px] font-semibold tracking-[0.18em] uppercase text-ink border-b border-line pb-3">
            MASTER_CONFIGURATION
          </h2>

          <form onSubmit={handleEnqueue} className="space-y-4">
            <div>
              <label className="block font-mono text-[9px] tracking-[0.16em] uppercase text-muted mb-1">
                CONTAINER_CODEC
              </label>
              <select
                value={container}
                onChange={(e) => setContainer(e.target.value as ExportContainerFormat)}
                className="w-full px-3 py-2 text-xs font-mono bg-void border border-line text-ink"
              >
                {Object.values(EXPORT_CONTAINERS).map((spec) => (
                  <option key={spec.key} value={spec.key}>
                    {spec.label} ({spec.tier === 'master' ? 'Master' : 'Standard'})
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-subtle mt-1">{selectedContainerSpec.description}</p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-mono text-[9px] tracking-[0.16em] uppercase text-muted mb-1">
                  RESOLUTION
                </label>
                <select
                  value={resolution}
                  onChange={(e) => setResolution(e.target.value as ResolutionPresetKey)}
                  className="w-full px-2.5 py-2 text-xs font-mono bg-void border border-line text-ink"
                >
                  {Object.values(RESOLUTION_PRESETS).map((res) => (
                    <option key={res.key} value={res.key}>
                      {res.label} ({res.width}x{res.height})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-mono text-[9px] tracking-[0.16em] uppercase text-muted mb-1">
                  FRAME_RATE
                </label>
                <select
                  value={fps}
                  onChange={(e) => setFps(Number(e.target.value) as FrameRate)}
                  className="w-full px-2.5 py-2 text-xs font-mono bg-void border border-line text-ink"
                >
                  {FRAME_RATES.map((rate) => (
                    <option key={rate} value={rate}>
                      {rate} FPS
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-mono text-[9px] tracking-[0.16em] uppercase text-muted mb-1">
                  TIMELINE_RANGE
                </label>
                <select
                  value={rangeMode}
                  onChange={(e) => setRangeMode(e.target.value as 'full' | 'in_out')}
                  className="w-full px-2.5 py-2 text-xs font-mono bg-void border border-line text-ink"
                >
                  <option value="full">Full Timeline (0–{project.durationFrames}f)</option>
                  <option value="in_out">In / Out Range ({inFrame}–{outFrame}f)</option>
                </select>
              </div>
              <div className="flex flex-col justify-end font-mono text-[10px] text-muted tabular-nums pb-2 uppercase">
                <span>CODEC: {selectedContainerSpec.codec}</span>
                <span>BITRATE: ~{selectedResSpec.bitrateMbps} MBPS</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-4 pt-1">
              <label className="flex items-center gap-2 font-mono text-[11px] text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeIntro}
                  onChange={(e) => setIncludeIntro(e.target.checked)}
                  className="accent-volt"
                />
                INCLUDE_INTRO
              </label>
              <label className="flex items-center gap-2 font-mono text-[11px] text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeCredits}
                  onChange={(e) => setIncludeCredits(e.target.checked)}
                  className="accent-volt"
                />
                INCLUDE_CREDITS
              </label>
            </div>

            <label className="flex items-center gap-2 text-xs text-muted pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={simulateFault}
                onChange={(e) => setSimulateFault(e.target.checked)}
                className="accent-crimson"
              />
              Simulate encoder fault at 55% (test recovery &amp; retry)
            </label>

            <div className="pt-2 space-y-2">
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 bg-volt text-void font-mono text-[11px] font-bold tracking-[0.18em] uppercase hover:bg-volt/90 transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Play size={13} />
                {submitting ? 'DISPATCHING...' : 'ENQUEUE_BACKGROUND_RENDER'}
              </button>

              <button
                type="button"
                onClick={handleBrowserWebmCapture}
                disabled={browserRecording}
                className="w-full py-2.5 px-4 bg-void hover:border-volt/60 border border-line text-ink font-mono text-[11px] tracking-[0.16em] uppercase transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <Film size={13} className="text-volt" />
                {browserRecording
                  ? `CAPTURING_WEBM (${browserRecPct}%)...`
                  : 'CAPTURE_PLAYABLE_WEBM'}
              </button>
            </div>
          </form>
        </section>

        {/* Background Render Queue Tile */}
        <section className="xl:col-span-7 bg-panel flex flex-col">
          <div className="px-5 py-4 border-b border-line flex items-center justify-between bg-panel">
            <h2 className="font-mono text-[11px] font-semibold tracking-[0.18em] uppercase text-ink">
              ACTIVE_JOB_QUEUE
            </h2>
            <span className="font-mono text-[10px] text-volt tracking-widest uppercase tabular-nums">
              {jobs.length} TOTAL JOBS
            </span>
          </div>

          {jobs.length === 0 ? (
            <div className="flex-1 p-12 flex flex-col items-center justify-center text-center space-y-2 bg-void chronos-grid-bg">
              <p className="font-mono text-[11px] tracking-[0.18em] uppercase text-ink">
                QUEUE_EMPTY
              </p>
              <p className="text-xs text-muted max-w-md">
                Configure a container and resolution on the left and dispatch a background render.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-line bg-void flex-1">
              {jobs.map((job) => {
                const isRunning =
                  job.status === 'queued' ||
                  job.status === 'preparing' ||
                  job.status === 'compositing' ||
                  job.status === 'mixing_audio' ||
                  job.status === 'encoding';

                return (
                  <div key={job.id} className="p-5 bg-void space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-mono text-xs font-semibold text-ink truncate">
                          {job.projectName} · {EXPORT_CONTAINERS[job.container]?.label ?? job.container}
                        </div>
                        <div className="text-[10px] font-mono text-muted tabular-nums mt-0.5 uppercase">
                          {job.id} · {RESOLUTION_PRESETS[job.resolution]?.label} · {job.fps}FPS · {job.currentFrame}/{job.totalFrames}F
                        </div>
                      </div>
                      {renderStatusBadge(job)}
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between font-mono text-[10px] text-muted">
                        <span className="uppercase">{job.currentStage}</span>
                        <span className="tabular-nums text-volt">{job.progress}%</span>
                      </div>
                      <div className="h-1.5 w-full bg-surface overflow-hidden">
                        <div
                          className={`h-full transition-all duration-150 ${
                            job.status === 'failed'
                              ? 'bg-crimson'
                              : 'bg-volt'
                          }`}
                          style={{
                            width: `${job.progress}%`,
                            boxShadow: job.status === 'failed' ? 'none' : '0 0 10px rgba(0,255,213,0.45)',
                          }}
                        />
                      </div>
                    </div>

                    {job.errorMessage && (
                      <div className="p-2.5 bg-crimson/10 border border-crimson/40 font-mono text-xs text-crimson">
                        {job.errorMessage}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedJobLogs((curr) => (curr === job.id ? null : job.id))
                        }
                        className="font-mono text-[10px] tracking-wider uppercase text-muted hover:text-volt cursor-pointer"
                      >
                        {expandedJobLogs === job.id ? 'HIDE_LOGS' : `VIEW_LOGS (${job.logs.length})`}
                      </button>

                      <div className="flex items-center gap-2">
                        {isRunning && (
                          <button
                            type="button"
                            onClick={() => onCancelJob(job.id)}
                            className="px-3 py-1 font-mono text-[10px] tracking-[0.14em] uppercase border border-line hover:border-crimson/60 text-ink cursor-pointer"
                          >
                            ABORT
                          </button>
                        )}
                        {(job.status === 'failed' || job.status === 'cancelled') && (
                          <button
                            type="button"
                            onClick={() => onRetryJob(job.id)}
                            className="px-3 py-1 font-mono text-[10px] font-bold tracking-[0.14em] uppercase bg-surface border border-volt/60 text-volt flex items-center gap-1.5 cursor-pointer"
                          >
                            <RotateCcw size={11} />
                            RETRY
                          </button>
                        )}
                        {job.status === 'completed' && job.artifactUrl && (
                          <a
                            href={job.artifactUrl}
                            download={job.artifactFileName}
                            className="px-3 py-1 font-mono text-[10px] font-bold tracking-[0.14em] uppercase bg-volt text-void flex items-center gap-1.5 hover:bg-volt/90"
                          >
                            <Download size={11} />
                            DOWNLOAD ({((job.artifactSizeBytes ?? 0) / 1024).toFixed(1)} KB)
                          </a>
                        )}
                      </div>
                    </div>

                    {expandedJobLogs === job.id && (
                      <div className="p-3 bg-panel border border-line font-mono text-[10px] text-muted space-y-1 max-h-36 overflow-y-auto">
                        {job.logs.map((entry, idx) => (
                          <div key={idx} className={entry.level === 'error' ? 'text-crimson' : entry.level === 'warn' ? 'text-volt' : ''}>
                            [{entry.timestamp.slice(11, 19)}] [{entry.level.toUpperCase()}] {entry.message}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Extensible Plugin & Adapter Architecture Tile Grid */}
      <section className="bg-panel flex flex-col flex-1">
        <div className="px-5 py-3 border-b border-line flex flex-wrap items-center justify-between gap-2 bg-panel">
          <div className="flex items-center gap-2">
            <Cpu size={14} className="text-volt" />
            <h2 className="font-mono text-[11px] font-semibold tracking-[0.18em] uppercase text-ink">
              PLUGIN_ADAPTER_REGISTRY
            </h2>
          </div>
          <span className="font-mono text-[10px] tracking-[0.14em] uppercase text-muted">
            HOT_SWAPPABLE RENDERERS, AUDIO DSPS, VFX SHADERS &amp; LOCAL DIRECTORS
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-px bg-line flex-1">
          {adapters.map((adapter) => (
            <div
              key={adapter.id}
              className={`relative p-5 flex flex-col justify-between gap-4 group transition-colors ${
                adapter.active ? 'bg-surface' : 'bg-void hover:bg-panel'
              }`}
            >
              <div
                className={`absolute top-0 left-0 w-[2px] transition-all duration-300 ${
                  adapter.active ? 'h-full bg-volt' : 'h-0 group-hover:h-full bg-volt'
                }`}
              />
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] tracking-[0.18em] uppercase text-volt">
                    {adapter.category}
                  </span>
                  <span
                    className={`font-mono text-[10px] tracking-widest uppercase ${
                      adapter.status === 'ready'
                        ? 'text-volt'
                        : adapter.status === 'degraded'
                        ? 'text-cyan'
                        : 'text-crimson'
                    }`}
                  >
                    {adapter.status}
                  </span>
                </div>
                <div className="font-mono text-xs font-semibold text-ink">
                  {adapter.name} <span className="text-muted font-normal">v{adapter.version}</span>
                </div>
                <p className="text-[11px] text-muted leading-relaxed">{adapter.description}</p>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-line">
                <span className="text-[9px] font-mono text-subtle truncate max-w-[180px] uppercase">
                  {adapter.capabilities.join(' · ')}
                </span>
                <button
                  type="button"
                  disabled={adapter.active || adapter.status === 'unavailable'}
                  onClick={() => onSelectAdapter(adapter.category, adapter.id)}
                  className={`px-2.5 py-1 font-mono text-[10px] tracking-[0.15em] uppercase border cursor-pointer shrink-0 ${
                    adapter.active
                      ? 'bg-volt text-void border-volt font-bold'
                      : 'bg-panel border-line hover:border-volt text-ink disabled:opacity-40'
                  }`}
                >
                  {adapter.active ? 'ACTIVE' : 'ACTIVATE'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
