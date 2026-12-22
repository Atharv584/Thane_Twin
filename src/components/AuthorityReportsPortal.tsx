import { useState } from 'react';
import { CheckCircle } from '@phosphor-icons/react';
import type { CityReport, AuthorityType } from './CitizenReportingPortal';

interface AuthorityReportsPortalProps {
  authorityLabel: string;
  authorityFilter: AuthorityType | 'ALL';
  unitFilter?: string | null;
  reports: CityReport[];
  onReportUpdated: (updated: CityReport) => void;
}

export function AuthorityReportsPortal({
  authorityLabel,
  authorityFilter,
  unitFilter,
  reports,
  onReportUpdated,
}: AuthorityReportsPortalProps) {
  const [resolvingKey, setResolvingKey] = useState<string | null>(null);

  const handleResolve = async (reportId: string, authority: AuthorityType, unit: string) => {
    const key = `${reportId}-${authority}-${unit}`;
    setResolvingKey(key);
    try {
      const res = await fetch(`/api/reports/${reportId}/resolve`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ authority, unit }),
      });
      const data = await res.json();
      if (res.ok && data?.report) {
        onReportUpdated(data.report);
      }
    } finally {
      setResolvingKey(null);
    }
  };

  return (
    <section className="bg-white border border-[#d4d4d8]">
      <div className="bg-[#111111] text-white px-4 py-2 flex items-center justify-between">
        <span className="text-xs font-semibold tracking-wide">
          {authorityLabel} — Incoming Reports Portal
        </span>
        <span className="font-mono text-[11px] text-zinc-400">
          {reports.length} ASSIGNED REPORTS
        </span>
      </div>

      <div className="divide-y divide-[#d4d4d8]">
        {reports.length === 0 ? (
          <div className="p-6 text-center font-mono text-xs text-zinc-500">
            No incoming complaints assigned to {authorityLabel}.
          </div>
        ) : (
          reports.map((rep) => {
            const relevantTargets =
              authorityFilter === 'ALL'
                ? rep.targets
                : rep.targets.filter(
                    (t) =>
                      t.authority === authorityFilter &&
                      (!unitFilter || t.unit === unitFilter)
                  );

            return (
              <div key={rep.id} className="p-4 grid grid-cols-1 lg:grid-cols-4 gap-4">
                {/* Complaint Details */}
                <div className="lg:col-span-3 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[10px] px-1.5 py-0.5 border border-[#111111]">
                      {rep.id}
                    </span>
                    <h3 className="text-sm font-bold text-[#111111]">{rep.title}</h3>
                  </div>

                  <p className="text-xs text-zinc-700">{rep.description}</p>

                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-mono text-zinc-500">
                    <span>LOC: {rep.location}</span>
                    <span>TIME: {new Date(rep.submittedAt).toLocaleString()}</span>
                    <span>CITIZEN: {rep.citizenName} ({rep.citizenContact})</span>
                  </div>

                  {/* Independent Resolution Controls */}
                  <div className="pt-2 space-y-1.5">
                    {relevantTargets.map((t, idx) => {
                      const key = `${rep.id}-${t.authority}-${t.unit}`;
                      return (
                        <div
                          key={`${key}-${idx}`}
                          className="flex flex-wrap items-center justify-between gap-2 p-2 bg-[#f4f4f5] border border-[#d4d4d8]"
                        >
                          <div className="font-mono text-xs">
                            <span className="font-bold">[{t.authority}]</span> {t.unit}
                          </div>
                          {t.status === 'RESOLVED' ? (
                            <span className="px-2 py-0.5 bg-[#111111] text-white font-mono text-[10px] uppercase">
                              RESOLVED • {t.resolvedAt ? new Date(t.resolvedAt).toLocaleTimeString() : ''}
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={resolvingKey === key}
                              onClick={() => handleResolve(rep.id, t.authority, t.unit)}
                              className="flex items-center gap-1 px-2.5 py-1 bg-white border border-[#111111] text-[11px] font-semibold text-[#111111] hover:bg-[#111111] hover:text-white transition-colors cursor-pointer disabled:opacity-40"
                            >
                              <CheckCircle size={13} weight="light" />
                              <span>{resolvingKey === key ? 'Resolving...' : 'Resolve'}</span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Attached Photograph */}
                <div className="border border-[#d4d4d8] bg-[#fafafa] flex items-center justify-center min-h-[120px] overflow-hidden">
                  {rep.photoDataUrl ? (
                    <img
                      src={rep.photoDataUrl}
                      alt={rep.title}
                      className="w-full h-36 object-cover"
                    />
                  ) : (
                    <span className="font-mono text-[10px] text-zinc-400">NO PHOTO</span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
