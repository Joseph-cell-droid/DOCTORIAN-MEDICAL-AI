import { api } from '../api';
import { runClinicalSafeTranslation } from './marianMT';
import {
  getAppLanguage,
  getLanguageFontProfile,
  normalizeLanguageCode,
  translate,
  type LanguageCode
} from './translations';

export interface ClinicalVoiceTranslationResult {
  originalText: string;
  translatedText: string;
  targetLanguage: LanguageCode;
  preservedTokens: string[];
  dosageIntact: boolean;
  requiresHumanReview: boolean;
  engineLabel: string;
}

const CLINICAL_DOSAGE_REGEX = /\b\d+(?:\.\d+)?\s*(?:mg|g|mcg|ug|ml|l|iu|units?|tablets?|tabs?|caps?|capsules?|drops?|puffs?|%)\b/gi;

export function getSpeechLocaleForLanguage(language?: string | null): string {
  const canonical = normalizeLanguageCode(language || getAppLanguage());
  const profile = getLanguageFontProfile(canonical);
  if (canonical === 'English (US)') return 'en-US';
  if (canonical === 'English (UK)') return 'en-GB';
  if (canonical === 'Swahili') return 'sw-KE';
  if (canonical === 'French') return 'fr-FR';
  if (canonical === 'Spanish') return 'es-ES';
  if (canonical === 'Arabic') return 'ar-SA';
  return profile?.bcp47 || 'en-UG';
}

export function isWebSpeechRecognitionAvailable(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
}

export async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read audio recording'));
    reader.onloadend = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.readAsDataURL(blob);
  });
}

export async function transcribeRecordedAudioBlob(
  blob: Blob,
  language?: string | null
): Promise<{ transcript: string; provider: string }> {
  const base64 = await blobToBase64(blob);
  if (!base64) throw new Error('Audio clip is empty');
  const mimeType = blob.type || 'audio/webm';
  const targetLang = normalizeLanguageCode(language || getAppLanguage());
  return api.ai.transcribeAudio(base64, mimeType, targetLang);
}

export interface RecorderSessionHandle {
  stopAndTranscribe: (language?: string | null) => Promise<{ transcript: string; provider: string }>;
  cancel: () => void;
}

export async function startAudioClipRecorder(): Promise<RecorderSessionHandle> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
    throw new Error('Microphone audio recording is unavailable on this browser.');
  }

  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const preferredMime =
    MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
      ? 'audio/webm;codecs=opus'
      : MediaRecorder.isTypeSupported('audio/webm')
      ? 'audio/webm'
      : '';

  const recorder = preferredMime ? new MediaRecorder(stream, { mimeType: preferredMime }) : new MediaRecorder(stream);
  const chunks: Blob[] = [];

  recorder.ondataavailable = (event) => {
    if (event.data && event.data.size > 0) {
      chunks.push(event.data);
    }
  };

  recorder.start(250);

  const cleanupStream = () => {
    stream.getTracks().forEach((track) => {
      try {
        track.stop();
      } catch {}
    });
  };

  return {
    stopAndTranscribe: (language?: string | null) =>
      new Promise((resolve, reject) => {
        recorder.onstop = async () => {
          cleanupStream();
          try {
            const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
            const result = await transcribeRecordedAudioBlob(blob, language);
            resolve(result);
          } catch (err) {
            reject(err);
          }
        };
        recorder.onerror = () => {
          cleanupStream();
          reject(new Error('Audio recording failed'));
        };
        try {
          if (recorder.state !== 'inactive') {
            recorder.stop();
          } else {
            cleanupStream();
            resolve({ transcript: '', provider: 'cancelled' });
          }
        } catch (err) {
          cleanupStream();
          reject(err);
        }
      }),
    cancel: () => {
      try {
        if (recorder.state !== 'inactive') recorder.stop();
      } catch {}
      cleanupStream();
    }
  };
}

export async function translateClinicalSpeechText(
  sourceText: string,
  targetLanguageInput: string
): Promise<ClinicalVoiceTranslationResult> {
  const clean = sourceText.trim();
  const targetLanguage = normalizeLanguageCode(targetLanguageInput);

  if (!clean) {
    return {
      originalText: '',
      translatedText: '',
      targetLanguage,
      preservedTokens: [],
      dosageIntact: true,
      requiresHumanReview: false,
      engineLabel: 'none'
    };
  }

  // Extract dosage tokens first so online or offline translators cannot alter medication quantities
  const dosageMatches = Array.from(new Set(clean.match(CLINICAL_DOSAGE_REGEX) || []));
  let lockedInput = clean;
  const placeholders: Array<{ key: string; value: string }> = [];
  dosageMatches.forEach((token, idx) => {
    const key = `__DOSE_${idx}__`;
    lockedInput = lockedInput.split(token).join(key);
    placeholders.push({ key, value: token });
  });

  const restoreDosages = (text: string): { restored: string; intact: boolean } => {
    let out = text;
    let missing = false;
    for (const entry of placeholders) {
      if (out.includes(entry.key)) {
        out = out.split(entry.key).join(entry.value);
      } else if (!out.toLowerCase().includes(entry.value.toLowerCase())) {
        missing = true;
        out = `${out} [${entry.value}]`;
      }
    }
    return { restored: out, intact: !missing };
  };

  // Run offline clinical-safe pack translator first so result is always deterministic
  const offlineSafe = await runClinicalSafeTranslation(clean, targetLanguage);
  const offlineCandidate =
    offlineSafe.translatedText && offlineSafe.translatedText !== clean
      ? offlineSafe.translatedText
      : translate(clean, targetLanguage);

  const isForcedOffline =
    typeof localStorage !== 'undefined' && localStorage.getItem('medical_forced_offline') === 'true';
  const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;

  if (isOnline && !isForcedOffline && !targetLanguage.startsWith('English')) {
    try {
      const res = await fetch('/api/public/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetLang: targetLanguage,
          texts: [lockedInput]
        })
      });
      if (res.ok) {
        const data = await res.json();
        const rawRemote = data?.translations?.[lockedInput];
        if (typeof rawRemote === 'string' && rawRemote.trim()) {
          const { restored, intact } = restoreDosages(rawRemote.trim());
          return {
            originalText: clean,
            translatedText: restored,
            targetLanguage,
            preservedTokens: Array.from(new Set([...offlineSafe.preservedTokens, ...dosageMatches])),
            dosageIntact: intact && offlineSafe.dosageIntact,
            requiresHumanReview: offlineSafe.requiresHumanReview || !intact,
            engineLabel: 'Online + Clinical Safety Layer'
          };
        }
      }
    } catch {
      // gracefully degrade to offline pack result
    }
  }

  return {
    originalText: clean,
    translatedText: offlineCandidate || clean,
    targetLanguage,
    preservedTokens: offlineSafe.preservedTokens,
    dosageIntact: offlineSafe.dosageIntact,
    requiresHumanReview: offlineSafe.requiresHumanReview,
    engineLabel: offlineSafe.packageName
  };
}
