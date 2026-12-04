import type {
  AudioMasterConfig,
  StudioProject,
  SynthPresetId,
  TimelineClip,
  TimelineTrack,
} from '../../shared/types';
import { SYNTH_PAD_DEFINITIONS } from '../../shared/config';

export interface MeterReadings {
  peakDb: number;
  rmsDb: number;
  momentaryLufs: number;
  clipping: boolean;
}

export interface SynthParams {
  waveform?: OscillatorType;
  pitchOffset?: number;
  cutoffHz?: number;
  durationSec?: number;
  gainDb?: number;
  pan?: number;
}

export class WebAudioStudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private analyser: AnalyserNode | null = null;
  private streamDest: MediaStreamAudioDestinationNode | null = null;
  private activeVoices = new Set<{ stop: () => void }>();
  private triggeredClipIds = new Set<string>();
  private floatData = new Float32Array(1024);
  private lastPeakDb = -60;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.limiter = this.ctx.createDynamicsCompressor();
      this.limiter.threshold.value = -1.0;
      this.limiter.knee.value = 0;
      this.limiter.ratio.value = 20;
      this.limiter.attack.value = 0.002;
      this.limiter.release.value = 0.08;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 1024;
      this.floatData = new Float32Array(this.analyser.fftSize);

      this.masterGain.connect(this.limiter);
      this.limiter.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    return this.ctx;
  }

  applyMasterConfig(config: AudioMasterConfig): void {
    const ctx = this.ensureContext();
    if (this.masterGain) {
      const targetLinear = Math.pow(10, config.masterGainDb / 20);
      this.masterGain.gain.setTargetAtTime(targetLinear, ctx.currentTime, 0.03);
    }
    if (this.limiter) {
      this.limiter.threshold.setTargetAtTime(config.limiterCeilingDb, ctx.currentTime, 0.03);
    }
  }

  getStreamDestination(): MediaStreamAudioDestinationNode {
    const ctx = this.ensureContext();
    if (!this.streamDest && this.analyser) {
      this.streamDest = ctx.createMediaStreamDestination();
      this.analyser.connect(this.streamDest);
    }
    return this.streamDest!;
  }

  triggerSynthPad(presetId: SynthPresetId, params: SynthParams = {}): void {
    const ctx = this.ensureContext();
    if (!this.masterGain) return;

    const def = SYNTH_PAD_DEFINITIONS.find((d) => d.id === presetId) ?? SYNTH_PAD_DEFINITIONS[0];
    const now = ctx.currentTime;
    const duration = Math.max(0.15, params.durationSec ?? def.defaultDurationSec);
    const pitchMult = Math.pow(2, (params.pitchOffset ?? 0) / 12);
    const baseFreq = def.baseFreqHz * pitchMult;
    const gainLinear = Math.pow(10, (params.gainDb ?? -4) / 20);

    const osc = ctx.createOscillator();
    const subOsc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const panner = ctx.createStereoPanner();
    const envGain = ctx.createGain();

    osc.type = params.waveform ?? def.waveform;
    subOsc.type = 'sine';
    panner.pan.setValueAtTime(Math.max(-1, Math.min(1, params.pan ?? 0)), now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(params.cutoffHz ?? 2200, now);

    // Shape per preset
    if (presetId === 'sub_boom') {
      osc.frequency.setValueAtTime(baseFreq * 1.9, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(28, baseFreq * 0.68), now + duration * 0.7);
      subOsc.frequency.setValueAtTime(baseFreq * 0.5, now);
      envGain.gain.setValueAtTime(0.001, now);
      envGain.gain.linearRampToValueAtTime(gainLinear, now + 0.02);
      envGain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    } else if (presetId === 'cinema_riser') {
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 4.5, now + duration);
      subOsc.frequency.setValueAtTime(baseFreq * 0.5, now);
      subOsc.frequency.exponentialRampToValueAtTime(baseFreq * 2.25, now + duration);
      filter.frequency.setValueAtTime(250, now);
      filter.frequency.exponentialRampToValueAtTime(params.cutoffHz ?? 5200, now + duration);
      envGain.gain.setValueAtTime(0.001, now);
      envGain.gain.exponentialRampToValueAtTime(gainLinear * 0.85, now + duration * 0.92);
      envGain.gain.linearRampToValueAtTime(0.0001, now + duration);
    } else if (presetId === 'whoosh_sweep') {
      osc.frequency.setValueAtTime(baseFreq * 0.6, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 2.1, now + duration * 0.45);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.4, now + duration);
      filter.type = 'bandpass';
      filter.Q.value = 3.5;
      filter.frequency.setValueAtTime(300, now);
      filter.frequency.exponentialRampToValueAtTime(2400, now + duration * 0.5);
      filter.frequency.exponentialRampToValueAtTime(240, now + duration);
      envGain.gain.setValueAtTime(0.001, now);
      envGain.gain.linearRampToValueAtTime(gainLinear, now + duration * 0.45);
      envGain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    } else if (presetId === 'taiko_hit') {
      osc.frequency.setValueAtTime(baseFreq * 1.5, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, baseFreq * 0.8), now + 0.25);
      subOsc.frequency.setValueAtTime(baseFreq * 0.5, now);
      envGain.gain.setValueAtTime(gainLinear, now);
      envGain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    } else {
      osc.frequency.setValueAtTime(baseFreq, now);
      subOsc.frequency.setValueAtTime(baseFreq * 1.5, now);
      envGain.gain.setValueAtTime(0.001, now);
      envGain.gain.linearRampToValueAtTime(gainLinear * 0.6, now + Math.min(0.35, duration * 0.25));
      envGain.gain.setValueAtTime(gainLinear * 0.55, now + Math.max(0.25, duration - 0.35));
      envGain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    }

    osc.connect(filter);
    subOsc.connect(filter);
    filter.connect(envGain);
    envGain.connect(panner);
    panner.connect(this.masterGain);

    osc.start(now);
    subOsc.start(now);
    osc.stop(now + duration + 0.05);
    subOsc.stop(now + duration + 0.05);

    const voiceHandle = {
      stop: () => {
        try {
          envGain.gain.cancelScheduledValues(ctx.currentTime);
          envGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.02);
          osc.stop(ctx.currentTime + 0.06);
          subOsc.stop(ctx.currentTime + 0.06);
        } catch {
          // Ignore already stopped oscillators
        }
      },
    };

    this.activeVoices.add(voiceHandle);
    osc.onended = () => {
      this.activeVoices.delete(voiceHandle);
    };
  }

  syncTimelineFrame(frame: number, project: StudioProject, isPlaying: boolean): void {
    if (!isPlaying) {
      if (this.triggeredClipIds.size > 0) {
        this.stopAll();
      }
      return;
    }

    this.applyMasterConfig(project.audioMaster);

    const trackMap = new Map<string, TimelineTrack>(project.tracks.map((t) => [t.id, t]));
    const hasSolo = project.tracks.some((t) => (t.type === 'audio' || t.type === 'sfx') && t.solo);

    const activeAudioClips = project.clips.filter((clip: TimelineClip) => {
      if (clip.kind !== 'audio_bed' && clip.kind !== 'sfx_trigger') return false;
      const track = trackMap.get(clip.trackId);
      if (!track || track.muted) return false;
      if (hasSolo && !track.solo) return false;
      return frame >= clip.startFrame && frame < clip.startFrame + clip.durationFrames;
    });

    const activeIds = new Set(activeAudioClips.map((c) => c.id));
    for (const id of Array.from(this.triggeredClipIds)) {
      if (!activeIds.has(id)) {
        this.triggeredClipIds.delete(id);
      }
    }

    for (const clip of activeAudioClips) {
      if (!this.triggeredClipIds.has(clip.id)) {
        this.triggeredClipIds.add(clip.id);
        const track = trackMap.get(clip.trackId)!;
        const remainingFrames = clip.startFrame + clip.durationFrames - frame;
        const durationSec = Math.max(0.25, remainingFrames / project.fps);
        const eqOffset = (track.eqLowDb + track.eqMidDb + track.eqHighDb) * 0.2;
        this.triggerSynthPad(clip.synthTrigger?.presetId ?? 'brass_swell', {
          pitchOffset: clip.synthTrigger?.pitchOffset ?? 0,
          durationSec: Math.min(durationSec, 5),
          gainDb: clip.gainDb + track.volumeDb + eqOffset,
          pan: Math.max(-1, Math.min(1, clip.pan + track.pan)),
        });
      }
    }
  }

  stopAll(): void {
    for (const voice of this.activeVoices) {
      voice.stop();
    }
    this.activeVoices.clear();
    this.triggeredClipIds.clear();
  }

  getMeterReadings(isPlaying: boolean, targetLufs: number): MeterReadings {
    if (!this.analyser || !this.ctx) {
      return {
        peakDb: isPlaying ? -14.2 : -60,
        rmsDb: isPlaying ? -18.5 : -60,
        momentaryLufs: isPlaying ? targetLufs - 1.2 : -60,
        clipping: false,
      };
    }

    this.analyser.getFloatTimeDomainData(this.floatData);
    let peak = 0;
    let sumSq = 0;
    for (let i = 0; i < this.floatData.length; i++) {
      const abs = Math.abs(this.floatData[i]);
      if (abs > peak) peak = abs;
      sumSq += this.floatData[i] * this.floatData[i];
    }

    const rms = Math.sqrt(sumSq / this.floatData.length);
    const rawPeakDb = peak > 0.0001 ? 20 * Math.log10(peak) : -60;
    const rawRmsDb = rms > 0.0001 ? 20 * Math.log10(rms) : -60;

    // Smooth peak falloff
    this.lastPeakDb = rawPeakDb > this.lastPeakDb ? rawPeakDb : Math.max(-60, this.lastPeakDb - 1.5);

    return {
      peakDb: Number(Math.max(-60, Math.min(0, this.lastPeakDb)).toFixed(1)),
      rmsDb: Number(Math.max(-60, Math.min(0, rawRmsDb)).toFixed(1)),
      momentaryLufs: Number(Math.max(-60, Math.min(-2, rawRmsDb - 0.7)).toFixed(1)),
      clipping: rawPeakDb > -0.3,
    };
  }
}

export const sharedAudioEngine = new WebAudioStudioEngine();
