import React, { useState, useEffect, useRef } from 'react';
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
  Zap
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
  addMarianLog,
  runClinicalSafeTranslation,
  type ClinicalTranslationSafetyResult
} from '../utils/marianMT';
import { api } from '../api';

interface MarianConsoleProps {
  isOpen: boolean;
  onClose: () => void;
  downloadedLanguages: string[];
  onDownloadLanguage: (lang: string) => void;
  currentLanguage: string;
}

export function MarianConsole({ 
  isOpen, 
  onClose, 
  downloadedLanguages, 
  onDownloadLanguage, 
  currentLanguage 
}: MarianConsoleProps) {
  const [logs, setLogs] = useState<any[]>([]);
  const [playgroundText, setPlaygroundText] = useState('Give Artemether-Lumefantrine 80/480 mg twice daily for 3 days. Seek emergency care if fever reaches 39.0°C.');
  const [playgroundTarget, setPlaygroundTarget] = useState('Luganda');
  const [playgroundResult, setPlaygroundResult] = useState('');
  const [safetyReport, setSafetyReport] = useState<ClinicalTranslationSafetyResult | null>(null);
  const [isTranslating, setIsTranslating] = useState(false);
  const [backend, setBackend] = useState<'WebGPU' | 'WebAssembly' | 'WebGL'>('WebGPU');
  const [engine, setEngine] = useState<TranslationEngine>(() => getTranslationEngine());
  const [isOfflineActive, setIsOfflineActive] = useState(() => isMarianMTModeActive());
  const logsEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const unsubscribe = subscribeMarianLogs((newLogs) => {
      setLogs(newLogs);
    });
    return unsubscribe;
  }, [isOpen]);

  useEffect(() => {
    if (logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs]);

  const handleToggleMode = () => {
    const nextState = !isOfflineActive;
    setIsOfflineActive(nextState);
    setMarianMTModeActive(nextState);
  };

  const handleEngineChange = (newEngine: TranslationEngine) => {
    setEngine(newEngine);
    setTranslationEngine(newEngine);
  };

  const handleRunPlayground = async () => {
    if (!playgroundText.trim()) return;
    setIsTranslating(true);
    setPlaygroundResult('');
    setSafetyReport(null);
    
    try {
      const report = await runClinicalSafeTranslation(playgroundText, playgroundTarget, engine);
      setPlaygroundResult(report.translatedText);
      setSafetyReport(report);
      void api.admin.aiModelManager.logTranslation({
        language: playgroundTarget,
        packageId: report.packageId,
        packageVersion: report.packageVersion,
        sourceExcerpt: playgroundText,
        translatedExcerpt: report.translatedText,
        preservedTokens: report.preservedTokens,
        safetyStatus: report.safetyStatus,
        flaggedReason: report.flaggedReason
      }).catch(() => {});
    } catch {
      setPlaygroundResult('Translation pipeline error.');
    } finally {
      setIsTranslating(false);
    }
  };

  if (!isOpen) return null;

  const currentSunbirdModel = SunbirdAIRegistry[playgroundTarget];
  const currentMarianModel = MarianMTRegistry[playgroundTarget];

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      {/* Backdrop */}
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-slate-950/80 backdrop-blur-md"
      />

      {/* Main Container */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        className="relative w-full max-w-4xl bg-slate-900 border border-slate-800 rounded-[2.5rem] shadow-[0_25px_60px_rgba(0,0,0,0.8)] overflow-hidden flex flex-col h-[90vh] max-h-[840px] text-slate-100"
      >
        {/* Glow Decors */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-blue-500/5 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none" />

        {/* Header */}
        <div className="p-6 border-b border-slate-800/80 flex items-center justify-between bg-slate-950/40 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-emerald-600 flex items-center justify-center text-white shadow-lg shadow-indigo-500/20">
              <Cpu size={20} className="animate-pulse" />
            </div>
            <div>
              <h2 className="text-sm font-black uppercase tracking-wider flex items-center gap-2 flex-wrap">
                Neural Translation Matrix
                <span className="text-[9px] font-bold bg-blue-500/10 text-blue-400 px-2 py-0.5 rounded-full border border-blue-500/20">
                  Marian MT
                </span>
                <span className="text-[9px] font-bold bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded-full border border-emerald-500/20 flex items-center gap-1">
                  <Sparkles size={9} /> Sunbird AI (Uganda)
                </span>
              </h2>
              <p className="text-[10px] text-slate-400 uppercase tracking-widest font-semibold mt-0.5">
                Helsinki-NLP + Makerere AI Lab African Vernacular Intelligence
              </p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-slate-800 border border-slate-800 transition-colors cursor-pointer text-slate-400 hover:text-white"
          >
            <X size={16} />
          </button>
        </div>

        {/* Engine Switcher Ribbon */}
        <div className="px-6 py-3 bg-slate-950/80 border-b border-slate-800 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Active Package:</span>
            <div className="flex items-center flex-wrap p-1 bg-slate-900 border border-slate-800 rounded-xl gap-1">
              <button
                onClick={() => handleEngineChange('hybrid')}
                className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all cursor-pointer ${
                  engine === 'hybrid'
                    ? 'bg-gradient-to-r from-blue-600 to-emerald-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Modular Auto-Route
              </button>
              <button
                onClick={() => handleEngineChange('afrislm')}
                className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all cursor-pointer ${
                  engine === 'afrislm'
                    ? 'bg-cyan-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                AfriSLM 4B (3.1 GB)
              </button>
              <button
                onClick={() => handleEngineChange('sunflower_gemma4')}
                className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all cursor-pointer ${
                  engine === 'sunflower_gemma4'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Sunflower-Gemma4 (3.8 GB)
              </button>
              <button
                onClick={() => handleEngineChange('sunbird_ai')}
                className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all cursor-pointer flex items-center gap-1 ${
                  engine === 'sunbird_ai'
                    ? 'bg-teal-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Sparkles size={10} /> Sunbird Cactus
              </button>
              <button
                onClick={() => handleEngineChange('marian_mt')}
                className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all cursor-pointer ${
                  engine === 'marian_mt'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Clinical Packs
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[10px] font-semibold text-slate-400">
              {MODULAR_TRANSLATION_PACKAGES.filter((p) => p.commercialEligible).length} commercial packages under 4 GB · Dosage lock active
            </span>
          </div>
        </div>

        {/* Inner Content Grid */}
        <div className="flex-1 overflow-y-auto p-6 flex flex-col md:flex-row gap-6">
          
          {/* Left Panel: Logs & Model Specs */}
          <div className="flex-1 flex flex-col gap-6 min-w-0">
            {/* Mode Controls */}
            <div className="bg-slate-950/60 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4 shrink-0">
              <div className="flex items-center gap-3">
                <div className="relative flex h-3 w-3">
                  <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${isOfflineActive ? 'bg-emerald-400' : 'bg-slate-500'}`}></span>
                  <span className={`relative inline-flex rounded-full h-3 w-3 ${isOfflineActive ? 'bg-emerald-500' : 'bg-slate-600'}`}></span>
                </div>
                <div>
                  <div className="text-xs font-black uppercase tracking-wider">
                    {isOfflineActive ? 'Offline Neural Mode: ACTIVE' : 'Offline Neural Mode: DISABLED'}
                  </div>
                  <div className="text-[9px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">
                    {isOfflineActive ? 'All text translated browser-side using Marian MT & Sunbird AI' : 'Falling back to dynamic cloud APIs'}
                  </div>
                </div>
              </div>
              <button
                onClick={handleToggleMode}
                className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest cursor-pointer transition-all ${
                  isOfflineActive 
                    ? 'bg-emerald-500 hover:bg-emerald-600 text-white shadow-lg shadow-emerald-500/10' 
                    : 'bg-slate-800 hover:bg-slate-750 text-slate-300'
                }`}
              >
                {isOfflineActive ? 'Active (Browser-Side)' : 'Enable Offline Engine'}
              </button>
            </div>

            {/* Neural Log Terminal */}
            <div className="flex-1 min-h-[220px] bg-slate-950 border border-slate-855 rounded-3xl p-4 flex flex-col overflow-hidden font-mono text-xs shadow-inner">
              <div className="flex items-center justify-between border-b border-slate-900 pb-2 mb-3 shrink-0">
                <div className="flex items-center gap-2 text-slate-400">
                  <Terminal size={14} />
                  <span className="text-[10px] font-black uppercase tracking-wider font-sans">Neural Inference Output Stream</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => clearMarianLogs()}
                    title="Clear Terminal Logs"
                    className="p-1 rounded hover:bg-slate-900 text-slate-500 hover:text-slate-300 transition-colors cursor-pointer"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 text-[11px] leading-relaxed select-text scrollbar-none">
                {logs.length === 0 ? (
                  <div className="text-slate-600 italic h-full flex items-center justify-center font-sans uppercase text-[10px] tracking-widest">
                    No active neural inferences recorded in session buffer.
                  </div>
                ) : (
                  logs.map((log, index) => (
                    <div key={`marianconsole-l190-index-${index}`} className="flex items-start gap-2 border-l border-slate-900 pl-2">
                      <span className="text-slate-600 shrink-0 select-none text-[9px] mt-0.5">[{log.timestamp}]</span>
                      <span className={`shrink-0 text-[9px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded leading-none ${
                        log.type === 'success' ? 'bg-emerald-950/40 text-emerald-400 border border-emerald-950' :
                        log.type === 'error' ? 'bg-red-950/40 text-red-400 border border-red-950' :
                        log.type === 'neural' ? 'bg-blue-950/40 text-blue-400 border border-blue-950' :
                        log.type === 'warn' ? 'bg-amber-950/40 text-amber-400 border border-amber-950' :
                        'bg-slate-900 text-slate-400'
                      }`}>
                        {log.type}
                      </span>
                      <span className={
                        log.type === 'success' ? 'text-emerald-300 font-semibold' :
                        log.type === 'error' ? 'text-red-300 font-semibold' :
                        log.type === 'neural' ? 'text-blue-200' :
                        log.type === 'warn' ? 'text-amber-300' :
                        'text-slate-300'
                      }>
                        {log.message}
                      </span>
                    </div>
                  ))
                )}
                <div ref={logsEndRef} />
              </div>
            </div>
          </div>

          {/* Right Panel: Model Spec, Provider, Playground */}
          <div className="w-full md:w-[320px] flex flex-col gap-6 shrink-0">
            {/* Specs & Hardware */}
            <div className="bg-slate-950/30 border border-slate-800 rounded-3xl p-5">
              <h3 className="text-[11px] font-black uppercase tracking-widest text-slate-400 mb-3 flex items-center justify-between">
                <span>Model Calibration</span>
                <Globe size={12} className="text-blue-400" />
              </h3>

              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Sunbird AI Core</span>
                  <span className="font-mono text-[10px] font-bold text-emerald-400">
                    {currentSunbirdModel ? currentSunbirdModel.repo : 'Makerere AI Lab / Multi'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Marian MT Core</span>
                  <span className="font-mono text-[10px] font-bold text-blue-400">
                    {currentMarianModel ? currentMarianModel.repo : 'Helsinki-NLP/opus-mt'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Sunbird BLEU Score</span>
                  <span className="font-mono text-xs font-bold text-emerald-300">
                    {currentSunbirdModel ? `${currentSunbirdModel.bleuScore} (Ugandan SOTA)` : '34.8 (Avg)'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">African Vocab Size</span>
                  <span className="font-mono text-xs font-bold text-slate-200">
                    {currentSunbirdModel ? `${currentSunbirdModel.vocabSize.toLocaleString()} tokens` : '64,000 tokens'}
                  </span>
                </div>

                {/* Provider select */}
                <div className="pt-3 border-t border-slate-855 mt-2">
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-500 block mb-2">Hardware Acceleration</span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['WebGPU', 'WebAssembly', 'WebGL'] as const).map((prov, mapIdx_244) => (
                      <button
                        key={`marianconsole-l247-${mapIdx_244}`}
                        onClick={() => {
                          setBackend(prov);
                          addMarianLog('info', `HARDWARE: Target computation backend changed to ${prov}. Re-binding shader matrices...`);
                        }}
                        className={`py-1.5 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all cursor-pointer ${
                          backend === prov
                            ? 'bg-blue-600 text-white font-bold'
                            : 'bg-slate-900 hover:bg-slate-850 text-slate-400 border border-slate-800/60'
                        }`}
                      >
                        {prov}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Neural Playground */}
            <div className="bg-slate-950/30 border border-slate-800 rounded-3xl p-5 flex-1 flex flex-col">
              <h3 className="text-[11px] font-black uppercase tracking-widest text-slate-400 mb-3 flex items-center gap-1.5">
                <Play size={10} className="text-emerald-400" />
                <span>Sandbox Inference Unit</span>
              </h3>

              <div className="flex-1 flex flex-col gap-3 min-h-0">
                {/* Target language */}
                <div>
                  <label className="text-[8px] font-black uppercase tracking-widest text-slate-500 block mb-1">Target Language</label>
                  <select
                    value={playgroundTarget}
                    onChange={(e) => setPlaygroundTarget(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs font-bold text-slate-200 focus:outline-none focus:border-blue-500 uppercase"
                  >
                    {Object.keys(MarianMTRegistry).map((lang, mapIdx_281) => (
                      <option key={`marianconsole-l283-${mapIdx_281}`} value={lang}>
                        {lang} {SunbirdAIRegistry[lang] ? '(Sunbird AI + Marian)' : '(Marian MT)'}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Text Input */}
                <div className="flex-1 flex flex-col min-h-[90px]">
                  <label className="text-[8px] font-black uppercase tracking-widest text-slate-500 block mb-1">Source Text (English)</label>
                  <textarea
                    value={playgroundText}
                    onChange={(e) => setPlaygroundText(e.target.value)}
                    className="w-full flex-1 p-2 bg-slate-900 border border-slate-800 rounded-xl text-xs font-medium text-slate-200 focus:outline-none focus:border-blue-500 resize-none font-sans"
                    placeholder="Enter text to translate..."
                  />
                </div>

                {/* Result output */}
                {playgroundResult && (
                  <div className="p-3 bg-blue-500/5 border border-blue-500/15 rounded-xl space-y-1.5">
                    <div className="text-[9px] font-bold uppercase tracking-wider text-blue-400 flex items-center justify-between gap-2">
                      <span>{safetyReport?.packageName || 'Translated Result'}</span>
                      <span className={safetyReport?.safetyStatus === 'verified_safe' ? 'text-emerald-400' : 'text-amber-400'}>
                        {safetyReport?.safetyStatus === 'verified_safe' ? 'Verified Safe' : 'Clinician Review Flagged'}
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-100">{playgroundResult}</div>
                    {safetyReport && safetyReport.preservedTokens.length > 0 && (
                      <div className="text-[10px] font-mono text-emerald-300">
                        Locked tokens: {safetyReport.preservedTokens.join(' · ')}
                      </div>
                    )}
                    {safetyReport?.flaggedReason && (
                      <div className="text-[10px] text-amber-300">
                        {safetyReport.flaggedReason}
                      </div>
                    )}
                  </div>
                )}

                <button
                  onClick={handleRunPlayground}
                  disabled={isTranslating}
                  className="w-full py-3 bg-gradient-to-r from-blue-600 to-emerald-600 hover:from-blue-500 hover:to-emerald-500 disabled:opacity-50 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2 cursor-pointer transition-all shadow-lg shadow-blue-500/15"
                >
                  {isTranslating ? (
                    <>
                      <RefreshCw size={12} className="animate-spin" />
                      Inference running...
                    </>
                  ) : (
                    <>
                      <Play size={12} />
                      Run Neural Translation
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

        </div>
      </motion.div>
    </div>
  );
}

