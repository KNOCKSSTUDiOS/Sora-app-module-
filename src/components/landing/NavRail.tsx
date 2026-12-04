import { motion } from 'motion/react';
import { Home, LayoutGrid, Layers, Share2, Terminal, User, Zap, Server } from 'lucide-react';

export default function NavRail() {
  const navItems = [
    { id: 'hero', icon: <Home size={18} />, label: 'CORE' },
    { id: 'creator', icon: <User size={18} />, label: 'CREATOR' },
    { id: 'cluster', icon: <Server size={18} />, label: 'CLUSTER' },
    { id: 'schematic', icon: <LayoutGrid size={18} />, label: 'MODULES' },
    { id: 'pricing', icon: <Zap size={18} />, label: 'LICENSES' },
    { id: 'gallery', icon: <Layers size={18} />, label: 'OUTPUT' },
    { id: 'connection', icon: <Share2 size={18} />, label: 'PROTOCOL' },
  ];

  const scrollTo = (id: string) => {
    const el = document.getElementById(`section-${id}`);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <nav className="fixed left-0 top-0 h-screen w-16 md:w-20 border-r border-gunmetal/30 bg-void/80 backdrop-blur-sm z-50 flex flex-col items-center py-8 gap-12">
      <div className="text-volt glow-volt">
        <Terminal size={24} />
      </div>

      <div className="flex-1 flex flex-col gap-6 items-center justify-center">
        {navItems.map((item) => (
          <button
            key={item.id}
            onClick={() => scrollTo(item.id)}
            className="group relative p-3 text-steel hover:text-volt transition-colors"
          >
            {item.icon}
            <div className="absolute left-full ml-4 px-2 py-1 bg-lead border border-gunmetal text-[10px] text-mist font-mono tracking-widest opacity-0 scale-95 group-hover:opacity-100 group-hover:scale-100 transition-all pointer-events-none whitespace-nowrap z-50">
              {item.label}
            </div>
          </button>
        ))}
      </div>

      <div className="font-mono text-[10px] text-steel tracking-widest rotate-180 vertical-rl opacity-40">
        VER: 0.44.2026
      </div>
    </nav>
  );
}
