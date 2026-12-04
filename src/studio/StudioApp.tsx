import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type {
  AdapterCategory,
  AiAssistResponse,
  AudioMasterConfig,
  ExportContainerFormat,
  FrameRate,
  MediaAsset,
  PluginAdapterInfo,
  RenderJob,
  ResolutionPresetKey,
  StudioProject,
  SynthPresetId,
  TimelineClip,
  TimelineTrack,
} from '../shared/types';
import { createVfxNode } from '../shared/config';
import { createDefaultStudioProject } from '../shared/defaultProject';
import { createLogger } from '../shared/logger';
import { sharedAudioEngine } from './audio/WebAudioStudioEngine';
import type { MediaCacheEntry } from './render/CompositorPreview';
import { preloadScenePhotos } from './render/scenePhotos';
import { studioApi, type ProjectSummary } from './services/studioApi';
import StudioTopBar, { type GlobalSearchResult, type StudioWorkspaceTab } from './components/StudioTopBar';
import ChronosNavRail from './components/ChronosNavRail';
import AssetBinPanel from './components/AssetBinPanel';
import MonitorViewport from './components/MonitorViewport';
import TimelineEditor from './components/TimelineEditor';
import InspectorPanel from './components/InspectorPanel';
import VfxCompositorWorkspace from './components/VfxCompositorWorkspace';
import AudioMixerWorkspace from './components/AudioMixerWorkspace';
import RenderQueueWorkspace from './components/RenderQueueWorkspace';
import ProjectManagerModal from './components/ProjectManagerModal';

const log = createLogger('StudioApp');

export default function StudioApp() {
  const [project, setProject] = useState<StudioProject>(() => createDefaultStudioProject());
  const [projectsList, setProjectsList] = useState<ProjectSummary[]>([]);
  const [activeTab, setActiveTab] = useState<StudioWorkspaceTab>('edit');
  const [inspectorTab, setInspectorTab] = useState<'clip' | 'vfx' | 'ai'>('clip');
  const [selectedClipId, setSelectedClipId] = useState<string | null>('clip_scene_1');

  const [playheadFrame, setPlayheadFrame] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [loopPlayback, setLoopPlayback] = useState(true);
  const [inFrame, setInFrame] = useState(0);
  const [outFrame, setOutFrame] = useState(720);

  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [jobs, setJobs] = useState<RenderJob[]>([]);
  const [adapters, setAdapters] = useState<PluginAdapterInfo[]>([]);
  const [mediaVersion, setMediaVersion] = useState(0);
  const [focusedAssetRequest, setFocusedAssetRequest] = useState<{ assetId: string; nonce: number } | null>(null);
  const [focusedTimelineRequest, setFocusedTimelineRequest] = useState<{ frame: number; trackId?: string; nonce: number } | null>(null);

  const mediaCacheRef = useRef<Map<string, MediaCacheEntry>>(new Map());
  const socketRef = useRef<Socket | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  // Load initial project, render queue, plugins, and attach Socket.IO
  useEffect(() => {
    let mounted = true;

    async function bootstrap() {
      try {
        const [summaries, renderJobs, pluginList] = await Promise.all([
          studioApi.listProjects(),
          studioApi.listRenders(),
          studioApi.listPlugins(),
        ]);
        if (!mounted) return;
        setProjectsList(summaries);
        setJobs(renderJobs);
        setAdapters(pluginList);

        if (summaries.length > 0) {
          const loaded = await studioApi.loadProject(summaries[0].id);
          if (!mounted) return;
          setProject(loaded);
          setOutFrame(loaded.durationFrames);
          setSelectedClipId(loaded.clips[1]?.id ?? loaded.clips[0]?.id ?? null);
          setIsDirty(false);
        }
      } catch (err) {
        log.warn('Bootstrap fallback to default local project', { error: String(err) });
      }
    }

    void bootstrap();

    const socket = io();
    socketRef.current = socket;

    const upsertJob = (incoming: RenderJob) => {
      setJobs((prev) => {
        const exists = prev.some((j) => j.id === incoming.id);
        if (exists) {
          return prev.map((j) => (j.id === incoming.id ? incoming : j));
        }
        return [incoming, ...prev];
      });
    };

    socket.on('queue:snapshot', (snapshot: RenderJob[]) => setJobs(snapshot));
    socket.on('job:created', upsertJob);
    socket.on('job:progress', upsertJob);
    socket.on('job:completed', upsertJob);
    socket.on('job:failed', upsertJob);
    socket.on('job:cancelled', upsertJob);

    return () => {
      mounted = false;
      socket.disconnect();
      sharedAudioEngine.stopAll();
    };
  }, []);

  // Preload photographic scene plates into cache whenever project assets change
  useEffect(() => {
    preloadScenePhotos(project.assets, mediaCacheRef.current, () => {
      setMediaVersion((v) => v + 1);
    });
  }, [project.assets]);

  // Playback loop locked to project FPS
  useEffect(() => {
    if (!isPlaying) {
      sharedAudioEngine.syncTimelineFrame(playheadFrame, project, false);
      return;
    }

    let rafId = 0;
    let lastTime = performance.now();
    let accumulator = 0;
    const frameDurationMs = 1000 / project.fps;

    const tick = (now: number) => {
      const dt = Math.min(100, now - lastTime);
      lastTime = now;
      accumulator += dt;

      if (accumulator >= frameDurationMs) {
        const step = Math.floor(accumulator / frameDurationMs);
        accumulator -= step * frameDurationMs;

        setPlayheadFrame((prev) => {
          let next = prev + step;
          const endBound = outFrame > inFrame ? outFrame : project.durationFrames;
          if (next >= endBound) {
            if (loopPlayback) {
              next = inFrame;
              sharedAudioEngine.stopAll();
            } else {
              setIsPlaying(false);
              return endBound - 1;
            }
          }
          sharedAudioEngine.syncTimelineFrame(next, project, true);
          return next;
        });
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, project, loopPlayback, inFrame, outFrame]);

  // Switch inspector tab automatically when jumping to VFX workspace
  const handleSelectWorkspaceTab = (tab: StudioWorkspaceTab) => {
    setActiveTab(tab);
    if (tab === 'vfx') {
      setInspectorTab('vfx');
      if (!selectedClipId) {
        const fxClip = project.clips.find((c) => c.kind === 'vfx_adjustment') ?? project.clips[0];
        if (fxClip) setSelectedClipId(fxClip.id);
      }
    }
  };

  const mutateProject = useCallback((updater: (prev: StudioProject) => StudioProject) => {
    setProject((prev) => updater(prev));
    setIsDirty(true);
  }, []);

  const handleSaveProject = useCallback(async () => {
    setIsSaving(true);
    try {
      const saved = await studioApi.saveProject(project);
      setProject(saved);
      setIsDirty(false);
      const summaries = await studioApi.listProjects();
      setProjectsList(summaries);
      showToast(`Saved "${saved.name}" (v${saved.version})`);
    } catch (err: any) {
      showToast(err?.message || 'Failed to save project');
    } finally {
      setIsSaving(false);
    }
  }, [project, showToast]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void handleSaveProject();
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setIsPlaying(false);
        setPlayheadFrame((f) => Math.max(0, f - 1));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setIsPlaying(false);
        setPlayheadFrame((f) => Math.min(project.durationFrames - 1, f + 1));
      } else if (e.key === 'Home') {
        setIsPlaying(false);
        setPlayheadFrame(0);
      } else if (e.key === 'End') {
        setIsPlaying(false);
        setPlayheadFrame(project.durationFrames - 1);
      } else if (e.key.toLowerCase() === 'i') {
        setInFrame(playheadFrame);
      } else if (e.key.toLowerCase() === 'o') {
        setOutFrame(Math.max(playheadFrame + 1, inFrame + 1));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSaveProject, project.durationFrames, playheadFrame, inFrame]);

  const handleUpdateClip = useCallback(
    (clipId: string, updater: (clip: TimelineClip) => TimelineClip) => {
      mutateProject((prev) => ({
        ...prev,
        clips: prev.clips.map((c) => (c.id === clipId ? updater(c) : c)),
      }));
    },
    [mutateProject]
  );

  const handleUpdateTrack = useCallback(
    (trackId: string, updater: (track: TimelineTrack) => TimelineTrack) => {
      mutateProject((prev) => ({
        ...prev,
        tracks: prev.tracks.map((t) => (t.id === trackId ? updater(t) : t)),
      }));
    },
    [mutateProject]
  );

  const handleToggleTrackFlag = useCallback(
    (trackId: string, flag: 'muted' | 'solo' | 'locked') => {
      handleUpdateTrack(trackId, (t) => ({ ...t, [flag]: !t[flag] }));
    },
    [handleUpdateTrack]
  );

  const handleInsertAsset = useCallback(
    (asset: MediaAsset) => {
      const targetTrack =
        asset.category === 'title'
          ? project.tracks.find((t) => t.type === 'title')
          : asset.category === 'audio'
          ? project.tracks.find((t) => t.type === 'audio')
          : asset.category === 'sfx'
          ? project.tracks.find((t) => t.type === 'sfx')
          : project.tracks.find((t) => t.type === 'video');

      if (!targetTrack) return;

      const kind: TimelineClip['kind'] =
        asset.category === 'title'
          ? asset.name.toLowerCase().includes('credit')
            ? 'credits'
            : 'intro'
          : asset.category === 'audio'
          ? 'audio_bed'
          : asset.category === 'sfx'
          ? 'sfx_trigger'
          : asset.sourceUrl
          ? 'uploaded_media'
          : 'scene';

      const newClip: TimelineClip = {
        id: `clip_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        trackId: targetTrack.id,
        assetId: asset.id,
        name: asset.name,
        kind,
        startFrame: Math.min(playheadFrame, Math.max(0, project.durationFrames - asset.durationFrames)),
        durationFrames: Math.min(asset.durationFrames, project.durationFrames),
        inFrame: 0,
        outFrame: Math.min(asset.durationFrames, project.durationFrames),
        opacity: 1,
        scale: 1,
        blendMode: 'normal',
        gainDb: 0,
        pan: 0,
        vfxNodes: [],
        synthTrigger: asset.synthPreset ? { presetId: asset.synthPreset, pitchOffset: 0 } : undefined,
        sequenceConfig:
          kind === 'intro' || kind === 'credits'
            ? {
                kind,
                studioName: 'KNOCKSSTUDiOS PICTURES',
                mainTitle: project.name.toUpperCase(),
                subtitle: 'Production Cut',
                director: 'Directed by Studio Operator',
                creditsLines: [
                  'DIRECTED BY — STUDIO OPERATOR',
                  'VFX & COMPOSITING — KNOCKS LAB',
                  'SOUND DESIGN — KNOCKS SYNTH',
                ],
                stylePreset: 'modern_grotesque',
                scrollSpeed: 1,
                backgroundStyle: 'gradient',
              }
            : undefined,
      };

      mutateProject((prev) => ({
        ...prev,
        clips: [...prev.clips, newClip],
      }));
      setSelectedClipId(newClip.id);
      showToast(`Inserted "${asset.name}" on ${targetTrack.name}`);
    },
    [project.tracks, project.durationFrames, project.name, playheadFrame, mutateProject, showToast]
  );

  const handleCreateSceneAsset = useCallback(
    (input: {
      name: string;
      durationSeconds: number;
      motion: NonNullable<MediaAsset['sceneMotion']>;
      palette: [string, string, string];
      notes: string;
    }) => {
      const asset: MediaAsset = {
        id: `asset_scene_${Date.now().toString(36)}`,
        name: input.name,
        category: 'scene',
        durationFrames: input.durationSeconds * project.fps,
        resolution: '3840x2160',
        scenePalette: input.palette,
        sceneMotion: input.motion,
        notes: input.notes,
        createdAt: new Date().toISOString(),
      };
      mutateProject((prev) => ({
        ...prev,
        assets: [asset, ...prev.assets],
      }));
      showToast(`Created scene "${asset.name}"`);
    },
    [project.fps, mutateProject, showToast]
  );

  const handleImportLocalMedia = useCallback(
    (files: FileList) => {
      Array.from(files).forEach((file) => {
        const objectUrl = URL.createObjectURL(file);
        const isImage = file.type.startsWith('image/');
        const isAudio = file.type.startsWith('audio/');
        const assetId = `asset_upload_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;

        if (isImage) {
          const img = new Image();
          img.src = objectUrl;
          mediaCacheRef.current.set(assetId, { image: img });
        } else if (!isAudio) {
          const vid = document.createElement('video');
          vid.src = objectUrl;
          vid.muted = true;
          vid.preload = 'auto';
          mediaCacheRef.current.set(assetId, { video: vid });
        }

        const newAsset: MediaAsset = {
          id: assetId,
          name: file.name,
          category: isAudio ? 'audio' : 'video',
          durationFrames: project.fps * 5,
          sourceUrl: objectUrl,
          synthPreset: isAudio ? 'tape_ambience' : undefined,
          notes: `Imported local ${file.type || 'media'} (${(file.size / 1024).toFixed(0)} KB)`,
          createdAt: new Date().toISOString(),
        };

        mutateProject((prev) => ({
          ...prev,
          assets: [newAsset, ...prev.assets],
        }));
        showToast(`Imported "${file.name}"`);
      });
    },
    [project.fps, mutateProject, showToast]
  );

  const handleQuickAddSequence = useCallback(
    (kind: 'intro' | 'credits') => {
      const titleTrack = project.tracks.find((t) => t.type === 'title') ?? project.tracks[0];
      const durationFrames = project.fps * 4;
      const startFrame = kind === 'intro' ? 0 : Math.max(0, project.durationFrames - durationFrames);
      const newClip: TimelineClip = {
        id: `clip_${kind}_${Date.now().toString(36)}`,
        trackId: titleTrack.id,
        assetId: kind === 'intro' ? 'asset_intro_slate' : 'asset_credits_roll',
        name: kind === 'intro' ? 'Opening Title Card' : 'End Credits Crawl',
        kind,
        startFrame,
        durationFrames,
        inFrame: 0,
        outFrame: durationFrames,
        opacity: 1,
        scale: 1,
        blendMode: 'normal',
        gainDb: 0,
        pan: 0,
        vfxNodes: [createVfxNode('vignette', { amount: 0.45 })],
        sequenceConfig: {
          kind,
          studioName: 'KNOCKSSTUDiOS PICTURES',
          mainTitle: project.name.toUpperCase(),
          subtitle: 'Original Production Cut',
          director: 'Directed by Studio Operator',
          creditsLines: [
            'DIRECTED BY — STUDIO OPERATOR',
            'VFX & COMPOSITING — KNOCKS LAB',
            'SOUND DESIGN — KNOCKS AUDIO',
            '© 2026 KNOCKSSTUDiOS',
          ],
          stylePreset: kind === 'intro' ? 'cinema_serif' : 'modern_grotesque',
          scrollSpeed: 1.1,
          backgroundStyle: kind === 'intro' ? 'gradient' : 'starfield',
        },
      };
      mutateProject((prev) => ({
        ...prev,
        clips: [...prev.clips, newClip],
      }));
      setSelectedClipId(newClip.id);
      setPlayheadFrame(startFrame + Math.round(durationFrames / 2));
      setInspectorTab('clip');
    },
    [project.tracks, project.fps, project.durationFrames, project.name, mutateProject]
  );

  const handleSplitClipAtPlayhead = useCallback(() => {
    if (!selectedClipId) return;
    const clip = project.clips.find((c) => c.id === selectedClipId);
    if (!clip) return;
    if (playheadFrame <= clip.startFrame + 6 || playheadFrame >= clip.startFrame + clip.durationFrames - 6) {
      showToast('Move playhead inside the selected clip to split');
      return;
    }

    const firstDuration = playheadFrame - clip.startFrame;
    const secondDuration = clip.durationFrames - firstDuration;

    const firstHalf: TimelineClip = {
      ...clip,
      durationFrames: firstDuration,
      outFrame: clip.inFrame + firstDuration,
    };
    const secondHalf: TimelineClip = {
      ...clip,
      id: `${clip.id}_split_${Date.now().toString(36)}`,
      name: `${clip.name} (Part 2)`,
      startFrame: playheadFrame,
      durationFrames: secondDuration,
      inFrame: clip.inFrame + firstDuration,
      outFrame: clip.outFrame,
    };

    mutateProject((prev) => ({
      ...prev,
      clips: prev.clips.flatMap((c) => (c.id === clip.id ? [firstHalf, secondHalf] : [c])),
    }));
    setSelectedClipId(secondHalf.id);
  }, [selectedClipId, project.clips, playheadFrame, mutateProject, showToast]);

  const handleDuplicateClip = useCallback(
    (clipId: string) => {
      const clip = project.clips.find((c) => c.id === clipId);
      if (!clip) return;
      const newStart = Math.min(
        project.durationFrames - clip.durationFrames,
        clip.startFrame + clip.durationFrames
      );
      const copy: TimelineClip = {
        ...clip,
        id: `clip_copy_${Date.now().toString(36)}`,
        name: `${clip.name} (Copy)`,
        startFrame: Math.max(0, newStart),
        vfxNodes: clip.vfxNodes.map((n) => ({ ...n, id: `${n.id}_cp_${Math.random().toString(36).slice(2, 5)}` })),
      };
      mutateProject((prev) => ({
        ...prev,
        clips: [...prev.clips, copy],
      }));
      setSelectedClipId(copy.id);
    },
    [project.clips, project.durationFrames, mutateProject]
  );

  const handleDeleteClip = useCallback(
    (clipId: string) => {
      mutateProject((prev) => ({
        ...prev,
        clips: prev.clips.filter((c) => c.id !== clipId),
      }));
      if (selectedClipId === clipId) setSelectedClipId(null);
    },
    [selectedClipId, mutateProject]
  );

  const handleStampSynthClip = useCallback(
    (presetId: SynthPresetId, label: string, durationSec: number, pitchOffset: number) => {
      const sfxTrack = project.tracks.find((t) => t.type === 'sfx') ?? project.tracks.find((t) => t.type === 'audio');
      if (!sfxTrack) return;
      const durFrames = Math.max(12, Math.round(durationSec * project.fps));
      const newClip: TimelineClip = {
        id: `clip_synth_${Date.now().toString(36)}`,
        trackId: sfxTrack.id,
        assetId: 'asset_sfx_sub',
        name: label,
        kind: 'sfx_trigger',
        startFrame: Math.min(playheadFrame, Math.max(0, project.durationFrames - durFrames)),
        durationFrames: durFrames,
        inFrame: 0,
        outFrame: durFrames,
        opacity: 1,
        scale: 1,
        blendMode: 'normal',
        gainDb: -1,
        pan: 0,
        vfxNodes: [],
        synthTrigger: { presetId, pitchOffset },
      };
      mutateProject((prev) => ({
        ...prev,
        clips: [...prev.clips, newClip],
      }));
      setSelectedClipId(newClip.id);
      showToast(`Stamped "${label}" at frame ${playheadFrame}`);
    },
    [project.tracks, project.fps, project.durationFrames, playheadFrame, mutateProject, showToast]
  );

  const handleApplyAiResult = useCallback(
    (res: AiAssistResponse) => {
      if (res.action === 'scene_breakdown' && Array.isArray(res.suggestions.scenes)) {
        const videoTrack = project.tracks.find((t) => t.type === 'video') ?? project.tracks[0];
        let cursor = playheadFrame;
        const newAssets: MediaAsset[] = [];
        const newClips: TimelineClip[] = [];

        for (const s of res.suggestions.scenes as Array<Record<string, any>>) {
          const durFrames = Math.max(24, Math.round((Number(s.durationSeconds) || 4) * project.fps));
          const assetId = `asset_ai_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
          const asset: MediaAsset = {
            id: assetId,
            name: String(s.name || 'AI Scene'),
            category: 'scene',
            durationFrames: durFrames,
            resolution: '3840x2160',
            scenePalette: [
              String(s.primaryColor || '#070D19'),
              String(s.secondaryColor || '#183049'),
              String(s.accentColor || '#F59E0B'),
            ],
            sceneMotion: (['orbital', 'horizon', 'pulse', 'grid'].includes(String(s.motion))
              ? s.motion
              : 'orbital') as MediaAsset['sceneMotion'],
            notes: String(s.notes || ''),
            createdAt: new Date().toISOString(),
          };
          newAssets.push(asset);
          if (cursor < project.durationFrames) {
            newClips.push({
              id: `clip_ai_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
              trackId: videoTrack.id,
              assetId,
              name: asset.name,
              kind: 'scene',
              startFrame: cursor,
              durationFrames: Math.min(durFrames, project.durationFrames - cursor),
              inFrame: 0,
              outFrame: durFrames,
              opacity: 1,
              scale: 1,
              blendMode: 'normal',
              gainDb: 0,
              pan: 0,
              vfxNodes: [],
            });
            cursor += durFrames;
          }
        }

        mutateProject((prev) => ({
          ...prev,
          assets: [...newAssets, ...prev.assets],
          clips: [...prev.clips, ...newClips],
        }));
        showToast(`Added ${newClips.length} AI-generated scenes to timeline`);
      } else if (res.action === 'intro_credits') {
        const s = res.suggestions as Record<string, any>;
        mutateProject((prev) => ({
          ...prev,
          clips: prev.clips.map((c) => {
            if (c.kind === 'intro' && c.sequenceConfig) {
              return {
                ...c,
                sequenceConfig: {
                  ...c.sequenceConfig,
                  studioName: String(s.studioName || c.sequenceConfig.studioName),
                  mainTitle: String(s.mainTitle || c.sequenceConfig.mainTitle),
                  subtitle: String(s.subtitle || c.sequenceConfig.subtitle),
                  director: String(s.director || c.sequenceConfig.director),
                },
              };
            }
            if (c.kind === 'credits' && c.sequenceConfig) {
              return {
                ...c,
                sequenceConfig: {
                  ...c.sequenceConfig,
                  mainTitle: String(s.mainTitle || c.sequenceConfig.mainTitle),
                  creditsLines: Array.isArray(s.creditsLines)
                    ? s.creditsLines.map(String)
                    : c.sequenceConfig.creditsLines,
                },
              };
            }
            return c;
          }),
        }));
        showToast('Updated Intro & End-Credits sequences');
      } else if (res.action === 'vfx_grade') {
        const s = res.suggestions as Record<string, any>;
        const targetId =
          selectedClipId ?? project.clips.find((c) => c.kind === 'vfx_adjustment')?.id ?? project.clips[0]?.id;
        if (targetId) {
          handleUpdateClip(targetId, (c) => ({
            ...c,
            vfxNodes: [
              createVfxNode('color_grade', {
                exposure: Number(s.exposure ?? 0),
                contrast: Number(s.contrast ?? 1.08),
                saturation: Number(s.saturation ?? 1.05),
                temperature: Number(s.temperature ?? 0),
              }),
              createVfxNode('anamorphic_bloom', { intensity: Number(s.bloomIntensity ?? 0.35) }),
              createVfxNode('film_grain', { amount: Number(s.grainAmount ?? 0.14) }),
              createVfxNode('vignette', { amount: Number(s.vignetteAmount ?? 0.35) }),
            ],
          }));
          showToast('Applied AI color grade stack');
        }
      } else if (res.action === 'sound_cues' && Array.isArray(res.suggestions.cues)) {
        const sfxTrack = project.tracks.find((t) => t.type === 'sfx') ?? project.tracks.find((t) => t.type === 'audio');
        if (sfxTrack) {
          const cues = (res.suggestions.cues as Array<Record<string, any>>).map((cue) => ({
            id: `clip_ai_cue_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
            trackId: sfxTrack.id,
            assetId: 'asset_sfx_sub',
            name: String(cue.name || 'AI Sound Cue'),
            kind: 'sfx_trigger' as const,
            startFrame: Math.max(0, Math.min(project.durationFrames - 24, Number(cue.startFrame) || playheadFrame)),
            durationFrames: Math.max(24, Number(cue.durationFrames) || 48),
            inFrame: 0,
            outFrame: Math.max(24, Number(cue.durationFrames) || 48),
            opacity: 1,
            scale: 1,
            blendMode: 'normal' as const,
            gainDb: Number(cue.gainDb ?? -2),
            pan: 0,
            vfxNodes: [],
            synthTrigger: {
              presetId: String(cue.presetId || 'sub_boom') as SynthPresetId,
              pitchOffset: 0,
            },
          }));
          mutateProject((prev) => ({ ...prev, clips: [...prev.clips, ...cues] }));
          showToast(`Added ${cues.length} AI sound cues`);
        }
      }
    },
    [project.tracks, project.fps, project.durationFrames, project.clips, playheadFrame, selectedClipId, mutateProject, handleUpdateClip, showToast]
  );

  const handleEnqueueRender = async (params: {
    container: ExportContainerFormat;
    resolution: ResolutionPresetKey;
    fps: FrameRate;
    rangeMode: 'full' | 'in_out';
    includeIntro: boolean;
    includeCredits: boolean;
    loudnessTargetLufs: number;
    simulateErrorAtPct?: number;
  }) => {
    const job = await studioApi.enqueueRender({
      projectId: project.id,
      projectSnapshot: project,
      container: params.container,
      resolution: params.resolution,
      fps: params.fps,
      rangeMode: params.rangeMode,
      inFrame: params.rangeMode === 'in_out' ? inFrame : 0,
      outFrame: params.rangeMode === 'in_out' ? outFrame : project.durationFrames,
      includeIntro: params.includeIntro,
      includeCredits: params.includeCredits,
      loudnessTargetLufs: params.loudnessTargetLufs,
      simulateErrorAtPct: params.simulateErrorAtPct,
    });
    setJobs((prev) => (prev.some((j) => j.id === job.id) ? prev : [job, ...prev]));
    showToast(`Queued render job ${job.id}`);
  };

  const handleCancelJob = async (jobId: string) => {
    try {
      await studioApi.cancelRender(jobId);
    } catch (err: any) {
      showToast(err?.message || 'Unable to cancel job');
    }
  };

  const handleRetryJob = async (jobId: string) => {
    try {
      await studioApi.retryRender(jobId);
      showToast(`Retrying render job ${jobId}`);
    } catch (err: any) {
      showToast(err?.message || 'Unable to retry job');
    }
  };

  const handleSelectAdapter = async (category: AdapterCategory, id: string) => {
    try {
      const updated = await studioApi.selectPlugin(category, id);
      setAdapters(updated);
      mutateProject((prev) => ({
        ...prev,
        activeAdapters: { ...prev.activeAdapters, [category]: id },
      }));
      showToast(`Activated ${id}`);
    } catch (err: any) {
      showToast(err?.message || 'Failed to switch adapter');
    }
  };

  const handleLoadProject = async (id: string) => {
    try {
      const loaded = await studioApi.loadProject(id);
      setIsPlaying(false);
      setProject(loaded);
      setPlayheadFrame(0);
      setInFrame(0);
      setOutFrame(loaded.durationFrames);
      setSelectedClipId(loaded.clips[0]?.id ?? null);
      setIsDirty(false);
      showToast(`Loaded "${loaded.name}"`);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load project');
    }
  };

  const handleCreateNewProject = async (name: string, description: string) => {
    const base = createDefaultStudioProject();
    const fresh: StudioProject = {
      ...base,
      id: `proj_${Date.now().toString(36)}`,
      name,
      description,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      version: 1,
    };
    const saved = await studioApi.saveProject(fresh);
    const summaries = await studioApi.listProjects();
    setProjectsList(summaries);
    setProject(saved);
    setPlayheadFrame(0);
    setInFrame(0);
    setOutFrame(saved.durationFrames);
    setIsDirty(false);
    showToast(`Created "${saved.name}"`);
  };

  const handleDeleteProject = async (id: string) => {
    await studioApi.deleteProject(id);
    const summaries = await studioApi.listProjects();
    setProjectsList(summaries);
    showToast('Deleted project');
  };

  const handleImportProjectJson = async (imported: StudioProject) => {
    const saved = await studioApi.saveProject(imported);
    const summaries = await studioApi.listProjects();
    setProjectsList(summaries);
    setProject(saved);
    setPlayheadFrame(0);
    setInFrame(0);
    setOutFrame(saved.durationFrames);
    setIsDirty(false);
    showToast(`Imported "${saved.name}"`);
  };

  const handleFocusSearchResult = useCallback(
    (result: GlobalSearchResult) => {
      const nonce = Date.now();
      if (result.kind === 'clip') {
        const { clip } = result;
        setActiveTab((curr) => (curr === 'vfx' ? 'vfx' : 'edit'));
        setInspectorTab(clip.kind === 'vfx_adjustment' ? 'vfx' : 'clip');
        setIsPlaying(false);
        setSelectedClipId(clip.id);
        setPlayheadFrame(clip.startFrame);
        setFocusedTimelineRequest({ frame: clip.startFrame, trackId: clip.trackId, nonce });
        showToast(`Focused clip: ${clip.name}`);
      } else if (result.kind === 'track') {
        const { track } = result;
        setActiveTab('edit');
        setIsPlaying(false);
        const firstTrackClip = project.clips
          .filter((c) => c.trackId === track.id)
          .sort((a, b) => a.startFrame - b.startFrame)[0];
        if (firstTrackClip) {
          setSelectedClipId(firstTrackClip.id);
          setPlayheadFrame(firstTrackClip.startFrame);
        }
        setFocusedTimelineRequest({
          frame: firstTrackClip ? firstTrackClip.startFrame : 0,
          trackId: track.id,
          nonce,
        });
        showToast(`Focused track: ${track.name}`);
      } else {
        const { asset } = result;
        setActiveTab('edit');
        setFocusedAssetRequest({ assetId: asset.id, nonce });
        showToast(`Focused asset: ${asset.name}`);
      }
    },
    [project.clips, showToast]
  );

  const selectedClip = project.clips.find((c) => c.id === selectedClipId) ?? null;
  const activeJobCount = jobs.filter(
    (j) =>
      j.status === 'queued' ||
      j.status === 'preparing' ||
      j.status === 'compositing' ||
      j.status === 'mixing_audio' ||
      j.status === 'encoding'
  ).length;

  return (
    <div className="h-screen w-screen flex flex-col bg-void text-ink overflow-hidden">
      <StudioTopBar
        project={project}
        activeTab={activeTab}
        onSelectTab={handleSelectWorkspaceTab}
        activeJobCount={activeJobCount}
        onOpenExport={() => setActiveTab('export')}
        onFocusSearchResult={handleFocusSearchResult}
      />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <ChronosNavRail
          activeTab={activeTab}
          activeJobCount={activeJobCount}
          onSelectTab={handleSelectWorkspaceTab}
          onOpenProjects={() => setProjectModalOpen(true)}
        />

        {/* Page 1: Full-Tile Edit & Timeline */}
        {activeTab === 'edit' && (
          <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
            <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
              <AssetBinPanel
                assets={project.assets}
                fps={project.fps}
                focusedAssetRequest={focusedAssetRequest}
                onInsertAsset={handleInsertAsset}
                onCreateSceneAsset={handleCreateSceneAsset}
                onImportLocalMedia={handleImportLocalMedia}
                onQuickAddSequence={handleQuickAddSequence}
              />

              <MonitorViewport
                project={project}
                playheadFrame={playheadFrame}
                isPlaying={isPlaying}
                loopPlayback={loopPlayback}
                inFrame={inFrame}
                outFrame={outFrame}
                isDirty={isDirty}
                isSaving={isSaving}
                mediaVersion={mediaVersion}
                mediaCache={mediaCacheRef.current}
                onTogglePlay={() => setIsPlaying((p) => !p)}
                onStepFrame={(delta) => {
                  setIsPlaying(false);
                  setPlayheadFrame((f) => Math.max(0, Math.min(project.durationFrames - 1, f + delta)));
                }}
                onSeekFrame={(frame) => {
                  setIsPlaying(false);
                  setPlayheadFrame(Math.max(0, Math.min(project.durationFrames - 1, frame)));
                }}
                onToggleLoop={() => setLoopPlayback((l) => !l)}
                onSetInPoint={() => setInFrame(playheadFrame)}
                onSetOutPoint={() => setOutFrame(Math.max(playheadFrame + 1, inFrame + 1))}
                onClearInOut={() => {
                  setInFrame(0);
                  setOutFrame(project.durationFrames);
                }}
                onSaveProject={() => void handleSaveProject()}
                onOpenProjects={() => setProjectModalOpen(true)}
              />

              <InspectorPanel
                project={project}
                selectedClip={selectedClip}
                activeSubTab={inspectorTab}
                onChangeSubTab={setInspectorTab}
                onUpdateClip={handleUpdateClip}
                onApplyAiResult={handleApplyAiResult}
              />
            </div>

            <TimelineEditor
              project={project}
              playheadFrame={playheadFrame}
              inFrame={inFrame}
              outFrame={outFrame}
              selectedClipId={selectedClipId}
              focusedTimelineRequest={focusedTimelineRequest}
              onSeekFrame={(frame) => {
                setIsPlaying(false);
                setPlayheadFrame(frame);
              }}
              onSelectClip={setSelectedClipId}
              onUpdateClip={handleUpdateClip}
              onToggleTrackFlag={handleToggleTrackFlag}
              onSplitClipAtPlayhead={handleSplitClipAtPlayhead}
              onDuplicateClip={handleDuplicateClip}
              onDeleteClip={handleDeleteClip}
            />
          </div>
        )}

        {/* Page 2: Full-Tile VFX & Node Compositor */}
        {activeTab === 'vfx' && (
          <VfxCompositorWorkspace
            project={project}
            selectedClipId={selectedClipId}
            playheadFrame={playheadFrame}
            isPlaying={isPlaying}
            mediaVersion={mediaVersion}
            mediaCache={mediaCacheRef.current}
            onSelectClip={setSelectedClipId}
            onUpdateClip={handleUpdateClip}
            onTogglePlay={() => setIsPlaying((p) => !p)}
            onSeekFrame={(frame) => {
              setIsPlaying(false);
              setPlayheadFrame(Math.max(0, Math.min(project.durationFrames - 1, frame)));
            }}
            onStepFrame={(delta) => {
              setIsPlaying(false);
              setPlayheadFrame((f) => Math.max(0, Math.min(project.durationFrames - 1, f + delta)));
            }}
          />
        )}

        {activeTab === 'audio' && (
          <AudioMixerWorkspace
            project={project}
            isPlaying={isPlaying}
            playheadFrame={playheadFrame}
            onUpdateTrack={handleUpdateTrack}
            onUpdateMaster={(updater: (m: AudioMasterConfig) => AudioMasterConfig) =>
              mutateProject((prev) => ({ ...prev, audioMaster: updater(prev.audioMaster) }))
            }
            onStampSynthClip={handleStampSynthClip}
          />
        )}

        {activeTab === 'export' && (
          <RenderQueueWorkspace
            project={project}
            inFrame={inFrame}
            outFrame={outFrame}
            jobs={jobs}
            adapters={adapters}
            mediaCache={mediaCacheRef.current}
            onEnqueueRender={handleEnqueueRender}
            onCancelJob={handleCancelJob}
            onRetryJob={handleRetryJob}
            onSelectAdapter={handleSelectAdapter}
          />
        )}
      </div>

      <ProjectManagerModal
        isOpen={projectModalOpen}
        currentProject={project}
        projects={projectsList}
        onClose={() => setProjectModalOpen(false)}
        onLoadProject={(id) => void handleLoadProject(id)}
        onCreateNewProject={(name, desc) => void handleCreateNewProject(name, desc)}
        onDeleteProject={(id) => void handleDeleteProject(id)}
        onImportProjectJson={(proj) => void handleImportProjectJson(proj)}
      />

      {/* Chronos HUD Notification */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 bg-panel border border-volt/60 shadow-2xl font-mono text-[11px] tracking-wider uppercase text-ink flex items-center gap-2.5">
          <span className="w-1.5 h-1.5 bg-volt animate-pulse" />
          {toastMessage}
        </div>
      )}
    </div>
  );
}
