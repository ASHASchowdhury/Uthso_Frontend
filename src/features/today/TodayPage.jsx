import clsx from 'clsx';
import { format, parseISO } from 'date-fns';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  CalendarPlus,
  CheckCheck,
  ChevronRight,
  ClipboardList,
  Coffee,
  FlaskConical,
  Gavel,
  ListTodo,
  Siren,
  Sparkles,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAcknowledge, useTaskDone, useToday } from '../../api/hooks';
import { useAuth } from '../../auth/AuthProvider';
import { AnimatedNumber, LiveDot, Page, Stagger } from '../../components/motion';
import PatientSearch from '../../components/PatientSearch';
import { Avatar, Button, Card, EmptyState, ErrorState, Skeleton, SkeletonRows, StatusTag, Tag } from '../../components/ui';
import { firstName, fmtDate, greeting, plural } from '../../lib/format';

const OPEN = ['BOOKED', 'CHECKED_IN'];
const hm = (iso) => format(parseISO(iso), 'HH:mm');
const minutes = (iso) => {
  const d = parseISO(iso);
  return d.getHours() * 60 + d.getMinutes();
};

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
  const done = a.status === 'SEEN';
  const gone = a.status === 'CANCELLED' || a.status === 'DNA';
  return (
    <motion.li layout initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} className={clsx('relative', isNext && 'rounded bg-teal-soft')}>
      <Link to={`/patients/${a.patientId}`} className="group flex items-center gap-3 rounded px-3 py-3 transition-colors hover:bg-sunk">
        <span className={clsx('w-12 shrink-0 font-mono text-md', done || gone ? 'text-ink-faint' : 'text-ink')}>{hm(a.start)}</span>
        <Avatar name={a.patientName} size={34} />
        <span className="min-w-0 flex-1">
          <span className={clsx('flex flex-wrap items-center gap-2 font-semibold', gone && 'text-ink-faint line-through')}>
            {a.patientName}
            {isNext && (
              <span className="flex items-center gap-1.5 text-xs font-semibold text-teal">
                <LiveDot tone="bg-teal" /> Next
              </span>
            )}
            {(a.flags || []).map((f) => (
              <Tag key={f} tone="brick" className="!text-xs">
                {f}
              </Tag>
            ))}
          </span>
          <span className="block truncate text-sm text-ink-muted">
            {a.visitType?.replaceAll('_', ' ').toLowerCase()} · {a.diagnosis || a.mrn}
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

const waited = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`);

export default function TodayPage() {
  const { user } = useAuth();
  const today = useToday();
  const ack = useAcknowledge();
  const done = useTaskDone();
  const now = useNowMinutes();
  const d = today.data;

  const clinic = [...(d?.clinic || [])].sort((a, b) => a.start.localeCompare(b.start));
  const open = clinic.filter((a) => OPEN.includes(a.status));
  const next = open.find((a) => minutes(a.start) >= now - 15);
  const late = open.filter((a) => minutes(a.start) < now - 15);
  const nowIndex = clinic.findIndex((a) => minutes(a.start) > now);

  const actions = [
    ...(d?.urgent || []).map((u) => ({
      key: `u${u.kind}${u.source?.id ?? u.patientId}`,
      icon: Siren,
      tone: 'bg-brick-tint text-brick',
      title: `${u.label}: ${u.patientName}`,
      detail: `${u.detail} · waiting ${waited(u.minutesWaiting ?? 0)}`,
      action:
        u.kind === 'CRITICAL_LAB' && u.source?.id ? (
          <Button size="sm" variant="secondary" loading={ack.isPending && ack.variables === u.source.id} onClick={() => ack.mutate(u.source.id)}>
            {u.action || 'Acknowledge'}
          </Button>
        ) : (
          <Button size="sm" variant="text" to={`/patients/${u.patientId}`}>
            Open
          </Button>
        ),
    })),
    ...(d?.resultsToReview || []).map((r) => ({
      key: `r${r.kind}${r.id}`,
      icon: FlaskConical,
      tone: r.flag ? 'bg-gold-tint text-gold' : 'bg-slate-tint text-slate',
      title: `${r.title}${r.flag ? ` (${r.flag})` : ''}`,
      detail: `${r.patientName} · reported ${fmtDate(r.reportedAt)}`,
      action:
        r.kind === 'lab' ? (
          <Button size="sm" variant="text" loading={ack.isPending && ack.variables === r.id} onClick={() => ack.mutate(r.id)}>
            Reviewed
          </Button>
        ) : (
          <Button size="sm" variant="text" to={`/patients/${r.patientId}/results`}>
            Open
          </Button>
        ),
    })),
    ...(d?.tasks || []).map((t) => ({
      key: `t${t.id}`,
      icon: ListTodo,
      tone: 'bg-teal-tint text-teal',
      title: t.title,
      detail: [t.patientName, t.dueDate && `due ${fmtDate(t.dueDate)}`].filter(Boolean).join(' · '),
      action: (
        <Button size="sm" variant="text" icon={CheckCheck} loading={done.isPending && done.variables === t.id} onClick={() => done.mutate(t.id)}>
          Done
        </Button>
      ),
    })),
  ];

  const name = d?.greetingName || user?.name || '';
  const board = d?.nextBoard;

  return (
    <Page>
      <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-md text-ink-muted">{format(new Date(), 'EEEE, d MMMM yyyy')}</p>
          <h1 className="mt-1">
            {greeting()}, {name.startsWith('Dr') ? name : firstName(name)}
          </h1>
          <p className="mt-1 text-ink-muted">
            {today.isPending
              ? 'Getting your day ready…'
              : open.length
                ? `${plural(open.length, 'patient')} still to see${next ? `. Next is ${firstName(next.patientName)} at ${hm(next.start)}.` : '.'}`
                : clinic.length
                  ? 'Everyone on the list has been seen. Well done.'
                  : 'No clinic booked for you today.'}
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
        <CountCard label="In today's clinic" value={d?.counts.clinic ?? 0} sub={late.length ? `${late.length} running late` : 'Your list'} icon={ClipboardList} tone="bg-teal-tint text-teal" to="/schedule" loading={today.isPending} />
        <CountCard label="Urgent" value={d?.counts.urgent ?? 0} sub="Critical results and alerts" icon={Siren} tone="bg-brick-tint text-brick" to="/today" loading={today.isPending} />
        <CountCard label="Results to review" value={d?.counts.resultsToReview ?? 0} sub="Labs and reports" icon={FlaskConical} tone="bg-gold-tint text-gold" to="/patients" loading={today.isPending} />
        <CountCard label="Tasks" value={d?.counts.tasks ?? 0} sub="From board and notes" icon={ListTodo} tone="bg-moss-tint text-moss" to="/today" loading={today.isPending} />
      </Stagger>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="space-y-6">
          <Card
            title="Today's clinic"
            bodyClass="p-2"
            actions={
              <Button size="sm" variant="text" icon={CalendarPlus} to="/schedule?book=1">
                Book
              </Button>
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
                Nothing is booked for you today.
              </EmptyState>
            ) : (
              <ul>
                {clinic.map((a, i) => (
                  <FragmentRow key={a.appointmentId} showNow={i === nowIndex} now={now}>
                    <ClinicRow a={a} isNext={next?.appointmentId === a.appointmentId} />
                  </FragmentRow>
                ))}
                {nowIndex === -1 && <NowLine now={now} />}
              </ul>
            )}
          </Card>

          {board && (
            <Link to="/board" className="group flex items-center gap-4 rounded border border-line bg-card p-4 transition hover:-translate-y-0.5 hover:shadow-lift">
              <span className="flex h-11 w-11 items-center justify-center rounded-icon bg-slate-tint text-slate">
                <Gavel className="h-5 w-5" strokeWidth={1.75} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">Next tumour board · {format(parseISO(board.startsAt), 'EEE d MMM, HH:mm')}</span>
                <span className="block text-sm text-ink-muted">
                  {board.room} · {plural(board.cases, 'case')}
                  {board.myCases ? `, ${board.myCases} yours` : ''}
                </span>
              </span>
              <ChevronRight className="h-4 w-4 text-ink-faint transition-transform group-hover:translate-x-0.5" />
            </Link>
          )}
        </div>

        <Card title="Needs your action" bodyClass="p-2">
          {today.isPending ? (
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
          {late.length > 2 && (
            <p className="mx-3 mb-2 flex items-center gap-2 rounded bg-gold-tint px-3 py-2 text-sm text-gold">
              <AlertTriangle className="h-4 w-4" /> Clinic is running behind by {late.length} visits.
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

