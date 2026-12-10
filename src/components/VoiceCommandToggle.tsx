import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Mic, MicOff, ArrowUp, Check, X, Volume2, VolumeX } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { api } from '../api';
import {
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
  'dismiss',
  'never mind',
  'done'
]);

const WAVE_HEIGHTS = [0.45, 0.85, 0.65, 0.95];

export const VoiceCommandToggle: React.FC<VoiceCommandToggleProps> = ({ onNavigate }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSpeakingReply, setIsSpeakingReply] = useState(false);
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
        // ignore stop errors
      }
    }
    setIsListening(false);
  }, []);

  const closeSpotlight = useCallback(() => {
    if (resetTimerRef.current) {
      window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
    stopMicStream();
    speechEngine.stopSpeaking();
    setIsSpeakingReply(false);
    setIsOpen(false);
    setIsPaused(false);
    setQueryText('');
    setInterimText('');
    setResultText('');
    setStatus('idle');
  }, [stopMicStream]);

  const speakResponse = useCallback((text: string, langCode?: string, rate = 1.0, volume = 0.8) => {
    const bcp = getLanguageFontProfile(langCode || getAppLanguage()).bcp47;
    speechEngine.speak(text, {
      rate,
      volume,
      lang: bcp || 'en-US',
      onStart: () => setIsSpeakingReply(true),
      onEnd: () => setIsSpeakingReply(false),
      onError: () => setIsSpeakingReply(false)
    });
  }, []);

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
    const summary = `Heart rate ${hr} bpm, blood oxygen ${spo2}%, blood pressure ${bp}, temperature ${temp}°C.`;
    setStatus('answer');
    setResultText(summary);
    speakResponse(summary, getAppLanguage(), 1.0, 0.85);
  }, [speakResponse]);

  const executeResolvedIntent = useCallback(
    (intent: SmartVoiceIntent, spokenPhrase?: string) => {
      if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);

      if (intent.actionType === 'event' && intent.target === 'doctorian-read-vitals') {
        readLiveVitalsOutLoud();
        return;
      }

      if (intent.actionType === 'event' && intent.target === 'doctorian-toggle-offline') {
        const lower = (spokenPhrase || queryText).toLowerCase();
        const goOnline = /\bonline\b/.test(lower);
        localStorage.setItem('medical_forced_offline', goOnline ? 'false' : 'true');
        window.dispatchEvent(new CustomEvent('offline_forced_changed'));
        const msg = goOnline ? 'Switched to Online Mode' : 'Switched to Offline Mode';
        setStatus('success');
        setResultText(msg);
        speakResponse(msg, getAppLanguage(), 1.05, 0.72);
        resetTimerRef.current = window.setTimeout(() => closeSpotlight(), 1000);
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
      setResultText(`Opening ${intent.label}`);
      speakResponse(`Opening ${intent.label}`, getAppLanguage(), 1.08, 0.65);

      // Auto-dismiss smoothly after executing navigation/action so screen stays clean
      resetTimerRef.current = window.setTimeout(() => {
        if (isOpenRef.current) {
          closeSpotlight();
        }
      }, 950);
    },
    [closeSpotlight, onNavigate, queryText, readLiveVitalsOutLoud, speakResponse]
  );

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

      // Fast zero-latency deterministic local routing first
      const localRes = resolveSmartVoiceCommand(clean, activeLang);
      if (localRes.matched && localRes.intent && localRes.confidence >= 0.65) {
        executeResolvedIntent(localRes.intent, clean);
        return true;
      }

      // Remote conversational intelligence when online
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
            executeResolvedIntent(matchedIntent, clean);
            return true;
          }
          if (remote.spokenReply) {
            const reply = remote.spokenReply.trim().slice(0, 220);
            setStatus('answer');
            setResultText(reply);
            speakResponse(reply, activeLang, 1.0, 0.78);
            return true;
          }
        } catch {
          setIsProcessing(false);
        }
      }

      if (localRes.matched && localRes.intent) {
        executeResolvedIntent(localRes.intent, clean);
        return true;
      }

      if (localRes.offlineAnswer) {
        const answer = localRes.offlineAnswer.slice(0, 220);
        setStatus('answer');
        setResultText(answer);
        speakResponse(answer, activeLang, 1.0, 0.78);
        return true;
      }

      setStatus('error');
      setResultText('Try "video call", "check symptoms", or ask a health question.');
      return false;
    },
    [closeSpotlight, executeResolvedIntent, speakResponse]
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
        setVoiceLevel(Math.min(1, sum / (buf.length * 130)));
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
          setResultText('Mic muted — type your request above.');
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

  const openSpotlight = useCallback(() => {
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
  }, [isSupported, startRecognition]);

  // Global triggers & Escape/outside dismiss
  useEffect(() => {
    const onGlobalOpen = () => openSpotlight();
    const onGlobalKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        if (isOpenRef.current) closeSpotlight();
        else openSpotlight();
      }
    };
    window.addEventListener('doctorian-open-voice-cmd', onGlobalOpen);
    window.addEventListener('keydown', onGlobalKey);
    return () => {
      window.removeEventListener('doctorian-open-voice-cmd', onGlobalOpen);
      window.removeEventListener('keydown', onGlobalKey);
    };
  }, [closeSpotlight, openSpotlight]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeSpotlight();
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
  }, [isOpen, closeSpotlight]);

  const handleToggle = () => {
    if (isOpen) {
      closeSpotlight();
      return;
    }
    openSpotlight();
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

  // Live zero-latency prediction while speaking or typing
  const livePrediction = useMemo(() => {
    const trimmed = (interimText || queryText).trim();
    if (!trimmed) return null;
    const res = resolveSmartVoiceCommand(trimmed, getAppLanguage());
    return res.matched && res.intent && res.confidence >= 0.65 ? res.intent : null;
  }, [interimText, queryText]);

  const hasExpandedReply = Boolean(resultText || isProcessing || livePrediction);

  return (
    <div ref={containerRef} className="relative flex items-center">
      {/* Unified Modern Upper-Bar Voice AI Trigger */}
      <button
        type="button"
        onClick={handleToggle}
        id="voice-command-header-toggle"
        aria-label={isOpen ? 'Close voice command' : 'Open smart voice command'}
        title={isOpen ? 'Close voice assistant' : 'Smart Voice Command & AI'}
        className={`relative h-8 w-8 sm:h-9 sm:w-9 rounded-xl flex items-center justify-center transition-all duration-150 cursor-pointer shrink-0 ${
          isListening
            ? 'bg-emerald-600 text-white shadow-sm ring-1 ring-emerald-400/50'
            : isOpen
            ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 shadow-xs'
            : 'text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/[0.12] hover:text-slate-950 dark:hover:text-white hover:shadow-xs'
        }`}
      >
        {isListening && (
          <span
            className="absolute inset-0 rounded-xl border-2 border-emerald-400/75 pointer-events-none transition-transform duration-100"
            style={{ transform: `scale(${1 + voiceLevel * 0.25})`, opacity: 0.45 + voiceLevel * 0.55 }}
          />
        )}
        {isSupported ? <Mic size={16} strokeWidth={1.75} /> : <MicOff size={16} strokeWidth={1.75} />}
      </button>

      {/* SLEEK UNCLUTTERED FLOATING VOICE SPOTLIGHT — ZERO STACKED CARDS OR CROWDED BUTTONS */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            transition={{ duration: 0.16 }}
            className={`fixed top-14 sm:top-16 left-3 right-3 sm:left-auto sm:right-6 sm:w-[400px] z-[180] bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border border-slate-200/90 dark:border-slate-700/80 shadow-2xl transition-all ${
              hasExpandedReply ? 'rounded-3xl' : 'rounded-full'
            }`}
            role="dialog"
            aria-label="Smart Voice Command"
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (queryText.trim()) void processCommand(queryText);
              }}
              className="flex items-center gap-2 px-2 py-1.5"
            >
              {/* Reactive Waveform Orb */}
              <button
                type="button"
                onClick={handleToggleMicPause}
                disabled={!isSupported}
                aria-label={isListening ? 'Pause listening' : 'Start listening'}
                className={`relative w-10 h-10 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                  isListening
                    ? 'bg-emerald-500 text-white shadow-sm shadow-emerald-500/30'
                    : isSupported
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                }`}
              >
                {isListening ? (
                  <span className="flex items-center gap-[2.5px] h-4" aria-hidden="true">
                    {WAVE_HEIGHTS.map((base, idx) => (
                      <span
                        key={idx}
                        className="w-[2.5px] rounded-full bg-white transition-all duration-100"
                        style={{
                          height: `${Math.max(5, Math.round(6 + base * 10 * (0.25 + voiceLevel * 1.1)))}px`
                        }}
                      />
                    ))}
                  </span>
                ) : isSupported ? (
                  <Mic size={17} />
                ) : (
                  <MicOff size={17} />
                )}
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
                placeholder={
                  isListening
                    ? 'Listening — "video call", "check fever"...'
                    : isPaused
                    ? 'Paused — tap mic or type here'
                    : 'Ask or say a command...'
                }
                className="flex-1 min-w-0 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none px-1"
              />

              {queryText.trim() ? (
                <button
                  type="submit"
                  aria-label="Run command"
                  className="w-9 h-9 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 flex items-center justify-center cursor-pointer shrink-0 hover:opacity-90 transition-opacity"
                >
                  <ArrowUp size={16} />
                </button>
              ) : null}

              <button
                type="button"
                onClick={closeSpotlight}
                aria-label="Close voice command"
                className="w-9 h-9 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0 transition-colors"
              >
                <X size={16} />
              </button>
            </form>

            {/* Minimal Single-Line Intelligence Feedback (Appears ONLY when needed — zero stacked menus) */}
            {hasExpandedReply && (
              <div className="px-4 pb-3 pt-1 border-t border-slate-100 dark:border-slate-800/80 text-xs flex items-center justify-between gap-2">
                {isProcessing ? (
                  <span className="text-slate-500 dark:text-slate-400">Thinking...</span>
                ) : resultText ? (
                  <div className="flex items-start justify-between gap-2 w-full text-slate-700 dark:text-slate-200 leading-snug">
                    <div className="flex items-start gap-2 min-w-0">
                      {status === 'success' ? (
                        <Check size={14} className="text-emerald-500 shrink-0 mt-0.5" />
                      ) : status === 'answer' ? (
                        <Volume2 size={14} className="text-blue-500 shrink-0 mt-0.5" />
                      ) : null}
                      <span>{resultText}</span>
                    </div>
                    {isSpeakingReply && (
                      <button
                        type="button"
                        onClick={() => {
                          speechEngine.stopSpeaking();
                          setIsSpeakingReply(false);
                        }}
                        aria-label="Stop speaking"
                        className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0 cursor-pointer"
                      >
                        <VolumeX size={14} />
                      </button>
                    )}
                  </div>
                ) : livePrediction ? (
                  <button
                    type="button"
                    onClick={() => executeResolvedIntent(livePrediction, queryText)}
                    className="w-full flex items-center justify-between text-left text-slate-700 dark:text-slate-200 hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer"
                  >
                    <span className="truncate">
                      Instant action: <strong className="font-semibold">{livePrediction.label}</strong>
                    </span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold shrink-0 ml-2">Open →</span>
                  </button>
                ) : null}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
