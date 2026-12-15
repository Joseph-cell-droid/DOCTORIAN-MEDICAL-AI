import React, { useState, useEffect } from 'react';
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Maximize2,
  Sparkles,
  Layers,
  ScanEye,
  Eye,
  Monitor,
  Compass
} from 'lucide-react';
import {
  CLINICAL_ATLAS_CATALOG,
  type CuratedClinicalIllustration
} from '../utils/clinicalIllustrationAssets';

interface SearchVisualStage4KProps {
  primaryIllustration: CuratedClinicalIllustration;
  topicLabel: string;
  isDarkMode: boolean;
  onOpenLightbox: (img: CuratedClinicalIllustration) => void;
  onAskAiVisual: (img: CuratedClinicalIllustration) => void;
  onOpenFullAtlas: () => void;
}

type VisionRenderMode = 'hdr_4k' | 'spectral_scan' | 'natural';

export const SearchVisualStage4K: React.FC<SearchVisualStage4KProps> = ({
  primaryIllustration,
  topicLabel,
  isDarkMode,
  onOpenLightbox,
  onAskAiVisual,
  onOpenFullAtlas
}) => {
  const [selectedAsset, setSelectedAsset] = useState<CuratedClinicalIllustration>(primaryIllustration);
  const [visionMode, setVisionMode] = useState<VisionRenderMode>('hdr_4k');
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragOrigin, setDragOrigin] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [showHudOverlay, setShowHudOverlay] = useState(true);

  useEffect(() => {
    setSelectedAsset(primaryIllustration);
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, [primaryIllustration.domain, primaryIllustration.src]);

  const atlasList = Object.values(CLINICAL_ATLAS_CATALOG);

  const imageFilterStyle: React.CSSProperties =
    visionMode === 'hdr_4k'
      ? {
          filter: 'contrast(1.12) saturate(1.18) brightness(1.04)',
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transition: isDragging ? 'none' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1), filter 220ms ease'
        }
      : visionMode === 'spectral_scan'
      ? {
          filter: 'contrast(1.24) saturate(0.92) brightness(1.06) hue-rotate(-10deg)',
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transition: isDragging ? 'none' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1), filter 220ms ease'
        }
      : {
          filter: 'none',
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transition: isDragging ? 'none' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1), filter 220ms ease'
        };

  const resetViewport = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (zoom <= 1) return;
    setIsDragging(true);
    setDragOrigin({ x: e.clientX - pan.x, y: e.clientY - pan.y });
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || zoom <= 1) return;
    const maxOffset = (zoom - 1) * 140;
    const nextX = Math.max(-maxOffset, Math.min(maxOffset, e.clientX - dragOrigin.x));
    const nextY = Math.max(-maxOffset, Math.min(maxOffset, e.clientY - dragOrigin.y));
    setPan({ x: nextX, y: nextY });
  };

  const handlePointerUp = () => {
    setIsDragging(false);
  };

  return (
    <section
      aria-label="Next-Gen 4K Clinical Visual Stage"
      className={`w-full rounded-[28px] border overflow-hidden shadow-xl transition-colors ${
        isDarkMode
          ? 'bg-[#071124]/95 border-cyan-500/25 shadow-[0_22px_54px_-16px_rgba(6,182,212,0.22)]'
          : 'bg-white/98 border-sky-200/80 shadow-[0_20px_50px_-16px_rgba(14,116,244,0.16)]'
      }`}
    >
      {/* Top Optical Control Bar */}
      <div
        className={`px-4 sm:px-6 py-3.5 border-b flex flex-wrap items-center justify-between gap-3 ${
          isDarkMode ? 'border-slate-800/90 bg-[#0b1830]' : 'border-slate-200/80 bg-slate-50/80'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 text-white flex items-center justify-center shadow-md shadow-cyan-500/20 shrink-0">
            <Monitor size={18} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight truncate">
                4K Spatial Visual Stage
              </h3>
              <span className="text-[11px] font-mono font-bold text-cyan-600 dark:text-cyan-400 tabular-nums">
                UHD 3840×2160 · HDR10
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              Interactive clinical visual synthesis for &ldquo;{topicLabel}&rdquo;
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Vision Rendering Mode Tabs */}
          <div
            className={`p-1 rounded-xl border flex items-center gap-1 ${
              isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
            }`}
          >
            {(
              [
                { id: 'hdr_4k', label: '4K HDR', icon: Sparkles },
                { id: 'spectral_scan', label: 'Spectral Scan', icon: ScanEye },
                { id: 'natural', label: 'Natural', icon: Eye }
              ] as const
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => setVisionMode(mode.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  visionMode === mode.id
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <mode.icon size={12} />
                <span>{mode.label}</span>
              </button>
            ))}
          </div>

          {/* Optical Zoom Controls */}
          <div
            className={`p-1 rounded-xl border flex items-center gap-1 ${
              isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
            }`}
          >
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(1, Number((z - 0.35).toFixed(2))))}
              aria-label="Zoom out visual"
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ZoomOut size={14} />
            </button>
            <span className="px-1.5 text-[11px] font-mono font-bold tabular-nums text-slate-700 dark:text-slate-200">
              {zoom.toFixed(1)}×
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.6, Number((z + 0.35).toFixed(2))))}
              aria-label="Zoom in visual"
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ZoomIn size={14} />
            </button>
            {zoom > 1 && (
              <button
                type="button"
                onClick={resetViewport}
                aria-label="Reset zoom"
                className="p-1.5 rounded-lg text-blue-600 dark:text-cyan-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <RotateCcw size={13} />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowHudOverlay((v) => !v)}
            className={`px-3 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              showHudOverlay
                ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-700 dark:text-cyan-300'
                : isDarkMode
                ? 'bg-slate-900 border-slate-800 text-slate-300'
                : 'bg-white border-slate-200 text-slate-700'
            }`}
          >
            <Compass size={13} />
            <span>HUD</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenLightbox(selectedAsset)}
            className="px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[11px] font-bold flex items-center gap-1.5 hover:opacity-90 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Maximize2 size={12} />
            <span>Full 4K</span>
          </button>
        </div>
      </div>

      {/* Main Next-Gen Optical Viewport + Domain Telemetry Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 min-w-0">
        {/* Optical 4K Cinema Plate */}
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`lg:col-span-8 relative min-h-[280px] sm:min-h-[340px] lg:min-h-[380px] bg-slate-950 overflow-hidden select-none ${
            zoom > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in'
          }`}
          onClick={() => {
            if (zoom === 1) {
              setZoom(1.45);
            }
          }}
        >
          <img
            src={selectedAsset.src}
            alt={selectedAsset.title}
            draggable={false}
            referrerPolicy="no-referrer"
            style={imageFilterStyle}
            className="w-full h-full max-h-[420px] object-cover object-center"
          />

          {/* Subtle Optical Contrast Vignette */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/15 to-slate-950/35"
          />

          {/* Holographic Technical Reticle when HUD is active */}
          {showHudOverlay && (
            <>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-3 sm:inset-5 border border-cyan-400/25 rounded-2xl"
              />
              {/* Corner Optical Brackets */}
              <span aria-hidden="true" className="pointer-events-none absolute top-3 left-3 w-4 h-4 border-t-2 border-l-2 border-cyan-400 rounded-tl-md" />
              <span aria-hidden="true" className="pointer-events-none absolute top-3 right-3 w-4 h-4 border-t-2 border-r-2 border-cyan-400 rounded-tr-md" />
              <span aria-hidden="true" className="pointer-events-none absolute bottom-3 left-3 w-4 h-4 border-b-2 border-l-2 border-cyan-400 rounded-bl-md" />
              <span aria-hidden="true" className="pointer-events-none absolute bottom-3 right-3 w-4 h-4 border-b-2 border-r-2 border-cyan-400 rounded-br-md" />

              {visionMode === 'spectral_scan' && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 opacity-25"
                  style={{
                    backgroundImage:
                      'linear-gradient(to right, rgba(34,211,238,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(34,211,238,0.22) 1px, transparent 1px)',
                    backgroundSize: '36px 36px'
                  }}
                />
              )}

              {/* Top HUD Telemetry Bar */}
              <div className="pointer-events-none absolute top-5 left-5 right-5 flex items-center justify-between gap-2 text-[11px] font-mono text-cyan-200/95">
                <span className="px-2.5 py-1 rounded-lg bg-slate-950/75 border border-cyan-400/30 backdrop-blur-md uppercase tracking-wider">
                  {selectedAsset.domain} · High-Clarity Atlas
                </span>
                <span className="hidden sm:inline-block px-2.5 py-1 rounded-lg bg-slate-950/75 border border-white/15 backdrop-blur-md tabular-nums">
                  Zoom {zoom.toFixed(1)}× · Click to inspect
                </span>
              </div>
            </>
          )}

          {/* Bottom Integrated Visual Plate Info */}
          <div className="absolute bottom-4 left-4 right-4 sm:bottom-5 sm:left-6 sm:right-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <div className="text-base sm:text-xl font-extrabold text-white tracking-tight drop-shadow">
                {selectedAsset.title}
              </div>
              <p className="text-xs sm:text-sm text-slate-200/95 max-w-2xl leading-snug">
                {selectedAsset.caption}
              </p>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onAskAiVisual(selectedAsset);
              }}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:brightness-110 text-white text-xs font-bold shadow-lg flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Sparkles size={13} />
              <span>Analyze Visual with AI</span>
            </button>
          </div>
        </div>

        {/* Right Side: Interactive 4K Atlas Deck Switcher */}
        <div
          className={`lg:col-span-4 p-4 sm:p-5 flex flex-col justify-between gap-4 border-t lg:border-t-0 lg:border-l ${
            isDarkMode ? 'border-slate-800 bg-[#09152b]' : 'border-slate-200/80 bg-slate-50/75'
          }`}
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Layers size={14} className="text-blue-500" />
                <span>Multi-Domain Visual Plates</span>
              </div>
              <button
                type="button"
                onClick={onOpenFullAtlas}
                className="text-xs font-bold text-blue-600 dark:text-cyan-400 hover:underline cursor-pointer whitespace-nowrap"
              >
                Open Gallery →
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2.5">
              {atlasList.map((plate) => {
                const isSelected = plate.domain === selectedAsset.domain;
                return (
                  <button
                    key={plate.domain}
                    type="button"
                    onClick={() => {
                      setSelectedAsset(plate);
                      resetViewport();
                    }}
                    className={`group relative overflow-hidden rounded-2xl border text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'border-cyan-500 ring-2 ring-cyan-500/25 shadow-md'
                        : isDarkMode
                        ? 'border-slate-800 bg-slate-900 hover:border-slate-600'
                        : 'border-slate-200 bg-white hover:border-blue-400'
                    }`}
                  >
                    <div className="h-16 sm:h-20 w-full overflow-hidden bg-slate-900">
                      <img
                        src={plate.src}
                        alt={plate.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    </div>
                    <div className="p-2">
                      <div className="text-[11px] font-bold text-slate-900 dark:text-white capitalize truncate">
                        {plate.domain}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                        {plate.title}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div
            className={`p-3.5 rounded-2xl border text-xs space-y-1.5 ${
              isDarkMode ? 'bg-slate-900/90 border-slate-800 text-slate-300' : 'bg-white border-slate-200 text-slate-700'
            }`}
          >
            <div className="font-bold text-slate-900 dark:text-white">4K Optical Tip</div>
            <p className="text-[11px] leading-relaxed">
              Click the visual stage or use <strong>+/−</strong> zoom up to <strong>2.6×</strong> and drag to inspect micro-structures, or switch between <strong>4K HDR</strong> and <strong>Spectral Scan</strong>.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
