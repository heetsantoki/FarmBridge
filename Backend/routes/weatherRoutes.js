const express = require('express');
const router = express.Router();

// In-memory cache (30 min TTL) for Open-Meteo weather responses
const weatherCache = new Map();
const WEATHER_TTL_MS = 30 * 60 * 1000;

function mapWmoCode(code) {
  if (code === 0) return { label: 'Clear Sky', icon: 'sun', condition: 'clear' };
  if (code <= 3) return { label: 'Partly Cloudy', icon: 'cloud-sun', condition: 'cloudy' };
  if (code <= 48) return { label: 'Fog / Mist', icon: 'cloud', condition: 'fog' };
  if (code <= 67) return { label: 'Rain Showers', icon: 'rain', condition: 'rain' };
  if (code <= 77) return { label: 'Snow / Frost', icon: 'snow', condition: 'cold' };
  if (code <= 82) return { label: 'Heavy Rain', icon: 'rain', condition: 'rain' };
  return { label: 'Thunderstorm', icon: 'storm', condition: 'storm' };
}

function generateCropAdvisories({ temp, humidity, windSpeed, rainProbMax }) {
  const advisories = [];

  if (rainProbMax >= 50) {
    advisories.push({
      severity: 'warning',
      title: 'Rain & Harvest Protection Alert',
      detail: `Rain probability up to ${rainProbMax}% in the next 48 hrs. Delay open sun-drying of harvested Groundnut/Cotton and keep lots covered with waterproof tarpaulins.`,
    });
  } else if (rainProbMax >= 25) {
    advisories.push({
      severity: 'info',
      title: 'Moderate Shower Chance',
      detail: `Light showers possible (${rainProbMax}% chance). Complete spraying operations during dry morning windows and plan dispatch accordingly.`,
    });
  } else {
    advisories.push({
      severity: 'good',
      title: 'Optimal Dry Harvest Window',
      detail: 'Dry conditions forecasted over the next few days — ideal for harvesting, threshing, grading, and safe farm-gate transport.',
    });
  }

  if (humidity >= 75) {
    advisories.push({
      severity: 'warning',
      title: 'High Humidity — Fungal Risk Advisory',
      detail: `Relative humidity is ${humidity}%. Inspect crops (Tomato, Onion, Cumin) for early blight/mildew and maintain spacing/aeration in storage bags.`,
    });
  }

  if (temp >= 38) {
    advisories.push({
      severity: 'warning',
      title: 'Heat Stress Irrigation Advisory',
      detail: `Day temperature at ${temp}°C. Prefer drip or evening irrigation to prevent moisture stress and preserve produce freshness prior to dispatch.`,
    });
  }

  if (windSpeed >= 25) {
    advisories.push({
      severity: 'info',
      title: 'High Wind Caution',
      detail: `Wind gusts around ${windSpeed} km/h. Avoid foliar pesticide spraying to prevent chemical drift and loss.`,
    });
  }

  return advisories;
}

// GET /api/weather?lat=22.3039&lng=70.8022&city=Rajkot
router.get('/', async (req, res) => {
  const lat = parseFloat(req.query.lat) || 22.3039; // Rajkot default
  const lng = parseFloat(req.query.lng) || 70.8022;
  const city = req.query.city || 'Rajkot';

  const cacheKey = `${lat.toFixed(2)},${lng.toFixed(2)}`;
  const cached = weatherCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < WEATHER_TTL_MS) {
    return res.status(200).json({ ...cached.data, city, cached: true });
  }

  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FKolkata&forecast_days=5`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 7000);
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`Open-Meteo HTTP ${response.status}`);
    }

    const raw = await response.json();
    const current = raw.current || {};
    const daily = raw.daily || {};

    const wmo = mapWmoCode(current.weather_code ?? 0);
    const temp = Math.round(current.temperature_2m ?? 30);
    const feelsLike = Math.round(current.apparent_temperature ?? temp);
    const humidity = Math.round(current.relative_humidity_2m ?? 45);
    const windSpeed = Math.round(current.wind_speed_10m ?? 12);
    const precipitation = current.precipitation ?? 0;

    const forecast = (daily.time || []).map((dateStr, idx) => {
      const code = daily.weather_code?.[idx] ?? 0;
      const dayWmo = mapWmoCode(code);
      return {
        date: dateStr,
        dayName: new Date(dateStr).toLocaleDateString('en-IN', { weekday: 'short' }),
        tempMax: Math.round(daily.temperature_2m_max?.[idx] ?? temp + 3),
        tempMin: Math.round(daily.temperature_2m_min?.[idx] ?? temp - 6),
        rainProb: daily.precipitation_probability_max?.[idx] ?? 0,
        condition: dayWmo.label,
        icon: dayWmo.icon,
      };
    });

    const rainProbMax = Math.max(0, ...forecast.slice(0, 2).map((d) => d.rainProb || 0));
    const advisories = generateCropAdvisories({ temp, humidity, windSpeed, rainProbMax });

    const payload = {
      success: true,
      city,
      lat,
      lng,
      source: 'Open-Meteo Live Meteorological API',
      current: {
        temp,
        feelsLike,
        humidity,
        windSpeed,
        precipitation,
        condition: wmo.label,
        icon: wmo.icon,
      },
      forecast,
      advisories,
      updatedAt: new Date().toISOString(),
    };

    weatherCache.set(cacheKey, { timestamp: Date.now(), data: payload });
    return res.status(200).json(payload);
  } catch (error) {
    console.warn('[WeatherRoute] Open-Meteo unreachable, using regional fallback:', error.message);

    // Graceful fallback so dashboard always remains responsive
    const fallbackForecast = Array.from({ length: 5 }, (_, i) => {
      const d = new Date(Date.now() + i * 86400000);
      return {
        date: d.toISOString().split('T')[0],
        dayName: d.toLocaleDateString('en-IN', { weekday: 'short' }),
        tempMax: 32 + (i % 2),
        tempMin: 21 + (i % 2),
        rainProb: 10,
        condition: 'Clear Sky',
        icon: 'sun',
      };
    });

    const fallbackPayload = {
      success: true,
      city,
      lat,
      lng,
      source: 'Regional Climate Benchmark (Offline Fallback)',
      current: {
        temp: 31,
        feelsLike: 32,
        humidity: 44,
        windSpeed: 14,
        precipitation: 0,
        condition: 'Clear Sky',
        icon: 'sun',
      },
      forecast: fallbackForecast,
      advisories: generateCropAdvisories({ temp: 31, humidity: 44, windSpeed: 14, rainProbMax: 10 }),
      updatedAt: new Date().toISOString(),
    };

    return res.status(200).json(fallbackPayload);
  }
});

module.exports = router;
