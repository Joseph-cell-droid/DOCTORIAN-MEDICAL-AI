import React, { useState } from 'react';
import {
  Target, Heart, Award, ShieldCheck, Globe, Apple, Droplets,
  Moon, Brain, Shield, Database, Microscope,
  Stethoscope, Sparkles, ExternalLink, Briefcase,
  CheckCircle2, HelpCircle, Layers, Lock, BookOpen
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { DocumentationModal } from './DocumentationModal';
import { UNIVERSITY_PAPERS } from '../data/universityPapers';

interface AboutProps {
  onStartSession?: () => void;
}

export const About: React.FC<AboutProps> = ({ onStartSession }) => {
  const [showDocumentation, setShowDocumentation] = useState(false);
  const [selectedPaperId, setSelectedPaperId] = useState<string>(UNIVERSITY_PAPERS[0].id);
  const [activeAboutTab, setActiveAboutTab] = useState<'workflow' | 'safety' | 'access' | 'governance'>('workflow');

  const openPaperDocumentation = (paperId?: string) => {
    if (paperId) {
      setSelectedPaperId(paperId);
    }
    setShowDocumentation(true);
  };

  const activePreviewPaper =
    UNIVERSITY_PAPERS.find((p) => p.id === selectedPaperId) || UNIVERSITY_PAPERS[0];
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

        <div className="max-w-4xl mx-auto mb-10 p-5 sm:p-6 rounded-2xl bg-white/95 dark:bg-slate-900/95 border border-slate-200/90 dark:border-slate-800 shadow-sm grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 text-left">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">Clinical Reference</span>
            <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-white mt-0.5">WHO &amp; UCG Grounded</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Evidence-Led Care Standards</p>
          </div>
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">Offline Resilience</span>
            <p className="text-sm sm:text-base font-bold text-indigo-600 dark:text-indigo-300 mt-0.5">Zero-Signal Sync</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Encrypted Local Vault &amp; Queue</p>
          </div>
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">Language Access</span>
            <p className="text-sm sm:text-base font-bold text-blue-600 dark:text-cyan-400 mt-0.5">56+ Languages</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Ugandan &amp; Global Dialects</p>
          </div>
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">Care Continuity</span>
            <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-white mt-0.5">24/7 Care Network</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Patient-to-Hospital Bridge</p>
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
        className="p-6 sm:p-10 md:p-14 bg-gradient-to-br from-slate-900 via-[#071638] to-[#040e24] text-white relative overflow-hidden border border-cyan-400/30 shadow-2xl rounded-[3rem]"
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

            {/* 2. CEO OF THE COMPANY: Omongo Francis */}
            <div className="relative group rounded-3xl p-6 sm:p-8 bg-slate-950/70 border-2 border-indigo-400/50 backdrop-blur-xl shadow-2xl flex flex-col justify-between transition-all hover:border-indigo-300">
              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
                <div className="relative shrink-0">
                  <div className="absolute -inset-1.5 bg-gradient-to-r from-blue-500 to-indigo-600 rounded-3xl blur-md opacity-40 group-hover:opacity-75 transition duration-500" />
                  <img
                    src="/portraits/ceo_ebro.jpg"
                    alt="Omongo Francis — Chief Executive Officer, EBRO Company Ltd"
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
                      Omongo Francis
                    </h3>
                    <p className="text-xs font-bold text-indigo-400 uppercase tracking-widest mt-0.5">
                      Chief Executive Officer · EBRO Company Ltd
                    </p>
                    <p className="text-[11px] font-extrabold text-blue-300">
                      Executive Director &amp; Strategic Healthcare Lead
                    </p>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-300 font-medium leading-relaxed">
                    Directs executive governance, hospital deployment partnerships, community outreach standards, and medical regulatory compliance for EBRO Company Ltd. Leading the mission to deliver trusted, accessible Doctorian care across referral hospitals and local clinics.
                  </p>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-indigo-500/20 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {['Executive Leadership', 'Hospital Partnerships', 'Public Health Governance', 'Community Scale'].map((tag) => (
                    <span key={tag} className="px-2.5 py-0.5 rounded-md bg-indigo-500/10 border border-indigo-400/30 text-[10px] font-bold text-indigo-300">
                      {tag}
                    </span>
                  ))}
                </div>
                <span className="text-[11px] font-mono text-cyan-400 font-bold flex items-center gap-1">
                  <Briefcase size={12} /> CEO · EBRO Ltd
                </span>
              </div>
            </div>
          </div>
        </div>
      </motion.section>

      {/* ========================================================================= */}
      {/* SMART REAL-LIFE ABOUT CARD: HOW DOCTORIAN WORKS, SAFETY, ACCESS & INFO    */}
      {/* ========================================================================= */}
      <section
        aria-labelledby="about-real-life-title"
        className="p-6 sm:p-10 lg:p-12 rounded-[2.5rem] sm:rounded-[3rem] bg-white dark:bg-[#081529] border border-slate-200/90 dark:border-cyan-400/20 shadow-[0_20px_50px_-24px_rgba(15,23,42,0.16)] space-y-8"
      >
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-6 border-b border-slate-200/80 dark:border-white/[0.08]">
          <div className="space-y-2 max-w-3xl">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-sky-700 dark:text-cyan-300">
              <ShieldCheck size={14} className="shrink-0" />
              Real-Life Platform Guide
            </span>
            <h2
              id="about-real-life-title"
              className="font-display text-2xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight"
            >
              How Doctorian Supports Everyday Care
            </h2>
            <p className="text-sm sm:text-[15px] text-slate-600 dark:text-slate-300 leading-relaxed">
              Practical details on how patients, families, clinicians, and administrators use Doctorian safely in daily life — including privacy commitments, offline readiness, language accessibility, and official leadership oversight.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Platform information sections"
            className="flex flex-wrap gap-1.5 p-1.5 rounded-2xl bg-slate-100 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/[0.08] self-start lg:self-end"
          >
            {[
              { id: 'workflow' as const, label: 'How It Works', icon: Stethoscope },
              { id: 'safety' as const, label: 'Safety & Privacy', icon: Lock },
              { id: 'access' as const, label: 'Access & Languages', icon: Globe },
              { id: 'governance' as const, label: 'Governance & Info', icon: Briefcase }
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeAboutTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveAboutTab(tab.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-slate-900 text-white dark:bg-cyan-400 dark:text-slate-950 shadow-sm'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-white/[0.08]'
                  }`}
                >
                  <Icon size={13} className="shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <AnimatePresence mode="wait">
          {activeAboutTab === 'workflow' && (
            <motion.div
              key="about-tab-workflow"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5"
            >
              {[
                {
                  step: '01',
                  title: 'Check Symptoms Early',
                  desc: 'Describe how you feel in plain language to organize warning signs, severity cues, and questions before visiting a clinic.'
                },
                {
                  step: '02',
                  title: 'Track Vitals & Meds',
                  desc: 'Keep blood pressure, pulse, temperature, prescriptions, and reminders neatly organized in one personal timeline.'
                },
                {
                  step: '03',
                  title: 'Consult Real Clinicians',
                  desc: 'Share clear summaries, lab notes, and medication lists with licensed doctors, nurses, and pharmacists for final decisions.'
                },
                {
                  step: '04',
                  title: 'Stay Prepared Offline',
                  desc: 'Essential triage references, emergency pass QR codes, and saved records stay accessible even when mobile data drops.'
                }
              ].map((item) => (
                <div
                  key={item.step}
                  className="p-5 sm:p-6 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <span className="font-mono text-xs font-extrabold text-sky-600 dark:text-cyan-400">
                      STEP {item.step}
                    </span>
                    <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-xs sm:text-[13.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                  <div className="h-1 w-10 rounded-full bg-gradient-to-r from-sky-500 to-cyan-400" />
                </div>
              ))}
            </motion.div>
          )}

          {activeAboutTab === 'safety' && (
            <motion.div
              key="about-tab-safety"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="grid grid-cols-1 md:grid-cols-3 gap-5"
            >
              {[
                {
                  icon: Shield,
                  title: 'Human-First Medical Care',
                  accent: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
                  desc: 'Doctorian is an educational and care-support tool, never a substitute for licensed physicians. In any medical emergency, seek immediate in-person hospital care.'
                },
                {
                  icon: Lock,
                  title: 'Role-Based Account Protection',
                  accent: 'text-sky-600 dark:text-cyan-400 bg-sky-500/10 border-sky-500/20',
                  desc: 'Patients, clinicians, and administrators use separate access tiers protected by passkeys, security PINs, and verification checks to safeguard sensitive records.'
                },
                {
                  icon: CheckCircle2,
                  title: 'Transparent Guidance Sources',
                  accent: 'text-indigo-600 dark:text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
                  desc: 'Clinical guidance aligns with recognized public health references and Ugandan clinical standards so users and providers can cross-check recommendations clearly.'
                }
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="p-6 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] space-y-3"
                  >
                    <div className={`w-10 h-10 rounded-xl border flex items-center justify-center ${item.accent}`}>
                      <Icon size={18} />
                    </div>
                    <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                      {item.title}
                    </h3>
                    <p className="text-xs sm:text-[13.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                );
              })}
            </motion.div>
          )}

          {activeAboutTab === 'access' && (
            <motion.div
              key="about-tab-access"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-5"
            >
              <div className="lg:col-span-7 p-6 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] space-y-4">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Built for Real Clinics &amp; Everyday Devices
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  From district health centers to family smartphones, Doctorian is designed to stay fast, readable, and dependable across desktop browsers, mobile phones, and intermittent connectivity.
                </p>
                <div className="grid grid-cols-2 gap-3 pt-1">
                  {[
                    { label: 'Regional Focus', value: 'Uganda & East Africa' },
                    { label: 'Connectivity', value: 'Online + Offline Core' },
                    { label: 'Accessibility', value: 'Zoom, Contrast & Voice' },
                    { label: 'Supported Devices', value: 'Phone, Tablet & Desktop' }
                  ].map((fact) => (
                    <div
                      key={fact.label}
                      className="p-3 rounded-xl bg-white dark:bg-slate-900/70 border border-slate-200/80 dark:border-white/[0.07]"
                    >
                      <span className="block text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        {fact.label}
                      </span>
                      <span className="block text-xs sm:text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                        {fact.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5 p-6 rounded-2xl bg-gradient-to-br from-sky-600 to-indigo-700 text-white flex flex-col justify-between gap-5 shadow-lg">
                <div className="space-y-2.5">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-cyan-200">
                    <Globe size={13} />
                    Inclusive Language Access
                  </span>
                  <h3 className="text-xl font-bold leading-tight">
                    Health Information Without Language Barriers
                  </h3>
                  <p className="text-xs sm:text-sm text-sky-100 leading-relaxed">
                    Designed to support English alongside Ugandan and regional African languages, plus global translation modes so patients and relatives can read vital advice comfortably.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {['English', 'Luganda', 'Kiswahili', 'Luo / Acholi', 'Runyankole', 'French', 'Arabic'].map((lang) => (
                    <span
                      key={lang}
                      className="px-2.5 py-1 rounded-lg bg-white/15 border border-white/20 text-[11px] font-semibold text-white"
                    >
                      {lang}
                    </span>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {activeAboutTab === 'governance' && (
            <motion.div
              key="about-tab-governance"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="grid grid-cols-1 md:grid-cols-2 gap-5"
            >
              <div className="p-6 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] space-y-4">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Official Ownership &amp; Leadership
                </h3>
                <dl className="divide-y divide-slate-200/80 dark:divide-white/[0.08] text-sm">
                  <div className="py-2.5 flex items-center justify-between gap-4">
                    <dt className="text-slate-500 dark:text-slate-400 font-medium">Operating Company</dt>
                    <dd className="text-slate-900 dark:text-white font-bold text-right">EBRO Company Ltd</dd>
                  </div>
                  <div className="py-2.5 flex items-center justify-between gap-4">
                    <dt className="text-slate-500 dark:text-slate-400 font-medium">Chief Executive Officer</dt>
                    <dd className="text-slate-900 dark:text-white font-bold text-right">Omongo Francis</dd>
                  </div>
                  <div className="py-2.5 flex items-center justify-between gap-4">
                    <dt className="text-slate-500 dark:text-slate-400 font-medium">App Creator &amp; Architect</dt>
                    <dd className="text-slate-900 dark:text-white font-bold text-right">Akora Joseph (Joseph Brian)</dd>
                  </div>
                  <div className="py-2.5 flex items-center justify-between gap-4">
                    <dt className="text-slate-500 dark:text-slate-400 font-medium">Platform Edition</dt>
                    <dd className="text-slate-900 dark:text-white font-mono font-bold text-right">Doctorian AI v3.5</dd>
                  </div>
                </dl>
              </div>

              <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-5">
                <div className="space-y-2.5">
                  <p className="text-xs font-mono font-medium text-teal-700 dark:text-teal-400">
                    {UNIVERSITY_PAPERS.length} Verified Documents · Updated Dec 2026
                  </p>
                  <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                    Documentation &amp; Quality Papers
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    Browse architecture monographs, EHR schema specs, security verification records, and the daily Operations Runbook SOP — with printable PDFs, Markdown export, and interactive checklists.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => openPaperDocumentation(selectedPaperId)}
                    className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <ExternalLink size={13} />
                    <span>Open Library</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openPaperDocumentation('operations-runbook')}
                    className="px-3.5 py-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                  >
                    Operations SOP
                  </button>
                  <button
                    type="button"
                    onClick={() => openPaperDocumentation('security-specification')}
                    className="px-3.5 py-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                  >
                    Security Spec
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* ========================================================================= */}
      {/* ENGINEERING & REAL-WORLD DOCUMENTATION SUMMARY                            */}
      {/* ========================================================================= */}
      <section
        aria-labelledby="about-development-title"
        className="max-w-5xl mx-auto p-6 sm:p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
          <div className="space-y-1.5 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 dark:text-teal-400">
              <Layers size={14} className="shrink-0" />
              Platform Engineering &amp; Documentation
            </span>
            <h2
              id="about-development-title"
              className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight"
            >
              Built for Reliable Everyday Work
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Verified architecture papers, security rules, and workplace standard operating procedures are available directly inside the documentation library below.
            </p>
          </div>
          <div className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono font-medium text-slate-700 dark:text-slate-200 self-start sm:self-center shrink-0">
            v3.5.0 · {UNIVERSITY_PAPERS.length} Papers
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            {
              icon: Database,
              title: 'Local-First Storage & Auto-Sync',
              desc: 'Consultations, prescriptions, and triage notes save to the encrypted local vault when signal drops and reconcile cleanly upon reconnection.'
            },
            {
              icon: ShieldCheck,
              title: 'Owner-Only Privacy & RBAC',
              desc: 'Strict 10–128 char password rules, owner-isolated Firestore records, per-account contact syncing, and tamper-evident audit chains.'
            },
            {
              icon: Stethoscope,
              title: 'Hardware & Clinical Bridges',
              desc: 'Supports BLE/USB vitals streaming, Care Messenger coordination, FHIR R4 export, SMS fallback alerts, and multilingual dictionaries.'
            }
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="p-5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-2.5"
              >
                <div className="w-9 h-9 rounded-lg bg-teal-50 dark:bg-teal-950/60 border border-teal-200/70 dark:border-teal-800/70 text-teal-700 dark:text-teal-300 flex items-center justify-center">
                  <Icon size={17} />
                </div>
                <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
                  {item.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {item.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Final CTA */}
      <section className="text-center py-12">
         <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mb-6 tracking-tight">
           Ready to get started?
         </h2>
         <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (onStartSession) {
                  onStartSession();
                } else {
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }
              }}
              className="w-full sm:w-auto px-7 py-3 bg-teal-700 hover:bg-teal-800 text-white rounded-xl font-medium text-sm shadow-sm transition-colors cursor-pointer"
            >
               Open Workspace
            </button>
            <button
              type="button"
              onClick={() => openPaperDocumentation(activePreviewPaper.id)}
              className="w-full sm:w-auto px-7 py-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl font-medium text-sm hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
            >
               <BookOpen size={16} className="text-teal-700 dark:text-teal-400" />
               <span>Read Documentation ({UNIVERSITY_PAPERS.length})</span>
            </button>
         </div>
      </section>

      <DocumentationModal
        isOpen={showDocumentation}
        initialPaperId={selectedPaperId}
        onClose={() => setShowDocumentation(false)}
        onStartSession={onStartSession}
      />
    </main>
  );
};
