import { useEffect, useState, useRef, type FormEvent } from 'react';
import { Film, Music, Plus, Search, Sparkles, Type, Upload, Volume2 } from 'lucide-react';
import type { FrameRate, MediaAsset } from '../../shared/types';
import { resolveAssetPhotoUrl } from '../render/scenePhotos';

interface AssetBinPanelProps {
  assets: MediaAsset[];
  fps: FrameRate;
  focusedAssetRequest?: { assetId: string; nonce: number } | null;
  onInsertAsset: (asset: MediaAsset) => void;
  onCreateSceneAsset: (input: {
    name: string;
    durationSeconds: number;
    motion: NonNullable<MediaAsset['sceneMotion']>;
    palette: [string, string, string];
    notes: string;
  }) => void;
  onImportLocalMedia: (files: FileList) => void;
  onQuickAddSequence: (kind: 'intro' | 'credits') => void;
}

type FilterCategory = 'all' | 'scene' | 'title' | 'audio' | 'video';

export default function AssetBinPanel({
  assets,
  fps,
  focusedAssetRequest,
  onInsertAsset,
  onCreateSceneAsset,
  onImportLocalMedia,
  onQuickAddSequence,
}: AssetBinPanelProps) {
  const [filter, setFilter] = useState<FilterCategory>('all');
  const [query, setQuery] = useState('');
  const [highlightedAssetId, setHighlightedAssetId] = useState<string | null>(null);
  const [showNewScene, setShowNewScene] = useState(false);
  const [sceneName, setSceneName] = useState('Scene 04 · Neon Corridor');
  const [sceneDuration, setSceneDuration] = useState(5);
  const [sceneMotion, setSceneMotion] = useState<NonNullable<MediaAsset['sceneMotion']>>('grid');
  const [accentColor, setAccentColor] = useState('#00FFD5');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const assetRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  useEffect(() => {
    if (!focusedAssetRequest) return;
    setFilter('all');
    setQuery('');
    setHighlightedAssetId(focusedAssetRequest.assetId);

    const rafId = window.requestAnimationFrame(() => {
      const node = assetRefs.current.get(focusedAssetRequest.assetId);
      node?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });

    const timer = window.setTimeout(() => {
      setHighlightedAssetId((curr) => (curr === focusedAssetRequest.assetId ? null : curr));
    }, 2200);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timer);
    };
  }, [focusedAssetRequest]);

  const filteredAssets = assets.filter((asset) => {
    const matchesCategory =
      filter === 'all' ||
      (filter === 'audio' ? asset.category === 'audio' || asset.category === 'sfx' : asset.category === filter);
    const matchesQuery =
      !query.trim() ||
      asset.name.toLowerCase().includes(query.toLowerCase()) ||
      (asset.notes ?? '').toLowerCase().includes(query.toLowerCase());
    return matchesCategory && matchesQuery;
  });

  const handleCreateScene = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!sceneName.trim()) return;
    onCreateSceneAsset({
      name: sceneName.trim(),
      durationSeconds: Math.max(1, sceneDuration),
      motion: sceneMotion,
      palette: ['#04060A', '#0D1826', accentColor],
      notes: `Procedural ${sceneMotion} sequence`,
    });
    setShowNewScene(false);
    setSceneName('New Sequence Scene');
  };

  const renderIcon = (category: MediaAsset['category']) => {
    switch (category) {
      case 'scene':
        return <Sparkles size={13} className="text-volt shrink-0" />;
      case 'title':
        return <Type size={13} className="text-volt shrink-0" />;
      case 'audio':
        return <Music size={13} className="text-emerald shrink-0" />;
      case 'sfx':
        return <Volume2 size={13} className="text-cyan shrink-0" />;
      default:
        return <Film size={13} className="text-ink shrink-0" />;
    }
  };

  return (
    <aside className="w-full lg:w-[290px] border-b lg:border-b-0 lg:border-r border-line bg-panel flex flex-col shrink-0 min-h-0">
      <div className="p-4 border-b border-line space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-mono text-[11px] font-semibold tracking-[0.2em] uppercase text-ink">
            MEDIA_BIN
          </h2>
          <span className="font-mono text-[10px] text-volt tracking-widest tabular-nums">
            {String(assets.length).padStart(2, '0')} ITEMS
          </span>
        </div>

        <div className="relative">
          <Search size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="FILTER ASSETS..."
            className="w-full pl-8 pr-3 py-1.5 text-[11px] font-mono bg-void border border-line text-ink placeholder:text-subtle focus:outline-none focus:border-volt"
          />
        </div>

        {/* Category Segmented Filter */}
        <div className="grid grid-cols-5 gap-px bg-line border border-line">
          {(['all', 'scene', 'title', 'audio', 'video'] as FilterCategory[]).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`py-1.5 text-[9px] font-mono tracking-[0.12em] uppercase transition-colors cursor-pointer ${
                filter === cat ? 'bg-volt text-void font-bold' : 'bg-void text-muted hover:text-ink'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Action Row */}
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => setShowNewScene((v) => !v)}
            className="px-2.5 py-1.5 text-[10px] font-mono tracking-[0.14em] uppercase bg-surface hover:border-volt/60 border border-line text-ink flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus size={12} className="text-volt" />
            NEW_SCENE
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-2.5 py-1.5 text-[10px] font-mono tracking-[0.14em] uppercase bg-surface hover:border-volt/60 border border-line text-ink flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Upload size={12} className="text-volt" />
            IMPORT
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="video/*,image/*,audio/*"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onImportLocalMedia(e.target.files);
                e.target.value = '';
              }
            }}
          />
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onQuickAddSequence('intro')}
            className="px-2.5 py-1.5 text-[10px] font-mono tracking-[0.14em] uppercase bg-void hover:bg-volt/10 border border-line hover:border-volt/50 text-volt flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Type size={11} />
            ADD_INTRO
          </button>
          <button
            type="button"
            onClick={() => onQuickAddSequence('credits')}
            className="px-2.5 py-1.5 text-[10px] font-mono tracking-[0.14em] uppercase bg-void hover:bg-volt/10 border border-line hover:border-volt/50 text-volt flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Type size={11} />
            ADD_CREDITS
          </button>
        </div>
      </div>

      {/* Inline New Scene Form */}
      {showNewScene && (
        <form onSubmit={handleCreateScene} className="p-4 border-b border-line bg-surface/60 space-y-2.5">
          <div className="font-mono text-[10px] font-semibold tracking-[0.18em] uppercase text-volt">
            SYNTHESIZE_SCENE
          </div>
          <input
            type="text"
            value={sceneName}
            onChange={(e) => setSceneName(e.target.value)}
            placeholder="Scene title"
            className="w-full px-2.5 py-1.5 text-xs font-mono bg-void border border-line text-ink focus:outline-none focus:border-volt"
          />
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-mono text-[9px] tracking-widest uppercase text-muted mb-1">
                DURATION_S
              </label>
              <input
                type="number"
                min={1}
                max={60}
                value={sceneDuration}
                onChange={(e) => setSceneDuration(Number(e.target.value))}
                className="w-full px-2 py-1 text-xs font-mono bg-void border border-line text-ink"
              />
            </div>
            <div>
              <label className="block font-mono text-[9px] tracking-widest uppercase text-muted mb-1">
                MOTION
              </label>
              <select
                value={sceneMotion}
                onChange={(e) => setSceneMotion(e.target.value as NonNullable<MediaAsset['sceneMotion']>)}
                className="w-full px-2 py-1 text-xs font-mono bg-void border border-line text-ink"
              >
                <option value="orbital">Orbital</option>
                <option value="horizon">Horizon</option>
                <option value="pulse">Pulse</option>
                <option value="grid">Grid</option>
              </select>
            </div>
          </div>
          <div className="flex items-center justify-between pt-1">
            <label className="flex items-center gap-2 font-mono text-[10px] text-muted uppercase">
              ACCENT
              <input
                type="color"
                value={accentColor}
                onChange={(e) => setAccentColor(e.target.value)}
                className="w-6 h-6 bg-transparent border-0 cursor-pointer"
              />
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowNewScene(false)}
                className="px-2.5 py-1 font-mono text-[10px] uppercase text-muted hover:text-ink cursor-pointer"
              >
                CANCEL
              </button>
              <button
                type="submit"
                className="px-3 py-1 font-mono text-[10px] font-bold uppercase bg-volt text-void cursor-pointer"
              >
                CREATE
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Asset List */}
      <div className="flex-1 overflow-y-auto divide-y divide-line">
        {filteredAssets.length === 0 ? (
          <div className="p-6 text-center font-mono text-[11px] text-muted">
            NO MATCHING MEDIA ASSETS
          </div>
        ) : (
          filteredAssets.map((asset) => {
            const seconds = (asset.durationFrames / fps).toFixed(1);
            const photoUrl = resolveAssetPhotoUrl(asset);
            const isHighlighted = highlightedAssetId === asset.id;
            return (
              <div
                key={asset.id}
                ref={(el) => {
                  if (el) assetRefs.current.set(asset.id, el);
                  else assetRefs.current.delete(asset.id);
                }}
                className={`relative p-3 transition-colors flex items-start justify-between gap-2.5 group ${
                  isHighlighted ? 'bg-volt/10 ring-1 ring-inset ring-volt' : 'hover:bg-surface/60'
                }`}
              >
                <div
                  className={`absolute top-0 left-0 w-[2px] bg-volt transition-all duration-300 ${
                    isHighlighted ? 'h-full' : 'h-0 group-hover:h-full'
                  }`}
                />
                {photoUrl && (
                  <div className="w-14 aspect-video overflow-hidden border border-line bg-void shrink-0 mt-0.5">
                    <img
                      src={photoUrl}
                      alt={asset.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    {!photoUrl && renderIcon(asset.category)}
                    <span className="text-xs font-medium text-ink truncate">{asset.name}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] text-muted font-mono tabular-nums">
                    <span>{seconds}S</span>
                    <span aria-hidden="true">·</span>
                    <span>{asset.durationFrames}F</span>
                    {asset.resolution && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{asset.resolution}</span>
                      </>
                    )}
                  </div>
                  {asset.notes && (
                    <p className="text-[11px] text-subtle truncate">{asset.notes}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onInsertAsset(asset)}
                  title="Insert at playhead"
                  className="px-2 py-1 text-[9px] font-mono font-bold tracking-[0.15em] uppercase bg-void group-hover:bg-volt group-hover:text-void border border-line group-hover:border-volt text-muted transition-colors shrink-0 cursor-pointer"
                >
                  INSERT
                </button>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
