import React, { useEffect, useState } from 'react';
import axios from 'axios';
import {
  CloudSun,
  Sun,
  CloudRain,
  Cloud,
  CloudLightning,
  Droplets,
  Wind,
  Thermometer,
  AlertTriangle,
  CheckCircle2,
  Info,
  MapPin,
  RefreshCw,
} from 'lucide-react';
import { useLocationContext } from '../contexts/LocationContext';

interface WeatherForecast {
  date: string;
  dayName: string;
  tempMax: number;
  tempMin: number;
  rainProb: number;
  condition: string;
  icon: string;
}

interface CropAdvisory {
  severity: 'warning' | 'good' | 'info';
  title: string;
  detail: string;
}

interface WeatherData {
  city: string;
  source: string;
  current: {
    temp: number;
    feelsLike: number;
    humidity: number;
    windSpeed: number;
    precipitation: number;
    condition: string;
    icon: string;
  };
  forecast: WeatherForecast[];
  advisories: CropAdvisory[];
}

const WeatherIcon: React.FC<{ type: string; className?: string }> = ({ type, className = 'w-6 h-6' }) => {
  switch (type) {
    case 'sun':
      return <Sun className={`${className} text-amber-500`} />;
    case 'rain':
      return <CloudRain className={`${className} text-sky-500`} />;
    case 'storm':
      return <CloudLightning className={`${className} text-indigo-500`} />;
    case 'cloudy':
      return <CloudSun className={`${className} text-amber-400`} />;
    default:
      return <Cloud className={`${className} text-slate-400`} />;
  }
};

export const WeatherAdvisoryCard: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { selectedMarket, locationConfig } = useLocationContext();
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(true);

  const city = selectedMarket?.district || locationConfig.district || 'Rajkot';
  const lat = selectedMarket?.lat || locationConfig.lat || 22.3039;
  const lng = selectedMarket?.lng || locationConfig.lng || 70.8022;

  const fetchWeather = async () => {
    setLoading(true);
    try {
      const res = await axios.get(
        `http://localhost:5000/api/weather?lat=${lat}&lng=${lng}&city=${encodeURIComponent(city)}`
      );
      if (res.data?.success) {
        setWeather(res.data);
      }
    } catch (err) {
      console.warn('Weather widget fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWeather();
  }, [lat, lng, city]);

  if (loading && !weather) {
    return (
      <div className="bg-white rounded-2xl border border-[#E8E4DA] p-6 shadow-soft-sm animate-pulse">
        <div className="h-5 w-48 bg-slate-200 rounded mb-3" />
        <div className="h-20 bg-slate-100 rounded-xl" />
      </div>
    );
  }

  if (!weather) return null;

  return (
    <div className="bg-white rounded-3xl border border-[#E8E4DA] shadow-soft-sm overflow-hidden">
      {/* Header Bar */}
      <div className="bg-gradient-to-r from-[#1E3F2D] via-[#265038] to-[#1A3727] text-white px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/10 backdrop-blur-sm flex items-center justify-center border border-white/15">
            <WeatherIcon type={weather.current.icon} className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold tracking-tight">Live Weather &amp; Crop Advisory</h3>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-100 border border-emerald-300/30">
                Open-Meteo Live
              </span>
            </div>
            <p className="text-xs text-emerald-100/80 flex items-center gap-1 mt-0.5">
              <MapPin className="w-3 h-3" />
              {weather.city} Region • {weather.current.condition}
            </p>
          </div>
        </div>

        {/* Current Metrics Pill */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 bg-white/10 px-3 py-1.5 rounded-xl border border-white/15 text-xs font-bold">
            <Thermometer className="w-3.5 h-3.5 text-amber-300" />
            <span>{weather.current.temp}°C</span>
          </div>
          <div className="flex items-center gap-1.5 bg-white/10 px-3 py-1.5 rounded-xl border border-white/15 text-xs font-semibold">
            <Droplets className="w-3.5 h-3.5 text-sky-300" />
            <span>{weather.current.humidity}%</span>
          </div>
          <div className="flex items-center gap-1.5 bg-white/10 px-3 py-1.5 rounded-xl border border-white/15 text-xs font-semibold">
            <Wind className="w-3.5 h-3.5 text-emerald-200" />
            <span>{weather.current.windSpeed} km/h</span>
          </div>
          <button
            type="button"
            onClick={fetchWeather}
            title="Refresh Weather"
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Body: Forecast + Crop Advisories */}
      <div className={`p-5 grid grid-cols-1 ${compact ? '' : 'lg:grid-cols-12'} gap-5`}>
        {/* 5-Day Forecast Strip */}
        <div className={compact ? '' : 'lg:col-span-5'}>
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#5C6B5F] mb-2.5">
            5-Day Regional Forecast
          </div>
          <div className="grid grid-cols-5 gap-2">
            {weather.forecast.slice(0, 5).map((day) => (
              <div
                key={day.date}
                className="p-2.5 rounded-xl bg-[#FAF8F3] border border-[#E8E4DA] flex flex-col items-center text-center"
              >
                <span className="text-[11px] font-bold text-[#1A261D]">{day.dayName}</span>
                <div className="my-1.5">
                  <WeatherIcon type={day.icon} className="w-5 h-5" />
                </div>
                <div className="text-xs font-extrabold text-[#18392B]">
                  {day.tempMax}° <span className="font-normal text-[#7F8B82]">{day.tempMin}°</span>
                </div>
                <span className="text-[10px] text-sky-700 font-semibold mt-0.5">
                  💧 {day.rainProb}%
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Actionable Crop & Harvest Advisories */}
        <div className={compact ? '' : 'lg:col-span-7'}>
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#5C6B5F] mb-2.5">
            Actionable Crop &amp; Harvest Advisory
          </div>
          <div className="space-y-2.5">
            {weather.advisories.map((adv, idx) => (
              <div
                key={idx}
                className={`p-3 rounded-xl border flex items-start gap-2.5 ${
                  adv.severity === 'warning'
                    ? 'bg-amber-50/80 border-amber-200 text-amber-950'
                    : adv.severity === 'good'
                    ? 'bg-emerald-50/80 border-emerald-200 text-emerald-950'
                    : 'bg-sky-50/80 border-sky-200 text-sky-950'
                }`}
              >
                {adv.severity === 'warning' ? (
                  <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                ) : adv.severity === 'good' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                ) : (
                  <Info className="w-4 h-4 text-sky-600 flex-shrink-0 mt-0.5" />
                )}
                <div>
                  <div className="text-xs font-bold">{adv.title}</div>
                  <p className="text-[11px] leading-relaxed opacity-90 mt-0.5">{adv.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
