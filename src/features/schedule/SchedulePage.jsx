import { useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { addDays, format, isSameDay, parseISO, startOfWeek } from 'date-fns';
import { motion } from 'framer-motion';
import { CalendarPlus, Check, ChevronLeft, ChevronRight, LayoutGrid, List, MoveRight, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAppointments, useBook, useCancelAppointment, useCompleteAppointment, useDoctors, usePatient, useReschedule } from '../../api/hooks';
import { useAuth } from '../../auth/AuthProvider';
import { SidePanel, useConfirm } from '../../components/Overlays';
import PatientSearch from '../../components/PatientSearch';
import { AnimatedNumber, Page } from '../../components/motion';
import { Avatar, Button, Card, EmptyState, ErrorState, Field, PageHeader, Skeleton, StatusTag, Tabs } from '../../components/ui';
import { fmtDay, fmtTime, isoDate, minutesOf } from '../../lib/format';
import SlotPicker from './SlotPicker';

const GRID_START = 8 * 60;
const GRID_END = 17 * 60;
const ROW = 28; // px per 30 min
const blockTone = {
  SCHEDULED: 'border-l-slate bg-slate-tint text-slate',
  RESCHEDULED: 'border-l-gold bg-gold-tint text-gold',
  COMPLETED: 'border-l-moss bg-moss-tint text-moss-dark',
  CANCELLED: 'border-l-line-strong bg-sunk text-ink-faint line-through',
};

function weekOf(param) {
  const base = param ? parseISO(param) : new Date();
  return startOfWeek(base, { weekStartsOn: 0 }); // Sunday: the Bangladesh working week
}

function BookPanel({ open, onClose, presetPatientId }) {
  const { data: doctors = [] } = useDoctors();
  const { user } = useAuth();
  const book = useBook();
  const qc = useQueryClient();
  const preset = usePatient(presetPatientId);
  const [patient, setPatient] = useState(null);
  const [doctorId, setDoctorId] = useState('');
  const [date, setDate] = useState(isoDate(new Date()));
  const [time, setTime] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (preset.data) setPatient(preset.data);
  }, [preset.data]);
  useEffect(() => {
    if (open && !doctorId) setDoctorId(String(user?.doctorId || doctors.find((d) => d.status !== 'INACTIVE')?.id || ''));
  }, [open, doctors, user, doctorId]);
  useEffect(() => setTime(''), [doctorId, date]);

  const submit = async () => {
    setError('');
    if (!patient) return setError('Choose a patient.');
    if (!time) return setError('Pick a free time.');
    try {
      await book.mutateAsync({ patientId: patient.id, doctorId: Number(doctorId), appointmentDate: date, appointmentTime: time, symptoms: reason || undefined });
      setTime('');
      setReason('');
      onClose(date);
    } catch (e) {
      if (e.status === 409) {
        setError(e.message);
        setTime('');
        qc.invalidateQueries({ queryKey: ['appointments'] });
      }
    }
  };

  return (
    <SidePanel
      open={open}
      onClose={() => onClose()}
      title="Book a visit"
      footer={
        <div className="space-y-2">
          {error && <p className="rounded bg-brick-tint px-3 py-2 text-md font-medium text-brick" role="alert">{error}</p>}
          <Button size="lg" className="w-full" icon={CalendarPlus} onClick={submit} loading={book.isPending}>
            {time ? `Book ${fmtDay(date)} · ${time}` : 'Book visit'}
          </Button>
        </div>
      }
    >
      <div className="space-y-5 p-5">
        <Field label="Patient" required id="bp-patient">
          {patient ? (
            <div className="flex items-center gap-3 rounded border border-teal bg-teal-soft px-3 py-2">
              <Avatar name={patient.fullName} size={34} />
              <div className="flex-1">
                <p className="font-semibold">{patient.fullName}</p>
                <p className="font-mono text-sm text-ink-muted">{patient.registrationNumber}</p>
              </div>
              <button className="link text-sm" onClick={() => setPatient(null)}>Change</button>
            </div>
          ) : (
            <PatientSearch onPick={setPatient} placeholder="Search name, MRN or phone" />
          )}
        </Field>
        <Field label="Doctor" required id="bp-doctor">
          <select id="bp-doctor" className="input" value={doctorId} onChange={(e) => setDoctorId(e.target.value)}>
            {doctors.filter((d) => d.status !== 'INACTIVE').map((d) => (
              <option key={d.id} value={d.id}>{d.fullName} · {d.specialization}</option>
            ))}
          </select>
        </Field>
        <Field label="Date" required id="bp-date">
          <input id="bp-date" type="date" className="input" min={isoDate(new Date())} value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="Time" required id="bp-time">
          <SlotPicker doctorId={doctorId} date={date} value={time} onChange={setTime} />
        </Field>
        <Field label="Reason for visit" id="bp-reason">
          <input id="bp-reason" className="input" placeholder="e.g. Review biopsy result" value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </div>
    </SidePanel>
  );
}

function VisitPanel({ visit, onClose }) {
  const complete = useCompleteAppointment();
  const cancel = useCancelAppointment();
  const move = useReschedule();
  const confirm = useConfirm();
  const [moving, setMoving] = useState(false);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  useEffect(() => {
    setMoving(false);
    setDate(visit?.appointmentDate || '');
    setTime('');
  }, [visit]);
  const open = visit && ['SCHEDULED', 'RESCHEDULED'].includes(visit.status);

  return (
    <SidePanel open={!!visit} onClose={onClose} title="Visit" width={420}>
      {visit && (
        <div className="space-y-5 p-5">
          <div className="flex items-center gap-3">
            <Avatar name={visit.patientName} size={48} />
            <div>
              <Link to={`/patients/${visit.patientId}`} className="font-serif text-xl font-semibold hover:text-teal">{visit.patientName}</Link>
              <p className="text-md text-ink-muted">{visit.doctorName} · {visit.specialization}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded bg-sunk p-3">
            <p className="font-mono text-lg">{fmtDay(visit.appointmentDate)} · {fmtTime(visit.appointmentTime)}</p>
            <StatusTag status={visit.status} />
          </div>
          {visit.symptoms && <p className="text-md text-ink-2">{visit.symptoms}</p>}
          <p className="font-mono text-xs text-ink-faint">{visit.appointmentNumber}</p>

          {open && !moving && (
            <div className="flex flex-wrap gap-2">
              <Button icon={Check} loading={complete.isPending} onClick={() => complete.mutate(visit.id, { onSuccess: onClose })}>Mark seen</Button>
              <Button variant="secondary" icon={MoveRight} onClick={() => setMoving(true)}>Move</Button>
              <Button
                variant="quiet"
                icon={X}
                onClick={async () => (await confirm({ title: 'Cancel this visit?', body: 'The slot becomes free for others.', confirmText: 'Cancel visit', cancelText: 'Keep it', tone: 'critical' })) && cancel.mutate(visit.id, { onSuccess: onClose })}
              >
                Cancel
              </Button>
            </div>
          )}
          {moving && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4 rounded border border-line p-4">
              <Field label="New date" id="mv-date">
                <input id="mv-date" type="date" className="input" min={isoDate(new Date())} value={date} onChange={(e) => (setDate(e.target.value), setTime(''))} />
              </Field>
              <SlotPicker doctorId={visit.doctorId} date={date} value={time} onChange={setTime} ignoreId={visit.id} />
              <div className="flex gap-2">
                <Button disabled={!time} loading={move.isPending} onClick={() => move.mutate({ id: visit.id, date, time }, { onSuccess: onClose })}>Move visit</Button>
                <Button variant="quiet" onClick={() => setMoving(false)}>Back</Button>
              </div>
            </motion.div>
          )}
        </div>
      )}
    </SidePanel>
  );
}

function WeekGrid({ days, visits, onOpen }) {
  const hours = [];
  for (let m = GRID_START; m < GRID_END; m += 60) hours.push(m);
  const height = ((GRID_END - GRID_START) / 30) * ROW;
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();

  return (
    <div className="overflow-x-auto">
      <div className="grid min-w-[760px]" style={{ gridTemplateColumns: `56px repeat(${days.length}, 1fr)` }}>
        <div />
        {days.map((d) => (
          <div key={d} className={clsx('border-b border-line px-2 pb-2 text-center', isSameDay(d, now) && 'text-teal')}>
            <p className="text-sm font-semibold uppercase tracking-wide text-ink-muted">{format(d, 'EEE')}</p>
            <p className={clsx('mx-auto mt-0.5 flex h-8 w-8 items-center justify-center rounded-full font-serif text-lg font-semibold', isSameDay(d, now) && 'bg-teal text-white')}>{format(d, 'd')}</p>
          </div>
        ))}
        <div className="relative" style={{ height }}>
          {hours.map((m) => (
            <span key={m} className="absolute right-2 -translate-y-2 font-mono text-xs text-ink-faint" style={{ top: ((m - GRID_START) / 30) * ROW }}>
              {String(m / 60).padStart(2, '0')}:00
            </span>
          ))}
        </div>
        {days.map((d, di) => {
          const iso = isoDate(d);
          const dayVisits = visits.filter((v) => v.appointmentDate === iso);
          return (
            <div key={iso} className={clsx('relative border-l border-line', isSameDay(d, now) && 'bg-teal-soft/50')} style={{ height }}>
              {hours.map((m) => (
                <span key={m} className="absolute inset-x-0 border-t border-dashed border-line/80" style={{ top: ((m - GRID_START) / 30) * ROW }} />
              ))}
              {isSameDay(d, now) && nowMin > GRID_START && nowMin < GRID_END && (
                <span className="absolute inset-x-0 z-10 flex items-center" style={{ top: ((nowMin - GRID_START) / 30) * ROW }}>
                  <span className="-ml-1 h-2 w-2 rounded-full bg-brick" />
                  <span className="h-px flex-1 bg-brick" />
                </span>
              )}
              {dayVisits.map((v, i) => {
                const top = ((minutesOf(v.appointmentTime) - GRID_START) / 30) * ROW;
                return (
                  <motion.button
                    key={v.id}
                    onClick={() => onOpen(v)}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: di * 0.05 + i * 0.04, type: 'spring', stiffness: 300, damping: 24 }}
                    whileHover={{ scale: 1.03, zIndex: 20 }}
                    className={clsx('absolute inset-x-1 overflow-hidden rounded border-l-[3px] px-1.5 py-0.5 text-left shadow-card hover:shadow-lift', blockTone[v.status])}
                    style={{ top: top + 1, height: ROW - 2 }}
                    aria-label={`${fmtTime(v.appointmentTime)} ${v.patientName}, ${v.status.toLowerCase()}`}
                  >
                    <p className="truncate text-xs font-semibold leading-[24px]">
                      <span className="font-mono">{fmtTime(v.appointmentTime)}</span> {v.patientName}
                    </p>
                  </motion.button>
                );
              })}
            </div>
          );
        })}
      </div>
      <div className="mt-4 flex flex-wrap gap-4 text-sm text-ink-muted">
        {[['Booked', 'bg-slate'], ['Moved', 'bg-gold'], ['Seen', 'bg-moss'], ['Cancelled', 'bg-line-strong']].map(([l, c]) => (
          <span key={l} className="flex items-center gap-1.5"><span className={`h-2.5 w-2.5 rounded-sm ${c}`} />{l}</span>
        ))}
      </div>
    </div>
  );
}

export default function SchedulePage() {
  const [params, setParams] = useSearchParams();
  const { user } = useAuth();
  const week = weekOf(params.get('week'));
  const view = params.get('view') || 'week';
  const doctor = params.get('doctor') ?? (user?.doctorId ? String(user.doctorId) : '');
  const booking = params.get('book') === '1';
  const q = useAppointments();
  const { data: doctors = [] } = useDoctors();
  const [visit, setVisit] = useState(null);

  const set = (patch) => {
    const n = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v === null || v === undefined ? n.delete(k) : n.set(k, v)));
    setParams(n, { replace: true });
  };

  const visits = useMemo(() => {
    const from = isoDate(week);
    const to = isoDate(addDays(week, 6));
    return (q.data || []).filter((v) => v.appointmentDate >= from && v.appointmentDate <= to && (!doctor || String(v.doctorId) === doctor));
  }, [q.data, week, doctor]);
  // Sun–Thu always; Fri/Sat only when something is booked or it is today.
  const days = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => addDays(week, i)).filter(
        (d, i) => i < 5 || isSameDay(d, new Date()) || visits.some((v) => v.appointmentDate === isoDate(d))
      ),
    [week, visits]
  );
  const stats = {
    booked: visits.filter((v) => v.status !== 'CANCELLED').length,
    seen: visits.filter((v) => v.status === 'COMPLETED').length,
    cancelled: visits.filter((v) => v.status === 'CANCELLED').length,
  };

  return (
    <Page>
      <PageHeader
        title="Schedule"
        sub={`${format(days[0], 'd MMM')} – ${format(days[days.length - 1], 'd MMM yyyy')} · ${days.length > 5 ? 'includes weekend clinics' : 'Sunday to Thursday'}`}
        actions={<Button icon={CalendarPlus} onClick={() => set({ book: '1' })}>Book a visit</Button>}
      />

      <Card bodyClass="p-4">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1">
            <Button size="sm" variant="secondary" icon={ChevronLeft} aria-label="Previous week" onClick={() => set({ week: isoDate(addDays(week, -7)) })} />
            <Button size="sm" variant="secondary" onClick={() => set({ week: null })}>This week</Button>
            <Button size="sm" variant="secondary" icon={ChevronRight} aria-label="Next week" onClick={() => set({ week: isoDate(addDays(week, 7)) })} />
          </div>
          <select className="input !min-h-[36px] w-auto py-0 text-md" aria-label="Doctor" value={doctor} onChange={(e) => set({ doctor: e.target.value })}>
            <option value="">All doctors</option>
            {doctors.map((d) => <option key={d.id} value={d.id}>{d.fullName}</option>)}
          </select>
          <div className="ml-auto">
            <Tabs id="sview" value={view} onChange={(v) => set({ view: v })} items={[{ value: 'week', label: <span className="flex items-center gap-1.5"><LayoutGrid className="h-4 w-4" />Week</span> }, { value: 'list', label: <span className="flex items-center gap-1.5"><List className="h-4 w-4" />List</span> }]} />
          </div>
        </div>

        {q.isPending ? (
          <Skeleton className="h-[480px] w-full" />
        ) : q.isError ? (
          <ErrorState error={q.error} onRetry={q.refetch} what="the schedule" />
        ) : view === 'week' ? (
          <WeekGrid days={days} visits={visits} onOpen={setVisit} />
        ) : visits.length === 0 ? (
          <EmptyState icon={CalendarPlus} title="Nothing booked this week" action={<Button variant="secondary" onClick={() => set({ book: '1' })}>Book a visit</Button>} />
        ) : (
          <ul className="divide-y divide-line">
            {[...visits].sort((a, b) => (a.appointmentDate + a.appointmentTime).localeCompare(b.appointmentDate + b.appointmentTime)).map((v, i) => (
              <motion.li key={v.id} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.02 }}>
                <button onClick={() => setVisit(v)} className="flex w-full items-center gap-3 px-2 py-3 text-left hover:bg-sunk">
                  <span className="w-36 font-mono text-md">{fmtDay(v.appointmentDate)} {fmtTime(v.appointmentTime)}</span>
                  <Avatar name={v.patientName} size={30} />
                  <span className="flex-1"><span className="font-semibold">{v.patientName}</span> <span className="text-sm text-ink-muted">· {v.doctorName}</span></span>
                  <StatusTag status={v.status} />
                </button>
              </motion.li>
            ))}
          </ul>
        )}
      </Card>

      <div className="mt-5 grid grid-cols-3 gap-4">
        {[['Booked this week', stats.booked, 'text-slate'], ['Seen', stats.seen, 'text-moss'], ['Cancelled', stats.cancelled, 'text-ink-muted']].map(([l, n, c]) => (
          <div key={l} className="rounded border border-line bg-card p-4">
            <p className="text-sm font-semibold text-ink-muted">{l}</p>
            <AnimatedNumber value={n} className={`font-serif text-3xl font-semibold ${c}`} />
          </div>
        ))}
      </div>

      <BookPanel
        open={booking}
        presetPatientId={params.get('patient')}
        onClose={(bookedDate) => set({ book: null, patient: null, ...(bookedDate ? { week: isoDate(weekOf(bookedDate)) } : {}) })}
      />
      <VisitPanel visit={visit} onClose={() => setVisit(null)} />
    </Page>
  );
}
