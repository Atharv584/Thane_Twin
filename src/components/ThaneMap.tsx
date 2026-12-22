import { useEffect, useRef } from 'react';
import * as maplibregl from 'maplibre-gl';
import {
  THANE_CENTER,
  THANE_BOUNDS,
  THANE_BOUNDARY_GEOJSON,
  THANE_MASK_GEOJSON,
} from '../data/thaneBoundary';

interface AqiStation {
  uid: string | number;
  name: string;
  lat: number;
  lon: number;
  aqi: number;
}

interface WeatherSummary {
  temperature: number;
  rainMm1h: number;
  windSpeedKmh: number;
  condition: string;
}

interface ThaneMapProps {
  showTraffic: boolean;
  showAqi: boolean;
  showWeather: boolean;
  tomtomEnabled: boolean;
  is3D: boolean;
  aqiStations: AqiStation[];
  weatherSummary: WeatherSummary | null;
}

function getAqiColor(aqi: number): string {
  if (aqi <= 50) return '#16a34a';
  if (aqi <= 100) return '#ca8a04';
  if (aqi <= 150) return '#ea580c';
  return '#dc2626';
}

export function ThaneMap({
  showTraffic,
  showAqi,
  showWeather,
  tomtomEnabled,
  is3D,
  aqiStations,
  weatherSummary,
}: ThaneMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const aqiMarkersRef = useRef<maplibregl.Marker[]>([]);
  const weatherMarkerRef = useRef<maplibregl.Marker | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    maplibregl.setWorkerUrl('/maplibre-gl-worker.mjs');

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: 'https://tiles.openfreemap.org/styles/dark',
      center: THANE_CENTER,
      zoom: 14.2,
      minZoom: 11.5,
      maxZoom: 18,
      maxBounds: THANE_BOUNDS,
      pitch: 55,
      bearing: -18,
      maxPitch: 75,
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'bottom-right');

    map.on('load', () => {
      // 0. Add 2D OpenStreetMap raster layer (detailed street & small place labels)
      map.addSource('osm-2d', {
        type: 'raster',
        tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
        tileSize: 256,
        attribution: '© OpenStreetMap contributors',
      });
      map.addLayer({
        id: 'osm-2d-layer',
        type: 'raster',
        source: 'osm-2d',
        layout: {
          visibility: is3D ? 'none' : 'visible',
        },
        paint: {
          'raster-saturation': -0.45,
          'raster-brightness-max': 0.72,
          'raster-brightness-min': 0.05,
          'raster-contrast': 0.12,
        },
      });

      // 1. Add 3D extruded buildings from OpenFreeMap vector source
      const style = map.getStyle();
      const vectorSourceId = Object.keys(style.sources).find(
        (key) => style.sources[key].type === 'vector'
      );

      if (vectorSourceId) {
        map.addLayer({
          id: 'thane-3d-buildings',
          source: vectorSourceId,
          'source-layer': 'building',
          type: 'fill-extrusion',
          minzoom: 13,
          paint: {
            'fill-extrusion-color': '#18181b',
            'fill-extrusion-height': [
              'interpolate',
              ['linear'],
              ['zoom'],
              13,
              0,
              14,
              ['coalesce', ['get', 'render_height'], 12],
            ],
            'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
            'fill-extrusion-opacity': 0.85,
          },
        });
      }

      // 2. Mask out surrounding regions outside Thane
      map.addSource('thane-mask', {
        type: 'geojson',
        data: THANE_MASK_GEOJSON,
      });
      map.addLayer({
        id: 'thane-mask-layer',
        type: 'fill',
        source: 'thane-mask',
        paint: {
          'fill-color': '#050505',
          'fill-opacity': 0.85,
        },
      });

      // 3. Glowing Thane city boundary
      map.addSource('thane-boundary', {
        type: 'geojson',
        data: THANE_BOUNDARY_GEOJSON,
      });
      map.addLayer({
        id: 'thane-boundary-glow',
        type: 'line',
        source: 'thane-boundary',
        paint: {
          'line-color': '#10b981',
          'line-width': 6,
          'line-opacity': 0.2,
          'line-blur': 4,
        },
      });
      map.addLayer({
        id: 'thane-boundary-line',
        type: 'line',
        source: 'thane-boundary',
        paint: {
          'line-color': '#34d399',
          'line-width': 1.5,
          'line-opacity': 0.85,
        },
      });

      // 4. TomTom Live Traffic Flow overlay
      map.addSource('tomtom-traffic', {
        type: 'raster',
        tiles: ['/api/traffic/tiles/{z}/{x}/{y}.png'],
        tileSize: 256,
      });
      map.addLayer(
        {
          id: 'tomtom-traffic-layer',
          type: 'raster',
          source: 'tomtom-traffic',
          layout: {
            visibility: showTraffic && tomtomEnabled ? 'visible' : 'none',
          },
          paint: {
            'raster-opacity': 0.9,
          },
        },
        'thane-3d-buildings'
      );
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Toggle Traffic Layer visibility
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const updateTraffic = () => {
      if (map.getLayer('tomtom-traffic-layer')) {
        map.setLayoutProperty(
          'tomtom-traffic-layer',
          'visibility',
          showTraffic && tomtomEnabled ? 'visible' : 'none'
        );
      }
    };

    updateTraffic();
    map.on('load', updateTraffic);
    return () => {
      map.off('load', updateTraffic);
    };
  }, [showTraffic, tomtomEnabled]);

  // Smoothly transition between 3D perspective (vector + buildings) and 2D top-down (detailed OSM)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const applyMode = () => {
      if (map.getLayer('osm-2d-layer')) {
        map.setLayoutProperty('osm-2d-layer', 'visibility', is3D ? 'none' : 'visible');
      }
      if (map.getLayer('thane-3d-buildings')) {
        map.setLayoutProperty('thane-3d-buildings', 'visibility', is3D ? 'visible' : 'none');
      }
    };

    applyMode();
    map.on('load', applyMode);

    map.easeTo({
      pitch: is3D ? 55 : 0,
      bearing: is3D ? -18 : 0,
      duration: 800,
    });

    return () => {
      map.off('load', applyMode);
    };
  }, [is3D]);

  // Render AQI Station Markers
  useEffect(() => {
    const map = mapRef.current;
    aqiMarkersRef.current.forEach((m) => m.remove());
    aqiMarkersRef.current = [];

    if (!map || !showAqi) return;

    aqiStations.forEach((station) => {
      const el = document.createElement('div');
      const color = getAqiColor(station.aqi);
      el.className =
        'flex items-center gap-1.5 px-2 py-1 bg-white border border-[#111111] text-[#111111] font-mono text-[11px] font-semibold cursor-pointer';
      el.innerHTML = `
        <span class="w-2 h-2 inline-block" style="background:${color};"></span>
        <span>AQI ${station.aqi}</span>
      `;
      el.title = `${station.name} — AQI ${station.aqi}`;

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([station.lon, station.lat])
        .addTo(map);
      aqiMarkersRef.current.push(marker);
    });
  }, [showAqi, aqiStations]);

  // Render Weather Condition Overlay Marker
  useEffect(() => {
    const map = mapRef.current;
    if (weatherMarkerRef.current) {
      weatherMarkerRef.current.remove();
      weatherMarkerRef.current = null;
    }

    if (!map || !showWeather || !weatherSummary) return;

    const el = document.createElement('div');
    el.className =
      'px-2.5 py-1.5 bg-[#111111] text-white border border-white/20 font-mono text-[11px] leading-tight';
    el.innerHTML = `
      <div class="font-bold uppercase tracking-wider text-[10px] text-zinc-300">THANE WEATHER • ${weatherSummary.condition}</div>
      <div class="mt-0.5">${weatherSummary.temperature}°C | ${weatherSummary.rainMm1h}mm | ${weatherSummary.windSpeedKmh} km/h</div>
    `;

    weatherMarkerRef.current = new maplibregl.Marker({ element: el })
      .setLngLat(THANE_CENTER)
      .addTo(map);
  }, [showWeather, weatherSummary]);

  return (
    <div className="relative w-full h-full bg-[#050505]">
      <div ref={containerRef} className="w-full h-full" />
    </div>
  );
}
