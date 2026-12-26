import type { WeatherData } from "../types/hub";

const CACHE_KEY = "topdeck_weather_cache_v1";
const TTL_MS = 30 * 60 * 1000; // 30-minute cache to minimize network/CPU usage

export async function fetchWeatherCached(city: string): Promise<WeatherData | null> {
  const cleanCity = city.trim() || "Samarkand";
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (raw) {
      const cached = JSON.parse(raw) as WeatherData;
      if (
        cached.city.toLowerCase() === cleanCity.toLowerCase() &&
        Date.now() - cached.fetchedAt < TTL_MS
      ) {
        return cached;
      }
    }
  } catch {
    // ignore corrupt cache
  }

  try {
    const geoRes = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cleanCity)}&count=1&language=en&format=json`
    );
    if (!geoRes.ok) return null;
    const geoJson = (await geoRes.json()) as {
      results?: Array<{ name: string; latitude: number; longitude: number }>;
    };
    const place = geoJson.results?.[0];
    if (!place) return null;

    const wxRes = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m`
    );
    if (!wxRes.ok) return null;
    const wxJson = (await wxRes.json()) as {
      current: {
        temperature_2m: number;
        apparent_temperature: number;
        relative_humidity_2m: number;
        weather_code: number;
        wind_speed_10m: number;
      };
    };

    const data: WeatherData = {
      city: place.name,
      temperatureC: Math.round(wxJson.current.temperature_2m),
      feelsLikeC: Math.round(wxJson.current.apparent_temperature),
      humidity: Math.round(wxJson.current.relative_humidity_2m),
      windKmh: Math.round(wxJson.current.wind_speed_10m),
      weatherCode: wxJson.current.weather_code,
      fetchedAt: Date.now(),
    };

    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(data));
    } catch {
      // ignore
    }
    return data;
  } catch {
    // Offline fallback: return stale cache if available
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (raw) return JSON.parse(raw) as WeatherData;
    } catch {
      // ignore
    }
    return null;
  }
}
