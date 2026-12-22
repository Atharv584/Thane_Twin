import { useState, useEffect, useCallback } from 'react';
import {
  TrafficCone,
  Cube,
  ArrowsClockwise,
  SignOut,
  Wind,
  CloudRain,
} from '@phosphor-icons/react';
import { ThaneMap } from './components/ThaneMap';
import { RoleLogin, type AuthUser } from './components/RoleLogin';
import {
  CitizenReportingPortal,
  type CityReport,
  type AuthorityType,
} from './components/CitizenReportingPortal';
import { AuthorityReportsPortal } from './components/AuthorityReportsPortal';
import { AdminPredictions } from './components/AdminPredictions';
import { ThaneNewsFeed } from './components/ThaneNewsFeed';
import { CitizenChatroom } from './components/CitizenChatroom';

interface HistoryRow {
  date: string;
  tempMin: number | null;
  tempMax: number | null;
  rainMm: number;
  windMaxKmh: number | null;
  pressureHpa: number | null;
  humidityPct: number | null;
  dayType: string;
  aqi: number | null;
}

interface AqiStation {
  uid: string | number;
  name: string;
  lat: number;
  lon: number;
  aqi: number;
}

interface LatestStats {
  observedAt?: string;
  dataType?: 'LIVE' | 'MODELLED';
  sources?: {
    weather: string;
    aqi: string;
  };
  temperature: number;
  humidity?: number;
  pressure?: number;
  rainMm1h: number;
  windSpeedKmh?: number;
  condition?: string;
  description?: string;
  aqi: number;
  pm25?: number | null;
  pm10?: number | null;
  stations?: AqiStation[];
}

function getAqiStatus(aqi: number | null | undefined): string {
  if (aqi == null) return '—';
  if (aqi <= 50) return 'GOOD';
  if (aqi <= 100) return 'MODERATE';
  if (aqi <= 150) return 'SENSITIVE';
  return 'UNHEALTHY';
}

export function App() {
  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const saved = localStorage.getItem('citytwin_user');
      return saved ? (JSON.parse(saved) as AuthUser) : null;
    } catch {
      return null;
    }
  });

  const role = user?.role ?? null;
  const unit = user?.unit ?? null;

  const handleLogin = useCallback((authUser: AuthUser) => {
    localStorage.setItem('citytwin_user', JSON.stringify(authUser));
    setUser(authUser);
  }, []);

  const handleLogout = useCallback(() => {
    localStorage.removeItem('citytwin_user');
    setUser(null);
  }, []);

  const [tomtomEnabled, setTomtomEnabled] = useState(false);
  const [showTraffic, setShowTraffic] = useState(true);
  const [showAqi, setShowAqi] = useState(true);
  const [showWeather, setShowWeather] = useState(true);
  const [is3D, setIs3D] = useState(true);

  const [latest, setLatest] = useState<LatestStats | null>(null);
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  const [reports, setReports] = useState<CityReport[]>([]);

  // Fetch role-scoped & unit-scoped reports whenever role/unit changes
  useEffect(() => {
    if (!role) return;
    const params = new URLSearchParams({ role });
    if (unit) params.set('unit', unit);
    fetch(`/api/reports?${params.toString()}`)
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data?.reports)) setReports(data.reports);
      })
      .catch(() => {});
  }, [role, unit]);

  const handleReportSubmitted = useCallback((newReport: CityReport) => {
    setReports((prev) => [newReport, ...prev]);
  }, []);

  const handleReportUpdated = useCallback((updated: CityReport) => {
    setReports((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
  }, []);

  // Load from local database
  useEffect(() => {
    Promise.all([
      fetch('/api/health').then((r) => r.json()),
      fetch('/api/telemetry').then((r) => r.json()),
    ])
      .then(([healthRes, dbRes]) => {
        setTomtomEnabled(Boolean(healthRes?.keys?.tomtom));
        if (dbRes?.latest) setLatest(dbRes.latest);
        if (Array.isArray(dbRes?.rows)) setHistory(dbRes.rows);
        if (dbRes?.lastSyncedAt) setLastSyncedAt(dbRes.lastSyncedAt);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  // Manual sync button: fetches fresh data from APIs and updates local database
  const handleManualSync = useCallback(async () => {
    setSyncing(true);
    try {
      const res = await fetch('/api/telemetry/sync', { method: 'POST' });
      const dbRes = await res.json();
      if (dbRes?.latest) setLatest(dbRes.latest);
      if (Array.isArray(dbRes?.rows)) setHistory(dbRes.rows);
      if (dbRes?.lastSyncedAt) setLastSyncedAt(dbRes.lastSyncedAt);
    } catch {
      // Keep existing state on error
    } finally {
      setSyncing(false);
    }
  }, []);

  if (!user || !role) {
    return <RoleLogin onLogin={handleLogin} />;
  }

  const metricCards = [
    {
      label: 'Temperature',
      value: latest ? `${latest.temperature}°C` : '—',
      sub: latest?.condition ?? 'OpenWeather',
    },
    {
      label: 'Humidity',
      value: latest?.humidity != null ? `${latest.humidity}%` : '—',
      sub: 'Relative',
    },
    {
      label: 'Pressure',
      value: latest?.pressure != null ? `${latest.pressure} hPa` : '—',
      sub: 'Surface',
    },
    {
      label: 'Rainfall',
      value: latest ? `${latest.rainMm1h} mm` : '—',
      sub: 'Last 1h',
    },
    {
      label: 'Wind Speed',
      value: latest?.windSpeedKmh != null ? `${latest.windSpeedKmh} km/h` : '—',
      sub: '10m Surface',
    },
    {
      label: 'AQI',
      value: latest ? `${latest.aqi}` : '—',
      sub: getAqiStatus(latest?.aqi),
    },
    {
      label: 'PM2.5',
      value: latest?.pm25 != null ? `${latest.pm25} µg/m³` : '—',
      sub: 'Fine Particulate',
    },
    {
      label: 'PM10',
      value: latest?.pm10 != null ? `${latest.pm10} µg/m³` : '—',
      sub: 'Coarse Particulate',
    },
  ];

  return (
    <main className="min-h-[100dvh] w-full bg-[#f4f4f5] text-[#111111] p-4 sm:p-6 select-none">
      <div className="max-w-7xl mx-auto space-y-4">
        {/* Sharp Minimalist Top Bar */}
        <header className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 bg-white border border-[#d4d4d8] px-4 py-3">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-sm font-bold uppercase tracking-wider text-[#111111]">
              THANE DIGITAL TWIN
            </h1>
            <span className="px-2 py-0.5 bg-[#111111] text-white text-[11px] font-mono uppercase">
              {unit ? `${role} • ${unit}` : role}
            </span>
            <span className="px-2 py-0.5 border border-[#d4d4d8] text-[11px] font-mono text-zinc-600 uppercase">
              {latest?.dataType ?? 'CACHED'}
            </span>
          </div>

          {/* Sharp Monochrome Layer & View Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowTraffic((prev) => !prev)}
              disabled={!tomtomEnabled}
              className={`flex items-center gap-1.5 px-3 py-1.5 border text-xs font-medium transition-colors cursor-pointer disabled:opacity-40 ${
                showTraffic && tomtomEnabled
                  ? 'bg-[#111111] border-[#111111] text-white'
                  : 'bg-white border-[#d4d4d8] text-[#111111] hover:bg-zinc-100'
              }`}
            >
              <TrafficCone size={14} weight="light" />
              <span>{tomtomEnabled ? 'Traffic' : 'Traffic Key Missing'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAqi((prev) => !prev)}
              className={`flex items-center gap-1.5 px-3 py-1.5 border text-xs font-medium transition-colors cursor-pointer ${
                showAqi
                  ? 'bg-[#111111] border-[#111111] text-white'
                  : 'bg-white border-[#d4d4d8] text-[#111111] hover:bg-zinc-100'
              }`}
            >
              <Wind size={14} weight="light" />
              <span>AQI Layer</span>
            </button>

            <button
              type="button"
              onClick={() => setShowWeather((prev) => !prev)}
              className={`flex items-center gap-1.5 px-3 py-1.5 border text-xs font-medium transition-colors cursor-pointer ${
                showWeather
                  ? 'bg-[#111111] border-[#111111] text-white'
                  : 'bg-white border-[#d4d4d8] text-[#111111] hover:bg-zinc-100'
              }`}
            >
              <CloudRain size={14} weight="light" />
              <span>Weather Layer</span>
            </button>

            <button
              type="button"
              onClick={() => setIs3D((prev) => !prev)}
              className={`flex items-center gap-1.5 px-3 py-1.5 border text-xs font-medium transition-colors cursor-pointer ${
                is3D
                  ? 'bg-[#111111] border-[#111111] text-white'
                  : 'bg-white border-[#d4d4d8] text-[#111111] hover:bg-zinc-100'
              }`}
            >
              <Cube size={14} weight="light" />
              <span>{is3D ? '3D View' : '2D View'}</span>
            </button>

            {role === 'admin' && (
              <>
                <button
                  type="button"
                  onClick={handleManualSync}
                  disabled={syncing}
                  className="flex items-center gap-1.5 px-3 py-1.5 border border-[#111111] bg-white text-xs font-medium text-[#111111] hover:bg-[#111111] hover:text-white transition-colors cursor-pointer disabled:opacity-40"
                  title="Fetch fresh data from APIs and update local database"
                >
                  <ArrowsClockwise size={14} weight="light" className={syncing ? 'animate-spin' : ''} />
                  <span>{syncing ? 'Syncing...' : 'Sync APIs'}</span>
                </button>
                <a
                  href="/api/telemetry/export.csv"
                  download="thane_telemetry_365d.csv"
                  className="px-3 py-1.5 border border-[#d4d4d8] bg-white text-xs font-medium text-[#111111] hover:bg-zinc-100 transition-colors"
                >
                  Export CSV
                </a>
              </>
            )}

            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-1.5 px-3 py-1.5 border border-[#d4d4d8] bg-white text-xs font-medium text-[#111111] hover:bg-zinc-100 transition-colors cursor-pointer"
              title="Switch role"
            >
              <SignOut size={14} weight="light" />
              <span>Switch Role</span>
            </button>
          </div>
        </header>

        {/* Live Environmental Information Cards */}
        <section className="bg-white border border-[#d4d4d8]">
          <div className="bg-[#111111] text-white px-4 py-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold tracking-wide">
              Live Environmental Observations
            </span>
            <span className="font-mono text-[11px] text-zinc-400">
              {latest?.sources
                ? `${latest.sources.weather.toUpperCase()} / ${latest.sources.aqi.toUpperCase()}`
                : 'LOCAL CACHE'}
              {latest?.observedAt
                ? ` • ${new Date(latest.observedAt).toLocaleTimeString()}`
                : ''}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 divide-y sm:divide-y-0 divide-x divide-[#d4d4d8]">
            {metricCards.map((card) => (
              <div key={card.label} className="p-3 bg-white">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                  {card.label}
                </div>
                <div className="mt-1 font-mono text-sm font-bold text-[#111111]">
                  {card.value}
                </div>
                <div className="mt-0.5 text-[10px] font-mono text-zinc-500 truncate">
                  {card.sub}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Sharp-Cornered Map Section */}
        <section className="bg-white border border-[#d4d4d8]">
          <div className="bg-[#111111] text-white px-4 py-2 flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wide">
              Thane Spatial Map &amp; Environmental Layers
            </span>
            <span className="font-mono text-[11px] text-zinc-400">
              {is3D ? '3D PERSPECTIVE' : '2D TOP-DOWN'}
            </span>
          </div>

          <div className="relative w-full h-[56vh] min-h-[400px] bg-[#0a0a0c]">
            <ThaneMap
              showTraffic={showTraffic}
              showAqi={showAqi}
              showWeather={showWeather}
              tomtomEnabled={tomtomEnabled}
              is3D={is3D}
              aqiStations={latest?.stations ?? []}
              weatherSummary={
                latest
                  ? {
                      temperature: latest.temperature,
                      rainMm1h: latest.rainMm1h,
                      windSpeedKmh: latest.windSpeedKmh ?? 0,
                      condition: latest.condition ?? 'Clear',
                    }
                  : null
              }
            />

            {/* Sharp-Cornered Legends */}
            {(showTraffic && tomtomEnabled) || showAqi ? (
              <div className="absolute bottom-3 left-3 z-20 flex flex-col gap-1.5">
                {showTraffic && tomtomEnabled && (
                  <div className="bg-white border border-[#111111] px-3 py-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium text-[#111111]">
                    <span className="font-mono text-[10px] font-bold uppercase text-zinc-500">
                      TRAFFIC:
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-1.5 bg-[#22c55e]" />
                      Free
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-1.5 bg-[#eab308]" />
                      Moderate
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-1.5 bg-[#ef4444]" />
                      Heavy
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-1.5 bg-[#7f1d1d]" />
                      Standstill
                    </span>
                    <span className="flex items-center gap-1">
                      <span
                        className="w-3 h-1.5 border border-[#d4d4d8]"
                        style={{
                          background:
                            'repeating-linear-gradient(45deg, #ef4444, #ef4444 3px, #ffffff 3px, #ffffff 6px)',
                        }}
                      />
                      Closed
                    </span>
                  </div>
                )}

                {showAqi && (
                  <div className="bg-white border border-[#111111] px-3 py-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium text-[#111111]">
                    <span className="font-mono text-[10px] font-bold uppercase text-zinc-500">
                      AQI:
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2 h-2 bg-[#16a34a]" />
                      0-50 Good
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2 h-2 bg-[#ca8a04]" />
                      51-100 Mod
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2 h-2 bg-[#ea580c]" />
                      101-150 Sens
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2 h-2 bg-[#dc2626]" />
                      150+ Unhealthy
                    </span>
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </section>

        {/* Citizen Reporting Portal (Citizen Only) */}
        {role === 'citizen' && (
          <CitizenReportingPortal
            reports={reports}
            onReportSubmitted={handleReportSubmitted}
          />
        )}

        {/* Role-Restricted Authority Reports Portal (Police, Hospitals, TMC, Admin) */}
        {(role === 'police' || role === 'hospitals' || role === 'tmc' || role === 'admin') && (
          <AuthorityReportsPortal
            authorityLabel={
              unit
                ? unit
                : role === 'police'
                  ? 'Thane Police'
                  : role === 'hospitals'
                    ? 'Thane Hospitals'
                    : role === 'tmc'
                      ? 'TMC Municipal'
                      : 'All Authorities (Admin)'
            }
            authorityFilter={
              (role === 'police'
                ? 'Police'
                : role === 'hospitals'
                  ? 'Hospital'
                  : role === 'tmc'
                    ? 'TMC'
                    : 'ALL') as AuthorityType | 'ALL'
            }
            unitFilter={unit}
            reports={reports}
            onReportUpdated={handleReportUpdated}
          />
        )}

        {/* ML Predictive Analytics (Admin Only) */}
        {role === 'admin' && <AdminPredictions latestTelemetry={latest} />}

        {/* Latest Thane News (Admin & Citizen) */}
        {(role === 'admin' || role === 'citizen') && <ThaneNewsFeed />}

        {/* Citizen Chatroom (Citizen) */}
        {role === 'citizen' && (
          <CitizenChatroom userName={user.name} userEmail={user.email} />
        )}

        {/* Database-Style 60-Day Telemetry Table (Admin Only) */}
        {role === 'admin' && (
          <section className="bg-white border border-[#d4d4d8]">
            <div className="bg-[#111111] text-white px-4 py-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold tracking-wide">
                Thane Historical Database — {history.length} Days Stored
              </span>
              <span className="font-mono text-[11px] text-zinc-400">
                {lastSyncedAt
                  ? `LAST SYNCED: ${new Date(lastSyncedAt).toLocaleString()}`
                  : 'NOT SYNCED YET'}
              </span>
            </div>

            <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 z-10 bg-[#f4f4f5]">
                  <tr className="border-b border-[#d4d4d8] text-[11px] font-semibold uppercase tracking-wider text-[#52525b]">
                    <th className="px-4 py-2.5 border-r border-[#d4d4d8]">Date</th>
                    <th className="px-4 py-2.5 border-r border-[#d4d4d8]">Day Type</th>
                    <th className="px-4 py-2.5 border-r border-[#d4d4d8]">Temp Min / Max</th>
                    <th className="px-4 py-2.5 border-r border-[#d4d4d8]">Rainfall</th>
                    <th className="px-4 py-2.5 border-r border-[#d4d4d8]">Humidity</th>
                    <th className="px-4 py-2.5 border-r border-[#d4d4d8]">Pressure</th>
                    <th className="px-4 py-2.5 border-r border-[#d4d4d8]">Max Wind</th>
                    <th className="px-4 py-2.5 border-r border-[#d4d4d8]">Avg AQI</th>
                    <th className="px-4 py-2.5">Air Status</th>
                  </tr>
                </thead>
                <tbody className="font-mono text-xs divide-y divide-[#d4d4d8]">
                  {history.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-6 text-center text-zinc-500">
                        {loading ? 'Loading local telemetry database...' : 'No records in local database.'}
                      </td>
                    </tr>
                  ) : (
                    history.map((row) => (
                      <tr key={row.date} className="hover:bg-[#fafafa] transition-colors">
                        <td className="px-4 py-2.5 border-r border-[#d4d4d8] font-medium text-[#111111]">
                          {row.date}
                        </td>
                        <td className="px-4 py-2.5 border-r border-[#d4d4d8]">
                          <span className="inline-block px-2 py-0.5 border border-[#d4d4d8] text-[10px] font-semibold">
                            {row.dayType}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 border-r border-[#d4d4d8]">
                          {row.tempMin != null && row.tempMax != null
                            ? `${row.tempMin}°C / ${row.tempMax}°C`
                            : '—'}
                        </td>
                        <td className="px-4 py-2.5 border-r border-[#d4d4d8]">
                          {row.rainMm} mm
                        </td>
                        <td className="px-4 py-2.5 border-r border-[#d4d4d8]">
                          {row.humidityPct != null ? `${row.humidityPct}%` : '—'}
                        </td>
                        <td className="px-4 py-2.5 border-r border-[#d4d4d8]">
                          {row.pressureHpa != null ? `${row.pressureHpa} hPa` : '—'}
                        </td>
                        <td className="px-4 py-2.5 border-r border-[#d4d4d8]">
                          {row.windMaxKmh != null ? `${row.windMaxKmh} km/h` : '—'}
                        </td>
                        <td className="px-4 py-2.5 border-r border-[#d4d4d8]">
                          {row.aqi ?? '—'}
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="inline-block px-2 py-0.5 border border-[#111111] text-[10px] font-semibold">
                            {getAqiStatus(row.aqi)}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

export default App;
