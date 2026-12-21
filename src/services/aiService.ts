/**
 * Doctorian AI Service
 * Clinical Intelligence & Decision-Support Service for Doctorian AI (Uganda & East Africa).
 *
 * Clinical Safety Standards:
 * - Never presents an AI-generated suggestion as a confirmed medical diagnosis
 * - Never invents confidence percentages or numerical diagnostic scores
 * - Clearly distinguishes possible differential considerations from confirmed clinical diagnoses
 * - Grounded in World Health Organization (WHO) and Uganda Clinical Guidelines (UCG 2023)
 * - Structured 10-section clinical format tailored to user role
 */

import { searchGuidelines, ClinicalGuidelineEntry } from '../data/ugandaGuidelinesCorpus';
import { runLocalCpuInference, distillOnlineAnswerToLocalCpu } from './localCpuModel';

export type ClinicalSpecialistMode =
  | 'Primary Care'
  | 'Emergency Triage'
  | 'Infectious Diseases'
  | 'Maternal & Reproductive'
  | 'Pediatrics'
  | 'Cardiology & NCDs'
  | 'Pharmacology & Rx'
  | 'Laboratory Diagnostics';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'bot';
  content: string;
  timestamp: Date;
  isError?: boolean;
  citations?: ClinicalGuidelineEntry[];
  outdatedWarnings?: string[];
}

export const DEFAULT_HUGGINGFACE_MODEL = 'nvidia/NVIDIA-Nemotron-3-Ultra-550B-A55B-BF16:deepinfra';
export const HUGGINGFACE_ROUTER_ENDPOINT = 'https://router.huggingface.co/v1/chat/completions';

export const DOCTORIAN_SYSTEM_INSTRUCTION = [
  'You are Doctorian AI, a smart, helpful clinical decision-support and healthcare information assistant for Uganda and East Africa.',
  '',
  'SMART ADAPTIVE RESPONSE STYLE:',
  '- Match the exact question asked. Be brief, clear, and thoughtful — never pour out unrequested templates, long textbook dumps, or repetitive boilerplate.',
  '- Use natural, conversational paragraphs (1–3 short paragraphs) for explanations, advice, discussions, and simple questions.',
  '- Use crisp bullet points (starting with "• ") ONLY when listing items such as steps, symptoms, causes, options, red flags, or medication points, preceded by one short intro sentence.',
  '- For greetings, thanks, or quick follow-ups, respond naturally in 1–2 friendly sentences.',
  '- Zero markdown clutter: never use **, *, ###, or --- horizontal rules.',
  '- Ask at most one brief follow-up question only if it genuinely helps narrow down the user question.',
  '',
  'CLINICAL SAFETY (CONCISE & HUMAN):',
  '- Never present an AI suggestion as a confirmed diagnosis, and never invent confidence percentages or scores.',
  '- Ground medical details in WHO standards and Uganda Clinical Guidelines (UCG 2023) when relevant.',
  '- Mention danger signs or clinician review briefly and naturally only when appropriate to the question.'
].join('\n');

export interface SendMessageOptions {
  message: string;
  history?: ChatMessage[];
  systemInstruction?: string;
  targetLanguage?: string;
  preferredModel?: string;
  specialty?: ClinicalSpecialistMode | string;
  userRole?: string;
}

export interface HybridEnsembleMeta {
  electronTopic?: string;
  electronConfidence: number;
  distilledToElectron: boolean;
  collaborationMode: 'gemini+electron-ensemble' | 'hf+electron-ensemble' | 'electron-standalone';
}

export interface ChatResponse {
  response: string;
  model?: string;
  provider?: string;
  error?: string;
  latencyMs?: number;
  citations?: ClinicalGuidelineEntry[];
  outdatedWarnings?: string[];
  ensembleMeta?: HybridEnsembleMeta;
}

export interface AiConnectionDiagnostic {
  status: 'connected' | 'degraded' | 'offline';
  latencyMs: number;
  activeProvider: string;
  activeModel: string;
  serverProxyAvailable: boolean;
  localEdgeAvailable: boolean;
  supportedLanguages: string[];
  timestamp: Date;
}

export function getHuggingFaceToken(): string {
  if (typeof window !== 'undefined' && window.localStorage) {
    const localToken = (localStorage.getItem('doctorian_hf_token') || '').trim();
    if (localToken && !localToken.includes('your_') && localToken.startsWith('hf_')) {
      return localToken;
    }
  }

  try {
    const metaEnv = (import.meta as any)?.env;
    const viteToken = metaEnv?.VITE_HF_TOKEN || metaEnv?.HF_TOKEN || metaEnv?.VITE_HUGGINGFACE_API_KEY;
    if (typeof viteToken === 'string' && viteToken.trim() && !viteToken.includes('your_')) {
      return viteToken.trim();
    }
  } catch {
    // ignore
  }

  return '';
}

export async function callHuggingFaceChat(
  messages: Array<{ role: string; content: string }>,
  options?: {
    model?: string;
    temperature?: number;
    maxTokens?: number;
    systemInstruction?: string;
  }
): Promise<ChatResponse> {
  const startTime = performance.now();
  const token = getHuggingFaceToken();

  if (!token) {
    throw new Error('No Hugging Face token configured.');
  }

  const model =
    options?.model ||
    (typeof window !== 'undefined' && localStorage.getItem('doctorian_hf_model')) ||
    DEFAULT_HUGGINGFACE_MODEL;

  const systemMessage = options?.systemInstruction || DOCTORIAN_SYSTEM_INSTRUCTION;

  const payloadMessages = [
    { role: 'system', content: systemMessage },
    ...messages.map((m) => ({
      role: m.role === 'bot' || m.role === 'assistant' ? 'assistant' : 'user',
      content: m.content
    }))
  ];

  const response = await fetch(HUGGINGFACE_ROUTER_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model,
      messages: payloadMessages,
      temperature: options?.temperature ?? 0.25,
      max_tokens: options?.maxTokens ?? 1600
    })
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(`Hugging Face Router error (${response.status}): ${errorText || response.statusText}`);
  }

  const data = await response.json();
  const text = data?.choices?.[0]?.message?.content || '';

  if (!text) {
    throw new Error('Hugging Face Router returned empty message content.');
  }

  return {
    response: text,
    model,
    provider: 'Hugging Face Router',
    latencyMs: Math.round(performance.now() - startTime)
  };
}

export async function checkAiConnection(): Promise<AiConnectionDiagnostic> {
  const startTime = performance.now();
  try {
    const statusRes = await fetch('/api/ai/status', { credentials: 'include' });
    const latency = Math.round(performance.now() - startTime);
    if (statusRes.ok) {
      const data = await statusRes.json();
      return {
        status: data.status === 'connected' ? 'connected' : 'degraded',
        latencyMs: Math.max(10, latency),
        activeProvider: data.huggingfaceConfigured
          ? 'Hugging Face Router / Hybrid Electron + Gemini'
          : data.geminiConfigured
          ? 'Hybrid Gemini + Electron Local Ensemble'
          : 'Uganda Clinical Guidelines + Electron Engine',
        activeModel: data.huggingfaceConfigured ? data.huggingfaceModel : data.geminiModel || 'gemini+electron',
        serverProxyAvailable: true,
        localEdgeAvailable: true,
        supportedLanguages: ['English (US)', 'Swahili', 'Luganda', 'Runyankole-Rukiga', 'Acholi-Luo'],
        timestamp: new Date()
      };
    }
  } catch {
    // offline
  }

  return {
    status: 'offline',
    latencyMs: 0,
    activeProvider: 'Electron On-Device Neural AI',
    activeModel: 'electron-tfjs-ucg2023',
    serverProxyAvailable: false,
    localEdgeAvailable: true,
    supportedLanguages: ['English (US)', 'Swahili', 'Luganda', 'Acholi-Luo', 'Runyankole-Rukiga'],
    timestamp: new Date()
  };
}

export async function sendChatMessage(options: SendMessageOptions): Promise<ChatResponse> {
  const {
    message,
    history = [],
    systemInstruction = DOCTORIAN_SYSTEM_INSTRUCTION,
    targetLanguage = 'English (US)',
    preferredModel,
    specialty = 'Primary Care',
    userRole = 'patient'
  } = options;
  const startTime = performance.now();
  const matchedGuidelines = searchGuidelines(message, 3);
  const outdatedWarnings = matchedGuidelines
    .filter((g) => g.year < 2022)
    .map((g) => `${g.condition} (${g.year}) should be verified against current Ministry of Health guidance.`);

  const mappedHistory = history.slice(-8).map((h) => ({
    role: h.role === 'user' ? 'user' : 'assistant',
    text: h.content
  }));

  // Step 0: Always consult Electron on-device TF.js + CPU clinical model first for local UCG-2023 priors & vitals/drug safety
  const electronPrior = runLocalCpuInference(message, targetLanguage, mappedHistory);
  const electronContextHint = electronPrior.confidence >= 0.45 && electronPrior.matchedTopic
    ? `\n[Electron On-Device Cross-Reference (${electronPrior.matchedTopic})]: ${electronPrior.text.slice(0, 320)}`
    : '';

  // 1. If user explicitly saved a Hugging Face token locally, try HF Router with Electron prior grounding
  const hfToken = getHuggingFaceToken();
  if (hfToken) {
    try {
      const conversationMessages = [
        ...history.slice(-8).map((h) => ({
          role: h.role === 'user' ? 'user' : 'assistant',
          content: h.content
        })),
        {
          role: 'user',
          content: `[Role: ${userRole} | Specialty: ${specialty} | Language: ${targetLanguage}]${electronContextHint}\n${message}`
        }
      ];
      const hfRes = await callHuggingFaceChat(conversationMessages, {
        model: preferredModel || DEFAULT_HUGGINGFACE_MODEL,
        systemInstruction
      });
      if (hfRes?.response) {
        distillOnlineAnswerToLocalCpu(message, hfRes.response);
      }
      return {
        ...hfRes,
        citations: matchedGuidelines,
        outdatedWarnings,
        ensembleMeta: {
          electronTopic: electronPrior.matchedTopic,
          electronConfidence: electronPrior.confidence,
          distilledToElectron: Boolean(hfRes?.response),
          collaborationMode: 'hf+electron-ensemble'
        }
      };
    } catch (hfErr) {
      console.warn('[Doctorian AI] Browser HF route failed, falling back to server API:', hfErr);
    }
  }

  // 2. Server-side RAG + Gemini endpoint (/api/chat) collaborating with Electron local priors & bidirectional distillation
  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        message: electronContextHint ? `${message}${electronContextHint}` : message,
        history: history.slice(-8).map((h) => ({
          role: h.role === 'user' ? 'user' : 'assistant',
          content: h.content
        })),
        specialty,
        targetLanguage,
        userRole
      })
    });

    if (res.ok) {
      const data = await res.json();
      if (data?.response) {
        // Teach Electron automatically from Gemini's verified response so offline capability keeps advancing
        distillOnlineAnswerToLocalCpu(message, data.response);
        return {
          response: data.response,
          model: data.model || 'gemini+electron',
          provider: data.provider || 'Doctorian Gemini + Electron Ensemble',
          latencyMs: Math.round(performance.now() - startTime),
          citations: data.citations || matchedGuidelines,
          outdatedWarnings: data.outdatedWarnings || outdatedWarnings,
          ensembleMeta: {
            electronTopic: electronPrior.matchedTopic,
            electronConfidence: electronPrior.confidence,
            distilledToElectron: true,
            collaborationMode: 'gemini+electron-ensemble'
          }
        };
      }
    }
  } catch (err) {
    console.warn('[Doctorian AI] Server /api/chat unavailable, using Electron standalone model:', err);
  }

  // 3. Electron On-Device TensorFlow.js & CPU Medical AI Standalone Fallback
  return {
    response: electronPrior.text,
    model: 'electron',
    provider: 'Electron Local Medical AI',
    latencyMs: Math.round(performance.now() - startTime),
    citations: matchedGuidelines,
    outdatedWarnings,
    ensembleMeta: {
      electronTopic: electronPrior.matchedTopic,
      electronConfidence: electronPrior.confidence,
      distilledToElectron: false,
      collaborationMode: 'electron-standalone'
    }
  };
}

export default {
  sendChatMessage,
  callHuggingFaceChat,
  checkAiConnection,
  getHuggingFaceToken,
  DOCTORIAN_SYSTEM_INSTRUCTION,
  DEFAULT_HUGGINGFACE_MODEL,
  HUGGINGFACE_ROUTER_ENDPOINT
};
