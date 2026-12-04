import fs from 'fs';
import path from 'path';
import type { RenderJob, StudioProject, SynthPresetId } from '../../shared/types';
import { EXPORT_CONTAINERS, framesToTimecode, RESOLUTION_PRESETS } from '../../shared/config';
import { createLogger } from '../../shared/logger';

const log = createLogger('MediaEngine');

const RENDERS_DIR = path.join(process.cwd(), '.studio-renders');

function ensureRendersDir(): void {
  if (!fs.existsSync(RENDERS_DIR)) {
    fs.mkdirSync(RENDERS_DIR, { recursive: true });
  }
}

function synthWaveSample(preset: SynthPresetId, tLocal: number, durationSec: number): number {
  const envAttack = Math.min(1, tLocal / 0.04);
  const envRelease = Math.min(1, Math.max(0, (durationSec - tLocal) / 0.18));
  const env = envAttack * envRelease;

  switch (preset) {
    case 'sub_boom': {
      const freq = 90 * Math.exp(-tLocal * 2.2) + 38;
      return Math.sin(2 * Math.PI * freq * tLocal) * Math.exp(-tLocal * 1.4) * env;
    }
    case 'cinema_riser': {
      const freq = 90 + (tLocal / Math.max(0.1, durationSec)) * 520;
      const saw = ((tLocal * freq) % 1) * 2 - 1;
      return saw * 0.45 * Math.min(1, tLocal / Math.max(0.1, durationSec * 0.85));
    }
    case 'whoosh_sweep': {
      const noise = Math.sin(tLocal * 1840) * Math.cos(tLocal * 3710);
      const tone = Math.sin(2 * Math.PI * (160 + tLocal * 260) * tLocal);
      return (noise * 0.4 + tone * 0.4) * Math.sin((Math.PI * tLocal) / Math.max(0.1, durationSec));
    }
    case 'taiko_hit': {
      const freq = 110 * Math.exp(-tLocal * 5) + 65;
      return Math.sin(2 * Math.PI * freq * tLocal) * Math.exp(-tLocal * 3.2) * 0.9;
    }
    case 'brass_swell': {
      const f1 = Math.sin(2 * Math.PI * 98 * tLocal);
      const f2 = Math.sin(2 * Math.PI * 146.83 * tLocal) * 0.6;
      const f3 = Math.sin(2 * Math.PI * 196 * tLocal) * 0.35;
      return (f1 + f2 + f3) * 0.25 * env;
    }
    case 'glass_shimmer': {
      const f1 = Math.sin(2 * Math.PI * 523.25 * tLocal);
      const f2 = Math.sin(2 * Math.PI * 783.99 * tLocal) * 0.5;
      return (f1 + f2) * 0.22 * env;
    }
    case 'pulse_bass': {
      const lfo = 0.5 + 0.5 * Math.sin(2 * Math.PI * 4 * tLocal);
      const sq = Math.sign(Math.sin(2 * Math.PI * 73.42 * tLocal));
      return sq * 0.25 * lfo * env;
    }
    case 'tape_ambience':
    default: {
      return (Math.sin(2 * Math.PI * 146.83 * tLocal) * 0.15 + Math.sin(2 * Math.PI * 220 * tLocal) * 0.08) * env;
    }
  }
}

/**
 * Renders a real, standards-compliant stereo PCM RIFF/WAVE file from timeline audio/SFX clips.
 */
export function renderProjectWavBuffer(
  project: StudioProject,
  inFrame: number,
  outFrame: number,
  loudnessTargetLufs: number
): Buffer {
  const sampleRate = 48000;
  const numChannels = 2;
  const bitsPerSample = 16;
  const durationSec = Math.max(1, (outFrame - inFrame) / project.fps);
  const totalSamples = Math.floor(durationSec * sampleRate);

  const audioTracks = new Map(
    project.tracks
      .filter((t) => t.type === 'audio' || t.type === 'sfx')
      .map((t) => [t.id, t])
  );
  const hasSolo = Array.from(audioTracks.values()).some((t) => t.solo);

  const audioClips = project.clips.filter((clip) => {
    if (clip.kind !== 'audio_bed' && clip.kind !== 'sfx_trigger') return false;
    const track = audioTracks.get(clip.trackId);
    if (!track || track.muted) return false;
    if (hasSolo && !track.solo) return false;
    return clip.startFrame + clip.durationFrames > inFrame && clip.startFrame < outFrame;
  });

  const left = new Float32Array(totalSamples);
  const right = new Float32Array(totalSamples);

  const masterGainLinear = Math.pow(10, (project.audioMaster.masterGainDb + (loudnessTargetLufs + 14) * 0.25) / 20);

  for (const clip of audioClips) {
    const track = audioTracks.get(clip.trackId)!;
    const preset: SynthPresetId = clip.synthTrigger?.presetId ?? 'brass_swell';
    const clipStartSec = Math.max(0, (clip.startFrame - inFrame) / project.fps);
    const clipEndSec = Math.min(durationSec, (clip.startFrame + clip.durationFrames - inFrame) / project.fps);
    const clipDurationSec = Math.max(0.05, clip.durationFrames / project.fps);

    const startIdx = Math.floor(clipStartSec * sampleRate);
    const endIdx = Math.min(totalSamples, Math.floor(clipEndSec * sampleRate));

    const gainLinear = Math.pow(10, (clip.gainDb + track.volumeDb) / 20);
    const pan = Math.max(-1, Math.min(1, clip.pan + track.pan));
    const leftPan = Math.cos(((pan + 1) * Math.PI) / 4);
    const rightPan = Math.sin(((pan + 1) * Math.PI) / 4);

    for (let i = startIdx; i < endIdx; i++) {
      const tGlobal = i / sampleRate;
      const tLocal = tGlobal - (clip.startFrame - inFrame) / project.fps;
      if (tLocal < 0) continue;
      const sample = synthWaveSample(preset, tLocal, clipDurationSec) * gainLinear;
      left[i] += sample * leftPan;
      right[i] += sample * rightPan;
    }
  }

  // Soft limiter and 16-bit PCM encode
  const dataSize = totalSamples * numChannels * (bitsPerSample / 8);
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // PCM chunk size
  buffer.writeUInt16LE(1, 20); // PCM format
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * numChannels * (bitsPerSample / 8), 28);
  buffer.writeUInt16LE(numChannels * (bitsPerSample / 8), 32);
  buffer.writeUInt16LE(bitsPerSample, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  let offset = 44;
  for (let i = 0; i < totalSamples; i++) {
    const l = Math.tanh(left[i] * masterGainLinear);
    const r = Math.tanh(right[i] * masterGainLinear);
    buffer.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(l * 32767))), offset);
    buffer.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(r * 32767))), offset + 2);
    offset += 4;
  }

  return buffer;
}

export function buildCmx3600Edl(project: StudioProject, inFrame: number, outFrame: number): string {
  const lines: string[] = [
    `TITLE: ${project.name.toUpperCase()}`,
    `FCM: NON-DROP FRAME`,
    '',
  ];

  const sorted = [...project.clips]
    .filter((c) => c.startFrame + c.durationFrames > inFrame && c.startFrame < outFrame)
    .sort((a, b) => a.startFrame - b.startFrame);

  sorted.forEach((clip, idx) => {
    const num = String(idx + 1).padStart(3, '0');
    const srcIn = framesToTimecode(clip.inFrame, project.fps);
    const srcOut = framesToTimecode(clip.outFrame, project.fps);
    const recIn = framesToTimecode(Math.max(inFrame, clip.startFrame) - inFrame, project.fps);
    const recOut = framesToTimecode(Math.min(outFrame, clip.startFrame + clip.durationFrames) - inFrame, project.fps);
    const trackCode = clip.kind === 'audio_bed' || clip.kind === 'sfx_trigger' ? 'A' : 'V';
    lines.push(`${num}  AX       ${trackCode}     C        ${srcIn} ${srcOut} ${recIn} ${recOut}`);
    lines.push(`* FROM CLIP NAME: ${clip.name}`);
  });

  return lines.join('\n');
}

export function writeJobDeliverable(
  job: RenderJob,
  project: StudioProject
): { filePath: string; fileName: string; sizeBytes: number } {
  ensureRendersDir();
  const containerSpec = EXPORT_CONTAINERS[job.container];
  const resSpec = RESOLUTION_PRESETS[job.resolution];
  const safeBase = project.name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

  if (job.container === 'wav_24bit') {
    const fileName = `${safeBase}_${job.id}.wav`;
    const filePath = path.join(RENDERS_DIR, fileName);
    const wavBuffer = renderProjectWavBuffer(project, job.inFrame, job.outFrame, job.loudnessTargetLufs);
    fs.writeFileSync(filePath, wavBuffer);
    log.info('Wrote WAV audio master', { fileName, sizeBytes: wavBuffer.length });
    return { filePath, fileName, sizeBytes: wavBuffer.length };
  }

  // Build master render package (manifest + EDL + VFX graph + audio mix metadata)
  const fileName = `${safeBase}_${job.id}_${job.container}.json`;
  const filePath = path.join(RENDERS_DIR, fileName);

  const packagePayload = {
    schema: 'knocks-studio-render-deliverable-v1',
    jobId: job.id,
    project: {
      id: project.id,
      name: project.name,
      fps: job.fps,
      resolution: resSpec,
      inFrame: job.inFrame,
      outFrame: job.outFrame,
      totalFrames: job.totalFrames,
    },
    container: containerSpec,
    loudnessTargetLufs: job.loudnessTargetLufs,
    includeIntro: job.includeIntro,
    includeCredits: job.includeCredits,
    edlCmx3600: buildCmx3600Edl(project, job.inFrame, job.outFrame),
    compositingTimeline: project.clips
      .filter((c) => c.startFrame + c.durationFrames > job.inFrame && c.startFrame < job.outFrame)
      .map((c) => ({
        id: c.id,
        name: c.name,
        kind: c.kind,
        trackId: c.trackId,
        startFrame: c.startFrame,
        durationFrames: c.durationFrames,
        opacity: c.opacity,
        blendMode: c.blendMode,
        vfxNodes: c.vfxNodes.filter((n) => n.enabled),
        sequenceConfig: c.sequenceConfig,
      })),
    audioMixBus: project.audioMaster,
    exportedAt: new Date().toISOString(),
  };

  const jsonBuffer = Buffer.from(JSON.stringify(packagePayload, null, 2), 'utf-8');
  fs.writeFileSync(filePath, jsonBuffer);
  log.info('Wrote master render deliverable', { fileName, sizeBytes: jsonBuffer.length });
  return { filePath, fileName, sizeBytes: jsonBuffer.length };
}

export function getRenderArtifactPath(fileName: string): string | null {
  const safeName = path.basename(fileName);
  const fullPath = path.join(RENDERS_DIR, safeName);
  return fs.existsSync(fullPath) ? fullPath : null;
}
