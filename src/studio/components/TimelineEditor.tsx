import { useEffect, useRef, useState, type PointerEvent } from 'react';
import {
  Copy,
  Lock,
  Magnet,
  Scissors,
  Trash2,
  Unlock,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { StudioProject, TimelineClip, TimelineTrack } from '../../shared/types';
import { framesToTimecode } from '../../shared/config';

interface TimelineEditorProps {
  project: StudioProject;
  playheadFrame: number;
  inFrame: number;
  outFrame: number;
  selectedClipId: string | null;
  focusedTimelineRequest?: { frame: number; trackId?: string; nonce: number } | null;
  onSeekFrame: (frame: number) => void;
  onSelectClip: (clipId: string | null) => void;
  onUpdateClip: (clipId: string, updater: (clip: TimelineClip) => TimelineClip) => void;
  onToggleTrackFlag: (trackId: string, flag: 'muted' | 'solo' | 'locked') => void;
  onSplitClipAtPlayhead: () => void;
  onDuplicateClip: (clipId: string) => void;
  onDeleteClip: (clipId: string) => void;
}

type DragState =
  | {
      mode: 'scrub';
    }
  | {
      mode: 'move' | 'trim-start' | 'trim-end';
      clipId: string;
      startX: number;
      origStartFrame: number;
      origDurationFrames: number;
      origInFrame: number;
      origOutFrame: number;
    };

export default function TimelineEditor({
  project,
  playheadFrame,
  inFrame,
  outFrame,
  selectedClipId,
  focusedTimelineRequest,
  onSeekFrame,
  onSelectClip,
  onUpdateClip,
  onToggleTrackFlag,
  onSplitClipAtPlayhead,
  onDuplicateClip,
  onDeleteClip,
}: TimelineEditorProps) {
  const [pxPerFrame, setPxPerFrame] = useState(1.6);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [highlightedTrackId, setHighlightedTrackId] = useState<string | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<DragState | null>(null);

  useEffect(() => {
    if (!focusedTimelineRequest) return;
    const container = scrollContainerRef.current;
    if (container) {
      const targetX = focusedTimelineRequest.frame * pxPerFrame;
      const centeredLeft = Math.max(0, targetX - container.clientWidth * 0.3);
      container.scrollTo({ left: centeredLeft, behavior: 'smooth' });
    }
    if (focusedTimelineRequest.trackId) {
      setHighlightedTrackId(focusedTimelineRequest.trackId);
      const timer = window.setTimeout(() => {
        setHighlightedTrackId((curr) => (curr === focusedTimelineRequest.trackId ? null : curr));
      }, 2200);
      return () => window.clearTimeout(timer);
    }
  }, [focusedTimelineRequest, pxPerFrame]);

  const timelineWidth = Math.max(960, Math.ceil(project.durationFrames * pxPerFrame) + 120);
  const trackMap = new Map<string, TimelineTrack>(project.tracks.map((t) => [t.id, t]));

  const clientXToFrame = (clientX: number): number => {
    const el = scrollContainerRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const x = clientX - rect.left + el.scrollLeft;
    return Math.max(0, Math.min(project.durationFrames - 1, Math.round(x / pxPerFrame)));
  };

  const snapFrame = (candidate: number, excludeClipId: string): number => {
    if (!snapEnabled) return candidate;
    const snapThresholdFrames = Math.max(3, Math.round(10 / pxPerFrame));
    const targets = [0, playheadFrame, inFrame, outFrame];
    for (const c of project.clips) {
      if (c.id === excludeClipId) continue;
      targets.push(c.startFrame, c.startFrame + c.durationFrames);
    }
    let best = candidate;
    let minDiff = snapThresholdFrames + 1;
    for (const t of targets) {
      const diff = Math.abs(candidate - t);
      if (diff < minDiff) {
        minDiff = diff;
        best = t;
      }
    }
    return best;
  };

  const handleRulerPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { mode: 'scrub' };
    onSeekFrame(clientXToFrame(e.clientX));
  };

  const handleClipPointerDown = (
    e: PointerEvent,
    clip: TimelineClip,
    mode: 'move' | 'trim-start' | 'trim-end'
  ) => {
    e.stopPropagation();
    const track = trackMap.get(clip.trackId);
    onSelectClip(clip.id);
    if (track?.locked) return;

    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = {
      mode,
      clipId: clip.id,
      startX: e.clientX,
      origStartFrame: clip.startFrame,
      origDurationFrames: clip.durationFrames,
      origInFrame: clip.inFrame,
      origOutFrame: clip.outFrame,
    };
  };

  const handlePointerMove = (e: PointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;

    if (drag.mode === 'scrub') {
      onSeekFrame(clientXToFrame(e.clientX));
      return;
    }

    const deltaFrames = Math.round((e.clientX - drag.startX) / pxPerFrame);

    onUpdateClip(drag.clipId, (clip) => {
      if (drag.mode === 'move') {
        const rawStart = Math.max(0, drag.origStartFrame + deltaFrames);
        const snappedStart = snapFrame(rawStart, clip.id);
        return {
          ...clip,
          startFrame: Math.max(0, Math.min(project.durationFrames - clip.durationFrames, snappedStart)),
        };
      }

      if (drag.mode === 'trim-start') {
        const maxShift = drag.origDurationFrames - 12;
        const clampedDelta = Math.max(-drag.origStartFrame, Math.min(maxShift, deltaFrames));
        const newStart = snapFrame(drag.origStartFrame + clampedDelta, clip.id);
        const actualShift = newStart - drag.origStartFrame;
        const newDuration = Math.max(12, drag.origDurationFrames - actualShift);
        return {
          ...clip,
          startFrame: newStart,
          durationFrames: newDuration,
          inFrame: Math.max(0, drag.origInFrame + actualShift),
        };
      }

      const rawEnd = Math.max(drag.origStartFrame + 12, drag.origStartFrame + drag.origDurationFrames + deltaFrames);
      const snappedEnd = snapFrame(rawEnd, clip.id);
      const newDuration = Math.max(12, Math.min(project.durationFrames - drag.origStartFrame, snappedEnd - drag.origStartFrame));
      return {
        ...clip,
        durationFrames: newDuration,
        outFrame: drag.origInFrame + newDuration,
      };
    });
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const tickInterval = project.fps;
  const ticks: number[] = [];
  for (let f = 0; f <= project.durationFrames; f += tickInterval) {
    ticks.push(f);
  }

  const selectedClip = project.clips.find((c) => c.id === selectedClipId) ?? null;

  return (
    <section
      className="h-[296px] border-t border-line bg-panel flex flex-col shrink-0 select-none"
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      {/* Chronos Timeline Toolbar */}
      <div className="px-4 py-1.5 border-b border-line bg-void flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onSplitClipAtPlayhead}
            disabled={!selectedClip}
            title="Split selected clip at playhead (S)"
            className="px-2.5 py-1 text-[10px] font-mono tracking-[0.16em] uppercase bg-panel hover:border-volt/60 border border-line text-ink flex items-center gap-1.5 disabled:opacity-35 cursor-pointer"
          >
            <Scissors size={11} className="text-volt" />
            SPLIT
          </button>
          <button
            type="button"
            onClick={() => selectedClip && onDuplicateClip(selectedClip.id)}
            disabled={!selectedClip}
            className="px-2.5 py-1 text-[10px] font-mono tracking-[0.16em] uppercase bg-panel hover:border-volt/60 border border-line text-ink flex items-center gap-1.5 disabled:opacity-35 cursor-pointer"
          >
            <Copy size={11} />
            DUPLICATE
          </button>
          <button
            type="button"
            onClick={() => selectedClip && onDeleteClip(selectedClip.id)}
            disabled={!selectedClip}
            className="px-2.5 py-1 text-[10px] font-mono tracking-[0.16em] uppercase bg-panel hover:bg-crimson/15 border border-line hover:border-crimson/60 text-ink flex items-center gap-1.5 disabled:opacity-35 cursor-pointer"
          >
            <Trash2 size={11} />
            DELETE
          </button>
          <button
            type="button"
            onClick={() => setSnapEnabled((v) => !v)}
            className={`px-2.5 py-1 text-[10px] font-mono tracking-[0.16em] uppercase border flex items-center gap-1.5 cursor-pointer ${
              snapEnabled
                ? 'bg-volt/10 border-volt/60 text-volt'
                : 'bg-panel border-line text-muted hover:text-ink'
            }`}
          >
            <Magnet size={11} />
            SNAP
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] tracking-[0.14em] uppercase text-muted hidden md:inline">
            SCRUB RULER · DRAG CLIPS · TRIM EDGES
          </span>
          <button
            type="button"
            onClick={() => setPxPerFrame((z) => Math.max(0.7, Number((z - 0.3).toFixed(2))))}
            aria-label="Zoom out timeline"
            className="p-1.5 bg-panel hover:border-volt/50 border border-line text-ink cursor-pointer"
          >
            <ZoomOut size={12} />
          </button>
          <span className="font-mono text-[11px] text-volt tabular-nums w-11 text-center">
            {Math.round(pxPerFrame * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setPxPerFrame((z) => Math.min(4.5, Number((z + 0.3).toFixed(2))))}
            aria-label="Zoom in timeline"
            className="p-1.5 bg-panel hover:border-volt/50 border border-line text-ink cursor-pointer"
          >
            <ZoomIn size={12} />
          </button>
        </div>
      </div>

      {/* Timeline Grid Body */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Track Headers Column */}
        <div className="w-[210px] border-r border-line bg-panel flex flex-col shrink-0">
          <div className="h-7 border-b border-line px-3 flex items-center justify-between text-[10px] font-mono tracking-[0.18em] uppercase text-muted bg-void">
            <span>TRACK_MATRIX</span>
            <span className="text-volt">{project.fps}FPS</span>
          </div>

          <div className="flex-1 overflow-y-hidden divide-y divide-line">
            {project.tracks.map((track) => {
              const isFocusedTrack = highlightedTrackId === track.id;
              return (
              <div
                key={track.id}
                className={`h-11 px-3 flex items-center justify-between gap-2 transition-colors ${
                  isFocusedTrack ? 'bg-volt/15 ring-1 ring-inset ring-volt' : 'bg-panel hover:bg-surface/50'
                }`}
              >
                <div className="min-w-0 flex items-center gap-2">
                  <span
                    className="w-1 h-5 shrink-0"
                    style={{ backgroundColor: track.color }}
                  />
                  <span className="font-mono text-[11px] text-ink truncate">{track.name}</span>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleTrackFlag(track.id, 'muted')}
                    title="Mute track"
                    className={`p-1 text-[10px] font-mono cursor-pointer ${
                      track.muted ? 'bg-crimson/20 text-crimson' : 'text-muted hover:text-ink'
                    }`}
                  >
                    {track.muted ? <VolumeX size={12} /> : <Volume2 size={12} />}
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleTrackFlag(track.id, 'solo')}
                    title="Solo track"
                    className={`px-1.5 py-0.5 text-[10px] font-mono font-bold cursor-pointer ${
                      track.solo ? 'bg-volt text-void' : 'text-muted hover:text-ink'
                    }`}
                  >
                    S
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleTrackFlag(track.id, 'locked')}
                    title="Lock track"
                    className={`p-1 cursor-pointer ${
                      track.locked ? 'text-volt' : 'text-muted hover:text-ink'
                    }`}
                  >
                    {track.locked ? <Lock size={12} /> : <Unlock size={12} />}
                  </button>
                </div>
              </div>
              );
            })}
          </div>
        </div>

        {/* Scrollable Ruler + Track Lanes */}
        <div ref={scrollContainerRef} className="flex-1 overflow-x-auto overflow-y-hidden relative bg-void">
          <div style={{ width: timelineWidth }} className="relative h-full flex flex-col">
            {/* Timecode Scrub Ruler */}
            <div
              onPointerDown={handleRulerPointerDown}
              className="h-7 border-b border-line bg-panel relative cursor-ew-resize shrink-0"
            >
              <div
                className="absolute top-0 bottom-0 bg-volt/10 border-x border-volt/50 pointer-events-none"
                style={{
                  left: inFrame * pxPerFrame,
                  width: Math.max(2, (outFrame - inFrame) * pxPerFrame),
                }}
              />
              {ticks.map((f) => (
                <div
                  key={f}
                  className="absolute top-0 bottom-0 border-l border-line pl-1 text-[10px] font-mono text-muted tabular-nums pointer-events-none flex items-center"
                  style={{ left: f * pxPerFrame }}
                >
                  {framesToTimecode(f, project.fps).slice(3)}
                </div>
              ))}
            </div>

            {/* Track Lanes */}
            <div className="flex-1 divide-y divide-line relative">
              {project.tracks.map((track) => {
                const trackClips = project.clips.filter((c) => c.trackId === track.id);
                const isFocusedTrack = highlightedTrackId === track.id;
                return (
                  <div
                    key={track.id}
                    onClick={() => onSelectClip(null)}
                    className={`h-11 relative transition-colors ${track.muted ? 'opacity-40' : ''} ${
                      isFocusedTrack ? 'bg-volt/5' : ''
                    }`}
                  >
                    {trackClips.map((clip) => {
                      const isSelected = clip.id === selectedClipId;
                      const left = clip.startFrame * pxPerFrame;
                      const width = Math.max(20, clip.durationFrames * pxPerFrame);
                      const isAudio = clip.kind === 'audio_bed' || clip.kind === 'sfx_trigger';
                      const isTitle = clip.kind === 'intro' || clip.kind === 'credits';

                      return (
                        <div
                          key={clip.id}
                          onPointerDown={(e) => handleClipPointerDown(e, clip, 'move')}
                          style={{ left, width }}
                          className={`absolute top-1 bottom-1 border flex items-center justify-between overflow-hidden cursor-grab active:cursor-grabbing transition-colors ${
                            isSelected
                              ? 'border-volt bg-elevated ring-1 ring-volt/60 z-10'
                              : isTitle
                              ? 'border-volt/40 bg-volt/10 hover:border-volt/80'
                              : isAudio
                              ? 'border-emerald/40 bg-emerald/10 hover:border-emerald/80'
                              : clip.kind === 'vfx_adjustment'
                              ? 'border-cyan/40 bg-cyan/10 hover:border-cyan/80'
                              : 'border-line bg-surface hover:border-muted'
                          }`}
                        >
                          {/* Left Trim Handle */}
                          <div
                            onPointerDown={(e) => handleClipPointerDown(e, clip, 'trim-start')}
                            title="Trim clip start"
                            className="w-1.5 h-full bg-white/10 hover:bg-volt cursor-ew-resize shrink-0"
                          />

                          {/* Clip Body */}
                          <div className="flex-1 min-w-0 px-2 flex items-center justify-between gap-2 pointer-events-none">
                            <span className="font-mono text-[10px] tracking-wide text-ink truncate">
                              {clip.name}
                            </span>
                            {clip.vfxNodes.filter((n) => n.enabled).length > 0 && (
                              <span className="font-mono text-[9px] text-volt shrink-0">
                                FX·{clip.vfxNodes.filter((n) => n.enabled).length}
                              </span>
                            )}
                          </div>

                          {/* Right Trim Handle */}
                          <div
                            onPointerDown={(e) => handleClipPointerDown(e, clip, 'trim-end')}
                            title="Trim clip end"
                            className="w-1.5 h-full bg-white/10 hover:bg-volt cursor-ew-resize shrink-0"
                          />
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>

            {/* Playhead Cursor Line */}
            <div
              className="absolute top-0 bottom-0 w-px bg-volt pointer-events-none z-20"
              style={{ left: playheadFrame * pxPerFrame, boxShadow: '0 0 8px rgba(0,255,213,0.65)' }}
            >
              <div className="w-2.5 h-3 -ml-[5px] bg-volt" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
