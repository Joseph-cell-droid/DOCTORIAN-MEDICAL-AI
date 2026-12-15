import React, { useMemo, useState } from 'react';
import {
  Languages,
  Volume2,
  VolumeX,
  Copy,
  Check,
  ShieldAlert,
  CheckCircle2,
  X,
  Activity,
  Sparkles,
  RefreshCw
} from 'lucide-react';
import {
  runMarathonTranslation,
  type MarathonTranslationResult
} from '../utils/marathonTranslator';
import { speechEngine } from '../utils/speechEngine';

const RECORD_TRANSLATION_LANGUAGES = [
  'Luganda',
  'Swahili',
  'Runyankole-Rukiga',
  'Acholi-Luo',
  'Iteso',
  'Lugbara',
  'Lango',
  'Lusoga',
  'French',
  'Arabic'
] as const;

interface VitalSignsTrendStripProps {
  vitalSigns: any[];
}

export const VitalSignsTrendStrip: React.FC<VitalSignsTrendStripProps> = React.memo(({ vitalSigns }) => {
  const ordered = useMemo(() => {
    const list = Array.isArray(vitalSigns) ? vitalSigns : [];
    return [...list].slice(0, 12).reverse();
  }, [vitalSigns]);

  const metrics = useMemo(() => {
    if (ordered.length === 0) return null;
    const hrValues = ordered.map((v) => Number(v.heart_rate) || 72);
    const sbpValues = ordered.map((v) => Number(v.systolic_bp) || 120);
    const spo2Values = ordered.map((v) => Number(v.spo2) || 98);

    const buildPath = (vals: number[], minBound: number, maxBound: number, w = 220, h = 48) => {
      if (vals.length === 1) {
        const y = h - ((Math.min(maxBound, Math.max(minBound, vals[0])) - minBound) / Math.max(1, maxBound - minBound)) * (h - 10) - 5;
        return `M 4 ${y.toFixed(1)} L ${w - 4} ${y.toFixed(1)}`;
      }
      return vals
        .map((val, idx) => {
          const x = 4 + (idx / (vals.length - 1)) * (w - 8);
          const clamped = Math.min(maxBound, Math.max(minBound, val));
          const y = h - ((clamped - minBound) / Math.max(1, maxBound - minBound)) * (h - 10) - 5;
          return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
        })
        .join(' ');
    };

    const latest = ordered[ordered.length - 1];
    return {
      count: ordered.length,
      latestHr: Number(latest?.heart_rate) || 72,
      latestBp: `${Number(latest?.systolic_bp) || 120}/${Number(latest?.diastolic_bp) || 78}`,
      latestSpo2: Number(latest?.spo2) || 98,
      hrPath: buildPath(hrValues, 45, 145),
      sbpPath: buildPath(sbpValues, 80, 190),
      spo2Path: buildPath(spo2Values, 85, 100)
    };
  }, [ordered]);

  if (!metrics) return null;

  return (
    <div className="bg-white dark:bg-[#0b1730] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
          <Activity className="w-4 h-4 text-[#0D9488]" />
          <span>Multi-Visit Physiological Trends</span>
        </div>
        <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
          Last {metrics.count} recording{metrics.count !== 1 ? 's' : ''}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Heart Rate</span>
            <span className="font-mono tabular-nums text-sm font-bold text-rose-600 dark:text-rose-400">
              {metrics.latestHr} bpm
            </span>
          </div>
          <svg viewBox="0 0 220 48" className="w-full h-11 mt-1.5" aria-hidden="true">
            <path d={metrics.hrPath} fill="none" stroke="#e11d48" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>

        <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Blood Pressure</span>
            <span className="font-mono tabular-nums text-sm font-bold text-blue-600 dark:text-cyan-400">
              {metrics.latestBp}
            </span>
          </div>
          <svg viewBox="0 0 220 48" className="w-full h-11 mt-1.5" aria-hidden="true">
            <path d={metrics.sbpPath} fill="none" stroke="#0284c7" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>

        <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">SpO2 Oxygen</span>
            <span className="font-mono tabular-nums text-sm font-bold text-emerald-600 dark:text-emerald-400">
              {metrics.latestSpo2}%
            </span>
          </div>
          <svg viewBox="0 0 220 48" className="w-full h-11 mt-1.5" aria-hidden="true">
            <path d={metrics.spo2Path} fill="none" stroke="#059669" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      </div>
    </div>
  );
});

VitalSignsTrendStrip.displayName = 'VitalSignsTrendStrip';

interface PatientCareTranslatorPanelProps {
  record: any;
  onClose: () => void;
}

export const PatientCareTranslatorPanel: React.FC<PatientCareTranslatorPanelProps> = ({
  record,
  onClose
}) => {
  const [targetLang, setTargetLang] = useState<string>('Luganda');
  const [mode, setMode] = useState<'patient_handout' | 'clinical_breakdown'>('patient_handout');
  const [isTranslating, setIsTranslating] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [stageLabel, setStageLabel] = useState('');
  const [result, setResult] = useState<MarathonTranslationResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const sourceDossierText = useMemo(() => {
    if (!record?.patient) return '';
    const p = record.patient;
    const activeRx = (record.prescriptions || []).slice(0, 4);
    const latestConsult = (record.consultations || [])[0];
    const lines: string[] = [
      `Patient Care Summary for ${p.fullName} (${p.doctorianId}).`,
      `Blood Group: ${p.bloodGroup || 'Unknown'}. Allergies: ${p.allergiesSummary || 'None documented'}.`,
      p.chronicConditionsSummary && p.chronicConditionsSummary !== 'None documented'
        ? `Chronic Conditions: ${p.chronicConditionsSummary}.`
        : '',
      latestConsult?.assessment ? `Latest Clinical Assessment: ${latestConsult.assessment}` : '',
      latestConsult?.plan ? `Care Plan: ${latestConsult.plan}` : '',
      activeRx.length > 0
        ? `Medications: ${activeRx
            .map(
              (rx: any) =>
                `${rx.medication_name} ${rx.dosage} (${rx.frequency}, ${rx.duration})${
                  rx.instructions ? ' - ' + rx.instructions : ''
                }`
            )
            .join('; ')}.`
        : '',
      record.statistics?.nextFollowUpDate
        ? `Next Follow-Up Visit: ${record.statistics.nextFollowUpDate}.`
        : 'Return to the clinic immediately if fever, chest pain, or breathing difficulty worsens.'
    ];
    return lines.filter(Boolean).join('\n');
  }, [record]);

  const handleTranslate = async () => {
    if (!sourceDossierText.trim()) return;
    setIsTranslating(true);
    setProgressPct(12);
    setStageLabel('Chunking clinical dossier & checking Translation Memory...');
    try {
      const res = await runMarathonTranslation(sourceDossierText, targetLang, 'English', {
        mode,
        includeBackTranslation: true,
        onProgress: (u) => {
          setProgressPct(u.percent);
          setStageLabel(u.stageLabel);
        }
      });
      setResult(res);
    } finally {
      setIsTranslating(false);
    }
  };

  const handleSpeak = () => {
    if (!result?.translatedText) return;
    if (isSpeaking) {
      speechEngine.stopSpeaking();
      setIsSpeaking(false);
      return;
    }
    setIsSpeaking(true);
    speechEngine.speak(result.translatedText, {
      rate: 0.96,
      onEnd: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false)
    });
  };

  const handleCopy = () => {
    if (!result?.translatedText) return;
    navigator.clipboard?.writeText(result.translatedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="bg-white dark:bg-[#0b1730] border border-blue-200 dark:border-cyan-500/35 rounded-xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-blue-600/10 dark:bg-cyan-500/15 text-blue-600 dark:text-cyan-400 flex items-center justify-center">
            <Languages className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Multilingual Patient Care Handout Translator
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Preserves medication dosages &amp; vitals with offline-ready fallback
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          aria-label="Close translator"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-2.5">
        <select
          aria-label="Select patient care language"
          value={targetLang}
          onChange={(e) => setTargetLang(e.target.value)}
          className="min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-900 dark:text-white"
        >
          {RECORD_TRANSLATION_LANGUAGES.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>

        <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setMode('patient_handout')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
              mode === 'patient_handout'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Patient Handout
          </button>
          <button
            type="button"
            onClick={() => setMode('clinical_breakdown')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
              mode === 'clinical_breakdown'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Clinical Breakdown
          </button>
        </div>

        <button
          type="button"
          onClick={handleTranslate}
          disabled={isTranslating}
          className="min-h-[40px] px-4 rounded-lg bg-[#0D9488] hover:bg-[#0F766E] disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ml-auto"
        >
          {isTranslating ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
          <span>{isTranslating ? `Translating (${progressPct}%)` : `Translate to ${targetLang}`}</span>
        </button>
      </div>

      {isTranslating && (
        <div className="space-y-1">
          <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#0D9488] to-cyan-400 transition-all duration-150"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">{stageLabel}</p>
        </div>
      )}

      {result && (
        <div className="space-y-3 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-[#0D9488] dark:text-cyan-400">{result.provider}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{result.durationMs} ms</span>
              {result.cacheHits > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{result.cacheHits} cached</span>
                </>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleSpeak}
                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 flex items-center gap-1 cursor-pointer"
              >
                {isSpeaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                <span>{isSpeaking ? 'Stop' : 'Listen'}</span>
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 flex items-center gap-1 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 whitespace-pre-wrap leading-relaxed">
            {result.translatedText}
          </div>

          {result.preservedTokens.length > 0 && (
            <div className="text-xs text-slate-600 dark:text-slate-300 font-mono">
              Dosages &amp; Vitals Locked: {result.preservedTokens.join(' · ')}
            </div>
          )}

          {result.patientActionSteps.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                Patient Action Steps ({targetLang})
              </div>
              <ul className="space-y-1">
                {result.patientActionSteps.map((step, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {result.clinicalSafetyAlerts.length > 0 && (
            <div className="space-y-1">
              {result.clinicalSafetyAlerts.map((al, i) => (
                <div
                  key={i}
                  className={`flex items-start gap-2 text-xs p-2.5 rounded-lg border ${
                    al.level === 'urgent'
                      ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                      : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200'
                  }`}
                >
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{al.message}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
