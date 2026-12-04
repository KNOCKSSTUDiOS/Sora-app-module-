import fs from 'fs';
import path from 'path';
import type { StudioProject } from '../../shared/types';
import { createDefaultStudioProject } from '../../shared/defaultProject';
import { createLogger } from '../../shared/logger';

const log = createLogger('ProjectStore');
const PROJECTS_DIR = path.join(process.cwd(), '.studio-projects');

function ensureDir(): void {
  if (!fs.existsSync(PROJECTS_DIR)) {
    fs.mkdirSync(PROJECTS_DIR, { recursive: true });
  }
}

function projectPath(id: string): string {
  const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '');
  return path.join(PROJECTS_DIR, `${safeId}.json`);
}

export function ensureDefaultProjectSeeded(): void {
  ensureDir();
  const files = fs.readdirSync(PROJECTS_DIR).filter((f) => f.endsWith('.json'));
  if (files.length === 0) {
    const def = createDefaultStudioProject();
    saveProject(def);
    log.info('Seeded default studio project', { id: def.id });
  }
}

export function listProjects(): Array<{
  id: string;
  name: string;
  description: string;
  fps: number;
  resolution: string;
  durationFrames: number;
  clipCount: number;
  updatedAt: string;
}> {
  ensureDefaultProjectSeeded();
  const files = fs.readdirSync(PROJECTS_DIR).filter((f) => f.endsWith('.json'));
  const summaries = [];
  for (const file of files) {
    try {
      const raw = fs.readFileSync(path.join(PROJECTS_DIR, file), 'utf-8');
      const p = JSON.parse(raw) as StudioProject;
      summaries.push({
        id: p.id,
        name: p.name,
        description: p.description,
        fps: p.fps,
        resolution: p.resolution,
        durationFrames: p.durationFrames,
        clipCount: p.clips.length,
        updatedAt: p.updatedAt,
      });
    } catch (err) {
      log.warn('Skipping corrupted project file', { file, error: String(err) });
    }
  }
  return summaries.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
}

export function getProject(id: string): StudioProject | null {
  ensureDefaultProjectSeeded();
  const file = projectPath(id);
  if (!fs.existsSync(file)) return null;
  const raw = fs.readFileSync(file, 'utf-8');
  return JSON.parse(raw) as StudioProject;
}

export function saveProject(project: StudioProject): StudioProject {
  ensureDir();
  const updated: StudioProject = {
    ...project,
    updatedAt: new Date().toISOString(),
    version: (project.version ?? 0) + 1,
  };
  fs.writeFileSync(projectPath(updated.id), JSON.stringify(updated, null, 2), 'utf-8');
  log.info('Saved project state', { id: updated.id, version: updated.version });
  return updated;
}

export function deleteProject(id: string): boolean {
  const file = projectPath(id);
  if (!fs.existsSync(file)) return false;
  fs.unlinkSync(file);
  log.info('Deleted project', { id });
  return true;
}
