import { motion } from 'framer-motion';
import { Award, Banknote, Building2, CalendarDays, ChevronLeft, Clock, IdCard, Mail, MapPin, Phone, Power } from 'lucide-react';
import { useParams, Link } from 'react-router-dom';
import { useDoctor, useDoctorStatus, useWeek } from '../../api/hooks';
import { useAuth } from '../../auth/AuthProvider';
import { useConfirm } from '../../components/Overlays';
import { AnimatedNumber, Page, Stagger } from '../../components/motion';
import { Avatar, Button, Card, EmptyState, ErrorState, Skeleton, StatusTag } from '../../components/ui';
import { format, parseISO } from 'date-fns';

export default function DoctorPage() {
  const { id } = useParams();
  const q = useDoctor(id);
  const aq = useWeek(id);
  const { role } = useAuth();
  const status = useDoctorStatus();
  const confirm = useConfirm();

  if (q.isPending) return <Page><Skeleton className="h-40" /></Page>;
  if (q.isError) return <Page><ErrorState error={q.error} onRetry={q.refetch} what="this doctor" /></Page>;
  const d = q.data;
  const visits = aq.data?.appointments || [];
  const nowIso = new Date().toISOString();
  const upcoming = visits.filter((v) => v.start >= nowIso && ['BOOKED', 'CHECKED_IN'].includes(v.status)).sort((a, b) => a.start.localeCompare(b.start));
  const active = d.status !== 'INACTIVE';

  return (
    <Page>
      <Link to="/doctors" className="mb-3 inline-flex items-center gap-1 text-md text-ink-muted hover:text-ink"><ChevronLeft className="h-4 w-4" /> Doctors</Link>
      <div className="relative mb-6 overflow-hidden rounded border border-line bg-charcoal p-6 text-white">
        <svg className="absolute -right-10 -top-10 h-56 w-56 text-charcoal-2" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48" fill="none" stroke="currentColor" strokeWidth="14" /></svg>
        <div className="relative flex flex-wrap items-center gap-5">
          <motion.div initial={{ scale: 0.6, rotate: -10 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 18 }}>
            <Avatar name={d.fullName} size={72} />
          </motion.div>
          <div className="flex-1">
            <h1 className="!text-white">{d.fullName}</h1>
            <p className="text-sand">{d.specialization}{d.department ? ` · ${d.department}` : ''}</p>
          </div>
          <StatusTag status={d.status} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <div className="space-y-5">
          <Card title="Profile">
            <Stagger as="ul" className="space-y-3 text-md">
              {[
                [Award, d.qualification],
                [Clock, d.experience && `${d.experience} years experience`],
                [MapPin, d.room && `${d.room}${d.unit ? ` · ${d.unit}` : ''}`],
                [IdCard, d.licenseNumber && <span className="font-mono">{d.licenseNumber}</span>],
                [Phone, d.phoneNumber && <span className="font-mono">{d.phoneNumber}</span>],
                [Mail, d.email],
                [Banknote, d.consultationFee && `৳ ${d.consultationFee} per consultation`],
                [CalendarDays, d.availability],
                [MapPin, d.chamberAddress],
                [Building2, d.department],
              ].filter(([, v]) => v).map(([I, v], i) => (
                <Stagger.Item as="li" key={i} className="flex items-start gap-3"><I className="mt-0.5 h-4 w-4 shrink-0 text-ink-faint" />{v}</Stagger.Item>
              ))}
            </Stagger>
          </Card>
          {role === 'ADMIN' && <Card>
            <Button
              variant={active ? 'secondary' : 'primary'}
              icon={Power}
              loading={status.isPending}
              onClick={async () => {
                if (active && !(await confirm({ title: `Deactivate ${d.fullName}?`, body: 'They will no longer be offered for new bookings. Existing visits stay.', confirmText: 'Deactivate' }))) return;
                status.mutate({ id: d.id, active: !active });
              }}
            >
              {active ? 'Deactivate' : 'Activate'}
            </Button>
          </Card>}
        </div>

        <div className="space-y-5">
          <div className="grid grid-cols-3 gap-3">
            {[['Upcoming', upcoming.length], ['Seen', visits.filter((v) => v.status === 'SEEN').length], ['This week', visits.length]].map(([l, n]) => (
              <div key={l} className="rounded border border-line bg-card p-4">
                <p className="text-sm font-semibold text-ink-muted">{l}</p>
                <AnimatedNumber value={n} className="font-serif text-3xl font-semibold" />
              </div>
            ))}
          </div>
          <Card title="Upcoming this week" bodyClass="p-2" actions={<Button size="sm" variant="text" to={`/schedule?doctor=${d.id}`}>Open schedule</Button>}>
            {aq.isPending ? <Skeleton className="m-3 h-24" /> : upcoming.length === 0 ? (
              <EmptyState icon={CalendarDays} title="No upcoming visits" />
            ) : (
              <ul>
                {upcoming.slice(0, 8).map((v) => (
                  <li key={v.id}>
                    <Link to={`/patients/${v.patientId}`} className="flex items-center gap-3 rounded px-3 py-2.5 hover:bg-sunk">
                      <span className="w-32 font-mono text-md">{format(parseISO(v.start), 'EEE dd MMM HH:mm')}</span>
                      <Avatar name={v.patientName} size={30} />
                      <span className="flex-1 font-semibold">{v.patientName}</span>
                      <span className="hidden text-sm text-ink-muted sm:inline">{v.visitTypeLabel}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </Page>
  );
}
