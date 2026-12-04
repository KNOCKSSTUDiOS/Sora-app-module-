import type {
  MediaAsset,
  StudioProject,
  TimelineClip,
  VfxNode,
} from '../../shared/types';
import { framesToTimecode } from '../../shared/config';
import type { WebAudioStudioEngine } from '../audio/WebAudioStudioEngine';

export interface MediaCacheEntry {
  image?: HTMLImageElement;
  video?: HTMLVideoElement;
}

export interface CompositorOptions {
  showSafeGuides: boolean;
}

function drawSceneVisual(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  asset: MediaAsset | undefined,
  clip: TimelineClip,
  localProgress: number,
  mediaCache: Map<string, MediaCacheEntry>
): void {
  const cachedImg = asset ? mediaCache.get(asset.id)?.image : undefined;
  if (cachedImg && cachedImg.complete && cachedImg.naturalWidth > 0) {
    // Cinematic Ken Burns subtle zoom & pan over real high-res plate
    const zoom = 1.0 + localProgress * 0.06;
    const drawW = w * zoom;
    const drawH = h * zoom;
    const panOffset = (localProgress - 0.5) * (drawW - w) * 0.4;
    const dx = (w - drawW) / 2 - panOffset;
    const dy = (h - drawH) / 2;
    ctx.drawImage(cachedImg, dx, dy, drawW, drawH);
    return;
  }

  const palette = asset?.scenePalette ?? ['#070D19', '#162842', '#F59E0B'];
  const motion = asset?.sceneMotion ?? 'orbital';
  const [c0, c1, c2] = palette;

  // Base atmospheric gradient
  const bg = ctx.createLinearGradient(0, 0, w * 0.3, h);
  bg.addColorStop(0, c0);
  bg.addColorStop(0.65, c1);
  bg.addColorStop(1, c0);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  const cx = w / 2;
  const cy = h / 2;

  if (motion === 'orbital') {
    // Horizon arc + planetary glow
    const sunX = cx + Math.sin(localProgress * Math.PI * 1.2) * w * 0.14;
    const sunY = cy - h * 0.06 + Math.cos(localProgress * Math.PI) * h * 0.04;
    const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, w * 0.42);
    glow.addColorStop(0, c2);
    glow.addColorStop(0.25, `${c2}55`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Planetary silhouette
    ctx.fillStyle = c0;
    ctx.beginPath();
    ctx.arc(cx, h * 1.18, w * 0.62, 0, Math.PI * 2);
    ctx.fill();

    // Rim highlight
    ctx.strokeStyle = `${c2}CC`;
    ctx.lineWidth = Math.max(2, w * 0.003);
    ctx.beginPath();
    ctx.arc(cx, h * 1.18, w * 0.62, Math.PI * 1.22, Math.PI * 1.78);
    ctx.stroke();

    // Orbit ring
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(cx, cy * 0.9, w * 0.34, h * 0.11, -0.18 + localProgress * 0.12, 0, Math.PI * 2);
    ctx.stroke();
  } else if (motion === 'horizon') {
    // Atmospheric ridge silhouettes with drifting camera pan
    const panX = (localProgress - 0.5) * w * 0.12;
    const skyGlow = ctx.createRadialGradient(cx - panX * 0.5, cy * 0.72, 10, cx, cy * 0.72, w * 0.5);
    skyGlow.addColorStop(0, `${c2}AA`);
    skyGlow.addColorStop(0.5, `${c1}88`);
    skyGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = skyGlow;
    ctx.fillRect(0, 0, w, h);

    for (let layer = 0; layer < 3; layer++) {
      const baseH = h * (0.54 + layer * 0.12);
      ctx.fillStyle = layer === 2 ? '#05070B' : layer === 1 ? c0 : `${c1}EE`;
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 24) {
        const wave =
          Math.sin((x + panX * (layer + 1) * 0.5) * 0.007 + layer * 2.1) * h * 0.07 +
          Math.cos((x - panX) * 0.017 + layer) * h * 0.03;
        ctx.lineTo(x, baseH + wave);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
    }
  } else if (motion === 'pulse') {
    // Reactor core geometric pulse
    const pulse = 0.85 + 0.15 * Math.sin(localProgress * Math.PI * 6);
    const core = ctx.createRadialGradient(cx, cy, 4, cx, cy, w * 0.36 * pulse);
    core.addColorStop(0, '#FFFFFF');
    core.addColorStop(0.18, c2);
    core.addColorStop(0.55, `${c1}AA`);
    core.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = core;
    ctx.fillRect(0, 0, w, h);

    for (let r = 1; r <= 4; r++) {
      ctx.strokeStyle = r % 2 === 0 ? `${c2}66` : 'rgba(255,255,255,0.16)';
      ctx.lineWidth = r === 1 ? 2.5 : 1;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(localProgress * Math.PI * (r % 2 === 0 ? 0.6 : -0.4));
      const size = w * 0.09 * r * (0.95 + 0.05 * pulse);
      ctx.strokeRect(-size / 2, -size / 2, size, size);
      ctx.restore();
    }
  } else {
    // Grid / particles
    ctx.strokeStyle = `${c2}33`;
    ctx.lineWidth = 1;
    const step = Math.max(24, Math.round(w / 24));
    const offset = (localProgress * step * 4) % step;
    for (let x = -step; x < w + step; x += step) {
      ctx.beginPath();
      ctx.moveTo(x + offset, 0);
      ctx.lineTo(x + offset, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  }

  // Subtle scene slate tag at bottom-left
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.font = `${Math.max(10, Math.round(h * 0.022))}px "JetBrains Mono", monospace`;
  ctx.fillText(clip.name.toUpperCase(), w * 0.04, h * 0.92);
  ctx.restore();
}

function drawIntroOrCredits(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  clip: TimelineClip,
  localProgress: number,
  mediaCache: Map<string, MediaCacheEntry>
): void {
  const cfg = clip.sequenceConfig;
  if (!cfg) return;

  ctx.save();
  // Background
  const backdropImg = mediaCache.get('__studio_backdrop__')?.image;
  if (cfg.backgroundStyle === 'gradient' && backdropImg && backdropImg.complete && backdropImg.naturalWidth > 0) {
    ctx.drawImage(backdropImg, 0, 0, w, h);
    ctx.fillStyle = 'rgba(6, 8, 13, 0.58)';
    ctx.fillRect(0, 0, w, h);
  } else if (cfg.backgroundStyle === 'gradient') {
    const g = ctx.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, w * 0.65);
    g.addColorStop(0, '#182032');
    g.addColorStop(1, '#07090E');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  } else {
    ctx.fillStyle = '#06080D';
    ctx.fillRect(0, 0, w, h);
  }

  if (cfg.backgroundStyle === 'starfield') {
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    for (let i = 0; i < 70; i++) {
      const sx = ((i * 197 + 31) % 1000) / 1000 * w;
      const sy = (((i * 353 + 17) % 1000) / 1000 * h - localProgress * h * 0.2 + h) % h;
      const sr = (i % 3) * 0.6 + 0.6;
      ctx.fillRect(sx, sy, sr, sr);
    }
  }

  const fontFamily =
    cfg.stylePreset === 'cinema_serif'
      ? 'Georgia, serif'
      : cfg.stylePreset === 'technical_mono'
      ? '"JetBrains Mono", monospace'
      : '"Plus Jakarta Sans", sans-serif';

  if (cfg.kind === 'intro') {
    const fadeIn = Math.min(1, localProgress / 0.22);
    const fadeOut = Math.min(1, (1 - localProgress) / 0.18);
    ctx.globalAlpha = Math.max(0, Math.min(1, fadeIn * fadeOut));

    ctx.textAlign = 'center';
    ctx.fillStyle = '#F59E0B';
    ctx.font = `600 ${Math.max(10, Math.round(h * 0.026))}px "JetBrains Mono", monospace`;
    ctx.fillText(cfg.studioName.toUpperCase(), w / 2, h * 0.36);

    // Hairline rule expanding
    const ruleW = w * 0.24 * Math.min(1, localProgress * 2.5);
    ctx.fillStyle = 'rgba(245, 158, 11, 0.55)';
    ctx.fillRect(w / 2 - ruleW / 2, h * 0.40, ruleW, 1.5);

    ctx.fillStyle = '#EEF2F7';
    ctx.font = `700 ${Math.max(22, Math.round(h * 0.092))}px ${fontFamily}`;
    ctx.fillText(cfg.mainTitle, w / 2, h * 0.53);

    ctx.fillStyle = '#8B9BB2';
    ctx.font = `400 ${Math.max(12, Math.round(h * 0.032))}px "DM Sans", sans-serif`;
    ctx.fillText(cfg.subtitle, w / 2, h * 0.61);

    if (cfg.director) {
      ctx.fillStyle = '#CBD5E1';
      ctx.font = `500 ${Math.max(11, Math.round(h * 0.025))}px "JetBrains Mono", monospace`;
      ctx.fillText(cfg.director.toUpperCase(), w / 2, h * 0.72);
    }
  } else {
    // End-credits vertical scroll crawl
    const lines = cfg.creditsLines.length > 0 ? cfg.creditsLines : ['END OF PICTURE'];
    const lineHeight = h * 0.095;
    const totalScrollDist = h * 0.8 + lines.length * lineHeight;
    const startY = h * 0.92 - localProgress * totalScrollDist * (cfg.scrollSpeed || 1);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#F59E0B';
    ctx.font = `700 ${Math.max(16, Math.round(h * 0.055))}px ${fontFamily}`;
    ctx.fillText(cfg.mainTitle, w / 2, startY - lineHeight * 1.1);

    lines.forEach((line, i) => {
      const y = startY + i * lineHeight;
      if (y < -40 || y > h + 40) return;
      const edgeFade = Math.min(1, Math.min(y / (h * 0.14), (h - y) / (h * 0.14)));
      ctx.globalAlpha = Math.max(0, Math.min(1, edgeFade));
      ctx.fillStyle = i % 2 === 0 ? '#EEF2F7' : '#94A3B8';
      ctx.font = `500 ${Math.max(11, Math.round(h * 0.032))}px "JetBrains Mono", monospace`;
      ctx.fillText(line, w / 2, y);
    });
  }
  ctx.restore();
}

function applyVfxNode(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  node: VfxNode,
  frame: number
): void {
  if (!node.enabled) return;

  if (node.type === 'color_grade') {
    const temp = Number(node.params.temperature ?? 0);
    const exposure = Number(node.params.exposure ?? 0);
    if (temp !== 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'soft-light';
      ctx.fillStyle = temp > 0 ? `rgba(255, 168, 64, ${Math.min(0.45, Math.abs(temp) / 60)})` : `rgba(56, 189, 248, ${Math.min(0.45, Math.abs(temp) / 60)})`;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
    if (exposure !== 0) {
      ctx.save();
      ctx.globalCompositeOperation = exposure > 0 ? 'screen' : 'multiply';
      ctx.fillStyle = exposure > 0 ? `rgba(255,255,255,${Math.min(0.5, exposure)})` : `rgba(0,0,0,${Math.min(0.6, Math.abs(exposure))})`;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  } else if (node.type === 'anamorphic_bloom') {
    const intensity = Number(node.params.intensity ?? 0.35);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const streak = ctx.createLinearGradient(0, h * 0.45, w, h * 0.55);
    streak.addColorStop(0, 'rgba(34, 211, 238, 0)');
    streak.addColorStop(0.5, `rgba(245, 158, 11, ${Math.min(0.55, intensity * 0.55)})`);
    streak.addColorStop(1, 'rgba(34, 211, 238, 0)');
    ctx.fillStyle = streak;
    ctx.fillRect(0, h * 0.46, w, h * 0.08);
    ctx.restore();
  } else if (node.type === 'chromatic_aberration') {
    const shift = Number(node.params.shiftPx ?? 2);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.22)';
    ctx.lineWidth = Math.max(1, shift);
    ctx.strokeRect(shift, 0, w - shift * 2, h);
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.22)';
    ctx.strokeRect(-shift, 0, w, h);
    ctx.restore();
  } else if (node.type === 'film_grain') {
    const amount = Number(node.params.amount ?? 0.14);
    ctx.save();
    ctx.fillStyle = `rgba(255,255,255,${Math.min(0.18, amount * 0.45)})`;
    // Deterministic lightweight grain dots per frame
    const count = 90;
    for (let i = 0; i < count; i++) {
      const gx = ((frame * 73 + i * 211) % 997) / 997 * w;
      const gy = ((frame * 137 + i * 389) % 991) / 991 * h;
      ctx.fillRect(gx, gy, 1.5, 1.5);
    }
    ctx.restore();
  } else if (node.type === 'vignette') {
    const amount = Number(node.params.amount ?? 0.38);
    ctx.save();
    const vig = ctx.createRadialGradient(w / 2, h / 2, w * 0.22, w / 2, h / 2, w * 0.68);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, `rgba(0,0,0,${Math.min(0.92, amount * 1.4)})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  } else if (node.type === 'letterbox') {
    const ratio = Number(node.params.ratio ?? 2.39);
    const opacity = Number(node.params.opacity ?? 1);
    const targetH = w / Math.max(1.33, ratio);
    if (targetH < h) {
      const barH = (h - targetH) / 2;
      ctx.save();
      ctx.fillStyle = `rgba(0, 0, 0, ${opacity})`;
      ctx.fillRect(0, 0, w, barH);
      ctx.fillRect(0, h - barH, w, barH);
      ctx.restore();
    }
  }
}

export function renderCompositeFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  frame: number,
  project: StudioProject,
  mediaCache: Map<string, MediaCacheEntry>,
  options: CompositorOptions = { showSafeGuides: false }
): void {
  ctx.fillStyle = '#05070B';
  ctx.fillRect(0, 0, w, h);

  const assetMap = new Map(project.assets.map((a) => [a.id, a]));
  const trackMap = new Map(project.tracks.map((t) => [t.id, t]));
  const hasSoloVideo = project.tracks.some((t) => (t.type === 'video' || t.type === 'title' || t.type === 'vfx') && t.solo);

  // Order bottom-to-top: video -> title -> vfx
  const orderWeight: Record<string, number> = { video: 1, title: 2, vfx: 3 };
  const activeVisualClips = project.clips
    .filter((clip) => {
      if (clip.kind === 'audio_bed' || clip.kind === 'sfx_trigger') return false;
      const track = trackMap.get(clip.trackId);
      if (!track || track.muted) return false;
      if (hasSoloVideo && !track.solo) return false;
      return frame >= clip.startFrame && frame < clip.startFrame + clip.durationFrames;
    })
    .sort((a, b) => {
      const ta = trackMap.get(a.trackId);
      const tb = trackMap.get(b.trackId);
      return (orderWeight[ta?.type ?? 'video'] ?? 1) - (orderWeight[tb?.type ?? 'video'] ?? 1);
    });

  if (activeVisualClips.length === 0) {
    ctx.fillStyle = '#1E293B';
    ctx.font = `500 ${Math.max(12, Math.round(h * 0.032))}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.fillText('NO ACTIVE PICTURE AT PLAYHEAD', w / 2, h / 2);
  }

  for (const clip of activeVisualClips) {
    const localFrame = frame - clip.startFrame;
    const localProgress = Math.max(0, Math.min(1, localFrame / Math.max(1, clip.durationFrames)));
    const asset = assetMap.get(clip.assetId);

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, clip.opacity));
    if (clip.blendMode !== 'normal') {
      ctx.globalCompositeOperation = clip.blendMode === 'add' ? 'lighter' : clip.blendMode;
    }

    // Apply clip CSS filter from color_grade / blur nodes
    const filterParts: string[] = [];
    for (const node of clip.vfxNodes) {
      if (!node.enabled) continue;
      if (node.type === 'color_grade') {
        const contrast = Number(node.params.contrast ?? 1);
        const sat = Number(node.params.saturation ?? 1);
        filterParts.push(`contrast(${contrast}) saturate(${sat})`);
      } else if (node.type === 'gaussian_blur') {
        const radius = Number(node.params.radiusPx ?? 0);
        if (radius > 0) filterParts.push(`blur(${radius}px)`);
      }
    }
    if (filterParts.length > 0) {
      ctx.filter = filterParts.join(' ');
    }

    if (clip.scale !== 1) {
      ctx.translate(w / 2, h / 2);
      ctx.scale(clip.scale, clip.scale);
      ctx.translate(-w / 2, -h / 2);
    }

    if (clip.kind === 'intro' || clip.kind === 'credits') {
      drawIntroOrCredits(ctx, w, h, clip, localProgress, mediaCache);
    } else if (clip.kind === 'uploaded_media' && asset?.sourceUrl) {
      const cached = mediaCache.get(asset.id);
      if (cached?.video && cached.video.readyState >= 2) {
        const targetTime = (clip.inFrame + localFrame) / project.fps;
        if (Math.abs(cached.video.currentTime - targetTime) > 0.12) {
          cached.video.currentTime = targetTime;
        }
        ctx.drawImage(cached.video, 0, 0, w, h);
      } else if (cached?.image && cached.image.complete) {
        ctx.drawImage(cached.image, 0, 0, w, h);
      } else {
        drawSceneVisual(ctx, w, h, asset, clip, localProgress, mediaCache);
      }
    } else if (clip.kind === 'scene') {
      drawSceneVisual(ctx, w, h, asset, clip, localProgress, mediaCache);
    }

    ctx.filter = 'none';
    // Apply post VFX nodes (bloom, grain, vignette, aberration, letterbox)
    for (const node of clip.vfxNodes) {
      applyVfxNode(ctx, w, h, node, frame);
    }

    ctx.restore();
  }

  if (options.showSafeGuides) {
    ctx.save();
    ctx.strokeStyle = 'rgba(0, 255, 213, 0.35)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    // Action safe 93%
    ctx.strokeRect(w * 0.035, h * 0.035, w * 0.93, h * 0.93);
    // Title safe 86%
    ctx.strokeStyle = 'rgba(230, 236, 242, 0.3)';
    ctx.strokeRect(w * 0.07, h * 0.07, w * 0.86, h * 0.86);
    ctx.setLineDash([]);
    // Center reticle
    ctx.strokeStyle = 'rgba(0, 255, 213, 0.6)';
    ctx.beginPath();
    ctx.moveTo(w / 2 - 12, h / 2);
    ctx.lineTo(w / 2 + 12, h / 2);
    ctx.moveTo(w / 2, h / 2 - 12);
    ctx.lineTo(w / 2, h / 2 + 12);
    ctx.stroke();

    // Timecode burn-in preview
    ctx.fillStyle = 'rgba(4, 6, 10, 0.85)';
    ctx.fillRect(w * 0.04, h * 0.05, 148, 24);
    ctx.strokeStyle = 'rgba(0, 255, 213, 0.35)';
    ctx.strokeRect(w * 0.04, h * 0.05, 148, 24);
    ctx.fillStyle = '#00FFD5';
    ctx.font = '600 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(framesToTimecode(frame, project.fps), w * 0.04 + 10, h * 0.05 + 16);
    ctx.restore();
  }
}

export async function recordTimelineWebmInBrowser(
  project: StudioProject,
  inFrame: number,
  outFrame: number,
  mediaCache: Map<string, MediaCacheEntry>,
  audioEngine: WebAudioStudioEngine,
  onProgress: (pct: number, frame: number) => void
): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 720;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to initialize 2D compositor canvas');

  const videoStream = canvas.captureStream(project.fps);
  const audioDest = audioEngine.getStreamDestination();
  const combinedStream = new MediaStream([
    ...videoStream.getVideoTracks(),
    ...audioDest.stream.getAudioTracks(),
  ]);

  const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
    ? 'video/webm;codecs=vp9,opus'
    : 'video/webm';

  const recorder = new MediaRecorder(combinedStream, {
    mimeType,
    videoBitsPerSecond: 5_000_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  const totalFrames = Math.max(1, outFrame - inFrame);
  const frameIntervalMs = 1000 / project.fps;

  return new Promise<Blob>((resolve, reject) => {
    recorder.onerror = () => reject(new Error('Browser MediaRecorder failed during master capture'));
    recorder.onstop = () => {
      audioEngine.stopAll();
      resolve(new Blob(chunks, { type: mimeType }));
    };

    recorder.start(250);
    let current = inFrame;

    const timer = window.setInterval(() => {
      if (current >= outFrame) {
        window.clearInterval(timer);
        recorder.stop();
        onProgress(100, outFrame);
        return;
      }

      renderCompositeFrame(ctx, canvas.width, canvas.height, current, project, mediaCache, { showSafeGuides: false });
      audioEngine.syncTimelineFrame(current, project, true);

      const pct = Math.round(((current - inFrame + 1) / totalFrames) * 100);
      onProgress(pct, current);
      current += 1;
    }, frameIntervalMs);
  });
}
