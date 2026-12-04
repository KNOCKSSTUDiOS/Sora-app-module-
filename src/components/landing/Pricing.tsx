import { motion } from 'motion/react';
import { Check, Zap, Crown } from 'lucide-react';

export default function Pricing() {
  const plans = [
    {
      name: 'MODULE_DEV',
      price: '$0',
      desc: 'For independent creators building modular assets.',
      features: ['Access to core engine', 'Community support', 'Basic rendering'],
      icon: <Zap size={18} className="text-volt" />
    },
    {
      name: 'STUDIO_PRO',
      price: '$44',
      desc: 'Cinematic-grade production tools and AI orchestration.',
      features: ['Pritify AI workflows', 'High-density vertex processing', 'Custom Vulkan pipelines', 'Priority rendering'],
      icon: <Crown size={18} className="text-volt" />,
      featured: true
    }
  ];

  const handleCheckout = async (tier: string) => {
    try {
      const response = await fetch('/api/billing/checkout', { 
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tier, email: 'GTamayo36@gmail.com' })
      });
      const data = await response.json();
      if (data.url && data.url !== '#') {
        window.location.href = data.url;
      } else {
        alert(data.message || 'Checkout session initialized (Simulated)');
      }
    } catch (err) {
      console.error('Checkout failed:', err);
    }
  };

  return (
    <section className="px-4 md:px-11 py-24">
      <div className="text-center space-y-4 mb-16">
        <span className="font-mono text-[10px] text-volt tracking-[0.6em] uppercase underline underline-offset-8">LICENSE_ACCESS</span>
        <h2 className="text-4xl md:text-6xl font-sans font-medium tracking-tighter">SELECT PROTOCOL</h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-5xl mx-auto">
        {plans.map((plan, i) => (
          <div 
            key={i} 
            className={`p-10 border transition-all duration-500 flex flex-col justify-between ${plan.featured ? 'border-volt bg-volt/5 scale-105 z-10' : 'border-gunmetal/40 bg-lead/20 hover:border-steel/50'}`}
          >
            <div className="space-y-8">
              <div className="flex justify-between items-start">
                <div className="p-3 bg-void/50 border border-gunmetal/40">
                  {plan.icon}
                </div>
                <div className="text-right">
                  <div className="font-mono text-xs text-steel tracking-widest uppercase">{plan.name}</div>
                  <div className="text-3xl font-sans font-bold flex items-end justify-end gap-1">
                    {plan.price} <span className="text-[10px] text-steel font-mono mb-1">/MON</span>
                  </div>
                </div>
              </div>

              <p className="text-[11px] text-steel font-mono leading-relaxed">{plan.desc}</p>

              <div className="space-y-3">
                {plan.features.map((f, j) => (
                  <div key={j} className="flex gap-3 items-center text-[10px] text-mist font-mono tracking-wide">
                    <Check size={10} className="text-volt" />
                    {f}
                  </div>
                ))}
              </div>
            </div>

            <button 
              onClick={() => handleCheckout(plan.name === 'STUDIO_PRO' ? 'pro' : 'free')}
              className={`w-full py-4 mt-12 font-mono text-xs tracking-[0.3em] uppercase font-bold transition-all ${plan.featured ? 'bg-volt text-void hover:opacity-90' : 'bg-gunmetal/20 text-mist border border-gunmetal/50 hover:bg-gunmetal/30'}`}
            >
              INITIALIZE_{plan.featured ? 'PRO' : 'DEV'}
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
