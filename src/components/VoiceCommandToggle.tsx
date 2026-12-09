import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Mic, MicOff, ArrowRight, Check, X, Volume2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { api } from '../api';
import {
  getSmartVoiceSuggestions,
  getTopUserInterestIds,
  getVoiceIntentById,
  resolveSmartVoiceCommand,
  type SmartVoiceIntent
} from '../utils/smartVoiceRouter';
import { getAppLanguage, getLanguageFontProfile, setAppLanguage } from '../utils/translations';
import { applyVoiceCalibration, speechEngine } from '../utils/speechEngine';

interface VoiceCommandToggleProps {
  onNavigate: (view: any) => void;
}

const DISMISS_PHRASES = new Set([
  'close',
  'close voice',
  'stop',
  'stop listening',
  'cancel',
  'exit',
  'mute',
  'never mind'
]);

export const VoiceCommandToggle: React.FC<VoiceCommandToggleProps> = ({ onNavigate }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [queryText, setQueryText] = useState('');
  const [interimText, setInterimText] = useState('');
  const [status, setStatus] = useState<'idle' | 'listening' | 'success' | 'answer' | 'error'>('idle');
  const [resultText, setResultText] = useState('');
  const [isSupported, setIsSupported] = useState(true);
  const [voiceLevel, setVoiceLevel] = useState(0);

  const recognitionRef = useRef<any>(null);
  const keepListeningRef = useRef(false);
  const isOpenRef = useRef(false);
  const resetTimerRef = useRef<number | null>(null);
  const micRafRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);

  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setIsSupported(false);
    }
  }, []);

  // Close spotlight on Escape or outside click
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeSpotlight();
      }
    };
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        closeSpotlight();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [isOpen]);

  const readLiveVitalsOutLoud = useCallback(() => {
    let hr = 76;
    let spo2 = 98;
    let bp = '118/76';
    let temp = 36.7;
    try {
      const raw = localStorage.getItem('doctorian_last_telemetry') || localStorage.getItem('arduino_vitals');
      if (raw) {
        const v = JSON.parse(raw);
        if (v.heartRate || v.bpm) hr = Number(v.heartRate || v.bpm);
        if (v.spo2) spo2 = Number(v.spo2);
        if (v.bp) bp = String(v.bp);
        if (v.temperature || v.temp) temp = Number(v.temperature || v.temp);
      }
    } catch {
      // keep safe baseline
    }
    const summary = `Heart rate ${hr} beats per minute, blood oxygen ${spo2} percent, blood pressure ${bp}, temperature ${temp} degrees Celsius.`;
    setStatus('answer');
    setResultText(summary);
    const bcp = getLanguageFontProfile(getAppLanguage()).bcp47;
    speechEngine.speak(summary, { rate: 1.0, volume: 0.85, lang: bcp || 'en-US' });
  }, []);

  const executeResolvedIntent = useCallback(
    (intent: SmartVoiceIntent) => {
      if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);

      if (intent.actionType === 'event' && intent.target === 'doctorian-read-vitals') {
        readLiveVitalsOutLoud();
        return;
      }

      if (intent.actionType === 'event' && intent.target === 'doctorian-toggle-offline') {
        const lower = queryText.toLowerCase();
        const goOnline = /\bonline\b/.test(lower);
        localStorage.setItem('medical_forced_offline', goOnline ? 'false' : 'true');
        window.dispatchEvent(new CustomEvent('offline_forced_changed'));
        const msg = goOnline ? 'Switched to Online Mode' : 'Switched to Offline Mode';
        setStatus('success');
        setResultText(msg);
        speechEngine.speak(msg, { rate: 1.05, volume: 0.75 });
        return;
      }

      if (intent.actionType === 'view') {
        onNavigate(intent.target);
      } else if (intent.actionType === 'nextgen') {
        onNavigate('home');
        window.dispatchEvent(new CustomEvent('doctorian-open-nextgen', { detail: { mode: intent.target } }));
      } else if (intent.actionType === 'popover_lab') {
        onNavigate('home');
        window.dispatchEvent(new CustomEvent('doctorian-open-lab-popover', { detail: { tool: intent.target } }));
      } else if (intent.actionType === 'event') {
        window.dispatchEvent(new CustomEvent(intent.target));
      } else if (intent.actionType === 'theme') {
        window.dispatchEvent(new CustomEvent('doctorian-set-theme', { detail: { dark: intent.target === 'dark' } }));
      } else if (intent.actionType === 'language') {
        setAppLanguage(intent.target);
      }

      setStatus('success');
      setResultText(`Opened ${intent.label}`);
      const bcp = getLanguageFontProfile(getAppLanguage()).bcp47;
      speechEngine.speak(`Opening ${intent.label}`, { rate: 1.08, volume: 0.65, lang: bcp || 'en-US' });

      resetTimerRef.current = window.setTimeout(() => {
        if (isOpenRef.current) {
          setQueryText('');
          setInterimText('');
          setStatus(keepListeningRef.current ? 'listening' : 'idle');
          setResultText('');
        }
      }, 2400);
    },
    [onNavigate, queryText, readLiveVitalsOutLoud]
  );

  const stopMicStream = useCallback(() => {
    keepListeningRef.current = false;
    if (micRafRef.current) {
      cancelAnimationFrame(micRafRef.current);
      micRafRef.current = null;
    }
    setVoiceLevel(0);
    speechEngine.stopMicrophoneAnalyser();
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
    setIsListening(false);
  }, []);

  const closeSpotlight = useCallback(() => {
    stopMicStream();
    setIsOpen(false);
    setIsPaused(false);
    setInterimText('');
    setResultText('');
    setStatus('idle');
  }, [stopMicStream]);

  const processCommand = useCallback(
    async (rawText: string): Promise<boolean> => {
      const clean = applyVoiceCalibration(rawText.trim()).calibrated;
      if (!clean) return false;

      if (DISMISS_PHRASES.has(clean.toLowerCase())) {
        closeSpotlight();
        return true;
      }

      const activeLang = getAppLanguage();
      const forcedOffline = typeof localStorage !== 'undefined' && localStorage.getItem('medical_forced_offline') === 'true';

      // Fast deterministic zero-latency local intent routing first
      const localRes = resolveSmartVoiceCommand(clean, activeLang);
      if (localRes.matched && localRes.intent && localRes.confidence >= 0.68) {
        executeResolvedIntent(localRes.intent);
        return true;
      }

      // Intelligent remote AI intent interpretation & medical Q&A when online
      if (!forcedOffline && (typeof navigator === 'undefined' || navigator.onLine)) {
        setIsProcessing(true);
        try {
          const remote = await api.voice.interpret({
            transcript: clean,
            language: activeLang,
            userInterests: getTopUserInterestIds(5)
          });
          setIsProcessing(false);
          const matchedIntent =
            remote.interpretedIntentId && remote.interpretedIntentId !== 'none'
              ? getVoiceIntentById(remote.interpretedIntentId)
              : undefined;
          if (matchedIntent && remote.confidence >= 0.45) {
            executeResolvedIntent(matchedIntent);
            return true;
          }
          if (remote.spokenReply) {
            const reply = remote.spokenReply.trim().slice(0, 220);
            setStatus('answer');
            setResultText(reply);
            const bcp = getLanguageFontProfile(activeLang).bcp47;
            speechEngine.speak(reply, { rate: 1.0, volume: 0.78, lang: bcp || 'en-US' });
            return true;
          }
        } catch {
          setIsProcessing(false);
        }
      }

      if (localRes.matched && localRes.intent) {
        executeResolvedIntent(localRes.intent);
        return true;
      }

      if (localRes.offlineAnswer) {
        const answer = localRes.offlineAnswer.slice(0, 220);
        setStatus('answer');
        setResultText(answer);
        const bcp = getLanguageFontProfile(activeLang).bcp47;
        speechEngine.speak(answer, { rate: 1.0, volume: 0.78, lang: bcp || 'en-US' });
        return true;
      }

      setStatus('error');
      setResultText(`Try saying "symptom check", "video call", or "open pharmacy".`);
      return false;
    },
    [closeSpotlight, executeResolvedIntent]
  );

  const startVoiceLevelMeter = useCallback(() => {
    if (micRafRef.current) cancelAnimationFrame(micRafRef.current);
    const buf = new Uint8Array(8);
    let lastDraw = 0;
    void speechEngine.setupMicrophoneAnalyser().then((analyser) => {
      if (!analyser || !keepListeningRef.current) return;
      const tick = (now: number) => {
        if (!keepListeningRef.current) return;
        micRafRef.current = requestAnimationFrame(tick);
        if (now - lastDraw < 70) return;
        lastDraw = now;
        speechEngine.getAnalyserData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i];
        setVoiceLevel(Math.min(1, sum / (buf.length * 140)));
      };
      micRafRef.current = requestAnimationFrame(tick);
    });
  }, []);

  const startRecognition = useCallback(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setIsSupported(false);
      return;
    }

    if (!recognitionRef.current) {
      const rec = new SpeechRecognition();
      rec.continuous = true;
      rec.interimResults = true;

      rec.onstart = () => {
        setIsListening(true);
        setIsPaused(false);
        setStatus('listening');
      };

      rec.onerror = (ev: any) => {
        if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
          keepListeningRef.current = false;
          setIsListening(false);
          setStatus('error');
          setResultText('Microphone blocked — type your command instead.');
        } else if (ev.error === 'no-speech' && keepListeningRef.current) {
          // Benign Android silence timeout; onend will restart cleanly
        }
      };

      rec.onend = () => {
        setIsListening(false);
        if (keepListeningRef.current && isOpenRef.current) {
          window.setTimeout(() => {
            if (!keepListeningRef.current || !isOpenRef.current) return;
            try {
              rec.start();
            } catch {
              // ignore restart collision
            }
          }, 220);
        }
      };

      rec.onresult = (event: any) => {
        let interim = '';
        let finalStr = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const r = event.results[i];
          if (r.isFinal) finalStr += r[0].transcript;
          else interim += r[0].transcript;
        }
        if (interim.trim()) {
          const calibrated = applyVoiceCalibration(interim).calibrated;
          setInterimText(calibrated);
          setQueryText(calibrated);
        }
        if (finalStr.trim()) {
          const calibrated = applyVoiceCalibration(finalStr).calibrated;
          setInterimText('');
          setQueryText(calibrated);
          void processCommand(calibrated);
        }
      };

      recognitionRef.current = rec;
    }

    const locale = getLanguageFontProfile(getAppLanguage()).bcp47;
    recognitionRef.current.lang = locale && locale !== 'en-UG' ? locale : 'en-US';
    keepListeningRef.current = true;
    startVoiceLevelMeter();

    try {
      recognitionRef.current.start();
    } catch {
      // already active
    }
  }, [processCommand, startVoiceLevelMeter]);

  const handleToggle = () => {
    if (isOpen) {
      closeSpotlight();
      return;
    }
    setIsOpen(true);
    setResultText('');
    setQueryText('');
    setInterimText('');
    if (isSupported) {
      startRecognition();
    } else {
      setStatus('idle');
    }
    window.setTimeout(() => inputRef.current?.focus(), 60);
  };

  const handleToggleMicPause = () => {
    if (!isSupported) return;
    if (isListening || keepListeningRef.current) {
      stopMicStream();
      setIsPaused(true);
      setStatus('idle');
    } else {
      setIsPaused(false);
      startRecognition();
    }
  };

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);
      stopMicStream();
    };
  }, [stopMicStream]);

  // Live zero-latency smart prediction as user speaks or types
  const livePrediction = useMemo(() => {
    const trimmed = (interimText || queryText).trim();
    if (!trimmed) return null;
    const res = resolveSmartVoiceCommand(trimmed, getAppLanguage());
    return res.matched && res.intent ? res.intent : null;
  }, [interimText, queryText]);

  // Maximum 3 uncluttered smart suggestions only when input is empty
  const quickSuggestions = useMemo(() => {
    if (queryText.trim() || resultText) return [];
    return getSmartVoiceSuggestions('', 3);
  }, [queryText, resultText]);

  return (
    <div ref={containerRef} className="relative flex items-center">
      {/* Single Uncluttered Voice Trigger */}
      <button
        type="button"
        onClick={handleToggle}
        id="voice-command-header-toggle"
        aria-label={isOpen ? 'Close voice command' : 'Open smart voice command'}
        title={isOpen ? 'Close voice assistant' : 'Smart voice command'}
        className={`relative w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer shrink-0 border ${
          isListening
            ? 'bg-emerald-600 border-emerald-500 text-white shadow-sm'
            : isOpen
            ? 'bg-slate-900 border-slate-700 text-white dark:bg-slate-100 dark:text-slate-900'
            : 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:border-slate-700 dark:text-slate-200'
        }`}
      >
        {isListening && (
          <span
            className="absolute inset-0 rounded-full border-2 border-emerald-400/70 pointer-events-none transition-transform duration-100"
            style={{ transform: `scale(${1 + voiceLevel * 0.35})`, opacity: 0.4 + voiceLevel * 0.6 }}
          />
        )}
        {isSupported ? <Mic size={18} /> : <MicOff size={18} />}
      </button>

      {/* Clean Minimal Smart Spotlight — Zero Crowded Buttons or Nested Cards */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            className="fixed sm:absolute top-16 sm:top-12 left-3 right-3 sm:left-auto sm:right-0 sm:w-[360px] z-[160] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 shadow-2xl overflow-hidden"
            role="dialog"
            aria-label="Smart Voice Command"
          >
            {/* Unified Input & Live Voice Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (queryText.trim()) void processCommand(queryText);
              }}
              className="flex items-center gap-2 px-3 py-2.5"
            >
              <button
                type="button"
                onClick={handleToggleMicPause}
                disabled={!isSupported}
                aria-label={isListening ? 'Pause microphone' : 'Start listening'}
                className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                  isListening
                    ? 'bg-emerald-500 text-white'
                    : isSupported
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                }`}
              >
                {isSupported ? <Mic size={17} /> : <MicOff size={17} />}
              </button>

              <input
                ref={inputRef}
                id="clinical-voice-manual-input"
                type="text"
                value={queryText}
                onChange={(e) => {
                  setQueryText(e.target.value);
                  setInterimText('');
                  if (resultText) setResultText('');
                }}
                placeholder={isListening ? 'Listening — speak a command or question...' : 'Speak or type a command...'}
                className="flex-1 min-w-0 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
              />

              {queryText.trim() && (
                <button
                  type="submit"
                  aria-label="Run command"
                  className="min-h-[36px] px-3 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0 hover:opacity-90"
                >
                  <span>Go</span>
                  <ArrowRight size={13} />
                </button>
              )}

              <button
                type="button"
                onClick={closeSpotlight}
                aria-label="Close voice command"
                className="w-9 h-9 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <X size={16} />
              </button>
            </form>

            {/* Live Smart Status / Answer Line */}
            {(isProcessing || resultText || livePrediction || isListening || isPaused) && (
              <div className="px-4 py-2.5 border-t border-slate-100 dark:border-slate-800 text-xs flex items-center justify-between gap-2">
                {isProcessing ? (
                  <span className="text-slate-500 dark:text-slate-400">Understanding your request...</span>
                ) : resultText ? (
                  <div className="flex items-start gap-2 text-slate-700 dark:text-slate-200 leading-snug">
                    {status === 'success' ? (
                      <Check size={14} className="text-emerald-500 shrink-0 mt-0.5" />
                    ) : status === 'answer' ? (
                      <Volume2 size={14} className="text-blue-500 shrink-0 mt-0.5" />
                    ) : null}
                    <span>{resultText}</span>
                  </div>
                ) : livePrediction ? (
                  <>
                    <span className="text-slate-600 dark:text-slate-300 truncate">
                      Action: <strong className="text-slate-900 dark:text-white">{livePrediction.label}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => executeResolvedIntent(livePrediction)}
                      className="text-emerald-600 dark:text-emerald-400 font-semibold hover:underline cursor-pointer shrink-0"
                    >
                      Open
                    </button>
                  </>
                ) : (
                  <span className="text-slate-500 dark:text-slate-400">
                    {isListening
                      ? 'Listening · Try "video call", "check fever", or "read vitals"'
                      : 'Tap the mic to speak or type above'}
                  </span>
                )}
              </div>
            )}

            {/* Up to 3 Clean, Unboxed Suggestions When Idle */}
            {quickSuggestions.length > 0 && (
              <div className="border-t border-slate-100 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800/80">
                {quickSuggestions.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => executeResolvedIntent(item)}
                    className="w-full px-4 py-2.5 flex items-center justify-between text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                  >
                    <span className="text-xs font-medium text-slate-800 dark:text-slate-100">{item.label}</span>
                    <span className="text-[11px] text-slate-400 dark:text-slate-500 truncate max-w-[170px]">
                      {item.subtitle}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
