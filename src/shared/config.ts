import type {
  ExportContainerFormat,
  FrameRate,
  ResolutionPresetKey,
  SynthPresetId,
  VfxEffectType,
  VfxNode,
} from './types';

export interface ResolutionSpec {
  key: ResolutionPresetKey;
  label: string;
  width: number;
  height: number;
  aspect: string;
  bitrateMbps: number;
}

export const RESOLUTION_PRESETS: Record<ResolutionPresetKey, ResolutionSpec> = {
  '1080p': {
    key: '1080p',
    label: '1080p Full HD',
    width: 1920,
    height: 1080,
    aspect: '16:9',
    bitrateMbps: 24,
  },
  '4k_uhd': {
    key: '4k_uhd',
    label: '4K UHD',
    width: 3840,
    height: 2160,
    aspect: '16:9',
    bitrateMbps: 68,
  },
  '4k_dci': {
    key: '4k_dci',
    label: '4K DCI Cinema',
    width: 4096,
    height: 2160,
    aspect: '1.90:1',
    bitrateMbps: 95,
  },
  '8k_master': {
    key: '8k_master',
    label: '8K Archival Master',
    width: 7680,
    height: 4320,
    aspect: '16:9',
    bitrateMbps: 220,
  },
};

export interface ContainerSpec {
  key: ExportContainerFormat;
  label: string;
  extension: string;
  codec: string;
  audioCodec: string;
  tier: 'standard' | 'master';
  description: string;
}

export const EXPORT_CONTAINERS: Record<ExportContainerFormat, ContainerSpec> = {
  mp4_h264: {
    key: 'mp4_h264',
    label: 'MP4 (H.264 High Profile)',
    extension: 'mp4',
    codec: 'H.264 / AVC',
    audioCodec: 'AAC 320kbps',
    tier: 'standard',
    description: 'Universal web, review screeners, and streaming delivery.',
  },
  mp4_hevc: {
    key: 'mp4_hevc',
    label: 'MP4 (H.265 / HEVC 10-bit)',
    extension: 'mp4',
    codec: 'H.265 / HEVC 10-bit',
    audioCodec: 'AAC 320kbps',
    tier: 'standard',
    description: 'High-efficiency 4K/8K HDR delivery with smaller file footprint.',
  },
  webm_vp9: {
    key: 'webm_vp9',
    label: 'WebM (VP9 + Opus)',
    extension: 'webm',
    codec: 'VP9',
    audioCodec: 'Opus 256kbps',
    tier: 'standard',
    description: 'Browser-native transparent/web playback container.',
  },
  mov_prores_422_hq: {
    key: 'mov_prores_422_hq',
    label: 'MOV (Apple ProRes 422 HQ)',
    extension: 'mov',
    codec: 'ProRes 422 HQ 10-bit',
    audioCodec: 'PCM 24-bit 48kHz',
    tier: 'master',
    description: 'Broadcast & theatrical intermediate mezzanine master.',
  },
  wav_24bit: {
    key: 'wav_24bit',
    label: 'WAV (24-bit / 48kHz Master Stems)',
    extension: 'wav',
    codec: 'Audio Only',
    audioCodec: 'Linear PCM 24-bit',
    tier: 'master',
    description: 'Uncompressed stereo loudness-normalized audio master.',
  },
  exr_master_package: {
    key: 'exr_master_package',
    label: 'OpenEXR + EDL Master Package',
    extension: 'json',
    codec: 'ACEScg 16-bit Half Float Manifest',
    audioCodec: 'PCM 24-bit Sidecar',
    tier: 'master',
    description: 'High-resolution archival compositing manifest, LUTs, and EDL.',
  },
};

export const FRAME_RATES: FrameRate[] = [24, 25, 30, 60];

export const VFX_NODE_TEMPLATES: Record<
  VfxEffectType,
  { name: string; params: Record<string, number | string | boolean> }
> = {
  color_grade: {
    name: 'Color Grade',
    params: {
      exposure: 0,
      contrast: 1.05,
      saturation: 1.08,
      temperature: 0,
      tint: 0,
    },
  },
  anamorphic_bloom: {
    name: 'Anamorphic Bloom',
    params: {
      intensity: 0.35,
      threshold: 0.65,
      streakWidth: 18,
    },
  },
  film_grain: {
    name: '35mm Film Grain',
    params: {
      amount: 0.14,
      size: 1.4,
    },
  },
  chromatic_aberration: {
    name: 'Chromatic Aberration',
    params: {
      shiftPx: 2.5,
    },
  },
  vignette: {
    name: 'Optical Vignette',
    params: {
      amount: 0.38,
      softness: 0.65,
    },
  },
  letterbox: {
    name: 'Anamorphic 2.39:1 Matte',
    params: {
      ratio: 2.39,
      opacity: 1,
    },
  },
  gaussian_blur: {
    name: 'Soft Diffusion Blur',
    params: {
      radiusPx: 2,
    },
  },
};

export interface SynthPadDefinition {
  id: SynthPresetId;
  label: string;
  category: 'Impact' | 'Atmosphere' | 'Transition' | 'Tonal';
  defaultDurationSec: number;
  waveform: OscillatorType;
  baseFreqHz: number;
  color: string;
}

export const SYNTH_PAD_DEFINITIONS: SynthPadDefinition[] = [
  {
    id: 'sub_boom',
    label: 'Sub Impact',
    category: 'Impact',
    defaultDurationSec: 1.8,
    waveform: 'sine',
    baseFreqHz: 55,
    color: '#F59E0B',
  },
  {
    id: 'cinema_riser',
    label: 'Tension Riser',
    category: 'Transition',
    defaultDurationSec: 3.2,
    waveform: 'sawtooth',
    baseFreqHz: 110,
    color: '#22D3EE',
  },
  {
    id: 'whoosh_sweep',
    label: 'Frame Whoosh',
    category: 'Transition',
    defaultDurationSec: 1.1,
    waveform: 'triangle',
    baseFreqHz: 240,
    color: '#10B981',
  },
  {
    id: 'taiko_hit',
    label: 'Trailer Drum',
    category: 'Impact',
    defaultDurationSec: 1.4,
    waveform: 'triangle',
    baseFreqHz: 82,
    color: '#F59E0B',
  },
  {
    id: 'brass_swell',
    label: 'Analog Brass',
    category: 'Tonal',
    defaultDurationSec: 3.0,
    waveform: 'sawtooth',
    baseFreqHz: 98,
    color: '#F59E0B',
  },
  {
    id: 'glass_shimmer',
    label: 'Glass Shimmer',
    category: 'Atmosphere',
    defaultDurationSec: 2.6,
    waveform: 'sine',
    baseFreqHz: 523.25,
    color: '#22D3EE',
  },
  {
    id: 'pulse_bass',
    label: 'Pulse Synth',
    category: 'Tonal',
    defaultDurationSec: 2.0,
    waveform: 'square',
    baseFreqHz: 73.42,
    color: '#10B981',
  },
  {
    id: 'tape_ambience',
    label: 'Room Tone',
    category: 'Atmosphere',
    defaultDurationSec: 4.0,
    waveform: 'sine',
    baseFreqHz: 146.83,
    color: '#8B9BB2',
  },
];

export function createVfxNode(type: VfxEffectType, overrides?: Record<string, number | string | boolean>): VfxNode {
  const tpl = VFX_NODE_TEMPLATES[type];
  return {
    id: `vfx_${type}_${Math.random().toString(36).slice(2, 8)}`,
    type,
    name: tpl.name,
    enabled: true,
    params: { ...tpl.params, ...(overrides ?? {}) },
  };
}

export function framesToTimecode(frame: number, fps: FrameRate): string {
  const safeFrame = Math.max(0, Math.floor(frame));
  const totalSeconds = Math.floor(safeFrame / fps);
  const f = safeFrame % fps;
  const s = totalSeconds % 60;
  const m = Math.floor(totalSeconds / 60) % 60;
  const h = Math.floor(totalSeconds / 3600);
  return [
    String(h).padStart(2, '0'),
    String(m).padStart(2, '0'),
    String(s).padStart(2, '0'),
    String(f).padStart(2, '0'),
  ].join(':');
}

export function framesToSeconds(frame: number, fps: FrameRate): number {
  return frame / fps;
}
