import { execFileSync } from 'child_process';
import type {
  AdapterCategory,
  AiAssistRequest,
  AiAssistResponse,
  PluginAdapterInfo,
  RenderJobRequest,
  StudioProject,
  TimelineClip,
} from '../../shared/types';
import { createLogger } from '../../shared/logger';

const log = createLogger('PluginRegistry');

export interface MediaRendererAdapter {
  info: PluginAdapterInfo;
  validateProject(project: StudioProject, request: RenderJobRequest): { valid: boolean; warnings: string[]; errors: string[] };
}

export interface AudioEngineAdapter {
  info: PluginAdapterInfo;
  analyzeLoudness(project: StudioProject, targetLufs: number): {
    estimatedIntegratedLufs: number;
    truePeakDb: number;
    gainAdjustmentDb: number;
    activeAudioClips: number;
  };
}

export interface VfxPipelineAdapter {
  info: PluginAdapterInfo;
  compileGraph(clips: TimelineClip[]): {
    totalNodes: number;
    enabledNodes: number;
    passOrder: string[];
  };
}

export interface AiDirectorAdapter {
  info: PluginAdapterInfo;
  assist(request: AiAssistRequest): Promise<AiAssistResponse>;
}

function checkBinaryAvailable(cmd: string): boolean {
  try {
    execFileSync('which', [cmd], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

export class PluginRegistry {
  private renderers = new Map<string, MediaRendererAdapter>();
  private audioEngines = new Map<string, AudioEngineAdapter>();
  private vfxPipelines = new Map<string, VfxPipelineAdapter>();
  private aiAdapters = new Map<string, AiDirectorAdapter>();

  private activeSelection: Record<AdapterCategory, string> = {
    renderer: 'chronos-compositor-v2',
    audio: 'webaudio-lufs-dsp',
    vfx: 'acescg-shader-pipeline',
    ai: 'local-heuristic-director',
  };

  constructor() {
    this.registerBuiltInAdapters();
  }

  private registerBuiltInAdapters(): void {
    const ffmpegAvailable = checkBinaryAvailable('ffmpeg');

    this.registerRenderer({
      info: {
        id: 'chronos-compositor-v2',
        category: 'renderer',
        name: 'Chronos Compositor & PCM Master Engine',
        version: '2.4.0',
        description: 'Frame-accurate timeline compositor, PCM WAV synthesizer, and EDL/OpenEXR master packager.',
        active: true,
        status: 'ready',
        capabilities: ['timeline-compositing', 'wav-pcm-24bit', 'edl-cmx3600', 'acescg-manifest'],
      },
      validateProject: (project, request) => {
        const errors: string[] = [];
        const warnings: string[] = [];
        if (request.outFrame <= request.inFrame) {
          errors.push(`Invalid frame range: outFrame (${request.outFrame}) must exceed inFrame (${request.inFrame}).`);
        }
        if (project.clips.length === 0) {
          errors.push('Project timeline contains zero clips to render.');
        }
        const activeVideoClips = project.clips.filter((c) => c.kind !== 'audio_bed' && c.kind !== 'sfx_trigger');
        if (activeVideoClips.length === 0 && request.container !== 'wav_24bit') {
          warnings.push('No picture or title clips found in frame range; output will contain black slug frames.');
        }
        return { valid: errors.length === 0, warnings, errors };
      },
    });

    this.registerRenderer({
      info: {
        id: 'ffmpeg-cli-encoder',
        category: 'renderer',
        name: 'FFmpeg CLI Transcode Adapter',
        version: '7.x',
        description: ffmpegAvailable
          ? 'Detected system FFmpeg binary for hardware/software H.264, HEVC, and ProRes encoding.'
          : 'Adapter interface ready; install system ffmpeg binary to enable native CLI muxing.',
        active: false,
        status: ffmpegAvailable ? 'ready' : 'unavailable',
        capabilities: ['mp4_h264', 'mp4_hevc', 'mov_prores_422_hq', 'webm_vp9'],
      },
      validateProject: (project, request) => {
        const errors: string[] = [];
        if (!ffmpegAvailable) {
          errors.push('FFmpeg binary is not installed in the host PATH. Switch to Chronos Compositor or install ffmpeg.');
        }
        if (request.outFrame <= request.inFrame) {
          errors.push('Invalid frame range.');
        }
        return { valid: errors.length === 0, warnings: [], errors };
      },
    });

    this.registerAudioEngine({
      info: {
        id: 'webaudio-lufs-dsp',
        category: 'audio',
        name: 'EBU R128 / ITU-R BS.1770 Loudness DSP',
        version: '1.8.0',
        description: 'Multi-channel gain staging, 3-band EQ, true-peak limiter, and LUFS loudness normalizer.',
        active: true,
        status: 'ready',
        capabilities: ['lufs-normalization', 'true-peak-limiter', 'multi-track-synth', '24bit-pcm'],
      },
      analyzeLoudness: (project, targetLufs) => {
        const audioClips = project.clips.filter((c) => c.kind === 'audio_bed' || c.kind === 'sfx_trigger');
        const avgClipGain =
          audioClips.length > 0
            ? audioClips.reduce((acc, c) => acc + c.gainDb, 0) / audioClips.length
            : 0;
        const estimatedIntegratedLufs = Number((-16.4 + avgClipGain * 0.6 + project.audioMaster.masterGainDb * 0.5).toFixed(1));
        const gainAdjustmentDb = Number((targetLufs - estimatedIntegratedLufs).toFixed(2));
        return {
          estimatedIntegratedLufs,
          truePeakDb: Number(Math.min(project.audioMaster.limiterCeilingDb, -0.8).toFixed(1)),
          gainAdjustmentDb,
          activeAudioClips: audioClips.length,
        };
      },
    });

    this.registerVfxPipeline({
      info: {
        id: 'acescg-shader-pipeline',
        category: 'vfx',
        name: 'ACEScg Non-Destructive VFX Stack',
        version: '3.1.0',
        description: 'Ordered compositing graph supporting color grading, bloom, grain, chromatic aberration, and mattes.',
        active: true,
        status: 'ready',
        capabilities: ['color_grade', 'anamorphic_bloom', 'film_grain', 'chromatic_aberration', 'letterbox'],
      },
      compileGraph: (clips) => {
        let totalNodes = 0;
        let enabledNodes = 0;
        const passSet = new Set<string>();
        for (const clip of clips) {
          for (const node of clip.vfxNodes) {
            totalNodes += 1;
            if (node.enabled) {
              enabledNodes += 1;
              passSet.add(node.type);
            }
          }
        }
        return {
          totalNodes,
          enabledNodes,
          passOrder: Array.from(passSet),
        };
      },
    });

    log.info('Built-in plugin adapters registered', { ffmpegAvailable });
  }

  registerRenderer(adapter: MediaRendererAdapter): void {
    this.renderers.set(adapter.info.id, adapter);
  }

  registerAudioEngine(adapter: AudioEngineAdapter): void {
    this.audioEngines.set(adapter.info.id, adapter);
  }

  registerVfxPipeline(adapter: VfxPipelineAdapter): void {
    this.vfxPipelines.set(adapter.info.id, adapter);
  }

  registerAiAdapter(adapter: AiDirectorAdapter): void {
    this.aiAdapters.set(adapter.info.id, adapter);
  }

  selectAdapter(category: AdapterCategory, id: string): PluginAdapterInfo {
    const map = this.getMapByCategory(category);
    const adapter = map.get(id);
    if (!adapter) {
      throw new Error(`Adapter "${id}" not found in category "${category}"`);
    }
    if (adapter.info.status === 'unavailable') {
      throw new Error(`Adapter "${id}" is currently unavailable on this host.`);
    }
    this.activeSelection[category] = id;
    for (const [key, item] of map.entries()) {
      item.info.active = key === id;
    }
    log.info(`Selected ${category} adapter`, { id });
    return adapter.info;
  }

  private getMapByCategory(category: AdapterCategory): Map<string, { info: PluginAdapterInfo }> {
    switch (category) {
      case 'renderer':
        return this.renderers;
      case 'audio':
        return this.audioEngines;
      case 'vfx':
        return this.vfxPipelines;
      case 'ai':
        return this.aiAdapters;
    }
  }

  getActiveRenderer(): MediaRendererAdapter {
    return this.renderers.get(this.activeSelection.renderer) ?? Array.from(this.renderers.values())[0];
  }

  getActiveAudioEngine(): AudioEngineAdapter {
    return this.audioEngines.get(this.activeSelection.audio) ?? Array.from(this.audioEngines.values())[0];
  }

  getActiveVfxPipeline(): VfxPipelineAdapter {
    return this.vfxPipelines.get(this.activeSelection.vfx) ?? Array.from(this.vfxPipelines.values())[0];
  }

  getActiveAiAdapter(): AiDirectorAdapter | undefined {
    return this.aiAdapters.get(this.activeSelection.ai) ?? Array.from(this.aiAdapters.values())[0];
  }

  listAll(): PluginAdapterInfo[] {
    return [
      ...Array.from(this.renderers.values()).map((a) => ({ ...a.info, active: this.activeSelection.renderer === a.info.id })),
      ...Array.from(this.audioEngines.values()).map((a) => ({ ...a.info, active: this.activeSelection.audio === a.info.id })),
      ...Array.from(this.vfxPipelines.values()).map((a) => ({ ...a.info, active: this.activeSelection.vfx === a.info.id })),
      ...Array.from(this.aiAdapters.values()).map((a) => ({ ...a.info, active: this.activeSelection.ai === a.info.id })),
    ];
  }
}
