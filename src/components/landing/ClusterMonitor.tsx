import { motion } from 'motion/react';
import { Server, Activity, Shield, Cpu, Network } from 'lucide-react';
import { useEffect, useState, ReactNode } from 'react';

interface ClusterStatus {
  name: string;
  status: string;
  nodeCount: number;
  version: string;
  workloadIdentity: boolean;
}

export default function ClusterMonitor() {
  const [status, setStatus] = useState<ClusterStatus | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/cluster/status')
      .then(res => res.json())
      .then(data => {
        setStatus(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="p-12 border border-gunmetal/30 animate-pulse bg-lead/10">
        <div className="h-4 w-48 bg-gunmetal/40 mb-4" />
        <div className="h-2 w-full bg-gunmetal/20" />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 px-4 md:px-11 py-12">
      {/* Main Status */}
      <div className="lg:col-span-2 border border-gunmetal/30 bg-lead/20 p-8 space-y-8 relative overflow-hidden">
        <div className="absolute top-0 right-0 p-4 font-mono text-[9px] text-steel opacity-30">
          GKE_ORCHESTRATION_LAYER
        </div>
        
        <div className="flex items-center gap-6">
          <div className={`p-4 border ${status?.status === 'RUNNING' || status?.status === 'SIMULATED' ? 'border-volt text-volt bg-volt/5' : 'border-red-500/50 text-red-500 bg-red-500/5'}`}>
            <Server size={32} />
          </div>
          <div className="space-y-1">
            <h3 className="text-xl font-sans font-medium tracking-tight uppercase">
              {status?.name || 'OFFLINE'}
            </h3>
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${status?.status === 'RUNNING' || status?.status === 'SIMULATED' ? 'bg-volt animate-pulse' : 'bg-red-500'}`} />
              <span className="font-mono text-[10px] text-steel tracking-widest">{status?.status || 'UNKNOWN'}</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-8 border-t border-gunmetal/20">
          <StatBox label="NODES" value={status?.nodeCount.toString() || '0'} icon={<Cpu size={12} />} />
          <StatBox label="VERSION" value={status?.version.split('-')[0] || 'N/A'} icon={<Activity size={12} />} />
          <StatBox label="IDENTITY" value={status?.workloadIdentity ? 'SECURE' : 'UNSET'} icon={<Shield size={12} />} />
          <StatBox label="REGION" value="US-W2" icon={<Network size={12} />} />
        </div>
      </div>

      {/* Network HUD Overlay */}
      <div className="border border-volt/20 bg-volt/5 p-8 flex flex-col justify-between">
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <span className="font-mono text-[10px] text-volt tracking-widest uppercase">Traffic Load</span>
            <span className="font-mono text-[10px] text-volt">1.2GB/S</span>
          </div>
          <div className="h-12 flex items-end gap-1">
            {[40, 70, 45, 90, 65, 80, 55, 75, 40, 60, 85, 50].map((h, i) => (
              <motion.div 
                key={i}
                initial={{ height: 0 }}
                animate={{ height: `${h}%` }}
                className="flex-1 bg-volt/40"
              />
            ))}
          </div>
        </div>
        <button className="w-full py-3 bg-volt text-void font-mono text-[9px] tracking-widest uppercase font-bold hover:bg-volt/90 transition-colors">
          Scale_Cluster
        </button>
      </div>
    </div>
  );
}

function StatBox({ label, value, icon }: { label: string, value: string, icon: ReactNode }) {
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-2 font-mono text-[8px] text-steel tracking-widest uppercase">
        {icon}
        {label}
      </div>
      <div className="font-mono text-sm text-mist tracking-tight truncate">
        {value}
      </div>
    </div>
  );
}
