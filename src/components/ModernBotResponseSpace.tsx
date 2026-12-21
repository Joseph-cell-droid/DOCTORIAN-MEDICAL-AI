import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Stethoscope, Lightbulb, Pill, AlertTriangle, HelpCircle,
  Copy, Check, Volume2, VolumeX, ThumbsUp, ThumbsDown,
  RotateCcw, Sparkles, ShieldAlert, ArrowUpRight,
  CheckCircle2, ArrowRight, ChevronDown, ChevronUp, BrainCircuit,
  Dna, Info, BookOpen, Languages, X, RefreshCw
} from 'lucide-react';
import { cleanAiResponse, extractInteractiveSuggestions } from '../utils/cleanAiResponse';
import { OFFICIAL_CLINICAL_DISCLAIMER } from './common/MedicalDisclaimer';
import { ClinicalGuidelineEntry } from '../data/ugandaGuidelinesCorpus';
import { runMarathonTranslation, type MarathonTranslationResult } from '../utils/marathonTranslator';
import { SUPPORTED_LANGUAGES } from '../utils/translations';
import { AiModelIcon, getAiModelIdentity } from './AiModelIcon';

export interface StructuredItem {
  icon: 'pill' | 'thermometer' | 'alert' | 'heart';
  color: 'blue' | 'purple' | 'amber' | 'cyan';
  title: string;
  desc: string;
}

export interface ChatMessage {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  timestamp: string;
  structuredCard?: {
    intro: string;
    items: StructuredItem[];
    followup?: string;
  };
  isStreaming?: boolean;
  thoughtDuration?: string;
  reasoningSteps?: string[];
  thoughtContent?: string;
  citations?: ClinicalGuidelineEntry[];
  outdatedWarnings?: string[];
  attachments?: Array<{ name: string; type: string; dataUrl?: string }>;
  modelId?: string;
  modelName?: string;
}

export interface ParsedPrescriptionItem {
  raw: string;
  name: string;
  brand?: string;
  dosage?: string;
  route?: string;
  frequency?: string;
  duration?: string;
  precautions?: string;
}

export interface ParsedClinicalSection {
  type: 'disease' | 'evidence' | 'prescription' | 'actions' | 'warning' | 'questions' | 'general';
  title: string;
  lines: string[];
  prescriptions?: ParsedPrescriptionItem[];
}

const LEADING_EMOJI_RE = /^[🩺🧬💊💡⚠️❓🚨📋📌🥗📱👨‍💻👋🧪🌍🔬🏥💬✨]+\s*/u;

function stripLeadingDecorators(line: string): string {
  return line
    .replace(/^#*\s*/, '')
    .replace(LEADING_EMOJI_RE, '')
    .replace(/:$/, '')
    .trim();
}

/**
 * Formats a clean clinical line, emphasizing a leading "Label:" prefix when present.
 */
function renderEditorialText(rawLine: string): React.ReactNode {
  const clean = rawLine.replace(/^[•\-⚠️🚨❓]\s*/u, '').trim();
  const colonIdx = clean.indexOf(':');
  if (colonIdx > 1 && colonIdx < 48 && !clean.startsWith('http')) {
    const label = clean.slice(0, colonIdx).trim();
    const rest = clean.slice(colonIdx + 1).trim();
    if (rest && !label.includes('.')) {
      return (
        <>
          <span className="font-semibold text-slate-900 dark:text-slate-100">{label}:</span>{' '}
          <span className="break-words [overflow-wrap:anywhere]">{rest}</span>
        </>
      );
    }
  }
  return clean;
}

function isTableSeparatorLine(line: string): boolean {
  const t = line.trim();
  return /^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?$/.test(t);
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((c) => c.trim());
}

/**
 * Renders structured clinical lines including markdown tables, fenced code blocks,
 * bullet lists, numbered lists, and long prose with full responsive wrapping.
 */
function renderClinicalBlocks(
  rawLines: string[],
  bulletClass: string,
  options?: { allowParagraphSplit?: boolean; numbered?: boolean; isConversation?: boolean }
): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let i = 0;

  while (i < rawLines.length) {
    const line = rawLines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      if (options?.isConversation) {
        nodes.push(<div key={`sp-${i}`} className="h-1" />);
      }
      i++;
      continue;
    }

    // Fenced code blocks ```
    if (trimmed.startsWith('```')) {
      const codeLines: string[] = [];
      i++;
      while (i < rawLines.length && !rawLines[i].trim().startsWith('```')) {
        codeLines.push(rawLines[i]);
        i++;
      }
      if (i < rawLines.length) i++;
      nodes.push(
        <div
          key={`code-${i}`}
          className="w-full max-w-full overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-900 text-slate-100 p-3 my-1.5"
        >
          <pre className="text-xs font-mono leading-relaxed whitespace-pre">
            <code>{codeLines.join('\n')}</code>
          </pre>
        </div>
      );
      continue;
    }

    // Markdown table: header row with pipes followed by |---|---| separator
    if (
      trimmed.includes('|') &&
      i + 1 < rawLines.length &&
      isTableSeparatorLine(rawLines[i + 1])
    ) {
      const headers = splitTableRow(trimmed);
      i += 2;
      const bodyRows: string[][] = [];
      while (i < rawLines.length && rawLines[i].trim().includes('|') && rawLines[i].trim().length > 1) {
        bodyRows.push(splitTableRow(rawLines[i]));
        i++;
      }
      nodes.push(
        <div
          key={`tbl-${i}`}
          className="w-full max-w-full overflow-x-auto rounded-xl border border-slate-200/90 dark:border-slate-800 my-2"
        >
          <table className="w-full text-left border-collapse text-xs sm:text-[13px]">
            <thead className="bg-slate-100/80 dark:bg-slate-900/90 border-b border-slate-200 dark:border-slate-800">
              <tr>
                {headers.map((h, hIdx) => (
                  <th key={hIdx} className="px-3 py-2 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
              {bodyRows.map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                  {headers.map((_, cIdx) => (
                    <td key={cIdx} className="px-3 py-2 text-slate-700 dark:text-slate-300 align-top min-w-[90px] break-words [overflow-wrap:anywhere]">
                      {row[cIdx] || ''}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    if (options?.isConversation && LEADING_EMOJI_RE.test(trimmed)) {
      const cleanHeading = stripLeadingDecorators(trimmed);
      if (cleanHeading) {
        nodes.push(
          <h4
            key={`hd-${i}`}
            className="pt-2 text-xs sm:text-[13px] font-bold uppercase tracking-wider text-teal-700 dark:text-cyan-300 break-words"
          >
            {cleanHeading}
          </h4>
        );
      }
      i++;
      continue;
    }

    if (trimmed.startsWith('•') || trimmed.startsWith('-')) {
      nodes.push(
        <div key={`bl-${i}`} className="flex items-start gap-2.5 pl-0.5 min-w-0">
          <span className={`w-1.5 h-1.5 rounded-full ${bulletClass} mt-2 shrink-0`} />
          <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">{renderEditorialText(trimmed)}</span>
        </div>
      );
      i++;
      continue;
    }

    if (options?.numbered && /^\d+\.\s+/.test(trimmed)) {
      const numMatch = trimmed.match(/^(\d+\.)\s+(.*)$/);
      if (numMatch) {
        nodes.push(
          <div key={`nm-${i}`} className="flex items-start gap-2.5 text-slate-700 dark:text-slate-200 pl-0.5 min-w-0">
            <span className="text-xs font-bold text-blue-600 dark:text-cyan-400 mt-0.5 tabular-nums shrink-0">
              {numMatch[1]}
            </span>
            <span className="leading-relaxed min-w-0 flex-1 break-words [overflow-wrap:anywhere]">
              {renderEditorialText(numMatch[2])}
            </span>
          </div>
        );
        i++;
        continue;
      }
    }

    if (
      options?.isConversation &&
      (trimmed.startsWith('❓') ||
        (trimmed.endsWith('?') &&
          (trimmed.toLowerCase().includes('how') ||
            trimmed.toLowerCase().includes('have you') ||
            trimmed.toLowerCase().includes('do you'))))
    ) {
      nodes.push(
        <p key={`q-${i}`} className="pt-1 font-medium text-blue-700 dark:text-cyan-300 leading-relaxed break-words [overflow-wrap:anywhere]">
          {trimmed.replace(/^❓\s*/, '')}
        </p>
      );
      i++;
      continue;
    }

    nodes.push(
      <p key={`p-${i}`} className="font-normal leading-relaxed break-words [overflow-wrap:anywhere] min-w-0">
        {renderEditorialText(trimmed)}
      </p>
    );
    i++;
  }

  return nodes;
}

/**
 * Parses individual drug prescription lines into structured medication attributes.
 */
function parsePrescriptionLine(line: string): ParsedPrescriptionItem {
  const clean = line.replace(/^[•\-\*]\s*/, '').trim();
  if (!clean) return { raw: '', name: '' };

  const pipeParts = clean.split('|').map((p) => p.trim());
  if (pipeParts.length >= 2) {
    const firstPart = pipeParts[0];
    let name = firstPart;
    let brand: string | undefined;
    let dosage: string | undefined;

    const brandMatch = firstPart.match(/\(Brand:\s*([^)]+)\)/i) || firstPart.match(/\(([^)]+)\)/);
    if (brandMatch) {
      brand = brandMatch[1].replace(/^Brand:\s*/i, '').trim();
      name = firstPart.replace(/\([^)]+\)/, '').trim();
    }

    if (name.includes(':')) {
      const colonSplit = name.split(':');
      name = colonSplit[0].trim();
      dosage = colonSplit.slice(1).join(':').trim();
    }

    let route: string | undefined;
    let frequency: string | undefined;
    let duration: string | undefined;
    let precautions: string | undefined;

    for (let i = 1; i < pipeParts.length; i++) {
      const part = pipeParts[i];
      const lower = part.toLowerCase();
      if (lower.startsWith('route:')) route = part.replace(/^route:\s*/i, '').trim();
      else if (lower.startsWith('frequency:')) frequency = part.replace(/^frequency:\s*/i, '').trim();
      else if (lower.startsWith('duration:')) duration = part.replace(/^duration:\s*/i, '').trim();
      else if (lower.startsWith('precautions:') || lower.startsWith('precaution:'))
        precautions = part.replace(/^precautions?:\s*/i, '').trim();
      else if (
        !dosage &&
        (lower.includes('mg') || lower.includes('tablet') || lower.includes('dose') || lower.includes('capsule'))
      )
        dosage = part;
      else if (
        !frequency &&
        (lower.includes('daily') ||
          lower.includes('hourly') ||
          lower.includes('times') ||
          lower.includes('bd') ||
          lower.includes('tds'))
      )
        frequency = part;
      else if (!duration && (lower.includes('day') || lower.includes('week') || lower.includes('month')))
        duration = part;
      else if (!precautions) precautions = part;
    }

    return { raw: clean, name, brand, dosage, route, frequency, duration, precautions };
  }

  if (clean.includes(':')) {
    const [namePart, ...rest] = clean.split(':');
    let brand: string | undefined;
    let name = namePart.trim();
    const brandMatch = name.match(/\(Brand:\s*([^)]+)\)/i) || name.match(/\(([^)]+)\)/);
    if (brandMatch) {
      brand = brandMatch[1].replace(/^Brand:\s*/i, '').trim();
      name = name.replace(/\([^)]+\)/, '').trim();
    }
    return {
      raw: clean,
      name,
      brand,
      dosage: rest.join(':').trim(),
    };
  }

  return { raw: clean, name: clean };
}

/**
 * Parses raw AI clinical text into open-canvas structured sections.
 */
function parseClinicalTextIntoSections(rawText: string): ParsedClinicalSection[] {
  const cleaned = cleanAiResponse(rawText);
  if (!cleaned) return [];

  const rawLines = cleaned.split('\n');
  const sections: ParsedClinicalSection[] = [];

  let currentSection: ParsedClinicalSection = {
    type: 'general',
    title: '',
    lines: [],
  };

  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i];
    const trimmed = line.trim();
    if (!trimmed) {
      if (currentSection.lines.length > 0 && currentSection.lines[currentSection.lines.length - 1] !== '') {
        currentSection.lines.push('');
      }
      continue;
    }

    const lower = trimmed.toLowerCase();

    // 1. SUMMARY / POSSIBLE DIFFERENTIALS
    if (
      (trimmed.startsWith('🩺') ||
        /^1\.\s+summary/i.test(trimmed) ||
        /^3\.\s+possible explanations/i.test(trimmed) ||
        lower.includes('primary suspected disease') ||
        lower.includes('possible explanations') ||
        lower.includes('differential diagnoses') ||
        lower.includes('summary of the reported symptoms') ||
        lower.includes('clinical impression')) &&
      (trimmed.length < 110 || trimmed.includes(':'))
    ) {
      if (currentSection.lines.length > 0 || currentSection.title) {
        sections.push(currentSection);
      }
      const afterColon = trimmed.includes(':') ? trimmed.split(':').slice(1).join(':').trim() : '';
      const heading = trimmed.includes(':')
        ? stripLeadingDecorators(trimmed.split(':')[0])
        : stripLeadingDecorators(trimmed);
      currentSection = {
        type: 'disease',
        title: heading || 'Clinical Summary',
        lines: afterColon ? [afterColon] : [],
      };
      continue;
    }

    // 2. EVIDENCE / HISTORY / INVESTIGATIONS
    if (
      (trimmed.startsWith('🧬') ||
        /^2\.\s+relevant information/i.test(trimmed) ||
        /^5\.\s+suggested investigations/i.test(trimmed) ||
        /^9\.\s+evidence sources/i.test(trimmed) ||
        lower.includes('evidence & cause') ||
        lower.includes('evidence sources') ||
        lower.includes('missing from the history') ||
        lower.includes('suggested investigations')) &&
      (trimmed.length < 110 || trimmed.includes(':'))
    ) {
      if (currentSection.lines.length > 0 || currentSection.title) {
        sections.push(currentSection);
      }
      const afterColon = trimmed.includes(':') ? trimmed.split(':').slice(1).join(':').trim() : '';
      const heading = trimmed.includes(':')
        ? stripLeadingDecorators(trimmed.split(':')[0])
        : stripLeadingDecorators(trimmed);
      currentSection = {
        type: 'evidence',
        title: heading || 'Evidence & Clinical Context',
        lines: afterColon ? [afterColon] : [],
      };
      continue;
    }

    // 3. MEDICATION INFORMATION
    if (
      (trimmed.startsWith('💊') ||
        /^7\.\s+medication information/i.test(trimmed) ||
        lower.includes('accurate drug prescriptions') ||
        lower.includes('medication information') ||
        lower.includes('medication suggestions') ||
        lower.includes('pharmacotherapy')) &&
      (trimmed.length < 110 || trimmed.includes(':'))
    ) {
      if (currentSection.lines.length > 0 || currentSection.title) {
        sections.push(currentSection);
      }
      currentSection = {
        type: 'prescription',
        title: stripLeadingDecorators(trimmed) || 'Medication Guidance',
        lines: [],
        prescriptions: [],
      };
      continue;
    }

    // 4. SUPPORTIVE CARE & RECOMMENDED NEXT STEPS
    if (
      (trimmed.startsWith('💡') ||
        trimmed.startsWith('📋') ||
        /^4\.\s+clinical urgency/i.test(trimmed) ||
        /^6\.\s+supportive care/i.test(trimmed) ||
        lower.includes('clinical advice & care') ||
        lower.includes('clinical urgency') ||
        lower.includes('supportive care') ||
        lower.includes('recommended next steps')) &&
      (trimmed.length < 110 || trimmed.includes(':'))
    ) {
      if (currentSection.lines.length > 0 || currentSection.title) {
        sections.push(currentSection);
      }
      const afterColon = trimmed.includes(':') ? trimmed.split(':').slice(1).join(':').trim() : '';
      const heading = trimmed.includes(':')
        ? stripLeadingDecorators(trimmed.split(':')[0])
        : stripLeadingDecorators(trimmed);
      currentSection = {
        type: 'actions',
        title: heading || 'Care & Next Steps',
        lines: afterColon ? [afterColon] : [],
      };
      continue;
    }

    // 5. WARNING SIGNS & EMERGENCY RED FLAGS
    if (
      (trimmed.startsWith('⚠️') ||
        trimmed.startsWith('🚨') ||
        /^8\.\s+emergency warning/i.test(trimmed) ||
        lower.includes('emergency red flags') ||
        lower.includes('emergency warning signs') ||
        lower.includes('danger signs') ||
        lower.includes('red flags')) &&
      (trimmed.length < 110 || trimmed.includes(':'))
    ) {
      if (currentSection.lines.length > 0 || currentSection.title) {
        sections.push(currentSection);
      }
      const afterColon = trimmed.includes(':') ? trimmed.split(':').slice(1).join(':').trim() : '';
      const heading = trimmed.includes(':')
        ? stripLeadingDecorators(trimmed.split(':')[0])
        : stripLeadingDecorators(trimmed);
      currentSection = {
        type: 'warning',
        title: heading || 'Emergency Warning Signs',
        lines: afterColon ? [afterColon] : [],
      };
      continue;
    }

    // 6. FOLLOW-UP DIAGNOSTIC QUESTIONS
    if (
      (trimmed.startsWith('❓') ||
        lower.includes('diagnostic follow-up') ||
        lower.includes('follow-up questions') ||
        lower.includes('interactive follow-up')) &&
      (trimmed.length < 95 || trimmed.includes(':'))
    ) {
      if (currentSection.lines.length > 0 || currentSection.title) {
        sections.push(currentSection);
      }
      const afterColon = trimmed.includes(':') ? trimmed.split(':').slice(1).join(':').trim() : '';
      const heading = trimmed.includes(':')
        ? stripLeadingDecorators(trimmed.split(':')[0])
        : stripLeadingDecorators(trimmed);
      currentSection = {
        type: 'questions',
        title: heading || 'Follow-Up Questions',
        lines: afterColon ? [afterColon] : [],
      };
      continue;
    }

    // Skip redundant section 10 disclaimer inside body since footer handles it cleanly
    if (/^10\.\s+clinical safety disclaimer/i.test(trimmed)) {
      if (currentSection.lines.length > 0 || currentSection.title) {
        sections.push(currentSection);
      }
      currentSection = { type: 'general', title: '', lines: [] };
      continue;
    }

    if (
      currentSection.type === 'prescription' &&
      (trimmed.startsWith('•') || trimmed.startsWith('-') || trimmed.includes('|') || trimmed.includes('mg'))
    ) {
      const parsedMed = parsePrescriptionLine(trimmed);
      if (parsedMed && parsedMed.name) {
        if (!currentSection.prescriptions) currentSection.prescriptions = [];
        currentSection.prescriptions.push(parsedMed);
      }
    }

    currentSection.lines.push(line);
  }

  if (currentSection.lines.length > 0 || currentSection.title) {
    sections.push(currentSection);
  }

  return sections.filter((s) => s.lines.some((l) => l.trim().length > 0) || (s.prescriptions && s.prescriptions.length > 0));
}

export interface ModernBotResponseSpaceProps {
  msg: ChatMessage;
  onSendPrompt: (prompt: string) => void;
  onSpeak: (text: string) => void;
  isSpeaking: boolean;
  onRegenerate?: () => void;
  onFeedback?: (msgId: string, rating: 'up' | 'down', correctionNote?: string) => void;
}

export const ModernBotResponseSpace: React.FC<ModernBotResponseSpaceProps> = ({
  msg,
  onSendPrompt,
  onSpeak,
  isSpeaking,
  onRegenerate,
  onFeedback,
}) => {
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<'up' | 'down' | null>(null);
  const [feedbackToast, setFeedbackToast] = useState<string | null>(null);
  const [showCorrectionForm, setShowCorrectionForm] = useState(false);
  const [correctionInput, setCorrectionInput] = useState('');
  const [showReasoning, setShowReasoning] = useState(false);
  const [showCitations, setShowCitations] = useState(false);
  const [showTranslateMenu, setShowTranslateMenu] = useState(false);
  const [isTranslatingMsg, setIsTranslatingMsg] = useState(false);
  const [translatedResult, setTranslatedResult] = useState<MarathonTranslationResult | null>(null);
  const [translatedCopied, setTranslatedCopied] = useState(false);
  const translateAbortRef = React.useRef<AbortController | null>(null);

  const cleanedText = useMemo(() => cleanAiResponse(msg.text), [msg.text]);
  const interactiveSuggestions = useMemo(() => extractInteractiveSuggestions(cleanedText), [cleanedText]);
  const parsedSections = useMemo(() => parseClinicalTextIntoSections(msg.text), [msg.text]);

  React.useEffect(() => {
    return () => {
      translateAbortRef.current?.abort();
    };
  }, []);

  const handleCopy = () => {
    navigator.clipboard.writeText(cleanedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleTranslateMessage = async (targetLanguage: string) => {
    setShowTranslateMenu(false);
    if (!cleanedText.trim()) return;
    translateAbortRef.current?.abort();
    const controller = new AbortController();
    translateAbortRef.current = controller;
    setIsTranslatingMsg(true);
    try {
      const res = await runMarathonTranslation(cleanedText, targetLanguage, 'English (US)', {
        mode: 'clinical_breakdown',
        signal: controller.signal,
      });
      if (!controller.signal.aborted) {
        setTranslatedResult(res);
      }
    } catch {
      // ignore cancelled/transient error
    } finally {
      if (translateAbortRef.current === controller) {
        translateAbortRef.current = null;
      }
      setIsTranslatingMsg(false);
    }
  };

  const handleCopyTranslation = () => {
    if (!translatedResult?.translatedText) return;
    navigator.clipboard.writeText(translatedResult.translatedText);
    setTranslatedCopied(true);
    setTimeout(() => setTranslatedCopied(false), 2000);
  };

  const handleFeedback = (type: 'up' | 'down') => {
    const next = feedback === type ? null : type;
    setFeedback(next);
    if (type === 'down') {
      setShowCorrectionForm(next === 'down');
      if (next === 'down') {
        onFeedback?.(msg.id, 'down');
      }
      return;
    }
    setShowCorrectionForm(false);
    if (next === 'up') {
      onFeedback?.(msg.id, 'up');
      setFeedbackToast('Saved positive signal');
      setTimeout(() => setFeedbackToast(null), 2600);
    }
  };

  const handleSubmitCorrection = (e: React.FormEvent) => {
    e.preventDefault();
    const note = correctionInput.trim();
    if (!note) return;
    onFeedback?.(msg.id, 'down', note);
    setCorrectionInput('');
    setShowCorrectionForm(false);
    setFeedbackToast('Learned into local CPU weights');
    setTimeout(() => setFeedbackToast(null), 3200);
  };

  const isEmergency = useMemo(() => {
    const l = cleanedText.toLowerCase();
    return (
      l.includes('emergency') ||
      l.includes('red flag') ||
      l.includes('immediate medical') ||
      l.includes('danger signs') ||
      l.includes('hospital immediately')
    );
  }, [cleanedText]);

  return (
    <article className="w-full min-w-0 max-w-full overflow-x-hidden text-slate-800 dark:text-slate-100 space-y-4 pt-0.5 select-text">
      {/* 1. Open-Canvas Assistant Identity & Subtle Reasoning Toggle */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2.5 flex-wrap">
          {(() => {
            const connectedModel = getAiModelIdentity(msg.modelId || msg.modelName);
            const displayName = msg.modelName || connectedModel.name;
            return (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white tracking-tight">
                <AiModelIcon modelId={connectedModel.id} size="xs" connected={!msg.isStreaming} />
                <span>{displayName}</span>
                <span className={`text-[10.5px] font-medium hidden sm:inline ${connectedModel.accentTextClass}`}>
                  · {connectedModel.modelType}
                </span>
              </span>
            );
          })()}

          {(msg.thoughtDuration || (msg.reasoningSteps && msg.reasoningSteps.length > 0)) && (
            <>
              <span className="text-slate-300 dark:text-slate-700 text-xs">·</span>
              <button
                type="button"
                onClick={() => setShowReasoning(!showReasoning)}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 transition-colors cursor-pointer"
              >
                <BrainCircuit size={12} className="text-slate-400 dark:text-slate-500" />
                <span>{msg.thoughtDuration ? `Reasoned ${msg.thoughtDuration}` : 'Reasoning'}</span>
                {showReasoning ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
              </button>
            </>
          )}

          {isEmergency && (
            <>
              <span className="text-slate-300 dark:text-slate-700 text-xs">·</span>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                <ShieldAlert size={12} />
                <span>Urgent assessment advised</span>
              </span>
            </>
          )}
        </div>

        <time className="text-[11px] text-slate-400 dark:text-slate-500 font-mono tabular-nums">
          {msg.timestamp}
        </time>
      </div>

      {/* Unboxed Collapsible Reasoning Steps */}
      <AnimatePresence>
        {showReasoning && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden"
          >
            <div className="pl-3 space-y-1.5 pb-1 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200/70 dark:border-slate-800/70">
              {(msg.reasoningSteps && msg.reasoningSteps.length > 0
                ? msg.reasoningSteps
                : [
                    'Reviewing reported symptoms, missing history, and vital signs',
                    'Cross-referencing Uganda Clinical Guidelines (UCG) & WHO reference entries',
                    'Listing preliminary considerations alongside emergency warning signs',
                  ]
              ).map((step, idx) => (
                <div key={idx} className="flex items-start gap-2 min-w-0">
                  <CheckCircle2 size={12} className="text-teal-600 dark:text-cyan-400 shrink-0 mt-0.5" />
                  <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">{step}</span>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 2. Cardless Open-Canvas Clinical Response Body */}
      <div className="space-y-4 min-w-0 max-w-full">
        {parsedSections.length > 1 ? (
          <div className="divide-y divide-slate-200/70 dark:divide-slate-800/70 min-w-0">
            {parsedSections.map((sec, sIdx) => {
              const sectionPadding = sIdx === 0 ? 'pb-3.5' : 'py-3.5';

              // 2.1 PRIMARY SUMMARY / CONSIDERATIONS (Open canvas, zero card)
              if (sec.type === 'disease') {
                return (
                  <section key={sIdx} className={`${sectionPadding} space-y-2 min-w-0`}>
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <h4 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-teal-700 dark:text-teal-300 min-w-0 break-words">
                        <Stethoscope size={13} className="shrink-0" />
                        <span className="break-words">{sec.title || 'Clinical Summary'}</span>
                      </h4>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        Clinical impression · Not a confirmed diagnosis
                      </span>
                    </div>

                    <div className="text-sm sm:text-[15px] text-slate-800 dark:text-slate-100 leading-relaxed space-y-1.5 min-w-0">
                      {renderClinicalBlocks(sec.lines, 'bg-teal-600 dark:bg-teal-400')}
                    </div>
                  </section>
                );
              }

              // 2.2 EVIDENCE & CLINICAL MECHANISM (Open canvas, zero card, zero border-l-4)
              if (sec.type === 'evidence') {
                return (
                  <section key={sIdx} className={`${sectionPadding} space-y-2 min-w-0`}>
                    <h4 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300 min-w-0 break-words">
                      <Dna size={13} className="shrink-0" />
                      <span className="break-words">{sec.title || 'Evidence & Mechanism'}</span>
                    </h4>
                    <div className="text-sm sm:text-[15px] leading-relaxed text-slate-700 dark:text-slate-200 space-y-1.5 min-w-0">
                      {renderClinicalBlocks(sec.lines, 'bg-indigo-500 dark:bg-indigo-400')}
                    </div>
                  </section>
                );
              }

              // 2.3 CARDLESS MEDICATION INFORMATION SCHEDULE
              if (sec.type === 'prescription') {
                const prescriptionsList =
                  sec.prescriptions && sec.prescriptions.length > 0
                    ? sec.prescriptions
                    : sec.lines.map((l) => parsePrescriptionLine(l)).filter((p) => p && p.name);

                return (
                  <section key={sIdx} className={`${sectionPadding} space-y-2.5 min-w-0`}>
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <h4 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-sky-300 min-w-0 break-words">
                        <Pill size={13} className="shrink-0" />
                        <span className="break-words">{sec.title || 'Medication Information'}</span>
                      </h4>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {prescriptionsList.length} Guideline Entry{prescriptionsList.length !== 1 ? 's' : ''}
                      </span>
                    </div>

                    <div className="divide-y divide-slate-200/60 dark:divide-slate-800/60 min-w-0">
                      {prescriptionsList.map((med, mIdx) => (
                        <div key={mIdx} className="py-2.5 first:pt-0.5 last:pb-0 space-y-1.5 min-w-0">
                          <div className="flex items-baseline justify-between gap-2 flex-wrap min-w-0">
                            <span className="font-semibold text-sm sm:text-[15px] text-slate-900 dark:text-white break-words [overflow-wrap:anywhere]">
                              {med.name}
                            </span>
                            {med.brand && (
                              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono break-words [overflow-wrap:anywhere]">
                                Brand: {med.brand}
                              </span>
                            )}
                          </div>

                          {(med.dosage || med.route || med.frequency || med.duration) && (
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 min-w-0">
                              {med.dosage && (
                                <span className="break-words [overflow-wrap:anywhere]">
                                  <span className="text-slate-400 dark:text-slate-500">Dose:</span>{' '}
                                  <span className="font-medium text-slate-800 dark:text-slate-100">{med.dosage}</span>
                                </span>
                              )}
                              {med.route && (
                                <span className="break-words [overflow-wrap:anywhere]">
                                  <span className="text-slate-400 dark:text-slate-500">Route:</span>{' '}
                                  <span className="font-medium text-slate-800 dark:text-slate-100">{med.route}</span>
                                </span>
                              )}
                              {med.frequency && (
                                <span className="break-words [overflow-wrap:anywhere]">
                                  <span className="text-slate-400 dark:text-slate-500">Schedule:</span>{' '}
                                  <span className="font-medium text-slate-800 dark:text-slate-100">{med.frequency}</span>
                                </span>
                              )}
                              {med.duration && (
                                <span className="break-words [overflow-wrap:anywhere]">
                                  <span className="text-slate-400 dark:text-slate-500">Duration:</span>{' '}
                                  <span className="font-medium text-slate-800 dark:text-slate-100">{med.duration}</span>
                                </span>
                              )}
                            </div>
                          )}

                          {med.precautions && (
                            <p className="text-xs text-amber-700 dark:text-amber-300/90 flex items-start gap-1.5 pt-0.5 min-w-0">
                              <Info size={12} className="shrink-0 mt-0.5" />
                              <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">{med.precautions}</span>
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </section>
                );
              }

              // 2.4 SUPPORTIVE CARE & RECOMMENDED NEXT STEPS (Open canvas)
              if (sec.type === 'actions') {
                return (
                  <section key={sIdx} className={`${sectionPadding} space-y-2 min-w-0`}>
                    <h4 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 min-w-0 break-words">
                      <Lightbulb size={13} className="shrink-0" />
                      <span className="break-words">{sec.title || 'Supportive Care & Next Steps'}</span>
                    </h4>
                    <div className="space-y-1.5 text-sm sm:text-[15px] text-slate-700 dark:text-slate-200 leading-relaxed min-w-0">
                      {sec.lines.map((l, lIdx) => {
                        const t = l.trim();
                        if (!t) return null;
                        return (
                          <div key={lIdx} className="flex items-start gap-2.5 pl-0.5 min-w-0">
                            <CheckCircle2
                              size={14}
                              className="text-emerald-600 dark:text-emerald-400 mt-1 shrink-0"
                            />
                            <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">{renderEditorialText(t)}</span>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                );
              }

              // 2.5 EMERGENCY WARNING SIGNS (Open canvas typographic alert, zero red card)
              if (sec.type === 'warning') {
                return (
                  <section key={sIdx} className={`${sectionPadding} space-y-2 min-w-0`}>
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <h4 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400 min-w-0 break-words">
                        <AlertTriangle size={13} className="shrink-0" />
                        <span className="break-words">{sec.title || 'Emergency Warning Signs'}</span>
                      </h4>
                      <span className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                        Seek immediate care if present
                      </span>
                    </div>
                    <div className="space-y-1.5 text-sm sm:text-[15px] text-rose-900 dark:text-rose-100/95 leading-relaxed min-w-0">
                      {sec.lines.map((l, lIdx) => {
                        const t = l.trim();
                        if (!t) return null;
                        return (
                          <div key={lIdx} className="flex items-start gap-2.5 pl-0.5 min-w-0">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-600 dark:bg-rose-400 mt-2 shrink-0" />
                            <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">{renderEditorialText(t)}</span>
                          </div>
                        );
                      })}
                    </div>
                    <div className="pt-1 flex items-center justify-between flex-wrap gap-2 text-xs">
                      <span className="text-slate-500 dark:text-slate-400 break-words">
                        Present to the nearest Regional Referral Hospital if danger signs appear.
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onSendPrompt(
                            'I am experiencing emergency warning symptoms. What immediate stabilization and triage steps should I take?'
                          )
                        }
                        className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 underline underline-offset-4 cursor-pointer whitespace-nowrap"
                      >
                        <span>Emergency triage steps</span>
                        <ArrowRight size={12} />
                      </button>
                    </div>
                  </section>
                );
              }

              // 2.6 DIAGNOSTIC FOLLOW-UP QUESTIONS (Open canvas, interactive on click)
              if (sec.type === 'questions') {
                return (
                  <section key={sIdx} className={`${sectionPadding} space-y-1.5 min-w-0`}>
                    <h4 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-violet-700 dark:text-violet-300 min-w-0 break-words">
                      <HelpCircle size={13} className="shrink-0" />
                      <span className="break-words">{sec.title || 'Follow-Up Questions'}</span>
                    </h4>
                    <div className="space-y-1.5 text-sm sm:text-[15px] text-slate-800 dark:text-slate-100 leading-relaxed min-w-0">
                      {sec.lines.map((l, lIdx) => {
                        const t = l.trim().replace(/^[❓•\-]\s*/u, '');
                        if (!t) return null;
                        return (
                          <p key={lIdx} className="font-medium text-slate-800 dark:text-slate-100 break-words [overflow-wrap:anywhere]">
                            {t}
                          </p>
                        );
                      })}
                    </div>
                  </section>
                );
              }

              // 2.7 GENERAL OPEN SECTION
              return (
                <section key={sIdx} className={`${sectionPadding} space-y-2 text-sm sm:text-[15px] leading-relaxed text-slate-800 dark:text-slate-200 min-w-0`}>
                  {sec.title && (
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 break-words">
                      {sec.title}
                    </h4>
                  )}
                  {renderClinicalBlocks(sec.lines, 'bg-blue-600 dark:bg-cyan-400', { numbered: true })}
                </section>
              );
            })}
          </div>
        ) : (
          /* Clean Open-Canvas Conversational Response */
          <div className="space-y-2.5 text-sm sm:text-[15px] leading-relaxed text-slate-800 dark:text-slate-100 min-w-0 max-w-full">
            {renderClinicalBlocks(cleanedText.split('\n'), 'bg-blue-600 dark:bg-cyan-400', {
              numbered: true,
              isConversation: true,
            })}
          </div>
        )}

        {/* Legacy Saved-Session Structured Takeaways Rendered Without Cards */}
        {!msg.isStreaming && msg.structuredCard && msg.structuredCard.items.length > 0 && (
          <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800/70 space-y-2 min-w-0">
            {msg.structuredCard.items.map((item, idx) => (
              <div key={idx} className="flex items-start gap-2.5 text-xs sm:text-[13px] text-slate-700 dark:text-slate-300 min-w-0">
                <span className="w-1.5 h-1.5 rounded-full bg-teal-600 dark:bg-cyan-400 mt-1.5 shrink-0" />
                <div className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">
                  <span className="font-semibold text-slate-900 dark:text-white">{item.title}: </span>
                  <span>{item.desc}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Streaming Cursor */}
        {msg.isStreaming && (
          <span className="inline-block w-1.5 h-4 ml-1 bg-blue-600 dark:bg-cyan-400 animate-pulse align-middle rounded-xs" />
        )}
      </div>

      {/* 3. Cardless Follow-Up Quick Actions */}
      {!msg.isStreaming && interactiveSuggestions.length > 0 && (
        <div className="pt-1 flex flex-wrap gap-2 max-w-full">
          {interactiveSuggestions.map((suggestion, sIdx) => (
            <button
              key={sIdx}
              type="button"
              onClick={() => onSendPrompt(suggestion)}
              className="inline-flex items-center gap-1.5 max-w-full text-left whitespace-normal break-words px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-blue-700 dark:hover:text-cyan-300 border border-slate-200/90 dark:border-slate-800 hover:border-blue-400/70 dark:hover:border-cyan-500/50 hover:bg-slate-100/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
            >
              <span className="break-words">{suggestion}</span>
              <ArrowUpRight size={12} className="text-slate-400 dark:text-slate-500 shrink-0" />
            </button>
          ))}
        </div>
      )}

      {/* 4. Minimalist Open-Canvas Action Controls */}
      {!msg.isStreaming && (
        <div className="flex items-center gap-1 pt-1 text-slate-500 dark:text-slate-400 text-xs flex-wrap">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800/60 transition-colors cursor-pointer text-[11px] font-medium whitespace-nowrap"
            title="Copy response"
          >
            {copied ? (
              <>
                <Check size={13} className="text-emerald-600 dark:text-emerald-400" />
                <span className="text-emerald-600 dark:text-emerald-400">Copied</span>
              </>
            ) : (
              <>
                <Copy size={13} />
                <span>Copy</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onSpeak(cleanedText)}
            className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg transition-colors cursor-pointer text-[11px] font-medium whitespace-nowrap ${
              isSpeaking
                ? 'text-blue-700 dark:text-cyan-300 bg-blue-500/10 dark:bg-cyan-500/15'
                : 'hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800/60'
            }`}
            title={isSpeaking ? 'Stop voice narration' : 'Listen to response'}
          >
            {isSpeaking ? (
              <>
                <VolumeX size={13} className="text-blue-600 dark:text-cyan-400" />
                <span>Stop audio</span>
              </>
            ) : (
              <>
                <Volume2 size={13} />
                <span>Listen</span>
              </>
            )}
          </button>

          {onRegenerate && (
            <button
              type="button"
              onClick={onRegenerate}
              className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800/60 transition-colors cursor-pointer text-[11px] font-medium whitespace-nowrap"
              title="Regenerate response"
            >
              <RotateCcw size={13} />
              <span>Regenerate</span>
            </button>
          )}

          {msg.citations && msg.citations.length > 0 && (
            <button
              type="button"
              onClick={() => setShowCitations(!showCitations)}
              className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800/60 transition-colors cursor-pointer text-[11px] font-medium whitespace-nowrap"
            >
              <BookOpen size={13} />
              <span>Sources ({msg.citations.length})</span>
            </button>
          )}

          {/* Inline Translate Trigger & Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowTranslateMenu((prev) => !prev)}
              disabled={isTranslatingMsg}
              className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg transition-colors cursor-pointer text-[11px] font-medium whitespace-nowrap ${
                translatedResult
                  ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/10'
                  : 'hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800/60'
              }`}
              title="Translate clinical response"
            >
              {isTranslatingMsg ? (
                <RefreshCw size={13} className="animate-spin text-blue-600 dark:text-cyan-400" />
              ) : (
                <Languages size={13} />
              )}
              <span>{isTranslatingMsg ? 'Translating...' : translatedResult ? `Translated · ${translatedResult.targetLang}` : 'Translate'}</span>
            </button>

            {showTranslateMenu && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setShowTranslateMenu(false)} />
                <div className="absolute left-0 bottom-full mb-1.5 w-52 max-h-60 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1930] shadow-xl p-1.5 z-40">
                  <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    Translate Response To
                  </div>
                  {SUPPORTED_LANGUAGES.map((lang) => (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => handleTranslateMessage(lang.code)}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className="truncate">{lang.nativeLabel}</span>
                      <span className="text-[10px] text-slate-400">{lang.shortLabel}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="flex items-center gap-0.5 ml-auto">
            <button
              type="button"
              onClick={() => handleFeedback('up')}
              className={`p-1.5 rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-800/60 transition-colors cursor-pointer ${
                feedback === 'up'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-slate-400 dark:text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
              title="Helpful response"
            >
              <ThumbsUp size={13} />
            </button>
            <button
              type="button"
              onClick={() => handleFeedback('down')}
              className={`p-1.5 rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-800/60 transition-colors cursor-pointer ${
                feedback === 'down'
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-400 dark:text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
              title="Needs improvement"
            >
              <ThumbsDown size={13} />
            </button>
          </div>

          <AnimatePresence>
            {feedbackToast && (
              <motion.span
                initial={{ opacity: 0, y: 2 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -2 }}
                className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium ml-1"
              >
                {feedbackToast}
              </motion.span>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* 4.25 Inline Clinical Translation Result Panel */}
      <AnimatePresence>
        {!msg.isStreaming && translatedResult && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden pt-2 border-t border-emerald-500/25 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                <Languages size={14} />
                <span>Translated to {translatedResult.targetLang}</span>
                <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500">
                  · {translatedResult.provider}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onSpeak(translatedResult.translatedText)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/60 cursor-pointer whitespace-nowrap"
                >
                  <Volume2 size={12} />
                  <span>Listen</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyTranslation}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/60 cursor-pointer whitespace-nowrap"
                >
                  {translatedCopied ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                  <span>{translatedCopied ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTranslatedResult(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                  title="Close translation"
                >
                  <X size={13} />
                </button>
              </div>
            </div>

            <div className="text-xs sm:text-sm leading-relaxed text-slate-800 dark:text-slate-100 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
              {translatedResult.translatedText}
            </div>

            {translatedResult.patientActionSteps.length > 0 && (
              <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                <div className="font-semibold text-slate-800 dark:text-slate-200">
                  Key Action Steps:
                </div>
                {translatedResult.patientActionSteps.map((step, idx) => (
                  <div key={idx} className="flex items-start gap-1.5">
                    <span className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400 shrink-0">
                      {idx + 1}.
                    </span>
                    <span>{step}</span>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* 4.5 Cardless Inline Mistake-Correction Form (Opens on ThumbsDown) */}
      <AnimatePresence>
        {!msg.isStreaming && showCorrectionForm && (
          <motion.form
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            onSubmit={handleSubmitCorrection}
            className="overflow-hidden pt-2 border-t border-slate-200/70 dark:border-slate-800/70 space-y-2"
          >
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
              What should Doctorian AI correct or remember for next time?
            </p>
            <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
              <input
                type="text"
                value={correctionInput}
                onChange={(e) => setCorrectionInput(e.target.value)}
                placeholder="Type the accurate medical fact or correction..."
                className="w-full sm:w-auto sm:flex-1 min-w-0 px-3 py-1.5 rounded-lg text-xs bg-transparent border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-500 dark:focus:border-cyan-400"
              />
              <button
                type="submit"
                disabled={!correctionInput.trim()}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Teach AI
              </button>
              <button
                type="button"
                onClick={() => setShowCorrectionForm(false)}
                className="px-2 py-1.5 rounded-lg text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Dismiss
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* 5. Unboxed Evidence Citations List (Expanded on tap) */}
      <AnimatePresence>
        {!msg.isStreaming && showCitations && msg.citations && msg.citations.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800/70 space-y-1.5">
              {msg.citations.map((cit, idx) => {
                const isOutdated = cit.isOutdated ?? (typeof cit.year === 'number' && cit.year < 2022);
                return (
                  <div key={cit.id || idx} className="text-xs text-slate-600 dark:text-slate-400 flex items-baseline gap-2 min-w-0">
                    <span className="text-slate-400 dark:text-slate-600 font-mono text-[11px] shrink-0">[{idx + 1}]</span>
                    <div className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {cit.title || cit.condition}
                      </span>
                      <span className="text-slate-400 dark:text-slate-500">
                        {' '}
                        · {cit.sourceOrg || cit.source} · {cit.version || cit.section} ({cit.publicationDate ?? cit.year})
                      </span>
                      {isOutdated && (
                        <span className="ml-2 text-amber-600 dark:text-amber-400 font-medium">
                          (Needs guideline review)
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 6. Understated Open-Canvas Clinical Safety Note (Zero Card Box) */}
      {!msg.isStreaming && (
        <p className="pt-2 border-t border-slate-200/60 dark:border-slate-800/60 text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed flex items-start gap-1.5 min-w-0">
          <Stethoscope size={12} className="text-slate-400 dark:text-slate-500 shrink-0 mt-0.5" />
          <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">{OFFICIAL_CLINICAL_DISCLAIMER}</span>
        </p>
      )}
    </article>
  );
};
