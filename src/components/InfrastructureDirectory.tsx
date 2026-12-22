import { MagnifyingGlass, MapPin, Phone, Globe, Clock, X } from '@phosphor-icons/react';
import type { InfraFacility } from './ThaneMap';

export const INFRA_CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'hospital', label: 'Hospitals' },
  { id: 'police', label: 'Police' },
  { id: 'fire_station', label: 'Fire' },
  { id: 'school', label: 'Schools' },
  { id: 'railway_station', label: 'Railway' },
  { id: 'bus_stop', label: 'Bus Stops' },
  { id: 'park', label: 'Gardens' },
  { id: 'government', label: 'Govt' },
];

interface InfrastructureDirectoryProps {
  facilities: InfraFacility[];
  totalCount: number;
  category: string;
  onCategoryChange: (cat: string) => void;
  search: string;
  onSearchChange: (q: string) => void;
  selectedFacility: InfraFacility | null;
  onSelectFacility: (fac: InfraFacility | null) => void;
  loading: boolean;
}

export function InfrastructureDirectory({
  facilities,
  totalCount,
  category,
  onCategoryChange,
  search,
  onSearchChange,
  selectedFacility,
  onSelectFacility,
  loading,
}: InfrastructureDirectoryProps) {
  return (
    <section className="bg-white border border-[#d4d4d8]">
      {/* Solid Black Header */}
      <div className="bg-[#111111] text-white px-4 py-2 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold tracking-wide">
          Thane Public Infrastructure Directory — {facilities.length} of {totalCount} Shown
        </span>
        <span className="font-mono text-[11px] text-zinc-400">
          SOURCE: OPENSTREETMAP / OVERPASS API (CACHED)
        </span>
      </div>

      {/* Filter & Search Bar */}
      <div className="p-3 border-b border-[#d4d4d8] bg-[#f4f4f5] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {INFRA_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onCategoryChange(cat.id)}
              className={`px-2.5 py-1 border text-[11px] font-medium uppercase tracking-wide transition-colors cursor-pointer ${
                category === cat.id
                  ? 'bg-[#111111] border-[#111111] text-white'
                  : 'bg-white border-[#d4d4d8] text-[#111111] hover:bg-zinc-100'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <MagnifyingGlass
            size={14}
            weight="light"
            className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search facility by name..."
            className="w-full pl-8 pr-3 py-1.5 bg-white border border-[#d4d4d8] text-xs text-[#111111] placeholder:text-zinc-400 focus:outline-none focus:border-[#111111]"
          />
        </div>
      </div>

      {/* Directory Grid: List + Selected Facility Details */}
      <div className="grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-[#d4d4d8]">
        {/* Facility List */}
        <div className="lg:col-span-2 max-h-[320px] overflow-y-auto divide-y divide-[#d4d4d8]">
          {loading ? (
            <div className="p-6 text-center font-mono text-xs text-zinc-500">
              Loading Thane public infrastructure from Overpass cache...
            </div>
          ) : facilities.length === 0 ? (
            <div className="p-6 text-center font-mono text-xs text-zinc-500">
              No facilities match your current filter.
            </div>
          ) : (
            facilities.map((fac) => {
              const isSelected = selectedFacility?.id === fac.id;
              return (
                <button
                  key={fac.id}
                  type="button"
                  onClick={() => onSelectFacility(fac)}
                  className={`w-full px-4 py-2.5 flex items-center justify-between text-left transition-colors cursor-pointer ${
                    isSelected ? 'bg-[#111111] text-white' : 'bg-white hover:bg-[#fafafa] text-[#111111]'
                  }`}
                >
                  <div className="min-w-0 pr-3">
                    <div className="text-xs font-semibold truncate">{fac.name}</div>
                    {fac.address && (
                      <div
                        className={`text-[11px] truncate mt-0.5 ${
                          isSelected ? 'text-zinc-300' : 'text-zinc-500'
                        }`}
                      >
                        {fac.address}
                      </div>
                    )}
                  </div>
                  <span
                    className={`px-2 py-0.5 border font-mono text-[10px] uppercase shrink-0 ${
                      isSelected ? 'border-zinc-600 text-zinc-200' : 'border-[#d4d4d8] text-zinc-600'
                    }`}
                  >
                    {fac.category.replace('_', ' ')}
                  </span>
                </button>
              );
            })
          )}
        </div>

        {/* Selected Facility Details Panel */}
        <div className="p-4 bg-[#fafafa]">
          {selectedFacility ? (
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-block px-2 py-0.5 bg-[#111111] text-white font-mono text-[10px] uppercase">
                    {selectedFacility.category.replace('_', ' ')}
                  </span>
                  <h3 className="mt-1.5 text-sm font-bold text-[#111111]">
                    {selectedFacility.name}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectFacility(null)}
                  className="p-1 border border-[#d4d4d8] bg-white hover:bg-zinc-100 text-[#111111] cursor-pointer"
                  aria-label="Clear selection"
                >
                  <X size={12} weight="light" />
                </button>
              </div>

              <div className="space-y-2 text-xs text-zinc-700 pt-2 border-t border-[#d4d4d8]">
                <div className="flex items-start gap-2">
                  <MapPin size={14} weight="light" className="shrink-0 mt-0.5 text-[#111111]" />
                  <span>
                    {selectedFacility.address || 'Address not listed in OpenStreetMap'}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <Phone size={14} weight="light" className="shrink-0 text-[#111111]" />
                  <span className="font-mono">
                    {selectedFacility.phone || 'No phone listed'}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <Clock size={14} weight="light" className="shrink-0 text-[#111111]" />
                  <span className="font-mono">
                    {selectedFacility.openingHours || 'Hours not listed'}
                  </span>
                </div>

                {selectedFacility.website && (
                  <div className="flex items-center gap-2">
                    <Globe size={14} weight="light" className="shrink-0 text-[#111111]" />
                    <a
                      href={selectedFacility.website}
                      target="_blank"
                      rel="noreferrer"
                      className="underline truncate text-[#111111]"
                    >
                      {selectedFacility.website}
                    </a>
                  </div>
                )}

                <div className="pt-2 border-t border-[#d4d4d8] font-mono text-[10px] text-zinc-500">
                  COORDS: {selectedFacility.lat.toFixed(5)}°N, {selectedFacility.lon.toFixed(5)}°E
                </div>
              </div>
            </div>
          ) : (
            <div className="h-full flex items-center justify-center text-center text-xs text-zinc-500 font-mono py-8">
              Select any facility from the list or map to view details.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
