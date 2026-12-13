import React, { useState, useRef, useEffect } from 'react';
import {
  Sparkles, Bot, Send, X, Mic, MicOff, Volume2, VolumeX,
  ExternalLink, Wand2, Camera, RotateCcw, Wifi, Database
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { api } from '../api';
import { executeHybridWebSearch } from '../utils/offlineWebSearchEngine';
import { speechEngine } from '../utils/speechEngine';
import { getAppLanguage, getLanguageFontProfile } from '../utils/translations';
import { cleanAiResponse } from '../utils/cleanAiResponse';
import type { UnifiedMedicalItem } from './ResearchEngine';

interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  modeTag?: string;
  citations?: Array<{ title: string; url: string; snippet: string }>;
  imagePreview?: string;
}

export interface MonitoredSearchRecord {
  id: string;
  query: string;
  category: string;
  timestamp: number;
  digestSummary: string;
  topSources: Array<{ title: string; url: string; domain: string; snippet: string }>;
}

export interface MonitoredPageRecord {
  title: string;
  url: string;
  domain: string;
  excerpt: string;
  timestamp: number;
}

export interface PendingAiExplainRequest {
  id: number;
  prompt: string;
  displayLabel?: string;
}

interface SearchHubAiAssistantProps {
  currentQuery: string;
  isOnline: boolean;
  topResults: UnifiedMedicalItem[];
  aiOverviewSummary?: string;
  monitoredSearches?: MonitoredSearchRecord[];
  monitoredPages?: MonitoredPageRecord[];
  silentMonitorEnabled?: boolean;
  pendingExplainRequest?: PendingAiExplainRequest | null;
  onRunSearch: (query: string) => void;
  onOpenArticle: (article: { title: string; url: string; snippet: string }) => void;
  onGenerateIllustration: (topic: string) => void;
  externalOpenSignal?: number;
}

export const SearchHubAiAssistant: React.FC<SearchHubAiAssistantProps> = ({
  currentQuery,
  isOnline,
  topResults,
  aiOverviewSummary,
  monitoredSearches = [],
  monitoredPages = [],
  silentMonitorEnabled = true,
  pendingExplainRequest,
  onRunSearch,
  onOpenArticle,
  onGenerateIllustration,
  externalOpenSignal
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [messages, setMessages] = useState<AiChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'I silently monitor your searches and in-app reading in the background. Whenever you ask for a deep professional explanation, I respond immediately with full context from every source you explored.',
      modeTag: 'On-Demand Deep AI'
    }
  ]);

  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recRef = useRef<any>(null);
  const lastHandledExplainIdRef = useRef<number>(0);

  useEffect(() => {
    if (externalOpenSignal && externalOpenSignal > 0) {
      setIsOpen(true);
    }
  }, [externalOpenSignal]);

  useEffect(() => {
    if (isOpen) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, isThinking]);

  const toggleSpeak = (msgId: string, text: string) => {
    if (speakingMsgId === msgId) {
      speechEngine.stopSpeaking();
      setSpeakingMsgId(null);
      return;
    }
    speechEngine.stopSpeaking();
    setSpeakingMsgId(msgId);
    speechEngine.speak(text, {
      lang: getLanguageFontProfile(getAppLanguage()).bcp47 || 'en-US',
      rate: 1.0,
      onEnd: () => setSpeakingMsgId(null),
      onError: () => setSpeakingMsgId(null)
    });
  };

  const stopVoice = () => {
    if (recRef.current) {
      try {
        recRef.current.stop();
      } catch {}
      recRef.current = null;
    }
    setIsListening(false);
  };

  const startVoice = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return;
    stopVoice();
    setIsListening(true);
    const rec = new SpeechRecognition();
    rec.continuous = false;
    rec.interimResults = true;
    rec.lang = getLanguageFontProfile(getAppLanguage()).bcp47 || 'en-US';
    rec.onresult = (event: any) => {
      let text = '';
      let final = false;
      for (let i = event.resultIndex; i < event.results.length; i++) {
        text += event.results[i][0].transcript;
        if (event.results[i].isFinal) final = true;
      }
      setInput(text.trim());
      if (final && text.trim()) {
        stopVoice();
        void handleSend(text.trim());
      }
    };
    rec.onerror = () => stopVoice();
    rec.onend = () => stopVoice();
    recRef.current = rec;
    try {
      rec.start();
    } catch {
      stopVoice();
    }
  };

  const handleSend = async (customText?: string, displayLabelOverride?: string) => {
    const query = (customText ?? input).trim();
    if (!query || isThinking) return;

    const userMsg: AiChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: displayLabelOverride || query
    };
    setMessages((prev) => [...prev, userMsg]);
    if (!customText) setInput('');
    setIsThinking(true);

    try {
      const activeSourceLines = topResults.slice(0, 6).map((r, idx) =>
        `[${idx + 1}] ${r.title} (${r.journalOrSource}, ${r.publicationDate}) [URL: ${r.url}]: ${r.keyTakeaway || r.snippet.slice(0, 220)}`
      );

      const monitoredSearchLines = silentMonitorEnabled
        ? monitoredSearches.slice(0, 6).map((ms, i) =>
            `Recent Search ${i + 1}: "${ms.query}" (${ms.category}) -> Digest: ${ms.digestSummary.slice(0, 260)}`
          )
        : [];

      const monitoredPageLines = silentMonitorEnabled
        ? monitoredPages.slice(0, 5).map((mp, i) =>
            `Opened In-App Article ${i + 1}: "${mp.title}" (${mp.domain}) -> Excerpt: ${mp.excerpt.slice(0, 320)}`
          )
        : [];

      const contextualSystemInstruction = [
        'You are a Deep Professional Search Analyst embedded inside the Search Engine.',
        'The user has explicitly requested a deep, structured, authoritative professional explanation. Do NOT give shallow generic filler — synthesize precise mechanisms, comparative evidence, numerical benchmarks, edge cases, contraindications, and cited takeaways.',
        currentQuery ? `Active Current Search Topic: "${currentQuery}".` : '',
        aiOverviewSummary ? `Current Digested Overview:\n${aiOverviewSummary.slice(0, 700)}` : '',
        activeSourceLines.length > 0 ? `Currently Displayed Search Sources:\n${activeSourceLines.join('\n')}` : '',
        monitoredSearchLines.length > 0 ? `Silently Monitored Recent Search Trail:\n${monitoredSearchLines.join('\n')}` : '',
        monitoredPageLines.length > 0 ? `Silently Monitored Pages Opened by User in App Viewer:\n${monitoredPageLines.join('\n')}` : ''
      ].filter(Boolean).join('\n\n');

      // Fast Path: If online AND we already have monitored/search context or user clicked Explain Deeply,
      // hit api.ai.aiChat immediately with gemini-4-hydrogen so response starts in ~1s without waiting for another web roundtrip!
      let replyText = '';
      let citations: Array<{ title: string; url: string; snippet: string }> = topResults.slice(0, 4).map((r) => ({
        title: r.title,
        url: r.url,
        snippet: r.snippet
      }));

      if (isOnline) {
        try {
          const chatRes = await api.ai.aiChat(
            [...messages.slice(-4).map((m) => ({ role: m.role, text: m.text })), { role: 'user', text: query }],
            contextualSystemInstruction,
            'gemini-4-hydrogen',
            0.35,
            true
          );
          if (chatRes?.text?.trim()) {
            replyText = chatRes.text.trim();
          }
        } catch {
          // Degrade cleanly to hybrid search synthesis below
        }
      }

      if (!replyText) {
        const hybrid = await executeHybridWebSearch(
          currentQuery && query.length < 40 && !query.toLowerCase().includes(currentQuery.toLowerCase())
            ? `${currentQuery} ${query}`
            : query,
          'all',
          !isOnline
        );
        replyText = hybrid.aiOverview.analysis || 'No detailed synthesis available for this query yet.';
        citations = [
          ...(hybrid.googleWebResults || []).slice(0, 2).map((w) => ({
            title: w.title,
            url: w.url,
            snippet: w.snippet
          })),
          ...hybrid.results.slice(0, 3).map((r) => ({
            title: r.title,
            url: r.url,
            snippet: r.snippet
          }))
        ].slice(0, 4);
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: replyText,
          modeTag: isOnline ? 'Deep Professional AI · Silent Context Ready' : 'Offline Archive Deep AI',
          citations
        }
      ]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: err?.message || 'Unable to synthesize right now. Try running a search query in the hub.',
          modeTag: 'Fallback'
        }
      ]);
    } finally {
      setIsThinking(false);
    }
  };

  useEffect(() => {
    if (pendingExplainRequest && pendingExplainRequest.id > lastHandledExplainIdRef.current) {
      lastHandledExplainIdRef.current = pendingExplainRequest.id;
      setIsOpen(true);
      void handleSend(pendingExplainRequest.prompt, pendingExplainRequest.displayLabel);
    }
  }, [pendingExplainRequest]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;

      setMessages((prev) => [
        ...prev,
        {
          id: `img-u-${Date.now()}`,
          role: 'user',
          text: `Analyze this uploaded medical image (${file.name}) and relate it to clinical guidelines.`,
          imagePreview: dataUrl
        }
      ]);
      setIsThinking(true);
      try {
        const res = await api.clinical.analyzeImage({
          imageBase64: base64,
          mimeType: file.type || 'image/jpeg',
          modality: 'Research Hub Visual Diagnostics',
          clinicalNotes: currentQuery ? `Context topic: ${currentQuery}` : 'Identify key structures, pathology, dosage labels, or diagnostic clues.'
        });
        setMessages((prev) => [
          ...prev,
          {
            id: `img-a-${Date.now()}`,
            role: 'assistant',
            text: res.analysis,
            modeTag: res.model || 'Clinical Vision AI'
          }
        ]);
      } catch (err: any) {
        setMessages((prev) => [
          ...prev,
          {
            id: `img-err-${Date.now()}`,
            role: 'assistant',
            text: err?.message || 'Image analysis failed. Ensure the image is clear and try again.'
          }
        ]);
      } finally {
        setIsThinking(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const quickPrompts = currentQuery
    ? [
        `Explain ${currentQuery} simply`,
        'Compare top treatments',
        'Dosing & safety alerts'
      ]
    : [
        'Compare SGLT2i vs GLP-1RA',
        'Severe malaria Artesunate dose',
        'WHO AMR Priority 1 protocol'
      ];

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleImageUpload}
      />

      {/* Expanded Powerful Search Engine AI Panel */}
      <AnimatePresence>
        {isOpen && (
          <motion.section
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.96 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            aria-label="Search Engine AI Assistant"
            className="fixed bottom-[122px] sm:bottom-[146px] right-3 sm:right-6 w-[calc(100vw-1.5rem)] max-w-[calc(100vw-1.5rem)] sm:w-[420px] max-h-[min(65dvh,calc(100dvh-195px))] bg-white dark:bg-[#292a2d] border border-slate-200 dark:border-[#3c4043] rounded-2xl shadow-2xl z-[75] flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-4 py-3 border-b border-slate-200/80 dark:border-[#3c4043] bg-gradient-to-r from-[#f4f8ff] via-white to-[#f2fbf6] dark:from-[#202124] dark:via-[#292a2d] dark:to-[#232b27] flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#4285F4] via-[#34A853] to-[#FBBC05] p-[1.5px] shrink-0">
                  <div className="w-full h-full rounded-[10.5px] bg-white dark:bg-[#202124] flex items-center justify-center">
                    <Sparkles size={15} className="text-[#4285F4]" />
                  </div>
                </div>
                <div className="min-w-0">
                  <h3 className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate">
                    Search Engine AI · Deep Analyst
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-[#9aa0a6] flex items-center gap-1 truncate">
                    {isOnline ? <Wifi size={11} className="text-emerald-500 shrink-0" /> : <Database size={11} className="text-purple-500 shrink-0" />}
                    <span className="truncate">
                      {silentMonitorEnabled && (monitoredSearches.length > 0 || monitoredPages.length > 0)
                        ? `Silent Memory: ${monitoredSearches.length} searches · ${monitoredPages.length} pages`
                        : currentQuery
                        ? `Context: ${currentQuery}`
                        : isOnline
                        ? 'Ready on Demand'
                        : 'Offline Archive Ready'}
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setMessages([
                      {
                        id: 'reset',
                        role: 'assistant',
                        text: 'Conversation reset. Ask anything about current search findings, drug dosing, or upload an image.',
                        modeTag: 'Ready'
                      }
                    ])
                  }
                  title="Reset conversation"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#3c4043] cursor-pointer"
                >
                  <RotateCcw size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  aria-label="Close Search Engine AI"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#3c4043] cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Messages Thread */}
            <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-3.5 sm:px-4 py-3 space-y-3 bg-white dark:bg-[#202124]">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col min-w-0 ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[92%] min-w-0 overflow-hidden rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-[#1a73e8] text-white rounded-br-sm'
                        : 'bg-slate-50 dark:bg-[#303134] text-slate-800 dark:text-[#e8eaed] border border-slate-200/70 dark:border-[#3c4043] rounded-bl-sm'
                    }`}
                  >
                    {msg.imagePreview && (
                      <img
                        src={msg.imagePreview}
                        alt="Uploaded clinical scan"
                        className="w-full max-h-36 object-cover rounded-lg mb-2 border border-white/20"
                      />
                    )}
                    <div className="whitespace-pre-line break-words [overflow-wrap:anywhere]">
                      {msg.role === 'assistant' ? cleanAiResponse(msg.text) : msg.text}
                    </div>

                    {msg.role === 'assistant' && (
                      <div className="flex items-center justify-between gap-2 mt-2 pt-1.5 border-t border-slate-200/70 dark:border-[#3c4043] text-[10px] text-slate-400">
                        <span>{msg.modeTag || 'Search AI'}</span>
                        <div className="flex items-center gap-2">
                          {currentQuery && (
                            <button
                              type="button"
                              onClick={() => onGenerateIllustration(currentQuery)}
                              className="inline-flex items-center gap-1 text-[#1a73e8] dark:text-[#8ab4f8] hover:underline cursor-pointer"
                            >
                              <Wand2 size={11} />
                              <span>Visual</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => toggleSpeak(msg.id, msg.text)}
                            className="inline-flex items-center gap-1 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                          >
                            {speakingMsgId === msg.id ? <VolumeX size={11} className="text-rose-500" /> : <Volume2 size={11} />}
                            <span>{speakingMsgId === msg.id ? 'Stop' : 'Speak'}</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Clickable In-App Links */}
                    {msg.citations && msg.citations.length > 0 && (
                      <div className="mt-2 pt-1.5 border-t border-slate-200/70 dark:border-[#3c4043] space-y-1">
                        <span className="text-[10px] font-medium text-slate-400 block">In-App Sources:</span>
                        {msg.citations.map((c, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => onOpenArticle(c)}
                            className="w-full text-left text-[11px] text-[#1a0dab] dark:text-[#8ab4f8] hover:underline flex items-center justify-between gap-1.5 cursor-pointer py-0.5"
                          >
                            <span className="truncate">{c.title}</span>
                            <ExternalLink size={10} className="shrink-0" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {isThinking && (
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-[#9aa0a6] px-1">
                  <Sparkles size={13} className="text-[#4285F4] animate-spin" />
                  <span>Synthesizing search intelligence...</span>
                </div>
              )}
              <div ref={scrollEndRef} />
            </div>

            {/* Quick Action Prompts */}
            <div className="px-3 py-2 border-t border-slate-100 dark:border-[#3c4043] bg-slate-50/70 dark:bg-[#292a2d] flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
              {quickPrompts.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => void handleSend(p)}
                  className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#303134] border border-slate-200 dark:border-[#3c4043] text-[11px] text-slate-700 dark:text-[#bdc1c6] hover:border-[#4285F4] hover:text-[#1a73e8] dark:hover:text-[#8ab4f8] whitespace-nowrap cursor-pointer shrink-0 transition-colors"
                >
                  {p}
                </button>
              ))}
              {input.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    onRunSearch(input.trim());
                    setIsOpen(false);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 text-[11px] text-[#1a73e8] dark:text-[#8ab4f8] whitespace-nowrap cursor-pointer shrink-0 font-medium"
                >
                  Search Hub →
                </button>
              )}
            </div>

            {/* Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSend();
              }}
              className="px-3 py-2.5 border-t border-slate-200 dark:border-[#3c4043] bg-white dark:bg-[#292a2d] flex items-center gap-1.5 shrink-0"
            >
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Analyze clinical image or lab report"
                className="p-2 rounded-xl text-slate-500 dark:text-[#9aa0a6] hover:bg-slate-100 dark:hover:bg-[#3c4043] hover:text-[#4285F4] cursor-pointer shrink-0"
              >
                <Camera size={16} />
              </button>

              <button
                type="button"
                onClick={isListening ? stopVoice : startVoice}
                title={isListening ? 'Stop voice input' : 'Ask by voice'}
                className={`p-2 rounded-xl cursor-pointer shrink-0 transition-colors ${
                  isListening
                    ? 'bg-rose-500 text-white'
                    : 'text-slate-500 dark:text-[#9aa0a6] hover:bg-slate-100 dark:hover:bg-[#3c4043] hover:text-[#4285F4]'
                }`}
              >
                {isListening ? <MicOff size={16} /> : <Mic size={16} />}
              </button>

              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask Search AI about findings..."
                className="flex-1 min-w-0 bg-slate-100/80 dark:bg-[#202124] border border-slate-200 dark:border-[#3c4043] rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#4285F4]"
              />

              <button
                type="submit"
                disabled={!input.trim() || isThinking}
                aria-label="Send to Search AI"
                className="p-2 rounded-xl bg-[#1a73e8] hover:bg-blue-700 disabled:opacity-40 text-white cursor-pointer shrink-0 transition-colors"
              >
                <Send size={15} />
              </button>
            </form>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Unmistakable Bottom Search Hub AI Trigger Icon */}
      <div className="fixed bottom-[74px] right-4 sm:bottom-[94px] sm:right-6 z-[72]">
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-expanded={isOpen}
          aria-label="Open Search Engine AI Assistant"
          title="Powerful Search Engine AI · Ask, Compare, Analyze Images & Cite"
          className="group relative flex items-center gap-2.5 pl-2 pr-3.5 py-2 rounded-full bg-white dark:bg-[#303134] border border-slate-200/95 dark:border-[#5f6368] shadow-lg hover:shadow-xl transition-all duration-200 cursor-pointer hover:-translate-y-0.5"
        >
          <span className="relative w-9 h-9 rounded-full bg-gradient-to-tr from-[#4285F4] via-[#34A853] to-[#EA4335] p-[2px] flex items-center justify-center shrink-0">
            <span className="w-full h-full rounded-full bg-white dark:bg-[#202124] flex items-center justify-center">
              <Bot size={17} className="text-[#4285F4] group-hover:scale-110 transition-transform" />
            </span>
            <Sparkles
              size={11}
              className="absolute -top-0.5 -right-0.5 text-[#FBBC05] fill-[#FBBC05] drop-shadow-xs"
            />
          </span>

          <div className="text-left leading-tight">
            <span className="block text-xs font-bold text-slate-900 dark:text-white tracking-tight">
              Explain with AI
            </span>
            <span className="block text-[10px] text-slate-500 dark:text-[#9aa0a6]">
              {isOpen
                ? 'Active'
                : silentMonitorEnabled && (monitoredSearches.length > 0 || monitoredPages.length > 0)
                ? `${monitoredSearches.length} tracked · Fast`
                : isOnline
                ? 'Ask Deeply'
                : 'Offline AI'}
            </span>
          </div>
        </button>
      </div>
    </>
  );
};
