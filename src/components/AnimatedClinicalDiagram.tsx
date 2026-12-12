import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  Brain,
  Dna,
  Pause,
  Pill,
  Play,
  ShieldAlert,
  TrendingUp
} from 'lucide-react';
import type { UnifiedMedicalItem } from './ResearchEngine';

interface AnimatedClinicalDiagramProps {
  query: string;
  activeCategory: 'all' | 'trials' | 'guidelines' | 'pharma' | 'genomics' | 'epidemic';
  topItem?: UnifiedMedicalItem;
}

type DomainMode = 'pharma' | 'genomics' | 'epidemic' | 'neuro' | 'trials';

export const AnimatedClinicalDiagram: React.FC<AnimatedClinicalDiagramProps> = ({
  query,
  activeCategory,
  topItem
}) => {
  const [isPlaying, setIsPlaying] = useState(true);
  const [activeStage, setActiveStage] = useState<0 | 1 | 2>(0);

  const combined = `${query} ${topItem?.title || ''} ${topItem?.specialty || ''}`.toLowerCase();

  const mode: DomainMode = (() => {
    if (
      activeCategory === 'pharma' ||
      topItem?.type === 'pharma' ||
      Boolean(topItem?.pharmaDetails) ||
      /\b(dose|dosing|mg|vancomycin|empagliflozin|drug|renal|kdigo|egfr|pharmac|artesunate|coartem|epinephrine|tranexamic)\b/.test(
        combined
      )
    ) {
      return 'pharma';
    }
    if (
      activeCategory === 'genomics' ||
      topItem?.type === 'omics' ||
      Boolean(topItem?.omicsDetails) ||
      /\b(crispr|gene|dna|rna|pcsk9|genom|mutation|base edit|allele)\b/.test(combined)
    ) {
      return 'genomics';
    }
    if (
      activeCategory === 'epidemic' ||
      topItem?.type === 'epidemic' ||
      Boolean(topItem?.epidemicDetails) ||
      /\b(who|amr|outbreak|malaria|epidemic|surveillance|pathogen|sepsis|cholera|tb|hiv)\b/.test(combined)
    ) {
      return 'epidemic';
    }
    if (
      /\b(neuro|brain|stroke|tenecteplase|epilep|seizure|levetiracetam|alzheimer|amyloid|cognit|synap)\b/.test(
        combined
      )
    ) {
      return 'neuro';
    }
    return 'trials';
  })();

  const stagesByMode: Record<
    DomainMode,
    Array<{ title: string; summary: string; metric: string }>
  > = {
    pharma: [
      {
        title: '01. Absorption',
        summary: topItem?.pharmaDetails?.standardAdultDose || 'Rapid plasma absorption toward peak Cmax.',
        metric: 'Tmax 1.5–2h'
      },
      {
        title: '02. Distribution',
        summary: topItem?.pharmaDetails?.tdmTarget || 'Target receptor saturation within therapeutic window.',
        metric: 'AUC/MIC Optimal'
      },
      {
        title: '03. Clearance',
        summary: topItem?.pharmaDetails?.renalDoseAdjustment || 'Renal/hepatic clearance adjusted by eGFR.',
        metric: 'Trough Safe'
      }
    ],
    genomics: [
      {
        title: '01. LNP Delivery',
        summary: 'Lipid nanoparticle carrier targets hepatocyte or target cell membrane.',
        metric: topItem?.omicsDetails?.chromosomeLocation || 'Target Locus'
      },
      {
        title: '02. Base Edit',
        summary: 'Guide RNA aligns Cas editor at splice donor site without double-strand break.',
        metric: topItem?.omicsDetails?.geneSymbol || 'High Specificity'
      },
      {
        title: '03. Durable Effect',
        summary: topItem?.omicsDetails?.targetedPharmacotherapy || 'Permanent protein expression modulation.',
        metric: topItem?.omicsDetails?.expressionFoldChange || 'Long-Term'
      }
    ],
    epidemic: [
      {
        title: '01. Surveillance',
        summary: topItem?.epidemicDetails?.surveillanceRegion || 'Early sentinel case & molecular detection.',
        metric: topItem?.epidemicDetails?.classification || 'Priority Alert'
      },
      {
        title: '02. Containment',
        summary: topItem?.epidemicDetails?.isolationProtocol || 'Targeted isolation and transmission interruption.',
        metric: 'Rt < 1.0 Target'
      },
      {
        title: '03. First-Line Care',
        summary: topItem?.epidemicDetails?.firstLineTherapy || 'Immediate evidence-backed antimicrobial/antiparasitic regimen.',
        metric: topItem?.epidemicDetails?.mortalityRate || 'Survival Gain'
      }
    ],
    neuro: [
      {
        title: '01. Perfusion',
        summary: 'Preserving cerebral penumbra perfusion and oxygen delivery.',
        metric: 'Time Critical'
      },
      {
        title: '02. Synaptic Signal',
        summary: 'Modulating excitatory/inhibitory neurotransmitter balance and amyloid clearance.',
        metric: 'Neural Stability'
      },
      {
        title: '03. Functional Recovery',
        summary: topItem?.keyTakeaway || 'Attenuated cognitive decline or focal deficit recovery.',
        metric: topItem?.nntNNH || 'mRS / CDR Gain'
      }
    ],
    trials: [
      {
        title: '01. Mechanism',
        summary: 'Synergistic hemodynamic and cellular pathway activation.',
        metric: topItem?.specialty || 'Clinical Cohort'
      },
      {
        title: '02. Trial Endpoint',
        summary: topItem?.keyTakeaway || 'Divergence of active treatment vs control event curves.',
        metric: topItem?.hazardRatioPValue || 'p < 0.001'
      },
      {
        title: '03. Bedside Action',
        summary: topItem?.doctorActionStep || 'Early initiation with structured biomarker monitoring.',
        metric: topItem?.nntNNH || topItem?.evidenceGrade || 'Grade A'
      }
    ]
  };

  const stages = stagesByMode[mode];
  const currentStage = stages[activeStage];

  return (
    <div className="rounded-xl border border-slate-200/90 dark:border-[#3c4043] bg-gradient-to-br from-slate-50/90 via-white to-blue-50/40 dark:from-[#262930] dark:via-[#202124] dark:to-[#1f262d] p-3.5 space-y-3 overflow-hidden">
      {/* Header + Play/Pause Animation Control */}
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="font-semibold text-[#1a73e8] dark:text-[#8ab4f8] flex items-center gap-1.5 min-w-0 truncate">
          {mode === 'pharma' && <Pill size={13} className="shrink-0" />}
          {mode === 'genomics' && <Dna size={13} className="shrink-0" />}
          {mode === 'epidemic' && <ShieldAlert size={13} className="shrink-0 text-amber-600 dark:text-amber-400" />}
          {mode === 'neuro' && <Brain size={13} className="shrink-0" />}
          {mode === 'trials' && <Activity size={13} className="shrink-0" />}
          <span className="truncate">
            {mode === 'pharma' && 'Pharmacokinetic & Receptor Curve'}
            {mode === 'genomics' && 'CRISPR Helix & Locus Animation'}
            {mode === 'epidemic' && 'Epidemiological Containment Wave'}
            {mode === 'neuro' && 'Cerebral Perfusion & Synaptic Flow'}
            {mode === 'trials' && 'Physiology & Outcome Trajectory'}
          </span>
        </span>

        <button
          type="button"
          onClick={() => setIsPlaying((p) => !p)}
          aria-label={isPlaying ? 'Pause schematic animation' : 'Play schematic animation'}
          className="px-2 py-1 rounded-md bg-slate-100 dark:bg-[#303134] hover:bg-slate-200 dark:hover:bg-[#3c4043] text-slate-600 dark:text-slate-300 text-[10px] font-medium flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
        >
          {isPlaying ? <Pause size={10} /> : <Play size={10} />}
          <span>{isPlaying ? 'Live' : 'Paused'}</span>
        </button>
      </div>

      {/* Animated SVG Stage */}
      {mode === 'pharma' && (
        <svg viewBox="0 0 320 132" className="w-full h-32 overflow-visible" role="img" aria-label="Animated pharmacokinetic concentration curve">
          <defs>
            <linearGradient id="pharmaCurveGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#2563eb" />
              <stop offset="100%" stopColor="#10b981" />
            </linearGradient>
            <linearGradient id="pharmaFillGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.01" />
            </linearGradient>
          </defs>
          <rect x="26" y="34" width="276" height="42" rx="6" fill="rgba(16, 185, 129, 0.1)" stroke="rgba(16, 185, 129, 0.35)" strokeDasharray="3 3" />
          <text x="296" y="46" textAnchor="end" className="fill-emerald-700 dark:fill-emerald-400 text-[8px] font-mono">
            Therapeutic Window
          </text>
          <line x1="26" y1="110" x2="302" y2="110" stroke="currentColor" className="text-slate-300 dark:text-slate-600" strokeWidth="1" />
          <line x1="26" y1="14" x2="26" y2="110" stroke="currentColor" className="text-slate-300 dark:text-slate-600" strokeWidth="1" />

          <path
            d="M 26 108 C 56 102, 72 26, 102 26 C 134 26, 158 66, 192 68 C 214 69, 232 36, 252 36 C 276 36, 290 64, 302 74 L 302 110 L 26 110 Z"
            fill="url(#pharmaFillGrad)"
          />
          <motion.path
            d="M 26 108 C 56 102, 72 26, 102 26 C 134 26, 158 66, 192 68 C 214 69, 232 36, 252 36 C 276 36, 290 64, 302 74"
            fill="none"
            stroke="url(#pharmaCurveGrad)"
            strokeWidth="2.8"
            strokeLinecap="round"
            initial={{ pathLength: 0.15 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: isPlaying ? 1.5 : 0.2, ease: 'easeInOut' }}
          />
          <motion.circle
            cx={activeStage === 0 ? 102 : activeStage === 1 ? 192 : 252}
            cy={activeStage === 0 ? 26 : activeStage === 1 ? 68 : 36}
            r="5"
            fill="#2563eb"
            animate={isPlaying ? { scale: [1, 1.38, 1], opacity: [0.85, 1, 0.85] } : { scale: 1 }}
            transition={{ duration: 1.8, repeat: isPlaying ? Infinity : 0 }}
          />
          <text x="102" y="17" textAnchor="middle" className="fill-blue-700 dark:fill-[#8ab4f8] text-[8.5px] font-semibold">
            Cmax Peak
          </text>
          <text x="192" y="84" textAnchor="middle" className="fill-emerald-700 dark:fill-emerald-400 text-[8.5px] font-semibold">
            Steady Trough
          </text>
        </svg>
      )}

      {mode === 'genomics' && (
        <svg viewBox="0 0 320 124" className="w-full h-30 overflow-visible" role="img" aria-label="Animated DNA double helix molecular diagram">
          <motion.path
            d="M 18 32 Q 62 92, 106 32 T 194 32 T 282 32 T 308 62"
            fill="none"
            stroke="#4f46e5"
            strokeWidth="2.6"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: isPlaying ? 1.4 : 0.2 }}
          />
          <motion.path
            d="M 18 92 Q 62 32, 106 92 T 194 92 T 282 92 T 308 62"
            fill="none"
            stroke="#10b981"
            strokeWidth="2.6"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: isPlaying ? 1.4 : 0.2, delay: 0.12 }}
          />
          {[0, 1, 2, 3, 4, 5, 6, 7].map((idx) => {
            const x = 38 + idx * 34;
            const isTarget = idx === activeStage + 2 || idx === activeStage + 3;
            return (
              <motion.g key={idx}>
                <motion.line
                  x1={x}
                  y1={36}
                  x2={x}
                  y2={88}
                  stroke={isTarget ? '#e11d48' : '#94a3b8'}
                  strokeWidth={isTarget ? 2.4 : 1.3}
                  animate={isPlaying && isTarget ? { opacity: [0.45, 1, 0.45] } : { opacity: isTarget ? 0.95 : 0.4 }}
                  transition={{ duration: 1.5, repeat: isPlaying ? Infinity : 0, delay: idx * 0.1 }}
                />
                <circle cx={x} cy={36} r={isTarget ? 4 : 2.3} fill={isTarget ? '#e11d48' : '#4f46e5'} />
                <circle cx={x} cy={88} r={isTarget ? 4 : 2.3} fill={isTarget ? '#f59e0b' : '#10b981'} />
              </motion.g>
            );
          })}
        </svg>
      )}

      {mode === 'epidemic' && (
        <svg viewBox="0 0 320 124" className="w-full h-30 overflow-visible" role="img" aria-label="Animated epidemiological transmission wave">
          <defs>
            <linearGradient id="epiWaveGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.02" />
            </linearGradient>
          </defs>
          <line x1="20" y1="84" x2="300" y2="84" stroke="#e11d48" strokeDasharray="4 4" strokeWidth="1" strokeOpacity="0.6" />
          <text x="300" y="79" textAnchor="end" className="fill-rose-500 text-[8px] font-mono">
            Alert Threshold
          </text>
          <path
            d="M 20 100 Q 72 98, 104 54 T 176 28 T 244 68 T 300 94 L 300 106 L 20 106 Z"
            fill="url(#epiWaveGrad)"
          />
          <motion.path
            d="M 20 100 Q 72 98, 104 54 T 176 28 T 244 68 T 300 94"
            fill="none"
            stroke="#e11d48"
            strokeWidth="2.6"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: isPlaying ? 1.5 : 0.2 }}
          />
          <motion.circle
            cx={activeStage === 0 ? 104 : activeStage === 1 ? 176 : 244}
            cy={activeStage === 0 ? 54 : activeStage === 1 ? 28 : 68}
            r="5"
            fill="#e11d48"
            animate={isPlaying ? { scale: [1, 1.4, 1] } : { scale: 1 }}
            transition={{ duration: 1.8, repeat: isPlaying ? Infinity : 0 }}
          />
        </svg>
      )}

      {mode === 'neuro' && (
        <svg viewBox="0 0 320 124" className="w-full h-30 overflow-visible" role="img" aria-label="Animated neural pathway transmission schematic">
          <defs>
            <linearGradient id="neuroGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#2563eb" />
              <stop offset="100%" stopColor="#f59e0b" />
            </linearGradient>
          </defs>
          <path d="M 24 62 C 74 22, 128 22, 160 62 C 192 102, 246 102, 296 62" fill="none" stroke="rgba(37,99,235,0.22)" strokeWidth="8" strokeLinecap="round" />
          <motion.path
            d="M 24 62 C 74 22, 128 22, 160 62 C 192 102, 246 102, 296 62"
            fill="none"
            stroke="url(#neuroGrad)"
            strokeWidth="2.8"
            strokeDasharray="6 4"
            animate={isPlaying ? { strokeDashoffset: [20, 0] } : {}}
            transition={{ duration: 1.1, repeat: isPlaying ? Infinity : 0, ease: 'linear' }}
          />
          {[64, 160, 256].map((cx, i) => (
            <motion.circle
              key={cx}
              cx={cx}
              cy={62}
              r={activeStage === i ? 9 : 6}
              fill={activeStage === i ? '#f59e0b' : '#2563eb'}
              fillOpacity={activeStage === i ? 0.95 : 0.7}
              animate={isPlaying && activeStage === i ? { scale: [1, 1.25, 1] } : { scale: 1 }}
              transition={{ duration: 1.6, repeat: isPlaying ? Infinity : 0 }}
            />
          ))}
          <text x="64" y="92" textAnchor="middle" className="fill-slate-500 text-[8px] font-mono">Presynaptic</text>
          <text x="160" y="92" textAnchor="middle" className="fill-slate-500 text-[8px] font-mono">Cleft</text>
          <text x="256" y="92" textAnchor="middle" className="fill-slate-500 text-[8px] font-mono">Receptor</text>
        </svg>
      )}

      {mode === 'trials' && (
        <svg viewBox="0 0 320 124" className="w-full h-30 overflow-visible" role="img" aria-label="Animated clinical physiology and trial outcome curve">
          <line x1="16" y1="62" x2="304" y2="62" stroke="currentColor" className="text-slate-200 dark:text-slate-700" strokeDasharray="3 3" />
          <motion.path
            d="M 16 62 L 50 62 L 58 50 L 66 62 L 78 62 L 85 72 L 94 20 L 103 94 L 112 62 L 130 62 Q 144 42, 158 62 L 194 62 L 202 50 L 210 62 L 222 62 L 229 72 L 238 22 L 247 92 L 256 62 L 274 62 Q 288 44, 304 62"
            fill="none"
            stroke="#2563eb"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: isPlaying ? 1.6 : 0.2, ease: 'easeInOut' }}
          />
          <motion.path
            d="M 16 94 Q 115 80, 185 52 T 304 28"
            fill="none"
            stroke="#10b981"
            strokeWidth="2"
            strokeDasharray="4 3"
            initial={{ pathLength: 0, opacity: 0.2 }}
            animate={{ pathLength: 1, opacity: 0.95 }}
            transition={{ duration: isPlaying ? 1.4 : 0.2, delay: 0.2 }}
          />
          <motion.circle
            cx={activeStage === 0 ? 94 : activeStage === 1 ? 185 : 238}
            cy={activeStage === 0 ? 20 : activeStage === 1 ? 52 : 22}
            r="4.5"
            fill="#e11d48"
            animate={isPlaying ? { scale: [1, 1.38, 1] } : { scale: 1 }}
            transition={{ duration: 1.7, repeat: isPlaying ? Infinity : 0 }}
          />
        </svg>
      )}

      {/* Interactive Stage Buttons + Dynamic Clinical Detail Strip */}
      <div className="space-y-2 pt-1 border-t border-slate-200/75 dark:border-[#3c4043]">
        <div className="grid grid-cols-3 gap-1">
          {stages.map((st, idx) => (
            <button
              key={st.title}
              type="button"
              onClick={() => setActiveStage(idx as 0 | 1 | 2)}
              className={`px-2 py-1.5 rounded-lg text-[10.5px] font-medium text-left truncate cursor-pointer transition-colors ${
                activeStage === idx
                  ? 'bg-[#1a73e8] text-white'
                  : 'bg-slate-100/90 dark:bg-[#303134] text-slate-600 dark:text-[#bdc1c6] hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {st.title}
            </button>
          ))}
        </div>

        <div className="flex items-start justify-between gap-2 text-[11px] bg-slate-50/90 dark:bg-[#202124] rounded-lg px-2.5 py-2 border border-slate-200/70 dark:border-[#3c4043]">
          <p className="text-slate-700 dark:text-slate-200 leading-snug flex-1">
            {currentStage.summary}
          </p>
          <span className="font-mono tabular-nums text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 shrink-0 flex items-center gap-1">
            <TrendingUp size={10} />
            <span>{currentStage.metric}</span>
          </span>
        </div>
      </div>
    </div>
  );
};
