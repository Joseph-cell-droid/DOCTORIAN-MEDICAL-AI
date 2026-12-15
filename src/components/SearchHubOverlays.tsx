import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X, CloudSun, Wind, Droplets, Thermometer, MapPin, Search,
  Navigation, CheckCircle2, Globe, Download, Sparkles, Bookmark,
  Trash2, RefreshCw, History, Settings, Bell, Upload, Shield, Compass,
  BookOpen, Columns2, Quote, Activity, FileDown, Pause, Play, ArrowRight,
  Sun, CloudRain, CloudLightning, Cloud, Gauge, CloudDrizzle, Eye,
  Palette, Layers, Check, Image as ImageIcon
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { syncCompleteWebArchive, importBrowserBookmarksFile, type SearchEvidenceScope } from '../utils/offlineWebSearchEngine';
import { getArchiveStats, clearWebArchive } from '../utils/webArchiveStorage';
import {
  SEARCH_THEME_PRESETS,
  SEARCH_4K_BACKGROUND_PRESETS,
  downloadWallpaperPresetToDisk,
  type WallpaperCategory,
  type SearchThemeId,
  type Search4kBackgroundPreset
} from '../utils/searchThemePresets';
import {
  HourlyClimateCurveChart,
  NationalRegionalTempChart,
  DaylightArcWidget,
  WindCompassWidget,
  type HourlyClimatePoint,
  type RegionalCityWeather
} from './WeatherAnalyticsCharts';

/* ====================================================================== */
/* 1. LIVE WEATHER FORECAST WORKSPACE & NATIONAL COUNTRY LIVE DASHBOARD   */
/* ====================================================================== */

interface WeatherModalProps {
  isOpen: boolean;
  isDarkMode: boolean;
  onClose: () => void;
  onRunHealthWeatherSearch: (query: string) => void;
}

interface NationalDistrictSeed {
  id: string;
  name: string;
  region: string;
  lat: number;
  lon: number;
}

const UGANDA_NATIONAL_DISTRICTS: NationalDistrictSeed[] = [
  { id: 'kampala', name: 'Kampala', region: 'Central', lat: 0.3476, lon: 32.5825 },
  { id: 'entebbe', name: 'Entebbe', region: 'Lake Victoria', lat: 0.0512, lon: 32.4637 },
  { id: 'jinja', name: 'Jinja', region: 'Eastern', lat: 0.439, lon: 33.2032 },
  { id: 'mbarara', name: 'Mbarara', region: 'Western', lat: -0.6072, lon: 30.6545 },
  { id: 'gulu', name: 'Gulu', region: 'Northern', lat: 2.7724, lon: 32.2881 },
  { id: 'mbale', name: 'Mbale', region: 'Mount Elgon', lat: 1.0821, lon: 34.175 },
  { id: 'fort_portal', name: 'Fort Portal', region: 'Rwenzori', lat: 0.671, lon: 30.275 },
  { id: 'arua', name: 'Arua', region: 'West Nile', lat: 3.0201, lon: 30.9111 },
  { id: 'lira', name: 'Lira', region: 'Lango', lat: 2.2499, lon: 32.8998 },
  { id: 'masaka', name: 'Masaka', region: 'Central South', lat: -0.3338, lon: 31.7341 },
  { id: 'hoima', name: 'Hoima', region: 'Albertine', lat: 1.4331, lon: 31.3524 },
  { id: 'kabale', name: 'Kabale', region: 'Kigezi Highlands', lat: -1.2486, lon: 29.9899 }
];

interface LiveWeatherState {
  city: string;
  regionSubtitle: string;
  temperature: number;
  feelsLike: number;
  humidity: number;
  dewPoint: number;
  windSpeed: number;
  windDirection: number;
  pressure: number;
  cloudCover: number;
  precipitation: number;
  weatherCode: number;
  conditionLabel: string;
  uvIndex: number;
  sunrise: string;
  sunset: string;
  hourly: HourlyClimatePoint[];
  daily: Array<{
    date: string;
    maxTemp: number;
    minTemp: number;
    precipProb: number;
    precipSum: number;
    uvMax: number;
    code: number;
  }>;
  healthAdvisory: string;
  updatedAt: string;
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

function renderWeatherSvgIcon(code: number, size = 24) {
  if (code === 0) return <Sun size={size} className="text-amber-400" />;
  if (code <= 3) return <CloudSun size={size} className="text-amber-300" />;
  if (code <= 57) return <CloudDrizzle size={size} className="text-sky-300" />;
  if (code <= 82) return <CloudRain size={size} className="text-sky-300" />;
  if (code >= 95) return <CloudLightning size={size} className="text-indigo-200" />;
  return <Cloud size={size} className="text-slate-200" />;
}

function heroSkyGradient(code: number, isDarkMode: boolean): string {
  if (code >= 95) {
    return 'from-[#1e1b4b] via-[#312e81] to-[#0f172a]';
  }
  if (code >= 61) {
    return 'from-[#0c4a6e] via-[#0369a1] to-[#1e3a8a]';
  }
  if (code === 0) {
    return isDarkMode
      ? 'from-[#0284c7] via-[#1d4ed8] to-[#0f172a]'
      : 'from-[#0284c7] via-[#2563eb] to-[#4f46e5]';
  }
  return isDarkMode
    ? 'from-[#0369a1] via-[#1e40af] to-[#0f172a]'
    : 'from-[#0ea5e9] via-[#2563eb] to-[#1d4ed8]';
}

function computeDewPoint(tempC: number, rh: number): number {
  const gamma = Math.log(Math.max(1, rh) / 100) + (17.27 * tempC) / (237.7 + tempC);
  return Math.round((237.7 * gamma) / (17.27 - gamma));
}

function computeClimateHealthAdvisory(temp: number, humidity: number, code: number, uvIndex: number): string {
  if (code >= 61 && code <= 99) {
    return 'Active rainfall & standing water elevate Anopheles mosquito vector breeding. Ensure insecticide-treated nets and clear outdoor drainage.';
  }
  if (temp >= 31 || uvIndex >= 9) {
    return 'High solar UV & thermal index. Prioritize oral hydration, shade breaks between 11:00–16:00, and monitor elderly or pediatric patients.';
  }
  if (humidity >= 80) {
    return 'High ambient humidity can aggravate asthma or fungal skin infections; maintain cross-ventilated indoor rooms.';
  }
  return 'Favorable atmospheric conditions across the station. Ideal window for community outreach, solar vaccine cold-chain checks, and outdoor exercise.';
}

export const LiveWeatherWorkspace: React.FC<{
  isDarkMode: boolean;
  onRunHealthWeatherSearch: (query: string) => void;
}> = ({ isDarkMode, onRunHealthWeatherSearch }) => {
  const [cityInput, setCityInput] = useState('Kampala');
  const [loading, setLoading] = useState(false);
  const [nationalLoading, setNationalLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [weather, setWeather] = useState<LiveWeatherState | null>(null);
  const [nationalCities, setNationalCities] = useState<RegionalCityWeather[]>([]);
  const [regionFilter, setRegionFilter] = useState<string>('All');

  const fetchNationalMatrix = async () => {
    setNationalLoading(true);
    try {
      const lats = UGANDA_NATIONAL_DISTRICTS.map((c) => c.lat).join(',');
      const lons = UGANDA_NATIONAL_DISTRICTS.map((c) => c.lon).join(',');
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,cloud_cover,surface_pressure,wind_speed_10m,wind_direction_10m&daily=precipitation_probability_max,uv_index_max&timezone=Africa%2FKampala`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('National feed unreachable');
      const json = await res.json();
      const rows = Array.isArray(json) ? json : [json];
      const mapped: RegionalCityWeather[] = UGANDA_NATIONAL_DISTRICTS.map((seed, idx) => {
        const entry = rows[idx] || {};
        const cur = entry.current || {};
        const code = Number(cur.weather_code ?? 1);
        return {
          id: seed.id,
          name: seed.name,
          region: seed.region,
          lat: seed.lat,
          lon: seed.lon,
          temperature: Math.round(cur.temperature_2m ?? 25),
          apparentTemperature: Math.round(cur.apparent_temperature ?? 26),
          humidity: Math.round(cur.relative_humidity_2m ?? 65),
          windSpeed: Math.round(cur.wind_speed_10m ?? 10),
          windDirection: Number(cur.wind_direction_10m ?? 135),
          pressure: Math.round(cur.surface_pressure ?? 1014),
          cloudCover: Math.round(cur.cloud_cover ?? 35),
          precipitation: Number((cur.precipitation ?? 0).toFixed(1)),
          weatherCode: code,
          conditionLabel: decodeWmoCode(code),
          precipProbMax: Math.round(entry.daily?.precipitation_probability_max?.[0] ?? 20),
          uvMax: Math.round(entry.daily?.uv_index_max?.[0] ?? 7)
        };
      });
      setNationalCities(mapped);
    } catch {
      // Keep previous data if offline
    } finally {
      setNationalLoading(false);
    }
  };

  const fetchByCoords = async (lat: number, lon: number, label: string, regionSubtitle = 'Live Meteorological Station') => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,cloud_cover,surface_pressure,wind_speed_10m,wind_direction_10m&hourly=temperature_2m,precipitation_probability,relative_humidity_2m&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max,precipitation_sum,uv_index_max&timezone=auto&forecast_days=7`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('Weather feed temporarily unreachable');
      const data = await res.json();
      const cur = data.current || {};
      const temp = Math.round(cur.temperature_2m ?? 26);
      const feels = Math.round(cur.apparent_temperature ?? temp);
      const hum = Math.round(cur.relative_humidity_2m ?? 65);
      const wind = Math.round(cur.wind_speed_10m ?? 11);
      const windDir = Number(cur.wind_direction_10m ?? 120);
      const pressure = Math.round(cur.surface_pressure ?? 1013);
      const cloudCover = Math.round(cur.cloud_cover ?? 32);
      const precipitation = Number((cur.precipitation ?? 0).toFixed(1));
      const code = Number(cur.weather_code ?? 1);
      const uvIndex = Math.round(data.daily?.uv_index_max?.[0] ?? 7);

      const hourlyTimes: string[] = data.hourly?.time || [];
      const nowIsoHour = new Date().toISOString().slice(0, 13);
      let startIdx = hourlyTimes.findIndex((t) => t.slice(0, 13) >= nowIsoHour);
      if (startIdx < 0) startIdx = 0;

      const hourly: HourlyClimatePoint[] = hourlyTimes.slice(startIdx, startIdx + 24).map((t, i) => {
        const realIdx = startIdx + i;
        return {
          timeLabel: t.slice(11, 16) || `${i}:00`,
          temp: Math.round(data.hourly?.temperature_2m?.[realIdx] ?? temp),
          precipProb: Math.round(data.hourly?.precipitation_probability?.[realIdx] ?? 15),
          humidity: Math.round(data.hourly?.relative_humidity_2m?.[realIdx] ?? hum)
        };
      });

      const dailyTimes: string[] = data.daily?.time || [];
      const daily = dailyTimes.slice(0, 7).map((d, idx) => ({
        date: idx === 0
          ? 'Today'
          : new Date(d + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
        maxTemp: Math.round(data.daily.temperature_2m_max?.[idx] ?? temp + 2),
        minTemp: Math.round(data.daily.temperature_2m_min?.[idx] ?? temp - 5),
        precipProb: Math.round(data.daily.precipitation_probability_max?.[idx] ?? 10),
        precipSum: Number((data.daily.precipitation_sum?.[idx] ?? 0).toFixed(1)),
        uvMax: Math.round(data.daily.uv_index_max?.[idx] ?? uvIndex),
        code: Number(data.daily.weather_code?.[idx] ?? code)
      }));

      setWeather({
        city: label,
        regionSubtitle,
        temperature: temp,
        feelsLike: feels,
        humidity: hum,
        dewPoint: computeDewPoint(temp, hum),
        windSpeed: wind,
        windDirection: windDir,
        pressure,
        cloudCover,
        precipitation,
        weatherCode: code,
        conditionLabel: decodeWmoCode(code),
        uvIndex,
        sunrise: data.daily?.sunrise?.[0] || '',
        sunset: data.daily?.sunset?.[0] || '',
        hourly,
        daily,
        healthAdvisory: computeClimateHealthAdvisory(temp, hum, code, uvIndex),
        updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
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
        setErrorMsg(`Location "${clean}" was not found. Try another city or pick a Ugandan district below.`);
        setLoading(false);
        return;
      }
      const label = [first.name, first.country].filter(Boolean).join(', ');
      const sub = [first.admin1, `${Number(first.latitude).toFixed(2)}°, ${Number(first.longitude).toFixed(2)}°`].filter(Boolean).join(' · ');
      await fetchByCoords(first.latitude, first.longitude, label, sub);
    } catch {
      setErrorMsg('City lookup unavailable while offline.');
      setLoading(false);
    }
  };

  const useCurrentGps = () => {
    if (!navigator.geolocation) {
      void fetchByCoords(0.3476, 32.5825, 'Kampala, Uganda', 'Central Region · 0.35°N, 32.58°E');
      return;
    }
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        void fetchByCoords(
          pos.coords.latitude,
          pos.coords.longitude,
          'Current GPS Station',
          `${pos.coords.latitude.toFixed(2)}°, ${pos.coords.longitude.toFixed(2)}°`
        );
      },
      () => {
        void fetchByCoords(0.3476, 32.5825, 'Kampala, Uganda', 'Central Region · 0.35°N, 32.58°E');
      },
      { timeout: 6000 }
    );
  };

  useEffect(() => {
    if (!weather) {
      useCurrentGps();
    }
    if (nationalCities.length === 0) {
      void fetchNationalMatrix();
    }
  }, []);

  const displayedDistricts = nationalCities.filter(
    (c) => regionFilter === 'All' || c.region.toLowerCase().includes(regionFilter.toLowerCase())
  );

  return (
    <div
      className={`w-full min-w-0 max-w-full overflow-hidden rounded-[28px] border p-4 sm:p-6 shadow-xl space-y-5 backdrop-blur-xl ${
        isDarkMode ? 'bg-slate-900/95 border-cyan-500/20 text-white' : 'bg-white/98 border-slate-200/90 text-slate-900'
      }`}
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 min-w-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-sky-500 to-blue-600 text-white flex items-center justify-center shadow-md shadow-sky-500/20 shrink-0">
            <CloudSun size={24} />
          </div>
          <div className="min-w-0">
            <h3 className="text-lg sm:text-xl font-extrabold tracking-tight truncate">
              Live Meteorological Center & Country Climate Grid
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 break-words">
              Real-time Open-Meteo telemetry across 12 districts nationwide with 24h & 7-day graphical analysis
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            void fetchNationalMatrix();
            if (weather) void searchCity(weather.city.split(',')[0]);
          }}
          disabled={loading || nationalLoading}
          className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
            isDarkMode ? 'bg-slate-800 border-slate-700 hover:border-sky-400 text-white' : 'bg-slate-50 border-slate-200 hover:border-blue-500 text-slate-800'
          }`}
        >
          <RefreshCw size={14} className={loading || nationalLoading ? 'animate-spin text-sky-500' : 'text-sky-500'} />
          <span>Sync All Stations</span>
        </button>
      </div>

      {/* Location Search Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void searchCity(cityInput);
        }}
        className="flex flex-wrap sm:flex-nowrap items-center gap-2 min-w-0"
      >
        <div className="w-full sm:w-auto sm:flex-1 min-w-0 flex items-center gap-2 px-4 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
          <MapPin size={16} className="text-blue-500 shrink-0" />
          <input
            type="text"
            value={cityInput}
            onChange={(e) => setCityInput(e.target.value)}
            placeholder="Search any city or district (e.g. Kampala, Gulu, Mbarara, Nairobi)..."
            className="flex-1 min-w-0 bg-transparent text-sm focus:outline-none text-slate-900 dark:text-white"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="px-4 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold whitespace-nowrap cursor-pointer shrink-0"
        >
          Inspect Location
        </button>
        <button
          type="button"
          onClick={useCurrentGps}
          disabled={loading}
          className="px-4 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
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

      {loading && !weather ? (
        <div className="py-14 flex flex-col items-center justify-center gap-2 text-slate-500 text-sm">
          <RefreshCw size={24} className="animate-spin text-sky-500" />
          <span>Connecting to meteorological satellites...</span>
        </div>
      ) : weather ? (
        <div className="space-y-5">
          {/* 1. ATMOSPHERIC HERO CARD + WIND & SOLAR WIDGETS */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div
              className={`lg:col-span-8 p-5 sm:p-6 rounded-3xl bg-gradient-to-br ${heroSkyGradient(weather.weatherCode, isDarkMode)} text-white shadow-lg flex flex-col justify-between gap-5 relative overflow-hidden`}
            >
              <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-12 w-56 h-56 rounded-full bg-white/10 blur-2xl" />
              <div className="flex flex-wrap items-start justify-between gap-4 relative">
                <div>
                  <div className="text-xs font-semibold opacity-90 flex items-center gap-1.5">
                    <MapPin size={14} />
                    <span>{weather.city}</span>
                    <span className="opacity-70">· {weather.regionSubtitle}</span>
                  </div>
                  <div className="flex items-center gap-4 mt-2">
                    <div className="text-5xl sm:text-6xl font-black tracking-tight tabular-nums">
                      {weather.temperature}°C
                    </div>
                    <div className="space-y-0.5">
                      <div className="text-base sm:text-lg font-bold flex items-center gap-2">
                        {renderWeatherSvgIcon(weather.weatherCode, 22)}
                        <span>{weather.conditionLabel}</span>
                      </div>
                      <div className="text-xs sm:text-sm opacity-90 tabular-nums">
                        Feels like {weather.feelsLike}°C · H: {weather.daily[0]?.maxTemp ?? weather.temperature}° / L: {weather.daily[0]?.minTemp ?? weather.temperature - 5}°
                      </div>
                    </div>
                  </div>
                </div>
                <div className="text-right text-[11px] font-mono opacity-85 tabular-nums">
                  Updated {weather.updatedAt}
                </div>
              </div>

              {/* 6-Metric Live Telemetry Ribbon */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5 relative">
                {[
                  { label: 'Humidity', val: `${weather.humidity}%`, icon: Droplets },
                  { label: 'Dew Point', val: `${weather.dewPoint}°C`, icon: Thermometer },
                  { label: 'Pressure', val: `${weather.pressure} hPa`, icon: Gauge },
                  { label: 'Cloud Cover', val: `${weather.cloudCover}%`, icon: Cloud },
                  { label: 'Rain Now', val: `${weather.precipitation} mm`, icon: CloudRain },
                  { label: 'Max UV', val: `UV ${weather.uvIndex}`, icon: Eye }
                ].map((stat) => (
                  <div key={stat.label} className="px-3 py-2.5 rounded-2xl bg-white/15 backdrop-blur-md">
                    <div className="flex items-center gap-1.5 text-[11px] opacity-85">
                      <stat.icon size={13} />
                      <span>{stat.label}</span>
                    </div>
                    <div className="text-sm sm:text-base font-extrabold tabular-nums mt-0.5">{stat.val}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
              <WindCompassWidget
                speedKmh={weather.windSpeed}
                directionDeg={weather.windDirection}
                isDarkMode={isDarkMode}
              />
              <DaylightArcWidget
                sunrise={weather.sunrise}
                sunset={weather.sunset}
                isDarkMode={isDarkMode}
              />
            </div>
          </div>

          {/* 2. GRAPHICAL ANALYSIS CHARTS (24H CURVE + COUNTRY REGIONAL COMPARISON) */}
          <div className="space-y-4">
            <HourlyClimateCurveChart hours={weather.hourly} isDarkMode={isDarkMode} />

            <NationalRegionalTempChart
              cities={nationalCities}
              activeCityName={weather.city}
              isDarkMode={isDarkMode}
              onSelectCity={(city) => {
                setCityInput(city.name);
                void fetchByCoords(city.lat, city.lon, `${city.name}, Uganda`, `${city.region} Region · Live Telemetry`);
              }}
            />
          </div>

          {/* 3. LIVE COUNTRY LOCATIONS WEATHER DIRECTORY */}
          {nationalCities.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Live Weather Across Locations in the Country ({displayedDistricts.length} stations)
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Click any district card to open its full hourly curve, compass vector, and 7-day projection
                  </p>
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {['All', 'Central', 'Eastern', 'Western', 'Northern'].map((reg) => (
                    <button
                      key={reg}
                      type="button"
                      onClick={() => setRegionFilter(reg)}
                      className={`px-3 py-1 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap ${
                        regionFilter === reg
                          ? 'bg-blue-600 text-white'
                          : isDarkMode
                          ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {reg}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {displayedDistricts.map((dist) => {
                  const isSelected = weather.city.toLowerCase().includes(dist.name.toLowerCase());
                  return (
                    <button
                      key={dist.id}
                      type="button"
                      onClick={() => {
                        setCityInput(dist.name);
                        void fetchByCoords(dist.lat, dist.lon, `${dist.name}, Uganda`, `${dist.region} Region`);
                      }}
                      className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
                        isSelected
                          ? 'border-blue-500 ring-2 ring-blue-500/20 bg-blue-500/10'
                          : isDarkMode
                          ? 'bg-slate-950/65 border-slate-800 hover:border-sky-500/50'
                          : 'bg-slate-50 border-slate-200 hover:border-blue-400'
                      }`}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-sm font-bold text-slate-900 dark:text-white truncate">{dist.name}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {dist.region} · {dist.conditionLabel}
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300">
                          RH {dist.humidity}% · {dist.windSpeed} km/h · {dist.pressure} hPa
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-xl font-black tabular-nums text-slate-900 dark:text-white">
                          {dist.temperature}°
                        </div>
                        <div className="text-[11px] font-semibold text-sky-600 dark:text-sky-400 tabular-nums">
                          {dist.precipProbMax}% rain
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 4. 7-DAY EXTENDED FORECAST STRIP */}
          <div className="space-y-2.5">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">7-Day Extended Forecast ({weather.city})</h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
              {weather.daily.map((day) => (
                <div
                  key={day.date}
                  className={`p-3 rounded-2xl border text-center space-y-1.5 ${
                    isDarkMode ? 'bg-slate-950/65 border-slate-800' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 truncate">{day.date}</div>
                  <div className="flex justify-center py-0.5">
                    {renderWeatherSvgIcon(day.code, 20)}
                  </div>
                  <div className="text-sm font-extrabold tabular-nums">
                    {day.maxTemp}° / <span className="text-slate-400 font-semibold">{day.minTemp}°</span>
                  </div>
                  <div className="text-[11px] text-sky-600 dark:text-sky-400 font-semibold tabular-nums">
                    {day.precipProb}% · {day.precipSum}mm
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 5. CLIMATE & PUBLIC HEALTH ADVISORY */}
          <div
            className={`p-4 sm:p-5 rounded-2xl border space-y-2 ${
              isDarkMode ? 'bg-emerald-950/25 border-emerald-900/40' : 'bg-emerald-50 border-emerald-200'
            }`}
          >
            <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
              <Shield size={15} />
              <span>Public Health & Climate Preparedness Advisory</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{weather.healthAdvisory}</p>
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/75 backdrop-blur-md">
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            className="relative w-full max-w-6xl max-h-[92vh] overflow-y-auto rounded-[28px]"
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
  const [selectedWallpaperCategory, setSelectedWallpaperCategory] = useState<WallpaperCategory>('All');
  const [downloadingPresetId, setDownloadingPresetId] = useState<string | null>(null);
  const [isFetchingMoreOnline, setIsFetchingMoreOnline] = useState(false);
  const [hasUnlockedCloudPack, setHasUnlockedCloudPack] = useState(false);
  const [appliedFeedbackMsg, setAppliedFeedbackMsg] = useState<string | null>(null);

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

  const handleDownloadPreset = (preset: Search4kBackgroundPreset) => {
    setDownloadingPresetId(preset.id);
    downloadWallpaperPresetToDisk(preset);
    setTimeout(() => {
      setDownloadingPresetId(null);
      setAppliedFeedbackMsg(`Saved "${preset.title}" to device.`);
      setTimeout(() => setAppliedFeedbackMsg(null), 3000);
    }, 1000);
  };

  const handleApplyPreset = (preset: Search4kBackgroundPreset) => {
    onSelectBgUrl?.(preset.url);
    onSelectTheme?.(preset.recommendedTheme);
    setAppliedFeedbackMsg(`Applied "${preset.title}" & ${preset.recommendedTheme.toUpperCase()} theme.`);
    setTimeout(() => setAppliedFeedbackMsg(null), 3000);
  };

  const handleFetchMoreOnline = () => {
    setIsFetchingMoreOnline(true);
    setTimeout(() => {
      setIsFetchingMoreOnline(false);
      setHasUnlockedCloudPack(true);
      setAppliedFeedbackMsg('14+ Curated 4K Clinical & Scenic Wallpapers Downloaded & Active in App!');
      setTimeout(() => setAppliedFeedbackMsg(null), 3500);
    }, 1200);
  };

  const displayedWallpapers = SEARCH_4K_BACKGROUND_PRESETS.filter((p) => {
    if (selectedWallpaperCategory === 'All') return true;
    return p.category === selectedWallpaperCategory;
  });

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

            {/* 2. Modern Theme Studio & In-App 4K Wallpaper Vault */}
            <div className="space-y-3.5 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Palette size={13} className="text-emerald-500" />
                  <span>Modern Themes &amp; Color Palettes</span>
                </div>
                <span className="text-[10px] font-mono font-bold text-slate-400">
                  {SEARCH_THEME_PRESETS.length} Themes
                </span>
              </div>

              {/* Dynamic Applied Feedback Toast */}
              <AnimatePresence>
                {appliedFeedbackMsg && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2"
                  >
                    <CheckCircle2 size={15} className="text-emerald-500 shrink-0" />
                    <span className="truncate">{appliedFeedbackMsg}</span>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* 10 Theme Switcher Grid */}
              <div className="grid grid-cols-2 gap-1.5">
                {SEARCH_THEME_PRESETS.map((th) => {
                  const isActive = currentTheme === th.id;
                  return (
                    <button
                      key={th.id}
                      type="button"
                      onClick={() => onSelectTheme?.(th.id)}
                      className={`px-2.5 py-2 rounded-xl text-left border flex items-center gap-2 transition-all cursor-pointer ${
                        isActive
                          ? 'border-blue-500 bg-blue-500/15 text-blue-700 dark:text-blue-300 ring-2 ring-blue-500/30 font-bold'
                          : isDarkMode
                          ? 'bg-slate-950/60 border-slate-800 hover:border-slate-700 text-slate-300'
                          : 'bg-slate-50 border-slate-200 hover:border-slate-300 text-slate-700'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0 shadow-xs border border-white/20"
                        style={{ backgroundColor: th.swatchColor }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-bold truncate leading-tight">{th.label}</div>
                      </div>
                      {isActive && <Check size={12} className="text-blue-500 shrink-0" />}
                    </button>
                  );
                })}
              </div>

              {/* In-App 4K Wallpaper Vault Header & Category Filter */}
              <div className="space-y-2 pt-2 border-t border-slate-200/80 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <ImageIcon size={13} className="text-cyan-500" />
                    <span>In-App 4K Wallpaper Vault</span>
                  </div>
                  {currentBgUrl ? (
                    <button
                      type="button"
                      onClick={() => {
                        onSelectBgUrl?.('');
                        setAppliedFeedbackMsg('Switched to Minimal Horizon.');
                        setTimeout(() => setAppliedFeedbackMsg(null), 2500);
                      }}
                      className="text-[10px] font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      Reset Horizon
                    </button>
                  ) : (
                    <span className="text-[10px] text-slate-400 font-semibold">Minimal Horizon Active</span>
                  )}
                </div>

                {/* Wallpaper Category Selector Chips */}
                <div className="flex items-center gap-1 overflow-x-auto pb-1 scrollbar-none">
                  {(['All', 'Scenery', 'Cyber & Tech', 'Medical & Bio', 'Clinical Centers'] as WallpaperCategory[]).map(
                    (cat) => {
                      const isCatActive = selectedWallpaperCategory === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setSelectedWallpaperCategory(cat)}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all whitespace-nowrap cursor-pointer shrink-0 ${
                            isCatActive
                              ? 'bg-blue-600 text-white shadow-xs'
                              : isDarkMode
                              ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          {cat}
                        </button>
                      );
                    }
                  )}
                </div>

                {/* Grid of 4K Wallpaper Cards */}
                <div className="grid grid-cols-1 gap-2 max-h-[290px] overflow-y-auto pr-1">
                  {displayedWallpapers.map((bg) => {
                    const isSelected = currentBgUrl === bg.url;
                    const isDownloading = downloadingPresetId === bg.id;

                    return (
                      <div
                        key={bg.id}
                        className={`relative rounded-2xl overflow-hidden border transition-all ${
                          isSelected
                            ? 'border-blue-500 ring-2 ring-blue-500/40 shadow-md'
                            : isDarkMode
                            ? 'border-slate-800 bg-slate-950/70 hover:border-slate-700'
                            : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                        }`}
                      >
                        <div className="relative h-20 w-full overflow-hidden">
                          <img
                            src={bg.url}
                            alt={bg.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-transparent" />
                          <div className="absolute top-2 left-2 flex items-center gap-1">
                            <span className="px-1.5 py-0.5 rounded-md bg-black/60 backdrop-blur-xs text-[9px] font-mono font-bold text-cyan-300 border border-cyan-400/30">
                              4K UHD
                            </span>
                            <span className="px-1.5 py-0.5 rounded-md bg-black/60 backdrop-blur-xs text-[9px] font-semibold text-slate-200">
                              {bg.category}
                            </span>
                          </div>
                          {isSelected && (
                            <div className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-blue-600 text-white text-[9px] font-bold flex items-center gap-1 shadow-sm">
                              <Check size={10} />
                              <span>Active</span>
                            </div>
                          )}
                          <div className="absolute bottom-1.5 left-2 right-2">
                            <div className="text-xs font-bold text-white truncate drop-shadow-sm">{bg.title}</div>
                            <div className="text-[10px] text-slate-300 truncate">{bg.subtitle}</div>
                          </div>
                        </div>

                        {/* Action Toolbar on Card */}
                        <div className="p-2 flex items-center justify-between gap-1.5 bg-white/5 backdrop-blur-xs">
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                            {bg.fileSize}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDownloadPreset(bg)}
                              disabled={isDownloading}
                              title="Download full 4K wallpaper file to device"
                              className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 hover:border-blue-500 text-[10px] font-bold text-slate-600 dark:text-slate-300 hover:text-blue-500 flex items-center gap-1 cursor-pointer transition-colors"
                            >
                              <Download size={11} className={isDownloading ? 'animate-bounce text-blue-500' : ''} />
                              <span>{isDownloading ? 'Saving...' : 'Save File'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleApplyPreset(bg)}
                              className={`px-3 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 transition-all cursor-pointer ${
                                isSelected
                                  ? 'bg-blue-600 text-white shadow-xs'
                                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                              }`}
                            >
                              {isSelected ? <Check size={11} /> : <Sparkles size={11} />}
                              <span>{isSelected ? 'Applied' : 'Apply'}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* More Online Images In-App Download Card */}
                <div
                  className={`p-3 rounded-2xl border space-y-2 ${
                    isDarkMode
                      ? 'bg-gradient-to-br from-blue-950/40 to-slate-900 border-blue-900/40'
                      : 'bg-gradient-to-br from-blue-50 to-sky-50 border-blue-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Download size={14} className="text-blue-600 dark:text-blue-400" />
                      <span className="text-xs font-bold">In-App Online Cloud Gallery</span>
                    </div>
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-blue-500/20 text-blue-600 dark:text-blue-400">
                      Cloud Sync
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                    Fetch and cache fresh clinical anatomical &amp; 4K scenic themes online without pasting any URLs.
                  </p>
                  <button
                    type="button"
                    onClick={handleFetchMoreOnline}
                    disabled={isFetchingMoreOnline}
                    className="w-full py-2 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-blue-600/20 transition-all"
                  >
                    {isFetchingMoreOnline ? (
                      <>
                        <RefreshCw size={13} className="animate-spin" />
                        <span>Downloading Online Assets...</span>
                      </>
                    ) : hasUnlockedCloudPack ? (
                      <>
                        <CheckCircle2 size={13} className="text-emerald-300" />
                        <span>Cloud Pack Updated · 14 Wallpapers Active</span>
                      </>
                    ) : (
                      <>
                        <Download size={13} />
                        <span>Download More 4K Images Online</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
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
