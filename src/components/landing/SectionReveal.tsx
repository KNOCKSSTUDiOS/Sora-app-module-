import { motion } from 'motion/react';
import { ReactNode } from 'react';

interface SectionRevealProps {
  children: ReactNode;
  variant?: 'default' | 'shutter' | 'ascend' | 'terminal';
}

export default function SectionReveal({ children, variant = 'default' }: SectionRevealProps) {
  const variants = {
    default: {
      hidden: { opacity: 0, y: 20 },
      visible: { opacity: 1, y: 0 },
    },
    shutter: {
      hidden: { opacity: 0, scaleY: 0, transformOrigin: 'top' },
      visible: { opacity: 1, scaleY: 1 },
    },
    ascend: {
      hidden: { opacity: 0, y: 100 },
      visible: { opacity: 1, y: 0 },
    },
    terminal: {
      hidden: { opacity: 0, height: 0 },
      visible: { opacity: 1, height: 'auto' },
    },
  };

  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: '-100px' }}
      transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
      variants={variants[variant]}
    >
      {children}
    </motion.div>
  );
}
