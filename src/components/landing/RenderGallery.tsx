import { useState, useEffect, useCallback, type MouseEvent } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Download, Check, Eye, X, Copy, FileJson, Maximize2 } from 'lucide-react';

export interface RenderMetadata {
  resolution: string;
  format: string;
  colorSpace: string;
  renderEngine: string;
  pipelineStage: string;
  renderTimeMs: number;
  samples: number;
  node: string;
  createdAt: string;
  checksum: string;
  tags: string[];
}

export interface RenderAsset {
  id: number;
  label: string;
  type: 'TEXTURE_MAP' | 'NORMAL_MTX' | 'DEPTH_BUFF' | 'SPECULAR_V';
  title: string;
  metadata: RenderMetadata;
}

export interface RenderExportPayload {
  schemaVersion: string;
  exporter: string;
  exportedAt: string;
  render: {
    id: number;
    label: string;
    type: RenderAsset['type'];
    title: string;
  };
  metadata: RenderMetadata;
  previewImage: {
    mimeType: string;
    width: number;
    height: number;
    encoding: 'data-url-base64';
    dataUrl: string;
  };
}

const RENDER_ASSETS: RenderAsset[] = [
  {
    id: 1,
    label: 'ASSET_CH_01',
    type: 'TEXTURE_MAP',
    title: 'ALBEDO_SURFACE_01',
    metadata: {
      resolution: '4096x4096',
      format: 'EXR_32F',
      colorSpace: 'ACEScg',
      renderEngine: 'CHRONOS-44 // VULKAN_CORE',
      pipelineStage: 'STAGE_04_MATERIAL_SYNTH',
      renderTimeMs: 14.2,
      samples: 256,
      node: 'NODE_LA_01',
      createdAt: '2026-05-06T08:42:10.000Z',
      checksum: '0x8F4A92C1',
      tags: ['4K', 'ALBEDO', 'ACEScg', 'PBR'],
    },
  },
  {
    id: 2,
    label: 'ASSET_CH_02',
    type: 'NORMAL_MTX',
    title: 'TANGENT_NORMAL_MTX',
    metadata: {
      resolution: '4096x4096',
      format: 'PNG_16B',
      colorSpace: 'Linear_Raw',
      renderEngine: 'CHRONOS-44 // GEO_SYNTH',
      pipelineStage: 'STAGE_05_MICRO_DISPLACE',
      renderTimeMs: 9.8,
      samples: 128,
      node: 'NODE_LA_02',
      createdAt: '2026-05-06T08:42:24.000Z',
      checksum: '0x3D19E07B',
      tags: ['4K', 'TANGENT_SPACE', 'NORMAL', '16BIT'],
    },
  },
  {
    id: 3,
    label: 'ASSET_CH_03',
    type: 'DEPTH_BUFF',
    title: 'Z_DEPTH_BUFFER_L4',
    metadata: {
      resolution: '3840x2160',
      format: 'EXR_32F',
      colorSpace: 'Linear_Depth_Z',
      renderEngine: 'CHRONOS-44 // GRID_RENDER',
      pipelineStage: 'STAGE_06_VOLUMETRIC_Z',
      renderTimeMs: 6.4,
      samples: 64,
      node: 'NODE_LA_01',
      createdAt: '2026-05-06T08:42:39.000Z',
      checksum: '0xA702C44F',
      tags: ['Z_BUFFER', 'DEPTH', '32F', 'TILE_L4'],
    },
  },
  {
    id: 4,
    label: 'ASSET_CH_04',
    type: 'SPECULAR_V',
    title: 'ANISOTROPIC_SPECULAR',
    metadata: {
      resolution: '4096x4096',
      format: 'EXR_32F',
      colorSpace: 'ACEScg',
      renderEngine: 'CHRONOS-44 // VULKAN_CORE',
      pipelineStage: 'STAGE_07_LIGHT_TRANSPORT',
      renderTimeMs: 11.7,
      samples: 512,
      node: 'NODE_LA_03',
      createdAt: '2026-05-06T08:42:55.000Z',
      checksum: '0xF118B90E',
      tags: ['SPECULAR', 'ANISOTROPIC', 'RAYTRACED'],
    },
  },
];

const PREVIEW_SIZE = 512;

function createFallbackSvgDataUrl(asset: RenderAsset): string {
  const accent =
    asset.type === 'TEXTURE_MAP'
      ? '#d4ff00'
      : asset.type === 'NORMAL_MTX'
      ? '#8b5cf6'
      : asset.type === 'DEPTH_BUFF'
      ? '#e2e8f0'
      : '#38bdf8';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${PREVIEW_SIZE}" height="${PREVIEW_SIZE}" viewBox="0 0 512 512">
    <rect width="512" height="512" fill="#0b0d12"/>
    <circle cx="256" cy="256" r="160" fill="none" stroke="${accent}" stroke-opacity="0.35" stroke-width="2"/>
    <rect x="146" y="146" width="220" height="220" transform="rotate(45 256 256)" fill="none" stroke="${accent}" stroke-opacity="0.6" stroke-width="1.5"/>
    <text x="24" y="484" fill="${accent}" font-family="monospace" font-size="14">${asset.label} // ${asset.type}</text>
  </svg>`;

  return `data:image/svg+xml;base64,${btoa(svg)}`;
}

function generateRenderPreviewDataUrl(asset: RenderAsset): string {
  if (typeof document === 'undefined') {
    return createFallbackSvgDataUrl(asset);
  }

  const canvas = document.createElement('canvas');
  canvas.width = PREVIEW_SIZE;
  canvas.height = PREVIEW_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return createFallbackSvgDataUrl(asset);
  }

  const w = PREVIEW_SIZE;
  const h = PREVIEW_SIZE;
  const cx = w / 2;
  const cy = h / 2;

  // Base fill
  ctx.fillStyle = '#07090d';
  ctx.fillRect(0, 0, w, h);

  if (asset.type === 'TEXTURE_MAP') {
    // Albedo / UV calibration grid
    const grad = ctx.createRadialGradient(cx, cy, 20, cx, cy, 280);
    grad.addColorStop(0, 'rgba(212, 255, 0, 0.16)');
    grad.addColorStop(0.55, 'rgba(39, 39, 42, 0.35)');
    grad.addColorStop(1, '#050505');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(226, 232, 240, 0.08)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= w; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(w, i);
      ctx.stroke();
    }

    // Diagonal UV blocks
    for (let y = 64; y < h - 64; y += 64) {
      for (let x = 64; x < w - 64; x += 64) {
        const checker = ((x + y) / 64) % 2 === 0;
        ctx.fillStyle = checker ? 'rgba(212, 255, 0, 0.06)' : 'rgba(255, 255, 255, 0.02)';
        ctx.fillRect(x + 2, y + 2, 60, 60);
      }
    }

    ctx.strokeStyle = '#d4ff00';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(96, 96, 320, 320);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.strokeStyle = 'rgba(212, 255, 0, 0.55)';
    ctx.strokeRect(-90, -90, 180, 180);
    ctx.restore();
  } else if (asset.type === 'NORMAL_MTX') {
    // Tangent-space normal map visual
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#4f46e5');
    bg.addColorStop(0.5, '#7c3aed');
    bg.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = bg;
    ctx.globalAlpha = 0.45;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;

    // Normal sphere / bevel relief
    const sphere = ctx.createRadialGradient(cx - 48, cy - 48, 12, cx, cy, 175);
    sphere.addColorStop(0, 'rgba(103, 232, 249, 0.92)');
    sphere.addColorStop(0.45, 'rgba(167, 139, 250, 0.72)');
    sphere.addColorStop(0.85, 'rgba(236, 72, 153, 0.48)');
    sphere.addColorStop(1, 'rgba(15, 23, 42, 0.05)');
    ctx.fillStyle = sphere;
    ctx.beginPath();
    ctx.arc(cx, cy, 170, 0, Math.PI * 2);
    ctx.fill();

    // Vector field ticks
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.25)';
    ctx.lineWidth = 1;
    for (let y = 48; y <= h - 48; y += 32) {
      for (let x = 48; x <= w - 48; x += 32) {
        const angle = Math.atan2(y - cy, x - cx);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(angle) * 10, y + Math.sin(angle) * 10);
        ctx.stroke();
      }
    }
  } else if (asset.type === 'DEPTH_BUFF') {
    // Z-depth elevation contours
    const depthGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, 260);
    depthGrad.addColorStop(0, '#f8fafc');
    depthGrad.addColorStop(0.28, '#94a3b8');
    depthGrad.addColorStop(0.6, '#334155');
    depthGrad.addColorStop(1, '#020617');
    ctx.fillStyle = depthGrad;
    ctx.fillRect(0, 0, w, h);

    // Concentric depth terraces
    for (let r = 36; r <= 230; r += 24) {
      ctx.strokeStyle = r % 48 === 0 ? 'rgba(212, 255, 0, 0.4)' : 'rgba(15, 23, 42, 0.55)';
      ctx.lineWidth = r % 48 === 0 ? 1.5 : 1;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Z-axis crossbars
    ctx.strokeStyle = 'rgba(212, 255, 0, 0.35)';
    ctx.beginPath();
    ctx.moveTo(cx, 32);
    ctx.lineTo(cx, h - 32);
    ctx.moveTo(32, cy);
    ctx.lineTo(w - 32, cy);
    ctx.stroke();
  } else {
    // SPECULAR_V: Anisotropic specular reflection lobes
    ctx.fillStyle = '#05070b';
    ctx.fillRect(0, 0, w, h);

    for (let i = -6; i <= 6; i++) {
      const offset = i * 34;
      const g = ctx.createLinearGradient(0, cy + offset - 24, w, cy + offset + 24);
      g.addColorStop(0, 'rgba(0, 255, 213, 0)');
      g.addColorStop(0.5, i === 0 ? 'rgba(212, 255, 0, 0.72)' : 'rgba(226, 232, 240, 0.2)');
      g.addColorStop(1, 'rgba(0, 255, 213, 0)');
      ctx.fillStyle = g;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-Math.PI / 6);
      ctx.fillRect(-300, offset - 6, 600, 12);
      ctx.restore();
    }

    // Specular highlight core
    const flare = ctx.createRadialGradient(cx, cy, 4, cx, cy, 130);
    flare.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    flare.addColorStop(0.25, 'rgba(212, 255, 0, 0.55)');
    flare.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = flare;
    ctx.beginPath();
    ctx.arc(cx, cy, 130, 0, Math.PI * 2);
    ctx.fill();
  }

  // Technical corner reticle & pass watermark
  ctx.strokeStyle = 'rgba(212, 255, 0, 0.55)';
  ctx.lineWidth = 1.5;
  const m = 18;
  const l = 18;
  ctx.beginPath();
  ctx.moveTo(m, m + l); ctx.lineTo(m, m); ctx.lineTo(m + l, m);
  ctx.moveTo(w - m - l, m); ctx.lineTo(w - m, m); ctx.lineTo(w - m, m + l);
  ctx.moveTo(m, h - m - l); ctx.lineTo(m, h - m); ctx.lineTo(m + l, h - m);
  ctx.moveTo(w - m - l, h - m); ctx.lineTo(w - m, h - m); ctx.lineTo(w - m, h - m - l);
  ctx.stroke();

  ctx.fillStyle = 'rgba(5, 5, 5, 0.72)';
  ctx.fillRect(24, 24, 210, 24);
  ctx.font = '600 11px monospace';
  ctx.fillStyle = '#d4ff00';
  ctx.fillText(`${asset.label} // ${asset.type}`, 32, 40);

  return canvas.toDataURL('image/png');
}

function buildExportPayload(asset: RenderAsset, dataUrl: string): RenderExportPayload {
  return {
    schemaVersion: '1.0.0',
    exporter: 'INFINITY-CORE-ENGINE // CHRONOS-44',
    exportedAt: new Date().toISOString(),
    render: {
      id: asset.id,
      label: asset.label,
      type: asset.type,
      title: asset.title,
    },
    metadata: asset.metadata,
    previewImage: {
      mimeType: dataUrl.startsWith('data:image/svg+xml') ? 'image/svg+xml' : 'image/png',
      width: PREVIEW_SIZE,
      height: PREVIEW_SIZE,
      encoding: 'data-url-base64',
      dataUrl,
    },
  };
}

export default function RenderGallery() {
  const [previews, setPreviews] = useState<Record<number, string>>({});
  const [exportedId, setExportedId] = useState<number | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [selectedAsset, setSelectedAsset] = useState<RenderAsset | null>(null);

  useEffect(() => {
    const generated: Record<number, string> = {};
    for (const asset of RENDER_ASSETS) {
      generated[asset.id] = generateRenderPreviewDataUrl(asset);
    }
    setPreviews(generated);
  }, []);

  useEffect(() => {
    if (!selectedAsset) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedAsset(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedAsset]);

  const getPreviewUrl = useCallback(
    (asset: RenderAsset) => previews[asset.id] || createFallbackSvgDataUrl(asset),
    [previews]
  );

  const handleExportJson = useCallback(
    (asset: RenderAsset, e?: MouseEvent<HTMLButtonElement>) => {
      e?.stopPropagation();
      const previewDataUrl = getPreviewUrl(asset);
      const payload = buildExportPayload(asset, previewDataUrl);
      const jsonString = JSON.stringify(payload, null, 2);

      const blob = new Blob([jsonString], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${asset.label.toLowerCase()}_${asset.type.toLowerCase()}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setExportedId(asset.id);
      setTimeout(() => {
        setExportedId((curr) => (curr === asset.id ? null : curr));
      }, 2000);
    },
    [getPreviewUrl]
  );

  const handleCopyJson = useCallback(
    async (asset: RenderAsset) => {
      const previewDataUrl = getPreviewUrl(asset);
      const payload = buildExportPayload(asset, previewDataUrl);
      const jsonString = JSON.stringify(payload, null, 2);
      try {
        await navigator.clipboard.writeText(jsonString);
        setCopiedId(asset.id);
        setTimeout(() => {
          setCopiedId((curr) => (curr === asset.id ? null : curr));
        }, 2000);
      } catch (err) {
        console.error('Failed to copy render JSON:', err);
      }
    },
    [getPreviewUrl]
  );

  const selectedPayload = selectedAsset
    ? buildExportPayload(selectedAsset, getPreviewUrl(selectedAsset))
    : null;

  return (
    <div id="section-gallery" className="px-4 md:px-11 py-12 space-y-6">
      {/* Gallery Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gunmetal/30 pb-4">
        <div className="flex items-center gap-3">
          <FileJson size={14} className="text-volt" />
          <span className="font-mono text-[10px] text-mist tracking-[0.25em] uppercase">
            RENDER_OUTPUT_BUFFER // 0{RENDER_ASSETS.length} PASSES
          </span>
        </div>
        <span className="font-mono text-[9px] text-steel tracking-[0.2em] uppercase">
          CLICK CARD TO INSPECT · EXPORT INDIVIDUAL METADATA + PREVIEW (.JSON)
        </span>
      </div>

      {/* Render Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {RENDER_ASSETS.map((asset) => {
          const previewUrl = previews[asset.id];
          const isExported = exportedId === asset.id;

          return (
            <div
              key={asset.id}
              onClick={() => setSelectedAsset(asset)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelectedAsset(asset);
                }
              }}
              aria-label={`Inspect ${asset.label} ${asset.type}`}
              className="group relative aspect-square bg-lead border border-gunmetal/40 hover:border-volt/50 overflow-hidden cursor-pointer transition-colors text-left focus:outline-none focus:border-volt"
            >
              {/* Preview Image */}
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt={`${asset.label} ${asset.type} preview`}
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
              ) : (
                <div className="absolute inset-0 bg-gradient-to-br from-gunmetal/10 to-transparent flex items-center justify-center">
                  <div className="w-12 h-12 border border-gunmetal/20 flex items-center justify-center rotate-45 group-hover:rotate-90 transition-transform duration-700">
                    <div className="w-2 h-2 bg-volt/20" />
                  </div>
                </div>
              )}

              {/* Hover Inspector Overlay */}
              <div className="absolute inset-0 p-4 flex flex-col justify-between opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity bg-void/75 backdrop-blur-[2px]">
                <div className="flex justify-between items-start gap-2">
                  <div>
                    <div className="font-mono text-[9px] text-volt tracking-widest">{asset.label}</div>
                    <div className="font-mono text-[8px] text-mist/80 tracking-wider mt-0.5">{asset.title}</div>
                  </div>
                  <span className="p-1.5 border border-gunmetal/60 bg-lead/80 text-steel group-hover:text-volt transition-colors">
                    <Maximize2 size={11} />
                  </span>
                </div>

                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-1 font-mono text-[8px] text-steel border-t border-gunmetal/50 pt-2">
                    <span>RES: <strong className="text-mist font-normal">{asset.metadata.resolution}</strong></span>
                    <span className="text-right">FMT: <strong className="text-mist font-normal">{asset.metadata.format}</strong></span>
                    <span>TIME: <strong className="text-volt font-normal">{asset.metadata.renderTimeMs}MS</strong></span>
                    <span className="text-right">SMP: <strong className="text-mist font-normal">{asset.metadata.samples}</strong></span>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedAsset(asset);
                      }}
                      className="flex-1 py-1.5 px-2 border border-gunmetal/70 bg-lead/90 hover:border-mist/50 text-mist font-mono text-[9px] tracking-widest uppercase flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Eye size={11} />
                      INSPECT
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleExportJson(asset, e)}
                      className="flex-1 py-1.5 px-2 bg-volt text-void hover:bg-volt/90 font-mono text-[9px] font-bold tracking-widest uppercase flex items-center justify-center gap-1.5 transition-colors"
                    >
                      {isExported ? <Check size={11} /> : <Download size={11} />}
                      {isExported ? 'SAVED' : 'JSON'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Persistent Bottom Bar (visible when not hovered, accessible on touch) */}
              <div className="absolute bottom-0 inset-x-0 px-3 py-2 bg-void/85 border-t border-gunmetal/40 flex items-center justify-between group-hover:opacity-0 transition-opacity">
                <div className="font-mono text-[8px] text-steel tracking-widest">
                  IMG_{asset.id} <span className="text-mist/70">// {asset.type}</span>
                </div>
                <button
                  type="button"
                  onClick={(e) => handleExportJson(asset, e)}
                  title={`Export ${asset.label} metadata & preview as JSON`}
                  className="font-mono text-[8px] text-volt hover:text-mist tracking-widest uppercase flex items-center gap-1 px-1.5 py-0.5 border border-volt/30 bg-volt/10 transition-colors"
                >
                  {isExported ? <Check size={10} /> : <Download size={10} />}
                  {isExported ? 'DONE' : 'JSON'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Individual Render Metadata & JSON Export Modal */}
      <AnimatePresence>
        {selectedAsset && selectedPayload && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedAsset(null)}
            className="fixed inset-0 z-50 bg-void/85 backdrop-blur-sm flex items-center justify-center p-4 md:p-8"
          >
            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-4xl bg-lead border border-gunmetal/60 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-gunmetal/50 bg-void/60">
                <div className="flex items-center gap-3">
                  <span className="w-2 h-2 bg-volt" />
                  <span className="font-mono text-xs text-mist tracking-[0.2em] uppercase">
                    {selectedAsset.label} // {selectedAsset.title}
                  </span>
                  <span className="font-mono text-[9px] text-volt px-2 py-0.5 border border-volt/30 bg-volt/10">
                    {selectedAsset.type}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedAsset(null)}
                  aria-label="Close render inspector"
                  className="p-1.5 text-steel hover:text-mist border border-transparent hover:border-gunmetal/60 transition-colors"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6 overflow-y-auto">
                {/* Preview Image Column */}
                <div className="space-y-3">
                  <div className="aspect-square border border-gunmetal/50 bg-void overflow-hidden relative">
                    <img
                      src={selectedPayload.previewImage.dataUrl}
                      alt={`${selectedAsset.label} preview`}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex justify-between font-mono text-[9px] text-steel tracking-widest uppercase">
                    <span>PREVIEW: {selectedPayload.previewImage.width}x{selectedPayload.previewImage.height}px</span>
                    <span>MIME: {selectedPayload.previewImage.mimeType}</span>
                  </div>
                </div>

                {/* Metadata & JSON Preview Column */}
                <div className="flex flex-col justify-between space-y-4">
                  <div className="space-y-4">
                    <div className="font-mono text-[10px] text-volt tracking-[0.2em] uppercase">
                      RENDER_METADATA
                    </div>
                    <div className="grid grid-cols-2 gap-3 p-4 bg-void/70 border border-gunmetal/40 font-mono text-[10px]">
                      <div>
                        <div className="text-[8px] text-steel uppercase">RESOLUTION</div>
                        <div className="text-mist">{selectedAsset.metadata.resolution}</div>
                      </div>
                      <div>
                        <div className="text-[8px] text-steel uppercase">FORMAT</div>
                        <div className="text-mist">{selectedAsset.metadata.format}</div>
                      </div>
                      <div>
                        <div className="text-[8px] text-steel uppercase">COLOR_SPACE</div>
                        <div className="text-mist">{selectedAsset.metadata.colorSpace}</div>
                      </div>
                      <div>
                        <div className="text-[8px] text-steel uppercase">RENDER_TIME</div>
                        <div className="text-volt">{selectedAsset.metadata.renderTimeMs} ms</div>
                      </div>
                      <div>
                        <div className="text-[8px] text-steel uppercase">PIPELINE_STAGE</div>
                        <div className="text-mist truncate">{selectedAsset.metadata.pipelineStage}</div>
                      </div>
                      <div>
                        <div className="text-[8px] text-steel uppercase">NODE // CHECKSUM</div>
                        <div className="text-mist">{selectedAsset.metadata.node} / {selectedAsset.metadata.checksum}</div>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between font-mono text-[9px] text-steel uppercase tracking-widest">
                        <span>JSON_PAYLOAD_PREVIEW</span>
                        <span>BASE64_EMBEDDED</span>
                      </div>
                      <pre className="p-3 bg-void border border-gunmetal/40 font-mono text-[9px] text-mist/80 overflow-x-auto max-h-44 leading-relaxed">
                        {JSON.stringify(
                          {
                            ...selectedPayload,
                            previewImage: {
                              ...selectedPayload.previewImage,
                              dataUrl: `${selectedPayload.previewImage.dataUrl.slice(0, 64)}...[${selectedPayload.previewImage.dataUrl.length} chars]`,
                            },
                          },
                          null,
                          2
                        )}
                      </pre>
                    </div>
                  </div>

                  {/* Export Actions */}
                  <div className="flex flex-wrap gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => handleCopyJson(selectedAsset)}
                      className="flex-1 py-3 px-4 border border-gunmetal/60 bg-void hover:border-volt/50 text-mist font-mono text-[10px] tracking-[0.2em] uppercase flex items-center justify-center gap-2 transition-colors"
                    >
                      {copiedId === selectedAsset.id ? <Check size={13} className="text-volt" /> : <Copy size={13} />}
                      {copiedId === selectedAsset.id ? 'COPIED_JSON' : 'COPY_JSON'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportJson(selectedAsset)}
                      className="flex-1 py-3 px-4 bg-volt text-void hover:bg-volt/90 font-mono text-[10px] font-bold tracking-[0.2em] uppercase flex items-center justify-center gap-2 transition-colors"
                    >
                      {exportedId === selectedAsset.id ? <Check size={13} /> : <Download size={13} />}
                      {exportedId === selectedAsset.id ? 'EXPORTED_JSON' : 'EXPORT_JSON'}
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
