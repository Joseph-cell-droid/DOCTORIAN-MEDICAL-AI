import React, { useId } from 'react';

export interface DoctorianLoaderProps {
  size?: number | string;
  className?: string;
  label?: string;
}

const TAILWIND_SIZE_PX: Record<string, number> = {
  '3': 12,
  '3.5': 14,
  '4': 16,
  '5': 20,
  '6': 24,
  '7': 28,
  '8': 32,
  '9': 36,
  '10': 40,
  '11': 44,
  '12': 48,
  '14': 56,
  '16': 64,
  '20': 80,
  '24': 96,
};

function resolvePixelSize(size?: number | string, className?: string): number {
  if (typeof size === 'number' && Number.isFinite(size) && size > 0) {
    return size;
  }
  if (typeof size === 'string') {
    const parsed = parseFloat(size);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  if (className) {
    const match = className.match(/\b(?:w|h)-(3\.5|3|4|5|6|7|8|9|10|11|12|14|16|20|24)\b/);
    if (match && TAILWIND_SIZE_PX[match[1]]) {
      return TAILWIND_SIZE_PX[match[1]];
    }
  }
  return 20;
}

/**
 * DoctorianLoader
 * Upgraded smart morphing telemetry loader featuring a swept variable-length gradient arc,
 * soft pulse halo, and crisp central Smart Clinical Core emblem at compact inline & page sizes.
 */
export const DoctorianLoader: React.FC<DoctorianLoaderProps> = ({
  size,
  className = '',
  label = 'Loading',
}) => {
  const uid = useId().replace(/:/g, '');

  const px = resolvePixelSize(size, className);
  const isLightOnSolidBg = /\btext-white\b/.test(className);

  const wrapperClass = className
    .split(/\s+/)
    .filter(
      (token) =>
        token &&
        token !== 'animate-spin' &&
        token !== 'animate-spin-slow' &&
        !/^text-(?:white|slate|blue|cyan|emerald|rose|amber|indigo|violet|purple|teal|sky|zinc|gray)/.test(token)
    )
    .join(' ');

  const iconSize = Math.max(9, Math.round(px * 0.52));
  const strokeMain = px <= 18 ? 3.2 : px <= 28 ? 2.8 : 2.5;
  const strokeSub = px <= 18 ? 2.0 : 1.7;

  return (
    <span
      role="status"
      aria-label={label}
      className={`inline-flex items-center justify-center relative shrink-0 select-none align-middle ${wrapperClass}`}
      style={{ width: `${px}px`, height: `${px}px` }}
    >
      {/* Subtle breathing energy halo on larger rings */}
      {px >= 24 && (
        <span
          aria-hidden="true"
          className={`absolute inset-0 rounded-full doctorian-smart-halo pointer-events-none ${
            isLightOnSolidBg ? 'bg-white/20' : 'bg-cyan-400/20 dark:bg-cyan-500/20'
          }`}
        />
      )}

      {/* Adaptive Morphing Telemetry Ring */}
      <svg
        viewBox="0 0 36 36"
        className="w-full h-full overflow-visible block relative z-10"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`doc-smart-arc-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            {isLightOnSolidBg ? (
              <>
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="50%" stopColor="#a5f3fc" />
                <stop offset="100%" stopColor="#34d399" />
              </>
            ) : (
              <>
                <stop offset="0%" stopColor="#06b6d4" />
                <stop offset="50%" stopColor="#3b82f6" />
                <stop offset="100%" stopColor="#10b981" />
              </>
            )}
          </linearGradient>
        </defs>

        {/* Clean track circle */}
        <circle
          cx="18"
          cy="18"
          r="15.5"
          fill="none"
          stroke={isLightOnSolidBg ? 'rgba(255,255,255,0.22)' : 'rgba(6,182,212,0.16)'}
          strokeWidth={strokeMain}
        />

        {/* Counter-rotating precision dotted orbital bezel */}
        <g className="doctorian-orbital-spin-reverse">
          <circle
            cx="18"
            cy="18"
            r="12.2"
            fill="none"
            stroke={isLightOnSolidBg ? 'rgba(255,255,255,0.45)' : 'rgba(14,165,233,0.4)'}
            strokeWidth={strokeSub}
            strokeLinecap="round"
            strokeDasharray="2.5 5.8"
          />
        </g>

        {/* Primary Material-style adaptive morphing arc */}
        <g className="doctorian-orbital-spin">
          <circle
            cx="18"
            cy="18"
            r="15.5"
            fill="none"
            stroke={`url(#doc-smart-arc-${uid})`}
            strokeWidth={strokeMain}
            strokeLinecap="round"
            className="doctorian-smart-arc"
          />
        </g>
      </svg>

      {/* Crisp Upright Smart Clinical Core Icon */}
      <span
        aria-hidden="true"
        className="absolute inset-0 m-auto flex items-center justify-center pointer-events-none z-20 doctorian-smart-icon-pulse"
        style={{ width: `${iconSize}px`, height: `${iconSize}px` }}
      >
        <svg viewBox="0 0 24 24" className="w-full h-full overflow-visible">
          {/* Smart Neural Spark & Pulse Stethoscope Core */}
          <path
            d="M12 2.5L14.3 8.1L20 10.4L14.3 12.7L12 18.3L9.7 12.7L4 10.4L9.7 8.1L12 2.5Z"
            fill={isLightOnSolidBg ? '#ffffff' : `url(#doc-smart-arc-${uid})`}
            opacity="0.22"
          />
          <path
            d="M3.5 12.5H7.2L9.4 7.5L12.6 16.8L15 10.6L16.7 12.5H20.5"
            fill="none"
            stroke={isLightOnSolidBg ? '#ffffff' : `url(#doc-smart-arc-${uid})`}
            strokeWidth="2.35"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle
            cx="18.2"
            cy="5.8"
            r="2.1"
            fill={isLightOnSolidBg ? '#a5f3fc' : '#10b981'}
          />
        </svg>
      </span>
    </span>
  );
};

export default DoctorianLoader;
