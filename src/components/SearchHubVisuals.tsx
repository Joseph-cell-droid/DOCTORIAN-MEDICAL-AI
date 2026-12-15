import React from 'react';

interface ScenicBackdropProps {
  isDarkMode: boolean;
  bgImageUrl?: string;
  theme?: string;
  compact?: boolean;
}

export const ScenicSunriseHorizon: React.FC<ScenicBackdropProps> = ({
  isDarkMode,
  bgImageUrl,
  theme = 'daylight',
  compact = false
}) => {
  const [imgFailed, setImgFailed] = React.useState(false);

  React.useEffect(() => {
    setImgFailed(false);
  }, [bgImageUrl]);

  const hasBg = Boolean(bgImageUrl && bgImageUrl.trim().length > 0 && !imgFailed);

  const pageCanvasHex = React.useMemo(() => {
    if (theme === 'night') return '#0c1a36';
    if (isDarkMode) return '#111e38';
    if (theme === 'emerald') return '#f0fdf4';
    if (theme === 'cyber') return '#f5f3ff';
    if (theme === 'indigo') return '#eef2ff';
    return '#f4f8ff';
  }, [theme, isDarkMode]);

  const themeGradientClass = (() => {
    switch (theme) {
      case 'night':
        return 'bg-gradient-to-b from-[#071226] via-[#10264c] to-[#0c1a36]';
      case 'cyber':
        return isDarkMode
          ? 'bg-gradient-to-b from-[#2a1252] via-[#4c1d95] to-[#111e38]'
          : 'bg-gradient-to-b from-[#6d28d9] via-[#a78bfa] to-[#f5f3ff]';
      case 'emerald':
        return isDarkMode
          ? 'bg-gradient-to-b from-[#052e24] via-[#065f46] to-[#111e38]'
          : 'bg-gradient-to-b from-[#059669] via-[#6ee7b7] to-[#f0fdf4]';
      case 'indigo':
        return isDarkMode
          ? 'bg-gradient-to-b from-[#1e1b4b] via-[#3730a3] to-[#111e38]'
          : 'bg-gradient-to-b from-[#4338ca] via-[#818cf8] to-[#eef2ff]';
      case 'daylight':
      default:
        return isDarkMode
          ? 'bg-gradient-to-b from-[#142544] via-[#1c345e] to-[#111e38]'
          : 'bg-gradient-to-b from-[#1a7bf8] via-[#6cb7ff] to-[#f4f8ff]';
    }
  })();

  const accentGlow = (() => {
    if (theme === 'cyber') return 'radial-gradient(circle, rgba(217,70,239,0.45) 0%, rgba(139,92,246,0.18) 50%, transparent 76%)';
    if (theme === 'emerald') return 'radial-gradient(circle, rgba(52,211,153,0.45) 0%, rgba(16,185,129,0.18) 50%, transparent 76%)';
    if (theme === 'indigo') return 'radial-gradient(circle, rgba(129,140,248,0.45) 0%, rgba(79,70,229,0.18) 50%, transparent 76%)';
    if (theme === 'night' || isDarkMode) return 'radial-gradient(circle, rgba(56,189,248,0.34) 0%, rgba(37,99,235,0.12) 55%, transparent 75%)';
    return 'radial-gradient(circle, rgba(255,248,204,0.88) 0%, rgba(255,212,110,0.5) 35%, rgba(255,180,85,0.15) 60%, transparent 78%)';
  })();

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-x-0 top-0 overflow-hidden select-none transition-all duration-500 ${
        compact ? 'h-[230px] sm:h-[260px]' : 'h-[400px] sm:h-[470px] lg:h-[520px]'
      }`}
      style={{
        maskImage: 'linear-gradient(to bottom, #000 0%, #000 62%, transparent 100%)',
        WebkitMaskImage: 'linear-gradient(to bottom, #000 0%, #000 62%, transparent 100%)'
      }}
    >
      {/* 4K Aesthetic/Natural Background Image fitted smoothly across viewport */}
      {hasBg && (
        <div className="absolute inset-0 z-0">
          <img
            src={bgImageUrl}
            alt="Search workspace scenic backdrop"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className={`w-full h-full object-cover object-center transition-all duration-500 ${
              isDarkMode ? 'opacity-72 brightness-75 saturate-110' : 'opacity-90 brightness-100 saturate-105'
            }`}
          />
        </div>
      )}

      {/* Atmospheric Theme Scrim for Crisp Headline & Bar Legibility */}
      <div
        className={`absolute inset-0 transition-all duration-300 ${themeGradientClass} ${
          hasBg ? (isDarkMode ? 'opacity-45' : 'opacity-30') : 'opacity-100'
        }`}
      />

      {/* Top Scrim for Top Control Bar Contrast */}
      <div
        className="absolute inset-x-0 top-0 h-24"
        style={{
          background: isDarkMode
            ? 'linear-gradient(to bottom, rgba(10, 22, 46, 0.52), transparent)'
            : 'linear-gradient(to bottom, rgba(15, 52, 118, 0.22), transparent)'
        }}
      />

      {/* Horizon Atmospheric Glow */}
      <div
        className="absolute right-[4%] sm:right-[10%] top-[105px] sm:top-[125px] w-72 h-72 rounded-full blur-2xl opacity-75"
        style={{ background: accentGlow }}
      />

      {/* Panorama Vector Scene: Fallback or subtle atmospheric layer */}
      <svg
        viewBox="0 0 1440 420"
        preserveAspectRatio="xMidYMid slice"
        className={`absolute inset-0 w-full h-full transition-opacity duration-300 ${hasBg ? 'opacity-0' : 'opacity-100'}`}
      >
        <defs>
          <linearGradient id="hubSkyOverlay" x1="0" y1="0" x2="0.8" y2="1">
            <stop offset="0%" stopColor={theme === 'cyber' ? '#3b0764' : theme === 'emerald' ? '#064e3b' : theme === 'indigo' ? '#1e1b4b' : isDarkMode || theme === 'night' ? '#091a38' : '#1b7df8'} stopOpacity="0.95" />
            <stop offset="52%" stopColor={theme === 'cyber' ? '#6d28d9' : theme === 'emerald' ? '#10b981' : theme === 'indigo' ? '#4f46e5' : isDarkMode || theme === 'night' ? '#113063' : '#73bcff'} stopOpacity="0.55" />
            <stop offset="100%" stopColor={isDarkMode || theme === 'night' ? '#0a192f' : '#fef2d0'} stopOpacity="0.72" />
          </linearGradient>

          <linearGradient id="hubMountainFar" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={isDarkMode || theme === 'night' ? '#1e3a6d' : '#6fa8e8'} />
            <stop offset="100%" stopColor={isDarkMode || theme === 'night' ? '#10254a' : '#4a85d0'} />
          </linearGradient>

          <linearGradient id="hubMountainMid" x1="0" y1="0" x2="1" y2="0.6">
            <stop offset="0%" stopColor={isDarkMode || theme === 'night' ? '#142f5c' : '#2f6ec4'} />
            <stop offset="60%" stopColor={isDarkMode || theme === 'night' ? '#193b70' : '#4482d2'} />
            <stop offset="100%" stopColor={isDarkMode || theme === 'night' ? '#1f4478' : '#75a5de'} />
          </linearGradient>

          <linearGradient id="hubForestLeft" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={isDarkMode || theme === 'night' ? '#0d333c' : '#256b45'} />
            <stop offset="100%" stopColor={isDarkMode || theme === 'night' ? '#072027' : '#13472c'} />
          </linearGradient>

          <linearGradient id="hubLakeWater" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={isDarkMode || theme === 'night' ? '#142d56' : '#2d7be0'} />
            <stop offset="45%" stopColor={isDarkMode || theme === 'night' ? '#122544' : '#7eb6f2'} />
            <stop offset="100%" stopColor={pageCanvasHex} />
          </linearGradient>

          <radialGradient id="hubSunDisc" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="40%" stopColor={isDarkMode || theme === 'night' ? '#bae6fd' : '#fff3b0'} />
            <stop offset="100%" stopColor={isDarkMode || theme === 'night' ? '#38bdf8' : '#fbbf24'} stopOpacity="0" />
          </radialGradient>

          <linearGradient id="hubLakeSunReflect" x1="0.5" y1="0" x2="0.5" y2="1">
            <stop offset="0%" stopColor={isDarkMode || theme === 'night' ? '#38bdf8' : '#fde68a'} stopOpacity="0.72" />
            <stop offset="65%" stopColor={isDarkMode || theme === 'night' ? '#1d4ed8' : '#fed7aa'} stopOpacity="0.28" />
            <stop offset="100%" stopColor={pageCanvasHex} stopOpacity="0" />
          </linearGradient>
        </defs>

        <rect width="1440" height="420" fill="url(#hubSkyOverlay)" />

        <g opacity={isDarkMode || theme === 'night' ? 0.16 : 0.88} fill="#ffffff">
          <ellipse cx="140" cy="145" rx="135" ry="40" />
          <ellipse cx="220" cy="128" rx="95" ry="44" />
          <ellipse cx="85" cy="162" rx="100" ry="30" />
          <ellipse cx="310" cy="160" rx="85" ry="26" />
          <ellipse cx="1180" cy="120" rx="150" ry="34" />
          <ellipse cx="1290" cy="108" rx="100" ry="32" />
          <ellipse cx="980" cy="150" rx="90" ry="22" opacity="0.65" />
        </g>

        {isDarkMode && (
          <g fill="#e0f2fe" opacity="0.65">
            <circle cx="190" cy="48" r="1.5" />
            <circle cx="340" cy="72" r="1.2" />
            <circle cx="520" cy="34" r="1.6" />
            <circle cx="880" cy="42" r="1.4" />
            <circle cx="1090" cy="64" r="1.8" />
            <circle cx="1310" cy="38" r="1.3" />
          </g>
        )}

        <path
          d="M0 245 L110 210 L215 186 L340 218 L475 204 L615 224 L760 214 L915 226 L1080 218 L1245 202 L1365 215 L1440 205 L1440 268 L0 268 Z"
          fill="url(#hubMountainFar)"
          opacity="0.92"
        />

        <circle cx="1240" cy="222" r="64" fill="url(#hubSunDisc)" />

        <path
          d="M0 258 L80 222 L175 196 L285 228 L420 215 L540 238 L710 232 L855 246 L1015 236 L1160 242 L1335 224 L1440 234 L1440 270 L0 270 Z"
          fill="url(#hubMountainMid)"
        />

        <path
          d="M0 236 Q95 234 185 248 Q265 258 340 268 L0 268 Z"
          fill="url(#hubForestLeft)"
        />
        <path
          d="M1110 268 Q1210 250 1320 238 Q1385 234 1440 240 L1440 268 Z"
          fill="url(#hubForestLeft)"
        />

        <rect x="0" y="266" width="1440" height="154" fill="url(#hubLakeWater)" />
        <polygon points="1165,266 1315,266 1390,415 1030,415" fill="url(#hubLakeSunReflect)" />
      </svg>

      {/* Seamless Theme-Matched Bottom Blend */}
      <div
        className="absolute inset-x-0 bottom-0 h-36"
        style={{
          background: `linear-gradient(to top, ${pageCanvasHex} 0%, rgba(255,255,255,0) 100%)`
        }}
      />
    </div>
  );
};

/**
 * Curved blue/lavender wave accent along the bottom edge of the landing hub.
 */
export const BottomWaveBackdrop: React.FC<ScenicBackdropProps> = ({ isDarkMode }) => (
  <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-16 sm:h-20 overflow-hidden">
    <svg viewBox="0 0 1440 120" preserveAspectRatio="none" className="w-full h-full">
      <defs>
        <linearGradient id="hubBottomWaveLeft" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={isDarkMode ? '#1e3a8a' : '#2563eb'} stopOpacity={isDarkMode ? 0.45 : 0.9} />
          <stop offset="100%" stopColor={isDarkMode ? '#312e81' : '#7c3aed'} stopOpacity={isDarkMode ? 0.2 : 0.35} />
        </linearGradient>
        <linearGradient id="hubBottomWaveRight" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stopColor={isDarkMode ? '#1d4ed8' : '#93c5fd'} stopOpacity={isDarkMode ? 0.25 : 0.55} />
          <stop offset="100%" stopColor={isDarkMode ? '#0284c7' : '#2563eb'} stopOpacity={isDarkMode ? 0.45 : 0.92} />
        </linearGradient>
      </defs>
      <path d="M0 40 Q360 110 780 95 L780 120 L0 120 Z" fill="url(#hubBottomWaveLeft)" />
      <path d="M620 112 Q1050 92 1440 24 L1440 120 L620 120 Z" fill="url(#hubBottomWaveRight)" />
    </svg>
  </div>
);

/* ====================================================================== */
/* SEARCH BAR MICROPHONE & LENS MULTI-COLOR SVG ICONS                     */
/* ====================================================================== */

export const MultiColorMicIcon: React.FC<{ active?: boolean }> = ({ active }) => (
  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none">
    <path
      d="M12 2a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"
      fill={active ? '#ef4444' : '#2563eb'}
    />
    <path
      d="M19 11a1 1 0 1 0-2 0 5 5 0 0 1-10 0 1 1 0 1 0-2 0 7 7 0 0 0 6 6.92V21h-2.5a1 1 0 1 0 0 2h7a1 1 0 1 0 0-2H13v-3.08A7 7 0 0 0 19 11Z"
      fill={active ? '#f97316' : '#ef4444'}
    />
    {!active && (
      <path d="M11 17.92V21h2v-3.08a6.98 6.98 0 0 1-2 0Z" fill="#22c55e" />
    )}
  </svg>
);

export const MultiColorLensIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none">
    <path d="M9 3H6a3 3 0 0 0-3 3v3" stroke="#ea4335" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M15 3h3a3 3 0 0 1 3 3v3" stroke="#fbbc05" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M3 15v3a3 3 0 0 0 3 3h3" stroke="#34a853" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M21 15v3a3 3 0 0 1-3 3h-3" stroke="#4285f4" strokeWidth="2.4" strokeLinecap="round" />
    <circle cx="12" cy="12" r="3.4" stroke="#4285f4" strokeWidth="2.2" />
    <circle cx="17.2" cy="17.2" r="1.4" fill="#4285f4" />
  </svg>
);

/* ====================================================================== */
/* 7 FLOATING CATEGORY TILE ICONS (EXACT MATCH TO PHOTO)                  */
/* ====================================================================== */

export const IconTileWeb: React.FC = () => (
  <svg viewBox="0 0 40 40" className="w-9 h-9" fill="none">
    <circle cx="20" cy="20" r="15" fill="#1d6ff2" />
    <ellipse cx="20" cy="20" rx="7" ry="15" stroke="#ffffff" strokeWidth="2" />
    <line x1="5" y1="20" x2="35" y2="20" stroke="#ffffff" strokeWidth="2" />
    <path d="M7.5 13h25M7.5 27h25" stroke="#ffffff" strokeWidth="1.8" />
  </svg>
);

export const IconTileHealth: React.FC = () => (
  <svg viewBox="0 0 40 40" className="w-9 h-9" fill="none">
    <path
      d="M20 34.5S6 25.6 6 15.2A7.7 7.7 0 0 1 20 10.6a7.7 7.7 0 0 1 14 4.6C34 25.6 20 34.5 20 34.5Z"
      fill="#ef233c"
    />
    <path
      d="M9.5 19.5h5.2l2.3-4.6 3.3 8.2 2.4-5.2 1.8 1.6h5.5"
      stroke="#ffffff"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const IconTileEducation: React.FC = () => (
  <svg viewBox="0 0 40 40" className="w-9 h-9" fill="none">
    <path d="M20 8 4 15.5 20 23l16-7.5L20 8Z" fill="#1d6ff2" />
    <path d="M10 19.2v7.6c0 2.7 4.5 4.9 10 4.9s10-2.2 10-4.9v-7.6l-10 4.6-10-4.6Z" fill="#2563eb" />
    <path d="M33 17v9.5" stroke="#f59e0b" strokeWidth="2.4" strokeLinecap="round" />
    <circle cx="33" cy="27.5" r="2.2" fill="#f59e0b" />
  </svg>
);

export const IconTileVideos: React.FC = () => (
  <svg viewBox="0 0 40 40" className="w-9 h-9" fill="none">
    <path d="M10 7.5c0-1.4 1.5-2.2 2.7-1.5l19.8 12.5c1.1.7 1.1 2.3 0 3L12.7 34c-1.2.7-2.7-.1-2.7-1.5V7.5Z" fill="#ef4444" />
    <path d="M10 7.5 23.5 20 10 32.5V7.5Z" fill="#2563eb" />
    <path d="M10 7.5 23.5 20l9-1.5L12.7 6C11.5 5.3 10 6.1 10 7.5Z" fill="#22c55e" />
    <path d="M23.5 20 32.5 21.5c1.1-.7 1.1-2.3 0-3L23.5 20Z" fill="#facc15" />
    <polygon points="16,14.5 26,20 16,25.5" fill="#ffffff" />
  </svg>
);

export const IconTileImages: React.FC = () => (
  <svg viewBox="0 0 40 40" className="w-9 h-9" fill="none">
    <rect x="5" y="7" width="30" height="26" rx="6" fill="#0ea5e9" />
    <circle cx="14.5" cy="14.5" r="3.2" fill="#fde047" />
    <path d="M6 28.5 14.5 19.5l6.5 6.8 5.2-5.2L34 29.5v.5a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3v-1.5Z" fill="#16a34a" />
    <path d="M19 33h12a3 3 0 0 0 3-3v-.5L26.2 21.1 19 33Z" fill="#22c55e" opacity="0.85" />
  </svg>
);

export const IconTileNews: React.FC = () => (
  <svg viewBox="0 0 40 40" className="w-9 h-9" fill="none">
    <rect x="6" y="8" width="28" height="24" rx="5" fill="#1d6ff2" />
    <rect x="10.5" y="12.5" width="9" height="8" rx="1.5" fill="#ffffff" />
    <rect x="22" y="13" width="8" height="2.4" rx="1.2" fill="#ffffff" />
    <rect x="22" y="17.5" width="8" height="2.4" rx="1.2" fill="#bfdbfe" />
    <rect x="10.5" y="23" width="19.5" height="2.4" rx="1.2" fill="#ffffff" />
    <rect x="10.5" y="27.2" width="14" height="2.4" rx="1.2" fill="#bfdbfe" />
  </svg>
);

export const IconTileMaps: React.FC = () => (
  <svg viewBox="0 0 40 40" className="w-9 h-9" fill="none">
    <path
      d="M20 5c-6.6 0-12 5.2-12 11.7 0 8.2 12 18.8 12 18.8s12-10.6 12-18.8C32 10.2 26.6 5 20 5Z"
      fill="#4285f4"
    />
    <path d="M20 5c-6.6 0-12 5.2-12 11.7 0 2.8 1.2 5.8 3 8.6L20 16.5V5Z" fill="#ea4335" />
    <path d="M11 25.3c2.8 4.4 9 10.2 9 10.2V16.5l-9 8.8Z" fill="#34a853" />
    <path d="M20 5v11.5l10.6-5.2C28.7 7.5 24.7 5 20 5Z" fill="#fbbc05" />
    <circle cx="20" cy="16.5" r="4.8" fill="#ffffff" />
  </svg>
);

/* ====================================================================== */
/* LARGE GLOSSY FEATURE CARD ILLUSTRATIONS (EXACT MATCH TO PHOTO)         */
/* ====================================================================== */

export const CardIllustrationHealth: React.FC = () => (
  <svg viewBox="0 0 64 64" className="w-14 h-14 sm:w-16 sm:h-16 drop-shadow-md" fill="none">
    <defs>
      <linearGradient id="healthHeartGrad" x1="8" y1="8" x2="54" y2="56" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#26a9ff" />
        <stop offset="100%" stopColor="#0855eb" />
      </linearGradient>
    </defs>
    <path
      d="M32 55.5S8 41 8 23.2C8 14.8 14.6 8.5 22.8 8.5c4.7 0 8 2.3 9.2 4.6 1.2-2.3 4.5-4.6 9.2-4.6 8.2 0 14.8 6.3 14.8 14.7C56 41 32 55.5 32 55.5Z"
      fill="url(#healthHeartGrad)"
    />
    <path
      d="M15 30h8.5l3.5-8.5 4.8 15 3.6-9 2.6 2.5h11"
      stroke="#ffffff"
      strokeWidth="3.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const CardIllustrationRobot: React.FC = () => (
  <svg viewBox="0 0 64 64" className="w-14 h-14 sm:w-16 sm:h-16 drop-shadow-md" fill="none">
    <defs>
      <linearGradient id="robotBodyGrad" x1="16" y1="12" x2="48" y2="54" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="100%" stopColor="#cfe3ff" />
      </linearGradient>
      <linearGradient id="robotAccentGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#2b84ff" />
        <stop offset="100%" stopColor="#1451d8" />
      </linearGradient>
    </defs>
    {/* Antenna */}
    <line x1="32" y1="9" x2="32" y2="16" stroke="#2b84ff" strokeWidth="3.2" strokeLinecap="round" />
    <circle cx="32" cy="7.5" r="3.5" fill="#2b84ff" />
    {/* Ears */}
    <rect x="7" y="25" width="7" height="14" rx="3.5" fill="url(#robotAccentGrad)" />
    <rect x="50" y="25" width="7" height="14" rx="3.5" fill="url(#robotAccentGrad)" />
    {/* Head Shell */}
    <rect x="13" y="16" width="38" height="29" rx="13" fill="url(#robotBodyGrad)" stroke="#93c5fd" strokeWidth="1.5" />
    {/* Visor */}
    <rect x="18.5" y="22.5" width="27" height="16" rx="8" fill="#06163a" />
    {/* Glowing Eyes & Smile */}
    <circle cx="26.5" cy="29.5" r="2.7" fill="#38bdf8" />
    <circle cx="37.5" cy="29.5" r="2.7" fill="#38bdf8" />
    <path d="M28.5 34.2c1.2 1.3 5.8 1.3 7 0" stroke="#38bdf8" strokeWidth="2.1" strokeLinecap="round" />
    {/* Neck & Shoulders */}
    <path d="M21 47c0-2.5 5-4 11-4s11 1.5 11 4v5.5a3.5 3.5 0 0 1-3.5 3.5h-15A3.5 3.5 0 0 1 21 52.5V47Z" fill="url(#robotBodyGrad)" />
    <ellipse cx="32" cy="57" rx="14" ry="2.2" fill="#93c5fd" opacity="0.45" />
  </svg>
);

export const CardIllustrationBook: React.FC = () => (
  <svg viewBox="0 0 64 64" className="w-14 h-14 sm:w-16 sm:h-16 drop-shadow-md" fill="none">
    <defs>
      <linearGradient id="bookCoverGrad" x1="8" y1="16" x2="56" y2="52" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#9333ea" />
        <stop offset="100%" stopColor="#5b21b6" />
      </linearGradient>
    </defs>
    {/* Cover */}
    <path d="M8 19c0-2 1.5-3.5 3.5-3.5H28c2 0 3.4 1 4 2.4.6-1.4 2-2.4 4-2.4h16.5c2 0 3.5 1.5 3.5 3.5v27c0 2-1.5 3.5-3.5 3.5H36c-2 0-3.3 1-4 2.5-.7-1.5-2-2.5-4-2.5H11.5C9.5 49.5 8 48 8 46V19Z" fill="url(#bookCoverGrad)" />
    {/* Pages Left */}
    <path d="M12.5 17.5c6 0 13.5 1.5 17.5 4.2V45c-4.5-2.4-11.5-3.5-17.5-3.5V17.5Z" fill="#ffffff" />
    {/* Pages Right */}
    <path d="M51.5 17.5c-6 0-13.5 1.5-17.5 4.2V45c4.5-2.4 11.5-3.5 17.5-3.5V17.5Z" fill="#ede9fe" />
    {/* Center Spine */}
    <line x1="32" y1="21" x2="32" y2="47" stroke="#c4b5fd" strokeWidth="1.5" />
  </svg>
);

export const CardIllustrationWeather: React.FC = () => (
  <svg viewBox="0 0 64 64" className="w-14 h-14 sm:w-16 sm:h-16 drop-shadow-md" fill="none">
    <defs>
      <radialGradient id="sunGoldGrad" cx="40%" cy="35%" r="60%">
        <stop offset="0%" stopColor="#fef08a" />
        <stop offset="65%" stopColor="#facc15" />
        <stop offset="100%" stopColor="#f59e0b" />
      </radialGradient>
      <linearGradient id="cloudFluffyGrad" x1="20" y1="26" x2="48" y2="52" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="100%" stopColor="#dbeafe" />
      </linearGradient>
    </defs>
    {/* Sun Rays */}
    <g stroke="#f59e0b" strokeWidth="2.6" strokeLinecap="round">
      <line x1="24" y1="7" x2="24" y2="11" />
      <line x1="10" y1="21" x2="6" y2="21" />
      <line x1="14" y1="11" x2="17" y2="14" />
      <line x1="34" y1="11" x2="31" y2="14" />
      <line x1="14" y1="31" x2="11" y2="34" />
    </g>
    {/* Sun Body */}
    <circle cx="24" cy="21" r="10.5" fill="url(#sunGoldGrad)" />
    {/* Fluffy Cloud */}
    <path
      d="M21 49h24.5a9.5 9.5 0 0 0 1.3-18.9 12.2 12.2 0 0 0-23.4-2.3A10.2 10.2 0 0 0 21 49Z"
      fill="url(#cloudFluffyGrad)"
    />
  </svg>
);

export const CardIllustrationRocket: React.FC = () => (
  <svg viewBox="0 0 64 64" className="w-12 h-12 sm:w-14 sm:h-14 drop-shadow-md" fill="none">
    <defs>
      <linearGradient id="rocketHull" x1="18" y1="14" x2="46" y2="48" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#2b84ff" />
        <stop offset="100%" stopColor="#1447b8" />
      </linearGradient>
    </defs>
    {/* Flame */}
    <path d="M18 46c-4 1.5-8.5 7.5-8.5 7.5s6.5-1 9.5-4.5c2.2-2.5-.2-3.8-1-3Z" fill="#f97316" />
    <path d="M18.5 45.5c-2.5 1-5.2 4.5-5.2 4.5s4-.8 5.8-2.8c1-1.2-.1-2-.6-1.7Z" fill="#fde047" />
    {/* Fins */}
    <path d="M26 24 16 25l6 10 4-11Z" fill="#ef4444" />
    <path d="M39 38l-1 10-9-6 10-4Z" fill="#ef4444" />
    {/* Main Hull */}
    <path d="M49.5 14.5c-8.5-.2-18 4.4-24 11.4l-5.5 6.5 11.6 11.6 6.5-5.5c7-6 11.6-15.5 11.4-24Z" fill="url(#rocketHull)" />
    {/* Red Nose Cone Tip */}
    <path d="M49.5 14.5c-4.2 0-8.6 1.2-12.3 3.2l9.1 9.1c2-3.7 3.2-8.1 3.2-12.3Z" fill="#ef4444" />
    {/* Porthole Window */}
    <circle cx="35" cy="29" r="5" fill="#bae6fd" stroke="#ffffff" strokeWidth="2" />
  </svg>
);
