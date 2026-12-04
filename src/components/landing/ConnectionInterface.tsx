import { motion } from 'motion/react';
import { Send, Globe, Shield, Terminal as TerminalIcon, BarChart3, Database } from 'lucide-react';
import { useState, ReactNode, useEffect } from 'react';

interface Analytics {
  totalAssets: number;
  totalPipelines: number;
  activeCluster: boolean;
  uptime: string;
}

export default function ConnectionInterface() {
  const [terminalOutput, setTerminalOutput] = useState<string[]>([
    'Establishing secure protocol...',
    'Key negotiation complete.',
    'System ready for connection.',
    'ICE-V2 FLAGSHIP MODE ENGAGED.',
  ]);

  const [analytics, setAnalytics] = useState<Analytics | null>(null);

  useEffect(() => {
    fetch('/api/analytics/summary')
      .then(res => res.json())
      .then(setAnalytics)
      .catch(console.error);
  }, []);

  return (
    <div id="section-connection" className="px-4 md:px-11 py-12">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Terminal Section */}
        <div className="lg:col-span-2 bg-lead/50 border border-gunmetal/40 p-6 space-y-6 relative overflow-hidden backdrop-blur-md">
           <div className="flex justify-between items-center hairline-b pb-4">
              <div className="flex items-center gap-2">
                <TerminalIcon size={14} className="text-volt" />
                <span className="font-mono text-[10px] text-steel tracking-widest uppercase">Engine_Console_v2.0</span>
              </div>
              <div className="flex gap-1.5">
                <div className="w-2 h-2 rounded-full bg-gunmetal/50" />
                <div className="w-2 h-2 rounded-full bg-gunmetal/50" />
                <div className="w-2 h-2 rounded-full bg-volt/50" />
              </div>
           </div>

           <div className="font-mono text-[10px] space-y-2 min-h-[200px]">
              {terminalOutput.map((line, i) => (
                <div key={i} className="flex gap-3">
                  <span className="text-steel">[{new Date().getHours()}:{new Date().getMinutes()}]</span>
                  <span className="text-mist">{line}</span>
                </div>
              ))}
              <div className="flex gap-2 text-volt animate-pulse items-center">
                <span>&gt;</span>
                <span className="w-2 h-4 bg-volt" />
              </div>
           </div>
        </div>

        {/* Analytics Section */}
        <div className="space-y-4">
          <div className="p-6 border border-gunmetal/40 bg-lead/30 space-y-6">
            <div className="flex items-center gap-3 font-mono text-[10px] text-volt tracking-widest uppercase">
              <BarChart3 size={14} />
              Engine Analytics
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <div className="text-[9px] text-steel uppercase font-mono tracking-widest">Global Assets</div>
                <div className="text-2xl font-sans font-medium">{analytics?.totalAssets.toLocaleString() || '1,244'}</div>
              </div>
              <div className="space-y-1 text-right">
                <div className="text-[9px] text-steel uppercase font-mono tracking-widest">Active Pipelines</div>
                <div className="text-2xl font-sans font-medium">{analytics?.totalPipelines || '42'}</div>
              </div>
            </div>

            <div className="pt-4 border-t border-gunmetal/20 space-y-3">
              <div className="flex justify-between items-center font-mono text-[10px]">
                <span className="text-steel">UPTIME</span>
                <span className="text-mist font-bold">{analytics?.uptime || '99.99%'}</span>
              </div>
              <div className="flex justify-between items-center font-mono text-[10px]">
                <span className="text-steel">PROD_ENV</span>
                <span className="text-volt">VERIFIED</span>
              </div>
            </div>
          </div>

          <InfoCard 
            icon={<Shield size={18} />} 
            label="ENCRYPT_LEV" 
            value="AES_256_GCM" 
          />
          
          <div className="p-6 border border-volt/20 bg-volt/5 space-y-4">
            <h4 className="font-mono text-[10px] text-volt tracking-widest uppercase">Pipeline Access</h4>
            <p className="text-[11px] text-steel leading-relaxed">
              ICE-V2 supports direct GKE orchestration. Authenticate to sync your local environment with the production world-building pipeline.
            </p>
            <button className="w-full py-3 bg-volt text-void font-mono text-[9px] tracking-widest uppercase font-bold hover:opacity-90 transition-opacity">
              INITIALIZE_PRODUCTION_SYNC
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function InfoCard({ icon, label, value }: { icon: ReactNode, label: string, value: string }) {
  return (
    <div className="p-6 border border-gunmetal/30 bg-lead/30 flex items-center justify-between">
      <div className="flex items-center gap-4">
        <div className="text-steel">{icon}</div>
        <div className="space-y-0.5">
          <div className="font-mono text-[8px] text-steel tracking-widest uppercase">{label}</div>
          <div className="font-mono text-[11px] text-mist tracking-widest">{value}</div>
        </div>
      </div>
      <div className="w-1 h-8 bg-gunmetal/20" />
    </div>
  );
}
