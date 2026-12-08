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

export function getVoiceCalibrationRules(): VoiceCalibrationRule[] {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return [...DEFAULT_VOICE_CALIBRATION_RULES];
  }
  try {
    const raw = localStorage.getItem(VOICE_CALIBRATION_STORAGE_KEY);
    if (!raw) return [...DEFAULT_VOICE_CALIBRATION_RULES];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [...DEFAULT_VOICE_CALIBRATION_RULES];
    const customOnly = parsed.filter(
      (r: any) => r && typeof r.spoken === 'string' && typeof r.clinical === 'string'
    );
    const seenIds = new Set(customOnly.map((r: any) => r.id));
    return [
      ...customOnly,
      ...DEFAULT_VOICE_CALIBRATION_RULES.filter((d) => !seenIds.has(d.id))
    ];
  } catch {
    return [...DEFAULT_VOICE_CALIBRATION_RULES];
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
  return next;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function applyVoiceCalibration(transcript: string): {
  calibrated: string;
  matchedRules: string[];
} {
  let output = transcript;
  const matchedRules: string[] = [];
  const rules = getVoiceCalibrationRules().sort((a, b) => b.spoken.length - a.spoken.length);

  for (const rule of rules) {
    if (!rule.spoken.trim()) continue;
    const regex = new RegExp(`\\b${escapeRegExp(rule.spoken.trim())}\\b`, 'gi');
    if (regex.test(output)) {
      // Avoid duplicating if the clinical replacement already exists adjacent
      const clinicalLower = rule.clinical.toLowerCase();
      if (!output.toLowerCase().includes(clinicalLower)) {
        output = output.replace(regex, rule.clinical);
        matchedRules.push(`${rule.spoken} → ${rule.clinical}`);
      }
    }
  }
  return { calibrated: output, matchedRules };
}

class SpeechEngine {
  private recognition: any = null;
  private synthesis: SpeechSynthesis | null = null;
  private selectedVoice: SpeechSynthesisVoice | null = null;
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private micStream: MediaStream | null = null;
  private isListeningState: boolean = false;
  private isSpeakingState: boolean = false;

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

    // Prefer high-quality English clinical voices (Google US English, Natural, Samantha, Karen, Daniel, Alex)
    const preferredNames = [
      'Google US English', 'Google UK English Female', 'Samantha', 'Karen', 'Daniel', 
      'Moira', 'Fiona', 'Victoria', 'Alex', 'Natural'
    ];

    let chosen: SpeechSynthesisVoice | null = null;
    for (const name of preferredNames) {
      const match = voices.find(v => v.name.includes(name));
      if (match) {
        chosen = match;
        break;
      }
    }

    if (!chosen) {
      chosen = voices.find(v => v.lang.startsWith('en')) || voices[0];
    }

    this.selectedVoice = chosen;
  }

  public getAvailableVoices(): SpeechSynthesisVoice[] {
    if (!this.synthesis) return [];
    return this.synthesis.getVoices();
  }

  public setVoiceByName(name: string) {
    const voices = this.getAvailableVoices();
    const match = voices.find(v => v.name === name);
    if (match) {
      this.selectedVoice = match;
    }
  }

  public getSelectedVoiceName(): string {
    return this.selectedVoice?.name || 'Default Medical Voice';
  }

  // --- TEXT TO SPEECH (TTS) ---
  public speak(
    text: string,
    options?: {
      rate?: number;
      pitch?: number;
      volume?: number;
      lang?: string;
      onStart?: () => void;
      onEnd?: () => void;
      onError?: (err: any) => void;
    }
  ) {
    if (!this.synthesis) {
      options?.onError?.('Speech Synthesis not supported in this browser.');
      return;
    }

    // Stop any ongoing speech
    this.synthesis.cancel();

    // Clean markdown symbols from text before reading
    const cleanText = text
      .replace(/[*_#~`]/g, '')
      .replace(/\[.*?\]\(.*?\)/g, '')
      .replace(/https?:\/\/\S+/g, '')
      .replace(/🤖|👋|🩺|🫀|🫁|💊|🧪|📈|🚨|⚠️|💧|🤰|🦟|🧠/g, '')
      .trim();

    if (!cleanText) return;

    const utterance = new SpeechSynthesisUtterance(cleanText);
    const targetLang = options?.lang;
    if (targetLang) {
      utterance.lang = targetLang;
      const voices = this.synthesis.getVoices();
      const langPrefix = targetLang.split('-')[0].toLowerCase();
      const langVoice =
        voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase()) ||
        voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix));
      if (langVoice) {
        utterance.voice = langVoice;
      } else if (this.selectedVoice) {
        utterance.voice = this.selectedVoice;
      }
    } else if (this.selectedVoice) {
      utterance.voice = this.selectedVoice;
    }

    utterance.rate = options?.rate ?? 1.0;
    utterance.pitch = options?.pitch ?? 1.0;
    utterance.volume = options?.volume ?? 1.0;

    utterance.onstart = () => {
      this.isSpeakingState = true;
      options?.onStart?.();
    };

    utterance.onend = () => {
      this.isSpeakingState = false;
      options?.onEnd?.();
    };

    utterance.onerror = (e) => {
      this.isSpeakingState = false;
      console.warn('[SpeechEngine TTS Error]', e);
      options?.onError?.(e);
    };

    this.synthesis.speak(utterance);
  }

  public stopSpeaking() {
    if (this.synthesis) {
      this.synthesis.cancel();
      this.isSpeakingState = false;
    }
  }

  public isSpeaking(): boolean {
    return this.isSpeakingState || (this.synthesis?.speaking ?? false);
  }

  // --- SPEECH TO TEXT (STT) ---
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

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.continuous = options?.continuous ?? true;
    recognition.interimResults = true;
    recognition.lang = options?.lang ?? 'en-US';

    recognition.onstart = () => {
      this.isListeningState = true;
      callbacks.onStart?.();
    };

    recognition.onerror = (event: any) => {
      console.warn('[SpeechEngine STT Error]', event.error);
      callbacks.onError?.(event.error);
    };

    recognition.onend = () => {
      this.isListeningState = false;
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

      const activeText = finalTranscript || interimTranscript;
      if (activeText.trim()) {
        const { calibrated } = applyVoiceCalibration(activeText);
        callbacks.onResult(calibrated, !!finalTranscript);
      }
    };

    this.recognition = recognition;
    try {
      this.recognition.start();
    } catch (err) {
      callbacks.onError?.('Could not start microphone listener.');
    }
  }

  public stopListening() {
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch (e) {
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
      if (!this.audioCtx) {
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
      source.connect(analyser);
      this.analyser = analyser;
      return analyser;
    } catch (err) {
      console.warn('[SpeechEngine AudioAnalyser Error]', err);
      return null;
    }
  }

  public stopMicrophoneAnalyser() {
    if (this.micStream) {
      this.micStream.getTracks().forEach(track => track.stop());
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
