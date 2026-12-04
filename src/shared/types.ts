export type FrameRate = 24 | 25 | 30 | 60;

export type ResolutionPresetKey = '1080p' | '4k_uhd' | '4k_dci' | '8k_master';

export type TrackType = 'video' | 'vfx' | 'title' | 'audio' | 'sfx';

export type ClipKind =
  | 'scene'
  | 'intro'
  | 'credits'
  | 'vfx_adjustment'
  | 'audio_bed'
  | 'sfx_trigger'
  | 'uploaded_media';

export type BlendMode = 'normal' | 'screen' | 'add' | 'multiply' | 'overlay';

export type VfxEffectType =
  | 'color_grade'
  | 'film_grain'
  | 'vignette'
  | 'chromatic_aberration'
  | 'anamorphic_bloom'
  | 'letterbox'
  | 'gaussian_blur';

export interface VfxNode {
  id: string;
  type: VfxEffectType;
  name: string;
  enabled: boolean;
  params: Record<string, number | string | boolean>;
}

export interface IntroCreditsSequence {
  kind: 'intro' | 'credits';
  studioName: string;
  mainTitle: string;
  subtitle: string;
  director: string;
  creditsLines: string[];
  stylePreset: 'cinema_serif' | 'modern_grotesque' | 'technical_mono';
  scrollSpeed: number;
  backgroundStyle: 'void' | 'gradient' | 'starfield';
}

export type SynthPresetId =
  | 'sub_boom'
  | 'cinema_riser'
  | 'whoosh_sweep'
  | 'taiko_hit'
  | 'brass_swell'
  | 'glass_shimmer'
  | 'pulse_bass'
  | 'tape_ambience';

export interface MediaAsset {
  id: string;
  name: string;
  category: 'video' | 'scene' | 'title' | 'audio' | 'sfx';
  durationFrames: number;
  resolution?: string;
  sampleRate?: number;
  sourceUrl?: string;
  scenePalette?: [string, string, string];
  sceneMotion?: 'orbital' | 'horizon' | 'pulse' | 'grid' | 'particles';
  synthPreset?: SynthPresetId;
  notes?: string;
  createdAt: string;
}

export interface TimelineClip {
  id: string;
  trackId: string;
  assetId: string;
  name: string;
  kind: ClipKind;
  startFrame: number;
  durationFrames: number;
  inFrame: number;
  outFrame: number;
  opacity: number;
  scale: number;
  blendMode: BlendMode;
  gainDb: number;
  pan: number;
  vfxNodes: VfxNode[];
  sequenceConfig?: IntroCreditsSequence;
  synthTrigger?: {
    presetId: SynthPresetId;
    pitchOffset: number;
  };
}

export interface TimelineTrack {
  id: string;
  name: string;
  type: TrackType;
  muted: boolean;
  solo: boolean;
  locked: boolean;
  volumeDb: number;
  pan: number;
  eqLowDb: number;
  eqMidDb: number;
  eqHighDb: number;
  color: string;
}

export interface AudioMasterConfig {
  masterGainDb: number;
  targetLufs: -14 | -23 | -24;
  limiterCeilingDb: number;
  eqEnabled: boolean;
}

export type AdapterCategory = 'renderer' | 'audio' | 'vfx' | 'ai';

export interface PluginAdapterInfo {
  id: string;
  category: AdapterCategory;
  name: string;
  version: string;
  description: string;
  active: boolean;
  status: 'ready' | 'degraded' | 'unavailable';
  capabilities: string[];
}

export interface StudioProject {
  id: string;
  name: string;
  description: string;
  fps: FrameRate;
  resolution: ResolutionPresetKey;
  durationFrames: number;
  tracks: TimelineTrack[];
  clips: TimelineClip[];
  assets: MediaAsset[];
  audioMaster: AudioMasterConfig;
  activeAdapters: Record<AdapterCategory, string>;
  updatedAt: string;
  createdAt: string;
  version: number;
}

export type ExportContainerFormat =
  | 'mp4_h264'
  | 'mp4_hevc'
  | 'mov_prores_422_hq'
  | 'webm_vp9'
  | 'wav_24bit'
  | 'exr_master_package';

export type RenderJobStatus =
  | 'queued'
  | 'preparing'
  | 'compositing'
  | 'mixing_audio'
  | 'encoding'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface RenderJobLog {
  timestamp: string;
  level: 'info' | 'warn' | 'error';
  message: string;
}

export interface RenderJobRequest {
  projectId: string;
  projectSnapshot: StudioProject;
  container: ExportContainerFormat;
  resolution: ResolutionPresetKey;
  fps: FrameRate;
  rangeMode: 'full' | 'in_out';
  inFrame: number;
  outFrame: number;
  includeIntro: boolean;
  includeCredits: boolean;
  loudnessTargetLufs: number;
  simulateErrorAtPct?: number;
}

export interface RenderJob {
  id: string;
  projectId: string;
  projectName: string;
  container: ExportContainerFormat;
  resolution: ResolutionPresetKey;
  fps: FrameRate;
  rangeMode: 'full' | 'in_out';
  inFrame: number;
  outFrame: number;
  includeIntro: boolean;
  includeCredits: boolean;
  loudnessTargetLufs: number;
  status: RenderJobStatus;
  progress: number;
  currentFrame: number;
  totalFrames: number;
  currentStage: string;
  logs: RenderJobLog[];
  errorMessage?: string;
  retryCount: number;
  simulateErrorAtPct?: number;
  artifactUrl?: string;
  artifactFileName?: string;
  artifactSizeBytes?: number;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
}

export interface AiAssistRequest {
  action: 'scene_breakdown' | 'intro_credits' | 'vfx_grade' | 'sound_cues';
  prompt: string;
  projectContext: {
    name: string;
    fps: FrameRate;
    resolution: ResolutionPresetKey;
    clipCount: number;
    durationFrames: number;
  };
}

export interface AiAssistResponse {
  action: AiAssistRequest['action'];
  summary: string;
  suggestions: Record<string, unknown>;
  model: string;
  generatedAt: string;
}
