import React, { useState, useMemo, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  BookOpen,
  Search,
  Download,
  FileText,
  Printer,
  Copy,
  Check,
  ZoomIn,
  ZoomOut,
  ChevronRight,
  ChevronLeft,
  Menu,
  ArrowRight,
  GraduationCap,
  Quote
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import {
  UNIVERSITY_PAPERS,
  formatPaperAsMarkdown,
  type UniversityPaper,
} from '../data/universityPapers';

interface DocumentationModalProps {
  isOpen: boolean;
  initialPaperId?: string;
  onClose: () => void;
  onStartSession?: () => void;
}

const ZOOM_OPTIONS = [90, 100, 115, 130, 145];

export const DocumentationModal: React.FC<DocumentationModalProps> = ({
  isOpen,
  initialPaperId,
  onClose,
  onStartSession,
}) => {
  const [selectedId, setSelectedId] = useState<string>(initialPaperId || UNIVERSITY_PAPERS[0].id);
  const [searchQuery, setSearchQuery] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [zoomPct, setZoomPct] = useState(100);
  const [viewMode, setViewMode] = useState<'paper' | 'summary'>('paper');
  const [readProgress, setReadProgress] = useState(0);
  const [activeSecId, setActiveSecId] = useState<string>('');
  const [copiedCitation, setCopiedCitation] = useState<'apa' | 'ieee' | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen && initialPaperId) {
      setSelectedId(initialPaperId);
      setReadProgress(0);
    }
  }, [isOpen, initialPaperId]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  const filteredPapers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return UNIVERSITY_PAPERS;
    return UNIVERSITY_PAPERS.filter((paper) => {
      const hay = [
        paper.paperCode,
        paper.title,
        paper.subtitle,
        paper.category,
        paper.abstract,
        ...paper.keywords,
        ...paper.sections.flatMap((s) => [s.heading, ...s.paragraphs, ...(s.bullets || [])]),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [searchQuery]);

  const activePaperIndex = Math.max(
    0,
    UNIVERSITY_PAPERS.findIndex((p) => p.id === selectedId)
  );
  const activePaper: UniversityPaper = UNIVERSITY_PAPERS[activePaperIndex] || UNIVERSITY_PAPERS[0];

  useEffect(() => {
    setActiveSecId(activePaper.sections[0]?.id || '');
    setReadProgress(0);
    contentRef.current?.scrollTo({ top: 0 });
  }, [activePaper.id, activePaper.sections]);

  const handlePaperScroll = () => {
    const el = contentRef.current;
    if (!el) return;
    const maxScroll = Math.max(1, el.scrollHeight - el.clientHeight);
    setReadProgress(Math.min(100, Math.round((el.scrollTop / maxScroll) * 100)));

    let current = activePaper.sections[0]?.id || '';
    for (const sec of activePaper.sections) {
      const node = document.getElementById(`doc-sec-${sec.id}`);
      if (node && node.offsetTop - el.scrollTop <= 140) {
        current = sec.id;
      }
    }
    setActiveSecId(current);
  };

  const handleSelectPaper = (id: string) => {
    setSelectedId(id);
    setSidebarOpen(false);
    contentRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleJumpSection = (secId: string) => {
    setSidebarOpen(false);
    setViewMode('paper');
    requestAnimationFrame(() => {
      const el = document.getElementById(`doc-sec-${secId}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const handleCopyCitation = async (style: 'apa' | 'ieee') => {
    try {
      await navigator.clipboard.writeText(
        style === 'apa' ? activePaper.citationApa : activePaper.citationIeee
      );
      setCopiedCitation(style);
      setTimeout(() => setCopiedCitation((c) => (c === style ? null : c)), 1800);
    } catch {}
  };

  const handleDownloadMarkdown = (bundleAll = false) => {
    const content = bundleAll
      ? UNIVERSITY_PAPERS.map((p) => formatPaperAsMarkdown(p)).join('\n\n\n================================================================================\n\n\n')
      : formatPaperAsMarkdown(activePaper);
    const filename = bundleAll
      ? 'Doctorian-Medical-AI-Complete-University-Monograph-v3.5.0.md'
      : `${activePaper.paperCode}-${activePaper.id}.md`;
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPdf = (bundleAll = false) => {
    setExportingPdf(true);
    try {
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });
      const pageW = doc.internal.pageSize.getWidth();
      const pageH = doc.internal.pageSize.getHeight();
      const margin = 48;
      const maxW = pageW - margin * 2;
      let y = margin;

      const ensureSpace = (needed: number) => {
        if (y + needed > pageH - margin) {
          doc.addPage();
          y = margin;
        }
      };

      const writeWrapped = (text: string, fontSize: number, style: 'normal' | 'bold' | 'italic' = 'normal', color: [number, number, number] = [30, 41, 59], lineGap = 1.42) => {
        doc.setFont('times', style);
        doc.setFontSize(fontSize);
        doc.setTextColor(...color);
        const lines = doc.splitTextToSize(text, maxW);
        const step = fontSize * lineGap;
        for (const line of lines) {
          ensureSpace(step + 2);
          doc.text(line, margin, y);
          y += step;
        }
      };

      const papersToExport = bundleAll ? UNIVERSITY_PAPERS : [activePaper];
      papersToExport.forEach((paper, pIdx) => {
        if (pIdx > 0) {
          doc.addPage();
          y = margin;
        }

        // Paper Header Banner
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(29, 110, 245);
        doc.text(`${paper.paperCode}  |  ${paper.volumeIssue.toUpperCase()}`, margin, y);
        y += 18;

        writeWrapped(paper.title, 18, 'bold', [15, 23, 42], 1.25);
        y += 4;
        writeWrapped(paper.subtitle, 11, 'italic', [71, 85, 105], 1.35);
        y += 8;

        doc.setDrawColor(203, 213, 225);
        doc.line(margin, y, pageW - margin, y);
        y += 14;

        writeWrapped(`Authors: ${paper.authors.join('; ')}`, 9.5, 'normal', [51, 65, 85], 1.35);
        writeWrapped(`Affiliation: ${paper.affiliation}`, 9.5, 'normal', [51, 65, 85], 1.35);
        writeWrapped(`Date / Version: ${paper.publicationDate}  |  ${paper.version}`, 9.5, 'normal', [51, 65, 85], 1.35);
        writeWrapped(`Keywords: ${paper.keywords.join(', ')}`, 9.5, 'italic', [71, 85, 105], 1.35);
        y += 10;

        // Abstract Box
        writeWrapped('ABSTRACT', 10, 'bold', [15, 23, 42], 1.4);
        y += 2;
        writeWrapped(paper.abstract, 10, 'normal', [30, 41, 59], 1.42);
        y += 12;

        // Sections
        for (const sec of paper.sections) {
          ensureSpace(36);
          writeWrapped(`${sec.number}  ${sec.heading}`, 12.5, 'bold', [15, 23, 42], 1.35);
          y += 3;
          for (const para of sec.paragraphs) {
            writeWrapped(para, 10, 'normal', [30, 41, 59], 1.42);
            y += 5;
          }
          if (sec.bullets) {
            for (const b of sec.bullets) {
              writeWrapped(`•  ${b}`, 9.5, 'normal', [30, 41, 59], 1.38);
              y += 2;
            }
            y += 4;
          }
          if (sec.codeOrFormula) {
            y += 2;
            doc.setFont('courier', 'normal');
            doc.setFontSize(8.5);
            doc.setTextColor(15, 23, 42);
            const codeLines = doc.splitTextToSize(sec.codeOrFormula, maxW - 16);
            ensureSpace(codeLines.length * 12 + 12);
            doc.setFillColor(241, 245, 249);
            doc.rect(margin, y - 9, maxW, codeLines.length * 12 + 12, 'F');
            for (const cl of codeLines) {
              doc.text(cl, margin + 8, y + 2);
              y += 12;
            }
            y += 10;
          }
          if (sec.table) {
            ensureSpace(40);
            writeWrapped(sec.table.caption, 9, 'italic', [71, 85, 105], 1.3);
            y += 2;
            for (const row of sec.table.rows) {
              const rowTxt = sec.table.headers.map((h, i) => `${h}: ${row[i] || ''}`).join('  |  ');
              writeWrapped(`▪ ${rowTxt}`, 8.8, 'normal', [30, 41, 59], 1.35);
              y += 2;
            }
            y += 6;
          }
          y += 6;
        }

        // References
        ensureSpace(40);
        writeWrapped('REFERENCES', 11.5, 'bold', [15, 23, 42], 1.35);
        y += 3;
        paper.references.forEach((ref, i) => {
          writeWrapped(`[${i + 1}] ${ref}`, 9, 'normal', [51, 65, 85], 1.35);
          y += 2;
        });
        y += 8;
        doc.setDrawColor(203, 213, 225);
        doc.line(margin, y, pageW - margin, y);
        y += 12;
        writeWrapped(`APA: ${paper.citationApa}`, 8.5, 'italic', [71, 85, 105], 1.3);
        writeWrapped(`IEEE: ${paper.citationIeee}`, 8.5, 'italic', [71, 85, 105], 1.3);
      });

      const totalPages = doc.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        doc.text(
          `Doctorian Medical AI v3.5.0  ·  University Technical Documentation  ·  Page ${i} of ${totalPages}`,
          pageW / 2,
          pageH - 22,
          { align: 'center' }
        );
      }

      doc.save(
        bundleAll
          ? 'Doctorian-Medical-AI-Complete-Academic-Monograph.pdf'
          : `${activePaper.paperCode}-${activePaper.id}.pdf`
      );
    } finally {
      setExportingPdf(false);
    }
  };

  const handlePrint = () => {
    const htmlBody = contentRef.current?.innerHTML || '';
    const safeTitle = `${activePaper.paperCode} - ${activePaper.title}`
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const iframe = document.createElement('iframe');
    iframe.setAttribute('aria-hidden', 'true');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.srcdoc = `<!doctype html><html><head><meta charset="utf-8"><title>${safeTitle}</title>
      <style>
        body { font-family: Georgia, "Times New Roman", serif; color: #0f172a; max-width: 780px; margin: 32px auto; padding: 0 24px; line-height: 1.65; }
        h1 { font-size: 24px; line-height: 1.25; color: #0f172a; }
        h2 { font-size: 17px; margin-top: 26px; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; color: #0f172a; }
        table { width: 100%; border-collapse: collapse; margin: 14px 0; font-family: system-ui, sans-serif; font-size: 12px; }
        th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; vertical-align: top; }
        th { background: #f1f5f9; font-weight: 700; }
        pre { background: #f1f5f9; padding: 12px; font-size: 12px; overflow-x: auto; border: 1px solid #cbd5e1; }
        button { display: none !important; }
      </style></head><body>${htmlBody}</body></html>`;
    const cleanup = () => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    };
    iframe.onload = () => {
      try {
        const frameWin = iframe.contentWindow;
        if (!frameWin) {
          cleanup();
          window.print();
          return;
        }
        frameWin.focus();
        frameWin.print();
        setTimeout(cleanup, 1000);
      } catch {
        cleanup();
        window.print();
      }
    };
    document.body.appendChild(iframe);
  };

  if (!isOpen) return null;

  const zoomIdx = ZOOM_OPTIONS.indexOf(zoomPct);
  const bodyFontPx = Math.round(15.5 * (zoomPct / 100) * 10) / 10;
  const prevPaper = activePaperIndex > 0 ? UNIVERSITY_PAPERS[activePaperIndex - 1] : null;
  const nextPaper = activePaperIndex < UNIVERSITY_PAPERS.length - 1 ? UNIVERSITY_PAPERS[activePaperIndex + 1] : null;

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Doctorian University Documentation Library"
      className="fixed inset-0 z-[220] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-0 sm:p-4"
    >
      <div className="w-full h-full sm:h-[94vh] sm:max-w-[1440px] bg-white dark:bg-[#0b111e] text-slate-900 dark:text-slate-100 sm:rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        {/* Top Academic Toolbar */}
        <header className="relative px-3 sm:px-5 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1526] flex items-center justify-between gap-2 shrink-0">
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-[2px] bg-slate-200/60 dark:bg-slate-800"
          >
            <div
              className="h-full bg-[#1d6ef5] dark:bg-cyan-400 transition-[width] duration-150"
              style={{ width: `${readProgress}%` }}
            />
          </div>
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              aria-label="Toggle paper list"
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
            >
              <Menu size={16} />
            </button>
            <div className="w-9 h-9 rounded-lg bg-[#0b1f3a] dark:bg-sky-500/20 text-white dark:text-sky-300 flex items-center justify-center shrink-0">
              <GraduationCap size={19} />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold leading-tight truncate text-slate-900 dark:text-white">
                Doctorian Academic &amp; Technical Papers
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate font-mono tabular-nums">
                {activePaper.paperCode} · {UNIVERSITY_PAPERS.length} Papers · {readProgress}% read
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Paper View Mode Toggle */}
            <div
              role="tablist"
              aria-label="Document reading format"
              className="hidden md:inline-flex items-center p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-semibold"
            >
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'paper'}
                onClick={() => setViewMode('paper')}
                className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                  viewMode === 'paper'
                    ? 'bg-[#0b1f3a] dark:bg-cyan-400 text-white dark:text-slate-950'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                Full Paper
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'summary'}
                onClick={() => setViewMode('summary')}
                className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                  viewMode === 'summary'
                    ? 'bg-[#0b1f3a] dark:bg-cyan-400 text-white dark:text-slate-950'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                Executive Brief
              </button>
            </div>

            {/* Zoom Controls */}
            <div className="hidden sm:inline-flex items-center border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 overflow-hidden">
              <button
                type="button"
                onClick={() => setZoomPct(ZOOM_OPTIONS[Math.max(0, zoomIdx - 1)])}
                disabled={zoomIdx <= 0}
                aria-label="Zoom out paper"
                className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
              >
                <ZoomOut size={14} />
              </button>
              <span className="px-1.5 font-mono text-[11px] font-semibold tabular-nums">
                {zoomPct}%
              </span>
              <button
                type="button"
                onClick={() => setZoomPct(ZOOM_OPTIONS[Math.min(ZOOM_OPTIONS.length - 1, zoomIdx + 1)])}
                disabled={zoomIdx >= ZOOM_OPTIONS.length - 1}
                aria-label="Zoom in paper"
                className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
              >
                <ZoomIn size={14} />
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleDownloadPdf(false)}
              disabled={exportingPdf}
              title="Download active paper as PDF"
              className="h-8 px-2.5 sm:px-3 rounded-lg bg-[#1d6ef5] hover:bg-[#1759c8] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Download size={13} />
              <span className="hidden sm:inline">{exportingPdf ? 'Building PDF…' : 'PDF'}</span>
            </button>

            <button
              type="button"
              onClick={() => handleDownloadMarkdown(false)}
              title="Download active paper as Markdown"
              className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FileText size={13} />
              <span className="hidden md:inline">.MD</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              title="Print active paper"
              className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center cursor-pointer"
            >
              <Printer size={14} />
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close documentation"
              className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-300 inline-flex items-center justify-center cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </header>

        {/* Body Layout */}
        <div className="flex-1 min-h-0 flex relative overflow-hidden">
          {/* Sidebar: Paper Index & Full Monograph Download */}
          <aside
            className={`${
              sidebarOpen ? 'flex absolute inset-y-0 left-0 z-30 w-80 max-w-[88vw] shadow-2xl' : 'hidden lg:flex'
            } lg:relative lg:w-80 xl:w-[340px] flex-col border-r border-slate-200 dark:border-slate-800 bg-slate-50/95 dark:bg-[#0a1222] shrink-0`}
          >
            <div className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-2">
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search all 6 papers..."
                  className="w-full h-9 pl-8 pr-7 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-[#1d6ef5]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => handleDownloadPdf(true)}
                className="w-full py-2 px-3 rounded-lg bg-[#0b1f3a] hover:bg-[#14325c] dark:bg-sky-600 dark:hover:bg-sky-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <BookOpen size={13} />
                <span>Download Complete Monograph (PDF)</span>
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
              {filteredPapers.length === 0 ? (
                <p className="text-xs text-slate-500 p-3 text-center">No papers match "{searchQuery}".</p>
              ) : (
                filteredPapers.map((paper) => {
                  const isActive = paper.id === activePaper.id;
                  return (
                    <div key={paper.id} className="space-y-1">
                      <button
                        type="button"
                        onClick={() => handleSelectPaper(paper.id)}
                        className={`w-full text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-white dark:bg-[#101e36] border-[#1d6ef5] shadow-sm'
                            : 'bg-transparent border-transparent hover:bg-white/70 dark:hover:bg-white/[0.04]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[10.5px] font-mono font-semibold text-[#1d6ef5] dark:text-sky-400">
                          <span>{paper.paperCode}</span>
                          <span className="text-slate-400 font-sans font-normal">{paper.readMinutes} min</span>
                        </div>
                        <p className="mt-1 text-xs font-bold leading-snug text-slate-900 dark:text-white line-clamp-2">
                          {paper.title}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          {paper.category}
                        </p>
                      </button>

                      {isActive && (
                        <ul className="pl-3 pr-1 pb-1.5 space-y-0.5 ml-3 border-l border-slate-200 dark:border-slate-700">
                          {paper.sections.map((sec) => {
                            const isSecActive = activeSecId === sec.id;
                            return (
                              <li key={sec.id}>
                                <button
                                  type="button"
                                  onClick={() => handleJumpSection(sec.id)}
                                  className={`w-full text-left px-2 py-1 rounded text-[11px] flex items-center gap-1 cursor-pointer transition-colors ${
                                    isSecActive
                                      ? 'bg-sky-50 dark:bg-sky-900/35 text-[#1d6ef5] dark:text-cyan-300 font-semibold'
                                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/[0.07]'
                                  }`}
                                >
                                  <ChevronRight size={11} className="shrink-0 opacity-70" />
                                  <span className="truncate">{sec.number} {sec.heading}</span>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  );
                })
              )}
            </nav>

            <div className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
              <button
                type="button"
                onClick={() => handleDownloadMarkdown(true)}
                className="text-[#1d6ef5] dark:text-sky-400 hover:underline font-medium cursor-pointer"
              >
                Export All (.md)
              </button>
              <span>EBRO Company Ltd</span>
            </div>
          </aside>

          {/* Main Publication Reading Surface */}
          <div
            ref={contentRef}
            onScroll={handlePaperScroll}
            className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden bg-white dark:bg-[#0b111e] px-5 sm:px-10 lg:px-14 py-8 sm:py-10"
          >
            <article className="w-full max-w-[78ch] mx-auto space-y-8 break-words [overflow-wrap:anywhere]">
              {/* Journal Header Block */}
              <header className="space-y-4 pb-6 border-b-2 border-slate-900/15 dark:border-white/15">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono font-semibold tracking-wide text-[#1d6ef5] dark:text-sky-400 uppercase">
                  <span>{activePaper.paperCode}</span>
                  <span className="text-slate-400">·</span>
                  <span>{activePaper.volumeIssue}</span>
                  <span className="text-slate-400">·</span>
                  <span>{activePaper.version}</span>
                </div>

                <h1
                  className="font-serif font-bold tracking-[-0.015em] text-slate-950 dark:text-white leading-tight"
                  style={{ fontSize: `${Math.round(30 * (zoomPct / 100))}px` }}
                >
                  {activePaper.title}
                </h1>

                <p
                  className="font-serif italic text-slate-600 dark:text-slate-300 leading-relaxed"
                  style={{ fontSize: `${Math.round(16 * (zoomPct / 100))}px` }}
                >
                  {activePaper.subtitle}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-900/60 p-3.5 rounded-lg border border-slate-200 dark:border-slate-800">
                  <div>
                    <span className="font-semibold text-slate-900 dark:text-white">Authors: </span>
                    {activePaper.authors.join('; ')}
                  </div>
                  <div>
                    <span className="font-semibold text-slate-900 dark:text-white">Date: </span>
                    {activePaper.publicationDate} ({activePaper.readMinutes} min read)
                  </div>
                  <div className="sm:col-span-2">
                    <span className="font-semibold text-slate-900 dark:text-white">Affiliation: </span>
                    {activePaper.affiliation}
                  </div>
                </div>
              </header>

              {/* Formal Abstract */}
              <section className="p-5 rounded-xl border border-blue-200/80 dark:border-sky-800/50 bg-blue-50/50 dark:bg-sky-950/25 space-y-2.5">
                <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-[#1d6ef5] dark:text-sky-400">
                  Abstract
                </h2>
                <p
                  className="font-serif leading-[1.78] text-slate-800 dark:text-slate-200"
                  style={{ fontSize: `${bodyFontPx}px` }}
                >
                  {activePaper.abstract}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 pt-1">
                  <strong className="text-slate-900 dark:text-white">Keywords: </strong>
                  {activePaper.keywords.join(' · ')}
                </p>
              </section>

              {/* Numbered Academic Sections */}
              {activePaper.sections.map((sec) => (
                <section key={sec.id} id={`doc-sec-${sec.id}`} className="space-y-4 scroll-mt-6">
                  <h2
                    className="font-serif font-bold text-slate-950 dark:text-white pb-1.5 border-b border-slate-200 dark:border-slate-800"
                    style={{ fontSize: `${Math.round(21 * (zoomPct / 100))}px` }}
                  >
                    <span className="font-mono text-[#1d6ef5] dark:text-sky-400 mr-2 text-[0.85em]">
                      {sec.number}
                    </span>
                    {sec.heading}
                  </h2>

                  {(viewMode === 'summary' ? sec.paragraphs.slice(0, 1) : sec.paragraphs).map((p, idx) => (
                    <p
                      key={idx}
                      className="font-serif leading-[1.82] text-slate-800 dark:text-slate-200"
                      style={{ fontSize: `${bodyFontPx}px` }}
                    >
                      {p}
                    </p>
                  ))}

                  {sec.bullets && sec.bullets.length > 0 && (
                    <ul
                      className="list-disc pl-6 space-y-2 text-slate-800 dark:text-slate-200 font-serif leading-[1.72]"
                      style={{ fontSize: `${Math.max(13.5, bodyFontPx - 0.5)}px` }}
                    >
                      {sec.bullets.map((b, idx) => (
                        <li key={idx}>{b}</li>
                      ))}
                    </ul>
                  )}

                  {sec.codeOrFormula && (
                    <pre className="w-full max-w-full overflow-x-auto rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 p-4 font-mono text-xs sm:text-[13px] text-slate-900 dark:text-slate-100 leading-relaxed">
                      {sec.codeOrFormula}
                    </pre>
                  )}

                  {sec.table && (
                    <figure className="space-y-2 my-4">
                      <figcaption className="text-xs font-serif italic text-slate-600 dark:text-slate-400">
                        {sec.table.caption}
                      </figcaption>
                      <div className="w-full max-w-full overflow-x-auto rounded-lg border border-slate-300 dark:border-slate-700">
                        <table className="w-full text-left border-collapse text-xs sm:text-[13px]">
                          <thead>
                            <tr className="bg-slate-100 dark:bg-slate-800/90 text-slate-900 dark:text-white">
                              {sec.table.headers.map((h) => (
                                <th key={h} className="px-3 py-2.5 font-bold border-b border-slate-300 dark:border-slate-700 whitespace-nowrap">
                                  {h}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {sec.table.rows.map((row, ri) => (
                              <tr key={ri} className="border-b border-slate-200 dark:border-slate-800 last:border-b-0 odd:bg-white even:bg-slate-50/70 dark:odd:bg-[#0b111e] dark:even:bg-slate-900/40">
                                {row.map((cell, ci) => (
                                  <td key={ci} className="px-3 py-2.5 align-top text-slate-700 dark:text-slate-200">
                                    {cell}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </figure>
                  )}
                </section>
              ))}

              {/* References Section */}
              <section className="pt-6 border-t-2 border-slate-900/15 dark:border-white/15 space-y-3">
                <h2
                  className="font-serif font-bold text-slate-950 dark:text-white"
                  style={{ fontSize: `${Math.round(19 * (zoomPct / 100))}px` }}
                >
                  References
                </h2>
                <ol className="list-decimal pl-6 space-y-2 text-xs sm:text-[13.5px] font-serif text-slate-700 dark:text-slate-300 leading-relaxed">
                  {activePaper.references.map((ref, idx) => (
                    <li key={idx}>{ref}</li>
                  ))}
                </ol>
              </section>

              {/* Citations & Quick Actions */}
              <section className="p-4 sm:p-5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <Quote size={13} />
                  <span>Cite This Paper</span>
                </h3>
                <div className="space-y-2 text-xs">
                  <div className="flex items-start justify-between gap-3 p-2.5 rounded bg-white dark:bg-[#0b111e] border border-slate-200 dark:border-slate-800">
                    <p className="text-slate-700 dark:text-slate-300">
                      <strong className="text-slate-900 dark:text-white">APA: </strong>
                      {activePaper.citationApa}
                    </p>
                    <button
                      type="button"
                      onClick={() => void handleCopyCitation('apa')}
                      className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      {copiedCitation === 'apa' ? <Check size={11} className="text-emerald-500" /> : <Copy size={11} />}
                      {copiedCitation === 'apa' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <div className="flex items-start justify-between gap-3 p-2.5 rounded bg-white dark:bg-[#0b111e] border border-slate-200 dark:border-slate-800">
                    <p className="text-slate-700 dark:text-slate-300">
                      <strong className="text-slate-900 dark:text-white">IEEE: </strong>
                      {activePaper.citationIeee}
                    </p>
                    <button
                      type="button"
                      onClick={() => void handleCopyCitation('ieee')}
                      className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      {copiedCitation === 'ieee' ? <Check size={11} className="text-emerald-500" /> : <Copy size={11} />}
                      {copiedCitation === 'ieee' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>
              </section>

              {/* Paper Navigation Footer */}
              <footer className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={!prevPaper}
                    onClick={() => prevPaper && handleSelectPaper(prevPaper.id)}
                    className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <ChevronLeft size={14} />
                    <span>{prevPaper ? prevPaper.paperCode : 'First Paper'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={!nextPaper}
                    onClick={() => nextPaper && handleSelectPaper(nextPaper.id)}
                    className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <span>{nextPaper ? nextPaper.paperCode : 'Final Paper'}</span>
                    <ChevronRight size={14} />
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-slate-500">
                    Doctorian Medical AI v3.5.0 · Educational &amp; Clinical Decision-Support Documentation
                  </div>
                  {onStartSession && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onStartSession();
                      }}
                      className="px-4 py-2 rounded-lg bg-[#1d6ef5] hover:bg-[#1759c8] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>Initialize Session</span>
                      <ArrowRight size={13} />
                    </button>
                  )}
                </div>
              </footer>
            </article>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};
