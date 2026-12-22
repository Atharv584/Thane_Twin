import { useState, type ChangeEvent, type FormEvent } from 'react';
import { PaperPlaneTilt, UploadSimple, CheckSquare, Square } from '@phosphor-icons/react';

export type AuthorityType = 'TMC' | 'Police' | 'Hospital';

export interface ReportTarget {
  authority: AuthorityType;
  unit: string;
  status: 'OPEN' | 'RESOLVED';
  resolvedAt: string | null;
}

export interface CityReport {
  id: string;
  title: string;
  description: string;
  location: string;
  citizenName: string;
  citizenContact: string;
  photoDataUrl: string | null;
  submittedAt: string;
  targets: ReportTarget[];
}

const POLICE_STATIONS = [
  'Thane Nagar',
  'Naupada',
  'Kapurbawdi',
  'Chitalsar-Manpada',
  'Kasarvadavali',
  'Wagle Estate',
  'Vartak Nagar',
  'Kopri',
  'Kalwa',
];

const HOSPITALS = [
  'Jupiter',
  'Bethany',
  'Hiranandani',
  'Thane Civil (CSMH)',
  'Kaushalya',
  'Currae Specialty',
  'Vedant',
  'Horizon Prime',
];

const TMC_DEPARTMENTS = [
  'Road Maintenance',
  'Water Supply',
  'Drainage',
  'Solid Waste Management',
  'Streetlights',
  'Disaster Management',
];

interface CitizenReportingPortalProps {
  reports: CityReport[];
  onReportSubmitted: (report: CityReport) => void;
}

export function CitizenReportingPortal({
  reports,
  onReportSubmitted,
}: CitizenReportingPortalProps) {
  const [selectedAuthorities, setSelectedAuthorities] = useState<AuthorityType[]>(['TMC']);
  const [selectedPolice, setSelectedPolice] = useState<string[]>([]);
  const [selectedHospitals, setSelectedHospitals] = useState<string[]>([]);
  const [selectedTmc, setSelectedTmc] = useState<string[]>(['Road Maintenance']);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [citizenName, setCitizenName] = useState('');
  const [citizenContact, setCitizenContact] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleAuthority = (auth: AuthorityType) => {
    setSelectedAuthorities((prev) =>
      prev.includes(auth) ? prev.filter((a) => a !== auth) : [...prev, auth]
    );
  };

  const toggleUnit = (
    unit: string,
    list: string[],
    setList: (val: string[]) => void
  ) => {
    setList(list.includes(unit) ? list.filter((u) => u !== unit) : [...list, unit]);
  };

  const handlePhotoChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setPhotoDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const targets: { authority: AuthorityType; unit: string }[] = [];
    if (selectedAuthorities.includes('TMC')) {
      selectedTmc.forEach((u) => targets.push({ authority: 'TMC', unit: u }));
    }
    if (selectedAuthorities.includes('Police')) {
      selectedPolice.forEach((u) => targets.push({ authority: 'Police', unit: `${u} Police Station` }));
    }
    if (selectedAuthorities.includes('Hospital')) {
      selectedHospitals.forEach((u) => targets.push({ authority: 'Hospital', unit: `${u} Hospital` }));
    }

    if (targets.length === 0) {
      setError('Select at least one authority and one specific station/hospital/department.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description,
          location,
          citizenName,
          citizenContact,
          photoDataUrl,
          targets,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Failed to submit report.');

      onReportSubmitted(data.report);
      setTitle('');
      setDescription('');
      setLocation('');
      setPhotoDataUrl(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="bg-white border border-[#d4d4d8]">
      <div className="bg-[#111111] text-white px-4 py-2 flex items-center justify-between">
        <span className="text-xs font-semibold tracking-wide">
          Citizen Reporting Portal — Submit &amp; Track Complaints
        </span>
        <span className="font-mono text-[11px] text-zinc-400">
          {reports.length} TOTAL REPORTS
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-[#d4d4d8]">
        {/* Report Submission Form */}
        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-600 mb-1.5">
              1. Select Target Authorities (Multi-Select)
            </label>
            <div className="flex flex-wrap gap-2">
              {(['TMC', 'Police', 'Hospital'] as AuthorityType[]).map((auth) => {
                const active = selectedAuthorities.includes(auth);
                return (
                  <button
                    key={auth}
                    type="button"
                    onClick={() => toggleAuthority(auth)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 border text-xs font-medium cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#111111] border-[#111111] text-white'
                        : 'bg-white border-[#d4d4d8] text-[#111111] hover:bg-zinc-100'
                    }`}
                  >
                    {active ? <CheckSquare size={14} /> : <Square size={14} />}
                    <span>{auth}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Conditional Multi-Select Dropdowns */}
          {selectedAuthorities.includes('Police') && (
            <div className="p-3 bg-[#f4f4f5] border border-[#d4d4d8]">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#111111] mb-2">
                Police Stations (Multi-Select)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {POLICE_STATIONS.map((st) => {
                  const active = selectedPolice.includes(st);
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => toggleUnit(st, selectedPolice, setSelectedPolice)}
                      className={`px-2 py-1 border text-[11px] text-left truncate cursor-pointer ${
                        active
                          ? 'bg-[#111111] border-[#111111] text-white'
                          : 'bg-white border-[#d4d4d8] text-[#111111]'
                      }`}
                    >
                      {st}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {selectedAuthorities.includes('Hospital') && (
            <div className="p-3 bg-[#f4f4f5] border border-[#d4d4d8]">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#111111] mb-2">
                Hospitals (Multi-Select)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {HOSPITALS.map((h) => {
                  const active = selectedHospitals.includes(h);
                  return (
                    <button
                      key={h}
                      type="button"
                      onClick={() => toggleUnit(h, selectedHospitals, setSelectedHospitals)}
                      className={`px-2 py-1 border text-[11px] text-left truncate cursor-pointer ${
                        active
                          ? 'bg-[#111111] border-[#111111] text-white'
                          : 'bg-white border-[#d4d4d8] text-[#111111]'
                      }`}
                    >
                      {h}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {selectedAuthorities.includes('TMC') && (
            <div className="p-3 bg-[#f4f4f5] border border-[#d4d4d8]">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#111111] mb-2">
                TMC Municipal Departments (Multi-Select)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {TMC_DEPARTMENTS.map((dept) => {
                  const active = selectedTmc.includes(dept);
                  return (
                    <button
                      key={dept}
                      type="button"
                      onClick={() => toggleUnit(dept, selectedTmc, setSelectedTmc)}
                      className={`px-2 py-1 border text-[11px] text-left truncate cursor-pointer ${
                        active
                          ? 'bg-[#111111] border-[#111111] text-white'
                          : 'bg-white border-[#d4d4d8] text-[#111111]'
                      }`}
                    >
                      {dept}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Issue Title (e.g. Waterlogging at Majiwada)"
              className="px-3 py-2 border border-[#d4d4d8] text-xs focus:outline-none focus:border-[#111111]"
            />
            <input
              type="text"
              required
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Location / Landmark in Thane"
              className="px-3 py-2 border border-[#d4d4d8] text-xs focus:outline-none focus:border-[#111111]"
            />
          </div>

          <textarea
            required
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe the issue in detail..."
            className="w-full px-3 py-2 border border-[#d4d4d8] text-xs focus:outline-none focus:border-[#111111]"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={citizenName}
              onChange={(e) => setCitizenName(e.target.value)}
              placeholder="Your Name (optional)"
              className="px-3 py-2 border border-[#d4d4d8] text-xs focus:outline-none focus:border-[#111111]"
            />
            <input
              type="text"
              value={citizenContact}
              onChange={(e) => setCitizenContact(e.target.value)}
              placeholder="Phone / Email (optional)"
              className="px-3 py-2 border border-[#d4d4d8] text-xs focus:outline-none focus:border-[#111111]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 px-3 py-1.5 border border-[#d4d4d8] bg-[#f4f4f5] text-xs cursor-pointer hover:bg-zinc-200">
              <UploadSimple size={14} weight="light" />
              <span>{photoDataUrl ? 'Photo Attached' : 'Attach Photograph'}</span>
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="hidden"
              />
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="flex items-center gap-2 px-4 py-2 bg-[#111111] text-white text-xs font-semibold uppercase tracking-wider cursor-pointer disabled:opacity-50"
            >
              <PaperPlaneTilt size={14} weight="light" />
              <span>{submitting ? 'Submitting...' : 'Submit Report'}</span>
            </button>
          </div>

          {error && <div className="text-xs text-red-600 font-mono">{error}</div>}
        </form>

        {/* Citizen Complaint Tracking */}
        <div className="p-4 max-h-[540px] overflow-y-auto space-y-3 bg-[#fafafa]">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-600">
            Submitted Complaints &amp; Resolution Tracking
          </div>

          {reports.length === 0 ? (
            <div className="p-6 border border-[#d4d4d8] bg-white text-center font-mono text-xs text-zinc-500">
              No complaints submitted yet.
            </div>
          ) : (
            reports.map((rep) => (
              <div key={rep.id} className="bg-white border border-[#d4d4d8] p-3 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-[#111111]">{rep.title}</div>
                    <div className="text-[11px] text-zinc-500">
                      {rep.location} • {new Date(rep.submittedAt).toLocaleString()}
                    </div>
                  </div>
                  <span className="font-mono text-[10px] text-zinc-400">{rep.id}</span>
                </div>

                <p className="text-xs text-zinc-700">{rep.description}</p>

                <div className="pt-2 border-t border-[#d4d4d8] space-y-1">
                  {rep.targets.map((t, idx) => (
                    <div
                      key={`${t.authority}-${t.unit}-${idx}`}
                      className="flex items-center justify-between text-[11px] font-mono"
                    >
                      <span>
                        [{t.authority}] {t.unit}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 border text-[10px] font-semibold ${
                          t.status === 'RESOLVED'
                            ? 'bg-[#111111] text-white border-[#111111]'
                            : 'bg-white text-[#111111] border-[#d4d4d8]'
                        }`}
                      >
                        {t.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
}
