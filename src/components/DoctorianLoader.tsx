import React, { useId, useState } from 'react';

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
 * Compact segmented orbital loading ring featuring the Doctorian app emblem
 * centered inside (replacing generic cross/lucide spinners) at exact inline/page ring sizes.
 */
export const DoctorianLoader: React.FC<DoctorianLoaderProps> = ({
  size,
  className = '',
  label = 'Loading',
}) => {
  const uid = useId().replace(/:/g, '');
  const [logoError, setLogoError] = useState(false);

  const px = resolvePixelSize(size, className);
  const isLightOnSolidBg = /\btext-white\b/.test(className);

  // Preserve layout utilities (margins, positioning) while removing generic spin/color classes
  // so only the outer orbital ring rotates smoothly and the center Doctorian logo stays upright.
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

  const logoSize = Math.max(8, Math.round(px * 0.56));
  const strokeMain = px <= 18 ? 3.2 : px <= 28 ? 2.9 : 2.6;
  const strokeAccent = px <= 18 ? 2.2 : 1.9;

  return (
    <span
      role="status"
      aria-label={label}
      className={`inline-flex items-center justify-center relative shrink-0 select-none align-middle ${wrapperClass}`}
      style={{ width: `${px}px`, height: `${px}px` }}
    >
      {/* Rotating Segmented Medical Orbital Ring */}
      <svg
        viewBox="0 0 36 36"
        className="w-full h-full overflow-visible block"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`doc-ring-main-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            {isLightOnSolidBg ? (
              <>
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="55%" stopColor="#a5f3fc" />
                <stop offset="100%" stopColor="#38bdf8" />
              </>
            ) : (
              <>
                <stop offset="0%" stopColor="#06b6d4" />
                <stop offset="50%" stopColor="#0284c7" />
                <stop offset="100%" stopColor="#2563eb" />
              </>
            )}
          </linearGradient>
          <linearGradient id={`doc-ring-sub-${uid}`} x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={isLightOnSolidBg ? '#ffffff' : '#14b8a6'} stopOpacity="0.85" />
            <stop offset="100%" stopColor={isLightOnSolidBg ? '#67e8f9' : '#06b6d4'} stopOpacity="0.15" />
          </linearGradient>
        </defs>

        {/* Subtle circular track */}
        <circle
          cx="18"
          cy="18"
          r="15.5"
          fill="none"
          stroke={isLightOnSolidBg ? 'rgba(255,255,255,0.22)' : 'rgba(14,165,233,0.18)'}
          strokeWidth={strokeMain}
        />

        {/* Primary rotating swept orbital arc */}
        <g className="doctorian-orbital-spin">
          <circle
            cx="18"
            cy="18"
            r="15.5"
            fill="none"
            stroke={`url(#doc-ring-main-${uid})`}
            strokeWidth={strokeMain}
            strokeLinecap="round"
            strokeDasharray="62 36"
          />
        </g>

        {/* Counter-rotating inner micro telemetry arc */}
        <g className="doctorian-orbital-spin-reverse">
          <circle
            cx="18"
            cy="18"
            r="12.2"
            fill="none"
            stroke={`url(#doc-ring-sub-${uid})`}
            strokeWidth={strokeAccent}
            strokeLinecap="round"
            strokeDasharray="24 53"
          />
        </g>
      </svg>

      {/* Center Doctorian App Logo Badge (steady & upright, never rotates upside-down) */}
      <span
        className={`absolute inset-0 m-auto rounded-full flex items-center justify-center overflow-hidden pointer-events-none ${
          isLightOnSolidBg
            ? 'bg-slate-950/85 ring-1 ring-white/40 shadow-xs'
            : 'bg-white/95 dark:bg-slate-950/95 ring-1 ring-cyan-500/25 shadow-xs'
        }`}
        style={{
          width: `${logoSize}px`,
          height: `${logoSize}px`,
        }}
      >
        {!logoError ? (
          <img
            src="/logo.png"
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            onError={() => setLogoError(true)}
            className="w-[88%] h-[88%] object-contain select-none"
          />
        ) : (
          <svg
            viewBox="0 0 24 24"
            className="w-[78%] h-[78%]"
            aria-hidden="true"
          >
            <path
              d="M7 5h5.2a5.8 5.8 0 0 1 0 11.6H7V5z"
              fill="none"
              stroke="#06b6d4"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <path
              d="M9.5 10.8h2.2l1-2 1.4 4 1-2h1.4"
              fill="none"
              stroke="#2563eb"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </span>
    </span>
  );
};

export default DoctorianLoader;
