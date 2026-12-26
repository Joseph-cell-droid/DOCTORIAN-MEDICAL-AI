import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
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
  Bookmark,
  BookmarkCheck,
  ClipboardCheck,
  RotateCcw,
  Quote,
  FileCode2,
  ListChecks,
  Clock,
  Users
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import {
  UNIVERSITY_PAPERS,
  PAPER_CATEGORIES,
  formatPaperAsMarkdown,
  formatPaperAsBibtex,
  type PaperCategory,
  type UniversityPaper,
} from '../data/universityPapers';

interface DocumentationModalProps {
  isOpen: boolean;
  initialPaperId?: string;
  onClose: () => void;
  onStartSession?: () => void;
}

const ZOOM_OPTIONS = [90, 100, 115, 130, 145];
const BOOKMARKS_KEY = 'doctorian_doc_bookmarks_v1';
const CHECKLIST_KEY = 'doctorian_doc_checks_v1';
const RECENT_KEY = 'doctorian_doc_recent_v1';

function readJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJsonStorage(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota or private-mode failures
  }
}

function sanitizeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export const DocumentationModal: React.FC<DocumentationModalProps> = ({
  isOpen,
  initialPaperId,
  onClose,
  onStartSession,
}) => {
  const [selectedId, setSelectedId] = useState<string>(initialPaperId || UNIVERSITY_PAPERS[0].id);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'All' | 'Saved' | PaperCategory>('All');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [zoomPct, setZoomPct] = useState(100);
  const [fontStyle, setFontStyle] = useState<'serif' | 'sans'>('serif');
  const [viewMode, setViewMode] = useState<'paper' | 'summary' | 'checklist'>('paper');
  const [readProgress, setReadProgress] = useState(0);
  const [activeSecId, setActiveSecId] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<'apa' | 'ieee' | 'bibtex' | 'md' | null>(null);
  const [exportingPdf, setExportingPdf] = useState<false | 'single' | 'all'>(false);

  const [bookmarks, setBookmarks] = useState<string[]>(() =>
    typeof window !== 'undefined' ? readJsonStorage<string[]>(BOOKMARKS_KEY, []) : []
  );
  const [checklistState, setChecklistState] = useState<Record<string, number[]>>(() =>
    typeof window !== 'undefined' ? readJsonStorage<Record<string, number[]>>(CHECKLIST_KEY, {}) : {}
  );
  const [recentIds, setRecentIds] = useState<string[]>(() =>
    typeof window !== 'undefined' ? readJsonStorage<string[]>(RECENT_KEY, []) : []
  );

  const contentRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen && initialPaperId) {
      setSelectedId(initialPaperId);
      setReadProgress(0);
    }
  }, [isOpen, initialPaperId]);

  const activePaperIndex = Math.max(
    0,
    UNIVERSITY_PAPERS.findIndex((p) => p.id === selectedId)
  );
  const activePaper: UniversityPaper = UNIVERSITY_PAPERS[activePaperIndex] || UNIVERSITY_PAPERS[0];

  const handleSelectPaper = useCallback((id: string) => {
    setSelectedId(id);
    setSidebarOpen(false);
    setRecentIds((prev) => {
      const next = [id, ...prev.filter((item) => item !== id)].slice(0, 5);
      writeJsonStorage(RECENT_KEY, next);
      return next;
    });
    contentRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setRecentIds((prev) => {
      if (prev[0] === activePaper.id) return prev;
      const next = [activePaper.id, ...prev.filter((item) => item !== activePaper.id)].slice(0, 5);
      writeJsonStorage(RECENT_KEY, next);
      return next;
    });
  }, [isOpen, activePaper.id]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

      if (e.key === 'Escape') {
        if (sidebarOpen) {
          setSidebarOpen(false);
        } else {
          onClose();
        }
        return;
      }

      if (e.key === '/' && !isTyping) {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if (!isTyping && (e.key === '[' || e.key === 'ArrowLeft')) {
        if (activePaperIndex > 0) {
          handleSelectPaper(UNIVERSITY_PAPERS[activePaperIndex - 1].id);
        }
      } else if (!isTyping && (e.key === ']' || e.key === 'ArrowRight')) {
        if (activePaperIndex < UNIVERSITY_PAPERS.length - 1) {
          handleSelectPaper(UNIVERSITY_PAPERS[activePaperIndex + 1].id);
        }
      }
    };

    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose, sidebarOpen, activePaperIndex, handleSelectPaper]);

  const filteredPapers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return UNIVERSITY_PAPERS.filter((paper) => {
      if (selectedCategory === 'Saved' && !bookmarks.includes(paper.id)) return false;
      if (
        selectedCategory !== 'All' &&
        selectedCategory !== 'Saved' &&
        paper.category !== selectedCategory
      ) {
        return false;
      }
      if (!q) return true;
      const hay = [
        paper.paperCode,
        paper.title,
        paper.subtitle,
        paper.category,
        paper.status,
        paper.owner,
        paper.abstract,
        ...paper.audience,
        ...paper.keywords,
        ...paper.keyTakeaways,
        ...paper.operationalChecklist,
        ...paper.sections.flatMap((s) => [s.heading, ...s.paragraphs, ...(s.bullets || [])]),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [searchQuery, selectedCategory, bookmarks]);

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

    const containerTop = el.getBoundingClientRect().top;
    let current = activePaper.sections[0]?.id || '';
    for (const sec of activePaper.sections) {
      const node = document.getElementById(`doc-sec-${sec.id}`);
      if (node && node.getBoundingClientRect().top - containerTop <= 130) {
        current = sec.id;
      }
    }
    setActiveSecId(current);
  };

  const handleJumpSection = (secId: string) => {
    setSidebarOpen(false);
    setViewMode('paper');
    requestAnimationFrame(() => {
      const el = document.getElementById(`doc-sec-${secId}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const toggleBookmark = (paperId: string) => {
    setBookmarks((prev) => {
      const next = prev.includes(paperId) ? prev.filter((id) => id !== paperId) : [paperId, ...prev];
      writeJsonStorage(BOOKMARKS_KEY, next);
      return next;
    });
  };

  const toggleChecklistItem = (paperId: string, itemIdx: number) => {
    setChecklistState((prev) => {
      const current = prev[paperId] || [];
      const nextList = current.includes(itemIdx)
        ? current.filter((i) => i !== itemIdx)
        : [...current, itemIdx].sort((a, b) => a - b);
      const next = { ...prev, [paperId]: nextList };
      writeJsonStorage(CHECKLIST_KEY, next);
      return next;
    });
  };

  const resetChecklist = (paperId: string) => {
    setChecklistState((prev) => {
      const next = { ...prev, [paperId]: [] };
      writeJsonStorage(CHECKLIST_KEY, next);
      return next;
    });
  };

  const handleCopy = async (kind: 'apa' | 'ieee' | 'bibtex' | 'md') => {
    const payload =
      kind === 'apa'
        ? activePaper.citationApa
        : kind === 'ieee'
          ? activePaper.citationIeee
          : kind === 'bibtex'
            ? formatPaperAsBibtex(activePaper)
            : formatPaperAsMarkdown(activePaper);
    try {
      await navigator.clipboard.writeText(payload);
      setCopiedKey(kind);
      setTimeout(() => setCopiedKey((c) => (c === kind ? null : c)), 1800);
    } catch {
      // Fallback ignored on restricted clipboard contexts
    }
  };

  const handleDownloadMarkdown = (bundleAll = false) => {
    const content = bundleAll
      ? UNIVERSITY_PAPERS.map((p) => formatPaperAsMarkdown(p)).join('\n\n\n---\n\n\n')
      : formatPaperAsMarkdown(activePaper);
    const filename = bundleAll
      ? 'Doctorian-Medical-AI-Complete-Documentation-v3.5.0.md'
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

  const handleDownloadPdf = async (bundleAll = false) => {
    setExportingPdf(bundleAll ? 'all' : 'single');
    await new Promise((resolve) => setTimeout(resolve, 25));

    try {
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });
      const pageW = doc.internal.pageSize.getWidth();
      const pageH = doc.internal.pageSize.getHeight();
      const margin = 46;
      const footerSafe = 54;
      const maxW = pageW - margin * 2;
      let y = margin;
      let activeHeaderCode = bundleAll ? 'COMPLETE DOCUMENTATION MONOGRAPH' : activePaper.paperCode;

      const addPageWithHeader = () => {
        doc.addPage();
        y = margin + 12;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(100, 116, 139);
        doc.text(`Doctorian Medical AI v3.5.0  ·  ${activeHeaderCode}`, margin, 28);
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.5);
        doc.line(margin, 34, pageW - margin, 34);
      };

      const ensureSpace = (needed: number) => {
        if (y + needed > pageH - footerSafe) {
          addPageWithHeader();
        }
      };

      const writeWrapped = (
        text: string,
        fontSize: number,
        font: 'times' | 'helvetica' | 'courier' = 'times',
        style: 'normal' | 'bold' | 'italic' = 'normal',
        color: [number, number, number] = [30, 41, 59],
        lineGap = 1.42,
        indent = 0
      ) => {
        doc.setFont(font, style);
        doc.setFontSize(fontSize);
        doc.setTextColor(...color);
        const lines = doc.splitTextToSize(text, maxW - indent);
        const step = fontSize * lineGap;
        for (const line of lines) {
          ensureSpace(step + 2);
          doc.text(line, margin + indent, y);
          y += step;
        }
      };

      const drawCalloutBox = (
        label: string,
        bodyLines: string[],
        fill: [number, number, number],
        border: [number, number, number],
        accent: [number, number, number]
      ) => {
        const innerPad = 12;
        const innerW = maxW - innerPad * 2;
        doc.setFont('times', 'normal');
        doc.setFontSize(9.5);
        const wrappedChunks = bodyLines.map((line) => doc.splitTextToSize(line, innerW) as string[]);
        const totalLines = wrappedChunks.reduce((acc, c) => acc + c.length, 0);
        const boxH = 26 + totalLines * 13.5 + (wrappedChunks.length - 1) * 3 + 10;

        if (y + boxH > pageH - footerSafe && boxH < pageH - margin - footerSafe - 24) {
          addPageWithHeader();
        }

        const startY = y;
        doc.setFillColor(...fill);
        doc.setDrawColor(...border);
        doc.setLineWidth(0.7);
        doc.roundedRect(margin, startY, maxW, boxH, 4, 4, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(...accent);
        doc.text(label.toUpperCase(), margin + innerPad, startY + 15);

        let cy = startY + 30;
        doc.setFont('times', 'normal');
        doc.setFontSize(9.5);
        doc.setTextColor(30, 41, 59);
        for (const chunk of wrappedChunks) {
          for (const line of chunk) {
            if (cy > pageH - footerSafe) {
              addPageWithHeader();
              cy = y;
            }
            doc.text(line, margin + innerPad, cy);
            cy += 13.5;
          }
          cy += 3;
        }
        y = Math.max(startY + boxH + 12, cy + 8);
      };

      const drawPdfTable = (caption: string, headers: string[], rows: string[][]) => {
        ensureSpace(56);
        writeWrapped(caption, 9, 'helvetica', 'bold', [71, 85, 105], 1.3);
        y += 3;

        const colCount = Math.max(1, headers.length);
        const colW = maxW / colCount;
        const padX = 6;
        const padY = 5;
        const headerFont = 8;
        const cellFont = 7.7;

        const drawHeaderRow = () => {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(headerFont);
          const wrappedHeaders = headers.map(
            (h) => doc.splitTextToSize(h, colW - padX * 2) as string[]
          );
          const maxLines = Math.max(1, ...wrappedHeaders.map((c) => c.length));
          const rowH = maxLines * 10.5 + padY * 2;
          ensureSpace(rowH + 8);
          doc.setFillColor(15, 118, 110);
          doc.rect(margin, y, maxW, rowH, 'F');
          doc.setTextColor(255, 255, 255);
          wrappedHeaders.forEach((lines, ci) => {
            lines.forEach((line, li) => {
              doc.text(line, margin + ci * colW + padX, y + padY + 8 + li * 10.5);
            });
          });
          y += rowH;
        };

        drawHeaderRow();

        rows.forEach((row, ri) => {
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(cellFont);
          const wrappedCells = headers.map(
            (_, ci) => doc.splitTextToSize(String(row[ci] ?? ''), colW - padX * 2) as string[]
          );
          const maxLines = Math.max(1, ...wrappedCells.map((c) => c.length));
          const rowH = maxLines * 10.2 + padY * 2;

          if (y + rowH > pageH - footerSafe) {
            addPageWithHeader();
            drawHeaderRow();
          }

          if (ri % 2 === 1) {
            doc.setFillColor(248, 250, 252);
            doc.rect(margin, y, maxW, rowH, 'F');
          }
          doc.setDrawColor(203, 213, 225);
          doc.setLineWidth(0.5);
          doc.rect(margin, y, maxW, rowH, 'S');
          for (let ci = 1; ci < colCount; ci++) {
            doc.line(margin + ci * colW, y, margin + ci * colW, y + rowH);
          }

          doc.setTextColor(30, 41, 59);
          wrappedCells.forEach((lines, ci) => {
            lines.forEach((line, li) => {
              doc.text(line, margin + ci * colW + padX, y + padY + 8 + li * 10.2);
            });
          });
          y += rowH;
        });

        y += 12;
      };

      const papersToExport = bundleAll ? UNIVERSITY_PAPERS : [activePaper];

      if (bundleAll) {
        // Cover page
        doc.setFillColor(15, 23, 42);
        doc.rect(0, 0, pageW, 210, 'F');
        doc.setFillColor(13, 148, 136);
        doc.rect(0, 206, pageW, 6, 'F');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(94, 234, 212);
        doc.text('DOCTORIAN MEDICAL AI  ·  TECHNICAL & OPERATIONAL LIBRARY', margin, 82);

        doc.setFont('times', 'bold');
        doc.setFontSize(26);
        doc.setTextColor(255, 255, 255);
        doc.text('Complete Reference Monograph', margin, 122);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(12);
        doc.setTextColor(203, 213, 225);
        doc.text(
          'Architecture, Enterprise EHR, Security Baseline, Search, IoT, Governance & Clinic SOP',
          margin,
          152
        );
        doc.setFontSize(10);
        doc.text(`Platform Release v3.5.0  ·  December 2026  ·  EBRO Company Ltd`, margin, 178);

        y = 260;
        writeWrapped('CONTENTS', 11, 'helvetica', 'bold', [15, 118, 110], 1.4);
        y += 6;
        doc.setDrawColor(226, 232, 240);
        doc.line(margin, y, pageW - margin, y);
        y += 14;

        UNIVERSITY_PAPERS.forEach((paper) => {
          ensureSpace(34);
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(9);
          doc.setTextColor(15, 118, 110);
          doc.text(paper.paperCode, margin, y);
          doc.setFont('helvetica', 'normal');
          doc.setTextColor(100, 116, 139);
          doc.text(`${paper.category}  ·  ${paper.status}`, margin + 106, y);
          y += 12;
          writeWrapped(paper.title, 10, 'times', 'normal', [15, 23, 42], 1.32);
          y += 8;
        });

        addPageWithHeader();
      }

      papersToExport.forEach((paper, pIdx) => {
        activeHeaderCode = paper.paperCode;
        if (pIdx > 0) {
          addPageWithHeader();
        }

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(15, 118, 110);
        doc.text(`${paper.paperCode}  ·  ${paper.category.toUpperCase()}  ·  ${paper.status.toUpperCase()}`, margin, y);
        y += 18;

        writeWrapped(paper.title, 17.5, 'times', 'bold', [15, 23, 42], 1.24);
        y += 4;
        writeWrapped(paper.subtitle, 10.5, 'times', 'italic', [71, 85, 105], 1.35);
        y += 8;

        drawPdfTable(
          'Document Control Metadata',
          ['Field', 'Value'],
          [
            ['Authors', paper.authors.join('; ')],
            ['Document Owner', `${paper.owner} (${paper.reviewCycle} review)`],
            ['Affiliation', paper.affiliation],
            ['Version / Reviewed', `${paper.version} · ${paper.lastReviewed}`],
            ['Primary Audience', paper.audience.join(', ')]
          ]
        );

        drawCalloutBox(
          'Abstract',
          [paper.abstract, `Keywords: ${paper.keywords.join(', ')}`],
          [240, 253, 250],
          [153, 246, 228],
          [15, 118, 110]
        );

        if (paper.keyTakeaways.length > 0) {
          drawCalloutBox(
            'Key Takeaways',
            paper.keyTakeaways.map((t) => `• ${t}`),
            [248, 250, 252],
            [203, 213, 225],
            [51, 65, 85]
          );
        }

        for (const sec of paper.sections) {
          ensureSpace(34);
          writeWrapped(`${sec.number}  ${sec.heading}`, 12.5, 'times', 'bold', [15, 23, 42], 1.35);
          doc.setDrawColor(226, 232, 240);
          doc.line(margin, y - 4, pageW - margin, y - 4);
          y += 4;

          for (const para of sec.paragraphs) {
            writeWrapped(para, 10, 'times', 'normal', [30, 41, 59], 1.44);
            y += 5;
          }
          if (sec.bullets) {
            for (const b of sec.bullets) {
              writeWrapped(`•  ${b}`, 9.5, 'times', 'normal', [30, 41, 59], 1.38, 8);
              y += 2;
            }
            y += 4;
          }
          if (sec.codeOrFormula) {
            y += 3;
            doc.setFont('courier', 'normal');
            doc.setFontSize(8.2);
            const codeLines = doc.splitTextToSize(sec.codeOrFormula, maxW - 18) as string[];
            const blockH = codeLines.length * 11.5 + 16;
            ensureSpace(blockH + 6);
            doc.setFillColor(241, 245, 249);
            doc.setDrawColor(203, 213, 225);
            doc.roundedRect(margin, y, maxW, blockH, 3, 3, 'FD');
            doc.setTextColor(15, 23, 42);
            codeLines.forEach((cl, ci) => {
              doc.text(cl, margin + 9, y + 13 + ci * 11.5);
            });
            y += blockH + 10;
          }
          if (sec.table) {
            drawPdfTable(sec.table.caption, sec.table.headers, sec.table.rows);
          }
          y += 4;
        }

        if (paper.operationalChecklist.length > 0) {
          drawCalloutBox(
            'Operational Checklist (Print & Sign-Off)',
            paper.operationalChecklist.map((c) => `[  ]  ${c}`),
            [248, 250, 252],
            [203, 213, 225],
            [15, 118, 110]
          );
        }

        ensureSpace(40);
        writeWrapped('REFERENCES', 11, 'helvetica', 'bold', [15, 23, 42], 1.35);
        y += 3;
        paper.references.forEach((ref, i) => {
          writeWrapped(`[${i + 1}] ${ref}`, 9, 'times', 'normal', [51, 65, 85], 1.35, 6);
          y += 2;
        });
        y += 8;
        doc.setDrawColor(203, 213, 225);
        doc.line(margin, y, pageW - margin, y);
        y += 12;
        writeWrapped(`APA: ${paper.citationApa}`, 8.5, 'times', 'italic', [71, 85, 105], 1.32);
        writeWrapped(`IEEE: ${paper.citationIeee}`, 8.5, 'times', 'italic', [71, 85, 105], 1.32);
      });

      const totalPages = doc.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        doc.setDrawColor(226, 232, 240);
        doc.line(margin, pageH - 36, pageW - margin, pageH - 36);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.8);
        doc.setTextColor(100, 116, 139);
        doc.text('Doctorian Medical AI v3.5.0  ·  EBRO Company Ltd', margin, pageH - 22);
        doc.text(`Page ${i} of ${totalPages}`, pageW - margin, pageH - 22, { align: 'right' });
      }

      doc.save(
        bundleAll
          ? 'Doctorian-Medical-AI-Complete-Documentation-v3.5.0.pdf'
          : `${activePaper.paperCode}-${activePaper.id}.pdf`
      );
    } finally {
      setExportingPdf(false);
    }
  };

  const handlePrint = () => {
    const htmlBody = contentRef.current?.innerHTML || '';
    const safeTitle = sanitizeHtml(`${activePaper.paperCode} - ${activePaper.title}`);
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
        @page { size: A4; margin: 18mm 16mm; }
        body { font-family: Georgia, "Times New Roman", serif; color: #0f172a; max-width: 780px; margin: 0 auto; padding: 0; line-height: 1.62; font-size: 11pt; }
        h1 { font-size: 20pt; line-height: 1.24; color: #0f172a; margin: 0 0 8px; }
        h2 { font-size: 13.5pt; margin-top: 22px; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; color: #0f172a; page-break-after: avoid; }
        h3 { font-size: 10pt; font-family: system-ui, sans-serif; text-transform: uppercase; letter-spacing: 0.08em; color: #0f766e; }
        section, figure, pre, table { break-inside: avoid; }
        table { width: 100%; border-collapse: collapse; margin: 12px 0; font-family: system-ui, sans-serif; font-size: 8.5pt; }
        th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; vertical-align: top; }
        th { background: #0f766e; color: #ffffff; font-weight: 600; }
        pre { background: #f1f5f9; padding: 10px; font-size: 8.5pt; white-space: pre-wrap; border: 1px solid #cbd5e1; border-radius: 4px; }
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
        setTimeout(cleanup, 1200);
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
  const readingFontClass = fontStyle === 'serif' ? 'font-serif' : 'font-sans';
  const prevPaper = activePaperIndex > 0 ? UNIVERSITY_PAPERS[activePaperIndex - 1] : null;
  const nextPaper =
    activePaperIndex < UNIVERSITY_PAPERS.length - 1 ? UNIVERSITY_PAPERS[activePaperIndex + 1] : null;
  const isBookmarked = bookmarks.includes(activePaper.id);
  const checkedItems = checklistState[activePaper.id] || [];
  const totalChecks = activePaper.operationalChecklist.length;
  const completedChecks = checkedItems.filter((i) => i < totalChecks).length;

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Doctorian Documentation Library"
      className="fixed inset-0 z-[220] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-0 sm:p-4"
    >
      <div className="w-full h-full sm:h-[94vh] sm:max-w-[1460px] bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 sm:rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        {/* Clean Workplace Header */}
        <header className="relative px-3 sm:px-5 py-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-2 shrink-0">
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-[2px] bg-slate-100 dark:bg-slate-800"
          >
            <div
              className="h-full bg-teal-600 dark:bg-teal-400 transition-[width] duration-150"
              style={{ width: `${readProgress}%` }}
            />
          </div>

          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              aria-label="Toggle document index"
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
            >
              <Menu size={16} />
            </button>
            <div className="w-9 h-9 rounded-lg bg-teal-700 dark:bg-teal-600/25 text-white dark:text-teal-300 flex items-center justify-center shrink-0">
              <BookOpen size={18} />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-[15px] font-semibold leading-tight truncate text-slate-900 dark:text-white">
                Doctorian Documentation &amp; Quality Papers
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate font-mono tabular-nums">
                {activePaper.paperCode} · {activePaper.status} · {readProgress}% read
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* View Mode Toggle */}
            <div
              role="tablist"
              aria-label="Reading format"
              className="hidden md:inline-flex items-center p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-[11px] font-medium"
            >
              {(
                [
                  { id: 'paper', label: 'Full Paper' },
                  { id: 'summary', label: 'Brief' },
                  { id: 'checklist', label: `Checklist (${completedChecks}/${totalChecks})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={viewMode === tab.id}
                  onClick={() => setViewMode(tab.id)}
                  className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                    viewMode === tab.id
                      ? 'bg-white dark:bg-slate-950 text-teal-700 dark:text-teal-300 font-semibold shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Font Switcher */}
            <button
              type="button"
              onClick={() => setFontStyle((f) => (f === 'serif' ? 'sans' : 'serif'))}
              title={`Switch to ${fontStyle === 'serif' ? 'Sans-serif' : 'Serif'} typography`}
              className="hidden xl:inline-flex h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-medium items-center cursor-pointer"
            >
              <span className={fontStyle === 'serif' ? 'font-serif' : 'font-sans'}>
                {fontStyle === 'serif' ? 'Serif' : 'Sans'}
              </span>
            </button>

            {/* Zoom Controls */}
            <div className="hidden sm:inline-flex items-center border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 overflow-hidden">
              <button
                type="button"
                onClick={() => setZoomPct(ZOOM_OPTIONS[Math.max(0, zoomIdx - 1)])}
                disabled={zoomIdx <= 0}
                aria-label="Zoom out"
                className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-30 cursor-pointer"
              >
                <ZoomOut size={14} />
              </button>
              <span className="px-1.5 font-mono text-[11px] font-medium tabular-nums">
                {zoomPct}%
              </span>
              <button
                type="button"
                onClick={() => setZoomPct(ZOOM_OPTIONS[Math.min(ZOOM_OPTIONS.length - 1, zoomIdx + 1)])}
                disabled={zoomIdx >= ZOOM_OPTIONS.length - 1}
                aria-label="Zoom in"
                className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-30 cursor-pointer"
              >
                <ZoomIn size={14} />
              </button>
            </div>

            <button
              type="button"
              onClick={() => toggleBookmark(activePaper.id)}
              title={isBookmarked ? 'Remove bookmark' : 'Save paper to bookmarks'}
              aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark paper'}
              className={`h-8 w-8 rounded-lg border inline-flex items-center justify-center cursor-pointer transition-colors ${
                isBookmarked
                  ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
            >
              {isBookmarked ? <BookmarkCheck size={14} /> : <Bookmark size={14} />}
            </button>

            <button
              type="button"
              onClick={() => void handleDownloadPdf(false)}
              disabled={exportingPdf !== false}
              title="Download active paper as PDF"
              className="h-8 px-2.5 sm:px-3 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              <Download size={13} />
              <span className="hidden sm:inline">
                {exportingPdf === 'single' ? 'Building PDF…' : 'PDF'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleDownloadMarkdown(false)}
              title="Download active paper as Markdown"
              className="hidden sm:inline-flex h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-medium items-center gap-1.5 cursor-pointer"
            >
              <FileText size={13} />
              <span className="hidden md:inline">.md</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              title="Print active paper"
              className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 inline-flex items-center justify-center cursor-pointer"
            >
              <Printer size={14} />
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close documentation"
              className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 inline-flex items-center justify-center cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </header>

        {/* Body Layout */}
        <div className="flex-1 min-h-0 flex relative overflow-hidden">
          {/* Sidebar Index */}
          <aside
            className={`${
              sidebarOpen
                ? 'flex absolute inset-y-0 left-0 z-30 w-80 max-w-[90vw] shadow-2xl'
                : 'hidden lg:flex'
            } lg:relative lg:w-80 xl:w-[348px] flex-col border-r border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 shrink-0`}
          >
            <div className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="relative">
                <Search
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Search ${UNIVERSITY_PAPERS.length} papers... (/)`}
                  className="w-full h-9 pl-8 pr-7 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-teal-600"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>

              {/* Category Filter Strip */}
              <div className="flex flex-wrap gap-1">
                {(['All', 'Saved', ...PAPER_CATEGORIES.filter((c) => c !== 'All')] as const).map(
                  (cat) => {
                    const active = selectedCategory === cat;
                    const count =
                      cat === 'Saved'
                        ? bookmarks.length
                        : cat === 'All'
                          ? UNIVERSITY_PAPERS.length
                          : UNIVERSITY_PAPERS.filter((p) => p.category === cat).length;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSelectedCategory(cat)}
                        className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                          active
                            ? 'bg-teal-700 text-white'
                            : 'bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-teal-500/50'
                        }`}
                      >
                        {cat}
                        {cat === 'Saved' && count > 0 ? ` (${count})` : ''}
                      </button>
                    );
                  }
                )}
              </div>

              <button
                type="button"
                disabled={exportingPdf !== false}
                onClick={() => void handleDownloadPdf(true)}
                className="w-full py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <BookOpen size={13} />
                <span>
                  {exportingPdf === 'all' ? 'Building Monograph…' : 'Export Complete Monograph (PDF)'}
                </span>
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto p-2.5 space-y-1.5" aria-label="Paper index">
              {filteredPapers.length === 0 ? (
                <p className="text-xs text-slate-500 p-4 text-center">
                  {selectedCategory === 'Saved'
                    ? 'No bookmarked papers yet. Use the bookmark icon on any paper to save it here.'
                    : `No papers match "${searchQuery}".`}
                </p>
              ) : (
                filteredPapers.map((paper) => {
                  const isActive = paper.id === activePaper.id;
                  const saved = bookmarks.includes(paper.id);
                  const isRecent = recentIds.includes(paper.id) && !isActive;
                  return (
                    <div key={paper.id} className="space-y-1">
                      <button
                        type="button"
                        onClick={() => handleSelectPaper(paper.id)}
                        className={`w-full text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-white dark:bg-slate-950 border-teal-600/80 shadow-xs'
                            : 'bg-transparent border-transparent hover:bg-white/80 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[10.5px] font-mono tabular-nums">
                          <span className="font-semibold text-teal-700 dark:text-teal-400">
                            {paper.paperCode}
                          </span>
                          <span className="text-slate-400 flex items-center gap-1 font-sans">
                            {saved && <BookmarkCheck size={11} className="text-teal-600 dark:text-teal-400" />}
                            {paper.readMinutes} min
                          </span>
                        </div>
                        <p className="mt-1 text-xs font-semibold leading-snug text-slate-900 dark:text-white line-clamp-2">
                          {paper.title}
                        </p>
                        <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="truncate">{paper.category} · {paper.status}</span>
                          {isRecent && <span className="text-[10px] text-slate-400 shrink-0">Recent</span>}
                        </div>
                      </button>

                      {isActive && (
                        <ul className="pl-3 pr-1 pb-1.5 space-y-0.5 ml-3 border-l border-slate-200 dark:border-slate-700">
                          {paper.sections.map((sec) => {
                            const isSecActive = activeSecId === sec.id && viewMode !== 'checklist';
                            return (
                              <li key={sec.id}>
                                <button
                                  type="button"
                                  onClick={() => handleJumpSection(sec.id)}
                                  className={`w-full text-left px-2 py-1 rounded text-[11px] flex items-center gap-1 cursor-pointer transition-colors ${
                                    isSecActive
                                      ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 font-medium'
                                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                                  }`}
                                >
                                  <ChevronRight size={11} className="shrink-0 opacity-60" />
                                  <span className="truncate">
                                    {sec.number} {sec.heading}
                                  </span>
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

            <div className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <button
                type="button"
                onClick={() => handleDownloadMarkdown(true)}
                className="text-teal-700 dark:text-teal-400 hover:underline font-medium cursor-pointer"
              >
                Export All (.md)
              </button>
              <span className="tabular-nums">{UNIVERSITY_PAPERS.length} Documents</span>
            </div>
          </aside>

          {/* Main Reading Surface */}
          <div
            ref={contentRef}
            onScroll={handlePaperScroll}
            className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden bg-white dark:bg-slate-950 px-5 sm:px-10 lg:px-14 py-7 sm:py-10"
          >
            <article className="w-full max-w-[78ch] mx-auto space-y-8 break-words [overflow-wrap:anywhere]">
              {/* Mobile Mode Switcher */}
              <div className="flex md:hidden items-center gap-1 p-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs">
                {(
                  [
                    { id: 'paper', label: 'Full Paper' },
                    { id: 'summary', label: 'Brief' },
                    { id: 'checklist', label: `Checklist (${completedChecks}/${totalChecks})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setViewMode(tab.id)}
                    className={`flex-1 py-1.5 rounded-md font-medium cursor-pointer tabular-nums ${
                      viewMode === tab.id
                        ? 'bg-white dark:bg-slate-800 text-teal-700 dark:text-teal-300 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Institutional Header Block */}
              <header className="space-y-4 pb-6 border-b border-slate-200 dark:border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-teal-700 dark:text-teal-400">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span className="font-semibold">{activePaper.paperCode}</span>
                    <span className="text-slate-300 dark:text-slate-700">|</span>
                    <span className="text-slate-600 dark:text-slate-300 font-sans">
                      {activePaper.status}
                    </span>
                    <span className="text-slate-300 dark:text-slate-700">|</span>
                    <span className="text-slate-500 dark:text-slate-400 font-sans">
                      {activePaper.version}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopy('md')}
                    className="font-sans text-[11px] font-medium px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900 inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedKey === 'md' ? (
                      <>
                        <Check size={12} className="text-emerald-600" />
                        <span>Copied Markdown</span>
                      </>
                    ) : (
                      <>
                        <Copy size={12} />
                        <span>Copy .md</span>
                      </>
                    )}
                  </button>
                </div>

                <h1
                  className={`${readingFontClass} font-bold tracking-[-0.02em] text-slate-950 dark:text-white leading-[1.2]`}
                  style={{ fontSize: `${Math.round(28 * (zoomPct / 100))}px` }}
                >
                  {activePaper.title}
                </h1>

                <p
                  className={`${readingFontClass} text-slate-600 dark:text-slate-300 leading-relaxed`}
                  style={{ fontSize: `${Math.round(15.5 * (zoomPct / 100))}px` }}
                >
                  {activePaper.subtitle}
                </p>

                {/* Document Control Grid */}
                <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 text-xs">
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400 font-medium">Document Owner</dt>
                    <dd className="text-slate-900 dark:text-white font-medium mt-0.5">{activePaper.owner}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1">
                      <Clock size={11} />
                      <span>Review Cycle</span>
                    </dt>
                    <dd className="text-slate-900 dark:text-white font-medium mt-0.5">
                      {activePaper.reviewCycle} · {activePaper.lastReviewed}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400 font-medium">Reading Time</dt>
                    <dd className="text-slate-900 dark:text-white font-medium mt-0.5 tabular-nums">
                      {activePaper.readMinutes} min · {activePaper.sections.length} sections
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-slate-500 dark:text-slate-400 font-medium">Authors &amp; Affiliation</dt>
                    <dd className="text-slate-800 dark:text-slate-200 mt-0.5">
                      {activePaper.authors.join('; ')} — {activePaper.affiliation}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1">
                      <Users size={11} />
                      <span>Audience</span>
                    </dt>
                    <dd className="text-slate-800 dark:text-slate-200 mt-0.5">
                      {activePaper.audience.join(', ')}
                    </dd>
                  </div>
                </dl>
              </header>

              {/* Dedicated Checklist Mode */}
              {viewMode === 'checklist' ? (
                <section className="space-y-5">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-semibold text-slate-950 dark:text-white flex items-center gap-2">
                        <ClipboardCheck size={18} className="text-teal-700 dark:text-teal-400" />
                        <span>Operational Verification Checklist</span>
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Progress saves locally in this browser for shift handover and release sign-off.
                      </p>
                    </div>
                    {completedChecks > 0 && (
                      <button
                        type="button"
                        onClick={() => resetChecklist(activePaper.id)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw size={12} />
                        <span>Reset</span>
                      </button>
                    )}
                  </div>

                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-teal-600 dark:bg-teal-400 transition-[width] duration-200"
                      style={{
                        width: `${totalChecks > 0 ? Math.round((completedChecks / totalChecks) * 100) : 0}%`,
                      }}
                    />
                  </div>

                  <ul className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                    {activePaper.operationalChecklist.map((item, idx) => {
                      const done = checkedItems.includes(idx);
                      return (
                        <li key={idx}>
                          <label className="flex items-start gap-3 p-4 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-900/60 transition-colors">
                            <input
                              type="checkbox"
                              checked={done}
                              onChange={() => toggleChecklistItem(activePaper.id, idx)}
                              className="mt-0.5 h-4 w-4 accent-teal-700 rounded cursor-pointer shrink-0"
                            />
                            <span
                              className={`text-sm leading-relaxed ${
                                done
                                  ? 'line-through text-slate-400 dark:text-slate-500'
                                  : 'text-slate-800 dark:text-slate-200'
                              }`}
                            >
                              {item}
                            </span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ) : (
                <>
                  {/* Abstract */}
                  <section className="p-5 rounded-xl border border-teal-200/80 dark:border-teal-900/70 bg-teal-50/50 dark:bg-teal-950/20 space-y-2.5">
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-teal-800 dark:text-teal-300">
                      Abstract
                    </h2>
                    <p
                      className={`${readingFontClass} leading-[1.78] text-slate-800 dark:text-slate-200`}
                      style={{ fontSize: `${bodyFontPx}px` }}
                    >
                      {activePaper.abstract}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400 pt-1">
                      <strong className="text-slate-900 dark:text-white font-semibold">Keywords: </strong>
                      {activePaper.keywords.join(' · ')}
                    </p>
                  </section>

                  {/* Key Takeaways */}
                  {activePaper.keyTakeaways.length > 0 && (
                    <section className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 space-y-2.5">
                      <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                        Key Takeaways
                      </h2>
                      <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                        {activePaper.keyTakeaways.map((takeaway, idx) => (
                          <li key={idx} className="flex items-start gap-2.5">
                            <span className="mt-2 h-1.5 w-1.5 rounded-full bg-teal-600 dark:bg-teal-400 shrink-0" />
                            <span>{takeaway}</span>
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}

                  {/* Sections */}
                  {activePaper.sections.map((sec) => (
                    <section key={sec.id} id={`doc-sec-${sec.id}`} className="space-y-4 scroll-mt-6">
                      <h2
                        className={`${readingFontClass} font-bold text-slate-950 dark:text-white pb-1.5 border-b border-slate-200 dark:border-slate-800`}
                        style={{ fontSize: `${Math.round(20 * (zoomPct / 100))}px` }}
                      >
                        <span className="font-mono text-teal-700 dark:text-teal-400 mr-2 text-[0.82em] font-semibold">
                          {sec.number}
                        </span>
                        {sec.heading}
                      </h2>

                      {(viewMode === 'summary' ? sec.paragraphs.slice(0, 1) : sec.paragraphs).map(
                        (p, idx) => (
                          <p
                            key={idx}
                            className={`${readingFontClass} leading-[1.82] text-slate-800 dark:text-slate-200`}
                            style={{ fontSize: `${bodyFontPx}px` }}
                          >
                            {p}
                          </p>
                        )
                      )}

                      {sec.bullets && sec.bullets.length > 0 && (
                        <ul
                          className={`list-disc pl-6 space-y-2 text-slate-800 dark:text-slate-200 ${readingFontClass} leading-[1.72]`}
                          style={{ fontSize: `${Math.max(13.5, bodyFontPx - 0.5)}px` }}
                        >
                          {sec.bullets.map((b, idx) => (
                            <li key={idx}>{b}</li>
                          ))}
                        </ul>
                      )}

                      {sec.codeOrFormula && (
                        <pre className="w-full max-w-full overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100/90 dark:bg-slate-900 p-4 font-mono text-xs sm:text-[12.5px] text-slate-900 dark:text-slate-100 leading-relaxed">
                          {sec.codeOrFormula}
                        </pre>
                      )}

                      {sec.table && (
                        <figure className="space-y-2 my-4">
                          <figcaption className="text-xs font-medium text-slate-600 dark:text-slate-400">
                            {sec.table.caption}
                          </figcaption>
                          <div className="w-full max-w-full overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                            <table className="w-full text-left border-collapse text-xs sm:text-[13px]">
                              <thead>
                                <tr className="bg-slate-100 dark:bg-slate-800/90 text-slate-900 dark:text-white">
                                  {sec.table.headers.map((h) => (
                                    <th
                                      key={h}
                                      className="px-3 py-2.5 font-semibold border-b border-slate-200 dark:border-slate-700 whitespace-nowrap"
                                    >
                                      {h}
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody>
                                {sec.table.rows.map((row, ri) => (
                                  <tr
                                    key={ri}
                                    className="border-b border-slate-100 dark:border-slate-800 last:border-b-0 odd:bg-white even:bg-slate-50/70 dark:odd:bg-slate-950 dark:even:bg-slate-900/40"
                                  >
                                    {row.map((cell, ci) => (
                                      <td
                                        key={ci}
                                        className="px-3 py-2.5 align-top text-slate-700 dark:text-slate-200"
                                      >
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

                  {/* Inline Operational Checklist Preview */}
                  {activePaper.operationalChecklist.length > 0 && (
                    <section className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-xs font-semibold uppercase tracking-wider text-teal-800 dark:text-teal-300 flex items-center gap-1.5">
                          <ListChecks size={14} />
                          <span>Operational Checklist ({completedChecks}/{totalChecks})</span>
                        </h2>
                        <button
                          type="button"
                          onClick={() => setViewMode('checklist')}
                          className="text-[11px] font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                        >
                          Open focus view
                        </button>
                      </div>
                      <ul className="space-y-2 text-xs sm:text-sm">
                        {activePaper.operationalChecklist.map((item, idx) => {
                          const done = checkedItems.includes(idx);
                          return (
                            <li key={idx}>
                              <label className="flex items-start gap-2.5 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={done}
                                  onChange={() => toggleChecklistItem(activePaper.id, idx)}
                                  className="mt-0.5 h-4 w-4 accent-teal-700 rounded cursor-pointer shrink-0"
                                />
                                <span
                                  className={
                                    done
                                      ? 'line-through text-slate-400 dark:text-slate-500'
                                      : 'text-slate-700 dark:text-slate-200'
                                  }
                                >
                                  {item}
                                </span>
                              </label>
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  )}

                  {/* References */}
                  <section className="pt-6 border-t border-slate-200 dark:border-slate-800 space-y-3">
                    <h2
                      className={`${readingFontClass} font-bold text-slate-950 dark:text-white`}
                      style={{ fontSize: `${Math.round(18 * (zoomPct / 100))}px` }}
                    >
                      References
                    </h2>
                    <ol
                      className={`list-decimal pl-6 space-y-2 text-xs sm:text-[13.5px] ${readingFontClass} text-slate-700 dark:text-slate-300 leading-relaxed`}
                    >
                      {activePaper.references.map((ref, idx) => (
                        <li key={idx}>{ref}</li>
                      ))}
                    </ol>
                  </section>

                  {/* Citations */}
                  <section className="p-4 sm:p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 space-y-3">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <Quote size={13} />
                      <span>Cite This Document</span>
                    </h3>
                    <div className="space-y-2 text-xs">
                      <div className="flex items-start justify-between gap-3 p-3 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                        <p className="text-slate-700 dark:text-slate-300">
                          <strong className="text-slate-900 dark:text-white">APA: </strong>
                          {activePaper.citationApa}
                        </p>
                        <button
                          type="button"
                          onClick={() => void handleCopy('apa')}
                          className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-medium inline-flex items-center gap-1 shrink-0 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          {copiedKey === 'apa' ? <Check size={11} className="text-emerald-600" /> : <Copy size={11} />}
                          {copiedKey === 'apa' ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                      <div className="flex items-start justify-between gap-3 p-3 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                        <p className="text-slate-700 dark:text-slate-300">
                          <strong className="text-slate-900 dark:text-white">IEEE: </strong>
                          {activePaper.citationIeee}
                        </p>
                        <button
                          type="button"
                          onClick={() => void handleCopy('ieee')}
                          className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-medium inline-flex items-center gap-1 shrink-0 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          {copiedKey === 'ieee' ? <Check size={11} className="text-emerald-600" /> : <Copy size={11} />}
                          {copiedKey === 'ieee' ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                      <div className="flex items-start justify-between gap-3 p-3 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-slate-900 dark:text-white flex items-center gap-1 mb-1">
                            <FileCode2 size={12} />
                            <span>BibTeX</span>
                          </p>
                          <pre className="font-mono text-[11px] text-slate-600 dark:text-slate-300 overflow-x-auto whitespace-pre">
                            {formatPaperAsBibtex(activePaper)}
                          </pre>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleCopy('bibtex')}
                          className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-medium inline-flex items-center gap-1 shrink-0 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          {copiedKey === 'bibtex' ? <Check size={11} className="text-emerald-600" /> : <Copy size={11} />}
                          {copiedKey === 'bibtex' ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    </div>
                  </section>
                </>
              )}

              {/* Footer Navigation */}
              <footer className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={!prevPaper}
                    onClick={() => prevPaper && handleSelectPaper(prevPaper.id)}
                    className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-900"
                  >
                    <ChevronLeft size={14} />
                    <span>{prevPaper ? prevPaper.paperCode : 'First Document'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={!nextPaper}
                    onClick={() => nextPaper && handleSelectPaper(nextPaper.id)}
                    className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-900"
                  >
                    <span>{nextPaper ? nextPaper.paperCode : 'Final Document'}</span>
                    <ChevronRight size={14} />
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Doctorian Medical AI v3.5.0 · EBRO Company Ltd · Clinical Decision-Support Documentation
                  </div>
                  {onStartSession && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onStartSession();
                      }}
                      className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>Open Workspace</span>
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
