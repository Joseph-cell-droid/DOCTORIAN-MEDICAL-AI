import React, { useState } from 'react';
import { Sun, Sunset, Sunrise, Compass, TrendingUp, BarChart3 } from 'lucide-react';

export interface HourlyClimatePoint {
  timeLabel: string;
  temp: number;
  precipProb: number;
  humidity: number;
}

export interface RegionalCityWeather {
  id: string;
  name: string;
  region: string;
  lat: number;
  lon: number;
  temperature: number;
  apparentTemperature: number;
  humidity: number;
  windSpeed: number;
  windDirection: number;
  pressure: number;
  cloudCover: number;
  precipitation: number;
  weatherCode: number;
  conditionLabel: string;
  precipProbMax: number;
  uvMax: number;
}

export function formatCompassCardinal(deg: number): string {
  const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const idx = Math.round(((deg % 360) / 22.5)) % 16;
  return dirs[idx];
}

export const HourlyClimateCurveChart: React.FC<{
  hours: HourlyClimatePoint[];
  isDarkMode: boolean;
}> = ({ hours, isDarkMode }) => {
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const safeHours = hours.length > 0 ? hours : [
    { timeLabel: '09:00', temp: 24, precipProb: 15, humidity: 70 },
    { timeLabel: '12:00', temp: 27, precipProb: 20, humidity: 60 },
    { timeLabel: '15:00', temp: 28, precipProb: 35, humidity: 58 },
    { timeLabel: '18:00', temp: 25, precipProb: 40, humidity: 68 }
  ];

  const activePoint = safeHours[Math.min(selectedIdx, safeHours.length - 1)];
  const width = 760;
  const height = 210;
  const padX = 28;
  const padTop = 26;
  const padBottom = 34;
  const plotW = width - padX * 2;
  const plotH = height - padTop - padBottom;

  const temps = safeHours.map((h) => h.temp);
  const minT = Math.min(...temps) - 2;
  const maxT = Math.max(...temps) + 2;
  const spanT = Math.max(4, maxT - minT);

  const coords = safeHours.map((h, i) => {
    const x = padX + (i / Math.max(1, safeHours.length - 1)) * plotW;
    const y = padTop + plotH - ((h.temp - minT) / spanT) * plotH;
    return { x, y, ...h };
  });

  // Smooth cubic bezier SVG path
  const linePath = coords.reduce((acc, pt, idx) => {
    if (idx === 0) return `M ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
    const prev = coords[idx - 1];
    const cx = ((prev.x + pt.x) / 2).toFixed(1);
    return `${acc} C ${cx} ${prev.y.toFixed(1)}, ${cx} ${pt.y.toFixed(1)}, ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
  }, '');

  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : '';

  return (
    <div
      className={`rounded-3xl border p-4 sm:p-5 space-y-3 ${
        isDarkMode ? 'bg-slate-950/75 border-slate-800' : 'bg-slate-50/85 border-slate-200/90'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <TrendingUp size={16} className="text-sky-500 shrink-0" />
          <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
            24-Hour Temperature & Precipitation Analysis
          </h4>
        </div>
        {activePoint && (
          <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
            <span className="font-bold text-slate-700 dark:text-slate-200">{activePoint.timeLabel}</span>
            <span className="font-bold text-amber-600 dark:text-amber-400">{activePoint.temp}°C</span>
            <span className="text-sky-600 dark:text-sky-400">{activePoint.precipProb}% rain</span>
            <span className="text-slate-500 dark:text-slate-400">{activePoint.humidity}% RH</span>
          </div>
        )}
      </div>

      <div className="w-full overflow-x-auto no-scrollbar">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[540px] h-48 sm:h-52 select-none">
          <defs>
            <linearGradient id="tempAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0.02" />
            </linearGradient>
            <linearGradient id="tempLineGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="50%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#0ea5e9" />
            </linearGradient>
          </defs>

          {/* Horizontal Reference Lines */}
          {[0, 0.33, 0.66, 1].map((frac, idx) => {
            const y = padTop + frac * plotH;
            const labelTemp = Math.round(maxT - frac * spanT);
            return (
              <g key={idx}>
                <line
                  x1={padX}
                  y1={y}
                  x2={width - padX}
                  y2={y}
                  stroke={isDarkMode ? '#1e293b' : '#e2e8f0'}
                  strokeDasharray="4 4"
                />
                <text
                  x={padX - 6}
                  y={y + 3}
                  textAnchor="end"
                  fontSize="10"
                  fill={isDarkMode ? '#64748b' : '#94a3b8'}
                >
                  {labelTemp}°
                </text>
              </g>
            );
          })}

          {/* Rain Probability Bars */}
          {coords.map((pt, i) => {
            const barH = Math.max(2, (pt.precipProb / 100) * (plotH * 0.42));
            return (
              <rect
                key={`rain-${i}`}
                x={pt.x - 6}
                y={padTop + plotH - barH}
                width={12}
                height={barH}
                rx={3}
                fill="#0284c7"
                opacity={i === selectedIdx ? 0.55 : 0.22}
              />
            );
          })}

          {/* Temperature Area + Smooth Curve */}
          {areaPath && <path d={areaPath} fill="url(#tempAreaGrad)" />}
          {linePath && (
            <path
              d={linePath}
              fill="none"
              stroke="url(#tempLineGrad)"
              strokeWidth="3"
              strokeLinecap="round"
            />
          )}

          {/* Data Points & Interactive Columns */}
          {coords.map((pt, i) => {
            const isSel = i === selectedIdx;
            const showTick = i % 3 === 0 || isSel;
            return (
              <g
                key={`pt-${i}`}
                onMouseEnter={() => setSelectedIdx(i)}
                onClick={() => setSelectedIdx(i)}
                className="cursor-pointer"
              >
                <rect
                  x={pt.x - plotW / (coords.length * 2)}
                  y={padTop}
                  width={plotW / Math.max(1, coords.length)}
                  height={plotH}
                  fill="transparent"
                />
                {isSel && (
                  <line
                    x1={pt.x}
                    y1={padTop}
                    x2={pt.x}
                    y2={padTop + plotH}
                    stroke="#38bdf8"
                    strokeDasharray="3 3"
                    strokeWidth="1.5"
                  />
                )}
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isSel ? 5.5 : 3}
                  fill={isSel ? '#f59e0b' : '#0ea5e9'}
                  stroke="#ffffff"
                  strokeWidth={isSel ? 2 : 1.2}
                />
                {showTick && (
                  <text
                    x={pt.x}
                    y={height - 10}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight={isSel ? '700' : '500'}
                    fill={isSel ? (isDarkMode ? '#38bdf8' : '#0284c7') : isDarkMode ? '#94a3b8' : '#64748b'}
                  >
                    {pt.timeLabel}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

export const NationalRegionalTempChart: React.FC<{
  cities: RegionalCityWeather[];
  activeCityName: string;
  isDarkMode: boolean;
  onSelectCity: (city: RegionalCityWeather) => void;
}> = ({ cities, activeCityName, isDarkMode, onSelectCity }) => {
  if (cities.length === 0) return null;

  const maxTemp = Math.max(...cities.map((c) => c.temperature), 34);
  const minTemp = Math.min(...cities.map((c) => c.temperature), 12);

  return (
    <div
      className={`rounded-3xl border p-4 sm:p-5 space-y-3.5 ${
        isDarkMode ? 'bg-slate-950/75 border-slate-800' : 'bg-slate-50/85 border-slate-200/90'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BarChart3 size={16} className="text-indigo-500 shrink-0" />
          <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
            National Temperature & Rain Gradient Across Country Locations
          </h4>
        </div>
        <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
          Range {minTemp}°C – {maxTemp}°C
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
        {cities.map((city) => {
          const isActive = activeCityName.toLowerCase().includes(city.name.toLowerCase());
          const pct = Math.max(18, Math.min(100, Math.round(((city.temperature - 10) / 28) * 100)));
          return (
            <button
              key={city.id}
              type="button"
              onClick={() => onSelectCity(city)}
              className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                isActive
                  ? 'border-blue-500 ring-2 ring-blue-500/20 bg-blue-500/10'
                  : isDarkMode
                  ? 'bg-slate-900/90 border-slate-800 hover:border-slate-600'
                  : 'bg-white border-slate-200 hover:border-blue-400'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-bold text-slate-900 dark:text-white truncate">{city.name}</span>
                <span className="text-xs font-extrabold tabular-nums text-amber-600 dark:text-amber-400">
                  {city.temperature}°
                </span>
              </div>
              <div className="space-y-1">
                <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-500 via-amber-400 to-orange-500 transition-all duration-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                  <span className="truncate">{city.region}</span>
                  <span className="text-sky-600 dark:text-sky-400 font-semibold">{city.precipProbMax}%</span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const DaylightArcWidget: React.FC<{
  sunrise: string;
  sunset: string;
  isDarkMode: boolean;
}> = ({ sunrise, sunset, isDarkMode }) => {
  const formatClock = (iso: string, fallback: string) => {
    if (!iso) return fallback;
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return fallback;
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  // Calculate sun progression from 06:30 to 18:45 local approximation using parsed Date if possible
  let progress = 0.58;
  const sr = sunrise ? new Date(sunrise).getTime() : NaN;
  const ss = sunset ? new Date(sunset).getTime() : NaN;
  if (!Number.isNaN(sr) && !Number.isNaN(ss) && ss > sr) {
    const now = Date.now();
    progress = Math.max(0.05, Math.min(0.95, (now - sr) / (ss - sr)));
  }

  // Arc point along semi-circle from (16, 72) to (164, 72), radius ~74
  const angle = Math.PI * (1 - progress);
  const sunX = 90 + 70 * Math.cos(angle);
  const sunY = 72 - 54 * Math.sin(angle);

  return (
    <div
      className={`p-4 rounded-2xl border space-y-2 ${
        isDarkMode ? 'bg-slate-950/75 border-slate-800' : 'bg-slate-50 border-slate-200'
      }`}
    >
      <div className="flex items-center justify-between text-xs font-bold text-slate-900 dark:text-white">
        <span className="flex items-center gap-1.5">
          <Sun size={14} className="text-amber-500" />
          <span>Solar Daylight Arc</span>
        </span>
        <span className="text-[11px] font-mono text-amber-500 tabular-nums">{Math.round(progress * 100)}% day</span>
      </div>
      <svg viewBox="0 0 180 86" className="w-full h-20">
        <line x1="12" y1="72" x2="168" y2="72" stroke={isDarkMode ? '#334155' : '#cbd5e1'} strokeDasharray="3 3" />
        <path
          d="M 20 72 A 70 54 0 0 1 160 72"
          fill="none"
          stroke={isDarkMode ? '#1e293b' : '#e2e8f0'}
          strokeWidth="3"
        />
        <path
          d={`M 20 72 A 70 54 0 0 1 ${sunX.toFixed(1)} ${sunY.toFixed(1)}`}
          fill="none"
          stroke="#f59e0b"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <circle cx={sunX} cy={sunY} r="7" fill="#fbbf24" opacity="0.28" />
        <circle cx={sunX} cy={sunY} r="4.5" fill="#f59e0b" stroke="#ffffff" strokeWidth="1.5" />
      </svg>
      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300">
        <span className="flex items-center gap-1">
          <Sunrise size={12} className="text-amber-500" />
          {formatClock(sunrise, '06:42')}
        </span>
        <span className="flex items-center gap-1">
          <Sunset size={12} className="text-orange-500" />
          {formatClock(sunset, '18:51')}
        </span>
      </div>
    </div>
  );
};

export const WindCompassWidget: React.FC<{
  speedKmh: number;
  directionDeg: number;
  isDarkMode: boolean;
}> = ({ speedKmh, directionDeg, isDarkMode }) => {
  const cardinal = formatCompassCardinal(directionDeg);
  return (
    <div
      className={`p-4 rounded-2xl border flex items-center justify-between gap-3 ${
        isDarkMode ? 'bg-slate-950/75 border-slate-800' : 'bg-slate-50 border-slate-200'
      }`}
    >
      <div className="space-y-1">
        <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
          <Compass size={14} className="text-sky-500" />
          <span>Wind Vector</span>
        </div>
        <div className="text-xl font-extrabold tabular-nums text-slate-900 dark:text-white">
          {speedKmh} <span className="text-xs font-semibold text-slate-500">km/h</span>
        </div>
        <div className="text-[11px] font-mono text-sky-600 dark:text-sky-400">
          {cardinal} ({Math.round(directionDeg)}°)
        </div>
      </div>

      <svg viewBox="0 0 80 80" className="w-16 h-16 shrink-0">
        <circle cx="40" cy="40" r="34" fill="none" stroke={isDarkMode ? '#334155' : '#cbd5e1'} strokeWidth="2" />
        <text x="40" y="14" textAnchor="middle" fontSize="9" fontWeight="700" fill="#64748b">N</text>
        <text x="68" y="43" textAnchor="middle" fontSize="9" fontWeight="700" fill="#64748b">E</text>
        <text x="40" y="73" textAnchor="middle" fontSize="9" fontWeight="700" fill="#64748b">S</text>
        <text x="12" y="43" textAnchor="middle" fontSize="9" fontWeight="700" fill="#64748b">W</text>
        <g transform={`rotate(${directionDeg} 40 40)`}>
          <polygon points="40,16 45,42 40,37 35,42" fill="#0ea5e9" />
          <polygon points="40,64 44,42 40,45 36,42" fill="#94a3b8" />
          <circle cx="40" cy="40" r="3.5" fill="#ffffff" stroke="#0ea5e9" strokeWidth="1.5" />
        </g>
      </svg>
    </div>
  );
};
