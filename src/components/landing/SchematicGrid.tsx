import { motion } from 'motion/react';
import { LayoutGrid, Command, Code2, Boxes } from 'lucide-react';

export default function SchematicGrid() {
  const modules = [
    {
      icon: <Command size={20} />,
      title: 'COMMAND_INTERFACE',
      desc: 'Central command for logic-based orchestration and render sequencing.',
      status: 'ACTIVE',
      code: '0x00FF44'
    },
    {
      icon: <Code2 size={20} />,
      title: 'VULKAN_CORE',
      desc: 'Low-overhead graphics kernel with direct GPU pipeline management.',
      status: 'OPTIMIZED',
      code: 'VK_EXT_01'
    },
    {
      icon: <Boxes size={20} />,
      title: 'GEO_SYNTH',
      desc: 'Procedural geometry generation and high-density vertex processing.',
      status: 'STABLE',
      code: 'GEO.MTX'
    },
    {
      icon: <LayoutGrid size={20} />,
      title: 'GRID_RENDER',
      desc: 'Tiled rendering architecture for parallelized output streaming.',
      status: 'ACTIVE',
      code: 'RENDER.L4'
    }
  ];

  return (
    <div id="section-schematic" className="px-4 md:px-11 py-12">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-[1px] bg-gunmetal/20 border border-gunmetal/20">
        {modules.map((module, i) => (
          <motion.div
            key={i}
            whileHover={{ backgroundColor: 'rgba(39, 39, 42, 0.4)' }}
            className="bg-void p-8 space-y-8 relative group transition-colors overflow-hidden"
          >
            {/* Hover Accent */}
            <div className="absolute top-0 left-0 w-[1px] h-0 group-hover:h-full bg-volt transition-all duration-500" />
            
            <div className="flex justify-between items-start">
              <div className="text-volt/60 group-hover:text-volt transition-colors">
                {module.icon}
              </div>
              <span className="font-mono text-[9px] text-steel tracking-widest">{module.code}</span>
            </div>

            <div className="space-y-2">
              <h3 className="font-mono text-[11px] text-mist tracking-[0.2em] uppercase">{module.title}</h3>
              <p className="text-[11px] text-steel leading-relaxed">{module.desc}</p>
            </div>

            <div className="flex items-center gap-2 pt-4">
              <div className="w-1.5 h-1.5 rounded-full bg-volt animate-pulse" />
              <span className="font-mono text-[8px] text-steel tracking-widest uppercase">{module.status}</span>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
