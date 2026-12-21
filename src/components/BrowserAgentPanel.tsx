import React, { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  X, Send, Sparkles, Bot, FileUp, Play, CheckCircle2, SkipForward,
  Square, RotateCcw, Trash2
} from 'lucide-react';
import { api } from '../api';
import {
  AI_MODEL_REGISTRY,
  AiModelIcon,
  type AiModelId,
} from './AiModelIcon';
import type { BrowserTab, SearchVertical } from '../utils/browserWorkspaceStore';

export interface AgentPlanStep {
  id: string;
  action: 'search' | 'open_url' | 'summarize_active' | 'compare_tabs' | 'group_tabs' | 'bookmark_active' | 'save_offline';
  label: string;
  detail: string;
  target?: string;
  scope?: string;
  risk: 'low' | 'medium';
  status: 'pending' | 'running' | 'done' | 'skipped' | 'failed';
  output?: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  modelId?: AiModelId;
  timestamp: string;
}

const AI_MEMORY_KEY = 'doctorian_browser_ai_memory_v1';

interface BrowserAgentPanelProps {
  isOpen: boolean;
  initialMode?: 'assistant' | 'agent';
  initialPrompt?: string | null;
  activeTab: BrowserTab | null;
  tabs: BrowserTab[];
  preferredModelId: AiModelId;
  saveAiMemory: boolean;
  onClose: () => void;
  onChangeModel: (modelId: AiModelId) => void;
  onExecuteSearch: (query: string, scope?: SearchVertical) => void;
  onOpenUrlInTab: (url: string, title?: string) => void;
  onGroupTabs: (groupName: string) => void;
  onBookmarkActive: () => void;
  onSaveActiveOffline: () => Promise<void>;
  onConsumeInitialPrompt: () => void;
}

export const BrowserAgentPanel: React.FC<BrowserAgentPanelProps> = ({
  isOpen,
  initialMode = 'assistant',
  initialPrompt,
  activeTab,
  tabs,
  preferredModelId,
  saveAiMemory,
  onClose,
  onChangeModel,
  onExecuteSearch,
  onOpenUrlInTab,
  onGroupTabs,
  onBookmarkActive,
  onSaveActiveOffline,
  onConsumeInitialPrompt,
}) => {
  const [mode, setMode] = useState<'assistant' | 'agent'>(initialMode);
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    if (!saveAiMemory || typeof localStorage === 'undefined') return [];
    try {
      const raw = localStorage.getItem(AI_MEMORY_KEY);
      return raw ? JSON.parse(raw).slice(-30) : [];
    } catch {
      return [];
    }
  });
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);

  // Agent planner state
  const [goalInput, setGoalInput] = useState('');
  const [isPlanning, setIsPlanning] = useState(false);
  const [planSummary, setPlanSummary] = useState('');
  const [planGroupName, setPlanGroupName] = useState<string | undefined>(undefined);
  const [planSteps, setPlanSteps] = useState<AgentPlanStep[]>([]);
  const [agentError, setAgentError] = useState<string | null>(null);
  const stopFlagRef = useRef(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) setMode(initialMode);
  }, [isOpen, initialMode]);

  useEffect(() => {
    if (!saveAiMemory || typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(AI_MEMORY_KEY, JSON.stringify(messages.slice(-30)));
    } catch {}
  }, [messages, saveAiMemory]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  const sendAssistantMessage = async (promptText: string) => {
    const clean = promptText.trim();
    if (!clean || isSending) return;

    const userMsg: ChatMessage = {
      id: `m-${Date.now()}-u`,
      role: 'user',
      text: clean,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsSending(true);

    const activeContext =
      activeTab && activeTab.kind === 'page' && activeTab.url
        ? `[Active browser tab: "${activeTab.title}" (${activeTab.url})]\n${activeTab.excerpt ? `Excerpt:\n${activeTab.excerpt.slice(0, 1200)}\n` : ''}`
        : activeTab?.query
          ? `[Active search query: "${activeTab.query}"]\n`
          : '';

    const fullPrompt = `${activeContext}${clean}`;
    const selectedModelMeta = AI_MODEL_REGISTRY[preferredModelId] || AI_MODEL_REGISTRY.haxzyon;

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          message: fullPrompt,
          preferredModel: selectedModelMeta.targetApiModel,
          history: messages.slice(-6).map((m) => ({
            role: m.role === 'user' ? 'user' : 'model',
            text: m.text.slice(0, 900),
          })),
        }),
      });
      const data = await res.json();
      const reply = String(data.reply || data.response || data.error || 'No response received.').trim();
      setMessages((prev) => [
        ...prev,
        {
          id: `m-${Date.now()}-a`,
          role: 'assistant',
          text: reply,
          modelId: preferredModelId,
          timestamp: new Date().toISOString(),
        },
      ]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: `m-${Date.now()}-e`,
          role: 'assistant',
          text: `Unable to reach the assistant right now: ${err?.message || 'network error'}.`,
          modelId: preferredModelId,
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  useEffect(() => {
    if (isOpen && initialPrompt) {
      setMode('assistant');
      void sendAssistantMessage(initialPrompt);
      onConsumeInitialPrompt();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialPrompt]);

  const handleDocumentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    setMode('assistant');
    setIsSending(true);
    setMessages((prev) => [
      ...prev,
      { id: `m-${Date.now()}-u`, role: 'user', text: `Analyze document: ${file.name}`, timestamp: new Date().toISOString() },
    ]);
    try {
      const text = (await file.text()).slice(0, 45000);
      const res = await fetch('/api/ai/analyze-document', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          text,
          filename: file.name,
          mimeType: file.type || 'text/plain',
          query: 'Summarize key findings, entities, safety alerts, and next steps.',
        }),
      });
      const data = await res.json();
      const a = data.analysis || {};
      const formatted = [
        a.summary || 'Document analyzed.',
        Array.isArray(a.keyFindings) && a.keyFindings.length > 0
          ? `\n**Key findings**\n${a.keyFindings.map((k: string) => `- ${k}`).join('\n')}`
          : '',
        Array.isArray(a.safetyAlerts) && a.safetyAlerts.length > 0
          ? `\n**Flags**\n${a.safetyAlerts.map((k: string) => `- ${k}`).join('\n')}`
          : '',
        Array.isArray(a.recommendedActions) && a.recommendedActions.length > 0
          ? `\n**Recommended actions**\n${a.recommendedActions.map((k: string) => `- ${k}`).join('\n')}`
          : '',
      ].filter(Boolean).join('\n');
      setMessages((prev) => [
        ...prev,
        { id: `m-${Date.now()}-a`, role: 'assistant', text: formatted, modelId: preferredModelId, timestamp: new Date().toISOString() },
      ]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        { id: `m-${Date.now()}-e`, role: 'assistant', text: `Could not analyze ${file.name}: ${err?.message || 'error'}`, timestamp: new Date().toISOString() },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const generateAgentPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanGoal = goalInput.trim();
    if (!cleanGoal || isPlanning) return;
    setIsPlanning(true);
    setAgentError(null);
    setPlanSteps([]);
    setPlanSummary('');

    try {
      const res = await api.ai.agentPlan({
        goal: cleanGoal,
        openTabs: tabs.map((t) => ({ title: t.title, url: t.url })),
        activePageTitle: activeTab?.kind === 'page' ? activeTab.title : undefined,
        activePageUrl: activeTab?.kind === 'page' ? activeTab.url : undefined,
        activePageExcerpt: activeTab?.excerpt,
      });
      setPlanSummary(res.summary);
      setPlanGroupName(res.groupName);
      setPlanSteps(res.steps.map((s) => ({ ...s, status: 'pending' })));
    } catch (err: any) {
      setAgentError(err?.message || 'Unable to generate an agent plan right now.');
    } finally {
      setIsPlanning(false);
    }
  };

  const executeStep = async (step: AgentPlanStep) => {
    setPlanSteps((prev) => prev.map((s) => (s.id === step.id ? { ...s, status: 'running' } : s)));
    try {
      let output = 'Completed.';
      if (step.action === 'search') {
        const q = step.target || goalInput.trim();
        onExecuteSearch(q, step.scope as SearchVertical | undefined);
        output = `Searched for "${q}".`;
      } else if (step.action === 'open_url' && step.target && /^https?:\/\//i.test(step.target)) {
        onOpenUrlInTab(step.target, step.label);
        output = `Opened ${step.target} in a new tab.`;
      } else if (step.action === 'group_tabs') {
        const name = step.target || planGroupName || 'Research';
        onGroupTabs(name);
        output = `Organized open tabs into "${name}".`;
      } else if (step.action === 'bookmark_active') {
        onBookmarkActive();
        output = 'Bookmarked the active page.';
      } else if (step.action === 'save_offline') {
        await onSaveActiveOffline();
        output = 'Saved active page metadata to offline IndexedDB archive.';
      } else if (step.action === 'summarize_active') {
        setMode('assistant');
        await sendAssistantMessage(`Summarize the active tab clearly with key points and takeaways.`);
        output = 'Summary added to Assistant panel.';
      } else if (step.action === 'compare_tabs') {
        const list = tabs.map((t, i) => `${i + 1}. ${t.title}${t.url ? ` (${t.url})` : ''}${t.excerpt ? ` — ${t.excerpt.slice(0, 220)}` : ''}`).join('\n');
        setMode('assistant');
        await sendAssistantMessage(`Compare these open browser tabs clearly and highlight key differences:\n${list}`);
        output = 'Comparison added to Assistant panel.';
      } else {
        output = 'No matching browser target was available.';
      }
      setPlanSteps((prev) => prev.map((s) => (s.id === step.id ? { ...s, status: 'done', output } : s)));
    } catch (err: any) {
      setPlanSteps((prev) =>
        prev.map((s) => (s.id === step.id ? { ...s, status: 'failed', output: err?.message || 'Step failed.' } : s))
      );
    }
  };

  const runAllPending = async () => {
    stopFlagRef.current = false;
    for (const step of planSteps) {
      if (stopFlagRef.current) break;
      if (step.status === 'pending') {
        await executeStep(step);
      }
    }
  };

  if (!isOpen) return null;

  const activeModelIds = Object.keys(AI_MODEL_REGISTRY) as AiModelId[];

  return (
    <aside className="fixed right-0 top-0 bottom-0 z-[175] w-full max-w-md bg-white dark:bg-[#0d121b] border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col text-slate-900 dark:text-slate-100">
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-900 p-0.5 rounded-lg">
          <button
            type="button"
            onClick={() => setMode('assistant')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
              mode === 'assistant' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs' : 'text-slate-500'
            }`}
          >
            <Sparkles size={12} /> Assistant
          </button>
          <button
            type="button"
            onClick={() => setMode('agent')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
              mode === 'agent' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs' : 'text-slate-500'
            }`}
          >
            <Bot size={12} /> Agent
          </button>
        </div>

        <div className="flex items-center gap-1">
          {mode === 'assistant' && messages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setMessages([]);
                try { localStorage.removeItem(AI_MEMORY_KEY); } catch {}
              }}
              title="Clear assistant conversation"
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer"
            >
              <Trash2 size={14} />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI panel"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* Model Selector Strip */}
      <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-800/70 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
        {activeModelIds.map((id) => {
          const info = AI_MODEL_REGISTRY[id];
          const selected = id === preferredModelId;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChangeModel(id)}
              title={`${info.name} — ${info.assignedWork}`}
              className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                selected
                  ? 'border-slate-900 dark:border-white bg-slate-900 dark:bg-white text-white dark:text-slate-950'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-400'
              }`}
            >
              <AiModelIcon modelId={id} size="xs" connected={selected} />
              <span>{info.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* ASSISTANT MODE */}
      {mode === 'assistant' && (
        <>
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
            {messages.length === 0 && (
              <div className="py-6 space-y-3 text-xs text-slate-500 dark:text-slate-400">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {activeTab?.kind === 'page'
                    ? `Reading: ${activeTab.title}`
                    : 'Ask about any page, document, code, or research topic.'}
                </p>
                <div className="flex flex-wrap gap-2">
                  {[
                    'Summarize the active page in 5 bullets',
                    'Compare my open tabs',
                    'Explain key clinical dosing or risks',
                  ].map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void sendAssistantMessage(q)}
                      className="text-left px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600 text-slate-700 dark:text-slate-300 cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m) => (
              <div key={m.id} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
                <div
                  className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950'
                      : 'bg-slate-100 dark:bg-slate-900 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {m.role === 'assistant' ? (
                    <div className="space-y-2">
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        components={{
                          ul: ({ children }) => <ul className="list-disc pl-4 space-y-1">{children}</ul>,
                          ol: ({ children }) => <ol className="list-decimal pl-4 space-y-1">{children}</ol>,
                          code: ({ children }) => (
                            <code className="font-mono text-[11.5px] bg-slate-200/70 dark:bg-slate-800 px-1 py-0.5 rounded">{children}</code>
                          ),
                        }}
                      >
                        {m.text}
                      </ReactMarkdown>
                    </div>
                  ) : (
                    <span>{m.text}</span>
                  )}
                </div>
              </div>
            ))}

            {isSending && <p className="text-xs text-slate-500 animate-pulse">Thinking…</p>}
            <div ref={bottomRef} />
          </div>

          <div className="p-3 border-t border-slate-200 dark:border-slate-800 shrink-0">
            <input ref={fileRef} type="file" accept=".txt,.md,.csv,.json,.log" className="hidden" onChange={(e) => void handleDocumentUpload(e)} />
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendAssistantMessage(input);
              }}
              className="flex items-center gap-2 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 h-10"
            >
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                title="Analyze a local document (.txt, .md, .csv, .json)"
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer shrink-0"
              >
                <FileUp size={15} />
              </button>
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask assistant or paste code…"
                className="flex-1 bg-transparent text-xs focus:outline-none min-w-0"
              />
              <button
                type="submit"
                disabled={!input.trim() || isSending}
                aria-label="Send message"
                className="w-7 h-7 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-950 disabled:opacity-35 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <Send size={13} />
              </button>
            </form>
          </div>
        </>
      )}

      {/* AUTONOMOUS BROWSING AGENT MODE */}
      {mode === 'agent' && (
        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
          <div className="space-y-1">
            <p className="font-semibold text-sm text-slate-900 dark:text-white">User-Approved Browsing Agent</p>
            <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
              Describe a research or tab task. The agent builds a visible step-by-step plan and waits for your approval before running each action.
            </p>
          </div>

          <form onSubmit={(e) => void generateAgentPlan(e)} className="space-y-2">
            <textarea
              value={goalInput}
              onChange={(e) => setGoalInput(e.target.value)}
              rows={3}
              placeholder="Example: Research WHO malaria updates, organize my open tabs, and bookmark the active guideline."
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs focus:outline-none focus:border-slate-400 dark:focus:border-slate-500 resize-none"
            />
            <div className="flex items-center justify-between gap-2">
              <button
                type="submit"
                disabled={!goalInput.trim() || isPlanning}
                className="px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-950 font-medium disabled:opacity-40 cursor-pointer"
              >
                {isPlanning ? 'Planning…' : 'Draft browsing plan'}
              </button>
              {planSteps.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    stopFlagRef.current = true;
                    setPlanSteps([]);
                    setPlanSummary('');
                  }}
                  className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  <RotateCcw size={12} /> Reset
                </button>
              )}
            </div>
          </form>

          {agentError && (
            <p className="text-rose-600 dark:text-rose-400">{agentError}</p>
          )}

          {planSteps.length > 0 && (
            <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <p className="font-medium text-slate-800 dark:text-slate-200">{planSummary}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void runAllPending()}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium cursor-pointer"
                >
                  <Play size={12} /> Approve &amp; run all
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopFlagRef.current = true;
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  <Square size={11} /> Stop
                </button>
              </div>

              <ol className="space-y-2.5">
                {planSteps.map((step, idx) => (
                  <li
                    key={step.id}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-medium text-slate-900 dark:text-slate-100">
                        {idx + 1}. {step.label}
                      </p>
                      <span className="text-[10px] uppercase tracking-wider text-slate-500 shrink-0">
                        {step.status}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{step.detail}</p>
                    {step.output && (
                      <p className="text-[11px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 size={12} /> {step.output}
                      </p>
                    )}
                    {step.status === 'pending' && (
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => void executeStep(step)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-900 dark:bg-white text-white dark:text-slate-950 font-medium cursor-pointer"
                        >
                          <Play size={11} /> Approve &amp; run
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPlanSteps((prev) =>
                              prev.map((s) => (s.id === step.id ? { ...s, status: 'skipped' } : s))
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                        >
                          <SkipForward size={11} /> Skip
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      )}
    </aside>
  );
};
