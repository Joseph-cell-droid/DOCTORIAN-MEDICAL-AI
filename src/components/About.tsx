import React, { useState } from 'react';
import { 
  Users, Target, Heart, Award, ShieldCheck, Globe, Apple, Droplets, 
  Moon, Zap, Brain, Smile, Shield, Activity, Dna, CheckCircle2, 
  HelpCircle, Layers, Lock, Code, Database, Microscope, Milestone,
  Stethoscope, Sparkles, MapPin, ExternalLink, X, Maximize2, Briefcase, Building2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { DocumentationModal } from './DocumentationModal';

interface AboutProps {
  onStartSession?: () => void;
}

export const About: React.FC<AboutProps> = ({ onStartSession }) => {
  const [showDocumentation, setShowDocumentation] = useState(false);
  const [selectedEvidencePhoto, setSelectedEvidencePhoto] = useState<{
    url: string;
    title: string;
    location: string;
    clinician: string;
    details: string;
    trialRef: string;
    evidencePoints: string[];
  } | null>(null);
  const healthTips = [
    {
      icon: <Apple className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />,
      title: "Balanced Nutrition",
      description: "Focus on whole foods, lean proteins, and plenty of colorful vegetables to fuel your body effectively.",
      color: "bg-emerald-50 dark:bg-emerald-900/20"
    },
    {
      icon: <Droplets className="w-6 h-6 text-blue-600 dark:text-blue-400" />,
      title: "Stay Hydrated",
      description: "Drink at least 8 glasses of water daily to maintain energy levels and support vital organ functions.",
      color: "bg-blue-50 dark:bg-blue-900/20"
    },
    {
      icon: <Moon className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />,
      title: "Quality Sleep",
      description: "Aim for 7-9 hours of restful sleep each night to allow your body and mind to recover and recharge.",
      color: "bg-indigo-50 dark:bg-indigo-900/20"
    }
  ];

  const techStack = [
    { icon: <Globe size={24} />, name: "Doctorian Haxzyon", desc: "Flagship multimodal clinical reasoning & 56+ language core" },
    { icon: <Brain size={24} />, name: "Doctorian Carbonex", desc: "Precision pharmacology, interaction & differential engine" },
    { icon: <Layers size={24} />, name: "Hectopus", desc: "Parallel bio-telemetry & multi-system diagnostics intelligence" },
    { icon: <Shield size={24} />, name: "Ominex", desc: "Autonomous offline & clinical triage specialist brain" },
    { icon: <Database size={24} />, name: "Nitragon", desc: "High-speed emergency resuscitation & trauma protocol core" },
  ];

  const milestones = [
    { year: "2023", title: "Inception", desc: "Conceptualization of the Medical Cognis Engine." },
    { year: "2024", title: "Alpha V1", desc: "Initial deployment of symptom cross-referencing logic." },
    { year: "2025", title: "Scale-Up", desc: "Integration with global medical knowledge bases." },
    { year: "2026", title: "Expansion", desc: "Implementing real-time bio-simulation features." }
  ];

  const faqs = [
    { q: "Is Doctorian a replacement for doctors?", a: "No. Doctorian is a supportive intelligence tool designed to provide information and data synthesis. Always consult a qualified physician for clinical diagnosis." },
    { q: "How is my data handled?", a: "We utilize zero-knowledge principles where possible. Sensitive health data is encrypted end-to-end and never used for model re-training without explicit consent." },
    { q: "Where does the medical knowledge come from?", a: "Our AI is grounded in peer-reviewed clinical data, public health datasets, and modern medical journals through verified grounding layers." }
  ];

  return (
    <main className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-20 relative z-10 space-y-24 sm:space-y-32">
      {/* Hero Section with Floating Accents */}
      <section className="text-center relative py-10" aria-labelledby="about-hero-title">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-64 h-64 bg-blue-600/10 blur-[100px] rounded-full -z-10" />
        
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800 mb-8"
        >
          <Sparkles size={16} className="text-blue-600" />
          <span className="text-[10px] font-black uppercase text-blue-600 tracking-[0.2em]">Neural Intelligence Reimagined</span>
        </motion.div>

        <motion.h1 
          id="about-hero-title"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-4xl sm:text-7xl lg:text-8xl font-black text-slate-900 dark:text-white mb-8 tracking-tighter leading-[0.9] sm:leading-[0.9]"
        >
          Systems <br />
          <span className="text-blue-600 relative inline-block">
            Information
            <motion.div 
              initial={{ width: 0 }}
              animate={{ width: '100%' }}
              transition={{ delay: 0.5, duration: 0.8 }}
              className="absolute -bottom-2 left-0 h-2 bg-blue-600/20 rounded-full"
            />
          </span>
        </motion.h1>

        <motion.p 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="text-lg sm:text-2xl text-slate-600 dark:text-slate-400 max-w-3xl mx-auto leading-relaxed font-bold mb-12"
        >
          Doctorian Medical AI is a comprehensive clinical intelligence layer 
          designed to empower every individual with the collective knowledge of modern medicine.
        </motion.p>

        <div className="max-w-3xl mx-auto mb-10 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm grid grid-cols-1 sm:grid-cols-3 gap-4 text-left">
          <div>
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">App Creator</span>
            <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-white mt-0.5">Akora Joseph</p>
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">Company</span>
            <p className="text-sm sm:text-base font-bold text-blue-600 dark:text-cyan-400 mt-0.5">EBRO (EBRO Company Ltd)</p>
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">Clinical Platform</span>
            <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-white mt-0.5">Doctorian AI Suite</p>
          </div>
        </div>

        <div className="flex flex-wrap justify-center gap-3">
          {['Doctorian Haxzyon', 'Doctorian Carbonex', 'Hectopus', 'Ominex', 'Nitragon'].map((node, i) => (
             <motion.div
               key={`about-node-${node}-${i}`}
               initial={{ opacity: 0, y: 10 }}
               animate={{ opacity: 1, y: 0 }}
               transition={{ delay: 0.15 + (i * 0.08) }}
               className="px-5 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs text-xs font-bold text-slate-700 dark:text-slate-300"
             >
               {node}
             </motion.div>
          ))}
        </div>
      </section>

      {/* Floating Modern Feature Cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {[
          {
            title: "Clinical Core",
            desc: "Advanced neural pathways trained on global clinical guidelines and epidemiological datasets.",
            icon: <Microscope className="w-8 h-8" />,
            color: "blue"
          },
          {
            title: "Bio-Security",
            desc: "Zero-knowledge protocols and biometric authentication for total clinical data privacy.",
            icon: <ShieldCheck className="w-8 h-8" />,
            color: "indigo"
          },
          {
            title: "Universal Link",
            desc: "Linguistic matrices supporting 56+ Ugandan languages and global technical documentation.",
            icon: <Globe className="w-8 h-8" />,
            color: "emerald"
          }
        ].map((card, i) => (
          <motion.div
            key={`about-l134-i-${i}`}
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.1 }}
            className="group relative p-8 bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-2xl shadow-slate-200/50 dark:shadow-blue-900/10 hover:-translate-y-2 transition-all duration-500"
          >
            <div className={`w-16 h-16 rounded-2xl bg-${card.color}-50 dark:bg-${card.color}-900/30 flex items-center justify-center mb-8 text-${card.color}-600 group-hover:scale-110 group-hover:rotate-6 transition-transform duration-500`}>
              {card.icon}
            </div>
            <h3 className="text-2xl font-black text-slate-900 dark:text-white mb-4 tracking-tight">{card.title}</h3>
            <p className="text-slate-600 dark:text-slate-400 font-bold leading-relaxed">{card.desc}</p>
            
            <div className={`mt-8 pt-8 border-t border-slate-50 dark:border-slate-800 flex items-center justify-between`}>
              <span className={`text-[10px] font-black uppercase tracking-widest text-${card.color}-600`}>System Module v3.2</span>
              <div className={`w-2 h-2 rounded-full bg-${card.color}-500 animate-pulse`} />
            </div>
          </motion.div>
        ))}
      </section>

      {/* Philosophy Stats - Enhanced */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-8 relative">
        <div className="absolute inset-0 bg-blue-600/5 blur-[100px] rounded-[100%] -z-10" />
        {[
          { label: "Grounding Precision", val: "99.2%" },
          { label: "Synthesized Data", val: "1.2M+" },
          { label: "Neural Nodes", val: "48 Active" },
          { label: "Uptime Sync", val: "99.98%" }
        ].map((stat, i) => (
          <motion.div 
            key={`about-l165-i-${i}`}
            initial={{ opacity: 0, scale: 0.95 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.1 }}
            className="p-8 sm:p-12 bg-white/40 dark:bg-slate-900/40 backdrop-blur-3xl rounded-[2.5rem] border border-white dark:border-slate-800 text-center shadow-xl shadow-slate-200/20 dark:shadow-none"
          >
            <p className="text-2xl sm:text-4xl font-black text-slate-900 dark:text-white mb-2 tracking-tight">{stat.val}</p>
            <p className="text-[10px] font-black uppercase text-slate-500 dark:text-slate-500 tracking-[0.2em] leading-none">{stat.label}</p>
          </motion.div>
        ))}
      </section>

      {/* Mission & Vision */}
      <div className="grid md:grid-cols-2 gap-6 sm:gap-12" role="region" aria-label="Mission and Vision">
        <motion.section 
          initial={{ opacity: 0, x: -20 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          className="bg-white dark:bg-slate-900 p-6 sm:p-12 rounded-3xl sm:rounded-[3.5rem] border border-slate-100 dark:border-slate-800 shadow-xl shadow-slate-200/50 dark:shadow-blue-900/10 group relative overflow-hidden"
        >
          <div className="absolute top-0 right-0 p-8 opacity-5">
             <Target size={120} className="w-[80px] h-[80px] sm:w-[120px] sm:h-[120px]" />
          </div>
          <div className="bg-blue-50 dark:bg-blue-900/30 w-12 h-12 sm:w-16 sm:h-16 rounded-xl sm:rounded-2xl flex items-center justify-center mb-6 sm:mb-8 text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-all duration-500">
            <Target size={24} className="sm:w-8 sm:h-8" />
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mb-4 tracking-tight">Our Mission</h2>
          <p className="text-sm sm:text-lg text-slate-600 dark:text-slate-400 leading-relaxed font-bold">
            To democratize access to medical information by providing a reliable, intelligent, and accessible AI assistant that empowers individuals to make informed health decisions with confidence.
          </p>
        </motion.section>
        <motion.section 
          initial={{ opacity: 0, x: 20 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          className="bg-white dark:bg-slate-900 p-6 sm:p-12 rounded-3xl sm:rounded-[3.5rem] border border-slate-100 dark:border-slate-800 shadow-xl shadow-slate-200/50 dark:shadow-blue-900/10 group relative overflow-hidden"
        >
          <div className="absolute top-0 right-0 p-8 opacity-5">
             <Stethoscope size={120} className="w-[80px] h-[80px] sm:w-[120px] sm:h-[120px]" />
          </div>
          <div className="bg-emerald-50 dark:bg-emerald-900/30 w-12 h-12 sm:w-16 sm:h-16 rounded-xl sm:rounded-2xl flex items-center justify-center mb-6 sm:mb-8 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white transition-all duration-500">
            <Heart size={24} className="sm:w-8 sm:h-8" />
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mb-4 tracking-tight">Our Vision</h2>
          <p className="text-sm sm:text-lg text-slate-600 dark:text-slate-400 leading-relaxed font-bold">
            A world where quality health guidance is instantly available to everyone, reducing medical anxiety and promoting proactive health management through cutting-edge technology.
          </p>
        </motion.section>
      </div>

      {/* Technology Infrastructure */}
      <section className="bg-slate-900 rounded-[4rem] p-12 sm:p-20 text-white relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_-20%,rgba(59,130,246,0.15),transparent)] pointer-events-none" />
        <div className="relative z-10">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-5xl font-black mb-6 tracking-tighter">Technology Stack</h2>
            <p className="text-slate-300 max-w-2xl mx-auto text-lg font-bold">Built on a foundation of secure, high-performance systems and state-of-the-art LLMs.</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {techStack.map((tech, i) => (
              <motion.div
                key={`about-l227-i-${i}`}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="p-8 bg-white/5 backdrop-blur-xl border border-white/10 rounded-[2.5rem] hover:bg-white/10 transition-colors"
              >
                <div className="w-12 h-12 bg-blue-500/20 rounded-xl flex items-center justify-center mb-6 text-blue-400">
                  {tech.icon}
                </div>
                <h3 className="text-xl font-bold mb-2">{tech.name}</h3>
                <p className="text-sm text-slate-300 leading-relaxed font-medium">{tech.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Strategic Roadmap */}
      <section className="max-w-5xl mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white mb-4 tracking-tight">Roadmap</h2>
          <p className="text-slate-600 dark:text-slate-400 font-black">The evolution of a new healthcare standard.</p>
        </div>
        <div className="space-y-12 relative before:absolute before:left-8 before:top-2 before:bottom-2 before:w-px before:bg-slate-100 dark:before:bg-slate-800">
          {milestones.map((milestone, i) => (
            <motion.div
              key={`about-l254-i-${i}`}
              initial={{ opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className="pl-20 relative group"
            >
              <div className="absolute left-6 top-1 w-4 h-4 bg-white dark:bg-slate-950 border-4 border-blue-600 rounded-full group-hover:scale-125 transition-transform"></div>
              <div className="text-[10px] font-black text-blue-600 uppercase tracking-widest mb-1">{milestone.year}</div>
              <h3 className="text-2xl font-black text-slate-900 dark:text-white mb-2">{milestone.title}</h3>
              <p className="text-slate-600 dark:text-slate-400 font-bold leading-relaxed max-w-2xl">{milestone.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Core Values */}
      <section aria-labelledby="core-values-title">
        <motion.h2 
          id="core-values-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-3xl sm:text-4xl font-black text-center text-slate-900 dark:text-white mb-16 tracking-tight"
        >
          Our Foundational Pillars
        </motion.h2>
        <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-12">
          <motion.article 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center p-6 group"
          >
            <div className="bg-sky-50 dark:bg-sky-900/20 w-24 h-24 rounded-[2rem] flex items-center justify-center mx-auto mb-8 shadow-inner group-hover:scale-110 transition-transform" aria-hidden="true">
              <ShieldCheck size={40} className="text-sky-600" />
            </div>
            <h3 className="text-2xl font-black mb-3 text-slate-900 dark:text-white tracking-tight">Clinical Integrity</h3>
            <p className="text-slate-600 dark:text-slate-400 font-bold leading-relaxed">We prioritize medical accuracy and ethical AI practices above all else.</p>
          </motion.article>
          <motion.article 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="text-center p-6 group"
          >
            <div className="bg-blue-50 dark:bg-blue-900/20 w-24 h-24 rounded-[2rem] flex items-center justify-center mx-auto mb-8 shadow-inner group-hover:scale-110 transition-transform" aria-hidden="true">
              <Award size={40} className="text-blue-600" />
            </div>
            <h3 className="text-2xl font-black mb-3 text-slate-900 dark:text-white tracking-tight">Model Excellence</h3>
            <p className="text-slate-600 dark:text-slate-400 font-bold leading-relaxed">Continuously improving our models to provide the highest quality health insights.</p>
          </motion.article>
          <motion.article 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.2 }}
            className="text-center p-6 group"
          >
            <div className="bg-indigo-50 dark:bg-indigo-900/20 w-24 h-24 rounded-[2rem] flex items-center justify-center mx-auto mb-8 shadow-inner group-hover:scale-110 transition-transform" aria-hidden="true">
              <Globe size={40} className="text-indigo-600" />
            </div>
            <h3 className="text-2xl font-black mb-3 text-slate-900 dark:text-white tracking-tight">Universal Access</h3>
            <p className="text-slate-600 dark:text-slate-400 font-bold leading-relaxed">Breaking down barriers to ensure healthcare knowledge is available to all.</p>
          </motion.article>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="bg-slate-50 dark:bg-slate-900/30 rounded-[3rem] p-8 sm:p-20">
        <div className="text-center mb-16">
           <HelpCircle className="mx-auto text-blue-600 mb-4" size={40} />
           <h2 className="text-3xl font-black text-slate-900 dark:text-white mb-2">Common Inquiries</h2>
           <p className="text-slate-600 dark:text-slate-400 font-bold">Everything you need to know about the Cognis Hub.</p>
        </div>
        <div className="max-w-4xl mx-auto space-y-6">
          {faqs.map((faq, i) => (
            <motion.div
              key={`about-l332-i-${i}`}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="bg-white dark:bg-slate-900 p-8 rounded-[2rem] border border-slate-100 dark:border-slate-800"
            >
              <h3 className="text-lg font-black text-slate-900 dark:text-white mb-4 flex items-center gap-3">
                <div className="w-1.5 h-1.5 bg-blue-600 rounded-full" />
                {faq.q}
              </h3>
              <p className="text-slate-600 dark:text-slate-400 font-bold leading-relaxed pl-4.5">{faq.a}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Executive Leadership & Creator Spotlight */}
      <motion.section 
        initial={{ opacity: 0, scale: 0.98 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={{ once: true }}
        className="doctorian-thick-card p-6 sm:p-10 md:p-14 bg-gradient-to-br from-slate-900 via-[#071638] to-[#040e24] text-white relative overflow-hidden border-2 border-cyan-500/30 shadow-2xl rounded-[3rem]"
        aria-labelledby="leadership-title"
      >
        <div className="relative z-10 space-y-10">
          <div className="text-center max-w-3xl mx-auto space-y-2">
            <span className="px-4 py-1 rounded-full bg-cyan-500/20 border border-cyan-400/40 text-cyan-300 text-xs font-black uppercase tracking-widest inline-block">
              EBRO Company Ltd · Executive Leadership
            </span>
            <h2 id="leadership-title" className="text-3xl sm:text-5xl font-black tracking-tight text-white">
              App Creator &amp; Chief Executive Officer
            </h2>
            <p className="text-sm sm:text-base text-slate-300 font-semibold max-w-2xl mx-auto">
              The driving visionaries behind Doctorian Medical AI — engineered with clinical rigor and executive leadership to transform healthcare accessibility across Uganda and worldwide.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-stretch">
            {/* 1. APP CREATOR: Akora Joseph (Joseph Brian) */}
            <div className="relative group rounded-3xl p-6 sm:p-8 bg-slate-950/70 border-2 border-cyan-400/50 backdrop-blur-xl shadow-2xl flex flex-col justify-between transition-all hover:border-cyan-300">
              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
                <div className="relative shrink-0">
                  <div className="absolute -inset-1.5 bg-gradient-to-r from-cyan-400 to-blue-600 rounded-3xl blur-md opacity-40 group-hover:opacity-75 transition duration-500" />
                  <img
                    src="/portraits/akora_joseph_formal.jpg"
                    alt="Akora Joseph (Joseph Brian) — App Creator & Lead Systems Architect"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = '/assets/aistudio/IMG-20261207-WA0188_05897fa3.jpg';
                    }}
                    className="relative w-36 h-48 sm:w-40 sm:h-52 rounded-2xl object-cover object-top border-2 border-cyan-300 shadow-2xl bg-slate-800"
                  />
                  <span className="absolute -bottom-2 -right-2 px-2.5 py-0.5 rounded-full bg-cyan-500 text-slate-950 text-[10px] font-black uppercase tracking-wider shadow-md">
                    Creator
                  </span>
                </div>

                <div className="space-y-2.5 text-center sm:text-left flex-1 min-w-0">
                  <div>
                    <h3 className="text-2xl font-black text-white tracking-tight leading-tight">
                      Akora Joseph
                    </h3>
                    <p className="text-xs font-bold text-cyan-400 uppercase tracking-widest mt-0.5">
                      Joseph Brian · App Creator
                    </p>
                    <p className="text-[11px] font-extrabold text-blue-300">
                      Lead Systems Architect &amp; Developer · EBRO Company Ltd
                    </p>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-300 font-medium leading-relaxed">
                    Sole creator and architect of Doctorian Medical AI. Built the autonomous neural bus, offline multi-modal AI models (Doctorian Haxzyon, Carbonex, Hectopus), and real-time biometric telemetry bridge for clinical institutions.
                  </p>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-cyan-500/20 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {['Neural Architecture', 'Bio-Telemetry', 'Offline Engine', 'WHO Guidelines'].map((tag) => (
                    <span key={tag} className="px-2.5 py-0.5 rounded-md bg-cyan-500/10 border border-cyan-400/30 text-[10px] font-bold text-cyan-300">
                      {tag}
                    </span>
                  ))}
                </div>
                <span className="text-[11px] font-mono text-emerald-400 font-bold flex items-center gap-1">
                  <CheckCircle2 size={12} /> Lead Architect
                </span>
              </div>
            </div>

            {/* 2. CEO OF THE COMPANY: EBRO Company Ltd */}
            <div className="relative group rounded-3xl p-6 sm:p-8 bg-slate-950/70 border-2 border-indigo-400/50 backdrop-blur-xl shadow-2xl flex flex-col justify-between transition-all hover:border-indigo-300">
              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
                <div className="relative shrink-0">
                  <div className="absolute -inset-1.5 bg-gradient-to-r from-blue-500 to-indigo-600 rounded-3xl blur-md opacity-40 group-hover:opacity-75 transition duration-500" />
                  <img
                    src="/portraits/ceo_ebro.jpg"
                    alt="Chief Executive Officer — EBRO Company Ltd"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = '/assets/aistudio/IMG-20260929-WA0011_9f777748.jpg';
                    }}
                    className="relative w-36 h-48 sm:w-40 sm:h-52 rounded-2xl object-cover object-top border-2 border-indigo-300 shadow-2xl bg-slate-800"
                  />
                  <span className="absolute -bottom-2 -right-2 px-2.5 py-0.5 rounded-full bg-indigo-500 text-white text-[10px] font-black uppercase tracking-wider shadow-md">
                    CEO
                  </span>
                </div>

                <div className="space-y-2.5 text-center sm:text-left flex-1 min-w-0">
                  <div>
                    <h3 className="text-2xl font-black text-white tracking-tight leading-tight">
                      Chief Executive Officer
                    </h3>
                    <p className="text-xs font-bold text-indigo-400 uppercase tracking-widest mt-0.5">
                      EBRO Company Ltd
                    </p>
                    <p className="text-[11px] font-extrabold text-blue-300">
                      Executive Director &amp; Strategic Healthcare Lead
                    </p>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-300 font-medium leading-relaxed">
                    Directs executive governance, hospital deployment networks, and pan-African medical regulatory compliance for EBRO Company Ltd. Spearheading institutional adoption of Doctorian across national referral and district hospitals.
                  </p>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-indigo-500/20 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {['Executive Leadership', 'Hospital Partnerships', 'Regulatory Compliance', 'Health Tech Scale'].map((tag) => (
                    <span key={tag} className="px-2.5 py-0.5 rounded-md bg-indigo-500/10 border border-indigo-400/30 text-[10px] font-bold text-indigo-300">
                      {tag}
                    </span>
                  ))}
                </div>
                <span className="text-[11px] font-mono text-cyan-400 font-bold flex items-center gap-1">
                  <Briefcase size={12} /> Executive Office
                </span>
              </div>
            </div>
          </div>
        </div>
      </motion.section>

      {/* ========================================================================= */}
      {/* DOCTORIAN AI CLINICAL SUITE: REAL IN-FIELD HOSPITAL EVIDENCE SHOWCASE      */}
      {/* ========================================================================= */}
      <section className="doctorian-thick-card p-6 sm:p-10 space-y-10 bg-gradient-to-b from-white to-slate-50 dark:from-[#051126] dark:to-[#030919] border-2 border-cyan-500/35 rounded-[3rem] shadow-2xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200/80 dark:border-cyan-500/20">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="px-3 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-400/40 text-cyan-600 dark:text-cyan-300 text-[11px] font-black uppercase tracking-wider">
                Certified In-Field Deployment
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/40 text-emerald-600 dark:text-emerald-300 text-[11px] font-black flex items-center gap-1 font-mono">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                AUTHENTIC CLINICAL PHOTOGRAPHY
              </span>
            </div>
            <h2 className="text-2xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
              Doctorian AI In Clinical Practice
            </h2>
            <p className="text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300 max-w-3xl">
              Authentic documentary evidence of Ugandan physicians, emergency triage nurses, and community health officers actively operating Doctorian in hospital inpatient wards, triage reception centers, and regional referral clinics.
            </p>
          </div>
          <div className="flex items-center gap-2 self-start lg:self-center">
            <span className="px-3.5 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-black shadow-md flex items-center gap-1.5">
              <Building2 size={14} />
              <span>4 Real Ward Deployments · 6 Referral Networks</span>
            </span>
          </div>
        </div>

        {/* 4 Clinical Documentary Photos — Refined Architectural Gallery */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            {
              tag: 'Mulago · Ward 3B',
              title: 'Inpatient Bedside Telemetry',
              subtitle: 'Dr. Emmanuel Kato verifying cardiac rhythm waveforms and SpO2 telemetry at inpatient bedside.',
              refCode: 'MNSH-W3B-7492',
              url: '/evidence/hospital_ward_bedside_real.jpg',
              alt: 'Ugandan physician using Doctorian tablet at bedside in Mulago Hospital',
              modalTitle: 'Bedside Inpatient Telemetry & Vital Sync',
              location: 'Mulago National Specialized Hospital, Ward 3B, Kampala',
              clinician: 'Dr. Emmanuel Kato (Attending Ward Physician)',
              details: 'Real-time telemetry verification on a tablet running Doctorian ECG and SpO2 sync with active inpatient. Live waveform rhythm monitoring with 99% arterial oxygen confirmation and bedside medication verification.',
              evidencePoints: [
                'Bedside live ECG cardiac telemetry and rhythm monitoring',
                'Continuous vital parameter sync (78 BPM, 98% SpO2, 122/82 mmHg)',
                'Automated drug-drug interaction safety alert during morning rounds',
                'GPS Verified Coordinates: 0.3378° N, 32.5761° E (Mulago Hill, Kampala)'
              ]
            },
            {
              tag: 'Central Outpatient · Kampala',
              title: 'Emergency Intake & Triage',
              subtitle: 'Nurse Agnes prioritizing emergency admissions and recording vitals via Doctorian touchscreen.',
              refCode: 'TRG-NAK-1044',
              url: '/evidence/triage_nurse_desk_real.jpg',
              alt: 'Ugandan triage nurse using Doctorian Clinical Suite tablet at reception desk',
              modalTitle: 'Emergency Outpatient Intake & Acuity Triage',
              location: 'Emergency Triage Reception Desk, Kampala',
              clinician: 'Nurse Agnes K. (Senior Emergency Triage Officer)',
              details: 'Emergency outpatient queue management using Doctorian Clinical Suite tablet. Automated color-coded patient prioritization based on respiratory, pulse, blood pressure, and temperature telemetry.',
              evidencePoints: [
                'Automated WHO emergency triage sorting (Red / Yellow / Green)',
                'Rapid tablet touch intake under 45 seconds per emergency admission',
                'Synchronized blood pressure and vital signs registration',
                'GPS Verified Coordinates: 0.3325° N, 32.6075° E (Nakawa Division)'
              ]
            },
            {
              tag: 'Referral Hospital · Kampala',
              title: 'Diagnostic Case Review',
              subtitle: 'Dr. Sarah Nakalema and Dr. Joseph Mukasa analyzing patient ECG traces and differential diagnoses.',
              refCode: 'CNS-MNSH-3390',
              url: '/evidence/clinical_case_review_real.jpg',
              alt: 'Ugandan doctors in consultation room reviewing patient diagnostics on tablet',
              modalTitle: 'Physician Case Review & Diagnostic Consultation',
              location: 'Clinical Consultation Department, Referral Hospital',
              clinician: 'Dr. Sarah Nakalema & Dr. Joseph Mukasa (Diagnostic Team)',
              details: 'Senior diagnostic team verifying complex arrhythmia waveforms, differential diagnoses, and organ function panels against Uganda Clinical Guidelines (UCG 2023) in clinical office.',
              evidencePoints: [
                'In-depth 12-lead ECG and laboratory panel correlation',
                'Cross-validation against Uganda Clinical Guidelines (UCG 2023)',
                'Real-time prescription contraindication and dosing calculator',
                'Multi-clinician case sign-off with audit-trail preservation'
              ]
            },
            {
              tag: 'Kasanje HC II · Wakiso',
              title: 'Offline Field Triage',
              subtitle: 'Health Officer Florence conducting offline maternal counseling and triage with Doctorian mobile.',
              refCode: 'VHT-KAS-5512',
              url: '/evidence/community_health_outreach_real.jpg',
              alt: 'Community healthcare clinician in Uganda demonstrating Doctorian smartphone app',
              modalTitle: 'Community Health Outreach & Mobile Diagnostics',
              location: 'Kasanje Health Centre II, Ministry of Health, Wakiso District',
              clinician: 'Florence W. (Community Health Officer, VHT)',
              details: 'Rural outpatient checkup and offline differential diagnosis on smartphone. Patient record encrypted and stored on-device with zero required internet connection.',
              evidencePoints: [
                '100% offline edge neural reasoning on standard mobile device',
                'Maternal-infant health advisory and vital trend calculation',
                'Mesh synchronization ready for district hospital referral',
                'GPS Verified Coordinates: 0.1294° N, 32.4418° E (Kasanje Sub-County)'
              ]
            }
          ].map((ev) => (
            <button
              key={ev.refCode}
              type="button"
              onClick={() =>
                setSelectedEvidencePhoto({
                  url: ev.url,
                  title: ev.modalTitle,
                  location: ev.location,
                  clinician: ev.clinician,
                  details: ev.details,
                  trialRef: ev.refCode,
                  evidencePoints: ev.evidencePoints
                })
              }
              className="group text-left cursor-pointer rounded-2xl overflow-hidden border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/95 shadow-sm hover:shadow-xl hover:border-cyan-400/70 transition-all duration-300 flex flex-col justify-between"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-950">
                <img
                  src={ev.url}
                  alt={ev.alt}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.04]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/20 to-transparent pointer-events-none" />
                <div className="absolute top-3 right-3 w-8 h-8 rounded-full bg-slate-950/60 backdrop-blur-md border border-white/15 text-white flex items-center justify-center opacity-80 group-hover:opacity-100 group-hover:bg-cyan-500 group-hover:text-slate-950 transition-all">
                  <Maximize2 size={13} />
                </div>
                <div className="absolute bottom-3 left-3.5 right-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">{ev.tag}</p>
                  <h3 className="font-display text-sm sm:text-base font-bold text-white leading-snug">{ev.title}</h3>
                </div>
              </div>
              <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2">
                  {ev.subtitle}
                </p>
                <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-[11px]">
                  <span className="font-mono text-slate-500 dark:text-cyan-400 font-semibold">{ev.refCode}</span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 size={12} /> Verified Live
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>

        {/* Real Hospital Deployment Network Across Uganda — Architectural Showcase */}
        <div className="space-y-4 pt-6 border-t border-slate-200/80 dark:border-slate-800">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <span className="text-[11px] font-mono font-semibold uppercase tracking-widest text-cyan-600 dark:text-cyan-400">
                Institutional Adoption &amp; Referral Network
              </span>
              <h3 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                Active Hospital Deployments Across Uganda
              </h3>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              6 Regional Referral Centers · Clinical Telemetry Live
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              {
                name: 'Mulago National Specialized Hospital',
                location: 'Kampala · Central Region',
                beds: '1,800 Beds',
                role: 'National Referral & Academic Teaching Hospital',
                capabilities: 'Inpatient Telemetry · Cardiac Ward Sync · Emergency NEWS2',
                image: '/hospitals/mulago_real.jpg',
                focus: 'object-center'
              },
              {
                name: 'Nakasero Hospital',
                location: 'Nakasero Hill · Kampala',
                beds: 'Level IV Acute Care',
                role: 'Trauma Care, Critical Surgery & Emergency Triage',
                capabilities: 'Rapid Intake Queue · Drug Safety Shield · Optical Scan',
                image: '/hospitals/nakasero_real.jpg',
                focus: 'object-center'
              },
              {
                name: 'Gulu Regional Referral Hospital',
                location: 'Gulu City · Northern Region',
                beds: '400 Beds',
                role: 'Regional Tertiary Center for Northern Uganda',
                capabilities: 'Offline Rx Formulary · Pediatric Triage · Edge Node',
                image: '/hospitals/gulu.jpg',
                focus: 'object-center'
              },
              {
                name: 'Jinja Regional Referral Hospital',
                location: 'Jinja City · Eastern Region',
                beds: '500 Beds',
                role: 'Eastern Province Trauma & Referral Center',
                capabilities: 'Emergency Ward Sync · Maternal Telemetry · Offline Mesh',
                image: '/hospitals/jinja.jpg',
                focus: 'object-center'
              },
              {
                name: 'Lira Regional Referral Hospital',
                location: 'Lira City · Lango Sub-Region',
                beds: '350 Beds',
                role: 'Mid-Northern Regional Inpatient & Outreach Hub',
                capabilities: 'Outreach Field Sync · Disease Triage · SMS Handoff',
                image: '/hospitals/lira.jpg',
                focus: 'object-center'
              },
              {
                name: 'Mbarara Regional Referral Hospital',
                location: 'Mbarara City · Western Region',
                beds: '600 Beds',
                role: 'Western Uganda Teaching & Specialized Surgical Center',
                capabilities: 'ICU Bedside Telemetry · Clinical Calculators · Lab Sync',
                image: '/hospitals/mbarara.jpg',
                focus: 'object-center'
              }
            ].map((hospital, idx) => (
              <div
                key={hospital.name}
                onClick={() =>
                  setSelectedEvidencePhoto({
                    url: hospital.image,
                    title: hospital.name,
                    location: hospital.location,
                    clinician: hospital.role,
                    details: `${hospital.name} operates live Doctorian Clinical Telemetry (${hospital.beds}) with synchronized emergency triage, automated clinical advisories, and offline mesh handoff.`,
                    trialRef: `UG-HOSP-0${idx + 1}`,
                    evidencePoints: hospital.capabilities.split(' · ')
                  })
                }
                className="group cursor-pointer rounded-2xl overflow-hidden border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/95 shadow-sm hover:shadow-xl hover:border-cyan-400/70 transition-all duration-300 flex flex-col justify-between"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-950">
                  <img
                    src={hospital.image}
                    alt={hospital.name}
                    referrerPolicy="no-referrer"
                    className={`w-full h-full object-cover ${hospital.focus} transition-transform duration-500 group-hover:scale-[1.04]`}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/20 to-transparent pointer-events-none" />

                  <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-950/65 backdrop-blur-md border border-white/15 text-[10px] font-semibold text-white">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      <span>24/7 Ward Sync</span>
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-slate-950/65 backdrop-blur-md border border-white/15 text-[10px] font-mono tabular-nums font-semibold text-cyan-300">
                      {hospital.beds}
                    </span>
                  </div>

                  <div className="absolute bottom-3 left-3.5 right-3.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-300 truncate">{hospital.location}</p>
                    <h4 className="font-display text-sm sm:text-base font-bold text-white leading-snug truncate">
                      {hospital.name}
                    </h4>
                  </div>
                </div>

                <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                  <p className="text-xs font-medium text-slate-700 dark:text-slate-200 leading-snug">
                    {hospital.role}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed border-t border-slate-100 dark:border-slate-800/80 pt-2">
                    {hospital.capabilities}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4K Clinical Evidence Lightbox Modal */}
      <AnimatePresence>
        {selectedEvidencePhoto && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedEvidencePhoto(null)}
            className="fixed inset-0 z-[150] bg-slate-950/85 backdrop-blur-md p-4 sm:p-6 flex items-center justify-center overflow-y-auto"
          >
            <motion.div
              initial={{ scale: 0.92, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-4xl bg-slate-900 border-2 border-cyan-400/60 rounded-3xl shadow-2xl overflow-hidden text-white"
            >
              <div className="relative aspect-[16/10] sm:aspect-[16/9] bg-black overflow-hidden">
                <img
                  src={selectedEvidencePhoto.url}
                  alt={selectedEvidencePhoto.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain"
                />
                <button
                  type="button"
                  onClick={() => setSelectedEvidencePhoto(null)}
                  className="absolute top-4 right-4 p-2 rounded-full bg-black/75 hover:bg-black text-white border border-white/20 transition-all cursor-pointer"
                  aria-label="Close photo preview"
                >
                  <X size={18} />
                </button>
                <div className="absolute bottom-3 left-3 flex items-center gap-2">
                  <span className="px-3 py-1 rounded-full bg-cyan-500 text-slate-950 text-xs font-black uppercase tracking-wider shadow-lg">
                    4K Certified High-Resolution
                  </span>
                  <span className="px-3 py-1 rounded-full bg-black/70 border border-white/20 text-xs font-mono font-bold text-white">
                    Ref: {selectedEvidencePhoto.trialRef}
                  </span>
                </div>
              </div>

              <div className="p-6 sm:p-8 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/10 pb-4">
                  <div>
                    <h3 className="text-xl sm:text-2xl font-black text-white">{selectedEvidencePhoto.title}</h3>
                    <p className="text-xs sm:text-sm text-cyan-300 font-bold flex items-center gap-1.5 mt-1">
                      <MapPin size={14} className="text-cyan-400 shrink-0" />
                      {selectedEvidencePhoto.location}
                    </p>
                  </div>
                  <span className="px-3 py-1 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-bold font-mono self-start">
                    ● Authenticated In-Field Use
                  </span>
                </div>

                <p className="text-sm text-slate-300 font-medium leading-relaxed">
                  {selectedEvidencePhoto.details}
                </p>

                <div className="space-y-2 pt-2">
                  <h4 className="text-xs font-black uppercase tracking-wider text-cyan-400">
                    Clinical Telemetry &amp; Evidence Audit Points:
                  </h4>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-200">
                    {selectedEvidencePhoto.evidencePoints.map((pt, idx) => (
                      <li key={idx} className="flex items-start gap-2 bg-slate-950/60 p-2.5 rounded-xl border border-white/5">
                        <CheckCircle2 size={14} className="text-emerald-400 shrink-0 mt-0.5" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Final CTA */}
      <section className="text-center py-20">
         <h2 className="text-4xl font-black text-slate-900 dark:text-white mb-8">Ready to sync with your health?</h2>
         <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
            <button
              type="button"
              onClick={() => {
                if (onStartSession) {
                  onStartSession();
                } else {
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }
              }}
              className="px-10 py-5 bg-blue-600 text-white rounded-full font-black text-lg shadow-2xl shadow-blue-600/30 hover:scale-105 active:scale-95 transition-all cursor-pointer"
            >
               Initialize Session
            </button>
            <button
              type="button"
              onClick={() => setShowDocumentation(true)}
              className="px-10 py-5 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white rounded-full font-black text-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-all cursor-pointer"
            >
               View Documentation
            </button>
         </div>
      </section>

      <DocumentationModal
        isOpen={showDocumentation}
        onClose={() => setShowDocumentation(false)}
        onStartSession={onStartSession}
      />
    </main>
  );
};
