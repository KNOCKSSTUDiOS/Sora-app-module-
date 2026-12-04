import { useRef, useState, type FormEvent } from 'react';
import { Download, FolderPlus, Trash2, Upload, X } from 'lucide-react';
import type { StudioProject } from '../../shared/types';
import type { ProjectSummary } from '../services/studioApi';

interface ProjectManagerModalProps {
  isOpen: boolean;
  currentProject: StudioProject;
  projects: ProjectSummary[];
  onClose: () => void;
  onLoadProject: (id: string) => void;
  onCreateNewProject: (name: string, description: string) => void;
  onDeleteProject: (id: string) => void;
  onImportProjectJson: (project: StudioProject) => void;
}

export default function ProjectManagerModal({
  isOpen,
  currentProject,
  projects,
  onClose,
  onLoadProject,
  onCreateNewProject,
  onDeleteProject,
  onImportProjectJson,
}: ProjectManagerModalProps) {
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const handleCreate = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onCreateNewProject(newName.trim(), newDesc.trim() || 'Custom studio production project');
    setNewName('');
    setNewDesc('');
    onClose();
  };

  const handleExportProjectJson = () => {
    const json = JSON.stringify(currentProject, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${currentProject.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_project.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as StudioProject;
      if (parsed && parsed.tracks && parsed.clips && parsed.assets) {
        onImportProjectJson({
          ...parsed,
          id: parsed.id || `proj_${Date.now().toString(36)}`,
        });
        onClose();
      }
    } catch (err) {
      console.error('Invalid project JSON file:', err);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-void/85 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-panel border border-line shadow-2xl overflow-hidden max-h-[85vh] flex flex-col relative"
      >
        <div className="px-6 py-4 border-b border-line bg-void flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="w-2 h-2 bg-volt" />
            <h2 className="font-mono text-xs font-semibold tracking-[0.2em] uppercase text-ink">
              PROJECT_VAULT_PERSISTENCE
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close project manager"
            className="p-1.5 text-muted hover:text-volt cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-6 space-y-6 overflow-y-auto">
          {/* Import / Export State */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-void border border-line">
            <div>
              <div className="font-mono text-[11px] font-semibold tracking-[0.15em] uppercase text-ink">
                PORTABLE_PROJECT_STATE (.JSON)
              </div>
              <div className="text-[11px] text-muted mt-0.5">
                Export current timeline, VFX graph, and audio mix or restore from disk.
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportProjectJson}
                className="px-3 py-1.5 font-mono text-[10px] tracking-[0.15em] uppercase bg-surface hover:border-volt/60 border border-line text-ink flex items-center gap-1.5 cursor-pointer"
              >
                <Download size={12} className="text-volt" />
                EXPORT_JSON
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-1.5 font-mono text-[10px] tracking-[0.15em] uppercase bg-surface hover:border-volt/60 border border-line text-ink flex items-center gap-1.5 cursor-pointer"
              >
                <Upload size={12} className="text-volt" />
                IMPORT_JSON
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleImportFile(file);
                  e.target.value = '';
                }}
              />
            </div>
          </div>

          {/* Create New Project */}
          <form onSubmit={handleCreate} className="space-y-3 p-4 bg-void border border-line">
            <div className="font-mono text-[10px] font-semibold tracking-[0.18em] uppercase text-volt flex items-center gap-1.5">
              <FolderPlus size={13} />
              INITIALIZE_NEW_PROJECT
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Project title (e.g. Solaris Trailer)"
                className="px-3 py-1.5 text-xs font-mono bg-panel border border-line text-ink focus:outline-none focus:border-volt"
              />
              <input
                type="text"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Short production notes"
                className="px-3 py-1.5 text-xs font-mono bg-panel border border-line text-ink focus:outline-none focus:border-volt"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-1.5 bg-volt text-void font-mono text-[10px] font-bold tracking-[0.18em] uppercase hover:bg-volt/90 cursor-pointer"
            >
              CREATE_AND_OPEN
            </button>
          </form>

          {/* Saved Server Projects */}
          <div className="space-y-2">
            <div className="font-mono text-[10px] font-semibold tracking-[0.18em] uppercase text-muted">
              STORED_PRODUCTIONS
            </div>
            <div className="divide-y divide-line border border-line bg-void">
              {projects.map((p) => {
                const isCurrent = p.id === currentProject.id;
                return (
                  <div key={p.id} className="p-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-ink truncate">
                        {p.name}{' '}
                        {isCurrent && (
                          <span className="font-mono text-[10px] text-volt tracking-widest uppercase ml-1.5">
                            [ACTIVE]
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] font-mono text-muted tabular-nums mt-0.5 uppercase">
                        {p.fps}FPS · {p.resolution} · {p.clipCount} CLIPS · {p.updatedAt.slice(0, 10)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onLoadProject(p.id);
                          onClose();
                        }}
                        className="px-3 py-1.5 font-mono text-[10px] tracking-[0.15em] uppercase bg-surface hover:border-volt/60 border border-line text-ink cursor-pointer"
                      >
                        LOAD
                      </button>
                      {projects.length > 1 && !isCurrent && (
                        <button
                          type="button"
                          onClick={() => onDeleteProject(p.id)}
                          aria-label={`Delete ${p.name}`}
                          className="p-1.5 text-muted hover:text-crimson cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
