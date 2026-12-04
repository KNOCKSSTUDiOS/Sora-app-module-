import type {
  AdapterCategory,
  AiAssistRequest,
  AiAssistResponse,
  PluginAdapterInfo,
  RenderJob,
  RenderJobRequest,
  StudioProject,
} from '../../shared/types';

export interface ProjectSummary {
  id: string;
  name: string;
  description: string;
  fps: number;
  resolution: string;
  durationFrames: number;
  clipCount: number;
  updatedAt: string;
}

async function handleJson<T>(res: Response): Promise<T> {
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || `Request failed with status ${res.status}`);
  }
  return data as T;
}

export const studioApi = {
  async listProjects(): Promise<ProjectSummary[]> {
    const res = await fetch('/api/projects');
    const data = await handleJson<{ projects: ProjectSummary[] }>(res);
    return data.projects;
  },

  async loadProject(id: string): Promise<StudioProject> {
    const res = await fetch(`/api/projects/${encodeURIComponent(id)}`);
    const data = await handleJson<{ project: StudioProject }>(res);
    return data.project;
  },

  async saveProject(project: StudioProject): Promise<StudioProject> {
    const res = await fetch('/api/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ project }),
    });
    const data = await handleJson<{ project: StudioProject }>(res);
    return data.project;
  },

  async deleteProject(id: string): Promise<void> {
    const res = await fetch(`/api/projects/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    await handleJson<{ deleted: boolean }>(res);
  },

  async listRenders(): Promise<RenderJob[]> {
    const res = await fetch('/api/renders');
    const data = await handleJson<{ jobs: RenderJob[] }>(res);
    return data.jobs;
  },

  async enqueueRender(request: RenderJobRequest): Promise<RenderJob> {
    const res = await fetch('/api/renders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });
    const data = await handleJson<{ job: RenderJob }>(res);
    return data.job;
  },

  async cancelRender(jobId: string): Promise<RenderJob> {
    const res = await fetch(`/api/renders/${encodeURIComponent(jobId)}/cancel`, {
      method: 'POST',
    });
    const data = await handleJson<{ job: RenderJob }>(res);
    return data.job;
  },

  async retryRender(jobId: string): Promise<RenderJob> {
    const res = await fetch(`/api/renders/${encodeURIComponent(jobId)}/retry`, {
      method: 'POST',
    });
    const data = await handleJson<{ job: RenderJob }>(res);
    return data.job;
  },

  async exportAudioWav(project: StudioProject, inFrame: number, outFrame: number, loudnessTargetLufs: number): Promise<Blob> {
    const res = await fetch('/api/audio/export-wav', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ project, inFrame, outFrame, loudnessTargetLufs }),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Failed to render audio WAV');
    }
    return res.blob();
  },

  async listPlugins(): Promise<PluginAdapterInfo[]> {
    const res = await fetch('/api/plugins');
    const data = await handleJson<{ adapters: PluginAdapterInfo[] }>(res);
    return data.adapters;
  },

  async selectPlugin(category: AdapterCategory, id: string): Promise<PluginAdapterInfo[]> {
    const res = await fetch('/api/plugins/select', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ category, id }),
    });
    const data = await handleJson<{ adapters: PluginAdapterInfo[] }>(res);
    return data.adapters;
  },

  async aiAssist(request: AiAssistRequest): Promise<AiAssistResponse> {
    const res = await fetch('/api/ai/assist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });
    return handleJson<AiAssistResponse>(res);
  },
};
