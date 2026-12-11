import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Mic, MicOff, ArrowUp, Check, X, Volume2, VolumeX, Globe, Search, Compass, ExternalLink } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { api } from '../api';
import {
  getTopUserInterestIds,
  getVoiceIntentById,
  resolveSmartVoiceCommand,
  searchAppEverything,
  extractGoogleSearchQuery,
  type SmartVoiceIntent
} from '../utils/smartVoiceRouter';
import { getAppLanguage, getLanguageFontProfile, setAppLanguage } from '../utils/translations';
import { applyVoiceCalibration, speechEngine } from '../utils/speechEngine';
import {
  isWebSpeechRecognitionAvailable,
  startAudioClipRecorder,
  type RecorderSessionHandle
} from '../utils/voiceTranslator';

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
  const [isRecordingClip, setIsRecordingClip] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSpeakingReply, setIsSpeakingReply] = useState(false);
  const [queryText, setQueryText] = useState('');
  const [interimText, setInterimText] = useState('');
  const [status, setStatus] = useState<'idle' | 'listening' | 'success' | 'answer' | 'error'>('idle');
  const [resultText, setResultText] = useState('');
  const [speechAvailable] = useState(() => isWebSpeechRecognitionAvailable());
  const [voiceLevel, setVoiceLevel] = useState(0);

  const recognitionRef = useRef<any>(null);
  const clipRecorderRef = useRef<RecorderSessionHandle | null>(null);
  const keepListeningRef = useRef(false);
  const isOpenRef = useRef(false);
  const resetTimerRef = useRef<number | null>(null);
  const micRafRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);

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
    if (clipRecorderRef.current) {
      clipRecorderRef.current.cancel();
      clipRecorderRef.current = null;
    }
    setIsRecordingClip(false);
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

  const launchGoogleResearchOutput = useCallback(
    (rawQuery: string) => {
      const cleanQuery = extractGoogleSearchQuery(rawQuery);
      if (!cleanQuery) return;
      if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);
      try {
        sessionStorage.setItem('doctorian_pending_research_query', cleanQuery);
      } catch {}
      onNavigate('biomatic');
      window.setTimeout(() => {
        window.dispatchEvent(new CustomEvent('doctorian-research-query', { detail: { query: cleanQuery } }));
      }, 120);
      setStatus('success');
      setResultText(`Searching Google & generating explanation for "${cleanQuery}" in Research Hub.`);
      speakResponse(`Searching Google and opening explanation for ${cleanQuery}`, getAppLanguage(), 1.04, 0.7);
      resetTimerRef.current = window.setTimeout(() => {
        if (isOpenRef.current) closeSpotlight();
      }, 1050);
    },
    [closeSpotlight, onNavigate, speakResponse]
  );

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
    } catch {}
    const summary = `Heart rate ${hr} bpm, blood oxygen ${spo2}%, blood pressure ${bp}, temperature ${temp}°C.`;
    setStatus('answer');
    setResultText(summary);
    speakResponse(summary, getAppLanguage(), 1.0, 0.85);
  }, [speakResponse]);

  const executeResolvedIntent = useCallback(
    (intent: SmartVoiceIntent, spokenPhrase?: string, explicitSearchQuery?: string) => {
      if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);

      if (intent.actionType === 'google_research') {
        launchGoogleResearchOutput(explicitSearchQuery || spokenPhrase || queryText);
        return;
      }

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

      resetTimerRef.current = window.setTimeout(() => {
        if (isOpenRef.current) closeSpotlight();
      }, 900);
    },
    [closeSpotlight, launchGoogleResearchOutput, onNavigate, queryText, readLiveVitalsOutLoud, speakResponse]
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

      // 1. Instant local resolver (includes explicit Google research triggers and all app pages/features)
      const localRes = resolveSmartVoiceCommand(clean, activeLang);
      if (localRes.matched && localRes.intent && localRes.confidence >= 0.65) {
        executeResolvedIntent(localRes.intent, clean, localRes.searchQuery);
        return true;
      }

      // 2. Cloud NLU / Gemini voice interpreter when online
      if (!forcedOffline && (typeof navigator === 'undefined' || navigator.onLine)) {
        setIsProcessing(true);
        try {
          const remote = await api.voice.interpret({
            transcript: clean,
            language: activeLang,
            userInterests: getTopUserInterestIds(5)
          });
          setIsProcessing(false);

          if (remote.openResearchGoogle || remote.interpretedIntentId === 'google_research') {
            launchGoogleResearchOutput(remote.searchQuery || clean);
            return true;
          }

          const matchedIntent =
            remote.interpretedIntentId && remote.interpretedIntentId !== 'none'
              ? getVoiceIntentById(remote.interpretedIntentId)
              : undefined;
          if (matchedIntent && remote.confidence >= 0.45) {
            executeResolvedIntent(matchedIntent, clean, remote.searchQuery);
            return true;
          }
          if (remote.spokenReply) {
            const reply = remote.spokenReply.trim().slice(0, 260);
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
        executeResolvedIntent(localRes.intent, clean, localRes.searchQuery);
        return true;
      }

      if (localRes.offlineAnswer) {
        const answer = localRes.offlineAnswer.slice(0, 260);
        setStatus('answer');
        setResultText(answer);
        speakResponse(answer, activeLang, 1.0, 0.78);
        return true;
      }

      setStatus('error');
      setResultText('No direct page match — tap "Search Google & Explain" below.');
      return false;
    },
    [closeSpotlight, executeResolvedIntent, launchGoogleResearchOutput, speakResponse]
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
      // Fallback: MediaRecorder push-to-record + server Gemini transcription
      setIsRecordingClip(true);
      setIsListening(true);
      setStatus('listening');
      keepListeningRef.current = true;
      startVoiceLevelMeter();
      void startAudioClipRecorder()
        .then((handle) => {
          clipRecorderRef.current = handle;
        })
        .catch(() => {
          setIsRecordingClip(false);
          setIsListening(false);
          setStatus('idle');
        });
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
          setResultText('Mic muted — type your search or command above.');
        }
      };

      rec.onend = () => {
        setIsListening(false);
        if (keepListeningRef.current && isOpenRef.current) {
          window.setTimeout(() => {
            if (!keepListeningRef.current || !isOpenRef.current) return;
            try {
              rec.start();
            } catch {}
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
    } catch {}
  }, [processCommand, startVoiceLevelMeter]);

  const stopClipAndTranscribe = useCallback(async () => {
    const handle = clipRecorderRef.current;
    clipRecorderRef.current = null;
    keepListeningRef.current = false;
    setIsRecordingClip(false);
    setIsListening(false);
    speechEngine.stopMicrophoneAnalyser();
    if (!handle) return;
    setIsProcessing(true);
    try {
      const { transcript } = await handle.stopAndTranscribe(getAppLanguage());
      setIsProcessing(false);
      if (transcript.trim()) {
        setQueryText(transcript.trim());
        await processCommand(transcript.trim());
      }
    } catch (err: any) {
      setIsProcessing(false);
      setStatus('error');
      setResultText(err?.message || 'Could not transcribe voice clip — type your command instead.');
    }
  }, [processCommand]);

  const openSpotlight = useCallback(
    (autoStartVoice = false) => {
      setIsOpen(true);
      setResultText('');
      setQueryText('');
      setInterimText('');
      if (autoStartVoice && speechAvailable) {
        startRecognition();
      } else {
        setStatus('idle');
      }
      window.setTimeout(() => inputRef.current?.focus(), 60);
    },
    [speechAvailable, startRecognition]
  );

  // Global triggers & Escape/outside dismiss
  useEffect(() => {
    const onGlobalOpen = () => openSpotlight(true);
    const onGlobalKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        if (isOpenRef.current) closeSpotlight();
        else openSpotlight(false);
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
    openSpotlight(false);
  };

  const handleToggleMicPause = () => {
    if (isRecordingClip) {
      void stopClipAndTranscribe();
      return;
    }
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

  const activeText = (interimText || queryText).trim();
  const matchingAppItems = useMemo(() => searchAppEverything(activeText, 5), [activeText]);

  const livePrediction = useMemo(() => {
    if (!activeText) return null;
    const res = resolveSmartVoiceCommand(activeText, getAppLanguage());
    return res.matched && res.intent && res.confidence >= 0.65 ? res.intent : null;
  }, [activeText]);

  const cleanGoogleQuery = useMemo(() => extractGoogleSearchQuery(activeText), [activeText]);

  return (
    <div ref={containerRef} className="relative flex items-center">
      {/* Upper-Bar Command & Search Trigger */}
      <button
        type="button"
        onClick={handleToggle}
        id="voice-command-header-toggle"
        aria-label={isOpen ? 'Close voice & text command' : 'Open voice & text command search'}
        title={isOpen ? 'Close command palette' : 'Voice & Text Command Search (Ctrl+J)'}
        className={`relative h-8 w-8 sm:h-9 sm:w-9 rounded-xl flex items-center justify-center transition-all duration-150 cursor-pointer shrink-0 ${
          isListening
            ? 'bg-emerald-600 text-white shadow-sm ring-1 ring-emerald-400/50'
            : isOpen
            ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 shadow-xs'
            : 'text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/[0.12] hover:text-slate-950 dark:hover:text-white hover:shadow-xs'
        }`}
      >
        {speechAvailable ? <Mic size={16} strokeWidth={1.75} /> : <Search size={16} strokeWidth={1.75} />}
      </button>

      {/* SLEEK UNCLUTTERED FLOATING VOICE + TEXT COMMAND SPOTLIGHT */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            transition={{ duration: 0.16 }}
            className="fixed top-14 sm:top-16 left-3 right-3 sm:left-auto sm:right-6 sm:w-[440px] z-[180] bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border border-slate-200/90 dark:border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden"
            role="dialog"
            aria-label="Smart Voice & Text Command"
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (queryText.trim()) void processCommand(queryText);
              }}
              className="flex items-center gap-2 px-3 py-2"
            >
              {/* Mic Button (Live SpeechRecognition OR Clip Recording Fallback) */}
              <button
                type="button"
                onClick={handleToggleMicPause}
                aria-label={isListening ? 'Stop mic & process' : 'Start voice input'}
                title={isListening ? 'Tap to stop listening' : 'Tap to speak command'}
                className={`relative w-10 h-10 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                  isListening
                    ? 'bg-emerald-500 text-white shadow-sm shadow-emerald-500/30'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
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
                ) : speechAvailable ? (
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
                    ? isRecordingClip
                      ? 'Recording audio — tap mic again to transcribe...'
                      : 'Listening — speak any command or topic...'
                    : 'Type or speak: open any page, search app, or search Google...'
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

            {/* Feedback Banner */}
            {(isProcessing || resultText || livePrediction) && (
              <div className="px-4 py-2.5 border-t border-slate-100 dark:border-slate-800/80 text-xs flex items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-950/50">
                {isProcessing ? (
                  <span className="text-slate-500 dark:text-slate-400">Processing command...</span>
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
                    onClick={() => executeResolvedIntent(livePrediction, activeText, cleanGoogleQuery)}
                    className="w-full flex items-center justify-between text-left text-slate-700 dark:text-slate-200 hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer"
                  >
                    <span className="truncate">
                      Best match: <strong className="font-semibold">{livePrediction.label}</strong>
                    </span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold shrink-0 ml-2">Open →</span>
                  </button>
                ) : null}
              </div>
            )}

            {/* Direct Google Search & Explain Output Trigger */}
            {cleanGoogleQuery && (
              <div className="px-3 py-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => launchGoogleResearchOutput(activeText)}
                  className="flex-1 min-h-[40px] px-3 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/50 border border-blue-200/80 dark:border-blue-800/60 text-blue-700 dark:text-blue-300 text-xs font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2 truncate">
                    <Globe size={15} className="shrink-0" />
                    <span className="truncate">
                      Search Google &amp; Explain &ldquo;{cleanGoogleQuery}&rdquo;
                    </span>
                  </span>
                  <span className="shrink-0 font-bold">Research Hub →</span>
                </button>
                <a
                  href={`https://www.google.com/search?q=${encodeURIComponent(cleanGoogleQuery)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Open directly on Google"
                  className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 text-xs font-medium shrink-0"
                >
                  <span>Google</span>
                  <ExternalLink size={12} />
                </a>
              </div>
            )}

            {/* Live App Pages & Features Results */}
            <div className="max-h-[260px] overflow-y-auto border-t border-slate-100 dark:border-slate-800/80 divide-y divide-slate-100/80 dark:divide-slate-800/60">
              <div className="px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 bg-slate-50/50 dark:bg-slate-950/30">
                {activeText ? 'Matching App Pages & Features' : 'Quick App Destinations'}
              </div>
              {matchingAppItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => executeResolvedIntent(item, activeText, cleanGoogleQuery)}
                  className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Compass size={15} className="text-slate-400 dark:text-slate-500 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">{item.label}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{item.subtitle}</p>
                    </div>
                  </div>
                  <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 shrink-0">Open</span>
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
