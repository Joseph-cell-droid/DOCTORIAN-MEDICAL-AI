import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Bot, Server, CheckCircle2, AlertCircle, RefreshCw, Terminal, Cpu,
  Database, ShieldCheck, Play, WifiOff, ChevronRight, Copy, Check, X
} from 'lucide-react';

interface LocalAISetupWizardProps {
  isOpen: boolean;
  onClose: () => void;
  onSetupComplete?: () => void;
}

const RECOMMENDED_MODELS = [
  { id: 'gemma3:1b', label: 'gemma3:1b', note: 'Lightweight (~815 MB) — best for low-RAM laptops' },
  { id: 'phi3:mini', label: 'phi3:mini', note: 'Balanced (~2.2 GB) — fast reasoning & summarization' },
  { id: 'llama3.2:3b', label: 'llama3.2:3b', note: 'Strong general & coding (~2.0 GB)' },
];

export const LocalAISetupWizard: React.FC<LocalAISetupWizardProps> = ({
  isOpen,
  onClose,
  onSetupComplete,
}) => {
  const [ollamaStatus, setOllamaStatus] = useState<'checking' | 'connected' | 'disconnected'>('checking');
  const [connectionSource, setConnectionSource] = useState<'server-proxy' | 'direct-local' | 'none'>('none');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [installedModels, setInstalledModels] = useState<string[]>([]);
  const [selectedModel, setSelectedModel] = useState<string>('');
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);
  const [testResponse, setTestResponse] = useState<string | null>(null);
  const [testError, setTestError] = useState<string | null>(null);
  const [isTesting, setIsTesting] = useState(false);

  const checkOllamaService = useCallback(async () => {
    setOllamaStatus('checking');
    setStatusMessage('');
    setTestError(null);

    // 1. Check backend proxy first (only works when host explicitly configures OLLAMA_URL / ENABLE_LOCAL_OLLAMA)
    try {
      const proxyRes = await fetch('/api/browser/ollama-status', {
        method: 'GET',
        credentials: 'include',
        signal: AbortSignal.timeout(4000),
      }).catch(() => null);

      if (proxyRes && proxyRes.ok) {
        const data = await proxyRes.json();
        if (data.connected) {
          const models: string[] = Array.isArray(data.models) ? data.models : [];
          setInstalledModels(models);
          setSelectedModel((prev) => (prev && models.includes(prev) ? prev : models[0] || ''));
          setConnectionSource('server-proxy');
          setOllamaStatus('connected');
          setStatusMessage(
            models.length > 0
              ? `Connected via local host proxy (${models.length} model${models.length === 1 ? '' : 's'} ready).`
              : 'Ollama is running, but no models are pulled yet.'
          );
          return;
        }
      }
    } catch {}

    // 2. Direct loopback check for desktop/localhost browser sessions only (avoids false positives on HTTPS preview)
    const isLocalhostOrigin =
      typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

    if (isLocalhostOrigin) {
      try {
        const res = await fetch('http://127.0.0.1:11434/api/tags', {
          method: 'GET',
          signal: AbortSignal.timeout(3500),
        }).catch(() => null);

        if (res && res.ok) {
          const data = await res.json();
          const models: string[] = (data.models || []).map((m: { name: string }) => m.name);
          setInstalledModels(models);
          setSelectedModel((prev) => (prev && models.includes(prev) ? prev : models[0] || ''));
          setConnectionSource('direct-local');
          setOllamaStatus('connected');
          setStatusMessage(
            models.length > 0
              ? `Connected directly to http://127.0.0.1:11434 (${models.length} model${models.length === 1 ? '' : 's'} installed).`
              : 'Ollama is running, but no models are installed yet.'
          );
          return;
        }
      } catch {}
    }

    setInstalledModels([]);
    setSelectedModel('');
    setConnectionSource('none');
    setOllamaStatus('disconnected');
    setStatusMessage(
      isLocalhostOrigin
        ? 'Ollama was not detected on port 11434. Install and start Ollama to run local models.'
        : 'Remote HTTPS web previews cannot access your computer’s localhost Ollama directly. Run the Doctorian Desktop app or configure OLLAMA_URL on your local host.'
    );
  }, []);

  useEffect(() => {
    if (isOpen) {
      void checkOllamaService();
    }
  }, [isOpen, checkOllamaService]);

  const copyToClipboard = (text: string, label: string) => {
    try {
      void navigator.clipboard.writeText(text);
      setCopiedCmd(label);
      setTimeout(() => setCopiedCmd(null), 2200);
    } catch {}
  };

  const runRealOllamaTest = async () => {
    if (ollamaStatus !== 'connected' || !selectedModel) {
      setTestError('Connect a running Ollama instance and select an installed model before testing.');
      return;
    }

    setIsTesting(true);
    setTestResponse(null);
    setTestError(null);

    try {
      const prompt = 'Confirm you are running locally and ready to assist inside Doctorian Browser in one short sentence.';
      if (connectionSource === 'server-proxy') {
        const res = await fetch('/api/browser/ollama-generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ model: selectedModel, prompt }),
          signal: AbortSignal.timeout(25000),
        });
        const data = await res.json();
        if (!res.ok || !data.response) {
          throw new Error(data.error || 'Ollama returned an empty response.');
        }
        setTestResponse(String(data.response).trim());
      } else {
        const res = await fetch('http://127.0.0.1:11434/api/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ model: selectedModel, prompt, stream: false }),
          signal: AbortSignal.timeout(25000),
        });
        if (!res.ok) {
          throw new Error(`Ollama HTTP ${res.status}`);
        }
        const data = await res.json();
        if (!data.response) {
          throw new Error('Ollama returned an empty response.');
        }
        setTestResponse(String(data.response).trim());
      }
    } catch (err: any) {
      setTestError(err?.message || 'Unable to generate a response from local Ollama.');
    } finally {
      setIsTesting(false);
    }
  };

  if (!isOpen) return null;

  const isModelReady = ollamaStatus === 'connected' && installedModels.length > 0 && Boolean(selectedModel);

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[220] flex items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-xl font-sans">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 12 }}
          className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden text-slate-100 flex flex-col max-h-[90vh]"
        >
          {/* Header */}
          <div className="p-5 sm:p-6 border-b border-slate-800 flex items-center justify-between gap-4 bg-slate-950/80">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-teal-600/20 border border-teal-500/30 text-teal-300 flex items-center justify-center shrink-0">
                <Cpu size={20} />
              </div>
              <div className="min-w-0">
                <h3 className="text-base sm:text-lg font-semibold text-white flex items-center gap-2 truncate">
                  Local AI &amp; Ollama Setup
                </h3>
                <p className="text-xs text-slate-400">
                  Connect a real local Ollama runtime for private offline inference without cloud API costs.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close setup wizard"
              className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            >
              <X size={18} />
            </button>
          </div>

          {/* Body */}
          <div className="p-5 sm:p-6 space-y-5 overflow-y-auto grow">
            {/* Live Status Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div
                className={`p-3.5 rounded-xl border flex items-center gap-3 ${
                  ollamaStatus === 'connected'
                    ? 'bg-emerald-950/40 border-emerald-500/30 text-emerald-300'
                    : ollamaStatus === 'checking'
                      ? 'bg-slate-950 border-slate-800 text-slate-300'
                      : 'bg-amber-950/30 border-amber-500/25 text-amber-300'
                }`}
              >
                <Server size={17} className="shrink-0" />
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">Ollama Service</p>
                  <p className="text-xs font-semibold truncate">
                    {ollamaStatus === 'checking'
                      ? 'Checking…'
                      : ollamaStatus === 'connected'
                        ? 'Connected'
                        : 'Not detected'}
                  </p>
                </div>
              </div>

              <div
                className={`p-3.5 rounded-xl border flex items-center gap-3 ${
                  isModelReady
                    ? 'bg-blue-950/40 border-blue-500/30 text-blue-300'
                    : 'bg-slate-950 border-slate-800 text-slate-400'
                }`}
              >
                <Bot size={17} className="shrink-0" />
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">Active Model</p>
                  <p className="text-xs font-semibold truncate">
                    {isModelReady ? selectedModel : 'None loaded'}
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-teal-300 flex items-center gap-3">
                <Database size={17} className="shrink-0" />
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">Browser Archive</p>
                  <p className="text-xs font-semibold truncate">IndexedDB Ready</p>
                </div>
              </div>
            </div>

            {/* Step 1: Service Detection */}
            <div className="p-4 sm:p-5 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-md bg-teal-500/15 text-teal-300 font-semibold text-xs flex items-center justify-center">
                    1
                  </span>
                  <h4 className="text-xs sm:text-sm font-semibold text-white">Local Ollama Runtime</h4>
                </div>
                <button
                  type="button"
                  onClick={() => void checkOllamaService()}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RefreshCw size={12} className={ollamaStatus === 'checking' ? 'animate-spin' : ''} />
                  Re-check
                </button>
              </div>

              {ollamaStatus === 'connected' ? (
                <div className="p-3 rounded-lg bg-emerald-950/40 border border-emerald-500/25 text-xs text-emerald-200 flex items-start gap-2">
                  <CheckCircle2 size={15} className="shrink-0 text-emerald-400 mt-0.5" />
                  <span>{statusMessage}</span>
                </div>
              ) : (
                <div className="space-y-2.5 text-xs text-slate-300">
                  <p className="text-slate-400 leading-relaxed flex items-start gap-2">
                    <WifiOff size={15} className="shrink-0 text-amber-400 mt-0.5" />
                    <span>{statusMessage || 'Install Ollama on your computer to run private local models.'}</span>
                  </p>
                  <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between gap-2 font-mono">
                    <span className="text-teal-300 truncate">https://ollama.com/download</span>
                    <a
                      href="https://ollama.com/download"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1 rounded-md bg-teal-600 hover:bg-teal-500 text-white font-sans font-medium text-xs shrink-0 flex items-center gap-1"
                    >
                      Get Ollama <ChevronRight size={12} />
                    </a>
                  </div>
                </div>
              )}
            </div>

            {/* Step 2: Installed Models or Real Terminal Commands */}
            <div className="p-4 sm:p-5 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-md bg-blue-500/15 text-blue-300 font-semibold text-xs flex items-center justify-center">
                  2
                </span>
                <h4 className="text-xs sm:text-sm font-semibold text-white">Local Model Weights</h4>
              </div>

              {installedModels.length > 0 ? (
                <div className="space-y-2">
                  <p className="text-xs text-slate-400">Select one of your installed Ollama models:</p>
                  <div className="flex flex-wrap gap-2">
                    {installedModels.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setSelectedModel(m)}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-mono font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
                          selectedModel === m
                            ? 'bg-blue-600 border-blue-500 text-white'
                            : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <Bot size={13} />
                        <span>{m}</span>
                        {selectedModel === m && <Check size={12} />}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <p className="text-xs text-slate-400">
                    Run one of these commands in your terminal after installing Ollama, then click <strong>Re-check</strong> above:
                  </p>
                  <div className="space-y-2">
                    {RECOMMENDED_MODELS.map((m) => {
                      const cmd = `ollama pull ${m.id}`;
                      return (
                        <div
                          key={m.id}
                          className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 font-mono text-xs text-teal-300">
                              <Terminal size={12} className="shrink-0 text-slate-500" />
                              <span className="truncate">{cmd}</span>
                            </div>
                            <p className="text-[11px] text-slate-500 mt-0.5 pl-5">{m.note}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => copyToClipboard(cmd, m.id)}
                            aria-label={`Copy ${cmd}`}
                            className="p-1.5 text-slate-400 hover:text-white rounded-md hover:bg-slate-800 shrink-0 cursor-pointer"
                          >
                            {copiedCmd === m.id ? (
                              <Check size={14} className="text-emerald-400" />
                            ) : (
                              <Copy size={14} />
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Step 3: Live Verification Test */}
            <div className="p-4 sm:p-5 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-md bg-indigo-500/15 text-indigo-300 font-semibold text-xs flex items-center justify-center">
                    3
                  </span>
                  <h4 className="text-xs sm:text-sm font-semibold text-white">Live Model Verification</h4>
                </div>
                <button
                  type="button"
                  onClick={() => void runRealOllamaTest()}
                  disabled={isTesting || !isModelReady}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-medium text-xs flex items-center gap-1.5 transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  <Play size={12} />
                  <span>{isTesting ? 'Running…' : 'Send Test Prompt'}</span>
                </button>
              </div>

              {testError && (
                <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-500/25 text-xs text-rose-200 flex items-start gap-2">
                  <AlertCircle size={15} className="shrink-0 mt-0.5 text-rose-400" />
                  <span>{testError}</span>
                </div>
              )}

              {testResponse && (
                <div className="p-3.5 rounded-lg bg-slate-900 border border-indigo-500/30 text-xs text-slate-200 leading-relaxed space-y-1">
                  <span className="text-[10px] text-indigo-300 font-semibold block uppercase tracking-wider">
                    Live Response ({selectedModel})
                  </span>
                  <p>{testResponse}</p>
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="p-4 bg-slate-950 border-t border-slate-800 flex items-center justify-between gap-3 text-xs">
            <span className="text-slate-400 flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-emerald-400 shrink-0" />
              <span className="truncate">On-device Electron parser remains available offline</span>
            </span>
            <button
              type="button"
              onClick={() => {
                onSetupComplete?.();
                onClose();
              }}
              className="py-2 px-4 rounded-lg bg-white text-slate-950 hover:bg-slate-100 font-semibold text-xs transition-colors cursor-pointer shrink-0"
            >
              Done
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
