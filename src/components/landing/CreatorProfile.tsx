import { ReactNode } from 'react';
import { motion } from 'motion/react';
import { User, ShieldCheck, Mail, Link as LinkIcon } from 'lucide-react';

export default function CreatorProfile() {
  return (
    <section id="section-creator" className="px-4 md:px-11 py-24 bg-lead/20 hairline-t">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
        <div className="space-y-8">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-[1px] bg-volt" />
              <span className="font-mono text-[10px] text-volt tracking-[0.4em] uppercase">The Architect</span>
            </div>
            <h2 className="text-5xl md:text-7xl font-sans font-medium tracking-tighter">
              KNOCKS<span className="text-volt">STUDiOS</span>
            </h2>
          </div>

          <div className="space-y-6 text-steel font-mono text-sm leading-relaxed max-w-xl">
            <p>
              KNOCKS (KNOCKTURNAL) is the Founder, Creative Director, and Technical Architect of 
              KNOCKSSTUDiOS. Blending world-building, engine architecture, and hands-on technical 
              improvisation, KNOCKS designs AI-powered cinematic systems.
            </p>
            <p>
              Through INFINITY-CORE-ENGINE, KNOCKS focuses on modular, scalable tools that let 
              creators build, animate, and deploy worlds across devices and platforms without 
              sacrificing style, control, or performance.
            </p>
          </div>

          <div className="flex flex-wrap gap-6 pt-4">
            <SocialBadge icon={<Mail size={14} />} label="CONTACT" value="GTamayo36@gmail.com" />
            <SocialBadge icon={<LinkIcon size={14} />} label="DOMAIN" value="hollywoodimaging.studio" />
          </div>
        </div>

        <div className="relative aspect-square max-w-md mx-auto group">
           {/* Visual Identity Representation */}
           <div className="absolute inset-0 border border-gunmetal/40 group-hover:border-volt/30 transition-colors duration-700" />
           <div className="absolute -inset-4 border border-gunmetal/20 -z-10 group-hover:rotate-6 transition-transform duration-1000" />
           
           <div className="absolute inset-0 flex items-center justify-center bg-void/40 backdrop-blur-sm overflow-hidden">
             <div className="text-[120px] font-sans font-black text-white/5 select-none rotate-12">
               KNOCKS
             </div>
             <div className="absolute inset-x-0 bottom-0 p-8 space-y-2">
                <div className="font-mono text-[10px] text-volt tracking-widest">VISUAL_ID: VERIFIED</div>
                <div className="text-xs text-steel uppercase tracking-widest bg-void/80 p-2 border-l-2 border-volt">
                  Tattoos / Mustache / Cross Pendant
                </div>
             </div>
           </div>
        </div>
      </div>
    </section>
  );
}

function SocialBadge({ icon, label, value }: { icon: ReactNode, label: string, value: string }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="font-mono text-[8px] text-steel tracking-widest uppercase">{label}</span>
      <div className="flex items-center gap-2 text-mist font-mono text-[11px] hover:text-volt transition-colors cursor-pointer capitalize">
        {icon}
        {value}
      </div>
    </div>
  );
}
