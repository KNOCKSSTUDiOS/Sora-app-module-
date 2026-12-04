import { ReactNode } from 'react';
import { motion } from 'motion/react';
import { Cpu, Zap, Activity, Box } from 'lucide-react';

export default function PeripheralHUD() {
  return (
    <div className="fixed inset-0 pointer-events-none z-40 overflow-hidden">
      {/* Corner Brackets */}
      <div className="absolute top-8 left-8 w-12 h-12 border-t border-l border-gunmetal/40" />
      <div className="absolute top-8 right-8 w-12 h-12 border-t border-r border-gunmetal/40" />
      <div className="absolute bottom-8 left-8 w-12 h-12 border-b border-l border-gunmetal/40" />
      <div className="absolute bottom-8 right-8 w-12 h-12 border-b border-r border-gunmetal/40" />

      {/* Side HUD Elements */}
      <div className="absolute left-8 top-1/2 -translate-y-1/2 flex flex-col gap-8 items-center">
        <HUDIcon icon={<Activity size={14} />} label="SYST.ACT" active />
        <HUDIcon icon={<Cpu size={14} />} label="PROC.04" />
        <HUDIcon icon={<Box size={14} />} label="BUFF.32" />
        <div className="h-32 w-[1px] bg-gunmetal/30" />
      </div>

      <div className="absolute right-8 top-1/2 -translate-y-1/2 flex flex-col gap-8 items-center text-right">
        <div className="font-mono text-[10px] text-steel tracking-widest vertical-rl rotate-180">
          ENGINE STATE: <span className="text-volt">STABLE</span>
        </div>
        <div className="h-32 w-[1px] bg-gunmetal/30" />
        <HUDIcon icon={<Zap size={14} />} label="VOLT.LIM" />
      </div>

      {/* Bottom Status Bar */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-12 font-mono text-[9px] text-steel tracking-[0.4em] uppercase">
        <div className="flex items-center gap-2">
          <div className="w-1.5 h-1.5 bg-volt/40 rounded-full animate-pulse" />
          CONNECTION SECURE
        </div>
        <div className="w-12 h-[1px] bg-gunmetal/30" />
        <div>LATENCY: 14MS</div>
        <div className="w-12 h-[1px] bg-gunmetal/30" />
        <div>NODE: US-W2.CHRONOS</div>
      </div>
    </div>
  );
}

function HUDIcon({ icon, label, active = false }: { icon: ReactNode; label: string; active?: boolean }) {
  return (
    <div className="flex flex-col items-center gap-2 group pointer-events-auto cursor-help">
      <div className={`p-2 border transition-colors ${active ? 'border-volt/40 text-volt bg-volt/5' : 'border-gunmetal/30 text-steel hover:border-steel/50'}`}>
        {icon}
      </div>
      <span className="font-mono text-[8px] tracking-widest text-steel/60 hidden md:block uppercase">{label}</span>
    </div>
  );
}
