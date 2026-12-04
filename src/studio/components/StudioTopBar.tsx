import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { Film, Layers, Search, Sparkles, X } from 'lucide-react';
import type { MediaAsset, StudioProject, TimelineClip, TimelineTrack } from '../../shared/types';
import { framesToTimecode } from '../../shared/config';

export type StudioWorkspaceTab = 'edit' | 'vfx' | 'audio' | 'export';

export type GlobalSearchResult =
  | { kind: 'clip'; clip: TimelineClip; trackName: string }
  | { kind: 'track'; track: TimelineTrack; clipCount: number }
  | { kind: 'asset'; asset: MediaAsset };

type SearchScopeFilter = 'all' | 'clip' | 'track' | 'asset';

interface StudioTopBarProps {
  project: StudioProject;
  activeTab: StudioWorkspaceTab;
  onSelectTab: (tab: StudioWorkspaceTab) => void;
  activeJobCount: number;
  onOpenExport: () => void;
  onFocusSearchResult: (result: GlobalSearchResult) => void;
}

const TABS: Array<{ id: StudioWorkspaceTab; label: string }> = [
  { id: 'edit', label: 'EDIT_TIMELINE' },
  { id: 'vfx', label: 'VFX_COMPOSITOR' },
  { id: 'audio', label: 'AUDIO_SYNTH' },
  { id: 'export', label: 'RENDER_QUEUE' },
];

export default function StudioTopBar({
  project,
  activeTab,
  onSelectTab,
  activeJobCount,
  onOpenExport,
  onFocusSearchResult,
}: StudioTopBarProps) {
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<SearchScopeFilter>('all');
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const trackMap = useMemo(
    () => new Map(project.tracks.map((t) => [t.id, t])),
    [project.tracks]
  );

  const clipCountByTrack = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of project.clips) {
      counts.set(c.trackId, (counts.get(c.trackId) ?? 0) + 1);
    }
    return counts;
  }, [project.clips]);

  const results = useMemo<GlobalSearchResult[]>(() => {
    const q = query.trim().toLowerCase();
    const items: GlobalSearchResult[] = [];

    if (scope === 'all' || scope === 'clip') {
      for (const clip of project.clips) {
        if (!q || clip.name.toLowerCase().includes(q) || clip.kind.toLowerCase().includes(q)) {
          items.push({
            kind: 'clip',
            clip,
            trackName: trackMap.get(clip.trackId)?.name ?? 'Track',
          });
        }
      }
    }

    if (scope === 'all' || scope === 'track') {
      for (const track of project.tracks) {
        if (!q || track.name.toLowerCase().includes(q) || track.type.toLowerCase().includes(q)) {
          items.push({
            kind: 'track',
            track,
            clipCount: clipCountByTrack.get(track.id) ?? 0,
          });
        }
      }
    }

    if (scope === 'all' || scope === 'asset') {
      for (const asset of project.assets) {
        if (
          !q ||
          asset.name.toLowerCase().includes(q) ||
          asset.category.toLowerCase().includes(q) ||
          (asset.notes ?? '').toLowerCase().includes(q)
        ) {
          items.push({ kind: 'asset', asset });
        }
      }
    }

    // Prioritize exact prefix matches on name when query is entered
    if (q) {
      items.sort((a, b) => {
        const aName = (a.kind === 'clip' ? a.clip.name : a.kind === 'track' ? a.track.name : a.asset.name).toLowerCase();
        const bName = (b.kind === 'clip' ? b.clip.name : b.kind === 'track' ? b.track.name : b.asset.name).toLowerCase();
        const aStarts = aName.startsWith(q) ? 0 : aName.includes(q) ? 1 : 2;
        const bStarts = bName.startsWith(q) ? 0 : bName.includes(q) ? 1 : 2;
        return aStarts - bStarts;
      });
    }

    return items.slice(0, 18);
  }, [query, scope, project.clips, project.tracks, project.assets, trackMap, clipCountByTrack]);

  useEffect(() => {
    setHighlightedIndex(0);
  }, [query, scope, isOpen]);

  // Global Cmd/Ctrl + K shortcut to focus global search
  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
        setIsOpen(true);
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    if (!isOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    window.addEventListener('mousedown', onMouseDown);
    return () => window.removeEventListener('mousedown', onMouseDown);
  }, [isOpen]);

  const handleSelectResult = (result: GlobalSearchResult) => {
    onFocusSearchResult(result);
    setIsOpen(false);
    inputRef.current?.blur();
  };

  const handleInputKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setIsOpen(false);
      inputRef.current?.blur();
      return;
    }
    if (!isOpen && (e.key === 'ArrowDown' || e.key === 'Enter')) {
      setIsOpen(true);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((idx) => (results.length === 0 ? 0 : (idx + 1) % results.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((idx) => (results.length === 0 ? 0 : (idx - 1 + results.length) % results.length));
    } else if (e.key === 'Enter' && results.length > 0) {
      e.preventDefault();
      const target = results[highlightedIndex] ?? results[0];
      if (target) handleSelectResult(target);
    }
  };

  return (
    <header className="h-12 px-5 border-b border-line bg-void flex items-center justify-between gap-4 shrink-0 relative z-40">
      {/* Zone 1: Brand Wordmark */}
      <a
        href="#top"
        onClick={(e) => {
          e.preventDefault();
          onSelectTab('edit');
        }}
        className="font-mono text-xs font-semibold tracking-[0.25em] text-ink whitespace-nowrap shrink-0 flex items-center gap-2.5 uppercase"
      >
        <span className="w-1.5 h-1.5 bg-volt animate-pulse" />
        <span>
          KNOCKS <span className="text-volt">STUDIO</span>
        </span>
      </a>

      {/* Zone 2: Clean single-line uppercase mono workspace navigation */}
      <nav className="flex items-center gap-5 overflow-x-auto" aria-label="Studio Workspaces">
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`relative py-3.5 font-mono text-[11px] tracking-[0.18em] uppercase transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-volt ${
                isActive ? 'text-volt' : 'text-muted hover:text-ink'
              }`}
            >
              <span>{tab.label}</span>
              {tab.id === 'export' && activeJobCount > 0 && (
                <span className="ml-1.5 text-[10px] text-volt tabular-nums">
                  [{activeJobCount}]
                </span>
              )}
              {isActive && (
                <span
                  className="absolute bottom-0 inset-x-0 h-[2px] bg-volt"
                  style={{ boxShadow: '0 0 8px rgba(0, 255, 213, 0.5)' }}
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Global Search Utility + Primary Export Action */}
      <div className="flex items-center gap-3 shrink-0">
        <div ref={containerRef} className="relative hidden sm:block">
          <div className="relative flex items-center">
            <Search size={12} className="absolute left-2.5 text-muted pointer-events-none" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onFocus={() => setIsOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setIsOpen(true);
              }}
              onKeyDown={handleInputKeyDown}
              placeholder="FIND CLIP, TRACK, ASSET..."
              aria-label="Global project search"
              aria-expanded={isOpen}
              aria-controls="global-project-search-results"
              className="w-48 md:w-56 xl:w-64 pl-7 pr-12 py-1 text-[10px] font-mono tracking-[0.12em] bg-panel border border-line text-ink placeholder:text-subtle focus:outline-none focus:border-volt transition-colors"
            />
            {query ? (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                aria-label="Clear search query"
                className="absolute right-2 text-muted hover:text-volt cursor-pointer"
              >
                <X size={12} />
              </button>
            ) : (
              <span className="absolute right-2 font-mono text-[9px] text-subtle pointer-events-none select-none">
                ⌘K
              </span>
            )}
          </div>

          {isOpen && (
            <div
              id="global-project-search-results"
              role="listbox"
              className="absolute right-0 mt-1.5 w-[380px] max-w-[92vw] bg-panel border border-line shadow-2xl z-50 flex flex-col"
            >
              {/* Scope Filter Bar */}
              <div className="grid grid-cols-4 gap-px bg-line border-b border-line">
                {(['all', 'clip', 'track', 'asset'] as SearchScopeFilter[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => setScope(s)}
                    className={`py-1.5 font-mono text-[9px] tracking-[0.15em] uppercase transition-colors cursor-pointer ${
                      scope === s ? 'bg-volt text-void font-bold' : 'bg-void text-muted hover:text-ink'
                    }`}
                  >
                    {s === 'all' ? 'ALL' : `${s}S`}
                  </button>
                ))}
              </div>

              {/* Results List */}
              <div className="max-h-72 overflow-y-auto divide-y divide-line">
                {results.length === 0 ? (
                  <div className="px-4 py-6 text-center font-mono text-[10px] tracking-[0.16em] uppercase text-muted">
                    NO MATCHING CLIPS, TRACKS, OR ASSETS
                  </div>
                ) : (
                  results.map((item, idx) => {
                    const active = idx === highlightedIndex;
                    const label =
                      item.kind === 'clip'
                        ? item.clip.name
                        : item.kind === 'track'
                        ? item.track.name
                        : item.asset.name;
                    const meta =
                      item.kind === 'clip'
                        ? `${item.trackName} · ${framesToTimecode(item.clip.startFrame, project.fps)}`
                        : item.kind === 'track'
                        ? `${item.track.type.toUpperCase()} TRACK · ${item.clipCount} CLIPS`
                        : `${item.asset.category.toUpperCase()} · ${(item.asset.durationFrames / project.fps).toFixed(1)}S`;
                    const key =
                      item.kind === 'clip'
                        ? `clip-${item.clip.id}`
                        : item.kind === 'track'
                        ? `track-${item.track.id}`
                        : `asset-${item.asset.id}`;

                    return (
                      <button
                        key={key}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onMouseEnter={() => setHighlightedIndex(idx)}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handleSelectResult(item);
                        }}
                        className={`w-full px-3 py-2 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                          active ? 'bg-surface border-l-2 border-l-volt' : 'bg-void hover:bg-surface/60'
                        }`}
                      >
                        <div className="min-w-0 flex items-center gap-2.5">
                          {item.kind === 'clip' ? (
                            <Film size={12} className="text-volt shrink-0" />
                          ) : item.kind === 'track' ? (
                            <Layers size={12} className="text-cyan shrink-0" />
                          ) : (
                            <Sparkles size={12} className="text-emerald shrink-0" />
                          )}
                          <div className="min-w-0">
                            <div className="font-mono text-[11px] text-ink truncate">{label}</div>
                            <div className="font-mono text-[9px] text-muted uppercase truncate tabular-nums">
                              {meta}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`font-mono text-[9px] tracking-[0.16em] uppercase px-1.5 py-0.5 border shrink-0 ${
                            item.kind === 'clip'
                              ? 'border-volt/40 text-volt'
                              : item.kind === 'track'
                              ? 'border-cyan/40 text-cyan'
                              : 'border-emerald/40 text-emerald'
                          }`}
                        >
                          {item.kind}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Keyboard Hints Footer */}
              <div className="px-3 py-1.5 border-t border-line bg-void flex items-center justify-between font-mono text-[9px] text-subtle uppercase">
                <span>↑↓ NAVIGATE · ENTER FOCUS</span>
                <span>{results.length} SHOWN</span>
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenExport}
          className="px-4 py-1.5 bg-volt text-void font-mono text-[11px] font-bold tracking-[0.2em] uppercase hover:bg-volt/90 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
        >
          EXPORT_MASTER
        </button>
      </div>
    </header>
  );
}
