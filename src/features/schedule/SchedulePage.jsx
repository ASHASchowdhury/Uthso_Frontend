import clsx from 'clsx';
import { addDays, format, isSameDay, parseISO, startOfDay, startOfWeek } from 'date-fns';
import { motion } from 'framer-motion';
import { CalendarPlus, Check, ChevronLeft, ChevronRight, DoorOpen, LayoutGrid, List, MoveRight, UserX, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useBook, useChangeAppointment, useDoctors, usePatient, useReference, useWeek } from '../../api/hooks';
import { useAuth } from '../../auth/AuthProvider';
import { SidePanel, useConfirm } from '../../components/Overlays';
import PatientSearch from '../../components/PatientSearch';
import { AnimatedNumber, Page } from '../../components/motion';
import { Avatar, Button, Card, EmptyState, ErrorState, Field, PageHeader, Skeleton, StatusTag, Tabs } from '../../components/ui';
import { isoDate } from '../../lib/format';
import SlotPicker from './SlotPicker';

const GRID_START = 8 * 60;
const GRID_END = 17 * 60;
const ROW = 28; // px per 30 min
const chipTone = {
  BOOKED: 'border-l-slate bg-card text-slate',
  CHECKED_IN: 'border-l-teal bg-teal-tint text-teal-dark',
  SEEN: 'border-l-moss bg-moss-tint text-moss-dark',
  DNA: 'border-l-gold bg-gold-tint text-gold',
  CANCELLED: 'border-l-line-strong bg-sunk text-ink-faint line-through',
};
const blockTone = {
  CLINIC: 'bg-teal-soft/70',
  WARD: 'bg-sunk',
  CHEMO: 'bg-ochre-tint/60',
  BOARD: 'bg-slate-tint/60',
  ADMIN: 'bg-sunk/70',
};
const VISIT_TYPES = [
  { value: 'NEW_CONSULTATION', label: 'New consultation (30 min)' },
  { value: 'FOLLOW_UP', label: 'Follow-up (15 min)' },
  { value: 'RESULTS_DISCUSSION', label: 'Results discussion (20 min)' },
  { value: 'CHEMO_REVIEW', label: 'Chemo review (15 min)' },
];

const mins = (iso) => {
  const d = parseISO(iso);
  return d.getHours() * 60 + d.getMinutes();
};
const hm = (iso) => format(parseISO(iso), 'HH:mm');
const weekOf = (param) => startOfWeek(param ? parseISO(param) : new Date(), { weekStartsOn: 0 }); // Sunday: Bangladesh working week

function BookPanel({ open, onClose, presetPatientId, doctorId: defaultDoctor }) {
  const { data: doctors = [] } = useDoctors();
  const ref = useReference();
  const book = useBook();
  const preset = usePatient(presetPatientId);
  const [patient, setPatient] = useState(null);
  const [doctorId, setDoctorId] = useState('');
  const [visitType, setVisitType] = useState('FOLLOW_UP');
  const [date, setDate] = useState(isoDate(new Date()));
  const [start, setStart] = useState('');
  const [reason, setReason] = useState('');
  const [sms, setSms] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (preset.data) setPatient({ id: preset.data.id, name: preset.data.fullName, mrn: preset.data.mrn });
  }, [preset.data]);
  useEffect(() => {
    if (open && !doctorId) setDoctorId(String(defaultDoctor || doctors.find((d) => d.status !== 'INACTIVE')?.id || ''));
  }, [open, doctors, defaultDoctor, doctorId]);
  useEffect(() => setStart(''), [doctorId, date, visitType]);

  const submit = async () => {
    setError('');
    if (!patient) return setError('Choose a patient.');
    if (!start) return setError('Pick a free time.');
    try {
      await book.mutateAsync({ patientId: patient.id, doctorId: Number(doctorId), start, visitType, reason: reason || null, sms });
      setStart('');
      setReason('');
      onClose(start);
    } catch (e) {
      setError(e.message);
      setStart('');
    }
  };

  const types = ref.data?.visitTypes || VISIT_TYPES;
  return (
    <SidePanel
      open={open}
      onClose={() => onClose()}
      title="Book a visit"
      footer={
        <div className="space-y-2">
          {error && <p className="rounded bg-brick-tint px-3 py-2 text-md font-medium text-brick" role="alert">{error}</p>}
          <Button size="lg" className="w-full" icon={CalendarPlus} onClick={submit} loading={book.isPending}>
            {start ? `Book ${format(parseISO(start), 'EEE d MMM · HH:mm')}` : 'Book visit'}
          </Button>
        </div>
      }
    >
      <div className="space-y-5 p-5">
        <Field label="Patient" required id="bp-patient">
          {patient ? (
            <div className="flex items-center gap-3 rounded border border-teal bg-teal-soft px-3 py-2">
              <Avatar name={patient.name} size={34} />
              <div className="flex-1">
                <p className="font-semibold">{patient.name}</p>
                <p className="font-mono text-sm text-ink-muted">{patient.mrn}</p>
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
        <Field label="Visit type" required id="bp-type">
          <select id="bp-type" className="input" value={visitType} onChange={(e) => setVisitType(e.target.value)}>
            {types.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </Field>
        <Field label="From" id="bp-date" hint="Shows the next free clinic times from this day.">
          <input id="bp-date" type="date" className="input" min={isoDate(new Date())} value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="Time" required id="bp-time">
          <SlotPicker doctorId={doctorId} visitType={visitType} from={startOfDay(parseISO(date)).toISOString()} value={start} onChange={setStart} />
        </Field>
        <Field label="Reason for visit" id="bp-reason">
          <input id="bp-reason" className="input" placeholder="e.g. Review biopsy result" value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
        <label className="flex items-center gap-2 text-md">
          <input type="checkbox" className="h-4 w-4 accent-teal" checked={sms} onChange={(e) => setSms(e.target.checked)} /> Send an SMS reminder
        </label>
      </div>
    </SidePanel>
  );
}

function VisitPanel({ visit, onClose }) {
  const change = useChangeAppointment();
  const confirm = useConfirm();
  const [moving, setMoving] = useState(false);
  const [date, setDate] = useState('');
  const [start, setStart] = useState('');
  useEffect(() => {
    setMoving(false);
    setDate(visit ? format(parseISO(visit.start), 'yyyy-MM-dd') : '');
    setStart('');
  }, [visit]);
  const go = (body) => change.mutate({ id: visit.id, version: visit.version, ...body }, { onSuccess: onClose });
  const s = visit?.status;

  return (
    <SidePanel open={!!visit} onClose={onClose} title="Visit" width={420}>
      {visit && (
        <div className="space-y-5 p-5">
          <div className="flex items-center gap-3">
            <Avatar name={visit.patientName} size={48} />
            <div>
              <Link to={`/patients/${visit.patientId}`} className="font-serif text-xl font-semibold hover:text-teal">{visit.patientName}</Link>
              <p className="text-md text-ink-muted">{visit.doctorName} · <span className="font-mono">{visit.mrn}</span></p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 rounded bg-sunk p-3">
            <p className="font-mono text-lg">{format(parseISO(visit.start), 'EEE d MMM · HH:mm')}</p>
            <StatusTag status={visit.status} />
          </div>
          <p className="text-md text-ink-2">{visit.visitTypeLabel}{visit.reason ? ` · ${visit.reason}` : ''}</p>
          <p className="font-mono text-xs text-ink-faint">{visit.appointmentNumber}</p>

          {!moving && (s === 'BOOKED' || s === 'CHECKED_IN' || s === 'DNA') && (
            <div className="flex flex-wrap gap-2">
              {s === 'BOOKED' && <Button variant="secondary" icon={DoorOpen} loading={change.isPending} onClick={() => go({ status: 'CHECKED_IN' })}>Check in</Button>}
              {(s === 'BOOKED' || s === 'CHECKED_IN') && <Button icon={Check} loading={change.isPending} onClick={() => go({ status: 'SEEN' })}>Mark seen</Button>}
              {s === 'BOOKED' && <Button variant="secondary" icon={MoveRight} onClick={() => setMoving(true)}>Move</Button>}
              {s === 'BOOKED' && <Button variant="quiet" icon={UserX} onClick={() => go({ status: 'DNA' })}>Did not attend</Button>}
              {s === 'DNA' && <Button variant="secondary" onClick={() => go({ status: 'BOOKED' })}>Undo did-not-attend</Button>}
              {s === 'BOOKED' && (
                <Button
                  variant="quiet"
                  icon={X}
                  onClick={async () => (await confirm({ title: 'Cancel this visit?', body: 'The slot becomes free for others.', confirmText: 'Cancel visit', cancelText: 'Keep it', tone: 'critical' })) && go({ status: 'CANCELLED' })}
                >
                  Cancel
                </Button>
              )}
            </div>
          )}
          {moving && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4 rounded border border-line p-4">
              <Field label="From" id="mv-date">
                <input id="mv-date" type="date" className="input" min={isoDate(new Date())} value={date} onChange={(e) => (setDate(e.target.value), setStart(''))} />
              </Field>
              <SlotPicker doctorId={visit.doctorId} visitType={visit.visitType} from={startOfDay(parseISO(date)).toISOString()} value={start} onChange={setStart} />
              <div className="flex gap-2">
                <Button disabled={!start} loading={change.isPending} onClick={() => go({ start })}>Move visit</Button>
                <Button variant="quiet" onClick={() => setMoving(false)}>Back</Button>
              </div>
            </motion.div>
          )}
        </div>
      )}
    </SidePanel>
  );
}

function WeekGrid({ days, blocks, visits, onOpen }) {
  const hours = [];
  for (let m = GRID_START; m < GRID_END; m += 60) hours.push(m);
  const height = ((GRID_END - GRID_START) / 30) * ROW;
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const y = (m) => ((Math.max(GRID_START, Math.min(GRID_END, m)) - GRID_START) / 30) * ROW;

  return (
    <div className="overflow-x-auto">
      <div className="grid min-w-[760px]" style={{ gridTemplateColumns: `56px repeat(${days.length}, 1fr)` }}>
        <div />
        {days.map((d) => (
          <div key={d.date} className={clsx('border-b border-line px-2 pb-2 text-center', isSameDay(parseISO(d.date), now) && 'text-teal')}>
            <p className="text-sm font-semibold uppercase tracking-wide text-ink-muted">{format(parseISO(d.date), 'EEE')}</p>
            <p className={clsx('mx-auto mt-0.5 flex h-8 w-8 items-center justify-center rounded-full font-serif text-lg font-semibold', isSameDay(parseISO(d.date), now) && 'bg-teal text-white')}>{format(parseISO(d.date), 'd')}</p>
          </div>
        ))}
        <div className="relative" style={{ height }}>
          {hours.map((m) => (
            <span key={m} className="absolute right-2 -translate-y-2 font-mono text-xs text-ink-faint" style={{ top: y(m) }}>
              {String(m / 60).padStart(2, '0')}:00
            </span>
          ))}
        </div>
        {days.map((d, di) => {
          const same = (iso) => format(parseISO(iso), 'yyyy-MM-dd') === d.date;
          const isToday = isSameDay(parseISO(d.date), now);
          return (
            <div key={d.date} className={clsx('relative border-l border-line', !d.open && 'bg-sunk/60')} style={{ height }}>
              {blocks.filter((b) => same(b.start)).map((b) => (
                <div key={b.id} className={clsx('absolute inset-x-0', blockTone[b.type] || 'bg-sunk')} style={{ top: y(mins(b.start)), height: y(mins(b.end)) - y(mins(b.start)) }} title={`${b.typeLabel}: ${b.title} · ${b.location || ''}`}>
                  <span className="absolute right-1 top-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-faint">{b.typeLabel}</span>
                </div>
              ))}
              {hours.map((m) => (
                <span key={m} className="absolute inset-x-0 border-t border-dashed border-line/80" style={{ top: y(m) }} />
              ))}
              {isToday && nowMin > GRID_START && nowMin < GRID_END && (
                <span className="absolute inset-x-0 z-10 flex items-center" style={{ top: y(nowMin) }}>
                  <span className="-ml-1 h-2 w-2 rounded-full bg-brick" />
                  <span className="h-px flex-1 bg-brick" />
                </span>
              )}
              {visits.filter((v) => same(v.start)).map((v, i) => (
                <motion.button
                  key={v.id}
                  onClick={() => onOpen(v)}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: di * 0.05 + i * 0.04, type: 'spring', stiffness: 300, damping: 24 }}
                  whileHover={{ scale: 1.03, zIndex: 20 }}
                  className={clsx('absolute inset-x-1 z-[5] overflow-hidden rounded border-l-[3px] px-1.5 py-0.5 text-left shadow-card hover:shadow-lift', chipTone[v.status])}
                  style={{ top: y(mins(v.start)) + 1, height: Math.max(ROW - 2, y(mins(v.end)) - y(mins(v.start)) - 2) }}
                  aria-label={`${hm(v.start)} ${v.patientName}, ${v.statusLabel}`}
                >
                  <p className="truncate text-xs font-semibold leading-[22px]">
                    <span className="font-mono">{hm(v.start)}</span> {v.patientName}
                  </p>
                </motion.button>
              ))}
            </div>
          );
        })}
      </div>
      <div className="mt-4 flex flex-wrap gap-4 text-sm text-ink-muted">
        {[['Booked', 'bg-slate'], ['Checked in', 'bg-teal'], ['Seen', 'bg-moss'], ['Did not attend', 'bg-gold'], ['Cancelled', 'bg-line-strong']].map(([l, c]) => (
          <span key={l} className="flex items-center gap-1.5"><span className={`h-2.5 w-2.5 rounded-sm ${c}`} />{l}</span>
        ))}
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-4 rounded-sm bg-teal-soft ring-1 ring-line" />Clinic time</span>
      </div>
    </div>
  );
}

export default function SchedulePage() {
  const [params, setParams] = useSearchParams();
  const { user } = useAuth();
  const { data: doctors = [] } = useDoctors();
  const week = weekOf(params.get('week'));
  const view = params.get('view') || 'week';
  const doctor = params.get('doctor') || String(user?.doctorId || doctors.find((d) => d.status !== 'INACTIVE')?.id || '');
  const booking = params.get('book') === '1';
  const q = useWeek(doctor, isoDate(week));
  const [visit, setVisit] = useState(null);

  const set = (patch) => {
    const n = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v === null || v === undefined ? n.delete(k) : n.set(k, v)));
    setParams(n, { replace: true });
  };

  const data = q.data;
  const visits = useMemo(() => data?.appointments || [], [data]);
  const days = data?.days?.length
    ? data.days
    : Array.from({ length: 5 }, (_, i) => ({ date: isoDate(addDays(week, i)), open: true }));
  const stats = data?.stats || {};

  return (
    <Page>
      <PageHeader
        title="Schedule"
        sub={data ? `${data.doctorName} · ${format(parseISO(data.weekStart), 'd MMM')} – ${format(parseISO(data.weekEnd), 'd MMM yyyy')}` : 'Clinic sessions and visits'}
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
          <WeekGrid days={days} blocks={data.blocks || []} visits={visits} onOpen={setVisit} />
        ) : visits.length === 0 ? (
          <EmptyState icon={CalendarPlus} title="Nothing booked this week" action={<Button variant="secondary" onClick={() => set({ book: '1' })}>Book a visit</Button>} />
        ) : (
          <ul className="divide-y divide-line">
            {[...visits].sort((a, b) => a.start.localeCompare(b.start)).map((v, i) => (
              <motion.li key={v.id} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.02 }}>
                <button onClick={() => setVisit(v)} className="flex w-full items-center gap-3 px-2 py-3 text-left hover:bg-sunk">
                  <span className="w-36 font-mono text-md">{format(parseISO(v.start), 'EEE dd MMM HH:mm')}</span>
                  <Avatar name={v.patientName} size={30} />
                  <span className="flex-1"><span className="font-semibold">{v.patientName}</span> <span className="text-sm text-ink-muted">· {v.visitTypeLabel}</span></span>
                  <StatusTag status={v.status} />
                </button>
              </motion.li>
            ))}
          </ul>
        )}
      </Card>

      <div className="mt-5 grid grid-cols-3 gap-4">
        {[['Clinic patients', stats.clinicPatients ?? visits.length, 'text-slate'], ['New referrals', stats.newReferrals ?? 0, 'text-teal'], ['Did not attend', stats.didNotAttend ?? 0, 'text-gold']].map(([l, n, c]) => (
          <div key={l} className="rounded border border-line bg-card p-4">
            <p className="text-sm font-semibold text-ink-muted">{l}</p>
            <AnimatedNumber value={n} className={`font-serif text-3xl font-semibold ${c}`} />
          </div>
        ))}
      </div>

      <BookPanel
        open={booking}
        doctorId={doctor}
        presetPatientId={params.get('patient')}
        onClose={(bookedStart) => set({ book: null, patient: null, ...(bookedStart ? { week: isoDate(weekOf(format(parseISO(bookedStart), 'yyyy-MM-dd'))) } : {}) })}
      />
      <VisitPanel visit={visit} onClose={() => setVisit(null)} />
    </Page>
  );
}
