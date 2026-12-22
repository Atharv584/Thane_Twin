import { useState, useEffect } from 'react';
import { Sparkle, Brain } from '@phosphor-icons/react';

interface ForecastRow {
  predictedDate: string;
  aqi: number;
  tempMax: number;
  rainMm: number;
  heavyRainRisk: boolean;
}

interface PredictResponse {
  basedOnDate: string;
  days: number;
  forecasts: ForecastRow[];
}

type TargetMetric = 'all' | 'aqi' | 'tempMax' | 'rainMm' | 'heavyRainRisk';

interface AdminPredictionsProps {
  latestTelemetry: unknown;
}

export function AdminPredictions({ latestTelemetry }: AdminPredictionsProps) {
  const [target, setTarget] = useState<TargetMetric>('all');
  const [daysAhead, setDaysAhead] = useState<number>(3);

  const [data, setData] = useState<PredictResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [brief, setBrief] = useState<string | null>(null);
  const [briefLoading, setBriefLoading] = useState(false);
  const [briefError, setBriefError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    fetch(`/api/predict?days=${daysAhead}`)
      .then((r) => r.json())
      .then((res) => {
        if (Array.isArray(res?.forecasts)) setData(res);
        else setError(res?.error || 'Unable to load ML predictions.');
      })
      .catch(() => setError('Failed to connect to ML prediction endpoint.'))
      .finally(() => setLoading(false));
  }, [daysAhead]);

  const handleGenerateBrief = async () => {
    setBriefLoading(true);
    setBriefError(null);
    try {
      const res = await fetch('/api/ai/brief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ latest: latestTelemetry, prediction: data }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Groq AI error');
      setBrief(json.brief);
    } catch (err) {
      setBriefError(err instanceof Error ? err.message : 'Failed to generate brief.');
    } finally {
      setBriefLoading(false);
    }
  };

  return (
    <section className="bg-white border border-[#d4d4d8]">
      <div className="bg-[#111111] text-white px-4 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Brain size={15} weight="light" />
          <span className="text-xs font-semibold tracking-wide">
            ML Predictive Analytics — Multi-Day Forecast
          </span>
        </div>
        <span className="font-mono text-[11px] text-zinc-400">
          {data ? `BASED ON ${data.basedOnDate}` : 'XGBOOST + RANDOM FOREST'}
        </span>
      </div>

      {/* Forecast Controls: Target Metric + Days Ahead */}
      <div className="p-3 bg-[#f4f4f5] border-b border-[#d4d4d8] flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-600">
            Predict:
          </label>
          <select
            value={target}
            onChange={(e) => setTarget(e.target.value as TargetMetric)}
            className="px-2.5 py-1 bg-white border border-[#d4d4d8] text-xs font-medium text-[#111111] focus:outline-none focus:border-[#111111]"
          >
            <option value="all">All Metrics</option>
            <option value="aqi">AQI (Air Quality)</option>
            <option value="tempMax">Max Temperature (°C)</option>
            <option value="rainMm">Rainfall (mm)</option>
            <option value="heavyRainRisk">Waterlogging Risk</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-600">
            Days Ahead:
          </label>
          <input
            type="number"
            min={1}
            max={365}
            value={daysAhead}
            onChange={(e) => {
              const val = Math.max(1, Math.min(365, Number(e.target.value) || 1));
              setDaysAhead(val);
            }}
            className="w-20 px-2.5 py-1 bg-white border border-[#d4d4d8] font-mono text-xs font-medium text-[#111111] focus:outline-none focus:border-[#111111]"
          />
        </div>
      </div>

      {loading ? (
        <div className="p-6 text-center font-mono text-xs text-zinc-500">
          Running trained ML models for {daysAhead}-day forecast...
        </div>
      ) : error ? (
        <div className="p-4 font-mono text-xs text-red-600">{error}</div>
      ) : data ? (
        <div className="divide-y divide-[#d4d4d8]">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#fafafa] border-b border-[#d4d4d8] text-[11px] font-semibold uppercase tracking-wider text-[#52525b]">
                  <th className="px-4 py-2 border-r border-[#d4d4d8]">Forecast Date</th>
                  {(target === 'all' || target === 'aqi') && (
                    <th className="px-4 py-2 border-r border-[#d4d4d8]">Predicted AQI</th>
                  )}
                  {(target === 'all' || target === 'tempMax') && (
                    <th className="px-4 py-2 border-r border-[#d4d4d8]">Predicted Max Temp</th>
                  )}
                  {(target === 'all' || target === 'rainMm') && (
                    <th className="px-4 py-2 border-r border-[#d4d4d8]">Predicted Rainfall</th>
                  )}
                  {(target === 'all' || target === 'heavyRainRisk') && (
                    <th className="px-4 py-2">Waterlogging Risk</th>
                  )}
                </tr>
              </thead>
              <tbody className="font-mono text-xs divide-y divide-[#d4d4d8]">
                {data.forecasts.slice(-1).map((row) => (
                  <tr key={row.predictedDate} className="hover:bg-[#fafafa]">
                    <td className="px-4 py-2.5 border-r border-[#d4d4d8] font-medium text-[#111111]">
                      {row.predictedDate}
                    </td>
                    {(target === 'all' || target === 'aqi') && (
                      <td className="px-4 py-2.5 border-r border-[#d4d4d8]">{row.aqi}</td>
                    )}
                    {(target === 'all' || target === 'tempMax') && (
                      <td className="px-4 py-2.5 border-r border-[#d4d4d8]">{row.tempMax}°C</td>
                    )}
                    {(target === 'all' || target === 'rainMm') && (
                      <td className="px-4 py-2.5 border-r border-[#d4d4d8]">{row.rainMm} mm</td>
                    )}
                    {(target === 'all' || target === 'heavyRainRisk') && (
                      <td className="px-4 py-2.5">
                        <span
                          className={`inline-block px-2 py-0.5 border text-[10px] font-bold ${
                            row.heavyRainRisk
                              ? 'bg-[#111111] text-white border-[#111111]'
                              : 'bg-white text-[#111111] border-[#d4d4d8]'
                          }`}
                        >
                          {row.heavyRainRisk ? 'HIGH RISK' : 'LOW RISK'}
                        </span>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Groq AI Executive Brief */}
          <div className="p-4 bg-[#fafafa] flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-600">
                Groq AI Operational Brief
              </span>
              <button
                type="button"
                onClick={handleGenerateBrief}
                disabled={briefLoading}
                className="flex items-center gap-1.5 px-3 py-1.5 border border-[#111111] bg-white text-xs font-medium text-[#111111] hover:bg-[#111111] hover:text-white transition-colors cursor-pointer disabled:opacity-40"
              >
                <Sparkle size={14} weight="light" />
                <span>{briefLoading ? 'Generating...' : 'Generate AI Brief'}</span>
              </button>
            </div>

            {briefError && (
              <div className="font-mono text-xs text-red-600">{briefError}</div>
            )}
            {brief && (
              <div className="p-3 bg-white border border-[#d4d4d8] text-xs text-zinc-800 whitespace-pre-line leading-relaxed">
                {brief}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </section>
  );
}
