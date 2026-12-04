import { Router } from 'express';
import type { AdapterCategory, AiAssistRequest, RenderJobRequest, StudioProject } from '../../shared/types';
import type { PluginRegistry } from '../services/plugins';
import type { RenderQueueOrchestrator } from '../services/jobOrchestrator';
import { getRenderArtifactPath, renderProjectWavBuffer } from '../services/mediaEngine';
import { deleteProject, getProject, listProjects, saveProject } from '../services/projectStore';
import { createLogger } from '../../shared/logger';

const log = createLogger('StudioRoutes');

export function createStudioRouter(plugins: PluginRegistry, orchestrator: RenderQueueOrchestrator): Router {
  const router = Router();

  // --- Projects ---
  router.get('/projects', (_req, res) => {
    try {
      res.json({ projects: listProjects() });
    } catch (err: any) {
      log.error('Failed to list projects', { error: err?.message });
      res.status(500).json({ error: err?.message || 'Failed to list projects' });
    }
  });

  router.get('/projects/:id', (req, res) => {
    const project = getProject(req.params.id);
    if (!project) {
      res.status(404).json({ error: `Project "${req.params.id}" not found` });
      return;
    }
    res.json({ project });
  });

  router.post('/projects', (req, res) => {
    try {
      const project = req.body?.project as StudioProject | undefined;
      if (!project || !project.id || !project.name) {
        res.status(400).json({ error: 'Invalid project payload: id and name are required' });
        return;
      }
      const saved = saveProject(project);
      res.json({ project: saved });
    } catch (err: any) {
      log.error('Failed to save project', { error: err?.message });
      res.status(500).json({ error: err?.message || 'Failed to save project' });
    }
  });

  router.delete('/projects/:id', (req, res) => {
    const removed = deleteProject(req.params.id);
    if (!removed) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    res.json({ deleted: true });
  });

  // --- Background Render Queue ---
  router.get('/renders', (_req, res) => {
    res.json({ jobs: orchestrator.listJobs() });
  });

  router.post('/renders', (req, res) => {
    try {
      const payload = req.body as RenderJobRequest;
      if (!payload || !payload.projectSnapshot || !payload.container) {
        res.status(400).json({ error: 'Invalid render job request' });
        return;
      }
      const job = orchestrator.enqueue(payload, plugins);
      res.status(201).json({ job });
    } catch (err: any) {
      log.error('Failed to enqueue render job', { error: err?.message });
      res.status(400).json({ error: err?.message || 'Failed to enqueue render job' });
    }
  });

  router.post('/renders/:id/cancel', (req, res) => {
    try {
      const job = orchestrator.cancel(req.params.id);
      res.json({ job });
    } catch (err: any) {
      res.status(404).json({ error: err?.message || 'Render job not found' });
    }
  });

  router.post('/renders/:id/retry', (req, res) => {
    try {
      const job = orchestrator.retry(req.params.id, plugins);
      res.json({ job });
    } catch (err: any) {
      res.status(404).json({ error: err?.message || 'Render job not found' });
    }
  });

  router.get('/renders/:id/download', (req, res) => {
    const job = orchestrator.getJob(req.params.id);
    if (!job || !job.artifactFileName) {
      res.status(404).json({ error: 'Render artifact not available' });
      return;
    }
    const artifactPath = getRenderArtifactPath(job.artifactFileName);
    if (!artifactPath) {
      res.status(404).json({ error: 'Artifact file missing from storage' });
      return;
    }
    res.download(artifactPath, job.artifactFileName);
  });

  // --- Instant Audio Master WAV Export ---
  router.post('/audio/export-wav', (req, res) => {
    try {
      const { project, inFrame = 0, outFrame, loudnessTargetLufs = -14 } = req.body as {
        project: StudioProject;
        inFrame?: number;
        outFrame?: number;
        loudnessTargetLufs?: number;
      };
      if (!project) {
        res.status(400).json({ error: 'Project payload required' });
        return;
      }
      const resolvedOut = outFrame ?? project.durationFrames;
      const wavBuffer = renderProjectWavBuffer(project, inFrame, resolvedOut, loudnessTargetLufs);
      const safeName = project.name.toLowerCase().replace(/[^a-z0-9]+/g, '_');
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}_master.wav"`);
      res.send(wavBuffer);
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to render audio WAV' });
    }
  });

  // --- Plugins & Adapters ---
  router.get('/plugins', (_req, res) => {
    res.json({ adapters: plugins.listAll() });
  });

  router.post('/plugins/select', (req, res) => {
    try {
      const { category, id } = req.body as { category: AdapterCategory; id: string };
      const selected = plugins.selectAdapter(category, id);
      res.json({ selected, adapters: plugins.listAll() });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Failed to select adapter' });
    }
  });

  // --- AI Director Layer ---
  router.post('/ai/assist', async (req, res) => {
    try {
      const request = req.body as AiAssistRequest;
      if (!request || !request.action || !request.prompt) {
        res.status(400).json({ error: 'action and prompt are required' });
        return;
      }
      const aiAdapter = plugins.getActiveAiAdapter();
      if (!aiAdapter) {
        res.status(503).json({ error: 'No AI Director adapter is currently registered' });
        return;
      }
      const result = await aiAdapter.assist(request);
      res.json(result);
    } catch (err: any) {
      log.error('AI Director request failed', { error: err?.message });
      res.status(500).json({ error: err?.message || 'AI Director request failed' });
    }
  });

  return router;
}
