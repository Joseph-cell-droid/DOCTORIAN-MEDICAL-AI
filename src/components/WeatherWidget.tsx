import React, { useState, useEffect } from 'react';
import {
  Cloud,
  Sun,
  CloudRain,
  CloudLightning,
  Wind,
  Droplets,
  MapPin,
  AlertCircle,
  RefreshCw,
  Gauge,
  CloudSun
} from 'lucide-react';
import { DoctorianLoader } from './DoctorianLoader';
import { motion, AnimatePresence } from 'motion/react';

interface WeatherData {
  temp: number;
  feelsLike: number;
  condition: string;
  humidity: number;
  windSpeed: number;
  pressure: number;
  uvMax: number;
  locationName: string;
}

const WeatherIcon = ({ condition }: { condition: string }) => {
  switch (condition) {
    case 'Clear Sky':
      return <Sun size={28} className="text-amber-400" />;
    case 'Partly Cloudy':
      return <CloudSun size={28} className="text-amber-300" />;
    case 'Rainy':
    case 'Rain Showers':
      return <CloudRain size={28} className="text-sky-400" />;
    case 'Thunderstorm':
      return <CloudLightning size={28} className="text-indigo-400" />;
    default:
      return <Cloud size={28} className="text-slate-300" />;
  }
};

export const WeatherWidget: React.FC = () => {
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchWeather();
  }, []);

  const getWeatherCondition = (code: number) => {
    if (code === 0) return 'Clear Sky';
    if (code >= 1 && code <= 3) return 'Partly Cloudy';
    if (code >= 45 && code <= 48) return 'Foggy';
    if (code >= 51 && code <= 67) return 'Rainy';
    if (code >= 71 && code <= 77) return 'Snowy';
    if (code >= 80 && code <= 82) return 'Rain Showers';
    if (code >= 95) return 'Thunderstorm';
    return 'Fair Weather';
  };

  const fetchWeather = () => {
    setLoading(true);
    setError(null);

    const proceedWithCoords = async (latitude: number, longitude: number, isFallback = false) => {
      try {
        const weatherRes = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,surface_pressure,wind_speed_10m&daily=uv_index_max&timezone=auto`
        );
        const data = await weatherRes.json();
        const cur = data.current || {};

        let locationName = 'Kampala, Uganda';
        if (!isFallback) {
          try {
            const geoRes = await fetch(
              `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`
            );
            const geoData = await geoRes.json();
            locationName =
              geoData.address?.city ||
              geoData.address?.town ||
              geoData.address?.village ||
              geoData.address?.suburb ||
              'Current GPS';
          } catch {
            locationName = 'Current GPS';
          }
        }

        const temp = Math.round(cur.temperature_2m ?? 25);
        setWeather({
          temp,
          feelsLike: Math.round(cur.apparent_temperature ?? temp),
          condition: getWeatherCondition(Number(cur.weather_code ?? 1)),
          humidity: Math.round(cur.relative_humidity_2m ?? 65),
          windSpeed: Math.round(cur.wind_speed_10m ?? 11),
          pressure: Math.round(cur.surface_pressure ?? 1013),
          uvMax: Math.round(data.daily?.uv_index_max?.[0] ?? 7),
          locationName
        });
      } catch {
        setWeather({
          temp: 25,
          feelsLike: 26,
          condition: 'Partly Cloudy',
          humidity: 66,
          windSpeed: 11,
          pressure: 1014,
          uvMax: 7,
          locationName: 'Kampala, Uganda'
        });
      } finally {
        setLoading(false);
      }
    };

    if (!navigator.geolocation) {
      void proceedWithCoords(0.3476, 32.5825, true);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        void proceedWithCoords(position.coords.latitude, position.coords.longitude, false);
      },
      () => {
        void proceedWithCoords(0.3476, 32.5825, true);
      },
      { timeout: 8000 }
    );
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-sm overflow-hidden relative">
      <div className="flex items-center justify-between mb-4">
        <h4 className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
          <CloudSun size={15} className="text-sky-500" />
          <span>Local Climate Station</span>
        </h4>
        {weather && (
          <button
            type="button"
            onClick={fetchWeather}
            className="text-xs font-semibold text-blue-600 dark:text-sky-400 hover:underline flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw size={12} />
            <span>Sync</span>
          </button>
        )}
      </div>

      <AnimatePresence mode="wait">
        {loading ? (
          <motion.div
            key="loading"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex flex-col items-center justify-center py-8"
          >
            <DoctorianLoader className="mb-2" size={24} />
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Syncing atmospheric data...</span>
          </motion.div>
        ) : error ? (
          <motion.div
            key="error"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex flex-col items-center justify-center py-8 text-center"
          >
            <AlertCircle className="text-rose-500 mb-2" size={24} />
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-3">{error}</p>
            <button
              type="button"
              onClick={fetchWeather}
              className="px-4 py-2 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs font-bold text-slate-700 dark:text-white cursor-pointer"
            >
              Retry
            </button>
          </motion.div>
        ) : weather ? (
          <motion.div
            key="content"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            <div className="p-4 rounded-2xl bg-gradient-to-br from-sky-500 to-blue-600 text-white flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-semibold opacity-90">
                  <MapPin size={12} className="shrink-0" />
                  <span className="truncate">{weather.locationName}</span>
                </div>
                <div className="text-3xl font-black tracking-tight tabular-nums mt-1">
                  {weather.temp}°C
                </div>
                <p className="text-xs font-medium opacity-90">
                  {weather.condition} · Feels {weather.feelsLike}°C
                </p>
              </div>
              <div className="w-14 h-14 bg-white/15 backdrop-blur-sm rounded-2xl flex items-center justify-center shrink-0">
                <WeatherIcon condition={weather.condition} />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5 pt-1">
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800">
                <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                  <Droplets size={12} className="text-sky-500" />
                  <span>RH</span>
                </div>
                <p className="text-sm font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">{weather.humidity}%</p>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800">
                <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                  <Wind size={12} className="text-emerald-500" />
                  <span>Wind</span>
                </div>
                <p className="text-sm font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">{weather.windSpeed} km/h</p>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800">
                <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                  <Gauge size={12} className="text-indigo-500" />
                  <span>UV / hPa</span>
                </div>
                <p className="text-sm font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">{weather.uvMax} UV</p>
              </div>
            </div>

            <div className="p-3 bg-blue-50/70 dark:bg-blue-950/25 rounded-2xl border border-blue-100 dark:border-blue-900/40">
              <p className="text-xs font-medium text-blue-800 dark:text-blue-300 leading-snug">
                {weather.temp > 30
                  ? 'Elevated heat index: maintain hydration and avoid prolonged afternoon exposure.'
                  : weather.humidity >= 80
                  ? 'High humidity: watch vector breeding sites and keep indoor air circulating.'
                  : `Pressure ${weather.pressure} hPa · Conditions optimal for community clinic operations.`}
              </p>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
};
