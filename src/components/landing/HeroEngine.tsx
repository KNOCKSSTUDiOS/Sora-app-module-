import { motion } from 'motion/react';
import { ChevronRight, Cpu } from 'lucide-react';

export default function HeroEngine() {
  return (
    <section id="section-hero" className="relative min-h-[90vh] flex flex-col justify-center px-4 md:px-11 pt-20">
      {/* Background Tech Element */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[80vw] h-[80vw] max-w-[600px] max-h-[600px] border border-gunmetal/20 rounded-full flex items-center justify-center -z-10">
        <div className="w-[80%] h-[80%] border border-gunmetal/30 rounded-full animate-[spin_20s_linear_infinity]" />
        <div className="absolute inset-0 bg-radial-gradient from-transparent to-void" />
      </div>

      <div className="space-y-8 max-w-4xl">
        <div className="space-y-1">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: -8 }}
            className="flex items-center gap-3"
          >
            <div className="w-12 h-[1px] bg-volt" />
            <span className="font-mono text-[9px] text-volt tracking-[0.6em] uppercase">HOLLYWOOD IMAGING CORE — SYS.044</span>
          </motion.div>
          <motion.h1 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1, duration: 0.8 }}
            className="text-6xl md:text-[120px] font-sans font-medium tracking-[-0.06em] leading-[0.85]"
          >
            CHRONOS<span className="text-volt">.</span>44
          </motion.h1>
          <motion.div 
             initial={{ opacity: 0 }}
             animate={{ opacity: 1 }}
             transition={{ delay: 0.3 }}
             className="pt-8 space-y-4"
          >
            <p className="text-lg md:text-xl text-mist font-mono tracking-tight max-w-2xl">
              HYPER-DIMENSIONAL RENDERING ENGINE & SCHEMATIC ORCHESTRATION PLATFORM.
            </p>
            <div className="flex gap-6 font-mono text-[9px] text-steel tracking-widest uppercase">
              <span>EST: 14MS</span>
              <span>BUFFER: 0x00FF44</span>
              <span>NODE: CHRONOS-44.STABLE</span>
            </div>
          </motion.div>
        </div>

        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="flex flex-wrap gap-4 pt-8"
        >
          <button className="group relative px-8 py-4 bg-volt text-void font-mono text-xs tracking-[0.2em] uppercase font-bold hover:bg-volt/90 transition-all flex items-center gap-2">
            Initialize Core
            <ChevronRight size={14} className="group-hover:translate-x-1 transition-transform" />
          </button>
          
          <button className="px-8 py-4 border border-gunmetal/50 text-mist font-mono text-xs tracking-[0.2em] uppercase hover:bg-gunmetal/20 transition-all flex items-center gap-2">
            View Schematics
            <Cpu size={14} />
          </button>
        </motion.div>
      </div>

      {/* Decorative Grid Lines */}
      <div className="absolute bottom-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-gunmetal/30 to-transparent" />
      <div className="absolute top-0 right-11 w-[1px] h-full bg-gradient-to-b from-transparent via-gunmetal/30 to-transparent hidden md:block" />
    </section>
  );
}
