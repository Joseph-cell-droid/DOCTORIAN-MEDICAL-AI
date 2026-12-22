import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Mic, MicOff, ArrowUp, Check, X, Volume2, VolumeX, Globe, Search, Compass, ExternalLink, Radio } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { api } from '../api';
import {
  getTopUserInterestIds,
  getVoiceIntentById,
  resolveSmartVoiceCommand,
  searchAppEverything,
  extractGoogleSearchQuery,
  parseBrowserVoiceCommand,
  type BrowserVoiceCommand,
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
  const [isAlwaysOnActive, setIsAlwaysOnActive] = useState(() => {
    try {
      return localStorage.getItem('doctorian_always_on_voice') === 'true';
    } catch {
      return false;
    }
  });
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
  const alwaysOnRecRef = useRef<any>(null);
  const clipRecorderRef = useRef<RecorderSessionHandle | null>(null);
  const keepListeningRef = useRef(false);
  const alwaysOnActiveRef = useRef(false);
  const isOpenRef = useRef(false);
  const resetTimerRef = useRef<number | null>(null);
  const micRafRef = useRef<number | null>(null);
  const silenceTimerRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);

  useEffect(() => {
    alwaysOnActiveRef.current = isAlwaysOnActive;
    try {
      localStorage.setItem('doctorian_always_on_voice', String(isAlwaysOnActive));
    } catch {}
  }, [isAlwaysOnActive]);

  const stopMicStream = useCallback(() => {
    keepListeningRef.current = false;
    if (silenceTimerRef.current) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (micRafRef.current) {
      cancelAnimationFrame(micRafRef.current);
      micRafRef.current = null;
    }
    setVoiceLevel(0);
    speechEngine.stopMicrophoneAnalyser();
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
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

  const dispatchBrowserVoiceCommand = useCallback(
    (cmd: BrowserVoiceCommand) => {
      if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);
      if (cmd.kind === 'search') {
        const detail = {
          query: cmd.query,
          scope: cmd.scope,
          mode: cmd.mode,
          readAloud: cmd.readAloud,
          newTab: cmd.newTab,
        };
        try {
          sessionStorage.setItem('doctorian_pending_research_query', cmd.query);
          sessionStorage.setItem('doctorian_pending_browser_voice_cmd', JSON.stringify(cmd));
        } catch {}
        onNavigate('biomatic');
        window.setTimeout(() => {
          window.dispatchEvent(new CustomEvent('doctorian-research-query', { detail }));
        }, 120);
        setStatus('success');
        setResultText(cmd.summary);
        speakResponse(cmd.summary, getAppLanguage(), 1.04, 0.7);
      } else {
        try {
          sessionStorage.setItem('doctorian_pending_browser_voice_cmd', JSON.stringify(cmd));
        } catch {}
        if (cmd.kind === 'browser_action') {
          if (cmd.action === 'dark_mode') {
            window.dispatchEvent(new CustomEvent('doctorian-set-theme', { detail: { dark: true } }));
          } else if (cmd.action === 'light_mode') {
            window.dispatchEvent(new CustomEvent('doctorian-set-theme', { detail: { dark: false } }));
          } else if (cmd.action === 'stop_speaking') {
            speechEngine.stopSpeaking();
          }
        }
        onNavigate('biomatic');
        window.setTimeout(() => {
          window.dispatchEvent(new CustomEvent('doctorian-browser-voice-action', { detail: cmd }));
        }, 120);
        setStatus('success');
        setResultText(cmd.summary);
        if (!(cmd.kind === 'browser_action' && (cmd.action === 'stop_speaking' || cmd.action === 'read_aloud'))) {
          speakResponse(cmd.summary, getAppLanguage(), 1.06, 0.68);
        }
      }
      resetTimerRef.current = window.setTimeout(() => {
        if (isOpenRef.current) closeSpotlight();
      }, 950);
    },
    [closeSpotlight, onNavigate, speakResponse]
  );

  const launchGoogleResearchOutput = useCallback(
    (rawQuery: string) => {
      const parsed = parseBrowserVoiceCommand(rawQuery);
      if (parsed && parsed.kind === 'search') {
        dispatchBrowserVoiceCommand(parsed);
        return;
      }
      const cleanQuery = extractGoogleSearchQuery(rawQuery);
      if (!cleanQuery) return;
      dispatchBrowserVoiceCommand({
        kind: 'search',
        query: cleanQuery,
        scope: 'all',
        mode: 'digest',
        confidence: 0.9,
        summary: `World Search: "${cleanQuery}"`,
      });
    },
    [dispatchBrowserVoiceCommand]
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

      // 0. Check structured worldwide browser & search voice grammar first (<1ms)
      const browserCmd = parseBrowserVoiceCommand(clean);
      if (browserCmd && (browserCmd.kind === 'browser_action' || browserCmd.kind === 'open_url')) {
        dispatchBrowserVoiceCommand(browserCmd);
        return true;
      }
      if (browserCmd && browserCmd.kind === 'search' && (browserCmd.scope !== 'all' || browserCmd.mode === 'ai' || browserCmd.readAloud || browserCmd.newTab)) {
        dispatchBrowserVoiceCommand(browserCmd);
        return true;
      }

      // 1. Instant local resolver (includes explicit Google research triggers and all app pages/features)
      const localRes = resolveSmartVoiceCommand(clean, activeLang);
      if (localRes.matched && localRes.intent && localRes.confidence >= 0.65) {
        executeResolvedIntent(localRes.intent, clean, localRes.searchQuery);
        return true;
      }

      // 2. General worldwide web/knowledge query routes directly into Doctorian World Search
      if (browserCmd && browserCmd.kind === 'search') {
        dispatchBrowserVoiceCommand(browserCmd);
        return true;
      }

      // Check if query is a search, research, question, or external lookup phrase
      const isSearchOrQuestion =
        /^(search|find|google|look up|research|what|how|why|who|can|is|does|tell me|explain|causes of|treatment for|guidelines for)\b/i.test(clean) ||
        clean.includes('?') ||
        clean.split(/\s+/).length >= 3;

      if (isSearchOrQuestion) {
        launchGoogleResearchOutput(clean);
        return true;
      }

      // 2. Cloud NLU / Gemini voice interpreter when online with fast 2.5s timeout
      if (!forcedOffline && (typeof navigator === 'undefined' || navigator.onLine)) {
        setIsProcessing(true);
        try {
          const remotePromise = api.voice.interpret({
            transcript: clean,
            language: activeLang,
            userInterests: getTopUserInterestIds(5)
          });
          const timeoutPromise = new Promise<null>((resolve) => setTimeout(() => resolve(null), 2500));
          const remote = await Promise.race([remotePromise, timeoutPromise]);
          setIsProcessing(false);

          if (remote && (remote.openResearchGoogle || remote.interpretedIntentId === 'google_research')) {
            launchGoogleResearchOutput(remote.searchQuery || clean);
            return true;
          }

          const matchedIntent =
            remote?.interpretedIntentId && remote.interpretedIntentId !== 'none'
              ? getVoiceIntentById(remote.interpretedIntentId)
              : undefined;
          if (matchedIntent && remote && remote.confidence >= 0.45) {
            executeResolvedIntent(matchedIntent, clean, remote.searchQuery);
            return true;
          }
          if (remote?.spokenReply) {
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

      // Universal fallback: Launch Google Research & Explanation in Research Hub for any unmatched query!
      launchGoogleResearchOutput(clean);
      return true;
    },
    [closeSpotlight, dispatchBrowserVoiceCommand, executeResolvedIntent, launchGoogleResearchOutput, speakResponse]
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

        if (finalStr.trim()) {
          if (silenceTimerRef.current) {
            window.clearTimeout(silenceTimerRef.current);
            silenceTimerRef.current = null;
          }
          const calibrated = applyVoiceCalibration(finalStr).calibrated;
          setInterimText('');
          setQueryText(calibrated);
          void processCommand(calibrated);
          return;
        }

        if (interim.trim()) {
          const calibrated = applyVoiceCalibration(interim).calibrated;
          setInterimText(calibrated);
          setQueryText(calibrated);

          if (silenceTimerRef.current) {
            window.clearTimeout(silenceTimerRef.current);
          }
          silenceTimerRef.current = window.setTimeout(() => {
            silenceTimerRef.current = null;
            if (calibrated.trim()) {
              setInterimText('');
              void processCommand(calibrated.trim());
            }
          }, 1600);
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

  // ======================================================================
  // ALWAYS-ON BACKGROUND AMBIENT VOICE INTELLIGENCE (NON-DISRUPTIVE)
  // ======================================================================
  useEffect(() => {
    if (!isAlwaysOnActive || !speechAvailable) {
      if (alwaysOnRecRef.current) {
        try {
          alwaysOnRecRef.current.stop();
        } catch {}
        alwaysOnRecRef.current = null;
      }
      return;
    }

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    const bgRec = new SpeechRecognition();
    bgRec.continuous = true;
    bgRec.interimResults = true;
    bgRec.lang = getLanguageFontProfile(getAppLanguage()).bcp47 || 'en-US';

    bgRec.onresult = (event: any) => {
      // Background always-on mode: only process if user is not already actively typing or interacting,
      // and filter out noise or short filler utterances.
      let finalStr = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) finalStr += event.results[i][0].transcript;
      }

      const clean = finalStr.trim();
      if (clean && clean.length >= 4 && !isOpenRef.current) {
        // Smart ambient voice intent execution in background without disorganizing the app layout
        const browserCmd = parseBrowserVoiceCommand(clean);
        if (browserCmd && (browserCmd.kind === 'browser_action' || browserCmd.kind === 'open_url')) {
          dispatchBrowserVoiceCommand(browserCmd);
          return;
        }
        const activeLang = getAppLanguage();
        const localRes = resolveSmartVoiceCommand(clean, activeLang);
        if (localRes.matched && localRes.intent && localRes.confidence >= 0.75) {
          executeResolvedIntent(localRes.intent, clean, localRes.searchQuery);
        } else if (browserCmd && browserCmd.kind === 'search') {
          dispatchBrowserVoiceCommand(browserCmd);
        } else if (/^(search|google|what|how|why|research)\b/i.test(clean) || clean.includes('?')) {
          launchGoogleResearchOutput(clean);
        }
      }
    };

    bgRec.onerror = () => {};
    bgRec.onend = () => {
      if (alwaysOnActiveRef.current) {
        window.setTimeout(() => {
          if (!alwaysOnActiveRef.current) return;
          try {
            bgRec.start();
          } catch {}
        }, 1000);
      }
    };

    alwaysOnRecRef.current = bgRec;
    try {
      bgRec.start();
    } catch {}

    return () => {
      if (alwaysOnRecRef.current) {
        try {
          alwaysOnRecRef.current.stop();
        } catch {}
        alwaysOnRecRef.current = null;
      }
    };
  }, [isAlwaysOnActive, speechAvailable, dispatchBrowserVoiceCommand, executeResolvedIntent, launchGoogleResearchOutput]);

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

  const liveBrowserCmd = useMemo(() => {
    if (!activeText) return null;
    return parseBrowserVoiceCommand(activeText);
  }, [activeText]);

  const livePrediction = useMemo(() => {
    if (!activeText) return null;
    const res = resolveSmartVoiceCommand(activeText, getAppLanguage());
    return res.matched && res.intent && res.confidence >= 0.65 ? res.intent : null;
  }, [activeText]);

  const cleanGoogleQuery = useMemo(() => {
    if (liveBrowserCmd?.kind === 'search') return liveBrowserCmd.query;
    return extractGoogleSearchQuery(activeText);
  }, [activeText, liveBrowserCmd]);

  return (
    <div ref={containerRef} className="relative flex items-center gap-0.5">
      {/* Compact Always-On Ambient Voice Intelligence Toggle Icon */}
      <button
        type="button"
        onClick={() => setIsAlwaysOnActive(prev => !prev)}
        aria-label={isAlwaysOnActive ? 'Pause always-on ambient voice' : 'Enable always-on ambient voice'}
        className={`relative h-8 w-8 sm:h-9 sm:w-9 rounded-xl flex items-center justify-center transition-all duration-150 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 dark:focus-visible:ring-cyan-400/40 ${
          isAlwaysOnActive
            ? 'bg-emerald-500/12 dark:bg-emerald-400/15 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/25 dark:ring-emerald-400/30'
            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.09] hover:text-slate-950 dark:hover:text-white'
        }`}
        title={isAlwaysOnActive ? 'Always-On Ambient Voice AI: Active (Click to pause)' : 'Always-On Ambient Voice AI: Off (Click to enable)'}
      >
        <Radio size={15} strokeWidth={1.7} />
      </button>

      {/* Upper-Bar Command & Search Trigger */}
      <button
        type="button"
        onClick={handleToggle}
        id="voice-command-header-toggle"
        aria-label={isOpen ? 'Close voice & text command' : 'Open voice & text command search'}
        title={isOpen ? 'Close command palette' : 'Voice & Text Command Search (Ctrl+J)'}
        className={`relative h-8 w-8 sm:h-9 sm:w-9 rounded-xl flex items-center justify-center transition-all duration-150 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 dark:focus-visible:ring-cyan-400/40 ${
          isListening
            ? 'bg-emerald-600 text-white shadow-sm'
            : isOpen
            ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 shadow-sm'
            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.09] hover:text-slate-950 dark:hover:text-white'
        }`}
      >
        {speechAvailable ? <Mic size={16} strokeWidth={1.7} /> : <Search size={16} strokeWidth={1.7} />}
      </button>

      {/* SLEEK UNCLUTTERED FLOATING VOICE + TEXT COMMAND SPOTLIGHT */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="fixed top-14 sm:top-[68px] left-3 right-3 sm:left-auto sm:right-6 sm:w-[440px] z-[180] bg-white/95 dark:bg-[#0b1528]/96 backdrop-blur-2xl border border-slate-200/85 dark:border-white/[0.1] rounded-2xl shadow-[0_20px_50px_-12px_rgba(15,23,42,0.22)] dark:shadow-[0_24px_60px_-12px_rgba(0,0,0,0.65)] overflow-hidden"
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

            {/* Hands-Free Ambient Voice Control Row */}
            <div className="px-3.5 py-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2 bg-slate-50/60 dark:bg-slate-950/40">
              <div className="flex items-center gap-2 min-w-0">
                <Radio size={14} className={isAlwaysOnActive ? 'text-emerald-500 shrink-0' : 'text-slate-400 shrink-0'} />
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 truncate">
                  Always-On Ambient Voice {isAlwaysOnActive ? '· Listening in background' : '· Paused'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsAlwaysOnActive(prev => !prev)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer shrink-0 transition-colors ${
                  isAlwaysOnActive
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {isAlwaysOnActive ? 'On' : 'Turn On'}
              </button>
            </div>

            {/* Feedback Banner */}
            {(isProcessing || resultText || liveBrowserCmd || livePrediction) && (
              <div className="px-4 py-2.5 border-t border-slate-100 dark:border-slate-800/80 text-xs flex items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-950/50">
                {isProcessing ? (
                  <span className="text-slate-500 dark:text-slate-400">Processing voice command...</span>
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
                ) : liveBrowserCmd && (liveBrowserCmd.kind === 'browser_action' || liveBrowserCmd.kind === 'open_url') ? (
                  <button
                    type="button"
                    onClick={() => dispatchBrowserVoiceCommand(liveBrowserCmd)}
                    className="w-full flex items-center justify-between text-left text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-sky-400 cursor-pointer"
                  >
                    <span className="truncate">
                      Voice action: <strong className="font-semibold">{liveBrowserCmd.summary}</strong>
                    </span>
                    <span className="text-blue-600 dark:text-sky-400 font-semibold shrink-0 ml-2">Run →</span>
                  </button>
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
                ) : liveBrowserCmd?.kind === 'search' ? (
                  <button
                    type="button"
                    onClick={() => dispatchBrowserVoiceCommand(liveBrowserCmd)}
                    className="w-full flex items-center justify-between text-left text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-sky-400 cursor-pointer"
                  >
                    <span className="truncate">
                      World search: <strong className="font-semibold">{liveBrowserCmd.summary}</strong>
                    </span>
                    <span className="text-blue-600 dark:text-sky-400 font-semibold shrink-0 ml-2">Search →</span>
                  </button>
                ) : null}
              </div>
            )}

            {/* Direct World Search & Scoped Trigger */}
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
                      {liveBrowserCmd?.kind === 'search'
                        ? liveBrowserCmd.summary
                        : `Search World Sources & AI: "${cleanGoogleQuery}"`}
                    </span>
                  </span>
                  <span className="shrink-0 font-bold">Go →</span>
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
