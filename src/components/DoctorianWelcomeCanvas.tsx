import React from 'react';
import { motion } from 'motion/react';
import {
  Stethoscope, Pill, Activity, Baby,
  ArrowUpRight, Heart, Thermometer, BookOpen, Sparkles
} from 'lucide-react';
import { useAppLanguage } from '../utils/translations';
import { AiModelIcon, getAiModelIdentity } from './AiModelIcon';

export interface DoctorianWelcomeCanvasProps {
  onSelectPrompt: (prompt: string) => void;
  arduino?: any;
  isUgandaMOHActive?: boolean;
  userName?: string;
  activeModelName?: string;
  activeModelId?: string;
}

export const DoctorianWelcomeCanvas: React.FC<DoctorianWelcomeCanvasProps> = ({
  onSelectPrompt,
  arduino,
  isUgandaMOHActive = true,
  userName = 'Akora Joseph',
  activeModelName = 'Doctorian Haxzyon',
  activeModelId = 'haxzyon',
}) => {
  const [, , t] = useAppLanguage();
  const activeModel = getAiModelIdentity(activeModelId || activeModelName);

  const quickConsultations = [
    {
      id: 'symptom-triage',
      icon: Stethoscope,
      accent: 'text-teal-600 dark:text-cyan-400',
      title: 'Acute Symptom Triage',
      description: 'Assess fever, pain, or acute symptoms with clinical guidance.',
      prompt:
        'I have had a high fever, severe throbbing headache, and joint pains for the past 2 days. Can you provide a clinical assessment, differential possibilities, and recommended next steps?',
    },
    {
      id: 'drug-safety',
      icon: Pill,
      accent: 'text-indigo-600 dark:text-indigo-400',
      title: 'Medication & Dosing Review',
      description: 'Verify indications, dosage schedules, and drug safety.',
      prompt:
        'Can you review the safety, indications, dosage schedule, and precautions of taking Artemether-Lumefantrine (Coartem) for suspected malaria?',
    },
    {
      id: 'vitals-analysis',
      icon: Activity,
      accent: 'text-emerald-600 dark:text-emerald-400',
      title: 'Vitals & Telemetry Check',
      description: 'Interpret heart rate, SpO2, blood pressure, and temperature.',
      prompt: arduino?.heartRate
        ? `Analyze my live bio-telemetry snapshot: Heart Rate is ${arduino.heartRate} bpm, SpO2 is ${arduino.spo2 || 98}%, Temperature is ${arduino.temperature || 36.8}°C. What is the clinical interpretation?`
        : 'Analyze my vital signs: Heart Rate 104 bpm, SpO2 97%, Blood Pressure 136/88 mmHg, Temperature 38.2°C. What are the clinical risk categories and next steps?',
    },
    {
      id: 'pediatric-maternal',
      icon: Baby,
      accent: 'text-amber-600 dark:text-amber-400',
      title: 'Maternal & Child Danger Signs',
      description: 'Screen emergency warning signs in pregnancy and under-5 care.',
      prompt:
        'What are the critical pediatric danger signs in a child under 5 presenting with fever, fast breathing, and vomiting?',
    },
  ];

  const hr = arduino?.heartRate || 72;
  const spo2 = arduino?.spo2 || 98;
  const temp = arduino?.temperature || 36.8;

  return (
    <div className="flex flex-col items-center px-3 sm:px-4 py-6 sm:py-10 my-auto max-w-3xl lg:max-w-4xl mx-auto w-full min-w-0 space-y-6 sm:space-y-8">
      {/* Open-Canvas Clinical Greeting - Gemini & ChatGPT aesthetic */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="w-full min-w-0 space-y-3 text-left sm:text-center"
      >
        <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-blue-500/10 dark:bg-cyan-500/15 border border-blue-500/20 dark:border-cyan-400/30 text-xs font-semibold text-blue-700 dark:text-cyan-200">
          <AiModelIcon modelId={activeModel.id} size="xs" connected />
          <span>{activeModelName}</span>
          <span className="opacity-70 font-medium">· {activeModel.modelType}</span>
        </div>

        <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight break-words bg-gradient-to-r from-slate-900 via-blue-900 to-slate-800 dark:from-white dark:via-cyan-100 dark:to-sky-300 bg-clip-text text-transparent">
          Hello, {userName}
        </h2>

        <p className="text-sm sm:text-base font-medium text-slate-600 dark:text-slate-300">
          {t('Where would you like to start with your clinical care today?')}
        </p>

        {/* Clean Live Bio-Telemetry & Protocol Capsule */}
        <div className="inline-flex items-center gap-2.5 sm:gap-3.5 px-3.5 py-1.5 rounded-full bg-slate-100/80 dark:bg-[#142342]/75 border border-slate-200/80 dark:border-cyan-500/25 text-xs text-slate-500 dark:text-slate-400 flex-wrap sm:justify-center backdrop-blur-md shadow-xs">
          <span className="inline-flex items-center gap-1">
            <Heart size={12} className="text-rose-500 dark:text-rose-400 animate-pulse" />
            <span>HR</span>
            <strong className="text-slate-800 dark:text-slate-200 font-mono tabular-nums">{hr} bpm</strong>
          </span>
          <span className="text-slate-300 dark:text-slate-700">·</span>
          <span className="inline-flex items-center gap-1">
            <Activity size={12} className="text-blue-600 dark:text-cyan-400" />
            <span>SpO2</span>
            <strong className="text-slate-800 dark:text-slate-200 font-mono tabular-nums">{spo2}%</strong>
          </span>
          <span className="text-slate-300 dark:text-slate-700">·</span>
          <span className="inline-flex items-center gap-1">
            <Thermometer size={12} className="text-amber-500 dark:text-amber-400" />
            <strong className="text-slate-800 dark:text-slate-200 font-mono tabular-nums">{temp}°C</strong>
          </span>
          {isUgandaMOHActive && (
            <>
              <span className="text-slate-300 dark:text-slate-700">·</span>
              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                <BookOpen size={12} />
                <span>MOH Guidelines Active</span>
              </span>
            </>
          )}
        </div>
      </motion.div>

      {/* Modern 4-Card Prompt Grid - ChatGPT/Gemini card styling */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.08, duration: 0.3 }}
        className="w-full grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4"
      >
        {quickConsultations.map((item) => {
          const Icon = item.icon;
          return (
            <motion.button
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.98 }}
              key={item.id}
              type="button"
              onClick={() => onSelectPrompt(item.prompt)}
              className="p-4 sm:p-5 text-left rounded-2xl bg-white/80 dark:bg-[#12213d]/80 hover:bg-slate-50 dark:hover:bg-[#182b4f] border border-slate-200/90 dark:border-cyan-400/25 hover:border-blue-400 dark:hover:border-cyan-400 shadow-sm hover:shadow-md transition-all flex flex-col justify-between gap-3 group cursor-pointer backdrop-blur-md"
            >
              <div className="flex items-start justify-between gap-3 w-full">
                <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <Icon size={18} className={item.accent} />
                </div>
                <div className="w-7 h-7 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 group-hover:text-blue-600 dark:group-hover:text-cyan-300 transition-colors shrink-0">
                  <ArrowUpRight size={14} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                </div>
              </div>

              <div className="space-y-1 min-w-0">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-cyan-300 transition-colors">
                  {t(item.title)}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed line-clamp-2">
                  {item.description}
                </p>
              </div>
            </motion.button>
          );
        })}
      </motion.div>
    </div>
  );
};
