import React from 'react';
import { motion } from 'motion/react';
import {
  Stethoscope, Pill, Activity, Baby,
  ArrowUpRight, Heart, Thermometer, BookOpen, Sparkles
} from 'lucide-react';
import { useAppLanguage } from '../utils/translations';

export interface DoctorianWelcomeCanvasProps {
  onSelectPrompt: (prompt: string) => void;
  arduino?: any;
  isUgandaMOHActive?: boolean;
  userName?: string;
  activeModelName?: string;
}

export const DoctorianWelcomeCanvas: React.FC<DoctorianWelcomeCanvasProps> = ({
  onSelectPrompt,
  arduino,
  isUgandaMOHActive = true,
  userName = 'Akora Joseph',
  activeModelName = 'Doctorian Haxzyon',
}) => {
  const [, , t] = useAppLanguage();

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
    <div className="flex flex-col items-center px-2 sm:px-4 py-4 sm:py-6 my-auto max-w-3xl lg:max-w-4xl mx-auto w-full min-w-0 space-y-5 sm:space-y-6">
      {/* Open-Canvas Clinical Greeting */}
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full min-w-0 space-y-2 text-left sm:text-center"
      >
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-cyan-400 tracking-wide">
          <Sparkles size={13} />
          <span>{activeModelName}</span>
        </div>

        <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight break-words">
          Hello {userName} — {t('How can I help today?')}
        </h2>

        {/* Clean Unboxed Live Telemetry & Protocol Readout */}
        <div className="inline-flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 flex-wrap sm:justify-center">
          <span className="inline-flex items-center gap-1">
            <Heart size={12} className="text-rose-500 dark:text-rose-400" />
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
              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                <BookOpen size={12} />
                <span>UCG Guidelines Active</span>
              </span>
            </>
          )}
        </div>
      </motion.div>

      {/* Cardless Hairline Suggested Consultations */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.04 }}
        className="w-full grid grid-cols-1 sm:grid-cols-2 gap-x-6 divide-y sm:divide-y-0 border-t border-b border-slate-200/80 dark:border-slate-800/80"
      >
        {quickConsultations.map((item, idx) => {
          const Icon = item.icon;
          const borderBottomClass = idx < 2 ? 'sm:border-b sm:border-slate-200/70 sm:dark:border-slate-800/70' : '';
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectPrompt(item.prompt)}
              className={`py-3.5 px-2 text-left group cursor-pointer flex items-start gap-3 hover:bg-slate-100/60 dark:hover:bg-slate-800/30 transition-colors rounded-lg min-w-0 ${borderBottomClass}`}
            >
              <Icon size={16} className={`${item.accent} shrink-0 mt-0.5`} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs sm:text-[13px] font-semibold text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-cyan-300 transition-colors break-words">
                    {t(item.title)}
                  </h4>
                  <ArrowUpRight
                    size={13}
                    className="text-slate-400 group-hover:text-blue-600 dark:group-hover:text-cyan-400 shrink-0 transition-transform group-hover:translate-x-0.5"
                  />
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug line-clamp-2 break-words">
                  {item.description}
                </p>
              </div>
            </button>
          );
        })}
      </motion.div>
    </div>
  );
};
