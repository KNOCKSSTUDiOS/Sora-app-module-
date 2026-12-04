import { motion, AnimatePresence } from 'motion/react';
import { useEffect, useState } from 'react';

interface SystemLoaderProps {
  onComplete: () => void;
}

export default function SystemLoader({ onComplete }: SystemLoaderProps) {
  const [progress, setProgress] = useState(0);
  const [logs, setLogs] = useState<string[]>([]);

  const systemLogs = [
    'INITIALIZING CHRONOS CORE...',
    'ALLOCATING BUFFER AT 0x00FF44...',
    'ESTABLISHING ENCRYPTED LINK...',
    'SYNCING SCHEMATICS...',
    'READY FOR INTERFACE MOUNT.',
  ];

  useEffect(() => {
    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval);
          setTimeout(onComplete, 500);
          return 100;
        }
        return prev + 1;
      });
    }, 20);

    const logInterval = setInterval(() => {
      setLogs((prev) => {
        if (prev.length >= systemLogs.length) {
          clearInterval(logInterval);
          return prev;
        }
        return [...prev, systemLogs[prev.length]];
      });
    }, 400);

    return () => {
      clearInterval(interval);
      clearInterval(logInterval);
    };
  }, [onComplete]);

  return (
    <motion.div
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] bg-void flex flex-col items-center justify-center p-8"
    >
      <div className="w-full max-w-md space-y-12">
        {/* Logo/Icon */}
        <motion.div
          animate={{ scale: [1, 1.05, 1], rotate: [0, 90, 180, 270, 360] }}
          transition={{ duration: 4, repeat: Infinity, ease: 'linear' }}
          className="mx-auto w-12 h-12 border border-volt/20 flex items-center justify-center"
        >
          <div className="w-4 h-4 bg-volt" />
        </motion.div>

        <div className="space-y-4">
          <div className="flex justify-between items-end">
            <div className="space-y-1">
              <span className="font-mono text-[10px] text-steel tracking-[0.2em] uppercase">Boot Sequence</span>
              <h2 className="font-mono text-xs text-mist tracking-widest">LOADING ENGINE_044</h2>
            </div>
            <span className="font-mono text-xl text-volt glow-volt">{progress}%</span>
          </div>

          <div className="h-1 w-full bg-gunmetal/20 relative overflow-hidden">
            <motion.div
              className="absolute inset-y-0 left-0 bg-volt"
              initial={{ width: 0 }}
              animate={{ width: `${progress}%` }}
            />
          </div>
        </div>

        <div className="space-y-2 max-h-32 overflow-hidden">
          <AnimatePresence>
            {logs.map((log, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                className="font-mono text-[8px] text-steel tracking-widest leading-relaxed"
              >
                <span className="text-volt mr-2">[*]</span> {log}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>

      <div className="absolute bottom-12 left-1/2 -translate-x-1/2 text-center space-y-2">
        <p className="font-mono text-[8px] text-steel/40 tracking-[0.5em] uppercase whitespace-nowrap">
          Hollywood Imaging Systems © 2026
        </p>
      </div>
    </motion.div>
  );
}
