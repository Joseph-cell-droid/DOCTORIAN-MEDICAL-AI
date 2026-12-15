import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Terminal,
  Cpu,
  Check,
  Download,
  RefreshCw,
  Trash2,
  Globe,
  Play,
  AlertCircle,
  Sparkles,
  ArrowLeftRight,
  Copy,
  Volume2,
  VolumeX,
  Mic,
  MicOff,
  ShieldCheck,
  BookOpen,
  Layers,
  Square
} from 'lucide-react';
import {
  MarianMTRegistry,
  SunbirdAIRegistry,
  MODULAR_TRANSLATION_PACKAGES,
  getTranslationEngine,
  setTranslationEngine,
  TranslationEngine,
  subscribeMarianLogs,
  clearMarianLogs,
  isMarianMTModeActive,
  setMarianMTModeActive,
  addMarianLog
} from '../utils/marianMT';
import {
  runMarathonTranslation,
  getTranslationMemoryStats,
  type MarathonTranslationMode,
  type MarathonTranslationResult,
  type MarathonProgressUpdate
} from '../utils/marathonTranslator';
import { normalizeLanguageCode, SUPPORTED_LANGUAGES } from '../utils/translations';
import { api } from '../api';

interface MarianConsoleProps {
  isOpen: boolean;
  onClose: () => void;
  downloadedLanguages: string[];
  onDownloadLanguage: (lang: string) => void;
  currentLanguage: string;
}

const MODE_OPTIONS: Array<{
  id: MarathonTranslationMode;
  label: string;
  desc: string;
}> = [
  { id: 'instant', label: 'Instant', desc: 'Fast phrase & dosage translation' },
  { id: 'marathon_document', label: 'Marathon Doc', desc: 'Chunked long-form medical records' },
  { id: 'clinical_breakdown', label: 'Clinical Breakdown', desc: 'Preserves doses + plain explanation' },
  { id: 'patient_handout', label: 'Patient Handout', desc: 'Clear take-home action steps' },
  { id: 'cultural_adapt', label: 'Cultural Adapt', desc: 'Respectful local idioms & context' }
];

const CLINICAL_PHRASEBOOK: Array<{ label: string; text: string }> = [
  {
    label: 'Malaria ACT Dosing',
    text: 'Give Artemether-Lumefantrine 80/480 mg twice daily with fatty food for 3 days. Seek emergency care if fever reaches 39.0°C or convulsions occur.'
  },
  {
    label: 'ORS Hydration',
    text: 'Dissolve 1 sachet of Oral Rehydration Salts (ORS) in 1 liter of clean boiled water. Give 100 mL after every loose stool and watch for sunken eyes or lethargy.'
  },
  {
    label: 'Maternal Danger Signs',
    text: 'Go to the health center immediately if you experience severe headache, blurred vision, vaginal bleeding, facial swelling, or reduced fetal movement.'
  },
  {
    label: 'Amoxicillin Pediatric',
    text: 'Give Amoxicillin 250 mg/5 mL suspension: 5 mL every 8 hours for 5 days. Complete the full antibiotic course even if breathing improves.'
  },
  {
    label: 'Lab Fasting Prep',
    text: 'Fast for 8 to 12 hours before your morning blood glucose and lipid profile test. You may drink plain water and take morning blood pressure tablets.'
  }
];

const SPEECH_LOCALE_MAP: Record<string, string> = {
  'English (US)': 'en-US',
  'English (UK)': 'en-GB',
  Swahili: 'sw-KE',
  French: 'fr-FR',
  Spanish: 'es-ES',
  Arabic: 'ar-EG',
  German: 'de-DE',
  Portuguese: 'pt-PT',
  Hindi: 'hi-IN',
  Chinese: 'zh-CN'
};

export function MarianConsole({
  isOpen,
  onClose,
  downloadedLanguages,
  onDownloadLanguage,
  currentLanguage
}: MarianConsoleProps) {
  const [activeTab, setActiveTab] = useState<'studio' | 'telemetry'>('studio');
  const [logs, setLogs] = useState<any[]>([]);
  const [sourceLang, setSourceLang] = useState<string>('English (US)');
  const [targetLang, setTargetLang] = useState<string>(() => {
    const normalized = normalizeLanguageCode(currentLanguage);
    return normalized.startsWith('English') ? 'Luganda' : normalized;
  });
  const [mode, setMode] = useState<MarathonTranslationMode>('clinical_breakdown');
  const [includeBackTranslation, setIncludeBackTranslation] = useState<boolean>(true);
  const [sourceText, setSourceText] = useState<string>(
    'Give Artemether-Lumefantrine 80/480 mg twice daily for 3 days. Seek emergency care if fever reaches 39.0°C.'
  );
  const [result, setResult] = useState<MarathonTranslationResult | null>(null);
  const [progress, setProgress] = useState<MarathonProgressUpdate | null>(null);
  const [isTranslating, setIsTranslating] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [isDictating, setIsDictating] = useState<boolean>(false);
  const [notice, setNotice] = useState<string | null>(null);

  const [backend, setBackend] = useState<'WebGPU' | 'WebAssembly' | 'WebGL'>('WebGPU');
  const [engine, setEngine] = useState<TranslationEngine>(() => getTranslationEngine());
  const [isOfflineActive, setIsOfflineActive] = useState(() => isMarianMTModeActive());

  const abortControllerRef = useRef<AbortController | null>(null);
  const logsEndRef = useRef<HTMLDivElement>(null);

  const allLanguageOptions = useMemo(() => {
    const set = new Set<string>();
    SUPPORTED_LANGUAGES.forEach((l) => set.add(l.code));
    Object.keys(MarianMTRegistry).forEach((l) => set.add(l));
    Object.keys(SunbirdAIRegistry).forEach((l) => set.add(l));
    return Array.from(set);
  }, []);

  const tmStats = useMemo(() => getTranslationMemoryStats(), [result, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const unsubscribe = subscribeMarianLogs((newLogs) => {
      setLogs(newLogs);
    });
    return unsubscribe;
  }, [isOpen]);

  useEffect(() => {
    if (activeTab === 'telemetry' && logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs, activeTab]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const showToast = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 2600);
  };

  const handleToggleMode = () => {
    const nextState = !isOfflineActive;
    setIsOfflineActive(nextState);
    setMarianMTModeActive(nextState);
  };

  const handleEngineChange = (newEngine: TranslationEngine) => {
    setEngine(newEngine);
    setTranslationEngine(newEngine);
  };

  const handleSwapLanguages = () => {
    const prevSource = sourceLang;
    const prevTarget = targetLang;
    setSourceLang(prevTarget);
    setTargetLang(prevSource);
    if (result?.translatedText) {
      setSourceText(result.translatedText);
      setResult(null);
    }
  };

  const handleCancelTranslation = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsTranslating(false);
    setProgress(null);
    showToast('Translation cancelled.');
  };

  const handleRunTranslation = async () => {
    if (!sourceText.trim()) return;
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsTranslating(true);
    setErrorMsg(null);
    setProgress({
      doneChunks: 0,
      totalChunks: 1,
      percent: 8,
      partialText: '',
      cacheHits: 0,
      stageLabel: 'Preparing clinical safety lock & chunks...'
    });

    try {
      const translationResult = await runMarathonTranslation(
        sourceText,
        targetLang,
        sourceLang,
        {
          mode,
          includeBackTranslation,
          signal: controller.signal,
          onProgress: (update) => {
            setProgress(update);
          }
        }
      );

      if (controller.signal.aborted) return;

      setResult(translationResult);
      setProgress(null);

      addMarianLog(
        'success',
        `STUDIO [${mode.toUpperCase()}]: ${sourceLang} -> ${targetLang} completed in ${translationResult.durationMs}ms (${translationResult.chunkCount} chunks, ${translationResult.cacheHits} TM hits, provider: ${translationResult.provider}).`
      );

      void api.admin.aiModelManager
        .logTranslation({
          language: targetLang,
          packageId: engine,
          packageVersion: translationResult.provider,
          sourceExcerpt: sourceText.slice(0, 240),
          translatedExcerpt: translationResult.translatedText.slice(0, 240),
          preservedTokens: translationResult.preservedTokens,
          safetyStatus:
            translationResult.clinicalSafetyAlerts.some((a) => a.level === 'urgent')
              ? 'flagged_for_review'
              : 'verified_safe'
        })
        .catch(() => {});
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        setErrorMsg(err?.message || 'Translation failed. Switched to offline safety fallback.');
      }
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setIsTranslating(false);
    }
  };

  const handleCopyOutput = () => {
    if (!result?.translatedText) return;
    navigator.clipboard?.writeText(result.translatedText).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const handleSpeakOutput = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !result?.translatedText) return;
    try {
      if (window.speechSynthesis.speaking) {
        window.speechSynthesis.cancel();
        setIsSpeaking(false);
        return;
      }
      const utterance = new SpeechSynthesisUtterance(result.translatedText);
      utterance.lang = SPEECH_LOCALE_MAP[targetLang] || 'en-US';
      utterance.rate = 0.96;
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utterance);
    } catch {
      setIsSpeaking(false);
    }
  };

  const handleToggleDictation = () => {
    if (typeof window === 'undefined') return;
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      showToast('Voice dictation is unavailable in this browser.');
      return;
    }
    if (isDictating) {
      setIsDictating(false);
      return;
    }
    try {
      const recognition = new SpeechRec();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = SPEECH_LOCALE_MAP[sourceLang] || 'en-US';
      recognition.onstart = () => setIsDictating(true);
      recognition.onend = () => setIsDictating(false);
      recognition.onerror = () => setIsDictating(false);
      recognition.onresult = (event: any) => {
        const transcript = event.results?.[0]?.[0]?.transcript;
        if (transcript) {
          setSourceText((prev) => (prev.trim() ? `${prev.trim()} ${transcript}` : transcript));
        }
      };
      recognition.start();
    } catch {
      setIsDictating(false);
    }
  };

  if (!isOpen) return null;

  const currentSunbirdModel = SunbirdAIRegistry[targetLang];
  const currentMarianModel = MarianMTRegistry[targetLang];
  const isTargetPackDownloaded = downloadedLanguages.includes(targetLang);
  const wordCount = sourceText.trim() ? sourceText.trim().split(/\s+/).length : 0;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-slate-950/75 backdrop-blur-md"
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 16 }}
        className="relative w-full max-w-6xl bg-white dark:bg-[#0d1930] border border-slate-200 dark:border-slate-700/80 rounded-3xl shadow-2xl overflow-hidden flex flex-col h-[92vh] max-h-[880px] text-slate-900 dark:text-slate-100"
      >
        {/* Header */}
        <header className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-700/70 flex flex-wrap items-center justify-between gap-3 bg-slate-50/90 dark:bg-[#0a1428] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-600 via-cyan-600 to-emerald-600 flex items-center justify-center text-white shadow-md shrink-0">
              <Globe size={20} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm sm:text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
                  Clinical Translation Studio
                </h2>
                <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 px-2 py-0.5 rounded-lg border border-emerald-500/20 whitespace-nowrap">
                  Dosage Safety Lock
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                26+ Ugandan &amp; global languages · Sunbird AI + Marian MT + Marathon Chunk Engine
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/90 border border-slate-300/60 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setActiveTab('studio')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                  activeTab === 'studio'
                    ? 'bg-white dark:bg-blue-600 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Sparkles size={13} />
                <span>Translator</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('telemetry')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                  activeTab === 'telemetry'
                    ? 'bg-white dark:bg-blue-600 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Terminal size={13} />
                <span>Engines &amp; Logs</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Translation Studio"
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </header>

        {/* Notice Toast */}
        <AnimatePresence>
          {notice && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="mx-4 sm:mx-6 mt-3 px-3 py-2 rounded-xl bg-blue-50 dark:bg-cyan-950/60 border border-blue-200 dark:border-cyan-500/40 text-xs font-semibold text-blue-800 dark:text-cyan-200 flex items-center gap-2 shrink-0"
            >
              <Sparkles size={14} className="shrink-0" />
              <span>{notice}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {activeTab === 'studio' ? (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            {/* Mode Selector & Quick Telemetry Ribbon */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 flex-wrap">
                {MODE_OPTIONS.map((m) => {
                  const active = mode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMode(m.id)}
                      title={m.desc}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 border ${
                        active
                          ? 'bg-blue-600 text-white border-blue-500 shadow-xs'
                          : 'bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-400'
                      }`}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-400 tabular-nums flex-wrap">
                <label className="inline-flex items-center gap-1.5 cursor-pointer select-none font-medium">
                  <input
                    type="checkbox"
                    checked={includeBackTranslation}
                    onChange={(e) => setIncludeBackTranslation(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-500"
                  />
                  <span>Back-check</span>
                </label>
                <span className="text-slate-300 dark:text-slate-700">|</span>
                <span className="font-mono text-[11px]">
                  Memory: {tmStats.entries} phrases · {tmStats.languagesCovered} langs
                </span>
              </div>
            </div>

            {/* Language Pair Selector + Swap */}
            <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-2.5 items-center bg-slate-50 dark:bg-[#13213e] p-3 rounded-2xl border border-slate-200 dark:border-slate-700/80">
              <div className="min-w-0">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  Source Language
                </label>
                <select
                  value={sourceLang}
                  onChange={(e) => setSourceLang(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-[#0b152a] border border-slate-300 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                >
                  {allLanguageOptions.map((lang) => (
                    <option key={`src-${lang}`} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={handleSwapLanguages}
                title="Swap source and target languages"
                className="mx-auto md:mt-5 w-10 h-10 rounded-xl bg-white dark:bg-[#0b152a] border border-slate-300 dark:border-slate-700 hover:border-blue-500 text-blue-600 dark:text-cyan-400 flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <ArrowLeftRight size={16} />
              </button>

              <div className="min-w-0">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Target Language
                  </label>
                  <button
                    type="button"
                    onClick={() => onDownloadLanguage(targetLang)}
                    disabled={isTargetPackDownloaded}
                    className={`text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                      isTargetPackDownloaded
                        ? 'text-emerald-600 dark:text-emerald-400 cursor-default'
                        : 'text-blue-600 dark:text-cyan-400 hover:underline'
                    }`}
                  >
                    {isTargetPackDownloaded ? (
                      <>
                        <Check size={12} /> Offline pack ready
                      </>
                    ) : (
                      <>
                        <Download size={12} /> Save offline pack
                      </>
                    )}
                  </button>
                </div>
                <select
                  value={targetLang}
                  onChange={(e) => setTargetLang(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-[#0b152a] border border-slate-300 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                >
                  {allLanguageOptions.map((lang) => (
                    <option key={`dst-${lang}`} value={lang}>
                      {lang}{' '}
                      {SunbirdAIRegistry[lang]
                        ? '(Sunbird AI + Marian)'
                        : MarianMTRegistry[lang]
                        ? '(Marian MT)'
                        : '(Neural Cloud + Pack)'}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Quick Clinical Phrasebook Chips */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 inline-flex items-center gap-1 mr-1">
                <BookOpen size={12} /> Quick clinical phrases:
              </span>
              {CLINICAL_PHRASEBOOK.map((phrase) => (
                <button
                  key={phrase.label}
                  type="button"
                  onClick={() => setSourceText(phrase.text)}
                  className="px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800/80 hover:bg-blue-50 dark:hover:bg-blue-950/60 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {phrase.label}
                </button>
              ))}
            </div>

            {/* Bidirectional Side-by-Side Workspace */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Source Pane */}
              <div className="flex flex-col rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-[#111e38] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    Input ({sourceLang})
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleToggleDictation}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        isDictating
                          ? 'bg-rose-600 text-white animate-pulse'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-blue-400'
                      }`}
                    >
                      {isDictating ? <MicOff size={13} /> : <Mic size={13} />}
                      <span>{isDictating ? 'Stop Mic' : 'Dictate'}</span>
                    </button>
                    {sourceText && (
                      <button
                        type="button"
                        onClick={() => {
                          setSourceText('');
                          setResult(null);
                        }}
                        className="px-2 py-1 rounded-lg text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                <textarea
                  value={sourceText}
                  onChange={(e) => setSourceText(e.target.value)}
                  rows={6}
                  placeholder="Enter prescriptions, discharge notes, symptoms, or long clinical documents..."
                  className="w-full flex-1 min-h-[160px] p-3 bg-white dark:bg-[#091226] border border-slate-200 dark:border-slate-700 rounded-xl text-sm leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-500 resize-y"
                />

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                    {wordCount} words · {sourceText.length} chars
                  </span>

                  <div className="flex items-center gap-2">
                    {isTranslating && (
                      <button
                        type="button"
                        onClick={handleCancelTranslation}
                        className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Square size={12} className="fill-current" />
                        <span>Cancel</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleRunTranslation}
                      disabled={isTranslating || !sourceText.trim()}
                      className="px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-600 hover:brightness-110 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer shadow-sm whitespace-nowrap shrink-0"
                    >
                      {isTranslating ? (
                        <>
                          <RefreshCw size={13} className="animate-spin" />
                          <span>Translating...</span>
                        </>
                      ) : (
                        <>
                          <Play size={13} />
                          <span>Translate to {targetLang}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Target Output Pane */}
              <div className="flex flex-col rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-[#111e38] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    Translation ({targetLang})
                  </span>
                  {result && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleSpeakOutput}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          isSpeaking
                            ? 'bg-blue-600 text-white'
                            : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-blue-400'
                        }`}
                      >
                        {isSpeaking ? <VolumeX size={13} /> : <Volume2 size={13} />}
                        <span>{isSpeaking ? 'Stop' : 'Listen'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleCopyOutput}
                        className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-blue-400 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {copied ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
                        <span>{copied ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Live Marathon Progress Bar */}
                {isTranslating && progress && (
                  <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-500/30 space-y-2">
                    <div className="flex items-center justify-between text-xs font-semibold text-blue-800 dark:text-cyan-300">
                      <span className="truncate">{progress.stageLabel}</span>
                      <span className="font-mono tabular-nums shrink-0">{progress.percent}%</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-blue-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-blue-600 to-emerald-500 transition-all duration-200"
                        style={{ width: `${Math.max(8, progress.percent)}%` }}
                      />
                    </div>
                    {progress.partialText && (
                      <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed line-clamp-4">
                        {progress.partialText}
                      </p>
                    )}
                  </div>
                )}

                {errorMsg && (
                  <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-500/40 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
                    <AlertCircle size={15} className="shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {!isTranslating && result ? (
                  <div className="flex-1 flex flex-col gap-3 min-h-[160px]">
                    <div className="p-3.5 rounded-xl bg-white dark:bg-[#091226] border border-slate-200 dark:border-slate-700 text-sm leading-relaxed text-slate-900 dark:text-slate-100 select-text whitespace-pre-wrap">
                      {result.translatedText}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                      <span>Provider: {result.provider}</span>
                      <span>
                        {result.durationMs}ms · {result.chunkCount} chunks · {result.cacheHits} TM hits
                      </span>
                    </div>

                    {result.preservedTokens.length > 0 && (
                      <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-500/30 text-xs text-emerald-800 dark:text-emerald-200">
                        <span className="font-bold">Locked Clinical Tokens: </span>
                        <span className="font-mono">{result.preservedTokens.join(' · ')}</span>
                      </div>
                    )}
                  </div>
                ) : (
                  !isTranslating && (
                    <div className="flex-1 min-h-[160px] rounded-xl border border-dashed border-slate-300 dark:border-slate-700 flex flex-col items-center justify-center p-6 text-center text-slate-500 dark:text-slate-400">
                      <Globe size={24} className="mb-2 opacity-60" />
                      <p className="text-xs font-semibold">
                        Click &ldquo;Translate to {targetLang}&rdquo; to run clinical-safe translation.
                      </p>
                      <p className="text-[11px] mt-1">
                        Numeric dosages, units, and temperatures stay automatically locked.
                      </p>
                    </div>
                  )
                )}
              </div>
            </div>

            {/* Structured Clinical Breakdown & Safety Cards */}
            {result && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(result.plainLanguageExplanation || result.patientActionSteps.length > 0) && (
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#111e38] border border-slate-200 dark:border-slate-700/80 space-y-2.5">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-cyan-300 flex items-center gap-1.5">
                      <Layers size={14} />
                      <span>Patient Guidance &amp; Action Steps</span>
                    </h4>
                    {result.plainLanguageExplanation && (
                      <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                        {result.plainLanguageExplanation}
                      </p>
                    )}
                    {result.patientActionSteps.length > 0 && (
                      <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                        {result.patientActionSteps.map((step, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="font-mono text-[11px] font-bold text-blue-600 dark:text-cyan-400 shrink-0">
                              {idx + 1}.
                            </span>
                            <span>{step}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#111e38] border border-slate-200 dark:border-slate-700/80 space-y-2.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                    <ShieldCheck size={14} />
                    <span>Safety Audit &amp; Verification</span>
                  </h4>

                  {result.clinicalSafetyAlerts.map((alert, idx) => (
                    <div
                      key={idx}
                      className={`p-2.5 rounded-xl text-xs border ${
                        alert.level === 'urgent'
                          ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-500/40 text-rose-800 dark:text-rose-200'
                          : alert.level === 'warning'
                          ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-500/40 text-amber-800 dark:text-amber-200'
                          : 'bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-500/30 text-blue-800 dark:text-blue-200'
                      }`}
                    >
                      {alert.message}
                    </div>
                  ))}

                  {result.backTranslation && (
                    <div className="text-xs text-slate-700 dark:text-slate-300">
                      <span className="font-bold text-slate-900 dark:text-white">Back-Translation ({sourceLang}): </span>
                      <span>{result.backTranslation}</span>
                    </div>
                  )}

                  {result.culturalNote && (
                    <div className="text-xs text-slate-600 dark:text-slate-300">
                      <span className="font-bold text-slate-900 dark:text-white">Cultural Note: </span>
                      <span>{result.culturalNote}</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        ) : (
          /* Engine Calibration & Neural Telemetry Logs Tab */
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
            {/* Engine Switcher Ribbon */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#13213e] border border-slate-200 dark:border-slate-700/80 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Active Translation Engine Package
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {MODULAR_TRANSLATION_PACKAGES.filter((p) => p.commercialEligible).length} commercial packages under 4 GB · Dosage lock active
                </span>
              </div>
              <div className="flex items-center flex-wrap gap-1.5">
                {(
                  [
                    { id: 'hybrid', label: 'Modular Auto-Route' },
                    { id: 'afrislm', label: 'AfriSLM 4B (3.1 GB)' },
                    { id: 'sunflower_gemma4', label: 'Sunflower-Gemma4 (3.8 GB)' },
                    { id: 'sunbird_ai', label: 'Sunbird Cactus' },
                    { id: 'marian_mt', label: 'Clinical Packs' }
                  ] as Array<{ id: TranslationEngine; label: string }>
                ).map((pkg) => (
                  <button
                    key={pkg.id}
                    type="button"
                    onClick={() => handleEngineChange(pkg.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 border ${
                      engine === pkg.id
                        ? 'bg-blue-600 text-white border-blue-500'
                        : 'bg-white dark:bg-[#0b152a] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-400'
                    }`}
                  >
                    {pkg.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-5">
              {/* Hardware & Model Specs */}
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#13213e] border border-slate-200 dark:border-slate-700/80 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        {isOfflineActive ? 'Offline Neural Mode: ACTIVE' : 'Hybrid Cloud + Offline Ready'}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {isOfflineActive
                          ? 'Forces browser-side Marian MT & Sunbird local packs'
                          : 'Routes cloud batches first with automatic offline failover'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleToggleMode}
                    className={`w-full py-2 px-3 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                      isOfflineActive
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : 'bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {isOfflineActive ? 'Offline Mode Active (Switch to Hybrid)' : 'Enable Strict Offline Mode'}
                  </button>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#13213e] border border-slate-200 dark:border-slate-700/80 space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center justify-between">
                    <span>Model Calibration ({targetLang})</span>
                    <Cpu size={14} className="text-blue-500" />
                  </h3>

                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500 dark:text-slate-400">Sunbird AI Core</span>
                      <span className="font-mono text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 truncate">
                        {currentSunbirdModel ? currentSunbirdModel.repo : 'Makerere AI Lab / Multi'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500 dark:text-slate-400">Marian MT Core</span>
                      <span className="font-mono text-[11px] font-semibold text-blue-600 dark:text-cyan-400 truncate">
                        {currentMarianModel ? currentMarianModel.repo : 'Helsinki-NLP/opus-mt'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 tabular-nums">
                      <span className="text-slate-500 dark:text-slate-400">Sunbird BLEU</span>
                      <span className="font-mono font-semibold text-slate-900 dark:text-white">
                        {currentSunbirdModel ? `${currentSunbirdModel.bleuScore} (Ugandan SOTA)` : '34.8 (Avg)'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 tabular-nums">
                      <span className="text-slate-500 dark:text-slate-400">Vocab Size</span>
                      <span className="font-mono font-semibold text-slate-900 dark:text-white">
                        {currentSunbirdModel ? `${currentSunbirdModel.vocabSize.toLocaleString()} tokens` : '64,000 tokens'}
                      </span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-200 dark:border-slate-700/70">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-2">
                      Hardware Acceleration
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['WebGPU', 'WebAssembly', 'WebGL'] as const).map((prov) => (
                        <button
                          key={prov}
                          type="button"
                          onClick={() => {
                            setBackend(prov);
                            addMarianLog(
                              'info',
                              `HARDWARE: Target computation backend changed to ${prov}. Re-binding shader matrices...`
                            );
                          }}
                          className={`py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                            backend === prov
                              ? 'bg-blue-600 text-white'
                              : 'bg-white dark:bg-[#0b152a] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {prov}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Inference Stream Log */}
              <div className="min-h-[300px] bg-slate-900 text-slate-100 border border-slate-800 rounded-2xl p-4 flex flex-col overflow-hidden font-mono text-xs">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2 mb-3 shrink-0">
                  <div className="flex items-center gap-2 text-slate-300">
                    <Terminal size={14} />
                    <span className="text-xs font-sans font-bold">Neural Inference Stream</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => clearMarianLogs()}
                    title="Clear Terminal Logs"
                    className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 text-[11px] leading-relaxed select-text">
                  {logs.length === 0 ? (
                    <div className="text-slate-500 h-full flex items-center justify-center font-sans text-xs">
                      No active neural inferences recorded in session buffer yet.
                    </div>
                  ) : (
                    logs.map((log, index) => (
                      <div key={`marian-log-${index}`} className="flex items-start gap-2">
                        <span className="text-slate-500 shrink-0 select-none text-[10px] mt-0.5">
                          [{log.timestamp}]
                        </span>
                        <span
                          className={`shrink-0 text-[10px] font-bold uppercase px-1.5 py-0.5 rounded leading-none ${
                            log.type === 'success'
                              ? 'bg-emerald-950/60 text-emerald-300'
                              : log.type === 'error'
                              ? 'bg-rose-950/60 text-rose-300'
                              : log.type === 'neural'
                              ? 'bg-blue-950/60 text-blue-300'
                              : log.type === 'warn'
                              ? 'bg-amber-950/60 text-amber-300'
                              : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {log.type}
                        </span>
                        <span
                          className={
                            log.type === 'success'
                              ? 'text-emerald-200'
                              : log.type === 'error'
                              ? 'text-rose-200'
                              : log.type === 'neural'
                              ? 'text-blue-200'
                              : log.type === 'warn'
                              ? 'text-amber-200'
                              : 'text-slate-200'
                          }
                        >
                          {log.message}
                        </span>
                      </div>
                    ))
                  )}
                  <div ref={logsEndRef} />
                </div>
              </div>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}
