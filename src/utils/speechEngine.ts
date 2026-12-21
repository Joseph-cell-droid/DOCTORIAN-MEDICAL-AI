// High-Performance Speech-to-Text (STT) and Text-to-Speech (TTS) Engine for Doctorian Telehealth & Voice Assistant

export interface VoiceOption {
  voice: SpeechSynthesisVoice;
  name: string;
  lang: string;
  gender: 'female' | 'male' | 'neutral';
}

export interface VoiceCalibrationRule {
  id: string;
  spoken: string;
  clinical: string;
  regionHint?: string;
  isDefault?: boolean;
}

const VOICE_CALIBRATION_STORAGE_KEY = 'doctorian_voice_calibration_v1';

export const DEFAULT_VOICE_CALIBRATION_RULES: VoiceCalibrationRule[] = [
  { id: 'cal-omusujja', spoken: 'omusujja', clinical: 'malaria fever', regionHint: 'Luganda', isDefault: true },
  { id: 'cal-omushwija', spoken: 'omushwija', clinical: 'malaria fever', regionHint: 'Runyankole', isDefault: true },
  { id: 'cal-lyeto', spoken: 'lyeto', clinical: 'fever', regionHint: 'Acholi / Langi', isDefault: true },
  { id: 'cal-daktari', spoken: 'daktari', clinical: 'doctor', regionHint: 'Swahili / East Africa', isDefault: true },
  { id: 'cal-daktar', spoken: 'daktar', clinical: 'doctor', regionHint: 'Luo', isDefault: true },
  { id: 'cal-puleesa', spoken: 'puleesa', clinical: 'blood pressure', regionHint: 'Luganda', isDefault: true },
  { id: 'cal-presha', spoken: 'presha', clinical: 'blood pressure', regionHint: 'Kiswahili / Colloquial', isDefault: true },
  { id: 'cal-pressure', spoken: 'pressure', clinical: 'blood pressure', regionHint: 'Uganda English', isDefault: true },
  { id: 'cal-ekifuba', spoken: 'ekifuba', clinical: 'chest cough', regionHint: 'Luganda', isDefault: true },
  { id: 'cal-kifuba', spoken: 'kifuba', clinical: 'chest cough', regionHint: 'Bantu / Swahili', isDefault: true },
  { id: 'cal-omutwe', spoken: 'omutwe', clinical: 'headache', regionHint: 'Luganda', isDefault: true },
  { id: 'cal-olubuto', spoken: 'olubuto', clinical: 'stomach pain', regionHint: 'Luganda', isDefault: true }
];

let cachedCalibrationRules: VoiceCalibrationRule[] | null = null;
let cachedCompiledRules: Array<{
  rule: VoiceCalibrationRule;
  regex: RegExp;
  clinicalLower: string;
}> | null = null;

function invalidateCalibrationCache() {
  cachedCalibrationRules = null;
  cachedCompiledRules = null;
}

export function getVoiceCalibrationRules(): VoiceCalibrationRule[] {
  if (cachedCalibrationRules) return cachedCalibrationRules;
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    cachedCalibrationRules = [...DEFAULT_VOICE_CALIBRATION_RULES];
    return cachedCalibrationRules;
  }
  try {
    const raw = localStorage.getItem(VOICE_CALIBRATION_STORAGE_KEY);
    if (!raw) {
      cachedCalibrationRules = [...DEFAULT_VOICE_CALIBRATION_RULES];
      return cachedCalibrationRules;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      cachedCalibrationRules = [...DEFAULT_VOICE_CALIBRATION_RULES];
      return cachedCalibrationRules;
    }
    const customOnly = parsed.filter(
      (r: any) => r && typeof r.spoken === 'string' && typeof r.clinical === 'string'
    );
    const seenIds = new Set(customOnly.map((r: any) => r.id));
    cachedCalibrationRules = [
      ...customOnly,
      ...DEFAULT_VOICE_CALIBRATION_RULES.filter((d) => !seenIds.has(d.id))
    ];
    return cachedCalibrationRules;
  } catch {
    cachedCalibrationRules = [...DEFAULT_VOICE_CALIBRATION_RULES];
    return cachedCalibrationRules;
  }
}

export function addVoiceCalibrationRule(
  spoken: string,
  clinical: string,
  regionHint: string = 'Custom Accent'
): VoiceCalibrationRule[] {
  const cleanSpoken = spoken.trim();
  const cleanClinical = clinical.trim();
  const current = getVoiceCalibrationRules();
  if (!cleanSpoken || !cleanClinical) return current;

  const newRule: VoiceCalibrationRule = {
    id: `cal-custom-${Date.now()}`,
    spoken: cleanSpoken,
    clinical: cleanClinical,
    regionHint: regionHint.trim() || 'Custom Accent',
    isDefault: false
  };
  const next = [newRule, ...current.filter((r) => r.spoken.toLowerCase() !== cleanSpoken.toLowerCase())];
  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(
        VOICE_CALIBRATION_STORAGE_KEY,
        JSON.stringify(next.filter((r) => !r.isDefault))
      );
    } catch {
      // ignore storage quota errors
    }
  }
  invalidateCalibrationCache();
  cachedCalibrationRules = next;
  return next;
}

export function removeVoiceCalibrationRule(id: string): VoiceCalibrationRule[] {
  const current = getVoiceCalibrationRules();
  const next = current.filter((r) => r.id !== id || r.isDefault);
  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(
        VOICE_CALIBRATION_STORAGE_KEY,
        JSON.stringify(next.filter((r) => !r.isDefault))
      );
    } catch {
      // ignore storage quota errors
    }
  }
  invalidateCalibrationCache();
  cachedCalibrationRules = next;
  return next;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getCompiledCalibrationRules() {
  if (cachedCompiledRules) return cachedCompiledRules;
  const rules = [...getVoiceCalibrationRules()].sort((a, b) => b.spoken.length - a.spoken.length);
  cachedCompiledRules = rules
    .filter((r) => r.spoken && r.spoken.trim().length > 0)
    .map((rule) => ({
      rule,
      regex: new RegExp(`\\b${escapeRegExp(rule.spoken.trim())}\\b`, 'gi'),
      clinicalLower: rule.clinical.toLowerCase()
    }));
  return cachedCompiledRules;
}

export function applyVoiceCalibration(transcript: string): {
  calibrated: string;
  matchedRules: string[];
} {
  let output = transcript;
  const matchedRules: string[] = [];
  const compiled = getCompiledCalibrationRules();

  for (let i = 0; i < compiled.length; i++) {
    const { rule, regex, clinicalLower } = compiled[i];
    regex.lastIndex = 0;
    if (regex.test(output)) {
      if (!output.toLowerCase().includes(clinicalLower)) {
        regex.lastIndex = 0;
        output = output.replace(regex, rule.clinical);
        matchedRules.push(`${rule.spoken} → ${rule.clinical}`);
      }
    }
  }
  return { calibrated: output, matchedRules };
}

function splitTextForSpeechChunks(text: string, maxChunkLen = 190): string[] {
  if (text.length <= maxChunkLen) return [text];
  const sentences = text
    .split(/(?<=[.!?;\n])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let buffer = '';
  for (const sentence of sentences) {
    if (sentence.length > maxChunkLen) {
      if (buffer) {
        chunks.push(buffer);
        buffer = '';
      }
      const words = sentence.split(/\s+/);
      let part = '';
      for (const word of words) {
        const next = part ? `${part} ${word}` : word;
        if (next.length > maxChunkLen && part) {
          chunks.push(part);
          part = word;
        } else {
          part = next;
        }
      }
      if (part) chunks.push(part);
      continue;
    }

    const candidate = buffer ? `${buffer} ${sentence}` : sentence;
    if (candidate.length > maxChunkLen && buffer) {
      chunks.push(buffer);
      buffer = sentence;
    } else {
      buffer = candidate;
    }
  }
  if (buffer) chunks.push(buffer);
  return chunks.length > 0 ? chunks : [text];
}

class SpeechEngine {
  private recognition: any = null;
  private synthesis: SpeechSynthesis | null = null;
  private selectedVoice: SpeechSynthesisVoice | null = null;
  private cachedVoices: SpeechSynthesisVoice[] = [];
  private voiceByLangPrefix = new Map<string, SpeechSynthesisVoice>();
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private micSourceNode: MediaStreamAudioSourceNode | null = null;
  private micStream: MediaStream | null = null;
  private isListeningState: boolean = false;
  private isSpeakingState: boolean = false;
  private speechGeneration = 0;
  private keepAliveTimer: number | null = null;
  private desiredListening = false;
  private restartTimer: number | null = null;
  private activeAudioEl: HTMLAudioElement | null = null;
  private activeAudioUrl: string | null = null;
  private activeTtsAbort: AbortController | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      this.synthesis = window.speechSynthesis || null;
      this.initVoices();
      if (this.synthesis) {
        this.synthesis.onvoiceschanged = () => this.initVoices();
      }
    }
  }

  // --- VOICE SELECTION ---
  private initVoices() {
    if (!this.synthesis) return;
    const voices = this.synthesis.getVoices();
    if (voices.length === 0) return;
    this.cachedVoices = voices;
    this.voiceByLangPrefix.clear();
    for (const v of voices) {
      const fullKey = v.lang.toLowerCase();
      const prefix = fullKey.split('-')[0];
      if (!this.voiceByLangPrefix.has(fullKey)) {
        this.voiceByLangPrefix.set(fullKey, v);
      }
      if (prefix && !this.voiceByLangPrefix.has(prefix)) {
        this.voiceByLangPrefix.set(prefix, v);
      }
    }

    const preferredNames = [
      'Google US English', 'Google UK English Female', 'Samantha', 'Karen', 'Daniel',
      'Moira', 'Fiona', 'Victoria', 'Alex', 'Natural'
    ];

    let chosen: SpeechSynthesisVoice | null = null;
    for (const name of preferredNames) {
      const match = voices.find((v) => v.name.includes(name));
      if (match) {
        chosen = match;
        break;
      }
    }

    if (!chosen) {
      chosen = this.voiceByLangPrefix.get('en') || voices[0];
    }

    this.selectedVoice = chosen;
  }

  public getAvailableVoices(): SpeechSynthesisVoice[] {
    if (!this.synthesis) return [];
    if (this.cachedVoices.length === 0) {
      this.initVoices();
    }
    return this.cachedVoices.length > 0 ? this.cachedVoices : this.synthesis.getVoices();
  }

  public setVoiceByName(name: string) {
    const voices = this.getAvailableVoices();
    const match = voices.find((v) => v.name === name);
    if (match) {
      this.selectedVoice = match;
    }
  }

  public getSelectedVoiceName(): string {
    return this.selectedVoice?.name || 'Default Medical Voice';
  }

  private resolveVoiceForLang(targetLang?: string): SpeechSynthesisVoice | null {
    if (this.cachedVoices.length === 0) this.initVoices();
    if (!targetLang) return this.selectedVoice;
    const lower = targetLang.toLowerCase();
    const prefix = lower.split('-')[0];
    return (
      this.voiceByLangPrefix.get(lower) ||
      this.voiceByLangPrefix.get(prefix) ||
      this.selectedVoice
    );
  }

  private clearSpeakKeepAlive() {
    if (this.keepAliveTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.keepAliveTimer);
      this.keepAliveTimer = null;
    }
  }

  private cleanupNetworkAudio() {
    if (this.activeTtsAbort) {
      try {
        this.activeTtsAbort.abort();
      } catch {}
      this.activeTtsAbort = null;
    }
    if (this.activeAudioEl) {
      try {
        this.activeAudioEl.onended = null;
        this.activeAudioEl.onerror = null;
        this.activeAudioEl.pause();
        this.activeAudioEl.removeAttribute('src');
        this.activeAudioEl.load();
      } catch {}
      this.activeAudioEl = null;
    }
    if (this.activeAudioUrl) {
      try {
        URL.revokeObjectURL(this.activeAudioUrl);
      } catch {}
      this.activeAudioUrl = null;
    }
  }

  private playAudioElementFromBase64(
    base64: string,
    mimeType: string,
    myGen: number,
    options?: {
      rate?: number;
      volume?: number;
      onStart?: () => void;
      onEnd?: () => void;
      onError?: (err: any) => void;
    }
  ): Promise<boolean> {
    return new Promise((resolve) => {
      if (typeof window === 'undefined' || this.speechGeneration !== myGen) {
        resolve(false);
        return;
      }
      try {
        const cleanB64 = base64.includes(',') ? base64.split(',')[1] : base64;
        const binStr = atob(cleanB64);
        const bytes = new Uint8Array(binStr.length);
        for (let i = 0; i < binStr.length; i++) {
          bytes[i] = binStr.charCodeAt(i);
        }
        const blob = new Blob([bytes], { type: mimeType || 'audio/wav' });
        const url = URL.createObjectURL(blob);
        this.activeAudioUrl = url;

        const audio = new Audio(url);
        audio.playbackRate = Math.max(0.65, Math.min(1.6, options?.rate ?? 1.0));
        audio.volume = Math.max(0, Math.min(1, options?.volume ?? 1.0));
        this.activeAudioEl = audio;

        let settled = false;
        const finish = (ok: boolean) => {
          if (settled) return;
          settled = true;
          if (this.activeAudioEl === audio) {
            this.activeAudioEl = null;
          }
          if (this.activeAudioUrl === url) {
            try {
              URL.revokeObjectURL(url);
            } catch {}
            this.activeAudioUrl = null;
          }
          resolve(ok);
        };

        audio.onplay = () => {
          if (this.speechGeneration !== myGen) {
            audio.pause();
            finish(false);
            return;
          }
          this.isSpeakingState = true;
          options?.onStart?.();
        };

        audio.onended = () => {
          finish(true);
        };

        audio.onerror = () => {
          finish(false);
        };

        audio.play().catch(() => {
          finish(false);
        });
      } catch {
        resolve(false);
      }
    });
  }

  private playAudioElementFromUrl(
    audioUrl: string,
    myGen: number,
    options?: {
      rate?: number;
      volume?: number;
      onStart?: () => void;
    }
  ): Promise<boolean> {
    return new Promise((resolve) => {
      if (typeof window === 'undefined' || this.speechGeneration !== myGen) {
        resolve(false);
        return;
      }
      try {
        const audio = new Audio(audioUrl);
        audio.playbackRate = Math.max(0.65, Math.min(1.6, options?.rate ?? 1.0));
        audio.volume = Math.max(0, Math.min(1, options?.volume ?? 1.0));
        this.activeAudioEl = audio;

        let settled = false;
        const finish = (ok: boolean) => {
          if (settled) return;
          settled = true;
          if (this.activeAudioEl === audio) this.activeAudioEl = null;
          resolve(ok);
        };

        audio.onplay = () => {
          if (this.speechGeneration !== myGen) {
            audio.pause();
            finish(false);
            return;
          }
          this.isSpeakingState = true;
          options?.onStart?.();
        };
        audio.onended = () => finish(true);
        audio.onerror = () => finish(false);
        audio.play().catch(() => finish(false));
      } catch {
        resolve(false);
      }
    });
  }

  public async playAudioBase64(
    audioBase64: string,
    mimeType: string = 'audio/wav',
    options?: {
      rate?: number;
      volume?: number;
      onStart?: () => void;
      onEnd?: () => void;
      onError?: (err: any) => void;
    }
  ): Promise<boolean> {
    if (!audioBase64) return false;
    this.stopSpeaking();
    const myGen = ++this.speechGeneration;
    this.isSpeakingState = true;
    const played = await this.playAudioElementFromBase64(audioBase64, mimeType, myGen, options);
    if (this.speechGeneration === myGen) {
      this.isSpeakingState = false;
      if (played) options?.onEnd?.();
      else options?.onError?.('Network audio playback interrupted');
    }
    return played;
  }

  private speakWithBrowserFallback(
    cleanText: string,
    myGen: number,
    options?: {
      rate?: number;
      pitch?: number;
      volume?: number;
      lang?: string;
      onStart?: () => void;
      onEnd?: () => void;
      onError?: (err: any) => void;
    },
    alreadyStarted = false
  ) {
    if (!this.synthesis || this.speechGeneration !== myGen) {
      this.isSpeakingState = false;
      if (!this.synthesis) options?.onError?.('Speech Synthesis not supported in this browser.');
      return;
    }

    const chunks = splitTextForSpeechChunks(cleanText, 190);
    const voice = this.resolveVoiceForLang(options?.lang);
    let idx = 0;
    let startedNotified = alreadyStarted;

    this.isSpeakingState = true;
    // Chrome/Desktop TTS 15-second pause-bug keepalive
    if (typeof window !== 'undefined') {
      this.clearSpeakKeepAlive();
      this.keepAliveTimer = window.setInterval(() => {
        if (!this.synthesis || this.speechGeneration !== myGen) {
          this.clearSpeakKeepAlive();
          return;
        }
        if (this.synthesis.speaking && !this.synthesis.paused) {
          this.synthesis.pause();
          this.synthesis.resume();
        }
      }, 10500);
    }

    const speakNext = () => {
      if (!this.synthesis || this.speechGeneration !== myGen) return;
      if (idx >= chunks.length) {
        this.clearSpeakKeepAlive();
        this.isSpeakingState = false;
        options?.onEnd?.();
        return;
      }

      const utterance = new SpeechSynthesisUtterance(chunks[idx++]);
      if (options?.lang) utterance.lang = options.lang;
      if (voice) utterance.voice = voice;
      utterance.rate = options?.rate ?? 1.0;
      utterance.pitch = options?.pitch ?? 1.0;
      utterance.volume = options?.volume ?? 1.0;

      utterance.onstart = () => {
        if (this.speechGeneration !== myGen) return;
        this.isSpeakingState = true;
        if (!startedNotified) {
          startedNotified = true;
          options?.onStart?.();
        }
      };

      utterance.onend = () => {
        if (this.speechGeneration !== myGen) return;
        speakNext();
      };

      utterance.onerror = (e) => {
        if (this.speechGeneration !== myGen) return;
        this.clearSpeakKeepAlive();
        this.isSpeakingState = false;
        console.warn('[SpeechEngine TTS Error]', e);
        options?.onError?.(e);
      };

      this.synthesis.speak(utterance);
    };

    speakNext();
  }

  // --- TEXT TO SPEECH (NETWORK AI VOICE FIRST + BROWSER FALLBACK) ---
  public speak(
    text: string,
    options?: {
      rate?: number;
      pitch?: number;
      volume?: number;
      lang?: string;
      voice?: string;
      style?: string;
      forceLocal?: boolean;
      onStart?: () => void;
      onEnd?: () => void;
      onError?: (err: any) => void;
    }
  ) {
    this.stopSpeaking();

    const cleanText = text
      .replace(/[*_#~`]/g, '')
      .replace(/\[(.*?)\]\(.*?\)/g, '$1')
      .replace(/https?:\/\/\S+/g, '')
      .replace(/🤖|👋|🩺|🫀|🫁|💊|🧪|📈|🚨|⚠️|💧|🤰|🦟|🧠/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (!cleanText) return;

    const myGen = ++this.speechGeneration;
    const isOfflineMode =
      Boolean(options?.forceLocal) ||
      typeof window === 'undefined' ||
      (typeof navigator !== 'undefined' && navigator.onLine === false) ||
      (typeof localStorage !== 'undefined' && localStorage.getItem('medical_forced_offline') === 'true');

    if (isOfflineMode) {
      this.speakWithBrowserFallback(cleanText, myGen, options);
      return;
    }

    this.isSpeakingState = true;
    const networkChunks = splitTextForSpeechChunks(cleanText, 750);

    void (async () => {
      let startedNotified = false;

      for (let i = 0; i < networkChunks.length; i++) {
        if (this.speechGeneration !== myGen) return;

        const chunk = networkChunks[i];
        const controller = new AbortController();
        this.activeTtsAbort = controller;
        const timeoutId = window.setTimeout(() => controller.abort(), 16000);

        let ttsData: any = null;
        try {
          const resp = await fetch('/api/ai/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            signal: controller.signal,
            body: JSON.stringify({
              text: chunk,
              language: options?.lang || (typeof localStorage !== 'undefined' ? localStorage.getItem('app_lang') : null) || 'English (US)',
              voice: options?.voice || 'Kore',
              style: options?.style
            })
          });
          window.clearTimeout(timeoutId);
          if (resp.ok) {
            ttsData = await resp.json().catch(() => null);
          }
        } catch {
          window.clearTimeout(timeoutId);
          ttsData = null;
        } finally {
          if (this.activeTtsAbort === controller) {
            this.activeTtsAbort = null;
          }
        }

        if (this.speechGeneration !== myGen) return;

        let chunkPlayed = false;
        if (ttsData?.success && ttsData.audioBase64) {
          chunkPlayed = await this.playAudioElementFromBase64(
            String(ttsData.audioBase64),
            String(ttsData.mimeType || 'audio/wav'),
            myGen,
            {
              rate: options?.rate,
              volume: options?.volume,
              onStart: () => {
                if (!startedNotified) {
                  startedNotified = true;
                  options?.onStart?.();
                }
              }
            }
          );
        } else if (ttsData?.success && ttsData.audioUrl) {
          chunkPlayed = await this.playAudioElementFromUrl(String(ttsData.audioUrl), myGen, {
            rate: options?.rate,
            volume: options?.volume,
            onStart: () => {
              if (!startedNotified) {
                startedNotified = true;
                options?.onStart?.();
              }
            }
          });
        }

        if (!chunkPlayed) {
          if (this.speechGeneration !== myGen) return;
          // Graceful fallback to local speech synthesis for remaining chunks if network voice fails or autoplay blocks audio
          const remainingText = networkChunks.slice(i).join(' ');
          this.speakWithBrowserFallback(remainingText, myGen, options, startedNotified);
          return;
        }
      }

      if (this.speechGeneration === myGen) {
        this.isSpeakingState = false;
        options?.onEnd?.();
      }
    })();
  }

  public stopSpeaking() {
    this.speechGeneration++;
    this.clearSpeakKeepAlive();
    this.cleanupNetworkAudio();
    if (this.synthesis) {
      this.synthesis.cancel();
    }
    this.isSpeakingState = false;
  }

  public isSpeaking(): boolean {
    return this.isSpeakingState || (this.synthesis?.speaking ?? false);
  }

  // --- SPEECH TO TEXT (STT) WITH THROTTLED INTERIM & ANDROID RECOVERY ---
  public isSTTSupported(): boolean {
    if (typeof window === 'undefined') return false;
    return !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
  }

  public startListening(callbacks: {
    onResult: (transcript: string, isFinal: boolean) => void;
    onError?: (error: string) => void;
    onEnd?: () => void;
    onStart?: () => void;
  }, options?: { continuous?: boolean; lang?: string }) {
    if (!this.isSTTSupported()) {
      callbacks.onError?.('Speech recognition is not supported on this browser.');
      return;
    }

    this.stopListening();
    this.desiredListening = true;
    const isContinuous = options?.continuous ?? true;
    const targetLang = options?.lang ?? 'en-US';
    let lastInterimAt = 0;

    const launchRecognition = () => {
      if (!this.desiredListening) return;
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      const recognition = new SpeechRecognition();
      recognition.continuous = isContinuous;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognition.lang = targetLang;

      recognition.onstart = () => {
        this.isListeningState = true;
        callbacks.onStart?.();
      };

      recognition.onerror = (event: any) => {
        if (event?.error === 'aborted' && !this.desiredListening) return;
        if (event?.error === 'not-allowed' || event?.error === 'service-not-allowed') {
          this.desiredListening = false;
        }
        console.warn('[SpeechEngine STT Error]', event.error);
        callbacks.onError?.(event.error);
      };

      recognition.onend = () => {
        this.isListeningState = false;
        if (this.desiredListening && isContinuous && this.recognition === recognition) {
          this.restartTimer = window.setTimeout(() => {
            if (this.desiredListening) launchRecognition();
          }, 160);
          return;
        }
        callbacks.onEnd?.();
      };

      recognition.onresult = (event: any) => {
        let interimTranscript = '';
        let finalTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const result = event.results[i];
          if (result.isFinal) {
            finalTranscript += result[0].transcript;
          } else {
            interimTranscript += result[0].transcript;
          }
        }

        if (finalTranscript.trim()) {
          const { calibrated } = applyVoiceCalibration(finalTranscript);
          callbacks.onResult(calibrated, true);
          return;
        }

        const now = performance.now();
        if (interimTranscript.trim() && now - lastInterimAt >= 110) {
          lastInterimAt = now;
          const { calibrated } = applyVoiceCalibration(interimTranscript);
          callbacks.onResult(calibrated, false);
        }
      };

      this.recognition = recognition;
      try {
        recognition.start();
      } catch {
        this.desiredListening = false;
        callbacks.onError?.('Could not start microphone listener.');
      }
    };

    launchRecognition();
  }

  public stopListening() {
    this.desiredListening = false;
    if (this.restartTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    if (this.recognition) {
      try {
        this.recognition.onend = null;
        this.recognition.onerror = null;
        this.recognition.onresult = null;
        this.recognition.stop();
      } catch {
        // ignore
      }
      this.recognition = null;
    }
    this.isListeningState = false;
  }

  public isListening(): boolean {
    return this.isListeningState;
  }

  // --- WEBAUDIO ANALYSER FOR VISUALIZERS ---
  public async setupMicrophoneAnalyser(): Promise<AnalyserNode | null> {
    if (typeof window === 'undefined') return null;
    try {
      this.stopMicrophoneAnalyser();
      if (!this.audioCtx || this.audioCtx.state === 'closed') {
        const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
        this.audioCtx = new AudioCtxClass();
      }

      if (this.audioCtx.state === 'suspended') {
        await this.audioCtx.resume();
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      this.micStream = stream;

      const source = this.audioCtx.createMediaStreamSource(stream);
      const analyser = this.audioCtx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.72;
      source.connect(analyser);
      this.micSourceNode = source;
      this.analyser = analyser;
      return analyser;
    } catch (err) {
      console.warn('[SpeechEngine AudioAnalyser Error]', err);
      return null;
    }
  }

  public stopMicrophoneAnalyser() {
    if (this.micSourceNode) {
      try {
        this.micSourceNode.disconnect();
      } catch {
        // ignore
      }
      this.micSourceNode = null;
    }
    if (this.micStream) {
      this.micStream.getTracks().forEach((track) => track.stop());
      this.micStream = null;
    }
    this.analyser = null;
  }

  public getAnalyserData(dataArray: Uint8Array): void {
    if (this.analyser) {
      this.analyser.getByteFrequencyData(dataArray);
    } else {
      dataArray.fill(0);
    }
  }
}

export const speechEngine = new SpeechEngine();
