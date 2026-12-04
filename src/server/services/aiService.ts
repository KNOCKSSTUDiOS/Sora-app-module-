import type { AiAssistRequest, AiAssistResponse, SynthPresetId } from '../../shared/types';
import type { AiDirectorAdapter } from './plugins';
import { createLogger } from '../../shared/logger';

const log = createLogger('LocalDirectorService');

/**
 * Self-contained local production director adapter with zero API keys or third-party services.
 * Implements the AiDirectorAdapter interface so custom models can be plugged in via adapters later.
 */
export function createLocalDirectorAdapter(): AiDirectorAdapter {
  return {
    info: {
      id: 'local-heuristic-director',
      category: 'ai',
      name: 'Built-in Local Production Director',
      version: '2.0.0',
      description: 'Self-contained local rule & heuristic director for scene planning, title copy, VFX recipes, and sound cues (no API keys or external services).',
      active: true,
      status: 'ready',
      capabilities: ['scene_breakdown', 'intro_credits', 'vfx_grade', 'sound_cues'],
    },
    assist: async (request: AiAssistRequest): Promise<AiAssistResponse> => {
      const promptLower = request.prompt.toLowerCase();
      log.info('Executing local director assist', { action: request.action });

      if (request.action === 'scene_breakdown') {
        const isCool = /cold|ice|arctic|cyber|blue|night|neon|rain/.test(promptLower);
        const primary = isCool ? '#070D19' : '#100B07';
        const secondary = isCool ? '#15324E' : '#2C1B10';
        const accent = isCool ? '#22D3EE' : '#F59E0B';

        return {
          action: request.action,
          summary: `Planned 3 local production scenes for "${request.projectContext.name}"`,
          suggestions: {
            scenes: [
              {
                name: 'Establishing Wide · Horizon',
                durationSeconds: 5,
                motion: 'orbital',
                primaryColor: primary,
                secondaryColor: secondary,
                accentColor: accent,
                notes: request.prompt.slice(0, 60),
              },
              {
                name: 'Atmosphere Drift · Ridge',
                durationSeconds: 4,
                motion: 'horizon',
                primaryColor: primary,
                secondaryColor: secondary,
                accentColor: accent,
                notes: 'Slow lateral camera drift with atmospheric haze.',
              },
              {
                name: 'Climax Pulse · Core',
                durationSeconds: 4,
                motion: 'pulse',
                primaryColor: primary,
                secondaryColor: secondary,
                accentColor: accent,
                notes: 'High-contrast rhythmic peak cut.',
              },
            ],
          },
          model: 'local-heuristic-director-v2',
          generatedAt: new Date().toISOString(),
        };
      }

      if (request.action === 'intro_credits') {
        const titleWords = request.prompt
          .replace(/[^a-zA-Z0-9\s]/g, ' ')
          .trim()
          .split(/\s+/)
          .filter((w) => w.length > 2)
          .slice(0, 3)
          .join(' ')
          .toUpperCase();

        const resolvedTitle = titleWords || request.projectContext.name.toUpperCase();
        return {
          action: request.action,
          summary: `Prepared opening title & end-credits sequence for "${resolvedTitle}"`,
          suggestions: {
            studioName: 'KNOCKSSTUDiOS PICTURES',
            mainTitle: resolvedTitle,
            subtitle: 'Director Cut · Mastering Print',
            director: 'Directed by Studio Operator',
            creditsLines: [
              'WRITTEN & DIRECTED — STUDIO OPERATOR',
              'CINEMATOGRAPHY — PRINCIPAL UNIT',
              'VISUAL EFFECTS & COMPOSITING — KNOCKS VFX LAB',
              'SOUND DESIGN & MIX — LOCAL DSP STUDIO',
              'COLOR GRADING — ACEScg PIPELINE',
              `MASTERED AT ${request.projectContext.fps} FPS (${request.projectContext.resolution.toUpperCase()})`,
              '© 2026 KNOCKSSTUDiOS',
            ],
          },
          model: 'local-heuristic-director-v2',
          generatedAt: new Date().toISOString(),
        };
      }

      if (request.action === 'vfx_grade') {
        const isNoir = /noir|dark|moody|bleach|gritty/.test(promptLower);
        const isCool = /cool|cold|cyan|blue|teal|sci-fi/.test(promptLower);
        return {
          action: request.action,
          summary: isNoir
            ? 'Compiled high-contrast Noir film grade & grain stack'
            : isCool
            ? 'Compiled cool telemetry anamorphic grade'
            : 'Compiled warm cinema print grade',
          suggestions: {
            exposure: isNoir ? -0.08 : 0.02,
            contrast: isNoir ? 1.24 : 1.12,
            saturation: isNoir ? 0.78 : isCool ? 0.92 : 1.08,
            temperature: isCool ? -14 : 10,
            bloomIntensity: isNoir ? 0.28 : 0.44,
            grainAmount: isNoir ? 0.2 : 0.14,
            vignetteAmount: isNoir ? 0.52 : 0.36,
          },
          model: 'local-heuristic-director-v2',
          generatedAt: new Date().toISOString(),
        };
      }

      const fps = request.projectContext.fps;
      const total = request.projectContext.durationFrames;
      const cues: Array<{
        name: string;
        presetId: SynthPresetId;
        startFrame: number;
        durationFrames: number;
        gainDb: number;
      }> = [
        {
          name: 'Opening Sub Drop',
          presetId: 'sub_boom',
          startFrame: Math.min(total - fps, fps * 2),
          durationFrames: fps * 2,
          gainDb: -1,
        },
        {
          name: 'Midpoint Tension Riser',
          presetId: 'cinema_riser',
          startFrame: Math.max(0, Math.floor(total * 0.42)),
          durationFrames: fps * 3,
          gainDb: -2,
        },
        {
          name: 'Climax Trailer Impact',
          presetId: 'taiko_hit',
          startFrame: Math.max(0, Math.floor(total * 0.65)),
          durationFrames: Math.round(fps * 1.5),
          gainDb: 0,
        },
      ];

      return {
        action: request.action,
        summary: 'Generated 3 timed audio & SFX cues for timeline',
        suggestions: { cues },
        model: 'local-heuristic-director-v2',
        generatedAt: new Date().toISOString(),
      };
    },
  };
}
