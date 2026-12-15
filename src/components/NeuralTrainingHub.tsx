import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Brain, 
  Plus, 
  Trash2, 
  Save, 
  Database, 
  ShieldCheck, 
  Cpu, 
  Zap, 
  Search,
  BookOpen,
  History,
  AlertCircle,
  CheckCircle2,
  Lock,
  Workflow,
  Terminal,
  Globe,
  Play,
  Check,
  Activity,
  FileText,
  RefreshCw,
  Sliders,
  Download,
  Mic,
  Volume2,
  VolumeX,
  Bot,
  Sparkles,
  ArrowLeftRight,
  Copy,
  Upload,
  Square,
  Send,
  MessageSquare,
  Languages,
  ShieldAlert,
  FileCheck2,
  Stethoscope,
  ClipboardCheck,
  Gauge
} from 'lucide-react';
import { api } from '../api';
import { speechEngine } from '../utils/speechEngine';
import { DoctorianLoader } from './DoctorianLoader';
import {
  syncAndTrainLocalKnowledge,
  getLocalCpuStats,
  trainElectronDeepModelWithTfjs,
  runElectronMultiReferenceBenchmark,
  getElectronHybridSyncStats
} from '../services/localCpuModel';
import { HUGGINGFACE_DATASET_CATALOG } from '../data/huggingfaceMedicalDatasets';
import {
  runMarathonTranslation,
  getTranslationMemoryStats,
  type MarathonTranslationMode,
  type MarathonTranslationResult,
  type MarathonProgressUpdate
} from '../utils/marathonTranslator';
import { setAppLanguage, useAppLanguage } from '../utils/translations';

interface KnowledgeItem {
  id: string;
  title: string;
  content: string;
  category?: string;
  createdAt: string;
}

interface FineTuningJob {
  id: string;
  userId: string;
  baseModel: string;
  customName: string;
  datasetSize: number;
  epochs: number;
  status: 'training' | 'completed' | 'failed';
  progress: number;
  valLoss: number;
  valAccuracy: number;
  logs: string;
  isActive: number;
  createdAt: string;
}

export const NeuralTrainingHub: React.FC<{ user?: any }> = ({ user }) => {
  const isAdmin = user?.role === 'admin';
  const [adminDbModel, setAdminDbModel] = useState<any>(null);
  const [adminModelBusy, setAdminModelBusy] = useState<'publish' | 'download' | 'hf_sync' | null>(null);
  const [selectedHfDataset, setSelectedHfDataset] = useState<string>(HUGGINGFACE_DATASET_CATALOG[0].id);
  const [hfOffset, setHfOffset] = useState<number>(100);
  const [hfCatalogInfo, setHfCatalogInfo] = useState<any[]>([]);

  // Navigation & Sunbird AI African Languages Hub
  const [activeTab, setActiveTab] = useState<'dataset' | 'finetune' | 'smart' | 'translator'>('translator');
  const [selectedFeatureCard, setSelectedFeatureCard] = useState<'translate' | 'transcribe' | 'speech' | 'chatbot'>('translate');

  const [currentAppLanguage, changeGlobalAppLanguage] = useAppLanguage();

  // 1. Translate Content & Marathon Studio states
  const [translatorSourceLang, setTranslatorSourceLang] = useState('English');
  const [translatorTargetLang, setTranslatorTargetLang] = useState('Luganda');
  const [translatorMode, setTranslatorMode] = useState<MarathonTranslationMode>('clinical_breakdown');
  const [translatorSourceText, setTranslatorSourceText] = useState('Hello, how are you feeling today? Take Paracetamol 500mg twice a day after eating food, drink clean water, and return if high fever persists.');
  const [translatorResultText, setTranslatorResultText] = useState('');
  const [translatorProviderLabel, setTranslatorProviderLabel] = useState('Sunbird AI API v2');
  const [isTranslatingSunbird, setIsTranslatingSunbird] = useState(false);
  const [copiedTranslation, setCopiedTranslation] = useState(false);
  const [copiedHandout, setCopiedHandout] = useState(false);
  const [marathonProgress, setMarathonProgress] = useState<MarathonProgressUpdate | null>(null);
  const [marathonResult, setMarathonResult] = useState<MarathonTranslationResult | null>(null);
  const [tmStats, setTmStats] = useState(() => getTranslationMemoryStats());
  const marathonAbortRef = React.useRef<AbortController | null>(null);

  // 2. Transcribe Audio states
  const [transcribeLang, setTranscribeLang] = useState('Luganda');
  const [transcribeTranslateTo, setTranscribeTranslateTo] = useState('English');
  const [isRecordingAudio, setIsRecordingAudio] = useState(false);
  const [isTranscribingAudio, setIsTranscribingAudio] = useState(false);
  const [transcriptOutput, setTranscriptOutput] = useState('');
  const [transcriptTranslationOutput, setTranscriptTranslationOutput] = useState('');
  const [transcribeModelLabel, setTranscribeModelLabel] = useState('');
  const mediaRecorderRef = React.useRef<MediaRecorder | null>(null);
  const audioChunksRef = React.useRef<Blob[]>([]);

  // 3. Generate Speech states
  const [speechLang, setSpeechLang] = useState('Luganda');
  const [speechInputText, setSpeechInputText] = useState('Oli otya? Twagala okukuwa obujjanjabi obulungi era obwangu.');
  const [speechRate, setSpeechRate] = useState(1.0);
  const [isGeneratingSpeech, setIsGeneratingSpeech] = useState(false);
  const [isPlayingSpeech, setIsPlayingSpeech] = useState(false);
  const [speechProviderNote, setSpeechProviderNote] = useState('');
  const activeAudioRef = React.useRef<HTMLAudioElement | null>(null);

  // 4. Conversational AI states
  const [chatLang, setChatLang] = useState('Luganda');
  const [chatInput, setChatInput] = useState('');
  const [isChatSending, setIsChatSending] = useState(false);
  const [culturalChatMessages, setCulturalChatMessages] = useState<Array<{ role: 'user' | 'assistant'; text: string }>>([
    {
      role: 'assistant',
      text: 'Oli otya! Nze Doctorian Conversational AI. Mbulira kiki kyoyagala okutegeera mu Luganda oba olulimi olulala olwa Uganda.'
    }
  ]);

  const UGANDAN_STUDIO_LANGUAGES = [
    'English',
    'Luganda',
    'Runyankole',
    'Acholi',
    'Teso',
    'Lugbara',
    'Lango',
    'Lusoga',
    'Swahili'
  ];

  const handleSwapTranslatorLanguages = () => {
    const prevSrc = translatorSourceLang;
    const prevTgt = translatorTargetLang;
    setTranslatorSourceLang(prevTgt);
    setTranslatorTargetLang(prevSrc);
    if (translatorResultText) {
      setTranslatorSourceText(translatorResultText);
      setTranslatorResultText(translatorSourceText);
    }
  };

  const handleStopMarathon = () => {
    if (marathonAbortRef.current) {
      marathonAbortRef.current.abort();
      marathonAbortRef.current = null;
    }
    setIsTranslatingSunbird(false);
  };

  const handleRunSunbirdTranslation = async (textOverride?: string, modeOverride?: MarathonTranslationMode) => {
    const input = (textOverride ?? translatorSourceText).trim();
    if (!input) return;
    if (marathonAbortRef.current) {
      marathonAbortRef.current.abort();
    }
    const controller = new AbortController();
    marathonAbortRef.current = controller;

    const chosenMode = modeOverride || translatorMode;
    setIsTranslatingSunbird(true);
    setMarathonProgress({
      doneChunks: 0,
      totalChunks: 1,
      percent: 8,
      partialText: '',
      cacheHits: 0,
      stageLabel: 'Preparing marathon segments...'
    });
    setHubError('');

    try {
      const result = await runMarathonTranslation(input, translatorTargetLang, translatorSourceLang, {
        mode: chosenMode,
        includeBackTranslation: chosenMode !== 'instant',
        signal: controller.signal,
        onProgress: (prog) => {
          setMarathonProgress(prog);
          if (prog.partialText) {
            setTranslatorResultText(prog.partialText);
          }
        }
      });

      setTranslatorResultText(result.translatedText);
      setMarathonResult(result);
      setTranslatorProviderLabel(
        `${result.provider} · ${result.durationMs}ms · ${result.chunkCount} segment${result.chunkCount === 1 ? '' : 's'}${
          result.cacheHits > 0 ? ` (${result.cacheHits} cached)` : ''
        }`
      );
      setTmStats(getTranslationMemoryStats());
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        try {
          const fallback = await api.ai.translate(input, translatorTargetLang, translatorSourceLang);
          setTranslatorResultText(fallback);
          setTranslatorProviderLabel('Doctorian Offline Lexicon');
        } catch {
          setHubError(err?.message || 'Unable to reach translation pipeline.');
        }
      }
    } finally {
      setIsTranslatingSunbird(false);
      setMarathonProgress(null);
      marathonAbortRef.current = null;
    }
  };

  const handleImportTextDocumentForMarathon = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const content = await file.text();
      if (content.trim()) {
        setTranslatorSourceText(content.trim().slice(0, 18000));
        setTranslatorMode('marathon_document');
        setSuccessMsg(`Loaded "${file.name}" (${content.trim().length} chars) into Marathon Translator.`);
        setTimeout(() => setSuccessMsg(''), 3500);
      }
    } catch {
      setHubError('Unable to read text file. Select a .txt or .md note.');
    }
  };

  const handleApplyLanguageToWholeApp = () => {
    const applied = setAppLanguage(translatorTargetLang);
    changeGlobalAppLanguage(applied);
    setSuccessMsg(`Entire app synced to ${applied} (works offline too).`);
    setTimeout(() => setSuccessMsg(''), 3500);
  };

  const processAudioBlobForTranscription = async (blob: Blob, mimeType: string) => {
    setIsTranscribingAudio(true);
    setHubError('');
    try {
      const base64DataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read audio file'));
        reader.readAsDataURL(blob);
      });
      const res = await api.ai.transcribeAudio(base64DataUrl, mimeType || 'audio/webm', transcribeLang, transcribeTranslateTo);
      setTranscriptOutput(res.transcript || 'No clear speech detected.');
      setTranscriptTranslationOutput(res.translatedText || '');
      setTranscribeModelLabel(res.model || 'sunbird-whisper-ug');
    } catch (err: any) {
      setHubError(err?.message || 'Audio transcription failed. Check microphone permissions or try an MP3/WAV file.');
    } finally {
      setIsTranscribingAudio(false);
    }
  };

  const handleToggleAudioRecording = async () => {
    if (isRecordingAudio && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecordingAudio(false);
      return;
    }
    try {
      setHubError('');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const mime = recorder.mimeType || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type: mime });
        if (blob.size > 0) {
          void processAudioBlobForTranscription(blob, mime);
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecordingAudio(true);
    } catch {
      setHubError('Microphone access is blocked or unavailable. You can still upload a WAV/MP3/M4A file below.');
    }
  };

  const handleUploadAudioFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    void processAudioBlobForTranscription(file, file.type || 'audio/mp3');
    e.target.value = '';
  };

  const handleStopSpeechPlayback = () => {
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current.currentTime = 0;
      activeAudioRef.current = null;
    }
    speechEngine.stopSpeaking();
    setIsPlayingSpeech(false);
  };

  const handleGenerateLocalSpeech = async (textOverride?: string, langOverride?: string) => {
    const textToSpeak = (textOverride ?? speechInputText).trim();
    const targetLang = langOverride ?? speechLang;
    if (!textToSpeak) return;

    handleStopSpeechPlayback();
    setIsGeneratingSpeech(true);
    setSpeechProviderNote('');
    setHubError('');

    try {
      const tts = await api.ai.generateSpeech(textToSpeak, targetLang);
      if (tts?.success && (tts.audioBase64 || tts.audioUrl)) {
        const src = tts.audioUrl || `data:${tts.mimeType || 'audio/wav'};base64,${tts.audioBase64}`;
        const audio = new Audio(src);
        audio.playbackRate = speechRate;
        activeAudioRef.current = audio;
        audio.onended = () => setIsPlayingSpeech(false);
        audio.onerror = () => {
          setIsPlayingSpeech(false);
          speechEngine.speak(textToSpeak, {
            lang: targetLang === 'Swahili' ? 'sw-KE' : 'en-UG',
            rate: speechRate,
            onStart: () => setIsPlayingSpeech(true),
            onEnd: () => setIsPlayingSpeech(false),
            onError: () => setIsPlayingSpeech(false)
          });
        };
        setIsPlayingSpeech(true);
        setSpeechProviderNote(tts.provider || 'Sunbird AI Voice TTS');
        await audio.play();
        return;
      }

      setSpeechProviderNote(`Natural Voice Synthesis (${targetLang})`);
      speechEngine.speak(textToSpeak, {
        lang: targetLang === 'Swahili' ? 'sw-KE' : 'en-UG',
        rate: speechRate,
        onStart: () => setIsPlayingSpeech(true),
        onEnd: () => setIsPlayingSpeech(false),
        onError: () => setIsPlayingSpeech(false)
      });
    } catch {
      setSpeechProviderNote(`Natural Voice Synthesis (${targetLang})`);
      speechEngine.speak(textToSpeak, {
        lang: targetLang === 'Swahili' ? 'sw-KE' : 'en-UG',
        rate: speechRate,
        onStart: () => setIsPlayingSpeech(true),
        onEnd: () => setIsPlayingSpeech(false),
        onError: () => setIsPlayingSpeech(false)
      });
    } finally {
      setIsGeneratingSpeech(false);
    }
  };

  const handleSendCulturalChat = async (promptOverride?: string) => {
    const messageText = (promptOverride ?? chatInput).trim();
    if (!messageText || isChatSending) return;

    const updatedHistory = [...culturalChatMessages, { role: 'user' as const, text: messageText }];
    setCulturalChatMessages(updatedHistory);
    if (!promptOverride) setChatInput('');
    setIsChatSending(true);
    setHubError('');

    try {
      const apiMessages = updatedHistory.map((m) => ({ role: m.role, text: m.text }));
      const sysPrompt = `You are a warm, respectful, culturally fluent Ugandan conversational AI assistant. Respond naturally in ${chatLang} (and include brief English clarity if helpful for medical terms). Understand Ugandan greetings, proverbs, community norms, and primary healthcare guidance cleanly.`;
      const res = await api.ai.aiChat(apiMessages, sysPrompt, undefined, 0.5, false);
      const reply = String(res?.text || '').trim() || `Webale nnyo! (${chatLang})`;
      setCulturalChatMessages((prev) => [...prev, { role: 'assistant', text: reply }]);
    } catch {
      setCulturalChatMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: `Mpulidde obubaka bwo (${chatLang}): "${messageText}". Nsobola okukuyamba mu lulimi luno.`
        }
      ]);
    } finally {
      setIsChatSending(false);
    }
  };

  useEffect(() => {
    if (!isAdmin) return;
    api.ai
      .getAdminLocalModelStatus()
      .then((res) => {
        if (res?.activeModel) setAdminDbModel(res.activeModel);
      })
      .catch(() => {});
    api.ai
      .getElectronHuggingFaceDatasets()
      .then((res) => {
        if (Array.isArray(res?.catalog)) setHfCatalogInfo(res.catalog);
      })
      .catch(() => {});
  }, [isAdmin]);

  // Smart Training Optimizer & Hybrid Ensemble Benchmark States
  const [smartAnalysis, setSmartAnalysis] = useState<any>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [hybridBenchmark, setHybridBenchmark] = useState<ReturnType<typeof runElectronMultiReferenceBenchmark> | null>(() => {
    try {
      return getElectronHybridSyncStats().lastBenchmark || null;
    } catch {
      return null;
    }
  });
  const [hybridSyncStats, setHybridSyncStats] = useState(() => {
    try {
      return getElectronHybridSyncStats();
    } catch {
      return { distilledEpisodes: 0, userCorrections: 0, lastDistilledAt: null, lastDistilledTopic: null, lastBenchmark: null };
    }
  });

  useEffect(() => {
    const refreshHybridStats = () => {
      try {
        const next = getElectronHybridSyncStats();
        setHybridSyncStats(next);
        if (next.lastBenchmark) setHybridBenchmark(next.lastBenchmark);
      } catch {}
    };
    window.addEventListener('doctorian-ai-trained', refreshHybridStats);
    return () => window.removeEventListener('doctorian-ai-trained', refreshHybridStats);
  }, []);

  const handleRunMultiReferenceBenchmark = () => {
    const report = runElectronMultiReferenceBenchmark();
    setHybridBenchmark(report);
    setHybridSyncStats(getElectronHybridSyncStats());
    setSuccessMsg(`Verified Electron across ${report.passedChecks}/${report.totalChecks} app references (${report.overallScore}% readiness)!`);
    setTimeout(() => setSuccessMsg(''), 4000);
  };
  
  // Data Augmentation States
  const [augmentCategory, setAugmentCategory] = useState('clinical');
  const [augmentTopic, setAugmentTopic] = useState('');
  const [isAugmenting, setIsAugmenting] = useState(false);
  const [synthesizedNodes, setSynthesizedNodes] = useState<any[]>([]);
  const [isInjectingAugmented, setIsInjectingAugmented] = useState(false);

  // Smart Log Evaluation States
  const [smartReport, setSmartReport] = useState<any>(null);
  const [isEvaluatingReport, setIsEvaluatingReport] = useState(false);
  const [evaluatedJobId, setEvaluatedJobId] = useState<string | null>(null);

  // 1. Analyze Dataset
  const handleAnalyzeDataset = async () => {
    try {
      setIsAnalyzing(true);
      setSmartAnalysis(null);
      const res = await (api.ai as any).analyzeDataset();
      setSmartAnalysis(res);
      setSuccessMsg("Smart dataset diagnostic matrix completed successfully!");
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err: any) {
      setHubError("Smart analysis failed: " + err.message);
    } finally {
      setIsAnalyzing(false);
    }
  };

  // 2. Synthesize Synthetic Nodes
  const handleAugmentDataset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!augmentTopic.trim()) {
      setHubError("Please provide a topic/focus for synthetic AI generation.");
      return;
    }
    try {
      setIsAugmenting(true);
      setSynthesizedNodes([]);
      const res = await (api.ai as any).augmentDataset(augmentCategory, augmentTopic);
      setSynthesizedNodes(res || []);
      setSuccessMsg("Successfully synthesized 3 custom clinical nodes!");
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err: any) {
      setHubError("Synthesis failed: " + err.message);
    } finally {
      setIsAugmenting(false);
    }
  };

  // 3. Inject Synthetic Nodes
  const handleInjectAugmentedNodes = async () => {
    if (synthesizedNodes.length === 0) return;
    try {
      setIsInjectingAugmented(true);
      setSuccessMsg("Injecting 3 synthetic AI nodes into clinical registry...");
      
      for (const node of synthesizedNodes) {
        await api.ai.addKnowledge(node.title, node.content, augmentCategory);
      }
      
      setSuccessMsg("Inject complete! Active dataset grew by 3 high-fidelity records.");
      setSynthesizedNodes([]);
      setAugmentTopic('');
      setTimeout(() => setSuccessMsg(''), 4500);
      await fetchKnowledge();
    } catch (err: any) {
      setHubError("Injection failed: " + err.message);
    } finally {
      setIsInjectingAugmented(false);
    }
  };

  // 4. Evaluate Training Logs
  const handleEvaluateJob = async (jobId: string) => {
    try {
      setIsEvaluatingReport(true);
      setEvaluatedJobId(jobId);
      setSmartReport(null);
      const res = await (api.ai as any).evaluateJob(jobId);
      setSmartReport(res);
      setSuccessMsg("Neural evaluation complete. Smart Diagnostics Report compiled!");
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err: any) {
      setHubError("Evaluation failed: " + err.message);
    } finally {
      setIsEvaluatingReport(false);
    }
  };

  // 5. Apply recommended hyperparameters
  const handleApplyRecommendedParams = () => {
    if (!smartAnalysis || !smartAnalysis.recommendations) return;
    const { epochs, baseModel, learningRate } = smartAnalysis.recommendations;
    
    setFtEpochs(parseInt(epochs) || 5);
    setFtBaseModel(baseModel || 'google/gemma-3-4b-tfjs');
    setFtCustomName(`smart-tune-v${epochs}e`);
    setActiveTab('finetune');
    
    setSuccessMsg("Applied recommended hyperparameters to fine-tuning workspace!");
    setTimeout(() => setSuccessMsg(''), 4000);
  };

  // Node (dataset) states
  const [items, setItems] = useState<KnowledgeItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [isUsingCache, setIsUsingCache] = useState(false);
  const [lastSync, setLastSync] = useState<string | null>(null);
  
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [newCategory, setNewCategory] = useState('clinical');
  const [langTerm, setLangTerm] = useState('');
  const [langMeaning, setLangMeaning] = useState('');
  const [formError, setFormError] = useState('');
  const [hubError, setHubError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [isSeeding, setIsSeeding] = useState(false);
  const [confirmDeleteItemId, setConfirmDeleteItemId] = useState<string | null>(null);
  const [showLangPrompt, setShowLangPrompt] = useState(false);
  const [langPromptInput, setLangPromptInput] = useState('');
  const [showCloudPrompt, setShowCloudPrompt] = useState(false);
  const [cloudPromptInput, setCloudPromptInput] = useState('');

  const handleBulkQuantumSeed = async () => {
    try {
      setIsSeeding(true);
      setSuccessMsg("Igniting clinical knowledge synchronization pipeline...");
      
      const result = await (api.ai as any).bulkSeedKnowledge();
      
      setSuccessMsg(`Synchronized ${result.count || 35} high-fidelity clinical knowledge nodes successfully!`);
      setTimeout(() => setSuccessMsg(''), 4500);
      fetchKnowledge();
    } catch (err: any) {
      setHubError(err.message || "Knowledge synchronization protocol failed.");
    } finally {
      setIsSeeding(false);
    }
  };

  // Fine tuning states
  const [ftJobs, setFtJobs] = useState<FineTuningJob[]>([]);
  const [ftIsLoading, setFtIsLoading] = useState(false);
  const [ftBaseModel, setFtBaseModel] = useState('doctorian-local-cpu');
  const [ftCustomName, setFtCustomName] = useState('electron-medical-v3');
  const [ftEpochs, setFtEpochs] = useState(5);
  const [ftIsStarting, setFtIsStarting] = useState(false);
  const [selectedJob, setSelectedJob] = useState<FineTuningJob | null>(null);
  const [isInjectingPreset, setIsInjectingPreset] = useState<string | null>(null);

  const handleInjectPreset = async (presetId: string, title: string, category: string, content: string) => {
    try {
      setIsInjectingPreset(presetId);
      await api.ai.addKnowledge(title, content, category);
      setSuccessMsg(`"${title}" integrated into training nodes!`);
      setTimeout(() => setSuccessMsg(''), 4000);
      await fetchKnowledge();
    } catch (err: any) {
      setHubError("Failed to inject training preset: " + err.message);
    } finally {
      setIsInjectingPreset(null);
    }
  };

  const TRAINING_CATEGORIES = [
    { id: 'article', label: 'Health Article', icon: '📄' },
    { id: 'faq', label: 'Medical FAQ', icon: '❓' },
    { id: 'symptom', label: 'Symptom Explanation', icon: '🩺' },
    { id: 'prevention', label: 'Prevention Guide', icon: '🛡️' },
    { id: 'first_aid', label: 'First Aid Info', icon: '🩹' },
    { id: 'clinical', label: 'Clinical Protocol', icon: '🔬' },
    { id: 'language', label: 'Language Translation', icon: '🌍' }
  ];

  const BASE_MODELS = [
    { 
      id: 'doctorian-local-cpu', 
      label: 'Doctorian Medical Model (PyTorch + Hugging Face + TF.js)', 
      desc: 'Trained on WHO, Uganda Clinical Guidelines, medical textbooks, and verified clinical cases via Python/PyTorch & Hugging Face pipelines, optimized for offline/online clinical assistance, voice, and translation.' 
    },
    { 
      id: 'google/gemma-3-4b-tfjs', 
      label: 'Electron Edge Hybrid (TF.js + CPU Fast Inference)', 
      desc: 'Synchronizes TensorFlow.js Dense-Softmax layers with fast local CPU inference for instant offline clinical answers.' 
    },
    { 
      id: 'meta-llama/llama-3.1-8b-instruct', 
      label: 'Doctorian Clinical AI (Speed Cloud Core)', 
      desc: 'High logical reasoning and clinical guideline synthesis.' 
    },
    { 
      id: 'google/gemma-2-9b-it', 
      label: 'Doctorian Patient Education AI (Clinical Core)', 
      desc: 'Optimized translation and patient conversational tone.' 
    },
    { 
      id: 'deepseek-ai/DeepSeek-R1', 
      label: 'Doctorian Research AI (Quantum Max Core)', 
      desc: 'Advanced differential clinical diagnostics with scratchpad thoughts.' 
    }
  ];

  const handleLanguageGenerate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const lang = langPromptInput.trim();
    if (!lang) {
      setHubError("Please enter a Ugandan language (e.g., Luganda, Acholi, Runyankole).");
      return;
    }
    
    try {
      setIsSaving(true);
      setHubError('');
      setSuccessMsg(`Generating ${lang} medical node...`);
      const response = await api.ai.aiChat([{
        role: 'user', 
        text: `Generate a list of 15 essential medical symptoms and terms translated from English to ${lang}. Format them as a list with meanings and pronunciations if possible.`
      }], "You are a professional medical translator for Ugandan languages.", undefined, 0.7, false);
      
      setNewTitle(`Medical Translation: ${lang}`);
      setNewContent(response.text);
      setNewCategory('language');
      setShowLangPrompt(false);
      setLangPromptInput('');
      setShowForm(true);
    } catch (err) {
      setHubError("Language translation node generation failed.");
    } finally {
      setIsSaving(false);
      setSuccessMsg('');
    }
  };

  const handleCloudFetchData = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const query = cloudPromptInput.trim();
    if (!query) {
      setHubError("Please enter a clinical topic or guideline to fetch.");
      return;
    }

    try {
      setIsSaving(true);
      setHubError('');
      setSuccessMsg(`Fetching clinical guidelines for: "${query}"...`);
      await (api.ai as any).cloudFetchKnowledge(query);
      setSuccessMsg("Clinical knowledge retrieved, indexed, and synchronized into dataset registry successfully!");
      setShowCloudPrompt(false);
      setCloudPromptInput('');
      setTimeout(() => setSuccessMsg(''), 4500);
      fetchKnowledge();
    } catch (err: any) {
      setHubError(err.message || "Cloud data retrieval failed.");
    } finally {
      setIsSaving(false);
    }
  };

  useEffect(() => {
    fetchKnowledge();
    fetchFineTuningJobs();
  }, []);

  // Poll for active jobs if any is in 'training' status
  useEffect(() => {
    const hasActiveTraining = ftJobs.some(j => j.status === 'training');
    if (!hasActiveTraining) return;

    const interval = setInterval(() => {
      fetchFineTuningJobs(true);
    }, 4000);

    return () => clearInterval(interval);
  }, [ftJobs]);

  const fetchKnowledge = async () => {
    try {
      setIsLoading(true);
      const data = await api.ai.listKnowledge();
      const items = data as KnowledgeItem[];
      setItems(items);
      
      // Update Emergency Cache
      localStorage.setItem('medical_neural_cache', JSON.stringify(items));
      localStorage.setItem('medical_last_sync', new Date().toISOString());
      setIsUsingCache(false);
      setLastSync(new Date().toISOString());
    } catch (err) {
      console.error("Failed to load knowledge nodes, accessing emergency cache:", err);
      // Fallback to local cache
      const cached = localStorage.getItem('medical_neural_cache');
      const cachedTime = localStorage.getItem('medical_last_sync');
      if (cached) {
        setItems(JSON.parse(cached));
        setIsUsingCache(true);
        setLastSync(cachedTime);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const fetchFineTuningJobs = async (silent = false) => {
    try {
      if (!silent) setFtIsLoading(true);
      let cloudJobs: FineTuningJob[] = [];
      try {
        const data = await api.ai.listFineTuningJobs();
        cloudJobs = data as FineTuningJob[];
      } catch (err) {
        console.error("Cloud fine-tuning fetch failed, using offline fallback:", err);
      }
      
      const localJobsStr = localStorage.getItem('tfjs_local_jobs') || '[]';
      const localJobs: FineTuningJob[] = JSON.parse(localJobsStr);
      
      const combined = [...localJobs, ...cloudJobs];
      setFtJobs(combined);
      
      // Keep selected job logs in sync
      if (selectedJob) {
        const updated = combined.find(j => j.id === selectedJob.id);
        if (updated) setSelectedJob(updated);
      }
    } catch (err) {
      console.error("Failed to load fine-tuning jobs:", err);
    } finally {
      if (!silent) setFtIsLoading(false);
    }
  };

  const handleAddKnowledge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newContent.trim()) {
      setFormError("Identity labels and core logic are required.");
      return;
    }

    try {
      setIsSaving(true);
      setFormError('');
      await api.ai.addKnowledge(newTitle, newContent, newCategory);
      setNewTitle('');
      setNewContent('');
      setNewCategory('clinical');
      setShowForm(false);
      setSuccessMsg("Neural node successfully integrated into Medical core.");
      setTimeout(() => setSuccessMsg(''), 3000);
      fetchKnowledge();
    } catch (err: any) {
      setFormError(err.message || "Failed to sync node.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.ai.deleteKnowledge(id.toString());
      setConfirmDeleteItemId(null);
      fetchKnowledge();
    } catch (err) {
      setHubError("Failed to decouple knowledge node.");
    }
  };

  const handleStartFineTuning = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ftCustomName.trim()) return;

    if (ftBaseModel === 'doctorian-local-cpu' || ftBaseModel === 'google/gemma-3-4b-tfjs') {
      try {
        setFtIsStarting(true);
        const startStats = getLocalCpuStats();
        setSuccessMsg(`Training Electron with ${startStats.mlFramework} across ${startStats.corpusDocuments} Hugging Face & health datasets...`);

        const jobId = 'electron-tfjs-' + Date.now();
        const epochLogs: string[] = [];
        epochLogs.push(`[ELECTRON ML] Framework: ${startStats.mlFramework} (${startStats.cpuThreadsDetected} CPU threads)`);
        epochLogs.push(`[HUGGING FACE] Loaded ${startStats.huggingfaceDatasetsCount} Hugging Face rows + ${startStats.corpusDocuments} total corpus datasets + ${items.length} hub records`);

        const initialJob: FineTuningJob = {
          id: jobId,
          userId: 'electron-local',
          baseModel: ftBaseModel,
          customName: ftCustomName,
          datasetSize: startStats.corpusDocuments + items.length,
          epochs: ftEpochs,
          status: 'training',
          progress: 0,
          valLoss: startStats.lastLoss || 1.5,
          valAccuracy: Math.round((startStats.lastAccuracy || 0.4) * 100),
          logs: epochLogs.join('\n'),
          isActive: 1,
          createdAt: new Date().toISOString()
        };

        const currentLocalJobs = JSON.parse(localStorage.getItem('tfjs_local_jobs') || '[]');
        localStorage.setItem('tfjs_local_jobs', JSON.stringify([initialJob, ...currentLocalJobs]));
        await fetchFineTuningJobs();

        const result = await trainElectronDeepModelWithTfjs(ftEpochs, (tel) => {
          const progress = Math.round((tel.epoch / tel.totalEpochs) * 100);
          const accPct = Math.round(tel.accuracy * 100);
          const valAccPct = Math.round(tel.valAccuracy * 100);
          epochLogs.push(
            `[Electron TF.js Epoch ${tel.epoch}/${tel.totalEpochs}] Loss: ${tel.loss} · Acc: ${accPct}% · Val Loss: ${tel.valLoss} · Val Acc: ${valAccPct}% · ${tel.durationMs}ms`
          );

          const updatedJobs = JSON.parse(localStorage.getItem('tfjs_local_jobs') || '[]');
          const thisJob = updatedJobs.find((j: any) => j.id === jobId);
          if (thisJob) {
            thisJob.progress = progress;
            thisJob.valAccuracy = accPct;
            thisJob.valLoss = tel.loss;
            thisJob.logs = epochLogs.join('\n');
          }
          localStorage.setItem('tfjs_local_jobs', JSON.stringify(updatedJobs));
          void fetchFineTuningJobs(true);
        });

        const finalJobs = JSON.parse(localStorage.getItem('tfjs_local_jobs') || '[]');
        const doneJob = finalJobs.find((j: any) => j.id === jobId);
        if (doneJob) {
          doneJob.status = 'completed';
          doneJob.progress = 100;
          doneJob.datasetSize = result.stats.corpusDocuments;
          doneJob.valAccuracy = Math.round(result.tfjsModel.finalAccuracy * 100);
          doneJob.valLoss = result.tfjsModel.finalLoss;
          doneJob.logs =
            epochLogs.join('\n') +
            `\n[SYSTEM] Electron TensorFlow.js (${result.tfjsModel.totalParams.toLocaleString()} params, ${result.tfjsModel.backend}) converged over ${result.stats.corpusDocuments} datasets.`;
        }
        localStorage.setItem('tfjs_local_jobs', JSON.stringify(finalJobs));
        await fetchFineTuningJobs(true);
        await syncAndTrainLocalKnowledge();

        setSuccessMsg(`Electron training complete (${Math.round(result.tfjsModel.finalAccuracy * 100)}% accuracy across ${result.stats.corpusDocuments} datasets)!`);
        setTimeout(() => setSuccessMsg(''), 4500);
      } catch (err: any) {
        setHubError('Electron TensorFlow.js training failed: ' + err.message);
      } finally {
        setFtIsStarting(false);
      }
      return;
    }

    try {
      setFtIsStarting(true);
      const res = await api.ai.startFineTuning(ftBaseModel, ftCustomName, ftEpochs);
      setSuccessMsg("Fine-tuning optimization pipeline launched.");
      setTimeout(() => setSuccessMsg(''), 4000);
      
      await fetchFineTuningJobs();
      
      if (res && res.jobId) {
        const found = ftJobs.find(j => j.id === res.jobId);
        if (found) setSelectedJob(found);
      }
    } catch (err: any) {
      setHubError(err.message || "Failed to establish fine-tuning protocol.");
    } finally {
      setFtIsStarting(false);
    }
  };

  const handleActivateModel = async (jobId: string) => {
    if (jobId.startsWith('tfjs-job-')) {
      try {
        setSuccessMsg("Locking and loading browser-local TensorFlow.js weights in active memory...");
        
        const localJobs = JSON.parse(localStorage.getItem('tfjs_local_jobs') || '[]');
        const updated = localJobs.map((j: any) => ({
          ...j,
          isActive: j.id === jobId ? 1 : 0
        }));
        localStorage.setItem('tfjs_local_jobs', JSON.stringify(updated));
        
        localStorage.setItem('tfjs_active_model_id', jobId);
        localStorage.setItem('doctorian_clinical_engine', 'gemma3-tfjs');

        setSuccessMsg("TensorFlow.js Doctorian Brain prioritized actively for client-side chat.");
        setTimeout(() => setSuccessMsg(''), 4000);
        await fetchFineTuningJobs(true);
      } catch (err: any) {
        setHubError(err.message || "Failed to prioritize local weights.");
      }
      return;
    }

    try {
      setSuccessMsg("Synchronizing weights...");
      await api.ai.activateFineTunedModel(jobId);
      setSuccessMsg("Model prioritized active neural brain layer.");
      setTimeout(() => setSuccessMsg(''), 4000);
      await fetchFineTuningJobs(true);
    } catch (err: any) {
      setHubError(err.message || "Failed to prioritize weights.");
    }
  };

  const handleDeactivateModels = async () => {
    try {
      setSuccessMsg("Decoupling custom weights...");
      
      const localJobs = JSON.parse(localStorage.getItem('tfjs_local_jobs') || '[]');
      const updated = localJobs.map((j: any) => ({
        ...j,
        isActive: 0
      }));
      localStorage.setItem('tfjs_local_jobs', JSON.stringify(updated));
      localStorage.removeItem('tfjs_active_model_id');
      
      const activeEngine = localStorage.getItem('doctorian_clinical_engine');
      if (activeEngine === 'gemma3-tfjs') {
        localStorage.setItem('doctorian_clinical_engine', 'llama-clinical');
      }

      await api.ai.deactivateFineTunedModels();
      setSuccessMsg("Reverted neural brain to standard Doctorian base weights.");
      setTimeout(() => setSuccessMsg(''), 4000);
      await fetchFineTuningJobs(true);
    } catch (err: any) {
      setHubError(err.message || "Failed to decouple weights.");
    }
  };

  const filteredItems = items.filter(item => 
    item.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    item.content.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-20 px-4">
      {/* Header Profile Section */}
      <div className="relative overflow-hidden bg-gradient-to-br from-[#1b2944] via-[#1f3154] to-[#17243e] rounded-3xl p-7 sm:p-10 border border-slate-700/70 shadow-xl">
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/12 blur-[100px]" />
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-purple-500/12 blur-[100px]" />
        
        <div className="relative z-10 flex flex-col md:flex-row items-center gap-8">
          <div className="w-20 h-20 sm:w-28 sm:h-28 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-3xl flex items-center justify-center shadow-lg shadow-blue-500/20 shrink-0">
            <Brain size={44} className="text-white" />
          </div>
          
          <div className="flex-1 text-center md:text-left space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-blue-500/15 rounded-full border border-blue-400/25">
              <Cpu size={13} className="text-blue-300" />
              <span className="text-[11px] font-bold text-blue-300 tracking-wide">Neural & African Languages Hub</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight leading-tight">
              Intelligence &amp; <span className="text-orange-400">Language</span> Studio
            </h1>
            <p className="text-slate-300 text-sm sm:text-base max-w-2xl font-medium leading-relaxed">
              Translate Ugandan languages with Sunbird AI, feed custom medical protocols, and fine-tune private clinical weights.
            </p>
          </div>

          <div className="flex flex-col gap-2.5 w-full md:w-auto">
            <button 
              onClick={() => setShowForm(true)}
              className="w-full md:w-auto px-6 py-3 bg-white text-slate-900 rounded-xl font-bold text-xs tracking-wide flex items-center justify-center gap-2.5 hover:bg-slate-100 active:scale-[0.98] transition-all shadow-md cursor-pointer whitespace-nowrap"
            >
              <Plus size={17} />
              Inject New Node
            </button>
            <button 
              onClick={() => { setShowLangPrompt(prev => !prev); setShowCloudPrompt(false); }}
              className="w-full md:w-auto px-6 py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-bold text-xs tracking-wide flex items-center justify-center gap-2.5 active:scale-[0.98] transition-all shadow-md cursor-pointer whitespace-nowrap"
            >
              <Zap size={16} />
              Neural Lang Injector
            </button>
            <button 
              onClick={() => { setShowCloudPrompt(prev => !prev); setShowLangPrompt(false); }}
              className="w-full md:w-auto px-6 py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold text-xs tracking-wide flex items-center justify-center gap-2.5 active:scale-[0.98] transition-all shadow-md cursor-pointer whitespace-nowrap"
            >
              <Globe size={16} />
              Cloud Data Fetcher
            </button>
            <button 
              onClick={handleBulkQuantumSeed}
              disabled={isSeeding}
              className="w-full md:w-auto px-6 py-3 bg-gradient-to-r from-purple-600 to-pink-600 hover:opacity-95 text-white rounded-xl font-bold text-xs tracking-wide flex items-center justify-center gap-2.5 active:scale-[0.98] transition-all shadow-md disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              {isSeeding ? (
                <>
                  <DoctorianLoader size={16} />
                  Seeding Dataset...
                </>
              ) : (
                <>
                  <Brain size={16} />
                  Clinical Dataset Seeder
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {hubError && (
        <div className="p-4 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 rounded-2xl flex items-center justify-between gap-3 text-rose-700 dark:text-rose-300 text-sm font-bold">
          <div className="flex items-center gap-2">
            <AlertCircle size={18} />
            <span>{hubError}</span>
          </div>
          <button type="button" onClick={() => setHubError('')} className="text-xs uppercase underline cursor-pointer">Dismiss</button>
        </div>
      )}

      {showLangPrompt && (
        <form onSubmit={handleLanguageGenerate} className="p-5 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-2xl flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
          <input
            type="text"
            value={langPromptInput}
            onChange={(e) => setLangPromptInput(e.target.value)}
            placeholder="Enter Ugandan language (e.g., Luganda, Acholi, Runyankole)..."
            className="flex-1 px-4 py-2.5 bg-white dark:bg-slate-900 border border-blue-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none"
          />
          <div className="flex gap-2">
            <button type="submit" disabled={isSaving} className="px-4 py-2.5 bg-blue-600 text-white rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50">
              {isSaving ? 'Generating...' : 'Generate'}
            </button>
            <button type="button" onClick={() => setShowLangPrompt(false)} className="px-4 py-2.5 bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold uppercase cursor-pointer">
              Cancel
            </button>
          </div>
        </form>
      )}

      {showCloudPrompt && (
        <form onSubmit={handleCloudFetchData} className="p-5 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-2xl flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
          <input
            type="text"
            value={cloudPromptInput}
            onChange={(e) => setCloudPromptInput(e.target.value)}
            placeholder="Enter clinical guideline topic (e.g., WHO Malaria protocols, maternal care)..."
            className="flex-1 px-4 py-2.5 bg-white dark:bg-slate-900 border border-emerald-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none"
          />
          <div className="flex gap-2">
            <button type="submit" disabled={isSaving} className="px-4 py-2.5 bg-emerald-600 text-white rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50">
              {isSaving ? 'Fetching...' : 'Fetch'}
            </button>
            <button type="button" onClick={() => setShowCloudPrompt(false)} className="px-4 py-2.5 bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold uppercase cursor-pointer">
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Tabs Menu Selector */}
      <div className="flex flex-wrap border-b border-slate-200 dark:border-slate-700/70 gap-1 sm:gap-2">
        <button
          onClick={() => setActiveTab('translator')}
          id="btn-tab-translator"
          className={`px-4 sm:px-6 py-3.5 text-xs font-bold uppercase tracking-wider border-b-2 transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap ${
            activeTab === 'translator'
              ? 'border-orange-500 text-orange-600 dark:text-orange-400'
              : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Languages size={16} className="text-orange-500" />
          African Languages & Sunbird AI
        </button>
        <button
          onClick={() => setActiveTab('dataset')}
          id="btn-tab-dataset"
          className={`px-4 sm:px-6 py-3.5 text-xs font-bold uppercase tracking-wider border-b-2 transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap ${
            activeTab === 'dataset'
              ? 'border-blue-500 text-blue-600 dark:text-blue-400'
              : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Database size={16} />
          Dataset Registry ({items.length})
        </button>
        <button
          onClick={() => setActiveTab('finetune')}
          id="btn-tab-finetune"
          className={`px-4 sm:px-6 py-3.5 text-xs font-bold uppercase tracking-wider border-b-2 transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap ${
            activeTab === 'finetune'
              ? 'border-blue-500 text-blue-600 dark:text-blue-400'
              : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Cpu size={16} />
          Clinician Weights Fine-Tuning
        </button>
        <button
          onClick={() => setActiveTab('smart')}
          id="btn-tab-smart"
          className={`px-4 sm:px-6 py-3.5 text-xs font-bold uppercase tracking-wider border-b-2 transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap ${
            activeTab === 'smart'
              ? 'border-purple-500 text-purple-600 dark:text-purple-400'
              : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Sliders size={16} className="text-purple-500" />
          Smart AI Optimizer
        </button>
      </div>

      {activeTab === 'translator' ? (
        <div className="space-y-6 transition-all">
          {/* Sunbird-Style Clean Centered Showcase Header */}
          <div className="rounded-3xl bg-white dark:bg-[#192742] border border-slate-200/90 dark:border-slate-700/70 p-6 sm:p-10 shadow-sm space-y-8">
            <div className="max-w-2xl mx-auto text-center space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-500/10 text-orange-600 dark:text-orange-400 text-xs font-semibold">
                <Sparkles size={13} />
                <span>Sunbird AI · Ugandan & East African Language Engine</span>
              </div>
              <h2 className="text-2xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight leading-tight">
                Powerful AI capabilities for African languages at your fingertips
              </h2>
            </div>

            {/* 4 Capability Cards Grid matching user's exact specification */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
              {[
                {
                  id: 'translate' as const,
                  title: 'Translate Content',
                  desc: 'Translate text between English and 5+ local Ugandan languages with high accuracy.',
                  icon: Languages
                },
                {
                  id: 'transcribe' as const,
                  title: 'Transcribe Audio',
                  desc: 'Convert speech audio into text for captioning, logging, or analysis.',
                  icon: Mic
                },
                {
                  id: 'speech' as const,
                  title: 'Generate Speech',
                  desc: 'Turn text into natural-sounding speech in local languages.',
                  icon: Volume2
                },
                {
                  id: 'chatbot' as const,
                  title: 'Conversational AI',
                  desc: 'Build chatbots that understand and respond in local cultural contexts.',
                  icon: Bot
                }
              ].map((card) => {
                const isSelected = selectedFeatureCard === card.id;
                const CardIcon = card.icon;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => setSelectedFeatureCard(card.id)}
                    className={`group text-left p-6 rounded-2xl transition-all cursor-pointer border ${
                      isSelected
                        ? 'bg-orange-50/70 dark:bg-orange-500/10 border-orange-500 shadow-sm ring-1 ring-orange-500/25'
                        : 'bg-slate-50/75 dark:bg-[#1f3050]/70 border-slate-200/80 dark:border-slate-700/60 hover:border-orange-300 dark:hover:border-orange-500/50 hover:bg-white dark:hover:bg-[#23365a]'
                    }`}
                  >
                    <div className="flex items-start gap-4">
                      <div
                        className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                          isSelected
                            ? 'bg-orange-500 text-white shadow-sm'
                            : 'bg-orange-100 dark:bg-orange-500/15 text-orange-600 dark:text-orange-400 group-hover:bg-orange-500 group-hover:text-white'
                        }`}
                      >
                        <CardIcon size={21} />
                      </div>
                      <div className="space-y-1.5 min-w-0">
                        <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                          {card.title}
                        </h3>
                        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                          {card.desc}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Interactive Workspace matching selected Sunbird Capability Card */}
          <div className="p-6 sm:p-7 rounded-3xl bg-white dark:bg-[#192742] border border-slate-200/90 dark:border-slate-700/70 shadow-sm space-y-5">
            {selectedFeatureCard === 'translate' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-orange-500/15 text-orange-600 dark:text-orange-400 flex items-center justify-center">
                      <Languages size={19} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-base font-bold text-slate-900 dark:text-white">
                          Marathon &amp; Smart Clinical Translator
                        </h3>
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                          {tmStats.entries} Offline Memory Phrases
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Powered by {translatorProviderLabel}
                      </p>
                    </div>
                  </div>

                  {/* Source <-> Target Language Controls + Sync Whole App */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <select
                      aria-label="Source Language"
                      value={translatorSourceLang}
                      onChange={(e) => setTranslatorSourceLang(e.target.value)}
                      className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#223456] text-xs font-semibold text-slate-800 dark:text-white border border-slate-200 dark:border-slate-600/70 focus:outline-none focus:border-orange-500 cursor-pointer"
                    >
                      {UGANDAN_STUDIO_LANGUAGES.map((lang) => (
                        <option key={`src-${lang}`} value={lang}>{lang}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleSwapTranslatorLanguages}
                      title="Swap source and target languages"
                      className="p-2 rounded-xl bg-slate-100 dark:bg-[#223456] hover:bg-orange-500/15 text-slate-600 dark:text-slate-200 border border-slate-200 dark:border-slate-600/70 transition-colors cursor-pointer"
                    >
                      <ArrowLeftRight size={15} />
                    </button>
                    <select
                      aria-label="Target Language"
                      value={translatorTargetLang}
                      onChange={(e) => setTranslatorTargetLang(e.target.value)}
                      className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#223456] text-xs font-semibold text-slate-800 dark:text-white border border-slate-200 dark:border-slate-600/70 focus:outline-none focus:border-orange-500 cursor-pointer"
                    >
                      {UGANDAN_STUDIO_LANGUAGES.map((lang) => (
                        <option key={`tgt-${lang}`} value={lang}>{lang}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleApplyLanguageToWholeApp}
                      title={`Switch entire app interface to ${translatorTargetLang}`}
                      className="px-3 py-2 rounded-xl bg-blue-600/10 hover:bg-blue-600/20 text-blue-700 dark:text-cyan-300 border border-blue-500/25 text-xs font-semibold cursor-pointer transition-colors"
                    >
                      Apply to App ({currentAppLanguage.split(' ')[0]})
                    </button>
                  </div>
                </div>

                {/* High-Tech Translation Modes */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                  {[
                    { id: 'instant' as const, label: 'Instant Translate', hint: 'Fast phrase & 0ms cache' },
                    { id: 'marathon_document' as const, label: 'Marathon Document', hint: 'Long notes & multi-batch' },
                    { id: 'clinical_breakdown' as const, label: 'Clinical Safety + Verify', hint: 'Dosage lock & back-check' },
                    { id: 'patient_handout' as const, label: 'Patient Care Handout', hint: 'Plain meaning & steps' }
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setTranslatorMode(m.id)}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        translatorMode === m.id
                          ? 'bg-orange-500/12 border-orange-500 text-slate-900 dark:text-white shadow-xs'
                          : 'bg-slate-50 dark:bg-[#142038] border-slate-200 dark:border-slate-700/70 text-slate-600 dark:text-slate-300 hover:border-orange-400/50'
                      }`}
                    >
                      <div className="text-xs font-bold truncate">{m.label}</div>
                      <div className="text-[11px] opacity-75 truncate">{m.hint}</div>
                    </button>
                  ))}
                </div>

                {/* Quick Samples & Document Upload */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Clinical presets:</span>
                    {[
                      { label: 'Hospital Triage', text: 'Good morning, how are you feeling today? Tell the doctor where it hurts.' },
                      { label: 'Malaria & Fluids', text: 'If you have high fever 39°C and chills, take a malaria test and drink plenty of clean water.' },
                      { label: 'Rx Dosing Card', text: 'Take Amoxicillin 500mg twice daily after food for 5 days and Paracetamol 500mg if pain or fever persists.' },
                      { label: 'Long Ward Note (Marathon)', text: 'Patient admitted with persistent fever for 2 days, headache, and mild dehydration.\n\nMedication Plan:\n1. Artemether-Lumefantrine 80mg/480mg twice daily for 3 days after meals.\n2. Drink 2.5L of clean oral rehydration solution daily.\n\nDanger Signs:\nReturn immediately if difficulty breathing, persistent vomiting, chest pain, or confusion develops.' }
                    ].map((sample) => (
                      <button
                        key={sample.label}
                        type="button"
                        onClick={() => {
                          setTranslatorSourceLang('English');
                          setTranslatorSourceText(sample.text);
                          if (sample.label.includes('Marathon')) {
                            setTranslatorMode('marathon_document');
                          }
                        }}
                        className="px-3 py-1 rounded-lg bg-slate-100 dark:bg-[#223456] hover:bg-orange-500/15 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-slate-600/60 transition-colors cursor-pointer"
                      >
                        {sample.label}
                      </button>
                    ))}
                  </div>
                  <label className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-[#223456] hover:bg-slate-200 dark:hover:bg-[#2a3f66] text-xs font-semibold text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-600/70 flex items-center gap-1.5 cursor-pointer">
                    <Upload size={13} />
                    <span>Load .txt Note</span>
                    <input type="file" accept=".txt,.md,.csv" onChange={handleImportTextDocumentForMarathon} className="hidden" />
                  </label>
                </div>

                {/* Live Marathon Streaming Progress Bar */}
                {marathonProgress && (
                  <div className="p-3 rounded-xl bg-orange-500/10 border border-orange-500/30 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-semibold text-orange-700 dark:text-orange-300">
                      <span className="flex items-center gap-1.5">
                        <Gauge size={14} className="animate-pulse" />
                        <span>{marathonProgress.stageLabel}</span>
                      </span>
                      <span className="font-mono tabular-nums">
                        {marathonProgress.doneChunks}/{marathonProgress.totalChunks} segments · {marathonProgress.percent}%
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-orange-200/60 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-orange-500 to-amber-400 transition-all duration-200"
                        style={{ width: `${marathonProgress.percent}%` }}
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                        {translatorSourceLang} Input
                      </label>
                      <span className="text-[11px] font-mono tabular-nums text-slate-400">
                        {translatorSourceText.length.toLocaleString()} chars
                      </span>
                    </div>
                    <textarea
                      value={translatorSourceText}
                      onChange={(e) => setTranslatorSourceText(e.target.value)}
                      rows={6}
                      className="w-full p-3.5 rounded-2xl border border-slate-200 dark:border-slate-600/70 bg-slate-50 dark:bg-[#142038] text-sm text-slate-900 dark:text-white focus:outline-none focus:border-orange-500 resize-y"
                      placeholder="Paste clinical notes, prescriptions, ward handoffs, or everyday text (handles short phrases or long marathon documents offline & online)..."
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between flex-wrap gap-1.5">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {translatorTargetLang} Translation
                      </label>
                      {translatorResultText && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleGenerateLocalSpeech(translatorResultText, translatorTargetLang)}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#223456] hover:bg-orange-500/15 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center gap-1 cursor-pointer"
                          >
                            <Volume2 size={13} />
                            <span>Listen</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard?.writeText(translatorResultText);
                              setCopiedTranslation(true);
                              setTimeout(() => setCopiedTranslation(false), 1800);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#223456] hover:bg-orange-500/15 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center gap-1 cursor-pointer"
                          >
                            {copiedTranslation ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
                            <span>{copiedTranslation ? 'Copied' : 'Copy'}</span>
                          </button>
                        </div>
                      )}
                    </div>
                    <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-600/70 bg-slate-50 dark:bg-[#142038] min-h-[154px] max-h-[280px] overflow-y-auto custom-scrollbar text-sm text-slate-900 dark:text-white flex flex-col justify-between">
                      <div className="leading-relaxed whitespace-pre-wrap">
                        {isTranslatingSunbird && !translatorResultText
                          ? 'Running Marathon Translator via Sunbird AI...'
                          : translatorResultText || 'Click "Run Marathon Translate" to translate words, notes, safety checks, and patient guidance.'}
                      </div>
                      <div className="text-[11px] text-slate-400 text-right pt-2">{translatorProviderLabel}</div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Automatic dosage locking, offline memory cache, and red-flag detection active.
                  </div>
                  <div className="flex items-center gap-2">
                    {isTranslatingSunbird && (
                      <button
                        type="button"
                        onClick={handleStopMarathon}
                        className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Square size={13} />
                        <span>Stop</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleRunSunbirdTranslation()}
                      disabled={isTranslatingSunbird || !translatorSourceText.trim()}
                      className="px-6 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-sm font-semibold shadow-sm cursor-pointer flex items-center gap-2 disabled:opacity-50 transition-colors"
                    >
                      {isTranslatingSunbird ? <RefreshCw size={15} className="animate-spin" /> : <Sparkles size={15} />}
                      <span>{isTranslatingSunbird ? 'Translating Marathon...' : 'Run Marathon Translate'}</span>
                    </button>
                  </div>
                </div>

                {/* Multi-Utility Clinical Intelligence Panel (Beyond Translating Words) */}
                {marathonResult && (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2 border-t border-slate-200/80 dark:border-slate-700/60">
                    {/* Left: Clinical Safety Alerts, Preserved Dosages & Back-Translation Verification */}
                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#142038] border border-slate-200 dark:border-slate-700/60 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-800 dark:text-white flex items-center gap-1.5">
                          <ShieldAlert size={15} className="text-amber-500" />
                          <span>Dosage Lock &amp; Accuracy Check</span>
                        </span>
                        <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          {marathonResult.offlineFallbackUsed ? 'Offline Safe Mode' : 'Cloud Verified'}
                        </span>
                      </div>

                      {marathonResult.preservedTokens.length > 0 && (
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">Locked units:</span>
                          {marathonResult.preservedTokens.map((tok) => (
                            <span
                              key={tok}
                              className="px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-700 dark:text-cyan-300 border border-blue-500/20 font-mono text-[11px] font-semibold"
                            >
                              {tok}
                            </span>
                          ))}
                        </div>
                      )}

                      {marathonResult.clinicalSafetyAlerts.map((alert, aIdx) => (
                        <div
                          key={`sa-${aIdx}`}
                          className={`p-2.5 rounded-xl border text-xs leading-relaxed ${
                            alert.level === 'urgent'
                              ? 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300 font-semibold'
                              : alert.level === 'warning'
                              ? 'bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-300'
                              : 'bg-sky-500/10 border-sky-500/30 text-sky-800 dark:text-sky-300'
                          }`}
                        >
                          {alert.message}
                        </div>
                      ))}

                      {marathonResult.backTranslation && (
                        <div className="p-3 rounded-xl bg-white dark:bg-[#192742] border border-slate-200 dark:border-slate-700/60 space-y-1">
                          <div className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                            <FileCheck2 size={13} />
                            <span>Back-Translation Check ({translatorTargetLang} → {translatorSourceLang})</span>
                          </div>
                          <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                            {marathonResult.backTranslation}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Right: Everyday Meaning, Patient Action Steps & Bilingual Handout */}
                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#142038] border border-slate-200 dark:border-slate-700/60 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-800 dark:text-white flex items-center gap-1.5">
                          <Stethoscope size={15} className="text-emerald-500" />
                          <span>Meaning, Patient Actions &amp; Care Card</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const handout = [
                              `DOCTORIAN BILINGUAL CARE HANDOUT (${translatorSourceLang} ↔ ${translatorTargetLang})`,
                              `Original: ${marathonResult.sourceText}`,
                              `Translation: ${marathonResult.translatedText}`,
                              marathonResult.plainLanguageExplanation ? `Simple Meaning: ${marathonResult.plainLanguageExplanation}` : '',
                              marathonResult.patientActionSteps.length
                                ? `What To Do:\n- ${marathonResult.patientActionSteps.join('\n- ')}`
                                : '',
                              marathonResult.culturalNote ? `Context Note: ${marathonResult.culturalNote}` : ''
                            ]
                              .filter(Boolean)
                              .join('\n\n');
                            void navigator.clipboard?.writeText(handout);
                            setCopiedHandout(true);
                            setTimeout(() => setCopiedHandout(false), 2000);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          {copiedHandout ? <Check size={12} /> : <ClipboardCheck size={12} />}
                          <span>{copiedHandout ? 'Care Card Copied' : 'Copy Care Card'}</span>
                        </button>
                      </div>

                      {marathonResult.plainLanguageExplanation && (
                        <div className="p-3 rounded-xl bg-white dark:bg-[#192742] border border-slate-200 dark:border-slate-700/60 space-y-1">
                          <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                            Everyday Plain-Language Meaning
                          </div>
                          <p className="text-xs text-slate-800 dark:text-slate-100 leading-relaxed">
                            {marathonResult.plainLanguageExplanation}
                          </p>
                        </div>
                      )}

                      {marathonResult.patientActionSteps.length > 0 && (
                        <div className="space-y-1.5">
                          <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                            Action Checklist for Patient
                          </div>
                          <ul className="space-y-1">
                            {marathonResult.patientActionSteps.map((step, idx) => (
                              <li
                                key={`step-${idx}`}
                                className="text-xs text-slate-700 dark:text-slate-200 flex items-start gap-2"
                              >
                                <span className="mt-1 w-1.5 h-1.5 rounded-full bg-orange-500 shrink-0" />
                                <span>{step}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {marathonResult.culturalNote && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 italic leading-relaxed">
                          Cultural context: {marathonResult.culturalNote}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {selectedFeatureCard === 'transcribe' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-orange-500/15 text-orange-600 dark:text-orange-400 flex items-center justify-center">
                      <Mic size={19} />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-white">Transcribe Audio</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Record live speech or upload an audio file for captioning and clinical logging.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <select
                      aria-label="Spoken Language"
                      value={transcribeLang}
                      onChange={(e) => setTranscribeLang(e.target.value)}
                      className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#223456] text-xs font-semibold text-slate-800 dark:text-white border border-slate-200 dark:border-slate-600/70"
                    >
                      {UGANDAN_STUDIO_LANGUAGES.map((lang) => (
                        <option key={`stt-src-${lang}`} value={lang}>Spoken: {lang}</option>
                      ))}
                    </select>
                    <select
                      aria-label="Translate Transcript To"
                      value={transcribeTranslateTo}
                      onChange={(e) => setTranscribeTranslateTo(e.target.value)}
                      className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#223456] text-xs font-semibold text-slate-800 dark:text-white border border-slate-200 dark:border-slate-600/70"
                    >
                      {UGANDAN_STUDIO_LANGUAGES.map((lang) => (
                        <option key={`stt-tgt-${lang}`} value={lang}>Translate to: {lang}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => void handleToggleAudioRecording()}
                    disabled={isTranscribingAudio}
                    className={`px-5 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 cursor-pointer transition-colors ${
                      isRecordingAudio
                        ? 'bg-rose-600 hover:bg-rose-700 text-white'
                        : 'bg-orange-500 hover:bg-orange-600 text-white'
                    } disabled:opacity-50`}
                  >
                    {isRecordingAudio ? <Square size={15} /> : <Mic size={15} />}
                    <span>{isRecordingAudio ? 'Stop & Transcribe' : 'Record Microphone'}</span>
                  </button>

                  <label className="px-5 py-2.5 rounded-xl bg-slate-100 dark:bg-[#223456] hover:bg-slate-200 dark:hover:bg-[#2b4068] text-slate-800 dark:text-white border border-slate-200 dark:border-slate-600/70 text-sm font-semibold flex items-center gap-2 cursor-pointer transition-colors">
                    <Upload size={15} />
                    <span>Upload Audio File</span>
                    <input type="file" accept="audio/*" onChange={handleUploadAudioFile} className="hidden" />
                  </label>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-600/70 bg-slate-50 dark:bg-[#142038] min-h-[120px] space-y-2">
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
                      <span>Transcript ({transcribeLang})</span>
                      {transcribeModelLabel && <span className="text-[11px] font-mono text-slate-400">{transcribeModelLabel}</span>}
                    </div>
                    <p className="text-sm text-slate-900 dark:text-white leading-relaxed whitespace-pre-wrap">
                      {isTranscribingAudio
                        ? 'Transcribing audio...'
                        : transcriptOutput || 'Start recording or upload an audio clip to see the transcription.'}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-600/70 bg-slate-50 dark:bg-[#142038] min-h-[120px] space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                      <span>Translated Output ({transcribeTranslateTo})</span>
                      {transcriptOutput && (
                        <button
                          type="button"
                          onClick={() => {
                            setTranslatorSourceLang(transcribeLang);
                            setTranslatorTargetLang(transcribeTranslateTo);
                            setTranslatorSourceText(transcriptOutput);
                            setSelectedFeatureCard('translate');
                            void handleRunSunbirdTranslation(transcriptOutput, 'clinical_breakdown');
                          }}
                          className="px-2 py-0.5 rounded-md bg-orange-500/15 hover:bg-orange-500/25 text-orange-600 dark:text-orange-300 text-[11px] font-semibold cursor-pointer"
                        >
                          Open in Safety &amp; Care Studio →
                        </button>
                      )}
                    </div>
                    <p className="text-sm text-slate-900 dark:text-white leading-relaxed whitespace-pre-wrap">
                      {isTranscribingAudio
                        ? 'Processing translation...'
                        : transcriptTranslationOutput || 'Translated text will appear here automatically.'}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {selectedFeatureCard === 'speech' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-orange-500/15 text-orange-600 dark:text-orange-400 flex items-center justify-center">
                      <Volume2 size={19} />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-white">Generate Speech</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Turn written phrases into clear natural spoken audio in local languages.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <select
                      aria-label="Speech Language"
                      value={speechLang}
                      onChange={(e) => setSpeechLang(e.target.value)}
                      className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#223456] text-xs font-semibold text-slate-800 dark:text-white border border-slate-200 dark:border-slate-600/70"
                    >
                      {UGANDAN_STUDIO_LANGUAGES.map((lang) => (
                        <option key={`tts-${lang}`} value={lang}>{lang}</option>
                      ))}
                    </select>
                    <select
                      aria-label="Playback Speed"
                      value={String(speechRate)}
                      onChange={(e) => setSpeechRate(Number(e.target.value))}
                      className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#223456] text-xs font-semibold text-slate-800 dark:text-white border border-slate-200 dark:border-slate-600/70"
                    >
                      <option value="0.85">0.85x Slow</option>
                      <option value="1">1.0x Normal</option>
                      <option value="1.15">1.15x Fast</option>
                    </select>
                  </div>
                </div>

                <textarea
                  value={speechInputText}
                  onChange={(e) => setSpeechInputText(e.target.value)}
                  rows={4}
                  placeholder="Type text to convert into speech..."
                  className="w-full p-3.5 rounded-2xl border border-slate-200 dark:border-slate-600/70 bg-slate-50 dark:bg-[#142038] text-sm text-slate-900 dark:text-white focus:outline-none focus:border-orange-500 resize-none"
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {isPlayingSpeech
                      ? `Playing audio · ${speechProviderNote || speechLang}`
                      : speechProviderNote || 'Ready for voice playback'}
                  </span>
                  <div className="flex items-center gap-2">
                    {isPlayingSpeech && (
                      <button
                        type="button"
                        onClick={handleStopSpeechPlayback}
                        className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-[#223456] text-slate-800 dark:text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
                      >
                        <VolumeX size={15} />
                        <span>Stop</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleGenerateLocalSpeech()}
                      disabled={isGeneratingSpeech || !speechInputText.trim()}
                      className="px-6 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer disabled:opacity-50 transition-colors"
                    >
                      {isGeneratingSpeech ? <RefreshCw size={15} className="animate-spin" /> : <Play size={15} />}
                      <span>Generate & Play Speech</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {selectedFeatureCard === 'chatbot' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-orange-500/15 text-orange-600 dark:text-orange-400 flex items-center justify-center">
                      <MessageSquare size={19} />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-white">Conversational AI</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Chat in local Ugandan cultural contexts for community triage and everyday guidance.
                      </p>
                    </div>
                  </div>

                  <select
                    aria-label="Conversation Language"
                    value={chatLang}
                    onChange={(e) => setChatLang(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#223456] text-xs font-semibold text-slate-800 dark:text-white border border-slate-200 dark:border-slate-600/70"
                  >
                    {UGANDAN_STUDIO_LANGUAGES.map((lang) => (
                      <option key={`chat-${lang}`} value={lang}>Chat Language: {lang}</option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {[
                    "Oli otya? Mbulira obubonero bw'omusujja gw'ensiri.",
                    'Agandi? Ninyenda kumanya okuvura omutwe.',
                    'Itye nining? Konya ngeyo yat malaria.'
                  ].map((starter) => (
                    <button
                      key={starter}
                      type="button"
                      onClick={() => void handleSendCulturalChat(starter)}
                      className="px-3 py-1 rounded-lg bg-slate-100 dark:bg-[#223456] hover:bg-orange-500/15 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-slate-600/60 transition-colors cursor-pointer"
                    >
                      {starter}
                    </button>
                  ))}
                </div>

                <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-600/70 bg-slate-50 dark:bg-[#142038] space-y-3 max-h-[260px] overflow-y-auto custom-scrollbar">
                  {culturalChatMessages.map((m, idx) => (
                    <div
                      key={`cult-msg-${idx}`}
                      className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[85%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${
                          m.role === 'user'
                            ? 'bg-orange-500 text-white'
                            : 'bg-white dark:bg-[#223456] text-slate-800 dark:text-slate-100 border border-slate-200/80 dark:border-slate-600/60'
                        }`}
                      >
                        {m.text}
                      </div>
                    </div>
                  ))}
                  {isChatSending && (
                    <div className="text-xs text-slate-500 dark:text-slate-400">Thinking in {chatLang}...</div>
                  )}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleSendCulturalChat();
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder={`Ask in ${chatLang} or English...`}
                    className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-600/70 bg-slate-50 dark:bg-[#142038] text-sm text-slate-900 dark:text-white focus:outline-none focus:border-orange-500"
                  />
                  <button
                    type="submit"
                    disabled={isChatSending || !chatInput.trim()}
                    className="px-5 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer disabled:opacity-50 transition-colors"
                  >
                    <Send size={15} />
                    <span>Send</span>
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      ) : activeTab === 'dataset' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 transition-all">
          {/* Stats & Status Side panel */}
          <div className="space-y-6">
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-100 dark:border-slate-800 shadow-xl">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 bg-blue-50 dark:bg-blue-900/20 rounded-xl">
                  <Database size={18} className="text-blue-600 dark:text-blue-400" />
                </div>
                <h3 className="font-black text-slate-900 dark:text-white uppercase tracking-wider text-xs">Dataset Properties</h3>
              </div>
              
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">Active Nodes</span>
                  <span className="text-2xl font-black text-blue-600 dark:text-blue-400">{items.length}</span>
                </div>
                <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">Training Target</span>
                  <span className="text-sm font-black text-emerald-500 uppercase tracking-widest">Fully Grounded</span>
                </div>
                {isUsingCache && (
                  <div className="p-4 bg-amber-50 dark:bg-amber-900/20 rounded-2xl border border-amber-100 dark:border-amber-800">
                    <div className="flex items-center gap-2 mb-1">
                      <AlertCircle size={12} className="text-amber-600" />
                      <span className="text-[10px] font-black text-amber-600 uppercase tracking-widest font-extrabold">Offline Engine Cache active</span>
                    </div>
                    <p className="text-[9px] text-amber-500 font-bold uppercase tracking-widest leading-tight">
                      Displaying synchronized datasets from {lastSync ? new Date(lastSync).toLocaleDateString() : 'offline memory'}.
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Symptom & Real-time Health Presets */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-100 dark:border-slate-800 shadow-xl space-y-4">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-rose-50 dark:bg-rose-900/20 rounded-xl">
                  <Activity size={18} className="text-rose-600 dark:text-rose-400" />
                </div>
                <h3 className="font-black text-slate-900 dark:text-white uppercase tracking-wider text-xs">Symptom & Health Presets</h3>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium leading-relaxed">
                Instantly inject pre-configured, high-fidelity symptom diagnostic pathways and real-time clinical consulting standards to train your custom model.
              </p>
              
              <div className="space-y-3 pt-2">
                {[
                  {
                    id: 'preset-symptom',
                    title: "Clinical Core: Symptom Differential Diagnostic Standard",
                    label: "Symptom Diagnostic Protocol",
                    category: "symptom",
                    icon: "🩺",
                    desc: "Trains the model on clinical differential assessments for acute and tropical symptoms.",
                    content: "When evaluating user symptoms in real-time, implement standard WHO triage guidelines.\n- High Fever + Severe Headache + Joint Pain in tropical regions: Map highly to Malaria or Dengue. Promptly ask for onset duration and verify if they have a bed net.\n- Persistent watery diarrhea + extreme thirst + muscle cramps: High clinical suspicion for Cholera/Acute Gastroenteritis. Emphasize immediate ORS rehydration and water boiling protocols.\n- Fast shallow breathing (chest indrawing in children) + wet cough: Strong predictor for ARI/Pneumonia. Assess respiration rate over 60 seconds (Reference thresholds: < 2 months: >= 60/min; 2-11 months: >= 50/min; 1-5 years: >= 40/min).\n- Sudden chest pressure/pain radiating to left arm + sweating: Critical acute coronary event. Advise resting immediately and triggering local emergency ambulance services."
                  },
                  {
                    id: 'preset-realtime',
                    title: "Standard Operating Protocol: Real-time Health Queries",
                    label: "Real-time Query Standard",
                    category: "clinical",
                    icon: "⚡",
                    desc: "Teaches the model to analyze real-time patient vitals and health status updates dynamically.",
                    content: "When addressing real-time health questions, prioritize interpreting user vitals first.\n- If user presents high blood pressure (> 140/90 mmHg), discuss potential triggers (stress, sodium, lack of sleep, missing meds), and provide specific, calming lifestyle steps.\n- If user presents SpO2 < 95%, evaluate breathing patterns, recommend pursed-lip breathing, and ask if they are in an elevated location or have underlying respiratory history. If < 90%, flag severe hypoxia.\n- Maintain a highly supportive, objective, and empathetic clinical persona. Always benchmark metrics against standard clinical guidelines, provide step-by-step scientific explanations of what the readings mean biologically, and conclude with recommendations for medical attention."
                  },
                  {
                    id: 'preset-uganda',
                    title: "Ugandan Community Health & Symptom Guidelines",
                    label: "Ugandan Community Health Core",
                    category: "clinical",
                    icon: "🌍",
                    desc: "Injects localized public health protocols and epidemiological indicators for East Africa.",
                    content: "In Ugandan communities, common infectious and acute symptoms are managed with strict, localized public health protocols:\n- Malaria: Accountable for over 30% of outpatient visits. Rapid Diagnostic Tests (RDTs) must be prioritized for any fever. First-line therapy remains Artemether-Lumefantrine (Coartem).\n- Typhoid Fever: Flagged by prolonged step-ladder fever, abdominal discomfort, and 'rose spots' on trunk. Highlight safe water, sanitation, and hygiene (WASH) standards.\n- Bilharzia (Schistosomiasis): Prevalent around Lake Victoria and Albert. Contracted via fresh-water contact. Instruct on avoiding snail-infested waters and prioritize Praziquantel screening.\n- Primary health units (Health Center II, III, IV) must be referenced as the immediate routing node for secondary diagnostics."
                  }
                ].map((preset, mapIdx_753) => {
                  const alreadyInjected = items.some(item => item.title === preset.title);
                  return (
                    <div 
                      key={`neuraltraininghub-l758-${mapIdx_753}`}
                      className="p-3 bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 rounded-2xl flex flex-col gap-2 group/preset"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-base">{preset.icon}</span>
                          <span className="text-xs font-black text-slate-800 dark:text-white leading-tight">{preset.label}</span>
                        </div>
                        {alreadyInjected ? (
                          <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 rounded-md text-[8px] font-black uppercase tracking-wider">
                            Injected
                          </span>
                        ) : (
                          <button
                            disabled={isInjectingPreset !== null}
                            onClick={() => handleInjectPreset(preset.id, preset.title, preset.category, preset.content)}
                            className="px-2 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-[8px] font-black uppercase tracking-widest cursor-pointer hover:scale-105 active:scale-95 transition-all disabled:opacity-50"
                          >
                            {isInjectingPreset === preset.id ? 'Injecting...' : 'Inject Node'}
                          </button>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-400 leading-tight font-medium">
                        {preset.desc}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-gradient-to-br from-indigo-600 to-blue-700 rounded-3xl p-6 text-white shadow-xl">
              <div className="flex items-center gap-3 mb-4">
                <ShieldCheck size={20} className="text-blue-200" />
                <h3 className="font-black uppercase tracking-widest text-xs">Uganda DPPA 2019 Aligned</h3>
              </div>
              <p className="text-blue-100 text-sm leading-relaxed mb-6">
                All injected node records are encrypted and partitioned in alignment with clinical privacy safeguards.
              </p>
              <div className="space-y-2">
                <div className="flex items-center gap-2 px-3 py-2 bg-white/10 rounded-xl">
                  <Lock size={14} className="text-blue-200" />
                  <span className="text-[10px] font-black uppercase tracking-widest">Strict Partitioning</span>
                </div>
              </div>
            </div>
          </div>

          {/* Knowledge Explorer Panel */}
          <div className="lg:col-span-2 space-y-6">
            <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
              <div className="relative w-full flex-1">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                <input 
                  type="text"
                  placeholder="Search trained clinical records or translations..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-12 pr-6 py-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl text-sm focus:ring-2 focus:ring-blue-500 outline-none transition-all text-slate-900 dark:text-white"
                />
              </div>
            </div>

            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-20 gap-4">
                <DoctorianLoader size={32} />
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Syncing Nodes...</span>
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 rounded-[2rem] p-12 text-center border border-dashed border-slate-200 dark:border-slate-800">
                <div className="w-16 h-16 bg-slate-50 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-6">
                  <BookOpen size={24} className="text-slate-400" />
                </div>
                <h3 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight mb-2 font-extrabold">Registry Empty</h3>
                <p className="text-slate-500 max-w-xs mx-auto text-sm">
                  No specialized nodes detected. Inject Ugandan language translations or clinical guidelines to configure training parameters.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <AnimatePresence mode="popLayout">
                  {filteredItems.map((item, mapIdx_838) => (
                    <motion.div
                      key={`neuraltraininghub-l841-${mapIdx_838}`}
                      layout
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      className="group bg-white dark:bg-slate-900 p-6 rounded-[2rem] border border-slate-100 dark:border-slate-800 hover:border-blue-200 dark:hover:border-blue-800 transition-all shadow-lg hover:shadow-xl relative"
                    >
                      {confirmDeleteItemId === item.id ? (
                        <div className="absolute top-4 right-4 flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDelete(item.id)}
                            className="px-2.5 py-1 bg-rose-600 text-white text-[10px] font-bold uppercase rounded-lg cursor-pointer"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteItemId(null)}
                            className="px-2.5 py-1 bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-bold uppercase rounded-lg cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button 
                          type="button"
                          onClick={() => setConfirmDeleteItemId(item.id)}
                          className="absolute top-4 right-4 p-2 text-slate-300 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-xl transition-all cursor-pointer"
                        >
                          <Trash2 size={16} />
                        </button>
                      )}

                      <div className="flex items-center gap-2 mb-4">
                        <div className={`p-1.5 rounded-lg ${item.category === 'language' ? 'bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400' : 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400'}`}>
                          <span className="text-xs">
                            {TRAINING_CATEGORIES.find(c => c.id === item.category)?.icon || '🔬'}
                          </span>
                        </div>
                        <h4 className={`font-black uppercase tracking-tight line-clamp-1 text-xs ${item.category === 'language' ? 'text-indigo-600 dark:text-indigo-400 font-extrabold' : 'text-slate-900 dark:text-white font-extrabold'}`}>
                          {item.title}
                        </h4>
                      </div>
                      
                      <div className="text-slate-600 dark:text-slate-400 text-xs leading-relaxed mb-6 whitespace-pre-line line-clamp-6">
                        {item.content}
                      </div>

                      <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
                        <div className="flex items-center gap-1 text-[9px] font-black text-slate-400 uppercase tracking-widest">
                          <History size={12} />
                          {new Date(item.createdAt).toLocaleDateString()}
                        </div>
                        <span className="text-[9px] font-black text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20 px-2. py-1 rounded-full uppercase tracking-widest">Synced</span>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            )}
          </div>
        </div>
      ) : activeTab === 'finetune' ? (
        /* Fine Tuning Console Panel */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 transition-all">
          {/* Left panel/form: Choose hyperparameters */}
          <div className="space-y-6">
            <div className="bg-white dark:bg-slate-900 rounded-[2rem] p-6 border border-slate-200 dark:border-slate-800 shadow-xl space-y-6">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-50 dark:bg-blue-900/20 rounded-xl">
                  <Sliders size={18} className="text-blue-600 dark:text-blue-400" />
                </div>
                <h3 className="font-extrabold text-slate-900 dark:text-white text-xs uppercase tracking-wider">Hyperparameters</h3>
              </div>

              <form onSubmit={handleStartFineTuning} className="space-y-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.2em] ml-1">Base Neural Core</label>
                  <select
                    value={ftBaseModel}
                    onChange={(e) => setFtBaseModel(e.target.value)}
                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 outline-none"
                  >
                    {BASE_MODELS.map((model, mapIdx_904) => (
                      <option key={`neuraltraininghub-l906-${mapIdx_904}`} value={model.id}>{model.label}</option>
                    ))}
                  </select>
                  <p className="text-[9px] text-slate-400 italic">
                    {BASE_MODELS.find(m => m.id === ftBaseModel)?.desc}
                  </p>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.2em] ml-1">Custom Weights Tag</label>
                  <input
                    type="text"
                    value={ftCustomName}
                    onChange={(e) => setFtCustomName(e.target.value)}
                    placeholder="e.g. gloria-malaria-v1"
                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.2em] ml-1">Training Epochs</label>
                  <div className="grid grid-cols-4 gap-2">
                    {[3, 5, 10, 20].map((ep, mapIdx_927) => (
                      <button
                        key={`neuraltraininghub-l930-${mapIdx_927}`}
                        type="button"
                        onClick={() => setFtEpochs(ep)}
                        className={`py-2 text-xs font-black rounded-lg border transition-all ${
                          ftEpochs === ep
                            ? 'bg-blue-600 text-white border-blue-700 shadow-md'
                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-100'
                        }`}
                      >
                        {ep} EP
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-4">
                  <button
                    type="submit"
                    disabled={ftIsStarting || items.length === 0}
                    className="w-full py-4 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl text-xs font-black uppercase tracking-widest flex items-center justify-center gap-2 hover:opacity-90 active:scale-95 transition-all shadow-lg col-span-3 disabled:opacity-50"
                  >
                    {ftIsStarting ? (
                      <>
                        <DoctorianLoader size={16} />
                        Allocating weights...
                      </>
                    ) : (
                      <>
                        <Play size={14} />
                        Run Weights Optimizers
                      </>
                    )}
                  </button>
                  {items.length === 0 && (
                    <p className="text-[9px] text-rose-500 mt-2 font-bold uppercase tracking-tight text-center">
                      * Inject at least 1 node in dataset registry before training
                    </p>
                  )}
                </div>
              </form>
            </div>

            {/* Quick action back to defaults */}
            <div className="bg-[#1b2944] border border-slate-700/70 text-slate-100 p-6 rounded-3xl space-y-4 shadow-xl">
              <div className="flex items-center gap-3">
                <RefreshCw size={18} className="text-emerald-400" />
                <h4 className="font-extrabold uppercase tracking-widest text-[10px] text-emerald-400">Master Synapse Layer</h4>
              </div>
              <p className="text-slate-300 text-xs leading-relaxed">
                Want to decouple all user weights and fall back to clinical standard?
              </p>
              <button
                onClick={handleDeactivateModels}
                className="w-full py-2.5 bg-[#23365a] border border-slate-600/70 text-slate-100 hover:bg-[#2a416b] rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer"
              >
                Decouple All Weights Profiles
              </button>
            </div>

            {isAdmin && (
              <div className="bg-white dark:bg-slate-900 border border-emerald-500/30 p-6 rounded-3xl space-y-4 shadow-xl">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <ShieldCheck size={18} className="text-emerald-600 dark:text-emerald-400" />
                    <h4 className="font-extrabold uppercase tracking-widest text-[10px] text-emerald-700 dark:text-emerald-400">
                      Electron HF Pipeline & DB Vault
                    </h4>
                  </div>
                  {adminDbModel && (
                    <span className="text-[10px] font-mono font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                      {adminDbModel.model_name || 'Electron'} v{adminDbModel.version} • {adminDbModel.dataset_count} datasets
                    </span>
                  )}
                </div>

                {/* Hugging Face Live Dataset Download & Retrain */}
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-2.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Pull Fresh Hugging Face Batch
                  </div>
                  <select
                    value={selectedHfDataset}
                    onChange={(e) => setSelectedHfDataset(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 outline-none"
                  >
                    {HUGGINGFACE_DATASET_CATALOG.map((ds) => {
                      const info = hfCatalogInfo.find((c) => c.id === ds.id);
                      const countSuffix = info ? ` (${info.totalInstalled} rows)` : '';
                      return (
                        <option key={ds.id} value={ds.id}>
                          {ds.label}{countSuffix}
                        </option>
                      );
                    })}
                  </select>
                  <button
                    type="button"
                    disabled={adminModelBusy !== null}
                    onClick={async () => {
                      try {
                        setAdminModelBusy('hf_sync');
                        const dsMeta = HUGGINGFACE_DATASET_CATALOG.find((c) => c.id === selectedHfDataset) || HUGGINGFACE_DATASET_CATALOG[0];
                        const res = await api.ai.syncHuggingFaceToElectron({
                          datasetId: dsMeta.id,
                          config: dsMeta.config,
                          split: dsMeta.split,
                          offset: hfOffset,
                          limit: 20,
                          epochs: 4
                        });
                        setHfOffset((prev) => prev + 20);
                        if (res?.activeModel) setAdminDbModel(res.activeModel);
                        const refreshed = await api.ai.getElectronHuggingFaceDatasets().catch(() => null);
                        if (refreshed?.catalog) setHfCatalogInfo(refreshed.catalog);
                        setSuccessMsg(`Downloaded ${res.downloadedCount} Hugging Face rows from ${dsMeta.id} & retrained Electron v${res.activeModel?.version}!`);
                        setTimeout(() => setSuccessMsg(''), 5000);
                      } catch (err: any) {
                        setHubError(err.message || 'Failed to download Hugging Face dataset.');
                      } finally {
                        setAdminModelBusy(null);
                      }
                    }}
                    className="w-full py-2.5 px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-50 whitespace-nowrap"
                  >
                    <Globe size={14} />
                    <span>{adminModelBusy === 'hf_sync' ? 'Downloading HF & Training...' : 'Pull HF Dataset & Train Electron'}</span>
                  </button>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Persist Electron&apos;s trained TensorFlow.js weights and all Hugging Face, health, nature, science, and greeting datasets into SQLite, or download the verified model bundle (admin only).
                </p>
                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={adminModelBusy !== null}
                    onClick={async () => {
                      try {
                        setAdminModelBusy('publish');
                        const res = await api.ai.publishAdminLocalModel();
                        if (res?.model) setAdminDbModel(res.model);
                        setSuccessMsg(`Saved Electron v${res.model?.version || ''} (${res.model?.dataset_count || ''} datasets) to database!`);
                        setTimeout(() => setSuccessMsg(''), 4000);
                      } catch (err: any) {
                        setHubError(err.message || 'Admin authorization required.');
                      } finally {
                        setAdminModelBusy(null);
                      }
                    }}
                    className="w-full py-2.5 px-4 bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-50 whitespace-nowrap"
                  >
                    <Database size={14} />
                    <span>{adminModelBusy === 'publish' ? 'Saving to Database...' : 'Sync Electron Model to DB'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={adminModelBusy !== null}
                    onClick={async () => {
                      try {
                        setAdminModelBusy('download');
                        const dl = await api.ai.downloadAdminLocalModel(adminDbModel?.id);
                        setSuccessMsg(`Downloaded ${dl.filename} (${Math.round(dl.sizeBytes / 1024)} KB) from backend database!`);
                        setTimeout(() => setSuccessMsg(''), 4000);
                      } catch (err: any) {
                        setHubError(err.message || 'Admin authorization required to download Electron.');
                      } finally {
                        setAdminModelBusy(null);
                      }
                    }}
                    className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-50 whitespace-nowrap"
                  >
                    <Download size={14} />
                    <span>{adminModelBusy === 'download' ? 'Downloading Electron...' : 'Download Electron from DB (Admin)'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right panel: Jobs explorer & Active dynamic logs console terminal */}
          <div className="lg:col-span-2 space-y-6">
            <div className="flex justify-between items-center">
              <h3 className="font-extrabold uppercase tracking-widest text-slate-900 dark:text-white text-xs flex items-center gap-2">
                <History size={16} />
                Weights Convergence logs
              </h3>
              <button
                onClick={() => fetchFineTuningJobs()}
                className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-white transition-all bg-slate-100 dark:bg-slate-800 rounded-xl"
              >
                <RefreshCw size={14} />
              </button>
            </div>

            {ftIsLoading ? (
              <div className="flex flex-col items-center justify-center py-24 gap-4">
                <DoctorianLoader size={32} />
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Querying GPU parameters...</p>
              </div>
            ) : ftJobs.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 p-12 text-center rounded-[2rem] border border-dashed border-slate-200 dark:border-slate-800">
                <Activity size={32} className="text-slate-300 mx-auto mb-4" />
                <h4 className="text-sm font-extrabold text-slate-850 dark:text-white uppercase tracking-wider">No tuning files found</h4>
                <p className="text-slate-500 text-xs max-w-xs mx-auto mt-2 leading-relaxed">
                  Start your very first fine-tuning execution by selecting a model and pressing Run Weights Optimizers.
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                {/* List of runs */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {ftJobs.map((job, mapIdx_1021) => (
                    <div
                      key={`neuraltraininghub-l1024-${mapIdx_1021}`}
                      onClick={() => setSelectedJob(job)}
                      className={`p-5 rounded-[2rem] border transition-all cursor-pointer relative flex flex-col justify-between ${
                        selectedJob?.id === job.id
                          ? 'bg-slate-50 dark:bg-slate-800/80 border-blue-500'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300'
                      }`}
                    >
                      {/* Active green indicator badge */}
                      {job.isActive === 1 && (
                        <span className="absolute top-4 right-4 bg-emerald-500 text-white text-[8px] font-black uppercase px-2.5 py-1 rounded-full flex items-center gap-1">
                          <Check size={10} /> Active Brain
                        </span>
                      )}

                      <div className="space-y-3">
                        <div className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
                          ID: {job.id}
                        </div>
                        <h4 className="font-extrabold text-slate-900 dark:text-white tracking-tight leading-none text-base">
                          {job.customName}
                        </h4>
                        <div className="flex flex-wrap gap-2 text-[9px] font-bold text-slate-500 uppercase tracking-wider">
                          <span className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800/80 rounded-full">{job.epochs} Epochs</span>
                          <span className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800/80 rounded-full">{job.datasetSize} nodes</span>
                        </div>
                      </div>

                      {/* Training status panel */}
                      <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                        <div className="flex justify-between items-center">
                          <span className="text-[10px] font-extrabold uppercase text-slate-400">Progress</span>
                          <span className={`text-[9px] font-black uppercase px-2.5 py-0.5 rounded-full ${
                            job.status === 'training'
                              ? 'bg-amber-100 text-amber-700 animate-pulse'
                              : job.status === 'completed'
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-rose-100 text-rose-700'
                          }`}>
                            {job.status === 'training' ? `Optimizing: ${job.progress}%` : job.status}
                          </span>
                        </div>

                        {job.status === 'training' && (
                          <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                            <div className="bg-amber-500 h-full transition-all duration-1000" style={{ width: `${job.progress}%` }} />
                          </div>
                        )}

                        <div className="flex gap-4 text-[10px] font-bold text-slate-500">
                          <div>Acc: <span className="text-slate-800 dark:text-slate-200 font-extrabold">{job.valAccuracy}%</span></div>
                          <div>Loss: <span className="text-slate-800 dark:text-slate-200 font-extrabold">{job.valLoss}</span></div>
                        </div>

                        {/* Activate controls for Completed job */}
                        {job.status === 'completed' && job.isActive !== 1 && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleActivateModel(job.id);
                            }}
                            className="mt-2 w-full py-2 bg-blue-600 text-white rounded-xl text-[9px] font-black uppercase tracking-widest hover:bg-blue-700 transition-all flex items-center justify-center gap-1"
                          >
                            <CheckCircle2 size={12} /> Activate Custom Layer
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Selected Job Console logs */}
                {selectedJob && (
                  <div className="bg-[#162238] border border-slate-700/70 rounded-3xl p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Terminal size={16} className="text-blue-400" />
                        <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-200">
                          Clinical Tensor Weights Optimizer Logs: {selectedJob.customName}
                        </h4>
                      </div>
                      <span className="text-[8px] font-mono text-slate-400">{selectedJob.createdAt}</span>
                    </div>

                    <div className="h-64 overflow-y-auto bg-[#1b2944]/85 p-4 rounded-xl border border-slate-700/60 font-mono text-[9px] text-slate-200 space-y-1 scrollbar-thin scrollbar-thumb-slate-700">
                      {selectedJob.logs.split('\n').map((line, ix) => (
                        <div
                          key={ix}
                          className={
                            line.includes('[SYSTEM]') 
                              ? 'text-cyan-400 font-bold' 
                              : line.includes('[Epoch') 
                              ? 'text-amber-300 font-bold' 
                              : line.includes('-->') 
                              ? 'text-slate-400 pl-4' 
                              : 'text-slate-300'
                          }
                        >
                          {line}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Smart AI Optimizer Tab View */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 transition-all animate-fadeIn">
          {/* Left Panel: Hybrid Multi-Reference Evidence + Auto-ML Calibration Engine */}
          <div className="lg:col-span-2 space-y-6">
            {/* Hybrid Electron + Gemini Multi-Reference Cross-Domain Proof */}
            <div className="bg-white dark:bg-slate-900 rounded-[2rem] p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-xl space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-cyan-50 dark:bg-cyan-950/40 rounded-2xl border border-cyan-200/60 dark:border-cyan-800/40">
                    <Cpu size={22} className="text-cyan-600 dark:text-cyan-400" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-slate-900 dark:text-white text-lg leading-tight">
                      Hybrid Electron + Gemini Ensemble Verification
                    </h3>
                    <p className="text-slate-500 text-xs font-semibold">
                      Distilled Gemini Episodes: <span className="font-mono tabular-nums text-cyan-600 dark:text-cyan-400">{hybridSyncStats.distilledEpisodes}</span> · User Corrections: <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">{hybridSyncStats.userCorrections}</span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleRunMultiReferenceBenchmark}
                  className="px-5 py-2.5 bg-slate-900 dark:bg-cyan-600 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 hover:opacity-90 transition-all cursor-pointer whitespace-nowrap shrink-0"
                >
                  <CheckCircle2 size={15} />
                  <span>Verify 4 App References</span>
                </button>
              </div>

              {hybridBenchmark ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    <span>
                      Cross-Reference Accuracy: <strong className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">{hybridBenchmark.overallScore}% ({hybridBenchmark.passedChecks}/{hybridBenchmark.totalChecks} verified)</strong>
                    </span>
                    <span className="font-mono text-[11px] text-slate-400">
                      {hybridBenchmark.corpusSize} indexed nodes · {hybridBenchmark.tfjsActive ? 'TF.js Dense Active' : 'CPU Matrix Active'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {hybridBenchmark.references.map((refItem) => (
                      <div
                        key={refItem.id}
                        className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-slate-900 dark:text-white truncate">{refItem.referenceName}</span>
                          <span className={`text-[11px] font-mono font-bold whitespace-nowrap ${refItem.passed ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600'}`}>
                            {refItem.passed ? 'PASS' : 'REVIEW'} · {refItem.confidence}%
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">{refItem.appModule}</p>
                        <p className="text-[11px] text-slate-700 dark:text-slate-300 line-clamp-2 leading-relaxed">{refItem.evidence}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Click "Verify 4 App References" to benchmark Electron's collaboration across Clinical Diagnosis (UCG-2023), Pharmacology Interactions, Ugandan Languages, and Vitals Telemetry Referral.
                </p>
              )}
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-[2rem] p-8 border border-slate-200 dark:border-slate-800 shadow-xl space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-6">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-purple-50 dark:bg-purple-900/20 rounded-2xl">
                    <Brain size={24} className="text-purple-600 dark:text-purple-400 animate-pulse" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-slate-900 dark:text-white text-lg leading-tight">Auto-ML Calibration Diagnostics</h3>
                    <p className="text-slate-400 text-xs font-bold uppercase tracking-wider">Grounded Hyperparameter Optimization</p>
                  </div>
                </div>
                
                <button
                  type="button"
                  onClick={handleAnalyzeDataset}
                  disabled={isAnalyzing}
                  className="px-6 py-3 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 hover:scale-[1.03] active:scale-95 transition-all shadow-lg shadow-purple-500/20 disabled:opacity-50"
                >
                  {isAnalyzing ? (
                    <>
                      <DoctorianLoader size={14} />
                      Analyzing Registry...
                    </>
                  ) : (
                    <>
                      <Activity size={14} className="animate-pulse" />
                      Run Dataset Diagnostics
                    </>
                  )}
                </button>
              </div>

              {!smartAnalysis ? (
                <div className="py-12 px-6 text-center border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-3xl flex flex-col items-center justify-center space-y-4">
                  <div className="p-4 bg-purple-50 dark:bg-purple-900/10 rounded-full text-purple-500">
                    <Sliders size={32} className="animate-bounce" />
                  </div>
                  <div className="max-w-md">
                    <h4 className="font-black text-slate-800 dark:text-slate-200 text-sm uppercase tracking-wider">Uncalibrated Neural Workspace</h4>
                    <p className="text-slate-500 text-xs mt-2 leading-relaxed">
                      Click the diagnostics button above to trigger the **Doctorian Neural Calibration Engine**. 
                      Gemini will analyze your active clinical/translation database and recommend mathematically optimal training parameters to prevent overfitting.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Summary Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-100 dark:border-slate-800">
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">Indexed Nodes</span>
                      <span className="text-xl font-black text-slate-900 dark:text-white">{smartAnalysis.summary?.totalNodes}</span>
                    </div>
                    <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-100 dark:border-slate-800">
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">Avg Text Length</span>
                      <span className="text-xl font-black text-slate-900 dark:text-white">{smartAnalysis.summary?.averageLength} Chars</span>
                    </div>
                    <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-100 dark:border-slate-800">
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">Categories mapped</span>
                      <span className="text-xl font-black text-purple-600 dark:text-purple-400">{Object.keys(smartAnalysis.summary?.categoryDistribution || {}).length} classes</span>
                    </div>
                  </div>

                  {/* Recommendations */}
                  <div className="bg-purple-50/40 dark:bg-purple-950/10 rounded-2xl p-6 border border-purple-100 dark:border-purple-900/30 space-y-4 animate-fadeIn">
                    <h4 className="text-xs font-black text-purple-800 dark:text-purple-400 uppercase tracking-widest flex items-center gap-2">
                      <Zap size={14} /> RECOMMENDED HYPERPARAMETER CALIBRATION
                    </h4>
                    
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
                      <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-purple-50 dark:border-slate-800 text-center">
                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block">Epochs</span>
                        <span className="text-lg font-black text-slate-900 dark:text-white">{smartAnalysis.recommendations?.epochs}</span>
                      </div>
                      <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-purple-50 dark:border-slate-800 text-center">
                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block">Learning Rate</span>
                        <span className="text-lg font-black text-indigo-500">{smartAnalysis.recommendations?.learningRate}</span>
                      </div>
                      <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-purple-50 dark:border-slate-800 text-center">
                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block">Batch Size</span>
                        <span className="text-lg font-black text-slate-900 dark:text-white">{smartAnalysis.recommendations?.batchSize || 8}</span>
                      </div>
                      <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-purple-50 dark:border-slate-800 text-center">
                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block">Accuracy Target</span>
                        <span className="text-lg font-black text-emerald-500">~95%+</span>
                      </div>
                    </div>

                    <div className="space-y-2 pt-2 border-t border-purple-100 dark:border-purple-900/30">
                      <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block">Recommended Base Model</span>
                      <span className="text-xs font-black text-slate-800 dark:text-slate-200 block bg-white dark:bg-slate-900 p-3 rounded-lg border border-purple-50/50 dark:border-slate-800">
                        {smartAnalysis.recommendations?.baseModel || 'google/gemma-3-4b-tfjs'}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block">Scientific Justification</span>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed font-medium">
                        {smartAnalysis.recommendations?.justification}
                      </p>
                    </div>

                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={handleApplyRecommendedParams}
                        className="w-full px-6 py-4 bg-purple-600 text-white rounded-xl text-xs font-black uppercase tracking-widest flex items-center justify-center gap-3 hover:bg-purple-700 hover:scale-[1.01] active:scale-95 transition-all shadow-xl shadow-purple-500/10"
                      >
                        <Sliders size={16} />
                        Apply Recommendations & Auto-Calibrate Workspace
                      </button>
                    </div>
                  </div>

                  {/* Potential Issues & Test Queries */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                    <div className="bg-amber-50/40 dark:bg-amber-950/10 border border-amber-100 dark:border-amber-900/30 rounded-2xl p-5 space-y-3">
                      <h5 className="text-[10px] font-black text-amber-800 dark:text-amber-400 uppercase tracking-widest flex items-center gap-2">
                        <AlertCircle size={14} /> Potential Biases & Risks
                      </h5>
                      <ul className="space-y-2">
                        {smartAnalysis.potentialIssues?.map((issue: string, index: number) => (
                          <li key={`neuraltraininghub-l1259-index-${index}`} className="text-xs font-medium text-slate-600 dark:text-slate-300 leading-relaxed list-disc list-inside">
                            {issue}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="bg-blue-50/40 dark:bg-blue-950/10 border border-blue-100 dark:border-blue-900/30 rounded-2xl p-5 space-y-3">
                      <h5 className="text-[10px] font-black text-blue-800 dark:text-blue-400 uppercase tracking-widest flex items-center gap-2">
                        <FileText size={14} /> Recommended Verification Queries
                      </h5>
                      <ul className="space-y-2">
                        {smartAnalysis.testQueries?.map((query: string, index: number) => (
                          <li key={`neuraltraininghub-l1272-index-${index}`} className="text-xs font-bold text-slate-700 dark:text-slate-200 leading-relaxed bg-white dark:bg-slate-900/40 p-2.5 rounded-xl border border-blue-50 dark:border-slate-800 flex items-start gap-2">
                            <span className="p-1 bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 rounded-full text-[8px] font-black">ix</span>
                            <span>{query}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Smart Diagnostics Evaluation Results */}
            {selectedJob && (
              <div className="bg-white dark:bg-slate-900 rounded-[2rem] p-8 border border-slate-200 dark:border-slate-800 shadow-xl space-y-6 animate-fadeIn">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-6">
                  <div className="flex items-center gap-3">
                    <div className="p-3 bg-emerald-50 dark:bg-emerald-900/20 rounded-2xl">
                      <ShieldCheck size={24} className="text-emerald-600 dark:text-emerald-400" />
                    </div>
                    <div>
                      <h3 className="font-extrabold text-slate-900 dark:text-white text-lg leading-tight">Post-Training Neural Diagnostic</h3>
                      <p className="text-slate-400 text-xs font-bold uppercase tracking-wider">Evaluating: <span className="text-slate-600 dark:text-white font-black font-mono">{selectedJob.customName || selectedJob.id}</span></p>
                    </div>
                  </div>
                  
                  <button
                    type="button"
                    onClick={() => handleEvaluateJob(selectedJob.id)}
                    disabled={isEvaluatingReport || selectedJob.status === 'training'}
                    className="px-6 py-3 bg-emerald-600 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 hover:bg-emerald-700 hover:scale-[1.03] active:scale-95 transition-all shadow-lg shadow-emerald-500/20 disabled:opacity-50"
                  >
                    {isEvaluatingReport ? (
                      <>
                        <DoctorianLoader size={14} />
                        Analyzing Weight Vectors...
                      </>
                    ) : (
                      <>
                        <RefreshCw size={14} />
                        Run Weight Evaluation
                      </>
                    )}
                  </button>
                </div>

                {selectedJob.status === 'training' ? (
                  <div className="p-6 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-100 dark:border-slate-800 text-center">
                    <p className="text-xs text-slate-500 leading-relaxed font-medium italic">
                      "Training is currently actively iterating tensors on backend. Weight validation diagnostic report is locked until job converges."
                    </p>
                  </div>
                ) : !smartReport || evaluatedJobId !== selectedJob.id ? (
                  <div className="py-8 px-6 text-center border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-3xl flex flex-col items-center justify-center space-y-3">
                    <div className="text-slate-400">
                      <FileText size={24} />
                    </div>
                    <p className="text-slate-500 text-xs leading-relaxed max-w-md font-medium">
                      Select a completed fine-tuning weights profile on the **Clinician Weights** tab, then click the **Run Weight Evaluation** button above to generate a medically aligned AI feedback report.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    <div className="p-5 bg-emerald-50/40 dark:bg-emerald-950/10 border border-emerald-100 dark:border-emerald-900/30 rounded-2xl space-y-4">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-black text-emerald-800 dark:text-emerald-400 uppercase tracking-widest flex items-center gap-2">
                          <CheckCircle2 size={14} /> WEIGHTS HEALTH CONVERGENCE INDEX
                        </h4>
                        <span className="text-[10px] font-mono font-black text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md">VERIFIED</span>
                      </div>
                      
                      <div className="space-y-1">
                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block">Convergence Performance Index</span>
                        <p className="text-sm font-black text-slate-900 dark:text-white">{smartReport.performanceIndex}</p>
                      </div>

                      <div className="space-y-1 pt-2 border-t border-emerald-100/50 dark:border-slate-800">
                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block">Trained Core Competencies</span>
                        <div className="flex flex-wrap gap-2 pt-1">
                          {smartReport.competencies?.map((comp: string, i: number) => (
                            <span key={`neuraltraininghub-l1352-i-${i}`} className="text-[10px] font-bold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 px-3 py-1.5 rounded-xl border border-slate-100 dark:border-slate-800 shadow-sm block">
                              🔬 {comp}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-emerald-100/50 dark:border-slate-800">
                        <div className="space-y-1">
                          <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block">Clinical Guardrails Audit</span>
                          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed font-medium">
                            {smartReport.guardrails}
                          </p>
                        </div>
                        <div className="space-y-1">
                          <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block">Recommended Next Steps</span>
                          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed font-medium">
                            {smartReport.improvements}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Panel: Synthetic AI Data Augmentation Engine */}
          <div className="space-y-6">
            <div className="bg-white dark:bg-slate-900 rounded-[2rem] p-6 border border-slate-200 dark:border-slate-800 shadow-xl space-y-6">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-indigo-50 dark:bg-indigo-900/20 rounded-xl">
                  <Workflow size={18} className="text-indigo-600 dark:text-indigo-400" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 dark:text-white text-xs uppercase tracking-wider">Data Augmentation Engine</h3>
                  <p className="text-slate-400 text-[9px] font-bold uppercase tracking-widest">Synthesize Database Presets with AI</p>
                </div>
              </div>

              <form onSubmit={handleAugmentDataset} className="space-y-5">
                <div className="space-y-2">
                  <label className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.25em] ml-1">Target Class</label>
                  <div className="grid grid-cols-2 gap-2">
                    {['clinical', 'language', 'symptom', 'prevention'].map((cat, mapIdx_1396) => (
                      <button
                        key={`neuraltraininghub-l1399-${mapIdx_1396}`}
                        type="button"
                        onClick={() => setAugmentCategory(cat)}
                        className={`py-2 px-3 rounded-xl border text-[9px] font-black uppercase tracking-widest text-center transition-all ${
                          augmentCategory === cat 
                            ? 'bg-indigo-600 text-white border-indigo-700 shadow-md shadow-indigo-500/20' 
                            : 'bg-slate-50 dark:bg-slate-800 border-slate-100 dark:border-slate-700 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                      >
                        {cat === 'clinical' ? '🔬 Clinic' : cat === 'language' ? '🌍 Lang' : cat === 'symptom' ? '🩺 Symptom' : '🛡️ Prevent'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.25em] ml-1">Synthesizer Topic Prompt</label>
                  <textarea
                    value={augmentTopic}
                    onChange={(e) => setAugmentTopic(e.target.value)}
                    placeholder="e.g. Swahili emergency protocols for cardiac arrest, or Ugandan cholera quarantine guidelines for clinics..."
                    rows={4}
                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 rounded-xl text-xs focus:ring-2 focus:ring-indigo-500 outline-none transition-all resize-none dark:text-white font-medium leading-relaxed"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isAugmenting || !augmentTopic.trim()}
                  className="w-full px-6 py-4 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl text-xs font-black uppercase tracking-widest flex items-center justify-center gap-2 hover:scale-[1.02] active:scale-95 transition-all shadow-lg shadow-indigo-500/20 disabled:opacity-50"
                >
                  {isAugmenting ? (
                    <>
                      <DoctorianLoader size={14} />
                      Generating Synthetic Nodes...
                    </>
                  ) : (
                    <>
                      <Plus size={14} />
                      Synthesize Training Nodes
                    </>
                  )}
                </button>
              </form>

              {synthesizedNodes.length > 0 && (
                <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-800 animate-fadeIn">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">PREVIEW SYNTHESIZED ADAPTERS</span>
                    <span className="text-[9px] font-black text-indigo-500 uppercase tracking-widest bg-indigo-50 dark:bg-indigo-900/20 px-2 py-0.5 rounded-md">READY</span>
                  </div>

                  <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
                    {synthesizedNodes.map((node, i) => (
                      <div key={`neuraltraininghub-l1453-i-${i}`} className="p-3.5 bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 rounded-2xl space-y-2">
                        <span className="text-[9px] font-black text-indigo-500 uppercase tracking-widest">NODE ix.{i + 1}</span>
                        <h4 className="text-xs font-black text-slate-900 dark:text-white leading-tight">{node.title}</h4>
                        <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400 leading-relaxed line-clamp-3 italic">
                          "{node.content}"
                        </p>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={handleInjectAugmentedNodes}
                    disabled={isInjectingAugmented}
                    className="w-full px-6 py-4 bg-emerald-600 text-white rounded-xl text-xs font-black uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-emerald-700 hover:scale-[1.02] active:scale-95 transition-all shadow-lg shadow-emerald-500/20 disabled:opacity-50"
                  >
                    {isInjectingAugmented ? (
                      <>
                        <DoctorianLoader size={14} />
                        Injecting Tensors...
                      </>
                    ) : (
                      <>
                        <Database size={14} />
                        Inject Nodes to Active Dataset
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Injection Modal Form */}
      <AnimatePresence>
        {showForm && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => !isSaving && setShowForm(false)}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-md"
            />
            
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-2xl bg-white dark:bg-[#192742] rounded-3xl border border-slate-200 dark:border-slate-700/80 shadow-2xl overflow-hidden"
            >
              <div className="bg-[#1b2944] p-8 sm:p-10 text-white relative">
                <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/20 blur-3xl" />
                <div className="flex items-center gap-4 mb-2">
                  <div className="p-3 bg-blue-500/20 rounded-2xl border border-blue-500/30">
                    <Workflow size={24} className="text-blue-400" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-black uppercase tracking-tight font-extrabold">Node Injection</h2>
                    <p className="text-blue-300/60 text-[10px] font-black uppercase tracking-[0.2em]">Neural Synthesis Protocol</p>
                  </div>
                </div>
              </div>

              <form onSubmit={handleAddKnowledge} className="p-8 sm:p-10 space-y-6">
                {formError && (
                  <div className="p-4 bg-rose-50 dark:bg-rose-900/20 border border-rose-100 dark:border-rose-800 rounded-2xl flex items-center gap-3 text-rose-600 dark:text-rose-400 text-xs font-bold font-extrabold">
                    <AlertCircle size={16} />
                    {formError}
                  </div>
                )}

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.2em] ml-2">Training Category</label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {TRAINING_CATEGORIES.map((cat, mapIdx_1529) => (
                      <button
                        key={`neuraltraininghub-l1532-${mapIdx_1529}`}
                        type="button"
                        onClick={() => setNewCategory(cat.id)}
                        className={`p-3 rounded-xl border text-left transition-all ${
                          newCategory === cat.id 
                            ? 'bg-blue-600 text-white border-blue-700 shadow-lg shadow-blue-500/20' 
                            : 'bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700'
                        }`}
                      >
                        <span className="text-lg block mb-1">{cat.icon}</span>
                        <span className="text-[9px] font-black uppercase tracking-tighter block leading-none">{cat.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {newCategory === 'language' ? (
                  <div className="space-y-4 p-6 bg-indigo-50 dark:bg-indigo-900/10 rounded-3xl border border-indigo-100 dark:border-indigo-800/50">
                    <div className="flex items-center gap-2 mb-2">
                       <Globe size={14} className="text-indigo-600" />
                       <span className="text-[10px] font-black uppercase tracking-widest text-indigo-600 font-extrabold">Linguistic Matrix Input</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-[9px] font-black text-indigo-400 uppercase tracking-widest ml-1">Local Term</label>
                        <input 
                          type="text"
                          value={langTerm}
                          onChange={(e) => {
                            setLangTerm(e.target.value);
                            setNewTitle(`Medical Translation: ${e.target.value}`);
                          }}
                          placeholder="e.g., Obulwadde"
                          className="w-full px-4 py-3 bg-white dark:bg-slate-800 border border-indigo-100 dark:border-indigo-900 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none transition-all dark:text-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[9px] font-black text-indigo-400 uppercase tracking-widest ml-1">Meaning / English</label>
                        <input 
                          type="text"
                          value={langMeaning}
                          onChange={(e) => {
                            setLangMeaning(e.target.value);
                            setNewContent(`Meaning: ${e.target.value}\nLocal Term: ${langTerm}\nCategory: Medical Translation`);
                          }}
                          placeholder="e.g., Sickness / Disease"
                          className="w-full px-4 py-3 bg-white dark:bg-slate-800 border border-indigo-100 dark:border-indigo-900 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none transition-all dark:text-white"
                        />
                      </div>
                    </div>
                    <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-indigo-50 dark:border-indigo-900/50">
                      <p className="text-[9px] font-medium text-slate-500 dark:text-slate-400 leading-relaxed italic">
                        "Your manual translation will be prioritized in the neural engine. This helps me learn regional nuances better."
                      </p>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.2em] ml-2">Topic Identity</label>
                      <input 
                        type="text"
                        value={newTitle}
                        onChange={(e) => setNewTitle(e.target.value)}
                        placeholder="e.g., Specialized Cardiology Markers"
                        className="w-full px-6 py-4 bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 rounded-2xl text-sm focus:ring-2 focus:ring-blue-500 outline-none transition-all dark:text-white"
                      />
                    </div>

                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.2em] ml-2">Neural Logic / Content</label>
                      <textarea 
                        value={newContent}
                        onChange={(e) => setNewContent(e.target.value)}
                        placeholder="Describe the medical dataset, protocol, or knowledge in detail..."
                        rows={6}
                        className="w-full px-6 py-4 bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 rounded-2xl text-sm focus:ring-2 focus:ring-blue-500 outline-none transition-all resize-none dark:text-white"
                      />
                    </div>
                  </>
                )}

                <div className="flex gap-4 pt-4">
                  <button 
                    type="button"
                    onClick={() => setShowForm(false)}
                    disabled={isSaving}
                    className="flex-1 px-8 py-4 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-2xl font-black uppercase tracking-widest hover:bg-slate-200 dark:hover:bg-slate-700 transition-all disabled:opacity-50"
                  >
                    Abort
                  </button>
                  <button 
                    type="submit"
                    disabled={isSaving}
                    className="flex-[2] px-8 py-4 bg-blue-600 text-white rounded-2xl font-black uppercase tracking-widest flex items-center justify-center gap-3 hover:bg-blue-700 hover:scale-[1.02] active:scale-95 transition-all shadow-xl shadow-blue-500/20 disabled:opacity-50 font-extrabold"
                  >
                    {isSaving ? (
                      <>
                        <DoctorianLoader className="w-4 h-4" />
                        Syncing...
                      </>
                    ) : (
                      <>
                        <Save size={20} />
                        Commit Node
                      </>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Global Success Toast */}
      <AnimatePresence>
        {successMsg && (
          <motion.div
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 50 }}
            className="fixed bottom-10 left-1/2 -translate-x-1/2 z-[110] px-6 py-3 bg-emerald-500 text-white rounded-2xl shadow-2xl flex items-center gap-3"
          >
            <CheckCircle2 size={20} />
            <span className="text-xs font-black uppercase tracking-widest font-extrabold">{successMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
