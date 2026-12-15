import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  X, ArrowLeft, Lock, ExternalLink, Volume2, VolumeX,
  Bookmark, BookmarkCheck, Sparkles, BookOpen, Copy, Check,
  Clock, CheckCircle2, Globe, Columns2, Quote, Link2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { api } from '../api';
import { speechEngine } from '../utils/speechEngine';
import { getAppLanguage, getLanguageFontProfile } from '../utils/translations';
import { DoctorianLoader } from './DoctorianLoader';
import type { UnifiedMedicalItem } from './ResearchEngine';
import cardiologyHeartImg from '../assets/images/cardiology_heart_vascular_1797072245971.jpg';
import pharmacologyRenalImg from '../assets/images/pharmacology_renal_receptor_1797072248698.jpg';
import infectiousPathogenImg from '../assets/images/infectious_pathogen_cell_1797072247321.jpg';
import genomicsCrisprImg from '../assets/images/genomics_crispr_helix_1797072248279.jpg';

export interface ViewerTargetArticle {
  id?: string;
  title: string;
  url: string;
  snippet?: string;
  journalOrSource?: string;
  publicationDate?: string;
  authorsOrOrganization?: string;
  specialty?: string;
  evidenceGrade?: string;
  keyTakeaway?: string;
  doctorActionStep?: string;
  doi?: string;
  pmid?: string;
  pharmaDetails?: UnifiedMedicalItem['pharmaDetails'];
  clinicalProtocol?: UnifiedMedicalItem['clinicalProtocol'];
}

interface LoadedReaderState {
  url: string;
  domain: string;
  title: string;
  description: string;
  headings: string[];
  paragraphs: string[];
  keyTakeaways: string[];
  relatedLinks: Array<{ title: string; url: string; domain: string }>;
  readMinutes: number;
  fetchMode: string;
}

interface InAppSearchViewerProps {
  isOpen: boolean;
  article: ViewerTargetArticle | null;
  isDarkMode: boolean;
  savedArticles: string[];
  onClose: () => void;
  onToggleBookmark: (title: string) => void;
  onPageLoadedForMonitor?: (entry: { title: string; url: string; domain: string; excerpt: string }) => void;
  onAskAiAboutPage: (pageContext: { title: string; url: string; excerpt: string }) => void;
}

export const InAppSearchViewerModal: React.FC<InAppSearchViewerProps> = ({
  isOpen,
  article,
  isDarkMode,
  savedArticles,
  onClose,
  onToggleBookmark,
  onPageLoadedForMonitor,
  onAskAiAboutPage
}) => {
  const [historyStack, setHistoryStack] = useState<ViewerTargetArticle[]>([]);
  const [currentTarget, setCurrentTarget] = useState<ViewerTargetArticle | null>(article);
  const [loading, setLoading] = useState(false);
  const [readerData, setReaderData] = useState<LoadedReaderState | null>(null);
  const [fontScale, setFontScale] = useState<'sm' | 'md' | 'lg'>('md');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  useEffect(() => {
    if (isOpen && article) {
      setHistoryStack([]);
      setCurrentTarget(article);
    } else if (!isOpen) {
      speechEngine.stopSpeaking();
      setIsSpeaking(false);
    }
  }, [isOpen, article]);

  const viewerIllustration = useMemo(() => {
    const text = `${currentTarget?.title || ''} ${currentTarget?.snippet || ''} ${currentTarget?.specialty || ''}`.toLowerCase();
    if (/\b(heart|cardio|hypertens|vascular|coronary|bp|arterial)\b/.test(text)) {
      return { src: cardiologyHeartImg, label: 'Microvascular Perfusion & Arterial Perfusion Matrix' };
    }
    if (/\b(renal|kidney|pharma|dose|dosing|kdigo|nephron)\b/.test(text)) {
      return { src: pharmacologyRenalImg, label: 'Nephron Receptor Architecture & Renal Clearance' };
    }
    if (/\b(gene|dna|crispr|genom|mutation|helix)\b/.test(text)) {
      return { src: genomicsCrisprImg, label: 'CRISPR Cas-9 Base Editing & Nucleotide Double Helix' };
    }
    return { src: infectiousPathogenImg, label: 'Cellular Host Immunity & Pathogen Defense' };
  }, [currentTarget]);

  useEffect(() => {
    if (!isOpen || !currentTarget?.url) return;
    let cancelled = false;

    const loadPage = async () => {
      setLoading(true);
      setReaderData(null);

      let domainFallback = 'web.reference';
      try {
        domainFallback = new URL(currentTarget.url).hostname;
      } catch {}

      try {
        const res = await api.ai.readUrl(
          currentTarget.url,
          currentTarget.title,
          currentTarget.snippet || ''
        );
        if (cancelled) return;
        const mergedParagraphs =
          res.paragraphs && res.paragraphs.length > 0
            ? res.paragraphs
            : currentTarget.snippet
            ? [currentTarget.snippet]
            : ['Article metadata loaded in-app.'];

        const loaded: LoadedReaderState = {
          url: res.url || currentTarget.url,
          domain: res.domain || domainFallback,
          title: res.title || currentTarget.title,
          description: res.description || currentTarget.snippet || '',
          headings: res.headings || [],
          paragraphs: mergedParagraphs,
          keyTakeaways:
            res.keyTakeaways && res.keyTakeaways.length > 0
              ? res.keyTakeaways
              : currentTarget.keyTakeaway
              ? [currentTarget.keyTakeaway]
              : [],
          relatedLinks: res.relatedLinks || [],
          readMinutes: res.readMinutes || 1,
          fetchMode: res.fetchMode || 'live-reader'
        };
        setReaderData(loaded);
        onPageLoadedForMonitor?.({
          title: loaded.title,
          url: loaded.url,
          domain: loaded.domain,
          excerpt: loaded.paragraphs.slice(0, 3).join(' ').slice(0, 600)
        });
      } catch {
        if (cancelled) return;
        const fallbackParagraphs = [
          currentTarget.snippet || '',
          currentTarget.keyTakeaway ? `Key Takeaway: ${currentTarget.keyTakeaway}` : '',
          currentTarget.doctorActionStep ? `Protocol Note: ${currentTarget.doctorActionStep}` : ''
        ].filter(Boolean);

        const loadedFallback: LoadedReaderState = {
          url: currentTarget.url,
          domain: domainFallback,
          title: currentTarget.title,
          description: currentTarget.snippet || '',
          headings: [],
          paragraphs: fallbackParagraphs.length > 0 ? fallbackParagraphs : ['Loaded from indexed reference summary.'],
          keyTakeaways: currentTarget.keyTakeaway ? [currentTarget.keyTakeaway] : [],
          relatedLinks: [],
          readMinutes: 1,
          fetchMode: 'indexed-summary'
        };
        setReaderData(loadedFallback);
        onPageLoadedForMonitor?.({
          title: loadedFallback.title,
          url: loadedFallback.url,
          domain: loadedFallback.domain,
          excerpt: loadedFallback.paragraphs.join(' ').slice(0, 600)
        });
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void loadPage();
    return () => {
      cancelled = true;
    };
  }, [isOpen, currentTarget, onPageLoadedForMonitor]);

  const navigateInAppToLink = (link: { title: string; url: string; domain: string }) => {
    if (currentTarget) {
      setHistoryStack((prev) => [...prev, currentTarget]);
    }
    setCurrentTarget({
      title: link.title,
      url: link.url,
      journalOrSource: link.domain,
      snippet: `Opening linked reference from ${link.domain} inside In-App Reader...`
    });
  };

  const handleBack = () => {
    if (historyStack.length === 0) return;
    const prev = historyStack[historyStack.length - 1];
    setHistoryStack((s) => s.slice(0, -1));
    setCurrentTarget(prev);
  };

  const handleSpeak = () => {
    if (isSpeaking) {
      speechEngine.stopSpeaking();
      setIsSpeaking(false);
      return;
    }
    const textToRead = [readerData?.title || currentTarget?.title || '', ...(readerData?.paragraphs || [])]
      .join('. ')
      .slice(0, 3500);
    if (!textToRead) return;
    setIsSpeaking(true);
    speechEngine.speak(textToRead, {
      lang: getLanguageFontProfile(getAppLanguage()).bcp47 || 'en-US',
      rate: 1.0,
      onEnd: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false)
    });
  };

  const copyCurrentUrl = async () => {
    const u = readerData?.url || currentTarget?.url;
    if (!u) return;
    try {
      await navigator.clipboard.writeText(u);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1800);
    } catch {}
  };

  const activeTitle = readerData?.title || currentTarget?.title || 'In-App Article Viewer';
  const activeUrl = readerData?.url || currentTarget?.url || '';
  const activeDomain = readerData?.domain || currentTarget?.journalOrSource || 'web.reference';
  const isBookmarked = savedArticles.includes(activeTitle) || (currentTarget?.title ? savedArticles.includes(currentTarget.title) : false);

  const fontSizeClass =
    fontScale === 'lg' ? 'text-base sm:text-[17px] leading-relaxed' : fontScale === 'sm' ? 'text-xs sm:text-[13px] leading-relaxed' : 'text-sm sm:text-[15px] leading-relaxed';

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && currentTarget && (
        <div
          className="fixed inset-0 z-[205] flex items-center justify-center p-2 sm:p-4 bg-slate-950/80 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="In-App Search Viewer"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.98 }}
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-4xl h-[90dvh] sm:h-[88dvh] rounded-3xl border shadow-2xl flex flex-col overflow-hidden ${
              isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            {/* Browser-Style Top Bar */}
            <div className={`px-3 sm:px-5 py-3 border-b flex items-center gap-2 shrink-0 ${
              isDarkMode ? 'bg-slate-950/85 border-slate-800' : 'bg-slate-50 border-slate-200'
            }`}>
              {historyStack.length > 0 && (
                <button
                  type="button"
                  onClick={handleBack}
                  title="Back to previous article"
                  className="p-2 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                >
                  <ArrowLeft size={17} />
                </button>
              )}

              <div className={`flex-1 min-w-0 px-3 py-1.5 rounded-full border flex items-center gap-2 text-xs ${
                isDarkMode ? 'bg-slate-900 border-slate-700 text-slate-300' : 'bg-white border-slate-300 text-slate-700'
              }`}>
                <Lock size={12} className="text-emerald-500 shrink-0" />
                <span className="font-bold text-slate-900 dark:text-white shrink-0 truncate max-w-[140px] sm:max-w-[200px]">
                  {activeDomain}
                </span>
                <span className="text-slate-400 truncate hidden sm:inline">· {activeUrl}</span>
              </div>

              <button
                type="button"
                onClick={() => void copyCurrentUrl()}
                title="Copy page link"
                className="p-2 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-300 cursor-pointer shrink-0"
              >
                {copiedUrl ? <Check size={16} className="text-emerald-500" /> : <Copy size={16} />}
              </button>

              {activeUrl && (
                <a
                  href={activeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Open external website in new browser tab"
                  className="hidden sm:inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:border-blue-500 shrink-0"
                >
                  <span>External</span>
                  <ExternalLink size={12} />
                </a>
              )}

              <button
                type="button"
                onClick={onClose}
                aria-label="Close In-App Viewer"
                className="p-2 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-300 cursor-pointer shrink-0"
              >
                <X size={18} />
              </button>
            </div>

            {/* Reader Utility Toolbar */}
            <div className={`px-3 sm:px-5 py-2 border-b flex flex-wrap items-center justify-between gap-2 text-xs shrink-0 ${
              isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-100'
            }`}>
              <div className="flex items-center gap-2 min-w-0">
                <span className="px-2.5 py-0.5 rounded-md bg-blue-500/10 text-blue-600 dark:text-blue-400 font-bold text-[11px] flex items-center gap-1">
                  <BookOpen size={12} />
                  <span>In-App Search Viewer</span>
                </span>
                {readerData && (
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <Clock size={11} />
                    <span>{readerData.readMinutes} min read</span>
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setFontScale((f) => (f === 'sm' ? 'md' : f === 'md' ? 'lg' : 'sm'))}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 font-bold cursor-pointer hover:border-blue-500"
                  title="Cycle reader text size"
                >
                  {fontScale === 'lg' ? 'A+' : fontScale === 'sm' ? 'A-' : 'A'}
                </button>

                <button
                  type="button"
                  onClick={handleSpeak}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 font-semibold flex items-center gap-1 cursor-pointer"
                >
                  {isSpeaking ? <VolumeX size={13} className="text-rose-500" /> : <Volume2 size={13} />}
                  <span>{isSpeaking ? 'Stop' : 'Listen'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleBookmark(activeTitle)}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 font-semibold flex items-center gap-1 cursor-pointer"
                >
                  {isBookmarked ? <BookmarkCheck size={13} className="text-blue-500" /> : <Bookmark size={13} />}
                  <span>{isBookmarked ? 'Saved' : 'Save'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onAskAiAboutPage({
                      title: activeTitle,
                      url: activeUrl,
                      excerpt: (readerData?.paragraphs || [currentTarget.snippet || '']).slice(0, 5).join('\n\n')
                    });
                  }}
                  className="px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Sparkles size={13} />
                  <span>Explain Deeply (AI)</span>
                </button>
              </div>
            </div>

            {/* Article Reader Body */}
            <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-5 sm:py-6 space-y-5 min-w-0">
              <div className="space-y-2 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-bold text-blue-600 dark:text-blue-400">{currentTarget.journalOrSource || activeDomain}</span>
                  {currentTarget.publicationDate && <span>· {currentTarget.publicationDate}</span>}
                  {currentTarget.evidenceGrade && <span>· {currentTarget.evidenceGrade}</span>}
                  {currentTarget.doi && <span>· DOI: {currentTarget.doi}</span>}
                </div>
                <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight leading-snug break-words [overflow-wrap:anywhere]">
                  {activeTitle}
                </h2>
                {currentTarget.authorsOrOrganization && (
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 break-words">
                    {currentTarget.authorsOrOrganization}
                  </p>
                )}
              </div>

              {loading ? (
                <div className="py-12 flex flex-col items-center justify-center space-y-3">
                  <DoctorianLoader size={26} label="Opening & digesting page inside app viewer" />
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Fetching live structured content from {activeDomain}...
                  </p>
                </div>
              ) : (
                <div className="space-y-5 min-w-0">
                  {/* Curated Key Takeaway or Doctor Action Step */}
                  {(currentTarget.keyTakeaway || currentTarget.doctorActionStep) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {currentTarget.keyTakeaway && (
                        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 space-y-1">
                          <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400">Key Takeaway</div>
                          <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed break-words">
                            {currentTarget.keyTakeaway}
                          </p>
                        </div>
                      )}
                      {currentTarget.doctorActionStep && (
                        <div className="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/20 space-y-1">
                          <div className="text-xs font-bold text-blue-700 dark:text-blue-400">Practical Action Step</div>
                          <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed break-words">
                            {currentTarget.doctorActionStep}
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Pharmacology Structured Table if present */}
                  {currentTarget.pharmaDetails && (
                    <div className={`p-4 rounded-2xl border space-y-2 text-xs ${
                      isDarkMode ? 'bg-slate-950/70 border-slate-800' : 'bg-slate-50 border-slate-200'
                    }`}>
                      <div className="font-bold text-sm">Clinical Dosing & Safety Matrix</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div><span className="font-bold">Adult Dose:</span> {currentTarget.pharmaDetails.standardAdultDose}</div>
                        <div><span className="font-bold">Pediatric Dose:</span> {currentTarget.pharmaDetails.pediatricDosing}</div>
                        <div><span className="font-bold">Renal Adjustment:</span> {currentTarget.pharmaDetails.renalDoseAdjustment}</div>
                        <div><span className="font-bold">Hepatic Note:</span> {currentTarget.pharmaDetails.hepaticAdjustment}</div>
                        <div className="sm:col-span-2"><span className="font-bold text-rose-500">Contraindications:</span> {currentTarget.pharmaDetails.contraindications}</div>
                      </div>
                    </div>
                  )}

                  {/* Extracted Headings Quick Outline */}
                  {readerData?.headings && readerData.headings.length > 0 && (
                    <div className={`p-3.5 rounded-2xl border space-y-2 ${
                      isDarkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'
                    }`}>
                      <div className="text-xs font-bold text-slate-600 dark:text-slate-300">Page Sections Outline</div>
                      <div className="flex flex-wrap gap-1.5">
                        {readerData.headings.map((h, i) => (
                          <span key={i} className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-medium">
                            {h}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Embedded 4K Clinical Reference Diagram */}
                  <figure className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950/90 shadow-md">
                    <div className="relative h-44 sm:h-52 w-full overflow-hidden">
                      <img
                        src={viewerIllustration.src}
                        alt={viewerIllustration.label}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                      <div className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-black/70 backdrop-blur-xs text-[10px] font-mono font-bold text-cyan-300 border border-cyan-400/30">
                        4K UHD Clinical Diagram
                      </div>
                      <div className="absolute bottom-2 left-3 right-3 text-white">
                        <div className="text-xs font-bold truncate">{viewerIllustration.label}</div>
                        <div className="text-[10px] text-slate-300 font-mono">
                          Source: Doctorian Peer-Reviewed Medical Atlas · {activeDomain}
                        </div>
                      </div>
                    </div>
                  </figure>

                  {/* Readable Paragraphs */}
                  <article className={`space-y-4 ${fontSizeClass} text-slate-800 dark:text-slate-200 min-w-0`}>
                    {(readerData?.paragraphs || []).map((para, idx) => (
                      <p key={idx} className="break-words [overflow-wrap:anywhere]">
                        {para}
                      </p>
                    ))}
                  </article>

                  {/* Highlighted Reader Takeaways */}
                  {readerData?.keyTakeaways && readerData.keyTakeaways.length > 0 && (
                    <div className={`p-4 rounded-2xl border space-y-2 ${
                      isDarkMode ? 'bg-slate-950/70 border-slate-800' : 'bg-blue-50/50 border-blue-100'
                    }`}>
                      <div className="text-xs font-bold flex items-center gap-1.5">
                        <CheckCircle2 size={14} className="text-emerald-500" />
                        <span>Digested Key Points</span>
                      </div>
                      <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                        {readerData.keyTakeaways.map((kt, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="text-blue-500 font-bold">•</span>
                            <span className="break-words [overflow-wrap:anywhere]">{kt}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Clickable Sub-Links That Also Stay Inside the In-App Viewer! */}
                  {readerData?.relatedLinks && readerData.relatedLinks.length > 0 && (
                    <div className={`p-4 rounded-2xl border space-y-2.5 ${
                      isDarkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'
                    }`}>
                      <div className="text-xs font-bold flex items-center gap-1.5">
                        <Link2 size={14} className="text-blue-500" />
                        <span>Linked References Inside Page (Open In-App)</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {readerData.relatedLinks.map((lnk) => (
                          <button
                            key={lnk.url}
                            type="button"
                            onClick={() => navigateInAppToLink(lnk)}
                            className={`p-2.5 rounded-xl border text-left hover:border-blue-500 transition-colors cursor-pointer min-w-0 ${
                              isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                            }`}
                          >
                            <div className="text-xs font-bold text-blue-600 dark:text-blue-400 truncate">{lnk.title}</div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate flex items-center gap-1 mt-0.5">
                              <Globe size={10} />
                              <span>{lnk.domain}</span>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};

/* ====================================================================== */
/* SIDE-BY-SIDE RESULT COMPARISON STUDIO MODAL (DRAWER FEATURE)           */
/* ====================================================================== */

interface ComparisonModalProps {
  isOpen: boolean;
  isDarkMode: boolean;
  items: UnifiedMedicalItem[];
  onClose: () => void;
  onAskAiCompare: (itemA: UnifiedMedicalItem, itemB: UnifiedMedicalItem) => void;
}

export const ComparisonStudioModal: React.FC<ComparisonModalProps> = ({
  isOpen,
  isDarkMode,
  items,
  onClose,
  onAskAiCompare
}) => {
  const [leftId, setLeftId] = useState<string>('');
  const [rightId, setRightId] = useState<string>('');

  useEffect(() => {
    if (isOpen && items.length >= 2) {
      setLeftId((prev) => (items.some((i) => i.id === prev) ? prev : items[0].id));
      setRightId((prev) => (items.some((i) => i.id === prev) ? prev : items[1].id));
    } else if (isOpen && items.length === 1) {
      setLeftId(items[0].id);
      setRightId(items[0].id);
    }
  }, [isOpen, items]);

  const leftItem = useMemo(() => items.find((i) => i.id === leftId) || items[0], [items, leftId]);
  const rightItem = useMemo(() => items.find((i) => i.id === rightId) || items[1] || items[0], [items, rightId]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[210] flex items-center justify-center p-3 sm:p-5 bg-slate-950/75 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-4xl max-h-[86dvh] overflow-y-auto rounded-3xl border p-4 sm:p-6 shadow-2xl space-y-4 ${
              isDarkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <Columns2 size={20} className="text-blue-600 dark:text-blue-400" />
                <div>
                  <h3 className="text-base sm:text-lg font-bold">Side-by-Side Study & Source Comparator</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Compare evidence grades, takeaways, and protocols</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 cursor-pointer"
                aria-label="Close comparator"
              >
                <X size={18} />
              </button>
            </div>

            {items.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">Run a search first to populate sources for side-by-side comparison.</p>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-slate-500 block mb-1">Source A</label>
                    <select
                      value={leftItem?.id || ''}
                      onChange={(e) => setLeftId(e.target.value)}
                      className={`w-full px-3 py-2 rounded-xl border text-xs font-semibold ${
                        isDarkMode ? 'bg-slate-950 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`}
                    >
                      {items.map((it) => (
                        <option key={it.id} value={it.id}>{it.title.slice(0, 70)}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-500 block mb-1">Source B</label>
                    <select
                      value={rightItem?.id || ''}
                      onChange={(e) => setRightId(e.target.value)}
                      className={`w-full px-3 py-2 rounded-xl border text-xs font-semibold ${
                        isDarkMode ? 'bg-slate-950 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`}
                    >
                      {items.map((it) => (
                        <option key={it.id} value={it.id}>{it.title.slice(0, 70)}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {leftItem && rightItem && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {[leftItem, rightItem].map((col, idx) => (
                      <div
                        key={`${col.id}-${idx}`}
                        className={`p-4 rounded-2xl border space-y-2.5 text-xs ${
                          isDarkMode ? 'bg-slate-950/70 border-slate-800' : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <div className="font-bold text-blue-600 dark:text-blue-400">
                          {idx === 0 ? 'Selection A' : 'Selection B'} · {col.journalOrSource}
                        </div>
                        <div className="text-sm font-bold leading-snug break-words">{col.title}</div>
                        <div className="text-[11px] text-slate-500">
                          {col.specialty} · {col.publicationDate} {col.evidenceGrade ? `· ${col.evidenceGrade}` : ''}
                        </div>
                        <p className="text-slate-700 dark:text-slate-300 leading-relaxed break-words">{col.snippet}</p>
                        {col.keyTakeaway && (
                          <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                            <span className="font-bold text-emerald-600 dark:text-emerald-400">Key Takeaway: </span>
                            {col.keyTakeaway}
                          </div>
                        )}
                        {col.doctorActionStep && (
                          <div className="p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/20">
                            <span className="font-bold text-blue-600 dark:text-blue-400">Action Protocol: </span>
                            {col.doctorActionStep}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {leftItem && rightItem && (
                  <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onAskAiCompare(leftItem, rightItem);
                      }}
                      className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles size={14} />
                      <span>Explain Differences Deeply with AI</span>
                    </button>
                  </div>
                )}
              </>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};

/* ====================================================================== */
/* CITATION & BIBLIOGRAPHY WORKBENCH MODAL (DRAWER FEATURE)               */
/* ====================================================================== */

interface CitationModalProps {
  isOpen: boolean;
  isDarkMode: boolean;
  items: UnifiedMedicalItem[];
  onClose: () => void;
}

export const CitationWorkbenchModal: React.FC<CitationModalProps> = ({
  isOpen,
  isDarkMode,
  items,
  onClose
}) => {
  const [format, setFormat] = useState<'apa' | 'vancouver' | 'bibtex'>('apa');
  const [copiedIdx, setCopiedIdx] = useState<string | null>(null);

  const formattedCitations = useMemo(() => {
    return items.slice(0, 12).map((item, idx) => {
      const year = item.publicationDate?.match(/\d{4}/)?.[0] || '2026';
      const author = item.authorsOrOrganization || item.journalOrSource || 'Research Group';
      const source = item.journalOrSource || 'Web Reference';
      const doiPart = item.doi ? ` https://doi.org/${item.doi}` : ` ${item.url}`;

      if (format === 'vancouver') {
        return `[${idx + 1}] ${author}. ${item.title}. ${source}. ${year}.${doiPart}`;
      }
      if (format === 'bibtex') {
        const key = `${source.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 10)}${year}_${idx + 1}`;
        return `@article{${key},\n  title={${item.title}},\n  author={${author}},\n  journal={${source}},\n  year={${year}},\n  url={${item.url}}${item.doi ? `,\n  doi={${item.doi}}` : ''}\n}`;
      }
      return `${author} (${year}). ${item.title}. ${source}.${doiPart}`;
    });
  }, [items, format]);

  const copyOne = async (key: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedIdx(key);
      setTimeout(() => setCopiedIdx(null), 1800);
    } catch {}
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[210] flex items-center justify-center p-3 sm:p-5 bg-slate-950/75 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-3xl max-h-[85dvh] overflow-y-auto rounded-3xl border p-4 sm:p-6 shadow-2xl space-y-4 ${
              isDarkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <Quote size={20} className="text-blue-600 dark:text-blue-400" />
                <div>
                  <h3 className="text-base sm:text-lg font-bold">Citation & Bibliography Workbench</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Ready-to-paste references for current search results</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 cursor-pointer"
                aria-label="Close citations workbench"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {[
                  { id: 'apa' as const, label: 'APA 7th' },
                  { id: 'vancouver' as const, label: 'Vancouver / PubMed' },
                  { id: 'bibtex' as const, label: 'BibTeX (.bib)' }
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFormat(f.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                      format === f.id
                        ? 'bg-blue-600 text-white'
                        : isDarkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => void copyOne('all', formattedCitations.join('\n\n'))}
                className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                {copiedIdx === 'all' ? <Check size={13} /> : <Copy size={13} />}
                <span>{copiedIdx === 'all' ? 'Copied All' : 'Copy All Citations'}</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {formattedCitations.map((cit, i) => (
                <div
                  key={i}
                  className={`p-3 rounded-2xl border flex items-start justify-between gap-3 text-xs ${
                    isDarkMode ? 'bg-slate-950/70 border-slate-800' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <pre className="whitespace-pre-wrap font-sans flex-1 min-w-0 break-words [overflow-wrap:anywhere]">{cit}</pre>
                  <button
                    type="button"
                    onClick={() => void copyOne(`cit-${i}`, cit)}
                    className="p-2 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
                    title="Copy citation"
                  >
                    {copiedIdx === `cit-${i}` ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                  </button>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};
