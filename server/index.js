import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { execFile } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Thane City Center coordinates
const THANE_LAT = 19.2183;
const THANE_LON = 72.9781;

const hasKey = (val) => Boolean(val && val.trim() && !val.startsWith('your_'));

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    keys: {
      tomtom: hasKey(process.env.TOMTOM_API_KEY),
      openweather: hasKey(process.env.OPENWEATHER_API_KEY),
      waqi: hasKey(process.env.WAQI_API_KEY),
    },
  });
});

// Weather & Rainfall Proxy (OpenWeatherMap + Open-Meteo)
app.get('/api/weather', async (_req, res) => {
  const owKey = process.env.OPENWEATHER_API_KEY;
  const openMeteoUrl = `https://api.open-meteo.com/v1/forecast?latitude=${THANE_LAT}&longitude=${THANE_LON}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,rain,weather_code,wind_speed_10m&hourly=precipitation_probability,rain&timezone=Asia%2FKolkata&forecast_days=1`;

  try {
    const [owRes, omRes] = await Promise.allSettled([
      hasKey(owKey)
        ? fetch(
            `https://api.openweathermap.org/data/2.5/weather?lat=${THANE_LAT}&lon=${THANE_LON}&units=metric&appid=${owKey}`
          ).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`OpenWeather ${r.status}`))))
        : Promise.reject(new Error('OPENWEATHER_API_KEY not configured')),
      fetch(openMeteoUrl).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`Open-Meteo ${r.status}`)))),
    ]);

    const omData = omRes.status === 'fulfilled' ? omRes.value : null;
    const owData = owRes.status === 'fulfilled' ? owRes.value : null;

    if (!owData && !omData) {
      return res.status(502).json({ error: 'Unable to fetch weather data from upstream providers.' });
    }

    const currentRainMm =
      owData?.rain?.['1h'] ?? owData?.rain?.['3h'] ?? omData?.current?.rain ?? omData?.current?.precipitation ?? 0;

    const currentHourIndex = new Date().getHours();
    const precipProb = omData?.hourly?.precipitation_probability?.[currentHourIndex] ?? 0;

    res.json({
      source: owData ? 'OpenWeatherMap + Open-Meteo' : 'Open-Meteo (Fallback)',
      keyConfigured: hasKey(owKey),
      temperature: Math.round((owData?.main?.temp ?? omData?.current?.temperature_2m ?? 0) * 10) / 10,
      feelsLike: Math.round((owData?.main?.feels_like ?? omData?.current?.apparent_temperature ?? 0) * 10) / 10,
      humidity: owData?.main?.humidity ?? omData?.current?.relative_humidity_2m ?? 0,
      windSpeedKmh: owData?.wind?.speed
        ? Math.round(owData.wind.speed * 3.6 * 10) / 10
        : omData?.current?.wind_speed_10m ?? 0,
      condition: owData?.weather?.[0]?.main ?? 'Clear',
      description: owData?.weather?.[0]?.description ?? 'Live telemetry',
      rainMm1h: currentRainMm,
      precipitationProbability: precipProb,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Weather proxy error' });
  }
});

// Air Quality Proxy (WAQI + Open-Meteo AQI fallback)
app.get('/api/aqi', async (_req, res) => {
  const waqiKey = process.env.WAQI_API_KEY;

  try {
    if (hasKey(waqiKey)) {
      const [feedRes, boundsRes] = await Promise.allSettled([
        fetch(`https://api.waqi.info/feed/geo:${THANE_LAT};${THANE_LON}/?token=${waqiKey}`).then((r) => r.json()),
        fetch(`https://api.waqi.info/map/bounds/?latlng=19.13,72.90,19.31,73.06&token=${waqiKey}`).then((r) =>
          r.json()
        ),
      ]);

      const feed = feedRes.status === 'fulfilled' && feedRes.value?.status === 'ok' ? feedRes.value.data : null;
      const bounds =
        boundsRes.status === 'fulfilled' && boundsRes.value?.status === 'ok' ? boundsRes.value.data : [];

      if (feed) {
        return res.json({
          source: 'WAQI',
          keyConfigured: true,
          aqi: Number(feed.aqi) || 0,
          dominantPollutant: feed.dominentpol || 'pm25',
          stationName: feed.city?.name || 'Thane Monitoring Station',
          pm25: feed.iaqi?.pm25?.v ?? null,
          pm10: feed.iaqi?.pm10?.v ?? null,
          stations: bounds
            .filter((s) => s.aqi !== '-')
            .map((s) => ({
              uid: s.uid,
              name: s.station?.name || 'Station',
              lat: s.lat,
              lon: s.lon,
              aqi: Number(s.aqi) || 0,
            })),
          updatedAt: new Date().toISOString(),
        });
      }
    }

    // Fallback to Open-Meteo Air Quality (no key required)
    const omAqiRes = await fetch(
      `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${THANE_LAT}&longitude=${THANE_LON}&current=pm10,pm2_5,us_aqi`
    ).then((r) => r.json());

    res.json({
      source: 'Open-Meteo AQI (Fallback)',
      keyConfigured: hasKey(waqiKey),
      aqi: omAqiRes?.current?.us_aqi ?? 0,
      dominantPollutant: 'pm25',
      stationName: 'Thane Central (Modelled)',
      pm25: omAqiRes?.current?.pm2_5 ?? null,
      pm10: omAqiRes?.current?.pm10 ?? null,
      stations: [
        {
          uid: 'thane-central',
          name: 'Thane Central',
          lat: THANE_LAT,
          lon: THANE_LON,
          aqi: omAqiRes?.current?.us_aqi ?? 0,
        },
      ],
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'AQI proxy error' });
  }
});

// TomTom Traffic Flow Tile Proxy (keeps TOMTOM_API_KEY strictly server-side)
app.get('/api/traffic/tiles/:z/:x/:y.png', async (req, res) => {
  const tomtomKey = process.env.TOMTOM_API_KEY;
  if (!hasKey(tomtomKey)) {
    return res.status(503).json({ error: 'TOMTOM_API_KEY not configured' });
  }

  const { z, x, y } = req.params;
  const tileUrl = `https://api.tomtom.com/traffic/map/4/tile/flow/relative0/${z}/${x}/${y}.png?key=${tomtomKey}&tileSize=256`;

  try {
    const upstream = await fetch(tileUrl);
    if (!upstream.ok) {
      return res.status(upstream.status).end();
    }
    const arrayBuffer = await upstream.arrayBuffer();
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=60');
    res.send(Buffer.from(arrayBuffer));
  } catch {
    res.status(502).end();
  }
});

// Past 5 Days Daily Telemetry Log (Open-Meteo Weather + Air Quality + Nager.Date Holidays)
app.get('/api/history', async (_req, res) => {
  try {
    const year = new Date().getFullYear();
    const [weatherHist, aqiHist, holidaysRes] = await Promise.all([
      fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${THANE_LAT}&longitude=${THANE_LON}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max&hourly=surface_pressure,relative_humidity_2m&timezone=Asia%2FKolkata&past_days=5&forecast_days=1`
      ).then((r) => r.json()),
      fetch(
        `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${THANE_LAT}&longitude=${THANE_LON}&hourly=us_aqi&timezone=Asia%2FKolkata&past_days=5&forecast_days=1`
      ).then((r) => r.json()),
      fetch(`https://date.nager.at/api/v3/PublicHolidays/${year}/IN`)
        .then((r) => (r.ok ? r.json() : []))
        .catch(() => []),
    ]);

    const holidayMap = new Map();
    if (Array.isArray(holidaysRes)) {
      for (const h of holidaysRes) {
        if (h?.date) holidayMap.set(h.date, h.localName || h.name || 'Public Holiday');
      }
    }

    const dates = weatherHist?.daily?.time || [];
    const wHourlyTimes = weatherHist?.hourly?.time || [];
    const wPressure = weatherHist?.hourly?.surface_pressure || [];
    const wHumidity = weatherHist?.hourly?.relative_humidity_2m || [];

    const aqiHourlyTimes = aqiHist?.hourly?.time || [];
    const aqiHourlyVals = aqiHist?.hourly?.us_aqi || [];

    const avgForDate = (times, values, dateStr) => {
      const nums = [];
      for (let k = 0; k < times.length; k++) {
        if (times[k]?.startsWith(dateStr) && values[k] != null) {
          nums.push(values[k]);
        }
      }
      return nums.length > 0 ? Math.round(nums.reduce((a, b) => a + b, 0) / nums.length) : null;
    };

    const rows = dates.slice(-5).map((dateStr, idx) => {
      const i = dates.length - 5 + idx;
      const dayNum = new Date(`${dateStr}T00:00:00`).getDay();
      const isWeekend = dayNum === 0 || dayNum === 6;
      const holidayName = holidayMap.get(dateStr) || null;

      return {
        date: dateStr,
        tempMin: weatherHist.daily.temperature_2m_min?.[i] ?? null,
        tempMax: weatherHist.daily.temperature_2m_max?.[i] ?? null,
        rainMm: weatherHist.daily.precipitation_sum?.[i] ?? 0,
        windMaxKmh: weatherHist.daily.wind_speed_10m_max?.[i] ?? null,
        pressureHpa: avgForDate(wHourlyTimes, wPressure, dateStr),
        humidityPct: avgForDate(wHourlyTimes, wHumidity, dateStr),
        dayType: holidayName ? 'HOLIDAY' : isWeekend ? 'WEEKEND' : 'WORKDAY',
        aqi: avgForDate(aqiHourlyTimes, aqiHourlyVals, dateStr),
      };
    });

    res.json({
      source: 'Open-Meteo + Nager.Date (IN)',
      rows: rows.reverse(), // Most recent first
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'History fetch error' });
  }
});

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'telemetry.json');
const INFRA_PATH = path.join(DATA_DIR, 'infrastructure.json');
const REPORTS_PATH = path.join(DATA_DIR, 'reports.json');

function readReports() {
  try {
    if (!fs.existsSync(REPORTS_PATH)) return [];
    const data = JSON.parse(fs.readFileSync(REPORTS_PATH, 'utf-8'));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function writeReports(reports) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(REPORTS_PATH, JSON.stringify(reports, null, 2), 'utf-8');
}

function readDb() {
  try {
    if (!fs.existsSync(DB_PATH)) return null;
    return JSON.parse(fs.readFileSync(DB_PATH, 'utf-8'));
  } catch {
    return null;
  }
}

function writeDb(payload) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(DB_PATH, JSON.stringify(payload, null, 2), 'utf-8');
}

async function fetchAndStoreTelemetry(days = 60) {
  const year = new Date().getFullYear();
  const owKey = process.env.OPENWEATHER_API_KEY;
  const waqiKey = process.env.WAQI_API_KEY;

  const [weatherHist, aqiHist, holidaysRes, owRes, waqiRes, waqiBoundsRes] = await Promise.all([
    fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${THANE_LAT}&longitude=${THANE_LON}&current=temperature_2m,relative_humidity_2m,surface_pressure,precipitation,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max&hourly=surface_pressure,relative_humidity_2m&timezone=Asia%2FKolkata&past_days=${days}&forecast_days=1`
    ).then((r) => r.json()),
    fetch(
      `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${THANE_LAT}&longitude=${THANE_LON}&current=us_aqi,pm2_5,pm10&hourly=us_aqi&timezone=Asia%2FKolkata&past_days=${days}&forecast_days=1`
    ).then((r) => r.json()),
    fetch(`https://date.nager.at/api/v3/PublicHolidays/${year}/IN`)
      .then((r) => (r.ok ? r.json() : []))
      .catch(() => []),
    hasKey(owKey)
      ? fetch(
          `https://api.openweathermap.org/data/2.5/weather?lat=${THANE_LAT}&lon=${THANE_LON}&units=metric&appid=${owKey}`
        )
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null)
      : Promise.resolve(null),
    hasKey(waqiKey)
      ? fetch(`https://api.waqi.info/feed/geo:${THANE_LAT};${THANE_LON}/?token=${waqiKey}`)
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null)
      : Promise.resolve(null),
    hasKey(waqiKey)
      ? fetch(
          `https://api.waqi.info/map/bounds/?latlng=19.13,72.90,19.31,73.06&token=${waqiKey}`
        )
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null)
      : Promise.resolve(null),
  ]);

  const holidayMap = new Map();
  if (Array.isArray(holidaysRes)) {
    for (const h of holidaysRes) {
      if (h?.date) holidayMap.set(h.date, h.localName || h.name || 'Public Holiday');
    }
  }

  const dates = weatherHist?.daily?.time || [];
  const wHourlyTimes = weatherHist?.hourly?.time || [];
  const wPressure = weatherHist?.hourly?.surface_pressure || [];
  const wHumidity = weatherHist?.hourly?.relative_humidity_2m || [];
  const aqiHourlyTimes = aqiHist?.hourly?.time || [];
  const aqiHourlyVals = aqiHist?.hourly?.us_aqi || [];

  const avgForDate = (times, values, dateStr) => {
    const nums = [];
    for (let k = 0; k < times.length; k++) {
      if (times[k]?.startsWith(dateStr) && values[k] != null) {
        nums.push(values[k]);
      }
    }
    return nums.length > 0 ? Math.round(nums.reduce((a, b) => a + b, 0) / nums.length) : null;
  };

  const rows = dates.map((dateStr, i) => {
    const dayNum = new Date(`${dateStr}T00:00:00`).getDay();
    const isWeekend = dayNum === 0 || dayNum === 6;
    const holidayName = holidayMap.get(dateStr) || null;

    return {
      date: dateStr,
      tempMin: weatherHist.daily.temperature_2m_min?.[i] ?? null,
      tempMax: weatherHist.daily.temperature_2m_max?.[i] ?? null,
      rainMm: weatherHist.daily.precipitation_sum?.[i] ?? 0,
      windMaxKmh: weatherHist.daily.wind_speed_10m_max?.[i] ?? null,
      pressureHpa: avgForDate(wHourlyTimes, wPressure, dateStr),
      humidityPct: avgForDate(wHourlyTimes, wHumidity, dateStr),
      dayType: holidayName ? 'HOLIDAY' : isWeekend ? 'WEEKEND' : 'WORKDAY',
      aqi: avgForDate(aqiHourlyTimes, aqiHourlyVals, dateStr),
    };
  });

  const waqiOk = waqiRes?.status === 'ok';
  const waqiStations =
    waqiBoundsRes?.status === 'ok' && Array.isArray(waqiBoundsRes.data)
      ? waqiBoundsRes.data
          .filter((s) => s.aqi !== '-' && !Number.isNaN(Number(s.aqi)))
          .map((s) => ({
            uid: s.uid,
            name: s.station?.name || 'Thane Station',
            lat: s.lat,
            lon: s.lon,
            aqi: Number(s.aqi),
          }))
      : [];

  const liveAqi = waqiOk
    ? Number(waqiRes.data?.aqi) || 0
    : aqiHist?.current?.us_aqi ?? 0;

  const stations =
    waqiStations.length > 0
      ? waqiStations
      : [
          {
            uid: 'thane-central',
            name: waqiOk ? waqiRes.data?.city?.name || 'Thane Central' : 'Thane Central (Open-Meteo)',
            lat: THANE_LAT,
            lon: THANE_LON,
            aqi: liveAqi,
          },
        ];

  const nowIso = new Date().toISOString();

  const existingDb = readDb();
  const finalRows =
    rows.length > 0 ? rows.reverse() : Array.isArray(existingDb?.rows) ? existingDb.rows : [];

  const payload = {
    lastSyncedAt: nowIso,
    latest: {
      observedAt: nowIso,
      dataType: owRes || waqiOk ? 'LIVE' : 'MODELLED',
      sources: {
        weather: owRes ? 'OpenWeatherMap' : 'Open-Meteo',
        aqi: waqiOk ? 'WAQI' : 'Open-Meteo AQI',
      },
      temperature:
        Math.round((owRes?.main?.temp ?? weatherHist?.current?.temperature_2m ?? 0) * 10) / 10,
      humidity: owRes?.main?.humidity ?? weatherHist?.current?.relative_humidity_2m ?? 0,
      pressure: owRes?.main?.pressure ?? Math.round(weatherHist?.current?.surface_pressure ?? 0),
      rainMm1h:
        owRes?.rain?.['1h'] ?? owRes?.rain?.['3h'] ?? weatherHist?.current?.precipitation ?? 0,
      windSpeedKmh: owRes?.wind?.speed
        ? Math.round(owRes.wind.speed * 3.6 * 10) / 10
        : weatherHist?.current?.wind_speed_10m ?? 0,
      condition: owRes?.weather?.[0]?.main ?? 'Clear',
      description: owRes?.weather?.[0]?.description ?? 'Live observation',
      aqi: liveAqi,
      pm25: waqiOk ? (waqiRes.data?.iaqi?.pm25?.v ?? aqiHist?.current?.pm2_5 ?? null) : (aqiHist?.current?.pm2_5 ?? null),
      pm10: waqiOk ? (waqiRes.data?.iaqi?.pm10?.v ?? aqiHist?.current?.pm10 ?? null) : (aqiHist?.current?.pm10 ?? null),
      stations,
    },
    rows: finalRows,
  };

  writeDb(payload);
  return payload;
}

// Read from local database (seeds 60 days on first run; zero API calls on reload)
app.get('/api/telemetry', async (_req, res) => {
  try {
    let db = readDb();
    if (!db || !Array.isArray(db.rows) || db.rows.length === 0) {
      db = await fetchAndStoreTelemetry(60);
    }
    res.json(db);
  } catch (err) {
    res.status(500).json({ error: err.message || 'Database read error' });
  }
});

// Manual sync endpoint (only called when user clicks Sync)
app.post('/api/telemetry/sync', async (_req, res) => {
  try {
    const db = await fetchAndStoreTelemetry(60);
    res.json(db);
  } catch (err) {
    res.status(500).json({ error: err.message || 'Sync error' });
  }
});

// Public Infrastructure Directory (Overpass API + local JSON cache)
app.get('/api/infrastructure', async (_req, res) => {
  try {
    if (fs.existsSync(INFRA_PATH)) {
      const cached = JSON.parse(fs.readFileSync(INFRA_PATH, 'utf-8'));
      if (cached && Array.isArray(cached.facilities) && cached.facilities.length > 0) {
        return res.json(cached);
      }
    }

    const bbox = '19.145,72.915,19.305,73.045';
    const query = `
      [out:json][timeout:25];
      (
        node["amenity"="hospital"](${bbox});
        way["amenity"="hospital"](${bbox});
        node["amenity"="police"](${bbox});
        way["amenity"="police"](${bbox});
        node["amenity"="fire_station"](${bbox});
        way["amenity"="fire_station"](${bbox});
        node["amenity"="school"](${bbox});
        way["amenity"="school"](${bbox});
        node["railway"="station"](${bbox});
        node["highway"="bus_stop"](${bbox});
        node["leisure"="park"](${bbox});
        way["leisure"="park"](${bbox});
        node["office"="government"](${bbox});
        way["office"="government"](${bbox});
        node["amenity"="townhall"](${bbox});
      );
      out center 400;
    `;

    const overpassRes = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `data=${encodeURIComponent(query)}`,
    });

    if (!overpassRes.ok) {
      return res.status(502).json({ error: `Overpass API error: ${overpassRes.status}` });
    }

    const json = await overpassRes.json();
    const elements = Array.isArray(json?.elements) ? json.elements : [];

    const classify = (tags = {}) => {
      if (tags.amenity === 'hospital') return 'hospital';
      if (tags.amenity === 'police') return 'police';
      if (tags.amenity === 'fire_station') return 'fire_station';
      if (tags.amenity === 'school') return 'school';
      if (tags.railway === 'station') return 'railway_station';
      if (tags.highway === 'bus_stop') return 'bus_stop';
      if (tags.leisure === 'park') return 'park';
      if (tags.office === 'government' || tags.amenity === 'townhall') return 'government';
      return 'other';
    };

    const facilities = elements
      .map((el) => {
        const lat = el.lat ?? el.center?.lat;
        const lon = el.lon ?? el.center?.lon;
        const tags = el.tags || {};
        const name = tags.name || tags['name:en'];
        if (lat == null || lon == null || !name) return null;

        const addrParts = [
          tags['addr:housenumber'],
          tags['addr:street'],
          tags['addr:suburb'] || tags['addr:neighbourhood'],
          tags['addr:city'],
        ].filter(Boolean);

        return {
          id: `${el.type}-${el.id}`,
          name,
          category: classify(tags),
          lat,
          lon,
          address: addrParts.length > 0 ? addrParts.join(', ') : tags['addr:full'] || null,
          phone: tags.phone || tags['contact:phone'] || null,
          website: tags.website || tags['contact:website'] || null,
          openingHours: tags.opening_hours || null,
        };
      })
      .filter(Boolean);

    const payload = {
      cachedAt: new Date().toISOString(),
      source: 'OpenStreetMap / Overpass API',
      facilities,
    };

    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(INFRA_PATH, JSON.stringify(payload, null, 2), 'utf-8');
    res.json(payload);
  } catch (err) {
    res.status(500).json({ error: err.message || 'Infrastructure fetch error' });
  }
});

// Citizen & Authority Reports API
app.get('/api/reports', (req, res) => {
  const role = String(req.query.role || '').toLowerCase();
  const unit = req.query.unit ? String(req.query.unit) : null;
  const reports = readReports();

  const roleToAuth = {
    police: 'Police',
    hospitals: 'Hospital',
    tmc: 'TMC',
  };

  const targetAuth = roleToAuth[role];
  if (targetAuth) {
    const filtered = reports.filter(
      (r) =>
        Array.isArray(r.targets) &&
        r.targets.some(
          (t) => t.authority === targetAuth && (!unit || t.unit === unit)
        )
    );
    return res.json({ reports: filtered });
  }

  res.json({ reports });
});

app.post('/api/reports', (req, res) => {
  const { title, description, location, citizenName, citizenContact, photoDataUrl, targets } =
    req.body || {};

  if (!title || !description || !location || !Array.isArray(targets) || targets.length === 0) {
    return res.status(400).json({ error: 'Title, description, location, and at least one authority target are required.' });
  }

  const reports = readReports();
  const newReport = {
    id: `REP-${Date.now()}`,
    title: String(title).trim(),
    description: String(description).trim(),
    location: String(location).trim(),
    citizenName: String(citizenName || 'Anonymous').trim(),
    citizenContact: String(citizenContact || 'Not provided').trim(),
    photoDataUrl: photoDataUrl || null,
    submittedAt: new Date().toISOString(),
    targets: targets.map((t) => ({
      authority: t.authority,
      unit: t.unit,
      status: 'OPEN',
      resolvedAt: null,
    })),
  };

  reports.unshift(newReport);
  writeReports(reports);
  res.status(201).json({ report: newReport });
});

app.patch('/api/reports/:id/resolve', (req, res) => {
  const { id } = req.params;
  const { authority, unit } = req.body || {};
  const reports = readReports();
  const idx = reports.findIndex((r) => r.id === id);

  if (idx === -1) {
    return res.status(404).json({ error: 'Report not found' });
  }

  const nowIso = new Date().toISOString();
  reports[idx].targets = reports[idx].targets.map((t) => {
    if (t.authority === authority && (!unit || t.unit === unit)) {
      return { ...t, status: 'RESOLVED', resolvedAt: nowIso };
    }
    return t;
  });

  writeReports(reports);
  res.json({ report: reports[idx] });
});

const NEWS_PATH = path.join(DATA_DIR, 'news.json');
const USERS_PATH = path.join(DATA_DIR, 'users.json');
const CHAT_PATH = path.join(DATA_DIR, 'chat.json');

function hashPassword(pw) {
  return crypto.createHash('sha256').update(String(pw)).digest('hex');
}

const PRESET_AUTHORITIES = [
  { id: 'admin@thane.gov.in', pass: 'Admin@Thane2026', role: 'admin', unit: null, name: 'System Admin' },
  ...[
    'Thane Nagar', 'Naupada', 'Kapurbawdi', 'Chitalsar-Manpada',
    'Kasarvadavali', 'Wagle Estate', 'Vartak Nagar', 'Kopri', 'Kalwa',
  ].map((s) => ({
    id: `${s.toLowerCase().replace(/[^a-z0-9]/g, '')}@police.thane.gov.in`,
    pass: `Police@${s.replace(/[^a-zA-Z0-9]/g, '')}2026`,
    role: 'police',
    unit: `${s} Police Station`,
    name: `${s} Police Station`,
  })),
  ...[
    'Jupiter', 'Bethany', 'Hiranandani', 'Thane Civil (CSMH)',
    'Kaushalya', 'Currae Specialty', 'Vedant', 'Horizon Prime',
  ].map((h) => ({
    id: `${h.toLowerCase().replace(/[^a-z0-9]/g, '')}@hospital.thane.gov.in`,
    pass: `Hosp@${h.replace(/[^a-zA-Z0-9]/g, '')}2026`,
    role: 'hospitals',
    unit: `${h} Hospital`,
    name: `${h} Hospital`,
  })),
  ...[
    'Road Maintenance', 'Water Supply', 'Drainage',
    'Solid Waste Management', 'Streetlights', 'Disaster Management',
  ].map((d) => ({
    id: `${d.toLowerCase().replace(/[^a-z0-9]/g, '')}@tmc.thane.gov.in`,
    pass: `TMC@${d.replace(/[^a-zA-Z0-9]/g, '')}2026`,
    role: 'tmc',
    unit: d,
    name: `TMC ${d}`,
  })),
];

function readUsers() {
  try {
    if (!fs.existsSync(USERS_PATH)) return [];
    const data = JSON.parse(fs.readFileSync(USERS_PATH, 'utf-8'));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function writeUsers(users) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(USERS_PATH, JSON.stringify(users, null, 2), 'utf-8');
}

// Auth: Citizen Sign Up
app.post('/api/auth/signup', (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Name, email, and password are required.' });
  }
  const cleanEmail = String(email).trim().toLowerCase();
  const users = readUsers();
  if (
    users.some((u) => u.email === cleanEmail) ||
    PRESET_AUTHORITIES.some((a) => a.id === cleanEmail)
  ) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const newUser = {
    id: `USR-${Date.now()}`,
    name: String(name).trim(),
    email: cleanEmail,
    passwordHash: hashPassword(password),
    role: 'citizen',
    unit: null,
    createdAt: new Date().toISOString(),
  };
  users.push(newUser);
  writeUsers(users);

  res.status(201).json({
    user: { id: newUser.id, name: newUser.name, email: newUser.email, role: 'citizen', unit: null },
  });
});

// Auth: Sign In (Citizen, Admin, Police, Hospitals, TMC)
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'Login ID / Email and password are required.' });
  }
  const cleanEmail = String(email).trim().toLowerCase();

  // Check preset Admin / Authority accounts
  const preset = PRESET_AUTHORITIES.find((a) => a.id === cleanEmail);
  if (preset) {
    if (preset.pass !== String(password)) {
      return res.status(401).json({ error: 'Invalid password.' });
    }
    return res.json({
      user: { id: preset.id, name: preset.name, email: preset.id, role: preset.role, unit: preset.unit },
    });
  }

  // Check registered Citizens
  const users = readUsers();
  const citizen = users.find((u) => u.email === cleanEmail);
  if (!citizen || citizen.passwordHash !== hashPassword(password)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  res.json({
    user: { id: citizen.id, name: citizen.name, email: citizen.email, role: 'citizen', unit: null },
  });
});

// Citizen Chatroom API
app.get('/api/chat', (_req, res) => {
  try {
    if (!fs.existsSync(CHAT_PATH)) return res.json({ messages: [] });
    const messages = JSON.parse(fs.readFileSync(CHAT_PATH, 'utf-8'));
    res.json({ messages: Array.isArray(messages) ? messages : [] });
  } catch {
    res.json({ messages: [] });
  }
});

app.post('/api/chat', (req, res) => {
  const { senderName, senderEmail, text } = req.body || {};
  if (!text || !String(text).trim()) {
    return res.status(400).json({ error: 'Message cannot be empty.' });
  }
  let messages = [];
  try {
    if (fs.existsSync(CHAT_PATH)) {
      messages = JSON.parse(fs.readFileSync(CHAT_PATH, 'utf-8'));
      if (!Array.isArray(messages)) messages = [];
    }
  } catch {
    messages = [];
  }

  const msg = {
    id: `MSG-${Date.now()}`,
    senderName: String(senderName || 'Thane Citizen').trim(),
    senderEmail: String(senderEmail || '').trim(),
    text: String(text).trim(),
    sentAt: new Date().toISOString(),
  };
  messages.push(msg);
  if (messages.length > 100) messages = messages.slice(-100);
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(CHAT_PATH, JSON.stringify(messages, null, 2), 'utf-8');
  res.status(201).json({ message: msg });
});

// ML Predictions Endpoint (runs ml/predict.py against data/telemetry.json)
app.get('/api/predict', async (req, res) => {
  try {
    let db = readDb();
    if (!db || !Array.isArray(db.rows) || db.rows.length === 0) {
      db = await fetchAndStoreTelemetry(365);
    }
  } catch {
    // Proceed; predict.py will report if telemetry.json is still missing
  }

  const days = Math.max(1, Math.min(365, Number(req.query.days) || 1));
  const scriptPath = path.join(__dirname, '..', 'ml', 'predict.py');
  const pyBin = process.platform === 'win32' ? 'python' : 'python3';
  execFile(pyBin, [scriptPath, String(days)], { timeout: 60000 }, (err, stdout, stderr) => {
    if (err) {
      return res.status(500).json({
        error: `ML prediction failed: ${stderr || err.message}`,
      });
    }
    try {
      const result = JSON.parse(stdout.trim());
      res.json(result);
    } catch {
      res.status(500).json({ error: 'Invalid JSON from ML prediction script.' });
    }
  });
});

// Latest Thane News (Free Open-Source Google News RSS, cached 30 mins)
app.get('/api/news', async (_req, res) => {
  try {
    if (fs.existsSync(NEWS_PATH)) {
      const cached = JSON.parse(fs.readFileSync(NEWS_PATH, 'utf-8'));
      if (cached?.cachedAt && Date.now() - new Date(cached.cachedAt).getTime() < 30 * 60 * 1000) {
        return res.json(cached);
      }
    }

    const rssUrl =
      'https://news.google.com/rss/search?q=Thane+Maharashtra+OR+Thane+city&hl=en-IN&gl=IN&ceid=IN:en';
    const rssRes = await fetch(rssUrl);
    if (!rssRes.ok) {
      return res.status(502).json({ error: `News feed error: ${rssRes.status}` });
    }

    const xml = await rssRes.text();
    const items = [];
    const itemRegex = /<item>([\s\S]*?)<\/item>/g;
    let match;
    while ((match = itemRegex.exec(xml)) !== null && items.length < 8) {
      const block = match[1];
      const titleMatch = block.match(/<title><!\[CDATA\[([\s\S]*?)\]\]><\/title>|<title>([\s\S]*?)<\/title>/);
      const linkMatch = block.match(/<link>([\s\S]*?)<\/link>/);
      const dateMatch = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/);
      const sourceMatch = block.match(/<source[^>]*>([\s\S]*?)<\/source>/);

      const title = (titleMatch?.[1] || titleMatch?.[2] || '').trim();
      const link = (linkMatch?.[1] || '').trim();
      if (title && link) {
        items.push({
          title,
          link,
          pubDate: dateMatch?.[1]?.trim() || '',
          source: sourceMatch?.[1]?.trim() || 'Google News RSS',
        });
      }
    }

    const payload = {
      cachedAt: new Date().toISOString(),
      source: 'Google News RSS (Open Source)',
      articles: items,
    };

    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(NEWS_PATH, JSON.stringify(payload, null, 2), 'utf-8');
    res.json(payload);
  } catch (err) {
    res.status(500).json({ error: err.message || 'News fetch error' });
  }
});

// Groq AI Executive Brief
app.post('/api/ai/brief', async (req, res) => {
  const groqKey = process.env.GROQ_API_KEY;
  if (!hasKey(groqKey)) {
    return res.status(503).json({ error: 'GROQ_API_KEY not configured in .env' });
  }

  const { latest, prediction } = req.body || {};
  try {
    const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${groqKey}`,
      },
      body: JSON.stringify({
        model: 'openai/gpt-oss-120b',
        messages: [
          {
            role: 'system',
            content:
              'You are the Thane City Digital Twin AI advisor. Respond in clean plain text ONLY (do NOT use markdown asterisks ** or #). Format your response strictly as:\n1. AIR QUALITY: <1-2 concise sentences>\n2. WEATHER & INFRASTRUCTURE: <1-2 concise sentences>\n3. RECOMMENDED ACTIONS: <1-2 concise actionable sentences for TMC/Police/Hospitals>',
          },
          {
            role: 'user',
            content: `Live Telemetry: ${JSON.stringify(latest)}\nNext-Day ML Prediction: ${JSON.stringify(prediction)}`,
          },
        ],
        temperature: 0.3,
        max_completion_tokens: 2048,
      }),
    });

    const data = await groqRes.json();
    if (!groqRes.ok) {
      return res.status(groqRes.status).json({ error: data?.error?.message || 'Groq API error' });
    }

    res.json({ brief: data?.choices?.[0]?.message?.content || 'No brief generated.' });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Groq AI error' });
  }
});

// Serve static frontend in production
const distPath = path.join(__dirname, '..', 'dist');
app.use(express.static(distPath));

app.listen(PORT, () => {
  console.log(`[CityTwin] Backend proxy running on http://localhost:${PORT}`);
});
