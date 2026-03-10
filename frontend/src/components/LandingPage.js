import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Zap,
  Workflow,
  Activity,
  Database,
  Globe,
  Code,
  Sparkles,
  Cpu,
  Layers,
  Terminal,
  Hexagon,
  ChevronsRight,
} from 'lucide-react';

const LandingPage = () => {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const features = [
    {
      icon: Workflow,
      title: "Visual Workflow Builder",
      description: "Construct infinite automation logic using an unbounded drag-and-drop canvas.",
      color: "green"
    },
    {
      icon: Zap,
      title: "Extensive Integrations",
      description: "Natively integrated with Slack, Jira, PayPal, WhatsApp, YouTube, and more.",
      color: "emerald"
    },
    {
      icon: Database,
      title: "Data Isolation",
      description: "Secure per-user PostgreSQL schema and execution environment. Assured privacy.",
      color: "teal"
    },
    {
      icon: Code,
      title: "Flexible Logic",
      description: "Build robust workflows with If/Else routing, custom data mapping, and nested graphs.",
      color: "green"
    },
    {
      icon: Activity,
      title: "Comprehensive Dashboard",
      description: "Real-time execution stats and tracking. Monitor every state transition effortlessly.",
      color: "emerald"
    },
    {
      icon: Layers,
      title: "Advanced Scheduling",
      description: "Trigger workflows seamlessly via Cron jobs, Webhooks, or reactive Error handling.",
      color: "teal"
    }
  ];

  // Helper to get tailwind colors dynamically
  const getColorClasses = (color) => {
    const map = {
      green: "from-green-900/40 to-green-900/10 border-green-700/50 text-green-400 group-hover:border-green-500/80 shadow-green-900/20",
      emerald: "from-emerald-900/40 to-emerald-900/10 border-emerald-700/50 text-emerald-400 group-hover:border-emerald-500/80 shadow-emerald-900/20",
      teal: "from-teal-900/40 to-teal-900/10 border-teal-700/50 text-teal-400 group-hover:border-teal-500/80 shadow-teal-900/20",
    };
    return map[color] || map.green;
  };

  return (
    <div className="min-h-screen bg-black text-green-500 font-sans overflow-x-hidden selection:bg-green-500/30">

      {/* Tighter, More Intense Background Elements - Small Gradients */}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden flex items-center justify-center">
        <div className="absolute w-[300px] h-[200px] bg-green-600/15 blur-[100px] rounded-[100%] translate-y-[-30%] translate-x-[-20%] animate-pulse" style={{ animationDuration: '8s' }} />
        <div className="absolute w-[250px] h-[150px] bg-emerald-600/15 blur-[90px] rounded-[100%] translate-y-[30%] translate-x-[30%] animate-pulse" style={{ animationDuration: '10s' }} />
        <div className="absolute inset-0 bg-black bg-[radial-gradient(#22c55e0a_1px,transparent_1px)] [background-size:24px_24px] opacity-40 mix-blend-screen" />
      </div>

      {/* Ultra-Compact Glass Navbar */}
      <nav className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${scrolled ? 'bg-black/80 backdrop-blur-md border-b border-green-900/30 py-1' : 'bg-transparent py-2'}`}>
        <div className="max-w-6xl mx-auto px-6 flex items-center justify-between">

          {/* New Custom Logo */}
          <div className="flex items-center gap-2 group cursor-pointer">
            <div className="relative flex items-center justify-center w-6 h-6">
              <Hexagon className="absolute text-green-500 opacity-80 group-hover:scale-110 group-hover:rotate-90 transition-all duration-700" size={24} />
              <Hexagon className="absolute text-emerald-400 scale-[0.6] group-hover:-rotate-90 transition-all duration-700" size={24} />
              <div className="absolute w-1 h-1 bg-green-300 rounded-full group-hover:bg-green-100 transition-colors shadow-[0_0_8px_rgba(74,222,128,0.8)]" />
            </div>
            <span className="font-extrabold text-lg tracking-tight text-green-400 group-hover:text-transparent group-hover:bg-clip-text group-hover:bg-gradient-to-r group-hover:from-green-400 group-hover:to-emerald-300 transition-all">NodeFlow</span>
          </div>

          <div className="hidden md:flex items-center gap-6 bg-green-900/10 border border-green-800/20 px-4 py-1 rounded-full backdrop-blur-sm">
            <a href="#features" className="text-[10px] font-semibold text-green-600 hover:text-green-300 transition-colors tracking-wider uppercase">Features</a>
            <a href="#architecture" className="text-[10px] font-semibold text-green-600 hover:text-green-300 transition-colors tracking-wider uppercase">Architecture</a>
          </div>

          <div className="flex items-center gap-3">
            <Link to="/login" className="text-xs font-semibold text-green-600 hover:text-green-300 transition-colors px-2 py-1">Sign In</Link>
            <Link to="/register" className="relative px-3 py-1 bg-gradient-to-r from-green-600 to-emerald-700 rounded-md text-xs font-bold text-black transition-all hover:shadow-[0_0_15px_rgba(34,197,94,0.4)] hover:brightness-110 active:scale-95 flex items-center gap-1">
              Start Building <ChevronsRight size={12} />
            </Link>
          </div>
        </div>
      </nav>

      <main className="relative z-10 pt-24 pb-16">
        <div className="max-w-6xl mx-auto px-6">

          {/* Compact Hero Section */}
          <div className="flex flex-col md:flex-row items-center justify-between gap-12">

            {/* Left Content */}
            <div className="max-w-xl text-left space-y-5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-green-900/20 border border-green-800/30 backdrop-blur-sm">
                <span className="flex h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-[9px] font-bold tracking-widest text-green-500 uppercase">NodeFlow Engine v3.0</span>
              </div>

              <h1 className="text-4xl lg:text-6xl font-black tracking-tighter leading-[1.05] text-green-400">
                Build <span className="text-transparent bg-clip-text bg-gradient-to-br from-green-300 to-emerald-500">Backends</span><br />
                Visually.
              </h1>

              <p className="text-sm lg:text-base text-green-600 max-w-lg leading-relaxed font-light">
                Orchestrate complex AI workflows, integrate third-party APIs, and isolate user databases effortlessly. No code required.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link to="/register" className="px-5 py-2.5 bg-green-500 text-black rounded-lg font-bold hover:scale-105 transition-transform flex items-center gap-2 text-sm shadow-[0_0_15px_rgba(34,197,94,0.3)]">
                  Initialize Workspace <ArrowRight size={14} />
                </Link>
                <button className="px-5 py-2.5 bg-green-900/20 border border-green-800/40 hover:border-green-600/60 text-green-400 rounded-lg font-semibold transition-all flex items-center gap-2 text-sm backdrop-blur-sm">
                  <Terminal size={14} className="text-green-500" /> Read Docs
                </button>
              </div>
            </div>

            {/* Right Visual: Compact Fake Canvas */}
            <div className="w-full md:w-[460px] h-[340px] relative rounded-xl border border-green-900/40 bg-[#000000] shadow-[0_0_30px_rgba(34,197,94,0.05)] overflow-hidden group">
              {/* Canvas grid pattern */}
              <div className="absolute inset-0 bg-[radial-gradient(#22c55e1a_1px,transparent_1px)] [background-size:16px_16px]" />

              {/* Header strip */}
              <div className="absolute top-0 w-full h-7 bg-black/80 border-b border-green-900/30 flex items-center px-4 gap-1.5 backdrop-blur-md">
                <div className="w-2 h-2 rounded-full bg-red-900" />
                <div className="w-2 h-2 rounded-full bg-yellow-900" />
                <div className="w-2 h-2 rounded-full bg-green-600 shadow-[0_0_5px_rgba(34,197,94,0.6)]" />
                <div className="w-px h-3 bg-green-900/50 ml-2" />
                <span className="text-[10px] font-mono text-green-700 ml-2">main.flow</span>
              </div>

              {/* Nodes */}
              <div className="absolute top-14 left-6 w-40 bg-black/80 backdrop-blur-xl border border-green-800/40 rounded-lg p-2.5 shadow-[0_8px_32px_rgba(0,0,0,0.8)] transition-transform group-hover:-translate-y-1">
                <div className="flex items-center gap-2 mb-2">
                  <div className="p-1.5 bg-green-900/40 rounded-md"><Globe size={12} className="text-green-400" /></div>
                  <div className="text-[10px] font-bold text-green-300">Webhook</div>
                </div>
                <div className="h-1 w-full bg-green-900/30 rounded-full mb-1" />
                <div className="h-1 w-2/3 bg-green-900/30 rounded-full" />
                <div className="absolute top-1/2 -right-1 w-2 h-2 bg-green-500 rounded-full ring-2 ring-black" />
              </div>

              {/* SVG Connection */}
              <svg className="absolute inset-0 w-full h-full pointer-events-none">
                <path d="M 180 85 C 250 85, 250 170, 290 170" fill="none" stroke="url(#lineGrad)" strokeWidth="2" className="animate-dash" strokeDasharray="6 6" />
                <defs>
                  <linearGradient id="lineGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#22c55e" />
                    <stop offset="100%" stopColor="#10b981" />
                  </linearGradient>
                </defs>
              </svg>

              <div className="absolute top-[145px] left-[290px] w-36 bg-black/80 backdrop-blur-xl border border-green-800/40 rounded-lg p-2.5 shadow-[0_8px_32px_rgba(0,0,0,0.8)] transition-transform group-hover:translate-y-1">
                <div className="absolute top-1/2 -left-1 w-2 h-2 bg-emerald-500 rounded-full ring-2 ring-black" />
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 bg-emerald-900/40 rounded-md"><Code size={12} className="text-emerald-400" /></div>
                    <div className="text-[10px] font-bold text-green-300">Slack Node</div>
                  </div>
                </div>
                <div className="p-1.5 bg-green-950/30 rounded-md border border-green-900/30 font-mono text-[8px] text-green-600">
                  sent: <span className="text-emerald-400">true</span><br />
                  latency: <span className="text-green-400">45ms</span>
                </div>
              </div>

              {/* Edge glow */}
              <div className="absolute inset-0 bg-gradient-to-t from-green-900/5 to-transparent pointer-events-none" />
            </div>

          </div>
        </div>
      </main>

      {/* Trusted By - More Compact */}
      <section className="py-6 border-y border-green-900/20 bg-black">
        <div className="max-w-5xl mx-auto px-6 flex flex-col items-center">
          <p className="text-[9px] font-bold text-green-800 uppercase tracking-widest mb-3">Powering Infrastructure For</p>
          <div className="flex flex-wrap justify-center items-center gap-8 md:gap-16 opacity-40 text-green-600 cursor-default">
            <div className="text-base font-black tracking-tighter">ACME</div>
            <div className="text-base font-serif italic font-bold">StarkTech</div>
            <div className="text-base font-mono">WEYLAND</div>
            <div className="text-base font-black uppercase tracking-widest">InGen</div>
            <div className="text-base font-bold flex items-center gap-1"><Zap size={14} />Volt</div>
          </div>
        </div>
      </section>

      {/* Dense Features Grid */}
      <section id="features" className="py-16 relative">
        <div className="max-w-6xl mx-auto px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-6">
            <div>
              <h2 className="text-3xl md:text-4xl font-black tracking-tight text-green-400 leading-tight">
                Architectural <br /> Supremacy.
              </h2>
            </div>
            <p className="text-xs text-green-600 max-w-sm font-light">
              Construct infinitely scalable systems with native integrations for your entire stack.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {features.map((feature, i) => (
              <div
                key={i}
                className={`group relative bg-gradient-to-br ${getColorClasses(feature.color)} bg-black p-5 rounded-xl shadow-lg transition-all duration-300 hover:bg-green-950/20 hover:-translate-y-1`}
              >
                <div className="flex items-center gap-3 mb-3">
                  <div className={`p-2 rounded-lg bg-black/50 border border-green-800/30 shadow-inner`}>
                    <feature.icon size={16} className="drop-shadow-[0_0_5px_currentColor]" />
                  </div>
                  <h3 className="text-sm font-bold tracking-tight text-green-300 group-hover:text-green-400 transition-colors">
                    {feature.title}
                  </h3>
                </div>
                <p className="text-[11px] text-green-600/80 leading-relaxed font-light">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer / CTA - Ultra Compact */}
      <footer className="border-t border-green-900/20 bg-[#000000] py-8 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-t from-green-900/5 to-transparent pointer-events-none" />
        <div className="max-w-6xl mx-auto px-6 relative z-10 flex flex-col md:flex-row items-center justify-between gap-6">

          <div className="flex items-center gap-2">
            <Hexagon size={20} className="text-green-500" />
            <span className="font-extrabold text-base tracking-tight text-green-500">NodeFlow</span>
          </div>

          <div className="text-center md:text-left">
            <p className="text-sm font-bold text-green-400 mb-1">Ready to ascend?</p>
            <p className="text-[10px] text-green-700 font-medium">Build the future of backend logic.</p>
          </div>

          <Link to="/register" className="px-5 py-2 bg-green-500 text-black rounded-md text-xs font-bold hover:bg-green-400 transition-colors flex items-center gap-2 shadow-[0_0_10px_rgba(34,197,94,0.2)]">
            Start Free <ArrowRight size={12} />
          </Link>

        </div>
      </footer>

    </div>
  );
};

export default LandingPage;
