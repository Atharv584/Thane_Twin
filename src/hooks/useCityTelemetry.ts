import { useState, useEffect, useCallback } from 'react';
import type { WeatherData, AqiData, ApiHealth } from '../types/telemetry';

interface TelemetryState {
  health: ApiHealth | null;
  weather: WeatherData | null;
  aqi: AqiData | null;
  loading: boolean;
  error: string | null;
  lastSynced: string | null;
  refresh: () => void;
}

export function useCityTelemetry(): TelemetryState {
  const [health, setHealth] = useState<ApiHealth | null>(null);
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [aqi, setAqi] = useState<AqiData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [lastSynced, setLastSynced] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [healthRes, weatherRes, aqiRes] = await Promise.all([
        fetch('/api/health'),
        fetch('/api/weather'),
        fetch('/api/aqi'),
      ]);

      if (!healthRes.ok || !weatherRes.ok || !aqiRes.ok) {
        throw new Error('One or more telemetry endpoints returned an error.');
      }

      const [healthJson, weatherJson, aqiJson] = await Promise.all([
        healthRes.json(),
        weatherRes.json(),
        aqiRes.json(),
      ]);

      setHealth(healthJson);
      setWeather(weatherJson);
      setAqi(aqiJson);
      setLastSynced(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to connect to CityTwin telemetry.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
    const interval = setInterval(fetchAll, 120_000); // Refresh every 2 minutes
    return () => clearInterval(interval);
  }, [fetchAll]);

  return { health, weather, aqi, loading, error, lastSynced, refresh: fetchAll };
}
