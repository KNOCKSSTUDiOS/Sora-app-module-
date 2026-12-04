import { useEffect, useState } from 'react';
import { Download, Plus, Sliders, Volume2, VolumeX } from 'lucide-react';
import type { AudioMasterConfig, StudioProject, SynthPresetId, TimelineTrack } from '../../shared/types';
import { SYNTH_PAD_DEFINITIONS } from '../../shared/config';
import { sharedAudioEngine, type MeterReadings } from '../audio/WebAudioStudioEngine';
import { studioApi } from '../services/studioApi';

interface AudioMixerWorkspaceProps {
  project: StudioProject;
  isPlaying: boolean;
  playheadFrame: number;
  onUpdateTrack: (trackId: string, updater: (track: TimelineTrack) => TimelineTrack) => void;
  onUpdateMaster: (updater: (master: AudioMasterConfig) => AudioMasterConfig) => void;
  onStampSynthClip: (presetId: SynthPresetId, label: string, durationSec: number, pitchOffset: number) => void;
}

export default function AudioMixerWorkspace({
  project,
  isPlaying,
  playheadFrame,
  onUpdateTrack,
  onUpdateMaster,
  onStampSynthClip,
}: AudioMixerWorkspaceProps) {
  const [meters, setMeters] = useState<MeterReadings>({
    peakDb: -60,
    rmsDb: -60,
    momentaryLufs: -60,
    clipping: false,
  });

  const [selectedPad, setSelectedPad] = useState<SynthPresetId>('sub_boom');
  const [waveform, setWaveform] = useState<OscillatorType>('sine');
  const [cutoffHz, setCutoffHz] = useState(2400);
  const [pitchOffset, setPitchOffset] = useState(0);
  const [durationSec, setDurationSec] = useState(1.8);
  const [downloadingWav, setDownloadingWav] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => {
      setMeters(sharedAudioEngine.getMeterReadings(isPlaying, project.audioMaster.targetLufs));
    }, 90);
    return () => window.clearInterval(id);
  }, [isPlaying, project.audioMaster.targetLufs]);

  const handlePadTrigger = (presetId: SynthPresetId, defaultDuration: number, defaultWave: OscillatorType) => {
    setSelectedPad(presetId);
    setDurationSec(defaultDuration);
    setWaveform(defaultWave);
    sharedAudioEngine.applyMasterConfig(project.audioMaster);
    sharedAudioEngine.triggerSynthPad(presetId, {
      waveform: defaultWave,
      cutoffHz,
      pitchOffset,
      durationSec: defaultDuration,
      gainDb: -3,
    });
  };

  const handleDownloadWav = async () => {
    setDownloadingWav(true);
    try {
      const blob = await studioApi.exportAudioWav(
        project,
        0,
        project.durationFrames,
        project.audioMaster.targetLufs
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${project.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_master.wav`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('WAV export failed:', err);
    } finally {
      setDownloadingWav(false);
    }
  };

  const meterPercent = Math.max(0, Math.min(100, ((meters.peakDb + 60) / 60) * 100));
  const audioTracks = project.tracks.filter((t) => t.type === 'audio' || t.type === 'sfx');

  return (
    <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-y-auto bg-void">
      {/* Full-Bleed Header Bar */}
      <div className="px-5 py-3 border-b border-line bg-panel flex flex-wrap items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3">
          <span className="w-1.5 h-1.5 bg-volt animate-pulse" />
          <h1 className="font-mono text-xs font-semibold tracking-[0.22em] uppercase text-ink">
            MULTI_CHANNEL_SOUND_CONSOLE
          </h1>
          <span className="hidden md:inline font-mono text-[10px] text-muted tracking-widest uppercase">
            · 48KHZ DSP · LUFS METERING · SYNTH MATRIX
          </span>
        </div>

        <button
          type="button"
          onClick={handleDownloadWav}
          disabled={downloadingWav}
          className="px-4 py-1.5 bg-volt text-void font-mono text-[10px] font-bold tracking-[0.18em] uppercase hover:bg-volt/90 transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-50"
        >
          <Download size={12} />
          {downloadingWav ? 'RENDERING_WAV...' : 'EXPORT_24BIT_WAV'}
        </button>
      </div>

      {/* Full-Tile Grid */}
      <div className="flex-1 grid grid-cols-1 xl:grid-cols-12 gap-px bg-line min-h-0">
        {/* Multi-Channel Mixer Strips Tile */}
        <section className="xl:col-span-7 bg-panel flex flex-col min-h-0">
          <div className="px-5 py-3 border-b border-line flex items-center justify-between bg-void">
            <h2 className="font-mono text-[11px] font-semibold tracking-[0.18em] uppercase text-ink">
              CHANNEL_STRIPS_MASTER_BUS
            </h2>
            <span className="font-mono text-[10px] tracking-[0.15em] uppercase text-volt tabular-nums">
              48KHZ · 24BIT FLOAT DSP
            </span>
          </div>

          <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-px bg-line">
            {audioTracks.map((track) => (
              <div key={track.id} className="p-5 bg-void flex flex-col justify-between gap-4">
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-semibold tracking-wider uppercase text-ink truncate">
                      {track.name}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onUpdateTrack(track.id, (t) => ({ ...t, muted: !t.muted }))}
                        className={`p-1 cursor-pointer ${
                          track.muted ? 'bg-crimson/20 text-crimson' : 'text-muted hover:text-ink'
                        }`}
                      >
                        {track.muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateTrack(track.id, (t) => ({ ...t, solo: !t.solo }))}
                        className={`px-1.5 py-0.5 text-[10px] font-mono font-bold cursor-pointer ${
                          track.solo ? 'bg-volt text-void' : 'text-muted hover:text-ink'
                        }`}
                      >
                        S
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between font-mono text-[10px] text-muted mb-1">
                      <span>LEVEL</span>
                      <span className="tabular-nums text-volt">{track.volumeDb.toFixed(1)} dB</span>
                    </div>
                    <input
                      type="range"
                      min={-48}
                      max={6}
                      step={0.5}
                      value={track.volumeDb}
                      onChange={(e) =>
                        onUpdateTrack(track.id, (t) => ({ ...t, volumeDb: Number(e.target.value) }))
                      }
                      className="w-full accent-volt"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between font-mono text-[10px] text-muted mb-1">
                      <span>PAN</span>
                      <span className="tabular-nums text-ink">
                        {track.pan === 0 ? 'CENTER' : track.pan < 0 ? `L${Math.round(Math.abs(track.pan) * 100)}` : `R${Math.round(track.pan * 100)}`}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-1}
                      max={1}
                      step={0.05}
                      value={track.pan}
                      onChange={(e) =>
                        onUpdateTrack(track.id, (t) => ({ ...t, pan: Number(e.target.value) }))
                      }
                      className="w-full accent-volt"
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-line space-y-2.5">
                  <div className="font-mono text-[9px] tracking-[0.16em] uppercase text-muted">
                    3_BAND_EQ
                  </div>
                  {(['eqLowDb', 'eqMidDb', 'eqHighDb'] as const).map((band) => {
                    const label = band === 'eqLowDb' ? 'LOW' : band === 'eqMidDb' ? 'MID' : 'HI';
                    return (
                      <div key={band} className="flex items-center gap-2">
                        <span className="text-[10px] font-mono text-muted w-7">{label}</span>
                        <input
                          type="range"
                          min={-12}
                          max={12}
                          step={0.5}
                          value={track[band]}
                          onChange={(e) =>
                            onUpdateTrack(track.id, (t) => ({ ...t, [band]: Number(e.target.value) }))
                          }
                          className="flex-1 accent-volt"
                        />
                        <span className="text-[10px] font-mono tabular-nums w-9 text-right text-ink">
                          {track[band] > 0 ? `+${track[band]}` : track[band]}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}

            {/* Master Bus & Loudness Tile */}
            <div className="p-5 bg-panel flex flex-col justify-between gap-4">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-semibold tracking-wider uppercase text-volt">
                    MASTER_BUS
                  </span>
                  <span className={`font-mono text-[10px] tracking-widest tabular-nums ${meters.clipping ? 'text-crimson' : 'text-volt'}`}>
                    {meters.clipping ? 'CLIP' : 'NOMINAL'}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <div className="h-2.5 w-full bg-void border border-line overflow-hidden">
                    <div
                      className={`h-full transition-all duration-75 ${
                        meters.clipping ? 'bg-crimson' : meterPercent > 82 ? 'bg-cyan' : 'bg-volt'
                      }`}
                      style={{ width: `${meterPercent}%` }}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2 font-mono text-[10px] tabular-nums">
                    <div>
                      <span className="text-muted">PK: </span>
                      <span className="text-ink">{meters.peakDb.toFixed(1)}dB</span>
                    </div>
                    <div className="text-right">
                      <span className="text-muted">LUFS: </span>
                      <span className="text-volt">{meters.momentaryLufs.toFixed(1)}</span>
                    </div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between font-mono text-[10px] text-muted mb-1">
                    <span>MASTER_GAIN</span>
                    <span className="text-volt tabular-nums">{project.audioMaster.masterGainDb.toFixed(1)} dB</span>
                  </div>
                  <input
                    type="range"
                    min={-24}
                    max={6}
                    step={0.5}
                    value={project.audioMaster.masterGainDb}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      onUpdateMaster((m) => ({ ...m, masterGainDb: val }));
                      sharedAudioEngine.applyMasterConfig({ ...project.audioMaster, masterGainDb: val });
                    }}
                    className="w-full accent-volt"
                  />
                </div>
              </div>

              <div className="space-y-4 pt-3 border-t border-line">
                <div>
                  <label className="block font-mono text-[9px] tracking-[0.16em] uppercase text-muted mb-1">
                    LOUDNESS_TARGET
                  </label>
                  <select
                    value={project.audioMaster.targetLufs}
                    onChange={(e) =>
                      onUpdateMaster((m) => ({
                        ...m,
                        targetLufs: Number(e.target.value) as AudioMasterConfig['targetLufs'],
                      }))
                    }
                    className="w-full px-2.5 py-1.5 text-[11px] bg-void border border-line text-ink font-mono"
                  >
                    <option value={-14}>-14 LUFS (Streaming / Web)</option>
                    <option value={-23}>-23 LUFS (EBU R128 Broadcast)</option>
                    <option value={-24}>-24 LKFS (ATSC A/85 Cinema)</option>
                  </select>
                </div>

                <div>
                  <div className="flex justify-between font-mono text-[10px] text-muted mb-1">
                    <span>LIMITER_CEIL</span>
                    <span className="text-volt tabular-nums">{project.audioMaster.limiterCeilingDb.toFixed(1)} dBTP</span>
                  </div>
                  <input
                    type="range"
                    min={-3}
                    max={-0.3}
                    step={0.1}
                    value={project.audioMaster.limiterCeilingDb}
                    onChange={(e) =>
                      onUpdateMaster((m) => ({ ...m, limiterCeilingDb: Number(e.target.value) }))
                    }
                    className="w-full accent-volt"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Synthesizer & Sound-Pad Triggers Tile */}
        <section className="xl:col-span-5 bg-panel flex flex-col min-h-0">
          <div className="px-5 py-3 border-b border-line flex items-center justify-between bg-void">
            <div className="flex items-center gap-2">
              <Sliders size={13} className="text-volt" />
              <h2 className="font-mono text-[11px] font-semibold tracking-[0.18em] uppercase text-ink">
                SYNTH_PAD_MATRIX
              </h2>
            </div>
            <span className="font-mono text-[10px] text-volt tracking-widest uppercase tabular-nums">
              FRM {playheadFrame}
            </span>
          </div>

          <div className="flex-1 flex flex-col divide-y divide-line">
            {/* 8 Trigger Pads in Edge-to-Edge Tile Matrix */}
            <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-2 gap-px bg-line">
              {SYNTH_PAD_DEFINITIONS.map((pad) => {
                const active = selectedPad === pad.id;
                return (
                  <div
                    key={pad.id}
                    className={`relative p-4 transition-colors ${
                      active ? 'bg-surface' : 'bg-void hover:bg-panel'
                    }`}
                  >
                    {active && <div className="absolute top-0 left-0 bottom-0 w-[2px] bg-volt" />}
                    <button
                      type="button"
                      onClick={() => handlePadTrigger(pad.id, pad.defaultDurationSec, pad.waveform)}
                      className="w-full text-left space-y-1 cursor-pointer"
                    >
                      <div className="font-mono text-[11px] font-semibold tracking-wider uppercase text-ink">
                        {pad.label}
                      </div>
                      <div className="text-[10px] text-muted font-mono uppercase">
                        {pad.category} · {pad.baseFreqHz}HZ
                      </div>
                    </button>
                    <div className="pt-2.5 mt-2.5 border-t border-line flex justify-end">
                      <button
                        type="button"
                        onClick={() =>
                          onStampSynthClip(pad.id, pad.label, pad.defaultDurationSec, pitchOffset)
                        }
                        className="font-mono text-[9px] tracking-[0.15em] uppercase text-volt hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <Plus size={10} />
                        STAMP_TIMELINE
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Synth Modulation Controls Tile */}
            <div className="p-5 bg-void space-y-4 flex-1">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-semibold tracking-[0.18em] uppercase text-ink">
                  OSCILLATOR_SHAPING
                </span>
                <button
                  type="button"
                  onClick={() =>
                    sharedAudioEngine.triggerSynthPad(selectedPad, {
                      waveform,
                      cutoffHz,
                      pitchOffset,
                      durationSec,
                      gainDb: -3,
                    })
                  }
                  className="px-3.5 py-1 font-mono text-[10px] font-bold tracking-[0.16em] uppercase bg-volt text-void cursor-pointer"
                >
                  AUDITION
                </button>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-mono text-[9px] tracking-[0.16em] uppercase text-muted mb-1">
                    WAVEFORM
                  </label>
                  <select
                    value={waveform}
                    onChange={(e) => setWaveform(e.target.value as OscillatorType)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono bg-panel border border-line text-ink uppercase"
                  >
                    <option value="sine">Sine</option>
                    <option value="triangle">Triangle</option>
                    <option value="sawtooth">Sawtooth</option>
                    <option value="square">Square</option>
                  </select>
                </div>
                <div>
                  <div className="flex justify-between font-mono text-[10px] text-muted mb-1">
                    <span>PITCH</span>
                    <span className="text-volt tabular-nums">{pitchOffset > 0 ? `+${pitchOffset}` : pitchOffset} st</span>
                  </div>
                  <input
                    type="range"
                    min={-12}
                    max={12}
                    step={1}
                    value={pitchOffset}
                    onChange={(e) => setPitchOffset(Number(e.target.value))}
                    className="w-full accent-volt"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="flex justify-between font-mono text-[10px] text-muted mb-1">
                    <span>CUTOFF</span>
                    <span className="text-volt tabular-nums">{cutoffHz} Hz</span>
                  </div>
                  <input
                    type="range"
                    min={200}
                    max={8000}
                    step={50}
                    value={cutoffHz}
                    onChange={(e) => setCutoffHz(Number(e.target.value))}
                    className="w-full accent-volt"
                  />
                </div>
                <div>
                  <div className="flex justify-between font-mono text-[10px] text-muted mb-1">
                    <span>DURATION</span>
                    <span className="text-volt tabular-nums">{durationSec.toFixed(1)}s</span>
                  </div>
                  <input
                    type="range"
                    min={0.4}
                    max={5.0}
                    step={0.1}
                    value={durationSec}
                    onChange={(e) => setDurationSec(Number(e.target.value))}
                    className="w-full accent-volt"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
