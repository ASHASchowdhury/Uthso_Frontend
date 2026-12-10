import clsx from 'clsx';
import { motion } from 'framer-motion';
import { Award, Building2, Search, Stethoscope, UserPlus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDoctors } from '../../api/hooks';
import { Page, Stagger } from '../../components/motion';
import { Avatar, Button, EmptyState, ErrorState, PageHeader, Skeleton, StatusTag } from '../../components/ui';

export default function DoctorsPage() {
  const q = useDoctors();
  const [term, setTerm] = useState('');
  const [spec, setSpec] = useState('');
  const all = useMemo(() => q.data || [], [q.data]);
  const specs = [...new Set(all.map((d) => d.specialization).filter(Boolean))].sort();
  const list = useMemo(() => {
    const t = term.toLowerCase();
    return all.filter((d) => (!spec || d.specialization === spec) && (!t || [d.fullName, d.specialization, d.department, d.licenseNumber].some((f) => f?.toLowerCase().includes(t))));
  }, [all, term, spec]);

  return (
    <Page>
      <PageHeader title="Doctors" sub="Who's who at the centre." actions={<Button icon={UserPlus} to="/doctors/new">Add doctor</Button>} />

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
          <input className="input pl-9" placeholder="Name, specialty, licence" aria-label="Filter doctors" value={term} onChange={(e) => setTerm(e.target.value)} />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {['', ...specs].map((s) => (
            <button
              key={s || 'all'}
              onClick={() => setSpec(s)}
              aria-pressed={spec === s}
              className={clsx('rounded-full border px-3 py-1.5 text-sm font-semibold transition', spec === s ? 'border-teal bg-teal text-white' : 'border-line bg-card text-ink-2 hover:border-teal hover:text-teal')}
            >
              {s || 'All'}
            </button>
          ))}
        </div>
      </div>

      {q.isPending ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-44" />)}
        </div>
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={q.refetch} what="doctors" />
      ) : list.length === 0 ? (
        <EmptyState icon={Stethoscope} title="No doctors match" action={<Button variant="secondary" to="/doctors/new">Add a doctor</Button>} />
      ) : (
        <Stagger className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3" gap={0.06}>
          {list.map((d) => (
            <Stagger.Item key={d.id}>
              <Link to={`/doctors/${d.id}`} className="group block h-full rounded border border-line bg-card p-5 transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-lift">
                <div className="flex items-start gap-4">
                  <motion.div whileHover={{ rotate: -4 }}>
                    <Avatar name={d.fullName} size={52} />
                  </motion.div>
                  <div className="min-w-0 flex-1">
                    <p className="font-serif text-lg font-semibold group-hover:text-teal-dark">{d.fullName}</p>
                    <p className="text-md text-ochre">{d.specialization}</p>
                  </div>
                  <StatusTag status={d.status} />
                </div>
                <div className="mt-4 space-y-1.5 text-md text-ink-muted">
                  {d.department && <p className="flex items-center gap-2"><Building2 className="h-4 w-4" />{d.department}</p>}
                  {d.qualification && <p className="flex items-center gap-2"><Award className="h-4 w-4" /><span className="truncate">{d.qualification}</span></p>}
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-sm">
                  <span className="text-ink-muted">{d.experience ? `${d.experience} yrs experience` : 'Experience not listed'}</span>
                  {d.consultationFee && <span className="font-mono font-medium text-ink-2">৳ {d.consultationFee}</span>}
                </div>
              </Link>
            </Stagger.Item>
          ))}
        </Stagger>
      )}
    </Page>
  );
}
