import clsx from 'clsx';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  CalendarCheck2,
  CalendarPlus,
  CheckCheck,
  ChevronRight,
  ClipboardList,
  Clock,
  Coffee,
  ShieldAlert,
  Sparkles,
  UserRound,
  Users,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useCompleteAppointment, usePatients, useToday } from '../../api/hooks';
import { useAuth } from '../../auth/AuthProvider';
import { AnimatedNumber, LiveDot, Page, Stagger } from '../../components/motion';
import PatientSearch from '../../components/PatientSearch';
import { Avatar, Button, Card, EmptyState, ErrorState, Skeleton, SkeletonRows, StatusTag, Tabs } from '../../components/ui';
import { firstName, fmtTime, greeting, minutesOf, plural } from '../../lib/format';
import { format } from 'date-fns';

const OPEN = ['SCHEDULED', 'RESCHEDULED'];

function useNowMinutes() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);
  return now.getHours() * 60 + now.getMinutes();
}

function CountCard({ label, value, sub, icon: Icon, tone, to, loading }) {
  return (
    <Stagger.Item>
      <Link
        to={to}
        className="group block h-full rounded border border-line bg-card p-4 sm:p-5 transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-lift"
      >
        <div className="flex items-start justify-between">
          <p className="text-sm font-semibold text-ink-muted">{label}</p>
          <span className={clsx('flex h-9 w-9 items-center justify-center rounded-icon transition-transform duration-300 group-hover:rotate-[-6deg] group-hover:scale-110', tone)}>
            <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
          </span>
        </div>
        {loading ? <Skeleton className="mt-3 h-9 w-16" /> : <AnimatedNumber value={value} className="mt-2 block font-serif text-4xl font-semibold" />}
        <p className="mt-1 flex items-center gap-1 text-sm text-ink-muted">
          {sub}
          <ChevronRight className="h-3.5 w-3.5 opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100" />
        </p>
      </Link>
    </Stagger.Item>
  );
}

function ClinicRow({ a, isNext }) {
  const done = a.status === 'COMPLETED';
  const cancelled = a.status === 'CANCELLED';
  return (
    <motion.li
      layout
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      className={clsx('relative', isNext && 'rounded bg-teal-soft')}
    >
      <Link to={`/patients/${a.patientId}`} className="group flex items-center gap-3 rounded px-3 py-3 transition-colors hover:bg-sunk">
        <span className={clsx('w-12 shrink-0 font-mono text-md', done || cancelled ? 'text-ink-faint' : 'text-ink')}>{fmtTime(a.appointmentTime)}</span>
        <Avatar name={a.patientName} size={34} />
        <span className="min-w-0 flex-1">
          <span className={clsx('flex items-center gap-2 font-semibold', cancelled && 'text-ink-faint line-through')}>
            {a.patientName}
            {isNext && (
              <span className="flex items-center gap-1.5 text-xs font-semibold text-teal">
                <LiveDot tone="bg-teal" /> Next
              </span>
            )}
          </span>
          <span className="block truncate text-sm text-ink-muted">
            {a.symptoms || 'Consultation'} · {a.doctorName}
          </span>
        </span>
        <StatusTag status={a.status} />
        <ChevronRight className="h-4 w-4 text-ink-faint transition-transform group-hover:translate-x-0.5" />
      </Link>
    </motion.li>
  );
}

/** A thin line that shows "now" between the appointments. */
function NowLine({ now }) {
  return (
    <li aria-hidden="true" className="relative my-1 flex items-center gap-2 px-3">
      <span className="w-12 font-mono text-xs font-semibold text-brick">{`${String(Math.floor(now / 60)).padStart(2, '0')}:${String(now % 60).padStart(2, '0')}`}</span>
      <span className="relative flex h-2 w-2">
        <span className="absolute inset-0 animate-ping2 rounded-full bg-brick" />
        <span className="relative h-2 w-2 rounded-full bg-brick" />
      </span>
      <motion.span initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.8 }} className="h-px flex-1 origin-left bg-brick/50" />
    </li>
  );
}

export default function TodayPage() {
  const { user } = useAuth();
  const today = useToday();
  const patients = usePatients();
  const complete = useCompleteAppointment();
  const now = useNowMinutes();
  const [scope, setScope] = useState(user?.doctorId ? 'mine' : 'all');

  const clinic = useMemo(() => {
    const list = (today.data || []).filter((a) => scope === 'all' || a.doctorId === user?.doctorId);
    return [...list].sort((a, b) => minutesOf(a.appointmentTime) - minutesOf(b.appointmentTime));
  }, [today.data, scope, user]);

  const open = clinic.filter((a) => OPEN.includes(a.status));
  const seen = clinic.filter((a) => a.status === 'COMPLETED');
  const next = open.find((a) => minutesOf(a.appointmentTime) >= now - 15);
  const overdue = open.filter((a) => minutesOf(a.appointmentTime) < now - 15);
  const noAllergy = (patients.data || []).filter((p) => !p.allergies?.trim() && p.status !== 'INACTIVE');
  const nowIndex = clinic.findIndex((a) => minutesOf(a.appointmentTime) > now);

  const actions = [
    ...overdue.map((a) => ({
      key: `o${a.id}`,
      icon: Clock,
      tone: 'bg-gold-tint text-gold',
      title: `${a.patientName} was due at ${fmtTime(a.appointmentTime)}`,
      detail: 'Still open. Mark as seen if the visit happened.',
      action: (
        <Button size="sm" variant="secondary" icon={CheckCheck} loading={complete.isPending && complete.variables === a.id} onClick={() => complete.mutate(a.id)}>
          Mark seen
        </Button>
      ),
    })),
    ...noAllergy.slice(0, 4).map((p) => ({
      key: `p${p.id}`,
      icon: ShieldAlert,
      tone: 'bg-brick-tint text-brick',
      title: `Allergies not recorded for ${p.fullName}`,
      detail: 'Confirm with the patient before prescribing.',
      action: (
        <Button size="sm" variant="text" to={`/patients/${p.id}`}>
          Open record
        </Button>
      ),
    })),
  ];

  const name = firstName(user?.name);
  const isDoctor = user?.role === 'DOCTOR';

  return (
    <Page>
      <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-md text-ink-muted">{format(new Date(), 'EEEE, d MMMM yyyy')}</p>
          <h1 className="mt-1">
            {greeting()}, {isDoctor ? `Dr. ${name}` : name}
          </h1>
          <p className="mt-1 text-ink-muted">
            {today.isPending
              ? 'Getting your day ready…'
              : open.length
                ? `${plural(open.length, 'patient')} still to see${next ? `. Next is ${firstName(next.patientName)} at ${fmtTime(next.appointmentTime)}.` : '.'}`
                : clinic.length
                  ? 'Everyone on the list has been seen. Well done.'
                  : 'No clinic booked today.'}
          </p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 md:w-auto">
          <PatientSearch className="min-w-[260px] flex-1 md:w-[340px]" />
          <Button icon={Sparkles} to="/ask">
            Ask Utsho
          </Button>
        </div>
      </header>

      <Stagger className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4" gap={0.07}>
        <CountCard label="In today's clinic" value={clinic.length} sub={scope === 'mine' ? 'Your list' : 'All doctors'} icon={ClipboardList} tone="bg-teal-tint text-teal" to="/schedule" loading={today.isPending} />
        <CountCard label="Still to see" value={open.length} sub={overdue.length ? `${overdue.length} running late` : 'On time'} icon={Clock} tone="bg-gold-tint text-gold" to="/schedule" loading={today.isPending} />
        <CountCard label="Seen today" value={seen.length} sub="Visits completed" icon={CalendarCheck2} tone="bg-moss-tint text-moss" to="/schedule" loading={today.isPending} />
        <CountCard label="Patients on record" value={patients.data?.length || 0} sub="Open the list" icon={Users} tone="bg-slate-tint text-slate" to="/patients" loading={patients.isPending} />
      </Stagger>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card
          title="Today's clinic"
          bodyClass="p-2"
          actions={
            <>
              {user?.doctorId && (
                <Tabs id="scope" value={scope} onChange={setScope} items={[{ value: 'mine', label: 'Mine' }, { value: 'all', label: 'Everyone' }]} />
              )}
              <Button size="sm" variant="text" icon={CalendarPlus} to="/schedule?book=1">
                Book
              </Button>
            </>
          }
        >
          {today.isPending ? (
            <div className="p-3">
              <SkeletonRows rows={5} />
            </div>
          ) : today.isError ? (
            <ErrorState error={today.error} onRetry={today.refetch} what="today's clinic" />
          ) : clinic.length === 0 ? (
            <EmptyState icon={Coffee} title="A quiet day" action={<Button variant="secondary" to="/schedule?book=1" icon={CalendarPlus}>Book a visit</Button>}>
              Nothing is booked {scope === 'mine' ? 'for you ' : ''}today.
            </EmptyState>
          ) : (
            <ul>
              {clinic.map((a, i) => (
                <FragmentRow key={a.id} showNow={i === nowIndex} now={now}>
                  <ClinicRow a={a} isNext={next?.id === a.id} />
                </FragmentRow>
              ))}
              {nowIndex === -1 && <NowLine now={now} />}
            </ul>
          )}
        </Card>

        <Card title="Needs your action" bodyClass="p-2">
          {today.isPending || patients.isPending ? (
            <div className="p-3">
              <SkeletonRows rows={3} />
            </div>
          ) : actions.length === 0 ? (
            <EmptyState icon={CheckCheck} title="All clear">
              Nothing needs your action right now.
            </EmptyState>
          ) : (
            <ul>
              <AnimatePresence initial={false}>
                {actions.map((x) => (
                  <motion.li
                    key={x.key}
                    layout
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: 40, height: 0 }}
                    className="flex items-start gap-3 rounded px-3 py-3 hover:bg-sunk/70"
                  >
                    <span className={clsx('mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-icon', x.tone)}>
                      <x.icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold leading-snug">{x.title}</span>
                      <span className="block text-sm text-ink-muted">{x.detail}</span>
                    </span>
                    {x.action}
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
          {!user?.doctorId && user?.role !== 'ADMIN' && (
            <p className="flex items-center gap-2 px-3 pb-2 text-sm text-ink-muted">
              <UserRound className="h-4 w-4" /> Showing the whole clinic.
            </p>
          )}
          {overdue.length > 2 && (
            <p className="mx-3 mb-2 flex items-center gap-2 rounded bg-gold-tint px-3 py-2 text-sm text-gold">
              <AlertTriangle className="h-4 w-4" /> Clinic is running behind by {overdue.length} visits.
            </p>
          )}
        </Card>
      </div>
    </Page>
  );
}

function FragmentRow({ showNow, now, children }) {
  return (
    <>
      {showNow && <NowLine now={now} />}
      {children}
    </>
  );
}
