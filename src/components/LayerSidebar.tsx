import { useState } from 'react';
import {
  TrafficCone,
  Wind,
  CloudRain,
  MapPin,
  ArrowsClockwise,
  List,
  X,
} from '@phosphor-icons/react';
import type { LayerState } from '../types/telemetry';

interface LayerSidebarProps {
  layers: LayerState;
  onToggleLayer: (key: keyof LayerState) => void;
  tomtomConfigured: boolean;
  loading: boolean;
  onRefresh: () => void;
  lastSynced: string | null;
}

export function LayerSidebar({
  layers,
  onToggleLayer,
  tomtomConfigured,
  loading,
  onRefresh,
  lastSynced,
}: LayerSidebarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const layerItems: {
    key: keyof LayerState;
    label: string;
    sublabel: string;
    icon: typeof TrafficCone;
    disabled?: boolean;
  }[] = [
    {
      key: 'traffic',
      label: 'Live Traffic',
      sublabel: tomtomConfigured ? 'TomTom Flow' : 'Key not set',
      icon: TrafficCone,
      disabled: !tomtomConfigured,
    },
    {
      key: 'aqi',
      label: 'Air Quality',
      sublabel: 'WAQI Stations',
      icon: Wind,
    },
    {
      key: 'weather',
      label: 'Weather & Rain',
      sublabel: 'Live Telemetry',
      icon: CloudRain,
    },
    {
      key: 'zones',
      label: 'Urban Nodes',
      sublabel: 'Thane Landmarks',
      icon: MapPin,
    },
  ];

  return (
    <>
      {/* Mobile Toggle Pill */}
      <button
        type="button"
        onClick={() => setMobileOpen((prev) => !prev)}
        className="md:hidden absolute top-4 left-4 z-30 flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#0a0a0c]/85 backdrop-blur-2xl border border-white/10 text-zinc-100 shadow-lg"
        aria-label="Toggle layers"
      >
        {mobileOpen ? <X size={16} weight="light" /> : <List size={16} weight="light" />}
        <span className="text-xs font-medium tracking-tight">Layers</span>
      </button>

      {/* Sidebar Container (Double-Bezel) */}
      <aside
        className={`absolute top-14 md:top-4 left-4 z-20 w-60 transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] ${
          mobileOpen ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-3 pointer-events-none md:opacity-100 md:translate-y-0 md:pointer-events-auto'
        }`}
      >
        <div className="p-1.5 rounded-[1.5rem] bg-white/[0.04] ring-1 ring-white/10 shadow-2xl">
          <div className="p-4 rounded-[calc(1.5rem-0.375rem)] bg-[#0a0a0c]/85 backdrop-blur-2xl shadow-[inset_0_1px_1px_rgba(255,255,255,0.08)]">
            {/* Header */}
            <div className="flex items-center justify-between mb-4">
              <div>
                <span className="inline-block px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[9px] uppercase tracking-[0.2em] text-emerald-300 font-medium mb-1">
                  Digital Twin
                </span>
                <h1 className="text-sm font-semibold tracking-tight text-zinc-100">
                  Thane City
                </h1>
              </div>
              <button
                type="button"
                onClick={onRefresh}
                disabled={loading}
                title="Refresh telemetry"
                className="w-8 h-8 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 flex items-center justify-center text-zinc-300 transition-all duration-300 active:scale-95 disabled:opacity-40 cursor-pointer"
              >
                <ArrowsClockwise
                  size={15}
                  weight="light"
                  className={loading ? 'animate-spin' : ''}
                />
              </button>
            </div>

            {/* Layer Toggles */}
            <div className="space-y-1.5">
              {layerItems.map((item) => {
                const Icon = item.icon;
                const active = layers[item.key] && !item.disabled;
                return (
                  <button
                    key={item.key}
                    type="button"
                    disabled={item.disabled}
                    onClick={() => onToggleLayer(item.key)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl border transition-all duration-300 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      active
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-zinc-100'
                        : 'bg-white/[0.02] border-white/5 text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon
                        size={17}
                        weight="light"
                        className={active ? 'text-emerald-400' : 'text-zinc-400'}
                      />
                      <div className="text-left">
                        <div className="text-xs font-medium leading-none">{item.label}</div>
                        <div className="text-[10px] text-zinc-500 mt-1">{item.sublabel}</div>
                      </div>
                    </div>
                    <span
                      className={`w-2 h-2 rounded-full transition-colors duration-300 ${
                        active ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-zinc-700'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            {/* Footer Status */}
            <div className="mt-4 pt-3 border-t border-white/5 flex items-center justify-between text-[10px] text-zinc-500 font-mono">
              <span>19.2183°N 72.9781°E</span>
              <span>{lastSynced ? `Synced ${lastSynced}` : 'Syncing...'}</span>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
