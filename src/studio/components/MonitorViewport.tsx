import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FolderOpen,
  Grid,
  Pause,
  Play,
  Repeat,
  Save,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import type { StudioProject } from '../../shared/types';
import { framesToTimecode, RESOLUTION_PRESETS } from '../../shared/config';
import { renderCompositeFrame, type MediaCacheEntry } from '../render/CompositorPreview';
import { STUDIO_BACKDROP_URL } from '../render/scenePhotos';

interface MonitorViewportProps {
  project: StudioProject;
  playheadFrame: number;
  isPlaying: boolean;
  loopPlayback: boolean;
  inFrame: number;
  outFrame: number;
  isDirty: boolean;
  isSaving: boolean;
  mediaVersion: number;
  mediaCache: Map<string, MediaCacheEntry>;
  onTogglePlay: () => void;
  onStepFrame: (delta: number) => void;
  onSeekFrame: (frame: number) => void;
  onToggleLoop: () => void;
  onSetInPoint: () => void;
  onSetOutPoint: () => void;
  onClearInOut: () => void;
  onSaveProject: () => void;
  onOpenProjects: () => void;
}

export default function MonitorViewport({
  project,
  playheadFrame,
  isPlaying,
  loopPlayback,
  inFrame,
  outFrame,
  isDirty,
  isSaving,
  mediaVersion,
  mediaCache,
  onTogglePlay,
  onStepFrame,
  onSeekFrame,
  onToggleLoop,
  onSetInPoint,
  onSetOutPoint,
  onClearInOut,
  onSaveProject,
  onOpenProjects,
}: MonitorViewportProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [showSafeGuides, setShowSafeGuides] = useState(true);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    renderCompositeFrame(
      ctx,
      canvas.width,
      canvas.height,
      playheadFrame,
      project,
      mediaCache,
      { showSafeGuides }
    );
  }, [playheadFrame, project, mediaCache, showSafeGuides, mediaVersion]);

  const resSpec = RESOLUTION_PRESETS[project.resolution];
  const durationSec = (project.durationFrames / project.fps).toFixed(1);

  return (
    <section className="flex-1 flex flex-col bg-void min-w-0 min-h-0">
      {/* Project HUD Toolbar */}
      <div className="px-4 py-2 border-b border-line bg-panel flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex items-center gap-3">
          <span className="w-1.5 h-3.5 bg-volt shrink-0" />
          <h1 className="font-mono text-xs font-semibold tracking-[0.15em] uppercase text-ink truncate">
            {project.name}
          </h1>
          <div className="hidden sm:flex items-center gap-2 text-[11px] text-muted font-mono tabular-nums whitespace-nowrap">
            <span>{project.fps}FPS</span>
            <span className="text-line">|</span>
            <span>{resSpec.label}</span>
            <span className="text-line">|</span>
            <span>{durationSec}S</span>
            {isDirty && (
              <>
                <span className="text-line">|</span>
                <span className="text-volt tracking-widest uppercase">MODIFIED</span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowSafeGuides((v) => !v)}
            className={`px-2.5 py-1 text-[10px] font-mono tracking-[0.16em] uppercase border transition-colors flex items-center gap-1.5 cursor-pointer ${
              showSafeGuides
                ? 'bg-volt/10 border-volt/50 text-volt'
                : 'bg-void border-line text-muted hover:text-ink'
            }`}
          >
            <Grid size={12} />
            GUIDES
          </button>
          <button
            type="button"
            onClick={onOpenProjects}
            className="px-2.5 py-1 text-[10px] font-mono tracking-[0.16em] uppercase border border-line bg-surface hover:border-volt/50 text-ink flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <FolderOpen size={12} />
            PROJECTS
          </button>
          <button
            type="button"
            onClick={onSaveProject}
            disabled={isSaving}
            className="px-3 py-1 text-[10px] font-mono font-semibold tracking-[0.16em] uppercase border border-volt/50 bg-volt/10 hover:bg-volt hover:text-void text-volt flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Save size={12} />
            {isSaving ? 'SAVING' : 'SAVE_STATE'}
          </button>
        </div>
      </div>

      {/* Program Canvas Viewport with Chronos Schematic Grid & Reticle Brackets */}
      <div className="relative flex-1 p-4 md:p-5 flex items-center justify-center min-h-[240px] bg-void chronos-grid-bg overflow-hidden">
        <img
          src={STUDIO_BACKDROP_URL}
          alt="Soundstage backdrop"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-20 pointer-events-none select-none mix-blend-luminosity"
        />
        <div className="absolute inset-0 bg-radial from-void/30 via-void/75 to-void/95 pointer-events-none" />

        {/* Peripheral Viewport Corner Markers */}
        <div className="relative z-10 w-full max-w-[820px] aspect-video bg-black border border-line shadow-2xl">
          <div className="absolute -top-1.5 -left-1.5 w-4 h-4 border-t border-l border-volt pointer-events-none z-20" />
          <div className="absolute -top-1.5 -right-1.5 w-4 h-4 border-t border-r border-volt pointer-events-none z-20" />
          <div className="absolute -bottom-1.5 -left-1.5 w-4 h-4 border-b border-l border-volt pointer-events-none z-20" />
          <div className="absolute -bottom-1.5 -right-1.5 w-4 h-4 border-b border-r border-volt pointer-events-none z-20" />

          <canvas
            ref={canvasRef}
            width={960}
            height={540}
            className="w-full h-full block"
          />
        </div>
      </div>

      {/* Frame-Accurate Chronos Transport Bar */}
      <div className="px-4 py-2 border-t border-line bg-panel flex flex-wrap items-center justify-between gap-4">
        {/* Timecode & Frame Counter */}
        <div className="flex items-center gap-4">
          <div className="font-mono text-base font-semibold text-volt tabular-nums tracking-[0.08em]">
            {framesToTimecode(playheadFrame, project.fps)}
          </div>
          <div className="text-[11px] font-mono text-muted tabular-nums tracking-wider uppercase">
            FRM {String(playheadFrame).padStart(4, '0')} / {project.durationFrames}
          </div>
        </div>

        {/* Transport Controls */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onSeekFrame(0)}
            title="Jump to start (Home)"
            className="p-2 bg-surface hover:bg-elevated border border-line hover:border-volt/50 text-ink transition-colors cursor-pointer"
          >
            <SkipBack size={13} />
          </button>
          <button
            type="button"
            onClick={() => onStepFrame(-1)}
            title="Previous frame (Left Arrow)"
            className="p-2 bg-surface hover:bg-elevated border border-line hover:border-volt/50 text-ink transition-colors cursor-pointer"
          >
            <ChevronLeft size={13} />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            title="Play / Pause (Space)"
            className="px-4 py-1.5 bg-volt text-void font-mono font-bold text-[11px] tracking-[0.2em] uppercase flex items-center gap-1.5 hover:bg-volt/90 transition-colors cursor-pointer"
          >
            {isPlaying ? <Pause size={13} /> : <Play size={13} />}
            {isPlaying ? 'PAUSE' : 'PLAY'}
          </button>
          <button
            type="button"
            onClick={() => onStepFrame(1)}
            title="Next frame (Right Arrow)"
            className="p-2 bg-surface hover:bg-elevated border border-line hover:border-volt/50 text-ink transition-colors cursor-pointer"
          >
            <ChevronRight size={13} />
          </button>
          <button
            type="button"
            onClick={() => onSeekFrame(project.durationFrames - 1)}
            title="Jump to end (End)"
            className="p-2 bg-surface hover:bg-elevated border border-line hover:border-volt/50 text-ink transition-colors cursor-pointer"
          >
            <SkipForward size={13} />
          </button>
          <button
            type="button"
            onClick={onToggleLoop}
            title="Loop playback"
            className={`p-2 border transition-colors cursor-pointer ${
              loopPlayback
                ? 'bg-volt/10 border-volt/60 text-volt'
                : 'bg-surface border-line text-muted hover:text-ink'
            }`}
          >
            <Repeat size={13} />
          </button>
        </div>

        {/* In / Out Markers */}
        <div className="flex items-center gap-1.5 text-[11px] font-mono tabular-nums">
          <button
            type="button"
            onClick={onSetInPoint}
            title="Set In Point (I)"
            className="px-2.5 py-1 bg-surface hover:border-volt/50 border border-line text-ink cursor-pointer"
          >
            IN {framesToTimecode(inFrame, project.fps)}
          </button>
          <button
            type="button"
            onClick={onSetOutPoint}
            title="Set Out Point (O)"
            className="px-2.5 py-1 bg-surface hover:border-volt/50 border border-line text-ink cursor-pointer"
          >
            OUT {framesToTimecode(outFrame, project.fps)}
          </button>
          {(inFrame > 0 || outFrame < project.durationFrames) && (
            <button
              type="button"
              onClick={onClearInOut}
              className="px-2 py-1 text-muted hover:text-volt uppercase tracking-wider cursor-pointer"
            >
              CLR
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
