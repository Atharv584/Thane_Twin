import { Thermometer, CloudRain, Wind, WarningCircle } from '@phosphor-icons/react';
import type { WeatherData, AqiData } from '../types/telemetry';

interface CityStatsPanelProps {
  weather: WeatherData | null;
  aqi: AqiData | null;
  loading: boolean;
  error: string | null;
  showWeather: boolean;
}

function getAqiLabel(aqi: number): { text: string; colorClass: string } {
  if (aqi <= 50) return { text: 'Good', colorClass: 'text-emerald-400' };
  if (aqi <= 100) return { text: 'Moderate', colorClass: 'text-amber-400' };
  if (aqi <= 150) return { text: 'Sensitive', colorClass: 'text-orange-400' };
  return { text: 'Unhealthy', colorClass: 'text-red-400' };
}

export function CityStatsPanel({
  weather,
  aqi,
  loading,
  error,
  showWeather,
}: CityStatsPanelProps) {
  if (!showWeather) return null;

  const aqiBadge = aqi ? getAqiLabel(aqi.aqi) : null;

  return (
    <div className="w-full sm:w-auto">
      <div className="p-1.5 rounded-[1.5rem] bg-white/[0.04] ring-1 ring-white/10 shadow-2xl">
        <div className="px-4 py-3 rounded-[calc(1.5rem-0.375rem)] bg-[#0a0a0c]/85 backdrop-blur-2xl shadow-[inset_0_1px_1px_rgba(255,255,255,0.08)]">
          {error ? (
            <div className="flex items-center gap-2 text-xs text-red-300">
              <WarningCircle size={16} weight="light" className="text-red-400 shrink-0" />
              <span>{error}</span>
            </div>
          ) : loading && !weather ? (
            <div className="flex items-center gap-6 animate-pulse">
              <div className="h-8 w-16 rounded-lg bg-white/10" />
              <div className="h-8 w-16 rounded-lg bg-white/10" />
              <div className="h-8 w-16 rounded-lg bg-white/10" />
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-4 sm:gap-6">
              {/* Temperature */}
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-white/[0.05] border border-white/10 flex items-center justify-center text-amber-300">
                  <Thermometer size={16} weight="light" />
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-zinc-500">Temp</div>
                  <div className="font-mono text-sm font-medium text-zinc-100">
                    {weather ? `${weather.temperature}°C` : '--'}
                  </div>
                </div>
              </div>

              {/* Rainfall */}
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-white/[0.05] border border-white/10 flex items-center justify-center text-cyan-300">
                  <CloudRain size={16} weight="light" />
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-zinc-500">Rainfall</div>
                  <div className="font-mono text-sm font-medium text-zinc-100">
                    {weather ? `${weather.rainMm1h} mm` : '--'}
                    <span className="text-[10px] text-zinc-500 ml-1">
                      ({weather?.precipitationProbability ?? 0}%)
                    </span>
                  </div>
                </div>
              </div>

              {/* AQI */}
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-white/[0.05] border border-white/10 flex items-center justify-center text-emerald-300">
                  <Wind size={16} weight="light" />
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-zinc-500">AQI</div>
                  <div className="font-mono text-sm font-medium text-zinc-100 flex items-center gap-1.5">
                    <span>{aqi ? aqi.aqi : '--'}</span>
                    {aqiBadge && (
                      <span className={`text-[10px] font-sans font-medium ${aqiBadge.colorClass}`}>
                        {aqiBadge.text}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
