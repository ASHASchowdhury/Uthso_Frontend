import { useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Search, ShieldAlert, UserPlus, Users } from 'lucide-react';
import { useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { usePatients } from '../../api/hooks';
import { patients as api } from '../../api/endpoints';
import { Page } from '../../components/motion';
import { Avatar, Button, Card, EmptyState, ErrorState, PageHeader, Skeleton, StatusTag, Tabs, Tag } from '../../components/ui';
import { fmtDate, sexShort } from '../../lib/format';

const PAGE = 25;
const COLS = [
  { key: 'fullName', label: 'Patient' },
  { key: 'registrationNumber', label: 'MRN' },
  { key: 'age', label: 'Age / sex', num: true },
  { key: 'bloodGroup', label: 'Blood' },
  { key: 'city', label: 'City' },
  { key: 'registrationDate', label: 'Registered' },
  { key: 'status', label: 'Status' },
];

export default function PatientsPage() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const tab = params.get('tab') || 'all';
  const sort = params.get('sort') || 'registrationDate:desc';
  const page = Number(params.get('page') || 1);
  const [sortKey, sortDir] = sort.split(':');
  const query = usePatients();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const set = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (!('page' in patch)) next.delete('page');
    setParams(next, { replace: true });
  };

  const all = useMemo(() => query.data || [], [query.data]);
  const counts = {
    all: all.length,
    active: all.filter((p) => p.status !== 'INACTIVE').length,
    inactive: all.filter((p) => p.status === 'INACTIVE').length,
  };

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    let list = all.filter((p) => (tab === 'active' ? p.status !== 'INACTIVE' : tab === 'inactive' ? p.status === 'INACTIVE' : true));
    if (term) list = list.filter((p) => [p.fullName, p.registrationNumber, p.phoneNumber, p.city].some((f) => f?.toLowerCase().includes(term)));
    const dir = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      const av = a[sortKey] ?? '';
      const bv = b[sortKey] ?? '';
      return (typeof av === 'number' ? av - bv : String(av).localeCompare(String(bv))) * dir;
    });
  }, [all, q, tab, sortKey, sortDir]);

  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const shown = rows.slice((page - 1) * PAGE, page * PAGE);
  const prefetch = (id) => qc.prefetchQuery({ queryKey: ['patient', String(id)], queryFn: () => api.byId(id), staleTime: 30_000 });

  return (
    <Page>
      <PageHeader
        title="Patients"
        sub="Everyone registered at the centre. Click a row to open the record."
        actions={
          <Button icon={UserPlus} to="/patients/new">
            Register patient
          </Button>
        }
      />

      <Card bodyClass="p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-3">
          <Tabs
            id="ptabs"
            value={tab}
            onChange={(v) => set({ tab: v === 'all' ? '' : v })}
            items={[
              { value: 'all', label: 'All', count: counts.all },
              { value: 'active', label: 'Active', count: counts.active },
              { value: 'inactive', label: 'Inactive', count: counts.inactive },
            ]}
          />
          <div className="relative mb-2 w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
            <input className="input pl-9" placeholder="Filter by name, MRN, phone, city" aria-label="Filter patients" value={q} onChange={(e) => set({ q: e.target.value })} />
          </div>
        </div>

        {query.isError ? (
          <div className="p-5">
            <ErrorState error={query.error} onRetry={query.refetch} what="patients" />
          </div>
        ) : (
          <div className="overflow-x-auto overflow-y-hidden">
            <table className="w-full min-w-[820px] text-left">
              <caption className="sr-only">Patients, sorted by {COLS.find((c) => c.key === sortKey)?.label}</caption>
              <thead className="sticky top-0 bg-sunk text-sm text-ink-muted">
                <tr>
                  {COLS.map((c) => {
                    const active = c.key === sortKey;
                    return (
                      <th key={c.key} scope="col" aria-sort={active ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'} className="border-y border-line px-4 py-2.5 font-semibold">
                        <button className="inline-flex items-center gap-1 hover:text-ink" onClick={() => set({ sort: `${c.key}:${active && sortDir === 'asc' ? 'desc' : 'asc'}` })}>
                          {c.label}
                          {active && (sortDir === 'asc' ? <ArrowUp className="h-3.5 w-3.5" /> : <ArrowDown className="h-3.5 w-3.5" />)}
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {query.isPending
                  ? Array.from({ length: 6 }).map((_, i) => (
                      <tr key={i}>
                        {COLS.map((c) => (
                          <td key={c.key} className="border-b border-line px-4 py-3.5">
                            <Skeleton className="h-4 w-3/4" />
                          </td>
                        ))}
                      </tr>
                    ))
                  : shown.map((p, i) => (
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
                            <Avatar name={p.fullName} size={34} />
                            <span>
                              <span className="block font-semibold group-hover:text-teal-dark">{p.fullName}</span>
                              <span className="block text-sm text-ink-muted">{p.phoneNumber}</span>
                            </span>
                          </span>
                        </td>
                        <td className="border-b border-line px-4 py-3 font-mono text-md">{p.registrationNumber}</td>
                        <td className="border-b border-line px-4 py-3 num">
                          {p.age ?? '—'} {sexShort(p.gender)}
                        </td>
                        <td className="border-b border-line px-4 py-3">{p.bloodGroup || '—'}</td>
                        <td className="border-b border-line px-4 py-3">{p.city}</td>
                        <td className="border-b border-line px-4 py-3 font-mono text-md">{fmtDate(p.registrationDate)}</td>
                        <td className="border-b border-line px-4 py-3">
                          <span className="flex flex-wrap gap-1">
                            <StatusTag status={p.status} />
                            {!p.allergies?.trim() && (
                              <Tag tone="gold" icon={ShieldAlert}>
                                No allergy record
                              </Tag>
                            )}
                          </span>
                        </td>
                      </motion.tr>
                    ))}
              </tbody>
            </table>
            {!query.isPending && rows.length === 0 && (
              <EmptyState icon={Users} title={q ? `No patients match “${q}”` : 'No patients here yet'} action={<Button variant="secondary" to="/patients/new" icon={UserPlus}>Register new patient</Button>} />
            )}
          </div>
        )}

        {rows.length > PAGE && (
          <footer className="flex items-center justify-between px-4 py-3 text-md text-ink-muted">
            <span className="num">
              {(page - 1) * PAGE + 1}–{Math.min(page * PAGE, rows.length)} of {rows.length}
            </span>
            <span className="flex gap-1">
              <Button size="sm" variant="secondary" icon={ChevronLeft} disabled={page <= 1} onClick={() => set({ page: String(page - 1) })} aria-label="Previous page" />
              <Button size="sm" variant="secondary" icon={ChevronRight} disabled={page >= pages} onClick={() => set({ page: String(page + 1) })} aria-label="Next page" />
            </span>
          </footer>
        )}
      </Card>
    </Page>
  );
}
