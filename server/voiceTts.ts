import { GoogleGenAI } from '@google/genai';

const SUNBIRD_SUPPORTED_CODES = new Set(['eng', 'lug', 'nyn', 'ach', 'teo', 'lgg']);

function isLikelyPlaceholderKey(apiKey: string): boolean {
  if (!apiKey || apiKey.length < 16) return true;
  return (
    /^(my_gemini|my_api|your_gemini|test_key|demo_key)/i.test(apiKey) ||
    /(your_|placeholder|changeme|replace_me|example|dummy|insert_key)/i.test(apiKey)
  );
}

function getCandidateGeminiKeys(): string[] {
  const rawList = [
    process.env.GEMINI_API_KEY,
    process.env.GOOGLE_API_KEY,
    process.env.VITE_GEMINI_API_KEY,
    process.env.NEXT_PUBLIC_GEMINI_API_KEY
  ];
  const seen = new Set<string>();
  const valid: string[] = [];
  for (const item of rawList) {
    const trimmed = String(item || '').trim();
    if (!trimmed || isLikelyPlaceholderKey(trimmed) || seen.has(trimmed)) continue;
    seen.add(trimmed);
    valid.push(trimmed);
  }
  return valid;
}

// Module-scope cache for audioAi clients (must use apiVersion: 'v1beta' for gemini-3.8-flash-lite-tts)
const audioAiCache = new Map<string, GoogleGenAI>();

function getAudioAiClient(apiKey: string): GoogleGenAI {
  let client = audioAiCache.get(apiKey);
  if (!client) {
    client = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build'
        }
      }
    });
    audioAiCache.set(apiKey, client);
  }
  return client;
}

export function resolveSunbirdLangCode(lang?: string): string {
  const clean = String(lang || '').trim().toLowerCase();
  if (clean.startsWith('lug')) return 'lug';
  if (clean.startsWith('run') || clean.includes('nyankole') || clean === 'nyn') return 'nyn';
  if (clean.startsWith('ach')) return 'ach';
  if (clean.startsWith('ate') || clean.includes('teso') || clean === 'teo') return 'teo';
  if (clean.includes('lugbara') || clean === 'lgg') return 'lgg';
  return 'eng';
}

function resolveGeminiTtsLanguage(lang?: string): string {
  const clean = String(lang || '').trim().toLowerCase();
  if (clean.startsWith('fr')) return 'fr-FR';
  if (clean.startsWith('es')) return 'es-ES';
  if (clean.startsWith('ar')) return 'ar-SA';
  if (clean.startsWith('sw')) return 'sw-KE';
  if (clean.startsWith('de')) return 'de-DE';
  if (clean.startsWith('pt')) return 'pt-BR';
  if (clean.includes('en-gb') || clean.includes('uk')) return 'en-GB';
  return 'en-US';
}

function resolveGeminiVoiceName(voice?: string): 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr' {
  const clean = String(voice || '').trim().toLowerCase();
  if (clean === 'puck') return 'Puck';
  if (clean === 'charon') return 'Charon';
  if (clean === 'fenrir') return 'Fenrir';
  if (clean === 'zephyr') return 'Zephyr';
  return 'Kore';
}

let cachedSunbirdSpeakers: Array<{ id?: number; speaker_id?: number; name?: string; language?: string }> | null = null;

async function trySunbirdTts(params: {
  text: string;
  language?: string;
  speakerId?: number;
  temperature?: number;
}): Promise<{ success: boolean; audioBase64?: string; audioUrl?: string; mimeType?: string; provider?: string } | null> {
  const token = (process.env.SUNBIRD_API_TOKEN || '').trim();
  if (!token || isLikelyPlaceholderKey(token)) return null;

  let resolvedSpeakerId = Number(params.speakerId);
  if (!Number.isFinite(resolvedSpeakerId) || resolvedSpeakerId <= 0) {
    const langCode = resolveSunbirdLangCode(params.language);
    if (!cachedSunbirdSpeakers) {
      try {
        const spResp = await fetch('https://api.sunbird.ai/tasks/voice/speakers', {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (spResp.ok) {
          const spData = (await spResp.json()) as any;
          const list = Array.isArray(spData)
            ? spData
            : Array.isArray(spData?.speakers)
            ? spData.speakers
            : [];
          cachedSunbirdSpeakers = list;
        }
      } catch {
        cachedSunbirdSpeakers = [];
      }
    }
    const match = (cachedSunbirdSpeakers || []).find((s) =>
      String(s.language || s.name || '').toLowerCase().includes(langCode)
    );
    resolvedSpeakerId = Number(match?.speaker_id || match?.id || 248);
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 14000);
  try {
    const ttsRes = await fetch('https://api.sunbird.ai/tasks/tts', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        text: params.text,
        speaker_id: resolvedSpeakerId,
        temperature: Number(params.temperature) || 0.7
      }),
      signal: controller.signal
    });
    clearTimeout(timeoutId);
    if (!ttsRes.ok) return null;

    const contentType = String(ttsRes.headers.get('content-type') || '');
    if (contentType.includes('application/json')) {
      const json = (await ttsRes.json()) as any;
      const b64 = json?.audio_base64 || json?.audio || json?.output?.audio;
      const audioUrl = json?.audio_url || json?.url || json?.output?.url;
      if (b64) {
        return {
          success: true,
          audioBase64: String(b64),
          mimeType: 'audio/wav',
          provider: 'Sunbird AI Network TTS'
        };
      }
      if (audioUrl) {
        return {
          success: true,
          audioUrl: String(audioUrl),
          provider: 'Sunbird AI Network TTS'
        };
      }
      return null;
    }

    const arrayBuf = await ttsRes.arrayBuffer();
    if (!arrayBuf || arrayBuf.byteLength < 64) return null;
    return {
      success: true,
      audioBase64: Buffer.from(arrayBuf).toString('base64'),
      mimeType: contentType.startsWith('audio/') ? contentType.split(';')[0] : 'audio/wav',
      provider: 'Sunbird AI Network TTS'
    };
  } catch {
    clearTimeout(timeoutId);
    return null;
  }
}

export interface NetworkSpeechResult {
  success: boolean;
  audioBase64?: string;
  audioUrl?: string;
  mimeType?: string;
  provider?: string;
  fallbackToBrowserSpeech?: boolean;
  reason?: string;
}

export async function synthesizeNetworkSpeech(params: {
  text: string;
  language?: string;
  voice?: string;
  style?: string;
  speakerId?: number;
  temperature?: number;
}): Promise<NetworkSpeechResult> {
  const cleanText = String(params.text || '')
    .replace(/[*_#~`]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 1200);

  if (!cleanText) {
    return { success: false, fallbackToBrowserSpeech: true, reason: 'empty_text' };
  }

  const sunbirdLang = resolveSunbirdLangCode(params.language);
  const preferSunbird =
    SUNBIRD_SUPPORTED_CODES.has(sunbirdLang) &&
    sunbirdLang !== 'eng' &&
    Boolean((process.env.SUNBIRD_API_TOKEN || '').trim());

  if (preferSunbird) {
    const sb = await trySunbirdTts({
      text: cleanText,
      language: params.language,
      speakerId: params.speakerId,
      temperature: params.temperature
    });
    if (sb?.success) return sb;
  }

  // Primary Network AI Voice via @google/genai gemini-3.8-flash-lite-tts on v1beta
  const candidateKeys = getCandidateGeminiKeys();
  const ttsLanguage = resolveGeminiTtsLanguage(params.language);
  const ttsVoice = resolveGeminiVoiceName(params.voice);
  const styleDesc =
    String(params.style || '').trim() ||
    'Clear, compassionate, authoritative medical clinician speaking naturally and calmly';

  for (const apiKey of candidateKeys) {
    try {
      const audioAi = getAudioAiClient(apiKey);
      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text: cleanText,
            annotations: [
              {
                type: 'speech_metadata',
                style: styleDesc
              }
            ]
          }
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language: ttsLanguage,
              voice: ttsVoice
            }
          ]
        },
        store: false
      });

      const audio = (interaction as any)?.output_audio;
      if (audio?.data) {
        return {
          success: true,
          audioBase64: String(audio.data),
          mimeType: String(audio.mime_type || 'audio/wav'),
          provider: 'Doctorian Network AI Voice (Gemini TTS)'
        };
      }
    } catch (err: any) {
      const raw = err instanceof Error ? err.message : String(err || '');
      if (/API_KEY_INVALID|API key not valid|PERMISSION_DENIED/i.test(raw)) {
        continue;
      }
    }
  }

  // Secondary fallback to Sunbird if configured for English/default too
  if (!preferSunbird && (process.env.SUNBIRD_API_TOKEN || '').trim()) {
    const sb = await trySunbirdTts({
      text: cleanText,
      language: params.language,
      speakerId: params.speakerId,
      temperature: params.temperature
    });
    if (sb?.success) return sb;
  }

  return {
    success: false,
    fallbackToBrowserSpeech: true,
    reason: candidateKeys.length === 0 ? 'no_tts_key_configured' : 'network_tts_unavailable'
  };
}
