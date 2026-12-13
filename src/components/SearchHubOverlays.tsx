import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X, CloudSun, Wind, Droplets, Thermometer, MapPin, Search,
  Navigation, CheckCircle2, Globe, Download, Sparkles, Bookmark,
  Trash2, RefreshCw, History, Settings, Bell, Upload, Shield, Compass,
  BookOpen, Columns2, Quote, Activity, FileDown, Pause, Play, ArrowRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { syncCompleteWebArchive, importBrowserBookmarksFile, type SearchEvidenceScope } from '../utils/offlineWebSearchEngine';
import { getArchiveStats, clearWebArchive } from '../utils/webArchiveStorage';

/* ====================================================================== */
/* 1. LIVE WEATHER FORECAST MODAL (OPEN-METEO REAL-TIME DATA)             */
/* ====================================================================== */

interface WeatherModalProps {
  isOpen: boolean;
  isDarkMode: boolean;
  onClose: () => void;
  onRunHealthWeatherSearch: (query: string) => void;
}

interface LiveWeatherState {
  city: string;
  temperature: number;
  feelsLike: number;
  humidity: number;
  windSpeed: number;
  weatherCode: number;
  conditionLabel: string;
  uvIndex: number;
  daily: Array<{ date: string; maxTemp: number; minTemp: number; precipProb: number; code: number }>;
  healthAdvisory: string;
}

function decodeWmoCode(code: number): string {
  if (code === 0) return 'Clear Sky';
  if (code <= 3) return 'Partly Cloudy';
  if (code <= 48) return 'Mist / Fog';
  if (code <= 57) return 'Light Drizzle';
  if (code <= 67) return 'Rain Showers';
  if (code <= 77) return 'Snow / Sleet';
  if (code <= 82) return 'Heavy Rain';
  if (code >= 95) return 'Thunderstorm';
  return 'Fair Weather';
}

function computeClimateHealthAdvisory(temp: number, humidity: number, code: number): string {
  if (code >= 61 && code <= 99) {
    return 'Rain & standing water increase mosquito vector breeding. Ensure insecticide-treated nets and clear outdoor drainage.';
  }
  if (temp >= 32) {
    return 'Elevated heat stress index. Prioritize oral hydration, shade breaks between 11:00–16:00, and monitor elderly patients.';
  }
  if (humidity >= 80) {
    return 'High ambient humidity can aggravate asthma or fungal skin conditions; maintain ventilated indoor spaces.';
  }
  return 'Favorable atmospheric conditions. Ideal time for outdoor physical activity and routine community health outreach.';
}

export const LiveWeatherWorkspace: React.FC<{
  isDarkMode: boolean;
  onRunHealthWeatherSearch: (query: string) => void;
}> = ({ isDarkMode, onRunHealthWeatherSearch }) => {
  const [cityInput, setCityInput] = useState('Kampala');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [weather, setWeather] = useState<LiveWeatherState | null>(null);

  const fetchByCoords = async (lat: number, lon: number, label: string) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max&timezone=auto`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('Weather feed temporarily unreachable');
      const data = await res.json();
      const cur = data.current || {};
      const temp = Math.round(cur.temperature_2m ?? 26);
      const feels = Math.round(cur.apparent_temperature ?? temp);
      const hum = Math.round(cur.relative_humidity_2m ?? 65);
      const wind = Math.round(cur.wind_speed_10m ?? 11);
      const code = Number(cur.weather_code ?? 1);
      const dailyTimes: string[] = data.daily?.time || [];
      const daily = dailyTimes.slice(0, 5).map((d, idx) => ({
        date: new Date(d + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
        maxTemp: Math.round(data.daily.temperature_2m_max?.[idx] ?? temp + 2),
        minTemp: Math.round(data.daily.temperature_2m_min?.[idx] ?? temp - 5),
        precipProb: Math.round(data.daily.precipitation_probability_max?.[idx] ?? 10),
        code: Number(data.daily.weather_code?.[idx] ?? code)
      }));
      setWeather({
        city: label,
        temperature: temp,
        feelsLike: feels,
        humidity: hum,
        windSpeed: wind,
        weatherCode: code,
        conditionLabel: decodeWmoCode(code),
        uvIndex: Math.round(data.daily?.uv_index_max?.[0] ?? 7),
        daily,
        healthAdvisory: computeClimateHealthAdvisory(temp, hum, code)
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to fetch live weather offline.');
    } finally {
      setLoading(false);
    }
  };

  const searchCity = async (queryCity: string) => {
    const clean = queryCity.trim();
    if (!clean) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const geoRes = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(clean)}&count=1&language=en&format=json`);
      const geoData = await geoRes.json();
      const first = geoData?.results?.[0];
      if (!first) {
        setErrorMsg(`Location "${clean}" was not found. Try another city name.`);
        setLoading(false);
        return;
      }
      const label = [first.name, first.country].filter(Boolean).join(', ');
      await fetchByCoords(first.latitude, first.longitude, label);
    } catch {
      setErrorMsg('City lookup unavailable while offline.');
      setLoading(false);
    }
  };

  const useCurrentGps = () => {
    if (!navigator.geolocation) {
      void fetchByCoords(0.3476, 32.5825, 'Kampala, Uganda');
      return;
    }
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        void fetchByCoords(pos.coords.latitude, pos.coords.longitude, 'Current Location');
      },
      () => {
        void fetchByCoords(0.3476, 32.5825, 'Kampala, Uganda');
      },
      { timeout: 6000 }
    );
  };

  useEffect(() => {
    if (!weather) {
      useCurrentGps();
    }
  }, []);

  return (
    <div
      className={`w-full min-w-0 max-w-full overflow-hidden rounded-3xl border p-4 sm:p-6 shadow-sm space-y-4 sm:space-y-5 ${
        isDarkMode ? 'bg-slate-900/95 border-slate-800 text-white' : 'bg-white border-slate-200/80 text-slate-900'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 min-w-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-sky-500/15 text-sky-500 flex items-center justify-center shrink-0">
            <CloudSun size={22} />
          </div>
          <div className="min-w-0">
            <h3 className="text-base sm:text-lg font-bold tracking-tight truncate">Live Weather & Climate Health</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 break-words">Real-time Open-Meteo forecast & public health alerts</p>
          </div>
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void searchCity(cityInput);
        }}
        className="flex flex-wrap sm:flex-nowrap items-center gap-2 min-w-0"
      >
        <div className="w-full sm:w-auto sm:flex-1 min-w-0 flex items-center gap-2 px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
          <MapPin size={16} className="text-blue-500 shrink-0" />
          <input
            type="text"
            value={cityInput}
            onChange={(e) => setCityInput(e.target.value)}
            placeholder="Enter city (e.g. Kampala, Nairobi, London)..."
            className="flex-1 min-w-0 bg-transparent text-sm focus:outline-none text-slate-900 dark:text-white"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="px-4 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
        >
          Check City
        </button>
        <button
          type="button"
          onClick={useCurrentGps}
          disabled={loading}
          className="px-3.5 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
        >
          <Navigation size={14} />
          <span>My GPS</span>
        </button>
      </form>

      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-700 dark:text-amber-300">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-500 text-sm">
          <RefreshCw size={22} className="animate-spin text-blue-500" />
          <span>Updating live weather data...</span>
        </div>
      ) : weather ? (
        <div className="space-y-4">
          <div className="p-5 rounded-3xl bg-gradient-to-br from-sky-500 to-blue-600 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-xs font-semibold opacity-90 flex items-center gap-1.5">
                <MapPin size={13} />
                <span>{weather.city}</span>
              </div>
              <div className="text-4xl sm:text-5xl font-bold mt-1 tabular-nums">{weather.temperature}°C</div>
              <div className="text-sm font-medium mt-0.5 opacity-95">
                {weather.conditionLabel} · Feels like {weather.feelsLike}°C
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="px-3 py-2 rounded-2xl bg-white/15 backdrop-blur-xs">
                <Droplets size={15} className="mx-auto mb-1" />
                <div className="text-sm font-bold tabular-nums">{weather.humidity}%</div>
                <div className="text-[11px] opacity-80">Humidity</div>
              </div>
              <div className="px-3 py-2 rounded-2xl bg-white/15 backdrop-blur-xs">
                <Wind size={15} className="mx-auto mb-1" />
                <div className="text-sm font-bold tabular-nums">{weather.windSpeed} km/h</div>
                <div className="text-[11px] opacity-80">Wind</div>
              </div>
              <div className="px-3 py-2 rounded-2xl bg-white/15 backdrop-blur-xs">
                <Thermometer size={15} className="mx-auto mb-1" />
                <div className="text-sm font-bold tabular-nums">UV {weather.uvIndex}</div>
                <div className="text-[11px] opacity-80">Max UV</div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {weather.daily.map((day) => (
              <div
                key={day.date}
                className={`p-3 rounded-2xl border text-center space-y-1 ${
                  isDarkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">{day.date}</div>
                <div className="text-sm font-bold tabular-nums">
                  {day.maxTemp}° / <span className="text-slate-400">{day.minTemp}°</span>
                </div>
                <div className="text-[11px] text-sky-600 dark:text-sky-400 font-medium">{day.precipProb}% rain</div>
              </div>
            ))}
          </div>

          <div className={`p-4 rounded-2xl border space-y-2 ${
            isDarkMode ? 'bg-emerald-950/20 border-emerald-900/40' : 'bg-emerald-50 border-emerald-200'
          }`}>
            <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
              <Shield size={14} />
              <span>Public Health & Climate Guidance</span>
            </div>
            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">{weather.healthAdvisory}</p>
            <button
              type="button"
              onClick={() => onRunHealthWeatherSearch(`Climate health and malaria weather preparedness for ${weather.city}`)}
              className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
            >
              Search seasonal health protocols for {weather.city} →
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export const LiveWeatherModal: React.FC<WeatherModalProps> = ({
  isOpen,
  isDarkMode,
  onClose,
  onRunHealthWeatherSearch
}) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-md">
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto"
          >
            <button
              type="button"
              onClick={onClose}
              className="absolute top-5 right-5 z-10 p-2 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Close weather panel"
            >
              <X size={18} />
            </button>
            <LiveWeatherWorkspace
              isDarkMode={isDarkMode}
              onRunHealthWeatherSearch={(q) => {
                onClose();
                onRunHealthWeatherSearch(q);
              }}
            />
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

/* ====================================================================== */
/* 2. MAPS & NEARBY HEALTHCARE LOCATOR (INLINE WORKSPACE + MODAL)         */
/* ====================================================================== */

interface MapsModalProps {
  isOpen: boolean;
  isDarkMode: boolean;
  onClose: () => void;
  onSearchRegionHealth: (query: string) => void;
}

export const MapsLocatorWorkspace: React.FC<{
  isDarkMode: boolean;
  initialQuery?: string;
  onSearchRegionHealth: (query: string) => void;
}> = ({ isDarkMode, initialQuery, onSearchRegionHealth }) => {
  const [regionInput, setRegionInput] = useState(initialQuery?.trim() || 'Kampala, Uganda');
  const [coords, setCoords] = useState<{ lat: number; lon: number }>({ lat: 0.3476, lon: 32.5825 });
  const [locating, setLocating] = useState(false);

  const detectGps = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: Number(pos.coords.latitude.toFixed(4)), lon: Number(pos.coords.longitude.toFixed(4)) });
        setRegionInput(`${pos.coords.latitude.toFixed(3)}, ${pos.coords.longitude.toFixed(3)}`);
        setLocating(false);
      },
      () => setLocating(false),
      { timeout: 6000 }
    );
  };

  const facilityCategories = [
    { label: 'Emergency Hospitals', query: `Emergency hospitals and trauma centers in ${regionInput}` },
    { label: '24/7 Pharmacies', query: `24 hour pharmacies and essential drug dispensaries in ${regionInput}` },
    { label: 'Diagnostic Labs', query: `Medical diagnostic imaging and pathology laboratories in ${regionInput}` },
    { label: 'Maternal Clinics', query: `Maternal antenatal and pediatric health clinics in ${regionInput}` }
  ];

  return (
    <div
      className={`w-full min-w-0 max-w-full overflow-hidden rounded-3xl border p-4 sm:p-6 shadow-sm space-y-4 sm:space-y-5 ${
        isDarkMode ? 'bg-slate-900/95 border-slate-800 text-white' : 'bg-white border-slate-200/80 text-slate-900'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 min-w-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-rose-500/15 text-rose-500 flex items-center justify-center shrink-0">
            <Compass size={22} />
          </div>
          <div className="min-w-0">
            <h3 className="text-base sm:text-lg font-bold tracking-tight truncate">Maps & Health Facility Locator</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              Coordinates: <span className="font-mono tabular-nums">{coords.lat}, {coords.lon}</span>
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap sm:flex-nowrap gap-2 min-w-0">
        <div className="w-full sm:w-auto sm:flex-1 min-w-0 flex items-center gap-2 px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
          <MapPin size={16} className="text-rose-500 shrink-0" />
          <input
            type="text"
            value={regionInput}
            onChange={(e) => setRegionInput(e.target.value)}
            placeholder="Enter city, district, or landmark..."
            className="flex-1 min-w-0 bg-transparent text-sm focus:outline-none text-slate-900 dark:text-white"
          />
        </div>
        <button
          type="button"
          onClick={detectGps}
          disabled={locating}
          className="px-4 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
        >
          <Navigation size={14} className={locating ? 'animate-spin' : ''} />
          <span>{locating ? 'Locating...' : 'Use GPS'}</span>
        </button>
        <button
          type="button"
          onClick={() => onSearchRegionHealth(`Hospitals, health centers, and clinics in ${regionInput}`)}
          className="px-4 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
        >
          Search Facilities
        </button>
      </div>

      <div className="w-full h-56 sm:h-72 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950">
        <iframe
          title="Healthcare Facility Map"
          className="w-full h-full border-0"
          src={`https://www.openstreetmap.org/export/embed.html?bbox=${coords.lon - 0.06}%2C${coords.lat - 0.05}%2C${coords.lon + 0.06}%2C${coords.lat + 0.05}&layer=mapnik&marker=${coords.lat}%2C${coords.lon}`}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {facilityCategories.map((cat) => (
          <button
            key={cat.label}
            type="button"
            onClick={() => onSearchRegionHealth(cat.query)}
            className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
              isDarkMode
                ? 'bg-slate-950/60 border-slate-800 hover:border-blue-500'
                : 'bg-slate-50 border-slate-200 hover:border-blue-400'
            }`}
          >
            <span className="text-xs font-bold">{cat.label}</span>
            <Search size={14} className="text-blue-500 shrink-0" />
          </button>
        ))}
      </div>
    </div>
  );
};

export const MapsLocatorModal: React.FC<MapsModalProps> = ({
  isOpen,
  isDarkMode,
  onClose,
  onSearchRegionHealth
}) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-md">
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto"
          >
            <button
              type="button"
              onClick={onClose}
              className="absolute top-5 right-5 z-10 p-2 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Close maps modal"
            >
              <X size={18} />
            </button>
            <MapsLocatorWorkspace
              isDarkMode={isDarkMode}
              onSearchRegionHealth={(q) => {
                onClose();
                onSearchRegionHealth(q);
              }}
            />
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

/* ====================================================================== */
/* 3. HUB NAVIGATION MENU DRAWER (HAMBURGER)                              */
/* ====================================================================== */

interface HubDrawerProps {
  isOpen: boolean;
  isDarkMode: boolean;
  activeScope: SearchEvidenceScope;
  silentMonitorEnabled: boolean;
  monitoredSearchCount: number;
  monitoredPageCount: number;
  onClose: () => void;
  onChangeScope: (scope: SearchEvidenceScope) => void;
  onOpenUrlInViewer: (url: string) => void;
  onOpenCompareStudio: () => void;
  onOpenCitationWorkbench: () => void;
  onToggleSilentMonitor: (enabled: boolean) => void;
  onClearSilentMonitor: () => void;
  onExportResearchPack: () => void;
  onOpenAiWithMonitoredContext: () => void;
  currentTheme?: string;
  onSelectTheme?: (theme: string) => void;
  currentBgUrl?: string;
  onSelectBgUrl?: (url: string) => void;
  intelligenceSystem?: string;
  onSelectIntelligenceSystem?: (sys: string) => void;
}

const SCOPE_OPTIONS: Array<{ id: SearchEvidenceScope; label: string; hint: string }> = [
  { id: 'all', label: 'All Multi-Source Web', hint: 'Web + Encyclopedia + Trials' },
  { id: 'academic', label: 'Academic & PubMed', hint: 'Journals, DOIs & RCTs' },
  { id: 'guidelines', label: 'Clinical Guidelines', hint: 'WHO, UCG & Protocols' },
  { id: 'encyclopedia', label: 'Open Encyclopedia', hint: 'Structured Knowledge' },
  { id: 'news', label: 'Latest Advisories', hint: '2026 Updates & Alerts' }
];

const THEME_PRESETS = [
  { id: 'daylight', label: 'Daylight Sunrise', bg: '#1a7bf8' },
  { id: 'night', label: 'Night Obsidian', bg: '#07152e' },
  { id: 'cyber', label: 'Cyber-Light', bg: '#8b5cf6' },
  { id: 'emerald', label: 'Emerald Health', bg: '#059669' },
  { id: 'indigo', label: 'Royal Indigo', bg: '#4f46e5' }
];

const BACKGROUND_4K_PRESETS = [
  { title: 'Alpine Sunrise', url: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=2400&q=85' },
  { title: 'Serene Forest Lake', url: 'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=2400&q=85' },
  { title: 'Aurora Night Sky', url: 'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?auto=format&fit=crop&w=2400&q=85' },
  { title: 'Botanical Canopy', url: 'https://images.unsplash.com/photo-1518531933037-91b2f5f229cc?auto=format&fit=crop&w=2400&q=85' },
  { title: 'Oceanic Horizon', url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=2400&q=85' },
  { title: 'Cyber Neon', url: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=2400&q=85' }
];

const INTELLIGENCE_SYSTEMS = [
  { id: 'multi_source', label: 'Multi-Source Clinical Synthesis Engine', hint: 'Cross-references WHO, PubMed, Wikipedia, and Indexed Archive' },
  { id: 'who_guidelines', label: 'WHO Normative Guidelines & Triage', hint: 'Expert clinical protocols and emergency care algorithms' },
  { id: 'pubmed_trials', label: 'PubMed Academic & RCT Indexer', hint: 'Peer-reviewed medical trials, DOIs & evidence grades' },
  { id: 'pharmacopeia', label: 'Global Pharmacopeia & Dosing Matrix', hint: 'Adult, pediatric, renal & hepatic dosage safety' },
  { id: 'autonomous_rag', label: 'Autonomous Neural RAG & Genomic Search', hint: 'High-speed AI reasoning and precision retrieval' }
];

export const HubNavigationDrawer: React.FC<HubDrawerProps> = ({
  isOpen,
  isDarkMode,
  activeScope,
  silentMonitorEnabled,
  monitoredSearchCount,
  monitoredPageCount,
  onClose,
  onChangeScope,
  onOpenUrlInViewer,
  onOpenCompareStudio,
  onOpenCitationWorkbench,
  onToggleSilentMonitor,
  onClearSilentMonitor,
  onExportResearchPack,
  onOpenAiWithMonitoredContext,
  currentTheme = 'daylight',
  onSelectTheme,
  currentBgUrl = '',
  onSelectBgUrl,
  intelligenceSystem = 'multi_source',
  onSelectIntelligenceSystem
}) => {
  const [directUrlInput, setDirectUrlInput] = useState('');
  const [customUrlInput, setCustomUrlInput] = useState('');

  const handleLaunchUrl = (e: React.FormEvent) => {
    e.preventDefault();
    let trimmed = directUrlInput.trim();
    if (!trimmed) return;
    if (!/^https?:\/\//i.test(trimmed)) {
      trimmed = `https://${trimmed}`;
    }
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        setDirectUrlInput('');
        onClose();
        onOpenUrlInViewer(parsed.toString());
      }
    } catch {}
  };

  const handleCustomBgSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customUrlInput.trim();
    if (trimmed && onSelectBgUrl) {
      onSelectBgUrl(trimmed);
      setCustomUrlInput('');
    }
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[210] flex"
          role="dialog"
          aria-modal="true"
          aria-label="Smart Search Drawer Utilities"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-950/65 backdrop-blur-xs cursor-pointer"
          />
          <motion.aside
            initial={{ x: -340 }}
            animate={{ x: 0 }}
            exit={{ x: -340 }}
            transition={{ type: 'spring', stiffness: 330, damping: 32 }}
            className={`relative z-10 w-[350px] max-w-[90vw] h-full overflow-y-auto p-5 pb-[calc(24px+env(safe-area-inset-bottom,0px))] shadow-2xl border-r space-y-5 ${
              isDarkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <div className="font-bold text-base tracking-tight">Search Studio & Themes</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">4K Backgrounds & Intelligence Systems</div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
                aria-label="Close navigation menu"
              >
                <X size={18} />
              </button>
            </div>

            {/* 1. Intelligence Search Systems (More Powerful Than Google) */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Sparkles size={13} className="text-blue-500" />
                <span>Intelligence Search Systems</span>
              </div>
              <div className="space-y-1.5">
                {INTELLIGENCE_SYSTEMS.map((sys) => {
                  const active = intelligenceSystem === sys.id;
                  return (
                    <button
                      key={sys.id}
                      type="button"
                      onClick={() => onSelectIntelligenceSystem?.(sys.id)}
                      className={`w-full p-2.5 rounded-xl border text-left flex items-start justify-between gap-2 cursor-pointer transition-colors ${
                        active
                          ? 'bg-blue-600 text-white border-blue-500 shadow-xs'
                          : isDarkMode ? 'bg-slate-950/60 border-slate-800 hover:border-blue-500 text-slate-200' : 'bg-slate-50 border-slate-200 hover:border-blue-400 text-slate-800'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">{sys.label}</div>
                        <div className={`text-[10px] mt-0.5 line-clamp-1 ${active ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'}`}>
                          {sys.hint}
                        </div>
                      </div>
                      {active && <CheckCircle2 size={14} className="shrink-0 mt-0.5" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Search Engine Theme Studio & 4K Backgrounds */}
            <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Compass size={13} className="text-emerald-500" />
                <span>Modern Themes & 4K Backgrounds</span>
              </div>

              {/* Theme Pills */}
              <div className="grid grid-cols-2 gap-1.5">
                {THEME_PRESETS.map((th) => (
                  <button
                    key={th.id}
                    type="button"
                    onClick={() => onSelectTheme?.(th.id)}
                    className={`px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-2 cursor-pointer transition-all ${
                      currentTheme === th.id
                        ? 'border-blue-500 bg-blue-500/15 text-blue-600 dark:text-blue-400 ring-1 ring-blue-500/30'
                        : isDarkMode ? 'bg-slate-950/60 border-slate-800 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: th.bg }} />
                    <span className="truncate">{th.label}</span>
                  </button>
                ))}
              </div>

              {/* 4K Aesthetic & Natural Images Presets */}
              <div className="space-y-1.5">
                <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Select 4K Scenic / Natural Background:</div>
                <div className="grid grid-cols-2 gap-2">
                  {BACKGROUND_4K_PRESETS.map((bg) => {
                    const isSelected = currentBgUrl === bg.url;
                    return (
                      <button
                        key={bg.title}
                        type="button"
                        onClick={() => onSelectBgUrl?.(bg.url)}
                        className={`relative h-16 rounded-xl overflow-hidden border group cursor-pointer ${
                          isSelected ? 'border-blue-500 ring-2 ring-blue-500/40' : 'border-slate-700/60'
                        }`}
                      >
                        <img src={bg.url} alt={bg.title} referrerPolicy="no-referrer" className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                        <div className="absolute inset-0 bg-black/40 flex items-end p-1.5">
                          <span className="text-[10px] font-bold text-white truncate">{bg.title}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom 4K Image Download / Online URL Input */}
              <form onSubmit={handleCustomBgSubmit} className="space-y-1.5">
                <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Download or Paste Custom 4K Online Image URL:</div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="url"
                    value={customUrlInput}
                    onChange={(e) => setCustomUrlInput(e.target.value)}
                    placeholder="https://images.unsplash.com/photo-..."
                    className={`flex-1 min-w-0 px-3 py-1.5 rounded-xl border text-xs focus:outline-none focus:border-blue-500 ${
                      isDarkMode ? 'bg-slate-950 border-slate-700 text-white placeholder:text-slate-500' : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400'
                    }`}
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer shrink-0"
                  >
                    Apply
                  </button>
                </div>
              </form>
            </div>

            {/* 3. In-App Web Reader Direct URL Launcher */}
            <form onSubmit={handleLaunchUrl} className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <BookOpen size={13} className="text-blue-500" />
                <span>In-App Search Reader</span>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={directUrlInput}
                  onChange={(e) => setDirectUrlInput(e.target.value)}
                  placeholder="Open URL inside app viewer..."
                  className={`flex-1 min-w-0 px-3 py-2 rounded-xl border text-xs focus:outline-none focus:border-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-950 border-slate-700 text-white placeholder:text-slate-500'
                      : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400'
                  }`}
                />
                <button
                  type="submit"
                  aria-label="Open URL inside app viewer"
                  className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer shrink-0 flex items-center gap-1"
                >
                  <span>Read</span>
                  <ArrowRight size={12} />
                </button>
              </div>
            </form>

            {/* 4. Source & Evidence Filter Scope */}
            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Search Engine Source Scope
              </div>
              <div className="space-y-1.5">
                {SCOPE_OPTIONS.map((sc) => {
                  const selected = activeScope === sc.id;
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => {
                        onChangeScope(sc.id);
                        onClose();
                      }}
                      className={`w-full px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        selected
                          ? 'bg-blue-600 text-white border-blue-500 shadow-xs'
                          : isDarkMode
                          ? 'bg-slate-950/60 border-slate-800 hover:border-blue-500/60 text-slate-200'
                          : 'bg-slate-50 border-slate-200 hover:border-blue-400 text-slate-800'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">{sc.label}</div>
                        <div className={`text-[10px] truncate ${selected ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'}`}>
                          {sc.hint}
                        </div>
                      </div>
                      {selected && <CheckCircle2 size={14} className="shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 5. Drawer-Exclusive Analytical Utilities */}
            <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1 pb-1">
                Analysis & Reference Workbench
              </div>
              {[
                {
                  label: 'Side-by-Side Result Comparator',
                  sub: 'Compare treatments, specs or papers',
                  icon: Columns2,
                  action: onOpenCompareStudio
                },
                {
                  label: 'Citation & Bibliography Formatter',
                  sub: 'Copy APA, AMA, Vancouver & BibTeX',
                  icon: Quote,
                  action: onOpenCitationWorkbench
                },
                {
                  label: 'Export Digested Research Pack',
                  sub: 'Save full Markdown brief & links',
                  icon: FileDown,
                  action: onExportResearchPack
                }
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => {
                    onClose();
                    item.action();
                  }}
                  className="w-full px-3 py-2.5 rounded-2xl hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center gap-3 transition-colors cursor-pointer text-left"
                >
                  <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                    <item.icon size={16} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold truncate">{item.label}</div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">{item.sub}</div>
                  </div>
                </button>
              ))}
            </div>

            {/* 6. Silent AI Monitor Status & Controls */}
            <div className={`p-3.5 rounded-2xl border space-y-2.5 ${
              isDarkMode ? 'bg-slate-950/80 border-slate-800' : 'bg-slate-50 border-slate-200'
            }`}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Activity size={15} className={silentMonitorEnabled ? 'text-emerald-500' : 'text-slate-400'} />
                  <span className="text-xs font-bold">Silent AI Search Monitor</span>
                </div>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                  silentMonitorEnabled
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                }`}>
                  {silentMonitorEnabled ? 'Active' : 'Paused'}
                </span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                Silently indexes your queries and opened pages ({monitoredSearchCount} searches · {monitoredPageCount} reader pages) so on-demand AI responds instantly when asked.
              </p>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAiWithMonitoredContext();
                  }}
                  className="flex-1 px-2.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Sparkles size={12} />
                  <span>Ask AI Now</span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleSilentMonitor(!silentMonitorEnabled)}
                  className="px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-[11px] font-semibold flex items-center gap-1 cursor-pointer hover:border-blue-500"
                >
                  {silentMonitorEnabled ? <Pause size={11} /> : <Play size={11} />}
                  <span>{silentMonitorEnabled ? 'Pause' : 'Resume'}</span>
                </button>
                <button
                  type="button"
                  onClick={onClearSilentMonitor}
                  title="Clear monitored search context"
                  className="px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-[11px] font-semibold text-rose-500 hover:border-rose-400 cursor-pointer flex items-center gap-1"
                >
                  <Trash2 size={11} />
                </button>
              </div>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};

/* ====================================================================== */
/* 4. SETTINGS & OFFLINE KNOWLEDGE ARCHIVE MODAL                          */
/* ====================================================================== */

interface SettingsModalProps {
  isOpen: boolean;
  isDarkMode: boolean;
  onToggleTheme: (dark: boolean) => void;
  onClose: () => void;
  onArchiveUpdated?: (msg: string) => void;
}

export const HubSettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  isDarkMode,
  onToggleTheme,
  onClose,
  onArchiveUpdated
}) => {
  const [syncing, setSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState<string>('');
  const [stats, setStats] = useState<{ totalWebPages: number; totalAiSyntheses: number; totalBrowserImports: number; estimatedSizeKb: number } | null>(null);

  const loadStats = async () => {
    try {
      const s = await getArchiveStats();
      setStats(s);
    } catch {}
  };

  useEffect(() => {
    if (isOpen) {
      void loadStats();
    }
  }, [isOpen]);

  const handleSyncArchive = async () => {
    setSyncing(true);
    setSyncStatus('Starting local archive index...');
    try {
      const res = await syncCompleteWebArchive((_pct, msg) => setSyncStatus(msg));
      await loadStats();
      onArchiveUpdated?.(`Synced ${res.totalSaved} reference pages for offline search.`);
    } catch {
      setSyncStatus('Archive sync paused. Local indexed corpus remains active.');
    } finally {
      setSyncing(false);
    }
  };

  const handleClearCache = async () => {
    await clearWebArchive();
    await loadStats();
    setSyncStatus('Cleared custom web archive cache.');
  };

  const handleBookmarkImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const count = await importBrowserBookmarksFile(text);
    await loadStats();
    setSyncStatus(`Imported ${count} bookmarks into local search index.`);
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[210] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-md">
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            className={`w-full max-w-lg max-h-[85dvh] overflow-y-auto rounded-3xl border p-4 sm:p-6 shadow-2xl space-y-5 ${
              isDarkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <Settings size={20} className="text-blue-600 dark:text-blue-400" />
                <h3 className="text-lg font-bold">Search Hub Settings</h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 cursor-pointer"
                aria-label="Close settings"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3 text-sm">
              {/* Theme Switch */}
              <div className={`p-4 rounded-2xl border flex items-center justify-between ${
                isDarkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'
              }`}>
                <div>
                  <div className="font-bold">Appearance Mode</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Switch between daylight sunrise and night mode</div>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleTheme(!isDarkMode)}
                  className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  {isDarkMode ? 'Switch to Light' : 'Switch to Dark'}
                </button>
              </div>

              {/* Offline Index Controls */}
              <div className={`p-4 rounded-2xl border space-y-3 ${
                isDarkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'
              }`}>
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-bold">Offline Web & Medical Archive</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {stats
                        ? `${stats.totalWebPages} web pages · ${stats.totalAiSyntheses} AI briefs · ${stats.totalBrowserImports} bookmarks`
                        : 'Checking local IndexedDB archive...'}
                    </div>
                  </div>
                </div>

                {syncStatus && (
                  <div className="text-xs font-medium text-blue-600 dark:text-blue-400 bg-blue-500/10 px-3 py-2 rounded-xl">
                    {syncStatus}
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleSyncArchive}
                    disabled={syncing}
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download size={14} />
                    <span>{syncing ? 'Syncing Archive...' : 'Sync Complete Offline Pack'}</span>
                  </button>

                  <label className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                    <Upload size={14} />
                    <span>Import Bookmarks</span>
                    <input type="file" accept=".html,.json,.txt" onChange={handleBookmarkImport} className="hidden" />
                  </label>

                  <button
                    type="button"
                    onClick={handleClearCache}
                    className="px-3.5 py-2 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 size={13} />
                    <span>Clear Cache</span>
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};
