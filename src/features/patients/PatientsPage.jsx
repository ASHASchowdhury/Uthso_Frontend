import { useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Search, UserPlus, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { usePatients } from '../../api/hooks';
import { record } from '../../api/endpoints';
import { Page } from '../../components/motion';
import { Avatar, Button, Card, EmptyState, ErrorState, PageHeader, Skeleton, Tabs, Tag, toneOf } from '../../components/ui';
import { fmtDay, sexShort } from '../../lib/format';

const PAGE = 25;
const COLS = ['Patient', 'MRN', 'Age / sex', 'Diagnosis', 'Where they are', 'Next visit', 'Flags'];
const TABS = [
  { value: 'mine', label: 'My patients' },
  { value: 'cup', label: 'CUP work-up' },
  { value: 'treatment', label: 'On treatment' },
  { value: 'followup', label: 'Follow-up' },
  { value: 'all', label: 'Everyone' },
];
const SORTS = [
  { value: 'next_visit', label: 'Next visit' },
  { value: 'name', label: 'Name' },
  { value: 'stage', label: 'Stage' },
];

export default function PatientsPage() {
  const [params, setParams] = useSearchParams();
  const urlQ = params.get('q') || '';
  const tab = params.get('tab') || 'all';
  const sort = params.get('sort') || 'next_visit';
  const page = Number(params.get('page') || 1);
  const [q, setQ] = useState(urlQ);
  const navigate = useNavigate();
  const qc = useQueryClient();

  const set = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (!('page' in patch)) next.delete('page');
    setParams(next, { replace: true });
  };

  // the filter box waits 300 ms before asking the server
  useEffect(() => {
    const t = setTimeout(() => q !== urlQ && set({ q: q.trim() }), 300);
    return () => clearTimeout(t);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  const query = usePatients({ tab, q: urlQ || undefined, sort, page: page - 1, size: PAGE });
  const data = query.data;
  const rows = data?.items || [];
  const counts = data?.counts || {};
  const prefetch = (id) => qc.prefetchQuery({ queryKey: ['summary', String(id)], queryFn: () => record.summary(id), staleTime: 30_000 });

  return (
    <Page>
      <PageHeader
        title="Patients"
        sub="Who you're looking after, where each one is in their care, and who needs attention."
        actions={
          <Button icon={UserPlus} to="/patients/new">
            Register patient
          </Button>
        }
      />

      <Card bodyClass="p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-3">
          <Tabs id="ptabs" value={tab} onChange={(v) => set({ tab: v === 'all' ? '' : v })} items={TABS.map((t) => ({ ...t, count: counts[t.value] }))} />
          <div className="mb-2 flex w-full gap-2 sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
              <input className="input pl-9" placeholder="Name, MRN or phone" aria-label="Filter patients" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <select className="input w-auto" aria-label="Sort by" value={sort} onChange={(e) => set({ sort: e.target.value === 'next_visit' ? '' : e.target.value })}>
              {SORTS.map((s) => (
                <option key={s.value} value={s.value}>
                  Sort: {s.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {query.isError ? (
          <div className="p-5">
            <ErrorState error={query.error} onRetry={query.refetch} what="patients" />
          </div>
        ) : (
          <div className="overflow-x-auto overflow-y-hidden">
            <table className="w-full min-w-[880px] text-left">
              <caption className="sr-only">Patients</caption>
              <thead className="sticky top-0 bg-sunk text-sm text-ink-muted">
                <tr>
                  {COLS.map((c) => (
                    <th key={c} scope="col" className="border-y border-line px-4 py-2.5 font-semibold">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className={query.isPlaceholderData ? 'opacity-60 transition-opacity' : ''}>
                {query.isPending
                  ? Array.from({ length: 6 }).map((_, i) => (
                      <tr key={i}>
                        {COLS.map((c) => (
                          <td key={c} className="border-b border-line px-4 py-3.5">
                            <Skeleton className="h-4 w-3/4" />
                          </td>
                        ))}
                      </tr>
                    ))
                  : rows.map((p, i) => (
                      <motion.tr
                        key={p.id}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: Math.min(i * 0.025, 0.4) }}
                        tabIndex={0}
                        onClick={() => navigate(`/patients/${p.id}`)}
                        onKeyDown={(e) => e.key === 'Enter' && navigate(`/patients/${p.id}`)}
                        onMouseEnter={() => prefetch(p.id)}
                        onFocus={() => prefetch(p.id)}
                        className="group cursor-pointer transition-colors hover:bg-teal-soft focus-visible:bg-teal-soft"
                      >
                        <td className="border-b border-line px-4 py-3">
                          <span className="flex items-center gap-3">
                            <Avatar name={p.name} size={34} />
                            <span>
                              <span className="block font-semibold group-hover:text-teal-dark">{p.name}</span>
                              <span className="block text-sm text-ink-muted">{p.phone}</span>
                            </span>
                          </span>
                        </td>
                        <td className="border-b border-line px-4 py-3 font-mono text-md">{p.mrn}</td>
                        <td className="border-b border-line px-4 py-3 num">
                          {p.age ?? '—'} {sexShort(p.sex)}
                        </td>
                        <td className="max-w-[240px] border-b border-line px-4 py-3">
                          <span className="block truncate">{p.diagnosis || <span className="text-ink-faint">Not yet known</span>}</span>
                          {p.stage && <span className="block text-sm text-ink-muted">{p.stage}</span>}
                        </td>
                        <td className="border-b border-line px-4 py-3 text-md">{p.currentStep || '—'}</td>
                        <td className="border-b border-line px-4 py-3 font-mono text-md">{p.nextVisit ? fmtDay(p.nextVisit) : '—'}</td>
                        <td className="border-b border-line px-4 py-3">
                          <span className="flex flex-wrap gap-1">
                            {(p.flags || []).map((f) => (
                              <Tag key={f.type} tone={toneOf(f.tone)}>
                                {f.label}
                              </Tag>
                            ))}
                          </span>
                        </td>
                      </motion.tr>
                    ))}
              </tbody>
            </table>
            {!query.isPending && rows.length === 0 && (
              <EmptyState
                icon={Users}
                title={urlQ ? `No patients match “${urlQ}”` : 'No patients in this list'}
                action={
                  <Button variant="secondary" to="/patients/new" icon={UserPlus}>
                    Register new patient
                  </Button>
                }
              />
            )}
          </div>
        )}

        {data && data.totalPages > 1 && (
          <footer className="flex items-center justify-between px-4 py-3 text-md text-ink-muted">
            <span className="num">
              {(page - 1) * PAGE + 1}–{Math.min(page * PAGE, data.totalItems)} of {data.totalItems}
            </span>
            <span className="flex gap-1">
              <Button size="sm" variant="secondary" icon={ChevronLeft} disabled={page <= 1} onClick={() => set({ page: String(page - 1) })} aria-label="Previous page" />
              <Button size="sm" variant="secondary" icon={ChevronRight} disabled={page >= data.totalPages} onClick={() => set({ page: String(page + 1) })} aria-label="Next page" />
            </span>
          </footer>
        )}
      </Card>
    </Page>
  );
}
