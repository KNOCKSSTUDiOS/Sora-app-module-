import { Film, FolderOpen, Layers, Sliders, Terminal, Zap } from 'lucide-react';
import type { StudioWorkspaceTab } from './StudioTopBar';

interface ChronosNavRailProps {
  activeTab: StudioWorkspaceTab;
  activeJobCount: number;
  onSelectTab: (tab: StudioWorkspaceTab) => void;
  onOpenProjects: () => void;
}

export default function ChronosNavRail({
  activeTab,
  activeJobCount,
  onSelectTab,
  onOpenProjects,
}: ChronosNavRailProps) {
  const navItems: Array<{ id: StudioWorkspaceTab; label: string; icon: typeof Film }> = [
    { id: 'edit', label: 'TIMELINE', icon: Film },
    { id: 'vfx', label: 'VFX_STACK', icon: Layers },
    { id: 'audio', label: 'SYNTH_DSP', icon: Sliders },
    { id: 'export', label: 'RENDER_Q', icon: Zap },
  ];

  return (
    <aside
      aria-label="Studio Navigation Rail"
      className="hidden md:flex w-14 border-r border-line bg-void flex-col items-center py-5 justify-between shrink-0 z-30"
    >
      <button
        type="button"
        onClick={() => onSelectTab('edit')}
        title="KNOCKS STUDIO"
        className="text-volt glow-volt p-2 hover:bg-surface transition-colors cursor-pointer"
      >
        <Terminal size={19} />
      </button>

      <div className="flex flex-col items-center gap-3">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-label={item.label}
              className={`group relative p-2.5 border transition-colors cursor-pointer ${
                isActive
                  ? 'border-volt/60 bg-volt/10 text-volt'
                  : 'border-transparent text-muted hover:text-volt hover:border-line'
              }`}
            >
              <Icon size={16} />
              {item.id === 'export' && activeJobCount > 0 && (
                <span className="absolute top-1 right-1 w-1.5 h-1.5 bg-volt" />
              )}
              <div className="absolute left-full ml-3 px-2.5 py-1 bg-lead border border-line text-[10px] text-ink font-mono tracking-[0.2em] uppercase opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50">
                {item.label}
              </div>
            </button>
          );
        })}

        <div className="w-5 h-px bg-line my-1" />

        <button
          type="button"
          onClick={onOpenProjects}
          aria-label="PROJECTS"
          className="group relative p-2.5 border border-transparent text-muted hover:text-volt hover:border-line transition-colors cursor-pointer"
        >
          <FolderOpen size={16} />
          <div className="absolute left-full ml-3 px-2.5 py-1 bg-lead border border-line text-[10px] text-ink font-mono tracking-[0.2em] uppercase opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50">
            PROJECTS
          </div>
        </button>
      </div>

      <div className="font-mono text-[9px] text-muted tracking-[0.25em] rotate-180 vertical-rl opacity-60 select-none">
        VER: 4.40
      </div>
    </aside>
  );
}
