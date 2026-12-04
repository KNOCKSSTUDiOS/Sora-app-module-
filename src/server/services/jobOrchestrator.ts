import type { Server as SocketIOServer } from 'socket.io';
import type { RenderJob, RenderJobRequest, StudioProject } from '../../shared/types';
import { createLogger } from '../../shared/logger';
import type { PluginRegistry } from './plugins';
import { writeJobDeliverable } from './mediaEngine';

const log = createLogger('JobOrchestrator');

interface QueuedEntry {
  job: RenderJob;
  snapshot: StudioProject;
}

export class RenderQueueOrchestrator {
  private jobs = new Map<string, QueuedEntry>();
  private queue: string[] = [];
  private activeJobId: string | null = null;
  private io: SocketIOServer | null = null;
  private cancelledIds = new Set<string>();

  attachSocketServer(io: SocketIOServer): void {
    this.io = io;
    this.io.on('connection', (socket) => {
      socket.emit('queue:snapshot', this.listJobs());
    });
  }

  listJobs(): RenderJob[] {
    return Array.from(this.jobs.values())
      .map((entry) => entry.job)
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  }

  getJob(jobId: string): RenderJob | undefined {
    return this.jobs.get(jobId)?.job;
  }

  enqueue(request: RenderJobRequest, plugins: PluginRegistry): RenderJob {
    const id = `job_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const now = new Date().toISOString();
    const totalFrames = Math.max(1, request.outFrame - request.inFrame);

    const renderer = plugins.getActiveRenderer();
    const validation = renderer.validateProject(request.projectSnapshot, request);

    const job: RenderJob = {
      id,
      projectId: request.projectId,
      projectName: request.projectSnapshot.name,
      container: request.container,
      resolution: request.resolution,
      fps: request.fps,
      rangeMode: request.rangeMode,
      inFrame: request.inFrame,
      outFrame: request.outFrame,
      includeIntro: request.includeIntro,
      includeCredits: request.includeCredits,
      loudnessTargetLufs: request.loudnessTargetLufs,
      status: validation.valid ? 'queued' : 'failed',
      progress: 0,
      currentFrame: 0,
      totalFrames,
      currentStage: validation.valid ? 'Queued for worker' : 'Validation failed',
      logs: [
        {
          timestamp: now,
          level: validation.valid ? 'info' : 'error',
          message: validation.valid
            ? `Enqueued with ${renderer.info.name} (${totalFrames} frames @ ${request.fps}fps)`
            : validation.errors.join(' | '),
        },
        ...validation.warnings.map((w) => ({
          timestamp: now,
          level: 'warn' as const,
          message: w,
        })),
      ],
      errorMessage: validation.valid ? undefined : validation.errors.join(' | '),
      retryCount: 0,
      simulateErrorAtPct: request.simulateErrorAtPct,
      createdAt: now,
      updatedAt: now,
    };

    this.jobs.set(id, { job, snapshot: request.projectSnapshot });
    this.emit('job:created', job);

    if (validation.valid) {
      this.queue.push(id);
      this.processNext(plugins);
    }

    return job;
  }

  cancel(jobId: string): RenderJob {
    const entry = this.jobs.get(jobId);
    if (!entry) throw new Error(`Job ${jobId} not found`);
    const { job } = entry;

    if (job.status === 'completed' || job.status === 'failed' || job.status === 'cancelled') {
      return job;
    }

    this.cancelledIds.add(jobId);
    this.queue = this.queue.filter((id) => id !== jobId);
    job.status = 'cancelled';
    job.currentStage = 'Cancelled by operator';
    job.updatedAt = new Date().toISOString();
    job.logs.push({
      timestamp: job.updatedAt,
      level: 'warn',
      message: 'Render job cancelled by user.',
    });

    this.emit('job:cancelled', job);
    this.emit('queue:snapshot', this.listJobs());
    return job;
  }

  retry(jobId: string, plugins: PluginRegistry): RenderJob {
    const entry = this.jobs.get(jobId);
    if (!entry) throw new Error(`Job ${jobId} not found`);
    const { job } = entry;

    this.cancelledIds.delete(jobId);
    job.status = 'queued';
    job.progress = 0;
    job.currentFrame = 0;
    job.errorMessage = undefined;
    job.simulateErrorAtPct = undefined; // Clear simulated fault on manual retry
    job.retryCount += 1;
    job.currentStage = `Re-queued (Attempt #${job.retryCount + 1})`;
    job.updatedAt = new Date().toISOString();
    job.logs.push({
      timestamp: job.updatedAt,
      level: 'info',
      message: `Manual retry initiated (attempt #${job.retryCount + 1}).`,
    });

    this.queue.push(jobId);
    this.emit('job:progress', job);
    this.processNext(plugins);
    return job;
  }

  private emit(event: string, payload: unknown): void {
    if (this.io) {
      this.io.emit(event, payload);
    }
  }

  private async processNext(plugins: PluginRegistry): Promise<void> {
    if (this.activeJobId || this.queue.length === 0) return;

    const nextId = this.queue.shift()!;
    const entry = this.jobs.get(nextId);
    if (!entry || this.cancelledIds.has(nextId)) {
      this.processNext(plugins);
      return;
    }

    this.activeJobId = nextId;
    const { job, snapshot } = entry;

    try {
      const vfxStats = plugins.getActiveVfxPipeline().compileGraph(snapshot.clips);
      const audioStats = plugins.getActiveAudioEngine().analyzeLoudness(snapshot, job.loudnessTargetLufs);

      const stages: Array<{ status: RenderJob['status']; label: string; endPct: number; logMsg: string }> = [
        {
          status: 'preparing',
          label: 'Preparing timeline & frame graph',
          endPct: 18,
          logMsg: `Compiled ${vfxStats.enabledNodes} active VFX nodes (${vfxStats.passOrder.join(', ') || 'clean'}).`,
        },
        {
          status: 'compositing',
          label: 'Compositing picture & title layers',
          endPct: 62,
          logMsg: `Compositing ${job.totalFrames} frames at ${job.resolution} (${job.fps}fps).`,
        },
        {
          status: 'mixing_audio',
          label: 'Mixing multi-channel audio & LUFS normalization',
          endPct: 84,
          logMsg: `Estimated ${audioStats.estimatedIntegratedLufs} LUFS -> applying ${audioStats.gainAdjustmentDb >= 0 ? '+' : ''}${audioStats.gainAdjustmentDb} dB to target ${job.loudnessTargetLufs} LUFS.`,
        },
        {
          status: 'encoding',
          label: `Packaging ${job.container.toUpperCase()} deliverable`,
          endPct: 98,
          logMsg: `Writing deliverable artifact for container ${job.container}.`,
        },
      ];

      for (const stage of stages) {
        if (this.cancelledIds.has(job.id)) {
          throw new Error('__CANCELLED__');
        }

        job.status = stage.status;
        job.currentStage = stage.label;
        job.updatedAt = new Date().toISOString();
        job.logs.push({ timestamp: job.updatedAt, level: 'info', message: stage.logMsg });
        this.emit('job:progress', { ...job });

        const steps = 4;
        const startPct = job.progress;
        for (let s = 1; s <= steps; s++) {
          await new Promise((resolve) => setTimeout(resolve, 180));
          if (this.cancelledIds.has(job.id)) {
            throw new Error('__CANCELLED__');
          }

          const pct = Math.round(startPct + ((stage.endPct - startPct) * s) / steps);
          if (job.simulateErrorAtPct !== undefined && pct >= job.simulateErrorAtPct) {
            throw new Error(
              `Simulated encoder fault at ${pct}% during ${stage.status} stage (frame ${Math.round((pct / 100) * job.totalFrames)}).`
            );
          }

          job.progress = pct;
          job.currentFrame = Math.min(job.totalFrames, Math.round((pct / 100) * job.totalFrames));
          job.updatedAt = new Date().toISOString();
          this.emit('job:progress', { ...job });
        }
      }

      const artifact = writeJobDeliverable(job, snapshot);
      job.status = 'completed';
      job.progress = 100;
      job.currentFrame = job.totalFrames;
      job.currentStage = 'Master export ready';
      job.artifactFileName = artifact.fileName;
      job.artifactSizeBytes = artifact.sizeBytes;
      job.artifactUrl = `/api/renders/${encodeURIComponent(job.id)}/download`;
      job.completedAt = new Date().toISOString();
      job.updatedAt = job.completedAt;
      job.logs.push({
        timestamp: job.completedAt,
        level: 'info',
        message: `Completed deliverable: ${artifact.fileName} (${(artifact.sizeBytes / 1024).toFixed(1)} KB).`,
      });

      log.info('Render job completed', { jobId: job.id, fileName: artifact.fileName });
      this.emit('job:completed', { ...job });
      this.emit('queue:snapshot', this.listJobs());
    } catch (err: any) {
      if (err?.message === '__CANCELLED__') {
        log.warn('Render job cancelled mid-flight', { jobId: job.id });
      } else {
        job.status = 'failed';
        job.currentStage = 'Render failed';
        job.errorMessage = err?.message || 'Unknown render failure';
        job.updatedAt = new Date().toISOString();
        job.logs.push({
          timestamp: job.updatedAt,
          level: 'error',
          message: job.errorMessage!,
        });
        log.error('Render job failed', { jobId: job.id, error: job.errorMessage });
        this.emit('job:failed', { ...job });
        this.emit('queue:snapshot', this.listJobs());
      }
    } finally {
      this.activeJobId = null;
      this.processNext(plugins);
    }
  }
}
